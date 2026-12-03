using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;

namespace Rathayuga.Core
{
    /// <summary>
    /// The game clock and calendar (doc 13 B1-B2, numbers in game/world/weather.json "time").
    ///
    /// - 1 game minute = 2 real seconds, so 1 game hour = 2 real minutes and a day = 48 real minutes.
    /// - Day numbers start at 1 (the save file: world.day >= 1, world.minute 0..1439).
    /// - Six ritu seasons of 8 game days each: vasanta, grishma, varsha, sharad, hemanta, shishira.
    /// - A chapter start jumps the calendar to its season (day 1 of that season). A chapter or
    ///   mission can lock the season so it does not change.
    /// - Moon: a 16-day cycle; moon day 0 = new moon, 8 = full moon.
    ///
    /// Call Tick(realSeconds) every frame. The clock sends GameHourPassed, GameDayStarted and
    /// SeasonChanged on the EventBus (if one is set).
    /// </summary>
    public sealed class GameClock
    {
        public const int MinutesPerHour = 60;
        public const int MinutesPerDay = 1440;

        /// <summary>The six ritu ids in calendar order (doc 13 B2). Overwritten by weather.json if loaded.</summary>
        public static readonly string[] DefaultRituIds = { "vasanta", "grishma", "varsha", "sharad", "hemanta", "shishira" };

        // ------------------------------------------------------------ settings

        /// <summary>Real seconds for one game minute (2 = like GTA V).</summary>
        public double RealSecondsPerGameMinute { get; set; } = 2.0;

        /// <summary>Game days in one ritu (8). 0 or less = "story only": the season changes only at chapter starts.</summary>
        public int DaysPerRitu { get; set; } = 8;

        /// <summary>Days in one moon cycle (16).</summary>
        public int MoonCycleDays { get; set; } = 16;

        /// <summary>Speed multiplier. 1 = normal; 60 while waiting or sleeping (one game hour per real second).</summary>
        public double TimeScale { get; set; } = 1.0;

        /// <summary>When true, Tick does nothing (menus, cutscenes that stop time).</summary>
        public bool Paused { get; set; }

        /// <summary>Where the clock events go. May be null.</summary>
        public EventBus Bus { get; set; }

        /// <summary>The ritu ids in order.</summary>
        public IReadOnlyList<string> RituIds => _rituIds;

        private string[] _rituIds = (string[])DefaultRituIds.Clone();
        private readonly Dictionary<string, SeasonSun> _sun = new Dictionary<string, SeasonSun>();

        // ------------------------------------------------------------ state

        // Game minutes since day 1, 00:00. Day 1 noon = 720.
        private double _totalMinutes;

        /// <summary>Index into RituIds of the current season.</summary>
        public int SeasonIndex { get; private set; }

        /// <summary>The day the current season started (for counting its 8 days).</summary>
        public int SeasonStartDay { get; private set; } = 1;

        /// <summary>True while a chapter or mission holds the season still.</summary>
        public bool SeasonLocked { get; private set; }

        public GameClock(int day = 1, int minuteOfDay = 8 * 60, string seasonId = "sharad")
        {
            SetDayAndMinute(day, minuteOfDay);
            SeasonIndex = IndexOfRitu(seasonId);
            SeasonStartDay = Day;
        }

        // ------------------------------------------------------------ read the time

        /// <summary>Game day number, starting at 1.</summary>
        public int Day => (int)Math.Floor(_totalMinutes / MinutesPerDay) + 1;

        /// <summary>Minute of the day with the fraction (0 .. 1439.99).</summary>
        public double MinuteOfDayExact => _totalMinutes - (Day - 1) * (double)MinutesPerDay;

        /// <summary>Whole minute of the day, 0 = midnight (this is world.minute in the save).</summary>
        public int MinuteOfDay => Math.Min(MinutesPerDay - 1, (int)Math.Floor(MinuteOfDayExact));

        /// <summary>Whole hour, 0..23.</summary>
        public int Hour => MinuteOfDay / MinutesPerHour;

