using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    // Objectives about getting somewhere (doc 02 B14 "Objective rules").
    // They look at positions every frame through MissionCtx (IWorld / INpcService).

    /// <summary>go_to: the player is inside radius_m (default 5 m) of the location (or of the target).</summary>
    public sealed class GoToObjective : Objective
    {
        protected override void OnTick(float dt)
        {
            if (PlayerNear(PlaceId ?? Def.Target, Radius(5))) RuleMet();
        }

        protected override void OnStart() => OnTick(0);
    }

    /// <summary>
    /// deliver: the player is in range of the location (default 4 m) while holding the target
    /// item (count, default 1). A target that is not an item (a led animal) only needs the place.
    /// While a collect objective before it in the stage is open, being there does not count: what
    /// he brings is still to be gathered (he may stand at the place as the stage begins).
    /// </summary>
    public sealed class DeliverObjective : Objective
    {
        protected override void OnTick(float dt)
        {
            string place = PlaceId ?? Def.P("deliver_to");
            if (place == null && Def.Target != null && !IsItem(Def.Target)) place = Def.Target;
            if (!PlayerNear(place, Radius(4)) || Unfetched()) return;
            if (IsItem(Def.Target))
            {
                IInventory inv = Ctx.Hub.Inventory;
                if (inv == null || inv.Count(Ctx.HeroId, Def.Target) < Count()) return;
            }
            RuleMet();
        }

        private bool Unfetched()
        {
            if (Ctx.Stage == null) return false;
            foreach (ObjectiveDef o in Ctx.Stage.Objectives)
            {
                if (o.Id == Def.Id) return false;
                if (o.Type == "collect" && !o.Optional && !Ctx.DoneObjectives.Contains(o.Id)) return true;
            }
            return false;
        }

        private static bool IsItem(string id) => id != null && id.StartsWith("item_", System.StringComparison.Ordinal);
    }

    /// <summary>
    /// drive_chariot: the player reached the place (default 10 m) while on a vehicle; or, a chase
    /// (params.catch_m and params.chase), came within catch_m of the chased thing while on a vehicle.
    /// With params.seconds it is a battle from the chariot: he drives that long, counted while he is in
    /// range: the nearest of params.range_of (one spawned foe, or a list) no farther than range_m[1]
    /// (120 m), else inside the place; done, too, when none of them stands any more.
    /// </summary>
    public sealed class DriveChariotObjective : Objective
    {
        private double _held;
        private bool _seen;

        protected override void OnTick(float dt)
        {
            if (Def.PNum("seconds", 0) > 0)
            {
                Battle(Def.Params["range_of"], dt);
                return;
            }
            bool caught = Caught();          // (asked on foot too: who runs off while he mounts has got away)
            if (string.IsNullOrEmpty(Ctx.PlayerVehicle)) return;
            if (caught || PlayerNear(PlaceId ?? (Def.P("chase") != null ? null : Def.Target), Radius(10))) RuleMet();          // (a chase: near the runner is not caught yet)
        }

        private void Battle(JToken foes, float dt)
        {
            IEnumerable<string> ids = foes == null ? new string[0]
                : foes is JArray list ? list.Select(x => (string)x) : new[] { (string)foes };
            double range = Def.Params["range_m"] is JArray r && r.Count > 1 ? (double)r[1] : 120;
            bool up = false, near = false;
            foreach (string id in ids)
            {
                foreach (SpawnedEntity e in Ctx.EntitiesFor(id))
                {
                    if (Ctx.IsGoneOrDead(e.EntityId)) continue;
                    up = true;
                    near |= Ctx.TryPlayerDistanceTo(e.EntityId, out double d) && d <= range;
                }
            }
            if (up) _seen = true;
            if (foes == null) near = PlayerNear(PlaceId ?? Def.Target, Radius(10));
            if (near && !string.IsNullOrEmpty(Ctx.PlayerVehicle)) _held += dt;
            if (_held >= DurationS || (_seen && !up)) RuleMet();
        }
    }

    /// <summary>reach_unseen: the player reached the place (default 3 m) unseen (UnseenRule).</summary>
    public sealed class ReachUnseenObjective : Objective
    {
        /// <summary>params.eavesdrop_conversation: he is there to listen, so he stays until it is said (so long at most).</summary>
        public const double EarS = 30;
        private double _ear;

        protected override void OnTick(float dt)
        {
            if (!PlayerNear(PlaceId ?? Def.Target, Radius(3))) return;
            string ear = Def.P("eavesdrop_conversation");
            if (ear != null && Ctx.Dialogue != null && (_ear += dt) < EarS && Ctx.Dialogue.IsQueuedOrPlaying(ear)) return;
            RuleMet();
        }
    }

    /// <summary>
    /// The player must not be seen while the objective runs. reach_unseen always; follow and escort
    /// with a seen / half flag param, params.watchers / patrols / detect_meter_s or stay_hidden =
    /// true; any other type with params.watchers / patrols / detect_meter_s, stay_hidden = true or
    /// a seen flag param.
    /// Who watches: params.watchers, else params.patrols (a name or a list), else (follow) the
    /// target, else any watcher.
    /// A full detect meter (WatcherAlert meter 1) sets seen_flag / detect_flag / (reach_unseen,
    /// follow) fail_flag, else the stage's first fail flag; with none of those it adds 1 to the
    /// counter of the stage's first counter_at_least fail; and it adds 1 to count_spotted_in.
    /// Counters count sightings (a meter coming up full), not frames. Seen with nothing of these
    /// to set, the objective fails.
    /// A partly filled meter sets half_seen_flag / half_flag / glance_flag, else "&lt;first part of
    /// the seen flag&gt;.half_seen" (ch01: "ch01.half_seen", used by its medal).
    /// </summary>
    public sealed class UnseenRule
    {
        private static readonly string[] SeenParams = { "seen_flag", "detect_flag" };
        private static readonly string[] SeenParamsOwn = { "seen_flag", "detect_flag", "fail_flag" };
        private static readonly string[] HalfParams = { "half_seen_flag", "half_flag", "glance_flag" };

        private readonly MissionCtx _ctx;
        private readonly ObjectiveDef _def;
        private readonly HashSet<string> _full = new HashSet<string>(System.StringComparer.Ordinal);

        /// <summary>The flag a full meter sets, or null.</summary>
        public string SeenFlag { get; }
        /// <summary>With no seen flag: the counter a sighting adds 1 to, or null.</summary>
        public string SeenCounter { get; }
        /// <summary>The flag a partly filled meter sets, or null.</summary>
        public string HalfSeenFlag { get; }
        /// <summary>The entity ids that can see the player; null = any watcher.</summary>
        public HashSet<string> Watchers { get; }
        /// <summary>A watcher's meter came up full.</summary>
        public bool Seen { get; private set; }

        /// <summary>The rule of an objective, or null when it has none.</summary>
        public static UnseenRule For(ObjectiveDef def, MissionCtx ctx)
        {
            string t = def.Type;
            if (t == "defeat" && def.PBool("quiet")) return null;          // (its own alarm: DefeatObjective)
            bool own = t == "reach_unseen" || t == "follow";
            bool marks = Has(def, "watchers") || Has(def, "patrols") || Has(def, "detect_meter_s") || def.PBool("stay_hidden")
                || Any(def, SeenParams) || Any(def, HalfParams) || (t == "follow" && Has(def, "fail_flag"));
            return t == "reach_unseen" || marks ? new UnseenRule(def, ctx, own) : null;
        }

        private UnseenRule(ObjectiveDef def, MissionCtx ctx, bool own)
        {
            _ctx = ctx;
            _def = def;
            SeenFlag = def.PFirst(own ? SeenParamsOwn : SeenParams) ?? StageFail(ctx.Stage, "flag");
            SeenCounter = SeenFlag == null ? StageFail(ctx.Stage, "counter") : null;
            HalfSeenFlag = def.PFirst(HalfParams);
            if (HalfSeenFlag == null && SeenFlag != null)
            {
                int dot = SeenFlag.IndexOf('.');
                HalfSeenFlag = (dot > 0 ? SeenFlag.Substring(0, dot) : SeenFlag) + ".half_seen";
            }
            List<string> names = Names(def.Params["watchers"]) ?? Names(def.Params["patrols"]);
            if (names == null && def.Type == "follow" && def.Target != null) names = new List<string> { def.Target };
            if (names != null)
            {
                Watchers = new HashSet<string>(System.StringComparer.Ordinal);
                foreach (string n in names)
                {
                    foreach (SpawnedEntity e in ctx.EntitiesFor(n)) Watchers.Add(e.EntityId);
                    string id = ctx.EntityIdOf(n);
                    if (id != null) Watchers.Add(id);
                }
            }
        }

        public void OnAlert(WatcherAlert a)
        {
            if (Watchers != null && !Watchers.Contains(a.WatcherEntityId)) return;
            string id = a.WatcherEntityId ?? "";
            if (a.Meter >= 1f)
            {
                if (SeenFlag != null) _ctx.SetFlag(SeenFlag, true);
                if (_full.Add(id))
                {
                    if (SeenFlag == null && SeenCounter != null) _ctx.AddCounter(SeenCounter, 1);
                    string spotted = _def.P("count_spotted_in");
                    if (spotted != null) _ctx.AddCounter(spotted, 1);
                }
                Seen = true;
            }
            else
            {
                _full.Remove(id);
                if (a.Meter > 0f && HalfSeenFlag != null) _ctx.SetFlag(HalfSeenFlag, true);
            }
        }

        /// <summary>Seen, and nothing (flag, counter) to report it with.</summary>
        public bool MustFail(ObjectiveDef def) => Seen && SeenFlag == null && SeenCounter == null && def.P("count_spotted_in") == null;

        /// <summary>
        /// The stage's first fail check of a kind: "flag" (a flag that must be true, also inside any /
        /// all) or "counter" (counter_at_least): its flag or counter name.
        /// </summary>
        public static string StageFail(StageDef stage, string kind)
        {
            if (stage == null) return null;
            foreach (FailDef f in stage.Fail)
            {
                string name = First(f.When, kind);
                if (name != null) return name;
            }
            return null;
        }

        /// <summary>The flag of the first "flag ... equals true" check in the stage's fail list.</summary>
        public static string StageFailFlag(StageDef stage) => StageFail(stage, "flag");

        private static string First(JObject c, string kind)
        {
            if (c == null) return null;
            string type = MissionParser.Str(c, "type");
            if (kind == "flag" && type == "flag")
            {
                JToken eq = c["equals"];
                bool wantsTrue = eq == null || (eq.Type == JTokenType.Boolean && (bool)eq);
                return wantsTrue ? MissionParser.Str(c, "flag") : null;
            }
            if (kind == "counter" && type == "counter_at_least") return MissionParser.Str(c, "counter");
            if ((type == "any" || type == "all") && c["of"] is JArray of)
            {
                foreach (JToken t in of)
                {
                    string f = First(t as JObject, kind);
                    if (f != null) return f;
                }
            }
            return null;
        }

        private static bool Has(ObjectiveDef def, string key) => def.Params[key] != null && def.Params[key].Type != JTokenType.Null;

        private static bool Any(ObjectiveDef def, string[] keys)
        {
            foreach (string k in keys) if (Has(def, k)) return true;
            return false;
        }

        private static List<string> Names(JToken t)
        {
            if (t == null) return null;
            if (t.Type == JTokenType.String) return string.IsNullOrEmpty((string)t) ? null : new List<string> { (string)t };
            if (!(t is JArray a)) return null;
            var list = new List<string>();
            foreach (JToken x in a) if (x.Type == JTokenType.String) list.Add((string)x);
            return list;
        }
    }

    /// <summary>
    /// Shared rule of follow and escort: the target reached its end point: the location (within
    /// radius_m, default 8 m), or, with no location, the end of its route: the place of its walk_to
    /// task in the mission (RouteEnd), or NpcArrived for it (a follow needs one of these or a
    /// chase: MissionDb checks it at load).
    /// A chase (params.catch_m, or params.chase / params.catch = true): done when the player is
    /// within catch_m (default 3 m) of the target; the target reaching the location is its escape
    /// (sets the lost flag, else the objective fails).
    /// Distance limit (max_distance_m, leash_m, max_gap_m, keep_within_m, max_m, lose_distance_m,
    /// keep_between_m[1] or keep_distance_m[1] when it is a band [min, max]): the player further
    /// away than that for params.lost_after_s (default 10 s) sets the lost flag (lost_flag; for
    /// escort also fail_flag), or without one the objective fails. Too close (min_distance_m,
    /// min_gap_m, min_m, keep_distance_m, keep_between_m[0] or keep_distance_m[0]): each time adds
    /// 1 to too_close_counter / slack_counter. params.settle_s: neither counts until the player was
    /// once inside the band (or keeps the distance), at most so many seconds (he may start beside
    /// the target or behind him).
    /// Unseen: see UnseenRule (follow: params.watchers, else the target watches).
    /// </summary>
    public abstract class TargetReachesPlaceObjective : Objective
    {
        private static readonly string[] Leash = { "max_distance_m", "leash_m", "max_gap_m", "keep_within_m", "max_m", "lose_distance_m" };
        private static readonly string[] NearMin = { "min_distance_m", "min_gap_m", "min_m", "keep_distance_m" };

        private double _farFor;
        private bool _been;
        private double _settleFor;
        private bool _settled;
        private bool _lost;
        private bool _close;
        private bool _chase;
        private string _lostFlag;

        /// <summary>A chase: params.catch_m &gt; 0, or params.chase / params.catch = true.</summary>
        public static bool IsChase(ObjectiveDef d) => d.PNum("catch_m", 0) > 0 || d.PBool("chase") || d.PBool("catch");

        /// <summary>The place a follow / escort ends at: its location, else the place of the target's walk_to task (null when none).</summary>
        public static string RouteEnd(ObjectiveDef d, MissionCtx ctx)
        {
            if (d.Location != null) return d.Location;
            if (d.Target == null) return null;
            foreach (SpawnedEntity e in ctx.EntitiesFor(d.Target))
            {
                JObject t = e.LastTaskAction;
                if (t != null && MissionParser.Str(t, "task") == "walk_to" && MissionParser.Str(t, "location") != null) return MissionParser.Str(t, "location");
            }
            return null;
        }

        protected override void OnStart()
        {
            _chase = IsChase(Def);
            _lostFlag = Def.Type == "escort" ? Def.PFirst("lost_flag", "fail_flag") : Def.PFirst("lost_flag");
            Listen<NpcArrived>(OnArrived);
        }

        private void OnArrived(NpcArrived a)
        {
            if (!Ctx.Matches(Def.Target, a.EntityId, null, null)) return;
            if (Def.Location != null && a.LocationId != null && a.LocationId != Def.Location) return;
            if (_chase)
            {
                if (Def.Location != null) Escaped();
                return;
            }
            RuleMet();
        }

        private void Escaped()
        {
            if (_lost) return;
            _lost = true;
            if (_lostFlag != null) Ctx.SetFlag(_lostFlag, true);
            else Fail();
        }

        protected override void OnTick(float dt)
        {
            if (_chase)
            {
                if (Caught()) { RuleMet(); return; }
                if (Def.Location != null && TargetAt(Def.Location)) Escaped();
            }
            else
            {
                string end = RouteEnd(Def, Ctx);
                if (end != null && TargetAt(end)) { RuleMet(); return; }
            }
            CheckDistance(dt);
        }

        private bool TargetAt(string place)
        {
            return Ctx.TryGetPositionOf(Def.Target, out WorldPos t) && Ctx.TryResolveLocation(place, out WorldPos goal) && t.FlatDistanceM(goal) <= Radius(8);
        }

        /// <summary>A band [min, max] in keep_between_m or keep_distance_m (keep_distance_m may also be a plain minimum).</summary>
        private double Band(int i)
        {
            double v = Def.PPair("keep_between_m", i);
            return v > 0 ? v : Def.PPair("keep_distance_m", i);
        }

        /// <summary>
        /// A scene the stage asks for before this objective is still being watched: until it is over nobody
        /// can close up, so the seconds he may be too far do not run (mission.js inScene).
        /// </summary>
        private bool SceneBefore()
        {
            if (Ctx.Dialogue == null || Ctx.Stage == null) return false;
            foreach (ObjectiveDef o in Ctx.Stage.Objectives)
            {
                if (o.Id == Def.Id) return false;
                if (o.Optional || (o.Type != "watch_cutscene" && o.Type != "choose") || o.P("at") != null || Ctx.DoneObjectives.Contains(o.Id)) continue;
                if (Ctx.Dialogue.IsQueuedOrPlaying(o.P("conversation") ?? o.Target)) return true;
            }
            return false;
        }

        private bool ItsTurn()
        {
            if (Ctx.Stage == null) return true;
            foreach (ObjectiveDef o in Ctx.Stage.Objectives)
            {
                if (o.Id == Def.Id) return true;
                if (!o.Optional && !Ctx.DoneObjectives.Contains(o.Id)) return false;
            }
            return true;
        }

        private void CheckDistance(float dt)
        {
            bool known = Ctx.TryPlayerDistanceTo(Def.Target, out double d);
            double min = Def.PNumFirst(Band(0), NearMin);
            double limit = Def.PNumFirst(Band(1), Leash);
            bool scene = SceneBefore();
            if (!_settled)
            {
                if (!scene) _settleFor += dt;
                bool inside = known && d >= min && (limit <= 0 || d <= limit);
                if (_settleFor < Def.PNum("settle_s", 0) && !inside) return;
                _settled = true;
            }
            if (min > 0 && known)
            {
                if (d < min && !_close)
                {
                    _close = true;
                    CountInto(1, "too_close_counter", "slack_counter");
                }
                else if (d >= min) _close = false;
            }
            if (limit <= 0 || _lost) return;
            // Whom he must fetch first is far off as the stage begins: the rule holds once he was near, or once
            // the objectives before this one are done.
            if (known && d <= limit) _been = true;
            if (!_been && !ItsTurn()) return;
            if (known && d > limit) { if (!scene) _farFor += dt; }
            else _farFor = 0;
            if (_farFor < Def.PNum("lost_after_s", 10)) return;
            Escaped();
        }
    }

    /// <summary>follow: the target reached its end point (see TargetReachesPlaceObjective).</summary>
    public sealed class FollowObjective : TargetReachesPlaceObjective { }

    /// <summary>escort: the target reached its end point (see TargetReachesPlaceObjective).</summary>
    public sealed class EscortObjective : TargetReachesPlaceObjective { }

    /// <summary>
    /// race: the player crossed the finish line (RaceFinished). Place 1 sets params.win_flag, else
    /// lost_flag / lose_flag; params.place_flag gets the place number. params.place: the place the
    /// player must make: finishing behind it sets lost_flag / lose_flag, else the stage's first fail
    /// flag, else fails the objective. params.lead_flag {flag, meters}: won with the nearest rival
    /// at least that far behind (RaceFinished.LeadM) sets the flag.
    /// </summary>
    public sealed class RaceObjective : Objective
    {
        protected override void OnStart()
        {
            RequestMinigame(Def.Minigame);
            Listen<RaceFinished>(r =>
            {
                if (r.ObjectiveId != null && r.ObjectiveId != Def.Id) return;
                string lostFlag = Def.PFirst("lost_flag", "lose_flag");
                if (r.Place == 1) SetFlagParam("win_flag", true);
                else if (lostFlag != null) Ctx.SetFlag(lostFlag, true);
                SetFlagParam("place_flag", r.Place);
                if (r.Place == 1 && Def.Params["lead_flag"] is JObject lead)
                {
                    string flag = MissionParser.Str(lead, "flag");
                    JToken m = lead["meters"];
                    double meters = m != null && (m.Type == JTokenType.Integer || m.Type == JTokenType.Float) ? (double)m : 0;
                    if (flag != null && r.LeadM >= meters) Ctx.SetFlag(flag, true);
                }
                double need = Def.PNum("place", 0);
                if (need > 0 && r.Place > need && lostFlag == null)
                {
                    string f = UnseenRule.StageFailFlag(Ctx.Stage);
                    if (f != null) Ctx.SetFlag(f, true);
                    else { Fail(); return; }
                }
                RuleMet();
            });
        }
    }
}
