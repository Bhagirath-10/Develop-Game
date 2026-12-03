using System;
using System.Collections.Generic;
using Rathayuga.Core;

namespace Rathayuga.World
{
    /// <summary>
    /// Streaming settings of one platform (doc 14 B6.1).
    ///
    /// Phone: 3 x 3 tiles; a tile loads when it is in the ring around the player's tile (its centre
    /// is at most 1.5 km away from the centre of the player's tile) and unloads when its centre is
    /// more than 1.75 km from the player (250 m later), at most 15 tiles in memory.
    /// PC: 5 x 5, 2.5 / 2.75 km, at most 35.
    /// </summary>
    public sealed class StreamTier
    {
        public readonly string Name;
        /// <summary>Tiles on each side of the player's tile: 1 = 3 x 3, 2 = 5 x 5.</summary>
        public readonly int RingRadius;
        /// <summary>How far past the ring a tile stays loaded, in metres (the hysteresis; 250 m).</summary>
        public readonly double UnloadExtraM;
        /// <summary>Most tiles in memory (ring + tiles waiting to unload).</summary>
        public readonly int MaxResident;
        /// <summary>Most tiles missions may pin at once (doc 14 B6.5: 4 on a phone).</summary>
        public readonly int MaxPins;

        public StreamTier(string name, int ringRadius, double unloadExtraM, int maxResident, int maxPins)
        {
            if (ringRadius < 0) throw new ArgumentOutOfRangeException(nameof(ringRadius));
            if (unloadExtraM < 0) throw new ArgumentOutOfRangeException(nameof(unloadExtraM));
            int ringTiles = (2 * ringRadius + 1) * (2 * ringRadius + 1);
            if (maxResident < ringTiles) throw new ArgumentOutOfRangeException(nameof(maxResident), "MaxResident must hold at least the ring.");
            Name = name;
            RingRadius = ringRadius;
            UnloadExtraM = unloadExtraM;
            MaxResident = maxResident;
            MaxPins = Math.Max(0, maxPins);
        }

        /// <summary>Tiles along one side of the ring (3 or 5).</summary>
        public int RingSide => 2 * RingRadius + 1;

        /// <summary>Load distance in km, tile centre to the centre of the player's tile, Chebyshev (1.5 / 2.5).</summary>
        public double LoadDistanceKm => RingRadius + 0.5;

        /// <summary>Unload distance in km, tile centre to the player, Chebyshev (1.75 / 2.75).</summary>
        public double UnloadDistanceKm => RingRadius + 0.5 + UnloadExtraM / 1000.0;

        /// <summary>All phones (doc 14 B6.1).</summary>
        public static readonly StreamTier Phone = new StreamTier("phone", 1, 250, 15, 4);

        /// <summary>PC. MaxPins 8 is our guess; the doc only fixes the phone value.</summary>
        public static readonly StreamTier Pc = new StreamTier("pc", 2, 250, 35, 8);

        /// <summary>"phone" or "pc" (the platform ids of population.json). Anything else gives Phone, the safe choice.</summary>
        public static StreamTier ForPlatform(string platform)
            => string.Equals(platform, "pc", StringComparison.OrdinalIgnoreCase) ? Pc : Phone;

        public override string ToString() => Name;
    }

    /// <summary>What the engine must do after one TileStreamer update.</summary>
    public sealed class StreamPlan
    {
        /// <summary>Tile ids to load, most urgent first (the player's tile, then tiles ahead, then the rest, then pinned tiles).</summary>
        public readonly List<string> Load = new List<string>();
        /// <summary>Tile ids to unload (sorted by id).</summary>
        public readonly List<string> Unload = new List<string>();
        /// <summary>The tile under the player ("t_08_09"), even if the map has no tile there.</summary>
        public string PlayerTile;

        public bool IsEmpty => Load.Count == 0 && Unload.Count == 0;
    }

    /// <summary>
    /// Decides which 1 km tiles must be in memory around the player (doc 14 B6). Pure logic:
    /// it does not load anything itself. Each frame (or a few times a second) call Update with the
    /// player's world position; then load and unload the tiles of the returned plan.
    /// The streamer assumes the plan is carried out: after Update, Resident = the tiles it wants.
    ///
    /// Rules:
    /// - Load: every tile of the ring (3 x 3 / 5 x 5) around the player's tile, and every pinned tile.
    /// - Hysteresis: a tile outside the ring stays until its centre is more than UnloadDistanceKm
    ///   (Chebyshev) from the player, so walking back and forth over a tile edge does not reload.
    /// - Cap: never more than MaxResident tiles; the farthest tiles waiting to unload go first.
    /// - Tiles that are not on the map (sea, gaps between the far realms) are never asked for.
    /// </summary>
    public sealed class TileStreamer
    {
        private readonly Func<int, int, bool> _tileExists;
        private readonly Dictionary<string, (int x, int y)> _resident = new Dictionary<string, (int x, int y)>(StringComparer.Ordinal);
        private readonly Dictionary<string, List<string>> _pinsByOwner = new Dictionary<string, List<string>>(StringComparer.Ordinal);
        private WorldPos? _lastPos;

