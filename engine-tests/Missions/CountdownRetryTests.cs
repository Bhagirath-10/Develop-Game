using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// A countdown that runs on over a checkpoint: Retry gives back what was left when the stage began, but never
    /// less than half of its full time. The same cases as preview/test_countdown.mjs.
    /// </summary>
    public class CountdownRetryTests
    {
        private static MissionRunner Start(FakeWorld w, int full, int spent, string secondEnter = "")
        {
            MissionDb db = MissionDb.FromObjects(new[] { JObject.Parse(@"{
              'schema_version': '1.0', 'id': 'side_test_countdown', 'kind': 'job', 'title': { 'en': 'Countdown' },
              'giver': { 'npc': 'npc_x_tester', 'location': 'loc_a', 'blip': { 'icon': 'job' } },
              'availability': { 'repeatable': true },
              'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_tester', 'ask_to_start': false },
              'retry': { 'from': 'checkpoint' }, 'start_stage': 'one', 'stages': [
                { 'id': 'one', 'checkpoint': true, 'on_enter': [ { 'do': 'start_timer', 'timer': 't', 'seconds': " + full + @" } ],
                  'objectives': [ { 'id': 'a', 'type': 'wait', 'hud': { 'en': 'a' }, 'params': { 'seconds': " + spent + @" } } ], 'next': 'two' },
                { 'id': 'two', 'checkpoint': true, 'on_enter': [ " + secondEnter + @" ],
                  'objectives': [ { 'id': 'b', 'type': 'wait', 'hud': { 'en': 'b' }, 'params': { 'seconds': 999 } } ],
                  'fail': [ { 'id': 'late', 'when': { 'type': 'timer_expired', 'timer': 't' }, 'reason': { 'en': 'late' } } ], 'next': 'pass' } ] }") });
            Assert.True(db.Errors.Count == 0, string.Join("\n", db.Errors));
            w.Locations["loc_a"] = new WorldPos(5.0, 5.0);
            var r = new MissionRunner(w.Hub, db);
            Assert.True(r.Start("side_test_countdown"));
            return r;
        }

        private static void Until(MissionRunner r, System.Func<bool> done)
        {
            for (int i = 0; i < 4000 && !done(); i++) r.Tick(0.1f);
            Assert.True(done());
        }

        private static double Left(MissionRunner r) => r.Ctx.Timers["t"].Left;

        [Theory]
        [InlineData(60, 55, 30)] // he came with about 5 s: half of the full time
        [InlineData(60, 10, 49)] // he came with about 50 s: as much again
        public void Retry_GivesBackWhatWasLeft_ButAtLeastHalf(int full, int spent, double atLeast)
        {
            using (var r = Start(new FakeWorld(), full, spent))
            {
                Until(r, () => r.Ctx.StageId == "two");
                double came = Left(r);
                Assert.InRange(came, 0, full - spent + 0.5); // the running countdown itself is not changed
                for (int i = 0; i < 2; i++)
                {
                    Until(r, () => r.State == MissionState.Failed);
                    Assert.Equal("late", r.LastResult.FailId);
                    Assert.True(r.Retry());
                    Assert.InRange(Left(r), atLeast - 0.5, System.Math.Max(came, full / 2.0) + 0.01);
                }
            }
        }

        [Fact]
        public void ACountdownStartedInTheStageItself_StartsAgainAtItsFullTime()
        {
            using (var r = Start(new FakeWorld(), 60, 40, "{ 'do': 'start_timer', 'timer': 't', 'seconds': 20 }"))
            {
                Until(r, () => r.State == MissionState.Failed);
                Assert.True(r.Retry());
                Assert.InRange(Left(r), 19.5, 20);
            }
        }

        [Fact]
        public void ALoadedSave_GivesAtLeastHalfOfTheTimeTheMissionStartsItWith()
        {
            using (var r = Start(new FakeWorld(), 60, 55))
            {
                Until(r, () => r.Ctx.StageId == "two");
                JObject saved = r.Ctx.ToActiveJson();
                Assert.InRange((double)saved["timers"]["t"], 0, 5.5);
                r.Ctx.ApplyActiveJson(saved);
                Assert.Equal(30, Left(r), 3);
            }
        }
    }
}
