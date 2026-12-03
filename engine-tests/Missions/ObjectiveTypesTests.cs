using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// A small made-up mission that uses the objective types, branches and triggers ch01 does
    /// not use: go_to, talk_to with done_when, choose (approaches) + approach_is branch,
    /// defeat (group), wait, escort, drive_chariot, defend, survive, minigame, recite, race.
    /// </summary>
    public class ObjectiveTypesTests
    {
        private const string Mission = @"{
          'schema_version': '1.0', 'id': 'side_test_all_types', 'kind': 'job',
          'title': { 'en': 'Test of every type' },
          'giver': { 'npc': 'npc_x_tester', 'location': 'loc_a', 'blip': { 'icon': 'job' } },
          'availability': { 'repeatable': true, 'cooldown_hours': 2 },
          'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_tester', 'ask_to_start': false },
          'player': { 'start_as': 'p_bhanu' },
          'approaches': [ { 'id': 'quiet', 'title': { 'en': 'Quiet' } }, { 'id': 'loud', 'title': { 'en': 'Loud' } } ],
          'start_stage': 'go',
          'stages': [
            { 'id': 'go', 'checkpoint': true,
              'objectives': [
                { 'id': 'reach_a', 'type': 'go_to', 'hud': { 'en': 'Go to A.' }, 'location': 'loc_a', 'radius_m': 5 },
                { 'id': 'greet', 'type': 'talk_to', 'hud': { 'en': 'Greet the tester.' }, 'target': 'npc_x_tester',
                  'done_when': { 'type': 'flag', 'flag': 'test.ok', 'equals': true } } ],
              'next': 'plan' },
            { 'id': 'plan', 'objectives': [ { 'id': 'pick', 'type': 'choose', 'hud': { 'en': 'Choose.' }, 'target': 'approaches' } ],
              'next': [ { 'if': { 'type': 'approach_is', 'approach': 'quiet' }, 'goto': 'quiet' }, { 'goto': 'loud' } ] },
            { 'id': 'quiet', 'objectives': [ { 'id': 'reach_b', 'type': 'go_to', 'hud': { 'en': 'B.' }, 'location': 'loc_b' } ], 'next': 'escort' },
            { 'id': 'loud',
              'on_enter': [
                { 'do': 'spawn_npc', 'id': 'bandit_1', 'npc': 'npc_x_bandit', 'model': 'guard', 'location': 'loc_b' },
                { 'do': 'spawn_npc', 'id': 'bandit_2', 'npc': 'npc_x_bandit', 'model': 'guard', 'location': 'loc_b' },
                { 'do': 'spawn_npc', 'id': 'bandit_3', 'npc': 'npc_x_bandit', 'model': 'guard', 'location': 'loc_b' },
                { 'do': 'set_npc_task', 'id': 'bandit', 'task': 'fight_player' } ],
              'objectives': [
                { 'id': 'beat', 'type': 'defeat', 'hud': { 'en': 'Beat two bandits.' }, 'target': 'bandit', 'count': 2, 'params': { 'count_in': 'downed' } },
                { 'id': 'rest', 'type': 'wait', 'hud': { 'en': 'Rest.' }, 'params': { 'seconds': 3 } } ],
              'next': 'escort' },
            { 'id': 'escort', 'checkpoint': true,
              'on_enter': [ { 'do': 'spawn_npc', 'id': 'elder', 'npc': 'npc_x_elder', 'model': 'guru', 'location': 'loc_a' } ],
              'objectives': [
                { 'id': 'walk', 'type': 'escort', 'hud': { 'en': 'Walk the elder to B.' }, 'target': 'elder', 'location': 'loc_b', 'radius_m': 5 },
                { 'id': 'drive', 'type': 'drive_chariot', 'hud': { 'en': 'Drive to B.' }, 'location': 'loc_b' } ],
              'next': 'hold' },
            { 'id': 'hold',
              'objectives': [
                { 'id': 'guard', 'type': 'defend', 'hud': { 'en': 'Guard him.' }, 'target': 'elder', 'time_limit_s': 5 },
                { 'id': 'live', 'type': 'survive', 'hud': { 'en': 'Live.' }, 'time_limit_s': 3 },
                { 'id': 'dice', 'type': 'minigame', 'hud': { 'en': 'Dice.' }, 'minigame': 'dice' },
                { 'id': 'say', 'type': 'recite', 'hud': { 'en': 'Say it.' }, 'minigame': 'recite_message', 'params': { 'mistakes_counter': 'mistakes' } },
                { 'id': 'run', 'type': 'race', 'hud': { 'en': 'Race.' }, 'params': { 'win_flag': 'test.won_race' } } ],
              'fail': [ { 'id': 'too_many_mistakes', 'when': { 'type': 'counter_at_least', 'counter': 'mistakes', 'value': 3 }, 'reason': { 'en': 'Three wrong words.' } } ],
              'next': 'pass' } ],
          'global_fail': [ { 'id': 'elder_died', 'when': { 'type': 'npc_dead', 'npc': 'npc_x_elder' }, 'reason': { 'en': 'The elder died.' } } ],
          'rewards': { 'xp': 10, 'krishnala': 50, 'cattle': 2 }
        }";

        private sealed class Setup : System.IDisposable
        {
            public readonly FakeWorld W = new FakeWorld();
            public readonly MissionDb Db;
            public readonly MissionRunner Runner;
            public readonly TriggerManager Triggers;
            public readonly List<string> Minigames = new List<string>();

            public Setup()
            {
                W.Locations["loc_a"] = new WorldPos(5.0, 5.0);
                W.Locations["loc_b"] = new WorldPos(5.5, 5.0);
                W.PlayerPosition = new WorldPos(4.0, 5.0);
                W.ActiveHeroId = "p_bhanu";
                Db = MissionDb.FromObjects(new[] { JObject.Parse(Mission) });
                Assert.True(Db.Errors.Count == 0, string.Join("\n", Db.Errors));
                Runner = new MissionRunner(W.Hub, Db);
                Triggers = new TriggerManager(W.Hub, Db, Runner.Log, Runner);
                W.Hub.Bus.Subscribe<MinigameRequested>(m => Minigames.Add(m.Minigame));
            }

            public void Run(double seconds)
            {
                for (double t = 0; t < seconds; t += 0.25)
                {
                    Runner.Tick(0.25f);
                    Triggers.Tick(0.25f);
                }
            }

            public string Stage => Runner.Ctx?.StageId;

            public void Start()
            {
                W.Publish(new TalkedTo { NpcId = "npc_x_tester" });
                Run(1.1);
                Assert.Equal("go", Stage);
            }

            public void Dispose()
            {
                Triggers.Dispose();
                Runner.Dispose();
            }
        }

        [Fact]
        public void EveryOtherObjectiveType_CanBeCompleted_AndRewardsAreGiven()
        {
            using (var s = new Setup())
            {
                MissionDef m = s.Db.Get("side_test_all_types");
                s.W.ActiveHeroId = "p_sainik";
                Assert.False(s.Triggers.IsAvailable(m)); // start_as p_bhanu
                s.W.ActiveHeroId = "p_bhanu";
                Assert.True(s.Triggers.IsAvailable(m));

                s.Start();
                // go: reach A; talking alone is not enough until the done_when flag is set.
                s.W.MovePlayerTo("loc_a", 2, 0);
                s.W.Publish(new TalkedTo { NpcId = "npc_x_tester" });
                s.Run(0.5);
                Assert.Equal("go", s.Stage);
                Assert.Contains("reach_a", s.Runner.Ctx.DoneObjectives);
                s.W.Flags.Set("test.ok", true);
                s.Run(0.5);
                Assert.Equal("plan", s.Stage);

                // plan: the loud approach -> the branch goes to "loud".
                s.W.Publish(new ApproachChosen { ApproachId = "loud" });
                s.Run(0.25);
                Assert.Equal("loud", s.Stage);
                Assert.Equal("loud", (string)s.W.Flags.Get("approach"));

                // loud: the group task went to all three bandits; two down is enough; then rest 3 s.
                Assert.Equal(3, s.W.Npcs.Values.Count(n => n.Task == "fight_player"));
                s.W.Publish(new NpcDown { EntityId = s.Runner.Ctx.EntityIdOf("bandit_1"), Killed = true });
                s.W.Publish(new NpcDown { EntityId = s.Runner.Ctx.EntityIdOf("bandit_2"), Fled = true });
                Assert.Equal(2, s.Runner.Ctx.GetCounter("downed"));
                s.Run(1);
                Assert.Equal("loud", s.Stage); // still resting
                s.Run(3);
                Assert.Equal("escort", s.Stage);

                // escort: the elder walks to B; the player drives there.
                string elder = s.Runner.Ctx.EntityIdOf("elder");
                s.W.Npcs[elder].Pos = s.W.Locations["loc_b"].OffsetM(2, 0);
                s.Run(0.5);
                Assert.Contains("walk", s.Runner.Ctx.DoneObjectives);
                s.W.MovePlayerTo("loc_b");
                s.Run(0.5);
                Assert.Equal("escort", s.Stage); // on foot does not count
                s.W.Publish(new PlayerVehicleChanged { Vehicle = "veh_chariot" });
                s.Run(0.5);
                Assert.Equal("hold", s.Stage);

                // hold: minigames were asked for; finish them, then the time runs out.
                Assert.Contains("dice", s.Minigames);
                Assert.Contains("recite_message", s.Minigames);
                s.W.Publish(new ReciteMistake());
                s.W.Publish(new ReciteMistake());
                s.W.Publish(new MinigameResult { Minigame = "dice", Success = true });
                s.W.Publish(new MinigameResult { Minigame = "recite_message", Success = true });
                s.W.Publish(new RaceFinished { Place = 1 });
                s.Run(3.5);
                Assert.Equal("hold", s.Stage); // defend needs 5 s
                s.Run(2);
                Assert.Equal(MissionState.Idle, s.Runner.State);
                Assert.True(s.Runner.LastResult.Passed);
                Assert.True(s.W.Flags.IsTrue("test.won_race"));
                Assert.Equal(10, s.W.Xp(null));
                Assert.Equal(0.5, s.W.Nishka(null), 6);
                Assert.Equal(2, s.W.Numbers["p_bhanu.cattle"]);

                // Repeatable with a 2 game hour cooldown.
                Assert.False(s.Triggers.IsAvailable(m));
                s.W.Hub.Clock.AdvanceGameMinutes(121);
                Assert.True(s.Triggers.IsAvailable(m));
            }
        }

        [Fact]
        public void QuietApproach_TakesTheOtherBranch()
        {
            using (var s = new Setup())
            {
                s.Start();
                s.W.Flags.Set("test.ok", true);
                s.W.MovePlayerTo("loc_a");
                s.W.Publish(new TalkedTo { NpcId = "npc_x_tester" });
                s.Run(0.5);
                s.W.Publish(new ApproachChosen { ApproachId = "quiet" });
                s.Run(0.25);
                Assert.Equal("quiet", s.Stage);
            }
        }

        [Fact]
        public void MistakesCounter_And_DeadEscort_FailTheMission()
        {
            using (var s = new Setup())
            {
                s.Start();
                s.W.Flags.Set("test.ok", true);
                s.W.MovePlayerTo("loc_a");
                s.W.Publish(new TalkedTo { NpcId = "npc_x_tester" });
                s.Run(0.5);
                s.W.Publish(new ApproachChosen { ApproachId = "quiet" });
                s.Run(0.25);
                s.W.MovePlayerTo("loc_b");
                s.Run(0.5);
                Assert.Equal("escort", s.Stage);

                // The elder dies: global fail; retry from the "escort" checkpoint brings him back.
                s.W.Npcs[s.Runner.Ctx.EntityIdOf("elder")].Dead = true;
                s.Run(0.25);
                Assert.Equal("elder_died", s.Runner.LastResult.FailId);
                Assert.True(s.Runner.Retry());
                Assert.Equal("escort", s.Stage);
                Assert.False(s.W.Npcs[s.Runner.Ctx.EntityIdOf("elder")].Dead);
                Assert.Single(s.W.Npcs); // one elder, not two

                s.W.Npcs[s.Runner.Ctx.EntityIdOf("elder")].Pos = s.W.Locations["loc_b"];
                s.W.Publish(new PlayerVehicleChanged { Vehicle = "veh_chariot" });
                s.Run(0.5);
                Assert.Equal("hold", s.Stage);
                for (int i = 0; i < 3; i++) s.W.Publish(new ReciteMistake());
                s.Run(0.25);
                Assert.Equal(MissionState.Failed, s.Runner.State);
                Assert.Equal("too_many_mistakes", s.Runner.LastResult.FailId);
                Assert.Equal("Three wrong words.", s.Runner.LastResult.FailReason);
            }
        }

        [Fact]
        public void Conditions_FlagNotAnyAllTimeBetween()
        {
            var w = new FakeWorld();
            MissionDb db = MissionDb.FromObjects(new[] { JObject.Parse(Mission) });
            var ctx = new MissionCtx(db.Get("side_test_all_types"), w.Hub, new MissionLog()) { Conditions = new ConditionEval(), Actions = new ActionExec() };
            JObject C(string json) => JObject.Parse(json);

            Assert.False(ctx.Eval(C("{'type':'flag','flag':'x.y'}")));
            Assert.True(ctx.Eval(C("{'type':'flag','flag':'x.y','equals':false}"))); // never set = false
            w.Flags.Set("x.y", "passed");
            Assert.True(ctx.Eval(C("{'type':'flag','flag':'x.y','equals':'passed'}")));
            Assert.False(ctx.Eval(C("{'type':'flag','flag':'x.y','equals':'failed'}")));
            Assert.True(ctx.Eval(C("{'type':'not','of':[{'type':'flag','flag':'nope'}]}")));
            Assert.True(ctx.Eval(C("{'type':'any','of':[{'type':'flag','flag':'nope'},{'type':'flag','flag':'x.y'}]}")));
            Assert.False(ctx.Eval(C("{'type':'all','of':[{'type':'flag','flag':'nope'},{'type':'flag','flag':'x.y'}]}")));

            w.Hub.Clock.SetTimeOfDay(23, 30);
            Assert.True(ctx.Eval(C("{'type':'time_between','from':22,'to':4}")));
            Assert.False(ctx.Eval(C("{'type':'time_between','from':3,'to':6}")));
            w.Hub.Clock.SetTimeOfDay(4, 30);
            Assert.True(ctx.Eval(C("{'type':'time_between','from':3,'to':6}")));

            w.AddSkillXp(null, "vak", 250); // skill 25 in the fake
            Assert.True(ctx.Eval(C("{'type':'skill_at_least','skill':'vak','value':20}")));
            Assert.False(ctx.Eval(C("{'type':'skill_at_least','skill':'vak','value':30}")));
            Assert.True(ctx.Eval(C("{'type':'chapter_at_least','value':1}")));
            Assert.True(ctx.Eval(C("{'type':'grade_at_least','grade':'padati'}")));
            Assert.False(ctx.Eval(C("{'type':'grade_at_least','grade':'rathi'}")));
        }
    }
}
