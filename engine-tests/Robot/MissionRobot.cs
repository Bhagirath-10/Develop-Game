using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Rathayuga.Tests.Missions;

namespace Rathayuga.Tests.Robot
{
    /// <summary>
    /// The mission robot: plays ONE mission file headless, the way a player would, and says how
    /// it ended (passed / failed / stuck / exception) and why.
    ///
    /// For each play it makes a fresh FakeWorld, lays the mission's loc_ places out on a small
    /// grid (there is no locations.json yet), sets up what availability.requires asks for
    /// (flags, passed missions, chapter, hero, hours ...), starts the mission with
    /// MissionRunner.Start and then, every step of Dt seconds:
    ///
    /// 1. answers waiting choice conversations (variant k takes the k-th offered reply);
    /// 2. looks at every open objective of the stage and does what a player would: walk to
    ///    go_to / reach_unseen / deliver places, greet talk_to targets, pick up collect targets,
    ///    knock down defeat targets, stay with follow / escort targets, win minigames, races,
    ///    recitals and target shooting, choose approaches and crew, switch hero for wait ... ;
    /// 3. plays the world: walk_to NPCs walk to their place and report NpcArrived, follow_player
    ///    NPCs (and things the robot leads on an escort) stay with the player;
    /// 4. ticks the game clock and the runner.
    ///
    /// A play ends when the runner is idle again (passed), failed, or when nothing moved on for
    /// IdleSeconds (plus the longest timer or objective time of the stage): stuck. MaxSteps and
    /// MaxSimSeconds stop any endless loop.
    ///
    /// Things the world would do that are not modelled yet (NPC routes, world-tagged enemy
    /// groups ...) are assumed and written to RobotRun.Notes, never silently.
    /// </summary>
    public sealed class MissionRobot
    {
        public float Dt = 0.5f;
        public double IdleSeconds = 600;
        public double MaxSimSeconds = 8 * 3600;
        public int MaxSteps = 80000;
        /// <summary>Plays per mission at most (variant 0 = first reply everywhere, 1 = second ...).</summary>
        public int MaxVariants = 4;
        public double PlayerSpeedMps = 15;
        public double NpcSpeedMps = 8;
        /// <summary>Distance between two loc_ places on the robot's grid.</summary>
        public double LocationSpacingM = 12;
        /// <summary>
        /// Real places (game/world/locations.json) instead of the grid, or null for the grid. Places
        /// it does not know still go on the grid, next to the real ones.
        /// </summary>
        public Rathayuga.World.LocationDb Places;
        /// <summary>Records a trace of events and log lines in RobotRun.Trace (debugging).</summary>
        public bool Trace;

        private readonly MissionDb _db;

        public MissionRobot(MissionDb db)
        {
            _db = db ?? throw new ArgumentNullException(nameof(db));
        }

        /// <summary>Plays the mission once per variant (one per reply of the widest choice, at most MaxVariants).</summary>
        public RobotMissionResult Play(MissionDef def)
        {
            var res = new RobotMissionResult { MissionId = def.Id, Kind = def.Kind };
            foreach (string e in _db.Errors)
            {
                if (e.StartsWith(def.Id + " ", StringComparison.Ordinal) || e.StartsWith(def.Id + ":", StringComparison.Ordinal) ||
                    e.Contains("/" + def.Id + ".json")) res.LoadErrors.Add(e);
            }
            RobotRun first = PlayOnce(def, 0);
            res.Runs.Add(first);
            int variants = Math.Min(MaxVariants, Math.Max(1, first.MaxChoices));
            for (int v = 1; v < variants; v++) res.Runs.Add(PlayOnce(def, v));
            // One more play as a Cruel hero when the file has anything only low Dharma opens.
            if (LowDharmaPlays && LowestDharmaGate(def) != null) res.Runs.Add(PlayOnce(def, 0, lowDharma: true));
            CheckUnplayedObjectiveConversations(def, res);
            return res;
        }

        // params.conversation on an objective that is not watch_cutscene / choose is not played by the
        // engine. When its stage was reached in some play and the conversation never started, the
        // player never hears it.
        private static void CheckUnplayedObjectiveConversations(MissionDef def, RobotMissionResult res)
        {
            foreach (StageDef s in def.Stages)
            {
                if (!res.Runs.Exists(r => r.Path.Contains(s.Id))) continue;
                foreach (ObjectiveDef o in s.Objectives)
                {
                    string conv = o.P("conversation");
                    if (conv == null || o.Type == "watch_cutscene" || o.Type == "choose" || Conditional.Has(o.Raw)) continue;          // ("if": it may be left out in every play)
                    if (res.Runs.Exists(r => r.Heard.Contains(conv))) continue;
                    res.Runs[0].Problem(RobotCause.Data, "stages[" + s.Id + "].objectives[" + o.Id + "].params.conversation",
                        "conversation " + conv + " is never played: the engine plays params.conversation only for watch_cutscene and choose, not for " + o.Type,
                        "play it with {\"do\": \"play_dialogue\", \"conversation\": \"" + conv + "\"} in the stage's on_enter (or on_exit), or add a watch_cutscene objective for it");
                }
            }
        }

        /// <summary>
        /// The lowest dharma_at_most value anywhere in the mission (availability, choice requires,
        /// outcome when, fail checks ...), or null when nothing in it needs a low Dharma.
        /// </summary>
        public static int? LowestDharmaGate(MissionDef def)
        {
            int? low = null;
            foreach (JObject c in def.Raw.Descendants().OfType<JObject>())
            {
                if ((string)c["type"] != "dharma_at_most") continue;
                int v = (int)Math.Floor(MissionParser.Num(c, "value", 0));
                if (low == null || v < low) low = v;
            }
            return low;
        }

        /// <summary>Plays each mission that has a dharma_at_most gate once more as a Cruel hero (see PlayOnce).</summary>
        public bool LowDharmaPlays = true;

        /// <summary>
        /// One play. With lowDharma the hero starts at the lowest dharma_at_most value of the file
        /// (a Cruel hero) after the usual set-up, and in every choice conversation takes a reply that
        /// only low Dharma offers when there is one (else the variant's reply as usual).
        /// </summary>
        public RobotRun PlayOnce(MissionDef def, int variant, bool lowDharma = false)
        {
            var run = new RobotRun { MissionId = def.Id, Variant = variant, LowDharma = lowDharma };
            Session s = null;
            try
            {
                s = new Session(this, def, variant, run);
                s.Setup();
                s.Loop();
                run.DharmaAtEnd = s.W.Dharma(s.W.ActiveHeroId);
                run.Approach = s.W.Flags.Get("approach") is JValue av && av.Type == JTokenType.String ? (string)av : null;
            }
            catch (Exception ex)
            {
                run.Outcome = RobotOutcome.Exception;
                run.StageId = s?.Runner?.Ctx?.StageId ?? run.StageId;
                run.Exception = Describe(ex);
            }
            finally
            {
                s?.Dispose();
            }
            return run;
        }

        private static string Describe(Exception ex)
        {
            Exception e = ex;
            while (e is EventHandlerException && e.InnerException != null) e = e.InnerException;
            string[] frames = (e.StackTrace ?? "").Split('\n').Select(l => l.Trim()).Where(l => l.Length > 0).Take(4).ToArray();
            return e.GetType().Name + ": " + e.Message + " | " + string.Join(" | ", frames);
        }

        // ================================================================== one play

        private sealed class Bot
        {
            /// <summary>Robot seconds spent on this objective.</summary>
            public double T;
            public int Sent;
            public bool Did;
            public string Why;
            public RobotCause Cause;
            public string Field;
            public string Problem;
            public string Fix;
            public WorldPos? Start;
            /// <summary>Works with his hands at the place: nothing else moves him.</summary>
            public bool Holds;

            public void Set(string why) { Why = why; Cause = RobotCause.Unknown; Problem = null; }

            public void Data(string why, string field, string problem, string fix)
            {
                Why = why;
                Cause = RobotCause.Data;
                Field = field;
                Problem = problem;
                Fix = fix;
            }
        }

        private sealed class Session : IDisposable
        {
            private readonly MissionRobot _r;
            private readonly MissionDef _def;
            private readonly int _variant;
            private readonly RobotRun _run;

            public FakeWorld W;
            public ServiceHub Hub;
            public MissionLog Log;
            public MissionRunner Runner;

