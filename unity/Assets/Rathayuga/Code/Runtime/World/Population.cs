using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Data;

namespace Rathayuga.World
{
    /// <summary>A list of ids with weights (percent shares). Picks one with an IRandom.</summary>
    public sealed class WeightTable
    {
        private readonly List<string> _ids = new List<string>();
        private readonly List<double> _weights = new List<double>();

        public int Count => _ids.Count;
        public double Total { get; private set; }
        public IReadOnlyList<string> Ids => _ids;
        public IReadOnlyList<double> Weights => _weights;

        /// <summary>Adds weight to an id (adds to the weight it already has). Zero or less is ignored.</summary>
        public void Add(string id, double weight)
        {
            if (id == null || weight <= 0) return;
            int i = _ids.IndexOf(id);
            if (i >= 0) _weights[i] += weight;
            else
            {
                _ids.Add(id);
                _weights.Add(weight);
            }
            Total += weight;
        }

        /// <summary>Removes an id.</summary>
        public void Remove(string id)
        {
            int i = _ids.IndexOf(id);
            if (i < 0) return;
            Total -= _weights[i];
            _ids.RemoveAt(i);
            _weights.RemoveAt(i);
        }

        /// <summary>Multiplies every weight with a factor (for example an animal activity value).</summary>
        public WeightTable Scaled(Func<string, double> factor)
        {
            var t = new WeightTable();
            for (int i = 0; i < _ids.Count; i++) t.Add(_ids[i], _weights[i] * factor(_ids[i]));
            return t;
        }

        public double WeightOf(string id)
        {
            int i = _ids.IndexOf(id);
            return i < 0 ? 0 : _weights[i];
        }

        public WeightTable Copy() => Scaled(_ => 1.0);

        /// <summary>
        /// Picks one id. The same random numbers always give the same id, because the order is the
        /// file order. Null when the table is empty.
        /// </summary>
        public string Pick(IRandom rng)
        {
            if (_ids.Count == 0 || Total <= 0) return null;
            double r = rng.NextDouble() * Total;
            for (int i = 0; i < _ids.Count; i++)
            {
                r -= _weights[i];
                if (r < 0) return _ids[i];
            }
            return _ids[_ids.Count - 1]; // rounding: the last one
        }

        /// <summary>Reads { "id": weight, ... }.</summary>
        public static WeightTable FromJson(JObject o)
        {
            var t = new WeightTable();
            if (o == null) return t;
            foreach (JProperty p in o.Properties())
                t.Add(p.Name, DataJson.Num(o, p.Name, 0));
            return t;
        }
    }

    /// <summary>One 2-hour slot of the day (population.json "slots").</summary>
    public sealed class DaySlot
    {
        public int Index;
        public int FromHour;
        public int ToHour;
        public string Name;
    }

    /// <summary>People of one zone in one slot.</summary>
    public sealed class ZoneSlot
    {
        /// <summary>People per hectare on PC at density 100 %.</summary>
        public double DensityPerHa;
        public WeightTable Ambient = new WeightTable();
    }

    /// <summary>One population zone (population.json "zones").</summary>
    public sealed class ZoneDef
    {
        public string Id;
        public string RegionId;
        /// <summary>Zone kind ("palace", "market", "fields" ...; population.json zone_kinds).</summary>
        public string Kind;
        /// <summary>Settlement or POI id of regions.json, or null for open land.</summary>
        public string PlaceId;
        public double AreaHa;
        /// <summary>12 slots, index = SlotIndex(hour).</summary>
        public IReadOnlyList<ZoneSlot> Slots = Array.Empty<ZoneSlot>();
        /// <summary>Animals per hectare before the activity pattern.</summary>
        public double AnimalDensityPerHa;
        public WeightTable Animals = new WeightTable();
        /// <summary>First and last chapter the zone exists, or null = always.</summary>
        public int? FromChapter, ToChapter;
        public JObject Raw;

