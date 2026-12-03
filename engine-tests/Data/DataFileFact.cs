using System.IO;
using Xunit;

namespace Rathayuga.Tests.Data
{
    /// <summary>
    /// A [Fact] that is SKIPPED (with a clear message) when a game data file is not there yet,
    /// for example game/world/locations.json or game/world/kingdoms.json.
    /// xunit 2 has no Assert.Skip, so the skip is decided when the attribute is made.
    /// </summary>
    public sealed class DataFileFactAttribute : FactAttribute
    {
        public DataFileFactAttribute(string gameRelativePath)
        {
            string full = Path.Combine(TestPaths.GameFolder, gameRelativePath.Replace('/', Path.DirectorySeparatorChar));
            if (!File.Exists(full))
                Skip = "game/" + gameRelativePath + " does not exist yet; this test runs once it is added.";
        }
    }
}
