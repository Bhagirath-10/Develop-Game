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
    /// </summary>
    public sealed class DeliverObjective : Objective
    {
        protected override void OnTick(float dt)
        {
            string place = PlaceId ?? Def.P("deliver_to");
            if (place == null && Def.Target != null && !IsItem(Def.Target)) place = Def.Target;
            if (!PlayerNear(place, Radius(4))) return;
            if (IsItem(Def.Target))
            {
                IInventory inv = Ctx.Hub.Inventory;
                if (inv == null || inv.Count(Ctx.HeroId, Def.Target) < Count()) return;
            }
            RuleMet();
        }

        private static bool IsItem(string id) => id != null && id.StartsWith("item_", System.StringComparison.Ordinal);
    }

    /// <summary>drive_chariot: the player reached the place (default 10 m) while on a vehicle.</summary>
    public sealed class DriveChariotObjective : Objective
    {
        protected override void OnTick(float dt)
        {
            if (string.IsNullOrEmpty(Ctx.PlayerVehicle)) return;
            if (PlayerNear(PlaceId ?? Def.Target, Radius(10))) RuleMet();
        }
    }

    /// <summary>
    /// reach_unseen: the player reached the place (default 3 m) and no watcher's detect meter
    /// filled. A full meter sets the "seen" flag that the stage fails on:
    /// params.seen_flag, else params.detect_flag, else the flag of the stage's first "flag" fail check.
    /// A partly filled meter sets the "half seen" flag: params.half_seen_flag, else "&lt;first part of
    /// the seen flag&gt;.half_seen" (ch01: "ch01.half_seen", used by its medal).
    /// params.count_spotted_in counts full meters. params.watchers limits who can see the player.
    /// </summary>
    public sealed class ReachUnseenObjective : Objective
    {
        private string _seenFlag;
        private string _halfFlag;
        private System.Collections.Generic.HashSet<string> _watchers;
        private bool _seen;

        /// <summary>The flag set when the player is seen (for tests and debug).</summary>
        public string SeenFlag => _seenFlag;
        public string HalfSeenFlag => _halfFlag;

        protected override void OnStart()
        {
            _seenFlag = Def.P("seen_flag") ?? Def.P("detect_flag") ?? StageFailFlag(Ctx.Stage);
            _halfFlag = Def.P("half_seen_flag");
            if (_halfFlag == null && _seenFlag != null)
            {
                int dot = _seenFlag.IndexOf('.');
                _halfFlag = (dot > 0 ? _seenFlag.Substring(0, dot) : _seenFlag) + ".half_seen";
            }
            if (Def.Params["watchers"] is JArray w)
            {
                _watchers = new System.Collections.Generic.HashSet<string>(System.StringComparer.Ordinal);
                foreach (JToken t in w)
                {
                    foreach (SpawnedEntity e in Ctx.EntitiesFor((string)t)) _watchers.Add(e.EntityId);
                    _watchers.Add(Ctx.EntityIdOf((string)t));
                }
            }
            Listen<WatcherAlert>(OnAlert);
        }

        private void OnAlert(WatcherAlert a)
        {
            if (_watchers != null && !_watchers.Contains(a.WatcherEntityId)) return;
            if (a.Meter >= 1f)
            {
                if (_seenFlag != null) Ctx.SetFlag(_seenFlag, true);
                CountInto(1, "count_spotted_in");
                _seen = true;
            }
            else if (a.Meter > 0f && _halfFlag != null)
            {
                Ctx.SetFlag(_halfFlag, true);
            }
        }

        protected override void OnTick(float dt)
        {
            // Seen with no flag to fail on: the objective cannot be done unseen any more.
            if (_seen && _seenFlag == null && Def.P("count_spotted_in") == null) { Fail(); return; }
            if (PlayerNear(PlaceId ?? Def.Target, Radius(3))) RuleMet();
        }

        /// <summary>The flag of the first "flag ... equals true" check in the stage's fail list.</summary>
        public static string StageFailFlag(StageDef stage)
        {
            if (stage == null) return null;
            foreach (FailDef f in stage.Fail)
            {
                string flag = FirstFlag(f.When);
                if (flag != null) return flag;
            }
            return null;
        }

        private static string FirstFlag(JObject c)
        {
            if (c == null) return null;
            string type = MissionParser.Str(c, "type");
            if (type == "flag")
            {
                JToken eq = c["equals"];
                bool wantsTrue = eq == null || (eq.Type == JTokenType.Boolean && (bool)eq);
                return wantsTrue ? MissionParser.Str(c, "flag") : null;
            }
            if ((type == "any" || type == "all") && c["of"] is JArray of)
            {
                foreach (JToken t in of)
                {
                    string f = FirstFlag(t as JObject);
                    if (f != null) return f;
                }
            }
            return null;
        }
    }

    /// <summary>
    /// Shared rule of follow and escort: the target reached its end point (the location, within
    /// radius_m, default 8 m; or an NpcArrived event for it). If params give a distance limit
    /// (max_distance_m, leash_m, max_gap_m, keep_within_m) and the player stays further away than
    /// that for params.lost_after_s (default 10 s), params.lost_flag is set, or without that flag
    /// the objective fails.
    /// </summary>
    public abstract class TargetReachesPlaceObjective : Objective
    {
        private double _farFor;
        private bool _lost;

        protected override void OnStart()
        {
            Listen<NpcArrived>(OnArrived);
        }

        private void OnArrived(NpcArrived a)
        {
            if (!Ctx.Matches(Def.Target, a.EntityId, null, null)) return;
            if (Def.Location != null && a.LocationId != null && a.LocationId != Def.Location) return;
            RuleMet();
        }

        protected override void OnTick(float dt)
        {
            if (Def.Location != null && Ctx.TryGetPositionOf(Def.Target, out WorldPos t) &&
                Ctx.TryResolveLocation(Def.Location, out WorldPos goal) && t.FlatDistanceM(goal) <= Radius(8))
            {
                RuleMet();
                return;
            }
            CheckLeash(dt);
        }

        private void CheckLeash(float dt)
        {
            double limit = Def.PNum("max_distance_m", Def.PNum("leash_m", Def.PNum("max_gap_m", Def.PNum("keep_within_m", 0))));
            if (limit <= 0 || _lost) return;
            if (Ctx.TryPlayerDistanceTo(Def.Target, out double d) && d > limit) _farFor += dt;
            else _farFor = 0;
            if (_farFor < Def.PNum("lost_after_s", 10)) return;
            _lost = true;
            if (Def.P("lost_flag") != null) SetFlagParam("lost_flag", true);
            else Fail();
        }
    }

    /// <summary>follow: the target reached its end point (see TargetReachesPlaceObjective).</summary>
    public sealed class FollowObjective : TargetReachesPlaceObjective { }

    /// <summary>escort: the target reached its end point (see TargetReachesPlaceObjective).</summary>
    public sealed class EscortObjective : TargetReachesPlaceObjective { }

    /// <summary>
    /// race: the player crossed the finish line (RaceFinished). Place 1 sets params.win_flag;
    /// params.place_flag gets the place number; a lost race sets params.lost_flag.
    /// </summary>
    public sealed class RaceObjective : Objective
    {
        protected override void OnStart()
        {
            RequestMinigame(Def.Minigame);
            Listen<RaceFinished>(r =>
            {
                if (r.Place == 1) SetFlagParam("win_flag", true);
                else SetFlagParam("lost_flag", true);
                SetFlagParam("place_flag", r.Place);
                RuleMet();
            });
        }
    }
}