            private readonly List<IDisposable> _subs = new List<IDisposable>();
            private readonly List<ChoiceOffered> _pending = new List<ChoiceOffered>();
            private readonly Dictionary<Objective, Bot> _bots = new Dictionary<Objective, Bot>();
            private readonly HashSet<string> _downed = new HashSet<string>(StringComparer.Ordinal);
            private readonly Dictionary<string, int> _arrivedAt = new Dictionary<string, int>(StringComparer.Ordinal);
            private readonly HashSet<string> _led = new HashSet<string>(StringComparer.Ordinal);
            private readonly List<string> _sessionWhy = new List<string>();
            private readonly List<string> _logLines = new List<string>();
            private double _t;

            private void T(string line)
            {
                if (_r.Trace) _run.Trace.Add(_t.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) + " " + line);
            }

            public Session(MissionRobot robot, MissionDef def, int variant, RobotRun run)
            {
                _r = robot;
                _def = def;
                _variant = variant;
                _run = run;
            }

            // ------------------------------------------------------------ setup

            public void Setup()
            {
                W = new FakeWorld(new ServiceHub(seed: 7));
                Hub = W.Hub;
                Log = new MissionLog();
                Runner = new MissionRunner(Hub, _r._db, Log) { Logger = _logLines.Add };
                _subs.Add(Hub.Bus.Subscribe<ChoiceOffered>(e => _pending.Add(e)));
                _subs.Add(Hub.Bus.Subscribe<StageStarted>(e => _run.Path.Add(e.StageId)));
                _subs.Add(Hub.Bus.Subscribe<DialogueStarted>(e => _run.Heard.Add(e.Conversation)));
                if (_r.Trace)
                {
                    Runner.Logger = l => { _logLines.Add(l); T("log " + l); };
                    _subs.Add(Hub.Bus.Subscribe<StageStarted>(e => T("stage " + e.StageId)));
                    _subs.Add(Hub.Bus.Subscribe<ObjectiveCompleted>(e => T("done " + e.ObjectiveId)));
                    _subs.Add(Hub.Bus.Subscribe<DialogueStarted>(e => T("talk start " + e.Conversation)));
                    _subs.Add(Hub.Bus.Subscribe<DialogueFinished>(e => T("talk end " + e.Conversation)));
                    _subs.Add(Hub.Bus.Subscribe<ChoiceMade>(e => T("chose " + e.Conversation + "=" + e.ChoiceId)));
                    _subs.Add(Hub.Bus.Subscribe<MissionFailed>(e => T("FAILED " + e.FailId + ": " + e.Reason)));
                }

                LayOutLocations();
                string start = _def.Trigger.Location ?? _def.Giver.Location;
                if (start != null && W.Locations.TryGetValue(start, out WorldPos sp)) W.PlayerPosition = sp.OffsetM(0, -1);

                if (_def.Player.StartAs != null && _def.Player.StartAs != "hero") W.ActiveHeroId = _def.Player.StartAs;
                W.Chapter = Math.Max(1, _def.Chapter);
                if (_def.Availability.HasHours) SetHour(_def.Availability.HoursFrom + 0.25);
                else if (_def.Trigger.HasHours) SetHour(_def.Trigger.HoursFrom + 0.25);

                for (int i = 0; i < _def.Availability.Requires.Count; i++) Satisfy(_def.Availability.Requires[i], true);
                if (_def.Trigger.Type == "mission_passed" && _def.Trigger.Mission != null) MarkPassed(_def.Trigger.Mission);

                // The approach this variant will choose: set up what it requires (its prep missions).
                if (_def.Approaches.Count > 0 && _def.Raw["approaches"] is JArray aps)
                {
                    _run.MaxChoices = Math.Max(_run.MaxChoices, _def.Approaches.Count);
                    JObject ap = aps.OfType<JObject>().FirstOrDefault(a => (string)a["id"] == ApproachForVariant());
                    if (ap?["requires"] is JArray req) foreach (JToken c in req) if (c is JObject co) Satisfy(co, true);
                }

                if (_run.LowDharma)
                {
                    int low = LowestDharmaGate(_def) ?? -21;
                    // Never above what the set-up already needed (an availability gate may ask for less).
                    SetDharma(Math.Min(low, W.Dharma(W.ActiveHeroId)));
                    _run.DharmaAtStart = W.Dharma(W.ActiveHeroId);
                    _lowGated = LowDharmaReplies(_def);
                    foreach (JObject c in _def.Availability.Requires)
                    {
                        if (c.DescendantsAndSelf().OfType<JObject>().Any(x => (string)x["type"] == "dharma_at_most"))
                            _run.LowDharmaReached.Add("availability " + c.ToString(Formatting.None) + (SetupCtx.Eval(c) ? " (open)" : " (still closed)"));
                    }
                }
                _run.DharmaAtStart = W.Dharma(W.ActiveHeroId);

                CheckAvailable();
                if (!Runner.Start(_def.Id)) throw new InvalidOperationException("MissionRunner.Start(" + _def.Id + ") returned false");
            }

            /// <summary>"conversation=choice" of every reply whose requires asks for dharma_at_most.</summary>
            private HashSet<string> _lowGated = new HashSet<string>(StringComparer.Ordinal);

            private static HashSet<string> LowDharmaReplies(MissionDef def)
            {
                var set = new HashSet<string>(StringComparer.Ordinal);
                if (!(def.Raw["dialogue"] is JArray convs)) return set;
                foreach (JObject conv in convs.OfType<JObject>())
                {
                    if (!(conv["choices"] is JArray choices)) continue;
                    foreach (JObject ch in choices.OfType<JObject>())
                    {
                        JToken req = ch["requires"];
                        if (req == null) continue;
                        bool low = (req is JObject ro && (string)ro["type"] == "dharma_at_most") ||
                                   (req is JContainer rc && rc.Descendants().OfType<JObject>().Any(x => (string)x["type"] == "dharma_at_most"));
                        if (low) set.Add((string)conv["id"] + "=" + (string)ch["id"]);
                    }
                }
                return set;
            }

            /// <summary>Whether the reply's effects set the flag "approach" to this approach id.</summary>
            private bool ReplySetsApproach(string conversation, string choiceId, string approach)
            {
                if (!(_def.Raw["dialogue"] is JArray convs)) return false;
                JObject conv = convs.OfType<JObject>().FirstOrDefault(x => (string)x["id"] == conversation);
                JObject ch = (conv?["choices"] as JArray)?.OfType<JObject>().FirstOrDefault(x => (string)x["id"] == choiceId);
                return ch?["effects"] is JArray fx && fx.OfType<JObject>().Any(a => (string)a["do"] == "set_flag" && (string)a["flag"] == "approach" && (string)a["value"] == approach);
            }

            private string ApproachForVariant()
            {
                if (_def.Approaches.Count == 0) return null;
                return _def.Approaches[Math.Min(_variant, _def.Approaches.Count - 1)];
            }

            /// <summary>Every loc_ id of the file on a grid LocationSpacingM apart, in the order the file names them.</summary>
            private void LayOutLocations()
            {
                var ids = new List<string>();
                var seen = new HashSet<string>(StringComparer.Ordinal);
                void Walk(JToken t)
                {
                    switch (t.Type)
                    {
                        case JTokenType.Object:
                            foreach (JProperty p in ((JObject)t).Properties()) Walk(p.Value);
                            break;
                        case JTokenType.Array:
                            foreach (JToken c in (JArray)t) Walk(c);
                            break;
                        case JTokenType.String:
                            string s = (string)t;
                            if (s.StartsWith("loc_", StringComparison.Ordinal) && s.IndexOf(' ') < 0 && seen.Add(s)) ids.Add(s);
                            break;
                    }
                }
                Walk(_def.Raw);
                // Places the player must keep away from (a fail check "distance_less" / "player_in_area"
                // on them) go far west of the grid, further than the fail distance.
                var keepAway = new Dictionary<string, double>(StringComparer.Ordinal);
                foreach (FailDef f in _def.GlobalFail) KeepAway(f.When, keepAway);
                foreach (StageDef st in _def.Stages) foreach (FailDef f in st.Fail) KeepAway(f.When, keepAway);
                if (_r.Places != null)
                {
                    foreach (string id in ids)
                    {
                        if (_r.Places.TryResolve(id, out WorldPos real)) W.Locations[id] = new WorldPos(real.XKm, real.YKm);
                    }
                    ids.RemoveAll(W.Locations.ContainsKey);
                    // The rest on a grid around the first real place of the file.
                    WorldPos origin = W.Locations.Count > 0 ? W.Locations.Values.First() : new WorldPos(8.0, 8.0);
                    for (int i = 0; i < ids.Count; i++)
                    {
                        W.Locations[ids[i]] = origin.OffsetM(20 + (i % 5) * _r.LocationSpacingM, 20 + (i / 5) * _r.LocationSpacingM);
                        _run.Note("place " + ids[i] + " is not in locations.json; put next to the others");
                    }
                    return;
                }
                ids.RemoveAll(keepAway.ContainsKey);

                int side = Math.Max(1, (int)Math.Ceiling(Math.Sqrt(ids.Count)));
                for (int i = 0; i < ids.Count; i++)
                {
                    int x = i % side, y = i / side;
                    W.Locations[ids[i]] = new WorldPos(8.0 + x * _r.LocationSpacingM / 1000.0, 8.0 + y * _r.LocationSpacingM / 1000.0);
                }
                int k = 0;
                foreach (var kv in keepAway)
                {
                    double west = kv.Value + 60 + side * _r.LocationSpacingM;
                    W.Locations[kv.Key] = new WorldPos(8.0 - west / 1000.0, 8.0 + (k++) * _r.LocationSpacingM / 1000.0);
                }
            }

