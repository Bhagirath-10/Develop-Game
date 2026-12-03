using System;
using System.Collections.Generic;
using System.IO;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Save;
using Xunit;

namespace Rathayuga.Tests.Save
{
    /// <summary>SaveService: slots, safe writing, .bak fallback, rotation, systems, migrators (doc 11 C11, doc 14 B10).</summary>
    public class SaveServiceTests
    {
        private static readonly DateTime T0 = new DateTime(2026, 12, 3, 18, 20, 0, DateTimeKind.Utc);

        /// <summary>A service over memory files whose clock moves one minute per save.</summary>
        private static SaveService NewService(MemoryFileStore store, List<string> log = null)
        {
            DateTime now = T0;
            var options = new SaveServiceOptions
            {
                UtcNow = () => { now = now.AddMinutes(1); return now; },
                Log = log == null ? (Action<string>)null : log.Add,
            };
            return new SaveService(store, options);
        }

        /// <summary>The example save put into a slot as plain JSON (the codec reads plain JSON too).</summary>
        private static MemoryFileStore StoreWithExample(string slot = "manual_03")
        {
            var store = new MemoryFileStore();
            store.Write(SaveSlots.FileName(slot), SaveFileTests.ExampleBytes());
            return store;
        }

        private static string BodyText(SaveFile f) => CanonicalJson.Write(f.Body.Root);

        [Fact]
        public void Example_LoadThenSave_KeepsTheBodyAndChecksum()
        {
            var store = StoreWithExample();
            var svc = NewService(store);
            SaveFile example = SaveFileTests.LoadExample();

            LoadResult r = svc.Load("manual_03");
            Assert.True(r.Ok, string.Join("; ", r.Failures));
            Assert.False(r.UsedFallback);
            Assert.Empty(r.Warnings);
            Assert.Equal(41234, svc.PlayTimeSeconds);

            Assert.True(svc.SaveToSlot("manual_05"));
            SaveFile again = SaveCodec.Decode(store.Read("manual_05.rysave"));
            Assert.Equal(BodyText(example), BodyText(again));
            Assert.Equal(example.BodySha256, again.BodySha256);
            Assert.True(again.ChecksumOk);

            // The header is new: slot, kind, time; the rest is kept.
            Assert.Equal("manual_05", again.Slot);
            Assert.Equal("manual", again.Kind);
            Assert.Equal("2026-12-03T18:21:00Z", again.SavedAt);
            Assert.Equal(41234, again.PlayTimeSeconds);
            Assert.Equal("p_vasanti", (string)again.Header["active_hero"]);
            Assert.Equal("yoddha", (string)again.Header["difficulty"]);
            Assert.Empty(SaveValidator.Check(again));
            // No left-over temp file.
            Assert.False(store.Exists("manual_05.rysave.tmp"));
        }

        [Fact]
        public void SecondSave_MovesTheOldFileToBak()
        {
            var store = StoreWithExample();
            var svc = NewService(store);
            Assert.True(svc.LoadSlot("manual_03"));
            Assert.True(svc.SaveToSlot("manual_01"));
            byte[] first = store.Read("manual_01.rysave");
            Assert.False(store.Exists("manual_01.rysave.bak"));

            svc.Current.Body.Stats["arrows_shot"] = 900;
            Assert.True(svc.SaveToSlot("manual_01"));
            Assert.Equal(first, store.Read("manual_01.rysave.bak"));
            Assert.Equal(900, (int)SaveCodec.Decode(store.Read("manual_01.rysave")).Body.Stats["arrows_shot"]);
        }

        [Fact]
        public void CorruptFile_FallsBackToBak()
        {
            var store = StoreWithExample();
            var log = new List<string>();
            var svc = NewService(store, log);
            svc.LoadSlot("manual_03");
            svc.Current.Body.Stats["arrows_shot"] = 1;
            svc.SaveToSlot("manual_02");
            svc.Current.Body.Stats["arrows_shot"] = 2;
            svc.SaveToSlot("manual_02"); // the first one is now manual_02.rysave.bak

            // Break the main file: cut it in half.
            byte[] good = store.Read("manual_02.rysave");
            byte[] half = new byte[good.Length / 2];
            Array.Copy(good, half, half.Length);
            store.Write("manual_02.rysave", half);

            var svc2 = NewService(store, log);
            LoadResult r = svc2.Load("manual_02");
            Assert.True(r.Ok);
            Assert.True(r.UsedFallback);
            Assert.Equal("manual_02.rysave.bak", r.LoadedFrom);
            Assert.Equal(1, (int)svc2.Current.Body.Stats["arrows_shot"]);
            Assert.Contains(r.Failures, f => f.StartsWith("manual_02.rysave:", StringComparison.Ordinal));
            Assert.Contains(log, l => l.Contains("used manual_02.rysave.bak"));
        }

