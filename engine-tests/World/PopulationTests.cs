using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Data;
using Rathayuga.Tests.Data;
using Rathayuga.World;
using Xunit;

namespace Rathayuga.Tests.World
{
    /// <summary>Population on the real game/world/population.json.</summary>
    public class PopulationTests
    {
        [Fact]
        public void LoadsTheRealFile()
        {
            Population p = TestDbs.Population;
            Assert.True(p.Zones.Count > 100);
            Assert.Equal(12, p.Slots.Count);
            Assert.True(p.TryGetZone("hastinapura_palace", out ZoneDef palace));
            Assert.Equal("hastinapura", palace.RegionId);
            Assert.Equal("palace", palace.Kind);
            Assert.Equal("hastinapura", palace.PlaceId);
            Assert.Equal(12, palace.Slots.Count);
            Assert.True(p.TryGetCaps("phone", out CrowdCaps phone));
            Assert.Equal(32, phone.MaxFullAi);
            Assert.True(p.TryGetCaps("pc", out CrowdCaps pc));
            Assert.True(pc.DensityFactor > phone.DensityFactor);
        }

        [Fact]
        public void ZoneIds_AreUnique_AndSlotWeightsAddUpTo100()
        {
            var seen = new HashSet<string>();
            var bad = new List<string>();
            foreach (ZoneDef z in TestDbs.Population.Zones)
            {
                Assert.True(seen.Add(z.Id), "duplicate zone " + z.Id);
                for (int s = 0; s < z.Slots.Count; s++)
                {
                    ZoneSlot slot = z.Slots[s];
                    if (slot.DensityPerHa > 0 && System.Math.Abs(slot.Ambient.Total - 100) > 0.5) bad.Add(z.Id + " slot " + s + " = " + slot.Ambient.Total);
                    if (slot.DensityPerHa == 0 && slot.Ambient.Count > 0) bad.Add(z.Id + " slot " + s + " has weights but d = 0");
                }
            }
            Assert.True(bad.Count == 0, TestDbs.Join(bad));
        }

        [Fact]
        public void CrossReferences_Resolve()
        {
            Population p = TestDbs.Population;
            Roster roster = TestDbs.Roster;
            WorldMap map = TestDbs.Map;
            var bad = new List<string>();
            foreach (ZoneDef z in p.Zones)
            {
                if (!map.TryGetRegion(z.RegionId, out _)) bad.Add(z.Id + " -> region " + z.RegionId);
                if (z.PlaceId != null && !map.TryGetPlace(z.PlaceId, out _)) bad.Add(z.Id + " -> place " + z.PlaceId);
                if (p.ZoneKinds[z.Kind] == null) bad.Add(z.Id + " -> zone kind " + z.Kind);
                foreach (ZoneSlot s in z.Slots)
                    foreach (string id in s.Ambient.Ids)
                        if (!roster.IsAmbient(id)) bad.Add(z.Id + " -> ambient " + id);
                foreach (string a in z.Animals.Ids)
                    if (!roster.IsAnimal(a)) bad.Add(z.Id + " -> animal " + a);
            }
            foreach (PopulationMod m in p.Mods)
            {
                foreach (string id in m.Add.Ids) if (!roster.IsAmbient(id)) bad.Add(m.Id + " add -> " + id);
                foreach (string id in m.Remove) if (!roster.IsAmbient(id)) bad.Add(m.Id + " remove -> " + id);
                foreach (string id in m.AddAnimals.Ids) if (!roster.IsAnimal(id)) bad.Add(m.Id + " add_animals -> " + id);
                foreach (string r in m.Regions) if (!map.TryGetRegion(r, out _)) bad.Add(m.Id + " -> region " + r);
                foreach (string k in m.ZoneKinds) if (p.ZoneKinds[k] == null) bad.Add(m.Id + " -> zone kind " + k);
            }
            Assert.True(bad.Count == 0, "unknown ids: " + TestDbs.Join(bad));
        }

        [Fact]
        public void SlotIndex_IsTwoHourSlots()
        {
            Assert.Equal(0, Population.SlotIndex(0));
            Assert.Equal(0, Population.SlotIndex(1.99));
            Assert.Equal(3, Population.SlotIndex(6));
            Assert.Equal(11, Population.SlotIndex(23.9));
            Assert.Equal(0, Population.SlotIndex(24));
            Assert.Equal(11, Population.SlotIndex(-1));
            Assert.Equal(6, Population.SlotIndex(36)); // noon of the next day
        }

