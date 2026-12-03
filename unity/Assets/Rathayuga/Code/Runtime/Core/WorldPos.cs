using System;

namespace Rathayuga.Core
{
    /// <summary>
    /// A place in the game world, in WORLD coordinates (doc 14 B3):
    /// XKm = kilometres east and YKm = kilometres north of the south-west map corner,
    /// ZM = height in metres.
    /// Missions, saves and locations only ever store a WorldPos. Only FloatingOrigin
    /// turns it into Unity metres (and back).
    /// </summary>
    [Serializable]
    public readonly struct WorldPos : IEquatable<WorldPos>
    {
        /// <summary>Kilometres east of the south-west corner of the map.</summary>
        public readonly double XKm;
        /// <summary>Kilometres north of the south-west corner of the map.</summary>
        public readonly double YKm;
        /// <summary>Height in metres.</summary>
        public readonly float ZM;

        public WorldPos(double xKm, double yKm, float zM = 0f)
        {
            XKm = xKm;
            YKm = yKm;
            ZM = zM;
        }

        /// <summary>Distance on the ground (east/north only, height ignored), in metres.</summary>
        public double FlatDistanceM(WorldPos other)
        {
            double dx = (other.XKm - XKm) * 1000.0;
            double dy = (other.YKm - YKm) * 1000.0;
            return Math.Sqrt(dx * dx + dy * dy);
        }

        /// <summary>Full 3D distance in metres (height included).</summary>
        public double DistanceM(WorldPos other)
        {
            double dx = (other.XKm - XKm) * 1000.0;
            double dy = (other.YKm - YKm) * 1000.0;
            double dz = (double)other.ZM - ZM;
            return Math.Sqrt(dx * dx + dy * dy + dz * dz);
        }

        /// <summary>Ground distance in kilometres.</summary>
        public double FlatDistanceKm(WorldPos other) => FlatDistanceM(other) / 1000.0;

        /// <summary>This position moved by some metres east, north and up.</summary>
        public WorldPos OffsetM(double eastM, double northM, float upM = 0f)
            => new WorldPos(XKm + eastM / 1000.0, YKm + northM / 1000.0, ZM + upM);

        /// <summary>The 1 km tile this position is on, as whole km (tile_km = 1 in regions.json).</summary>
        public int TileX => (int)Math.Floor(XKm);
        public int TileY => (int)Math.Floor(YKm);

        /// <summary>Tile id like "t_08_09" (the names the tile builder uses).</summary>
        public string TileId => TileIds.Make(TileX, TileY);

        public bool Equals(WorldPos other) => XKm == other.XKm && YKm == other.YKm && ZM == other.ZM;
        public override bool Equals(object obj) => obj is WorldPos p && Equals(p);
        public override int GetHashCode() => HashCode.Combine(XKm, YKm, ZM);
        public static bool operator ==(WorldPos a, WorldPos b) => a.Equals(b);
        public static bool operator !=(WorldPos a, WorldPos b) => !a.Equals(b);

        public override string ToString()
            => string.Format(System.Globalization.CultureInfo.InvariantCulture, "({0:0.###} km, {1:0.###} km, {2:0.##} m)", XKm, YKm, ZM);
    }

    /// <summary>Tile ids "t_XX_YY": XX = tile x (km east), YY = tile y (km north), two digits.</summary>
    public static class TileIds
    {
        public static string Make(int x, int y)
            => "t_" + x.ToString("00", System.Globalization.CultureInfo.InvariantCulture)
                    + "_" + y.ToString("00", System.Globalization.CultureInfo.InvariantCulture);

        /// <summary>Reads "t_08_09" into (8, 9). Returns false for any other text.</summary>
        public static bool TryParse(string id, out int x, out int y)
        {
            x = 0;
            y = 0;
            if (string.IsNullOrEmpty(id) || !id.StartsWith("t_", StringComparison.Ordinal)) return false;
            string[] parts = id.Split('_');
            if (parts.Length != 3) return false;
            var inv = System.Globalization.CultureInfo.InvariantCulture;
            return int.TryParse(parts[1], System.Globalization.NumberStyles.None, inv, out x)
                && int.TryParse(parts[2], System.Globalization.NumberStyles.None, inv, out y);
        }
    }
}