        public StreamTier Tier { get; }

        /// <summary>The direction of travel of the last update (km east, km north), zero when standing still.</summary>
        public double LastMoveX { get; private set; }
        public double LastMoveY { get; private set; }

        /// <param name="tier">Phone or PC settings.</param>
        /// <param name="tileExists">True when the map has a tile at (x, y). Null = every tile exists.</param>
        public TileStreamer(StreamTier tier, Func<int, int, bool> tileExists = null)
        {
            Tier = tier ?? throw new ArgumentNullException(nameof(tier));
            _tileExists = tileExists ?? ((x, y) => true);
        }

        /// <summary>A streamer that only asks for tiles of regions.json.</summary>
        public TileStreamer(StreamTier tier, WorldMap map) : this(tier, map != null ? (Func<int, int, bool>)map.HasTile : null)
        {
        }

        // ------------------------------------------------------------ state

        /// <summary>Tiles in memory now (after the last plan), sorted by id.</summary>
        public List<string> Resident
        {
            get
            {
                var list = new List<string>(_resident.Keys);
                list.Sort(StringComparer.Ordinal);
                return list;
            }
        }

        public int ResidentCount => _resident.Count;

        public bool IsResident(string tileId) => tileId != null && _resident.ContainsKey(tileId);

        /// <summary>All pinned tile ids (each once), sorted.</summary>
        public List<string> PinnedTiles
        {
            get
            {
                var set = new SortedSet<string>(StringComparer.Ordinal);
                foreach (List<string> l in _pinsByOwner.Values)
                    foreach (string t in l) set.Add(t);
                return new List<string>(set);
            }
        }

        public bool IsPinned(string tileId)
        {
            foreach (List<string> l in _pinsByOwner.Values)
                if (l.Contains(tileId)) return true;
            return false;
        }

        // ------------------------------------------------------------ pins (doc 14 B6.5)

        /// <summary>
        /// Keeps these tiles loaded for an owner (a mission id) until Unpin(owner). Pinning again for
        /// the same owner replaces its old pins. Returns false (and changes nothing) when the pins
        /// would be more than Tier.MaxPins different tiles, or a tile id is not "t_XX_YY".
        /// The tiles are loaded at the next Update.
        /// </summary>
        public bool Pin(string owner, IEnumerable<string> tileIds)
        {
            if (owner == null) throw new ArgumentNullException(nameof(owner));
            var mine = new List<string>();
            foreach (string id in tileIds ?? Array.Empty<string>())
            {
                if (!TileIds.TryParse(id, out _, out _)) return false;
                if (!mine.Contains(id)) mine.Add(id);
            }
            var all = new HashSet<string>(mine, StringComparer.Ordinal);
            foreach (KeyValuePair<string, List<string>> kv in _pinsByOwner)
                if (kv.Key != owner) all.UnionWith(kv.Value);
            if (all.Count > Tier.MaxPins) return false;
            _pinsByOwner[owner] = mine;
            return true;
        }

        /// <summary>Drops the pins of an owner. The tiles unload by the normal rules at the next Update.</summary>
        public void Unpin(string owner)
        {
            if (owner != null) _pinsByOwner.Remove(owner);
        }

        // ------------------------------------------------------------ updates

        /// <summary>
        /// Works out the plan for the player at this position and takes it as done.
        /// Call it often; when nothing changes the plan is empty.
        /// </summary>
        public StreamPlan Update(WorldPos player) => Plan(player, false);

        /// <summary>
        /// For fast travel, a hero switch or a load: no hysteresis, every tile that is not in the
        /// new ring (and not pinned) is unloaded at once.
        /// </summary>
        public StreamPlan Teleport(WorldPos player)
        {
            _lastPos = null;
            return Plan(player, true);
        }

        /// <summary>Forgets every resident tile (for example after the world scene was reloaded).</summary>
        public void Clear()
        {
            _resident.Clear();
            _lastPos = null;
        }

