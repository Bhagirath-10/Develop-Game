using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// The "replay" field (doc 02 B11, doc 11 C8, doc 16 M4 and CI test 18): a passed mission whose
    /// file allows it can be played again from the journal, in a sandbox that changes 0 flags,
    /// Dharma, standing or money; only new medals and a better time are kept.
    /// </summary>
    public class ReplayTests
    {
        private const string Mission = @"{
          'schema_version': '1.0', 'id': 'side_test_replay', 'kind': 'story',
          'title': { 'en': 'A choice at the well' },
          'giver': { 'npc': 'npc_x_headman', 'location': 'loc_well', 'blip': { 'icon': 'story' } },
          'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_headman' },
          'player': { 'loadout': [ 'item_torch' ] },
          'replay': { 'allowed': true },
          'start_stage': 'meet',
          'stages': [
            { 'id': 'meet', 'checkpoint': true,
              'on_enter': [ { 'do': 'spawn_npc', 'id': 'headman', 'npc': 'npc_x_headman', 'model': 'elder', 'location': 'loc_well' },
                            { 'do': 'open_area', 'id': 'test_valley' } ],
              'objectives': [ { 'id': 'greet', 'type': 'talk_to', 'hud': { 'en': 'Greet the headman.' }, 'target': 'npc_x_headman' } ],
              'on_exit': [ { 'do': 'set_flag', 'flag': 'test.met', 'value': true }, { 'do': 'add_nishka', 'amount': 3 },
                           { 'do': 'give_item', 'item': 'item_rope' } ],
              'next': 'judge' },
            { 'id': 'judge', 'checkpoint': true,
              'objectives': [ { 'id': 'decide', 'type': 'choose', 'hud': { 'en': 'Judge the quarrel.' }, 'target': 'c_quarrel' } ],
              'next': 'pass' } ],
          'dialogue': [
            { 'id': 'c_quarrel', 'kind': 'choice', 'lines': [ { 'speaker': 'npc_x_headman', 'text': { 'en': 'Who drinks first?' } } ],
              'choices': [
                { 'id': 'share', 'text': { 'en': 'By turns.' },
                  'effects': [ { 'do': 'add_dharma', 'amount': 5 }, { 'do': 'add_standing', 'org': 'kuru', 'amount': 2 }, { 'do': 'set_flag', 'flag': 'test.kind', 'value': true } ] },
                { 'id': 'harsh', 'text': { 'en': 'Whoever pays me.' },
                  'effects': [ { 'do': 'add_dharma', 'amount': -8 }, { 'do': 'add_nishka', 'amount': 20 }, { 'do': 'set_flag', 'flag': 'test.harsh', 'value': true },
                               { 'do': 'unlock_mission', 'mission': 'side_test_replay' } ] } ] } ],
          'medals': [ { 'id': 'hard_word', 'text': { 'en': 'Take the money.' }, 'check': { 'type': 'flag', 'flag': 'test.harsh', 'equals': true } } ],
          'rewards': { 'xp': 50, 'nishka': 10, 'items': [ 'item_honey' ], 'standing': { 'kuru': 1 }, 'skill_xp': { 'vak': 15 },
                       'flags': { 'test.reward_flag': true }, 'unlocks': [ 'area:test_reward_area' ] },
          'outcomes': [
            { 'id': 'hard_end', 'when': { 'type': 'flag', 'flag': 'test.harsh', 'equals': true },
              'actions': [ { 'do': 'set_flag', 'flag': 'test.ending', 'value': 'hard' }, { 'do': 'add_cattle', 'amount': 2 } ] },
            { 'id': 'kind_end', 'actions': [ { 'do': 'set_flag', 'flag': 'test.ending', 'value': 'kind' } ] } ],
          'cleanup': { 'keep': [ 'headman' ] }
        }";

        private const string NoReplay = @"{
          'schema_version': '1.0', 'id': 'side_test_once', 'kind': 'story', 'title': { 'en': 'Once' },
          'giver': { 'npc': 'npc_x_headman', 'location': 'loc_well', 'blip': { 'icon': 'story' } },
          'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_headman' }, 'start_stage': 'a',
          'stages': [ { 'id': 'a', 'objectives': [ { 'id': 'w', 'type': 'wait', 'hud': { 'en': 'Wait.' }, 'params': { 'seconds': 1 } } ], 'next': 'pass' } ],
          'rewards': {} }";

        private sealed class Setup : System.IDisposable
        {
            public readonly FakeWorld W = new FakeWorld();
            public readonly MissionDb Db;
            public readonly MissionRunner Runner;
            public string Answer = "share";
            public readonly List<ChoiceOffered> Pending = new List<ChoiceOffered>();

            public Setup()
            {
                W.Locations["loc_well"] = new WorldPos(5.0, 5.0);
                W.PlayerPosition = new WorldPos(5.0, 5.0);
                Db = MissionDb.FromObjects(new[] { JObject.Parse(Mission), JObject.Parse(NoReplay) });
                Assert.True(Db.Errors.Count == 0, string.Join("\n", Db.Errors));
                Runner = new MissionRunner(W.Hub, Db);
                W.Hub.Bus.Subscribe<ChoiceOffered>(c => Pending.Add(c));
            }

            /// <summary>Greets the headman, answers the quarrel and ticks until the mission ends.</summary>
            public void PlayThrough(double maxSeconds = 120)
            {
                W.Publish(new TalkedTo { NpcId = "npc_x_headman" });
                for (double t = 0; t < maxSeconds && Runner.State != MissionState.Idle; t += 0.5)
                {
                    if (Runner.Ctx?.StageId == "meet") W.Publish(new TalkedTo { NpcId = "npc_x_headman" });
                    foreach (ChoiceOffered c in Pending.ToList())
                    {
                        Pending.Remove(c);
                        W.Publish(new PlayerChoseOption { Conversation = c.Conversation, ChoiceId = Answer });
                    }
                    Runner.Tick(0.5f);
                }
                Assert.Equal(MissionState.Idle, Runner.State);
            }

            /// <summary>Everything the sandbox must leave as it was.</summary>
            public string Snapshot()
            {
                var flags = new SortedDictionary<string, string>();
                foreach (var kv in W.Flags.All) flags[kv.Key] = kv.Value.ToString(Newtonsoft.Json.Formatting.None);
                var numbers = new SortedDictionary<string, int>(W.Numbers.Where(kv => kv.Value != 0).ToDictionary(kv => kv.Key, kv => kv.Value));
                string items = string.Join(",", new[] { "item_torch", "item_rope", "item_honey" }.Select(i => i + "=" + W.Count(null, i)));
                PassedRecord r = Runner.Log.GetPassed("side_test_replay");
                return string.Join("|", flags.Select(kv => kv.Key + "=" + kv.Value)) + " # " +
                       string.Join("|", numbers.Select(kv => kv.Key + "=" + kv.Value)) + " # " + items + " # nishka=" + W.Nishka(null) +
                       " # areas=" + string.Join(",", W.OpenAreas.OrderBy(a => a)) + " # unlocks=" + string.Join(",", Runner.Log.Unlocks.OrderBy(u => u)) +
                       " # outcome=" + r?.Outcome + " times=" + r?.Times + " hero=" + r?.Hero + " day=" + r?.Day;
            }

            public void Dispose() => Runner.Dispose();
        }

        [Fact]
        public void Replay_NeedsTheFieldAndAFirstPass()
        {
            using (var s = new Setup())
            {
                Assert.True(s.Db.Get("side_test_replay").Replay.Allowed);
                Assert.False(s.Db.Get("side_test_once").Replay.Given);
                Assert.False(s.Db.Get("side_test_once").Replay.Allowed); // no field = no replay

                Assert.False(s.Runner.CanReplay("side_test_replay"));
                Assert.False(s.Runner.StartReplay("side_test_replay")); // never passed
                s.Runner.Log.MarkPassed("side_test_once", "p_sainik", 1, 0, null, null, 5);
                Assert.False(s.Runner.StartReplay("side_test_once")); // passed, but its file allows no replay
                Assert.Empty(s.Runner.ReplayableMissions());

                Assert.True(s.Runner.Start("side_test_replay"));
                s.PlayThrough();
                Assert.True(s.Runner.LastResult.Passed);
                Assert.Equal(new[] { "side_test_replay" }, s.Runner.ReplayableMissions());
            }
        }

        [Fact]
        public void Replay_IsASandbox_OnlyMedalsAndBestTimeStay()
        {
            using (var s = new Setup())
            {
                // First play: the kind answer, no medal.
                Assert.True(s.Runner.Start("side_test_replay"));
                s.PlayThrough();
                Assert.Equal("kind_end", s.Runner.LastResult.OutcomeId);
                Assert.Equal(5, s.W.Dharma(null));
                Assert.Equal(13, s.W.Nishka(null));
                Assert.Equal(1, s.W.Count(null, "item_honey"));
                Assert.Contains("test_valley", s.W.OpenAreas);
                PassedRecord first = s.Runner.Log.GetPassed("side_test_replay");
                Assert.Empty(first.Medals);
                int firstTime = first.BestTimeS;
                int calls = s.W.Calls.Count;
                s.W.OpenAreas.Remove("test_valley"); // so we can see that a replay does not open it again
                string canon = s.Snapshot();

                // Replay: the hard answer (Dharma -8, +20 money, an unlock), which earns the medal.
                s.Answer = "harsh";
                var passedEvents = new List<MissionPassed>();
                s.W.Hub.Bus.Subscribe<MissionPassed>(e => passedEvents.Add(e));
                Assert.True(s.Runner.StartReplay("side_test_replay"));
                Assert.True(s.Runner.IsReplaying);
                s.PlayThrough();

                Assert.True(s.Runner.LastResult.Passed);
                Assert.Equal("hard_end", s.Runner.LastResult.OutcomeId);
                Assert.True(Assert.Single(passedEvents).Replay);
                Assert.Equal(canon, s.Snapshot()); // 0 flags, Dharma, standing, XP, items, money, areas, unlocks changed
                PassedRecord after = s.Runner.Log.GetPassed("side_test_replay");
                Assert.Contains("hard_word", after.Medals); // the medal is kept
                Assert.Equal("kind_end", after.Outcome);   // the canon outcome stays
                Assert.Equal(1, after.Times);
                Assert.True(after.BestTimeS <= firstTime);

                // No checkpoint or auto save was written by the replay; nothing it spawned stays.
                var replayCalls = s.W.Calls.Skip(calls).ToList();
                Assert.DoesNotContain(replayCalls, c => c.StartsWith("WriteCheckpoint") || c.StartsWith("AutoSave"));
                Assert.Empty(s.W.Npcs.Values.Where(n => n.NpcId == "npc_x_headman").Skip(1));
            }
        }

        [Fact]
        public void QuittingAReplay_PutsEverythingBack_AndIsNeverSaved()
        {
            using (var s = new Setup())
            {
                Assert.True(s.Runner.Start("side_test_replay"));
                s.PlayThrough();
                string canon = s.Snapshot();

                Assert.True(s.Runner.StartReplay("side_test_replay"));
                s.W.Publish(new TalkedTo { NpcId = "npc_x_headman" });
                for (int i = 0; i < 20 && s.Runner.Ctx.StageId == "meet"; i++) s.Runner.Tick(0.5f);
                Assert.Equal("judge", s.Runner.Ctx.StageId); // money and a rope were given on the way

                var body = new JObject();
                s.Runner.Capture(body);
                Assert.Equal(JTokenType.Null, body["missions"]["active"].Type); // a replay is never the saved mission

                Assert.True(s.Runner.Quit());
                Assert.Equal(canon, s.Snapshot());
            }
        }

        [Fact]
        public void RealMissionFiles_ReplayRules()
        {
            MissionDb db = SchoolOfArmsHarness.Db;
            var bad = new List<string>();
            foreach (MissionDef m in db.All)
            {
                bool oneTimeChoice = OneTimeChoice(m);
                if (oneTimeChoice && m.Replay.Allowed) bad.Add(m.Id + ": a one-time choice mission must not be replayable");
                if (oneTimeChoice && string.IsNullOrEmpty(m.Replay.Reason)) bad.Add(m.Id + ": say why it cannot be replayed (replay.reason)");
                if (m.Kind == "story" && !m.Replay.Given) bad.Add(m.Id + ": a story mission must say whether it can be replayed");
                if (!oneTimeChoice && m.Kind == "story" && !m.Replay.Allowed) bad.Add(m.Id + ": story missions without a one-time choice should be replayable (doc 02 B11)");
            }
            Assert.True(bad.Count == 0, string.Join("\n", bad));
            Assert.True(db.All.Count(m => m.Replay.Allowed) >= 100);
        }

        /// <summary>
        /// A choice that is made once for the whole game: a choose objective marked cannot_skip or
        /// great_choice (doc 02 B11), or the chapter's lasting Dharma choice (tag dharma_choice, doc 16 M21).
        /// </summary>
        public static bool OneTimeChoice(MissionDef m)
        {
            if (m.Raw["tags"] is JArray tags && tags.Any(t => (string)t == "dharma_choice")) return true;
            return m.Stages.SelectMany(s => s.Objectives).Any(o => o.Type == "choose" && (o.PBool("cannot_skip") || o.PBool("great_choice")));
        }
    }
}
