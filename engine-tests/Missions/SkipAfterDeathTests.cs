using System.Collections.Generic;
using System.IO;
using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// The player's own death counts like a fail of the stage: after two of them at the same checkpoint he may leave the
    /// part out, he is alive then, and a clock that runs on has time left. Every other fail of the whole mission stays
    /// without Skip. The real mission files.
    /// </summary>
    public class SkipAfterDeathTests
    {
        private sealed class Game : System.IDisposable
        {
            public readonly FakeWorld W = new FakeWorld();
            public readonly MissionRunner Runner;
            private readonly string _id;

            public Game(string id)
            {
                _id = id;
                JObject def = JObject.Parse(File.ReadAllText(TestPaths.InRepo("game", "missions", id + ".json")));
                MissionDb db = MissionDb.FromObjects(new[] { def });
                Assert.True(db.Errors.Count == 0, string.Join("\n", db.Errors));
                foreach (string loc in def.Descendants().OfType<JValue>().Where(v => v.Type == JTokenType.String && ((string)v).StartsWith("loc_")).Select(v => (string)v).Distinct())
                    W.Locations[loc] = new WorldPos(5.0, 5.0);
                Runner = new MissionRunner(W.Hub, db);
            }

            public string Stage => Runner.Ctx?.StageId;

            public void Go(string stage) => Assert.True(Runner.Resume(new JObject { ["id"] = _id, ["checkpoint_stage"] = stage }));

            public void Die()
            {
                Runner.Tick(0.25f);
                Assert.Equal(MissionState.Stage, Runner.State);
                W.Publish(new PlayerDied());
                Runner.Tick(0.25f);
                Assert.Equal(MissionState.Failed, Runner.State);
            }

            public void Dispose() => Runner.Dispose();
        }

        [Fact]
        public void AfterTwoDeaths_SkipIsOffered_HeIsAlive_AndTheNextStageBegins()
        {
            using (var g = new Game("ch10_the_second_summons"))
            {
                g.Go("angry_road");
                g.Die();
                Assert.False(g.Runner.CanSkip);
                Assert.True(g.Runner.Retry());
                Assert.Equal("angry_road", g.Stage);
                g.Die();
                Assert.True(g.Runner.CanSkip);
                Assert.True(g.Runner.Skip());
                Assert.False(g.Runner.Ctx.PlayerDead);
                for (int i = 0; i < 20; i++) g.Runner.Tick(0.25f);
                Assert.Equal("lead_back", g.Stage);
                Assert.Equal(MissionState.Stage, g.Runner.State);
            }
        }

        [Fact]
        public void AClockThatRunsOnIntoTheNextStage_HasHalfOfItsTimeAtLeast()
        {
            using (var g = new Game("ch14_the_first_morning_p"))
            {
                g.Go("dhruva");
                g.Die();
                Assert.True(g.Runner.Retry());
                MissionTimer t = g.Runner.Ctx.Timers["t_dhruva"];
                t.Left = 0.3;
                g.Die();
                Assert.True(g.Runner.Skip());
                t = g.Runner.Ctx.Timers["t_dhruva"];
                Assert.True(t.Running);
                Assert.InRange(t.Left, t.Seconds / 2 - 1, t.Seconds);
                for (int i = 0; i < 8; i++) g.Runner.Tick(0.25f);
                Assert.Equal("dhruva_out", g.Stage);
                Assert.Equal(MissionState.Stage, g.Runner.State);
            }
        }

        // Somebody he must not strike (any of several), one he must protect, leaving: twice, and there is no Skip.
        [Theory]
        [InlineData("npc_hurt_by_player")]
        [InlineData("npc_dead")]
        [InlineData("distance_greater")]
        [InlineData("any")]
        [InlineData("counter_at_least")]
        [InlineData("timer_expired")]
        [InlineData("flag")]
        [InlineData("entity_destroyed")]
        public void EveryOtherFailOfTheWholeMission_IsNeverSkipped(string type)
        {
            JObject def = JObject.Parse(File.ReadAllText(TestPaths.InRepo("game", "missions", "ch10_the_second_summons.json")));
            def["global_fail"] = new JArray(new JObject { ["id"] = "x", ["when"] = When(type), ["reason"] = new JObject { ["en"] = "Lost." } });
            var w = new FakeWorld();
            foreach (string loc in def.Descendants().OfType<JValue>().Where(v => v.Type == JTokenType.String && ((string)v).StartsWith("loc_")).Select(v => (string)v).Distinct())
                w.Locations[loc] = new WorldPos(5.0, 5.0);
            MissionDb db = MissionDb.FromObjects(new[] { def });
            Assert.True(db.Errors.Count == 0, string.Join("\n", db.Errors));
            using (var r = new MissionRunner(w.Hub, db))
            {
                r.Conditions.Register(type, (o, c) => true);
                Assert.True(r.Resume(new JObject { ["id"] = "ch10_the_second_summons", ["checkpoint_stage"] = "angry_road" }));
                for (int i = 1; i <= 3; i++)
                {
                    r.Tick(0.25f);
                    Assert.Equal(MissionState.Failed, r.State);
                    Assert.Equal("x", r.LastResult.FailId);
                    Assert.False(r.CanSkip);
                    if (i < 3) Assert.True(r.Retry());
                }
            }
        }

        private static JObject When(string type)
        {
            var o = new JObject
            {
                ["type"] = type, ["npc"] = "npc_x_pratikamin", ["entity"] = "npc_x_pratikamin", ["meters"] = 1,
                ["counter"] = "n", ["value"] = 1, ["timer"] = "easy_drive", ["flag"] = "f",
            };
            if (type == "any") o["of"] = new JArray(When("npc_dead"));
            return o;
        }
    }
}