        private StreamPlan Plan(WorldPos player, bool teleport)
        {
            var plan = new StreamPlan { PlayerTile = player.TileId };
            int px = player.TileX, py = player.TileY;

            // Direction of travel (used only to order the loads).
            if (_lastPos.HasValue)
            {
                LastMoveX = player.XKm - _lastPos.Value.XKm;
                LastMoveY = player.YKm - _lastPos.Value.YKm;
            }
            else
            {
                LastMoveX = 0;
                LastMoveY = 0;
            }
            _lastPos = player;

            // 1. Tiles we must have: the ring and the pins.
            var wanted = new Dictionary<string, (int x, int y)>(StringComparer.Ordinal);
            var ring = new HashSet<string>(StringComparer.Ordinal);
            foreach ((int x, int y) in RingTiles(px, py, Tier.RingRadius))
            {
                if (!_tileExists(x, y)) continue;
                string id = TileIds.Make(x, y);
                wanted[id] = (x, y);
                ring.Add(id);
            }
            var pinned = new HashSet<string>(StringComparer.Ordinal);
            foreach (string id in PinnedTiles)
            {
                if (!TileIds.TryParse(id, out int x, out int y) || !_tileExists(x, y)) continue;
                wanted[id] = (x, y);
                pinned.Add(id);
            }

            // 2. Tiles already in memory that may stay a little longer (hysteresis).
            var keep = new List<string>();
            foreach (KeyValuePair<string, (int x, int y)> kv in _resident)
            {
                if (wanted.ContainsKey(kv.Key)) continue;
                if (!teleport && CentreDistanceKm(player, kv.Value.x, kv.Value.y) <= Tier.UnloadDistanceKm)
                    keep.Add(kv.Key);
            }

            // 3. Cap: drop the farthest kept tiles first (ties by id, so the result is always the same).
            int room = Tier.MaxResident - wanted.Count;
            if (keep.Count > room)
            {
                keep.Sort((a, b) => CompareNearFirst(player, a, _resident[a], b, _resident[b]));
                keep.RemoveRange(Math.Max(0, room), keep.Count - Math.Max(0, room));
            }

            // 4. The plan.
            var next = new Dictionary<string, (int x, int y)>(wanted, StringComparer.Ordinal);
            foreach (string id in keep) next[id] = _resident[id];

            foreach (string id in _resident.Keys)
                if (!next.ContainsKey(id)) plan.Unload.Add(id);
            plan.Unload.Sort(StringComparer.Ordinal);

            var toLoad = new List<string>();
            foreach (string id in wanted.Keys)
                if (!_resident.ContainsKey(id)) toLoad.Add(id);
            toLoad.Sort((a, b) => CompareLoadOrder(a, b, wanted, ring, player));
            plan.Load.AddRange(toLoad);

            _resident.Clear();
            foreach (KeyValuePair<string, (int x, int y)> kv in next) _resident[kv.Key] = kv.Value;
            return plan;
        }

        // Order: the player's tile, then ring tiles ahead, then other ring tiles, then pinned tiles;
        // inside each group the nearest first.
        private int CompareLoadOrder(string a, string b, Dictionary<string, (int x, int y)> wanted, HashSet<string> ring, WorldPos player)
        {
            int ga = LoadGroup(a, wanted[a], ring, player), gb = LoadGroup(b, wanted[b], ring, player);
            if (ga != gb) return ga.CompareTo(gb);
            return CompareNearFirst(player, a, wanted[a], b, wanted[b]);
        }

        // Nearest first: by Chebyshev distance of the tile centres, then by straight-line distance, then by id.
        private static int CompareNearFirst(WorldPos p, string a, (int x, int y) ta, string b, (int x, int y) tb)
        {
            int c = CentreDistanceKm(p, ta.x, ta.y).CompareTo(CentreDistanceKm(p, tb.x, tb.y));
            if (c != 0) return c;
            c = CentreDistanceSq(p, ta.x, ta.y).CompareTo(CentreDistanceSq(p, tb.x, tb.y));
            return c != 0 ? c : string.CompareOrdinal(a, b);
        }

        private static double CentreDistanceSq(WorldPos p, int x, int y)
        {
            double dx = x + 0.5 - p.XKm, dy = y + 0.5 - p.YKm;
            return dx * dx + dy * dy;
        }

        private int LoadGroup(string id, (int x, int y) t, HashSet<string> ring, WorldPos player)
        {
            if (t.x == player.TileX && t.y == player.TileY) return 0;
            if (!ring.Contains(id)) return 3;
            double dx = t.x + 0.5 - player.XKm, dy = t.y + 0.5 - player.YKm;
            bool moving = LastMoveX != 0 || LastMoveY != 0;
            return moving && dx * LastMoveX + dy * LastMoveY > 0 ? 1 : 2;
        }

        // ------------------------------------------------------------ helpers

        /// <summary>The tiles of the square ring around (cx, cy): (2r+1)^2 tiles, row by row from the south-west.</summary>
        public static List<(int x, int y)> RingTiles(int cx, int cy, int radius)
        {
            var list = new List<(int x, int y)>();
            for (int y = cy - radius; y <= cy + radius; y++)
                for (int x = cx - radius; x <= cx + radius; x++)
                    list.Add((x, y));
            return list;
        }

        /// <summary>The ring tile ids around a world position that exist on the map.</summary>
        public List<string> RingIds(WorldPos player)
        {
            var list = new List<string>();
            foreach ((int x, int y) in RingTiles(player.TileX, player.TileY, Tier.RingRadius))
                if (_tileExists(x, y)) list.Add(TileIds.Make(x, y));
            return list;
        }

        /// <summary>Chebyshev distance in km from a position to the centre of tile (x, y).</summary>
        public static double CentreDistanceKm(WorldPos p, int x, int y)
            => Math.Max(Math.Abs(x + 0.5 - p.XKm), Math.Abs(y + 0.5 - p.YKm));
    }
}
