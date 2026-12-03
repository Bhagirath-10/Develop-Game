using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Tests.Data;
using Rathayuga.World;
using Xunit;
using Xunit.Abstractions;

namespace Rathayuga.Tests.World
{
    /// <summary>
    /// LocationDb. The real game/world/locations.json may not exist yet: those tests SKIP with a
    /// message until it is added. The format tests use small JSON written here.
    /// </summary>
    public class LocationDbTests
    {
        private const string LocFile = "world/locations.json";
        private readonly ITestOutputHelper _out;
        public LocationDbTests(ITestOutputHelper output) { _out = output; }

        // ------------------------------------------------------------ the real file

        [DataFileFact(LocFile)]
        public void RealFile_Loads_AndEveryEntryResolves()
        {
            LocationDb db = LocationDb.LoadOrEmpty(TestPaths.Data, TestDbs.Map);
            Assert.True(db.FromFile);
            Assert.True(db.Problems.Count == 0, "locations that do not resolve: " + string.Join("; ", db.Problems));
            Assert.True(db.Count > 0);
            var seen = new HashSet<string>();
            foreach (LocationDef d in db.All)
            {
                Assert.True(seen.Add(d.Id), "duplicate " + d.Id);
                Assert.StartsWith("loc_", d.Id);
                // Every place must be on a tile of the map.
                Assert.True(TestDbs.Map.TileAt(d.Pos) != null, d.Id + " at " + d.Pos + " is not on any tile");
            }
        }

        [DataFileFact(LocFile)]
        public void RealFile_HasTheFirstPlayableSchoolLocations()
        {
            LocationDb db = LocationDb.LoadOrEmpty(TestPaths.Data, TestDbs.Map);
            Assert.True(TestDbs.Map.TryGetPlace("school_of_arms", out PlaceDef school));
            foreach (string id in new[] { "loc_school_armoury", "loc_school_range", "loc_school_tree_target", "loc_hastinapura_school" })
            {
                Assert.True(db.TryResolve(id, out WorldPos p), id + " is missing (doc 14 C2)");
                // Within 500 m of the school of arms POI.
                Assert.True(p.FlatDistanceM(school.Pos) < 500, id + " is " + p.FlatDistanceM(school.Pos) + " m from the school");
            }
        }

        [DataFileFact(LocFile)]
        public void RealFile_CoversEveryLocationOfTheMissions()
        {
            LocationDb db = LocationDb.LoadOrEmpty(TestPaths.Data, TestDbs.Map);
            var used = new Dictionary<string, string>();
            foreach ((string file, JObject json) in TestDbs.Missions()) Collect(json, file, used);
            var missing = new List<string>();
            foreach (KeyValuePair<string, string> kv in used)
                if (!db.TryResolve(kv.Key, out _)) missing.Add(kv.Key + " (" + kv.Value + ")");
            _out.WriteLine(used.Count + " loc_ ids used by missions, " + missing.Count + " not in locations.json");
            Assert.True(missing.Count == 0, "mission locations missing in locations.json: " + TestDbs.Join(missing));
        }

        private static void Collect(JToken t, string file, Dictionary<string, string> used)
        {
            if (t is JValue v && v.Type == JTokenType.String)
            {
                string s = (string)v;
                if (s.StartsWith("loc_", StringComparison.Ordinal) && !used.ContainsKey(s)) used[s] = file;
                return;
            }
            foreach (JToken c in t.Children()) Collect(c is JProperty p ? p.Value : c, file, used);
        }

        [Fact]
        public void MissingFile_GivesAnEmptyTable_ThatStillFindsPlaces()
        {
            // Works whether or not the real file exists: an Empty table only knows the map.
            LocationDb empty = LocationDb.Empty(TestDbs.Map);
            Assert.False(empty.FromFile);
            Assert.Equal(0, empty.Count);
            Assert.True(empty.TryResolve("school_of_arms", out WorldPos p));
            Assert.Equal(new WorldPos(8.7, 9.3), p);
            Assert.False(empty.TryResolve("loc_school_range", out _));
            Assert.Equal("t_08_09", empty.TileIdOf("school_of_arms"));
            Assert.Null(empty.TileIdOf("nowhere"));
            if (!LocationDb.FileExists(TestPaths.Data))
                _out.WriteLine("game/world/locations.json does not exist yet; the real-file tests are skipped.");
        }

