using System;
using System.IO;
using Newtonsoft.Json.Linq;
using Rathayuga.Save;
using Xunit;

namespace Rathayuga.Tests.Save
{
    /// <summary>Slot names (doc 11 C11.1), the file stores and the autosave timer.</summary>
    public class SaveSlotsAndStoresTests
    {
        [Fact]
        public void SlotNames_FollowTheSchemaPattern()
        {
            Assert.Equal(16 + 3 + 2, SaveSlots.All.Count);
            Assert.Equal("manual_01", SaveSlots.Manual(1));
            Assert.Equal("manual_16", SaveSlots.Manual(16));
            Assert.Equal("auto_3", SaveSlots.Auto(3));
            foreach (string ok in new[] { "manual_01", "manual_09", "manual_10", "manual_16", "auto_1", "auto_3", "checkpoint", "suspend" })
                Assert.True(SaveSlots.IsValid(ok), ok);
            foreach (string bad in new[] { "manual_00", "manual_17", "manual_1", "manual_xx", "auto_0", "auto_4", "auto_10", "Checkpoint", "", null, "../x" })
                Assert.False(SaveSlots.IsValid(bad), bad ?? "null");

            // The pattern of save.schema.json header.slot says the same for every name we make.
            var schema = TestPaths.Data.LoadObject("schema/save.schema.json");
            string pattern = (string)schema["properties"]["header"]["properties"]["slot"]["pattern"];
            var re = new System.Text.RegularExpressions.Regex(pattern);
            foreach (string s in SaveSlots.All) Assert.Matches(re, s);
            Assert.DoesNotMatch(re, "manual_17");
        }

        [Fact]
        public void Kinds_AndFileNames()
        {
            Assert.Equal(SaveKind.Manual, SaveSlots.KindOf("manual_05"));
            Assert.Equal(SaveKind.Auto, SaveSlots.KindOf("auto_2"));
            Assert.Equal(SaveKind.Checkpoint, SaveSlots.KindOf("checkpoint"));
            Assert.Equal(SaveKind.Suspend, SaveSlots.KindOf("suspend"));
            Assert.Equal("auto", SaveSlots.KindName(SaveKind.Auto));
            Assert.Equal(2, SaveSlots.AutoNumber("auto_2"));
            Assert.Equal(0, SaveSlots.AutoNumber("manual_02"));
            Assert.Equal("manual_03.rysave", SaveSlots.FileName("manual_03"));
            Assert.Equal("manual_03.rysave.bak", SaveSlots.BackupName("manual_03"));
            Assert.Equal("manual_03.rysave.tmp", SaveSlots.TempName("manual_03"));
            Assert.Equal("manual_03.webp", SaveSlots.ThumbnailName("manual_03"));
            Assert.Throws<ArgumentException>(() => SaveSlots.FileName("bad"));

            // The counts agree with ui.json "save".
            JObject save = (JObject)TestPaths.Data.LoadObject("ui/ui.json")["save"];
            Assert.Equal(SaveSlots.ManualCount, (int)save["manual_slots"]);
            Assert.Equal(SaveSlots.AutoCount, (int)save["auto_slots"]);
        }

        [Fact]
        public void FolderStore_WritesMovesAndDeletes()
        {
            string dir = Path.Combine(Path.GetTempPath(), "rathayuga-save-test-" + Guid.NewGuid().ToString("N"));
            try
            {
                var store = new FolderFileStore(dir);
                store.Write("a.rysave", new byte[] { 1, 2 });
                store.Write("b.rysave", new byte[] { 3 });
                Assert.True(store.Move("a.rysave", "b.rysave")); // replaces b
                Assert.False(store.Exists("a.rysave"));
                Assert.Equal(new byte[] { 1, 2 }, store.Read("b.rysave"));
                Assert.False(store.Move("missing", "x"));
                Assert.Null(store.Read("missing"));
                Assert.Equal(new[] { "b.rysave" }, store.List());
                Assert.True(store.Delete("b.rysave"));
                Assert.False(store.Delete("b.rysave"));
                Assert.Throws<ArgumentException>(() => store.Write("../evil", new byte[0]));
                Assert.Throws<ArgumentException>(() => store.Read("sub/x"));
            }
            finally
            {
                if (Directory.Exists(dir)) Directory.Delete(dir, true);
            }
        }

        [Fact]
        public void FolderStore_WithTheSaveService_RoundTripsTheExample()
        {
            string dir = Path.Combine(Path.GetTempPath(), "rathayuga-save-test-" + Guid.NewGuid().ToString("N"));
            try
            {
                var store = new FolderFileStore(dir);
                store.Write("manual_03.rysave", SaveFileTests.ExampleBytes());
                var svc = new SaveService(store);
                Assert.True(svc.LoadSlot("manual_03"));
                Assert.True(svc.SaveToSlot("manual_03")); // same slot: the plain example becomes the .bak
                Assert.True(File.Exists(Path.Combine(dir, "manual_03.rysave.bak")));
                Assert.False(File.Exists(Path.Combine(dir, "manual_03.rysave.tmp")));
                SaveFile back = SaveCodec.Decode(File.ReadAllBytes(Path.Combine(dir, "manual_03.rysave")));
                Assert.Equal(SaveFileTests.LoadExample().BodySha256, back.BodySha256);
                Assert.True(back.ChecksumOk);
            }
            finally
            {
                if (Directory.Exists(dir)) Directory.Delete(dir, true);
            }
        }

        [Fact]
        public void MemoryStore_GivesCopies()
        {
            var store = new MemoryFileStore();
            byte[] data = { 1, 2, 3 };
            store.Write("x", data);
            data[0] = 9;
            byte[] read = store.Read("x");
            Assert.Equal(1, read[0]);
            read[1] = 9;
            Assert.Equal(2, store.Read("x")[1]);
        }

        [Fact]
        public void AutoSaveTimer_Every8Minutes_WhenSafe()
        {
            AutoSaveTimer t = AutoSaveTimer.FromUi(TestPaths.Data.LoadObject("ui/ui.json"));
            Assert.Equal(480, t.EverySeconds);
            Assert.Equal(300, t.MinGapSeconds);
            Assert.False(t.Tick(479, true));
            Assert.True(t.GapPassed); // 479 s is more than the 300 s gap
            Assert.False(t.Tick(2, false)); // time is up but not safe: wait
            Assert.True(t.Tick(0.016, true));
            t.MarkSaved();
            Assert.False(t.GapPassed);
            Assert.False(t.Tick(100, true));
        }
    }
}