        [Fact]
        public void PickAmbient_IsDeterministic_AndFollowsTheWeights()
        {
            Population p = TestDbs.Population;
            var a = new SeededRandom(42);
            var b = new SeededRandom(42);
            var counts = new Dictionary<string, int>();
            for (int i = 0; i < 4000; i++)
            {
                string x = p.PickAmbient("hastinapura_palace", 0.5, 1, a);
                string y = p.PickAmbient("hastinapura_palace", 0.5, 1, b);
                Assert.Equal(x, y);
                counts[x] = counts.TryGetValue(x, out int n) ? n + 1 : 1;
            }
            // Deep night at the palace: guards 70 %, doorkeepers 23 %, spies 7 %.
            Assert.Equal(3, counts.Count);
            Assert.InRange(counts["s_palace_guard"] / 4000.0, 0.66, 0.74);
            Assert.InRange(counts["s_doorkeeper"] / 4000.0, 0.19, 0.27);
            Assert.InRange(counts["s_spy"] / 4000.0, 0.04, 0.10);
        }

        [Fact]
        public void PickAmbient_GivesNull_WhenNobodyIsOut()
        {
            Population p = TestDbs.Population;
            // The ghat is empty in deep night (d = 0).
            Assert.Null(p.PickAmbient("hastinapura_ghat", 1.0, 1, new SeededRandom(1)));
            Assert.NotNull(p.PickAmbient("hastinapura_ghat", 7.0, 1, new SeededRandom(1)));
            Assert.Null(p.PickAmbient("no_such_zone", 7.0, 1, new SeededRandom(1)));
        }

        [Fact]
        public void ZonesWithActiveChapters_AreEmptyOutsideThem()
        {
            Population p = TestDbs.Population;
            Assert.True(p.TryGetZone("indraprastha_market", out ZoneDef market));
            Assert.Equal(6, market.FromChapter);
            Assert.False(market.ActiveIn(5));
            Assert.True(market.ActiveIn(6));
            Assert.Null(p.PickAmbient("indraprastha_market", 10, 5, new SeededRandom(3)));
            Assert.DoesNotContain(market, p.ZonesOfRegion("indraprastha", 5));
            Assert.Contains(market, p.ZonesOfRegion("indraprastha", 7));
        }

        [Fact]
        public void ChapterMods_ChangeDensityAndWeights()
        {
            // A tiny file: one market zone and a festival in chapter 2 that adds bards and removes beggars.
            var root = JObject.Parse(@"{
              ""zones"": [ { ""id"": ""z"", ""region"": ""r"", ""kind"": ""market"", ""place"": null, ""area_ha"": 10,
                ""slots"": [" + string.Join(",", Repeat(@"{ ""d"": 2.0, ""w"": { ""a_townsman"": 90, ""a_mendicant"": 10 } }", 12)) + @"] } ],
              ""chapter_mods"": [
                { ""id"": ""m1"", ""chapters"": [2, 2], ""zone_kinds"": [""market""], ""density_scale"": 1.5, ""add"": { ""a_bard"": 10 }, ""remove"": [""a_mendicant""] },
                { ""id"": ""ev"", ""event"": ""rain_heavy"", ""density_scale"": 0.5 }
              ] }");
            Population p = Population.FromJson(root);
            p.TryGetZone("z", out ZoneDef z);

            ZoneSlot ch1 = p.Resolve(z, 4, 1);
            Assert.Equal(2.0, ch1.DensityPerHa);
            Assert.Equal(10, ch1.Ambient.WeightOf("a_mendicant"));

            ZoneSlot ch2 = p.Resolve(z, 4, 2);
            Assert.Equal(3.0, ch2.DensityPerHa);
            Assert.Equal(0, ch2.Ambient.WeightOf("a_mendicant"));
            Assert.Equal(10, ch2.Ambient.WeightOf("a_bard"));

            ZoneSlot rain = p.Resolve(z, 4, 1, new[] { "rain_heavy" });
            Assert.Equal(1.0, rain.DensityPerHa);

            // 2 people/ha x 10 ha x phone factor 0.35 x slider 1 = 7.
            var phone = new CrowdCaps { DensityFactor = 0.35 };
            Assert.Equal(7, p.TargetPeople(z, 9, 1, phone));
        }

        [Fact]
        public void PickAnimal_UsesActivityPatterns()
        {
            Population p = TestDbs.Population;
            // Day birds sleep at night: the palace pigeons and crows are not picked at 01:00.
            Assert.True(p.TryGetZone("hastinapura_palace", out ZoneDef palace));
            WeightTable night = p.AnimalsFor(palace, Population.SlotIndex(1), 1);
            WeightTable day = p.AnimalsFor(palace, Population.SlotIndex(9), 1);
            Assert.True(night.WeightOf("pigeon") < day.WeightOf("pigeon"));
            var rng = new SeededRandom(5);
            for (int i = 0; i < 50; i++)
                Assert.NotNull(p.PickAnimal("hastinapura_palace", 9, 1, rng));
        }

        private static string[] Repeat(string s, int n)
        {
            var a = new string[n];
            for (int i = 0; i < n; i++) a[i] = s;
            return a;
        }
    }
}
