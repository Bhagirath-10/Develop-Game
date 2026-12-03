using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Data;
using Rathayuga.World;
using Xunit;

namespace Rathayuga.Tests.Data
{
    /// <summary>MountDb on game/items/mounts.json.</summary>
    public class MountDbTests
    {
        [Fact]
        public void LoadsTheRealFile()
        {
            MountDb db = TestDbs.Mounts;
            Assert.True(db.Count >= 10, "mounts.json has " + db.Count + " kinds");
            MountDef horse = db.Get("mount_horse_country");
            Assert.Equal("horse", horse.Kind);
            Assert.Equal("horse_riding", horse.Animal);
            Assert.True(horse.RoadKmh > horse.OffroadKmh);
            Assert.Equal(horse.RoadKmh / 3.6, horse.TopSpeedMs(true), 9);
            Assert.False(horse.IsVehicle);
            Assert.True(db.GaitsKmh.ContainsKey("walk"));
        }

        [Fact]
        public void BoatsUseStillWaterSpeed_AndVehiclesHaveDraftTeams()
        {
            MountDb db = TestDbs.Mounts;
            foreach (MountDef b in db.OfKind("boat"))
            {
                Assert.True(b.RoadKmh > 0, b.Id + " has no speed");
                Assert.Equal(b.RoadKmh, b.OffroadKmh);
                Assert.True(b.IsBoat && b.IsVehicle);
            }
            foreach (MountDef c in db.OfKind("chariot"))
            {
                Assert.NotNull(c.Draft);
                Assert.True(c.Draft.Count >= 2);
            }
        }

        [Fact]
        public void IdsAreUnique_AndCrossReferencesResolve()
        {
            MountDb db = TestDbs.Mounts;
            Roster roster = TestDbs.Roster;
            WorldMap map = TestDbs.Map;
            var seen = new HashSet<string>();
            var bad = new List<string>();
            foreach (MountDef m in db.All)
            {
                Assert.True(seen.Add(m.Id), "duplicate mount id " + m.Id);
                if (m.Animal != null && !roster.IsAnimal(m.Animal)) bad.Add(m.Id + " -> animal " + m.Animal);
                if (m.Draft != null)
                {
                    if (!roster.IsAnimal(m.Draft.Animal)) bad.Add(m.Id + " -> draft animal " + m.Draft.Animal);
                    if (m.Draft.TeamDefault != null && !db.Contains(m.Draft.TeamDefault)) bad.Add(m.Id + " -> team " + m.Draft.TeamDefault);
                }
                foreach (string p in m.SoldAt) if (!map.TryGetPlace(p, out _)) bad.Add(m.Id + " -> sold_at " + p);
                foreach (string r in m.FoundIn) if (!map.TryGetRegion(r, out _)) bad.Add(m.Id + " -> found_in " + r);
                foreach (string h in m.Heroes)
                    if (!roster.TryGetCharacter(h, out CharacterDef c) || !c.Playable) bad.Add(m.Id + " -> hero " + h);
            }
            Assert.True(bad.Count == 0, "unknown ids: " + TestDbs.Join(bad));
        }
    }

    /// <summary>Roster on game/characters/roster.json.</summary>
    public class RosterTests
    {
        [Fact]
        public void LoadsTheRealFile()
        {
            Roster r = TestDbs.Roster;
            Assert.True(r.Characters.Count > 100);
            Assert.True(r.Ambient.Count > 50);
            Assert.True(r.Animals.Count > 30);
            Assert.True(r.TryGetCharacter("drona", out CharacterDef drona));
            Assert.Contains(1, drona.Chapters);
            Assert.True(r.TryGetAmbient("a_farmer", out AmbientDef farmer));
            Assert.Contains("PLOUGH_FIELD", farmer.Scenarios);
            Assert.True(r.TryGetAnimal("horse_chariot", out AnimalDef horse));
            Assert.Equal("quadruped", horse.Rig);
        }

        [Fact]
        public void TheThreeHeroesAreThere()
        {
            var ids = new List<string>();
            foreach (CharacterDef h in TestDbs.Roster.Heroes()) ids.Add(h.Id);
            Assert.Contains("p_sainik", ids);
            Assert.Contains("p_bhanu", ids);
            Assert.Contains("p_vasanti", ids);
        }

        [Fact]
        public void IdsAreUnique_OverAllThreeLists()
        {
            Roster r = TestDbs.Roster;
            var seen = new HashSet<string>();
            foreach (CharacterDef c in r.Characters) Assert.True(seen.Add(c.Id), "duplicate id " + c.Id);
            foreach (AmbientDef a in r.Ambient) Assert.True(seen.Add(a.Id), "duplicate id " + a.Id);
            foreach (AnimalDef a in r.Animals) Assert.True(seen.Add(a.Id), "duplicate id " + a.Id);

            var dup = JObject.Parse("{\"characters\":[{\"id\":\"x\"}],\"ambient\":[{\"id\":\"x\"}],\"animals\":[]}");
            Assert.Throws<System.IO.InvalidDataException>(() => Roster.FromJson(dup));
        }

        [Fact]
        public void NpcIds_FollowDecision5()
        {
            Roster r = TestDbs.Roster;
            Assert.Equal("drona", Roster.RosterIdOfNpc("npc_drona"));
            Assert.Null(Roster.RosterIdOfNpc("npc_x_boatman"));
            Assert.Null(Roster.RosterIdOfNpc("drona"));
            Assert.True(r.IsValidNpcId("npc_drona"));
            Assert.True(r.IsValidNpcId("npc_x_boatman"));
            Assert.False(r.IsValidNpcId("npc_x_"));
            Assert.False(r.IsValidNpcId("npc_nobody_at_all"));
            Assert.False(r.IsValidNpcId("drona"));
        }

        [Fact]
        public void InChapter_ListsTheChapterCast()
        {
            List<CharacterDef> ch1 = TestDbs.Roster.InChapter(1);
            Assert.Contains(ch1, c => c.Id == "drona");
            Assert.All(ch1, c => Assert.True(c.InChapter(1)));
        }
    }
}