        /// <summary>Minute inside the hour, 0..59.</summary>
        public int Minute => MinuteOfDay % MinutesPerHour;

        /// <summary>Hour with fraction, e.g. 14.5 = 14:30. Missions compare their "hours" ranges with this.</summary>
        public double HourOfDay => MinuteOfDayExact / MinutesPerHour;

        /// <summary>Game minutes since day 1 00:00 (with fraction).</summary>
        public double TotalGameMinutes => _totalMinutes;

        /// <summary>Absolute minute as the save file writes it: day * 1440 + minute (doc 11, "sent_minute").</summary>
        public long AbsoluteMinute => (long)Day * MinutesPerDay + MinuteOfDay;

        /// <summary>"HH:MM" for debug and the HUD.</summary>
        public string TimeText => Hour.ToString("00", System.Globalization.CultureInfo.InvariantCulture) + ":"
            + Minute.ToString("00", System.Globalization.CultureInfo.InvariantCulture);

        /// <summary>Current season id, e.g. "sharad".</summary>
        public string SeasonId => _rituIds[SeasonIndex];

        /// <summary>Day inside the current season, 1..DaysPerRitu.</summary>
        public int DayOfSeason => Day - SeasonStartDay + 1;

        /// <summary>Moon day 0..cycle-1: 0 = new moon (amavasya), cycle/2 = full moon (purnima).</summary>
        public int MoonDay => MoonCycleDays <= 0 ? 0 : (Day - 1) % MoonCycleDays;

        /// <summary>Moonlight 0 (new moon) .. 1 (full moon), straight line in between.</summary>
        public double Moonlight
        {
            get
            {
                if (MoonCycleDays <= 0) return 0;
                double half = MoonCycleDays / 2.0;
                return 1.0 - Math.Abs(MoonDay - half) / half;
            }
        }

        /// <summary>Real seconds for one whole game day at normal speed (48 * 60 = 2880).</summary>
        public double RealSecondsPerGameDay => RealSecondsPerGameMinute * MinutesPerDay;

        // ------------------------------------------------------------ sun (needs weather.json seasons)

        /// <summary>Sunrise minute of the day for the current season (default 06:00 if not loaded).</summary>
        public int SunriseMinute => _sun.TryGetValue(SeasonId, out SeasonSun s) ? s.Sunrise : 6 * 60;

        /// <summary>Sunset minute of the day for the current season (default 18:00 if not loaded).</summary>
        public int SunsetMinute => _sun.TryGetValue(SeasonId, out SeasonSun s) ? s.Sunset : 18 * 60;

        /// <summary>True between sunrise and sunset.</summary>
        public bool IsDaylight => MinuteOfDayExact >= SunriseMinute && MinuteOfDayExact < SunsetMinute;

        // ------------------------------------------------------------ run the clock

        /// <summary>
        /// Moves time forward by real seconds (times TimeScale). Sends an event for every hour,
        /// day and season boundary crossed, in order, even when a big step crosses many.
        /// </summary>
        public void Tick(double realSeconds)
        {
            if (Paused || realSeconds <= 0 || RealSecondsPerGameMinute <= 0) return;
            AdvanceGameMinutes(realSeconds * TimeScale / RealSecondsPerGameMinute);
        }

        /// <summary>Moves time forward by game minutes (wait, sleep). Sends the same events as Tick.</summary>
        public void AdvanceGameMinutes(double gameMinutes)
        {
            if (gameMinutes <= 0) return;
            double end = _totalMinutes + gameMinutes;
            // Many small frame steps add tiny rounding errors (59.9999999 instead of 60).
            // Snap to the whole minute when that close, so the hour event comes on the right frame.
            double whole = Math.Round(end);
            if (Math.Abs(end - whole) < 1e-6) end = whole;

            // Walk hour by hour so no event is skipped.
            while (true)
            {
                double nextHour = (Math.Floor(_totalMinutes / MinutesPerHour) + 1) * MinutesPerHour;
                if (nextHour > end) break;
                int oldDay = Day;
                _totalMinutes = nextHour;
                Bus?.Publish(new GameHourPassed(Day, Hour));
                if (Day != oldDay) OnNewDay();
            }
            _totalMinutes = end;
        }

