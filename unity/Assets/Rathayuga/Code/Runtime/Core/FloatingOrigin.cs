using System;
using System.Globalization;
using System.Text.RegularExpressions;
using Newtonsoft.Json.Linq;

namespace Rathayuga.Core
{
    /// <summary>
    /// The floating origin of doc 14 B3.
    ///
    /// Unity works in 32-bit floats. Far from (0, 0, 0) they lose precision and things shake.
    /// So the game keeps an origin O (whole kilometres in world coordinates) and every Unity
    /// position is measured from O:
    ///
    ///   unity.x = (x_km - O.x) * 1000      (east)
    ///   unity.z = (y_km - O.y) * 1000      (north)
    ///   unity.y = z_m                      (up)
    ///
    /// When the player is more than 2,000 m from O on X or Z, O moves to the whole kilometre
    /// under the player and everything in the scene moves back by the same amount.
    ///
    /// This class only does the math. The Unity glue moves the transforms when it gets the
    /// OriginShifted event.
    /// </summary>
    public sealed class FloatingOrigin
    {
        /// <summary>Shift when the player is more than this many metres from O on X or Z.</summary>
        public const double ShiftDistanceM = 2000.0;

        /// <summary>Radians to degrees, the same number the engine plan writes.</summary>
        public const double RadToDeg = 57.29578;

        /// <summary>Start origin when regions.json cannot be read: (8, 8) km = heartland centre.</summary>
        public const int DefaultStartXKm = 8;
        public const int DefaultStartYKm = 8;

        /// <summary>Current origin, whole km east.</summary>
        public int OriginXKm { get; private set; }
        /// <summary>Current origin, whole km north.</summary>
        public int OriginYKm { get; private set; }

        /// <summary>Where the event goes when the origin moves. May be null.</summary>
        public EventBus Bus { get; set; }

        public FloatingOrigin(int startXKm = DefaultStartXKm, int startYKm = DefaultStartYKm, EventBus bus = null)
        {
            OriginXKm = startXKm;
            OriginYKm = startYKm;
            Bus = bus;
        }

        /// <summary>The origin as a world position (height 0).</summary>
        public WorldPos Origin => new WorldPos(OriginXKm, OriginYKm, 0f);

        // ------------------------------------------------------------ start from regions.json

        /// <summary>Makes the origin from game/world/regions.json (map.origin).</summary>
        public static FloatingOrigin FromRegions(JObject regions, EventBus bus = null)
        {
            if (!TryReadStart(regions, out int x, out int y))
            {
                x = DefaultStartXKm;
                y = DefaultStartYKm;
            }
            return new FloatingOrigin(x, y, bus);
        }

        /// <summary>
        /// Reads the start origin from regions.json "map.origin".
        /// First it looks for a number pair "unity_origin_km": [x, y] (not in the file yet,
        /// proposed). Else it reads the rule text "unity": "unity_x = (x_km - 8) * 1000,
        /// unity_z = (y_km - 8) * 1000 ..." that the file has today.
        /// Returns false if neither is there.
        /// </summary>
        public static bool TryReadStart(JObject regions, out int xKm, out int yKm)
        {
            xKm = DefaultStartXKm;
            yKm = DefaultStartYKm;
            if (!(regions?["map"]?["origin"] is JObject origin)) return false;

            if (origin["unity_origin_km"] is JArray pair && pair.Count == 2)
            {
                xKm = pair[0].Value<int>();
                yKm = pair[1].Value<int>();
                return true;
            }

            string rule = origin.Value<string>("unity");
            if (string.IsNullOrEmpty(rule)) return false;
            Match mx = Regex.Match(rule, @"\(\s*x_km\s*-\s*(-?\d+)\s*\)");
            Match my = Regex.Match(rule, @"\(\s*y_km\s*-\s*(-?\d+)\s*\)");
            if (!mx.Success || !my.Success) return false;
            xKm = int.Parse(mx.Groups[1].Value, CultureInfo.InvariantCulture);
            yKm = int.Parse(my.Groups[1].Value, CultureInfo.InvariantCulture);
            return true;
        }

        // ------------------------------------------------------------ conversion

        /// <summary>World km -> Unity metres (X east, Y up, Z north) relative to the origin.</summary>
        public Vec3d ToUnity(WorldPos p)
        {
            return new Vec3d(
                (p.XKm - OriginXKm) * 1000.0,
                p.ZM,
                (p.YKm - OriginYKm) * 1000.0);
        }

        /// <summary>Unity metres -> world km. Use this for saves so they never depend on the origin.</summary>
        public WorldPos FromUnity(Vec3d u)
        {
            return new WorldPos(
                OriginXKm + u.X / 1000.0,
                OriginYKm + u.Z / 1000.0,
                (float)u.Y);
        }

        // ------------------------------------------------------------ the shift rule

        /// <summary>True when a Unity position is more than 2,000 m from the origin on X or Z.</summary>
        public static bool NeedsShift(Vec3d unityPos)
            => Math.Abs(unityPos.X) > ShiftDistanceM || Math.Abs(unityPos.Z) > ShiftDistanceM;