            private static void KeepAway(JObject c, Dictionary<string, double> into)
            {
                if (c == null) return;
                string type = MissionParser.Str(c, "type");
                if ((type == "any" || type == "all") && c["of"] is JArray of)
                {
                    foreach (JToken t in of) KeepAway(t as JObject, into);
                    return;
                }
                string loc = MissionParser.Str(c, "location");
                if (loc == null || MissionParser.Str(c, "entity") != null) return;
                double m = 0;
                if (type == "distance_less" && MissionParser.Str(c, "npc") == null) m = MissionParser.Num(c, "meters", 0);
                else if (type == "player_in_area") m = MissionParser.Num(c, "meters", 25);
                else return;
                into[loc] = Math.Max(m, into.TryGetValue(loc, out double old) ? old : 0);
            }

            private void SetHour(double hour)
            {
                hour = ((hour % 24) + 24) % 24;
                int h = (int)Math.Floor(hour);
                int m = Math.Min(59, (int)Math.Round((hour - h) * 60));
                Hub.Clock.SetTimeOfDay(h, m);
            }

            private void SetDharma(int value) => W.AddDharma(W.ActiveHeroId, value - W.Dharma(W.ActiveHeroId));

            private void MarkPassed(string mission) => Log.MarkPassed(mission, W.ActiveHeroId, 1, 0, null, null, 0);

            private MissionCtx _setupCtx;

            private MissionCtx SetupCtx => _setupCtx ?? (_setupCtx = new MissionCtx(_def, Hub, Log) { Conditions = Runner.Conditions, Actions = Runner.Actions });

            /// <summary>Makes a condition true (want) or false, the way earlier play would have.</summary>
            private void Satisfy(JObject c, bool want)
            {
                if (c == null) return;
                string type = MissionParser.Str(c, "type");
                JArray of = c["of"] as JArray;
                double v = MissionParser.Num(c, "value", 0);
                string hero = W.ActiveHeroId;
                switch (type)
                {
                    case "all":
                        if (of == null) return;
                        if (want) foreach (JToken x in of) Satisfy(x as JObject, true);
                        else if (of.Count > 0) Satisfy(of[0] as JObject, false);
                        return;
                    case "any":
                        if (of == null) return;
                        if (!want) foreach (JToken x in of) Satisfy(x as JObject, false);
                        else if (!of.OfType<JObject>().Any(x => SetupCtx.Eval(x)) && of.Count > 0) Satisfy(of[0] as JObject, true);
                        return;
                    case "not":
                        if (of == null) return;
                        if (want) foreach (JToken x in of) Satisfy(x as JObject, false);
                        else if (of.Count > 0) Satisfy(of[0] as JObject, true);
                        return;
                    case "flag":
                    {
                        string flag = MissionParser.Str(c, "flag");
                        JToken eq = c["equals"];
                        if (eq == null || eq.Type == JTokenType.Null) eq = true;
                        if (want) W.Flags.Set(flag, eq);
                        else if (eq.Type == JTokenType.Boolean) W.Flags.Set(flag, !(bool)eq);
                        else W.Flags.Set(flag, null);
                        return;
                    }
                    case "mission_passed":
                        if (want) MarkPassed(MissionParser.Str(c, "mission"));
                        return;
                    case "chapter_at_least":
                        W.Chapter = want ? Math.Max(W.Chapter, (int)v) : Math.Min(W.Chapter, (int)v - 1);
                        return;
                    case "kings_men_at_least":
                        W.SetKingsMenLevel(hero, want ? Math.Max((int)v, W.KingsMenLevel(hero)) : Math.Min(W.KingsMenLevel(hero), (int)v - 1));
                        return;
                    case "nishka_at_least":
                        if (want && W.Nishka(hero) < v) W.AddNishka(hero, v - W.Nishka(hero));
                        return;
                    case "has_item":
                    {
                        string item = MissionParser.Str(c, "item");
                        int need = Math.Max(1, (int)v);
                        if (want && W.Count(hero, item) < need) W.Give(hero, item, need - W.Count(hero, item));
                        return;
                    }
                    case "dharma_at_least":
                        // Raise Dharma to the value, or (want false) drop it just below.
                        if (want && W.Dharma(hero) < v) SetDharma((int)Math.Ceiling(v));
                        else if (!want && W.Dharma(hero) >= v) SetDharma((int)Math.Ceiling(v) - 1);
                        return;
                    case "dharma_at_most":
                        // Lower Dharma to the value (a Cruel hero, doc 02 B11), or (want false) lift it just above.
                        if (want && W.Dharma(hero) > v) SetDharma((int)Math.Floor(v));
                        else if (!want && W.Dharma(hero) <= v) SetDharma((int)Math.Floor(v) + 1);
                        return;
                    case "standing_at_least":
                    {
                        string org = MissionParser.Str(c, "org");
                        if (want && W.Standing(hero, org) < v) W.AddStanding(hero, org, (int)v - W.Standing(hero, org));
                        return;
                    }
                    case "skill_at_least":
                    {
                        string skill = MissionParser.Str(c, "skill");
                        if (want && W.Skill(hero, skill) < v) W.AddSkillXp(hero, skill, (int)v * 10 - W.SkillXp(hero, skill));
                        return;
                    }
                    case "level_at_least":
                        if (want && W.Level(hero) < v) W.AddXp(hero, ((int)v - 1) * 1000 - W.Xp(hero));
                        return;
                    case "time_between":
                        if (want) SetHour(MissionParser.Num(c, "from", 0) + 0.1);
                        return;
                }
                if (SetupCtx.Eval(c) != want) _run.Note("could not set up requirement " + c.ToString(Formatting.None));
            }

            private void CheckAvailable()
            {
                using (var tm = new TriggerManager(Hub, _r._db, Log, Runner))
                {
                    if (tm.IsAvailable(_def)) return;
                }
                var why = new List<string>();
                if (_def.Availability.HasHours && !ConditionEval.InHours(Hub.Clock.HourOfDay, _def.Availability.HoursFrom, _def.Availability.HoursTo)) why.Add("hours");
                for (int i = 0; i < _def.Availability.Requires.Count; i++)
                {
                    if (!SetupCtx.Eval(_def.Availability.Requires[i])) why.Add("availability.requires[" + i + "]");
                }
                _run.Note("not available after the robot's set-up (" + string.Join(", ", why) + "); started anyway");
            }

            // ------------------------------------------------------------ the loop

            public void Loop()
            {
                double lastProgress = 0;
                string lastSig = null;
                while (true)
                {
                    if (Runner.State == MissionState.Idle)
                    {
                        MissionResult r = Runner.LastResult;
                        _run.StageId = Runner.LastCtx?.StageId;
                        if (r != null && r.Passed)
                        {
                            _run.Outcome = RobotOutcome.Passed;
                            _run.OutcomeId = r.OutcomeId;
                            if (_run.LowDharma && LowDharmaOutcome(r.OutcomeId)) _run.LowDharmaReached.Add("outcome " + r.OutcomeId);
                            // Let the last conversations (final on_exit, outcome actions) play out.
                            for (double d = 0; Runner.Dialogue.Current != null && d < 300; d += _r.Dt)
                            {
                                AnswerChoices();
                                Runner.Tick(_r.Dt);
                            }
                        }
                        else
                        {
                            _run.Outcome = RobotOutcome.Failed;
                            _run.FailId = r?.FailId ?? "ended";
                            _run.FailReason = r?.FailReason;
                        }
                        break;
                    }
                    if (Runner.State == MissionState.Failed)
                    {
                        RecordFail();
                        break;
                    }
                    MissionCtx ctx = Runner.Ctx;
                    string sig = Signature(ctx);
                    if (sig != lastSig)
                    {
                        lastSig = sig;
                        lastProgress = _t;
                    }
                    bool capped = _run.Steps >= _r.MaxSteps || _t >= _r.MaxSimSeconds;
                    if (capped || _t - lastProgress > IdleLimit(ctx))
                    {
                        RecordStuck(ctx, capped ? "step / time cap reached" : null);
                        break;
                    }

                    AnswerChoices();
                    if (Runner.State != MissionState.Stage) continue;
                    ActOnObjectives();
                    SimulateWorld(_r.Dt);
                    Hub.Clock.Tick(_r.Dt);
                    Runner.Tick(_r.Dt);
                    _t += _r.Dt;
                    _run.Steps++;
                    _run.SimSeconds = _t;
                }
            }

