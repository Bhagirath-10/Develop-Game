using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Data;
using Rathayuga.Tests.Data;
using Rathayuga.World;
using Xunit;

namespace Rathayuga.Tests.World
{
    /// <summary>WeatherTable on the real game/world/weather.json (skipped if the file is gone).</summary>
    public class WeatherTableTests
    {
        private const string WFile = "world/weather.json";
        private static WeatherTable W => WeatherTable.Load(TestPaths.Data);

        [DataFileFact(WFile)]
        public void LoadsTheRealFile()
        {
            WeatherTable w = W;
            Assert.Equal(6, w.Seasons.Count);
            Assert.Equal("vasanta", w.Seasons[0].Id);
            Assert.True(w.TryGetKind("rain", out WeatherKindDef rain));
            Assert.True(rain.VisibilityM < 1000);
            Assert.True(rain.PeopleOutside < 1);
            Assert.Equal(0.35, w.SameAgainChance, 9);
            Assert.Equal("sharad", w.ChapterSeason(1).Season);
            Assert.True(w.ChapterSeason(6).Lock);
            Assert.Null(w.ChapterSeason(99));
        }

        [DataFileFact(WFile)]
        public void CrossReferences_Resolve()
        {
            WeatherTable w = W;
            WorldMap map = TestDbs.Map;
            var bad = new List<string>();
            foreach (RegionDef r in map.Regions)
                if (!w.TryGetRegion(r.Id, out _)) bad.Add("map region without climate: " + r.Id);
            foreach (RegionClimateDef c in w.Regions)
            {
                if (!map.TryGetRegion(c.RegionId, out _)) bad.Add("climate of unknown region " + c.RegionId);
                foreach (SeasonDef s in w.Seasons)
                {
                    if (!c.Seasons.TryGetValue(s.Id, out RegionSeasonClimate sc)) { bad.Add(c.RegionId + " has no " + s.Id); continue; }
                    if (System.Math.Abs(sc.Weather.Total - 100) > 0.5) bad.Add(c.RegionId + "/" + s.Id + " chances add up to " + sc.Weather.Total);
                    foreach (string k in sc.Weather.Ids) if (!w.TryGetKind(k, out _)) bad.Add(c.RegionId + "/" + s.Id + " -> kind " + k);
                }
            }
            foreach (WeatherKindDef k in w.Kinds)
                if (k.Fallback != null && !w.TryGetKind(k.Fallback, out _)) bad.Add(k.Id + " -> fallback " + k.Fallback);
            foreach (ChapterSeasonDef ch in w.Chapters)
                if (!w.TryGetSeason(ch.Season, out _)) bad.Add("chapter " + ch.Chapter + " -> season " + ch.Season);
            foreach (JToken x in w.Crossings)
            {
                string poi = DataJson.Str(x, "poi"), river = DataJson.Str(x, "river"), region = DataJson.Str(x, "region");
                if (!map.TryGetPlace(poi, out _)) bad.Add("crossing -> poi " + poi);
                if (!map.TryGetRiver(river, out _)) bad.Add("crossing -> river " + river);
                if (!map.TryGetRegion(region, out _)) bad.Add("crossing -> region " + region);
            }
            Assert.True(bad.Count == 0, TestDbs.Join(bad));
        }

        [DataFileFact(WFile)]
        public void KindHours_AndFallbacks()
        {
            WeatherTable w = W;
            Assert.True(w.TryGetKind("fog", out WeatherKindDef fog)); // hours [3, 10], fallback hazy
            Assert.True(fog.AllowedAt(5));
            Assert.False(fog.AllowedAt(14));
            Assert.Equal("fog", w.ActiveKindAt("fog", 5));
            Assert.Equal("hazy", w.ActiveKindAt("fog", 14));
            Assert.True(w.TryGetKind("thunderstorm", out WeatherKindDef storm)); // [13, 2] wraps past midnight
            Assert.True(storm.AllowedAt(23));
            Assert.True(storm.AllowedAt(1));
            Assert.False(storm.AllowedAt(8));
            Assert.Equal("clear", w.ActiveKindAt("clear", 3));
        }

