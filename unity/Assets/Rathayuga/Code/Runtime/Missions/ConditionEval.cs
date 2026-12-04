using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    /// <summary>
    /// Answers any "condition" object of a mission file (doc 02 B14, doc 14 B9.2).
    /// One entry per condition type. A type that is not here is a LOAD error (MissionDb),
    /// never a silent false.
    /// </summary>
    public sealed class ConditionEval
    {
        private readonly Dictionary<string, Func<JObject, MissionCtx, bool>> _types =
            new Dictionary<string, Func<JObject, MissionCtx, bool>>(StringComparer.Ordinal);

        // Fields each type must have (checked at load). "a|b" = at least one of them.
        private readonly Dictionary<string, string[]> _required = new Dictionary<string, string[]>(StringComparer.Ordinal);

        // Warrior grades from low to high (schema $defs.grade).
        private static readonly string[] GradeOrder = { "padati", "ardharathi", "rathi", "atirathi", "maharathi" };

        public ConditionEval()
        {
            // --- combining
            Add("all", (o, ctx) => AllOf(o, ctx), "of");
            Add("any", (o, ctx) => AnyOf(o, ctx), "of");
            Add("not", (o, ctx) => !AnyOf(o, ctx), "of");

            // --- flags and story
            Add("flag", (o, ctx) => FlagValues.AreEqual(ctx.GetFlag(Str(o, "flag")), o["equals"]), "flag");
            Add("mission_passed", (o, ctx) => ctx.Log.IsPassed(Str(o, "mission")), "mission");
            Add("chapter_at_least", (o, ctx) => ctx.Progress != null && ctx.Progress.Chapter >= Num(o, "value"), "value");
            Add("objective_done", (o, ctx) => ctx.DoneObjectives.Contains(Str(o, "objective")), "objective");
            Add("stage_reached", (o, ctx) => ctx.StagesReached.Contains(Str(o, "stage")), "stage");
            // the chosen approach: set by ApproachChosen, or by a conversation that sets the flag "approach" (schema: approaches)
            Add("approach_is", (o, ctx) => (ctx.Approach ?? (ctx.GetFlag("approach") is JValue v && v.Type == JTokenType.String ? (string)v : null)) == Str(o, "approach"), "approach");
            Add("fails_at_least", (o, ctx) => ctx.Def != null && ctx.Log.FailsAt(ctx.Def.Id, ctx.CheckpointStage ?? ctx.StageId) >= Num(o, "value"), "value");

            // --- hero numbers
            Add("dharma_at_least", (o, ctx) => ctx.Progress != null && ctx.Progress.Dharma(ctx.HeroId) >= Num(o, "value"), "value");
            Add("dharma_at_most", (o, ctx) => ctx.Progress != null && ctx.Progress.Dharma(ctx.HeroId) <= Num(o, "value"), "value");
            Add("standing_at_least", (o, ctx) => ctx.Progress != null && ctx.Progress.Standing(ctx.HeroId, Str(o, "org")) >= Num(o, "value"), "org", "value");
            Add("skill_at_least", (o, ctx) => ctx.Progress != null && ctx.Progress.Skill(ctx.HeroId, Str(o, "skill")) >= Num(o, "value"), "skill", "value");
            Add("level_at_least", (o, ctx) => ctx.Progress != null && ctx.Progress.Level(ctx.HeroId) >= Num(o, "value"), "value");
            Add("grade_at_least", (o, ctx) => ctx.Progress != null && GradeIndex(ctx.Progress.Grade(ctx.HeroId)) >= GradeIndex(Str(o, "grade")), "grade");
            Add("kings_men_at_least", (o, ctx) => ctx.Progress != null && ctx.Progress.KingsMenLevel(ctx.HeroId) >= Num(o, "value"), "value");
            Add("nishka_at_least", (o, ctx) => ctx.Hub.Inventory != null && ctx.Hub.Inventory.Nishka(ctx.HeroId) >= Num(o, "value"), "value");
            Add("has_item", HasItem, "item");

            // --- mission state
            Add("timer_expired", (o, ctx) => ctx.TimerExpired(Str(o, "timer")), "timer");
            Add("counter_at_least", (o, ctx) => ctx.GetCounter(Str(o, "counter")) >= Num(o, "value"), "counter", "value");
            Add("time_between", TimeBetween, "from", "to");

            // --- world
            Add("player_dead", (o, ctx) => ctx.PlayerDead);
            Add("npc_dead", (o, ctx) => NpcDead(o, ctx), "npc");
            Add("npc_hurt_by_player", NpcHurtByPlayer, "npc");
            Add("entity_destroyed", (o, ctx) => ctx.IsGoneOrDead(Str(o, "entity")), "entity");
            Add("distance_greater", (o, ctx) => Distance(o, ctx, out double d) && d > Num(o, "meters"), "meters", "location|npc|entity");
            Add("distance_less", (o, ctx) => Distance(o, ctx, out double d) && d < Num(o, "meters"), "meters", "location|npc|entity");
            Add("player_in_area", PlayerInArea, "location");
        }

        /// <summary>All condition types this evaluator knows.</summary>
        public IEnumerable<string> Types => _types.Keys;

        public bool IsKnown(string type) => type != null && _types.ContainsKey(type);

        /// <summary>Adds or replaces a condition type (for game systems added later).</summary>
        public void Register(string type, Func<JObject, MissionCtx, bool> eval, params string[] requiredFields)
        {
            _types[type] = eval ?? throw new ArgumentNullException(nameof(eval));
            _required[type] = requiredFields ?? new string[0];
        }

        /// <summary>
        /// Answers a condition. A null condition is true. An unknown type is false and logged
        /// (MissionDb already reported it as a load error).
        /// </summary>
        public bool Eval(JObject cond, MissionCtx ctx)
        {
            if (cond == null) return true;
            string type = Str(cond, "type");
            if (type == null || !_types.TryGetValue(type, out var fn))
            {
                ctx.WarnOnce("unknown condition type '" + type + "'");
                return false;
            }
            return fn(cond, ctx);
        }

        /// <summary>Checks a condition tree at load time: known types and required fields.</summary>
        public void Validate(JToken cond, string where, List<string> errors)
        {
            if (!(cond is JObject o))
            {
                errors.Add(where + ": condition is not an object");
                return;
            }
            string type = Str(o, "type");
            if (type == null || !_types.ContainsKey(type))
            {
                errors.Add(where + ": unknown condition type '" + type + "'");
                return;
            }
            CheckRequired(o, _required[type], where + " (" + type + ")", errors);
            if (o["of"] is JArray of)
            {
                if (of.Count == 0) errors.Add(where + " (" + type + "): empty 'of'");
                for (int i = 0; i < of.Count; i++) Validate(of[i], where + "/" + type + "[" + i + "]", errors);
            }
        }

        // ------------------------------------------------------------ the types

        private void Add(string type, Func<JObject, MissionCtx, bool> fn, params string[] required)
        {
            _types[type] = fn;
            _required[type] = required;
        }

        private bool AllOf(JObject o, MissionCtx ctx)
        {
            if (!(o["of"] is JArray of)) return true;
            foreach (JToken c in of) if (!Eval(c as JObject, ctx)) return false;
            return true;
        }

        // "any" is true when one of its conditions is true.
        // "not" is true when none of its conditions is true (with one condition: plain NOT).
        private bool AnyOf(JObject o, MissionCtx ctx)
        {
            if (!(o["of"] is JArray of)) return false;
            foreach (JToken c in of) if (Eval(c as JObject, ctx)) return true;
            return false;
        }

        private static bool HasItem(JObject o, MissionCtx ctx)
        {
            if (ctx.Hub.Inventory == null) return false;
            int need = o["value"] != null ? (int)Num(o, "value") : 1;
            return ctx.Hub.Inventory.Count(ctx.HeroId, Str(o, "item")) >= Math.Max(1, need);
        }

        // Hours of the game clock; a window like 22..4 goes over midnight.
        private static bool TimeBetween(JObject o, MissionCtx ctx)
        {
            if (ctx.Hub.Clock == null) return false;
            return InHours(ctx.Hub.Clock.HourOfDay, Num(o, "from"), Num(o, "to"));
        }

        /// <summary>True when hour is in [from, to). from > to means the window goes over midnight.</summary>
        public static bool InHours(double hour, double from, double to)
        {
            if (from <= to) return hour >= from && hour < to;
            return hour >= from || hour < to;
        }

        private static bool NpcDead(JObject o, MissionCtx ctx)
        {
            string id = Str(o, "npc");
            string entity = ctx.EntityIdOf(id);
            return ctx.Hub.Npcs != null && ctx.Hub.Npcs.IsDead(entity);
        }

        private static bool NpcHurtByPlayer(JObject o, MissionCtx ctx)
        {
            if (ctx.Hub.Npcs == null) return false;
            return ctx.Hub.Npcs.WasHurtByPlayer(ctx.EntityIdOf(Str(o, "npc")));
        }

        // From the entity (or the player) to the npc (or the location).
        private static bool Distance(JObject o, MissionCtx ctx, out double meters)
        {
            meters = 0;
            WorldPos from;
            string entity = Str(o, "entity");
            if (entity != null)
            {
                if (!ctx.TryGetPositionOf(entity, out from)) return false;
            }
            else from = ctx.PlayerPosition;

            string to = Str(o, "npc") ?? Str(o, "location");
            if (to == null || !ctx.TryGetPositionOf(to, out WorldPos target)) return false;
            meters = from.FlatDistanceM(target);
            return true;
        }

        // A location with a radius ("meters", default 25 m).
        private static bool PlayerInArea(JObject o, MissionCtx ctx)
        {
            if (!ctx.TryPlayerDistanceTo(Str(o, "location"), out double d)) return false;
            double r = o["meters"] != null ? Num(o, "meters") : 25;
            return d <= r;
        }

        private static int GradeIndex(string grade) => grade == null ? -1 : Array.IndexOf(GradeOrder, grade);

        // ------------------------------------------------------------ helpers

        private static string Str(JObject o, string key) => MissionParser.Str(o, key);

        private static double Num(JObject o, string key) => MissionParser.Num(o, key, 0);

        /// <summary>Adds an error for each required field that is missing ("a|b" = one of them).</summary>
        public static void CheckRequired(JObject o, string[] required, string where, List<string> errors)
        {
            if (required == null) return;
            foreach (string r in required)
            {
                bool found = false;
                foreach (string alt in r.Split('|'))
                {
                    if (o[alt] != null && o[alt].Type != JTokenType.Null) { found = true; break; }
                }
                if (!found) errors.Add(where + ": missing '" + r + "'");
            }
        }
    }
}
