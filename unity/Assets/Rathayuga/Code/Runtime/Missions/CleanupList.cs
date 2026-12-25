using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    /// <summary>What kind of thing a mission spawned.</summary>
    public enum SpawnKind
    {
        Npc,
        Prop,
    }

    /// <summary>One thing the mission spawned: its mission-local id and its runtime entity id.</summary>
    public sealed class SpawnedEntity
    {
        /// <summary>The id the mission file gave ("drona", "spent_arrows").</summary>
        public string LocalId;
        /// <summary>The id the NPC or world service gave back.</summary>
        public string EntityId;
        public SpawnKind Kind;
        /// <summary>Roster id for NPCs ("npc_drona"), null for props.</summary>
        public string NpcId;
        /// <summary>Archetype or prop model ("guru", "wooden_bird").</summary>
        public string Model;
        /// <summary>The spawn action from the file (used to spawn it again on Retry).</summary>
        public JObject SpawnAction;
        /// <summary>The last set_npc_task action given to it (given again after a respawn), or null.</summary>
        public JObject LastTaskAction;

        public override string ToString() => LocalId + " -> " + EntityId;
    }

    /// <summary>
    /// Every entity a mission spawns (doc 02 B14 "Cleanup list"). At the end everything is
    /// removed except the ids in cleanup.keep (for example the bird target of ch01).
    /// </summary>
    public sealed class CleanupList
    {
        private readonly List<SpawnedEntity> _items = new List<SpawnedEntity>();
        private readonly Dictionary<string, SpawnedEntity> _byLocal = new Dictionary<string, SpawnedEntity>(StringComparer.Ordinal);
        private readonly Dictionary<string, SpawnedEntity> _byEntity = new Dictionary<string, SpawnedEntity>(StringComparer.Ordinal);

        public IReadOnlyList<SpawnedEntity> Items => _items;

        public int Count => _items.Count;

        /// <summary>Adds a spawned thing. A second spawn with the same local id replaces the first entry.</summary>
        public void Add(SpawnedEntity e)
        {
            if (e == null || e.EntityId == null) return;
            if (e.LocalId != null && _byLocal.TryGetValue(e.LocalId, out SpawnedEntity old)) Remove(old);
            _items.Add(e);
            if (e.LocalId != null) _byLocal[e.LocalId] = e;
            _byEntity[e.EntityId] = e;
        }

        public bool Remove(SpawnedEntity e)
        {
            if (e == null || !_items.Remove(e)) return false;
            if (e.LocalId != null && _byLocal.TryGetValue(e.LocalId, out SpawnedEntity cur) && cur == e) _byLocal.Remove(e.LocalId);
            _byEntity.Remove(e.EntityId);
            return true;
        }

        public SpawnedEntity ByLocalId(string localId) => localId != null && _byLocal.TryGetValue(localId, out SpawnedEntity e) ? e : null;

        public SpawnedEntity ByEntityId(string entityId) => entityId != null && _byEntity.TryGetValue(entityId, out SpawnedEntity e) ? e : null;

        /// <summary>
        /// The spawned NPC with this roster id ("npc_drona"), or null. Somebody with a name is one person: when a later
        /// stage made him again under another local id, the new one is meant ("escort npc_sanjaya" took the old Sanjaya).
        /// Of guards and other nameless ones (npc_s_, npc_x_, npc_a_) it is the first.
        /// </summary>
        public SpawnedEntity ByNpcId(string npcId)
        {
            if (npcId == null) return null;
            SpawnedEntity found = null;
            foreach (SpawnedEntity e in _items)
            {
                if (e.NpcId != npcId) continue;
                found = e;
                if (!HasName(npcId)) break;
            }
            return found;
        }

        // the same rule as the page's oneMan (preview/src/game/comings.js)
        private static bool HasName(string npcId) =>
            Named.IsMatch(npcId) && !Beast.IsMatch(npcId);
        private static readonly System.Text.RegularExpressions.Regex Named = new System.Text.RegularExpressions.Regex("^npc_([op]_|[a-z]{2})");
        private static readonly System.Text.RegularExpressions.Regex Beast = new System.Text.RegularExpressions.Regex(
            "^npc_(horse|cow|bull|ox|pony|donkey|elephant|dog|chital|cobra|crow|jackal|vulture|wolf|wild_boar|gharial|mugger|sloth_bear)(_|$)");

        /// <summary>
        /// Removes everything from the world, except local ids in keep (they stay in the world
        /// and are only forgotten by the mission). Returns the entries that were kept.
        /// </summary>
        public List<SpawnedEntity> DespawnAll(INpcService npcs, IWorld world, ICollection<string> keep)
        {
            var kept = new List<SpawnedEntity>();
            for (int i = _items.Count - 1; i >= 0; i--)
            {
                SpawnedEntity e = _items[i];
                if (keep != null && e.LocalId != null && keep.Contains(e.LocalId))
                {
                    kept.Add(e);
                    continue;
                }
                Despawn(e, npcs, world);
            }
            _items.Clear();
            _byLocal.Clear();
            _byEntity.Clear();
            kept.Reverse();
            return kept;
        }

        /// <summary>Removes one entity from the world (NPC service first for NPCs, then the world).</summary>
        public static void Despawn(SpawnedEntity e, INpcService npcs, IWorld world)
        {
            bool done = false;
            if (e.Kind == SpawnKind.Npc && npcs != null) done = npcs.Despawn(e.EntityId);
            if (!done && world != null) world.Despawn(e.EntityId);
        }
    }
}
