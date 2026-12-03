using Rathayuga.Core;
using Xunit;

namespace Rathayuga.Tests.Core
{
    public class WorldPosTests
    {
        [Fact]
        public void FlatDistance_IsInMetres()
        {
            var a = new WorldPos(8.0, 8.0);
            var b = new WorldPos(8.3, 8.4);
            Assert.Equal(500.0, a.FlatDistanceM(b), 6); // 300 m east, 400 m north
            Assert.Equal(0.5, a.FlatDistanceKm(b), 9);
        }

        [Fact]
        public void Distance3D_CountsHeight()
        {
            var a = new WorldPos(8.0, 8.0, 0f);
            var b = new WorldPos(8.0, 8.003, 4f);
            Assert.Equal(5.0, a.DistanceM(b), 6);
            Assert.Equal(3.0, a.FlatDistanceM(b), 6);
        }

        [Fact]
        public void OffsetM_MovesByMetres()
        {
            var p = new WorldPos(9.0, 9.4, 5f).OffsetM(250, -400, 1f);
            Assert.Equal(9.25, p.XKm, 9);
            Assert.Equal(9.0, p.YKm, 9);
            Assert.Equal(6f, p.ZM);
        }

        [Fact]
        public void Tile_IsTheWholeKmUnderThePosition()
        {
            var p = new WorldPos(8.7, 9.3);
            Assert.Equal(8, p.TileX);
            Assert.Equal(9, p.TileY);
            Assert.Equal("t_08_09", p.TileId);
            Assert.Equal("t_19_13", new WorldPos(19.999, 13.0).TileId);
        }

        [Fact]
        public void TileIds_ParseAndMake()
        {
            Assert.True(TileIds.TryParse("t_08_09", out int x, out int y));
            Assert.Equal((8, 9), (x, y));
            Assert.Equal("t_08_09", TileIds.Make(8, 9));
            Assert.False(TileIds.TryParse("t_08", out _, out _));
            Assert.False(TileIds.TryParse("x_08_09", out _, out _));
            Assert.False(TileIds.TryParse("t_-1_09", out _, out _));
            Assert.False(TileIds.TryParse(null, out _, out _));
        }

        [Fact]
        public void Equality_Works()
        {
            Assert.Equal(new WorldPos(1, 2, 3), new WorldPos(1, 2, 3));
            Assert.True(new WorldPos(1, 2, 3) != new WorldPos(1, 2, 4));
        }
    }
}
