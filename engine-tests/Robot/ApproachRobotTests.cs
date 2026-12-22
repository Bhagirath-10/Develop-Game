using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Missions;
using Rathayuga.Tests.Missions;
using Xunit;

namespace Rathayuga.Tests.Robot
{
    /// <summary>
    /// Approaches (doc 18 MS9, the plan card): every way of every mission that has some is played by the robot to the
    /// pass, each way takes its own stages (the choice really changes the mission), a way's prep missions exist as
    /// kind "prep", and the way's Dharma lean is added when it is chosen.
    /// </summary>
    public class ApproachRobotTests
    {
        private static MissionDb Db => SchoolOfArmsHarness.Db;

        [Fact]
        public void EveryApproach_IsPlayedToThePass_AndTakesItsOwnStages()
        {
            var robot = new MissionRobot(Db);
            var bad = new List<string>();
            int ways = 0;
            foreach (MissionDef m in Db.All.Where(x => x.Approaches.Count > 1).OrderBy(x => x.Id, System.StringComparer.Ordinal))
            {
                var paths = new Dictionary<string, string>();
                for (int v = 0; v < m.Approaches.Count; v++)
                {
                    string id = m.Approaches[v];
                    RobotRun run = robot.PlayOnce(m, v);
                    ways++;
                    if (run.Outcome != RobotOutcome.Passed) bad.Add(m.Id + " / " + id + ": " + run.Outcome + " at " + run.StageId + " " + run.FailId + " " + string.Join("; ", run.StuckObjectives));
                    if (run.Approach != id) bad.Add(m.Id + " / " + id + ": the play took " + (run.Approach ?? "no approach") + " (" + string.Join(", ", run.Choices) + ")");
                    paths[id] = string.Join(">", run.Path);
                }
                foreach (var g in paths.GroupBy(p => p.Value).Where(g => g.Count() > 1))
                    bad.Add(m.Id + ": the ways " + string.Join(", ", g.Select(p => p.Key)) + " play the same stages (" + g.Key + ")");
            }
            Assert.True(ways >= 20, "fewer approaches than expected: " + ways);
            Assert.True(bad.Count == 0, string.Join("\n", bad));
        }

        [Theory]
        [InlineData("ch08_the_western_march", 3)]
        [InlineData("ch11_the_gandharva_grove", 3)]
        [InlineData("ch06_warn_the_naga_village", 2)]
        public void StoryMissionsWithAPlanCard_HaveTwoOrThreeWays_WithTheirLineAndPrep(string id, int count)
        {
            MissionDef m = Db.Get(id);
            Assert.NotNull(m);
            Assert.Equal("story", m.Kind);
            Assert.Equal(count, m.Approaches.Count);
            foreach (JObject a in ((JArray)m.Raw["approaches"]).OfType<JObject>())
            {
                Assert.False(string.IsNullOrEmpty((string)a["change"]?["en"]), id + " " + a["id"] + ": no change line");
                Assert.False(string.IsNullOrEmpty((string)a["change"]?["hi"]), id + " " + a["id"] + ": no Hindi change line");
                Assert.NotNull(a["dharma"]);
                foreach (JToken p in (a["prep_missions"] as JArray) ?? new JArray())
                {
                    MissionDef prep = Db.Get((string)p);
                    Assert.True(prep != null, id + ": prep mission " + p + " is missing");
                    Assert.Equal("prep", prep.Kind);
                    // the way opens when the prep is passed, and the prep closes once the mission is passed
                    Assert.Contains(a["requires"].OfType<JObject>(), r => (string)r["type"] == "mission_passed" && (string)r["mission"] == (string)p);
                    Assert.Contains(prep.Raw["availability"]["requires"].OfType<JObject>(), r => (string)r["type"] == "not" && r.ToString().Contains(id));
                }
            }
            // the choice is a choose objective that reads the approaches
            Assert.Contains(m.Stages.SelectMany(s => s.Objectives), o => o.Type == "choose" && o.P("from") == "approaches");
        }

        [Fact]
        public void TheWaysDharma_IsAddedWhenItIsChosen()
        {
            var robot = new MissionRobot(Db) { LowDharmaPlays = false };
            MissionDef m = Db.Get("ch08_the_western_march");
            // v1: storm the gate (Dharma -3); its reply to the youth ("bind") changes nothing, the rewards give no Dharma
            RobotRun storm = robot.PlayOnce(m, 1);
            Assert.Equal(RobotOutcome.Passed, storm.Outcome);
            Assert.Contains("approach=storm_gate", storm.Choices);
            Assert.Equal(-3, storm.DharmaAtEnd - storm.DharmaAtStart);
            Assert.Contains("storm_gate", storm.Path);
            Assert.DoesNotContain("the_hill_fort", storm.Path);
            // v2: talk them down (+4) with the hill lord's oath answered "threaten" (-2)
            RobotRun talk = robot.PlayOnce(m, 2);
            Assert.Equal(RobotOutcome.Passed, talk.Outcome);
            Assert.Equal(2, talk.DharmaAtEnd - talk.DharmaAtStart);
            Assert.Contains("parley_talk", talk.Path);
        }
    }
}
