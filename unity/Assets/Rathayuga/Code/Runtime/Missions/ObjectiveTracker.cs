using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    public enum ObjectiveState
    {
        Active,
        Done,
        Failed,
        /// <summary>params.after names another objective of the stage that is not done yet.</summary>
        Waiting,
        /// <summary>One of two ways (params.way) that is closed for good: he was seen, and the other way goes on.</summary>
        Left,
    }

    /// <summary>
    /// One running objective of a stage. Each objective type is one small class (Objectives/).
    /// It listens to EventBus events (Listen) and/or looks at the world every frame (Tick),
    /// and calls RuleMet() when the rule of its type is met (doc 02 B14 "Objective rules").
    ///
    /// done_when: when the file gives one, it is an EXTRA test: the objective is done only when
    /// the type's rule is met AND done_when is true.
    /// </summary>
    public abstract class Objective
    {
        public ObjectiveDef Def { get; private set; }
        protected MissionCtx Ctx { get; private set; }
        public ObjectiveState State { get; private set; } = ObjectiveState.Active;
        public bool IsDone => State == ObjectiveState.Done;
        public bool IsFailed => State == ObjectiveState.Failed;
        /// <summary>Real seconds since the objective started.</summary>
        public double Elapsed { get; private set; }

        /// <summary>The skip-journey rule of a travel leg (params.fast_travel_after_km), or null.</summary>
        public JourneyLeg Journey { get; private set; }

        private readonly List<IDisposable> _subs = new List<IDisposable>();
        private bool _ruleMet;

        /// <summary>params.after (the id of an objective of the same stage): this one begins only when that one is done.</summary>
        internal void Prepare(ObjectiveDef def, MissionCtx ctx)
        {
            Def = def;
            Ctx = ctx;
            string after = def.P("after");
            if (after != null && !ctx.DoneObjectives.Contains(def.Id) && !ctx.DoneObjectives.Contains(after)) State = ObjectiveState.Waiting;
        }

        /// <summary>The objective this one waited for is done: it may begin.</summary>
        internal bool MayBegin => State == ObjectiveState.Waiting && Ctx.DoneObjectives.Contains(Def.P("after"));

        internal void Begin(ObjectiveDef def, MissionCtx ctx)
        {
            Def = def;
            Ctx = ctx;
            State = ObjectiveState.Active;
            // Done before (an earlier try of a checkpoint that was restored as done)? Then stay done.
            if (ctx.DoneObjectives.Contains(def.Id))
            {
                State = ObjectiveState.Done;
                return;
            }
            Journey = JourneyLeg.For(def);
            Journey?.Track(ctx);
            // What world systems report about this objective (a jolt, a spill, a clean kill): see ObjectiveIncident.
            Listen<ObjectiveIncident>(e =>
            {
                if (e.ObjectiveId == Def.Id) Incident(e.Param, e.Amount, e.Value);
            });
            // Unseen: who watches, and what a full / partly filled detect meter does (UnseenRule).
            Unseen = UnseenRule.For(def, ctx);
            if (Unseen != null) Listen<WatcherAlert>(Unseen.OnAlert);
            OnStart();
            CheckDone();
        }

        /// <summary>The unseen rule of this objective, or null when nobody must not see the player.</summary>
        public UnseenRule Unseen { get; private set; }

        /// <summary>Params of any objective set to true when it is done.</summary>
        public static readonly string[] DoneFlags = { "done_flag", "found_flag" };

        /// <summary>
        /// Sets the flag or adds to the counter that params[param] names (ObjectiveIncident): a param
        /// with "flag" in its name sets that flag (to value, default true); any other adds amount
        /// (0 counts as 1) to the counter it names.
        /// </summary>
        public void Incident(string param, int amount, JToken value)
        {
            // The param is a name, or an object with the name in "flag" / "counter" ({"flag": "ch08.big_lead", "meters": 500}).
            string name = param != null ? Def.P(param) : null;
            if (name == null && param != null && Def.Params[param] is JObject named)
                name = MissionParser.Str(named, "flag") ?? MissionParser.Str(named, "counter");
            if (string.IsNullOrEmpty(name))
            {
                Ctx.WarnOnce("incident " + param + " of " + Def.Id + ": the objective has no such flag or counter param");
                return;
            }
            if (param.Contains("flag")) Ctx.SetFlag(name, value ?? new JValue(true));
            else Ctx.AddCounter(name, amount != 0 ? amount : 1);
        }

        internal void Tick(float dt)
        {
            if (State != ObjectiveState.Active) return;
            Elapsed += dt;
            // Seen, with nothing to report it with: the objective cannot be done unseen any more.
            if (Unseen != null && Unseen.MustFail(Def)) { Fail(); return; }
            if (Journey != null)
            {
                Journey.Track(Ctx);
                Journey.OfferIfOpen(Ctx);
            }
            OnTick(dt);
            CheckDone();
        }

        /// <summary>The journey of this leg was skipped (MissionRunner.SkipJourney): the rule counts as met.</summary>
        internal void CompleteBySkip()
        {
            if (State != ObjectiveState.Active) return;
            RuleMet();
            CheckDone();
        }

        internal void End()
        {
            foreach (IDisposable s in _subs) s.Dispose();
            _subs.Clear();
            OnEnd();
        }

        /// <summary>Called once when the stage starts the objective.</summary>
        protected virtual void OnStart() { }

        /// <summary>Called every frame while active.</summary>
        protected virtual void OnTick(float dt) { }

        /// <summary>Called when the stage ends (or the mission fails).</summary>
        protected virtual void OnEnd() { }

        /// <summary>Listens to an event while the objective lives.</summary>
        protected void Listen<T>(Action<T> handler)
        {
            _subs.Add(Ctx.Hub.Bus.Subscribe<T>(evt =>
            {
                if (State != ObjectiveState.Active) return;
                handler(evt);
                CheckDone();
            }));
        }

        /// <summary>The rule of this type is met (done unless done_when says "not yet").</summary>
        protected void RuleMet() => _ruleMet = true;

        /// <summary>The objective can no longer be done (a defended target died, a minigame was lost).</summary>
        protected void Fail()
        {
            if (State == ObjectiveState.Active) State = ObjectiveState.Failed;
        }

        /// <summary>This way of two is closed (params.way): it is not lost, the other one is what counts now.</summary>
        protected void Leave()
        {
            if (State == ObjectiveState.Active) State = ObjectiveState.Left;
        }

        /// <summary>Another way (params.way) of a stage that is over with any one of its objectives is still open.</summary>
        internal bool OtherWayOpen => OtherWay != null;

        /// <summary>That other way is a fight.</summary>
        internal bool OtherWayIsAFight => OtherWay?.Def.Type == "defeat";

        /// <summary>Set by the tracker: finds the other way that is still open, or null.</summary>
        internal Func<Objective, Objective> FindOtherWay;
        private Objective OtherWay => FindOtherWay?.Invoke(this);

        private void CheckDone()
        {
            if (State != ObjectiveState.Active || !_ruleMet) return;
            // He lies at 0 prana: the clock ran out, or a friend felled the last foe, but that is no win.
            if (Ctx.PlayerLying && (Def.Type == "survive" || Def.Type == "defend" || Def.Type == "defeat")) return;
            if (Def.DoneWhen != null && !Ctx.Eval(Def.DoneWhen)) return;
            State = ObjectiveState.Done;
            Ctx.DoneObjectives.Add(Def.Id);
            foreach (string p in DoneFlags) SetFlagParam(p, true);
            Ctx.Hub.Bus.Publish(new ObjectiveCompleted { MissionId = Ctx.Def.Id, ObjectiveId = Def.Id });
        }

        // ------------------------------------------------------------ helpers for the types

        /// <summary>The place of the objective: "location", else a loc_ target. Null if none.</summary>
        protected string PlaceId => Def.Location ?? (Def.Target != null && Def.Target.StartsWith("loc_", StringComparison.Ordinal) ? Def.Target : null);

        /// <summary>
        /// True when the player is within radius of a place or thing. Somebody who stands at two places
        /// of the mission (one roster id, two local ids): the nearer one counts.
        /// </summary>
        protected bool PlayerNear(string id, double radiusM)
        {
            if (id == null) return false;
            if (Ctx.TryPlayerDistanceTo(id, out double d) && d <= radiusM) return true;
            if (!id.StartsWith("npc_", StringComparison.Ordinal)) return false;
            foreach (SpawnedEntity e in Ctx.Cleanup.Items)
            {
                if (e.NpcId == id && Ctx.TryPlayerDistanceTo(e.EntityId, out double near) && near <= radiusM) return true;
            }
            return false;
        }

        protected double Radius(double fallback) => Def.RadiusM > 0 ? Def.RadiusM : fallback;

        protected int Count(int fallback = 1) => Def.Count > 0 ? Def.Count : fallback;

        /// <summary>Seconds the objective must last: time_limit_s, else params.seconds, else 0.</summary>
        protected double DurationS => Def.TimeLimitS > 0 ? Def.TimeLimitS : Def.PNum("seconds", 0);

        /// <summary>Adds to the counter named in one of these params (e.g. "count_in", "count_hits_in").</summary>
        protected void CountInto(int amount, params string[] paramNames)
        {
            foreach (string p in paramNames)
            {
                string counter = Def.P(p);
                if (counter != null) Ctx.AddCounter(counter, amount);
            }
        }

        /// <summary>Sets the flag named in a param to a value (no-op when the param is missing).</summary>
        protected void SetFlagParam(string paramName, JToken value)
        {
            string flag = Def.P(paramName);
            if (flag != null) Ctx.SetFlag(flag, value);
        }

        /// <summary>Asks for the minigame of this objective (IMinigameHost, else a MinigameRequested event).</summary>
        protected void RequestMinigame(string minigame)
        {
            if (string.IsNullOrEmpty(minigame)) return;
            if (Ctx.Hub.TryGet(out IMinigameHost host)) host.Start(minigame, Def.Id, Def.Params);
            else Ctx.Hub.Bus.Publish(new MinigameRequested { Minigame = minigame, ObjectiveId = Def.Id, Params = Def.Params });
        }

        /// <summary>
        /// A chase: the player came within params.catch_m (follow / escort: default 3 m) of params.chase
        /// (a thing) or, for follow and escort, of the target. Who stands within reach as the chase
        /// begins has a start: he is not caught before he was once out of reach, or before
        /// ChaseStartSeconds are over ("Catch it!" was done in the moment it was said).
        /// </summary>
        protected const double ChaseStartSeconds = 5;
        private bool _gotAway;

        protected bool Caught()
        {
            bool followOrEscort = Def.Type == "follow" || Def.Type == "escort";
            double m = Def.PNum("catch_m", followOrEscort ? 3 : 0);
            if (m <= 0) return false;
            string who = Def.P("chase") ?? (followOrEscort ? Def.Target : null);
            if (who == null) return false;
            bool near = false, seen = false;
            if (Ctx.TryPlayerDistanceTo(who, out double d)) { seen = true; near = d <= m; }
            foreach (SpawnedEntity e in Ctx.EntitiesFor(who))
            {
                if (Ctx.TryPlayerDistanceTo(e.EntityId, out d)) { seen = true; near |= d <= m; }
            }
            if (seen && !near) _gotAway = true;
            return near && (_gotAway || Elapsed >= ChaseStartSeconds);
        }

        /// <summary>Is this minigame result for this objective?</summary>
        protected bool IsMine(MinigameResult r, string minigame)
        {
            if (r.ObjectiveId != null) return r.ObjectiveId == Def.Id;
            return minigame != null && r.Minigame == minigame;
        }
    }

    /// <summary>Makes objective objects by type, and checks objective fields at load time.</summary>
    public sealed class ObjectiveFactory
    {
        private readonly Dictionary<string, Func<Objective>> _types = new Dictionary<string, Func<Objective>>(StringComparer.Ordinal);
        private readonly Dictionary<string, string[]> _required = new Dictionary<string, string[]>(StringComparer.Ordinal);

        public ObjectiveFactory()
        {
            Add("go_to", () => new GoToObjective(), "location|target");
            Add("talk_to", () => new TalkToObjective(), "target");
            Add("follow", () => new FollowObjective(), "target");
            Add("escort", () => new EscortObjective(), "target");
            Add("deliver", () => new DeliverObjective(), "location|target");
            Add("collect", () => new CollectObjective(), "target");
            Add("defeat", () => new DefeatObjective(), "target");
            Add("defend", () => new DefendObjective());
            Add("survive", () => new SurviveObjective());
            Add("race", () => new RaceObjective());
            Add("hit_targets", () => new HitTargetsObjective());
            Add("reach_unseen", () => new ReachUnseenObjective(), "location|target");
            Add("wait", () => new WaitObjective());
            Add("choose", () => new ChooseObjective());
            Add("minigame", () => new MinigameObjective(), "minigame|params");
            Add("drive_chariot", () => new DriveChariotObjective(), "location|target");
            Add("recite", () => new ReciteObjective());
            Add("watch_cutscene", () => new WatchCutsceneObjective());
        }

        public IEnumerable<string> Types => _types.Keys;

        public bool IsKnown(string type) => type != null && _types.ContainsKey(type);

        public void Register(string type, Func<Objective> make, params string[] requiredFields)
        {
            _types[type] = make ?? throw new ArgumentNullException(nameof(make));
            _required[type] = requiredFields ?? new string[0];
        }

        /// <summary>A new objective object for the type, or null if the type is unknown.</summary>
        public Objective Create(string type) => type != null && _types.TryGetValue(type, out var make) ? make() : null;

        public void Validate(ObjectiveDef o, string where, List<string> errors)
        {
            if (!IsKnown(o.Type))
            {
                errors.Add(where + ": unknown objective type '" + o.Type + "'");
                return;
            }
            ConditionEval.CheckRequired(o.Raw, _required[o.Type], where + " (" + o.Type + ")", errors);
        }

        private void Add(string type, Func<Objective> make, params string[] required)
        {
            _types[type] = make;
            _required[type] = required;
        }
    }

    /// <summary>
    /// The objectives of the running stage: starts them, ticks them, says when the stage is
    /// complete, and keeps the HUD objective line and objective blips up to date.
    /// </summary>
    public sealed class ObjectiveTracker
    {
        private readonly ObjectiveFactory _factory;
        private readonly List<Objective> _active = new List<Objective>();
        private MissionCtx _ctx;
        private StageDef _stage;
        private string _hudText;
        private readonly HashSet<string> _blips = new HashSet<string>(StringComparer.Ordinal);

        public ObjectiveTracker(ObjectiveFactory factory)
        {
            _factory = factory ?? throw new ArgumentNullException(nameof(factory));
        }

        public IReadOnlyList<Objective> Active => _active;

        /// <summary>The text on the HUD objective line now.</summary>
        public string HudText => _hudText;

        public void StartStage(StageDef stage, MissionCtx ctx)
        {
            Stop();
            _stage = stage;
            _ctx = ctx;
            var defs = new List<ObjectiveDef>();
            foreach (ObjectiveDef def in stage.Objectives)
            {
                Objective o = _factory.Create(def.Type);
                if (o == null)
                {
                    ctx.Info("unknown objective type " + def.Type);
                    continue;
                }
                o.FindOtherWay = OtherWayOf;
                _active.Add(o);
                defs.Add(def);
            }
            // Begin after all are made, so the list is complete when the first one starts.
            for (int i = 0; i < _active.Count; i++) _active[i].Prepare(defs[i], ctx);
            for (int i = 0; i < _active.Count; i++) if (_active[i].State != ObjectiveState.Waiting) _active[i].Begin(defs[i], ctx);
            UpdateHud();
        }

        public void Tick(float dt)
        {
            for (int i = 0; i < _active.Count; i++)
            {
                if (_active[i].MayBegin) _active[i].Begin(_active[i].Def, _ctx);
                _active[i].Tick(dt);
            }
            UpdateHud();
        }

        /// <summary>
        /// True when the stage's objectives are complete: all (or any, with complete_when "any")
        /// of the non-optional ones. A stage with only optional objectives (or none) is complete.
        /// </summary>
        public bool IsComplete
        {
            get
            {
                if (_stage == null) return false;
                int required = 0, done = 0;
                foreach (Objective o in _active)
                {
                    if (o.Def.Optional) continue;
                    required++;
                    if (o.IsDone) done++;
                }
                if (required == 0) return true;
                return _stage.CompleteWhen == "any" ? done > 0 : done == required;
            }
        }

        // two objectives with params.way: the one that is not this one and is still open (or, for a lost one, done already)
        private Objective OtherWayOf(Objective o) => OtherWay(o, false);

        private Objective OtherWay(Objective o, bool orDone)
        {
            if (_stage == null || _stage.CompleteWhen != "any" || o.Def.P("way") == null) return null;
            foreach (Objective x in _active)
                if (x != o && (x.State == ObjectiveState.Active || (orDone && x.IsDone)) && !x.Def.Optional && x.Def.P("way") != null && x.Def.P("way") != o.Def.P("way")) return x;
            return null;
        }

        /// <summary>The first non-optional objective that failed, or null. One of two ways (params.way) that is lost
        /// does not count while the other one is open or done.</summary>
        public Objective FirstFailed
        {
            get
            {
                foreach (Objective o in _active) if (!o.Def.Optional && o.IsFailed && OtherWay(o, true) == null) return o;
                return null;
            }
        }

        public void Stop()
        {
            foreach (Objective o in _active) o.End();
            _active.Clear();
            ClearBlips();
            _stage = null;
            if (_hudText != null)
            {
                _ctx?.Hub.Hud?.SetObjective(null);
                _hudText = null;
            }
        }

        // The HUD line shows the first open objective (non-optional first), or both of two ways; blips mark the open ones.
        private void UpdateHud()
        {
            if (_ctx == null) return;
            Objective show = null;
            foreach (Objective o in _active)
            {
                if (o.State != ObjectiveState.Active) continue;
                if (show == null || (show.Def.Optional && !o.Def.Optional)) show = o;
            }
            string text = show != null ? _ctx.Text(show.Def.Hud) : null;
            Objective or = show != null && show.OtherWayOpen ? OtherWayOf(show) : null;
            if (or != null) text += " / " + _ctx.Text(or.Def.Hud);
            if (text != _hudText)
            {
                _hudText = text;
                _ctx.Hub.Hud?.SetObjective(text);
            }

            IHud hud = _ctx.Hub.Hud;
            if (hud == null) return;
            foreach (Objective o in _active)
            {
                string id = "obj:" + o.Def.Id;
                bool want = o.State == ObjectiveState.Active && o.Def.ShowBlip;
                string place = o.Def.Location ?? (o.Def.Target != null && o.Def.Target.StartsWith("loc_", StringComparison.Ordinal) ? o.Def.Target : null);
                if (want && place != null && !_blips.Contains(id) && _ctx.TryResolveLocation(place, out WorldPos p))
                {
                    hud.SetBlip(id, p, "objective", (float)o.Def.RadiusM);
                    _blips.Add(id);
                }
                else if (!want && _blips.Contains(id))
                {
                    hud.ClearBlip(id);
                    _blips.Remove(id);
                }
            }
        }

        private void ClearBlips()
        {
            IHud hud = _ctx?.Hub.Hud;
            if (hud != null) foreach (string id in _blips) hud.ClearBlip(id);
            _blips.Clear();
        }
    }
}