        /// <summary>
        /// Sets the time of day (mission "set_time"). If nextDayIfEarlier is true and the time
        /// is earlier than now, the clock goes to that time tomorrow (time never runs back).
        /// No hour events are sent for a set; a day change still runs the calendar.
        /// </summary>
        public void SetTimeOfDay(int hour, int minute = 0, bool nextDayIfEarlier = false)
        {
            if (hour < 0 || hour > 23) throw new ArgumentOutOfRangeException(nameof(hour));
            if (minute < 0 || minute > 59) throw new ArgumentOutOfRangeException(nameof(minute));
            int target = hour * MinutesPerHour + minute;
            int day = Day;
            if (nextDayIfEarlier && target < MinuteOfDayExact)
            {
                _totalMinutes = (double)day * MinutesPerDay + target;
                OnNewDay();
            }
            else
            {
                _totalMinutes = (double)(day - 1) * MinutesPerDay + target;
            }
        }

        // ------------------------------------------------------------ seasons

        /// <summary>
        /// A chapter starts: the calendar jumps to this season, day 1 of it (doc 13 B2 rule 1).
        /// lockSeason = the chapter holds the season still (chapters 14-17 lock hemanta).
        /// </summary>
        public void StartChapterSeason(string seasonId, bool lockSeason)
        {
            SetSeason(seasonId);
            SeasonLocked = lockSeason;
        }

        /// <summary>Sets the season now; its 8 days count from today.</summary>
        public void SetSeason(string seasonId)
        {
            int idx = IndexOfRitu(seasonId);
            string old = SeasonId;
            SeasonIndex = idx;
            SeasonStartDay = Day;
            if (old != SeasonId) Bus?.Publish(new SeasonChanged(old, SeasonId, Day));
        }

        /// <summary>Holds the season still (true) or lets the calendar run again (false).</summary>
        public void LockSeason(bool locked) => SeasonLocked = locked;

        private void OnNewDay()
        {
            Bus?.Publish(new GameDayStarted(Day));
            if (SeasonLocked || DaysPerRitu <= 0)
            {
                // The season does not run now. When it runs again it gets its full 8 days.
                SeasonStartDay = Day;
                return;
            }
            while (Day - SeasonStartDay >= DaysPerRitu)
            {
                string old = SeasonId;
                SeasonIndex = (SeasonIndex + 1) % _rituIds.Length;
                SeasonStartDay += DaysPerRitu;
                Bus?.Publish(new SeasonChanged(old, SeasonId, Day));
            }
        }

        /// <summary>Position of a season id in RituIds. Throws for an unknown id.</summary>
        public int IndexOfRitu(string seasonId)
        {
            int idx = Array.IndexOf(_rituIds, seasonId);
            if (idx < 0) throw new ArgumentException("Unknown ritu season: " + seasonId, nameof(seasonId));
            return idx;
        }

        // ------------------------------------------------------------ save / load (world.day, world.minute, world.season)

        /// <summary>Writes day, minute and season into a save "world" object. Other fields are kept.</summary>
        public void Capture(JObject world)
        {
            world["day"] = Day;
            world["minute"] = MinuteOfDay;
            world["season"] = SeasonId;
        }

        /// <summary>
        /// Reads day, minute and season from a save "world" object.
        /// The save has no "day of season", so the season is taken to have started on the
        /// last multiple of DaysPerRitu (day 1, 9, 17 ...). See the open question in engine-tests/README.md.
        /// </summary>
        public void Restore(JObject world)
        {
            int day = world.Value<int?>("day") ?? 1;
            int minute = world.Value<int?>("minute") ?? 0;
            SetDayAndMinute(day, minute);
            string season = world.Value<string>("season");
            if (!string.IsNullOrEmpty(season)) SeasonIndex = IndexOfRitu(season);
            SeasonStartDay = DaysPerRitu > 0 ? Day - (Day - 1) % DaysPerRitu : Day;
        }

