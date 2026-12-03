using System.Linq;
using Rathayuga.Missions;
using Rathayuga.Tests.Missions;
using Xunit;

namespace Rathayuga.Tests.Robot
{
    /// <summary>
    /// The robot's Cruel-hero play (MissionRobot.PlayOnce lowDharma): what only dharma_at_most opens
    /// (an availability gate, a reply, an outcome) is really reached, not only noted.
    /// </summary>
    public class LowDharmaRobotTests
    {
        private static RobotMissionResult PlayReal(string id) => new MissionRobot(SchoolOfArmsHarness.Db).Play(SchoolOfArmsHarness.Db.Get(id));

        [Fact]
        public void EveryMissionWithALowDharmaGate_GetsACruelPlay_AndOnlyThose()
        {
            MissionDb db = SchoolOfArmsHarness.Db;
            var gated = db.All.Where(m => MissionRobot.LowestDharmaGate(m) != null).Select(m => m.Id).ToList();
            Assert.Contains("ch03_the_second_assault", gated);
            Assert.Contains("ch18_the_caravan_from_dwaraka", gated);
            Assert.Contains("side_act_prayaschitta", gated);
            Assert.Null(MissionRobot.LowestDharmaGate(db.Get("ch01_school_of_arms")));
            Assert.Equal(-21, MissionRobot.LowestDharmaGate(db.Get("side_act_prayaschitta")));
        }

        [Fact]
        public void CruelPlay_TakesTheReplyOnlyLowDharmaOffers()
        {
            RobotMissionResult r = PlayReal("ch03_the_second_assault");
            RobotRun cruel = Assert.Single(r.Runs, x => x.LowDharma);
            Assert.Equal(RobotOutcome.Passed, cruel.Outcome);
            Assert.True(cruel.DharmaAtStart <= -21);
            Assert.Contains("c_loot=take_all", cruel.Choices);
            Assert.Contains("reply c_loot=take_all", cruel.LowDharmaReached);
            // The usual plays (Dharma 0) never see that reply.
            Assert.All(r.Runs.Where(x => !x.LowDharma), x => Assert.DoesNotContain("c_loot=take_all", x.Choices));
        }

        [Fact]
        public void CruelPlay_ReachesTheLowDharmaOutcome()
        {
            RobotMissionResult r = PlayReal("ch18_the_caravan_from_dwaraka");
            RobotRun cruel = Assert.Single(r.Runs, x => x.LowDharma);
            Assert.Equal(RobotOutcome.Passed, cruel.Outcome);
            Assert.Equal("ending_shadow", cruel.OutcomeId);
            Assert.Contains("outcome ending_shadow", cruel.LowDharmaReached);
        }

        [Fact]
        public void LowDharmaAvailability_IsSetUp_NotJustNoted()
        {
            RobotMissionResult r = PlayReal("side_act_prayaschitta");
            Assert.All(r.Runs, x => Assert.DoesNotContain(x.Notes, n => n.Contains("could not set up") || n.Contains("not available")));
            Assert.All(r.Runs, x => Assert.True(x.DharmaAtStart <= -21, x.MissionId + " started at Dharma " + x.DharmaAtStart));
            RobotRun cruel = Assert.Single(r.Runs, x => x.LowDharma);
            Assert.Contains(cruel.LowDharmaReached, s => s.StartsWith("availability") && s.EndsWith("(open)"));
            // The atonement raises Dharma again.
            Assert.True(cruel.DharmaAtEnd > cruel.DharmaAtStart);
        }
    }
}
