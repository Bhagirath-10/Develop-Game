using System;
using Rathayuga.Tests.Missions;
using Xunit;
using Xunit.Abstractions;

namespace Rathayuga.Tests.Robot
{
    /// <summary>
    /// Plays ONE mission with a trace, for debugging the robot or a mission file:
    ///     ROBOT_MISSION=ch03_karnas_charge ROBOT_VARIANT=0 dotnet test --filter RobotDebug --logger "console;verbosity=detailed"
    /// Does nothing when ROBOT_MISSION is not set.
    /// </summary>
    public class RobotDebugTests
    {
        private readonly ITestOutputHelper _out;

        public RobotDebugTests(ITestOutputHelper output)
        {
            _out = output;
        }

        [Fact]
        public void RobotDebug_TraceOneMission()
        {
            string id = Environment.GetEnvironmentVariable("ROBOT_MISSION");
            if (string.IsNullOrEmpty(id)) return;
            int.TryParse(Environment.GetEnvironmentVariable("ROBOT_VARIANT") ?? "0", out int variant);
            var robot = new MissionRobot(SchoolOfArmsHarness.Db) { Trace = true };
            RobotRun run = robot.PlayOnce(SchoolOfArmsHarness.Db.Get(id), variant);
            foreach (string l in run.Trace) _out.WriteLine(l);
            _out.WriteLine(RobotReport.RunDetail(run));
            foreach (string n in run.Notes) _out.WriteLine("note: " + n);
        }
    }
}
