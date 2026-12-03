using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Data;

namespace Rathayuga.World
{
    /// <summary>A box in world km: [min x, min y, max x, max y] (regions.json bbox_km).</summary>
    public readonly struct BoxKm
    {
        public readonly double MinX, MinY, MaxX, MaxY;

        public BoxKm(double minX, double minY, double maxX, double maxY)
        {
            MinX = minX; MinY = minY; MaxX = maxX; MaxY = maxY;
        }

        public double WidthKm => MaxX - MinX;
        public double HeightKm => MaxY - MinY;

        /// <summary>True when the point is inside (min edges count, max edges do not, so boxes that touch do not share a point).</summary>
        public bool Contains(WorldPos p) => p.XKm >= MinX && p.XKm < MaxX && p.YKm >= MinY && p.YKm < MaxY;

        /// <summary>Reads [x0, y0, x1, y1]. False when the field is not 4 numbers.</summary>
        public static bool TryRead(JToken o, string key, out BoxKm box)
        {
            box = default;
            IReadOnlyList<double> v = DataJson.NumList(o, key);
            if (v.Count != 4) return false;
            box = new BoxKm(v[0], v[1], v[2], v[3]);
            return true;
        }

        public override string ToString() => "[" + MinX + ", " + MinY + ", " + MaxX + ", " + MaxY + "]";
    }

    /// <summary>One separate map ("heartland" or a far realm) of regions.json map.maps.</summary>
    public sealed class MapAreaDef
    {
        public string Id;
        public BoxKm Box;
        public override string ToString() => Id;
    }

    /// <summary>A settlement or a point of interest of a region.</summary>
    public sealed class PlaceDef
    {
        public string Id;
        public string Name;
        /// <summary>Settlements: "capital", "town", "village" ...; POIs: "landmark", "activity", "ferry" ...</summary>
        public string Kind;
        public WorldPos Pos;
        /// <summary>Region id this place belongs to.</summary>
        public string RegionId;
        /// <summary>True for a settlement, false for a POI.</summary>
        public bool IsSettlement;
        /// <summary>Settlements: size of the walled area in km (side of the square). 0 for POIs.</summary>
        public double SizeKm;
        /// <summary>Chapter it opens, or null when it is open from the region's chapter.</summary>
        public int? UnlockChapter;
        public JObject Raw;
        public override string ToString() => Id;
    }

    /// <summary>One region of regions.json (26 of them).</summary>
    public sealed class RegionDef
    {
        public string Id;
        public string Name;
        public string Kind;
        /// <summary>Map id ("heartland", "far_magadha" ...).</summary>
        public string MapId;
        public BoxKm Box;
        public int UnlockChapter = 1;
        public string Biome;
        public IReadOnlyList<PlaceDef> Settlements = Array.Empty<PlaceDef>();
        public IReadOnlyList<PlaceDef> Pois = Array.Empty<PlaceDef>();
        public JObject Raw;
        public override string ToString() => Id;
    }

    /// <summary>One 1 km tile of regions.json "tiles".</summary>
    public sealed class TileDef
    {
        public string Id;
        public int X;
        public int Y;
        public string Biome;
        public string RegionId;
        public string MapId;
        /// <summary>Raw features: "road:road_west", "river:ganga", "city:hastinapura", "coast".</summary>
        public IReadOnlyList<string> Features = Array.Empty<string>();
        public int BuildCost;

        /// <summary>The ids of features of one kind: FeatureIds("road") -> road ids on this tile.</summary>
        public List<string> FeatureIds(string kind)
        {
            var list = new List<string>();
            string prefix = kind + ":";
            foreach (string f in Features)
                if (f.StartsWith(prefix, StringComparison.Ordinal)) list.Add(f.Substring(prefix.Length));
            return list;
        }

        public bool HasFeature(string feature)
        {
            foreach (string f in Features)
                if (f == feature || f.StartsWith(feature + ":", StringComparison.Ordinal)) return true;
            return false;
        }

        /// <summary>Centre of the tile in world km.</summary>
        public WorldPos Centre => new WorldPos(X + 0.5, Y + 0.5);

        public override string ToString() => Id;
    }

    /// <summary>A river or a road: a line of points in world km.</summary>
    public sealed class LineFeatureDef
    {
        public string Id;
        public string Name;
        /// <summary>Roads: "kings_road", "village_track" ...; rivers: null.</summary>
        public string Class;
        /// <summary>Rivers: width at the source and at the mouth in metres; roads: 0.</summary>
        public double WidthMinM, WidthMaxM;
        public IReadOnlyList<WorldPos> Points = Array.Empty<WorldPos>();
        public JObject Raw;

