using System.Collections.Generic;
using Rathayuga.Core;
using Rathayuga.Tests.Data;
using Rathayuga.World;
using Xunit;

namespace Rathayuga.Tests.World
{
    /// <summary>TileStreamer: ring sets, hysteresis, caps, pins and load order (doc 14 B6).</summary>
    public class TileStreamerTests
    {
        private static WorldPos P(double x, double y) => new WorldPos(x, y);

        private static HashSet<string> Set(IEnumerable<string> ids) => new HashSet<string>(ids);

        [Fact]
        public void Tiers_MatchTheDoc()
        {
            Assert.Equal(3, StreamTier.Phone.RingSide);
            Assert.Equal(5, StreamTier.Pc.RingSide);
            Assert.Equal(1.5, StreamTier.Phone.LoadDistanceKm, 9);
            Assert.Equal(1.75, StreamTier.Phone.UnloadDistanceKm, 9);
            Assert.Equal(2.5, StreamTier.Pc.LoadDistanceKm, 9);
            Assert.Equal(2.75, StreamTier.Pc.UnloadDistanceKm, 9);
            Assert.Equal(15, StreamTier.Phone.MaxResident);
            Assert.Equal(35, StreamTier.Pc.MaxResident);
            Assert.Equal(4, StreamTier.Phone.MaxPins);
            Assert.Same(StreamTier.Pc, StreamTier.ForPlatform("pc"));
            Assert.Same(StreamTier.Phone, StreamTier.ForPlatform("phone"));
            Assert.Same(StreamTier.Phone, StreamTier.ForPlatform("console?"));
            Assert.Throws<System.ArgumentOutOfRangeException>(() => new StreamTier("bad", 2, 250, 10, 0));
        }

        [Fact]
        public void Phone_LoadsThe3x3Ring_PlayerTileFirst()
        {
            var s = new TileStreamer(StreamTier.Phone);
            StreamPlan plan = s.Update(P(8.7, 9.3));
            Assert.Equal("t_08_09", plan.PlayerTile);
            Assert.Equal(9, plan.Load.Count);
            Assert.Equal("t_08_09", plan.Load[0]);
            Assert.Equal(Set(new[] { "t_07_08", "t_08_08", "t_09_08", "t_07_09", "t_08_09", "t_09_09", "t_07_10", "t_08_10", "t_09_10" }), Set(plan.Load));
            Assert.Empty(plan.Unload);
            Assert.Equal(9, s.ResidentCount);
            // Standing still: nothing more to do.
            Assert.True(s.Update(P(8.71, 9.31)).IsEmpty);
        }

        [Fact]
        public void Pc_LoadsThe5x5Ring()
        {
            var s = new TileStreamer(StreamTier.Pc);
            StreamPlan plan = s.Update(P(8.5, 9.5));
            Assert.Equal(25, plan.Load.Count);
            Assert.Contains("t_06_07", plan.Load);
            Assert.Contains("t_10_11", plan.Load);
            Assert.DoesNotContain("t_11_09", plan.Load);
        }

        [Fact]
        public void Hysteresis_TileStaysUntil250mPastTheRing()
        {
            var s = new TileStreamer(StreamTier.Phone);
            s.Update(P(8.5, 9.5)); // ring x 7..9, y 8..10

            // Into tile 9: ring x 8..10. Column 7 (centre 7.5) is 1.6 km away: it stays.
            StreamPlan p1 = s.Update(P(9.1, 9.5));
            Assert.Equal(Set(new[] { "t_10_08", "t_10_09", "t_10_10" }), Set(p1.Load));
            Assert.Empty(p1.Unload);
            Assert.True(s.IsResident("t_07_09"));
            Assert.Equal(12, s.ResidentCount);

            // Exactly 1.75 km from the column-7 centres: still kept.
            Assert.Empty(s.Update(P(9.25, 9.5)).Unload);

            // 251 m into tile 9: column 7 goes.
            StreamPlan p2 = s.Update(P(9.251, 9.5));
            Assert.Equal(Set(new[] { "t_07_08", "t_07_09", "t_07_10" }), Set(p2.Unload));
            Assert.Empty(p2.Load);
            Assert.Equal(9, s.ResidentCount);
        }

