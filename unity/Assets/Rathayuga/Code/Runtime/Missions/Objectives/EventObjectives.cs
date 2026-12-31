using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;

namespace Rathayuga.Missions
{
    // Objectives that wait for events from the world, the UI or a minigame.

    /// <summary>talk_to: the player greeted the target with Namaskara (count times, default 1). params.each_once: each
    /// person counts once; params.then_task: what he does from then on (the one who was woken comes along).</summary>
    public sealed class TalkToObjective : Objective
    {
        private int _n;
        private readonly HashSet<string> _heard = new HashSet<string>();

        protected override void OnStart()
        {
            Listen<TalkedTo>(t =>
            {
                if (!Ctx.Matches(Def.Target, t.EntityId, t.NpcId, null)) return;
                if (t.EntityId != null && !_heard.Add(t.EntityId) && Def.PBool("each_once")) return;
                string then = Def.P("then_task");
                if (then != null && t.EntityId != null) Ctx.Hub.Npcs.SetTask(t.EntityId, then, new JObject());
                _n++;
                CountInto(1, "count_in");
                if (_n >= Count()) RuleMet();
            });
        }
    }

    /// <summary>collect: picked up count (default 1) of the target (an item id, a prop, a group).</summary>
    public sealed class CollectObjective : Objective
    {
        private int _n;

        /// <summary>How many were picked up so far.</summary>
        public int Picked => _n;

        protected override void OnStart()
        {
            Listen<ItemPicked>(p =>
            {
                bool match = (p.ItemId != null && p.ItemId == Def.Target) || Ctx.Matches(Def.Target, p.EntityId, null, p.Tag);
                if (!match) return;
                int k = Math.Max(1, p.Count);
                _n += k;
                CountInto(k, "count_in");
                if (_n >= Count()) RuleMet();
            });
        }
    }

    /// <summary>defeat: count (default 1) of the target group are down or fled. params.must_catch: he is to be caught,
    /// so who gets away does not count; the stage's clock ends it.
    /// params.groups: [{count, from, after_s | after_felled}]: the men come in groups; without "count" all of them are to be felled.
    /// params.quiet: they are to be felled unseen. A full detect meter of one of them is the alarm: it sets params.alarm_flag;
    /// is the other way (params.way) a fight, this one is closed and that one goes on; else this fight goes on loud.</summary>
    public sealed class DefeatObjective : Objective
    {
        private int _n;

        /// <summary>He was seen (params.quiet).</summary>
        public bool Alarm { get; private set; }

        /// <summary>How many of the target are to be felled: "count", else the men of all groups, else 1.</summary>
        public static int CountOf(ObjectiveDef def)
        {
            if (def.Count > 0) return def.Count;
            int sum = 0;
            if (def.Params["groups"] is JArray groups)
                foreach (JToken g in groups) if (g is JObject o) sum += Math.Max(1, MissionParser.Int(o, "count", 1));
            return Math.Max(1, sum);
        }

        public int Left => Math.Max(0, CountOf(Def) - _n);

        protected override void OnStart()
        {
            Listen<NpcDown>(d =>
            {
                if (!Matches(d) || (d.Fled && Def.PBool("must_catch"))) return;
                _n++;
                CountInto(1, "count_in");
                if (d.Killed) CountInto(1, "kill_counter", "count_kills_in");
                if (d.Killed) SetFlagParam("on_kill_flag", true);
                if (_n >= CountOf(Def)) RuleMet();
            });
            if (!Def.PBool("quiet")) return;
            Listen<WatcherAlert>(a =>
            {
                if (Alarm || a.Meter < 1f || !Matches(new NpcDown { EntityId = a.WatcherEntityId })) return;
                Alarm = true;
                SetFlagParam("alarm_flag", true);
                if (OtherWayIsAFight) Leave();
            });
        }

        private bool Matches(NpcDown d)
        {
            if (Ctx.Matches(Def.Target, d.EntityId, d.NpcId, d.Tag)) return true;
            // params.group: extra local ids or groups that count for this objective.
            if (Def.Params["group"] is JArray g)
            {
                foreach (JToken t in g) if (Ctx.Matches((string)t, d.EntityId, d.NpcId, d.Tag)) return true;
            }
            return false;
        }
    }