        /// <summary>Length of the line in km.</summary>
        public double LengthKm
        {
            get
            {
                double sum = 0;
                for (int i = 1; i < Points.Count; i++) sum += Points[i - 1].FlatDistanceKm(Points[i]);
                return sum;
            }
        }

        /// <summary>Shortest ground distance from a point to the line, in metres.</summary>
        public double DistanceM(WorldPos p)
        {
            if (Points.Count == 0) return double.PositiveInfinity;
            if (Points.Count == 1) return Points[0].FlatDistanceM(p);
            double best = double.PositiveInfinity;
            for (int i = 1; i < Points.Count; i++)
                best = Math.Min(best, SegmentDistanceKm(p, Points[i - 1], Points[i]) * 1000.0);
            return best;
        }

        private static double SegmentDistanceKm(WorldPos p, WorldPos a, WorldPos b)
        {
            double dx = b.XKm - a.XKm, dy = b.YKm - a.YKm;
            double len2 = dx * dx + dy * dy;
            double t = len2 <= 0 ? 0 : ((p.XKm - a.XKm) * dx + (p.YKm - a.YKm) * dy) / len2;
            t = Math.Max(0, Math.Min(1, t));
            double cx = a.XKm + t * dx - p.XKm, cy = a.YKm + t * dy - p.YKm;
            return Math.Sqrt(cx * cx + cy * cy);
        }

        public override string ToString() => Id;
    }

    /// <summary>A map gate to a far realm (regions.json features.gates).</summary>
    public sealed class MapGateDef
    {
        public string Id;
        /// <summary>Far realm region it leads to, or null (edge scene only).</summary>
        public string To;
        public WorldPos Pos;
        public override string ToString() => Id;
    }

    /// <summary>
    /// Read-only world map of game/world/regions.json: maps, regions, settlements, POIs, tiles,
    /// rivers, roads and gates. TileAt(pos) finds the 1 km tile under a world position.
    /// </summary>
    public sealed class WorldMap
    {
        public const string File = "world/regions.json";

        private readonly Dictionary<string, RegionDef> _regions = new Dictionary<string, RegionDef>(StringComparer.Ordinal);
        private readonly Dictionary<string, TileDef> _tiles = new Dictionary<string, TileDef>(StringComparer.Ordinal);
        private readonly Dictionary<long, TileDef> _tilesByXY = new Dictionary<long, TileDef>();
        private readonly Dictionary<string, PlaceDef> _places = new Dictionary<string, PlaceDef>(StringComparer.Ordinal);
        private readonly Dictionary<string, LineFeatureDef> _rivers = new Dictionary<string, LineFeatureDef>(StringComparer.Ordinal);
        private readonly Dictionary<string, LineFeatureDef> _roads = new Dictionary<string, LineFeatureDef>(StringComparer.Ordinal);
        private readonly List<RegionDef> _regionList = new List<RegionDef>();
        private readonly List<TileDef> _tileList = new List<TileDef>();
        private readonly List<PlaceDef> _placeList = new List<PlaceDef>();
        private readonly List<LineFeatureDef> _riverList = new List<LineFeatureDef>();
        private readonly List<LineFeatureDef> _roadList = new List<LineFeatureDef>();
        private readonly List<MapAreaDef> _maps = new List<MapAreaDef>();
        private readonly List<MapGateDef> _gates = new List<MapGateDef>();

        /// <summary>Size of the whole coordinate area in km (map.size_km), e.g. 22 x 16.</summary>
        public double SizeXKm { get; private set; }
        public double SizeYKm { get; private set; }

        /// <summary>Side of one tile in km (map.tile_km = 1).</summary>
        public double TileKm { get; private set; } = 1;

        /// <summary>Start of the floating origin in whole km (doc 14 B3; (8, 8) today).</summary>
        public int OriginStartXKm { get; private set; } = FloatingOrigin.DefaultStartXKm;
        public int OriginStartYKm { get; private set; } = FloatingOrigin.DefaultStartYKm;

        public IReadOnlyList<MapAreaDef> Maps => _maps;
        public IReadOnlyList<RegionDef> Regions => _regionList;
        public IReadOnlyList<TileDef> Tiles => _tileList;
        /// <summary>All settlements and POIs, region by region in file order.</summary>
        public IReadOnlyList<PlaceDef> Places => _placeList;
        public IReadOnlyList<LineFeatureDef> Rivers => _riverList;
        public IReadOnlyList<LineFeatureDef> Roads => _roadList;
        public IReadOnlyList<MapGateDef> Gates => _gates;

        public static WorldMap Load(GameData data) => FromJson(data.LoadObject(File));

