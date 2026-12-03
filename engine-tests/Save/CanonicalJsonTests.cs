using Newtonsoft.Json.Linq;
using Rathayuga.Save;
using Xunit;

namespace Rathayuga.Tests.Save
{
    /// <summary>
    /// The canonical JSON must be byte-for-byte what Python writes with
    /// json.dumps(x, sort_keys=True, separators=(',', ':'), ensure_ascii=False),
    /// because tests/test_save.py and the game must agree on the checksum.
    /// The expected texts below were made with Python 3.
    /// </summary>
    public class CanonicalJsonTests
    {
        [Theory]
        [InlineData(212.0, "212.0")]
        [InlineData(0.1, "0.1")]
        [InlineData(0.0, "0.0")]
        [InlineData(11.4, "11.4")]
        [InlineData(1e-05, "1e-05")]
        [InlineData(0.0001, "0.0001")]
        [InlineData(1e16, "1e+16")]
        [InlineData(1e15, "1000000000000000.0")]
        [InlineData(1.5e16, "1.5e+16")]
        [InlineData(123456789012345.6, "123456789012345.6")]
        [InlineData(-2.5e-7, "-2.5e-07")]
        [InlineData(1e22, "1e+22")]
        [InlineData(1.7976931348623157e308, "1.7976931348623157e+308")]
        [InlineData(5e-324, "5e-324")]
        [InlineData(0.30000000000000004, "0.30000000000000004")]
        [InlineData(100.0, "100.0")]
        [InlineData(1234.5, "1234.5")]
        public void Doubles_AreWrittenLikePythonRepr(double value, string expected)
        {
            Assert.Equal(expected, CanonicalJson.FormatDouble(value));
        }

        [Fact]
        public void MinusZero_KeepsItsSign()
        {
            Assert.Equal("-0.0", CanonicalJson.FormatDouble(-0.0));
        }

        [Fact]
        public void NaN_IsRefused()
        {
            Assert.Throws<System.ArgumentException>(() => CanonicalJson.FormatDouble(double.NaN));
            Assert.Throws<System.ArgumentException>(() => CanonicalJson.FormatDouble(double.PositiveInfinity));
        }

        [Fact]
        public void FloatAndDecimal_UseTheirShortText()
        {
            Assert.Equal("{\"a\":0.1,\"b\":2.5}", CanonicalJson.Write(new JObject { ["a"] = 0.1f, ["b"] = 2.5m }));
        }

        [Fact]
        public void Object_MatchesPythonExactly()
        {
            // Python: json.dumps({'b':1,'a':[1,2.5,'x"\\\n\t\x01\x7f é ✓'],'\U0001F600':1,'￿':2,'A':None,'c':True}, ...)
            var o = new JObject
            {
                ["b"] = 1,
                ["a"] = new JArray(1, 2.5, "x\"\\\n\t\u0001\u007f é ✓"),
                ["\U0001F600"] = 1,
                ["￿"] = 2,
                ["A"] = null,
                ["c"] = true,
            };
            string expected = "{\"A\":null,\"a\":[1,2.5,\"x\\\"\\\\\\n\\t\\u0001\u007f é ✓\"],\"b\":1,\"c\":true,\"￿\":2,\"\U0001F600\":1}";
            Assert.Equal(expected, CanonicalJson.Write(o));
        }

        [Fact]
        public void Parse_KeepsDatesAsStrings_AndFloatsAsFloats()
        {
            JObject o = (JObject)CanonicalJson.Parse("{\"saved_at\":\"2026-12-03T18:20:00Z\",\"z\":212.0,\"n\":3}");
            Assert.Equal(JTokenType.String, o["saved_at"].Type);
            Assert.Equal(JTokenType.Float, o["z"].Type);
            Assert.Equal(JTokenType.Integer, o["n"].Type);
            Assert.Equal("{\"n\":3,\"saved_at\":\"2026-12-03T18:20:00Z\",\"z\":212.0}", CanonicalJson.Write(o));
        }

        [Fact]
        public void Parse_RefusesTextAfterTheValue()
        {
            Assert.ThrowsAny<Newtonsoft.Json.JsonException>(() => CanonicalJson.Parse("{} {}"));
        }

        [Fact]
        public void Numbers_DoNotDependOnTheComputerLanguage()
        {
            var old = System.Globalization.CultureInfo.CurrentCulture;
            try
            {
                // A culture that writes 0,5 with a comma (like German). Made by hand so it works
                // even when the machine has no culture data.
                var comma = (System.Globalization.CultureInfo)System.Globalization.CultureInfo.InvariantCulture.Clone();
                comma.NumberFormat.NumberDecimalSeparator = ",";
                comma.NumberFormat.NumberGroupSeparator = ".";
                comma.NumberFormat.NegativeSign = "\u2212";
                System.Globalization.CultureInfo.CurrentCulture = comma;
                Assert.Equal("0,5", 0.5.ToString());
                Assert.Equal("[0.5,1e-05,1234,-2.5,-7]", CanonicalJson.Write(new JArray(0.5, 1e-05, 1234, -2.5, -7)));
            }
            finally
            {
                System.Globalization.CultureInfo.CurrentCulture = old;
            }
        }

        [Fact]
        public void Sha256_OfAKnownText()
        {
            // sha256(b'{"a":1}') from Python hashlib.
            Assert.Equal("015abd7f5cc57a2dd94b7590f04ad8084273905ee33ec5cebeae62276a97f862",
                CanonicalJson.Sha256Hex(new JObject { ["a"] = 1 }));
        }
    }
}
