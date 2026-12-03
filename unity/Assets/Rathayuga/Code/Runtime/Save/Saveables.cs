using System;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Save
{
    /// <summary>An ISaveable made from two functions (for small systems and tests).</summary>
    public sealed class DelegateSaveable : ISaveable
    {
        private readonly Action<JObject> _capture;
        private readonly Action<JObject> _restore;

        public string SaveKey { get; }

        public DelegateSaveable(string key, Action<JObject> capture, Action<JObject> restore)
        {
            SaveKey = key ?? throw new ArgumentNullException(nameof(key));
            _capture = capture;
            _restore = restore;
        }

        public void Capture(JObject body) => _capture?.Invoke(body);

        public void Restore(JObject body) => _restore?.Invoke(body);
    }

    /// <summary>
    /// Saves the game clock into body.world (day, minute, season) using GameClock.Capture/Restore.
    /// Other world fields are left as they are.
    /// </summary>
    public sealed class ClockSaveable : ISaveable
    {
        private readonly GameClock _clock;

        public ClockSaveable(GameClock clock)
        {
            _clock = clock ?? throw new ArgumentNullException(nameof(clock));
        }

        public string SaveKey => "clock";

        public void Capture(JObject body) => _clock.Capture(SaveBody.EnsureObject(body, "world"));

        public void Restore(JObject body)
        {
            if (body["world"] is JObject world) _clock.Restore(world);
        }
    }

    /// <summary>
    /// When to autosave in free roam (doc 11 C11.1, ui.json "save"): every auto_every_s real
    /// seconds (480 = 8 min) when it is safe; if it is not safe the timer waits. Event saves after a
    /// hero switch need auto_min_gap_s (300 = 5 min) since the last autosave.
    /// The game calls Tick every frame and AutoSave when it returns true.
    /// </summary>
    public sealed class AutoSaveTimer
    {
        public double EverySeconds { get; }
        public double MinGapSeconds { get; }

        /// <summary>Real seconds since the last autosave.</summary>
        public double SinceLastSave { get; private set; }

        public AutoSaveTimer(double everySeconds = 480, double minGapSeconds = 300)
        {
            if (everySeconds <= 0) throw new ArgumentOutOfRangeException(nameof(everySeconds));
            EverySeconds = everySeconds;
            MinGapSeconds = Math.Max(0, minGapSeconds);
        }

        /// <summary>The numbers of ui.json "save" (auto_every_s, auto_min_gap_s).</summary>
        public static AutoSaveTimer FromUi(JObject ui)
        {
            JObject s = ui?["save"] as JObject;
            double every = s?.Value<double?>("auto_every_s") ?? 480;
            double gap = s?.Value<double?>("auto_min_gap_s") ?? 300;
            return new AutoSaveTimer(every, gap);
        }

        /// <summary>
        /// Adds real seconds. Returns true when a timed autosave is due now (time is up and it is
        /// safe). The caller then saves and calls MarkSaved.
        /// </summary>
        public bool Tick(double realSeconds, bool isSafe)
        {
            if (realSeconds > 0) SinceLastSave += realSeconds;
            return isSafe && SinceLastSave >= EverySeconds;
        }

        /// <summary>True when an event autosave that needs the gap (after a hero switch) may happen now.</summary>
        public bool GapPassed => SinceLastSave >= MinGapSeconds;

        /// <summary>Call after every autosave (timed or from an event) to restart the timer.</summary>
        public void MarkSaved() => SinceLastSave = 0;
    }
}
