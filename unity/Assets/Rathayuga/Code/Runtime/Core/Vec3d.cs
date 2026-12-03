using System;

namespace Rathayuga.Core
{
    /// <summary>
    /// A plain 3D vector in UNITY axes: X east, Y up, Z north, metres.
    /// Our own type so the core code does not need UnityEngine. The Unity glue turns it into a
    /// Vector3 with "new Vector3((float)v.X, (float)v.Y, (float)v.Z)".
    /// </summary>
    [Serializable]
    public readonly struct Vec3d : IEquatable<Vec3d>
    {
        public readonly double X;
        public readonly double Y;
        public readonly double Z;

        public Vec3d(double x, double y, double z)
        {
            X = x;
            Y = y;
            Z = z;
        }

        public static readonly Vec3d Zero = new Vec3d(0, 0, 0);

        public double Length => Math.Sqrt(X * X + Y * Y + Z * Z);

        /// <summary>Length on the ground (X and Z only).</summary>
        public double FlatLength => Math.Sqrt(X * X + Z * Z);

        public static Vec3d operator +(Vec3d a, Vec3d b) => new Vec3d(a.X + b.X, a.Y + b.Y, a.Z + b.Z);
        public static Vec3d operator -(Vec3d a, Vec3d b) => new Vec3d(a.X - b.X, a.Y - b.Y, a.Z - b.Z);
        public static Vec3d operator *(Vec3d a, double k) => new Vec3d(a.X * k, a.Y * k, a.Z * k);

        public static double Distance(Vec3d a, Vec3d b) => (a - b).Length;

        public bool Equals(Vec3d other) => X == other.X && Y == other.Y && Z == other.Z;
        public override bool Equals(object obj) => obj is Vec3d v && Equals(v);
        public override int GetHashCode() => HashCode.Combine(X, Y, Z);
        public static bool operator ==(Vec3d a, Vec3d b) => a.Equals(b);
        public static bool operator !=(Vec3d a, Vec3d b) => !a.Equals(b);

        public override string ToString()
            => string.Format(System.Globalization.CultureInfo.InvariantCulture, "({0:0.###}, {1:0.###}, {2:0.###})", X, Y, Z);
    }
}