        [Fact]
        public void TamperedBody_FailsTheChecksum_AndFallsBackToBak()
        {
            var store = StoreWithExample();
            var svc = NewService(store);
            svc.LoadSlot("manual_03");
            svc.SaveToSlot("manual_04");
            svc.SaveToSlot("manual_04");

            // A good gzip with good JSON, but the body was changed after the checksum.
            SaveFile f = SaveCodec.Decode(store.Read("manual_04.rysave"));
            f.Body.Hero("p_sainik")["purse"]["nishka"] = 99999;
            store.Write("manual_04.rysave", SaveCodec.Encode(f));

            LoadResult r = NewService(store).Load("manual_04");
            Assert.True(r.Ok);
            Assert.Equal("manual_04.rysave.bak", r.LoadedFrom);
            Assert.Contains(r.Failures, x => x.Contains("checksum"));
            Assert.Equal(23, (int)r.File.Body.Hero("p_sainik")["purse"]["nishka"]);
        }

        [Fact]
        public void BothBroken_FallsBackToTheNewestAutosave_ThenFails()
        {
            var store = StoreWithExample();
            var svc = NewService(store);
            svc.LoadSlot("manual_03");
            svc.Current.Body.Stats["which"] = 1;
            svc.AutoSave("test");            // auto_1
            svc.Current.Body.Stats["which"] = 2;
            svc.AutoSave("test");            // auto_2 (newest)
            store.Write("manual_07.rysave", new byte[] { 1, 2, 3 });
            store.Write("manual_07.rysave.bak", new byte[] { 4, 5, 6 });

            LoadResult r = NewService(store).Load("manual_07");
            Assert.True(r.Ok);
            Assert.Equal("auto_2.rysave", r.LoadedFrom);
            Assert.Equal(2, (int)r.File.Body.Stats["which"]);

            var strict = new SaveService(store, new SaveServiceOptions { FallBackToNewestAuto = false });
            LoadResult r2 = strict.Load("manual_07");
            Assert.False(r2.Ok);
            Assert.Equal(2, r2.Failures.Count);
            Assert.Null(strict.Current);
        }

        [Fact]
        public void MissingSlot_DoesNotLoad()
        {
            var svc = new SaveService(new MemoryFileStore(), new SaveServiceOptions { FallBackToNewestAuto = false });
            Assert.False(svc.HasSlot("manual_09"));
            Assert.False(svc.LoadSlot("manual_09"));
            Assert.False(svc.LoadSlot("not_a_slot"));
            Assert.False(svc.SaveToSlot("manual_17"));
        }

        [Fact]
        public void AutoSlots_Rotate_1_2_3_1()
        {
            var store = StoreWithExample();
            var svc = NewService(store);
            svc.LoadSlot("manual_03");
            var order = new List<string>();
            for (int i = 0; i < 5; i++)
            {
                order.Add(svc.NextAutoSlot());
                svc.Current.Body.Stats["auto_no"] = i;
                svc.AutoSave("mission passed");
            }
            Assert.Equal(new[] { "auto_1", "auto_2", "auto_3", "auto_1", "auto_2" }, order);
            Assert.Equal(3, (int)SaveCodec.Decode(store.Read("auto_1.rysave")).Body.Stats["auto_no"]);
            Assert.Equal(4, (int)SaveCodec.Decode(store.Read("auto_2.rysave")).Body.Stats["auto_no"]);
            Assert.Equal(2, (int)SaveCodec.Decode(store.Read("auto_3.rysave")).Body.Stats["auto_no"]);
            Assert.Equal("auto", SaveCodec.Decode(store.Read("auto_3.rysave")).Kind);

            // A new service (next game start) continues after the newest autosave on disk.
            var later = NewService(store);
            Assert.Equal("auto_2", later.NewestAutoSlot());
            Assert.Equal("auto_3", later.NextAutoSlot());
        }

        [Fact]
        public void Checkpoint_StoresTheActiveMission_AndIsDeletedAtTheEnd()
        {
            var store = StoreWithExample();
            var svc = NewService(store);
            svc.LoadSlot("manual_03");
            var active = new JObject
            {
                ["id"] = "ch01_school_of_arms",
                ["checkpoint_stage"] = "range",
                ["timers"] = new JObject { ["t_left"] = 90.5 },
                ["counters"] = new JObject { ["hits"] = 2 },
                ["flags"] = new JObject { ["seen"] = false },
            };
            svc.WriteCheckpoint(active);

            Assert.True(svc.HasSlot("checkpoint"));
            SaveFile cp = SaveCodec.Decode(store.Read("checkpoint.rysave"));
            Assert.Equal("checkpoint", cp.Kind);
            Assert.Equal("range", (string)cp.Body.ActiveMission["checkpoint_stage"]);
            Assert.Equal(90.5, (double)cp.Body.ActiveMission["timers"]["t_left"]);
            Assert.True(cp.ChecksumOk);
            Assert.Empty(SaveValidator.Check(cp));
            // The game's own document is not changed by the checkpoint call.
            Assert.Null(svc.Current.Body.ActiveMission);

            Assert.True(svc.ClearCheckpoint());
            Assert.False(svc.HasSlot("checkpoint"));
        }