        [Fact]
        public void Hysteresis_NoFlickerAtATileEdge()
        {
            var s = new TileStreamer(StreamTier.Phone);
            s.Update(P(8.95, 9.5));
            int loads = 0, unloads = 0;
            for (int i = 0; i < 50; i++)
            {
                StreamPlan a = s.Update(P(9.05, 9.5));
                StreamPlan b = s.Update(P(8.95, 9.5));
                if (i > 0) { loads += a.Load.Count + b.Load.Count; unloads += a.Unload.Count + b.Unload.Count; }
            }
            Assert.Equal(0, loads);
            Assert.Equal(0, unloads);
            Assert.Equal(12, s.ResidentCount); // two rings side by side: 4 x 3
        }

        [Fact]
        public void TilesNotOnTheMap_AreNeverAskedFor()
        {
            var s = new TileStreamer(StreamTier.Phone, TestDbs.Map);
            // South-west corner of the heartland: only 4 tiles of the 3 x 3 ring exist.
            StreamPlan plan = s.Update(P(0.5, 0.5));
            Assert.Equal(Set(new[] { "t_00_00", "t_01_00", "t_00_01", "t_01_01" }), Set(plan.Load));
            // In the gap between the heartland and a far realm there is nothing to load.
            var gap = new TileStreamer(StreamTier.Phone, TestDbs.Map);
            // Player in the empty strip x = 17 (the heartland ends at x = 16, Magadha starts at x = 18):
            // only the Magadha column of the ring exists.
            StreamPlan edge = gap.Update(P(17.0, 13.5));
            Assert.Equal(Set(new[] { "t_18_12", "t_18_13", "t_18_14" }), Set(edge.Load));
            Assert.Equal("t_17_13", edge.PlayerTile);
            // Far out at sea: nothing at all.
            var sea = new TileStreamer(StreamTier.Phone, TestDbs.Map);
            Assert.True(sea.Update(P(30.5, 30.5)).IsEmpty);
        }

        [Fact]
        public void Teleport_DropsTheOldRingAtOnce()
        {
            var s = new TileStreamer(StreamTier.Phone);
            s.Update(P(8.5, 9.5));
            StreamPlan t = s.Teleport(P(3.5, 3.5));
            Assert.Equal(9, t.Unload.Count);
            Assert.Equal(9, t.Load.Count);
            Assert.Equal("t_03_03", t.Load[0]);
            Assert.Equal(9, s.ResidentCount);
            // Teleport also skips the hysteresis for a short hop.
            StreamPlan hop = s.Teleport(P(4.1, 3.5));
            Assert.Equal(Set(new[] { "t_02_02", "t_02_03", "t_02_04" }), Set(hop.Unload));
        }

        [Fact]
        public void MaxResident_IsNeverPassed_OnAnyWalk()
        {
            foreach (StreamTier tier in new[] { StreamTier.Phone, StreamTier.Pc })
            {
                var s = new TileStreamer(tier);
                var rng = new SeededRandom(77);
                double x = 8.5, y = 8.5;
                s.Update(P(x, y));
                for (int i = 0; i < 3000; i++)
                {
                    // A wandering walk with steps of up to 120 m, often across corners.
                    x += rng.Range(-0.12, 0.12);
                    y += rng.Range(-0.12, 0.12);
                    s.Update(P(x, y));
                    Assert.True(s.ResidentCount <= tier.MaxResident, tier + ": " + s.ResidentCount + " tiles at step " + i);
                    // The full ring is always there.
                    foreach (string id in s.RingIds(P(x, y))) Assert.True(s.IsResident(id), id + " missing at step " + i);
                }
            }
        }