        public static WorldMap FromJson(JObject root)
        {
            var w = new WorldMap();
            JObject map = DataJson.Obj(root, "map") ?? new JObject();
            IReadOnlyList<double> size = DataJson.NumList(map, "size_km");
            if (size.Count >= 2)
            {
                w.SizeXKm = size[0];
                w.SizeYKm = size[1];
            }
            w.TileKm = DataJson.Num(map, "tile_km", 1);
            if (w.TileKm != 1)
                throw new System.IO.InvalidDataException("game/" + File + ": tile_km must be 1 (tile ids and WorldPos.TileX assume 1 km tiles).");
            if (FloatingOrigin.TryReadStart(root, out int ox, out int oy))
            {
                w.OriginStartXKm = ox;
                w.OriginStartYKm = oy;
            }

            foreach (JToken t in DataJson.Arr(map, "maps"))
            {
                if (!(t is JObject o)) continue;
                var m = new MapAreaDef { Id = DataJson.RequireStr(o, "id", File) };
                BoxKm.TryRead(o, "bbox_km", out m.Box);
                w._maps.Add(m);
            }

            foreach (JToken t in DataJson.RequireArr(root, "regions", File))
            {
                if (!(t is JObject o)) continue;
                var r = new RegionDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Name = DataJson.Str(o, "name", ""),
                    Kind = DataJson.Str(o, "kind"),
                    MapId = DataJson.Str(o, "map", "heartland"),
                    UnlockChapter = DataJson.Int(o, "unlock_chapter", 1),
                    Biome = DataJson.Str(o, "biome"),
                    Raw = o,
                };
                BoxKm.TryRead(o, "bbox_km", out r.Box);
                r.Settlements = w.ReadPlaces(o, "settlements", r.Id, true);
                r.Pois = w.ReadPlaces(o, "poi", r.Id, false);
                DataJson.AddUnique(w._regions, r.Id, r, File);
                w._regionList.Add(r);
            }

            foreach (JToken t in DataJson.RequireArr(root, "tiles", File))
            {
                if (!(t is JObject o)) continue;
                var tile = new TileDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    X = DataJson.Int(o, "x"),
                    Y = DataJson.Int(o, "y"),
                    Biome = DataJson.Str(o, "biome"),
                    RegionId = DataJson.Str(o, "region"),
                    MapId = DataJson.Str(o, "map", "heartland"),
                    Features = DataJson.StrList(o, "features"),
                    BuildCost = DataJson.Int(o, "build_cost", 1),
                };
                if (tile.Id != TileIds.Make(tile.X, tile.Y))
                    throw new System.IO.InvalidDataException("game/" + File + ": tile '" + tile.Id + "' has x=" + tile.X + ", y=" + tile.Y + ".");
                DataJson.AddUnique(w._tiles, tile.Id, tile, File);
                w._tilesByXY[Key(tile.X, tile.Y)] = tile;
                w._tileList.Add(tile);
            }

