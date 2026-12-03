using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Xunit;

namespace Rathayuga.Tests.Core
{
    /// <summary>The formulas of doc 14 B3.</summary>
    public class FloatingOriginTests
    {
        [Fact]
        public void StartOrigin_ComesFromRegionsJson_AndIs8_8()
        {
            JObject regions = TestPaths.Data.LoadObject("world/regions.json");
            Assert.True(FloatingOrigin.TryReadStart(regions, out int x, out int y));
            Assert.Equal(8, x);
            Assert.Equal(8, y);

            var origin = FloatingOrigin.FromRegions(regions);
            Assert.Equal(8, origin.OriginXKm);
            Assert.Equal(8, origin.OriginYKm);
        }

        [Fact]
        public void StartOrigin_PrefersExplicitNumberPair()
        {
            var regions = JObject.Parse("{\"map\":{\"origin\":{\"unity_origin_km\":[3,5],\"unity\":\"unity_x = (x_km - 8) * 1000\"}}}");
            Assert.True(FloatingOrigin.TryReadStart(regions, out int x, out int y));
            Assert.Equal((3, 5), (x, y));
        }

        [Fact]
        public void StartOrigin_FallsBackTo8_8_WhenMissing()
        {
            var regions = JObject.Parse("{\"map\":{}}");
            Assert.False(FloatingOrigin.TryReadStart(regions, out _, out _));
            var origin = FloatingOrigin.FromRegions(regions);
            Assert.Equal((8, 8), (origin.OriginXKm, origin.OriginYKm));
        }

        [Fact]
        public void HeartlandCentre_IsUnityZero()
        {
            var o = new FloatingOrigin();
            Assert.Equal(new Vec3d(0, 0, 0), o.ToUnity(new WorldPos(8, 8, 0f)));
        }

        [Fact]
        public void ToUnity_FollowsTheRegionsJsonRule()
        {
            // unity_x = (x_km - 8) * 1000, unity_z = (y_km - 8) * 1000, y up
            var o = new FloatingOrigin(8, 8);
            Vec3d u = o.ToUnity(new WorldPos(9.0, 9.4, 4.5f)); // Hastinapura geo anchor
            Assert.Equal(1000.0, u.X, 6);
            Assert.Equal(4.5, u.Y, 6);
            Assert.Equal(1400.0, u.Z, 6);
        }

        [Fact]
        public void FromUnity_IsTheInverse()
        {
            var o = new FloatingOrigin(10, 7);
            var p = new WorldPos(11.2345, 6.789, 12.25f);
            WorldPos back = o.FromUnity(o.ToUnity(p));
            Assert.Equal(p.XKm, back.XKm, 9);
            Assert.Equal(p.YKm, back.YKm, 9);
            Assert.Equal(p.ZM, back.ZM);
        }

        [Fact]
        public void NoShift_At2000mOrLess()
        {
            var o = new FloatingOrigin();
            Assert.False(o.NeedsShift(new WorldPos(10.0, 8.0)));   // exactly 2,000 m east
            Assert.False(o.NeedsShift(new WorldPos(6.0, 6.0)));    // exactly 2,000 m west and south
            Assert.False(o.TryShift(new WorldPos(9.999, 9.999), out _));
            Assert.Equal((8, 8), (o.OriginXKm, o.OriginYKm));
        }

        [Fact]
        public void Shift_WhenMoreThan2000m_OnX()
        {
            var bus = new EventBus();
            OriginShifted? seen = null;
            bus.Subscribe<OriginShifted>(e => seen = e);
            var o = new FloatingOrigin(8, 8, bus);

            var player = new WorldPos(10.0015, 8.5); // 2,001.5 m east of O
            Assert.True(o.TryShift(player, out OriginShifted shift));

            // O moves to the whole km under the player.
            Assert.Equal((10, 8), (o.OriginXKm, o.OriginYKm));
            Assert.True(shift.Moved);
            // Everything in the scene moves back 2,000 m.
            Assert.Equal(new Vec3d(-2000, 0, 0), shift.UnityDelta);
            Assert.NotNull(seen);
            Assert.Equal(10, seen.Value.NewXKm);

            // The player is now near Unity (0, 0).
            Vec3d u = o.ToUnity(player);
            Assert.Equal(1.5, u.X, 6);
            Assert.Equal(500.0, u.Z, 6);
        }

        [Fact]
        public void Shift_WhenMoreThan2000m_OnZ_Southward()
        {
            var o = new FloatingOrigin(8, 8);
            var player = new WorldPos(8.2, 5.9); // 2,100 m south
            Assert.True(o.TryShift(player, out OriginShifted shift));
            Assert.Equal((8, 5), (o.OriginXKm, o.OriginYKm));
            Assert.Equal(new Vec3d(0, 0, 3000), shift.UnityDelta);
        }

