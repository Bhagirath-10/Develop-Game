using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    /// <summary>A mission count-down timer (actions start_timer / stop_timer, condition timer_expired).</summary>
    public sealed class MissionTimer
    {
        public double Seconds;
        public double Left;
        public bool Running;

        /// <summary>True once the time ran out. Stopping a timer keeps its state.</summary>
        public bool Expired => Left <= 0;

        public MissionTimer Copy() => new MissionTimer { Seconds = Seconds, Left = Left, Running = Running };

        /// <summary>
        /// The copy a checkpoint keeps. Retry gives a countdown that runs on over the checkpoint what was left when
        /// the stage began, but never less than half of its full time: who came with 5 seconds could not win.
        /// </summary>
        public MissionTimer ForCheckpoint()
        {
            MissionTimer t = Copy();
            if (t.Running) t.Left = Math.Max(t.Left, t.Seconds / 2);
            return t;
        }
    }

    /// <summary>
    /// Everything one running mission knows (doc 14 B9.2): its local ids -> runtime entities,
    /// timers, counters, flags it touched, objectives done, choices made, and so on.
    /// Conditions, actions and objectives all read and write the mission through this object.
    ///
    /// A ctx is also made without a running mission, only to check a mission's availability
    /// (then most lists are empty).
    /// </summary>
    public sealed class MissionCtx
    {
        public readonly MissionDef Def;
        public readonly ServiceHub Hub;
        public readonly MissionLog Log;
        public ConditionEval Conditions;
        public ActionExec Actions;
        public IDialoguePlayer Dialogue;

        public IFlagStore Flags;
        /// <summary>May be null when no progress service is registered.</summary>
        public IHeroProgress Progress;
        public ITextLookup TextLookup;

        /// <summary>Messages for the log (Unity glue sends them to Debug.Log).</summary>
        public Action<string> Logger;

        // ---- run state
        public string StageId;
        public string CheckpointStage;
        public readonly HashSet<string> StagesReached = new HashSet<string>(StringComparer.Ordinal);
        public readonly HashSet<string> DoneObjectives = new HashSet<string>(StringComparer.Ordinal);
        public readonly Dictionary<string, MissionTimer> Timers = new Dictionary<string, MissionTimer>(StringComparer.Ordinal);
        public readonly Dictionary<string, int> Counters = new Dictionary<string, int>(StringComparer.Ordinal);
        public string Approach;
        public readonly Dictionary<string, string> Crew = new Dictionary<string, string>(StringComparer.Ordinal);
        public readonly HashSet<string> FinishedConversations = new HashSet<string>(StringComparer.Ordinal);
        /// <summary>conversation id -> choice id taken.</summary>
        public readonly Dictionary<string, string> Choices = new Dictionary<string, string>(StringComparer.Ordinal);
        public bool PlayerDead;
        /// <summary>Entity ids reported destroyed.</summary>
        public readonly HashSet<string> Destroyed = new HashSet<string>(StringComparer.Ordinal);
        /// <summary>Entity ids of people who are down or fled (NpcDown).</summary>
        public readonly HashSet<string> Downed = new HashSet<string>(StringComparer.Ordinal);
        /// <summary>The player lies at 0 prana (the mission fails in a moment, or somebody helps him up): no time to hold out
        /// counts, and no fight is won. The world sets it (preview: tactics.js).</summary>
        public bool PlayerLying;
        /// <summary>The vehicle the player is on, or null on foot.</summary>
        public string PlayerVehicle;
        /// <summary>Real seconds since the mission started.</summary>
        public double ElapsedSeconds;
        /// <summary>
        /// True while the mission runs as a replay from the journal (MissionRunner.StartReplay): a
        /// sandbox. Everything it changes is put back at the end; only medals and the best time stay.
        /// </summary>
        public bool IsReplay;

        public readonly CleanupList Cleanup = new CleanupList();
        /// <summary>HUD blip ids this mission set (cleared at the end).</summary>
        public readonly HashSet<string> Blips = new HashSet<string>(StringComparer.Ordinal);

        // Flags this mission wrote, with their value from before the mission (for Retry).
        private readonly Dictionary<string, JToken> _flagOriginals = new Dictionary<string, JToken>(StringComparer.Ordinal);
        private readonly List<ProgressChange> _journal = new List<ProgressChange>();
        private readonly Dictionary<string, WorldPos> _locCache = new Dictionary<string, WorldPos>(StringComparer.Ordinal);
        private readonly HashSet<string> _warned = new HashSet<string>(StringComparer.Ordinal);

        public MissionCtx(MissionDef def, ServiceHub hub, MissionLog log)
        {
            Def = def;
            Hub = hub ?? throw new ArgumentNullException(nameof(hub));
            Log = log ?? new MissionLog();
            hub.TryGet(out Flags);
            hub.TryGet(out Progress);
            hub.TryGet(out TextLookup);
            if (Flags == null)
            {
                // Missions always need flags: make a store and share it through the hub.
                var store = new FlagStore();
                hub.Register<IFlagStore>(store);
                Flags = store;
            }
        }

        /// <summary>The hero the player controls now (p_sainik when the world does not say).</summary>
        public string HeroId => Hub.World?.ActiveHeroId ?? "p_sainik";

        /// <summary>The stage that runs, without the objectives left out by their "if". Which ones is decided when the stage
        /// is entered, and once more when its objectives begin (on_enter may set what they ask for); then it stays.</summary>
        public StageDef Stage
        {
            get
            {
                StageDef s = Def?.GetStage(StageId);
                if (s != _playedOf) { _playedOf = s; _played = Conditional.Played(s, this); }
                return _played;
            }
        }
        internal void DecideObjectives() => _playedOf = null;
        private StageDef _playedOf, _played;

        /// <summary>Objectives of this mission left out by their "if" (none that waits for one of them waits for ever).</summary>
        public readonly HashSet<string> LeftOut = new HashSet<string>(StringComparer.Ordinal);
        /// <summary>Done, or left out.</summary>
        public bool IsOver(string objectiveId) => DoneObjectives.Contains(objectiveId) || LeftOut.Contains(objectiveId);

        /// <summary>The mission has called a mood (set_music) that is still to be given back.</summary>
        internal bool MusicCalled;
        /// <summary>The look actions already shown in this run.</summary>
        internal readonly HashSet<Newtonsoft.Json.Linq.JObject> Looked = new HashSet<Newtonsoft.Json.Linq.JObject>();

        // ------------------------------------------------------------ small helpers

        public void Info(string msg) => Logger?.Invoke("[mission " + (Def?.Id ?? "-") + "] " + msg);

        /// <summary>Logs a message only the first time (for "not yet" and unknown places).</summary>
        public void WarnOnce(string msg)
        {
            if (_warned.Add(msg)) Info(msg);
        }

        public string Text(JToken text) => MissionText.Get(text, TextLookup);

        public bool Eval(JObject condition) => condition == null || Conditions.Eval(condition, this);

        // ------------------------------------------------------------ flags

        public JToken GetFlag(string flag) => Flags.Get(flag);

        /// <summary>Sets a game flag and remembers its old value so Retry can put it back.</summary>
        public void SetFlag(string flag, JToken value)
        {
            if (string.IsNullOrEmpty(flag)) return;
            if (!_flagOriginals.ContainsKey(flag))
            {
                JToken old = Flags.Get(flag);
                _flagOriginals[flag] = old?.DeepClone();
            }
            Flags.Set(flag, value);
        }

        // ------------------------------------------------------------ counters and timers

        public int GetCounter(string name) => name != null && Counters.TryGetValue(name, out int v) ? v : 0;

        public void AddCounter(string name, int amount)
        {
            if (string.IsNullOrEmpty(name)) return;
            Counters[name] = GetCounter(name) + amount;
        }

        public void StartTimer(string name, double seconds)
        {
            if (string.IsNullOrEmpty(name)) return;
            Timers[name] = new MissionTimer { Seconds = seconds, Left = seconds, Running = true };
        }

        public void StopTimer(string name)
        {
            if (name != null && Timers.TryGetValue(name, out MissionTimer t)) t.Running = false;
        }

        /// <summary>True once the timer ran out. A timer that never started is not expired.</summary>
        public bool TimerExpired(string name) => name != null && Timers.TryGetValue(name, out MissionTimer t) && t.Expired;

        /// <summary>
        /// The part is skipped: a clock that runs on into a stage still to come (a fail of it, or of the mission,
        /// asks for it) has half of its time at least, as after Retry. Run out, it would fail the next stage at once.
        /// </summary>
        public void ClocksForSkip()
        {
            var named = new HashSet<string>(StringComparer.Ordinal);
            foreach (FailDef f in Def.GlobalFail) ClocksOf(f.When, named);
            foreach (StageDef s in Def.Stages)
            {
                if (StagesReached.Contains(s.Id)) continue;
                foreach (FailDef f in s.Fail) ClocksOf(f.When, named);
            }
            foreach (string name in named)
            {
                if (!Timers.TryGetValue(name, out MissionTimer t) || (!t.Running && !t.Expired)) continue;
                t.Left = Math.Max(t.Left, t.Seconds / 2);
                t.Running = true;
            }
        }

        private static void ClocksOf(JObject c, HashSet<string> named)
        {
            if (c == null) return;
            if ((string)c["type"] == "timer_expired" && c["timer"] != null) named.Add((string)c["timer"]);
            if (c["of"] is JArray of) foreach (JToken x in of) ClocksOf(x as JObject, named);
        }

        public void TickTimers(double dt)
        {
            foreach (MissionTimer t in Timers.Values)
            {
                if (!t.Running) continue;
                t.Left -= dt;
                if (t.Left <= 0)
                {
                    t.Left = 0;
                    t.Running = false;
                }
            }
        }

        // ------------------------------------------------------------ entities and places

        /// <summary>
        /// Finds a spawned entity by mission-local id ("drona") or by roster id ("npc_drona").
        /// An "obj_" id the mission did not spawn under that name means the same as the name without
        /// "obj_" (see Bare): "obj_gate_guards" finds the spawned "gate_guards".
        /// Null when the mission did not spawn it.
        /// </summary>
        public SpawnedEntity FindSpawned(string id)
        {
            SpawnedEntity e = Cleanup.ByLocalId(id) ?? Cleanup.ByNpcId(id);
            if (e != null) return e;
            string bare = Bare(id);
            return bare != null ? Cleanup.ByLocalId(bare) : null;
        }

        /// <summary>
        /// The name an "obj_" target stands for when the mission spawned the thing under a plain local
        /// id or model: "obj_gate_guards" -> "gate_guards", "obj_panchala_scouts" -> "panchala_scouts"
        /// (every spawned model "panchala_scout"). Null for any other id.
        /// </summary>
        public static string Bare(string id)
        {
            return id != null && id.Length > 4 && id.StartsWith("obj_", StringComparison.Ordinal) ? id.Substring(4) : null;
        }

        /// <summary>
        /// The runtime entity id for a mission id. Spawned things give their entity id; anything
        /// else (a world NPC such as the giver) is returned as it is, because persistent roster
        /// NPCs use their roster id as entity id.
        /// </summary>
        public string EntityIdOf(string id)
        {
            if (id == null) return null;
            SpawnedEntity e = FindSpawned(id);
            return e != null ? e.EntityId : id;
        }

        /// <summary>
        /// The entities a set_npc_task (or similar) id means: one spawned entity, or a group.
        /// Group rule: "princes" = every spawned NPC with model "prince"; "thief" = thief_1, thief_2 ...
        /// </summary>
        public List<SpawnedEntity> EntitiesFor(string id)
        {
            var list = new List<SpawnedEntity>();
            if (id == null) return list;
            SpawnedEntity one = FindSpawned(id);
            if (one != null)
            {
                list.Add(one);
                return list;
            }
            foreach (SpawnedEntity e in Cleanup.Items)
            {
                if (IsInGroup(e, id)) list.Add(e);
            }
            return list;
        }

        private static bool IsInGroup(SpawnedEntity e, string group)
        {
            if (InGroupByName(e, group)) return true;
            string bare = Bare(group);
            return bare != null && InGroupByName(e, bare);
        }

        private static bool InGroupByName(SpawnedEntity e, string group)
        {
            if (e.Model != null && e.Model + "s" == group) return true;
            if (e.LocalId != null && e.LocalId.StartsWith(group + "_", StringComparison.Ordinal)) return true;
            return false;
        }

        /// <summary>
        /// Does an event about this entity match an objective target? True when the target is
        /// the entity's local id, roster id, model, group (see EntitiesFor), the event's tag,
        /// or the raw entity id. A null target matches everything.
        /// </summary>
        public bool Matches(string target, string entityId, string npcId, string tag)
        {
            if (target == null) return true;
            if (tag != null && tag == target) return true;
            if (npcId != null && npcId == target) return true;
            if (entityId != null && entityId == target) return true;
            SpawnedEntity e = Cleanup.ByEntityId(entityId);
            if (e != null)
            {
                if (e.LocalId == target || e.NpcId == target || e.Model == target) return true;
                if (IsInGroup(e, target)) return true;
                string bare = Bare(target);
                if (bare != null && (e.LocalId == bare || e.Model == bare)) return true;
            }
            return false;
        }

        /// <summary>
        /// Resolves a loc_ id through the world. Found places are cached; a place the world does
        /// not know yet is asked again next time (the location data may still be loading).
        /// </summary>
        public bool TryResolveLocation(string locationId, out WorldPos pos)
        {
            pos = default;
            if (string.IsNullOrEmpty(locationId) || Hub.World == null) return false;
            if (_locCache.TryGetValue(locationId, out WorldPos cached))
            {
                pos = cached;
                return true;
            }
            if (!Hub.World.TryResolveLocation(locationId, out pos))
            {
                WarnOnce("unknown location " + locationId);
                return false;
            }
            _locCache[locationId] = pos;
            return true;
        }

        /// <summary>Where a thing is now: a loc_ id, a mission-local id, a roster id or an entity id.</summary>
        public bool TryGetPositionOf(string id, out WorldPos pos)
        {
            pos = default;
            if (string.IsNullOrEmpty(id)) return false;
            if (id.StartsWith("loc_", StringComparison.Ordinal)) return TryResolveLocation(id, out pos);
            string entity = EntityIdOf(id);
            if (Hub.Npcs != null && Hub.Npcs.TryGetPosition(entity, out pos)) return true;
            if (Hub.World != null && Hub.World.TryGetPosition(entity, out pos)) return true;
            return false;
        }

        public WorldPos PlayerPosition => Hub.World != null ? Hub.World.PlayerPosition : default;

        /// <summary>Flat distance in metres from the player to a place or thing, or false if it is unknown.</summary>
        public bool TryPlayerDistanceTo(string id, out double meters)
        {
            meters = 0;
            if (!TryGetPositionOf(id, out WorldPos p)) return false;
            meters = PlayerPosition.FlatDistanceM(p);
            return true;
        }

        /// <summary>True when the entity is down, fled, dead, destroyed or not there any more.</summary>
        public bool IsOut(string entityId)
        {
            if (Downed.Contains(entityId) || Destroyed.Contains(entityId)) return true;
            return Hub.Npcs != null && (Hub.Npcs.IsDead(entityId) || !Hub.Npcs.Exists(entityId));
        }

        /// <summary>True when the entity is dead, destroyed, or (if the mission spawned it) gone.</summary>
        public bool IsGoneOrDead(string id)
        {
            string entity = EntityIdOf(id);
            if (entity == null) return false;
            if (Destroyed.Contains(entity)) return true;
            if (Hub.Npcs != null && Hub.Npcs.IsDead(entity)) return true;
            SpawnedEntity e = FindSpawned(id);
            if (e != null)
            {
                bool there = (Hub.Npcs != null && Hub.Npcs.Exists(e.EntityId)) ||
                             (Hub.World != null && Hub.World.TryGetPosition(e.EntityId, out _));
                return !there;
            }
            return false;
        }

        // ------------------------------------------------------------ hero numbers (journaled for Retry)

        public void AddDharma(int amount)
        {
            if (Progress == null) { WarnOnce("no IHeroProgress: Dharma not changed"); return; }
            Progress.AddDharma(HeroId, amount);
            _journal.Add(new ProgressChange { Kind = "dharma", Amount = amount });
        }

        public void AddStanding(string org, int amount)
        {
            if (Progress == null) { WarnOnce("no IHeroProgress: standing not changed"); return; }
            Progress.AddStanding(HeroId, org, amount);
            _journal.Add(new ProgressChange { Kind = "standing", Key = org, Amount = amount });
        }

        public void AddSkillXp(string skill, int amount)
        {
            if (Progress == null) { WarnOnce("no IHeroProgress: skill XP not changed"); return; }
            Progress.AddSkillXp(HeroId, skill, amount);
            _journal.Add(new ProgressChange { Kind = "skill", Key = skill, Amount = amount });
        }

        public void AddXp(int amount)
        {
            if (Progress == null) { WarnOnce("no IHeroProgress: XP not changed"); return; }
            Progress.AddXp(HeroId, amount);
            _journal.Add(new ProgressChange { Kind = "xp", Amount = amount });
        }

        public void AddCattle(int amount)
        {
            if (Progress == null) { WarnOnce("no IHeroProgress: cattle not changed"); return; }
            Progress.AddCattle(HeroId, amount);
            _journal.Add(new ProgressChange { Kind = "cattle", Amount = amount });
        }

        public void AddGrain(int amount)
        {
            if (Progress == null) { WarnOnce("no IHeroProgress: grain not changed"); return; }
            Progress.AddGrain(HeroId, amount);
            _journal.Add(new ProgressChange { Kind = "grain", Amount = amount });
        }

        public void SetKingsMen(int level)
        {
            if (Progress == null) { WarnOnce("no IHeroProgress: king's men not changed"); return; }
            int old = Progress.KingsMenLevel(HeroId);
            Progress.SetKingsMenLevel(HeroId, level);
            _journal.Add(new ProgressChange { Kind = "kings_men", Amount = level, Previous = old });
        }

        // Counts a change again (sign 1) or takes it back (sign -1).
        private void Count(ProgressChange c, int sign)
        {
            if (Progress == null) return;
            switch (c.Kind)
            {
                case "dharma": Progress.AddDharma(HeroId, sign * c.Amount); break;
                case "standing": Progress.AddStanding(HeroId, c.Key, sign * c.Amount); break;
                case "skill": Progress.AddSkillXp(HeroId, c.Key, sign * c.Amount); break;
                case "xp": Progress.AddXp(HeroId, sign * c.Amount); break;
                case "cattle": Progress.AddCattle(HeroId, sign * c.Amount); break;
                case "grain": Progress.AddGrain(HeroId, sign * c.Amount); break;
                case "kings_men": Progress.SetKingsMenLevel(HeroId, sign > 0 ? c.Amount : c.Previous); break;
            }
        }

        // Things and money of the hero as given.
        private void SetThings(Dictionary<string, int> items, double nishka)
        {
            if (Hub.Inventory == null) return;
            foreach (var kv in items)
            {
                int now = Hub.Inventory.Count(HeroId, kv.Key);
                if (now > kv.Value) Hub.Inventory.Take(HeroId, kv.Key, now - kv.Value);
                else if (now < kv.Value) Hub.Inventory.Give(HeroId, kv.Key, kv.Value - now);
            }
            double money = Hub.Inventory.Nishka(HeroId);
            if (Math.Abs(money - nishka) > 1e-9) Hub.Inventory.AddNishka(HeroId, nishka - money);
        }

        /// <summary>
        /// Runs an action (a save) while the hero's numbers, things and money and the flags this mission wrote are as they
        /// were at the checkpoint; then everything is as before.
        /// </summary>
        public void AsAtCheckpoint(MissionCheckpoint cp, Action act)
        {
            var flags = new Dictionary<string, JToken>(StringComparer.Ordinal);
            foreach (string f in _flagOriginals.Keys) flags[f] = Flags.Get(f)?.DeepClone();
            var items = new Dictionary<string, int>(StringComparer.Ordinal);
            if (Hub.Inventory != null) foreach (string item in cp.Items.Keys) items[item] = Hub.Inventory.Count(HeroId, item);
            double nishka = Hub.Inventory?.Nishka(HeroId) ?? 0;

            for (int i = _journal.Count - 1; i >= cp.JournalMark; i--) Count(_journal[i], -1);
            foreach (var kv in _flagOriginals) Flags.Set(kv.Key, cp.Flags.TryGetValue(kv.Key, out JToken v) ? v : kv.Value);
            SetThings(cp.Items, cp.Nishka);
            try
            {
                act();
            }
            finally
            {
                for (int i = cp.JournalMark; i < _journal.Count; i++) Count(_journal[i], 1);
                foreach (var kv in flags) Flags.Set(kv.Key, kv.Value);
                SetThings(items, nishka);
            }
        }

        private void UndoJournal(int mark)
        {
            for (int i = _journal.Count - 1; i >= mark; i--) Count(_journal[i], -1);
            if (mark < _journal.Count) _journal.RemoveRange(mark, _journal.Count - mark);
        }

        private sealed class ProgressChange
        {
            public string Kind;
            public string Key;
            public int Amount;
            public int Previous;
        }

        // ------------------------------------------------------------ checkpoints

        /// <summary>Takes an in-memory snapshot for Retry, at the start of a checkpoint stage (or the mission).</summary>
        public MissionCheckpoint TakeCheckpoint(string stageId)
        {
            var cp = new MissionCheckpoint { StageId = stageId, JournalMark = _journal.Count, Approach = Approach };
            foreach (var kv in Timers) cp.Timers[kv.Key] = kv.Value.ForCheckpoint();
            foreach (var kv in Counters) cp.Counters[kv.Key] = kv.Value;
            foreach (string f in _flagOriginals.Keys) cp.Flags[f] = Flags.Get(f)?.DeepClone();
            foreach (var kv in Crew) cp.Crew[kv.Key] = kv.Value;
            cp.DoneObjectives.UnionWith(DoneObjectives);
            cp.StagesReached.UnionWith(StagesReached);
            cp.FinishedConversations.UnionWith(FinishedConversations);
            foreach (var kv in Choices) cp.Choices[kv.Key] = kv.Value;
            if (Hub.Inventory != null)
            {
                foreach (string item in Def.ItemsUsed) cp.Items[item] = Hub.Inventory.Count(HeroId, item);
                cp.Nishka = Hub.Inventory.Nishka(HeroId);
            }
            foreach (SpawnedEntity e in Cleanup.Items)
            {
                cp.Entities.Add(new SpawnedEntity
                {
                    LocalId = e.LocalId,
                    Kind = e.Kind,
                    NpcId = e.NpcId,
                    Model = e.Model,
                    SpawnAction = e.SpawnAction,
                    LastTaskAction = e.LastTaskAction,
                });
            }
            return cp;
        }

        /// <summary>
        /// Puts the mission state back to a snapshot: timers, counters, flags this mission wrote,
        /// items the mission names, money, approach, choices and hero numbers. Entities are
        /// spawned again by the runner.
        /// </summary>
        public void RestoreCheckpoint(MissionCheckpoint cp)
        {
            Timers.Clear();
            foreach (var kv in cp.Timers) Timers[kv.Key] = kv.Value.Copy();
            Counters.Clear();
            foreach (var kv in cp.Counters) Counters[kv.Key] = kv.Value;

            // Flags: the snapshot value if the flag was touched before the checkpoint,
            // else its value from before the mission.
            foreach (var kv in _flagOriginals)
            {
                JToken v = cp.Flags.TryGetValue(kv.Key, out JToken snap) ? snap : kv.Value;
                Flags.Set(kv.Key, v?.DeepClone());
            }

            Approach = cp.Approach;
            Crew.Clear();
            foreach (var kv in cp.Crew) Crew[kv.Key] = kv.Value;
            DoneObjectives.Clear();
            DoneObjectives.UnionWith(cp.DoneObjectives);
            StagesReached.Clear();
            StagesReached.UnionWith(cp.StagesReached);
            FinishedConversations.Clear();
            FinishedConversations.UnionWith(cp.FinishedConversations);
            Choices.Clear();
            foreach (var kv in cp.Choices) Choices[kv.Key] = kv.Value;

            SetThings(cp.Items, cp.Nishka);
            UndoJournal(cp.JournalMark);
            PlayerDead = PlayerLying = false;
            Destroyed.Clear();
            Downed.Clear();
        }

        /// <summary>body.missions.active for the save file (save.schema.json: only boolean flags fit there).</summary>
        public JObject ToActiveJson()
        {
            var timers = new JObject();
            foreach (var kv in Timers) timers[kv.Key] = kv.Value.Left;
            var counters = new JObject();
            foreach (var kv in Counters) counters[kv.Key] = kv.Value;
            var flags = new JObject();
            foreach (string f in _flagOriginals.Keys)
            {
                JToken v = Flags.Get(f);
                if (v != null && v.Type == JTokenType.Boolean) flags[f] = v.DeepClone();
            }
            return new JObject
            {
                ["id"] = Def.Id,
                ["checkpoint_stage"] = CheckpointStage ?? StageId,
                ["timers"] = timers,
                ["counters"] = counters,
                ["flags"] = flags,
            };
        }

        /// <summary>The seconds the mission starts this timer with (0 when no stage starts it).</summary>
        private double FullTime(string timer)
        {
            double full = 0;
            foreach (StageDef stage in Def.Stages)
            {
                foreach (JToken t in stage.OnEnter.Concat(stage.OnExit))
                {
                    if (t is JObject a && (string)a["do"] == "start_timer" && (string)a["timer"] == timer) full = Math.Max(full, (double?)a["seconds"] ?? 0);
                }
            }
            return full;
        }

        /// <summary>Reads timers and counters back from body.missions.active (resume after loading a save).</summary>
        public void ApplyActiveJson(JObject active)
        {
            Timers.Clear();
            if (active["timers"] is JObject t)
            {
                foreach (JProperty p in t.Properties())
                {
                    double left = p.Value.Type == JTokenType.Integer || p.Value.Type == JTokenType.Float ? (double)p.Value : 0;
                    // the file keeps only the seconds left; the full time stands in the mission
                    Timers[p.Name] = new MissionTimer { Seconds = Math.Max(left, FullTime(p.Name)), Left = left, Running = left > 0 }.ForCheckpoint();
                }
            }
            Counters.Clear();
            if (active["counters"] is JObject c)
            {
                foreach (JProperty p in c.Properties())
                {
                    if (p.Value.Type == JTokenType.Integer) Counters[p.Name] = (int)p.Value;
                }
            }
            if (active["flags"] is JObject f)
            {
                foreach (JProperty p in f.Properties()) SetFlag(p.Name, p.Value);
            }
        }
    }

    /// <summary>An in-memory retry point of a running mission.</summary>
    public sealed class MissionCheckpoint
    {
        public string StageId;
        public int JournalMark;
        public string Approach;
        public double Nishka;
        public readonly Dictionary<string, MissionTimer> Timers = new Dictionary<string, MissionTimer>(StringComparer.Ordinal);
        public readonly Dictionary<string, int> Counters = new Dictionary<string, int>(StringComparer.Ordinal);
        public readonly Dictionary<string, JToken> Flags = new Dictionary<string, JToken>(StringComparer.Ordinal);
        public readonly Dictionary<string, string> Crew = new Dictionary<string, string>(StringComparer.Ordinal);
        public readonly Dictionary<string, int> Items = new Dictionary<string, int>(StringComparer.Ordinal);
        public readonly HashSet<string> DoneObjectives = new HashSet<string>(StringComparer.Ordinal);
        public readonly HashSet<string> StagesReached = new HashSet<string>(StringComparer.Ordinal);
        public readonly HashSet<string> FinishedConversations = new HashSet<string>(StringComparer.Ordinal);
        public readonly Dictionary<string, string> Choices = new Dictionary<string, string>(StringComparer.Ordinal);
        /// <summary>What was spawned at that moment (spawned again on Retry).</summary>
        public readonly List<SpawnedEntity> Entities = new List<SpawnedEntity>();
    }
}
