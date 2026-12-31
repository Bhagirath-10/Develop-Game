using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    /// <summary>
    /// Loads every game/missions/*.json into a typed MissionDef (doc 14 B9.2) and checks it.
    ///
    /// Load errors (the mission must not be played until fixed):
    /// - the file name and "id" differ, or the file is not valid JSON;
    /// - start_stage, a "next" or a branch "goto" names a stage that does not exist;
    /// - a conversation named by an action, an objective or a choice's "then" does not exist;
    /// - a timer is checked or stopped but never started; objective_done names no objective;
    /// - a condition, action or objective type is not implemented (or misses a needed field);
    /// - a trigger type is unknown; set_npc_task names nothing the mission spawns.
    /// Warnings (the game still runs): missions named by unlocks or mission_passed that do not
    /// exist yet (content still being written).
    /// The JSON schema itself is checked in CI by Python (tests/), not here.
    /// </summary>
    public sealed class MissionDb
    {
        /// <summary>Trigger types the TriggerManager knows (schema enum).</summary>
        public static readonly string[] TriggerTypes =
        {
            "enter_blip", "talk_to_npc", "message_received", "enter_area", "time_of_day", "pick_up_item", "mission_passed", "random_spawn",
        };

        private readonly Dictionary<string, MissionDef> _byId = new Dictionary<string, MissionDef>(StringComparer.Ordinal);
        private readonly List<MissionDef> _all = new List<MissionDef>();

        /// <summary>Problems that make a mission wrong. Each line starts with the file.</summary>
        public readonly List<string> Errors = new List<string>();

        /// <summary>Things to look at that do not stop the game.</summary>
        public readonly List<string> Warnings = new List<string>();

        public IReadOnlyList<MissionDef> All => _all;

        public int Count => _all.Count;

        public MissionDef Get(string id) => id != null && _byId.TryGetValue(id, out MissionDef m) ? m : null;

        public bool Has(string id) => id != null && _byId.ContainsKey(id);

        /// <summary>
        /// Loads every .json under game/missions/. The evaluators tell which condition, action and
        /// objective types exist (pass the same ones the runner uses).
        /// </summary>
        public static MissionDb Load(GameData data, ConditionEval conds = null, ActionExec acts = null, ObjectiveFactory objs = null)
        {
            if (data == null) throw new ArgumentNullException(nameof(data));
            var db = new MissionDb();
            foreach (string path in data.ListJson("missions"))
            {
                JObject o;
                try
                {
                    o = data.LoadObject(path);
                }
                catch (Exception ex)
                {
                    db.Errors.Add(path + ": " + ex.Message);
                    continue;
                }
                string fileId = System.IO.Path.GetFileNameWithoutExtension(path);
                db.AddMission(o, path, fileId);
            }
            db.Check(conds ?? new ConditionEval(), acts ?? new ActionExec(), objs ?? new ObjectiveFactory());
            return db;
        }

        /// <summary>Builds a db from JObjects (tests, tools). Call Check after.</summary>
        public static MissionDb FromObjects(IEnumerable<JObject> missions, ConditionEval conds = null, ActionExec acts = null, ObjectiveFactory objs = null)
        {
            var db = new MissionDb();
            foreach (JObject o in missions) db.AddMission(o, (string)o["id"] ?? "?", null);
            db.Check(conds ?? new ConditionEval(), acts ?? new ActionExec(), objs ?? new ObjectiveFactory());
            return db;
        }

        private void AddMission(JObject o, string where, string fileId)
        {
            MissionDef m = MissionParser.Parse(o, where, Errors);
            if (m.Id == null) return;
            if (fileId != null && fileId != m.Id) Errors.Add(where + ": id '" + m.Id + "' is not the file name");
            if (_byId.ContainsKey(m.Id))
            {
                Errors.Add(where + ": a second mission with id " + m.Id);
                return;
            }
            _byId[m.Id] = m;
            _all.Add(m);
        }

        // ------------------------------------------------------------ reference checks

        private void Check(ConditionEval conds, ActionExec acts, ObjectiveFactory objs)
        {
            foreach (MissionDef m in _all) CheckMission(m, conds, acts, objs);
        }

        private void CheckMission(MissionDef m, ConditionEval conds, ActionExec acts, ObjectiveFactory objs)
        {
            string w = m.Id;
            var startedTimers = new HashSet<string>(StringComparer.Ordinal);
            var usedTimers = new List<KeyValuePair<string, string>>();
            var objectiveIds = new HashSet<string>(StringComparer.Ordinal);
            var spawnIds = new List<JObject>();
            var taskIds = new List<KeyValuePair<string, string>>();
            var objectiveDoneRefs = new List<KeyValuePair<string, string>>();
            var missionRefs = new List<KeyValuePair<string, string>>();

            // Walks a condition tree for references (timers, objectives, missions).
            void Refs(JObject c, string where)
            {
                if (c == null) return;
                string type = MissionParser.Str(c, "type");
                if (type == "timer_expired") usedTimers.Add(new KeyValuePair<string, string>(MissionParser.Str(c, "timer"), where));
                if (type == "objective_done") objectiveDoneRefs.Add(new KeyValuePair<string, string>(MissionParser.Str(c, "objective"), where));
                if (type == "mission_passed") missionRefs.Add(new KeyValuePair<string, string>(MissionParser.Str(c, "mission"), where));
                if (c["of"] is JArray of) foreach (JToken t in of) Refs(t as JObject, where);
            }
            void Cond(JToken c, string where)
            {
                if (c == null) return;
                conds.Validate(c, where, Errors);
                Refs(c as JObject, where);
            }
            void Act(JToken a, string where)
            {
                acts.Validate(a, where, Errors);
                if (!(a is JObject ao)) return;
                string type = MissionParser.Str(ao, "do");
                string conv = MissionParser.Str(ao, "conversation");
                if ((type == "play_cutscene" || type == "play_dialogue") && conv != null && m.GetConversation(conv) == null)
                    Errors.Add(where + ": conversation '" + conv + "' does not exist");
                if (type == "start_timer") startedTimers.Add(MissionParser.Str(ao, "timer"));
                if (type == "stop_timer") usedTimers.Add(new KeyValuePair<string, string>(MissionParser.Str(ao, "timer"), where));
                if (type == "spawn_npc" || type == "spawn_prop") spawnIds.Add(ao);
                if (type == "set_npc_task" || type == "perform") taskIds.Add(new KeyValuePair<string, string>(MissionParser.Str(ao, "id"), where));
                if (type == "unlock_mission") missionRefs.Add(new KeyValuePair<string, string>(MissionParser.Str(ao, "mission"), where));
            }
            void ActIf(JToken a, string where) { if (a is JObject ao && ao["if"] != null) { if (ao["if"] is JObject c) Cond(c, where + " if"); else Errors.Add(where + ": if is not a condition"); } }
            void Acts(JArray list, string where)
            {
                if (list == null) return;
                for (int i = 0; i < list.Count; i++) { Act(list[i], where + "[" + i + "]"); ActIf(list[i], where + "[" + i + "]"); }
            }

            // Header.
            if (Array.IndexOf(TriggerTypes, m.Trigger.Type) < 0) Errors.Add(w + ": unknown trigger type '" + m.Trigger.Type + "'");
            if (m.Trigger.Type == "mission_passed") missionRefs.Add(new KeyValuePair<string, string>(m.Trigger.Mission, w + " trigger"));
            for (int i = 0; i < m.Availability.Requires.Count; i++) Cond(m.Availability.Requires[i], w + " availability[" + i + "]");

            // Stages.
            if (m.StartStage == null || m.GetStage(m.StartStage) == null) Errors.Add(w + ": start_stage '" + m.StartStage + "' does not exist");
            foreach (StageDef s in m.Stages)
            {
                string sw = w + " stage " + s.Id;
                if (s.Id == "pass" || s.Id == "fail") Errors.Add(sw + ": 'pass' and 'fail' are reserved");
                Acts(s.OnEnter, sw + " on_enter");
                Acts(s.OnExit, sw + " on_exit");
                if (s.CompleteWhen != "all" && s.CompleteWhen != "any") Errors.Add(sw + ": complete_when must be all or any");

                foreach (ObjectiveDef o in s.Objectives)
                {
                    string ow = sw + " objective " + o.Id;
                    objectiveIds.Add(o.Id);
                    objs.Validate(o, ow, Errors);
                    JourneyLeg.Validate(o, ow, Errors);
                    ActIf(o.Raw, ow);
                    if (o.DoneWhen != null) Cond(o.DoneWhen, ow + " done_when");
                    CheckObjectiveConversation(m, o, ow);
                    string until = o.P("until_timer");
                    if (until != null) usedTimers.Add(new KeyValuePair<string, string>(until, ow));
                    string untilObj = o.P("until_objective");
                    if (untilObj != null) objectiveDoneRefs.Add(new KeyValuePair<string, string>(untilObj, ow));
                    // A follow ends where its target ends: it needs a location, a walk_to task for the target, or a chase.
                    if (o.Type == "follow" && o.Location == null && !TargetReachesPlaceObjective.IsChase(o) && !HasWalkTo(m, o.Target))
                        Errors.Add(ow + ": a follow needs a location, a walk_to task for its target (set_npc_task) or a chase (params.catch_m)");
                }
                for (int i = 0; i < s.Fail.Count; i++) CheckFail(s.Fail[i], sw + " fail[" + i + "]", Cond);

                if (s.Next != null)
                {
                    if (!IsTarget(m, s.Next)) Errors.Add(sw + ": next '" + s.Next + "' does not exist");
                }
                for (int i = 0; i < s.Branches.Count; i++)
                {
                    BranchDef b = s.Branches[i];
                    if (b.Goto == null || !IsTarget(m, b.Goto)) Errors.Add(sw + ": branch goto '" + b.Goto + "' does not exist");
                    if (b.If != null) Cond(b.If, sw + " next[" + i + "].if");
                }
            }

            for (int i = 0; i < m.GlobalFail.Count; i++) CheckFail(m.GlobalFail[i], w + " global_fail[" + i + "]", Cond);

            // Conversations: choices.
            foreach (ConversationDef c in m.Conversations.Values)
            {
                string cw = w + " conversation " + c.Id;
                if (c.Lines.Count == 0) Errors.Add(cw + ": no lines");
                foreach (ChoiceDef ch in c.Choices)
                {
                    string chw = cw + " choice " + ch.Id;
                    if (ch.Requires != null) Cond(ch.Requires, chw + " requires");
                    Acts(ch.Effects, chw + " effects");
                    if (ch.Then != null && m.GetConversation(ch.Then) == null) Errors.Add(chw + ": then '" + ch.Then + "' does not exist");
                }
            }

            // Medals, outcomes, approaches.
            foreach (MedalDef md in m.Medals)
            {
                if (md.Check == null) Errors.Add(w + " medal " + md.Id + ": no check");
                else Cond(md.Check, w + " medal " + md.Id);
            }
            foreach (OutcomeDef oc in m.Outcomes)
            {
                if (oc.When != null) Cond(oc.When, w + " outcome " + oc.Id);
                Acts(oc.Actions, w + " outcome " + oc.Id + " actions");
            }
            if (m.Raw["approaches"] is JArray aps)
            {
                foreach (JToken a in aps)
                {
                    if (a["requires"] is JArray req) for (int i = 0; i < req.Count; i++) Cond(req[i], w + " approach " + a["id"] + " requires[" + i + "]");
                }
            }

            // Collected references.
            foreach (var t in usedTimers)
            {
                if (t.Key == null || !startedTimers.Contains(t.Key)) Errors.Add(t.Value + ": timer '" + t.Key + "' is never started");
            }
            foreach (var r in objectiveDoneRefs)
            {
                if (r.Key == null || !objectiveIds.Contains(r.Key)) Errors.Add(r.Value + ": objective '" + r.Key + "' does not exist");
            }
            foreach (var r in missionRefs)
            {
                if (r.Key != null && r.Key != m.Id && !Has(r.Key)) Warnings.Add(r.Value + ": mission '" + r.Key + "' is not written yet");
            }
            CheckTaskTargets(spawnIds, taskIds);
            CheckUnlocks(m);
        }

        private static bool IsTarget(MissionDef m, string next) => next == "pass" || next == "fail" || m.GetStage(next) != null;

        /// <summary>
        /// Does the mission give the target (its id, its bare id, or a spawned id with that npc) a
        /// walk_to task with a location (TargetReachesPlaceObjective.RouteEnd)?
        /// </summary>
        private static bool HasWalkTo(MissionDef m, string target)
        {
            if (target == null) return false;
            var ids = new HashSet<string>(StringComparer.Ordinal) { target };
            if (MissionCtx.Bare(target) != null) ids.Add(MissionCtx.Bare(target));
            foreach (StageDef s in m.Stages)
                foreach (JArray list in new[] { s.OnEnter, s.OnExit })
                    foreach (JToken t in list)
                        if (t is JObject a && MissionParser.Str(a, "do") == "spawn_npc" && MissionParser.Str(a, "npc") == target && MissionParser.Str(a, "id") != null)
                            ids.Add(MissionParser.Str(a, "id"));
            foreach (StageDef s in m.Stages)
                foreach (JArray list in new[] { s.OnEnter, s.OnExit })
                    foreach (JToken t in list)
                        if (t is JObject a && MissionParser.Str(a, "do") == "set_npc_task" && MissionParser.Str(a, "task") == "walk_to" &&
                            MissionParser.Str(a, "location") != null && ids.Contains(MissionParser.Str(a, "id") ?? ""))
                            return true;
            return false;
        }

        private void CheckFail(FailDef f, string where, Action<JToken, string> cond)
        {
            if (f.Id == null) Errors.Add(where + ": no id");
            if (f.When == null) Errors.Add(where + ": no 'when'");
            else cond(f.When, where);
            if (f.Reason == null) Errors.Add(where + ": no reason");
        }

        // watch_cutscene must name a conversation; choose needs one unless it picks approaches or crew.
        private void CheckObjectiveConversation(MissionDef m, ObjectiveDef o, string where)
        {
            string conv = o.P("conversation");
            if (conv != null)
            {
                if (m.GetConversation(conv) == null) Errors.Add(where + ": conversation '" + conv + "' does not exist");
                return;
            }
            if (o.Type == "watch_cutscene")
            {
                if (m.GetConversation(o.Target) == null) Errors.Add(where + ": target '" + o.Target + "' is not a conversation");
            }
            else if (o.Type == "choose")
            {
                string from = o.P("from") ?? o.Target;
                if (from == "approaches" || from == "crew") return;
                ConversationDef c = m.GetConversation(o.Target);
                if (c == null) Errors.Add(where + ": target '" + o.Target + "' is not a conversation");
                else if (c.Choices.Count == 0) Errors.Add(where + ": conversation '" + c.Id + "' has no choices");
            }
        }

        // set_npc_task must name something spawned in the mission, a group of them (see
        // MissionCtx.EntitiesFor), or a roster NPC of the world (npc_...).
        private void CheckTaskTargets(List<JObject> spawns, List<KeyValuePair<string, string>> tasks)
        {
            foreach (var t in tasks)
            {
                string id = t.Key;
                if (id == null) continue;
                if (id.StartsWith("npc_", StringComparison.Ordinal)) continue;
                bool found = false;
                foreach (JObject s in spawns)
                {
                    string sid = MissionParser.Str(s, "id");
                    string model = MissionParser.Str(s, "model");
                    if (sid == id || (model != null && model + "s" == id) || (sid != null && sid.StartsWith(id + "_", StringComparison.Ordinal)))
                    {
                        found = true;
                        break;
                    }
                }
                if (!found) Errors.Add(t.Value + ": set_npc_task id '" + id + "' is not spawned in this mission");
            }
        }

        private void CheckUnlocks(MissionDef m)
        {
            void Check(JObject rewards, string where)
            {
                if (!(rewards?["unlocks"] is JArray u)) return;
                foreach (JToken t in u)
                {
                    string s = (string)t;
                    if (s != null && s.StartsWith("mission:", StringComparison.Ordinal) && !Has(s.Substring(8)))
                        Warnings.Add(where + ": unlock " + s + " is not written yet");
                }
            }
            Check(m.Rewards, m.Id + " rewards");
            foreach (OutcomeDef oc in m.Outcomes) Check(oc.Rewards, m.Id + " outcome " + oc.Id);
        }
    }
}
