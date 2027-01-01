using System;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    // Objectives about lasting some time: wait, defend, survive.

    /// <summary>
    /// wait: done when every rule the file gives is met (with no rule: at once):
    /// - time: time_limit_s or params.seconds. With a stay radius (StayPost) time only counts while
    ///   the player is at his post.
    /// - params.until_timer: that mission timer ran out.
    /// - params.switch_to: the player now controls that hero.
    /// - params.game_days: that many game days passed (sleep / rest skips count). They pass by themselves while
    ///   he waits, one each DayS, when all that stands before this goal in its stage is done and nobody of the
    ///   story speaks: the player has no bed in a mission.
    /// </summary>
    public sealed class WaitObjective : Objective
    {
        private double _counted;
        private StayPost _post;
        private bool _work;
        private WorldPos _last;
        private int _startDay;
        private double _dayT;
        /// <summary>Real seconds a game day takes while he waits for days (preview: mission.js DAY_S).</summary>
        public const double DayS = 2;

        protected override void OnStart()
        {
            _post = new StayPost(Def, Ctx, true);
            _work = Def.P("activity") != null && PlaceId != null;
            _last = Ctx.PlayerPosition;
            _startDay = Ctx.Hub.Clock != null ? Ctx.Hub.Clock.Day : 0;
            Check();
        }

        protected override void OnTick(float dt)
        {
            // Work with the hands (params.activity at a place): only there, and only while the player stands still.
            WorldPos now = Ctx.PlayerPosition;
            bool working = !_work || (now.FlatDistanceM(_last) < 0.6 * dt + 0.002 && PlayerNear(PlaceId, Math.Max(3, Radius(5))));
            _last = now;
            if (_post.Inside(dt) && working) _counted += dt;
            DayGoesBy(dt);
            Check();
        }

        private void DayGoesBy(float dt)
        {
            double days = Def.PNum("game_days", 0);
            if (days <= 0 || Ctx.Hub.Clock == null || Ctx.Hub.Clock.Day - _startDay >= days) return;
            if (!MyTurn() || Ctx.Dialogue?.Current != null) return;
            _dayT += dt;
            if (_dayT < DayS - 1e-6) return;
            _dayT -= DayS;
            Ctx.Hub.Clock.AdvanceGameMinutes(GameClock.MinutesPerDay);
        }

        /// <summary>All required objectives the file writes before this one in the stage are done.</summary>
        private bool MyTurn()
        {
            StageDef stage = Ctx.Stage;
            if (stage == null || Def.Optional || stage.CompleteWhen == "any") return true;
            foreach (ObjectiveDef o in stage.Objectives)
            {
                if (o.Id == Def.Id) return true;
                if (!o.Optional && !Ctx.DoneObjectives.Contains(o.Id)) return false;
            }
            return true;
        }

        // params.until_objective: it lasts as long as that goal ("Keep the horses fresh", while he drives);
        // params.lost_if_flag: the flag that says he did not: it is lost then.
        private void Check()
        {
            string lost = Def.P("lost_if_flag");
            if (lost != null && FlagValues.IsTruthy(Ctx.GetFlag(lost))) { Fail(); return; }
            string with = Def.P("until_objective");
            if (with != null && !Ctx.IsOver(with)) return;
            double need = DurationS;
            if (need > 0 && _counted < need) return;
            string timer = Def.P("until_timer");
            if (timer != null && !Ctx.TimerExpired(timer)) return;
            string hero = Def.P("switch_to");
            if (hero != null && Ctx.HeroId != hero) return;
            double days = Def.PNum("game_days", 0);
            if (days > 0 && (Ctx.Hub.Clock == null || Ctx.Hub.Clock.Day - _startDay < days)) return;
            RuleMet();
        }
    }

    /// <summary>
    /// The place a wait or defend keeps the player at: params.stay_in_radius_m (stay_in_radius =
    /// true: 5 m) around where he stood when it started (defend: around its location, if it has
    /// one): time only counts inside, and being outside sets params.moved_flag / fail_flag. With no
    /// stay radius but a location and one of those flags: leaving the location's radius_m (default
    /// 5 m) after being inside sets the flag, and time counts everywhere. params.left_after_s: the
    /// flag is set only when he was out for so long in one go.
    /// A post with no named place has no mark, so nobody can be sent back to it: moved out of it (a
    /// scene, a talk, a push of the crowd), the player has a new one where he then stands still for
    /// StillS, and the time goes on from where it was (the flag stays set). A named place stays.
    /// </summary>
    public sealed class StayPost
    {
        private readonly MissionCtx _ctx;
        private readonly string _flag;
        private readonly bool _hasCentre;
        private readonly double _r;
        private readonly bool _counts;
        private readonly bool _moves;
        private WorldPos _centre;
        private WorldPos _last;
        private readonly double _after;
        private double _still;
        private double _out;
        private bool _was;

        private const double StillS = 1.5;

        public StayPost(ObjectiveDef def, MissionCtx ctx, bool atLocation)
        {
            _ctx = ctx;
            _flag = def.PFirst("moved_flag", "fail_flag");
            _after = def.PNum("left_after_s", 0);
            _r = def.PNum("stay_in_radius_m", 0);
            if (_r <= 0 && def.PBool("stay_in_radius")) _r = def.Location != null && def.RadiusM > 0 ? def.RadiusM : 5;
            bool hasLoc = def.Location != null && ctx.TryResolveLocation(def.Location, out _centre);
            if (_r > 0)
            {
                _moves = !(atLocation && hasLoc);
                if (_moves) _centre = ctx.PlayerPosition;
                _last = ctx.PlayerPosition;
                _hasCentre = true;
                _counts = true;
            }
            else if (hasLoc && _flag != null)
            {
                _r = def.RadiusM > 0 ? def.RadiusM : 5;
                _hasCentre = true;
                _counts = false;
            }
        }

        /// <summary>True while the time counts; sets the flag when the player is out.</summary>
        public bool Inside(double dt)
        {
            if (!_hasCentre) return true;
            WorldPos now = _ctx.PlayerPosition;
            bool inR = now.FlatDistanceM(_centre) <= _r;
            if (_moves)
            {
                _still = !inR && now.FlatDistanceM(_last) < 0.6 * dt + 0.002 ? _still + dt : 0;
                _last = now;
                if (_still >= StillS) { _centre = now; _still = 0; }
            }
            if (inR) _was = true;
            bool outside = !inR && (_counts || _was);
            _out = outside ? _out + dt : 0;
            if (outside && _flag != null && _out > _after) _ctx.SetFlag(_flag, true);
            return _counts ? inR : true;
        }
    }

    /// <summary>
    /// defend: the target (an NPC or prop; a place cannot die) stays alive until the time
    /// (time_limit_s / params.seconds) runs out, or until params.until_objective / params.until
    /// (an objective id, a timer or a flag) is met. The target dying fails the objective.
    /// With a stay radius, time only counts while the player is at his post (StayPost).
    /// until_objective: what was said as the stage began is still heard to its end (EndTalkS at most).
    /// params.until_down (defend and survive; a person or a group of the mission, or a list of them): when the
    /// last of them is down, driven off or gone, the goal is done, after the same talk. The time stays as the
    /// longest it can last. While the player lies at 0 prana no time counts.
    /// </summary>
    public sealed class DefendObjective : Objective
    {
        internal const double EndTalkS = 20;
        private StayPost _post;
        private double _held;
        private double _talkTo = -1;
        private readonly LastFoes _foes = new LastFoes();

        protected override void OnStart()
        {
            _post = new StayPost(Def, Ctx, true);
            Check();
        }

        protected override void OnTick(float dt)
        {
            if (_post.Inside(dt) && !Ctx.PlayerLying) _held += dt;
            Check();
        }

        private void Check()
        {
            if (TargetLost(this, Ctx)) { Fail(); return; }
            double need = DurationS;
            bool timeOver = need > 0 && _held >= need;
            bool untilMet = UntilMet();
            string obj = Def.P("until_objective");          // (left out by its "if": the time alone counts)
            bool hasUntil = (obj != null && !Ctx.LeftOut.Contains(obj)) || Def.P("until") != null;
            if (timeOver || untilMet || _foes.AllDown(this, Ctx) || (need <= 0 && !hasUntil)) RuleMet();
        }

        private bool UntilMet()
        {
            string obj = Def.P("until_objective");
            if (obj != null && Ctx.DoneObjectives.Contains(obj))
            {
                if (_talkTo < 0) _talkTo = Elapsed + EndTalkS;
                if (Elapsed >= _talkTo || !StageTalks(Ctx)) return true;
            }
            string until = Def.P("until");
            if (until == null) return false;
            if (Ctx.DoneObjectives.Contains(until)) return true;
            if (Ctx.TimerExpired(until)) return true;
            return FlagValues.IsTruthy(Ctx.GetFlag(until));
        }

        /// <summary>True while a talk that the start of this stage began is still spoken or waits its turn.</summary>
        internal static bool StageTalks(MissionCtx ctx)
        {
            StageDef stage = ctx.Stage;
            if (stage == null || ctx.Dialogue == null) return false;
            foreach (JToken t in stage.OnEnter)
            {
                if (!(t is JObject a) || (string)a["do"] != "play_dialogue") continue;
                string conv = (string)a["conversation"];
                if (conv != null && ctx.Dialogue.IsQueuedOrPlaying(conv)) return true;
            }
            return false;
        }

        /// <summary>True when the objective's target is an NPC or prop that is dead or gone.</summary>
        internal static bool TargetLost(Objective o, MissionCtx ctx)
        {
            string t = o.Def.Target;
            if (t == null || t.StartsWith("loc_", StringComparison.Ordinal)) return false;
            return ctx.IsGoneOrDead(t);
        }
    }

    /// <summary>params.until_down of a defend or survive: the last of those who came against him is down, fled or gone.</summary>
    internal sealed class LastFoes
    {
        private double _talkTo = -1;

        public bool AllDown(Objective o, MissionCtx ctx)
        {
            JToken who = o.Def.Params?["until_down"];
            if (who == null || o.Elapsed <= 1) return false;
            bool any = false;
            foreach (JToken t in who is JArray list ? (System.Collections.Generic.IEnumerable<JToken>)list : new[] { who })
            {
                foreach (SpawnedEntity e in ctx.EntitiesFor((string)t))
                {
                    if (!ctx.IsOut(e.EntityId)) return false;
                    any = true;
                }
            }
            if (!any) return false;
            if (_talkTo < 0) _talkTo = o.Elapsed + DefendObjective.EndTalkS;
            return o.Elapsed >= _talkTo || !DefendObjective.StageTalks(ctx);
        }
    }

    /// <summary>survive: the time (time_limit_s / params.seconds) ran out and the target (if any) is alive.
    /// params.until_down: as with a defend, above.</summary>
    public sealed class SurviveObjective : Objective
    {
        private readonly LastFoes _foes = new LastFoes();
        private double _lay;

        protected override void OnStart() => Check();

        protected override void OnTick(float dt)
        {
            if (Ctx.PlayerLying) _lay += dt;
            Check();
        }

        private void Check()
        {
            if (DefendObjective.TargetLost(this, Ctx)) { Fail(); return; }
            if (Elapsed - _lay >= DurationS || _foes.AllDown(this, Ctx)) RuleMet();
        }
    }
}