            /// <summary>True when the outcome's "when" asks for dharma_at_most.</summary>
            private bool LowDharmaOutcome(string outcomeId)
            {
                if (outcomeId == null || !(_def.Raw["outcomes"] is JArray outs)) return false;
                JObject o = outs.OfType<JObject>().FirstOrDefault(x => (string)x["id"] == outcomeId);
                return o?["when"] is JObject w && w.DescendantsAndSelf().OfType<JObject>().Any(x => (string)x["type"] == "dharma_at_most");
            }

            private static string Signature(MissionCtx ctx)
            {
                if (ctx == null) return "-";
                int expired = ctx.Timers.Values.Count(t => t.Expired);
                return ctx.StageId + "|" + ctx.DoneObjectives.Count + "|" + ctx.FinishedConversations.Count + "|" +
                       ctx.Choices.Count + "|" + expired + "|" + ctx.Counters.Values.Sum();
            }

            private double IdleLimit(MissionCtx ctx)
            {
                double extra = 0;
                if (ctx?.Stage != null)
                {
                    foreach (ObjectiveDef o in ctx.Stage.Objectives) extra = Math.Max(extra, Duration(o));
                }
                if (ctx != null)
                {
                    foreach (MissionTimer t in ctx.Timers.Values) if (t.Running) extra = Math.Max(extra, t.Left);
                }
                return _r.IdleSeconds + extra;
            }

            private static double Duration(ObjectiveDef o) => o.TimeLimitS > 0 ? o.TimeLimitS : o.PNum("seconds", 0);

            // ------------------------------------------------------------ choices

            private void AnswerChoices()
            {
                if (_pending.Count == 0) return;
                var list = new List<ChoiceOffered>(_pending);
                _pending.Clear();
                foreach (ChoiceOffered c in list)
                {
                    int n = c.ChoiceIds?.Length ?? 0;
                    _run.MaxChoices = Math.Max(_run.MaxChoices, n);
                    if (n == 0)
                    {
                        string field = "dialogue[" + c.Conversation + "].choices[*].requires";
                        _sessionWhy.Add("conversation " + c.Conversation + " offers no reply: every choice's requires is false");
                        _run.Problem(RobotCause.Data, field, "no reply of " + c.Conversation + " is allowed at this point, so it waits for ever",
                            "give at least one choice no 'requires' (or one that is always true here)");
                        continue;
                    }
                    string pick = c.ChoiceIds[Math.Min(_variant, n - 1)];
                    // a reply that sets the flag "approach" (a plan made in talk, schema: approaches): the one of this
                    // variant's approach when it is offered, so every approach gets its play
                    string way = ApproachForVariant();
                    string wayReply = way == null ? null : c.ChoiceIds.FirstOrDefault(id => ReplySetsApproach(c.Conversation, id, way));
                    if (wayReply != null) pick = wayReply;
                    if (_run.LowDharma)
                    {
                        string gated = c.ChoiceIds.FirstOrDefault(id => _lowGated.Contains(c.Conversation + "=" + id));
                        if (gated != null)
                        {
                            pick = gated;
                            _run.LowDharmaReached.Add("reply " + c.Conversation + "=" + gated);
                        }
                    }
                    _run.Choices.Add(c.Conversation + "=" + pick);
                    Hub.Bus.Publish(new PlayerChoseOption { Conversation = c.Conversation, ChoiceId = pick });
                }
            }

            // ------------------------------------------------------------ objectives

            private Bot BotFor(Objective o)
            {
                if (!_bots.TryGetValue(o, out Bot b))
                {
                    b = new Bot();
                    _bots[o] = b;
                }
                return b;
            }

            private void ActOnObjectives()
            {
                MissionCtx ctx = Runner.Ctx;
                if (ctx == null) return;
                var list = new List<Objective>(Runner.Tracker.Active);
                WorldPos? move = null;
                bool moveRequired = false, hold = false;
                foreach (Objective o in list)
                {
                    if (o.State != ObjectiveState.Active) continue;
                    Bot b = BotFor(o);
                    b.Set(null);
                    WorldPos? want = Act(o, b, ctx);
                    b.T += _r.Dt;
                    if (Runner.Ctx != ctx) return;
                    // hands at work (a wait at its place): he stays until it is done, whatever else is open (he went to and
                    // fro between the two places for ever: time at work counts only while he stands still)
                    if (b.Holds) { hold = true; continue; }
                    if (want != null && (move == null || (!moveRequired && !o.Def.Optional)))
                    {
                        move = want;
                        moveRequired = !o.Def.Optional;
                    }
                }
                if (move != null && !hold) MovePlayerToward(move.Value);
            }

            private string FieldOf(Objective o, string key) => "stages[" + Runner.Ctx?.StageId + "].objectives[" + o.Def.Id + "]." + key;

            private WorldPos? Act(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                switch (d.Type)
                {
                    case "go_to":
                        return GoNear(o, b, ctx, PlaceOf(d) ?? d.Target, Radius(d, 5));
                    case "reach_unseen":
                        return GoNear(o, b, ctx, PlaceOf(d) ?? d.Target, Radius(d, 3));
                    case "drive_chariot":
                        if (string.IsNullOrEmpty(ctx.PlayerVehicle))
                        {
                            Hub.Bus.Publish(new PlayerVehicleChanged { Vehicle = d.P("vehicle") ?? "chariot" });
                        }
                        // (a battle from the chariot: near one of those he has to keep in bowshot)
                        string foe = d.Params["range_of"] is JArray band && band.Count > 0 ? (string)band[0] : d.P("range_of");
                        if (foe != null) return GoNear(o, b, ctx, foe, 80);
                        return GoNear(o, b, ctx, PlaceOf(d) ?? d.Target, Radius(d, 10));
                    case "deliver":
                        return Deliver(o, b, ctx);
                    case "talk_to":
                        return TalkTo(o, b, ctx);
                    case "collect":
                        return Collect(o, b, ctx);
                    case "defeat":
                        return Defeat(o, b, ctx);
                    case "follow":
                    case "escort":
                        return Escort(o, b, ctx);
                    case "defend":
                    case "survive":
                        return Defend(o, b, ctx);
                    case "wait":
                        return Wait(o, b, ctx);
                    case "race":
                        return Race(o, b, ctx);
                    case "hit_targets":
                        return HitTargets(o, b, ctx);
                    case "minigame":
                    case "recite":
                        return Minigame(o, b, ctx);
                    case "watch_cutscene":
                        return Conversation(o, b, ctx, d.P("conversation") ?? (ctx.Def.GetConversation(d.Target) != null ? d.Target : null));
                    case "choose":
                        return Choose(o, b, ctx);
                    default:
                        b.Set("the robot does not know objective type " + d.Type);
                        b.Cause = RobotCause.Robot;
                        return null;
                }
            }

            private static string PlaceOf(ObjectiveDef d) =>
                d.Location ?? (d.Target != null && d.Target.StartsWith("loc_", StringComparison.Ordinal) ? d.Target : null);

            private static double Radius(ObjectiveDef d, double fallback) => d.RadiusM > 0 ? d.RadiusM : fallback;

            private static bool IsItem(string id) => id != null && id.StartsWith("item_", StringComparison.Ordinal);

            /// <summary>Spawned things an objective target means: local id, roster id, model or group.</summary>
            private static List<SpawnedEntity> Ents(MissionCtx ctx, string target)
            {
                var list = new List<SpawnedEntity>();
                if (target == null) return list;
                foreach (SpawnedEntity e in ctx.Cleanup.Items) if (ctx.Matches(target, e.EntityId, e.NpcId, null)) list.Add(e);
                return list;
            }

