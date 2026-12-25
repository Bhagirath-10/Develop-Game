using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Rathayuga.Save;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// ch10_the_road_to_exile, the real file: the fight and the chase before the great choice may be left out after two
    /// fails; the choice comes all the same, cannot be left out, and its answer is still there after a reload.
    /// </summary>
    public class SkipBeforeTheGreatChoiceTests
    {
        private const string Id = "ch10_the_road_to_exile";

        private sealed class Game : System.IDisposable
        {
            public readonly FakeWorld W = new FakeWorld();
            public readonly MissionRunner Runner;
            public readonly SaveService Save;
            public string Answer;

            public Game(IFileStore store)
            {
                MissionDb db = MissionDb.FromObjects(new[] { JObject.Parse(System.IO.File.ReadAllText(TestPaths.InRepo("game", "missions", Id + ".json"))) });
                Assert.True(db.Errors.Count == 0, string.Join("\n", db.Errors));
                int i = 0;
                foreach (string loc in JObject.Parse(System.IO.File.ReadAllText(TestPaths.InRepo("game", "missions", Id + ".json"))).Descendants()
                    .OfType<JValue>().Where(v => v.Type == JTokenType.String && ((string)v).StartsWith("loc_")).Select(v => (string)v).Distinct())
                    W.Locations[loc] = new WorldPos(5.0 + 0.2 * i++, 5.0);
                Runner = new MissionRunner(W.Hub, db);
                Save = new SaveService(store, new SaveServiceOptions());
                Save.StartNewGame();
                Save.Register(W.Flags);
                Save.Register(Runner);
                W.Hub.Bus.Subscribe<ChoiceOffered>(e => Offered = e);
            }

            public ChoiceOffered? Offered;
            public string Stage => Runner.Ctx?.StageId;

            public void Go(string stage) => Assert.True(Runner.Resume(new JObject { ["id"] = Id, ["checkpoint_stage"] = stage }));

            public void Until(System.Func<bool> done, double seconds, string what)
            {
                for (double t = 0; t < seconds && !done(); t += 0.25)
                {
                    Runner.Tick(0.25f);
                    if (Offered != null && Answer != null)
                    {
                        W.Publish(new PlayerChoseOption { Conversation = Offered.Value.Conversation, ChoiceId = Answer });
                        Offered = null;
                    }
                }
                Assert.True(done(), what + ": " + Stage + " " + Runner.State + " " + string.Join(", ", Runner.Tracker.Active.Select(o => o.Def.Id + " " + o.State)) + " side " + W.Flags.Get("dharma.side") + " offered " + Offered?.Conversation);
            }

            /// <summary>Fails the part twice by its own flag: only then may it be left out.</summary>
            public void FailTwice(string stage, string flag)
            {
                for (int i = 1; i <= 2; i++)
                {
                    Until(() => Stage == stage, 60, "the part begins");
                    Runner.Tick(0.25f);
                    W.Flags.Set(flag, true);
                    Until(() => Runner.State == MissionState.Failed, 5, "the part is lost");
                    Assert.Equal(i == 2, Runner.CanSkip);
                    if (i == 1) Assert.True(Runner.Retry());
                }
                Assert.True(Runner.Skip());
            }

            public void Dispose() => Runner.Dispose();
        }

        [Fact]
        public void TheRiotAndTheChase_MayBeLeftOut_AfterTwoFails()
        {
            using (var g = new Game(new MemoryFileStore()))
            {
                g.Go("the_riot");
                g.FailTwice("the_riot", "ch10.riot_death");
                g.Until(() => g.Stage == "the_gate", 30, "after the riot the gate");
            }
            using (var g = new Game(new MemoryFileStore()))
            {
                g.Go("jeerer");
                g.FailTwice("jeerer_run", "ch10.re_jeerer_gone");
                g.Until(() => g.Stage == "the_mother", 30, "after the chase the way home");
            }
        }

        [Theory]
        [InlineData("pandava", "into_the_forest")]
        [InlineData("kaurava", "the_oath")]
        public void TheGreatChoice_ComesAfterASkip_IsKept_AndIsThereAfterAReload(string side, string next)
        {
            var store = new MemoryFileStore();
            using (var g = new Game(store))
            {
                g.Go("jeerer");
                g.FailTwice("jeerer_run", "ch10.re_jeerer_gone");
                g.Until(() => g.Stage == "the_mother", 30, "after the chase the way home");
                Assert.Null(g.W.Flags.Get("dharma.side"));
                Assert.True(g.Save.SaveToSlot("manual_01"));
            }
            using (var g = new Game(store))
            {
                Assert.True(g.Save.LoadSlot("manual_01"));
                Assert.Equal("the_mother", g.Stage);
                g.Runner.Abort();
                g.Go("the_choice");
                // three falls: the choice itself is never left out
                for (int i = 0; i < 3; i++)
                {
                    g.Runner.Tick(0.25f);
                    typeof(MissionRunner).GetMethod("FailMission", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)
                        .Invoke(g.Runner, new object[] { "x", "x", false });
                    Assert.Equal(MissionState.Failed, g.Runner.State);
                    Assert.False(g.Runner.CanSkip);
                    Assert.False(g.Runner.Skip());
                    Assert.True(g.Runner.Retry());
                }
                g.W.MovePlayerTo("loc_great_banyan_kuru");
                g.Answer = side;
                g.Until(() => g.Runner.Tracker.Active.Any(o => o.Def.Id == "choose_side" && o.State == ObjectiveState.Active), 5, "he is at the banyan");
                g.W.Publish(new TalkedTo { NpcId = "npc_o_bhadra", EntityId = g.W.LiveNpc("npc_o_bhadra").EntityId });
                g.Until(() => g.Stage == next, 120, "the way he chose");
                Assert.Equal(side, (string)g.W.Flags.Get("dharma.side"));
                Assert.True(g.Save.SaveToSlot("manual_01"));
            }
            using (var g = new Game(store))
            {
                Assert.True(g.Save.LoadSlot("manual_01"));
                Assert.Equal(next, g.Stage);
                Assert.Equal(side, (string)g.W.Flags.Get("dharma.side"));
            }
        }
    }
}
