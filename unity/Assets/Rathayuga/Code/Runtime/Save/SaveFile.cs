using System;
using System.Collections.Generic;
using System.Text;
using Newtonsoft.Json.Linq;

namespace Rathayuga.Save
{
    /// <summary>
    /// One whole save (save.schema.json):
    /// format, format_version, game_version, header, checksum.body_sha256, body.
    /// Top-level fields this build does not know are kept in Extra and written back.
    /// </summary>
    public sealed class SaveFile
    {
        public const string FormatName = "rathayuga.save";

        public string Format = FormatName;
        public int FormatVersion = 1;
        public string GameVersion = "0.1.0";

        /// <summary>The small part the load list reads alone. Unknown header fields are kept too.</summary>
        public JObject Header = new JObject();

        /// <summary>The checksum stored in the file (or set by Seal). Not changed by edits to Body.</summary>
        public string BodySha256;

        public SaveBody Body = SaveBody.CreateEmpty();

        /// <summary>Other fields of the checksum object (from a newer build), kept as they are.</summary>
        public JObject ChecksumExtra = new JObject();

        /// <summary>Other top-level fields (from a newer build), kept as they are.</summary>
        public JObject Extra = new JObject();

        /// <summary>The top-level fields in the order they are written (header before body, so it can be read alone).</summary>
        public static readonly IReadOnlyList<string> TopOrder = new[] { "format", "format_version", "game_version", "header", "checksum", "body" };

        // ------------------------------------------------------------ header shortcuts

        public string Slot { get => Header.Value<string>("slot"); set => Header["slot"] = value; }
        public string Kind { get => Header.Value<string>("kind"); set => Header["kind"] = value; }

        /// <summary>header.saved_at as written ("2026-12-03T18:20:00Z"). A string, never a parsed date.</summary>
        public string SavedAt { get => Header.Value<string>("saved_at"); set => Header["saved_at"] = value; }

        public long PlayTimeSeconds { get => Header.Value<long?>("play_time_s") ?? 0; set => Header["play_time_s"] = value; }

        // ------------------------------------------------------------ checksum

        /// <summary>SHA-256 of the canonical JSON of the body, as it is now.</summary>
        public string ComputeChecksum() => CanonicalJson.Sha256Hex(Body.Root);

        /// <summary>True when the stored checksum matches the body.</summary>
        public bool ChecksumOk => !string.IsNullOrEmpty(BodySha256) && string.Equals(BodySha256, ComputeChecksum(), StringComparison.Ordinal);

        /// <summary>Stores the checksum of the body as it is now. Call after the last change to Body.</summary>
        public void Seal() => BodySha256 = ComputeChecksum();

        // ------------------------------------------------------------ JSON

        /// <summary>
        /// Reads a parsed save. The JObject is taken over (not copied).
        /// Throws SaveFormatException when it is not a Rathayuga save.
        /// </summary>
        public static SaveFile FromJObject(JObject doc)
        {
            if (doc == null) throw new SaveFormatException("The save is empty.");
            string format = doc.Value<string>("format");
            if (format != FormatName) throw new SaveFormatException("Not a Rathayuga save (format is '" + format + "').");

            JToken ver = doc["format_version"];
            if (ver == null || ver.Type != JTokenType.Integer) throw new SaveFormatException("The save has no whole-number format_version.");
            if (!(doc["body"] is JObject body)) throw new SaveFormatException("The save has no body object.");
            if (!(doc["header"] is JObject header)) throw new SaveFormatException("The save has no header object.");

            var file = new SaveFile
            {
                Format = format,
                FormatVersion = (int)ver,
                GameVersion = doc.Value<string>("game_version"),
                Header = header,
                Body = new SaveBody(body),
                ChecksumExtra = new JObject(),
                Extra = new JObject(),
            };

            if (doc["checksum"] is JObject sum)
            {
                foreach (JProperty p in sum.Properties())
                {
                    if (p.Name == "body_sha256") file.BodySha256 = p.Value.Type == JTokenType.String ? (string)p.Value : null;
                    else file.ChecksumExtra[p.Name] = p.Value.DeepClone();
                }
            }

            foreach (JProperty p in doc.Properties())
            {
                if (!Contains(TopOrder, p.Name)) file.Extra[p.Name] = p.Value.DeepClone();
            }
            return file;
        }

        /// <summary>The whole save as a new JObject (a separate copy of Header and Body).</summary>
        public JObject ToJObject()
        {
            var checksum = new JObject { ["body_sha256"] = BodySha256 };
            foreach (JProperty p in ChecksumExtra.Properties()) checksum[p.Name] = p.Value.DeepClone();

            var doc = new JObject
            {
                ["format"] = Format,
                ["format_version"] = FormatVersion,
                ["game_version"] = GameVersion,
                ["header"] = Header.DeepClone(),
                ["checksum"] = checksum,
                ["body"] = Body.Root.DeepClone(),
            };
            foreach (JProperty p in Extra.Properties()) doc[p.Name] = p.Value.DeepClone();
            return doc;
        }

        /// <summary>
        /// The text written to disk: the top-level fields in TopOrder (header first, so the load list
        /// can stop reading early), then unknown top-level fields sorted; every value is canonical JSON.
        /// </summary>
        public string ToFileText()
        {
            var sb = new StringBuilder(16 * 1024);
            sb.Append('{');
            AppendField(sb, "format", new JValue(Format), true);
            AppendField(sb, "format_version", new JValue(FormatVersion), false);
            AppendField(sb, "game_version", GameVersion == null ? JValue.CreateNull() : new JValue(GameVersion), false);
            AppendField(sb, "header", Header, false);

            var checksum = new JObject { ["body_sha256"] = BodySha256 };
            foreach (JProperty p in ChecksumExtra.Properties()) checksum[p.Name] = p.Value.DeepClone();
            AppendField(sb, "checksum", checksum, false);
            AppendField(sb, "body", Body.Root, false);

            var extraNames = new List<string>();
            foreach (JProperty p in Extra.Properties()) extraNames.Add(p.Name);
            extraNames.Sort(CanonicalJson.CodePointComparer.Instance);
            foreach (string n in extraNames) AppendField(sb, n, Extra[n], false);
            sb.Append('}');
            return sb.ToString();
        }

        /// <summary>A full, separate copy.</summary>
        public SaveFile Clone() => new SaveFile
        {
            Format = Format,
            FormatVersion = FormatVersion,
            GameVersion = GameVersion,
            Header = (JObject)Header.DeepClone(),
            BodySha256 = BodySha256,
            Body = Body.Clone(),
            ChecksumExtra = (JObject)ChecksumExtra.DeepClone(),
            Extra = (JObject)Extra.DeepClone(),
        };

        private static void AppendField(StringBuilder sb, string name, JToken value, bool first)
        {
            if (!first) sb.Append(',');
            CanonicalJson.WriteString(sb, name);
            sb.Append(':');
            CanonicalJson.WriteTo(sb, value);
        }

        private static bool Contains(IReadOnlyList<string> list, string s)
        {
            for (int i = 0; i < list.Count; i++) if (list[i] == s) return true;
            return false;
        }
    }
}
