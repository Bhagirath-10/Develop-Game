using System;
using System.IO;
using Rathayuga.Core;

namespace Rathayuga.Tests
{
    /// <summary>
    /// Finds the repository root (the folder that holds game/) by walking up from the test
    /// output folder, so tests read the REAL game data files.
    /// </summary>
    public static class TestPaths
    {
        private static readonly Lazy<string> _root = new Lazy<string>(FindRoot);
        private static readonly Lazy<GameData> _data = new Lazy<GameData>(() => GameData.FromFolder(GameFolder));

        /// <summary>The repository root, e.g. /home/user/develop-game.</summary>
        public static string RepoRoot => _root.Value;

        /// <summary>The game/ data folder.</summary>
        public static string GameFolder => Path.Combine(RepoRoot, "game");

        /// <summary>One shared GameData over game/ (its cache is shared too; do not change loaded objects).</summary>
        public static GameData Data => _data.Value;

        /// <summary>A path inside the repository, from parts like ("game", "world", "regions.json").</summary>
        public static string InRepo(params string[] parts) => Path.Combine(RepoRoot, Path.Combine(parts));

        private static string FindRoot()
        {
            // Try the test output folder first, then the current folder.
            foreach (string start in new[] { AppContext.BaseDirectory, Directory.GetCurrentDirectory() })
            {
                string game = GameData.FindGameFolder(start);
                if (game != null) return Path.GetDirectoryName(game);
            }
            throw new DirectoryNotFoundException(
                "Could not find the repository root (a folder with game/world) above " + AppContext.BaseDirectory);
        }
    }
}
