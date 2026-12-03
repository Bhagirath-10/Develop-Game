using System.Collections.Generic;
using Rathayuga.Core;
using Rathayuga.Tests.Data;
using Rathayuga.World;
using Xunit;
using Xunit.Abstractions;

namespace Rathayuga.Tests.World
{
    /// <summary>WorldMap on the real game/world/regions.json.</summary>
    public class WorldMapTests
    {
        private readonly ITestOutputHelper _out;
        public WorldMapTests(ITestOutputHelper output) { _out = output; }

        [Fact]
        public void LoadsTheRealFile()
        {
            WorldMap m = TestDbs.Map;
            Assert.Equal(22, m.SizeXKm);
            Assert.Equal(16, m.SizeYKm);
            Assert.Equal(1, m.TileKm);
            Assert.Equal(8, m.OriginStartXKm);
            Assert.Equal(8, m.OriginStartYKm);
            Assert.Equal(304, m.Tiles.Count);
            Assert.Equal(26, m.Regions.Count);
            Assert.Equal(4, m.Maps.Count);
            Assert.NotEmpty(m.Rivers);
            Assert.NotEmpty(m.Roads);
            Assert.NotEmpty(m.Gates);
        }

        [Fact]
        public void TileAt_FindsTheTileUnderAPosition()
        {
            WorldMap m = TestDbs.Map;
            // The school of arms (8.7, 9.3) is on t_08_09 in Hastinapura.
            TileDef t = m.TileAt(new WorldPos(8.7, 9.3));
            Assert.NotNull(t);
            Assert.Equal("t_08_09", t.Id);
            Assert.Equal("hastinapura", t.RegionId);
            Assert.Equal("heartland", t.MapId);
            // Edges belong to the tile to the north-east.
            Assert.Equal("t_09_09", m.TileAt(new WorldPos(9.0, 9.0)).Id);
            Assert.Equal("t_08_08", m.TileAt(new WorldPos(8.999, 8.999)).Id);
            // Off the map and in the gap between the heartland and the far realms: no tile.
            Assert.Null(m.TileAt(new WorldPos(-0.1, 5)));
            Assert.Null(m.TileAt(new WorldPos(17.5, 5)));
            Assert.Null(m.TileAt(new WorldPos(5, 16.2)));
            // A far realm tile.
            TileDef far = m.TileAt(new WorldPos(19.5, 13.5));
            Assert.NotNull(far);
            Assert.Equal("far_magadha", far.MapId);
            Assert.Equal("magadha", m.RegionAt(new WorldPos(19.5, 13.5)).Id);
            Assert.Equal("far_magadha", m.MapAt(new WorldPos(19.5, 13.5)).Id);
        }

        [Fact]
        public void TileIds_AreUnique_AndMatchTheirXY()
        {
            var seen = new HashSet<string>();
            foreach (TileDef t in TestDbs.Map.Tiles)
            {
                Assert.True(seen.Add(t.Id), "duplicate tile " + t.Id);
                Assert.Equal(TileIds.Make(t.X, t.Y), t.Id);
                Assert.True(TestDbs.Map.TryGetTile(t.X, t.Y, out TileDef same));
                Assert.Same(t, same);
            }
        }

        [Fact]
        public void PlaceIds_AreUnique_OverAllRegions()
        {
            var seen = new HashSet<string>();
            foreach (PlaceDef p in TestDbs.Map.Places) Assert.True(seen.Add(p.Id), "duplicate place " + p.Id);
            var regions = new HashSet<string>();
            foreach (RegionDef r in TestDbs.Map.Regions) Assert.True(regions.Add(r.Id), "duplicate region " + r.Id);
        }

