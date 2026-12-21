using System.Collections.Generic;

namespace Rathayuga.Tests.Robot
{
    /// <summary>How one robot play of a mission ended.</summary>
    public enum RobotOutcome
    {
        Passed,
        Failed,
        Stuck,
        Exception,
    }

    /// <summary>Who has to fix a problem the robot found.</summary>
    public enum RobotCause
    {
        /// <summary>Not decided (look at it by hand).</summary>
        Unknown,
        /// <summary>The mission file (game/missions/*.json).</summary>
        Data,
        /// <summary>The engine code (unity/Assets/Rathayuga/Code/Runtime).</summary>
        Engine,
        /// <summary>The robot itself (engine-tests/Robot).</summary>
        Robot,
    }

    /// <summary>One problem with the place in the file and a suggested fix.</summary>
    public sealed class RobotProblem
    {
        public RobotCause Cause;
        /// <summary>The field, e.g. "stages[carry].objectives[deliver_bows].target".</summary>
        public string Field;
        public string Problem;
        public string Fix;

        public override string ToString() => Cause + " " + Field + ": " + Problem + (Fix != null ? " Fix: " + Fix : "");
    }

    /// <summary>One play of a mission (one "variant": variant k takes choice k in every choice conversation).</summary>
    public sealed class RobotRun
    {
        public string MissionId;
        public int Variant;
        public RobotOutcome Outcome;
        /// <summary>The stage the mission was in at the end (failed / stuck), or the last stage (passed).</summary>
        public string StageId;
        public string OutcomeId;
        public string FailId;
        public string FailReason;
        /// <summary>The fail check's "when" (JSON), when the fail came from a fail check.</summary>
        public string FailWhen;
        /// <summary>Objectives that never completed: "id (type): why".</summary>
        public readonly List<string> StuckObjectives = new List<string>();
        public string Exception;
        /// <summary>Things the robot had to assume about the world (not errors).</summary>
        public readonly List<string> Notes = new List<string>();
        public readonly List<RobotProblem> Problems = new List<RobotProblem>();
        /// <summary>Stages entered, in order.</summary>
        public readonly List<string> Path = new List<string>();
        /// <summary>"conversation=choice" taken.</summary>
        public readonly List<string> Choices = new List<string>();
        /// <summary>Conversations that started playing.</summary>
        public readonly HashSet<string> Heard = new HashSet<string>(System.StringComparer.Ordinal);
        public double SimSeconds;
        public int Steps;
        /// <summary>The largest number of replies offered in one choice conversation (or approaches).</summary>
        public int MaxChoices;
        /// <summary>
        /// A play as a Cruel hero: Dharma set to the lowest dharma_at_most of the file, and replies
        /// that only low Dharma offers are taken (MissionRobot.PlayOnce).
        /// </summary>
        public bool LowDharma;
        /// <summary>The hero's Dharma when the mission started, and when the play ended.</summary>
        public int DharmaAtStart;
        public int DharmaAtEnd;
        /// <summary>The approach the play took (the flag "approach" at the end: the plan card or a reply that sets it), or null.</summary>
        public string Approach;
        /// <summary>What low Dharma opened in this play: "availability ...", "reply conv=choice", "outcome id".</summary>
        public readonly List<string> LowDharmaReached = new List<string>();
        /// <summary>Step-by-step trace (only when MissionRobot.Trace is on; for debugging one mission).</summary>
        public readonly List<string> Trace = new List<string>();

        public void Note(string text)
        {
            if (!Notes.Contains(text)) Notes.Add(text);
        }

        public void Problem(RobotCause cause, string field, string problem, string fix)
        {
            foreach (RobotProblem p in Problems) if (p.Field == field && p.Problem == problem) return;
            Problems.Add(new RobotProblem { Cause = cause, Field = field, Problem = problem, Fix = fix });
        }
    }

    /// <summary>Every play of one mission and the overall result.</summary>
    public sealed class RobotMissionResult
    {
        public string MissionId;
        public string Kind;
        public readonly List<RobotRun> Runs = new List<RobotRun>();
        /// <summary>Load errors of this mission from MissionDb (the file is wrong before it is even played).</summary>
        public readonly List<string> LoadErrors = new List<string>();

        /// <summary>
        /// Exception if any play threw; else Stuck if any play got stuck; else Passed if any play
        /// passed (a choice may fail the mission on purpose); else Failed.
        /// </summary>
        public RobotOutcome Outcome
        {
            get
            {
                if (Runs.Exists(r => r.Outcome == RobotOutcome.Exception)) return RobotOutcome.Exception;
                if (Runs.Exists(r => r.Outcome == RobotOutcome.Stuck)) return RobotOutcome.Stuck;
                if (Runs.Exists(r => r.Outcome == RobotOutcome.Passed)) return RobotOutcome.Passed;
                return RobotOutcome.Failed;
            }
        }

        /// <summary>The play that decides the overall result (the first with that outcome).</summary>
        public RobotRun Main
        {
            get
            {
                RobotOutcome o = Outcome;
                return Runs.Find(r => r.Outcome == o) ?? (Runs.Count > 0 ? Runs[0] : null);
            }
        }
    }
}
