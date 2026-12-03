using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Data
{
    /// <summary>The draft animals a vehicle needs (mounts.json "draft").</summary>
    public sealed class DraftTeam
    {
        /// <summary>Roster animal id ("horse_chariot", "ox_draught").</summary>
        public string Animal;
        public int Count;
        /// <summary>Mount id used when the player has no team of their own, or null.</summary>
        public string TeamDefault;
    }

    /// <summary>One mount or vehicle kind of game/items/mounts.json (doc 09).</summary>
    public sealed class MountDef
    {
        public string Id;
        /// <summary>"horse", "chariot", "cart", "boat", "pack", "elephant".</summary>
        public string Kind;
        public string Name;
        /// <summary>Roster animal id of a ridden animal ("horse_riding"), null for vehicles.</summary>
        public string Animal;
        /// <summary>Top speed on a road in game km/h (boats: on still water).</summary>
        public double RoadKmh;
        /// <summary>Top speed off the road (boats: same as RoadKmh).</summary>
        public double OffroadKmh;
        public double AccelS;
        public double StaminaS;
        public int Health;
        /// <summary>0-100; null for vehicles without an own animal.</summary>
        public int? Courage;
        public int Seats;
        public double CargoKg;
        /// <summary>Price in nishka; null = cannot be bought.</summary>
        public double? PriceNishka;
        public bool Ownable;
        public int Chapter = 1;
        public int BuyChapter = 1;
        /// <summary>Settlement / POI ids where it is sold.</summary>
        public IReadOnlyList<string> SoldAt = Array.Empty<string>();
        /// <summary>Region ids where it is seen in the world.</summary>
        public IReadOnlyList<string> FoundIn = Array.Empty<string>();
        public IReadOnlyList<string> Heroes = Array.Empty<string>();
        /// <summary>Draft team for carts and chariots, or null.</summary>
        public DraftTeam Draft;
        public JObject Raw;

        public bool IsBoat => Kind == "boat";
        public bool IsVehicle => Draft != null || IsBoat || Kind == "chariot" || Kind == "cart";

        /// <summary>Top speed in metres a second (road or off-road).</summary>
        public double TopSpeedMs(bool onRoad) => (onRoad ? RoadKmh : OffroadKmh) / 3.6;

        public override string ToString() => Id;
    }

    /// <summary>Read-only database of game/items/mounts.json.</summary>
    public sealed class MountDb
    {
        public const string File = "items/mounts.json";

        private readonly Dictionary<string, MountDef> _byId = new Dictionary<string, MountDef>(StringComparer.Ordinal);
        private readonly List<MountDef> _list = new List<MountDef>();

        /// <summary>Gait speeds in km/h from units.gaits_kmh ("walk", "trot", "canter"). The gallop is each mount's RoadKmh.</summary>
        public IReadOnlyDictionary<string, double> GaitsKmh { get; private set; } = new Dictionary<string, double>();

        public IReadOnlyList<MountDef> All => _list;
        public int Count => _list.Count;

        public static MountDb Load(GameData data) => FromJson(data.LoadObject(File));

        public static MountDb FromJson(JObject root)
        {
            var db = new MountDb();
            var gaits = new Dictionary<string, double>(StringComparer.Ordinal);
            JObject g = DataJson.Obj(DataJson.Obj(root, "units"), "gaits_kmh");
            if (g != null)
                foreach (JProperty p in g.Properties())
                    if (p.Value.Type == JTokenType.Integer || p.Value.Type == JTokenType.Float) gaits[p.Name] = (double)p.Value;
            db.GaitsKmh = gaits;

            foreach (JToken t in DataJson.RequireArr(root, "kinds", File))
            {
                if (!(t is JObject o)) continue;
                JObject speed = DataJson.Obj(o, "speed_kmh");
                double road = DataJson.Num(speed, "road", DataJson.Num(speed, "still_water", 0));
                var m = new MountDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Kind = DataJson.Str(o, "kind", ""),
                    Name = DataJson.Str(o, "name", ""),
                    Animal = DataJson.Str(o, "animal"),
                    RoadKmh = road,
                    OffroadKmh = DataJson.Num(speed, "offroad", road),
                    AccelS = DataJson.Num(o, "accel_s"),
                    StaminaS = DataJson.Num(o, "stamina_s"),
                    Health = DataJson.Int(o, "health"),
                    Courage = DataJson.IntOrNull(o, "courage"),
                    Seats = DataJson.Int(o, "seats", 1),
                    CargoKg = DataJson.Num(o, "cargo_kg"),
                    PriceNishka = DataJson.NumOrNull(o, "price_nishka"),
                    Ownable = DataJson.Bool(o, "ownable"),
                    Chapter = DataJson.Int(o, "chapter", 1),
                    BuyChapter = DataJson.Int(o, "buy_chapter", 1),
                    SoldAt = DataJson.StrList(o, "sold_at"),
                    FoundIn = DataJson.StrList(o, "found_in"),
                    Heroes = DataJson.StrList(o, "heroes"),
                    Raw = o,
                };
                JObject d = DataJson.Obj(o, "draft");
                if (d != null)
                {
                    m.Draft = new DraftTeam
                    {
                        Animal = DataJson.Str(d, "animal"),
                        Count = DataJson.Int(d, "count", 1),
                        TeamDefault = DataJson.Str(d, "team_default"),
                    };
                }
                DataJson.AddUnique(db._byId, m.Id, m, File);
                db._list.Add(m);
            }
            return db;
        }

        public bool Contains(string id) => id != null && _byId.ContainsKey(id);

        public bool TryGet(string id, out MountDef mount)
        {
            mount = null;
            return id != null && _byId.TryGetValue(id, out mount);
        }

        public MountDef Get(string id)
        {
            if (TryGet(id, out MountDef m)) return m;
            throw new KeyNotFoundException("Unknown mount id: " + id);
        }

        /// <summary>All kinds of one sort ("horse", "boat" ...), in file order.</summary>
        public List<MountDef> OfKind(string kind)
        {
            var list = new List<MountDef>();
            foreach (MountDef m in _list)
                if (m.Kind == kind) list.Add(m);
            return list;
        }
    }
}
