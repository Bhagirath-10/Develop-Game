using System;
using System.Collections.Generic;
using System.Globalization;

namespace Rathayuga.Save
{
    /// <summary>The four kinds of save (doc 11 C11.1).</summary>
    public enum SaveKind
    {
        Manual,
        Auto,
        Checkpoint,
        Suspend,
    }

    /// <summary>
    /// Slot names and file names (doc 11 C11.1 and C11.5):
    /// manual_01 .. manual_16, auto_1 .. auto_3 (rotating), checkpoint, suspend.
    /// Each slot is one file "&lt;slot&gt;.rysave"; the previous version is "&lt;slot&gt;.rysave.bak";
    /// "&lt;slot&gt;.rysave.tmp" exists only while a save is being written.
    /// </summary>
    public static class SaveSlots
    {
        public const int ManualCount = 16;
        public const int AutoCount = 3;

        public const string Checkpoint = "checkpoint";
        public const string Suspend = "suspend";

        public const string Extension = ".rysave";
        public const string BackupSuffix = ".bak";
        public const string TempSuffix = ".tmp";

        /// <summary>"manual_01" .. "manual_16".</summary>
        public static string Manual(int number)
        {
            if (number < 1 || number > ManualCount) throw new ArgumentOutOfRangeException(nameof(number), "Manual slots are 1 to 16.");
            return "manual_" + number.ToString("00", CultureInfo.InvariantCulture);
        }

        /// <summary>"auto_1" .. "auto_3".</summary>
        public static string Auto(int number)
        {
            if (number < 1 || number > AutoCount) throw new ArgumentOutOfRangeException(nameof(number), "Auto slots are 1 to 3.");
            return "auto_" + number.ToString(CultureInfo.InvariantCulture);
        }

        /// <summary>Every slot name, in the order of the load list: manual, auto, checkpoint, suspend.</summary>
        public static IReadOnlyList<string> All
        {
            get
            {
                var list = new List<string>(ManualCount + AutoCount + 2);
                for (int i = 1; i <= ManualCount; i++) list.Add(Manual(i));
                for (int i = 1; i <= AutoCount; i++) list.Add(Auto(i));
                list.Add(Checkpoint);
                list.Add(Suspend);
                return list;
            }
        }

        /// <summary>True for a valid slot name (the pattern of save.schema.json header.slot).</summary>
        public static bool IsValid(string slot) => TryGetKind(slot, out _);

        /// <summary>The kind of a slot name. False if the name is not a slot.</summary>
        public static bool TryGetKind(string slot, out SaveKind kind)
        {
            kind = SaveKind.Manual;
            if (string.IsNullOrEmpty(slot)) return false;
            if (slot == Checkpoint) { kind = SaveKind.Checkpoint; return true; }
            if (slot == Suspend) { kind = SaveKind.Suspend; return true; }
            if (slot.Length == 9 && slot.StartsWith("manual_", StringComparison.Ordinal))
            {
                int n = TwoDigits(slot, 7);
                if (n >= 1 && n <= ManualCount) { kind = SaveKind.Manual; return true; }
                return false;
            }
            if (slot.Length == 6 && slot.StartsWith("auto_", StringComparison.Ordinal))
            {
                char c = slot[5];
                if (c >= '1' && c <= (char)('0' + AutoCount)) { kind = SaveKind.Auto; return true; }
            }
            return false;
        }

        /// <summary>The kind of a slot; throws for a bad name.</summary>
        public static SaveKind KindOf(string slot)
        {
            if (!TryGetKind(slot, out SaveKind kind)) throw new ArgumentException("Not a save slot: " + slot, nameof(slot));
            return kind;
        }

        /// <summary>The header "kind" text: manual, auto, checkpoint, suspend.</summary>
        public static string KindName(SaveKind kind)
        {
            switch (kind)
            {
                case SaveKind.Auto: return "auto";
                case SaveKind.Checkpoint: return "checkpoint";
                case SaveKind.Suspend: return "suspend";
                default: return "manual";
            }
        }

        /// <summary>The number of an auto slot (auto_2 -> 2), or 0.</summary>
        public static int AutoNumber(string slot)
            => TryGetKind(slot, out SaveKind k) && k == SaveKind.Auto ? slot[5] - '0' : 0;

        /// <summary>"manual_03.rysave".</summary>
        public static string FileName(string slot) => CheckedSlot(slot) + Extension;

        /// <summary>"manual_03.rysave.bak": the previous save of the slot.</summary>
        public static string BackupName(string slot) => FileName(slot) + BackupSuffix;

        /// <summary>"manual_03.rysave.tmp": the half-written new save.</summary>
        public static string TempName(string slot) => FileName(slot) + TempSuffix;

        /// <summary>"manual_03.webp": the 320x180 picture next to the save (written by the Unity glue).</summary>
        public static string ThumbnailName(string slot) => CheckedSlot(slot) + ".webp";

        private static string CheckedSlot(string slot)
        {
            if (!IsValid(slot)) throw new ArgumentException("Not a save slot: " + slot, nameof(slot));
            return slot;
        }

        private static int TwoDigits(string s, int at)
        {
            char a = s[at], b = s[at + 1];
            if (a < '0' || a > '9' || b < '0' || b > '9') return -1;
            return (a - '0') * 10 + (b - '0');
        }
    }
}