        [Fact]
        public void MaxResident_DropsTheFarthestWaitingTilesFirst()
        {
            // A small tier: 3 x 3 ring, big hysteresis, at most 10 tiles.
            var tier = new StreamTier("test", 1, 900, 10, 0);
            var s = new TileStreamer(tier);
            s.Update(P(8.5, 9.5));
            StreamPlan plan = s.Update(P(9.5, 9.5)); // 3 new tiles, column 7 should stay (hysteresis) but only 1 fits
            Assert.Equal(3, plan.Load.Count);
            Assert.Equal(10, s.ResidentCount);
            Assert.Equal(2, plan.Unload.Count);
            // The one that stays is the nearest of column 7: t_07_09 (same row as the player).
            Assert.True(s.IsResident("t_07_09"));
        }

        [Fact]
        public void LoadOrder_TilesAheadComeFirst()
        {
            var s = new TileStreamer(StreamTier.Pc);
            s.Update(P(8.5, 9.5));
            // Walk east into tile 9: the new column x = 11 is ahead.
            StreamPlan plan = s.Update(P(9.05, 9.5));
            Assert.Equal(5, plan.Load.Count);
            Assert.All(plan.Load, id => Assert.StartsWith("t_11_", id));
            Assert.Equal("t_11_09", plan.Load[0]); // nearest of the ahead tiles

            // Teleport: no direction; the player's tile is first, then by distance.
            StreamPlan t = s.Teleport(P(3.5, 3.5));
            Assert.Equal("t_03_03", t.Load[0]);
            Assert.Equal(25, t.Load.Count);
        }

        [Fact]
        public void Pins_KeepFarTilesLoaded_UntilUnpinned()
        {
            var s = new TileStreamer(StreamTier.Phone);
            Assert.True(s.Pin("ch01_school_of_arms", new[] { "t_08_09", "t_09_09" }));
            s.Update(P(3.5, 3.5)); // far away
            Assert.True(s.IsResident("t_08_09"));
            Assert.True(s.IsResident("t_09_09"));
            Assert.Equal(11, s.ResidentCount);
            Assert.True(s.IsPinned("t_08_09"));

            s.Unpin("ch01_school_of_arms");
            StreamPlan p = s.Update(P(3.5, 3.5));
            Assert.Equal(Set(new[] { "t_08_09", "t_09_09" }), Set(p.Unload));
            Assert.Equal(9, s.ResidentCount);
        }

        [Fact]
        public void Pins_AreLimitedPerTier()
        {
            var s = new TileStreamer(StreamTier.Phone); // 4 pins
            Assert.True(s.Pin("m1", new[] { "t_01_01", "t_02_02", "t_03_03" }));
            Assert.False(s.Pin("m2", new[] { "t_04_04", "t_05_05" })); // would be 5
            Assert.True(s.Pin("m2", new[] { "t_04_04", "t_01_01" }));  // 4 different tiles
            Assert.Equal(4, s.PinnedTiles.Count);
            Assert.True(s.Pin("m1", new[] { "t_06_06" }));             // re-pin replaces m1's pins
            Assert.Equal(new List<string> { "t_01_01", "t_04_04", "t_06_06" }, s.PinnedTiles);
            Assert.False(s.Pin("m3", new[] { "not_a_tile" }));
        }

        [Fact]
        public void RingTiles_AndCentreDistance()
        {
            List<(int x, int y)> ring = TileStreamer.RingTiles(5, 5, 2);
            Assert.Equal(25, ring.Count);
            Assert.Equal((3, 3), ring[0]);
            Assert.Equal((7, 7), ring[24]);
            Assert.Equal(0.0, TileStreamer.CentreDistanceKm(P(5.5, 5.5), 5, 5), 9);
            Assert.Equal(1.5, TileStreamer.CentreDistanceKm(P(5.0, 5.5), 6, 5), 9);
        }
    }
}