        [DataFileFact(WFile)]
        public void PickWeather_IsDeterministic_AndOnlyGivesKindsOfTheRegion()
        {
            WeatherTable w = W;
            w.TryGetRegion("hastinapura", out RegionClimateDef c);
            RegionSeasonClimate sharad = c.Seasons["sharad"];
            var a = new SeededRandom(9);
            var b = new SeededRandom(9);
            string current = null;
            for (int i = 0; i < 500; i++)
            {
                double hour = (i * 2.5) % 24;
                string x = w.PickWeather("hastinapura", "sharad", hour, a, current);
                string y = w.PickWeather("hastinapura", "sharad", hour, b, current);
                Assert.Equal(x, y);
                Assert.True(w.TryGetKind(x, out WeatherKindDef k));
                Assert.True(k.AllowedAt(hour) || k.Fallback == null, x + " at " + hour);
                // Either a kind of the season or the fallback of one.
                bool fromSeason = sharad.Weather.WeightOf(x) > 0;
                bool isFallback = false;
                foreach (string id in sharad.Weather.Ids)
                    if (w.TryGetKind(id, out WeatherKindDef src) && src.Fallback == x) isFallback = true;
                Assert.True(fromSeason || isFallback, x);
                current = x;
            }
            Assert.Null(w.PickWeather("no_region", "sharad", 10, a));
            double next = w.NextChangeHours(a);
            Assert.InRange(next, w.ChangeMinHours, w.ChangeMaxHours);
        }

        [DataFileFact(WFile)]
        public void Temperature_IsLowestAtDawn_AndHighestAfterNoon()
        {
            WeatherTable w = W;
            w.TryGetRegion("hastinapura", out RegionClimateDef c);
            RegionSeasonClimate g = c.Seasons["grishma"];
            Assert.Equal(g.TempLowC, w.TempC("hastinapura", "grishma", 5), 6);
            Assert.Equal(g.TempHighC, w.TempC("hastinapura", "grishma", 14.5), 6);
            double noon = w.TempC("hastinapura", "grishma", 12);
            double night = w.TempC("hastinapura", "grishma", 23);
            Assert.InRange(noon, g.TempLowC, g.TempHighC);
            Assert.InRange(night, g.TempLowC, g.TempHighC);
            Assert.True(noon > night);
            w.TryGetKind("rain", out WeatherKindDef rain);
            Assert.Equal(w.TempC("hastinapura", "grishma", 12) + rain.TempShiftC, w.TempC("hastinapura", "grishma", 12, "rain"), 6);
        }
    }

    /// <summary>KingdomDb. The real kingdoms.json may not exist yet: those tests skip until it is added.</summary>
    public class KingdomDbTests
    {
        private const string KFile = "world/kingdoms.json";

        [DataFileFact(KFile)]
        public void RealFile_Loads_AndRegionsExist()
        {
            KingdomDb db = KingdomDb.LoadIfExists(TestPaths.Data);
            Assert.NotNull(db);
            Assert.True(db.Count > 0);
            var seen = new HashSet<string>();
            var bad = new List<string>();
            foreach (KingdomDef k in db.All)
            {
                Assert.True(seen.Add(k.Id), "duplicate kingdom " + k.Id);
                foreach (string r in k.Regions)
                    if (!TestDbs.Map.TryGetRegion(r, out _)) bad.Add(k.Id + " -> region " + r);
            }
            Assert.True(bad.Count == 0, TestDbs.Join(bad));
        }

        [DataFileFact(KFile)]
        public void RealFile_EachRegionHasAtMostOneKingdom()
        {
            KingdomDb db = KingdomDb.LoadIfExists(TestPaths.Data);
            var owner = new Dictionary<string, string>();
            var bad = new List<string>();
            foreach (KingdomDef k in db.All)
                foreach (string r in k.Regions)
                {
                    if (owner.TryGetValue(r, out string other) && other != k.Id) bad.Add(r + ": " + other + " and " + k.Id);
                    owner[r] = k.Id;
                }
            Assert.True(bad.Count == 0, "regions in two kingdoms: " + TestDbs.Join(bad));
        }

        [Fact]
        public void Format_ListAndObject()
        {
            var list = KingdomDb.FromJson(JObject.Parse(@"{ ""kingdoms"": [
                { ""id"": ""kuru"", ""name"": ""Kuru"", ""org"": ""kuru_court"", ""factions"": [""kuru"", ""kaurava""], ""regions"": [""hastinapura""], ""colours"": [""#aa2200""] },
                { ""id"": ""anga"", ""faction"": ""anga"" } ] }"));
            Assert.Equal(2, list.Count);
            Assert.Equal("kuru", list.OfRegion("hastinapura").Id);
            Assert.Equal("kuru", list.OfFaction("kaurava").Id);
            Assert.Equal("anga", list.OfFaction("anga").Id);
            Assert.Null(list.OfRegion("matsya"));
            Assert.NotNull(list.All[0].Colours);

            var obj = KingdomDb.FromJson(JObject.Parse(@"{ ""kingdoms"": { ""matsya"": { ""regions"": [""matsya""] } } }"));
            Assert.Equal("matsya", obj.OfRegion("matsya").Id);
            Assert.Throws<System.IO.InvalidDataException>(() => KingdomDb.FromJson(JObject.Parse("{}")));
        }
    }
}
