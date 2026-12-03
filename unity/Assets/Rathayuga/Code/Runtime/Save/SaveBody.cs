using System;
using System.Globalization;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Save
{
    /// <summary>
    /// The "body" of a save (save.schema.json): world, heroes, missions, messages, holdings,
    /// collectibles, journal, stats.
    ///
    /// It is a JObject on purpose (doc 14 B10): systems write their part into it and everything
    /// they do not know (fields from a newer build, a system that is not loaded) stays as it is.
    /// The helpers here only make missing parts; they never remove anything.
    /// </summary>
    public sealed class SaveBody
    {
        /// <summary>The JSON of the body. Systems may read and change it directly.</summary>
        public JObject Root { get; }

        public SaveBody(JObject root)
        {
            Root = root ?? throw new ArgumentNullException(nameof(root));
        }

        /// <summary>
        /// The body of a new game: every part save.schema.json needs, all empty.
        /// Systems fill it on the first Capture.
        /// </summary>
        public static SaveBody CreateEmpty()
        {
            var root = new JObject
            {
                ["world"] = new JObject
                {
                    ["day"] = 1,
                    ["minute"] = 0,
                    ["flags"] = new JObject(),
                    ["counters"] = new JObject(),
                    ["areas_open"] = new JArray(),
                    ["side"] = null,
                },
                ["heroes"] = new JObject(),
                ["missions"] = new JObject
                {
                    ["passed"] = new JArray(),
                    ["fails"] = new JObject(),
                    ["active"] = null,
                },
                ["messages"] = new JArray(),
                ["holdings"] = new JArray(),
                ["collectibles"] = new JObject(),
                ["journal"] = new JObject
                {
                    ["people_met"] = new JArray(),
                    ["places_seen"] = new JArray(),
                    ["codex"] = new JArray(),
                    ["hints_seen"] = new JArray(),
                },
                ["stats"] = new JObject(),
            };
            return new SaveBody(root);
        }

        /// <summary>A full, separate copy (for writing on a worker thread while the game goes on).</summary>
        public SaveBody Clone() => new SaveBody((JObject)Root.DeepClone());

        /// <summary>body.world (made if missing).</summary>
        public JObject World => Section("world");

        /// <summary>body.heroes (made if missing).</summary>
        public JObject Heroes => Section("heroes");

        /// <summary>body.missions (made if missing).</summary>
        public JObject Missions => Section("missions");

        /// <summary>body.stats (made if missing).</summary>
        public JObject Stats => Section("stats");

        /// <summary>
        /// A top-level object of the body by name, made empty if it is missing.
        /// Throws if the name holds something that is not an object (a broken save).
        /// </summary>
        public JObject Section(string name) => EnsureObject(Root, name);

        /// <summary>body.heroes.&lt;heroId&gt; (made if missing).</summary>
        public JObject Hero(string heroId) => EnsureObject(Heroes, heroId);

        /// <summary>body.missions.active, or null when no mission is running.</summary>
        public JObject ActiveMission
        {
            get => Missions["active"] as JObject;
            set => Missions["active"] = value == null ? JValue.CreateNull() : (JToken)value;
        }

        /// <summary>The chapter in body.world.chapter, or 0 if it is not there.</summary>
        public int Chapter => World.Value<int?>("chapter") ?? 0;

        // ------------------------------------------------------------ hero positions (doc 14 B10)

        /// <summary>
        /// Writes a hero position as world km (never Unity metres), so a save does not depend on
        /// where the floating origin was. Heading is kept in 0 .. &lt;360.
        /// </summary>
        public void SetHeroPosition(string heroId, string region, WorldPos pos, double headingDeg)
        {
            JObject p = EnsureObject(Hero(heroId), "position");
            if (region != null) p["region"] = region;
            p["x_km"] = pos.XKm;
            p["y_km"] = pos.YKm;
            // The float height is written by its short text (212.5f -> 212.5), not as 212.5000000xx.
            p["z_m"] = double.Parse(pos.ZM.ToString("R", CultureInfo.InvariantCulture), NumberStyles.Float, CultureInfo.InvariantCulture);
            p["heading_deg"] = NormalizeHeading(headingDeg);
        }

        /// <summary>Reads a hero position. False if the hero or the position is missing.</summary>
        public bool TryGetHeroPosition(string heroId, out WorldPos pos, out double headingDeg, out string region)
        {
            pos = default;
            headingDeg = 0;
            region = null;
            if (!(Heroes[heroId] is JObject hero) || !(hero["position"] is JObject p)) return false;
            double? x = p.Value<double?>("x_km"), y = p.Value<double?>("y_km");
            if (x == null || y == null) return false;
            pos = new WorldPos(x.Value, y.Value, (float)(p.Value<double?>("z_m") ?? 0.0));
            headingDeg = p.Value<double?>("heading_deg") ?? 0.0;
            region = p.Value<string>("region");
            return true;
        }

        /// <summary>Puts any angle into 0 .. &lt;360 degrees.</summary>
        public static double NormalizeHeading(double deg)
        {
            double h = deg % 360.0;
            if (h < 0) h += 360.0;
            if (h >= 360.0) h = 0.0; // a tiny minus number can round up to 360
            return h;
        }

        // ------------------------------------------------------------ helpers

        /// <summary>parent[name] as an object, made empty if missing or null. Throws if it is another type.</summary>
        public static JObject EnsureObject(JObject parent, string name)
        {
            JToken t = parent[name];
            if (t is JObject o) return o;
            if (t == null || t.Type == JTokenType.Null)
            {
                o = new JObject();
                parent[name] = o;
                return o;
            }
            throw new SaveFormatException("Save field '" + name + "' should be an object but is " + t.Type + ".");
        }
    }

    /// <summary>A save file that cannot be read as a save (wrong format, missing parts).</summary>
    public sealed class SaveFormatException : Exception
    {
        public SaveFormatException(string message) : base(message) { }
        public SaveFormatException(string message, Exception inner) : base(message, inner) { }
    }
}
