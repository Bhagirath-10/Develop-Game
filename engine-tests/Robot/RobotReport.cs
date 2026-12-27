using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace Rathayuga.Tests.Robot
{
    /// <summary>Writes the robot's results as Markdown (engine-tests/robot-report.md).</summary>
    public static class RobotReport
    {
        public static string Markdown(IReadOnlyList<RobotMissionResult> results, Rathayuga.Missions.MissionDb db = null)
        {
            var sb = new StringBuilder();
            int Count(RobotOutcome o) => results.Count(r => r.Outcome == o);

            sb.AppendLine("# Mission robot report");
            sb.AppendLine();
            sb.AppendLine("Written by `engine-tests/Robot/MissionRobotTests.cs` on every `dotnet test` run. **Do not edit by hand.**");
            sb.AppendLine();
            sb.AppendLine("The robot (`engine-tests/Robot/MissionRobot.cs`) plays every file in `game/missions/` headless in a");
            sb.AppendLine("`FakeWorld`: it sets up `availability.requires` (flags, passed missions, chapter, hero, hours),");
            sb.AppendLine("starts the mission, and drives each objective like a player (walks, greets, picks up, knocks down,");
            sb.AppendLine("escorts, wins minigames and races, waits out timers). Variant *k* takes the *k*-th reply in every");
            sb.AppendLine("choice conversation (and the *k*-th deed approach); a mission is played once per reply of its widest");
            sb.AppendLine("choice (at most 4 times). A mission with a `dharma_at_most` gate is played once more as a **Cruel** hero");
            sb.AppendLine("(Dharma set to the lowest `dharma_at_most` value of the file, replies that only low Dharma offers taken).");
            sb.AppendLine("The `loc_` places are laid out on a 12 m grid.");
            sb.AppendLine();
            sb.AppendLine("Result of a mission: **exception** if any play threw (always fails the test; stuck and failed do too, unless listed with a reason in MissionRobotTests.cs), else **stuck** if");
            sb.AppendLine("any play got stuck, else **passed** if any play passed (a reply may fail a mission on purpose), else **failed**.");
            sb.AppendLine();
            sb.AppendLine("## Summary");
            sb.AppendLine();
            sb.AppendLine("| result | missions |");
            sb.AppendLine("|---|---|");
            sb.AppendLine("| passed | " + Count(RobotOutcome.Passed) + " |");
            sb.AppendLine("| stuck | " + Count(RobotOutcome.Stuck) + " |");
            sb.AppendLine("| failed | " + Count(RobotOutcome.Failed) + " |");
            sb.AppendLine("| exception | " + Count(RobotOutcome.Exception) + " |");
            sb.AppendLine("| **total** | **" + results.Count + "** |");
            sb.AppendLine();
            int plays = results.Sum(r => r.Runs.Count);
            sb.AppendLine(plays + " plays in all. Plays that did not pass: " + results.Sum(r => r.Runs.Count(x => x.Outcome != RobotOutcome.Passed)) + ".");
            sb.AppendLine();

            // ---- problems in the mission files
            var problems = new List<(string mission, RobotProblem p)>();
            foreach (RobotMissionResult r in results)
            {
                var seen = new HashSet<string>();
                foreach (RobotRun run in r.Runs)
                {
                    foreach (RobotProblem p in run.Problems)
                    {
                        if (p.Cause != RobotCause.Data || !seen.Add(p.Field + "|" + p.Problem)) continue;
                        problems.Add((r.MissionId, p));
                    }
                }
            }
            sb.AppendLine("## Mission-data problems");
            sb.AppendLine();
            if (problems.Count == 0) sb.AppendLine("None found.");
            else
            {
                sb.AppendLine("Fix these in `game/missions/<mission>.json` (the robot does not change the files).");
                sb.AppendLine();
                sb.AppendLine("| mission | field | problem | suggested fix |");
                sb.AppendLine("|---|---|---|---|");
                foreach (var (mission, p) in problems)
                {
                    sb.AppendLine("| " + Cell(mission) + " | `" + Cell(p.Field) + "` | " + Cell(p.Problem) + " | " + Cell(p.Fix) + " |");
                }
            }
            sb.AppendLine();

            var loadErr = results.Where(r => r.LoadErrors.Count > 0).ToList();
            if (loadErr.Count > 0)
            {
                sb.AppendLine("## Load errors (MissionDb)");
                sb.AppendLine();
                foreach (RobotMissionResult r in loadErr) foreach (string e in r.LoadErrors) sb.AppendLine("- " + Cell(e));
                sb.AppendLine();
            }

            // ---- every mission
            sb.AppendLine("## All missions");
            sb.AppendLine();
            sb.AppendLine("| mission | kind | result | stage | detail |");
            sb.AppendLine("|---|---|---|---|---|");
            foreach (RobotMissionResult r in results)
            {
                RobotRun main = r.Main;
                sb.AppendLine("| " + Cell(r.MissionId) + " | " + Cell(r.Kind) + " | " + r.Outcome.ToString().ToLowerInvariant() + " | " +
                              Cell(main?.StageId) + " | " + Cell(Detail(r)) + " |");
            }
            sb.AppendLine();

            // ---- hero balance (doc 16 MC4: target Sainik 40 / Bhanu 30 / Vasanti 30)
            if (db != null)
            {
                sb.AppendLine("## Hero balance");
                sb.AppendLine();
                sb.AppendLine("Story missions by the hero the player plays (`player.start_as`); doc 16 MC4 aims at 40 / 30 / 30.");
                sb.AppendLine("\"One path\" leaves out the `_p` copy of each mission the Kaurava and Pandava paths both have (counts the `_k` one).");
                sb.AppendLine();
                sb.AppendLine("| hero | all story missions | % | one path | % |");
                sb.AppendLine("|---|---|---|---|---|");
                foreach (var row in HeroBalance(db))
                {
                    sb.AppendLine("| " + row.hero + " | " + row.all + " | " + row.allPct.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) +
                                  " | " + row.path + " | " + row.pathPct.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) + " |");
                }
                sb.AppendLine();
            }

            // ---- low-Dharma plays
            var cruel = results.SelectMany(r => r.Runs).Where(x => x.LowDharma).ToList();
            sb.AppendLine("## Low-Dharma plays");
            sb.AppendLine();
            if (cruel.Count == 0) sb.AppendLine("No mission has a `dharma_at_most` gate.");
            else
            {
                sb.AppendLine("Missions with a `dharma_at_most` gate, played as a Cruel hero. \"reached\" lists what only low Dharma opens");
                sb.AppendLine("and this play really got to (the availability gate, a reply, an outcome).");
                sb.AppendLine();
                sb.AppendLine("| mission | Dharma at start | Dharma at end | result | reached |");
                sb.AppendLine("|---|---|---|---|---|");
                foreach (RobotRun x in cruel)
                {
                    sb.AppendLine("| " + Cell(x.MissionId) + " | " + x.DharmaAtStart + " | " + x.DharmaAtEnd + " | " + Cell(RunDetail(x)) + " | " +
                                  Cell(x.LowDharmaReached.Count > 0 ? string.Join("; ", x.LowDharmaReached) : "nothing gated was reached") + " |");
                }
            }
            sb.AppendLine();

            // ---- notes (assumptions about the world)
            var notes = results.Where(r => r.Runs.Any(x => x.Notes.Count > 0)).ToList();
            if (notes.Count > 0)
            {
                sb.AppendLine("## Robot assumptions");
                sb.AppendLine();
                sb.AppendLine("Things a real world would do that the FakeWorld does not model; the robot did them and noted it.");
                sb.AppendLine("Look at them when a mission behaves differently in the game.");
                sb.AppendLine();
                foreach (RobotMissionResult r in notes)
                {
                    var all = r.Runs.SelectMany(x => x.Notes).Distinct().ToList();
                    sb.AppendLine("- **" + r.MissionId + "**: " + Cell(string.Join("; ", all)));
                }
                sb.AppendLine();
            }
            return sb.ToString();
        }

        public static readonly string[] Heroes = { "p_sainik", "p_bhanu", "p_vasanti" };

        /// <summary>
        /// Story missions per hero (player.start_as; the tutorial's "hero" is left out), over all
        /// story files and over one path (a mission whose id ends in _p and has a _k twin is left out).
        /// </summary>
        public static List<(string hero, int all, double allPct, int path, double pathPct)> HeroBalance(Rathayuga.Missions.MissionDb db)
        {
            var story = db.All.Where(m => m.Kind == "story" && Heroes.Contains(m.Player.StartAs)).ToList();
            var ids = new HashSet<string>(story.Select(m => m.Id));
            var onePath = story.Where(m => !(m.Id.EndsWith("_p") && ids.Contains(m.Id.Substring(0, m.Id.Length - 2) + "_k"))).ToList();
            var rows = new List<(string, int, double, int, double)>();
            foreach (string h in Heroes)
            {
                int a = story.Count(m => m.Player.StartAs == h), p = onePath.Count(m => m.Player.StartAs == h);
                rows.Add((h, a, 100.0 * a / Math.Max(1, story.Count), p, 100.0 * p / Math.Max(1, onePath.Count)));
            }
            return rows;
        }

        /// <summary>The detail column: why it failed / got stuck, plus the other plays in short.</summary>
        public static string Detail(RobotMissionResult r)
        {
            RobotRun main = r.Main;
            if (main == null) return "";
            var parts = new List<string>();
            parts.Add(RunDetail(main));
            if (r.Runs.Count > 1)
            {
                var others = r.Runs.Where(x => x != main).Select(x => Label(x) + " " + Short(x));
                parts.Add("other plays: " + string.Join("; ", others));
            }
            if (r.LoadErrors.Count > 0) parts.Add(r.LoadErrors.Count + " load error(s)");
            return string.Join(" — ", parts);
        }

        public static string RunDetail(RobotRun run)
        {
            switch (run.Outcome)
            {
                case RobotOutcome.Passed:
                    return Label(run) + " passed" + (run.OutcomeId != null ? " (outcome " + run.OutcomeId + ")" : "") +
                           " in " + Math.Round(run.SimSeconds) + " s, " + run.Path.Count + " stages";
                case RobotOutcome.Failed:
                    return Label(run) + " failed `" + run.FailId + "`: " + run.FailReason + (run.FailWhen != null ? " (when " + run.FailWhen + ")" : "") +
                           (run.Choices.Count > 0 ? "; replies " + string.Join(", ", run.Choices) : "");
                case RobotOutcome.Stuck:
                    return Label(run) + " stuck: " + string.Join("; ", run.StuckObjectives);
                default:
                    return Label(run) + " threw " + run.Exception;
            }
        }

        /// <summary>"v0", "v1" ... for the reply variants, "cruel" for the low-Dharma play.</summary>
        public static string Label(RobotRun run) => run.LowDharma ? "cruel" : "v" + run.Variant;

        private static string Short(RobotRun run)
        {
            switch (run.Outcome)
            {
                case RobotOutcome.Passed: return "passed";
                case RobotOutcome.Failed: return "failed `" + run.FailId + "` at " + run.StageId;
                case RobotOutcome.Stuck: return "stuck at " + run.StageId + ": " + string.Join("; ", run.StuckObjectives);
                default: return "threw " + run.Exception;
            }
        }

        private static string Cell(string s) => (s ?? "").Replace("|", "\\|").Replace("\r", " ").Replace("\n", " ");
    }
}
