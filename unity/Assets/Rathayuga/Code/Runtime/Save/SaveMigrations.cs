using System;
using System.Collections.Generic;

namespace Rathayuga.Save
{
    /// <summary>
    /// One step that changes an old save to the next format_version (doc 11 C11.5: v1 -> v2 -> ...).
    /// It changes the SaveFile in place (mostly the body). It must keep fields it does not know.
    /// </summary>
    public interface ISaveMigrator
    {
        /// <summary>The version this step reads. It produces FromVersion + 1.</summary>
        int FromVersion { get; }

        void Migrate(SaveFile file);
    }

    /// <summary>A migrator made from a function (handy for small steps and tests).</summary>
    public sealed class SaveMigrator : ISaveMigrator
    {
        private readonly Action<SaveFile> _migrate;

        public int FromVersion { get; }

        public SaveMigrator(int fromVersion, Action<SaveFile> migrate)
        {
            if (fromVersion < 1) throw new ArgumentOutOfRangeException(nameof(fromVersion));
            FromVersion = fromVersion;
            _migrate = migrate ?? throw new ArgumentNullException(nameof(migrate));
        }

        public void Migrate(SaveFile file) => _migrate(file);
    }

    /// <summary>
    /// The list of migrators and the format_version this build writes.
    /// When the body layout changes: raise CurrentVersion and add one migrator for the old version.
    /// </summary>
    public sealed class SaveMigrations
    {
        /// <summary>The format_version this build writes today.</summary>
        public const int LatestVersion = 1;

        private readonly Dictionary<int, ISaveMigrator> _steps = new Dictionary<int, ISaveMigrator>();

        public int CurrentVersion { get; }

        /// <summary>The migrations of this build (none yet: version 1 is the first).</summary>
        public static SaveMigrations CreateDefault() => new SaveMigrations(LatestVersion);

        public SaveMigrations(int currentVersion)
        {
            if (currentVersion < 1) throw new ArgumentOutOfRangeException(nameof(currentVersion));
            CurrentVersion = currentVersion;
        }

        /// <summary>Adds a step. Only one step per version.</summary>
        public SaveMigrations Add(ISaveMigrator step)
        {
            if (step == null) throw new ArgumentNullException(nameof(step));
            if (step.FromVersion >= CurrentVersion)
                throw new ArgumentException("A migrator from version " + step.FromVersion + " is not needed: this build writes version " + CurrentVersion + ".");
            if (_steps.ContainsKey(step.FromVersion))
                throw new ArgumentException("There is already a migrator from version " + step.FromVersion + ".");
            _steps.Add(step.FromVersion, step);
            return this;
        }

        public SaveMigrations Add(int fromVersion, Action<SaveFile> migrate) => Add(new SaveMigrator(fromVersion, migrate));

        /// <summary>True when every version from "from" up to CurrentVersion has a step.</summary>
        public bool CanMigrate(int from)
        {
            if (from > CurrentVersion || from < 1) return false;
            for (int v = from; v < CurrentVersion; v++) if (!_steps.ContainsKey(v)) return false;
            return true;
        }

        /// <summary>
        /// Brings a save up to CurrentVersion. Returns how many steps ran (0 if it was current).
        /// Throws SaveFormatException for a save from a NEWER format (this build cannot read it) or
        /// when a step is missing. The checksum is NOT updated: the caller re-seals after migrating.
        /// </summary>
        public int Migrate(SaveFile file)
        {
            if (file.FormatVersion > CurrentVersion)
                throw new SaveFormatException("This save was made by a newer game (format " + file.FormatVersion + "); this build reads up to " + CurrentVersion + ".");
            if (file.FormatVersion < 1)
                throw new SaveFormatException("Bad format_version " + file.FormatVersion + ".");
            int steps = 0;
            while (file.FormatVersion < CurrentVersion)
            {
                if (!_steps.TryGetValue(file.FormatVersion, out ISaveMigrator step))
                    throw new SaveFormatException("No migrator from save format " + file.FormatVersion + ".");
                step.Migrate(file);
                file.FormatVersion = step.FromVersion + 1;
                steps++;
            }
            return steps;
        }
    }
}
