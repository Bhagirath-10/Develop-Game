using System;
using System.Collections.Generic;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// Sets up the real mission files with a FakeWorld and plays ch01_school_of_arms step by
    /// step, firing the events each objective waits for. Shared by the pass and fail tests.
    /// </summary>
    public sealed class SchoolOfArmsHarness : IDisposable
    {
        public const string Id = "ch01_school_of_arms";

        private static readonly Lazy<MissionDb> SharedDb = new Lazy<MissionDb>(() => MissionDb.Load(TestPaths.Data));

        /// <summary>All mission files, loaded once (read only).</summary>
        public static MissionDb Db => SharedDb.Value;

        public readonly FakeWorld W;
        public readonly ServiceHub Hub;
        public readonly MissionLog Log = new MissionLog();
        public readonly MissionRunner Runner;
        public readonly TriggerManager Triggers;
        public readonly List<string> Events = new List<string>();
        public readonly List<string> Offers = new List<string>();
        public readonly List<ChoiceOffered> ChoiceOffers = new List<ChoiceOffered>();
        public readonly List<string> LogLines = new List<string>();

        public SchoolOfArmsHarness()
        {
            W = new FakeWorld();
            Hub = W.Hub;
            // The school of Drona near the heartland centre (8, 8) km. 1 m = 0.001 km.
            W.Locations["loc_hastinapura_school"] = new WorldPos(8.000, 9.000);
            W.Locations["loc_school_armoury"] = new WorldPos(8.000, 9.030);
            W.Locations["loc_school_range"] = new WorldPos(8.040, 9.000);
            W.Locations["loc_school_tree_target"] = new WorldPos(8.060, 9.010);
            W.PlayerPosition = new WorldPos(7.5, 9.0); // 500 m west of the school
            W.Flags.Set("prologue.done", true);

            Runner = new MissionRunner(Hub, Db, Log) { Logger = LogLines.Add };
            Triggers = new TriggerManager(Hub, Db, Log, Runner);

            Hub.Bus.Subscribe<MissionOffered>(e => Offers.Add(e.MissionId));
            Hub.Bus.Subscribe<StageStarted>(e => Events.Add("stage " + e.StageId));
            Hub.Bus.Subscribe<MissionFailed>(e => Events.Add("failed " + e.FailId));
            Hub.Bus.Subscribe<MissionPassed>(e => Events.Add("passed " + e.OutcomeId));
            Hub.Bus.Subscribe<DialogueFinished>(e => Events.Add("heard " + e.Conversation));
            Hub.Bus.Subscribe<ChoiceOffered>(e => ChoiceOffers.Add(e));
        }

        public MissionCtx Ctx => Runner.Ctx;

        public string Stage => Runner.Ctx?.StageId;

        /// <summary>Runs the game for some real seconds in small frames (mission runner and trigger manager).</summary>
        public void Run(double seconds, float frame = 0.25f)
        {
            for (double t = 0; t < seconds; t += frame)
            {
                Runner.Tick(frame);
                Triggers.Tick(frame);
            }
        }

        /// <summary>Runs frames until the test returns true (fails the test after maxSeconds).</summary>
        public void RunUntil(Func<bool> done, double maxSeconds, string what)
        {
            for (double t = 0; t < maxSeconds; t += 0.25)
            {
                if (done()) return;
                Runner.Tick(0.25f);
                Triggers.Tick(0.25f);
            }
            Assert.True(done(), "timed out waiting for: " + what + " (stage " + Stage + ", state " + Runner.State + ")");
        }

        /// <summary>The runtime entity id of a mission-local id ("drona", "spent_arrows").</summary>
        public string Entity(string localId)
        {
            SpawnedEntity e = Ctx.FindSpawned(localId);
            Assert.True(e != null, "nothing spawned as " + localId);
            return e.EntityId;
        }

        // ------------------------------------------------------------ the steps

        /// <summary>Walk into the giver's blip, accept the offer.</summary>
        public void StartByTrigger()
        {
            W.MovePlayerTo("loc_school_armoury", 0, -1); // 1 m from the blip centre (radius 3 m)
            Run(1.1);
            Assert.Contains(Id, Offers);
            W.Publish(new MissionStartAccepted { MissionId = Id });
            Assert.Equal(MissionState.Stage, Runner.State);
            Assert.Equal("intro", Stage);
        }

        /// <summary>intro: the cutscene plays out (watch_cutscene).</summary>
        public void Intro()
        {
            Assert.Equal("intro", Stage);
            RunUntil(() => Stage == "carry_bows", 60, "intro cutscene to end");
        }

        /// <summary>carry_bows: walk to the range holding the bows (deliver).</summary>
        public void CarryBows()
        {
            Assert.Equal("carry_bows", Stage);
            Assert.Equal(1, W.Count(null, "item_bow_bundle"));
            W.MovePlayerTo("loc_school_range", 0, 2);
            RunUntil(() => Stage == "set_target", 5, "bows delivered");
        }

        /// <summary>set_target: reach the tree unseen (reach_unseen). halfSeen = a prince turned his head.</summary>
        public void SetTarget(bool halfSeen = false)
        {
            Assert.Equal("set_target", Stage);
            if (halfSeen) W.Publish(new WatcherAlert { WatcherEntityId = Entity("arjuna"), Meter = 0.5f });
            W.MovePlayerTo("loc_school_tree_target", 1, 0);
            RunUntil(() => Stage == "the_test", 5, "bird placed");
        }

        /// <summary>the_test: the cutscene of the bird's head.</summary>
        public void TheTest()
        {
            Assert.Equal("the_test", Stage);
            RunUntil(() => Stage == "practice", 120, "test cutscene to end");
        }

        /// <summary>practice: shoot the straw targets (hit_targets with the archery minigame).</summary>
        public void Practice(int hits)
        {
            Assert.Equal("practice", Stage);
            for (int i = 0; i < hits; i++) W.Publish(new TargetHit { Target = "straw_targets" });
            // The archery round ends: the minigame uses up the five reed arrows.
            W.Publish(new MinigameResult { Minigame = "archery", Success = hits >= 3, Score = hits });
            RunUntil(() => Stage == "report", 5, "practice done");
            W.Take(null, "item_reed_arrows_5", 1);
        }

        /// <summary>report: talk to the armoury master and answer the retainer (choice). A refusal makes the retainer
        /// and a friend start a scuffle (the_shove): both are knocked down with fists.</summary>
        public void Report(string choice)
        {
            Assert.Equal("report", Stage);
            W.Publish(new TalkedTo { NpcId = "npc_o_armoury_master", EntityId = "npc_o_armoury_master" });
            RunUntil(() => ChoiceOffers.Exists(c => c.Conversation == "c_retainer"), 60, "retainer's question");
            W.Publish(new PlayerChoseOption { Conversation = "c_retainer", ChoiceId = choice });
            RunUntil(() => Runner.State == MissionState.Idle || Stage == "the_shove", 5, "mission end or the scuffle");
            if (Runner.State == MissionState.Idle) return;
            Shove();
        }

        /// <summary>the_shove: the retainer and his friend fight; both go down (defeat, non-lethal).</summary>
        public void Shove()
        {
            Assert.Equal("the_shove", Stage);
            W.Publish(new NpcDown { EntityId = Entity("gossip"), NpcId = "npc_x_kaurava_retainer" });
            W.Publish(new NpcDown { EntityId = Entity("bully"), NpcId = "npc_x_kaurava_bully" });
            RunUntil(() => Runner.State == MissionState.Idle, 5, "mission end");
        }

        /// <summary>Plays from the trigger up to (not into) the given stage.</summary>
        public void PlayTo(string stage)
        {
            StartByTrigger();
            if (stage == "intro") return;
            Intro();
            if (stage == "carry_bows") return;
            CarryBows();
            if (stage == "set_target") return;
            SetTarget();
            if (stage == "the_test") return;
            TheTest();
            if (stage == "practice") return;
            Practice(5);
            if (stage == "report") return;
            throw new ArgumentException("unknown stage " + stage);
        }

        public void Dispose()
        {
            Triggers.Dispose();
            Runner.Dispose();
        }
    }
}
