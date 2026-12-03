using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    // Services the mission system needs that are not in Core yet.
    // Boot code puts them into the ServiceHub with hub.Register<T>(...).
    // When one is missing, the mission system still runs: the action logs "not yet" and goes on.
    //
    // NOTE for the lead: IFlagStore and IHeroProgress are used by other systems too (save, UI,
    // shops). They live here so this lane did not edit Core; they can move to Core later.

    /// <summary>
    /// Game flags: named values like "prologue.done" = true or "ch01.school_of_arms" = "passed".
    /// A flag that was never set reads as null (and counts as false).
    /// </summary>
    public interface IFlagStore
    {
        /// <summary>The value, or null when the flag was never set.</summary>
        JToken Get(string flag);

        /// <summary>Sets a flag. null removes it.</summary>
        void Set(string flag, JToken value);
    }

    /// <summary>A simple in-memory flag store. Saves into body.world.flags.</summary>
    public sealed class FlagStore : IFlagStore, ISaveable
    {
        private readonly Dictionary<string, JToken> _flags = new Dictionary<string, JToken>(StringComparer.Ordinal);

        public string SaveKey => "flags";

        public int Count => _flags.Count;

        public JToken Get(string flag)
        {
            if (flag == null) return null;
            return _flags.TryGetValue(flag, out JToken v) ? v : null;
        }

        public void Set(string flag, JToken value)
        {
            if (string.IsNullOrEmpty(flag)) return;
            if (value == null || value.Type == JTokenType.Null) _flags.Remove(flag);
            else _flags[flag] = value.DeepClone();
        }

        /// <summary>True when the flag is set to true (or to any value that is not false, 0 or "").</summary>
        public bool IsTrue(string flag) => FlagValues.IsTruthy(Get(flag));

        public IEnumerable<KeyValuePair<string, JToken>> All => _flags;

        /// <summary>Writes every flag into body.world.flags (other fields of world are kept).</summary>
        public void Capture(JObject body)
        {
            JObject world = body["world"] as JObject;
            if (world == null)
            {
                world = new JObject();
                body["world"] = world;
            }
            var flags = new JObject();
            foreach (var kv in _flags) flags[kv.Key] = kv.Value.DeepClone();
            world["flags"] = flags;
        }

        public void Restore(JObject body)
        {
            _flags.Clear();
            if (body?["world"]?["flags"] is JObject flags)
            {
                foreach (var p in flags.Properties()) _flags[p.Name] = p.Value.DeepClone();
            }
        }
    }

    /// <summary>Small helpers to compare flag values.</summary>
    public static class FlagValues
    {
        /// <summary>null, false, 0 and "" are false; every other value is true.</summary>
        public static bool IsTruthy(JToken v)
        {
            if (v == null) return false;
            switch (v.Type)
            {
                case JTokenType.Null:
                case JTokenType.Undefined:
                    return false;
                case JTokenType.Boolean:
                    return (bool)v;
                case JTokenType.Integer:
                case JTokenType.Float:
                    return (double)v != 0;
                case JTokenType.String:
                    return ((string)v).Length > 0;
                default:
                    return true;
            }
        }

        /// <summary>
        /// The "flag" condition: does the flag value equal the wanted value?
        /// A flag that was never set equals false. Numbers compare as numbers.
        /// </summary>
        public static bool AreEqual(JToken flagValue, JToken wanted)
        {
            if (wanted == null || wanted.Type == JTokenType.Null) wanted = true;
            if (wanted.Type == JTokenType.Boolean) return IsTruthy(flagValue) == (bool)wanted;
            if (flagValue == null || flagValue.Type == JTokenType.Null) return false;
            bool wantNum = wanted.Type == JTokenType.Integer || wanted.Type == JTokenType.Float;
            bool haveNum = flagValue.Type == JTokenType.Integer || flagValue.Type == JTokenType.Float;
            if (wantNum && haveNum) return Math.Abs((double)wanted - (double)flagValue) < 1e-9;
            return string.Equals(flagValue.ToString(), wanted.ToString(), StringComparison.Ordinal);
        }
    }

    /// <summary>
    /// The hero numbers that missions read and change (doc 02 B7-B9): Dharma, standing with each
    /// kingdom, skills, XP, king's men, cattle and grain. Money and items are in IInventory.
    /// heroId null = the active hero.
    /// </summary>
    public interface IHeroProgress
    {
        /// <summary>The story chapter the game is in (1-18).</summary>
        int Chapter { get; }

        int Dharma(string heroId);
        void AddDharma(string heroId, int amount);

        /// <summary>Standing with an org id (kuru, pandava, city ...), -5..+5 per change.</summary>
        int Standing(string heroId, string org);
        void AddStanding(string heroId, string org, int amount);

        /// <summary>Skill value 0..100 (dhanus, gudha, vak ...).</summary>
        int Skill(string heroId, string skill);
        void AddSkillXp(string heroId, string skill, int amount);

        int Xp(string heroId);
        void AddXp(string heroId, int amount);
        int Level(string heroId);

        /// <summary>padati, ardharathi, rathi, atirathi, maharathi.</summary>
        string Grade(string heroId);

        /// <summary>The highest king's men level on this hero (0..5).</summary>
        int KingsMenLevel(string heroId);
        void SetKingsMenLevel(string heroId, int level);

        void AddCattle(string heroId, int amount);
        void AddGrain(string heroId, int amount);
    }

    /// <summary>Screen fades (actions fade_out / fade_in). Returns a handle that is done when the fade ends.</summary>
    public interface IScreenFader
    {
        ActionHandle Fade(bool toBlack, float seconds);
    }

    /// <summary>Weather control (action set_weather), e.g. "smoke", "storm_far", "clear".</summary>
    public interface IWeatherControl
    {
        void SetWeather(string weatherId);
    }

    /// <summary>Runners with spoken messages (action send_message; doc 02 "our phone").</summary>
    public interface IMessenger
    {
        void Send(string fromNpc, string heroId, string text, string missionId);
    }

    /// <summary>Starts minigames (archery, dice ...). The result comes back as a MinigameResult event.</summary>
    public interface IMinigameHost
    {
        void Start(string minigame, string objectiveId, JObject parameters);
    }

    /// <summary>Text lookup for Localization keys. When missing, the "en" text is used.</summary>
    public interface ITextLookup
    {
        bool TryGet(string key, out string text);
    }

    /// <summary>
    /// What an action gives back when it takes time (a cutscene, a fade). The stage waits on
    /// Blocking handles before it runs the next action.
    /// </summary>
    public sealed class ActionHandle
    {
        /// <summary>A handle that is already done.</summary>
        public static readonly ActionHandle Done = new ActionHandle(false) { IsDone = true };

        public bool IsDone { get; private set; }

        /// <summary>True = the next action of the list waits until this one is done.</summary>
        public bool Blocking { get; }

        public ActionHandle(bool blocking)
        {
            Blocking = blocking;
        }

        public void Complete() => IsDone = true;
    }
}
