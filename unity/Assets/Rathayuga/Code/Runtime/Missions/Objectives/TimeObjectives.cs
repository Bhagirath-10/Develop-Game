using System;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    // Objectives about lasting some time: wait, defend, survive.

    /// <summary>
    /// wait: done when every rule the file gives is met (with no rule: at once):
    /// - time: time_limit_s or params.seconds. With params.stay_in_radius_m (or stay_in_radius
    ///   = true, 5 m) time only counts while the player stays near where he started; leaving
    ///   sets params.moved_flag.
    /// - params.until_timer: that mission timer ran out.
    /// - params.switch_to: the player now controls that hero.
    /// - params.game_days: that many game days passed (sleep / rest skips count).
    /// </summary>
    public sealed class WaitObjective : Objective
    {
        private double _counted;
        private WorldPos _start;
        private int _startDay;

        protected override void OnStart()
        {
            _start = Ctx.PlayerPosition;
            _startDay = Ctx.Hub.Clock != null ? Ctx.Hub.Clock.Day : 0;
            Check();
        }

        protected override void OnTick(float dt)
        {
            double r = StayRadius();
            if (r > 0 && Ctx.PlayerPosition.FlatDistanceM(_start) > r) SetFlagParam("moved_flag", true);
            else _counted += dt;
            Check();
        }

        private double StayRadius()
        {
            double r = Def.PNum("stay_in_radius_m", 0);
            if (r <= 0 && Def.PBool("stay_in_radius")) r = 5;
            return r;
        }

        private void Check()
        {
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
    /// defend: the target (an NPC or prop; a place cannot die) stays alive until the time
    /// (time_limit_s / params.seconds) runs out, or until params.until_objective / params.until
    /// (an objective id, a timer or a flag) is met. The target dying fails the objective.
    /// </summary>
    public sealed class DefendObjective : Objective
    {
        protected override void OnStart() => Check();

        protected override void OnTick(float dt) => Check();

        private void Check()
        {
            if (TargetLost(this, Ctx)) { Fail(); return; }
            double need = DurationS;
            bool timeOver = need > 0 && Elapsed >= need;
            bool untilMet = UntilMet();
            bool hasUntil = Def.P("until_objective") != null || Def.P("until") != null;
            if (timeOver || untilMet || (need <= 0 && !hasUntil)) RuleMet();
        }

        private bool UntilMet()
        {
            string obj = Def.P("until_objective");
            if (obj != null && Ctx.DoneObjectives.Contains(obj)) return true;
            string until = Def.P("until");
            if (until == null) return false;
            if (Ctx.DoneObjectives.Contains(until)) return true;
            if (Ctx.TimerExpired(until)) return true;
            return FlagValues.IsTruthy(Ctx.GetFlag(until));
        }

        /// <summary>True when the objective's target is an NPC or prop that is dead or gone.</summary>
        internal static bool TargetLost(Objective o, MissionCtx ctx)
        {
            string t = o.Def.Target;
            if (t == null || t.StartsWith("loc_", StringComparison.Ordinal)) return false;
            return ctx.IsGoneOrDead(t);
        }
    }

    /// <summary>survive: the time (time_limit_s / params.seconds) ran out and the target (if any) is alive.</summary>
    public sealed class SurviveObjective : Objective
    {
        protected override void OnStart() => Check();

        protected override void OnTick(float dt) => Check();

        private void Check()
        {
            if (DefendObjective.TargetLost(this, Ctx)) { Fail(); return; }
            if (Elapsed >= DurationS) RuleMet();
        }
    }
}