        [Fact]
        public void Shift_KeepsWorldPositionsTheSame()
        {
            var o = new FloatingOrigin(8, 8);
            var tree = new WorldPos(12.345, 9.876, 3f);
            Vec3d before = o.ToUnity(tree);
            Assert.True(o.TryShift(new WorldPos(12.5, 9.5), out OriginShifted shift));
            // Moving the old Unity position by the delta gives the new Unity position.
            Vec3d after = before + shift.UnityDelta;
            Assert.Equal(o.ToUnity(tree).X, after.X, 6);
            Assert.Equal(o.ToUnity(tree).Z, after.Z, 6);
            WorldPos back = o.FromUnity(after);
            Assert.Equal(tree.XKm, back.XKm, 9);
            Assert.Equal(tree.YKm, back.YKm, 9);
        }

        [Fact]
        public void NeedsShift_UnityPositionRule()
        {
            Assert.False(FloatingOrigin.NeedsShift(new Vec3d(2000, 9999, -2000)));  // height does not count
            Assert.True(FloatingOrigin.NeedsShift(new Vec3d(-2000.01, 0, 0)));
            Assert.True(FloatingOrigin.NeedsShift(new Vec3d(0, 0, 2500)));
        }

        [Fact]
        public void Recenter_AfterTeleport_SendsEventOnlyWhenMoved()
        {
            var bus = new EventBus();
            int events = 0;
            bus.Subscribe<OriginShifted>(_ => events++);
            var o = new FloatingOrigin(8, 8, bus);
            o.Recenter(new WorldPos(8.9, 8.1));
            Assert.Equal(0, events);
            OriginShifted s = o.Recenter(new WorldPos(19.5, 14.2)); // far Magadha
            Assert.Equal(1, events);
            Assert.Equal((19, 14), (o.OriginXKm, o.OriginYKm));
            Assert.Equal(new Vec3d(-11000, 0, -6000), s.UnityDelta);
        }

        [Fact]
        public void TilePlacement_ToWorld()
        {
            // x_km = tile.x + pos[0]/1000, y_km = tile.y + pos[1]/1000
            WorldPos p = FloatingOrigin.FromTilePlacement("t_08_09", 700, 300, 4.2f);
            Assert.Equal(8.7, p.XKm, 9);
            Assert.Equal(9.3, p.YKm, 9);
            Assert.Equal(4.2f, p.ZM);

            WorldPos q = FloatingOrigin.FromTilePlacement(9, 9, 0, 1000);
            Assert.Equal(9.0, q.XKm, 9);
            Assert.Equal(10.0, q.YKm, 9);

            Assert.Throws<System.ArgumentException>(() => FloatingOrigin.FromTilePlacement("tile_8_9", 0, 0));
        }

        [Fact]
        public void TilePlacement_ToUnity_ThroughOrigin()
        {
            var o = new FloatingOrigin(8, 8);
            Vec3d u = o.ToUnity(FloatingOrigin.FromTilePlacement("t_08_09", 700, 300));
            Assert.Equal(700.0, u.X, 6);
            Assert.Equal(1300.0, u.Z, 6);
        }

        [Theory]
        [InlineData(0.0, 0.0)]
        [InlineData(System.Math.PI / 2, -90.0)]   // Blender quarter turn counter-clockwise = Unity -90
        [InlineData(-System.Math.PI / 2, 90.0)]
        [InlineData(System.Math.PI, -180.0)]
        [InlineData(1.0, -57.29578)]
        public void BlenderRot_ToUnityYaw(double rot, double yaw)
        {
            Assert.Equal(yaw, FloatingOrigin.YawDegFromBlenderRot(rot), 3);
        }

        [Theory]
        [InlineData(0.0, 180.0)]                  // front faces south
        [InlineData(System.Math.PI / 2, 90.0)]    // east
        [InlineData(System.Math.PI, 0.0)]         // north
        [InlineData(-System.Math.PI / 2, 270.0)]  // west
        public void PlacementRot_ToUnityYaw_ForPlusZPrefabs(double rot, double yaw)
        {
            Assert.Equal(yaw, FloatingOrigin.PlacementYawDeg(rot), 3);
        }

        [Fact]
        public void YawFormula_IsMinusRotTimes57_29578()
        {
            Assert.Equal(-0.5 * 57.29578, FloatingOrigin.YawDegFromBlenderRot(0.5), 9);
        }

        [Fact]
        public void TilePlacement_ReadsARealPlacementsFile_IfBuilt()
        {
            // The tile builder writes out/world/<tile>/<tile>_placements.json (not in git).
            // When a built tile is there, check that its markers (pos_km, world km) lie inside the tile.
            string file = TestPaths.InRepo("out", "world", "t_08_09", "t_08_09_placements.json");
            if (!System.IO.File.Exists(file)) return; // nothing built on this machine
            JObject pl = JObject.Parse(System.IO.File.ReadAllText(file));
            JArray box = (JArray)pl["bbox_km"];
            foreach (JToken tree in (JArray)pl["trees"] ?? new JArray())
            {
                JArray pos = (JArray)tree["pos"];
                WorldPos w = FloatingOrigin.FromTilePlacement("t_08_09", (double)pos[0], (double)pos[1]);
                Assert.InRange(w.XKm, (double)box[0] - 0.001, (double)box[2] + 0.001);
                Assert.InRange(w.YKm, (double)box[1] - 0.001, (double)box[3] + 0.001);
            }
        }
    }
}
