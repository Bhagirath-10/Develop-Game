using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;

namespace Rathayuga.Missions
{
    /// <summary>One passed mission (save: body.missions.passed[]).</summary>
    public sealed class PassedRecord
    {
        public string Id;
        public string Hero;
        public int Day;
        public readonly HashSet<string> Medals = new HashSet<string>(StringComparer.Ordinal);
        public int BestTimeS = -1;
        public string Outcome;
        public int Times = 1;
        /// <summary>Absolute game minute of the last pass (for cooldowns). Not saved; rebuilt from Day.</summary>
        public long LastPassMinute;
    }

    /// <summary>
    /// The player's mission history: which missions passed (with medals and outcome), how often
    /// each checkpoint failed (for the skip offer), and which unlocks were given.
    /// MissionRunner writes it; TriggerManager reads it. Saved inside body.missions.
    /// </summary>
    public sealed class MissionLog
    {
        private readonly Dictionary<string, PassedRecord> _passed = new Dictionary<string, PassedRecord>(StringComparer.Ordinal);
        private readonly List<string> _passedOrder = new List<string>();
        private readonly Dictionary<string, int> _fails = new Dictionary<string, int>(StringComparer.Ordinal);
        private readonly HashSet<string> _unlocks = new HashSet<string>(StringComparer.Ordinal);

        public bool IsPassed(string missionId) => missionId != null && _passed.ContainsKey(missionId);

        public PassedRecord GetPassed(string missionId) => missionId != null && _passed.TryGetValue(missionId, out PassedRecord r) ? r : null;

        public IEnumerable<PassedRecord> Passed
        {
            get { foreach (string id in _passedOrder) yield return _passed[id]; }
        }

        /// <summary>Marks a mission passed (again). Medals add up over replays.</summary>
        public PassedRecord MarkPassed(string missionId, string hero, int day, long absMinute, IEnumerable<string> medals, string outcome, int timeS)
        {
            if (!_passed.TryGetValue(missionId, out PassedRecord r))
            {
                r = new PassedRecord { Id = missionId, Times = 0 };
                _passed[missionId] = r;
                _passedOrder.Add(missionId);
            }
            r.Hero = hero;
            r.Day = Math.Max(1, day);
            r.Times++;
            r.Outcome = outcome;
            r.LastPassMinute = absMinute;
            if (medals != null) r.Medals.UnionWith(medals);
            if (timeS >= 0 && (r.BestTimeS < 0 || timeS < r.BestTimeS)) r.BestTimeS = timeS;
            ClearFails(missionId);
            return r;
        }

        /// <summary>
        /// A replay from the journal passed (doc 16 M4): new medals and a better time are kept;
        /// the hero, day, outcome and pass count of the first play stay as they were.
        /// Returns null when the mission was never passed (then it cannot be a replay).
        /// </summary>
        public PassedRecord RecordReplay(string missionId, IEnumerable<string> medals, int timeS)
        {
            PassedRecord r = GetPassed(missionId);
            if (r == null) return null;
            if (medals != null) r.Medals.UnionWith(medals);
            if (timeS >= 0 && (r.BestTimeS < 0 || timeS < r.BestTimeS)) r.BestTimeS = timeS;
            ClearFails(missionId);
            return r;
        }

        // ------------------------------------------------------------ fails per checkpoint

        public static string FailKey(string missionId, string stageId) => missionId + ":" + stageId;

        public int FailsAt(string missionId, string stageId) =>
            _fails.TryGetValue(FailKey(missionId, stageId), out int n) ? n : 0;

        public int AddFail(string missionId, string stageId)
        {
            string key = FailKey(missionId, stageId);
            int n = (_fails.TryGetValue(key, out int old) ? old : 0) + 1;
            _fails[key] = n;
            return n;
        }

        public void ClearFails(string missionId)
        {
            var remove = new List<string>();
            foreach (string k in _fails.Keys) if (k.StartsWith(missionId + ":", StringComparison.Ordinal)) remove.Add(k);
            foreach (string k in remove) _fails.Remove(k);
        }

        // ------------------------------------------------------------ unlocks

        /// <summary>Unlock strings like "mission:ch01_ekalavya", "job:gopa", "area:hastinapura".</summary>
        public bool Unlock(string unlock) => !string.IsNullOrEmpty(unlock) && _unlocks.Add(unlock);

        public bool IsUnlocked(string unlock) => unlock != null && _unlocks.Contains(unlock);

        public IEnumerable<string> Unlocks => _unlocks;

        // ------------------------------------------------------------ save

        /// <summary>Writes passed and fails into a body.missions object (other fields are kept).</summary>
        public void WriteTo(JObject missions)
        {
            var passed = new JArray();
            foreach (PassedRecord r in Passed)
            {
                var o = new JObject { ["id"] = r.Id, ["hero"] = r.Hero ?? "p_sainik", ["day"] = r.Day };
                if (r.Medals.Count > 0)
                {
                    var medals = new List<string>(r.Medals);
                    medals.Sort(StringComparer.Ordinal);
                    o["medals"] = new JArray(medals);
                }
                if (r.BestTimeS >= 0) o["best_time_s"] = r.BestTimeS;
                if (r.Outcome != null) o["outcome"] = r.Outcome;
                if (r.Times > 1) o["times"] = r.Times;
                passed.Add(o);
            }
            missions["passed"] = passed;
            var fails = new JObject();
            foreach (var kv in _fails) fails[kv.Key] = kv.Value;
            missions["fails"] = fails;
        }

        /// <summary>Reads passed and fails from body.missions. (Unlocks are also kept as "unlocked.*" flags, which the flag store saves.)</summary>
        public void ReadFrom(JObject missions)
        {
            _passed.Clear();
            _passedOrder.Clear();
            _fails.Clear();
            if (missions == null) return;
            if (missions["passed"] is JArray passed)
            {
                foreach (JToken t in passed)
                {
                    if (!(t is JObject o)) continue;
                    string id = MissionParser.Str(o, "id");
                    if (id == null) continue;
                    var r = new PassedRecord
                    {
                        Id = id,
                        Hero = MissionParser.Str(o, "hero"),
                        Day = MissionParser.Int(o, "day", 1),
                        BestTimeS = MissionParser.Int(o, "best_time_s", -1),
                        Outcome = MissionParser.Str(o, "outcome"),
                        Times = MissionParser.Int(o, "times", 1),
                    };
                    r.LastPassMinute = (long)r.Day * Rathayuga.Core.GameClock.MinutesPerDay;
                    if (o["medals"] is JArray m) foreach (JToken x in m) r.Medals.Add((string)x);
                    if (!_passed.ContainsKey(id)) _passedOrder.Add(id);
                    _passed[id] = r;
                }
            }
            if (missions["fails"] is JObject fails)
            {
                foreach (JProperty p in fails.Properties())
                {
                    if (p.Value.Type == JTokenType.Integer) _fails[p.Name] = (int)p.Value;
                }
            }
        }
    }
}
