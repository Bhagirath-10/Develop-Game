using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// Fights in groups (params.groups), men taken unseen (params.quiet, alarm_flag) and two ways to choose from by doing
    /// (params.way). The same rules as preview/test_mission_fights.mjs.
    /// </summary>
    public class MissionFightsTests
    {
        private const string Guards = "{ 'do': 'spawn_npc', 'id': 'guards_1', 'model': 'soldier', 'location': 'loc_a' }, { 'do': 'spawn_npc', 'id': 'guards_2', 'model': 'soldier', 'location': 'loc_a' }";
        private const string Quiet = "{ 'id': 'quiet', 'type': 'defeat', 'hud': { 'en': 'From behind.' }, 'target': 'guards', 'count': 2, 'params': { 'quiet': true, 'alarm_flag': 'test.alarm', 'way': 'a', 'detect_meter_s': 2 } }";
        private const string Loud = "{ 'id': 'loud', 'type': 'defeat', 'hud': { 'en': 'Fight.' }, 'target': 'guards', 'params': { 'way': 'b', 'groups': [ { 'count': 2 }, { 'count': 3, 'from': 'loc_b', 'after_felled': 2 } ] } }";

        private static (FakeWorld, MissionRunner) Start(string objectives, string more = "")
        {
            var w = new FakeWorld();
            w.Locations["loc_a"] = new WorldPos(5.0, 5.0);
            w.Locations["loc_b"] = new WorldPos(5.5, 5.0);
            w.PlayerPosition = new WorldPos(4.0, 5.0);
            MissionDb db = MissionDb.FromObjects(new[] { JObject.Parse(@"{
              'schema_version': '1.0', 'id': 'side_test_fights', 'kind': 'job', 'title': { 'en': 'Fights' },
              'giver': { 'npc': 'npc_x_tester', 'location': 'loc_a', 'blip': { 'icon': 'job' } }, 'availability': { 'repeatable': true },
              'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_tester', 'ask_to_start': false }, 'start_stage': 's',
              'stages': [ { 'id': 's', 'on_enter': [ " + Guards + " ], " + more + " 'objectives': [ " + objectives + " ], 'next': 'pass' } ] }") });
            Assert.True(db.Errors.Count == 0, string.Join("\n", db.Errors));
            var r = new MissionRunner(w.Hub, db);
            Assert.True(r.Start("side_test_fights"));
            Tick(r);
            Assert.Equal("s", r.Ctx.StageId);
            return (w, r);
        }

        private static void Tick(MissionRunner r) { for (int i = 0; i < 6; i++) r.Tick(0.25f); }
        private static void Fell(FakeWorld w, MissionRunner r, int n) { for (int i = 0; i < n; i++) w.Publish(new NpcDown { Tag = "guards" }); Tick(r); }
        private static bool Passed(MissionRunner r) => r.State == MissionState.Idle && r.LastResult != null && r.LastResult.Passed;

        [Fact]
        public void WithoutACount_AllGroupsAreToBeFelled_AndACountIsKept()
        {
            string groups = "'params': { 'groups': [ { 'count': 2 }, { 'count': 3, 'after_felled': 1 } ] } }";
            foreach (int count in new[] { 0, 4 })
            {
                (FakeWorld w, MissionRunner r) = Start("{ 'id': 'f', 'type': 'defeat', 'hud': { 'en': 'x' }, 'target': 'guards', " + (count > 0 ? "'count': " + count + ", " : "") + groups);
                using (r)
                {
                    Fell(w, r, (count > 0 ? count : 5) - 1);
                    Assert.False(Passed(r));
                    Assert.Equal(1, ((DefeatObjective)r.Tracker.Active[0]).Left);
                    Fell(w, r, 1);
                    Assert.True(Passed(r));
                }
            }
        }

        [Fact]
        public void BothWaysStandOnTheScreen_AndSeen_TheQuietOneIsClosed_TheLoudOneGoesOn()
        {
            (FakeWorld w, MissionRunner r) = Start(Quiet + ", " + Loud, "'complete_when': 'any',");
            using (r)
            {
                Assert.Equal("From behind. / Fight.", r.Tracker.HudText);
                w.Publish(new WatcherAlert { WatcherEntityId = r.Ctx.EntityIdOf("guards_1"), Meter = 0.6f });
                Tick(r);
                Assert.False(FlagValues.IsTruthy(w.Flags.Get("test.alarm")));
                w.Publish(new WatcherAlert { WatcherEntityId = r.Ctx.EntityIdOf("guards_1"), Meter = 1f });
                Tick(r);
                Assert.True(FlagValues.IsTruthy(w.Flags.Get("test.alarm")));
                Assert.NotEqual(MissionState.Failed, r.State);
                Assert.Equal(ObjectiveState.Left, r.Tracker.Active[0].State);
                Assert.Equal("Fight.", r.Tracker.HudText);
                Fell(w, r, 2);
                Assert.False(Passed(r));
                Fell(w, r, 3);
                Assert.True(Passed(r));
            }
        }

        [Fact]
        public void Unseen_TwoFelledAreEnough()
        {
            (FakeWorld w, MissionRunner r) = Start(Quiet + ", " + Loud, "'complete_when': 'any',");
            using (r) { Fell(w, r, 2); Assert.True(Passed(r)); Assert.False(FlagValues.IsTruthy(w.Flags.Get("test.alarm"))); }
        }

        [Fact]
        public void QuietAlone_TheAlarmIsNoFail_TheFightGoesOnLoud()
        {
            (FakeWorld w, MissionRunner r) = Start(Quiet);
            using (r)
            {
                w.Publish(new WatcherAlert { WatcherEntityId = r.Ctx.EntityIdOf("guards_2"), Meter = 1f });
                Tick(r);
                Assert.True(FlagValues.IsTruthy(w.Flags.Get("test.alarm")));
                Assert.Equal(ObjectiveState.Active, r.Tracker.Active[0].State);
                Fell(w, r, 2);
                Assert.True(Passed(r));
            }
        }

        [Fact]
        public void Seen_AndTheOtherWayIsNoFight_BothStayOpen()
        {
            (FakeWorld w, MissionRunner r) = Start(Quiet + ", { 'id': 'wake', 'type': 'talk_to', 'hud': { 'en': 'Wake him.' }, 'target': 'npc_x_friend', 'params': { 'way': 'b' } }", "'complete_when': 'any',");
            using (r)
            {
                w.Publish(new WatcherAlert { WatcherEntityId = r.Ctx.EntityIdOf("guards_1"), Meter = 1f });
                Tick(r);
                Assert.Equal(ObjectiveState.Active, r.Tracker.Active[0].State);
                Assert.Equal("From behind. / Wake him.", r.Tracker.HudText);
                Fell(w, r, 2);
                Assert.True(Passed(r));
                Assert.True(FlagValues.IsTruthy(w.Flags.Get("test.alarm")));
            }
        }

        [Theory]
        [InlineData(true)]
        [InlineData(false)]
        public void AWayThatIsLost_FailsNothing_WhileTheOtherIsOpen(bool ways)
        {
            string W(string k) => ways ? ", 'way': '" + k + "'" : "";
            (FakeWorld w, MissionRunner r) = Start("{ 'id': 'game', 'type': 'minigame', 'hud': { 'en': 'Win.' }, 'minigame': 'dice', 'params': { 'rounds': 1" + W("a") + " } }, " +
                "{ 'id': 'fight', 'type': 'defeat', 'hud': { 'en': 'Fight.' }, 'target': 'guards', 'params': { 'x': 1" + W("b") + " } }", "'complete_when': 'any',");
            using (r)
            {
                w.Publish(new MinigameResult { Minigame = "dice", ObjectiveId = "game", Success = false });
                Tick(r);
                Assert.Equal(!ways, r.State == MissionState.Failed);
                if (!ways) return;
                Assert.Equal("Fight.", r.Tracker.HudText);
                Fell(w, r, 1);
                Assert.True(Passed(r));
            }
        }
    }
}