            private bool PosOf(MissionCtx ctx, string id, out WorldPos pos)
            {
                pos = default;
                if (id == null) return false;
                if (ctx.TryGetPositionOf(id, out pos)) return true;
                foreach (SpawnedEntity e in Ents(ctx, id)) if (ctx.TryGetPositionOf(e.EntityId, out pos)) return true;
                return false;
            }

            private double DistTo(WorldPos p) => W.PlayerPosition.FlatDistanceM(p);

            /// <summary>Walks to a place or thing until within radius (half of it, to be safe).</summary>
            private WorldPos? GoNear(Objective o, Bot b, MissionCtx ctx, string id, double radius)
            {
                if (id == null)
                {
                    b.Data("no place: neither location nor target", FieldOf(o, "location"), "the objective names no place", "add a loc_ 'location'");
                    return null;
                }
                if (!PosOf(ctx, id, out WorldPos p))
                {
                    NeverSpawned(o, b, ctx, id);
                    return null;
                }
                b.Set("walking to " + id);
                if (DistTo(p) <= radius * 0.5) return null;
                return p;
            }

            private void NeverSpawned(Objective o, Bot b, MissionCtx ctx, string id)
            {
                if (id.StartsWith("loc_", StringComparison.Ordinal))
                {
                    b.Set("place " + id + " is unknown to the world");
                    b.Cause = RobotCause.Robot;
                    return;
                }
                bool everSpawned = SpawnIdsInFile().Contains(id);
                string where = everSpawned ? "it is spawned in another stage, not before this one (or it was despawned)" : "no spawn_npc / spawn_prop in the file has this id";
                b.Data("target '" + id + "' is not in the world (never spawned): " + where, FieldOf(o, "target"),
                    "target '" + id + "' does not exist when the objective runs (" + where + ")",
                    "spawn it before this stage (spawn_npc / spawn_prop with \"id\": \"" + id + "\") or point the target at a spawned id");
            }

            private HashSet<string> _spawnIds;

            private HashSet<string> SpawnIdsInFile()
            {
                if (_spawnIds != null) return _spawnIds;
                _spawnIds = new HashSet<string>(StringComparer.Ordinal);
                foreach (JToken t in _def.Raw.SelectTokens("$..do"))
                {
                    string act = (string)t;
                    if ((act == "spawn_npc" || act == "spawn_prop") && t.Parent?.Parent is JObject a)
                    {
                        if (MissionParser.Str(a, "id") != null) _spawnIds.Add(MissionParser.Str(a, "id"));
                        if (MissionParser.Str(a, "npc") != null) _spawnIds.Add(MissionParser.Str(a, "npc"));
                    }
                }
                return _spawnIds;
            }

            // ---- deliver

            private WorldPos? Deliver(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                string place = PlaceOf(d) ?? d.P("deliver_to");
                if (place == null && d.Target != null && !IsItem(d.Target)) place = d.Target;
                string item = IsItem(d.Target) ? d.Target : null;
                int need = d.Count > 0 ? d.Count : 1;
                if (item != null && W.Count(ctx.HeroId, item) < need)
                {
                    string pickup = d.P("pick_up_at") ?? d.P("pickup_at") ?? d.P("collect_from") ?? d.P("fill_at") ?? d.P("reload_at");
                    if (pickup != null && PosOf(ctx, pickup, out WorldPos pp))
                    {
                        b.Set("going to pick up " + item + " at " + pickup);
                        if (DistTo(pp) > 2) return pp;
                        int have = W.Count(ctx.HeroId, item);
                        W.Give(ctx.HeroId, item, need - have);
                        Hub.Bus.Publish(new ItemPicked { ItemId = item, Count = need - have });
                        _run.Note("deliver " + d.Id + ": the world gave " + item + " at the pick-up place " + pickup + " (params pick-up, not run by the engine)");
                        return null;
                    }
                    bool givenSomewhere = ItemGivenInFile(item);
                    b.Data("item " + item + " never given (player holds " + W.Count(ctx.HeroId, item) + "/" + need + ")", FieldOf(o, "target"),
                        "deliver needs " + need + "x " + item + " but the player never gets it" + (givenSomewhere ? " before this stage" : " anywhere in this mission"),
                        "give it before the deliver can be done: {\"do\": \"give_item\", \"item\": \"" + item + "\"" + (need > 1 ? ", \"amount\": " + need : "") +
                        "} in this stage's on_enter, or in the on_exit of the stage where the player gains it, or put it in player.loadout" +
                        (need > 1 ? " (or lower count to what is given)" : ""));
                    return null;
                }
                if (place == null)
                {
                    b.Data("no place to deliver to", FieldOf(o, "location"), "deliver has no location, loc_ target or params.deliver_to", "add a loc_ 'location'");
                    return null;
                }
                return GoNear(o, b, ctx, place, Radius(d, 4));
            }

            private bool ItemGivenInFile(string item)
            {
                if (_def.Player.Loadout.Contains(item)) return true;
                foreach (JToken t in _def.Raw.SelectTokens("$..item"))
                {
                    if ((string)t == item && t.Parent?.Parent is JObject a && MissionParser.Str(a, "do") == "give_item") return true;
                }
                foreach (StageDef s in _def.Stages)
                {
                    foreach (ObjectiveDef od in s.Objectives)
                    {
                        if (od.Type == "collect" && (od.Target == item || od.P("item") == item)) return true;
                    }
                }
                return false;
            }

            // ---- talk_to

            private WorldPos? TalkTo(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                List<SpawnedEntity> ents = Ents(ctx, d.Target);
                bool world = d.Target != null && d.Target.StartsWith("npc_", StringComparison.Ordinal);
                if (ents.Count == 0 && !world)
                {
                    NeverSpawned(o, b, ctx, d.Target ?? "(none)");
                    return null;
                }
                WorldPos p;
                bool known = ents.Count > 0 ? ctx.TryGetPositionOf(ents[0].EntityId, out p) : PosOf(ctx, d.Location, out p);
                if (known && DistTo(p) > 3)
                {
                    b.Set("walking to " + d.Target);
                    return p;
                }
                SpawnedEntity e = ents.Count > 0 ? ents[b.Sent % ents.Count] : null;
                b.Set("greeted " + d.Target + " " + b.Sent + " times, the objective did not complete");
                // a thing that stands for people ("obj_market_gossips"): the world sets down count of them, each his own person (preview: worldGroup in systems.js)
                if (e != null && e.Kind == SpawnKind.Prop)
                    Hub.Bus.Publish(new TalkedTo { EntityId = d.Target + "_" + (b.Sent % Math.Max(1, Math.Min(6, d.Count)) + 1), NpcId = d.Target });
                else
                    Hub.Bus.Publish(new TalkedTo { EntityId = e?.EntityId ?? d.Target, NpcId = e != null ? e.NpcId : (world ? d.Target : null) });
                b.Sent++;
                return null;
            }

            // ---- collect

            private WorldPos? Collect(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                string target = d.Target;
                List<SpawnedEntity> ents = Ents(ctx, target);
                string item = IsItem(target) ? target : (IsItem(d.P("item")) ? d.P("item") : null);
                WorldPos p;
                bool known = ents.Count > 0 ? ctx.TryGetPositionOf(ents[b.Sent % ents.Count].EntityId, out p) : PosOf(ctx, d.Location, out p);
                if (known && DistTo(p) > 2)
                {
                    b.Set("walking to " + target);
                    return p;
                }
                if (ents.Count == 0 && item == null)
                {
                    if (target != null && SpawnIdsInFile().Contains(target))
                    {
                        NeverSpawned(o, b, ctx, target);
                        return null;
                    }
                    _run.Note("collect " + d.Id + ": target '" + target + "' is not spawned by the mission; picked up as a world-tagged group");
                }
                SpawnedEntity e = ents.Count > 0 ? ents[b.Sent % ents.Count] : null;
                if (item != null) W.Give(ctx.HeroId, item, 1);
                Hub.Bus.Publish(new ItemPicked { EntityId = e?.EntityId, ItemId = item, Tag = e == null && item == null ? target : null, Count = 1 });
                b.Sent++;
                b.Set("picked up " + target + " " + b.Sent + " times, the objective did not complete");
                return null;
            }

            // ---- defeat

