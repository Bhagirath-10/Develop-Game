using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Data;
using Rathayuga.World;

namespace Rathayuga.Tests.Data
{
    /// <summary>The real game databases, loaded once for all Data and World tests.</summary>
    public static class TestDbs
    {
        private static readonly Lazy<ItemDb> _items = new Lazy<ItemDb>(() => ItemDb.Load(TestPaths.Data));
        private static readonly Lazy<MountDb> _mounts = new Lazy<MountDb>(() => MountDb.Load(TestPaths.Data));
        private static readonly Lazy<Roster> _roster = new Lazy<Roster>(() => Roster.Load(TestPaths.Data));
        private static readonly Lazy<WorldMap> _map = new Lazy<WorldMap>(() => WorldMap.Load(TestPaths.Data));
        private static readonly Lazy<Population> _pop = new Lazy<Population>(() => Population.Load(TestPaths.Data));

        public static ItemDb Items => _items.Value;
        public static MountDb Mounts => _mounts.Value;
        public static Roster Roster => _roster.Value;
        public static WorldMap Map => _map.Value;
        public static Population Population => _pop.Value;

        /// <summary>Every mission file as (file name, JSON object).</summary>
        public static IEnumerable<(string file, JObject json)> Missions()
        {
            foreach (string f in TestPaths.Data.ListJson("missions"))
                yield return (f, TestPaths.Data.LoadObject(f));
        }

        /// <summary>Lines like "a, b, c" for assertion messages (at most 40 entries).</summary>
        public static string Join(IEnumerable<string> items)
        {
            var list = new List<string>(items);
            list.Sort(StringComparer.Ordinal);
            if (list.Count > 40) return string.Join(", ", list.GetRange(0, 40)) + " ... (" + list.Count + " in all)";
            return string.Join(", ", list);
        }
    }
}