        /// <summary>True when this world position is more than 2,000 m from the origin on X or Z.</summary>
        public bool NeedsShift(WorldPos p) => NeedsShift(ToUnity(p));

        /// <summary>
        /// Call once a frame (or less) with the player position. If the player is too far,
        /// moves the origin to the whole km under the player, sends OriginShifted on the bus
        /// and returns true.
        /// </summary>
        public bool TryShift(WorldPos player, out OriginShifted shift)
        {
            if (!NeedsShift(player))
            {
                shift = default;
                return false;
            }
            shift = MoveTo((int)Math.Floor(player.XKm), (int)Math.Floor(player.YKm));
            return true;
        }

        /// <summary>Same as TryShift, but with the player's Unity position.</summary>
        public bool TryShift(Vec3d playerUnity, out OriginShifted shift) => TryShift(FromUnity(playerUnity), out shift);

        /// <summary>
        /// Moves the origin to the whole km under a position, even if it is near.
        /// Use after a teleport, fast travel or loading a save. Sends OriginShifted if O changes.
        /// </summary>
        public OriginShifted Recenter(WorldPos p) => MoveTo((int)Math.Floor(p.XKm), (int)Math.Floor(p.YKm));

        private OriginShifted MoveTo(int newX, int newY)
        {
            var e = new OriginShifted(OriginXKm, OriginYKm, newX, newY);
            if (newX == OriginXKm && newY == OriginYKm) return e;
            OriginXKm = newX;
            OriginYKm = newY;
            Bus?.Publish(e);
            return e;
        }

        // ------------------------------------------------------------ tiles (from _placements.json)

        /// <summary>
        /// A placement of a tile file -> world position.
        /// x_km = tile.x + pos[0] / 1000, y_km = tile.y + pos[1] / 1000.
        /// tileXKm / tileYKm = the tile's south-west corner in km (tile "t_08_09" -> 8, 9).
        /// </summary>
        public static WorldPos FromTilePlacement(double tileXKm, double tileYKm, double posEastM, double posNorthM, float zM = 0f)
            => new WorldPos(tileXKm + posEastM / 1000.0, tileYKm + posNorthM / 1000.0, zM);

        /// <summary>Same, with a tile id like "t_08_09".</summary>
        public static WorldPos FromTilePlacement(string tileId, double posEastM, double posNorthM, float zM = 0f)
        {
            if (!TileIds.TryParse(tileId, out int tx, out int ty))
                throw new ArgumentException("Not a tile id: " + tileId, nameof(tileId));
            return FromTilePlacement(tx, ty, posEastM, posNorthM, zM);
        }

        /// <summary>
        /// Blender "rot" (radians, counter-clockwise seen from above) -> Unity yaw in degrees
        /// about +Y (clockwise seen from above): yaw = -rot * 57.29578.
        /// </summary>
        public static double YawDegFromBlenderRot(double rotRad) => -rotRad * RadToDeg;

        /// <summary>
        /// Yaw for a placed object whose prefab faces +Z (the usual Unity forward), from the tile
        /// placements' "rot". Rule of pipeline/tile_build.py (ROTATION_RULE): a builder puts the
        /// object's front towards its own -Y, so rot 0 faces south and the front direction in
        /// (east, north) is (sin rot, -cos rot). Unity yaw = (180 - rot * 57.29578) mod 360:
        /// rot 0 -> 180 (south), pi/2 -> 90 (east), pi -> 0 (north), -pi/2 -> 270 (west).
        /// The placements json also carries this value as "yaw_deg".
        /// </summary>
        public static double PlacementYawDeg(double rotRad)
        {
            double y = (180.0 - rotRad * RadToDeg) % 360.0;
            if (y < 0) y += 360.0;
            return y > 359.999 ? 0.0 : y;   // 359.99999... from rounding is north
        }
    }

    /// <summary>
    /// Sent on the EventBus when the floating origin moves.
    /// Every object at the scene root must be moved by UnityDelta (metres).
    /// </summary>
    public readonly struct OriginShifted
    {
        public readonly int OldXKm;
        public readonly int OldYKm;
        public readonly int NewXKm;
        public readonly int NewYKm;

        public OriginShifted(int oldXKm, int oldYKm, int newXKm, int newYKm)
        {
            OldXKm = oldXKm;
            OldYKm = oldYKm;
            NewXKm = newXKm;
            NewYKm = newYKm;
        }

        /// <summary>True if the origin really changed.</summary>
        public bool Moved => OldXKm != NewXKm || OldYKm != NewYKm;

        /// <summary>
        /// How far every Unity object must move, in metres: the old origin minus the new one.
        /// Example: origin (8, 8) -> (10, 8): objects move by (-2000, 0, 0).
        /// </summary>
        public Vec3d UnityDelta => new Vec3d((OldXKm - NewXKm) * 1000.0, 0, (OldYKm - NewYKm) * 1000.0);
    }
}