            private WorldPos? Defeat(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                var ents = Ents(ctx, d.Target);
                if (d.Params["group"] is JArray g)
                {
                    foreach (JToken t in g) foreach (SpawnedEntity e in Ents(ctx, (string)t)) if (!ents.Contains(e)) ents.Add(e);
                }
                SpawnedEntity next = ents.FirstOrDefault(e => !_downed.Contains(e.EntityId));
                if (next != null)
                {
                    if (ctx.TryGetPositionOf(next.EntityId, out WorldPos p) && DistTo(p) > 3)
                    {
                        b.Set("walking to " + next.LocalId);
                        return p;
                    }
                    _downed.Add(next.EntityId);
                    Hub.Bus.Publish(new NpcDown { EntityId = next.EntityId, NpcId = next.NpcId, Killed = false });
                    b.Set("knocked down " + d.Target + ", the objective did not complete");
                    return null;
                }
                if (ents.Count > 0)
                {
                    _run.Note("defeat " + d.Id + ": count " + DefeatObjective.CountOf(d) + " is more than the " + ents.Count +
                              " spawned '" + d.Target + "'; robot assumed the world sends more of them");
                }
                else if (d.Target != null && !d.Target.StartsWith("npc_", StringComparison.Ordinal))
                {
                    if (SpawnIdsInFile().Contains(d.Target))
                    {
                        NeverSpawned(o, b, ctx, d.Target);
                        return null;
                    }
                    _run.Note("defeat " + d.Id + ": target '" + d.Target + "' is not spawned by the mission; knocked down as a world-tagged group");
                }
                bool world = d.Target != null && d.Target.StartsWith("npc_", StringComparison.Ordinal);
                Hub.Bus.Publish(new NpcDown { EntityId = world ? d.Target : null, NpcId = world ? d.Target : null, Tag = world ? null : d.Target, Killed = false });
                b.Sent++;
                b.Set("knocked down " + d.Target + " " + b.Sent + " times, the objective did not complete");
                return null;
            }

            // ---- follow / escort

            private WorldPos? Escort(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                List<SpawnedEntity> ents = Ents(ctx, d.Target);
                WorldPos goal = default;
                bool hasGoal = d.Location != null && ctx.TryResolveLocation(d.Location, out goal);
                if (ents.Count > 0)
                {
                    SpawnedEntity e = ents[0];
                    W.Npcs.TryGetValue(e.EntityId, out FakeWorld.FakeNpc npc);
                    WorldPos tp;
                    ctx.TryGetPositionOf(e.EntityId, out tp);
                    if (TargetReachesPlaceObjective.IsChase(d))
                    {
                        // A chase: run the target down (within catch_m) before it gets to its location.
                        b.Set("chasing " + e.LocalId);
                        return DistTo(tp) > d.PNum("catch_m", 3) * 0.5 ? tp : (WorldPos?)null;
                    }
                    if (npc != null && npc.Task == "walk_to")
                    {
                        string walkLoc = npc.TaskArgs != null ? MissionParser.Str(npc.TaskArgs, "location") : null;
                        if (d.Location != null && walkLoc != null && walkLoc != d.Location && _arrivedAt.ContainsKey(e.EntityId))
                        {
                            b.Data("target walks to " + walkLoc + " but the objective waits for " + d.Location, FieldOf(o, "location"),
                                "the set_npc_task walk_to of '" + e.LocalId + "' goes to " + walkLoc + ", the objective's location is " + d.Location,
                                "make both the same place");
                            return null;
                        }
                        b.Set("staying with " + e.LocalId + " while it walks");
                        return DistTo(tp) > 3 ? tp : (WorldPos?)null;
                    }
                    if (hasGoal)
                    {
                        // Nothing walks it: the robot leads (as if it followed the player along the route).
                        foreach (SpawnedEntity x in ents) _led.Add(x.EntityId);
                        _run.Note(d.Type + " " + d.Id + ": '" + d.Target + "' has no walk_to task; robot led it to " + d.Location + " (assumed it follows the player)");
                        b.Set("leading " + d.Target + " to " + d.Location);
                        return goal;
                    }
                    b.Set("waiting for " + d.Target + " to arrive");
                    if (b.T >= 5 && !b.Did)
                    {
                        b.Did = true;
                        _run.Note(d.Type + " " + d.Id + ": no location and no walk_to; robot sent NpcArrived for '" + d.Target + "' after 5 s");
                        Hub.Bus.Publish(new NpcArrived { EntityId = e.EntityId });
                    }
                    return null;
                }
                bool world = d.Target != null && d.Target.StartsWith("npc_", StringComparison.Ordinal);
                if (!world)
                {
                    NeverSpawned(o, b, ctx, d.Target ?? "(none)");
                    return null;
                }
                // A world NPC the mission did not spawn: walk to the goal, it walks with the player.
                if (hasGoal && DistTo(goal) > 2)
                {
                    b.Set("walking with world NPC " + d.Target + " to " + d.Location);
                    return goal;
                }
                if (b.T >= 2 && !b.Did)
                {
                    b.Did = true;
                    _run.Note(d.Type + " " + d.Id + ": world NPC " + d.Target + " (not spawned) assumed to arrive with the player");
                    Hub.Bus.Publish(new NpcArrived { EntityId = d.Target, LocationId = d.Location });
                }
                b.Set("world NPC " + d.Target + " arrived, the objective did not complete");
                return null;
            }

            // ---- defend / survive

            private WorldPos? Defend(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                string until = d.P("until_objective") ?? d.P("until");
                double dur = Duration(d);
                if (until != null) b.Set("holding until " + until);
                else if (dur > 0) b.Set("holding for " + dur + " s");
                else b.Set("holding");
                if (d.Target != null && !d.Target.StartsWith("loc_", StringComparison.Ordinal) && Ents(ctx, d.Target).Count == 0 &&
                    !d.Target.StartsWith("npc_", StringComparison.Ordinal))
                {
                    _run.Note(d.Type + " " + d.Id + ": target '" + d.Target + "' is not spawned by the mission (nothing to lose)");
                }
                double stay = d.PNum("stay_in_radius_m", 0);
                if (stay <= 0 && d.PBool("stay_in_radius")) stay = 5;
                if (stay > 0)
                {
                    // StayPost: time only counts at the post (the location, else where the defend started).
                    if (d.Location != null && PosOf(ctx, d.Location, out WorldPos post) && DistTo(post) > stay * 0.5) return post;
                    return null;
                }
                // params.until_down: the hold is over with the last of them (as a player he strikes them down, one after the other)
                if (d.Params["until_down"] is JToken foes)
                {
                    foreach (JToken t in foes is JArray l ? (IEnumerable<JToken>)l : new[] { foes }) foreach (SpawnedEntity e in Ents(ctx, (string)t))
                    {
                        if (_downed.Contains(e.EntityId)) continue;
                        if (ctx.TryGetPositionOf(e.EntityId, out WorldPos f) && DistTo(f) > 3) { b.Set("walking to " + e.LocalId); return f; }
                        _downed.Add(e.EntityId);
                        Hub.Bus.Publish(new NpcDown { EntityId = e.EntityId, NpcId = e.NpcId, Killed = false });
                        return null;
                    }
                }
                string near = PlaceOf(d) ?? d.Target;
                if (near != null && PosOf(ctx, near, out WorldPos p) && DistTo(p) > 10) return p;
                return null;
            }

            // ---- wait

            private WorldPos? Wait(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                string hero = d.P("switch_to");
                if (hero != null && W.ActiveHeroId != hero)
                {
                    W.ActiveHeroId = hero;
                    _run.Note("wait " + d.Id + ": switched hero to " + hero);
                }
                if (b.Start == null) b.Start = W.PlayerPosition;
                double stay = d.PNum("stay_in_radius_m", 0);
                if (stay <= 0 && d.PBool("stay_in_radius")) stay = 5;
                if (d.Location != null && (stay > 0 || d.P("activity") != null) && ctx.TryResolveLocation(d.Location, out WorldPos post))
                {
                    if (DistTo(post) <= 2) { b.Set("at its place"); b.Holds = !d.Optional; return null; }
                    b.Set("to " + d.Location);
                    return post;
                }
                if (stay > 0 && DistTo(b.Start.Value) > stay)
                {
                    string mover = Runner.Tracker.Active.Where(x => x != o && x.Def.Type != "wait" && x.Def.Type != "watch_cutscene" && x.Def.Type != "choose")
                        .Select(x => x.Def.Id).FirstOrDefault();
                    b.Data("the player left the " + stay + " m around where the stage began, so the wait's time does not count",
                        FieldOf(o, "params.stay_in_radius_m"),
                        "wait '" + d.Id + "' only counts while the player stays within " + stay + " m of where he stood when the stage began" +
                        (mover != null ? ", but objective '" + mover + "' of the same stage sends him elsewhere first" : ""),
                        "put the wait in its own stage after the objective that brings the player to the spot (it then starts there)");
                    return null;
                }
                string timer = d.P("until_timer");
                if (timer != null && !ctx.Timers.ContainsKey(timer))
                {
                    b.Data("timer " + timer + " never started", FieldOf(o, "params.until_timer"), "the wait waits for timer '" + timer + "' that is not running",
                        "start_timer '" + timer + "' in this stage's on_enter (or earlier)");
                    return null;
                }
                b.Set(timer != null ? "waiting for timer " + timer : "waiting " + Duration(d) + " s");
                return null;
            }

