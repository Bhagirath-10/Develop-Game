using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace Rathayuga.Save
{
    /// <summary>
    /// Turns a SaveFile into the bytes of a .rysave file and back (doc 11 C11.5):
    /// UTF-8 JSON compressed with gzip. Reading also accepts plain (not gzipped) JSON, so the
    /// example save in game/save/ and hand-made test saves load too.
    /// </summary>
    public static class SaveCodec
    {
        private static readonly UTF8Encoding Utf8NoBom = new UTF8Encoding(false);

        /// <summary>The file bytes: gzip of the UTF-8 file text. Does not change the checksum; call Seal first.</summary>
        public static byte[] Encode(SaveFile file)
        {
            byte[] raw = Utf8NoBom.GetBytes(file.ToFileText());
            return Gzip(raw);
        }

        /// <summary>
        /// Reads file bytes (gzip or plain JSON) into a SaveFile. Does NOT check the checksum
        /// (see SaveFile.ChecksumOk). Throws SaveFormatException when the bytes are not a save.
        /// </summary>
        public static SaveFile Decode(byte[] bytes)
        {
            if (bytes == null || bytes.Length == 0) throw new SaveFormatException("The save file is empty.");
            string text;
            try
            {
                text = Utf8NoBom.GetString(IsGzip(bytes) ? Gunzip(bytes) : bytes);
            }
            catch (Exception e) when (e is InvalidDataException || e is IOException)
            {
                throw new SaveFormatException("The save file is damaged (gzip).", e);
            }
            if (text.Length > 0 && text[0] == '﻿') text = text.Substring(1); // a BOM from a text editor

            JToken token;
            try
            {
                token = CanonicalJson.Parse(text);
            }
            catch (JsonException e)
            {
                throw new SaveFormatException("The save file is damaged (JSON): " + e.Message, e);
            }
            if (!(token is JObject doc)) throw new SaveFormatException("The save file is not a JSON object.");
            return SaveFile.FromJObject(doc);
        }

        /// <summary>
        /// Reads only the header, for the load list. Stops as soon as the header is read; files
        /// written by this game have the header near the start, so most of the file is not read.
        /// Returns null if the file is damaged or has no header.
        /// </summary>
        public static JObject ReadHeader(byte[] bytes)
        {
            if (bytes == null || bytes.Length == 0) return null;
            try
            {
                Stream stream = new MemoryStream(bytes, false);
                if (IsGzip(bytes)) stream = new GZipStream(stream, CompressionMode.Decompress);
                using (stream)
                using (var reader = new JsonTextReader(new StreamReader(stream, Utf8NoBom)))
                {
                    CanonicalJson.ConfigureReader(reader);
                    if (!reader.Read() || reader.TokenType != JsonToken.StartObject) return null;
                    while (reader.Read() && reader.TokenType == JsonToken.PropertyName)
                    {
                        string name = (string)reader.Value;
                        if (!reader.Read()) return null;
                        if (name == "header") return reader.TokenType == JsonToken.StartObject ? JObject.Load(reader) : null;
                        reader.Skip();
                    }
                    return null;
                }
            }
            catch (Exception e) when (e is JsonException || e is InvalidDataException || e is IOException)
            {
                return null;
            }
        }

        /// <summary>True when the bytes start with the gzip magic number 1F 8B.</summary>
        public static bool IsGzip(byte[] bytes) => bytes != null && bytes.Length >= 2 && bytes[0] == 0x1F && bytes[1] == 0x8B;

        public static byte[] Gzip(byte[] raw)
        {
            using (var ms = new MemoryStream())
            {
                using (var gz = new GZipStream(ms, CompressionLevel.Optimal, true)) gz.Write(raw, 0, raw.Length);
                return ms.ToArray();
            }
        }

        public static byte[] Gunzip(byte[] packed)
        {
            using (var input = new GZipStream(new MemoryStream(packed, false), CompressionMode.Decompress))
            using (var output = new MemoryStream())
            {
                input.CopyTo(output);
                return output.ToArray();
            }
        }
    }
}
