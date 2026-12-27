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
    /// This test fails when the engine throws, and when a mission is stuck or fails in the robot's hands (every play of a
    /// mission counts for "stuck"; "failed" is a mission that no play passes) and is not in Known, with its reason.
    /// A mission in Known that the robot finishes again fails too: take it off the list.
    /// </summary>
    public class MissionRobotTests
    {
        private readonly ITestOutputHelper _out;

        // missions the robot does not finish, and why that is not a fault a player meets: id -> reason
        private static readonly Dictionary<string, string> Known = new Dictionary<string, string>
        {
        };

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
            List<string> wrong = NotFinished(results, Known);
            Assert.True(wrong.Count == 0, "the robot does not finish every mission:\n" + string.Join("\n", wrong));
        }

        /// <summary>What the gate says no to: stuck or failed and not known, or known without need or reason.</summary>
        private static List<string> NotFinished(IReadOnlyCollection<RobotMissionResult> results, IReadOnlyDictionary<string, string> known)
        {
            bool Open(RobotMissionResult r) => r.Outcome == RobotOutcome.Stuck || r.Outcome == RobotOutcome.Failed;
            var wrong = results.Where(r => Open(r) && !known.ContainsKey(r.MissionId))
                .Select(r => r.Outcome.ToString().ToLowerInvariant() + " " + r.MissionId + ": " + RobotReport.Detail(r)).ToList();
            foreach (KeyValuePair<string, string> k in known)
            {
                if (string.IsNullOrWhiteSpace(k.Value)) wrong.Add(k.Key + " is on the list without a reason");
                if (!results.Any(r => r.MissionId == k.Key && Open(r))) wrong.Add(k.Key + " is on the list, but the robot finishes it (or it is gone): take it off");
            }
            return wrong;
        }

        [Fact]
        public void TheGate_SaysNoToAStuckMission_AndToAListThatIsOld()
        {
            MissionDb db = SchoolOfArmsHarness.Db;
            RobotMissionResult good = new MissionRobot(db).Play(db.All.First(m => m.Id == "ch01_school_of_arms"));
            var none = new Dictionary<string, string>();
            Assert.Empty(NotFinished(new[] { good }, none));
            Assert.Single(NotFinished(new[] { good }, new Dictionary<string, string> { [good.MissionId] = "was stuck once" }));
            // she is led one way and waited for at another: the shape the night watch had
            MissionDb bad = MissionDb.FromObjects(new[] { Newtonsoft.Json.Linq.JObject.Parse(@"{ 'schema_version': 1, 'id': 'made', 'kind': 'story', 'title': { 'en': 'Made' },
                'start_stage': 'a', 'stages': [ { 'id': 'a', 'on_enter': [ { 'do': 'spawn_npc', 'id': 'her', 'npc': 'npc_draupadi', 'location': 'loc_dance_hall' },
                { 'do': 'set_npc_task', 'id': 'her', 'task': 'walk_to', 'location': 'loc_virata_shmashana' } ],
                'objectives': [ { 'id': 'home', 'type': 'escort', 'hud': { 'en': 'Walk her home.' }, 'target': 'npc_draupadi', 'location': 'loc_sudeshna_quarters', 'radius_m': 8 } ], 'next': 'pass' } ] }") });
            RobotMissionResult stuck = new MissionRobot(bad).Play(bad.All.First());
            Assert.Equal(RobotOutcome.Stuck, stuck.Outcome);
            Assert.Single(NotFinished(new[] { stuck }, none));
            Assert.Empty(NotFinished(new[] { stuck }, new Dictionary<string, string> { ["made"] = "made for this test" }));
            Assert.Single(NotFinished(new[] { stuck }, new Dictionary<string, string> { ["made"] = " " }));
        }
    }
}
