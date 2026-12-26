using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Rathayuga.Save;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// A save by hand in the middle of a stage keeps the checkpoint, so he plays the stage again after a load: nothing the
    /// stage gave before the save may be in it, or he has it twice (as in the JS preview: test_last_scene.mjs, "closed in
    /// the last scene").
    /// </summary>
    public class SaveInsideStageTests
    {
        private sealed class Game : System.IDisposable
        {
            public readonly FakeWorld W = new FakeWorld();
            public readonly MissionRunner Runner;
            public readonly SaveService Save;

            public Game(IFileStore store)
            {
                W.Locations["loc_a"] = new WorldPos(5.0, 5.0);
                MissionDb db = MissionDb.FromObjects(new[] { JObject.Parse(@"{
                  'schema_version': '1.0', 'id': 'side_test_save', 'kind': 'job', 'title': { 'en': 'Save' },
                  'giver': { 'npc': 'npc_x_tester', 'location': 'loc_a', 'blip': { 'icon': 'job' } },
                  'availability': { 'repeatable': true },
                  'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_tester', 'ask_to_start': false },
                  'start_stage': 'z',
                  'stages': [
                    { 'id': 'z', 'checkpoint': true, 'on_enter': [ { 'do': 'add_dharma', 'amount': 3 } ],
                      'objectives': [ { 'id': 'w', 'type': 'wait', 'hud': { 'en': 'Wait.' }, 'params': { 'seconds': 1 } } ], 'next': 's' },
                    { 'id': 's', 'checkpoint': true, 'on_enter': [ { 'do': 'add_dharma', 'amount': 5 }, { 'do': 'add_standing', 'org': 'kuru', 'amount': 2 },
                      { 'do': 'add_skill_xp', 'skill': 'archery', 'amount': 20 }, { 'do': 'add_xp', 'amount': 40 }, { 'do': 'add_nishka', 'amount': 1 },
                      { 'do': 'give_item', 'item': 'item_test' }, { 'do': 'set_flag', 'flag': 'job.said', 'value': true } ],
                      'objectives': [ { 'id': 'w2', 'type': 'wait', 'hud': { 'en': 'Wait.' }, 'params': { 'seconds': 5 } } ], 'next': 'pass' } ],
                  'dialogue': [] }") });
                Assert.True(db.Errors.Count == 0, string.Join("\n", db.Errors));
                Runner = new MissionRunner(W.Hub, db);
                Save = new SaveService(store, new SaveServiceOptions());
                Save.StartNewGame();
                // the hero's numbers, as a real game registers them (before the missions: they are read in this order)
                Save.Register(new DelegateSaveable("numbers",
                    b => b["numbers"] = new JObject
                    {
                        ["dharma"] = W.Dharma(null), ["kuru"] = W.Standing(null, "kuru"), ["archery"] = W.SkillXp(null, "archery"),
                        ["xp"] = W.Xp(null), ["nishka"] = W.Nishka(null), ["item"] = W.Count(null, "item_test"),
                    },
                    b =>
                    {
                        W.AddDharma(null, (int)b["numbers"]["dharma"]);
                        W.AddStanding(null, "kuru", (int)b["numbers"]["kuru"]);
                        W.AddSkillXp(null, "archery", (int)b["numbers"]["archery"]);
                        W.AddXp(null, (int)b["numbers"]["xp"]);
                        W.AddNishka(null, (double)b["numbers"]["nishka"]);
                        if ((int)b["numbers"]["item"] > 0) W.Give(null, "item_test", (int)b["numbers"]["item"]);
                    }));
                Save.Register(W.Flags);
                Save.Register(Runner);
            }

            public string Numbers => string.Join(" ", W.Dharma(null), W.Standing(null, "kuru"), W.SkillXp(null, "archery"), W.Xp(null), W.Nishka(null), W.Count(null, "item_test"));

            public void Tick(double seconds)
            {
                for (double t = 0; t < seconds; t += 0.25) Runner.Tick(0.25f);
            }

            public void Dispose() => Runner.Dispose();
        }

        [Theory]
        [InlineData("manual_01")]
        [InlineData("suspend")]
        public void LoadedAgain_NothingIsGivenTwice(string slot)
        {
            var store = new MemoryFileStore();
            string whole;
            using (var g = new Game(store))
            {
                Assert.True(g.Runner.Start("side_test_save"));
                g.Tick(3);
                Assert.Equal("s", g.Runner.Ctx.StageId);
                string before = g.Numbers;
                Assert.Equal("8 2 20 40 1 1", before);
                Assert.True(g.Save.SaveToSlot(slot));
                Assert.Equal(before, g.Numbers); // the game goes on with its own numbers
                Assert.True((bool)g.W.Flags.Get("job.said"));
                g.Tick(6);
                Assert.True(g.Runner.LastResult.Passed);
                whole = g.Numbers;
            }
            using (var g = new Game(store))
            {
                Assert.True(g.Save.LoadSlot(slot));
                Assert.Equal("s", g.Runner.Ctx.StageId);
                Assert.Equal("8 2 20 40 1 1", g.Numbers); // the checkpoint's numbers, and the stage gave its own again
                g.Tick(6);
                Assert.True(g.Runner.LastResult.Passed);
                Assert.Equal(whole, g.Numbers);
            }
        }
    }
}
