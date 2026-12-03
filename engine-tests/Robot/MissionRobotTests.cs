using System.Collections.Generic;
using System.IO;
using System.Linq;
using Rathayuga.Missions;
using Rathayuga.Tests.Missions;
using Xunit;
using Xunit.Abstractions;

namespace Rathayuga.Tests.Robot
{
    /// <summary>
    /// MISSION ROBOT over every mission file (see MissionRobot). Writes engine-tests/robot-report.md.
    ///
    /// This test FAILS ONLY when the engine throws an exception while a mission is played.
    /// Stuck and failed missions are content still being fixed: they are listed in the report
    /// and printed in the test output, but they do not fail the test, so CI stays green and useful.
    /// </summary>
    public class MissionRobotTests
    {
        private readonly ITestOutputHelper _out;

        public MissionRobotTests(ITestOutputHelper output)
        {
            _out = output;
        }

        [Fact]
        public void Robot_PlaysEveryMission_WithoutEngineExceptions_AndWritesReport()
        {
            MissionDb db = SchoolOfArmsHarness.Db;
            var robot = new MissionRobot(db);
            if (System.Environment.GetEnvironmentVariable("ROBOT_REAL_PLACES") == "1")
                robot.Places = Rathayuga.World.LocationDb.LoadOrEmpty(TestPaths.Data, Rathayuga.World.WorldMap.Load(TestPaths.Data));
            var results = new List<RobotMissionResult>();
            foreach (MissionDef m in db.All.OrderBy(x => x.Id, System.StringComparer.Ordinal)) results.Add(robot.Play(m));

            string report = RobotReport.Markdown(results, db);
            File.WriteAllText(TestPaths.InRepo("engine-tests", "robot-report.md"), report);

            _out.WriteLine("mission robot: " + results.Count + " missions — passed " + results.Count(r => r.Outcome == RobotOutcome.Passed) +
                           ", stuck " + results.Count(r => r.Outcome == RobotOutcome.Stuck) +
                           ", failed " + results.Count(r => r.Outcome == RobotOutcome.Failed) +
                           ", exception " + results.Count(r => r.Outcome == RobotOutcome.Exception) + " (see engine-tests/robot-report.md)");
            foreach (RobotMissionResult r in results.Where(r => r.Outcome != RobotOutcome.Passed))
            {
                _out.WriteLine(r.Outcome.ToString().ToUpperInvariant() + " " + r.MissionId + " @ " + r.Main?.StageId + ": " + RobotReport.Detail(r));
            }

            var thrown = results.Where(r => r.Outcome == RobotOutcome.Exception).ToList();
            Assert.True(thrown.Count == 0, "the engine threw while playing: " +
                string.Join("\n", thrown.Select(r => r.MissionId + ": " + RobotReport.Detail(r))));
        }
    }
}
