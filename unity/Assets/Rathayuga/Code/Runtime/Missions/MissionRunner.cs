using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    /// <summary>The states of doc 02 B14.</summary>
    public enum MissionState
    {
        Idle,
        Starting,
        Stage,
        Failed,
        Passed,
        Cleanup,
    }

    /// <summary>How the last mission ended (for the medal screen and tests).</summary>
    public sealed class MissionResult
    {
        public string MissionId;
        public bool Passed;
        public string OutcomeId;
        public readonly List<string> Medals = new List<string>();
        public string FailId;
        public string FailReason;
    }

    /// <summary>
    /// Runs ONE mission at a time (doc 02 B14, doc 14 B9):
    ///
    ///   IDLE --Start--> STARTING --> STAGE(start_stage) --> STAGE(next) ... --> PASSED --> CLEANUP --> IDLE
    ///                                     |                                         (rewards, outcome, medals)
    ///                                     +--fail check--> FAILED --Retry--> STAGE(checkpoint)
    ///                                                             --Skip---> next stage (after enough fails)
    ///                                                             --Quit---> CLEANUP --> IDLE (mission stays available)
    ///
    /// A stage: on enter (checkpoint snapshot + save if checkpoint: true) its on_enter actions run
    /// in order (a fade blocks the rest); then its objectives start. Every Tick the global and
    /// stage fail checks run (warn_first gives warn_seconds to fix it); when the objectives are
    /// complete the on_exit actions run and the runner goes to "next" (a stage, "pass", "fail",
    /// or the first branch whose "if" is true).
    ///
    /// Call Tick(realSeconds) every frame (the Unity glue does it from Update), also when no
    /// mission runs: the conversations a passed mission started last still play out.
    /// </summary>
    public sealed class MissionRunner : ISaveable, ISaveFrame, IDisposable
    {
        private enum Phase
        {
            Entering,
            Running,
            Exiting,
        }

        public readonly ServiceHub Hub;
        public readonly MissionDb Db;
        public readonly MissionLog Log;
        public readonly ConditionEval Conditions;
        public readonly ActionExec Actions;
        public readonly ObjectiveFactory Objectives;
        public readonly ObjectiveTracker Tracker;
        public readonly IDialoguePlayer Dialogue;

        /// <summary>Log messages (Unity glue: Debug.Log).</summary>
        public Action<string> Logger;

        public MissionState State { get; private set; } = MissionState.Idle;

        /// <summary>The running mission's state, or null when idle.</summary>
        public MissionCtx Ctx { get; private set; }

        /// <summary>The ctx of the mission that ended last (for tests and debug).</summary>
        public MissionCtx LastCtx { get; private set; }

        public string ActiveMissionId => Ctx?.Def.Id;

        public MissionResult LastResult { get; private set; }

        /// <summary>True when the fail screen may offer "Skip this part".</summary>
        public bool CanSkip { get; private set; }

        private readonly ActionQueue _queue = new ActionQueue();
        private readonly Dictionary<string, double> _warnLeft = new Dictionary<string, double>(StringComparer.Ordinal);
        private readonly HashSet<string> _hudTimers = new HashSet<string>(StringComparer.Ordinal);
        private readonly List<IDisposable> _subs = new List<IDisposable>();
        private Phase _phase;
        private MissionCheckpoint _startCp;
        // A replay's snapshot from before anything (loadout, king's men) changed: put back at the end.
        private MissionCheckpoint _replayCp;
        private MissionCheckpoint _cp;
        private JObject _cpJson;
        private bool _failWasGlobal;
        private bool _resuming;
        private string _vehicle;
        /// <summary>How long the last scene may hold the pass beyond the time its words take.</summary>
        public const float LastSceneExtraSeconds = 15f;
        // The last scene (LastScene): how long it plays, and at most (0 = none plays); the outcome chosen for it.
        private double _endT, _endMax;
        private bool _outcomeChosen;
        private OutcomeDef _outcome;
        private readonly HashSet<string> _outcomeScenes = new HashSet<string>(StringComparer.Ordinal);

        /// <summary>True while the scene that ends the mission plays: no clock runs, nothing fails.</summary>
        public bool InLastScene => _endMax > 0;
        private readonly bool _ownsDialogue;

        public MissionRunner(ServiceHub hub, MissionDb db, MissionLog log = null,
            ConditionEval conditions = null, ActionExec actions = null, ObjectiveFactory objectives = null,
            IDialoguePlayer dialogue = null)
        {
            Hub = hub ?? throw new ArgumentNullException(nameof(hub));
            Db = db ?? throw new ArgumentNullException(nameof(db));
            Log = log ?? new MissionLog();
            Conditions = conditions ?? new ConditionEval();
            Actions = actions ?? new ActionExec();
            Objectives = objectives ?? new ObjectiveFactory();
            Tracker = new ObjectiveTracker(Objectives);
            if (dialogue == null)
            {
                dialogue = new SubtitleDialoguePlayer(hub.Bus);
                _ownsDialogue = true;
            }
            Dialogue = dialogue;

            _subs.Add(hub.Bus.Subscribe<PlayerDied>(e => { if (Ctx != null) Ctx.PlayerDead = true; }));
            _subs.Add(hub.Bus.Subscribe<NpcDown>(e => { if (Ctx != null && e.EntityId != null) Ctx.Downed.Add(e.EntityId); }));
            _subs.Add(hub.Bus.Subscribe<PlayerVehicleChanged>(e =>
            {
                _vehicle = string.IsNullOrEmpty(e.Vehicle) ? null : e.Vehicle;
                if (Ctx != null) Ctx.PlayerVehicle = _vehicle;
            }));
            _subs.Add(hub.Bus.Subscribe<EntityDestroyed>(e => { if (Ctx != null && e.EntityId != null) Ctx.Destroyed.Add(e.EntityId); }));
            _subs.Add(hub.Bus.Subscribe<JourneySkipRequested>(e => SkipJourney(e.ObjectiveId)));
        }

        public bool IsBusy => State != MissionState.Idle;

        // ------------------------------------------------------------ start

        /// <summary>Starts a mission (the trigger fired and the player accepted). False if one is running or the id is unknown.</summary>
        public bool Start(string missionId) => StartMission(missionId, false);

        // ------------------------------------------------------------ replay (doc 02 B11, doc 11 C8, doc 16 M4)

        /// <summary>
        /// True when the journal may offer this mission again: its file says replay.allowed and it
        /// was passed at least once.
        /// </summary>
        public bool CanReplay(string missionId)
        {
            MissionDef def = Db.Get(missionId);
            return def != null && def.Replay.Allowed && Log.IsPassed(def.Id);
        }

        /// <summary>The passed missions the journal can replay, in the order they were passed.</summary>
        public List<string> ReplayableMissions()
        {
            var list = new List<string>();
            foreach (PassedRecord r in Log.Passed) if (CanReplay(r.Id)) list.Add(r.Id);
            return list;
        }

        /// <summary>
        /// Plays a passed mission again from the journal, in a sandbox: when it ends (pass or quit)
        /// every flag, Dharma, standing, skill, XP, item, money, cattle and king's men change it made is
        /// put back, nothing is unlocked, no checkpoint or auto save is written, and the log keeps its
        /// first outcome. Only new medals and a better time are kept (MissionLog.RecordReplay).
        /// False when the mission cannot be replayed (CanReplay) or another mission runs.
        /// </summary>
        public bool StartReplay(string missionId)
        {
            if (!CanReplay(missionId)) return false;
            return StartMission(missionId, true);
        }

        /// <summary>True while the running mission is a replay.</summary>
        public bool IsReplaying => Ctx != null && Ctx.IsReplay;

        private bool StartMission(string missionId, bool replay)
        {
            if (State != MissionState.Idle) return false;
            MissionDef def = Db.Get(missionId);
            if (def == null)
            {
                Logger?.Invoke("[missions] no mission " + missionId);
                return false;
            }

            Ctx = NewCtx(def);
            Ctx.IsReplay = replay;
            State = MissionState.Starting;
            LastResult = null;
            _cp = null;
            _cpJson = null;
            _replayCp = replay ? Ctx.TakeCheckpoint(def.StartStage) : null;
            Hub.Bus.Publish(new MissionStarted { MissionId = def.Id, Replay = replay });

            // STARTING: clear the king's men, give the loadout. (Outfit and hero switch: the
            // character lane does them; logged as "not yet".)
            if (def.KingsMen.ClearOnStart && Ctx.Progress != null && Ctx.Progress.KingsMenLevel(Ctx.HeroId) > 0) Ctx.SetKingsMen(0);
            if (Hub.Inventory != null)
            {
                foreach (string item in def.Player.Loadout)
                {
                    if (Hub.Inventory.Count(Ctx.HeroId, item) == 0) Hub.Inventory.Give(Ctx.HeroId, item, 1);
                }
            }
            if (def.Player.Outfit != null && def.Player.Outfit != "own") Ctx.WarnOnce("outfit '" + def.Player.Outfit + "': not yet (no outfit service)");
            if (def.Player.StartAs != "hero" && Hub.World != null && Hub.World.ActiveHeroId != def.Player.StartAs)
                Ctx.WarnOnce("start_as " + def.Player.StartAs + ": not yet (no hero switch service)");

            _startCp = Ctx.TakeCheckpoint(def.StartStage);
            EnterStage(def.StartStage);
            return true;
        }

        private MissionCtx NewCtx(MissionDef def)
        {
            return new MissionCtx(def, Hub, Log)
            {
                Conditions = Conditions,
                Actions = Actions,
                Dialogue = Dialogue,
                Logger = Logger,
                PlayerVehicle = _vehicle,
            };
        }

        // ------------------------------------------------------------ stages

        private void EnterStage(string stageId)
        {
            MissionCtx ctx = Ctx;
            StageDef stage = ctx.Def.GetStage(stageId);
            if (stage == null)
            {
                FailMission("bad_stage", "Mission error: no stage " + stageId, false);
                return;
            }
            State = MissionState.Stage;
            ctx.StageId = stageId;
            ctx.DecideObjectives();
            ctx.StagesReached.Add(stageId);
            _warnLeft.Clear();
            HideHudTimers();
            ClearLastScene();

            if (stage.Checkpoint || ctx.CheckpointStage == null)
            {
                // The first stage is always a retry point (retry.from "start" goes there too).
                ctx.CheckpointStage = stageId;
                if (stage.Checkpoint)
                {
                    _cp = ctx.TakeCheckpoint(stageId);
                    _cpJson = ctx.ToActiveJson();
                    if (!_resuming && !ctx.IsReplay) Hub.Save?.WriteCheckpoint((JObject)_cpJson.DeepClone());
                }
            }

            Hub.Bus.Publish(new StageStarted { MissionId = ctx.Def.Id, StageId = stageId });
            _phase = Phase.Entering;
            _queue.Start(stage.OnEnter, ctx);
            if (Ctx == ctx && State == MissionState.Stage && _phase == Phase.Entering && _queue.Idle) BeginObjectives();
            if (Ctx == ctx && State == MissionState.Stage) UpdateHudTimers();
        }

        private void BeginObjectives()
        {
            _phase = Phase.Running;
            Ctx.DecideObjectives();
            Tracker.StartStage(Ctx.Stage, Ctx);
        }

        /// <summary>Moves the mission on by real seconds: timers, talk, actions, objectives, fail checks.</summary>
        public void Tick(float realDt)
        {
            if (State != MissionState.Stage || Ctx == null)
            {
                // After a pass the last conversations (final stage on_exit, outcome actions) play out.
                if (State == MissionState.Idle) Dialogue.Tick(realDt);
                return;
            }
            MissionCtx ctx = Ctx;
            if (!InLastScene)
            {
                ctx.ElapsedSeconds += realDt;
                ctx.TickTimers(realDt);
            }
            Dialogue.Tick(realDt);
            if (State != MissionState.Stage || Ctx != ctx) return;

            _queue.Tick(ctx);
            if (_phase == Phase.Entering && _queue.Idle) BeginObjectives();
            if (_phase == Phase.Running) Tracker.Tick(realDt);
            UpdateHudTimers();

            if (_phase != Phase.Exiting && CheckFails(realDt)) return;

            if (_phase == Phase.Running)
            {
                Objective failed = Tracker.FirstFailed;
                if (failed != null)
                {
                    FailMission("objective_" + failed.Def.Id, "You failed: " + ctx.Text(failed.Def.Hud), false);
                    return;
                }
                if (Tracker.IsComplete) BeginExit();
            }
            if (_phase == Phase.Exiting && _queue.Idle && State == MissionState.Stage && Ctx == ctx && !LastScene(realDt)) GoNext();
        }

        private void BeginExit()
        {
            _phase = Phase.Exiting;
            Tracker.Stop();
            _queue.Start(Ctx.Stage.OnExit, Ctx);
        }

        // The scene that ends the mission (the last stage's on_exit begins it, his last answer leads to it, or it is the
        // outcome's own): the mission is passed when it is over, not in its first moment, which took the scene's camera and
        // its people away. Until then no clock runs and nothing fails; it ends with the scene or its skip, and at the latest
        // LastSceneExtraSeconds after the time its words take. The ending he saw is the one he gets: Pass takes this outcome.
        private bool LastScene(float dt)
        {
            MissionCtx ctx = Ctx;
            if (ExitTo() != "pass")
            {
                _endT = _endMax = 0;
                return false;
            }
            if (!_outcomeChosen)
            {
                _outcome = OutcomeOf(ctx);
                _outcomeChosen = true;
                if (_outcome != null)
                {
                    foreach (JToken t in _outcome.Actions)
                    {
                        if (!(t is JObject a) || (string)a["do"] != "play_cutscene") continue;
                        _outcomeScenes.Add((string)a["conversation"]);
                        Actions.Run(a, ctx);
                    }
                }
            }

            double words = 0;
            bool plays = false;
            foreach (ConversationDef c in ctx.Def.Conversations.Values)
            {
                if (c.Kind != "cutscene" || !Dialogue.IsQueuedOrPlaying(c.Id) || !EndsMission(c.Id)) continue;
                plays = true;
                foreach (LineDef l in c.Lines) words += Dialogue is SubtitleDialoguePlayer p ? p.LineSeconds(ctx.Text(l.Text)) : 8;
            }
            if (!plays)
            {
                _endT = _endMax = 0;
                return false;
            }
            if (_endMax <= 0) _endMax = LastSceneExtraSeconds + words;
            if ((_endT += dt) < _endMax) return true;
            Dialogue.StopAll();
            _endT = _endMax = 0;
            return false;
        }

        private bool EndsMission(string conversation)
        {
            if (_outcomeScenes.Contains(conversation)) return true;
            foreach (JToken t in Ctx.Stage.OnExit)
            {
                if (t is JObject a && ((string)a["do"] ?? "").StartsWith("play_", StringComparison.Ordinal) && (string)a["conversation"] == conversation) return true;
            }
            foreach (ConversationDef d in Ctx.Def.Conversations.Values)
            {
                if (!Ctx.Choices.TryGetValue(d.Id, out string taken)) continue;
                foreach (ChoiceDef c in d.Choices) if (c.Id == taken && c.Then == conversation) return true;
            }
            return false;
        }

        private void ClearLastScene()
        {
            _endT = _endMax = 0;
            _outcomeChosen = false;
            _outcome = null;
            _outcomeScenes.Clear();
        }

        private static OutcomeDef OutcomeOf(MissionCtx ctx)
        {
            foreach (OutcomeDef oc in ctx.Def.Outcomes)
            {
                if (oc.When == null || ctx.Eval(oc.When)) return oc;
            }
            return null;
        }

        // Where the stage goes: "next", else the first branch whose "if" is true; null when none fits.
        private string ExitTo()
        {
            StageDef stage = Ctx.Stage;
            if (stage.Next != null) return stage.Next;
            foreach (BranchDef b in stage.Branches) if (b.If == null || Ctx.Eval(b.If)) return b.Goto;
            return null;
        }

        private void GoNext()
        {
            StageDef stage = Ctx.Stage;
            string target = ExitTo();
            if (target == null)
            {
                FailMission("no_branch", "Mission error: no branch of stage " + stage.Id + " fits", false);
                return;
            }
            if (target == "pass") Pass();
            else if (target == "fail") FailMission("stage_" + stage.Id, "You failed.", false);
            else EnterStage(target);
        }

        // ------------------------------------------------------------ fail checks

        // Global fails first, then the stage's. Returns true when the mission failed.
        private bool CheckFails(float dt)
        {
            MissionCtx ctx = Ctx;
            if (CheckFailList(ctx.Def.GlobalFail, "g:", true, dt)) return true;
            StageDef stage = ctx.Stage;
            return stage != null && CheckFailList(stage.Fail, "s:", false, dt);
        }

        private bool CheckFailList(List<FailDef> list, string prefix, bool global, float dt)
        {
            for (int i = 0; i < list.Count; i++)
            {
                FailDef f = list[i];
                string key = prefix + f.Id;
                if (!Ctx.Eval(f.When))
                {
                    _warnLeft.Remove(key);
                    continue;
                }
                // The player's own death counts like a fail of the stage: after enough of them Skip is offered.
                bool never = global && (string)f.When?["type"] != "player_dead";
                if (f.WarnFirst == null)
                {
                    FailMission(f.Id, Ctx.Text(f.Reason), never);
                    return true;
                }
                if (!_warnLeft.TryGetValue(key, out double left))
                {
                    _warnLeft[key] = f.WarnSeconds;
                    Hub.Hud?.ShowWarning(Ctx.Text(f.WarnFirst), (float)f.WarnSeconds);
                    continue;
                }
                left -= dt;
                if (left <= 0)
                {
                    FailMission(f.Id, Ctx.Text(f.Reason), never);
                    return true;
                }
                _warnLeft[key] = left;
            }
            return false;
        }

        /// <summary>Seconds left before a warned fail check fails the mission, or -1 if it is not warned.</summary>
        public double WarnSecondsLeft(string failId)
        {
            if (_warnLeft.TryGetValue("g:" + failId, out double g)) return g;
            if (_warnLeft.TryGetValue("s:" + failId, out double s)) return s;
            return -1;
        }

        private void FailMission(string failId, string reason, bool global)
        {
            if (InLastScene) return; // he has done it all: the last scene plays
            MissionCtx ctx = Ctx;
            State = MissionState.Failed;
            CueActions.GiveBack(ctx);
            Tracker.Stop();
            Dialogue.StopAll();
            _queue.Clear();
            _warnLeft.Clear();
            HideHudTimers();
            _failWasGlobal = global;

            string cpStage = ctx.CheckpointStage ?? ctx.Def.StartStage;
            int fails = Log.AddFail(ctx.Def.Id, cpStage);
            CanSkip = ComputeCanSkip(ctx, fails);

            LastResult = new MissionResult { MissionId = ctx.Def.Id, Passed = false, FailId = failId, FailReason = reason };
            Logger?.Invoke("[missions] " + ctx.Def.Id + " failed (" + failId + "): " + reason);
            Hub.Bus.Publish(new MissionFailed { MissionId = ctx.Def.Id, FailId = failId, Reason = reason, CanSkip = CanSkip });

            // Death in a job with wake_at_healer: no fail screen, the hero wakes at a healer.
            if (ctx.PlayerDead && ctx.Def.Retry.OnDeath == "wake_at_healer" && State == MissionState.Failed && Ctx == ctx)
            {
                string hero = ctx.HeroId;
                Quit();
                Hub.Bus.Publish(new WakeAtHealer { HeroId = hero });
            }
        }

        // Skip is offered after skip_after_fails fails at the same checkpoint, never for a global
        // fail (leaving, hurting someone; the player's own death is not one: CheckFailList), and
        // never over a story-critical choice.
        private bool ComputeCanSkip(MissionCtx ctx, int fails)
        {
            int need = ctx.Def.Retry.SkipAfterFails;
            if (need <= 0 || fails < need || _failWasGlobal) return false;
            StageDef s = ctx.Stage;
            if (s == null || s.Next == "fail") return false;
            foreach (ObjectiveDef o in s.Objectives)
            {
                if (o.Type == "choose" && (o.PBool("cannot_skip") || o.PBool("great_choice"))) return false;
            }
            return true;
        }

        // ------------------------------------------------------------ skip journey (params.fast_travel_after_km)

        /// <summary>The open travel leg whose journey can be skipped now (see JourneyLeg), or null.</summary>
        public Objective OpenJourney(string objectiveId = null)
        {
            if (State != MissionState.Stage || Ctx == null || _phase != Phase.Running) return null;
            foreach (Objective o in Tracker.Active)
            {
                if (o.State != ObjectiveState.Active || o.Journey == null) continue;
                if (objectiveId != null && o.Def.Id != objectiveId) continue;
                if (o.Journey.IsOpen(Ctx)) return o;
            }
            return null;
        }

        /// <summary>
        /// Skips the rest of a travel leg (JourneyLeg): puts the player at its end, lets game time
        /// pass for the road left, sends JourneySkipped (the world brings the escorted target and the
        /// vehicle along) and counts the objective as done. False when no leg is open.
        /// </summary>
        public bool SkipJourney(string objectiveId = null)
        {
            Objective o = OpenJourney(objectiveId);
            if (o == null) return false;
            MissionCtx ctx = Ctx;
            JourneyLeg leg = o.Journey;
            if (!ctx.TryResolveLocation(leg.Destination, out WorldPos goal)) return false;
            double km = ctx.PlayerPosition.FlatDistanceKm(goal);
            double minutes = leg.GameMinutesFor(km, leg.IsMounted(ctx));

            var carry = new List<string>();
            if ((o.Def.Type == "escort" || o.Def.Type == "follow") && o.Def.Target != null)
            {
                foreach (SpawnedEntity e in ctx.EntitiesFor(o.Def.Target)) carry.Add(e.EntityId);
                if (carry.Count == 0) carry.Add(ctx.EntityIdOf(o.Def.Target));
            }
            if (!string.IsNullOrEmpty(ctx.PlayerVehicle)) carry.Add(ctx.PlayerVehicle);

            Hub.World?.TeleportPlayer(goal, Hub.World.PlayerHeadingDeg);
            Hub.Clock?.AdvanceGameMinutes(minutes);
            leg.Skipped = true;
            Logger?.Invoke("[missions] " + ctx.Def.Id + ": journey of " + o.Def.Id + " skipped (" + km.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) + " km)");
            Hub.Bus.Publish(new JourneySkipped
            {
                MissionId = ctx.Def.Id, ObjectiveId = o.Def.Id, LocationId = leg.Destination,
                Carry = carry.ToArray(), GameMinutes = minutes, SkippedKm = km,
            });
            o.CompleteBySkip();
            // Move on at once when that was the last objective: no fail check may see the escorted
            // target "left behind" before the world has brought it along.
            if (Ctx == ctx && _phase == Phase.Running && Tracker.IsComplete) BeginExit();
            return true;
        }

        // ------------------------------------------------------------ player choices after a fail

        /// <summary>Retry from the last checkpoint (or from the start when retry.from is "start").</summary>
        public bool Retry()
        {
            if (State != MissionState.Failed || Ctx == null) return false;
            MissionCheckpoint cp = Ctx.Def.Retry.From == "start" ? _startCp : (_cp ?? _startCp);
            RestoreTo(cp);
            EnterStage(cp.StageId);
            return true;
        }

        /// <summary>Skip the part that failed: the failed stage counts as done and the mission goes on.</summary>
        public bool Skip()
        {
            if (State != MissionState.Failed || !CanSkip || Ctx == null) return false;
            StageDef s = Ctx.Stage;
            foreach (ObjectiveDef o in s.Objectives) Ctx.DoneObjectives.Add(o.Id);
            State = MissionState.Stage;
            CanSkip = false;
            _warnLeft.Clear();
            Ctx.PlayerDead = Ctx.PlayerLying = false;
            Ctx.ClocksForSkip();
            BeginExit();
            if (_queue.Idle && !LastScene(0)) GoNext();
            return true;
        }

        /// <summary>Gives up the failed mission: everything it changed is put back, it stays available.</summary>
        public bool Quit()
        {
            if (Ctx == null || (State != MissionState.Failed && State != MissionState.Stage)) return false;
            EndMission(false);
            return true;
        }

        /// <summary>Stops any running mission at once (story switch, loading a save). Like Quit.</summary>
        public void Abort()
        {
            if (Ctx == null) return;
            EndMission(false);
        }

        // Puts the world and the mission state back to a snapshot and spawns its entities again.
        private void RestoreTo(MissionCheckpoint cp)
        {
            MissionCtx ctx = Ctx;
            CueActions.GiveBack(ctx);
            Tracker.Stop();
            Dialogue.StopAll();
            _queue.Clear();
            _warnLeft.Clear();
            HideHudTimers();
            ClearMissionBlips(ctx);

            ctx.Cleanup.DespawnAll(Hub.Npcs, Hub.World, null);
            ctx.RestoreCheckpoint(cp);
            ctx.CheckpointStage = cp.StageId;

            // Spawn what was there at the checkpoint, fresh (so hurt or dead NPCs are whole again),
            // and give each its last task again.
            var tasksDone = new HashSet<JObject>();
            foreach (SpawnedEntity e in cp.Entities) Actions.Spawn(e.SpawnAction, ctx);
            foreach (SpawnedEntity e in cp.Entities)
            {
                if (e.LastTaskAction != null && tasksDone.Add(e.LastTaskAction)) Actions.Run(e.LastTaskAction, ctx);
            }
        }

        // ------------------------------------------------------------ pass and cleanup

        private void Pass()
        {
            MissionCtx ctx = Ctx;
            MissionDef def = ctx.Def;
            State = MissionState.Passed;

            var result = new MissionResult { MissionId = def.Id, Passed = true };
            foreach (MedalDef md in def.Medals)
            {
                if (md.Check != null && ctx.Eval(md.Check)) result.Medals.Add(md.Id);
            }
            OutcomeDef outcome = _outcomeChosen ? _outcome : OutcomeOf(ctx);
            result.OutcomeId = outcome?.Id;

            ApplyRewards(def.Rewards, ctx);
            if (outcome != null)
            {
                ApplyRewards(outcome.Rewards, ctx);
                foreach (JToken t in outcome.Actions)
                {
                    // Its scene was played before the pass (LastScene).
                    if (t is JObject a && !((string)a["do"] == "play_cutscene" && _outcomeScenes.Contains((string)a["conversation"] ?? ""))) Actions.Run(a, ctx);
                }
            }

            GameClock clock = Hub.Clock;
            if (ctx.IsReplay) Log.RecordReplay(def.Id, result.Medals, (int)ctx.ElapsedSeconds);
            else Log.MarkPassed(def.Id, ctx.HeroId, clock != null ? clock.Day : 1, clock != null ? clock.AbsoluteMinute : 0,
                result.Medals, result.OutcomeId, (int)ctx.ElapsedSeconds);
            LastResult = result;
            Hub.Bus.Publish(new MissionPassed { MissionId = def.Id, OutcomeId = result.OutcomeId, Medals = result.Medals.ToArray(), Replay = ctx.IsReplay });

            EndMission(true);
            if (!ctx.IsReplay) Hub.Save?.AutoSave("mission passed: " + def.Id);
        }

        /// <summary>
        /// Gives the "rewards" object of a mission or outcome: money, cattle, grain, XP, Dharma,
        /// standing, skill XP, items, unlocks and flags.
        /// </summary>
        public void ApplyRewards(JObject r, MissionCtx ctx)
        {
            if (r == null) return;
            IInventory inv = Hub.Inventory;
            double nishka = MissionParser.Num(r, "nishka", 0) + MissionParser.Num(r, "krishnala", 0) / 100.0;
            if (nishka != 0)
            {
                if (inv != null) inv.AddNishka(ctx.HeroId, nishka);
                else ctx.WarnOnce("no IInventory: money reward lost");
            }
            int v;
            if ((v = MissionParser.Int(r, "cattle", 0)) != 0) ctx.AddCattle(v);
            if ((v = MissionParser.Int(r, "grain_measures", 0)) != 0) ctx.AddGrain(v);
            if ((v = MissionParser.Int(r, "xp", 0)) != 0) ctx.AddXp(v);
            if ((v = MissionParser.Int(r, "dharma", 0)) != 0) ctx.AddDharma(v);
            if (r["standing"] is JObject st)
            {
                foreach (JProperty p in st.Properties()) ctx.AddStanding(p.Name, (int)p.Value);
            }
            if (r["skill_xp"] is JObject sx)
            {
                foreach (JProperty p in sx.Properties()) ctx.AddSkillXp(p.Name, (int)p.Value);
            }
            if (r["items"] is JArray items && inv != null)
            {
                foreach (JToken t in items) inv.Give(ctx.HeroId, (string)t, 1);
            }
            if (r["unlocks"] is JArray unlocks)
            {
                foreach (JToken t in unlocks)
                {
                    string u = (string)t;
                    if (u == null) continue;
                    if (u.StartsWith("area:", StringComparison.Ordinal)) ActionExec.OpenArea(u.Substring(5), ctx);
                    else ActionExec.Unlock(u, ctx);
                }
            }
            if (r["flags"] is JObject flags)
            {
                foreach (JProperty p in flags.Properties()) ctx.SetFlag(p.Name, p.Value);
            }
        }

        // CLEANUP: despawn (keeping cleanup.keep after a pass), stop timers, clear HUD.
        // After a quit, everything the mission changed is put back to how it was at the start.
        private void EndMission(bool passed)
        {
            MissionCtx ctx = Ctx;
            State = MissionState.Cleanup;
            CueActions.GiveBack(ctx);
            ClearLastScene();
            Tracker.Stop();
            // A pass lets the conversations it started finish (the final stage's on_exit and the
            // outcome actions play them right before the pass; stopping them here cut them off
            // after their first line). Quit / abort stop them.
            if (!passed) Dialogue.StopAll();
            _queue.Clear();
            _warnLeft.Clear();
            HideHudTimers();
            ClearMissionBlips(ctx);
            Hub.Hud?.SetObjective(null);

            ICollection<string> keep = null;
            if (passed && !ctx.IsReplay) keep = ctx.Def.CleanupDespawn ? (ICollection<string>)ctx.Def.CleanupKeep : AllLocalIds(ctx);
            ctx.Cleanup.DespawnAll(Hub.Npcs, Hub.World, keep);

            if (ctx.IsReplay && _replayCp != null) ctx.RestoreCheckpoint(_replayCp); // the sandbox: put everything back
            else if (!passed && _startCp != null) ctx.RestoreCheckpoint(_startCp);
            if (passed && !ctx.IsReplay && !ctx.Def.Player.KeepLoadoutAfter && Hub.Inventory != null)
            {
                foreach (string item in ctx.Def.Player.Loadout) Hub.Inventory.Take(ctx.HeroId, item, 1);
            }

            if (!passed && LastResult == null) LastResult = new MissionResult { MissionId = ctx.Def.Id, Passed = false, FailId = "quit" };
            LastCtx = ctx;
            Ctx = null;
            _cp = null;
            _cpJson = null;
            _startCp = null;
            _replayCp = null;
            CanSkip = false;
            State = MissionState.Idle;
            Hub.Bus.Publish(new MissionEnded { MissionId = ctx.Def.Id, Passed = passed, Replay = ctx.IsReplay });
        }

        private static HashSet<string> AllLocalIds(MissionCtx ctx)
        {
            var all = new HashSet<string>(StringComparer.Ordinal);
            foreach (SpawnedEntity e in ctx.Cleanup.Items) if (e.LocalId != null) all.Add(e.LocalId);
            return all;
        }

        private void ClearMissionBlips(MissionCtx ctx)
        {
            if (Hub.Hud != null) foreach (string id in ctx.Blips) Hub.Hud.ClearBlip(id);
            ctx.Blips.Clear();
        }

        // ------------------------------------------------------------ HUD timers

        // The HUD shows a count-down for a running timer when running out of it fails the
        // mission (a timer_expired in a fail check). Medal timers stay hidden.
        private void UpdateHudTimers()
        {
            IHud hud = Hub.Hud;
            if (hud == null) return;
            foreach (var kv in Ctx.Timers)
            {
                bool show = kv.Value.Running && IsFailTimer(kv.Key);
                if (show)
                {
                    hud.ShowTimer(kv.Key, Tracker.HudText ?? "", (float)kv.Value.Left);
                    _hudTimers.Add(kv.Key);
                }
                else if (_hudTimers.Remove(kv.Key)) hud.HideTimer(kv.Key);
            }
        }

        private bool IsFailTimer(string timer)
        {
            foreach (FailDef f in Ctx.Def.GlobalFail) if (UsesTimer(f.When, timer)) return true;
            StageDef s = Ctx.Stage;
            if (s != null) foreach (FailDef f in s.Fail) if (UsesTimer(f.When, timer)) return true;
            return false;
        }

        private static bool UsesTimer(JObject c, string timer)
        {
            if (c == null) return false;
            if (MissionParser.Str(c, "type") == "timer_expired" && MissionParser.Str(c, "timer") == timer) return true;
            if (c["of"] is JArray of) foreach (JToken t in of) if (UsesTimer(t as JObject, timer)) return true;
            return false;
        }

        private void HideHudTimers()
        {
            if (Hub.Hud != null) foreach (string id in _hudTimers) Hub.Hud.HideTimer(id);
            _hudTimers.Clear();
        }

        // ------------------------------------------------------------ save (body.missions)

        public string SaveKey => "missions";

        /// <summary>Writes passed, fails and the active mission's last checkpoint into body.missions.</summary>
        public void Capture(JObject body)
        {
            JObject missions = body["missions"] as JObject;
            if (missions == null)
            {
                missions = new JObject();
                body["missions"] = missions;
            }
            Log.WriteTo(missions);
            // A replay is never saved as the active mission: loading puts the player back in the canon game.
            if (Ctx != null && !Ctx.IsReplay && (State == MissionState.Stage || State == MissionState.Failed))
            {
                JObject active = _cpJson != null ? (JObject)_cpJson.DeepClone()
                    : new JObject { ["id"] = Ctx.Def.Id, ["checkpoint_stage"] = Ctx.Def.StartStage };
                missions["active"] = active;
            }
            else missions["active"] = null;
        }

        /// <summary>
        /// Lets a save see the hero as he was at the checkpoint it goes on from (or before the replay, which is not saved):
        /// with the numbers of now, what the stage gave before the save was given twice.
        /// </summary>
        public void AsSaved(Action capture)
        {
            MissionCheckpoint cp = Ctx == null || (State != MissionState.Stage && State != MissionState.Failed) ? null
                : Ctx.IsReplay ? _replayCp : _cp ?? _startCp;
            if (cp == null) capture();
            else Ctx.AsAtCheckpoint(cp, capture);
        }

        /// <summary>Reads body.missions. If a mission was active, it continues from its checkpoint.</summary>
        public void Restore(JObject body)
        {
            Abort();
            JObject missions = body?["missions"] as JObject;
            Log.ReadFrom(missions);
            if (missions?["active"] is JObject active) Resume(active);
        }

        /// <summary>
        /// Continues a mission from a saved checkpoint (body.missions.active). The save does not
        /// list the mission's NPCs, so the setup actions (spawns, tasks, time, weather) of the
        /// stages before the checkpoint stage are run again, in file order.
        /// </summary>
        public bool Resume(JObject active)
        {
            if (State != MissionState.Idle) return false;
            string id = (string)active["id"];
            MissionDef def = Db.Get(id);
            string stageId = (string)active["checkpoint_stage"];
            if (def == null || def.GetStage(stageId) == null)
            {
                Logger?.Invoke("[missions] cannot resume " + id + " at " + stageId);
                return false;
            }
            Ctx = NewCtx(def);
            State = MissionState.Starting;
            _resuming = true;
            try
            {
                foreach (StageDef s in def.Stages)
                {
                    if (s.Id == stageId) break;
                    Ctx.StagesReached.Add(s.Id);
                    foreach (JToken t in s.OnEnter) RunSetupAction(t as JObject);
                    foreach (JToken t in s.OnExit) RunSetupAction(t as JObject);
                }
                Ctx.ApplyActiveJson(active);
                _startCp = Ctx.TakeCheckpoint(stageId);
                Ctx.CheckpointStage = stageId;
                Hub.Bus.Publish(new MissionStarted { MissionId = def.Id });
                EnterStage(stageId);
            }
            finally
            {
                _resuming = false;
            }
            return true;
        }

        private static readonly HashSet<string> SetupActions = new HashSet<string>(StringComparer.Ordinal)
        {
            "spawn_npc", "spawn_prop", "despawn", "set_npc_task", "set_time", "set_weather",
        };

        private void RunSetupAction(JObject a)
        {
            if (a != null && SetupActions.Contains(MissionParser.Str(a, "do") ?? "")) Actions.Run(a, Ctx);
        }

        public void Dispose()
        {
            foreach (IDisposable s in _subs) s.Dispose();
            _subs.Clear();
            if (_ownsDialogue && Dialogue is IDisposable d) d.Dispose();
        }
    }
}