    /// <summary>
    /// hit_targets: count hits (default 1) on the target. With a minigame the round must also be
    /// over (a MinigameResult for it), or every arrow (params.arrows, else params.max_shots) must
    /// have hit, so the player can still go for a medal after the needed hits. A round that is over
    /// with fewer hits than count fails the objective (the mission's retry gives a new round).
    /// Each hit adds 1 to params.count_hits_in.
    /// </summary>
    public sealed class HitTargetsObjective : Objective
    {
        private int _hits;
        private bool _roundOver;

        public int Hits => _hits;

        protected override void OnStart()
        {
            RequestMinigame(Def.Minigame);
            Listen<TargetHit>(h =>
            {
                if (Def.Target != null && h.Target != null && h.Target != Def.Target &&
                    !Ctx.Matches(Def.Target, h.EntityId, null, h.Target)) return;
                _hits++;
                CountInto(1, "count_hits_in");
                Check();
            });
            Listen<MinigameResult>(r =>
            {
                if (!IsMine(r, Def.Minigame)) return;
                _roundOver = true;
                Check();
                if (_hits < Count()) Fail();
            });
        }

        private void Check()
        {
            if (_hits < Count()) return;
            double arrows = Def.PNumFirst(0, "arrows", "max_shots");
            if (Def.Minigame == null || _roundOver || (arrows > 0 && _hits >= arrows)) RuleMet();
        }
    }

    /// <summary>
    /// minigame: the minigame reported success (sets params.success_flag and win_flag, adds 1 to
    /// win_counter). A loss sets lost_flag / lose_flag and then counts as done (the story goes on
    /// from a lost bout); with no such flag a loss fails the objective. Either way the result's
    /// score is added to wins_counter, count_good_in, count_falls_won_in and count_hits_in.
    /// </summary>
    public sealed class MinigameObjective : Objective
    {
        private string Game => Def.Minigame ?? Def.P("kind");

        protected override void OnStart()
        {
            RequestMinigame(Game);
            Listen<MinigameResult>(r =>
            {
                if (!IsMine(r, Game)) return;
                if (r.Score > 0) CountInto(r.Score, "wins_counter", "count_good_in", "count_falls_won_in", "count_hits_in");
                if (r.Success)
                {
                    SetFlagParam("success_flag", true);
                    SetFlagParam("win_flag", true);
                    CountInto(1, "win_counter");
                    RuleMet();
                    return;
                }
                string lost = Def.PFirst("lost_flag", "lose_flag");
                if (lost != null)
                {
                    Ctx.SetFlag(lost, true);
                    RuleMet();
                }
                else Fail();
            });
        }
    }

    /// <summary>
    /// recite: the spoken-message minigame passed. Each wrong word (ReciteMistake) adds 1 to the
    /// counter in params.mistakes_counter (and count_mistakes_in); the mission fails on that
    /// counter with its own check. A failed round fails the objective.
    /// </summary>
    public sealed class ReciteObjective : Objective
    {
        private string Game => Def.Minigame ?? Def.P("minigame") ?? "recite_message";

        protected override void OnStart()
        {
            RequestMinigame(Game);
            Listen<ReciteMistake>(m =>
            {
                if (m.ObjectiveId != null && m.ObjectiveId != Def.Id) return;
                CountInto(1, "mistakes_counter", "count_mistakes_in");
            });
            Listen<MinigameResult>(r =>
            {
                if (!IsMine(r, Game)) return;
                if (r.Success) RuleMet();
                else Fail();
            });
        }
    }

    /// <summary>
    /// Base of watch_cutscene and choose: finds the objective's conversation (params.conversation,
    /// else the target if it is a conversation id) and starts it if nobody did:
    /// - target is an NPC (npc_ id or a spawned id): when the player talks to it (TalkedTo);
    /// - params.at is a place: when the player is within 5 m of it;
    /// - otherwise at once.
    /// </summary>
    public abstract class ConversationObjective : Objective
    {
        protected string ConvId;
        private bool _started;