            JObject features = DataJson.Obj(root, "features") ?? new JObject();
            foreach (JToken t in DataJson.Arr(features, "rivers"))
            {
                if (!(t is JObject o)) continue;
                IReadOnlyList<double> width = DataJson.NumList(o, "width_m");
                var river = new LineFeatureDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Name = DataJson.Str(o, "name", ""),
                    Points = DataJson.PointList(o, "points"),
                    WidthMinM = width.Count > 0 ? width[0] : 0,
                    WidthMaxM = width.Count > 1 ? width[1] : (width.Count > 0 ? width[0] : 0),
                    Raw = o,
                };
                DataJson.AddUnique(w._rivers, river.Id, river, File);
                w._riverList.Add(river);
            }
            foreach (JToken t in DataJson.Arr(features, "roads"))
            {
                if (!(t is JObject o)) continue;
                var road = new LineFeatureDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Name = DataJson.Str(o, "name", ""),
                    Class = DataJson.Str(o, "cls"),
                    Points = DataJson.PointList(o, "points"),
                    Raw = o,
                };
                DataJson.AddUnique(w._roads, road.Id, road, File);
                w._roadList.Add(road);
            }
            foreach (JToken t in DataJson.Arr(features, "gates"))
            {
                if (!(t is JObject o)) continue;
                var g = new MapGateDef { Id = DataJson.RequireStr(o, "id", File), To = DataJson.Str(o, "to") };
                DataJson.TryPosKm(o, "pos_km", out g.Pos);
                w._gates.Add(g);
            }
            return w;
        }

        private IReadOnlyList<PlaceDef> ReadPlaces(JObject region, string key, string regionId, bool settlement)
        {
            var list = new List<PlaceDef>();
            foreach (JToken t in DataJson.Arr(region, key))
            {
                if (!(t is JObject o)) continue;
                var p = new PlaceDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Name = DataJson.Str(o, "name", ""),
                    Kind = DataJson.Str(o, "kind"),
                    RegionId = regionId,
                    IsSettlement = settlement,
                    SizeKm = settlement ? DataJson.Num(o, "size", 0) : 0,
                    UnlockChapter = DataJson.IntOrNull(o, "unlock_chapter"),
                    Raw = o,
                };
                if (!DataJson.TryPosKm(o, "pos_km", out p.Pos))
                    throw new System.IO.InvalidDataException("game/" + File + ": place '" + p.Id + "' has no pos_km.");
                DataJson.AddUnique(_places, p.Id, p, File);
                _placeList.Add(p);
                list.Add(p);
            }
            return list;
        }

        private static long Key(int x, int y) => ((long)x << 32) ^ (uint)y;

        // ------------------------------------------------------------ tiles

        /// <summary>The tile under a world position, or null when there is no tile there (sea, gap between maps, off the map).</summary>
        public TileDef TileAt(WorldPos p) => TryGetTile(p.TileX, p.TileY, out TileDef t) ? t : null;

        public bool TryGetTile(int x, int y, out TileDef tile) => _tilesByXY.TryGetValue(Key(x, y), out tile);

        public bool TryGetTile(string tileId, out TileDef tile)
        {
            tile = null;
            return tileId != null && _tiles.TryGetValue(tileId, out tile);
        }

        public bool HasTile(int x, int y) => _tilesByXY.ContainsKey(Key(x, y));

        /// <summary>All tiles of one region, in file order.</summary>
        public List<TileDef> TilesOfRegion(string regionId)
        {
            var list = new List<TileDef>();
            foreach (TileDef t in _tileList)
                if (t.RegionId == regionId) list.Add(t);
            return list;
        }

        // ------------------------------------------------------------ regions and places

        public bool TryGetRegion(string id, out RegionDef region)
        {
            region = null;
            return id != null && _regions.TryGetValue(id, out region);
        }

        /// <summary>
        /// The region at a world position: the region of the tile there. Where there is no tile it
        /// falls back to the first region whose box holds the point. Null when nothing matches.
        /// </summary>
        public RegionDef RegionAt(WorldPos p)
        {
            TileDef t = TileAt(p);
            if (t != null && TryGetRegion(t.RegionId, out RegionDef r)) return r;
            foreach (RegionDef reg in _regionList)
                if (reg.Box.Contains(p)) return reg;
            return null;
        }

        /// <summary>The map ("heartland", "far_magadha" ...) at a position, or null.</summary>
        public MapAreaDef MapAt(WorldPos p)
        {
            TileDef t = TileAt(p);
            foreach (MapAreaDef m in _maps)
            {
                if (t != null ? m.Id == t.MapId : m.Box.Contains(p)) return m;
            }
            return null;
        }

        /// <summary>A settlement or POI by id.</summary>
        public bool TryGetPlace(string id, out PlaceDef place)
        {
            place = null;
            return id != null && _places.TryGetValue(id, out place);
        }

        /// <summary>The nearest settlement or POI to a position (optionally only settlements), or null.</summary>
        public PlaceDef NearestPlace(WorldPos p, bool settlementsOnly = false)
        {
            PlaceDef best = null;
            double bestD = double.PositiveInfinity;
            foreach (PlaceDef pl in _placeList)
            {
                if (settlementsOnly && !pl.IsSettlement) continue;
                double d = pl.Pos.FlatDistanceM(p);
                if (d < bestD)
                {
                    bestD = d;
                    best = pl;
                }
            }
            return best;
        }

        /// <summary>The settlement whose walled square holds the point (size_km side), or null.</summary>
        public PlaceDef SettlementAt(WorldPos p)
        {
            foreach (PlaceDef pl in _placeList)
            {
                if (!pl.IsSettlement || pl.SizeKm <= 0) continue;
                double half = pl.SizeKm / 2;
                if (Math.Abs(p.XKm - pl.Pos.XKm) <= half && Math.Abs(p.YKm - pl.Pos.YKm) <= half) return pl;
            }
            return null;
        }

        // ------------------------------------------------------------ rivers and roads

        public bool TryGetRiver(string id, out LineFeatureDef river)
        {
            river = null;
            return id != null && _rivers.TryGetValue(id, out river);
        }

        public bool TryGetRoad(string id, out LineFeatureDef road)
        {
            road = null;
            return id != null && _roads.TryGetValue(id, out road);
        }

        /// <summary>The nearest road to a point and its distance in metres (null when there are no roads).</summary>
        public LineFeatureDef NearestRoad(WorldPos p, out double distanceM)
        {
            LineFeatureDef best = null;
            distanceM = double.PositiveInfinity;
            foreach (LineFeatureDef r in _roadList)
            {
                double d = r.DistanceM(p);
                if (d < distanceM)
                {
                    distanceM = d;
                    best = r;
                }
            }
            return best;
        }
    }
}
