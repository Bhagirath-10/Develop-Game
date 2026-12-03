using System.IO;
using System.Text;
using Newtonsoft.Json.Linq;
using Rathayuga.Save;
using Xunit;

namespace Rathayuga.Tests.Save
{
    /// <summary>The real game/save/example_save.json: checksum, round trip, header, validation (doc 14 B10).</summary>
    public class SaveFileTests
    {
        internal static byte[] ExampleBytes() => File.ReadAllBytes(TestPaths.InRepo("game", "save", "example_save.json"));

        internal static SaveFile LoadExample() => SaveCodec.Decode(ExampleBytes());

        [Fact]
        public void Example_ChecksumMatchesTheBody()
        {
            SaveFile f = LoadExample();
            Assert.Equal(64, f.BodySha256.Length);
            // The checksum in the file was made by Python; the C# canonical JSON must give the same.
            Assert.Equal(f.BodySha256, f.ComputeChecksum());
            Assert.True(f.ChecksumOk);
        }

        [Fact]
        public void Example_PassesTheRunTimeRules()
        {
            SaveFile f = LoadExample();
            Assert.Empty(SaveValidator.Check(f));
            Assert.Equal("manual_03", f.Slot);
            Assert.Equal("manual", f.Kind);
            Assert.Equal("2026-12-03T18:20:00Z", f.SavedAt); // stays text, never a DateTime
            Assert.Equal(1, f.FormatVersion);
            Assert.Equal(4, f.Body.Chapter);
        }

        [Fact]
        public void Example_RoundTrip_GivesTheSameCanonicalBodyAndChecksum()
        {
            byte[] original = ExampleBytes();
            SaveFile a = SaveCodec.Decode(original);
            string bodyBefore = CanonicalJson.Write(a.Body.Root);

            byte[] packed = SaveCodec.Encode(a);
            Assert.True(SaveCodec.IsGzip(packed));
            SaveFile b = SaveCodec.Decode(packed);

            Assert.Equal(bodyBefore, CanonicalJson.Write(b.Body.Root));
            Assert.Equal(a.BodySha256, b.BodySha256);
            Assert.Equal(b.BodySha256, b.ComputeChecksum());

            // The whole document is the same too (header, versions, everything).
            JToken fromDisk = CanonicalJson.Parse(Encoding.UTF8.GetString(original));
            Assert.True(JToken.DeepEquals(fromDisk, b.ToJObject()), "the whole save changed in the round trip");

            // A second round trip writes the very same bytes.
            Assert.Equal(packed, SaveCodec.Encode(b));
        }

        [Fact]
        public void Example_IsSmallWhenGzipped()
        {
            // doc 11 C11.5: about 2 KB gzipped; ui.json target 256 KB.
            byte[] packed = SaveCodec.Encode(LoadExample());
            int target = (int)TestPaths.Data.LoadObject("ui/ui.json")["save"]["target_compressed_kb"];
            Assert.True(packed.Length <= target * 1024, "gzipped save is " + packed.Length + " bytes");
            Assert.True(packed.Length < 8 * 1024, "the example should be a few KB gzipped, is " + packed.Length);
        }

        [Fact]
        public void Header_IsWrittenBeforeTheBody_AndCanBeReadAlone()
        {
            SaveFile f = LoadExample();
            string text = f.ToFileText();
            Assert.True(text.IndexOf("\"header\":", System.StringComparison.Ordinal) < text.IndexOf("\"body\":", System.StringComparison.Ordinal));

            JObject h = SaveCodec.ReadHeader(SaveCodec.Encode(f));
            Assert.NotNull(h);
            Assert.Equal("p_vasanti", (string)h["active_hero"]);
            Assert.Equal(41234, (int)h["play_time_s"]);
            // Also from the plain JSON of the example (header comes after other fields there).
            Assert.Equal("manual_03", (string)SaveCodec.ReadHeader(ExampleBytes())["slot"]);
        }

        [Fact]
        public void UnknownFields_SurviveARoundTrip_Everywhere()
        {
            SaveFile f = LoadExample();
            JObject doc = f.ToJObject();
            doc["future_top"] = new JObject { ["x"] = 1 };
            ((JObject)doc["header"])["future_header"] = "keep me";
            ((JObject)doc["checksum"])["future_sum"] = "abc";
            JObject body = (JObject)doc["body"];
            body["future_system"] = new JObject { ["level"] = 3, ["list"] = new JArray(1.5, "a", null) };
            ((JObject)body["world"])["future_world_field"] = true;
            ((JObject)body["heroes"]["p_bhanu"])["future_hero_field"] = 0.25;

            SaveFile g = SaveFile.FromJObject(doc);
            g.Seal();
            SaveFile back = SaveCodec.Decode(SaveCodec.Encode(g));

            Assert.True(back.ChecksumOk);
            Assert.Equal(1, (int)back.Extra["future_top"]["x"]);
            Assert.Equal("keep me", (string)back.Header["future_header"]);
            Assert.Equal("abc", (string)back.ChecksumExtra["future_sum"]);
            Assert.Equal(3, (int)back.Body.Root["future_system"]["level"]);
            Assert.Equal(JTokenType.Null, back.Body.Root["future_system"]["list"][2].Type);
            Assert.True((bool)back.Body.World["future_world_field"]);
            Assert.Equal(0.25, (double)back.Body.Hero("p_bhanu")["future_hero_field"]);
            Assert.True(JToken.DeepEquals(g.ToJObject(), back.ToJObject()));
        }

        [Fact]
        public void ChangedBody_FailsTheChecksum()
        {
            SaveFile f = LoadExample();
            f.Body.Hero("p_sainik")["purse"]["nishka"] = 9999;
            Assert.False(f.ChecksumOk);
        }

        [Fact]
        public void NotASave_IsRefused()
        {
            Assert.Throws<SaveFormatException>(() => SaveCodec.Decode(Encoding.UTF8.GetBytes("{\"format\":\"other\"}")));
            Assert.Throws<SaveFormatException>(() => SaveCodec.Decode(Encoding.UTF8.GetBytes("[1,2]")));
            Assert.Throws<SaveFormatException>(() => SaveCodec.Decode(Encoding.UTF8.GetBytes("{\"format\":\"rathayuga.save\",\"format_version\":1,\"header\":{}}")));
            Assert.Throws<SaveFormatException>(() => SaveCodec.Decode(new byte[] { 0x1F, 0x8B, 1, 2, 3 }));
            Assert.Throws<SaveFormatException>(() => SaveCodec.Decode(new byte[0]));
        }

        [Fact]
        public void HeroPosition_IsSavedInWorldKm()
        {
            SaveBody b = SaveBody.CreateEmpty();
            b.SetHeroPosition("p_sainik", "hastinapura", new Rathayuga.Core.WorldPos(9.1, 9.4, 214.5f), -90);
            JObject p = (JObject)b.Hero("p_sainik")["position"];
            Assert.Equal(9.1, (double)p["x_km"]);
            Assert.Equal(214.5, (double)p["z_m"]);
            Assert.Equal(270.0, (double)p["heading_deg"]);
            Assert.True(b.TryGetHeroPosition("p_sainik", out var pos, out double heading, out string region));
            Assert.Equal(9.4, pos.YKm);
            Assert.Equal(270.0, heading);
            Assert.Equal("hastinapura", region);
            Assert.Equal("{\"heading_deg\":270.0,\"region\":\"hastinapura\",\"x_km\":9.1,\"y_km\":9.4,\"z_m\":214.5}", CanonicalJson.Write(p));
        }
    }
}