        protected void StartConversation()
        {
            ConvId = Def.P("conversation");
            if (ConvId == null && Ctx.Def.GetConversation(Def.Target) != null) ConvId = Def.Target;
            if (ConvId == null) return;
            if (Ctx.FinishedConversations.Contains(ConvId) || Ctx.Choices.ContainsKey(ConvId)) { _started = true; return; }
            if (Ctx.Dialogue != null && Ctx.Dialogue.IsQueuedOrPlaying(ConvId)) { _started = true; return; }

            bool waitTalk = Def.Target != null && Def.Target != ConvId &&
                            (Def.Target.StartsWith("npc_", StringComparison.Ordinal) || Ctx.FindSpawned(Def.Target) != null);
            if (waitTalk)
            {
                Listen<TalkedTo>(t =>
                {
                    if (!_started && Ctx.Matches(Def.Target, t.EntityId, t.NpcId, null)) Play();
                });
                return;
            }
            if (Def.P("at") == null) Play();
        }

        protected override void OnTick(float dt)
        {
            if (!_started && ConvId != null && Def.P("at") != null && PlayerNear(Def.P("at"), 5)) Play();
        }

        private void Play()
        {
            _started = true;
            Ctx.Actions.Run(new JObject { ["do"] = "play_dialogue", ["conversation"] = ConvId }, Ctx);
        }
    }

    /// <summary>watch_cutscene: the conversation (target or params.conversation) finished.</summary>
    public sealed class WatchCutsceneObjective : ConversationObjective
    {
        protected override void OnStart()
        {
            Listen<DialogueFinished>(d =>
            {
                if (d.Conversation == ConvId) RuleMet();
            });
            StartConversation();
            if (ConvId != null && Ctx.FinishedConversations.Contains(ConvId)) RuleMet();
        }
    }

    /// <summary>
    /// choose: a choice was made in the objective's choice conversation; or, with target (or
    /// params.from) "approaches", an approach was chosen (stored in ctx.Approach and the flag
    /// "approach"); or with "crew", every crew role got an NPC.
    /// </summary>
    public sealed class ChooseObjective : ConversationObjective
    {
        private string Mode => Def.P("from") ?? (Def.Target == "approaches" || Def.Target == "crew" ? Def.Target : null);

        /// <summary>The "dharma" of the approach with this id in the mission file (0 when it has none).</summary>
        private int ApproachDharma(string id)
        {
            if (!(Ctx.Def.Raw?["approaches"] is JArray aps)) return 0;
            foreach (JToken t in aps)
            {
                if (t is JObject o && (string)o["id"] == id && o["dharma"] != null && (o["dharma"].Type == JTokenType.Integer || o["dharma"].Type == JTokenType.Float))
                    return (int)o["dharma"];
            }
            return 0;
        }

        protected override void OnStart()
        {
            if (Mode == "approaches")
            {
                Listen<ApproachChosen>(a =>
                {
                    if (Ctx.Def.Approaches.Count > 0 && !Ctx.Def.Approaches.Contains(a.ApproachId)) return;
                    Ctx.Approach = a.ApproachId;
                    Ctx.SetFlag("approach", a.ApproachId);
                    // the approach's Dharma lean (schema: approaches[].dharma), journaled so Retry puts it back
                    int dharma = ApproachDharma(a.ApproachId);
                    if (dharma != 0) Ctx.AddDharma(dharma);
                    RuleMet();
                });
                if (Ctx.Approach != null) RuleMet();
                return;
            }
            if (Mode == "crew")
            {
                Listen<CrewChosen>(c =>
                {
                    Ctx.Crew[c.Role] = c.NpcId;
                    CheckCrew();
                });
                CheckCrew();
                return;
            }
            Listen<ChoiceMade>(c =>
            {
                if (c.Conversation == ConvId) RuleMet();
            });
            StartConversation();
            if (ConvId != null && Ctx.Choices.ContainsKey(ConvId)) RuleMet();
        }

        private void CheckCrew()
        {
            foreach (string role in Ctx.Def.CrewRoles) if (!Ctx.Crew.ContainsKey(role)) return;
            if (Ctx.Def.CrewRoles.Count > 0 || Ctx.Crew.Count > 0) RuleMet();
        }
    }
}
