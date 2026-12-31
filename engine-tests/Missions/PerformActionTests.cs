using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// The "perform" action (scene direction): known to the runner, the same acts as the schema, checked at load (its id
    /// must be spawned), passed to an INpcActing world, skipped by a world without one (the robot).
    /// </summary>
    public class PerformActionTests
    {
        [Fact]
        public void Perform_IsKnown_AndTheActsAreTheSchemas()
        {
            Assert.True(new ActionExec().IsKnown("perform"));
            JObject schema = JObject.Parse(File.ReadAllText(Path.Combine(TestPaths.GameFolder, "schema", "mission.schema.json")));
            var acts = schema["$defs"]["act"]["enum"].Values<string>().ToList();
            Assert.Equal(acts.OrderBy(x => x, StringComparer.Ordinal), PerformAction.Acts.OrderBy(x => x, StringComparer.Ordinal));
            foreach (string a in new[] { "kneel", "shoot_bow", "aim_bow", "weep", "embrace", "hammer", "ride", "drive" }) Assert.Contains(a, PerformAction.Acts);
        }

        [Fact]
        public void Perform_NeedsAnIdAndAnAct()
        {
            var errors = new List<string>();
            var exec = new ActionExec();
            exec.Validate(JObject.Parse("{\"do\":\"perform\",\"id\":\"drona\",\"act\":\"kneel\"}"), "ok", errors);
            Assert.Empty(errors);
            exec.Validate(JObject.Parse("{\"do\":\"perform\",\"id\":\"drona\"}"), "no act", errors);
            Assert.Single(errors);
        }

        [Fact]
        public void TheFilesThatDirectTheirScenes_Load()
        {
            MissionDb db = SchoolOfArmsHarness.Db;
            Assert.Empty(db.Errors);
            int performs = 0;
            foreach (string id in new[] { "ch01_school_of_arms", "ch01_ekalavya" })
            {
                MissionDef m = db.Get(id);
                Assert.NotNull(m);
                foreach (StageDef s in m.Stages) foreach (JToken t in s.OnEnter.Concat(s.OnExit)) if ((string)t["do"] == "perform") performs++;
            }
            Assert.True(performs >= 4, "perform actions: " + performs);
        }

        [Fact]
        public void TheTest_ThePrincesAimAtTheBird_AndDronaEmbracesHisPupil()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                var acting = new ActingNpcs(h.W);
                h.Hub.Npcs = acting;
                h.StartByTrigger();
                h.Intro();
                h.Shove();
                h.CarryBows();
                h.Practice(5);
                h.SetTarget();
                Assert.Contains(acting.Acts, a => a.Act == "aim_bow" && a.Target == "loc_school_tree_target" && a.Loop);
                Assert.Equal(4, acting.Acts.Count(a => a.Act == "aim_bow"));            // the four princes, each by his entity id
                Assert.All(acting.Acts, a => Assert.True(h.W.Exists(a.EntityId), a.EntityId));
                h.TheTest();
                Assert.Contains(acting.Acts, a => a.Act == "embrace" && a.EntityId == h.Entity("drona") && a.Target == "arjuna" && !a.Loop && a.Seconds == 4f);
                Assert.Equal("report", h.Stage);
            }
        }

        [Fact]
        public void AWorldThatCannotAct_JustGoesOn()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.StartByTrigger();
                h.Intro();
                h.Shove();
                h.CarryBows();
                h.Practice(5);
                h.SetTarget();
                h.TheTest();
                Assert.Equal("report", h.Stage);
            }
        }

        /// <summary>The fake world's people, who can also act.</summary>
        private sealed class ActingNpcs : INpcService, INpcActing
        {
            public sealed class Call { public string EntityId, Act, Target; public float Seconds; public bool Loop; }
            public readonly List<Call> Acts = new List<Call>();
            private readonly INpcService _w;
            public ActingNpcs(FakeWorld w) { _w = w; }
            public void Perform(string entityId, string act, string target, float seconds, bool loop) =>
                Acts.Add(new Call { EntityId = entityId, Act = act, Target = target, Seconds = seconds, Loop = loop });
            public string Spawn(NpcSpawnRequest request) => _w.Spawn(request);
            public bool Despawn(string entityId) => _w.Despawn(entityId);
            public bool Exists(string entityId) => _w.Exists(entityId);
            public bool IsDead(string entityId) => _w.IsDead(entityId);
            public bool WasHurtByPlayer(string entityId) => _w.WasHurtByPlayer(entityId);
            public void SetTask(string entityId, string task, JObject args) => _w.SetTask(entityId, task, args);
            public bool TryGetPosition(string entityId, out WorldPos pos) => _w.TryGetPosition(entityId, out pos);
        }
    }
}
