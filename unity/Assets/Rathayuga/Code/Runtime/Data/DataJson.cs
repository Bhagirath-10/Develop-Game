using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Data
{
    /// <summary>
    /// Small helpers to read fields from the game's JSON (JObject) in a safe way.
    /// A missing field or a field of the wrong type gives the default value; it never throws.
    /// Use Require... when a field MUST be there (it throws InvalidDataException with the file name).
    /// </summary>
    public static class DataJson
    {
        /// <summary>Text of a field, or the default when it is missing, null or not text.</summary>
        public static string Str(JToken o, string key, string def = null)
        {
            JToken t = o?[key];
            if (t == null || t.Type == JTokenType.Null) return def;
            return t.Type == JTokenType.String ? (string)t : def;
        }

        /// <summary>Whole number of a field (a number like 2.0 is also accepted).</summary>
        public static int Int(JToken o, string key, int def = 0)
        {
            JToken t = o?[key];
            return ToInt(t, def);
        }

        /// <summary>Whole number, or null when the field is missing or null.</summary>
        public static int? IntOrNull(JToken o, string key)
        {
            JToken t = o?[key];
            if (t == null || (t.Type != JTokenType.Integer && t.Type != JTokenType.Float)) return null;
            return ToInt(t, 0);
        }

        /// <summary>Number of a field.</summary>
        public static double Num(JToken o, string key, double def = 0)
        {
            JToken t = o?[key];
            return ToNum(t, def);
        }

        /// <summary>Number, or null when the field is missing or null (for example a price of null = "cannot buy").</summary>
        public static double? NumOrNull(JToken o, string key)
        {
            JToken t = o?[key];
            if (t == null || (t.Type != JTokenType.Integer && t.Type != JTokenType.Float)) return null;
            return ToNum(t, 0);
        }

        /// <summary>true / false of a field.</summary>
        public static bool Bool(JToken o, string key, bool def = false)
        {
            JToken t = o?[key];
            return t != null && t.Type == JTokenType.Boolean ? (bool)t : def;
        }

        /// <summary>A list of texts (missing field = empty list). Non-text entries are skipped.</summary>
        public static IReadOnlyList<string> StrList(JToken o, string key)
        {
            var list = new List<string>();
            if (o?[key] is JArray a)
            {
                foreach (JToken t in a)
                    if (t.Type == JTokenType.String) list.Add((string)t);
            }
            return list;
        }

        /// <summary>A list of whole numbers (missing field = empty list).</summary>
        public static IReadOnlyList<int> IntList(JToken o, string key)
        {
            var list = new List<int>();
            if (o?[key] is JArray a)
            {
                foreach (JToken t in a)
                    if (t.Type == JTokenType.Integer || t.Type == JTokenType.Float) list.Add(ToInt(t, 0));
            }
            return list;
        }

        /// <summary>A list of numbers (missing field = empty list).</summary>
        public static IReadOnlyList<double> NumList(JToken o, string key)
        {
            var list = new List<double>();
            if (o?[key] is JArray a)
            {
                foreach (JToken t in a)
                    if (t.Type == JTokenType.Integer || t.Type == JTokenType.Float) list.Add(ToNum(t, 0));
            }
            return list;
        }

        /// <summary>The object of a field, or null.</summary>
        public static JObject Obj(JToken o, string key) => o?[key] as JObject;

        /// <summary>The array of a field, or an empty array (never null).</summary>
        public static JArray Arr(JToken o, string key) => o?[key] as JArray ?? new JArray();

        /// <summary>
        /// A world position from a [x_km, y_km] pair (for example "pos_km": [9.0, 9.4]).
        /// False when the field is missing or not two numbers.
        /// </summary>
        public static bool TryPosKm(JToken o, string key, out WorldPos pos)
        {
            pos = default;
            if (!(o?[key] is JArray a) || a.Count < 2) return false;
            if (!IsNum(a[0]) || !IsNum(a[1])) return false;
            float z = a.Count >= 3 && IsNum(a[2]) ? (float)ToNum(a[2], 0) : 0f;
            pos = new WorldPos(ToNum(a[0], 0), ToNum(a[1], 0), z);
            return true;
        }

        /// <summary>A list of [x_km, y_km] points (rivers, roads).</summary>
        public static IReadOnlyList<WorldPos> PointList(JToken o, string key)
        {
            var list = new List<WorldPos>();
            if (o?[key] is JArray a)
            {
                foreach (JToken t in a)
                {
                    if (t is JArray p && p.Count >= 2 && IsNum(p[0]) && IsNum(p[1]))
                        list.Add(new WorldPos(ToNum(p[0], 0), ToNum(p[1], 0)));
                }
            }
            return list;
        }

        /// <summary>The text of a field that must be there.</summary>
        public static string RequireStr(JToken o, string key, string file)
        {
            string s = Str(o, key);
            if (string.IsNullOrEmpty(s))
                throw new InvalidDataException("game/" + file + ": an entry has no '" + key + "' text: " + Short(o));
            return s;
        }

        /// <summary>The array of a field that must be there.</summary>
        public static JArray RequireArr(JToken o, string key, string file)
        {
            if (o?[key] is JArray a) return a;
            throw new InvalidDataException("game/" + file + ": the list '" + key + "' is missing.");
        }

        /// <summary>
        /// Adds an entry to an id table. Throws InvalidDataException when the id is already there,
        /// because two entries with one id would make lookups ambiguous.
        /// </summary>
        public static void AddUnique<T>(Dictionary<string, T> table, string id, T value, string file)
        {
            if (table.ContainsKey(id))
                throw new InvalidDataException("game/" + file + ": the id '" + id + "' is used twice.");
            table.Add(id, value);
        }

        /// <summary>The first 120 characters of a JSON value, for error messages.</summary>
        public static string Short(JToken o)
        {
            string s = o?.ToString(Newtonsoft.Json.Formatting.None) ?? "null";
            return s.Length > 120 ? s.Substring(0, 120) + "..." : s;
        }

        private static bool IsNum(JToken t) => t != null && (t.Type == JTokenType.Integer || t.Type == JTokenType.Float);

        private static int ToInt(JToken t, int def)
        {
            if (t == null) return def;
            if (t.Type == JTokenType.Integer) return (int)(long)t;
            if (t.Type == JTokenType.Float) return (int)Math.Round((double)t);
            if (t.Type == JTokenType.String
                && int.TryParse((string)t, NumberStyles.Integer, CultureInfo.InvariantCulture, out int v)) return v;
            return def;
        }

        private static double ToNum(JToken t, double def)
        {
            if (t == null) return def;
            if (t.Type == JTokenType.Integer) return (long)t;
            if (t.Type == JTokenType.Float) return (double)t;
            return def;
        }
    }
}
