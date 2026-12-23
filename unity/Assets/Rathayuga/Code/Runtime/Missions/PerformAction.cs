using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    /// <summary>
    /// An NPC service that can show a scene act (optional: the world's people, not the mission rules). The engine's
    /// animation layer implements it; a world without it (the mission robot, the tests) just skips the act.
    /// </summary>
    public interface INpcActing
    {
        /// <summary>The NPC does the act ("kneel", "shoot_bow", "weep" ...), facing target (an entity id, a roster
        /// id, "hero" or null), for seconds (0 = until another act), looping or once.</summary>
        void Perform(string entityId, string act, string target, float seconds, bool loop);
    }

    /// <summary>
    /// The "perform" action (scene direction, doc 02 B14): { "do": "perform", "id": ..., "act": ..., "target", "loop",
    /// "seconds" }. The acts are the same list as preview/src/game/acting_rules.js ACT_IDS and the schema's $defs.act.
    /// Purely visual: it never changes a flag, an objective or the robot's path through a mission.
    /// </summary>
    public static class PerformAction
    {
        public static readonly HashSet<string> Acts = new HashSet<string>(StringComparer.Ordinal)
        {
            "idle", "talk", "listen", "nod", "point", "beckon", "stop", "give", "receive", "namaste", "bow_head",
            "touch_feet", "bless", "vow", "wave", "cheer", "laugh", "weep", "mourn", "sad", "afraid", "cower", "flee",
            "angry", "stern", "proud", "urgent", "think", "embrace", "kneel", "sit", "lie", "sleep", "dead", "wounded",
            "bound", "pray", "pray_fire", "teach", "stately", "attend", "shoot_bow", "aim_bow", "hold_bow", "fight",
            "hold_weapon", "spear_guard", "hold_torch", "drum", "conch", "dance", "wrestle", "carry", "carry_pot",
            "hammer", "sweep", "draw_water", "sell", "herd", "wash", "row", "cook", "play", "read_scroll", "tend",
            "proclaim", "ride", "drive", "held", "grip", "fist", "palm"
        };

        /// <summary>Adds "perform" to an ActionExec (one line in its constructor).</summary>
        public static void Register(ActionExec exec) => exec.Register("perform", Run, "id", "act");

        public static ActionHandle Run(JObject a, MissionCtx ctx)
        {
            string act = MissionParser.Str(a, "act");
            if (act == null || !Acts.Contains(act)) { ctx.WarnOnce("perform: unknown act '" + act + "'"); return ActionHandle.Done; }
            if (!(ctx.Hub.Npcs is INpcActing acting)) return ActionHandle.Done;
            string id = MissionParser.Str(a, "id");
            string target = MissionParser.Str(a, "target");
            float seconds = a["seconds"] != null ? a.Value<float>("seconds") : 0f;
            bool loop = a["loop"] != null ? a.Value<bool>("loop") : seconds <= 0f;
            List<SpawnedEntity> list = ctx.EntitiesFor(id);
            if (list.Count == 0) { acting.Perform(id, act, target, seconds, loop); return ActionHandle.Done; }
            foreach (SpawnedEntity e in list) if (e.Kind == SpawnKind.Npc) acting.Perform(e.EntityId, act, target, seconds, loop);
            return ActionHandle.Done;
        }
    }
}