        [Fact]
        public void Systems_CaptureAndRestore_InTheBody()
        {
            var store = StoreWithExample();
            var svc = NewService(store);
            GameClock clock = GameClock.FromWeather(TestPaths.Data.LoadObject("world/weather.json"), 1, 0, "vasanta");
            svc.Register(new ClockSaveable(clock));
            int restoredArrows = -1;
            svc.Register(new DelegateSaveable("stats",
                body => body["stats"]["arrows_shot"] = 1000,
                body => restoredArrows = (int)body["stats"]["arrows_shot"]));

            Assert.True(svc.LoadSlot("manual_03"));
            // The clock now has the example's day 61, minute 1215, varsha.
            Assert.Equal(61, clock.Day);
            Assert.Equal(1215, clock.MinuteOfDay);
            Assert.Equal("varsha", clock.SeasonId);
            Assert.Equal(812, restoredArrows);

            clock.AdvanceGameMinutes(30); // 20:45 -> 21:15
            Assert.True(svc.SaveToSlot("suspend"));
            SaveFile s = SaveCodec.Decode(store.Read("suspend.rysave"));
            Assert.Equal("suspend", s.Kind);
            Assert.Equal(1245, (int)s.Body.World["minute"]);
            Assert.Equal(1000, (int)s.Body.Stats["arrows_shot"]);
            Assert.Equal("drizzle", (string)s.Body.World["weather"]); // a field the clock does not know stays (example_save.json)
            Assert.Throws<ArgumentException>(() => svc.Register(new DelegateSaveable("clock", null, null)));
        }

        [Fact]
        public void UnknownFields_SurviveLoadAndSave()
        {
            SaveFile f = SaveFileTests.LoadExample();
            f.Body.Root["future_system"] = new JObject { ["k"] = "v" };
            f.Body.World["future_field"] = 7;
            f.Header["future_header"] = 1.5;
            f.Extra["future_top"] = "t";
            f.Seal();
            var store = new MemoryFileStore();
            store.Write("manual_08.rysave", SaveCodec.Encode(f));

            var svc = NewService(store);
            svc.Register(new DelegateSaveable("world", b => b["world"]["day"] = 62, null));
            Assert.True(svc.LoadSlot("manual_08"));
            Assert.True(svc.SaveToSlot("manual_09"));

            SaveFile back = SaveCodec.Decode(store.Read("manual_09.rysave"));
            Assert.Equal("v", (string)back.Body.Root["future_system"]["k"]);
            Assert.Equal(7, (int)back.Body.World["future_field"]);
            Assert.Equal(62, (int)back.Body.World["day"]);
            Assert.Equal(1.5, (double)back.Header["future_header"]);
            Assert.Equal("t", (string)back.Extra["future_top"]);
            Assert.True(back.ChecksumOk);
        }

        [Fact]
        public void CrashBeforeTheLastRename_StillLoadsTheOldSave()
        {
            var store = StoreWithExample();
            var svc = NewService(store);
            svc.LoadSlot("manual_03");
            svc.Current.Body.Stats["n"] = 1;
            Assert.True(svc.SaveToSlot("manual_10"));

            // The game is killed after the old file became .bak, before .tmp became the slot.
            store.BeforeMove = (from, to) => { if (from.EndsWith(".tmp", StringComparison.Ordinal)) throw new IOException("power cut"); };
            svc.Current.Body.Stats["n"] = 2;
            Assert.False(svc.SaveToSlot("manual_10"));
            store.BeforeMove = null;
            Assert.False(store.Exists("manual_10.rysave"));
            Assert.True(svc.HasSlot("manual_10"));

            LoadResult r = NewService(store).Load("manual_10");
            Assert.True(r.Ok);
            Assert.Equal("manual_10.rysave.bak", r.LoadedFrom);
            Assert.Equal(1, (int)r.File.Body.Stats["n"]);

            // The next save works again and leaves no .tmp behind.
            Assert.True(svc.SaveToSlot("manual_10"));
            Assert.False(store.Exists("manual_10.rysave.tmp"));
            Assert.Equal(2, (int)SaveCodec.Decode(store.Read("manual_10.rysave")).Body.Stats["n"]);
        }