        [Fact]
        public void CrossReferences_Resolve()
        {
            WorldMap m = TestDbs.Map;
            var bad = new List<string>();
            var mapIds = new HashSet<string>();
            foreach (MapAreaDef a in m.Maps) mapIds.Add(a.Id);
            foreach (TileDef t in m.Tiles)
            {
                if (!m.TryGetRegion(t.RegionId, out _)) bad.Add(t.Id + " -> region " + t.RegionId);
                if (!mapIds.Contains(t.MapId)) bad.Add(t.Id + " -> map " + t.MapId);
                foreach (string r in t.FeatureIds("road")) if (!m.TryGetRoad(r, out _)) bad.Add(t.Id + " -> road " + r);
                foreach (string r in t.FeatureIds("river")) if (!m.TryGetRiver(r, out _)) bad.Add(t.Id + " -> river " + r);
                foreach (string c in t.FeatureIds("city")) if (!m.TryGetPlace(c, out _)) bad.Add(t.Id + " -> city " + c);
            }
            foreach (MapAreaDef a in m.Maps)
            {
                foreach (TileDef t in m.Tiles)
                {
                    if (t.MapId != a.Id) continue;
                    if (t.X < a.Box.MinX || t.X + 1 > a.Box.MaxX || t.Y < a.Box.MinY || t.Y + 1 > a.Box.MaxY)
                        bad.Add(t.Id + " is outside its map " + a.Id);
                }
            }
            foreach (RegionDef r in m.Regions)
            {
                if (!mapIds.Contains(r.MapId)) bad.Add(r.Id + " -> map " + r.MapId);
                foreach (PlaceDef p in r.Settlements) CheckInBox(r, p, bad);
                foreach (PlaceDef p in r.Pois) CheckInBox(r, p, bad);
            }
            foreach (MapGateDef g in m.Gates)
                if (g.To != null && !m.TryGetRegion(g.To, out _)) bad.Add("gate " + g.Id + " -> " + g.To);
            Assert.True(bad.Count == 0, "map problems: " + TestDbs.Join(bad));

            // Report (not a failure): places whose tile belongs to another region (region boxes overlap at edges).
            foreach (PlaceDef p in m.Places)
            {
                TileDef t = m.TileAt(p.Pos);
                if (t == null) _out.WriteLine("place without a tile: " + p.Id);
                else if (t.RegionId != p.RegionId) _out.WriteLine("place " + p.Id + " (" + p.RegionId + ") is on tile " + t.Id + " of " + t.RegionId);
            }
        }

        private static void CheckInBox(RegionDef r, PlaceDef p, List<string> bad)
        {
            // Inclusive edges: a place may sit on the border line of its region.
            if (p.Pos.XKm < r.Box.MinX || p.Pos.XKm > r.Box.MaxX || p.Pos.YKm < r.Box.MinY || p.Pos.YKm > r.Box.MaxY)
                bad.Add(p.Id + " is outside its region " + r.Id);
        }

        [Fact]
        public void Places_AndSettlements()
        {
            WorldMap m = TestDbs.Map;
            Assert.True(m.TryGetPlace("school_of_arms", out PlaceDef school));
            Assert.False(school.IsSettlement);
            Assert.Equal("hastinapura", school.RegionId);
            Assert.Equal(new WorldPos(8.7, 9.3), school.Pos);
            Assert.True(m.TryGetPlace("hastinapura", out PlaceDef city));
            Assert.True(city.IsSettlement);
            Assert.Equal("capital", city.Kind);
            Assert.Equal(1.2, city.SizeKm);
            // The palace is inside the walled square of the capital.
            Assert.Same(city, m.SettlementAt(new WorldPos(9.0, 9.6)));
            Assert.Equal("school_of_arms", m.NearestPlace(new WorldPos(8.71, 9.31)).Id);
            Assert.Equal("hastinapura", m.NearestPlace(new WorldPos(9.01, 9.41), settlementsOnly: true).Id);
        }

        [Fact]
        public void RiversAndRoads_HaveLengthAndDistance()
        {
            WorldMap m = TestDbs.Map;
            Assert.True(m.TryGetRiver("ganga", out LineFeatureDef ganga));
            Assert.True(ganga.LengthKm > 10);
            Assert.True(ganga.WidthMaxM >= ganga.WidthMinM);
            Assert.True(m.TryGetRoad("road_hastina_indraprastha", out LineFeatureDef road));
            Assert.Equal("kings_road", road.Class);
            // The road starts at Hastinapura (9.0, 9.4).
            Assert.True(road.DistanceM(new WorldPos(9.0, 9.4)) < 1.0);
            LineFeatureDef near = m.NearestRoad(new WorldPos(9.0, 9.42), out double d);
            Assert.NotNull(near);
            Assert.True(d <= 20.001, "nearest road is " + d + " m away");
        }

        [Fact]
        public void TileFeatures_AreSplitByKind()
        {
            var t = new TileDef { Features = new[] { "road:road_west", "river:ganga", "coast" } };
            Assert.Equal(new[] { "road_west" }, t.FeatureIds("road"));
            Assert.Equal(new[] { "ganga" }, t.FeatureIds("river"));
            Assert.True(t.HasFeature("coast"));
            Assert.True(t.HasFeature("road"));
            Assert.False(t.HasFeature("city"));
        }
    }
}
