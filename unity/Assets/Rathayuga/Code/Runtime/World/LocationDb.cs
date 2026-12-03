using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Data;

namespace Rathayuga.World
{
    /// <summary>One mission place "loc_..." of game/world/locations.json, already turned into world km.</summary>
    public sealed class LocationDef
    {
        public string Id;
        public string Name;
        /// <summary>The settlement, POI (or other loc_) it is measured from. Null when the file gives pos_km directly.</summary>
        public string AnchorId;
        /// <summary>Offset from the anchor in metres: east, north, up.</summary>
        public double OffsetEastM, OffsetNorthM;
        public float OffsetUpM;
        /// <summary>The final world position (anchor + offset).</summary>
        public WorldPos Pos;
        /// <summary>Size of the place in metres, or 0 when the file does not say.</summary>
        public double RadiusM;
        public JObject Raw;
        public override string ToString() => Id;
    }

    /// <summary>
    /// Read-only table of mission places: "loc_&lt;id&gt;" -> WorldPos (doc 07 decision 5).
    /// Each entry names a settlement or POI of regions.json (or another loc_) plus an offset in metres.
    ///
    /// The file format is not fixed yet, so the reader accepts these shapes:
    ///   { "locations": [ { "id": "loc_x", "at": "school_of_arms", "offset_m": [east, north, up?] , "radius_m": 3 } ] }
    ///   { "locations": { "loc_x": { ... } } }
    /// The anchor key may be "at", "anchor", "place", "poi", "settlement" or "of", with the id as a
    /// string or nested: "at": { "settlement": "x" } / { "poi": "x" } (the shape of the real file).
    /// An entry may give "pos_km": [x, y] instead of an anchor; "z_m" sets the height.
    ///
    /// Entries that cannot be resolved (unknown anchor, loops) are left out and listed in Problems.
    /// </summary>
    public sealed class LocationDb
    {
        public const string File = "world/locations.json";

        private static readonly string[] AnchorKeys = { "at", "anchor", "place", "poi", "settlement", "of" };

        private readonly Dictionary<string, LocationDef> _byId = new Dictionary<string, LocationDef>(StringComparer.Ordinal);
        private readonly List<LocationDef> _list = new List<LocationDef>();
        private readonly List<string> _problems = new List<string>();
        private WorldMap _map;

        /// <summary>Resolved locations in file order.</summary>
        public IReadOnlyList<LocationDef> All => _list;

        /// <summary>Entries that could not be resolved, as readable lines. Empty when all is well.</summary>
        public IReadOnlyList<string> Problems => _problems;

        /// <summary>True when the data came from a real locations.json (false for Empty).</summary>
        public bool FromFile { get; private set; }

        public int Count => _list.Count;

        /// <summary>A table with no loc_ entries; TryResolve still finds settlements and POIs of the map.</summary>
        public static LocationDb Empty(WorldMap map) => new LocationDb { _map = map };

        /// <summary>True when game/world/locations.json is there.</summary>
        public static bool FileExists(GameData data) => data.Exists(File);

        /// <summary>Loads locations.json; when the file is not there yet, returns Empty(map).</summary>
        public static LocationDb LoadOrEmpty(GameData data, WorldMap map)
            => FileExists(data) ? FromJson(data.LoadObject(File), map) : Empty(map);

        public static LocationDb FromJson(JObject root, WorldMap map)
        {
            if (map == null) throw new ArgumentNullException(nameof(map));
            var db = new LocationDb { _map = map, FromFile = true };

            // 1. Collect the raw entries by id.
            var raw = new Dictionary<string, JObject>(StringComparer.Ordinal);
            var order = new List<string>();
            JToken locs = root["locations"];
            if (locs is JArray arr)
            {
                foreach (JToken t in arr)
                {
                    if (!(t is JObject o)) continue;
                    string id = DataJson.RequireStr(o, "id", File);
                    DataJson.AddUnique(raw, id, o, File);
                    order.Add(id);
                }
            }
            else if (locs is JObject obj)
            {
                foreach (JProperty p in obj.Properties())
                {
                    if (!(p.Value is JObject o)) continue;
                    DataJson.AddUnique(raw, p.Name, o, File);
                    order.Add(p.Name);
                }
            }
            else
            {
                throw new System.IO.InvalidDataException("game/" + File + ": no 'locations' list or object.");
            }

            // 2. Resolve each one (anchors may be other loc_ entries, so this is recursive with a guard).
            var resolving = new HashSet<string>(StringComparer.Ordinal);
            foreach (string id in order) db.Resolve(id, raw, resolving);
            foreach (string id in order)
                if (db._byId.TryGetValue(id, out LocationDef d)) db._list.Add(d);
            return db;
        }