        public bool ActiveIn(int chapter)
            => (!FromChapter.HasValue || chapter >= FromChapter.Value) && (!ToChapter.HasValue || chapter <= ToChapter.Value);

        public override string ToString() => Id;
    }

    /// <summary>A change of the population for some chapters or for a world event (population.json "chapter_mods").</summary>
    public sealed class PopulationMod
    {
        public string Id;
        /// <summary>Chapter range, or null when the mod is for an event.</summary>
        public int? FromChapter, ToChapter;
        /// <summary>Event id ("festival_indra_pole", "rain_heavy" ...), or null for a chapter mod.</summary>
        public string Event;
        /// <summary>Filters; an empty list means "any".</summary>
        public IReadOnlyList<string> Regions = Array.Empty<string>();
        public IReadOnlyList<string> ZoneKinds = Array.Empty<string>();
        public IReadOnlyList<string> Zones = Array.Empty<string>();
        public IReadOnlyList<int> SlotList = Array.Empty<int>();
        public double DensityScale = 1;
        public double AnimalScale = 1;
        public WeightTable Add = new WeightTable();
        public IReadOnlyList<string> Remove = Array.Empty<string>();
        public WeightTable AddAnimals = new WeightTable();

        public bool Applies(ZoneDef z, int slot, int chapter, ICollection<string> activeEvents)
        {
            if (Event != null)
            {
                if (activeEvents == null || !activeEvents.Contains(Event)) return false;
            }
            if (FromChapter.HasValue && chapter < FromChapter.Value) return false;
            if (ToChapter.HasValue && chapter > ToChapter.Value) return false;
            if (Regions.Count > 0 && !Has(Regions, z.RegionId)) return false;
            if (ZoneKinds.Count > 0 && !Has(ZoneKinds, z.Kind)) return false;
            if (Zones.Count > 0 && !Has(Zones, z.Id) && !Has(Zones, z.Kind)) return false;
            if (SlotList.Count > 0 && !HasInt(SlotList, slot)) return false;
            return true;
        }

        private static bool HasInt(IReadOnlyList<int> list, int v)
        {
            foreach (int s in list) if (s == v) return true;
            return false;
        }

        private static bool Has(IReadOnlyList<string> list, string v)
        {
            foreach (string s in list) if (s == v) return true;
            return false;
        }

        public override string ToString() => Id;
    }

    /// <summary>Crowd limits of one platform (population.json "platforms": pc, phone).</summary>
    public sealed class CrowdCaps
    {
        public string Id;
        public double NearM, MidM, FarM;
        public int MaxFullAi, MaxSimple, MaxImpostors, MaxAnimals;
        public double DensityFactor = 1;
        public double SpawnRingMinM, SpawnRingMaxM, DespawnM;
        public JObject Raw;
    }

    /// <summary>
    /// Read-only population table of game/world/population.json (our GTA "popcycle", doc 12):
    /// zones x 12 two-hour slots -> weighted ambient types of the roster.
    /// Picks are deterministic: the same IRandom seed gives the same people.
    /// </summary>
    public sealed class Population
    {
        public const string File = "world/population.json";
        public const int SlotCount = 12;
        public const int HoursPerSlot = 2;

        private readonly Dictionary<string, ZoneDef> _zones = new Dictionary<string, ZoneDef>(StringComparer.Ordinal);
        private readonly List<ZoneDef> _zoneList = new List<ZoneDef>();
        private readonly List<DaySlot> _slots = new List<DaySlot>();
        private readonly List<PopulationMod> _mods = new List<PopulationMod>();
        private readonly Dictionary<string, CrowdCaps> _caps = new Dictionary<string, CrowdCaps>(StringComparer.Ordinal);
        private readonly Dictionary<string, double[]> _activityPatterns = new Dictionary<string, double[]>(StringComparer.Ordinal);
        private readonly Dictionary<string, string> _animalPattern = new Dictionary<string, string>(StringComparer.Ordinal);