        [Fact]
        public void Migrators_RunInOrder_AndTheChecksumIsResealed()
        {
            var store = StoreWithExample("manual_03"); // format_version 1
            var migrations = new SaveMigrations(3)
                .Add(1, f => f.Body.World["season_day"] = 5)                        // v1 -> v2
                .Add(2, f => f.Body.Stats["km_total"] = (double)f.Body.Stats["km_on_foot"] + (double)f.Body.Stats["km_by_chariot"]); // v2 -> v3
            var svc = new SaveService(store, new SaveServiceOptions { Migrations = migrations, GameVersion = "0.2.0" });

            LoadResult r = svc.Load("manual_03");
            Assert.True(r.Ok, string.Join("; ", r.Failures));
            Assert.Equal(2, r.MigrationSteps);
            Assert.Equal(3, svc.Current.FormatVersion);
            Assert.Equal(5, (int)svc.Current.Body.World["season_day"]);
            Assert.Equal(59.7, (double)svc.Current.Body.Stats["km_total"], 6);
            Assert.True(svc.Current.ChecksumOk);

            Assert.True(svc.SaveToSlot("manual_11"));
            SaveFile back = SaveCodec.Decode(store.Read("manual_11.rysave"));
            Assert.Equal(3, back.FormatVersion);
            Assert.Equal("0.2.0", back.GameVersion);

            // A save from a newer format cannot be read by an older build.
            var old = new SaveService(store, new SaveServiceOptions { FallBackToNewestAuto = false });
            LoadResult r2 = old.Load("manual_11");
            Assert.False(r2.Ok);
            Assert.Contains(r2.Failures, x => x.Contains("newer game"));
        }

        [Fact]
        public void Migrations_RefuseGapsAndDoubles()
        {
            var m = new SaveMigrations(3).Add(1, f => { });
            Assert.False(m.CanMigrate(1));
            Assert.True(m.CanMigrate(3));
            Assert.Throws<ArgumentException>(() => m.Add(1, f => { }));
            Assert.Throws<ArgumentException>(() => m.Add(3, f => { }));
            var file = SaveFileTests.LoadExample();
            Assert.Throws<SaveFormatException>(() => m.Migrate(file));
        }

        [Fact]
        public void NewGame_WithoutALoad_WritesAValidLookingFile()
        {
            var store = new MemoryFileStore();
            var svc = new SaveService(store, new SaveServiceOptions
            {
                UtcNow = () => T0,
                FillHeader = f =>
                {
                    f.Header["active_hero"] = "p_sainik";
                    f.Header["place"] = "hastinapura";
                    f.Header["region"] = "hastinapura";
                    f.Header["percent"] = 0.0;
                    f.Header["difficulty"] = "yoddha";
                },
            });
            svc.StartNewGame();
            svc.Current.Body.World["chapter"] = 1;
            svc.AddPlayTime(12.7);
            Assert.True(svc.SaveToSlot("manual_01"));

            SaveFile f2 = SaveCodec.Decode(store.Read("manual_01.rysave"));
            Assert.True(f2.ChecksumOk);
            Assert.Equal(12, f2.PlayTimeSeconds);
            Assert.Equal(1, (int)f2.Header["chapter"]);
            Assert.Equal("pc", (string)f2.Header["platform"]);
            Assert.Equal("2026-12-03T18:20:00Z", f2.SavedAt);
            Assert.Equal(JTokenType.Null, f2.Body.Missions["active"].Type);
        }

        [Fact]
        public void ListSlots_ReadsHeadersOnly()
        {
            var store = StoreWithExample();
            var svc = NewService(store);
            svc.LoadSlot("manual_03");
            svc.AutoSave("x");
            store.Write("manual_12.rysave", new byte[] { 9, 9, 9 });

            List<SlotInfo> list = svc.ListSlots();
            Assert.Equal(new[] { "manual_03", "manual_12", "auto_1" }, list.ConvertAll(s => s.Slot).ToArray());
            Assert.Equal("p_vasanti", (string)list[0].Header["active_hero"]);
            Assert.Null(list[1].Header); // damaged
            Assert.Equal(SaveKind.Auto, list[2].Kind);
        }

        [Fact]
        public async System.Threading.Tasks.Task SnapshotOnMainThread_WriteOnWorkerThread()
        {
            var store = StoreWithExample();
            var svc = NewService(store);
            svc.LoadSlot("manual_03");
            SaveFile snap = svc.Snapshot("suspend");
            // The game goes on and changes its document while the worker writes.
            var task = System.Threading.Tasks.Task.Run(() => svc.WriteFile(snap));
            svc.Current.Body.Stats["arrows_shot"] = 5;
            SaveResult res = await task;
            Assert.True(res.Ok, res.Error);
            Assert.Equal(812, (int)SaveCodec.Decode(store.Read("suspend.rysave")).Body.Stats["arrows_shot"]);

            // An unsealed change is refused (the checksum would be wrong on disk).
            snap.Body.Stats["arrows_shot"] = 1;
            Assert.False(svc.WriteFile(snap).Ok);
        }
    }
}
