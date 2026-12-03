using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace Rathayuga.Save
{
    /// <summary>
    /// The "canonical" JSON of the save (doc 11 C11.5, save.schema.json "checksum"):
    /// keys sorted, separators "," and ":", no spaces, UTF-8, no ASCII escaping.
    ///
    /// It writes exactly what Python writes with
    ///   json.dumps(obj, sort_keys=True, separators=(',', ':'), ensure_ascii=False)
    /// so the checksum made here is the same as the one made by tests/test_save.py:
    /// - keys sorted by Unicode code point,
    /// - whole numbers as they are ("212"), other numbers like Python's repr ("212.0", "0.1", "1e-05"),
    /// - strings escape only '"', '\', and control characters below 32.
    ///
    /// Numbers never depend on the computer's language settings (invariant culture).
    /// </summary>
    public static class CanonicalJson
    {
        private static readonly UTF8Encoding Utf8NoBom = new UTF8Encoding(false);

        /// <summary>The canonical JSON text of a token.</summary>
        public static string Write(JToken token)
        {
            var sb = new StringBuilder(1024);
            WriteTo(sb, token);
            return sb.ToString();
        }

        /// <summary>The canonical JSON as UTF-8 bytes (no byte order mark).</summary>
        public static byte[] ToUtf8(JToken token) => Utf8NoBom.GetBytes(Write(token));

        /// <summary>SHA-256 of the canonical JSON, as 64 lower-case hex letters.</summary>
        public static string Sha256Hex(JToken token)
        {
            byte[] hash;
            using (SHA256 sha = SHA256.Create()) hash = sha.ComputeHash(ToUtf8(token));
            var sb = new StringBuilder(64);
            foreach (byte b in hash) sb.Append(b.ToString("x2", CultureInfo.InvariantCulture));
            return sb.ToString();
        }

        /// <summary>
        /// Parses JSON text the way the save needs it: dates stay strings, numbers with a dot or an
        /// exponent become double (like Python), whole numbers become long (or BigInteger).
        /// </summary>
        public static JToken Parse(string text)
        {
            using (var reader = new JsonTextReader(new StringReader(text)))
            {
                ConfigureReader(reader);
                JToken token = JToken.ReadFrom(reader);
                // Only white space may follow the value.
                while (reader.Read())
                {
                    if (reader.TokenType != JsonToken.Comment)
                        throw new JsonReaderException("Extra text after the JSON value.");
                }
                return token;
            }
        }

        /// <summary>Settings every save reader uses (also the streamed header reader).</summary>
        public static void ConfigureReader(JsonTextReader reader)
        {
            reader.DateParseHandling = DateParseHandling.None;
            reader.FloatParseHandling = FloatParseHandling.Double;
            reader.MaxDepth = 128;
        }

        /// <summary>Appends the canonical JSON of a token to a StringBuilder.</summary>
        public static void WriteTo(StringBuilder sb, JToken token)
        {
            if (token == null) { sb.Append("null"); return; }
            switch (token.Type)
            {
                case JTokenType.Object:
                    WriteObject(sb, (JObject)token);
                    return;
                case JTokenType.Array:
                    sb.Append('[');
                    bool first = true;
                    foreach (JToken item in (JArray)token)
                    {
                        if (!first) sb.Append(',');
                        first = false;
                        WriteTo(sb, item);
                    }
                    sb.Append(']');
                    return;
                case JTokenType.Property:
                    throw new ArgumentException("A JProperty is not a JSON value.");
                default:
                    WriteValue(sb, (JValue)token);
                    return;
            }
        }

        private static void WriteObject(StringBuilder sb, JObject obj)
        {
            var names = new List<string>(obj.Count);
            foreach (JProperty p in obj.Properties()) names.Add(p.Name);
            names.Sort(CodePointComparer.Instance);
            sb.Append('{');
            for (int i = 0; i < names.Count; i++)
            {
                if (i > 0) sb.Append(',');
                WriteString(sb, names[i]);
                sb.Append(':');
                WriteTo(sb, obj[names[i]]);
            }
            sb.Append('}');
        }

        private static void WriteValue(StringBuilder sb, JValue v)
        {
            object o = v.Value;
            switch (v.Type)
            {
                case JTokenType.Null:
                case JTokenType.Undefined:
                    sb.Append("null");
                    return;
                case JTokenType.Boolean:
                    sb.Append((bool)o ? "true" : "false");
                    return;
                case JTokenType.Integer:
                    // long, int, ulong or BigInteger: all print plain digits in the invariant culture.
                    sb.Append(Convert.ToString(o, CultureInfo.InvariantCulture));
                    return;
                case JTokenType.Float:
                    sb.Append(FormatFloat(o));
                    return;
                case JTokenType.String:
                    WriteString(sb, (string)o);
                    return;
                case JTokenType.Date:
                    // A system wrote a DateTime. After a reload it is a plain string, so write the same string now.
                    if (o is DateTimeOffset dto) WriteString(sb, dto.ToString("o", CultureInfo.InvariantCulture));
                    else WriteString(sb, ((DateTime)o).ToString("o", CultureInfo.InvariantCulture));
                    return;
                case JTokenType.Bytes:
                    WriteString(sb, Convert.ToBase64String((byte[])o));
                    return;
                case JTokenType.Guid:
                case JTokenType.Uri:
                case JTokenType.TimeSpan:
                    WriteString(sb, Convert.ToString(o, CultureInfo.InvariantCulture));
                    return;
                default:
                    throw new ArgumentException("This JSON token cannot be saved: " + v.Type);
            }
        }

        // ------------------------------------------------------------ numbers

        /// <summary>A float value (double, float or decimal) written like Python's repr(float).</summary>
        public static string FormatFloat(object value)
        {
            switch (value)
            {
                case double d: return FormatDouble(d);
                case float f:
                    // Use the shortest text of the float, so 0.1f is saved as "0.1" (and reads back the same).
                    return FormatDouble(double.Parse(ShortestFloat(f), NumberStyles.Float, CultureInfo.InvariantCulture));
                case decimal m:
                    return FormatDouble(double.Parse(m.ToString(CultureInfo.InvariantCulture), NumberStyles.Float, CultureInfo.InvariantCulture));
                default:
                    return FormatDouble(Convert.ToDouble(value, CultureInfo.InvariantCulture));
            }
        }

        /// <summary>
        /// A double written like Python's repr(): the shortest digits that read back to the same number;
        /// plain form ("212.0", "0.0001") when the exponent is from -4 to 15, else "1e-05" / "1.5e+16".
        /// NaN and infinity are not JSON and are refused.
        /// </summary>
        public static string FormatDouble(double d)
        {
            if (double.IsNaN(d) || double.IsInfinity(d))
                throw new ArgumentException("NaN and infinity cannot be written to a save.");
            if (d == 0.0) return BitConverter.DoubleToInt64Bits(d) < 0 ? "-0.0" : "0.0";

            ShortestDigits(d, out bool negative, out string digits, out int exp);
            var sb = new StringBuilder(32);
            if (negative) sb.Append('-');

            if (exp >= -4 && exp < 16)
            {
                if (exp >= 0)
                {
                    // Digits before the dot, padded with zeros if needed.
                    if (digits.Length <= exp + 1)
                    {
                        sb.Append(digits).Append('0', exp + 1 - digits.Length).Append(".0");
                    }
                    else
                    {
                        sb.Append(digits, 0, exp + 1).Append('.').Append(digits, exp + 1, digits.Length - exp - 1);
                    }
                }
                else
                {
                    sb.Append("0.").Append('0', -exp - 1).Append(digits);
                }
            }
            else
            {
                sb.Append(digits[0]);
                if (digits.Length > 1) sb.Append('.').Append(digits, 1, digits.Length - 1);
                sb.Append('e').Append(exp < 0 ? '-' : '+');
                int a = Math.Abs(exp);
                if (a < 10) sb.Append('0');
                sb.Append(a.ToString(CultureInfo.InvariantCulture));
            }
            return sb.ToString();
        }

        /// <summary>
        /// The shortest decimal digits that read back to d, and the power of ten of the first digit
        /// (d = digits[0].digits[1..] x 10^exp). Tries 1, 2 ... 17 digits; each try is correctly rounded.
        /// </summary>
        private static void ShortestDigits(double d, out bool negative, out string digits, out int exp)
        {
            negative = d < 0;
            double a = Math.Abs(d);
            for (int p = 1; p <= 17; p++)
            {
                string s = a.ToString("E" + (p - 1).ToString(CultureInfo.InvariantCulture), CultureInfo.InvariantCulture);
                if (p < 17 && double.Parse(s, NumberStyles.Float, CultureInfo.InvariantCulture) != a) continue;
                SplitE(s, out digits, out exp);
                return;
            }
            throw new InvalidOperationException("unreachable");
        }

        // "1.2340E+005" -> digits "1234", exp 5 (trailing zeros removed).
        private static void SplitE(string s, out string digits, out int exp)
        {
            int e = s.IndexOfAny(new[] { 'E', 'e' });
            string mant = s.Substring(0, e).Replace(".", "");
            exp = int.Parse(s.Substring(e + 1), NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture);
            digits = mant.TrimEnd('0');
            if (digits.Length == 0) digits = "0";
        }

        private static string ShortestFloat(float f)
        {
            if (float.IsNaN(f) || float.IsInfinity(f))
                throw new ArgumentException("NaN and infinity cannot be written to a save.");
            for (int p = 1; p <= 9; p++)
            {
                string s = f.ToString("E" + (p - 1).ToString(CultureInfo.InvariantCulture), CultureInfo.InvariantCulture);
                if (p == 9 || float.Parse(s, NumberStyles.Float, CultureInfo.InvariantCulture) == f) return s;
            }
            throw new InvalidOperationException("unreachable");
        }

        // ------------------------------------------------------------ strings

        /// <summary>A JSON string like Python with ensure_ascii=False.</summary>
        public static void WriteString(StringBuilder sb, string s)
        {
            sb.Append('"');
            foreach (char c in s)
            {
                switch (c)
                {
                    case '"': sb.Append("\\\""); break;
                    case '\\': sb.Append("\\\\"); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\t': sb.Append("\\t"); break;
                    case '\b': sb.Append("\\b"); break;
                    case '\f': sb.Append("\\f"); break;
                    default:
                        if (c < 0x20) sb.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture));
                        else sb.Append(c);
                        break;
                }
            }
            sb.Append('"');
        }

        /// <summary>
        /// Sorts strings by Unicode code point (what Python does). Plain ordinal order differs only
        /// when a letter outside the Basic Multilingual Plane meets a letter from U+E000 to U+FFFF.
        /// </summary>
        public sealed class CodePointComparer : IComparer<string>
        {
            public static readonly CodePointComparer Instance = new CodePointComparer();

            public int Compare(string x, string y)
            {
                if (ReferenceEquals(x, y)) return 0;
                if (x == null) return -1;
                if (y == null) return 1;
                int n = Math.Min(x.Length, y.Length);
                for (int i = 0; i < n; i++)
                {
                    char a = x[i], b = y[i];
                    if (a == b) continue;
                    bool sa = char.IsSurrogate(a), sb = char.IsSurrogate(b);
                    if (sa != sb)
                    {
                        // A surrogate stands for a code point above U+FFFF: bigger than any U+E000..U+FFFF letter.
                        if (sa && b >= 0xE000) return 1;
                        if (sb && a >= 0xE000) return -1;
                    }
                    return a < b ? -1 : 1;
                }
                return x.Length.CompareTo(y.Length);
            }
        }
    }
}
