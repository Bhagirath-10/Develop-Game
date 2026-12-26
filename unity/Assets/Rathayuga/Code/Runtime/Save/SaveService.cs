using System;
using System.Collections.Generic;
using System.Globalization;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Save
{
    /// <summary>Settings of the save service. The defaults follow doc 11 C11 and ui.json "save".</summary>
    public sealed class SaveServiceOptions
    {
        /// <summary>The build that writes the save ("0.1.0").</summary>
        public string GameVersion = "0.1.0";

        /// <summary>header.platform: "pc", "android" or "ios".</summary>
        public string Platform = "pc";

        public SaveMigrations Migrations = SaveMigrations.CreateDefault();

        /// <summary>The clock for header.saved_at. Tests set a fixed time.</summary>
        public Func<DateTime> UtcNow = () => DateTime.UtcNow;

        /// <summary>
        /// Fills the rest of the header just before a save is sealed: active_hero, place, region,
        /// percent, difficulty, thumbnail ... (the game knows these; the save service does not).
        /// slot, kind, saved_at, play_time_s, chapter and platform are already set when it is called.
        /// </summary>
        public Action<SaveFile> FillHeader;

        /// <summary>Messages for the log (Unity glue: Debug.Log). May be null.</summary>
        public Action<string> Log;

        /// <summary>When a slot and its .bak are both damaged, load the newest good autosave instead (doc 11 C11.5).</summary>
        public bool FallBackToNewestAuto = true;

        /// <summary>A save bigger than this (gzipped) is still written, but a warning is logged (ui.json save.target_compressed_kb).</summary>
        public int TargetCompressedKb = 256;

        /// <summary>Takes target_compressed_kb from ui.json "save" when it is there.</summary>
        public SaveServiceOptions WithUi(JObject ui)
        {
            if (ui?["save"] is JObject s && s["target_compressed_kb"] != null) TargetCompressedKb = (int)s["target_compressed_kb"];
            return this;
        }
    }

    /// <summary>What happened when a save was written.</summary>
    public sealed class SaveResult
    {
        public bool Ok;
        public string Slot;
        /// <summary>Size of the written file in bytes (gzipped).</summary>
        public int Bytes;
        /// <summary>Why it failed (null when Ok).</summary>
        public string Error;
        public string Checksum;
    }

    /// <summary>What happened when a slot was loaded.</summary>
    public sealed class LoadResult
    {
        public bool Ok;
        /// <summary>The slot asked for.</summary>
        public string Slot;
        /// <summary>The file the game was really loaded from ("manual_03.rysave", "manual_03.rysave.bak", "auto_2.rysave").</summary>
        public string LoadedFrom;
        /// <summary>True when the slot's own file was damaged or missing and a fallback was used.</summary>
        public bool UsedFallback;
        /// <summary>Number of migrator steps that ran.</summary>
        public int MigrationSteps;
        /// <summary>The loaded save (also SaveService.Current) or null.</summary>
        public SaveFile File;
        /// <summary>Files that were tried and why each one failed.</summary>
        public List<string> Failures = new List<string>();
        /// <summary>Schema rules the loaded save breaks. Loading still worked; for logs and tests.</summary>
        public List<string> Warnings = new List<string>();
    }

    /// <summary>A slot for the load list (read from the header only).</summary>
    public sealed class SlotInfo
    {
        public string Slot;
        public SaveKind Kind;
        /// <summary>The header, or null when the header could not be read (the file is damaged).</summary>
        public JObject Header;
        /// <summary>True when only the .bak file is there (the last save of this slot did not finish).</summary>
        public bool OnlyBackup;
    }

    /// <summary>
    /// The save system (doc 11 C11, doc 14 B10).
    ///
    /// It holds the game's save document (Current). Systems register as ISaveable; on every save
    /// each one writes its part into Current.Body (Capture), and after a load each one reads its
    /// part back (Restore). Fields no system knows stay in the body and are written again.
    ///
    /// Writing a save, step by step:
    /// 1. Snapshot (main thread, fast): Capture into the body, copy it, fill the header, seal the checksum.
    /// 2. WriteFile (may run on a worker thread): canonical JSON -> gzip -> "&lt;slot&gt;.rysave.tmp"
    ///    -> old "&lt;slot&gt;.rysave" renamed to ".bak" -> ".tmp" renamed to "&lt;slot&gt;.rysave".
    /// SaveToSlot / AutoSave / WriteCheckpoint do both steps at once. Unity glue that wants the
    /// worker thread calls Snapshot on the main thread and WriteFile on the worker.
    ///
    /// Loading: the slot's file; if it is damaged (gzip, JSON or checksum), its .bak; then the
    /// newest good autosave. Old formats go through the migrators.
    /// </summary>
    public sealed class SaveService : ISaveService
    {
        private readonly IFileStore _store;
        private readonly SaveServiceOptions _options;
        private readonly List<ISaveable> _saveables = new List<ISaveable>();
        private readonly object _writeLock = new object();
        private int _lastAuto; // 1..3, 0 = not known yet
        private double _playTimeS;

        /// <summary>The game's save document: what the next save starts from. Null until StartNewGame or a load.</summary>
        public SaveFile Current { get; private set; }

        public IFileStore Store => _store;

        public SaveServiceOptions Options => _options;

        /// <summary>Real seconds played, for header.play_time_s. The glue adds frame time with AddPlayTime.</summary>
        public double PlayTimeSeconds => _playTimeS;

        public SaveService(IFileStore store, SaveServiceOptions options = null)
        {
            _store = store ?? throw new ArgumentNullException(nameof(store));
            _options = options ?? new SaveServiceOptions();
        }

        // ------------------------------------------------------------ systems

        /// <summary>Adds a system to every snapshot. Its SaveKey must be unique.</summary>
        public void Register(ISaveable saveable)
        {
            if (saveable == null) throw new ArgumentNullException(nameof(saveable));
            foreach (ISaveable s in _saveables)
            {
                if (ReferenceEquals(s, saveable)) return;
                if (s.SaveKey == saveable.SaveKey) throw new ArgumentException("Two save systems use the key '" + saveable.SaveKey + "'.");
            }
            _saveables.Add(saveable);
        }

        public bool Unregister(ISaveable saveable) => _saveables.Remove(saveable);

        /// <summary>The registered systems, in the order they capture and restore.</summary>
        public IReadOnlyList<ISaveable> Saveables => _saveables;

        // ------------------------------------------------------------ new game and play time

        /// <summary>
        /// Starts a new game document. body: a ready body or null for an empty one;
        /// header: fields to start the header with (difficulty, active_hero ...) or null.
        /// </summary>
        public SaveFile StartNewGame(SaveBody body = null, JObject header = null)
        {
            Current = new SaveFile
            {
                FormatVersion = _options.Migrations.CurrentVersion,
                GameVersion = _options.GameVersion,
                Header = header != null ? (JObject)header.DeepClone() : new JObject(),
                Body = body ?? SaveBody.CreateEmpty(),
            };
            _playTimeS = 0;
            return Current;
        }

        /// <summary>Adds real seconds of play (not while paused in a menu).</summary>
        public void AddPlayTime(double realSeconds)
        {
            if (realSeconds > 0) _playTimeS += realSeconds;
        }

        // ------------------------------------------------------------ ISaveService

        /// <summary>A checkpoint stage starts: write the "checkpoint" slot with this body.missions.active.</summary>
        public void WriteCheckpoint(JObject activeMission)
        {
            if (activeMission == null) throw new ArgumentNullException(nameof(activeMission));
            SaveResult r = Write(SaveSlots.Checkpoint, activeMission);
            if (!r.Ok) Log("checkpoint save failed: " + r.Error);
        }

        /// <summary>Writes the next rotating auto slot (auto_1 -> auto_2 -> auto_3 -> auto_1 ...).</summary>
        public void AutoSave(string reason)
        {
            SaveResult r = Write(NextAutoSlot(), null);
            Log(r.Ok ? "autosave " + r.Slot + " (" + reason + ")" : "autosave failed (" + reason + "): " + r.Error);
        }

        public bool SaveToSlot(string slot) => Write(slot, null).Ok;

        public bool LoadSlot(string slot) => Load(slot).Ok;

        /// <summary>True if the slot has a save (or at least its backup).</summary>
        public bool HasSlot(string slot)
            => SaveSlots.IsValid(slot) && (_store.Exists(SaveSlots.FileName(slot)) || _store.Exists(SaveSlots.BackupName(slot)));

        // ------------------------------------------------------------ writing

        /// <summary>
        /// Snapshot + write in one call. activeMission: for the checkpoint slot, the
        /// body.missions.active to store (null = leave what the systems captured).
        /// </summary>
        public SaveResult Write(string slot, JObject activeMission = null)
        {
            SaveFile file;
            try
            {
                file = Snapshot(slot, activeMission);
            }
            catch (Exception e)
            {
                Log("save snapshot failed for " + slot + ": " + e.Message);
                return new SaveResult { Ok = false, Slot = slot, Error = "snapshot failed: " + e.Message };
            }
            return WriteFile(file);
        }

        /// <summary>
        /// Main-thread part of a save: every system captures into Current.Body, then a separate copy
        /// is made, the header is filled and the checksum sealed. The copy is safe to write on
        /// another thread while the game goes on.
        /// </summary>
        public SaveFile Snapshot(string slot, JObject activeMission = null)
        {
            SaveKind kind = SaveSlots.KindOf(slot);
            if (Current == null) StartNewGame();

            Action capture = () =>
            {
                foreach (ISaveable s in _saveables) s.Capture(Current.Body.Root);
            };
            foreach (ISaveable s in _saveables)
            {
                if (!(s is ISaveFrame frame)) continue;
                Action inner = capture;
                capture = () => frame.AsSaved(inner);
            }
            capture();

            SaveFile file = Current.Clone();
            file.Format = SaveFile.FormatName;
            file.FormatVersion = _options.Migrations.CurrentVersion;
            file.GameVersion = _options.GameVersion;
            if (activeMission != null) file.Body.ActiveMission = (JObject)activeMission.DeepClone();

            JObject h = file.Header;
            h["slot"] = slot;
            h["kind"] = SaveSlots.KindName(kind);
            h["saved_at"] = FormatTime(_options.UtcNow());
            h["play_time_s"] = (long)Math.Floor(_playTimeS);
            int chapter = file.Body.Chapter;
            if (chapter > 0) h["chapter"] = chapter;
            h["platform"] = _options.Platform;
            _options.FillHeader?.Invoke(file);

            file.Seal();
            return file;
        }

        /// <summary>
        /// Writes a sealed save to its slot safely: .tmp first, then the old file becomes .bak,
        /// then .tmp becomes the slot file. If the game stops in the middle, the old save or its
        /// .bak is still there. Safe to call from a worker thread (writes run one at a time).
        /// </summary>
        public SaveResult WriteFile(SaveFile file)
        {
            string slot = file.Slot;
            var result = new SaveResult { Slot = slot, Checksum = file.BodySha256 };
            if (!SaveSlots.IsValid(slot)) { result.Error = "not a save slot: " + slot; return result; }
            if (!string.Equals(file.BodySha256, file.ComputeChecksum(), StringComparison.Ordinal))
            {
                result.Error = "the save is not sealed (checksum does not match the body)";
                return result;
            }

            try
            {
                byte[] bytes = SaveCodec.Encode(file);
                string main = SaveSlots.FileName(slot), bak = SaveSlots.BackupName(slot), tmp = SaveSlots.TempName(slot);
                lock (_writeLock)
                {
                    _store.Write(tmp, bytes);
                    if (_store.Exists(main)) _store.Move(main, bak); // Move replaces the old .bak
                    _store.Move(tmp, main);
                    if (SaveSlots.KindOf(slot) == SaveKind.Auto) _lastAuto = SaveSlots.AutoNumber(slot);
                }
                result.Ok = true;
                result.Bytes = bytes.Length;
                if (bytes.Length > _options.TargetCompressedKb * 1024)
                    Log("save " + slot + " is " + bytes.Length + " bytes, over the " + _options.TargetCompressedKb + " KB target");
            }
            catch (Exception e)
            {
                result.Error = e.Message;
                Log("save " + slot + " failed: " + e.Message);
            }
            return result;
        }

        /// <summary>
        /// The auto slot the next AutoSave writes: the one after the newest autosave
        /// (auto_3 is followed by auto_1). auto_1 when there is none.
        /// </summary>
        public string NextAutoSlot()
        {
            lock (_writeLock)
            {
                if (_lastAuto == 0) _lastAuto = SaveSlots.AutoNumber(NewestAutoSlot() ?? "");
                return SaveSlots.Auto(_lastAuto % SaveSlots.AutoCount + 1);
            }
        }

        /// <summary>The auto slot with the newest saved_at (then the longest play time), or null.</summary>
        public string NewestAutoSlot()
        {
            string best = null;
            string bestTime = null;
            long bestPlay = -1;
            for (int i = 1; i <= SaveSlots.AutoCount; i++)
            {
                string slot = SaveSlots.Auto(i);
                JObject h = SaveCodec.ReadHeader(_store.Read(SaveSlots.FileName(slot)));
                if (h == null) continue;
                string t = h.Value<string>("saved_at") ?? "";
                long play = h.Value<long?>("play_time_s") ?? 0;
                // ISO times "2026-12-03T18:20:00Z" sort as text.
                int c = best == null ? 1 : string.CompareOrdinal(t, bestTime);
                if (c > 0 || (c == 0 && play > bestPlay))
                {
                    best = slot;
                    bestTime = t;
                    bestPlay = play;
                }
            }
            return best;
        }

        /// <summary>Removes a slot with its .bak and .tmp (the checkpoint when a mission ends; suspend after Continue).</summary>
        public bool DeleteSlot(string slot)
        {
            lock (_writeLock)
            {
                bool any = _store.Delete(SaveSlots.FileName(slot));
                any |= _store.Delete(SaveSlots.BackupName(slot));
                any |= _store.Delete(SaveSlots.TempName(slot));
                if (SaveSlots.AutoNumber(slot) == _lastAuto) _lastAuto = 0;
                return any;
            }
        }

        /// <summary>The mission ended: the checkpoint is not needed any more (doc 11 C11.1).</summary>
        public bool ClearCheckpoint() => DeleteSlot(SaveSlots.Checkpoint);

        // ------------------------------------------------------------ loading

        /// <summary>
        /// Reads a slot without touching the game: tries the file, then .bak (then the newest good
        /// autosave if the options allow). Checks the checksum and migrates old formats.
        /// </summary>
        public LoadResult Read(string slot)
        {
            var r = new LoadResult { Slot = slot };
            if (!SaveSlots.IsValid(slot)) { r.Failures.Add(slot + ": not a save slot"); return r; }

            var tries = new List<string> { SaveSlots.FileName(slot), SaveSlots.BackupName(slot) };
            if (_options.FallBackToNewestAuto)
            {
                foreach (string auto in AutoSlotsNewestFirst())
                {
                    if (auto != slot) tries.Add(SaveSlots.FileName(auto));
                }
            }

            for (int i = 0; i < tries.Count; i++)
            {
                SaveFile file = TryReadFile(tries[i], r.Failures, out int steps);
                if (file == null) continue;
                r.Ok = true;
                r.File = file;
                r.LoadedFrom = tries[i];
                r.UsedFallback = i > 0;
                r.MigrationSteps = steps;
                r.Warnings = SaveValidator.Check(file);
                return r;
            }
            return r;
        }

        /// <summary>
        /// Loads a slot into the game: Current becomes the loaded save and every registered system
        /// restores its part (in the order they were registered).
        /// </summary>
        public LoadResult Load(string slot)
        {
            LoadResult r = Read(slot);
            if (!r.Ok) { Log("load " + slot + " failed: " + string.Join("; ", r.Failures)); return r; }
            if (r.UsedFallback) Log("load " + slot + ": used " + r.LoadedFrom + " (" + string.Join("; ", r.Failures) + ")");

            Current = r.File;
            _playTimeS = Current.PlayTimeSeconds;
            try
            {
                foreach (ISaveable s in _saveables) s.Restore(Current.Body.Root);
            }
            catch (Exception e)
            {
                r.Ok = false;
                r.Failures.Add("restore failed: " + e.Message);
                Log("load " + slot + ": a system could not restore: " + e.Message);
            }
            return r;
        }

        /// <summary>The slots that have a save, for the load list (reads only the headers).</summary>
        public List<SlotInfo> ListSlots()
        {
            var list = new List<SlotInfo>();
            foreach (string slot in SaveSlots.All)
            {
                bool main = _store.Exists(SaveSlots.FileName(slot));
                bool bak = _store.Exists(SaveSlots.BackupName(slot));
                if (!main && !bak) continue;
                byte[] bytes = _store.Read(main ? SaveSlots.FileName(slot) : SaveSlots.BackupName(slot));
                list.Add(new SlotInfo
                {
                    Slot = slot,
                    Kind = SaveSlots.KindOf(slot),
                    Header = SaveCodec.ReadHeader(bytes),
                    OnlyBackup = !main,
                });
            }
            return list;
        }

        private SaveFile TryReadFile(string name, List<string> failures, out int steps)
        {
            steps = 0;
            byte[] bytes = _store.Read(name);
            if (bytes == null) { failures.Add(name + ": missing"); return null; }
            try
            {
                SaveFile file = SaveCodec.Decode(bytes);
                if (!file.ChecksumOk) { failures.Add(name + ": checksum does not match (damaged)"); return null; }
                steps = _options.Migrations.Migrate(file);
                if (steps > 0)
                {
                    file.GameVersion = _options.GameVersion;
                    file.Seal(); // the migrated body has a new checksum
                }
                return file;
            }
            catch (SaveFormatException e)
            {
                failures.Add(name + ": " + e.Message);
                return null;
            }
        }

        private List<string> AutoSlotsNewestFirst()
        {
            var items = new List<KeyValuePair<string, string>>();
            for (int i = 1; i <= SaveSlots.AutoCount; i++)
            {
                string slot = SaveSlots.Auto(i);
                JObject h = SaveCodec.ReadHeader(_store.Read(SaveSlots.FileName(slot)));
                if (h != null) items.Add(new KeyValuePair<string, string>(slot, h.Value<string>("saved_at") ?? ""));
            }
            items.Sort((a, b) => string.CompareOrdinal(b.Value, a.Value));
            var result = new List<string>(items.Count);
            foreach (var kv in items) result.Add(kv.Key);
            return result;
        }

        /// <summary>header.saved_at text: "2026-12-03T18:20:00Z" (UTC, whole seconds). A time without a kind is taken as UTC.</summary>
        public static string FormatTime(DateTime utc)
            => (utc.Kind == DateTimeKind.Local ? utc.ToUniversalTime() : utc).ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture);

        private void Log(string message) => _options.Log?.Invoke("[save] " + message);
    }
}
