using System;
using System.Collections.Generic;
using System.IO;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace Rathayuga.Core
{
    /// <summary>
    /// Loads the game's JSON data files (the game/ folder: missions, world, items, ui, save ...).
    ///
    /// Paths are RELATIVE to game/ and always use "/", for example "world/regions.json" or
    /// "missions/ch01_school_of_arms.json".
    ///
    /// Where the text comes from is pluggable:
    /// - dotnet tests and tools: a folder on disk (FromFolder, or FindGameFolder to walk up).
    /// - Unity: the glue passes a reader that returns the TextAsset copied by DataImporter
    ///   (doc 14 B2 rule 1), and a lister for folders.
    ///
    /// Parsed files are cached. The JObject you get is SHARED: do not change it. Call
    /// DeepClone() on it first if you need to change something.
    /// </summary>
    public sealed class GameData
    {
        private readonly Func<string, string> _readText;
        private readonly Func<string, IReadOnlyList<string>> _listFiles;
        private readonly Dictionary<string, JToken> _cache = new Dictionary<string, JToken>(StringComparer.Ordinal);

        /// <summary>The game/ folder on disk, or null when the data does not come from disk (Unity).</summary>
        public string Folder { get; }

        /// <summary>
        /// Data from any source.
        /// readText: relative path -> file text, or null if there is no such file.
        /// listFiles: relative folder -> relative paths of the .json files in it (may be null).
        /// </summary>
        public GameData(Func<string, string> readText, Func<string, IReadOnlyList<string>> listFiles = null)
        {
            _readText = readText ?? throw new ArgumentNullException(nameof(readText));
            _listFiles = listFiles;
        }

        private GameData(string folder)
        {
            Folder = folder;
            _readText = rel =>
            {
                string full = Path.Combine(folder, rel.Replace('/', Path.DirectorySeparatorChar));
                return File.Exists(full) ? File.ReadAllText(full) : null;
            };
            _listFiles = relDir =>
            {
                string full = Path.Combine(folder, relDir.Replace('/', Path.DirectorySeparatorChar));
                var result = new List<string>();
                if (!Directory.Exists(full)) return result;
                string[] files = Directory.GetFiles(full, "*.json");
                Array.Sort(files, StringComparer.Ordinal);
                string prefix = relDir.TrimEnd('/');
                foreach (string f in files) result.Add((prefix.Length > 0 ? prefix + "/" : "") + Path.GetFileName(f));
                return result;
            };
        }

        /// <summary>Data from a game/ folder on disk.</summary>
        public static GameData FromFolder(string gameFolder)
        {
            if (!Directory.Exists(gameFolder)) throw new DirectoryNotFoundException("No game data folder: " + gameFolder);
            return new GameData(Path.GetFullPath(gameFolder));
        }

        /// <summary>
        /// Walks up from startDir until it finds a folder that holds "game/world" and returns that
        /// "game" folder, or null. Used by tests and tools that run inside the repository.
        /// </summary>
        public static string FindGameFolder(string startDir)
        {
            var dir = new DirectoryInfo(Path.GetFullPath(startDir));
            while (dir != null)
            {
                string game = Path.Combine(dir.FullName, "game");
                if (Directory.Exists(Path.Combine(game, "world"))) return game;
                dir = dir.Parent;
            }
            return null;
        }

        // ------------------------------------------------------------ reading

        /// <summary>The raw text of a file, or null if it is not there.</summary>
        public string ReadText(string relPath) => _readText(Check(relPath));

        /// <summary>True when the file is there.</summary>
        public bool Exists(string relPath)
        {
            relPath = Check(relPath);
            lock (_cache)
            {
                if (_cache.ContainsKey(relPath)) return true;
            }
            return _readText(relPath) != null;
        }

        /// <summary>Loads and parses a JSON file (cached). Throws FileNotFoundException if it is not there.</summary>
        public JToken Load(string relPath)
        {
            relPath = Check(relPath);
            lock (_cache)
            {
                if (_cache.TryGetValue(relPath, out JToken hit)) return hit;
            }
            string text = _readText(relPath);
            if (text == null) throw new FileNotFoundException("Game data file not found: game/" + relPath, relPath);
            JToken token;
            try
            {
                token = Parse(text);
            }
            catch (JsonException ex)
            {
                throw new InvalidDataException("Bad JSON in game/" + relPath + ": " + ex.Message, ex);
            }
            lock (_cache)
            {
                _cache[relPath] = token;
            }
            return token;
        }

        /// <summary>Loads a file whose top is a JSON object { ... }.</summary>
        public JObject LoadObject(string relPath)
        {
            JToken t = Load(relPath);
            if (t is JObject o) return o;
            throw new InvalidDataException("game/" + relPath + " is not a JSON object.");
        }

        /// <summary>Like LoadObject, but returns false (and null) if the file is not there.</summary>
        public bool TryLoadObject(string relPath, out JObject obj)
        {
            obj = null;
            if (!Exists(relPath)) return false;
            obj = LoadObject(relPath);
            return true;
        }

        /// <summary>
        /// The .json files in a folder, as relative paths sorted by name, for example
        /// ListJson("missions") -> "missions/ch01_school_of_arms.json", ...
        /// </summary>
        public IReadOnlyList<string> ListJson(string relDir)
        {
            if (_listFiles == null) throw new NotSupportedException("This GameData source cannot list folders.");
            return _listFiles(Check(relDir));
        }

        /// <summary>Forgets every parsed file (after the data was imported again).</summary>
        public void ClearCache()
        {
            lock (_cache) _cache.Clear();
        }

        // ------------------------------------------------------------ helpers

        /// <summary>
        /// Parses JSON text the way the game wants it: dates stay strings (Newtonsoft would turn
        /// "2026-12-03" into a DateTime otherwise) and numbers with a point stay double.
        /// </summary>
        public static JToken Parse(string text)
        {
            using (var reader = new JsonTextReader(new StringReader(text)))
            {
                reader.DateParseHandling = DateParseHandling.None;
                reader.FloatParseHandling = FloatParseHandling.Double;
                JToken token = JToken.ReadFrom(reader);
                // Only whitespace or comments may follow the value.
                while (reader.Read())
                {
                    if (reader.TokenType != JsonToken.Comment)
                        throw new JsonReaderException("Extra text after the JSON value.");
                }
                return token;
            }
        }

        // Paths are "a/b.json" inside game/. No leading "/", no "\" and no "..".
        private static string Check(string relPath)
        {
            if (relPath == null) throw new ArgumentNullException(nameof(relPath));
            string p = relPath.Trim();
            if (p.StartsWith("game/", StringComparison.Ordinal)) p = p.Substring(5);
            if (p.StartsWith("/", StringComparison.Ordinal) || p.Contains("\\") || p.Contains(":")
                || p == ".." || p.StartsWith("../", StringComparison.Ordinal) || p.Contains("/../") || p.EndsWith("/..", StringComparison.Ordinal))
                throw new ArgumentException("Game data paths are relative to game/ and use '/': " + relPath, nameof(relPath));
            return p;
        }
    }
}
