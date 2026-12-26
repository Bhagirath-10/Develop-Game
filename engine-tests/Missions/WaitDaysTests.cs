using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// wait with params.game_days: the days pass by themselves, one each 2 s, once the goals before it are done; no
    /// player has a bed in a mission (ch07_deed_captive_kings stood still for ever). The same case as preview/test_wait_ends.mjs.
    /// </summary>
    public class WaitDaysTests
    {
        [Fact]
        public void TheDaysPassByThemselves_AfterTheGoalBefore_AndAgainAfterRetry()
        {
            var w = new FakeWorld();
            MissionDb db = MissionDb.FromObjects(new[] { JObject.Parse(@"{
              'schema_version': '1.0', 'id': 'side_test_days', 'kind': 'job', 'title': { 'en': 'Days' },
              'giver': { 'npc': 'npc_x_tester', 'location': 'loc_b', 'blip': { 'icon': 'job' } },
              'availability': { 'repeatable': true },
              'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_tester', 'ask_to_start': false },
              'retry': { 'from': 'checkpoint' }, 'start_stage': 'one', 'stages': [
                { 'id': 'one', 'checkpoint': true, 'objectives': [
                  { 'id': 'hide', 'type': 'go_to', 'hud': { 'en': 'a' }, 'location': 'loc_a', 'radius_m': 5 },
                  { 'id': 'days', 'type': 'wait', 'hud': { 'en': 'b' }, 'params': { 'game_days': 13 } } ],
                  'fail': [ { 'id': 'seen', 'when': { 'type': 'flag', 'flag': 'test.seen', 'equals': true }, 'reason': { 'en': 'seen' } } ], 'next': 'pass' } ] }") });
            Assert.True(db.Errors.Count == 0, string.Join("\n", db.Errors));
            w.Locations["loc_a"] = new WorldPos(5.0, 5.0);
            w.Locations["loc_b"] = new WorldPos(9.0, 9.0);
            w.MovePlayerTo("loc_b", 0, 0);
            using (var r = new MissionRunner(w.Hub, db))
            {
                Assert.True(r.Start("side_test_days"));
                void Run(double s) { for (double t = 0; t < s; t += 0.1) r.Tick(0.1f); }
                int day = w.Hub.Clock.Day;
                Run(30);
                Assert.Equal(day, w.Hub.Clock.Day);          // he is not at the hiding place yet
                w.MovePlayerTo("loc_a", 0, 0);
                Run(10);
                Assert.InRange(w.Hub.Clock.Day - day, 4, 5);
                w.Flags.Set("test.seen", true);
                Run(0.3);
                Assert.Equal(MissionState.Failed, r.State);
                w.Flags.Set("test.seen", false);
                Assert.True(r.Retry());
                day = w.Hub.Clock.Day;
                Run(24);
                Assert.Equal(MissionState.Stage, r.State);
                Run(3);
                Assert.True(r.LastResult.Passed);
                Assert.Equal(13, w.Hub.Clock.Day - day);
            }
        }
    }
}