        /// <summary>Puts the clock at a day (1+) and a minute of the day (0..1439). Sends no events.</summary>
        public void SetDayAndMinute(int day, int minuteOfDay)
        {
            if (day < 1) throw new ArgumentOutOfRangeException(nameof(day), "Days start at 1.");
            if (minuteOfDay < 0 || minuteOfDay >= MinutesPerDay) throw new ArgumentOutOfRangeException(nameof(minuteOfDay));
            _totalMinutes = (double)(day - 1) * MinutesPerDay + minuteOfDay;
        }

        // ------------------------------------------------------------ settings from weather.json

        /// <summary>
        /// Makes a clock with the numbers of game/world/weather.json ("time" and "seasons").
        /// Missing numbers keep the defaults above.
        /// </summary>
        public static GameClock FromWeather(JObject weather, int day = 1, int minuteOfDay = 8 * 60, string seasonId = null)
        {
            var clock = new GameClock();
            clock.ApplyWeather(weather);
            seasonId ??= clock._rituIds[0];
            clock.SetDayAndMinute(day, minuteOfDay);
            clock.SeasonIndex = clock.IndexOfRitu(seasonId);
            clock.SeasonStartDay = clock.Day;
            return clock;
        }

        /// <summary>Reads the clock numbers, the season order and sunrise/sunset from weather.json.</summary>
        public void ApplyWeather(JObject weather)
        {
            if (weather == null) return;
            if (weather["time"] is JObject t)
            {
                RealSecondsPerGameMinute = t.Value<double?>("real_seconds_per_game_minute") ?? RealSecondsPerGameMinute;
                DaysPerRitu = t.Value<int?>("days_per_ritu") ?? DaysPerRitu;
                MoonCycleDays = t.Value<int?>("moon_cycle_days") ?? MoonCycleDays;
            }
            if (weather["seasons"] is JArray seasons && seasons.Count > 0)
            {
                string current = SeasonId;
                var list = new List<(int order, string id)>();
                _sun.Clear();
                foreach (JToken s in seasons)
                {
                    string id = s.Value<string>("id");
                    if (string.IsNullOrEmpty(id)) continue;
                    list.Add((s.Value<int?>("order") ?? list.Count, id));
                    int? rise = s.Value<int?>("sunrise_min");
                    int? set = s.Value<int?>("sunset_min");
                    if (rise.HasValue && set.HasValue) _sun[id] = new SeasonSun(rise.Value, set.Value);
                }
                list.Sort((a, b) => a.order.CompareTo(b.order));
                _rituIds = list.ConvertAll(p => p.id).ToArray();
                int idx = Array.IndexOf(_rituIds, current);
                SeasonIndex = idx >= 0 ? idx : 0;
            }
        }

        private readonly struct SeasonSun
        {
            public readonly int Sunrise;
            public readonly int Sunset;
            public SeasonSun(int sunrise, int sunset)
            {
                Sunrise = sunrise;
                Sunset = sunset;
            }
        }
    }

    /// <summary>Sent when the clock reaches a whole game hour (Hour 0 = midnight of Day).</summary>
    public readonly struct GameHourPassed
    {
        public readonly int Day;
        public readonly int Hour;
        public GameHourPassed(int day, int hour)
        {
            Day = day;
            Hour = hour;
        }
    }

    /// <summary>Sent at midnight when a new game day starts.</summary>
    public readonly struct GameDayStarted
    {
        public readonly int Day;
        public GameDayStarted(int day) => Day = day;
    }

    /// <summary>Sent when the ritu season changes (calendar or chapter start).</summary>
    public readonly struct SeasonChanged
    {
        public readonly string OldSeason;
        public readonly string NewSeason;
        public readonly int Day;
        public SeasonChanged(string oldSeason, string newSeason, int day)
        {
            OldSeason = oldSeason;
            NewSeason = newSeason;
            Day = day;
        }
    }
}
