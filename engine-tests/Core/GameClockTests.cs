using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Xunit;

namespace Rathayuga.Tests.Core
{
    /// <summary>Doc 13 B1-B2 and game/world/weather.json "time".</summary>
    public class GameClockTests
    {
        private static GameClock FromRealWeather(int day = 1, int minute = 0, string season = "sharad")
            => GameClock.FromWeather(TestPaths.Data.LoadObject("world/weather.json"), day, minute, season);

        [Fact]
        public void WeatherJson_HasTheNumbersOfDoc13()
        {
            JObject time = (JObject)TestPaths.Data.LoadObject("world/weather.json")["time"];
            Assert.Equal(2, (int)time["real_seconds_per_game_minute"]);
            Assert.Equal(48, (int)time["game_day_real_minutes"]);
            Assert.Equal(8, (int)time["days_per_ritu"]);
        }

        [Fact]
        public void OneGameHour_IsTwoRealMinutes()
        {
            GameClock c = FromRealWeather(1, 6 * 60);
            c.Tick(120.0); // 2 real minutes
            Assert.Equal(7, c.Hour);
            Assert.Equal(0, c.Minute);
            Assert.Equal(1, c.Day);
        }

        [Fact]
        public void OneGameDay_Is48RealMinutes()
        {
            GameClock c = FromRealWeather(1, 0);
            Assert.Equal(48 * 60, c.RealSecondsPerGameDay, 6);
            c.Tick(48 * 60 - 0.001);
            Assert.Equal(1, c.Day);
            c.Tick(0.001);
            Assert.Equal(2, c.Day);
            Assert.Equal(0, c.MinuteOfDay);
        }

        [Fact]
        public void Tick_InSmallFrames_AddsUp()
        {
            GameClock c = FromRealWeather(1, 0);
            for (int i = 0; i < 30 * 60 * 2; i++) c.Tick(1.0 / 30.0); // 2 real minutes at 30 fps
            Assert.Equal(1, c.Hour);
            Assert.InRange(c.MinuteOfDayExact, 59.999, 60.001);
        }

        [Fact]
        public void Paused_AndTimeScale()
        {
            var c = new GameClock(1, 0, "sharad");
            c.Paused = true;
            c.Tick(1000);
            Assert.Equal(0, c.MinuteOfDay);
            c.Paused = false;
            // Waiting runs at weather.json time_skip_speed = 60x: 1 real second = 30 game minutes,
            // so one game hour takes 2 real seconds. (Doc 13 B1 says "one game hour in 1 real second";
            // that would need 120x. Open question for the lead.)
            c.TimeScale = 60;
            c.Tick(1.0);
            Assert.Equal(30, c.MinuteOfDay);
            c.Tick(1.0);
            Assert.Equal(1, c.Hour);
            Assert.Equal(0, c.Minute);
        }

        [Fact]
        public void HourEvents_AreSentForEveryHourCrossed()
        {
            var bus = new EventBus();
            var hours = new List<(int day, int hour)>();
            var days = new List<int>();
            bus.Subscribe<GameHourPassed>(e => hours.Add((e.Day, e.Hour)));
            bus.Subscribe<GameDayStarted>(e => days.Add(e.Day));
            var c = new GameClock(1, 22 * 60 + 30, "sharad") { Bus = bus };

            c.AdvanceGameMinutes(3 * 60); // 22:30 -> 01:30 next day
            Assert.Equal(new List<(int, int)> { (1, 23), (2, 0), (2, 1) }, hours);
            Assert.Equal(new List<int> { 2 }, days);
            Assert.Equal("01:30", c.TimeText);
        }

        [Fact]
        public void Season_RunsEvery8Days_InRituOrder()
        {
            var bus = new EventBus();
            var changes = new List<string>();
            bus.Subscribe<SeasonChanged>(e => changes.Add(e.OldSeason + ">" + e.NewSeason + "@" + e.Day));
            GameClock c = FromRealWeather(1, 0, "sharad");
            c.Bus = bus;

            c.AdvanceGameMinutes(7 * 1440); // day 8: still sharad
            Assert.Equal("sharad", c.SeasonId);
            Assert.Equal(8, c.DayOfSeason);
            c.AdvanceGameMinutes(1440); // day 9
            Assert.Equal("hemanta", c.SeasonId);
            Assert.Equal(1, c.DayOfSeason);
            c.AdvanceGameMinutes(16 * 1440); // day 25: two more seasons
            Assert.Equal("vasanta", c.SeasonId); // wraps after shishira
            Assert.Equal(new List<string> { "sharad>hemanta@9", "hemanta>shishira@17", "shishira>vasanta@25" }, changes);
        }

