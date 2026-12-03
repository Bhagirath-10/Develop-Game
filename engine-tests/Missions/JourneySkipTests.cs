using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// params.fast_travel_after_km (JourneyLeg, MissionRunner.SkipJourney): the "skip journey" of a
    /// travel leg opens only after the player has really travelled that far on the leg, or at once
    /// when the mission was played before (doc 16 M6); never with the king's men after the hero.
    /// </summary>
    public class JourneySkipTests
    {
        private const string Mission = @"{
          'schema_version': '1.0', 'id': 'side_test_journey', 'kind': 'story',
          'title': { 'en': 'The long road' },
          'giver': { 'npc': 'npc_x_captain', 'location': 'loc_start', 'blip': { 'icon': 'story' } },
          'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_captain', 'ask_to_start': false },
          'replay': { 'allowed': true },
          'start_stage': 'ride',
          'stages': [
            { 'id': 'ride', 'checkpoint': true,
              'on_enter': [ { 'do': 'spawn_npc', 'id': 'elder', 'npc': 'npc_x_elder', 'model': 'guru', 'location': 'loc_start' } ],
              'objectives': [
                { 'id': 'escort_elder', 'type': 'escort', 'hud': { 'en': 'Ride with the elder to the far ford.' }, 'target': 'elder',
                  'location': 'loc_far', 'radius_m': 20, 'params': { 'mount': 'obj_horse', 'leash_m': 60, 'fast_travel_after_km': 2 } } ],
              'fail': [ { 'id': 'left_him', 'when': { 'type': 'distance_greater', 'npc': 'elder', 'meters': 500 }, 'reason': { 'en': 'You left the elder behind.' } } ],
              'next': 'home' },
            { 'id': 'home',
              'objectives': [
                { 'id': 'walk_home', 'type': 'go_to', 'hud': { 'en': 'Walk home.' }, 'location': 'loc_start', 'radius_m': 8,
                  'params': { 'fast_travel_after_km': 3 } } ],
              'next': 'pass' } ],
          'rewards': { 'xp': 5 }
        }";

        private sealed class Setup : System.IDisposable
        {
            public readonly FakeWorld W = new FakeWorld();
            public readonly MissionDb Db;
            public readonly MissionRunner Runner;
            public readonly List<JourneySkipOffered> Offers = new List<JourneySkipOffered>();
            public readonly List<JourneySkipped> Skips = new List<JourneySkipped>();

            public Setup()
            {
                W.Locations["loc_start"] = new WorldPos(5.0, 5.0);
                W.Locations["loc_far"] = new WorldPos(15.0, 5.0); // 10 km east
                W.PlayerPosition = new WorldPos(5.0, 5.0);
                Db = MissionDb.FromObjects(new[] { JObject.Parse(Mission) });
                Assert.True(Db.Errors.Count == 0, string.Join("\n", Db.Errors));
                Runner = new MissionRunner(W.Hub, Db);
                W.Hub.Bus.Subscribe<JourneySkipOffered>(e => Offers.Add(e));
                W.Hub.Bus.Subscribe<JourneySkipped>(e => Skips.Add(e));
            }

            /// <summary>Rides east in steps of stepM per tick, for km kilometres; the elder keeps up.</summary>
            public void RideEast(double km, double stepM = 100)
            {
                FakeWorld.FakeNpc elder = W.LiveNpc("npc_x_elder");
                for (double done = 0; done < km * 1000 - 1e-6; done += stepM)
                {
                    W.PlayerPosition = W.PlayerPosition.OffsetM(stepM, 0);
                    if (elder != null) elder.Pos = W.PlayerPosition.OffsetM(-3, 0);
                    Runner.Tick(0.5f);
                }
            }

            public JourneyLeg Leg => Runner.Tracker.Active.First(o => o.Journey != null).Journey;

            public void Dispose() => Runner.Dispose();
        }

        [Fact]
        public void Skip_IsClosed_UntilThePlayerHasTravelledTheKm_ThenEndsTheLeg()
        {
            using (var s = new Setup())
            {
                Assert.True(s.Runner.Start("side_test_journey"));
                s.Runner.Tick(0.1f);
                Assert.Null(s.Runner.OpenJourney());
                Assert.Equal("travel 2 km first", s.Leg.WhyClosed(s.Runner.Ctx));

                s.RideEast(1.5);
                Assert.Null(s.Runner.OpenJourney());
                Assert.False(s.Runner.SkipJourney());
                Assert.Empty(s.Offers);
                Assert.InRange(s.Leg.TravelledM, 1499, 1501);

                s.RideEast(0.6);
                Assert.NotNull(s.Runner.OpenJourney());
                Assert.Single(s.Offers);
                Assert.Equal("escort_elder", s.Offers[0].ObjectiveId);
                Assert.Equal("loc_far", s.Offers[0].LocationId);
                Assert.Contains(s.W.Hints, h => h.Contains("Skip the journey"));

                double before = s.W.Hub.Clock.TotalGameMinutes;
                string elderEntity = s.Runner.Ctx.FindSpawned("elder").EntityId;
                Assert.True(s.Runner.SkipJourney());

                // At the end of the leg; game time passed for the 7.9 km left at 25 km/h (mounted).
                Assert.True(s.W.PlayerPosition.FlatDistanceM(s.W.Locations["loc_far"]) < 1);
                Assert.InRange(s.W.Hub.Clock.TotalGameMinutes - before, 18.5, 19.5);
                JourneySkipped sk = Assert.Single(s.Skips);
                Assert.Contains(elderEntity, sk.Carry);
                Assert.InRange(sk.SkippedKm, 7.8, 8.0);

                // The leg is done and the stage moves on at once, before the elder (still 8 km
                // back in the world) could trip the "left behind" fail.
                s.Runner.Tick(0.1f);
                Assert.Equal(MissionState.Stage, s.Runner.State);
                Assert.Equal("home", s.Runner.Ctx.StageId);
                Assert.Contains("escort_elder", s.Runner.Ctx.DoneObjectives);
            }
        }

        [Fact]
        public void Teleports_DoNotCountAsTravel()
        {
            using (var s = new Setup())
            {
                Assert.True(s.Runner.Start("side_test_journey"));
                s.Runner.Tick(0.1f);
                // One jump of 5 km (a cut scene or a teleport) is not a journey.
                s.W.PlayerPosition = s.W.PlayerPosition.OffsetM(5000, 0);
                s.W.LiveNpc("npc_x_elder").Pos = s.W.PlayerPosition.OffsetM(-3, 0);
                s.Runner.Tick(0.5f);
                Assert.Equal(0, s.Leg.TravelledM);
                Assert.Null(s.Runner.OpenJourney());
            }
        }

        [Fact]
        public void KingsMen_KeepTheSkipClosed()
        {
            using (var s = new Setup())
            {
                Assert.True(s.Runner.Start("side_test_journey"));
                s.RideEast(2.5);
                Assert.NotNull(s.Runner.OpenJourney());
                s.W.SetKingsMenLevel("p_sainik", 1);
                Assert.Null(s.Runner.OpenJourney());
                Assert.Equal("the king's men are after you", s.Leg.WhyClosed(s.Runner.Ctx));
                Assert.False(s.Runner.SkipJourney());
                s.W.SetKingsMenLevel("p_sainik", 0);
                Assert.True(s.Runner.SkipJourney());
            }
        }

        [Fact]
        public void AfterTheFirstPlay_TheSkipIsOpenAtOnce_AndTheRequestEventUsesIt()
        {
            using (var s = new Setup())
            {
                s.Runner.Log.MarkPassed("side_test_journey", "p_sainik", 1, 0, null, null, 100);
                Assert.True(s.Runner.StartReplay("side_test_journey"));
                s.Runner.Tick(0.1f);
                Assert.NotNull(s.Runner.OpenJourney("escort_elder"));
                Assert.Single(s.Offers);

                s.W.Publish(new JourneySkipRequested { ObjectiveId = "escort_elder" });
                Assert.Single(s.Skips);
                s.Runner.Tick(0.1f);
                Assert.Equal("home", s.Runner.Ctx.StageId);

                // Second leg: on foot, 10 km back home, open at once too (played before).
                s.Runner.Tick(0.1f);
                double before = s.W.Hub.Clock.TotalGameMinutes;
                Assert.True(s.Runner.SkipJourney());
                Assert.InRange(s.W.Hub.Clock.TotalGameMinutes - before, 119, 121); // 10 km at 5 km/h
                s.Runner.Tick(0.1f);
                Assert.Equal(MissionState.Idle, s.Runner.State);
                Assert.True(s.Runner.LastResult.Passed);
            }
        }

        [Fact]
        public void AlreadyAtTheEnd_NothingToSkip()
        {
            using (var s = new Setup())
            {
                s.Runner.Log.MarkPassed("side_test_journey", "p_sainik", 1, 0, null, null, 100);
                Assert.True(s.Runner.Start("side_test_journey"));
                s.W.PlayerPosition = s.W.Locations["loc_far"].OffsetM(-10, 0);
                s.W.LiveNpc("npc_x_elder").Pos = s.W.Locations["loc_far"].OffsetM(-30, 0);
                s.Runner.Tick(0.1f);
                Assert.Equal("already there", s.Leg.WhyClosed(s.Runner.Ctx));
            }
        }

        [Theory]
        [InlineData("'type': 'talk_to', 'target': 'npc_x_elder', 'params': { 'fast_travel_after_km': 2 }", "only for travel legs")]
        [InlineData("'type': 'go_to', 'location': 'loc_far', 'params': { 'fast_travel_after_km': 0 }", "above 0")]
        [InlineData("'type': 'escort', 'target': 'npc_x_elder', 'params': { 'fast_travel_after_km': 3 }", "needs a 'location'")]
        public void BadParam_IsALoadError(string objective, string expected)
        {
            string json = @"{ 'schema_version': '1.0', 'id': 'side_bad_leg', 'kind': 'job', 'title': { 'en': 'x' },
              'giver': { 'npc': 'npc_x_a', 'location': 'loc_start', 'blip': { 'icon': 'job' } },
              'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_a' }, 'start_stage': 'a',
              'stages': [ { 'id': 'a', 'objectives': [ { 'id': 'o', 'hud': { 'en': 'x' }, " + objective + @" } ], 'next': 'pass' } ],
              'rewards': {} }";
            MissionDb db = MissionDb.FromObjects(new[] { JObject.Parse(json) });
            Assert.Contains(db.Errors, e => e.Contains("fast_travel_after_km") && e.Contains(expected));
        }

        [Fact]
        public void RealMissionFiles_EveryFastTravelParam_IsAValidLeg()
        {
            MissionDb db = SchoolOfArmsHarness.Db;
            Assert.DoesNotContain(db.Errors, e => e.Contains(JourneyLeg.Param));
            var legs = db.All.SelectMany(m => m.Stages).SelectMany(st => st.Objectives).Select(JourneyLeg.For).Where(l => l != null).ToList();
            Assert.True(legs.Count >= 20, "expected the mission files to use fast_travel_after_km on 20+ legs, found " + legs.Count);
            Assert.All(legs, l => Assert.StartsWith("loc_", l.Destination));
        }
    }
}
