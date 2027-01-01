using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// The field "big" (doc 26 N1): several files, or several acts of one file, played as one big mission.
    /// The reader keeps it; the files name each other.
    /// </summary>
    public class BigMissionTests
    {
        private const string File = @"{
          'schema_version': '1.0', 'id': 'side_test_big', 'kind': 'story', 'title': { 'en': 'The first act' },
          'big': { 'id': 'test_big', 'act': 2, 'of': 4, 'next': NEXT, 'title': { 'en': 'The whole', 'hi': 'पूरा' }, 'hook': { 'en': 'Go.' },
                   'acts': [ { 'stage': 'b', 'title': { 'en': 'The second act' } } ] },
          'giver': { 'npc': 'npc_x_headman', 'location': 'loc_well', 'blip': { 'icon': 'story' } },
          'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_headman' }, 'start_stage': 'a',
          'stages': [ { 'id': 'a', 'objectives': [ { 'id': 'w', 'type': 'wait', 'hud': { 'en': 'Wait.' }, 'params': { 'seconds': 1 } } ], 'next': 'b' },
                      { 'id': 'b', 'checkpoint': true, 'objectives': [ { 'id': 'x', 'type': 'wait', 'hud': { 'en': 'Wait.' }, 'params': { 'seconds': 1 } } ], 'next': 'pass' } ],
          'rewards': {} }";

        private static MissionDef Read(string next, List<string> errors) =>
            MissionParser.Parse(JObject.Parse(File.Replace("NEXT", next)), "side_test_big", errors);

        [Fact]
        public void TheFieldIsRead_WithOneNextFileOrSeveral()
        {
            var errors = new List<string>();
            MissionDef m = Read("'side_test_c'", errors);
            Assert.Empty(errors);
            Assert.Equal(("test_big", 2, 4), (m.Big.Id, m.Big.Act, m.Big.Of));
            Assert.Equal(new[] { "side_test_c" }, m.Big.Next);
            Assert.Equal("The whole", (string)m.Big.Title["en"]);
            Assert.Equal("Go.", (string)m.Big.Hook["en"]);
            Assert.Equal("b", m.Big.Acts.Single().Key);
            Assert.Equal("The second act", (string)m.Big.Acts.Single().Value["en"]);
            Assert.Equal(new[] { "side_test_p", "side_test_k" }, Read("[ 'side_test_p', 'side_test_k' ]", errors).Big.Next);
            Assert.Empty(errors);
        }

        [Fact]
        public void EveryBigMissionOfTheGame_LeadsFromActToAct_AndAnOrdinaryOneHasNone()
        {
            MissionDb db = SchoolOfArmsHarness.Db;
            Assert.Null(db.Get("ch01_school_of_arms").Big);
            int n = 0;
            foreach (MissionDef m in db.All.Where(x => x.Big != null))
            {
                n++;
                int last = m.Big.Act + m.Big.Acts.Count;
                Assert.Equal(last < m.Big.Of, m.Big.Next.Count > 0);
                Assert.All(m.Big.Acts, a => Assert.True(m.GetStage(a.Key) != null && m.GetStage(a.Key).Checkpoint, m.Id + ": " + a.Key));
                foreach (string id in m.Big.Next) Assert.Equal((m.Big.Id, last + 1), (db.Get(id).Big.Id, db.Get(id).Big.Act));
            }
            Assert.True(n >= 2, "expected the files of The Cut Rope, found " + n);
        }
    }
}
