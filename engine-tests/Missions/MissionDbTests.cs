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
    /// <summary>Test (a): every mission file loads with zero errors, and every type used is implemented.</summary>
    public class MissionDbTests
    {
        private static MissionDb Db => SchoolOfArmsHarness.Db;

        [Fact]
        public void EveryMissionFile_Loads_WithZeroLoadErrors()
        {
            int files = Directory.GetFiles(Path.Combine(TestPaths.GameFolder, "missions"), "*.json").Length;
            Assert.True(files >= 2, "expected the mission files, found " + files);      // the set grows; every file must load
            Assert.True(Db.Errors.Count == 0, "load errors:\n" + string.Join("\n", Db.Errors));
            Assert.Equal(files, Db.Count);
        }

        [Fact]
        public void EveryRememberedChoice_IsPaidOffByALaterMission_AtOneOfItsStages()
        {
            // doc 18 CE2: "Ekalavya will remember this." is said only when a later mission pays it off by name
            var payoffs = new Dictionary<string, (MissionDef m, PayoffDef p)>();
            foreach (MissionDef m in Db.All)
                foreach (PayoffDef p in m.Payoffs)
                {
                    Assert.False(payoffs.ContainsKey(p.Id), "payoff defined twice: " + p.Id);
                    Assert.True(m.GetStage(p.Stage) != null, m.Id + ": payoff " + p.Id + " names no stage of the mission (" + p.Stage + ")");
                    Assert.False(string.IsNullOrEmpty(p.Speaker), m.Id + ": payoff " + p.Id + " has no speaker");
                    payoffs[p.Id] = (m, p);
                }
            var named = new HashSet<string>();
            int remembered = 0;
            foreach (MissionDef m in Db.All)
                foreach (ConversationDef c in m.Conversations.Values)
                    foreach (ChoiceDef ch in c.Choices)
                    {
                        if (ch.RememberWho == null && ch.PayoffIds.Count == 0) continue;
                        remembered++;
                        Assert.True(ch.RememberWho != null && ch.PayoffIds.Count > 0, m.Id + " " + c.Id + "." + ch.Id + ": a remembered choice names who and its payoffs");
                        foreach (string id in ch.PayoffIds)
                        {
                            Assert.True(payoffs.ContainsKey(id), m.Id + " " + c.Id + "." + ch.Id + ": no mission pays off " + id);
                            Assert.True(payoffs[id].m.Chapter >= m.Chapter && payoffs[id].m.Id != m.Id, id + " is paid off later than " + m.Id);
                            named.Add(id);
                        }
                    }
            Assert.True(remembered >= 6, "remembered choices: " + remembered);
            Assert.Empty(payoffs.Keys.Where(k => !named.Contains(k)));
        }

        [Fact]
        public void EveryConditionActionObjectiveAndTriggerType_UsedInTheFiles_IsImplemented()
        {
            var conds = new SortedSet<string>();
            var acts = new SortedSet<string>();
            var objs = new SortedSet<string>();
            var trigs = new SortedSet<string>();
            foreach (string f in Directory.GetFiles(Path.Combine(TestPaths.GameFolder, "missions"), "*.json"))
            {
                JObject m = JObject.Parse(File.ReadAllText(f));
                trigs.Add((string)m["trigger"]["type"]);
                Walk(m, conds, acts, objs);
            }

            // Floors only prove the walk found the types (doc 14 counted 26 actions, 18 objectives, ~20 conditions
            // over all chapters; fewer chapters use fewer). Every type found must be implemented, below, and
            // EveryTypeInTheSchema_IsImplemented checks every type the format allows.
            Assert.True(conds.Count >= 10, "condition types found: " + string.Join(", ", conds));
            Assert.True(acts.Count >= 15, "action types found: " + string.Join(", ", acts));
            Assert.True(objs.Count >= 10, "objective types found: " + string.Join(", ", objs));

            var ce = new ConditionEval();
            var ae = new ActionExec();
            var of = new ObjectiveFactory();
            var missing = conds.Where(t => !ce.IsKnown(t)).Select(t => "condition " + t)
                .Concat(acts.Where(t => !ae.IsKnown(t)).Select(t => "action " + t))
                .Concat(objs.Where(t => !of.IsKnown(t)).Select(t => "objective " + t))
                .Concat(trigs.Where(t => !MissionDb.TriggerTypes.Contains(t)).Select(t => "trigger " + t))
                .ToList();
            Assert.True(missing.Count == 0, "not implemented: " + string.Join(", ", missing));
        }

        [Fact]
        public void EveryTypeInTheSchema_IsImplemented()
        {
            JObject schema = JObject.Parse(File.ReadAllText(Path.Combine(TestPaths.GameFolder, "schema", "mission.schema.json")));
            JObject defs = (JObject)schema["$defs"];
            var ce = new ConditionEval();
            var ae = new ActionExec();
            var of = new ObjectiveFactory();
            foreach (string t in defs["condition"]["properties"]["type"]["enum"].Values<string>()) Assert.True(ce.IsKnown(t), "condition " + t);
            foreach (string t in defs["action"]["properties"]["do"]["enum"].Values<string>()) Assert.True(ae.IsKnown(t), "action " + t);
            foreach (string t in defs["objective"]["properties"]["type"]["enum"].Values<string>()) Assert.True(of.IsKnown(t), "objective " + t);
            foreach (string t in schema["properties"]["trigger"]["properties"]["type"]["enum"].Values<string>()) Assert.Contains(t, MissionDb.TriggerTypes);
        }

        [Fact]
        public void SchoolOfArms_TypedHeader_IsRead()
        {
            MissionDef m = Db.Get("ch01_school_of_arms");
            Assert.NotNull(m);
            Assert.Equal("story", m.Kind);
            Assert.Equal(1, m.Chapter);
            Assert.Equal("kuru", m.Kingdom);
            Assert.Equal("npc_o_armoury_master", m.Giver.Npc);
            Assert.Equal("loc_school_armoury", m.Giver.Location);
            Assert.Equal("A", m.Giver.BlipLetter);
            Assert.True(m.Availability.HasHours);
            Assert.Equal(5, m.Availability.HoursFrom);
            Assert.Equal(11, m.Availability.HoursTo);
            Assert.Equal(0, m.Availability.MaxKingsMen);
            Assert.Single(m.Availability.Requires);
            Assert.Equal("enter_blip", m.Trigger.Type);
            Assert.Equal(3, m.Trigger.RadiusM);
            Assert.True(m.Trigger.AskToStart);
            Assert.Equal("intro", m.StartStage);
            Assert.Equal(new[] { "intro", "the_shove", "carry_bows", "practice", "set_target", "the_test", "report" }, m.Stages.Select(s => s.Id));
            Assert.Equal(3, m.GlobalFail.Count);
            Assert.Equal(3, m.Medals.Count);
            Assert.Equal(2, m.Outcomes.Count);
            Assert.Contains("bird_target", m.CleanupKeep);
            Assert.Contains("item_bow_bundle", m.ItemsUsed);
            Assert.Equal(2, m.Retry.SkipAfterFails);
        }

        [Fact]
        public void BrokenReferences_AreLoadErrors()
        {
            var m = (JObject)Db.Get("ch01_school_of_arms").Raw.DeepClone();
            m["id"] = "ch01_broken_copy";
            m["start_stage"] = "nowhere";
            JArray stages = (JArray)m["stages"];
            stages[0]["next"] = "missing_stage";
            ((JArray)stages[0]["on_enter"]).Add(new JObject { ["do"] = "play_cutscene", ["conversation"] = "c_missing" });
            ((JArray)stages[0]["on_enter"]).Add(new JObject { ["do"] = "dance_wildly" });
            ((JArray)stages[0]["on_enter"]).Add(new JObject { ["do"] = "set_npc_task", ["id"] = "ghosts", ["task"] = "idle" });
            ((JArray)stages[1]["fail"]).Add(new JObject
            {
                ["id"] = "odd",
                ["when"] = new JObject { ["type"] = "moon_is_blue" },
                ["reason"] = new JObject { ["en"] = "x" },
            });
            ((JArray)stages[1]["fail"]).Add(new JObject
            {
                ["id"] = "never_started",
                ["when"] = new JObject { ["type"] = "timer_expired", ["timer"] = "no_such_timer" },
                ["reason"] = new JObject { ["en"] = "x" },
            });
            stages[2]["objectives"][0]["type"] = "levitate";
            m["dialogue"].First(c => (string)c["id"] == "c_retainer")["choices"][0]["then"] = "c_nothing";
            m["trigger"]["type"] = "telepathy";

            MissionDb db = MissionDb.FromObjects(new[] { m });
            string all = string.Join("\n", db.Errors);
            Assert.Contains("start_stage 'nowhere'", all);
            Assert.Contains("next 'missing_stage'", all);
            Assert.Contains("conversation 'c_missing'", all);
            Assert.Contains("unknown action 'dance_wildly'", all);
            Assert.Contains("set_npc_task id 'ghosts'", all);
            Assert.Contains("unknown condition type 'moon_is_blue'", all);
            Assert.Contains("timer 'no_such_timer' is never started", all);
            Assert.Contains("unknown objective type 'levitate'", all);
            Assert.Contains("then 'c_nothing'", all);
            Assert.Contains("unknown trigger type 'telepathy'", all);
        }

        [Fact]
        public void MissingRequiredField_IsALoadError()
        {
            var m = (JObject)Db.Get("ch01_school_of_arms").Raw.DeepClone();
            ((JObject)m["stages"][0]["on_enter"][1]).Remove("id"); // spawn_npc without id
            ((JObject)m["global_fail"][2]["when"]).Replace(new JObject { ["type"] = "counter_at_least", ["value"] = 2 });
            MissionDb db = MissionDb.FromObjects(new[] { m });
            string all = string.Join("\n", db.Errors);
            Assert.Contains("(spawn_npc): missing 'id'", all);
            Assert.Contains("(counter_at_least): missing 'counter'", all);
        }

        [Fact]
        public void UnwrittenMissions_AreWarnings_NotErrors()
        {
            // A copy of ch01 that unlocks a mission nobody has written. Built here (not read from the
            // real files) so the test still holds when other agents write the missing missions.
            var m = (JObject)Db.Get("ch01_school_of_arms").Raw.DeepClone();
            m["id"] = "ch01_unwritten_copy";
            ((JArray)m["stages"][0]["on_enter"]).Add(new JObject { ["do"] = "unlock_mission", ["mission"] = "side_not_written_yet" });
            MissionDb db = MissionDb.FromObjects(new[] { m });
            Assert.Empty(db.Errors.Where(e => e.Contains("side_not_written_yet")));
            Assert.Contains(db.Warnings, w => w.Contains("side_not_written_yet"));
        }

        // Collects every condition type, action and objective type in a mission tree.
        private static void Walk(JToken t, ISet<string> conds, ISet<string> acts, ISet<string> objs)
        {
            if (t is JObject o)
            {
                foreach (JProperty p in o.Properties())
                {
                    if (p.Name == "sources") continue;
                    if (p.Name == "do" && p.Value.Type == JTokenType.String) acts.Add((string)p.Value);
                    if (IsConditionKey(p.Name)) CollectConditions(p.Value, conds);
                    if (p.Name == "objectives" && p.Value is JArray list)
                    {
                        foreach (JToken ob in list) objs.Add((string)ob["type"]);
                    }
                    Walk(p.Value, conds, acts, objs);
                }
            }
            else if (t is JArray a)
            {
                foreach (JToken c in a) Walk(c, conds, acts, objs);
            }
        }

        private static bool IsConditionKey(string key) =>
            key == "when" || key == "if" || key == "check" || key == "done_when" || key == "requires";

        private static void CollectConditions(JToken t, ISet<string> conds)
        {
            if (t is JArray arr)
            {
                foreach (JToken c in arr) CollectConditions(c, conds);
                return;
            }
            if (!(t is JObject o) || o["type"] == null) return;
            conds.Add((string)o["type"]);
            if (o["of"] is JArray of) foreach (JToken c in of) CollectConditions(c, conds);
        }
    }
}