            // ---- race, targets, minigames

            private WorldPos? Race(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                string place = PlaceOf(d);
                if (place != null && PosOf(ctx, place, out WorldPos p) && DistTo(p) > 5) return p;
                if (b.T >= 2)
                {
                    Hub.Bus.Publish(new RaceFinished { Place = 1 });
                    b.Set("finished the race first, the objective did not complete");
                }
                else b.Set("racing");
                return null;
            }

            private WorldPos? HitTargets(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                string near = PlaceOf(d) ?? d.Target;
                if (near != null && PosOf(ctx, near, out WorldPos p) && DistTo(p) > 30) return p;
                int shots = Math.Max(Math.Max(1, d.Count), (int)d.PNum("arrows", 0));
                if (b.Sent < shots)
                {
                    List<SpawnedEntity> ents = Ents(ctx, d.Target);
                    Hub.Bus.Publish(new TargetHit { Target = d.Target, EntityId = ents.Count > 0 ? ents[b.Sent % ents.Count].EntityId : null });
                    b.Sent++;
                    b.Set("shooting");
                    return null;
                }
                if (!b.Did)
                {
                    b.Did = true;
                    Hub.Bus.Publish(new MinigameResult { Minigame = d.Minigame, ObjectiveId = d.Id, Success = true, Score = shots });
                }
                b.Set("hit " + shots + " times and ended the round, the objective did not complete");
                return null;
            }

            private WorldPos? Minigame(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                string place = PlaceOf(d);
                if (place != null && PosOf(ctx, place, out WorldPos p) && DistTo(p) > 5) return p;
                if (b.T < 1)
                {
                    b.Set("playing");
                    return null;
                }
                string game = d.Minigame ?? d.P("kind") ?? d.P("minigame") ?? (d.Type == "recite" ? "recite_message" : null);
                Hub.Bus.Publish(new MinigameResult { Minigame = game, ObjectiveId = d.Id, Success = true, Score = 1 });
                b.Set("won the minigame, the objective did not complete");
                return null;
            }

            // ---- conversations

            private WorldPos? Choose(Objective o, Bot b, MissionCtx ctx)
            {
                ObjectiveDef d = o.Def;
                string mode = d.P("from") ?? (d.Target == "approaches" || d.Target == "crew" ? d.Target : null);
                if (mode == "approaches")
                {
                    string a = ApproachForVariant();
                    if (a == null)
                    {
                        b.Data("the mission has no approaches", "approaches", "choose from approaches, but the file has no 'approaches'", "add the approaches list");
                        return null;
                    }
                    Hub.Bus.Publish(new ApproachChosen { ApproachId = a });
                    _run.Choices.Add("approach=" + a);
                    b.Set("chose approach " + a + ", the objective did not complete");
                    return null;
                }
                if (mode == "crew")
                {
                    if (_def.Raw["crew"] is JArray crew)
                    {
                        foreach (JObject role in crew.OfType<JObject>())
                        {
                            string r = (string)role["role"];
                            string npc = (string)role["candidates"]?.First?["npc"];
                            Hub.Bus.Publish(new CrewChosen { Role = r, NpcId = npc });
                        }
                    }
                    b.Set(_def.CrewRoles.Count == 0 ? "the mission has no crew roles" : "chose the crew, the objective did not complete");
                    if (_def.CrewRoles.Count == 0)
                        b.Data("no crew to choose", "crew", "choose from crew, but the file has no 'crew' roles", "add the crew list");
                    return null;
                }
                string conv = d.P("conversation") ?? (ctx.Def.GetConversation(d.Target) != null ? d.Target : null);
                return Conversation(o, b, ctx, conv);
            }

            private WorldPos? Conversation(Objective o, Bot b, MissionCtx ctx, string conv)
            {
                ObjectiveDef d = o.Def;
                if (conv == null)
                {
                    b.Data("no conversation", FieldOf(o, "params.conversation"), "the objective names no conversation", "set params.conversation");
                    return null;
                }
                if (ctx.FinishedConversations.Contains(conv) || ctx.Choices.ContainsKey(conv))
                {
                    b.Set("conversation " + conv + " is over, the objective did not complete");
                    return null;
                }
                if (ctx.Dialogue.IsQueuedOrPlaying(conv))
                {
                    string cur = ctx.Dialogue.Current;
                    b.Set(cur == conv ? "conversation " + conv + " is playing" : "conversation " + conv + " waits behind " + cur);
                    return null;
                }
                // Not started yet: start it the way the objective expects.
                string target = d.Target;
                if (target != null && target != conv && (target.StartsWith("npc_", StringComparison.Ordinal) || ctx.FindSpawned(target) != null))
                {
                    List<SpawnedEntity> ents = Ents(ctx, target);
                    if (ents.Count > 0 && ctx.TryGetPositionOf(ents[0].EntityId, out WorldPos p) && DistTo(p) > 3)
                    {
                        b.Set("walking to " + target + " to talk");
                        return p;
                    }
                    SpawnedEntity e = ents.FirstOrDefault();
                    Hub.Bus.Publish(new TalkedTo { EntityId = e?.EntityId ?? target, NpcId = e != null ? e.NpcId : target });
                    b.Sent++;
                    if (b.Sent > 3)
                    {
                        b.Data("greeted " + target + " but conversation " + conv + " never started", FieldOf(o, "target"),
                            "the objective listens for a greeting only if '" + target + "' exists when the stage starts; it is spawned later or not at all",
                            "spawn '" + target + "' in an earlier on_enter action of this stage (before the objectives start), or play " + conv + " from on_enter");
                    }
                    else b.Set("greeting " + target + " to start " + conv);
                    return null;
                }
                string at = d.P("at");
                if (at != null)
                {
                    if (PosOf(ctx, at, out WorldPos p) && DistTo(p) > 2.5) return p;
                    b.Set("at " + at + ", conversation " + conv + " did not start");
                    return null;
                }
                b.Data("conversation " + conv + " never starts", FieldOf(o, "params.conversation"),
                    "nothing plays " + conv + " (no play_dialogue / play_cutscene, no target NPC to greet, no params.at)",
                    "add {\"do\": \"play_dialogue\", \"conversation\": \"" + conv + "\"} to this stage's on_enter");
                return null;
            }

            // ------------------------------------------------------------ the world

            private void MovePlayerToward(WorldPos goal)
            {
                WorldPos from = W.PlayerPosition;
                double d = from.FlatDistanceM(goal);
                double step = _r.PlayerSpeedMps * _r.Dt;
                W.PlayerPosition = d <= step ? new WorldPos(goal.XKm, goal.YKm) : Lerp(from, goal, step / d);
            }

            private static WorldPos Lerp(WorldPos a, WorldPos b, double f) =>
                new WorldPos(a.XKm + (b.XKm - a.XKm) * f, a.YKm + (b.YKm - a.YKm) * f);

            /// <summary>NPC tasks the robot plays: walk_to walks (then NpcArrived), follow_player follows; led things follow too.</summary>
            private void SimulateWorld(float dt)
            {
                WorldPos player = W.PlayerPosition;
                var arrived = new List<NpcArrived>();
                foreach (FakeWorld.FakeNpc n in W.Npcs.Values)
                {
                    if (n.Task == "walk_to")
                    {
                        int mark = n.Tasks.Count;
                        if (_arrivedAt.TryGetValue(n.EntityId, out int done) && done == mark) continue;
                        JObject args = n.TaskArgs;
                        if (args != null && args["x_km"] != null && args["y_km"] != null)
                        {
                            var goal = new WorldPos((double)args["x_km"], (double)args["y_km"]);
                            double d = n.Pos.FlatDistanceM(goal);
                            double step = _r.NpcSpeedMps * dt;
                            if (d > step)
                            {
                                n.Pos = Lerp(n.Pos, goal, step / d);
                                continue;
                            }
                            n.Pos = goal;
                        }
                        _arrivedAt[n.EntityId] = mark;
                        arrived.Add(new NpcArrived { EntityId = n.EntityId, LocationId = args != null ? MissionParser.Str(args, "location") : null });
                    }
                    else if (n.Task == "follow_player" || _led.Contains(n.EntityId))
                    {
                        if (n.Pos.FlatDistanceM(player) > 3) n.Pos = player.OffsetM(-1.5, 0);
                    }
                }
                foreach (string id in _led)
                {
                    if (W.Props.TryGetValue(id, out FakeWorld.FakeProp p) && p.Pos.FlatDistanceM(player) > 3) p.Pos = player.OffsetM(1.5, 0);
                }
                foreach (NpcArrived a in arrived) Hub.Bus.Publish(a);
            }