        public IReadOnlyList<ZoneDef> Zones => _zoneList;
        public IReadOnlyList<DaySlot> Slots => _slots;
        public IReadOnlyList<PopulationMod> Mods => _mods;

        /// <summary>Zone kinds of the file (population.json "zone_kinds"), shared: do not change.</summary>
        public JObject ZoneKinds { get; private set; }

        /// <summary>Scenario table (population.json "scenarios"), shared: do not change.</summary>
        public JObject Scenarios { get; private set; }

        public static Population Load(GameData data) => FromJson(data.LoadObject(File));

        public static Population FromJson(JObject root)
        {
            var pop = new Population
            {
                ZoneKinds = DataJson.Obj(root, "zone_kinds") ?? new JObject(),
                Scenarios = DataJson.Obj(root, "scenarios") ?? new JObject(),
            };

            foreach (JToken t in DataJson.Arr(root, "slots"))
            {
                pop._slots.Add(new DaySlot
                {
                    Index = DataJson.Int(t, "slot"),
                    FromHour = DataJson.Int(t, "from"),
                    ToHour = DataJson.Int(t, "to"),
                    Name = DataJson.Str(t, "name", ""),
                });
            }

            JObject platforms = DataJson.Obj(root, "platforms");
            if (platforms != null)
            {
                foreach (JProperty p in platforms.Properties())
                {
                    JObject o = p.Value as JObject;
                    if (o == null) continue;
                    IReadOnlyList<double> ring = DataJson.NumList(o, "spawn_ring_m");
                    pop._caps[p.Name] = new CrowdCaps
                    {
                        Id = p.Name,
                        NearM = DataJson.Num(o, "near_m"),
                        MidM = DataJson.Num(o, "mid_m"),
                        FarM = DataJson.Num(o, "far_m"),
                        MaxFullAi = DataJson.Int(o, "max_full_ai"),
                        MaxSimple = DataJson.Int(o, "max_simple"),
                        MaxImpostors = DataJson.Int(o, "max_impostors"),
                        MaxAnimals = DataJson.Int(o, "max_animals"),
                        DensityFactor = DataJson.Num(o, "density_factor", 1),
                        SpawnRingMinM = ring.Count > 0 ? ring[0] : 0,
                        SpawnRingMaxM = ring.Count > 1 ? ring[1] : 0,
                        DespawnM = DataJson.Num(o, "despawn_m"),
                        Raw = o,
                    };
                }
            }

            foreach (JToken t in DataJson.RequireArr(root, "zones", File))
            {
                if (!(t is JObject o)) continue;
                var z = new ZoneDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    RegionId = DataJson.Str(o, "region"),
                    Kind = DataJson.Str(o, "kind"),
                    PlaceId = DataJson.Str(o, "place"),
                    AreaHa = DataJson.Num(o, "area_ha"),
                    Raw = o,
                };
                var slots = new List<ZoneSlot>();
                foreach (JToken s in DataJson.Arr(o, "slots"))
                    slots.Add(new ZoneSlot { DensityPerHa = DataJson.Num(s, "d"), Ambient = WeightTable.FromJson(DataJson.Obj(s, "w")) });
                if (slots.Count != SlotCount)
                    throw new System.IO.InvalidDataException("game/" + File + ": zone '" + z.Id + "' has " + slots.Count + " slots, not 12.");
                z.Slots = slots;
                JObject animals = DataJson.Obj(o, "animals");
                z.AnimalDensityPerHa = DataJson.Num(animals, "d");
                z.Animals = WeightTable.FromJson(DataJson.Obj(animals, "w"));
                IReadOnlyList<int> active = DataJson.IntList(o, "active_chapters");
                if (active.Count >= 2)
                {
                    z.FromChapter = active[0];
                    z.ToChapter = active[1];
                }
                DataJson.AddUnique(pop._zones, z.Id, z, File);
                pop._zoneList.Add(z);
            }