        [Fact]
        public void RituOrder_ComesFromWeatherJson()
        {
            GameClock c = FromRealWeather();
            Assert.Equal(new[] { "vasanta", "grishma", "varsha", "sharad", "hemanta", "shishira" }, c.RituIds);
        }

        [Fact]
        public void ChapterStart_JumpsSeason_AndLockHoldsIt()
        {
            GameClock c = FromRealWeather(30, 600, "vasanta");
            c.StartChapterSeason("hemanta", lockSeason: true); // chapters 14-17 lock hemanta
            Assert.Equal("hemanta", c.SeasonId);
            Assert.Equal(1, c.DayOfSeason);
            c.AdvanceGameMinutes(20 * 1440);
            Assert.Equal("hemanta", c.SeasonId);

            c.LockSeason(false); // the calendar runs again; the season gets its full 8 days
            c.AdvanceGameMinutes(7 * 1440);
            Assert.Equal("hemanta", c.SeasonId);
            c.AdvanceGameMinutes(1440);
            Assert.Equal("shishira", c.SeasonId);
        }

        [Fact]
        public void StoryOnlySeasons_NeverChangeByThemselves()
        {
            var c = new GameClock(1, 0, "varsha") { DaysPerRitu = 0 };
            c.AdvanceGameMinutes(100 * 1440);
            Assert.Equal("varsha", c.SeasonId);
        }

        [Fact]
        public void SetTimeOfDay_ForMissions()
        {
            var c = new GameClock(3, 15 * 60, "sharad");
            c.SetTimeOfDay(6, 30);
            Assert.Equal((3, 6, 30), (c.Day, c.Hour, c.Minute));
            c.SetTimeOfDay(5, 0, nextDayIfEarlier: true);
            Assert.Equal((4, 5, 0), (c.Day, c.Hour, c.Minute));
            Assert.Throws<System.ArgumentOutOfRangeException>(() => c.SetTimeOfDay(24));
        }

        [Fact]
        public void Sunrise_AndSunset_FromWeatherJson()
        {
            GameClock c = FromRealWeather(1, 6 * 60, "sharad"); // sharad: 06:15 .. 17:45
            Assert.Equal(375, c.SunriseMinute);
            Assert.Equal(1065, c.SunsetMinute);
            Assert.False(c.IsDaylight);
            c.SetTimeOfDay(12);
            Assert.True(c.IsDaylight);
            c.SetTimeOfDay(17, 45);
            Assert.False(c.IsDaylight);
        }

        [Fact]
        public void Moon_16DayCycle()
        {
            var c = new GameClock(1, 0, "sharad");
            Assert.Equal(0, c.MoonDay);
            Assert.Equal(0.0, c.Moonlight, 9); // new moon
            c.AdvanceGameMinutes(8 * 1440);
            Assert.Equal(8, c.MoonDay);
            Assert.Equal(1.0, c.Moonlight, 9); // full moon
            c.AdvanceGameMinutes(8 * 1440);
            Assert.Equal(0, c.MoonDay);
        }

        [Fact]
        public void SaveRoundTrip_WithTheExampleSave()
        {
            JObject save = TestPaths.Data.LoadObject("save/example_save.json");
            JObject world = (JObject)save["body"]["world"];
            int day = (int)world["day"];
            int minute = (int)world["minute"];
            string season = (string)world["season"];

            GameClock c = FromRealWeather();
            c.Restore(world);
            Assert.Equal(day, c.Day);
            Assert.Equal(minute, c.MinuteOfDay);
            Assert.Equal(season, c.SeasonId);
            Assert.Equal((long)day * 1440 + minute, c.AbsoluteMinute);

            var copy = (JObject)world.DeepClone();
            c.Capture(copy);
            Assert.True(JToken.DeepEquals(world, copy)); // nothing else in "world" changed
        }

        [Fact]
        public void UnknownSeason_IsAnError()
        {
            Assert.Throws<System.ArgumentException>(() => new GameClock(1, 0, "winter"));
        }
    }
}
