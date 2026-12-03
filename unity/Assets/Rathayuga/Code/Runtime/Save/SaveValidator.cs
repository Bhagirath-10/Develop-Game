using System.Collections.Generic;
using System.Text.RegularExpressions;
using Newtonsoft.Json.Linq;

namespace Rathayuga.Save
{
    /// <summary>
    /// The rules of save.schema.json that matter while the game runs (doc 14 B10).
    /// It does not check everything the schema says (tests/test_save.py does that with the full
    /// schema); it checks what would break loading or the load list.
    /// Returns a list of problems in simple English; empty = fine.
    /// </summary>
    public static class SaveValidator
    {
        public static readonly string[] HeroIds = { "p_sainik", "p_bhanu", "p_vasanti" };
        public static readonly string[] Seasons = { "vasanta", "grishma", "varsha", "sharad", "hemanta", "shishira" };
        public static readonly string[] Difficulties = { "katha", "yoddha", "maharathi" };
        public static readonly string[] Platforms = { "pc", "android", "ios" };

        private static readonly string[] HeaderRequired =
            { "slot", "kind", "saved_at", "play_time_s", "chapter", "active_hero", "place", "region", "percent", "difficulty", "platform" };
        private static readonly string[] BodyObjects = { "world", "heroes", "missions", "collectibles", "journal", "stats" };
        private static readonly string[] BodyArrays = { "messages", "holdings" };
        private static readonly Regex VersionPattern = new Regex("^[0-9]+\\.[0-9]+\\.[0-9]+$");
        private static readonly Regex HexPattern = new Regex("^[0-9a-f]{64}$");

        public static List<string> Check(SaveFile file)
        {
            var p = new List<string>();
            if (file.Format != SaveFile.FormatName) p.Add("format is not 'rathayuga.save'");
            if (file.FormatVersion < 1) p.Add("format_version is below 1");
            if (file.GameVersion == null || !VersionPattern.IsMatch(file.GameVersion)) p.Add("game_version is not like 1.2.3");
            if (file.BodySha256 == null || !HexPattern.IsMatch(file.BodySha256)) p.Add("checksum.body_sha256 is not 64 hex letters");

            CheckHeader(file.Header, p);
            CheckBody(file.Body.Root, p);

            int hc = file.Header.Value<int?>("chapter") ?? 0;
            int wc = (file.Body.Root["world"] as JObject)?.Value<int?>("chapter") ?? 0;
            if (hc != 0 && wc != 0 && hc != wc) p.Add("header chapter " + hc + " is not the world chapter " + wc);
            return p;
        }

        private static void CheckHeader(JObject h, List<string> p)
        {
            foreach (string f in HeaderRequired) if (h[f] == null) p.Add("header." + f + " is missing");

            string slot = h.Value<string>("slot");
            if (slot != null)
            {
                if (!SaveSlots.TryGetKind(slot, out SaveKind kind)) p.Add("header.slot '" + slot + "' is not a slot name");
                else if (h.Value<string>("kind") != SaveSlots.KindName(kind)) p.Add("header.kind does not match the slot " + slot);
            }
            IsInt(h["play_time_s"], 0, long.MaxValue, "header.play_time_s", p);
            IsInt(h["chapter"], 1, 18, "header.chapter", p);
            OneOf(h["active_hero"], HeroIds, "header.active_hero", p);
            OneOf(h["difficulty"], Difficulties, "header.difficulty", p);
            OneOf(h["platform"], Platforms, "header.platform", p);
            JToken pc = h["percent"];
            if (pc != null && (!IsNumber(pc) || (double)pc < 0 || (double)pc > 100)) p.Add("header.percent is not a number from 0 to 100");
        }

        private static void CheckBody(JObject b, List<string> p)
        {
            foreach (string f in BodyObjects) if (!(b[f] is JObject)) p.Add("body." + f + " is missing or not an object");
            foreach (string f in BodyArrays) if (!(b[f] is JArray)) p.Add("body." + f + " is missing or not a list");

            if (b["world"] is JObject w)
            {
                IsInt(w["day"], 1, int.MaxValue, "body.world.day", p);
                IsInt(w["minute"], 0, 1439, "body.world.minute", p);
                OneOf(w["season"], Seasons, "body.world.season", p);
                IsInt(w["chapter"], 1, 18, "body.world.chapter", p);
                if (w["flags"] != null && !(w["flags"] is JObject)) p.Add("body.world.flags is not an object");
                if (w["counters"] != null && !(w["counters"] is JObject)) p.Add("body.world.counters is not an object");
            }

            if (b["heroes"] is JObject heroes)
            {
                foreach (string id in HeroIds)
                {
                    if (!(heroes[id] is JObject hero)) { p.Add("body.heroes." + id + " is missing"); continue; }
                    if (!(hero["position"] is JObject pos)) { p.Add("body.heroes." + id + ".position is missing"); continue; }
                    InRange(pos["x_km"], 0, 22, true, "body.heroes." + id + ".position.x_km", p);
                    InRange(pos["y_km"], 0, 16, true, "body.heroes." + id + ".position.y_km", p);
                    InRange(pos["heading_deg"], 0, 360, false, "body.heroes." + id + ".position.heading_deg", p);
                }
            }

            if (b["missions"] is JObject m)
            {
                if (!(m["passed"] is JArray)) p.Add("body.missions.passed is not a list");
                if (!(m["fails"] is JObject)) p.Add("body.missions.fails is not an object");
                JToken active = m["active"];
                if (active == null) p.Add("body.missions.active is missing (use null)");
                else if (active is JObject a)
                {
                    if (a.Value<string>("id") == null) p.Add("body.missions.active.id is missing");
                    if (a.Value<string>("checkpoint_stage") == null) p.Add("body.missions.active.checkpoint_stage is missing");
                }
                else if (active.Type != JTokenType.Null) p.Add("body.missions.active is neither null nor an object");
            }
        }

        private static bool IsNumber(JToken t) => t != null && (t.Type == JTokenType.Integer || t.Type == JTokenType.Float);

        private static void IsInt(JToken t, long min, long max, string what, List<string> p)
        {
            if (t == null) return; // "missing" is reported elsewhere when it matters
            if (t.Type != JTokenType.Integer) { p.Add(what + " is not a whole number"); return; }
            long v = (long)t;
            if (v < min || v > max) p.Add(what + " is " + v + ", outside " + min + ".." + max);
        }

        private static void InRange(JToken t, double min, double max, bool maxIncluded, string what, List<string> p)
        {
            if (t == null) { p.Add(what + " is missing"); return; }
            if (!IsNumber(t)) { p.Add(what + " is not a number"); return; }
            double v = (double)t;
            if (v < min || v > max || (!maxIncluded && v == max)) p.Add(what + " is outside " + min + ".." + max);
        }

        private static void OneOf(JToken t, string[] allowed, string what, List<string> p)
        {
            if (t == null) return;
            string s = t.Type == JTokenType.String ? (string)t : null;
            if (s == null || System.Array.IndexOf(allowed, s) < 0) p.Add(what + " is not one of " + string.Join(", ", allowed));
        }
    }
}