            foreach (JToken t in DataJson.Arr(root, "chapter_mods"))
            {
                if (!(t is JObject o)) continue;
                var m = new PopulationMod
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Event = DataJson.Str(o, "event"),
                    Regions = DataJson.StrList(o, "regions"),
                    ZoneKinds = DataJson.StrList(o, "zone_kinds"),
                    Zones = DataJson.StrList(o, "zones"),
                    SlotList = DataJson.IntList(o, "slots"),
                    DensityScale = DataJson.Num(o, "density_scale", 1),
                    AnimalScale = DataJson.Num(o, "animal_scale", 1),
                    Add = WeightTable.FromJson(DataJson.Obj(o, "add")),
                    Remove = DataJson.StrList(o, "remove"),
                    AddAnimals = WeightTable.FromJson(DataJson.Obj(o, "add_animals")),
                };
                IReadOnlyList<int> ch = DataJson.IntList(o, "chapters");
                if (ch.Count >= 2)
                {
                    m.FromChapter = ch[0];
                    m.ToChapter = ch[1];
                }
                pop._mods.Add(m);
            }

            JObject activity = DataJson.Obj(root, "animal_activity");
            JObject patterns = DataJson.Obj(activity, "patterns");
            if (patterns != null)
            {
                foreach (JProperty p in patterns.Properties())
                {
                    IReadOnlyList<double> v = DataJson.NumList(patterns, p.Name);
                    var arr = new double[SlotCount];
                    for (int i = 0; i < SlotCount; i++) arr[i] = i < v.Count ? v[i] : 1.0;
                    pop._activityPatterns[p.Name] = arr;
                }
            }
            JObject byAnimal = DataJson.Obj(activity, "by_animal");
            if (byAnimal != null)
                foreach (JProperty p in byAnimal.Properties())
                    if (p.Value.Type == JTokenType.String) pop._animalPattern[p.Name] = (string)p.Value;
            return pop;
        }

        // ------------------------------------------------------------ lookups

        /// <summary>The slot (0..11) of a game hour (0..24). 24 and more wrap to the next day.</summary>
        public static int SlotIndex(double hour)
        {
            double h = hour % 24.0;
            if (h < 0) h += 24.0;
            int s = (int)Math.Floor(h / HoursPerSlot);
            return Math.Max(0, Math.Min(SlotCount - 1, s));
        }

        public bool TryGetZone(string id, out ZoneDef zone)
        {
            zone = null;
            return id != null && _zones.TryGetValue(id, out zone);
        }

        public bool TryGetCaps(string platform, out CrowdCaps caps)
        {
            caps = null;
            return platform != null && _caps.TryGetValue(platform, out caps);
        }

        /// <summary>Platform ids of the file ("pc", "phone").</summary>
        public IEnumerable<string> Platforms => _caps.Keys;

        /// <summary>Zones of a region that exist in this chapter.</summary>
        public List<ZoneDef> ZonesOfRegion(string regionId, int chapter)
        {
            var list = new List<ZoneDef>();
            foreach (ZoneDef z in _zoneList)
                if (z.RegionId == regionId && z.ActiveIn(chapter)) list.Add(z);
            return list;
        }

        /// <summary>Zones of a settlement or POI (regions.json id) that exist in this chapter.</summary>
        public List<ZoneDef> ZonesAtPlace(string placeId, int chapter)
        {
            var list = new List<ZoneDef>();
            foreach (ZoneDef z in _zoneList)
                if (z.PlaceId == placeId && z.ActiveIn(chapter)) list.Add(z);
            return list;
        }

        /// <summary>The mods that change this zone in this slot and chapter (with these events going on).</summary>
        public List<PopulationMod> ModsFor(ZoneDef zone, int slot, int chapter, ICollection<string> activeEvents = null)
        {
            var list = new List<PopulationMod>();
            foreach (PopulationMod m in _mods)
                if (m.Applies(zone, slot, chapter, activeEvents)) list.Add(m);
            return list;
        }

        /// <summary>
        /// The people of a zone for one slot after the chapter and event mods:
        /// density per hectare and the ambient weights. A zone that does not exist in this chapter is empty.
        /// </summary>
        public ZoneSlot Resolve(ZoneDef zone, int slot, int chapter, ICollection<string> activeEvents = null)
        {
            var result = new ZoneSlot();
            if (zone == null || !zone.ActiveIn(chapter)) return result;
            ZoneSlot baseSlot = zone.Slots[Math.Max(0, Math.Min(SlotCount - 1, slot))];
            double density = baseSlot.DensityPerHa;
            WeightTable w = baseSlot.Ambient.Copy();
            foreach (PopulationMod m in ModsFor(zone, slot, chapter, activeEvents))
            {
                density *= m.DensityScale;
                for (int i = 0; i < m.Add.Count; i++) w.Add(m.Add.Ids[i], m.Add.Weights[i]);
                foreach (string r in m.Remove) w.Remove(r);
            }
            result.DensityPerHa = w.Count == 0 ? 0 : density;
            result.Ambient = w;
            return result;
        }

        /// <summary>
        /// Picks one ambient type (roster id like "a_farmer") for a zone at a game hour.
        /// Null when nobody is out there at that time (density 0), or the zone is unknown.
        /// </summary>
        public string PickAmbient(string zoneId, double hour, int chapter, IRandom rng, ICollection<string> activeEvents = null)
        {
            if (!TryGetZone(zoneId, out ZoneDef z)) return null;
            ZoneSlot s = Resolve(z, SlotIndex(hour), chapter, activeEvents);
            return s.DensityPerHa <= 0 ? null : s.Ambient.Pick(rng);
        }

        /// <summary>
        /// How many people the zone should hold now: density x area x platform density factor x
        /// the player's density slider (0.5..1, doc 12 C18). Rounded to whole people.
        /// </summary>
        public int TargetPeople(ZoneDef zone, double hour, int chapter, CrowdCaps caps, double densitySlider = 1.0, ICollection<string> activeEvents = null)
        {
            ZoneSlot s = Resolve(zone, SlotIndex(hour), chapter, activeEvents);
            double factor = caps != null ? caps.DensityFactor : 1.0;
            return (int)Math.Round(s.DensityPerHa * zone.AreaHa * factor * densitySlider);
        }

        /// <summary>How active an animal is in a slot (0..1) from animal_activity; unknown animals count as always active.</summary>
        public double AnimalActivity(string animalId, int slot)
        {
            if (animalId != null && _animalPattern.TryGetValue(animalId, out string pattern)
                && _activityPatterns.TryGetValue(pattern, out double[] arr))
                return arr[Math.Max(0, Math.Min(SlotCount - 1, slot))];
            return 1.0;
        }

        /// <summary>
        /// Animal weights of a zone for a slot: the zone's animals and the mods' add_animals, each
        /// times its activity in that slot. Use Pick on the result.
        /// </summary>
        public WeightTable AnimalsFor(ZoneDef zone, int slot, int chapter, ICollection<string> activeEvents = null)
        {
            var w = zone.Animals.Copy();
            foreach (PopulationMod m in ModsFor(zone, slot, chapter, activeEvents))
                for (int i = 0; i < m.AddAnimals.Count; i++) w.Add(m.AddAnimals.Ids[i], m.AddAnimals.Weights[i]);
            return w.Scaled(id => AnimalActivity(id, slot));
        }

        /// <summary>Picks an animal for a zone at a game hour, or null when none is about.</summary>
        public string PickAnimal(string zoneId, double hour, int chapter, IRandom rng, ICollection<string> activeEvents = null)
        {
            if (!TryGetZone(zoneId, out ZoneDef z) || !z.ActiveIn(chapter)) return null;
            return AnimalsFor(z, SlotIndex(hour), chapter, activeEvents).Pick(rng);
        }
    }
}
