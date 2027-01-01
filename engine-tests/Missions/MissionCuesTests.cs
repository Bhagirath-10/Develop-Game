using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// The cues of a mission: set_music (given back at the end, a fail, a retry, a skip and when it is left), look (the next
    /// action waits for it, once in a run) and "if" on actions and objectives. The same rules as preview/test_mission_cues.mjs.
    /// </summary>
    public class MissionCuesTests
    {
        private sealed class Director : IMusicDirector, ILookCamera
        {
            public string Mood = "auto";
            public readonly List<string> Stings = new List<string>();
            public ActionHandle Handle;
            public int Looks, Stops;
            public void Call(string mood, string sting, float seconds) { if (mood != null) Mood = mood; if (sting != null) Stings.Add(sting); }
            public ActionHandle Look(WorldPos at, string entityId, float seconds, float metres) { Looks++; return Handle = new ActionHandle(true); }
            public void Stop() { Stops++; Handle?.Complete(); }
        }

        private static MissionDb Db(string stages)
        {
            MissionDb db = MissionDb.FromObjects(new[] { JObject.Parse(@"{
              'schema_version': '1.0', 'id': 'side_test_cues', 'kind': 'job', 'title': { 'en': 'Cues' },
              'giver': { 'npc': 'npc_x_tester', 'location': 'loc_b', 'blip': { 'icon': 'job' } },
              'availability': { 'repeatable': true },
              'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_tester', 'ask_to_start': false },
              'retry': { 'from': 'checkpoint', 'skip_after_fails': 1 }, 'start_stage': 'one', 'stages': " + stages + "}") });
            Assert.True(db.Errors.Count == 0, string.Join("\n", db.Errors));
            return db;
        }

        private static FakeWorld World()
        {
            var w = new FakeWorld();
            w.Locations["loc_a"] = new WorldPos(5.0, 5.0);
            w.Locations["loc_b"] = new WorldPos(9.0, 9.0);
            w.MovePlayerTo("loc_b", 0, 0);
            return w;
        }

        private const string Music = @"[
          { 'id': 'one', 'checkpoint': true, 'on_enter': [ { 'do': 'set_music', 'value': 'chase', 'sting': 'conch' } ],
            'objectives': [ { 'id': 'go', 'type': 'go_to', 'hud': { 'en': 'a' }, 'location': 'loc_a', 'radius_m': 5 } ],
            'fail': [ { 'id': 'seen', 'when': { 'type': 'flag', 'flag': 'test.seen' }, 'reason': { 'en': 'seen' } } ], 'next': 'two' },
          { 'id': 'two', 'objectives': [ { 'id': 'back', 'type': 'go_to', 'hud': { 'en': 'b' }, 'location': 'loc_b', 'radius_m': 5 } ], 'next': 'pass' } ]";

        [Fact]
        public void TheMoodIsGivenBack_AtAFail_ARetry_ASkip_TheEnd_AndWhenItIsLeft()
        {
            FakeWorld w = World();
            var d = new Director();
            w.Hub.Register<IMusicDirector>(d);
            using (var r = new MissionRunner(w.Hub, Db(Music)))
            {
                void Fail() { w.Flags.Set("test.seen", true); r.Tick(0.1f); Assert.Equal(MissionState.Failed, r.State); w.Flags.Set("test.seen", false); }
                Assert.True(r.Start("side_test_cues"));
                Assert.Equal("chase", d.Mood);
                Assert.Equal(new[] { "conch" }, d.Stings);
                Fail();
                Assert.Equal("auto", d.Mood);
                Assert.True(r.Retry());
                Assert.Equal("chase", d.Mood);               // the stage calls it anew
                Fail();
                Assert.True(r.CanSkip);
                Assert.True(r.Skip());
                Assert.Equal("two", r.Ctx.StageId);
                Assert.Equal("auto", d.Mood);
                r.Abort();
                Assert.True(r.Start("side_test_cues"));
                Assert.Equal("chase", d.Mood);
                r.Abort();                                   // left, or a save is loaded
                Assert.Equal("auto", d.Mood);
                Assert.True(r.Start("side_test_cues"));
                w.MovePlayerTo("loc_a", 0, 0); r.Tick(0.1f); r.Tick(0.1f);
                Assert.Equal("chase", d.Mood);               // it lasts over the stages
                w.MovePlayerTo("loc_b", 0, 0); r.Tick(0.1f); r.Tick(0.1f);
                Assert.True(r.LastResult.Passed);
                Assert.Equal("auto", d.Mood);
            }
        }

        [Fact]
        public void WithoutADirector_AnEventTellsTheMood()
        {
            FakeWorld w = World();
            var moods = new List<string>();
            w.Hub.Bus.Subscribe<MissionMusic>(e => moods.Add(e.Mood));
            using (var r = new MissionRunner(w.Hub, Db(Music))) { r.Start("side_test_cues"); r.Abort(); }
            Assert.Equal(new[] { "chase", "auto" }, moods);
        }

        [Fact]
        public void TheLookHoldsTheNextAction_IsShownOnce_AndStopsAtAFail()
        {
            FakeWorld w = World();
            var d = new Director();
            w.Hub.Register<ILookCamera>(d);
            string stages = @"[ { 'id': 'one', 'checkpoint': true, 'on_enter': [ { 'do': 'look', 'location': 'loc_a', 'seconds': 2, 'm': 12 }, { 'do': 'set_flag', 'flag': 'test.after' } ],
              'objectives': [ { 'id': 'go', 'type': 'go_to', 'hud': { 'en': 'a' }, 'location': 'loc_a', 'radius_m': 5 } ],
              'fail': [ { 'id': 'seen', 'when': { 'type': 'flag', 'flag': 'test.seen' }, 'reason': { 'en': 'seen' } } ], 'next': 'pass' } ]";
            using (var r = new MissionRunner(w.Hub, Db(stages)))
            {
                r.Start("side_test_cues");
                for (int i = 0; i < 10; i++) r.Tick(0.1f);
                Assert.Equal(1, d.Looks);
                Assert.False(FlagValues.IsTruthy(w.Flags.Get("test.after")));
                Assert.Empty(r.Tracker.Active);
                w.Flags.Set("test.seen", true); r.Tick(0.1f);
                Assert.Equal(MissionState.Failed, r.State);
                Assert.True(d.Handle.IsDone);
                w.Flags.Set("test.seen", false);
                Assert.True(r.Retry());
                r.Tick(0.1f);
                Assert.Equal(1, d.Looks);
                Assert.True(FlagValues.IsTruthy(w.Flags.Get("test.after")));
                Assert.Single(r.Tracker.Active);
            }
        }

        private const string Ifs = @"[ { 'id': 'one', 'checkpoint': true,
            'on_enter': [ { 'do': 'set_flag', 'flag': 'test.friend', 'if': { 'type': 'flag', 'flag': 'test.prep' } },
                          { 'do': 'spawn_npc', 'id': 'friend', 'model': 'soldier', 'location': 'loc_b', 'if': { 'type': 'flag', 'flag': 'test.friend' } } ],
            'objectives': [
              { 'id': 'door', 'type': 'go_to', 'hud': { 'en': 'the door' }, 'location': 'loc_a', 'radius_m': 5, 'if': { 'type': 'not', 'of': [ { 'type': 'flag', 'flag': 'test.friend' } ] } },
              { 'id': 'home', 'type': 'go_to', 'hud': { 'en': 'home' }, 'location': 'loc_b', 'radius_m': 5, 'params': { 'after': 'door' } },
              { 'id': 'keep', 'type': 'wait', 'hud': { 'en': 'keep' }, 'params': { 'until_objective': 'door' } } ], 'next': 'pass' } ]";

        [Theory]
        [InlineData(false)]
        [InlineData(true)]
        public void AnObjectiveLeftOut_BlocksNothing(bool prepared)
        {
            FakeWorld w = World();
            w.Flags.Set("test.prep", prepared);
            using (var r = new MissionRunner(w.Hub, Db(Ifs)))
            {
                r.Start("side_test_cues");
                Assert.Equal(prepared ? new[] { "home", "keep" } : new[] { "door", "home", "keep" }, r.Tracker.Active.Select(o => o.Def.Id));
                Assert.Equal(prepared ? "home" : "the door", r.Tracker.HudText ?? "home");
                Assert.Equal(prepared, r.Ctx.EntitiesFor("friend").Count == 1);
                for (int i = 0; i < 5; i++) r.Tick(0.1f);
                Assert.Equal(prepared, r.LastResult != null && r.LastResult.Passed);
                if (prepared) return;
                w.MovePlayerTo("loc_a", 0, 0); r.Tick(0.1f); r.Tick(0.1f);
                w.MovePlayerTo("loc_b", 0, 0); r.Tick(0.1f); r.Tick(0.1f);
                Assert.True(r.LastResult.Passed);
            }
        }

        [Fact]
        public void ABadCondition_IsToldAtLoad()
        {
            JObject m = JObject.Parse("{'schema_version':'1.0','id':'side_test_cues','kind':'job','title':{'en':'x'},'giver':{'npc':'npc_x','location':'loc_b'},'trigger':{'type':'talk_to_npc'},'start_stage':'one','stages':[{'id':'one','on_enter':[{'do':'set_flag','flag':'a','if':{'type':'moon'}}],'objectives':[{'id':'a','type':'wait','hud':{'en':'a'},'if':{'type':'sun'}}],'next':'pass'}]}");
            List<string> e = MissionDb.FromObjects(new[] { m }).Errors;
            Assert.Contains(e, x => x.Contains("on_enter") && x.Contains("moon"));
            Assert.Contains(e, x => x.Contains("objective a") && x.Contains("sun"));
        }
    }
}