            // ------------------------------------------------------------ results

            private void RecordFail()
            {
                MissionCtx ctx = Runner.Ctx;
                MissionResult r = Runner.LastResult;
                _run.Outcome = RobotOutcome.Failed;
                _run.StageId = ctx?.StageId;
                _run.FailId = r?.FailId;
                _run.FailReason = r?.FailReason;
                FailDef f = null;
                if (ctx != null && r?.FailId != null)
                {
                    f = ctx.Def.GlobalFail.Find(x => x.Id == r.FailId) ?? ctx.Stage?.Fail.Find(x => x.Id == r.FailId);
                }
                if (f?.When != null) _run.FailWhen = f.When.ToString(Formatting.None);
                DiagnoseFail(ctx, r, f);
                foreach (var kv in _bots)
                {
                    if (kv.Key.State == ObjectiveState.Active && kv.Value.Cause == RobotCause.Data && kv.Value.Problem != null)
                        _run.Problem(RobotCause.Data, kv.Value.Field, kv.Value.Problem, kv.Value.Fix);
                }
            }

            private void DiagnoseFail(MissionCtx ctx, MissionResult r, FailDef f)
            {
                if (ctx == null || r == null) return;
                string stage = ctx.StageId;
                if (r.FailId == "no_branch")
                {
                    _run.Problem(RobotCause.Data, "stages[" + stage + "].next", "no branch 'if' is true after this stage",
                        "add a last branch without 'if' (the default way on)");
                    return;
                }
                string timer = f?.When != null ? FirstExpiredTimer(f.When) : null;
                if (timer != null)
                {
                    double secs = TimerSeconds(ctx.Stage, timer);
                    foreach (ObjectiveDef od in ctx.Stage?.Objectives ?? new List<ObjectiveDef>())
                    {
                        if (od.Optional || !(od.Type == "wait" || od.Type == "defend" || od.Type == "survive")) continue;
                        double dur = Duration(od);
                        if (secs > 0 && dur >= secs)
                        {
                            _run.Problem(RobotCause.Data, "stages[" + stage + "].objectives[" + od.Id + "]." + (od.TimeLimitS > 0 ? "time_limit_s" : "params.seconds"),
                                od.Type + " '" + od.Id + "' lasts " + dur + " s, as long as timer '" + timer + "' (" + secs + " s) that fails the stage: it can never pass",
                                "for '" + od.Type + "', time_limit_s / params.seconds is how long it LASTS: make it shorter than the timer (e.g. the real hold time)");
                        }
                    }
                }
                if (r.FailId != null && r.FailId.StartsWith("objective_", StringComparison.Ordinal))
                {
                    string oid = r.FailId.Substring("objective_".Length);
                    ObjectiveDef od = ctx.Stage?.Objectives.Find(x => x.Id == oid);
                    if (od != null && (od.Type == "defend" || od.Type == "survive") && od.Target != null)
                    {
                        bool spawned = SpawnIdsInFile().Contains(od.Target);
                        _run.Problem(RobotCause.Data, "stages[" + stage + "].objectives[" + oid + "].target",
                            od.Type + " target '" + od.Target + "' is gone when the stage runs" + (spawned ? " (despawned or spawned in a later stage)" : " (never spawned)"),
                            "spawn '" + od.Target + "' before this stage and do not despawn it before the stage ends");
                    }
                }
            }

            private static string FirstExpiredTimer(JObject c)
            {
                if (c == null) return null;
                string type = MissionParser.Str(c, "type");
                if (type == "timer_expired") return MissionParser.Str(c, "timer");
                if ((type == "any" || type == "all") && c["of"] is JArray of)
                {
                    foreach (JToken t in of)
                    {
                        string n = FirstExpiredTimer(t as JObject);
                        if (n != null) return n;
                    }
                }
                return null;
            }

            private static double TimerSeconds(StageDef s, string timer)
            {
                if (s == null) return 0;
                foreach (JToken a in s.OnEnter)
                {
                    if (a is JObject o && MissionParser.Str(o, "do") == "start_timer" && MissionParser.Str(o, "timer") == timer) return MissionParser.Num(o, "seconds", 0);
                }
                return 0;
            }

            private void RecordStuck(MissionCtx ctx, string cap)
            {
                _run.Outcome = RobotOutcome.Stuck;
                _run.StageId = ctx?.StageId;
                if (cap != null) _run.StuckObjectives.Add("(" + cap + ")");
                foreach (string w in _sessionWhy) if (!_run.StuckObjectives.Contains(w)) _run.StuckObjectives.Add(w);
                if (ctx == null) return;
                var open = Runner.Tracker.Active.Where(o => o.State == ObjectiveState.Active).ToList();
                if (Runner.Tracker.Active.Count == 0)
                {
                    _run.StuckObjectives.Add("no objectives running (stage on_enter / on_exit actions never finished)");
                    return;
                }
                bool any = ctx.Stage?.CompleteWhen == "any";
                foreach (Objective o in open)
                {
                    if (o.Def.Optional) continue;
                    Bot b = BotFor(o);
                    string why = b.Why ?? "the robot did nothing for it";
                    RobotCause cause = b.Cause;
                    if (o.Def.DoneWhen != null && !ctx.Eval(o.Def.DoneWhen))
                    {
                        string never = NeverSetIn(o.Def.DoneWhen);
                        why = "done_when is false: " + o.Def.DoneWhen.ToString(Formatting.None) + (never != null ? " (" + never + ")" : "") + "; " + why;
                        if (never != null)
                        {
                            cause = RobotCause.Data;
                            _run.Problem(RobotCause.Data, FieldOf(o, "done_when"), "done_when can never be true: " + never,
                                "set it in this mission (set_flag / an objective param) or remove the done_when");
                        }
                    }
                    if (b.Cause == RobotCause.Data && b.Problem != null) _run.Problem(RobotCause.Data, b.Field, b.Problem, b.Fix);
                    _run.StuckObjectives.Add(o.Def.Id + " (" + o.Def.Type + ")" + (cause != RobotCause.Unknown ? " [" + cause.ToString().ToLowerInvariant() + "]" : "") + ": " + why);
                }
                if (_run.StuckObjectives.Count == 0)
                {
                    _run.StuckObjectives.Add(any ? "complete_when any: nothing done" : "objectives done but the stage did not move on");
                }
            }

            /// <summary>Names the first flag / counter / timer in a condition that nothing in the file ever sets, or null.</summary>
            private string NeverSetIn(JObject c)
            {
                if (c == null) return null;
                string type = MissionParser.Str(c, "type");
                if (c["of"] is JArray of)
                {
                    foreach (JToken t in of)
                    {
                        string n = NeverSetIn(t as JObject);
                        if (n != null) return n;
                    }
                    return null;
                }
                if (type == "flag")
                {
                    string flag = MissionParser.Str(c, "flag");
                    if (!IsWrittenInFile(flag, "flag")) return "flag '" + flag + "' is never set in this mission";
                }
                if (type == "counter_at_least")
                {
                    string counter = MissionParser.Str(c, "counter");
                    if (!IsWrittenInFile(counter, "counter")) return "counter '" + counter + "' is never counted in this mission";
                }
                return null;
            }

            /// <summary>True when the name is the target of a set_flag / add_counter or a value of an objective param.</summary>
            private bool IsWrittenInFile(string name, string key)
            {
                if (name == null) return false;
                foreach (JToken t in _def.Raw.SelectTokens("$..*"))
                {
                    if (t.Type != JTokenType.String || (string)t != name || !(t.Parent is JProperty p)) continue;
                    if (p.Parent is JObject owner)
                    {
                        if (p.Name == key && MissionParser.Str(owner, "do") != null) return true; // set_flag / add_counter
                        if (owner.Parent is JProperty pp && pp.Name == "params") return true; // objective params (seen_flag, count_in ...)
                    }
                }
                return false;
            }

            public void Dispose()
            {
                foreach (IDisposable s in _subs) s.Dispose();
                _subs.Clear();
                Runner?.Dispose();
            }
        }
    }
}