        // ------------------------------------------------------------ format (small JSON)

        [Fact]
        public void ListFormat_AnchorPlusOffset()
        {
            var root = JObject.Parse(@"{ ""locations"": [
                { ""id"": ""loc_school_range"", ""at"": ""school_of_arms"", ""offset_m"": [ 20, -10 ], ""radius_m"": 25 },
                { ""id"": ""loc_range_target"", ""anchor"": ""loc_school_range"", ""offset_m"": [ 0, 15, 2 ] },
                { ""id"": ""loc_free"", ""pos_km"": [ 8.5, 9.5 ], ""z_m"": 4.5 },
                { ""id"": ""loc_city_gate"", ""settlement"": ""hastinapura"", ""offset_m"": { ""east"": -600, ""north"": 0 } }
            ] }");
            LocationDb db = LocationDb.FromJson(root, TestDbs.Map);
            Assert.Empty(db.Problems);
            Assert.Equal(4, db.Count);

            Assert.True(db.TryGet("loc_school_range", out LocationDef range));
            Assert.Equal("school_of_arms", range.AnchorId);
            Assert.Equal(8.72, range.Pos.XKm, 9);
            Assert.Equal(9.29, range.Pos.YKm, 9);
            Assert.Equal(25, range.RadiusM);

            Assert.True(db.TryResolve("loc_range_target", out WorldPos target));
            Assert.Equal(8.72, target.XKm, 9);
            Assert.Equal(9.305, target.YKm, 9);
            Assert.Equal(2f, target.ZM);

            Assert.True(db.TryResolve("loc_free", out WorldPos free));
            Assert.Equal(new WorldPos(8.5, 9.5, 4.5f), free);

            Assert.True(db.TryResolve("loc_city_gate", out WorldPos gate));
            Assert.Equal(8.4, gate.XKm, 9);
            Assert.Equal("t_08_09", db.TileIdOf("loc_school_range"));
        }

        [Fact]
        public void ObjectFormat_Works()
        {
            var root = JObject.Parse(@"{ ""locations"": { ""loc_a"": { ""poi"": ""raja_nivesana"" } } }");
            LocationDb db = LocationDb.FromJson(root, TestDbs.Map);
            Assert.True(db.TryResolve("loc_a", out WorldPos p));
            Assert.Equal(new WorldPos(9.0, 9.6), p);
        }

        [Fact]
        public void BadEntries_AreListedInProblems_NotThrown()
        {
            var root = JObject.Parse(@"{ ""locations"": [
                { ""id"": ""loc_unknown"", ""at"": ""no_such_place"" },
                { ""id"": ""loc_noanchor"", ""offset_m"": [ 1, 1 ] },
                { ""id"": ""loc_loop_a"", ""at"": ""loc_loop_b"" },
                { ""id"": ""loc_loop_b"", ""at"": ""loc_loop_a"" },
                { ""id"": ""loc_ok"", ""at"": ""school_of_arms"" }
            ] }");
            LocationDb db = LocationDb.FromJson(root, TestDbs.Map);
            Assert.Equal(1, db.Count);
            Assert.True(db.Contains("loc_ok"));
            Assert.Contains(db.Problems, p => p.StartsWith("loc_unknown"));
            Assert.Contains(db.Problems, p => p.StartsWith("loc_noanchor"));
            Assert.Contains(db.Problems, p => p.Contains("loop"));
        }

        [Fact]
        public void DuplicateIds_Throw()
        {
            var root = JObject.Parse(@"{ ""locations"": [ { ""id"": ""loc_a"", ""at"": ""arena"" }, { ""id"": ""loc_a"", ""at"": ""arena"" } ] }");
            Assert.Throws<System.IO.InvalidDataException>(() => LocationDb.FromJson(root, TestDbs.Map));
        }
    }
}
