using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Data;

namespace Rathayuga.World
{
    /// <summary>One kingdom: joins the standing org, the roster factions, the colours and the map regions (doc 07 decision 5).</summary>
    public sealed class KingdomDef
    {
        public string Id;
        public string Name;
        /// <summary>Standing org id of the mission schema, or null.</summary>
        public string Org;
        /// <summary>Roster faction ids that belong to this kingdom ("kuru", "anga" ...).</summary>
        public IReadOnlyList<string> Factions = Array.Empty<string>();
        /// <summary>regions.json region ids the kingdom rules (may be empty for kingdoms off the map).</summary>
        public IReadOnlyList<string> Regions = Array.Empty<string>();
        /// <summary>Colours as written in the file (a list of "#rrggbb" or an object). May be null.</summary>
        public JToken Colours;
        public JObject Raw;
        public override string ToString() => Id;
    }

    /// <summary>
    /// Read-only kingdom list of game/world/kingdoms.json (if the file exists).
    /// The format is not fixed yet, so it accepts { "kingdoms": [ {id, ...} ] } or { "kingdoms": { "id": {...} } }.
    /// Field names read: id, name, org, factions (or faction), regions, colours (or colors).
    /// </summary>
    public sealed class KingdomDb
    {
        public const string File = "world/kingdoms.json";

        private readonly Dictionary<string, KingdomDef> _byId = new Dictionary<string, KingdomDef>(StringComparer.Ordinal);
        private readonly List<KingdomDef> _list = new List<KingdomDef>();

        public IReadOnlyList<KingdomDef> All => _list;
        public int Count => _list.Count;

        public static bool FileExists(GameData data) => data.Exists(File);

        /// <summary>The list, or null when kingdoms.json is not there yet.</summary>
        public static KingdomDb LoadIfExists(GameData data) => FileExists(data) ? FromJson(data.LoadObject(File)) : null;

        public static KingdomDb FromJson(JObject root)
        {
            var db = new KingdomDb();
            JToken list = root["kingdoms"];
            if (list is JArray arr)
            {
                foreach (JToken t in arr)
                    if (t is JObject o) db.Add(DataJson.RequireStr(o, "id", File), o);
            }
            else if (list is JObject obj)
            {
                foreach (JProperty p in obj.Properties())
                    if (p.Value is JObject o) db.Add(p.Name, o);
            }
            else
            {
                throw new System.IO.InvalidDataException("game/" + File + ": no 'kingdoms' list or object.");
            }
            return db;
        }

        private void Add(string id, JObject o)
        {
            IReadOnlyList<string> factions = DataJson.StrList(o, "factions");
            if (factions.Count == 0 && DataJson.Str(o, "faction") != null) factions = new[] { DataJson.Str(o, "faction") };
            var k = new KingdomDef
            {
                Id = id,
                Name = DataJson.Str(o, "name", id),
                Org = DataJson.Str(o, "org"),
                Factions = factions,
                Regions = DataJson.StrList(o, "regions"),
                Colours = o["colours"] ?? o["colors"],
                Raw = o,
            };
            DataJson.AddUnique(_byId, id, k, File);
            _list.Add(k);
        }

        public bool TryGet(string id, out KingdomDef k)
        {
            k = null;
            return id != null && _byId.TryGetValue(id, out k);
        }

        /// <summary>The kingdom that rules a regions.json region, or null.</summary>
        public KingdomDef OfRegion(string regionId)
        {
            foreach (KingdomDef k in _list)
                foreach (string r in k.Regions)
                    if (r == regionId) return k;
            return null;
        }

        /// <summary>The kingdom of a roster faction (or a kingdom with that very id), or null.</summary>
        public KingdomDef OfFaction(string faction)
        {
            if (faction == null) return null;
            foreach (KingdomDef k in _list)
                foreach (string f in k.Factions)
                    if (f == faction) return k;
            return TryGet(faction, out KingdomDef same) ? same : null;
        }
    }
}
