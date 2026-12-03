using System;
using System.IO;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Xunit;

namespace Rathayuga.Tests.Core
{
    /// <summary>GameData, SeededRandom and ServiceHub.</summary>
    public class CoreServicesTests
    {
        [Fact]
        public void TestPaths_FindTheRepository()
        {
            Assert.True(Directory.Exists(Path.Combine(TestPaths.RepoRoot, "game", "world")));
            Assert.True(File.Exists(TestPaths.InRepo("game", "world", "regions.json")));
        }

        [Fact]
        public void GameData_LoadsRealFiles_AndCaches()
        {
            GameData d = GameData.FromFolder(TestPaths.GameFolder);
            JObject regions = d.LoadObject("world/regions.json");
            Assert.Equal(1, (int)regions["map"]["tile_km"]);
            Assert.Same(regions, d.LoadObject("world/regions.json"));
            Assert.Same(regions, d.LoadObject("game/world/regions.json")); // "game/" prefix is allowed
            d.ClearCache();
            Assert.NotSame(regions, d.LoadObject("world/regions.json"));
        }

        [Fact]
        public void GameData_KeepsDateTextAsStrings()
        {
            JToken t = GameData.Parse("{\"saved\":\"2026-12-03T10:00:00Z\",\"n\":1.5}");
            Assert.Equal(JTokenType.String, t["saved"].Type);
            Assert.Equal("2026-12-03T10:00:00Z", (string)t["saved"]);
            Assert.Equal(JTokenType.Float, t["n"].Type);
        }

        [Fact]
        public void GameData_MissingFile_AndBadPaths()
        {
            GameData d = TestPaths.Data;
            Assert.False(d.Exists("world/no_such_file.json"));
            Assert.False(d.TryLoadObject("world/no_such_file.json", out _));
            Assert.Throws<FileNotFoundException>(() => d.Load("world/no_such_file.json"));
            Assert.Throws<ArgumentException>(() => d.Load("../README.md"));
            Assert.Throws<ArgumentException>(() => d.Load("/etc/passwd"));
            Assert.Throws<ArgumentException>(() => d.Load("world\\regions.json"));
        }

        [Fact]
        public void GameData_ListsMissionFiles()
        {
            var files = TestPaths.Data.ListJson("missions");
            Assert.NotEmpty(files);
            Assert.All(files, f => Assert.StartsWith("missions/", f));
            Assert.Contains("missions/ch01_school_of_arms.json", files);
            JObject m = TestPaths.Data.LoadObject(files[0]);
            Assert.NotNull(m["id"]);
        }

        [Fact]
        public void GameData_WithCustomReader_LikeUnity()
        {
            var d = new GameData(p => p == "ui/x.json" ? "{\"a\":1}" : null);
            Assert.Equal(1, (int)d.LoadObject("ui/x.json")["a"]);
            Assert.False(d.Exists("ui/y.json"));
            Assert.Throws<NotSupportedException>(() => d.ListJson("ui"));
            var bad = new GameData(p => "{oops");
            Assert.Throws<InvalidDataException>(() => bad.Load("ui/bad.json"));
        }

        [Fact]
        public void SeededRandom_SameSeedSameNumbers()
        {
            var a = new SeededRandom(42);
            var b = new SeededRandom(42);
            var c = new SeededRandom(43);
            bool differs = false;
            for (int i = 0; i < 100; i++)
            {
                int x = a.Range(0, 1000);
                Assert.Equal(x, b.Range(0, 1000));
                if (x != c.Range(0, 1000)) differs = true;
            }
            Assert.True(differs);
            Assert.Equal(42UL, a.Seed);
        }

        [Fact]
        public void SeededRandom_StaysInRange_AndIsFair()
        {
            var r = new SeededRandom(7);
            var counts = new int[6];
            for (int i = 0; i < 60000; i++)
            {
                int v = r.Range(0, 6);
                Assert.InRange(v, 0, 5);
                counts[v]++;
                double d = r.NextDouble();
                Assert.True(d >= 0 && d < 1);
            }
            foreach (int n in counts) Assert.InRange(n, 9400, 10600); // about 10,000 each
            Assert.False(r.Chance(0));
            Assert.True(r.Chance(1));
            Assert.Equal(-5, new SeededRandom(0).Range(-5, -4));
            Assert.Throws<ArgumentException>(() => r.Range(3, 3));
        }

        [Fact]
        public void SeededRandom_KnownFirstNumbers_DoNotChange()
        {
            // If this test fails, the generator changed and old saves / replays would differ.
            var r = new SeededRandom(1);
            ulong first = r.NextULong();
            var again = new SeededRandom(1);
            Assert.Equal(first, again.NextULong());
            Assert.Equal(ExpectedFirstForSeed1, first);
        }

        // Worked out once with a separate Python script of the same algorithm
        // (splitmix64 seed, xorshift64*). Do not change.
        private const ulong ExpectedFirstForSeed1 = 5424204624148110235UL;

        [Fact]
        public void ServiceHub_HoldsCoreServices_AndExtras()
        {
            var hub = new ServiceHub(seed: 5);
            Assert.NotNull(hub.Bus);
            Assert.Same(hub.Bus, hub.Clock.Bus);
            Assert.Same(hub.Bus, hub.Origin.Bus);
            Assert.Equal((8, 8), (hub.Origin.OriginXKm, hub.Origin.OriginYKm));
            Assert.Equal(5UL, hub.Random.Seed);

            Assert.False(hub.TryGet<SomeExtra>(out _));
            Assert.Throws<InvalidOperationException>(() => hub.Get<SomeExtra>());
            var extra = new SomeExtra();
            hub.Register(extra);
            Assert.Same(extra, hub.Get<SomeExtra>());
        }

        private sealed class SomeExtra { }
    }
}