        private LocationDef Resolve(string id, Dictionary<string, JObject> raw, HashSet<string> resolving)
        {
            if (_byId.TryGetValue(id, out LocationDef done)) return done;
            if (!raw.TryGetValue(id, out JObject o)) return null;
            if (!resolving.Add(id))
            {
                _problems.Add(id + ": its anchors make a loop");
                return null;
            }
            try
            {
                var d = new LocationDef
                {
                    Id = id,
                    Name = NameOf(o),
                    RadiusM = DataJson.Num(o, "radius_m", 0),
                    Raw = o,
                };
                ReadOffset(o, d);

                WorldPos basePos;
                if (DataJson.TryPosKm(o, "pos_km", out WorldPos direct))
                {
                    basePos = direct;
                }
                else
                {
                    d.AnchorId = AnchorOf(o);
                    if (d.AnchorId == null)
                    {
                        _problems.Add(id + ": no anchor (at/anchor/place/poi/settlement/of) and no pos_km");
                        return null;
                    }
                    if (raw.ContainsKey(d.AnchorId))
                    {
                        LocationDef parent = Resolve(d.AnchorId, raw, resolving);
                        if (parent == null)
                        {
                            _problems.Add(id + ": anchor '" + d.AnchorId + "' could not be resolved");
                            return null;
                        }
                        basePos = parent.Pos;
                    }
                    else if (_map.TryGetPlace(d.AnchorId, out PlaceDef place))
                    {
                        basePos = place.Pos;
                    }
                    else
                    {
                        _problems.Add(id + ": unknown anchor '" + d.AnchorId + "' (not a settlement, POI or loc_ id)");
                        return null;
                    }
                }

                WorldPos pos = basePos.OffsetM(d.OffsetEastM, d.OffsetNorthM, d.OffsetUpM);
                JToken z = o["z_m"];
                if (z != null && (z.Type == JTokenType.Integer || z.Type == JTokenType.Float))
                    pos = new WorldPos(pos.XKm, pos.YKm, (float)(double)z);
                d.Pos = pos;
                _byId[id] = d;
                return d;
            }
            finally
            {
                resolving.Remove(id);
            }
        }

        private static string AnchorOf(JObject o)
        {
            foreach (string k in AnchorKeys)
            {
                string v = DataJson.Str(o, k);
                if (!string.IsNullOrEmpty(v)) return v;
                // The real file nests it: "at": { "settlement": "hastinapura" } or { "poi": "school_of_arms" }.
                if (o[k] is JObject inner)
                {
                    foreach (string ik in InnerAnchorKeys)
                    {
                        string iv = DataJson.Str(inner, ik);
                        if (!string.IsNullOrEmpty(iv)) return iv;
                    }
                }
            }
            return null;
        }

        private static readonly string[] InnerAnchorKeys = { "settlement", "poi", "place", "loc", "location", "id" };

        // "name" is a plain string or a text object { "en": ..., "hi": ... }.
        private static string NameOf(JObject o)
        {
            if (o["name"] is JObject n) return DataJson.Str(n, "en") ?? DataJson.Str(n, "key");
            return DataJson.Str(o, "name");
        }

        private static void ReadOffset(JObject o, LocationDef d)
        {
            JToken off = o["offset_m"];
            if (off is JArray)
            {
                IReadOnlyList<double> v = DataJson.NumList(o, "offset_m");
                if (v.Count > 0) d.OffsetEastM = v[0];
                if (v.Count > 1) d.OffsetNorthM = v[1];
                if (v.Count > 2) d.OffsetUpM = (float)v[2];
            }
            else if (off is JObject b)
            {
                d.OffsetEastM = DataJson.Num(b, "east", DataJson.Num(b, "x", 0));
                d.OffsetNorthM = DataJson.Num(b, "north", DataJson.Num(b, "y", 0));
                d.OffsetUpM = (float)DataJson.Num(b, "up", DataJson.Num(b, "z", 0));
            }
        }

        // ------------------------------------------------------------ lookups

        public bool Contains(string locationId) => locationId != null && _byId.ContainsKey(locationId);

        public bool TryGet(string locationId, out LocationDef loc)
        {
            loc = null;
            return locationId != null && _byId.TryGetValue(locationId, out loc);
        }

        /// <summary>
        /// Finds a place for IWorld.TryResolveLocation: a "loc_" id of this file, else a settlement
        /// or POI id of regions.json. False when it is unknown.
        /// </summary>
        public bool TryResolve(string id, out WorldPos pos)
        {
            pos = default;
            if (id == null) return false;
            if (_byId.TryGetValue(id, out LocationDef d))
            {
                pos = d.Pos;
                return true;
            }
            if (_map != null && _map.TryGetPlace(id, out PlaceDef p))
            {
                pos = p.Pos;
                return true;
            }
            return false;
        }

        /// <summary>The tile id ("t_08_09") of a location or place, or null when unknown. Missions pin these (doc 14 B6.5).</summary>
        public string TileIdOf(string id) => TryResolve(id, out WorldPos p) ? p.TileId : null;
    }
}
