using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Data
{
    /// <summary>A named character of the epic or a hero (roster.json "characters").</summary>
    public sealed class CharacterDef
    {
        public string Id;
        public string Name;
        /// <summary>Roster faction ("kuru", "pandava", "anga" ...).</summary>
        public string Faction;
        public IReadOnlyList<string> Roles = Array.Empty<string>();
        /// <summary>Chapters (1..18) in which the character is in the story.</summary>
        public IReadOnlyList<int> Chapters = Array.Empty<int>();
        /// <summary>True for the three heroes (p_sainik, p_bhanu, p_vasanti).</summary>
        public bool Playable;
        public int Priority;
        public string Sex;
        public int Age;
        public string Build;
        public int HeightCm;
        public string Style;
        public IReadOnlyList<string> Props = Array.Empty<string>();
        public JObject Raw;

        public bool InChapter(int chapter)
        {
            foreach (int c in Chapters) if (c == chapter) return true;
            return false;
        }

        public override string ToString() => Id;
    }

    /// <summary>A kind of ordinary person of the living world (roster.json "ambient": a_farmer, s_palace_guard ...).</summary>
    public sealed class AmbientDef
    {
        public string Id;
        public string Name;
        public string Group;
        /// <summary>"male", "female" or "any".</summary>
        public string Sex;
        public IReadOnlyList<string> Ages = Array.Empty<string>();
        /// <summary>Roster regions (kingdom colour ids like "kuru", "villages", "river").</summary>
        public IReadOnlyList<string> Regions = Array.Empty<string>();
        /// <summary>How many different looks the character builder makes.</summary>
        public int Variants;
        public string Style;
        public IReadOnlyList<string> Props = Array.Empty<string>();
        /// <summary>Scenario ids this person can play (PLOUGH_FIELD ...; see population.json "scenarios").</summary>
        public IReadOnlyList<string> Scenarios = Array.Empty<string>();
        public IReadOnlyList<string> Jobs = Array.Empty<string>();
        public int FromChapter = 1;
        public int Priority;
        public JObject Raw;
        public override string ToString() => Id;
    }

    /// <summary>An animal kind (roster.json "animals").</summary>
    public sealed class AnimalDef
    {
        public string Id;
        public string Name;
        /// <summary>"domestic", "wild", "bird" ...</summary>
        public string Kind;
        public IReadOnlyList<string> Roles = Array.Empty<string>();
        public IReadOnlyList<string> Regions = Array.Empty<string>();
        public int Variants;
        /// <summary>"quadruped", "bird", "snake" ...</summary>
        public string Rig;
        public int Priority;
        public JObject Raw;
        public override string ToString() => Id;
    }

    /// <summary>
    /// Read-only database of game/characters/roster.json: named characters, ambient people and animals.
    /// Ids are unique over all three lists.
    /// </summary>
    public sealed class Roster
    {
        public const string File = "characters/roster.json";

        /// <summary>Mission NPC ids are "npc_" + roster id (doc 07 decision 5).</summary>
        public const string NpcPrefix = "npc_";
        /// <summary>One-mission extras are "npc_x_" + a name; they spawn from an ambient type.</summary>
        public const string ExtraPrefix = "npc_x_";

        private readonly Dictionary<string, CharacterDef> _chars = new Dictionary<string, CharacterDef>(StringComparer.Ordinal);
        private readonly Dictionary<string, AmbientDef> _ambient = new Dictionary<string, AmbientDef>(StringComparer.Ordinal);
        private readonly Dictionary<string, AnimalDef> _animals = new Dictionary<string, AnimalDef>(StringComparer.Ordinal);
        private readonly List<CharacterDef> _charList = new List<CharacterDef>();
        private readonly List<AmbientDef> _ambList = new List<AmbientDef>();
        private readonly List<AnimalDef> _animalList = new List<AnimalDef>();

        public IReadOnlyList<CharacterDef> Characters => _charList;
        public IReadOnlyList<AmbientDef> Ambient => _ambList;
        public IReadOnlyList<AnimalDef> Animals => _animalList;

        public static Roster Load(GameData data) => FromJson(data.LoadObject(File));

        public static Roster FromJson(JObject root)
        {
            var r = new Roster();
            // One table of every id, so an id cannot be a character AND an ambient type.
            var all = new Dictionary<string, bool>(StringComparer.Ordinal);

            foreach (JToken t in DataJson.RequireArr(root, "characters", File))
            {
                if (!(t is JObject o)) continue;
                var c = new CharacterDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Name = DataJson.Str(o, "name", ""),
                    Faction = DataJson.Str(o, "faction"),
                    Roles = DataJson.StrList(o, "roles"),
                    Chapters = DataJson.IntList(o, "chapters"),
                    Playable = DataJson.Bool(o, "playable"),
                    Priority = DataJson.Int(o, "priority"),
                    Sex = DataJson.Str(o, "sex"),
                    Age = DataJson.Int(o, "age"),
                    Build = DataJson.Str(o, "build"),
                    HeightCm = DataJson.Int(o, "height_cm"),
                    Style = DataJson.Str(o, "style"),
                    Props = DataJson.StrList(o, "props"),
                    Raw = o,
                };
                DataJson.AddUnique(all, c.Id, true, File);
                r._chars.Add(c.Id, c);
                r._charList.Add(c);
            }

            foreach (JToken t in DataJson.RequireArr(root, "ambient", File))
            {
                if (!(t is JObject o)) continue;
                var a = new AmbientDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Name = DataJson.Str(o, "name", ""),
                    Group = DataJson.Str(o, "group"),
                    Sex = DataJson.Str(o, "sex"),
                    Ages = DataJson.StrList(o, "ages"),
                    Regions = DataJson.StrList(o, "regions"),
                    Variants = DataJson.Int(o, "variants", 1),
                    Style = DataJson.Str(o, "style"),
                    Props = DataJson.StrList(o, "props"),
                    Scenarios = DataJson.StrList(o, "scenarios"),
                    Jobs = DataJson.StrList(o, "jobs"),
                    FromChapter = DataJson.Int(o, "from_chapter", 1),
                    Priority = DataJson.Int(o, "priority"),
                    Raw = o,
                };
                DataJson.AddUnique(all, a.Id, true, File);
                r._ambient.Add(a.Id, a);
                r._ambList.Add(a);
            }

            foreach (JToken t in DataJson.Arr(root, "animals"))
            {
                if (!(t is JObject o)) continue;
                var a = new AnimalDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Name = DataJson.Str(o, "name", ""),
                    Kind = DataJson.Str(o, "kind"),
                    Roles = DataJson.StrList(o, "roles"),
                    Regions = DataJson.StrList(o, "regions"),
                    Variants = DataJson.Int(o, "variants", 1),
                    Rig = DataJson.Str(o, "rig"),
                    Priority = DataJson.Int(o, "priority"),
                    Raw = o,
                };
                DataJson.AddUnique(all, a.Id, true, File);
                r._animals.Add(a.Id, a);
                r._animalList.Add(a);
            }
            return r;
        }

        public bool TryGetCharacter(string id, out CharacterDef c)
        {
            c = null;
            return id != null && _chars.TryGetValue(id, out c);
        }

        public bool TryGetAmbient(string id, out AmbientDef a)
        {
            a = null;
            return id != null && _ambient.TryGetValue(id, out a);
        }

        public bool TryGetAnimal(string id, out AnimalDef a)
        {
            a = null;
            return id != null && _animals.TryGetValue(id, out a);
        }

        public bool IsCharacter(string id) => id != null && _chars.ContainsKey(id);
        public bool IsAmbient(string id) => id != null && _ambient.ContainsKey(id);
        public bool IsAnimal(string id) => id != null && _animals.ContainsKey(id);

        /// <summary>True for any id of the three lists.</summary>
        public bool Contains(string id) => IsCharacter(id) || IsAmbient(id) || IsAnimal(id);

        /// <summary>The playable heroes (playable = true), in file order.</summary>
        public List<CharacterDef> Heroes()
        {
            var list = new List<CharacterDef>();
            foreach (CharacterDef c in _charList)
                if (c.Playable) list.Add(c);
            return list;
        }

        /// <summary>Named characters of one chapter, in file order.</summary>
        public List<CharacterDef> InChapter(int chapter)
        {
            var list = new List<CharacterDef>();
            foreach (CharacterDef c in _charList)
                if (c.InChapter(chapter)) list.Add(c);
            return list;
        }

        /// <summary>
        /// Turns a mission NPC id into a roster id: "npc_drona" -> "drona". Extras ("npc_x_...")
        /// and ids without the "npc_" prefix give null.
        /// </summary>
        public static string RosterIdOfNpc(string npcId)
        {
            if (npcId == null || !npcId.StartsWith(NpcPrefix, StringComparison.Ordinal)) return null;
            if (npcId.StartsWith(ExtraPrefix, StringComparison.Ordinal)) return null;
            return npcId.Substring(NpcPrefix.Length);
        }

        /// <summary>True when a mission npc id is valid: an extra "npc_x_..." or "npc_" + a character id.</summary>
        public bool IsValidNpcId(string npcId)
        {
            if (npcId == null) return false;
            if (npcId.StartsWith(ExtraPrefix, StringComparison.Ordinal)) return npcId.Length > ExtraPrefix.Length;
            string id = RosterIdOfNpc(npcId);
            return id != null && IsCharacter(id);
        }
    }
}
