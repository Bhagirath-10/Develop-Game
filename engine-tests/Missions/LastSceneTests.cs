using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// The scene that ends a mission, as in the JS preview (preview/test_last_scene.mjs): the mission is passed when it is
    /// over, not in its first moment. It is the last stage's on_exit, where his last answer leads, or the outcome's own
    /// (the four endings of the game). The ending he saw is the one he gets, and nothing is given twice.
    /// </summary>
    public class LastSceneTests
    {
        private sealed class Run : System.IDisposable
        {
            public readonly FakeWorld W = new FakeWorld();
            public readonly MissionRunner Runner;
            public readonly List<string> Log = new List<string>();

            public Run(string how, string kind = "cutscene")
            {
                W.Locations["loc_a"] = new WorldPos(5.0, 5.0);
                string then = how == "answer" ? ", 'then': 'c_end'" : "";
                string exit = how == "on_exit" ? "{ 'do': 'play_cutscene', 'conversation': 'c_end' }"
                    : "{ 'do': 'set_flag', 'flag': 'job.way', 'value': 'home' }";
                string outcomes = how == "outcome"
                    ? "{ 'id': 'home', 'when': { 'type': 'flag', 'flag': 'job.way', 'equals': 'home' }, 'rewards': { 'nishka': 2 }, 'actions': [ { 'do': 'play_cutscene', 'conversation': 'c_end' }, { 'do': 'set_flag', 'flag': 'job.done', 'value': true } ] }, { 'id': 'other', 'actions': [ { 'do': 'play_cutscene', 'conversation': 'c_other' } ] }"
                    : "{ 'id': 'only' }";
                string line = "{ 'speaker': 'narrator', 'text': { 'en': 'one two three four' } }";
                MissionDb db = MissionDb.FromObjects(new[] { JObject.Parse(@"{
                  'schema_version': '1.0', 'id': 'side_test_last', 'kind': 'job', 'title': { 'en': 'Last' },
                  'giver': { 'npc': 'npc_x_tester', 'location': 'loc_a', 'blip': { 'icon': 'job' } },
                  'availability': { 'repeatable': true },
                  'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_tester', 'ask_to_start': false },
                  'rewards': { 'nishka': 5 }, 'start_stage': 's',
                  'global_fail': [ { 'id': 'died', 'when': { 'type': 'player_dead' }, 'reason': { 'en': 'You died.' } } ],
                  'stages': [ { 'id': 's', 'on_enter': [ { 'do': 'start_timer', 'timer': 't', 'seconds': 8 } ],
                    'objectives': [ { 'id': 'ask', 'type': 'choose', 'hud': { 'en': 'Answer.' }, 'params': { 'conversation': 'c_ask' } } ],
                    'fail': [ { 'id': 'late', 'when': { 'type': 'timer_expired', 'timer': 't' }, 'reason': { 'en': 'Late.' } } ],
                    'on_exit': [ " + exit + @" ], 'next': 'pass' } ],
                  'dialogue': [
                    { 'id': 'c_ask', 'kind': 'choice', 'lines': [ " + line + @" ], 'choices': [
                      { 'id': 'yes', 'text': { 'en': 'Yes' }" + then + @" }, { 'id': 'no', 'text': { 'en': 'No' } } ] },
                    { 'id': 'c_end', 'kind': '" + kind + @"', 'lines': [ " + line + ", " + line + ", " + line + ", " + line + @" ] },
                    { 'id': 'c_other', 'kind': 'cutscene', 'lines': [ " + line + @" ] } ],
                  'outcomes': [ " + outcomes + " ] }") });
                Assert.True(db.Errors.Count == 0, string.Join("\n", db.Errors));
                Runner = new MissionRunner(W.Hub, db);
                W.Hub.Bus.Subscribe<DialogueStarted>(e => Log.Add("started " + e.Conversation));
                W.Hub.Bus.Subscribe<DialogueFinished>(e => Log.Add("finished " + e.Conversation));
                W.Hub.Bus.Subscribe<MissionPassed>(e => Log.Add("passed " + e.OutcomeId));
                W.Hub.Bus.Subscribe<MissionFailed>(e => Log.Add("failed " + e.FailId));
                Assert.True(Runner.Start("side_test_last"));
                Tick(4);
                W.Publish(new PlayerChoseOption { Conversation = "c_ask", ChoiceId = "yes" });
            }

            public void Tick(double seconds)
            {
                for (double t = 0; t < seconds; t += 0.25) Runner.Tick(0.25f);
            }

            public void Dispose() => Runner.Dispose();
        }

        [Theory]
        [InlineData("on_exit")]
        [InlineData("answer")]
        [InlineData("outcome")]
        public void ThePassWaitsForTheLastScene_NoClockRuns_NothingFails(string how)
        {
            using (var r = new Run(how))
            {
                r.Tick(1);
                Assert.True(r.Runner.InLastScene);
                Assert.Equal(MissionState.Stage, r.Runner.State);
                double was = r.Runner.Ctx.ElapsedSeconds;
                r.W.Publish(new PlayerDied());
                r.Tick(6); // the count-down of 8 s would have run out
                Assert.Equal(was, r.Runner.Ctx.ElapsedSeconds, 6);
                r.Tick(10);
                Assert.Equal(MissionState.Idle, r.Runner.State);
                Assert.Equal(new[] { "started c_ask", "finished c_ask", "started c_end", "finished c_end", how == "outcome" ? "passed home" : "passed only" }, r.Log);
                Assert.Equal(how == "outcome" ? 7.0 : 5.0, r.W.Nishka(null), 6);
            }
        }

        [Fact]
        public void TheEndingHeSawIsTheOneHeGets_AndItsOtherActionsCountAtThePass()
        {
            using (var r = new Run("outcome"))
            {
                r.Tick(1);
                Assert.Null(r.W.Flags.Get("job.done"));
                r.W.Flags.Set("job.way", "road");
                r.Tick(16);
                Assert.Equal("home", r.Runner.LastResult.OutcomeId);
                Assert.True((bool)r.W.Flags.Get("job.done"));
                Assert.DoesNotContain("started c_other", r.Log);
            }
        }

        [Fact]
        public void Skipped_ItIsPassedAtOnce()
        {
            using (var r = new Run("outcome"))
            {
                r.Tick(1);
                r.W.Publish(new SkipConversation { Conversation = "c_end" });
                r.Tick(0.5);
                Assert.True(r.Runner.LastResult.Passed);
            }
        }

        [Fact]
        public void PlainTalkDoesNotHoldThePass()
        {
            using (var r = new Run("on_exit", "scripted"))
            {
                r.Tick(0.5);
                Assert.True(r.Runner.LastResult.Passed);
                Assert.DoesNotContain("finished c_end", r.Log);
            }
        }
    }
}
