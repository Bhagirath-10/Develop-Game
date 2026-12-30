using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// The objective rules the JS preview runner (preview/src/game/mission.js) and this runner must
    /// agree on (doc 02 B14 "Objective rules"): chases (catch_m), follow route ends, obj_ targets,
    /// short archery rounds, minigame losses, world incidents, the unseen rule, posts, races.
    /// Each test runs a one-stage made-up mission.
    /// </summary>
    public class ObjectiveRulesTests
    {
        private sealed class Run : System.IDisposable
        {
            public readonly FakeWorld W = new FakeWorld();
            public readonly MissionDb Db;
            public readonly MissionRunner Runner;

            public Run(string stageJson, string extra = "")
            {
                W.Locations["loc_a"] = new WorldPos(5.0, 5.0);
                W.Locations["loc_b"] = new WorldPos(5.5, 5.0);
                W.PlayerPosition = new WorldPos(4.0, 5.0);
                Db = MissionDb.FromObjects(new[] { JObject.Parse(Mission(stageJson, extra)) });
                Runner = new MissionRunner(W.Hub, Db);
            }

            public static string Mission(string stageJson, string extra) => @"{
              'schema_version': '1.0', 'id': 'side_test_rules', 'kind': 'job',
              'title': { 'en': 'Rules' },
              'giver': { 'npc': 'npc_x_tester', 'location': 'loc_a', 'blip': { 'icon': 'job' } },
              'availability': { 'repeatable': true },
              'trigger': { 'type': 'talk_to_npc', 'npc': 'npc_x_tester', 'ask_to_start': false },
              'start_stage': 's', " + extra + @"
              'stages': [ " + stageJson + @" ] }";

            public void Start()
            {
                Assert.True(Db.Errors.Count == 0, string.Join("\n", Db.Errors));
                Assert.True(Runner.Start("side_test_rules"));
                Tick(1.1);
                Assert.Equal("s", Runner.Ctx?.StageId);
            }

            public void Tick(double seconds)
            {
                for (double t = 0; t < seconds; t += 0.25) Runner.Tick(0.25f);
            }

            public MissionCtx Ctx => Runner.Ctx ?? Runner.LastCtx;
            public bool Done(string objective) => Ctx.DoneObjectives.Contains(objective);
            public bool Passed => Runner.State == MissionState.Idle && Runner.LastResult != null && Runner.LastResult.Passed;
            public bool Failed => Runner.State == MissionState.Failed;
            public string Entity(string localId) => Ctx.EntityIdOf(localId);
            public void Place(string localId, string loc, double eastM = 0) => W.Npcs[Entity(localId)].Pos = W.Locations[loc].OffsetM(eastM, 0);
            public void Alert(string localId, float meter) => W.Publish(new WatcherAlert { WatcherEntityId = Entity(localId), Meter = meter });

            public void Dispose() => Runner.Dispose();
        }

        private const string Thief = "{ 'do': 'spawn_npc', 'id': 'thief', 'npc': 'npc_x_thief', 'model': 'townsman_rough', 'location': 'loc_a' }";

        // ------------------------------------------------------------ one person at two places

        // the priest still stands at the pyres when his second self takes the offering at the river
        [Fact]
        public void Deliver_ToSomebodyAtTwoPlaces_CountsTheNearerOne()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ { 'do': 'spawn_npc', 'id': 'priest', 'npc': 'npc_x_priest', 'location': 'loc_b' }, " +
                "{ 'do': 'spawn_npc', 'id': 'priest2', 'npc': 'npc_x_priest', 'location': 'loc_a' } ], 'objectives': [ " +
                "{ 'id': 'offer', 'type': 'deliver', 'hud': { 'en': 'Give the sesame.' }, 'target': 'npc_x_priest' } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 9, 0);
                r.Tick(0.5);
                Assert.False(r.Done("offer"));
                r.W.MovePlayerTo("loc_a", 3, 0);
                r.Tick(0.5);
                Assert.True(r.Passed);
            }
        }

        // a later stage makes Sanjaya again in the forest: his name means the new one, not the one left at the palace
        [Fact]
        public void SomebodyWithAName_MadeAgain_IsTheNewOne()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ { 'do': 'spawn_npc', 'id': 'sanjaya', 'npc': 'npc_sanjaya', 'location': 'loc_b' }, " +
                "{ 'do': 'spawn_npc', 'id': 'sanjaya2', 'npc': 'npc_sanjaya', 'location': 'loc_a' }, " +
                "{ 'do': 'spawn_npc', 'id': 'guard', 'npc': 'npc_s_guard', 'location': 'loc_b' }, { 'do': 'spawn_npc', 'id': 'guard2', 'npc': 'npc_s_guard', 'location': 'loc_a' } ], " +
                "'objectives': [ { 'id': 'w', 'type': 'wait', 'params': { 'seconds': 5 } } ], 'next': 'pass' }"))
            {
                r.Start();
                Assert.Equal("sanjaya2", r.Runner.Ctx.FindSpawned("npc_sanjaya").LocalId);
                Assert.Equal("sanjaya", r.Runner.Ctx.FindSpawned("sanjaya").LocalId);
                Assert.Equal("guard", r.Runner.Ctx.FindSpawned("npc_s_guard").LocalId);
            }
        }

        // ------------------------------------------------------------ catch_m (chases)

        [Fact]
        public void FollowChase_IsDone_WhenThePlayerComesWithinCatchM()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                "{ 'id': 'run_down', 'type': 'follow', 'hud': { 'en': 'Catch him.' }, 'target': 'npc_x_thief', 'params': { 'chase': true, 'catch_m': 4 } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 6, 0);
                r.Tick(0.5);
                Assert.False(r.Done("run_down"));
                r.W.MovePlayerTo("loc_a", 3.5, 0);
                r.Tick(0.5);
                Assert.True(r.Passed);
            }
        }

        [Fact]
        public void Defeat_WhoMustBeCaught_DoesNotCountWhenHeGetsAway()
        {
            foreach (bool must in new[] { false, true })
            {
                string stage = "{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                    "{ 'id': 'run_down', 'type': 'defeat', 'hud': { 'en': 'Catch him.' }, 'target': 'npc_x_thief'" + (must ? ", 'params': { 'must_catch': true }" : "") + " } ], 'next': 'pass' }";
                using (var r = new Run(stage))
                {
                    r.Start();
                    r.W.Publish(new NpcDown { EntityId = r.Entity("thief"), Fled = true });
                    r.Tick(0.5);
                    Assert.Equal(!must, r.Passed);          // driven off is enough, unless he is to be caught
                    if (!must) continue;
                    r.W.Publish(new NpcDown { EntityId = r.Entity("thief") });
                    r.Tick(0.5);
                    Assert.True(r.Passed);
                }
            }
        }

        [Fact]
        public void FollowChase_WhoIsWithinReachAtFirst_HasAStart()
        {
            string stage = "{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                "{ 'id': 'run_down', 'type': 'follow', 'hud': { 'en': 'Catch him.' }, 'target': 'npc_x_thief', 'params': { 'chase': true, 'catch_m': 4 } } ], 'next': 'pass' }";
            using (var r = new Run(stage))          // he stays beside him: not done at once, but he cannot stay uncaught for ever
            {
                r.W.MovePlayerTo("loc_a", 1, 0);
                r.Start();
                r.Tick(2);
                Assert.False(r.Done("run_down"));
                r.Tick(4);
                Assert.True(r.Passed);
            }
            using (var r = new Run(stage))          // once out of reach, he may be caught at any moment
            {
                r.W.MovePlayerTo("loc_a", 1, 0);
                r.Start();
                r.Tick(0.5);
                r.W.MovePlayerTo("loc_a", 10, 0);
                r.Tick(0.5);
                Assert.False(r.Done("run_down"));
                r.W.MovePlayerTo("loc_a", 3, 0);
                r.Tick(0.5);
                Assert.True(r.Passed);
            }
        }

        [Fact]
        public void FollowChase_DefaultCatchM_IsThreeMetres()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                "{ 'id': 'run_down', 'type': 'follow', 'hud': { 'en': 'Catch him.' }, 'target': 'thief', 'params': { 'catch': true } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 3.5, 0);
                r.Tick(0.5);
                Assert.False(r.Done("run_down"));
                r.W.MovePlayerTo("loc_a", 2.5, 0);
                r.Tick(0.5);
                Assert.True(r.Passed);
            }
        }

        [Fact]
        public void FollowChase_TargetReachingItsLocation_IsAnEscape()
        {
            string stage(string p) => "{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                "{ 'id': 'run_down', 'type': 'follow', 'hud': { 'en': 'Catch him.' }, 'target': 'thief', 'location': 'loc_b', 'params': { 'catch_m': 3" + p + " } }, " +
                "{ 'id': 'home', 'type': 'go_to', 'hud': { 'en': 'Home.' }, 'location': 'loc_b', 'radius_m': 5, 'optional': true } ], 'complete_when': 'any', 'next': 'pass' }";
            using (var r = new Run(stage(", 'lost_flag': 'test.thief_got_away'")))
            {
                r.Start();
                r.Place("thief", "loc_b");
                r.Tick(0.5);
                Assert.True(r.W.Flags.IsTrue("test.thief_got_away"));
                Assert.False(r.Done("run_down"));
                Assert.False(r.Failed);
            }
            using (var r = new Run(stage("")))
            {
                r.Start();
                r.Place("thief", "loc_b");
                r.Tick(0.5);
                Assert.True(r.Failed);
            }
        }

        [Fact]
        public void DriveChariotChase_IsDone_WhenWithinCatchMOfTheChasedThing_OnAVehicle()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ { 'do': 'spawn_npc', 'id': 'cart', 'npc': 'npc_x_carter', 'model': 'ox_cart', 'location': 'loc_a' } ], 'objectives': [ " +
                "{ 'id': 'catch_cart', 'type': 'drive_chariot', 'hud': { 'en': 'Catch the cart.' }, 'location': 'loc_b', 'params': { 'chase': 'cart', 'catch_m': 6 } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 20, 0);
                r.Tick(0.5); // (once out of reach: the start of who is within reach at first is over)
                r.W.MovePlayerTo("loc_a", 5, 0);
                r.Tick(0.5);
                Assert.False(r.Done("catch_cart")); // on foot
                r.W.Publish(new PlayerVehicleChanged { Vehicle = "veh_chariot" });
                r.Tick(0.5);
                Assert.True(r.Passed);
            }
        }

        [Fact]
        public void DriveChariotWithSeconds_CountsOnlyInRange_AndIsNotOverAtOnce()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ { 'do': 'spawn_npc', 'id': 'band_1', 'npc': 'npc_a_gandharva', 'model': 'gandharva', 'location': 'loc_a' } ], 'objectives': [ " +
                "{ 'id': 'fight', 'type': 'drive_chariot', 'hud': { 'en': 'Keep him in bowshot.' }, 'target': 'obj_chariot', 'params': { 'seconds': 10, 'range_of': ['band'], 'range_m': [0, 60] } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.Place("band_1", "loc_a");
                r.W.MovePlayerTo("loc_a", 5, 0);
                r.Tick(12);
                Assert.False(r.Done("fight")); // on foot
                r.W.Publish(new PlayerVehicleChanged { Vehicle = "veh_chariot" });
                r.Tick(5);
                Assert.False(r.Done("fight"));
                r.W.MovePlayerTo("loc_a", 300, 0);
                r.Tick(12);
                Assert.False(r.Done("fight")); // out of range
                r.W.MovePlayerTo("loc_a", 5, 0);
                r.Tick(6);
                Assert.True(r.Passed);
            }
        }

        [Fact]
        public void DriveChariotWithSeconds_InAPlace_CountsOnlyInside()
        {
            using (var r = new Run("{ 'id': 's', 'objectives': [ " +
                "{ 'id': 'fight', 'type': 'drive_chariot', 'hud': { 'en': 'Keep to the flank.' }, 'location': 'loc_a', 'radius_m': 60, 'params': { 'seconds': 10 } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 5, 0);
                r.W.Publish(new PlayerVehicleChanged { Vehicle = "veh_chariot" });
                r.Tick(5);
                Assert.False(r.Done("fight"));
                r.W.MovePlayerTo("loc_a", 300, 0);
                r.Tick(12);
                Assert.False(r.Done("fight"));
                r.W.MovePlayerTo("loc_a", 5, 0);
                r.Tick(6);
                Assert.True(r.Passed);
            }
        }

        // ------------------------------------------------------------ follow with no location

        [Fact]
        public void FollowWithNoLocation_EndsWhereTheTargetsWalkToGoes()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " +
                "{ 'do': 'spawn_npc', 'id': 'prince', 'npc': 'npc_duryodhana', 'model': 'prince', 'location': 'loc_a' }, " +
                "{ 'do': 'set_npc_task', 'id': 'prince', 'task': 'walk_to', 'location': 'loc_b' } ], 'objectives': [ " +
                "{ 'id': 'tail', 'type': 'follow', 'hud': { 'en': 'Follow.' }, 'target': 'npc_duryodhana', 'params': { 'max_m': 30 } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 10, 0);
                r.Place("prince", "loc_a", 20);
                r.W.MovePlayerTo("loc_a", 10, 0);
                r.Tick(0.5);
                Assert.False(r.Done("tail"));
                Assert.Equal("loc_b", TargetReachesPlaceObjective.RouteEnd(r.Ctx.Def.Stages[0].Objectives[0], r.Ctx));
                r.Place("prince", "loc_b", 5);
                r.W.MovePlayerTo("loc_b", 20, 0);
                r.Tick(0.5);
                Assert.True(r.Passed);
            }
        }

        [Fact]
        public void FollowWithNoEnd_IsALoadError_UnlessItIsAChase()
        {
            string stage(string p) => "{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                "{ 'id': 'f', 'type': 'follow', 'hud': { 'en': 'Follow.' }, 'target': 'thief'" + p + " } ], 'next': 'pass' }";
            MissionDb bad = MissionDb.FromObjects(new[] { JObject.Parse(Run.Mission(stage(""), "")) });
            Assert.Contains(bad.Errors, e => e.Contains("objective f") && e.Contains("a follow needs a location"));
            MissionDb chase = MissionDb.FromObjects(new[] { JObject.Parse(Run.Mission(stage(", 'params': { 'catch_m': 4 }"), "")) });
            Assert.Empty(chase.Errors);
            MissionDb located = MissionDb.FromObjects(new[] { JObject.Parse(Run.Mission(stage(", 'location': 'loc_b'"), "")) });
            Assert.Empty(located.Errors);
        }

        [Fact]
        public void FollowLeash_TooFarForLostAfterS_FailsOrSetsTheLostFlag_AndTooCloseCounts()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                "{ 'id': 'f', 'type': 'follow', 'hud': { 'en': 'Follow.' }, 'target': 'thief', 'location': 'loc_b', 'params': { 'keep_between_m': [8, 30], 'lost_after_s': 2, 'too_close_counter': 'close' } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 5, 0);
                r.Tick(0.5);
                Assert.Equal(1, r.Ctx.GetCounter("close"));
                r.W.MovePlayerTo("loc_a", 40, 0);
                r.Tick(1);
                Assert.False(r.Failed);
                r.Tick(1.5);
                Assert.True(r.Failed);
            }
        }

        [Fact]
        public void FollowLeash_StandsWhileTheSceneBeforeItIsWatched()
        {
            string lines = string.Join(", ", System.Linq.Enumerable.Repeat("{ 'speaker': 'npc_x_tester', 'text': { 'en': 'One two three four five six seven eight nine ten.' } }", 4));
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " + Thief + ", { 'do': 'play_cutscene', 'conversation': 'c' } ], 'objectives': [ " +
                "{ 'id': 'w', 'type': 'watch_cutscene', 'hud': { 'en': 'Watch.' }, 'params': { 'conversation': 'c' } }, " +
                "{ 'id': 'f', 'type': 'follow', 'hud': { 'en': 'Follow.' }, 'target': 'thief', 'location': 'loc_b', 'params': { 'keep_between_m': [8, 30], 'lost_after_s': 2 } } ], 'next': 'pass' }",
                "'dialogue': [ { 'id': 'c', 'kind': 'cutscene', 'lines': [ " + lines + " ] } ],"))
            {
                r.W.PlayerPosition = new WorldPos(5.2, 5.0);
                r.Start();
                r.Tick(4);
                Assert.False(r.Done("w"));
                Assert.False(r.Failed);                        // 200 m off, but he is watching
                for (int i = 0; i < 400 && !r.Done("w"); i++) r.Tick(0.25);
                Assert.True(r.Done("w"));
                Assert.False(r.Failed);
                r.Tick(3);
                Assert.True(r.Failed);                         // after it the seconds run as before
            }
        }

        [Fact]
        public void FollowLeash_WhomHeMustFetchFirst_IsNotLostOnTheWayToHim_ButOnceHeWasNear()
        {
            string stage = "{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                "{ 'id': 'fetch', 'type': 'go_to', 'hud': { 'en': 'Go to him.' }, 'location': 'loc_a', 'radius_m': 5 }, " +
                "{ 'id': 'f', 'type': 'escort', 'hud': { 'en': 'Walk him.' }, 'target': 'thief', 'location': 'loc_b', 'params': { 'leash_m': 15, 'lost_after_s': 2 } } ], 'next': 'pass' }";
            using (var r = new Run(stage))
            {
                r.W.PlayerPosition = new WorldPos(5.2, 5.0);
                r.Start();
                r.Tick(20);
                Assert.False(r.Failed);                        // 200 m off, on his way
                r.W.MovePlayerTo("loc_a", 12, 0);
                r.Tick(0.5);
                r.W.MovePlayerTo("loc_a", 40, 0);
                r.Tick(3);
                Assert.True(r.Failed);                         // he was with him and left
            }
        }

        [Fact]
        public void Deliver_WhatIsStillToBeGathered_IsNotBroughtByStandingAtThePlace()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ { 'do': 'spawn_prop', 'id': 'obj_fuel', 'model': 'jar', 'location': 'loc_b' } ], 'objectives': [ " +
                "{ 'id': 'go', 'type': 'go_to', 'hud': { 'en': 'Go.' }, 'location': 'loc_b', 'radius_m': 5 }, " +
                "{ 'id': 'take', 'type': 'collect', 'hud': { 'en': 'Take it.' }, 'target': 'obj_fuel', 'count': 1, 'location': 'loc_b', 'radius_m': 5 }, " +
                "{ 'id': 'bring', 'type': 'deliver', 'hud': { 'en': 'Bring it.' }, 'target': 'obj_fuel', 'location': 'loc_a', 'radius_m': 5 } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 1, 0);
                r.Tick(1);
                Assert.False(r.Done("bring"));
            }
        }

        [Fact]
        public void FollowSettle_NothingCountsBeforeThePlayerWasInsideTheBand_ForAtMostSettleS()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                "{ 'id': 'f', 'type': 'follow', 'hud': { 'en': 'Follow.' }, 'target': 'thief', 'location': 'loc_b', 'params': { 'keep_between_m': [8, 14], 'lost_after_s': 2, 'settle_s': 10, 'slack_counter': 'slack' } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 3, 0);
                r.Tick(1);
                Assert.Equal(0, r.Ctx.GetCounter("slack"));    // he starts beside the target
                r.W.MovePlayerTo("loc_a", 30, 0);
                r.Tick(4);
                Assert.False(r.Failed);                        // not inside the band yet
                r.W.MovePlayerTo("loc_a", 10, 0);
                r.Tick(0.5);
                r.W.MovePlayerTo("loc_a", 5, 0);
                r.Tick(0.5);
                Assert.Equal(1, r.Ctx.GetCounter("slack"));    // now both count
                r.W.MovePlayerTo("loc_a", 30, 0);
                r.Tick(2.5);
                Assert.True(r.Failed);
            }
        }

        [Fact]
        public void FollowKeepDistanceBand_IsAMinAndALeash_LikeKeepBetween()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                "{ 'id': 'f', 'type': 'follow', 'hud': { 'en': 'Follow.' }, 'target': 'thief', 'location': 'loc_b', 'params': { 'keep_distance_m': [12, 50], 'lost_after_s': 2, 'too_close_counter': 'close', 'lost_flag': 'lost' } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 8, 0);
                r.Tick(0.5);
                Assert.Equal(1, r.Ctx.GetCounter("close"));
                r.W.MovePlayerTo("loc_a", 40, 0);
                r.Tick(3);
                Assert.False(r.W.Flags.IsTrue("lost"));
                r.W.MovePlayerTo("loc_a", 60, 0);
                r.Tick(2.5);
                Assert.True(r.W.Flags.IsTrue("lost"));
                Assert.False(r.Failed);
            }
        }

        // ------------------------------------------------------------ obj_ targets

        [Fact]
        public void ObjTargets_ResolveToTheSpawnedLocalId_OrModel()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " +
                "{ 'do': 'spawn_npc', 'id': 'scouts', 'npc': 'npc_s_scout', 'model': 'scout_x3', 'location': 'loc_a' }, " +
                "{ 'do': 'spawn_npc', 'id': 'p1', 'npc': 'npc_s_rider', 'model': 'pursuers', 'location': 'loc_a' } ], 'objectives': [ " +
                "{ 'id': 'beat_scouts', 'type': 'defeat', 'hud': { 'en': 'Scouts.' }, 'target': 'obj_scouts' }, " +
                "{ 'id': 'beat_pursuers', 'type': 'defeat', 'hud': { 'en': 'Pursuers.' }, 'target': 'obj_pursuers' } ], 'next': 'pass' }"))
            {
                r.Start();
                Assert.Equal(r.Entity("scouts"), r.Ctx.EntityIdOf("obj_scouts"));
                Assert.Equal("scouts", MissionCtx.Bare("obj_scouts"));
                r.W.Publish(new NpcDown { EntityId = r.Entity("scouts") });
                r.Tick(0.25);
                Assert.True(r.Done("beat_scouts"));
                r.W.Publish(new NpcDown { EntityId = r.Entity("p1") });
                r.Tick(0.5);
                Assert.True(r.Passed);
            }
        }

        // ------------------------------------------------------------ hit_targets

        [Fact]
        public void HitTargets_ARoundThatEndsShortOfCount_FailsTheObjective()
        {
            const string stage = "{ 'id': 's', 'objectives': [ { 'id': 'shoot', 'type': 'hit_targets', 'hud': { 'en': 'Shoot.' }, 'minigame': 'archery', 'count': 3, 'params': { 'arrows': 5 } } ], 'next': 'pass' }";
            using (var r = new Run(stage))
            {
                r.Start();
                r.W.Publish(new TargetHit());
                r.W.Publish(new TargetHit());
                r.W.Publish(new MinigameResult { Minigame = "archery", ObjectiveId = "shoot", Success = false, Score = 2 });
                r.Tick(0.5);
                Assert.True(r.Failed);
            }
            using (var r = new Run(stage))
            {
                r.Start();
                for (int i = 0; i < 3; i++) r.W.Publish(new TargetHit());
                r.Tick(0.25);
                Assert.False(r.Done("shoot")); // two arrows left: the round goes on
                r.W.Publish(new MinigameResult { Minigame = "archery", ObjectiveId = "shoot", Success = true, Score = 3 });
                r.Tick(0.5);
                Assert.True(r.Passed);
            }
        }

        [Fact]
        public void HitTargets_MaxShotsAllHit_IsDoneBeforeTheRoundEnds()
        {
            using (var r = new Run("{ 'id': 's', 'objectives': [ { 'id': 'shot', 'type': 'hit_targets', 'hud': { 'en': 'Shoot.' }, 'minigame': 'archery', 'count': 2, 'params': { 'max_shots': 2 } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.Publish(new TargetHit());
                r.W.Publish(new TargetHit());
                r.Tick(0.5);
                Assert.True(r.Passed);
            }
        }

        // ------------------------------------------------------------ minigame

        [Fact]
        public void Minigame_ALossWithALostFlag_SetsItAndGoesOn_ScoreAndWinsAreCounted()
        {
            using (var r = new Run("{ 'id': 's', 'objectives': [ " +
                "{ 'id': 'bout', 'type': 'minigame', 'hud': { 'en': 'Wrestle.' }, 'minigame': 'wrestling', 'params': { 'lose_flag': 'test.bout_lost', 'count_falls_won_in': 'falls' } }, " +
                "{ 'id': 'dice', 'type': 'minigame', 'hud': { 'en': 'Dice.' }, 'minigame': 'dice', 'params': { 'win_flag': 'test.dice_won', 'win_counter': 'wins' } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.Publish(new MinigameResult { Minigame = "wrestling", ObjectiveId = "bout", Success = false, Score = 1 });
                r.W.Publish(new MinigameResult { Minigame = "dice", ObjectiveId = "dice", Success = true });
                r.Tick(0.5);
                Assert.True(r.Passed);
                Assert.True(r.W.Flags.IsTrue("test.bout_lost"));
                Assert.Equal(1, r.Ctx.GetCounter("falls"));
                Assert.True(r.W.Flags.IsTrue("test.dice_won"));
                Assert.Equal(1, r.Ctx.GetCounter("wins"));
            }
        }

        [Fact]
        public void Minigame_ALossWithNoLostFlag_Fails()
        {
            using (var r = new Run("{ 'id': 's', 'objectives': [ { 'id': 'bout', 'type': 'minigame', 'hud': { 'en': 'Wrestle.' }, 'minigame': 'wrestling' } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.Publish(new MinigameResult { Minigame = "wrestling", ObjectiveId = "bout", Success = false });
                r.Tick(0.5);
                Assert.True(r.Failed);
            }
        }

        // ------------------------------------------------------------ world incidents, done flags

        [Fact]
        public void ObjectiveIncident_SetsTheFlagOrAddsToTheCounterItsParamNames()
        {
            using (var r = new Run("{ 'id': 's', 'objectives': [ " +
                "{ 'id': 'carry', 'type': 'go_to', 'hud': { 'en': 'Carry.' }, 'location': 'loc_b', " +
                "'params': { 'jolt_counter': 'jolts', 'spill_flag': 'test.spilled', 'lead_flag': { 'flag': 'test.lead', 'meters': 50 }, 'done_flag': 'test.carried' } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.Publish(new ObjectiveIncident { ObjectiveId = "carry", Param = "jolt_counter" });
                r.W.Publish(new ObjectiveIncident { ObjectiveId = "carry", Param = "jolt_counter", Amount = 2 });
                r.W.Publish(new ObjectiveIncident { ObjectiveId = "carry", Param = "spill_flag" });
                r.W.Publish(new ObjectiveIncident { ObjectiveId = "carry", Param = "lead_flag" });
                r.W.Publish(new ObjectiveIncident { ObjectiveId = "other", Param = "spill_flag", Value = "no" });
                Assert.Equal(3, r.Ctx.GetCounter("jolts"));
                Assert.True(r.W.Flags.IsTrue("test.spilled"));
                Assert.True(r.W.Flags.IsTrue("test.lead"));
                Assert.False(r.W.Flags.IsTrue("test.carried"));
                r.W.MovePlayerTo("loc_b");
                r.Tick(0.5);
                Assert.True(r.W.Flags.IsTrue("test.carried"));
            }
        }

        // ------------------------------------------------------------ unseen

        private const string Guard = "{ 'do': 'spawn_npc', 'id': 'guard', 'npc': 'npc_s_guard', 'model': 'soldier', 'location': 'loc_b' }";

        [Fact]
        public void ReachUnseen_FailFlagAndHalfFlag_AreTheSeenAndHalfSeenFlags()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " + Guard + " ], 'objectives': [ " +
                "{ 'id': 'creep', 'type': 'reach_unseen', 'hud': { 'en': 'Creep.' }, 'location': 'loc_b', 'params': { 'watchers': ['guard'], 'fail_flag': 'test.seen', 'glance_flag': 'test.glanced' } } ], " +
                "'fail': [ { 'id': 'seen', 'when': { 'type': 'flag', 'flag': 'test.seen', 'equals': true }, 'reason': { 'en': 'Seen.' } } ], 'next': 'pass' }"))
            {
                r.Start();
                ReachUnseenObjective o = (ReachUnseenObjective)r.Runner.Tracker.Active[0];
                Assert.Equal("test.seen", o.Unseen.SeenFlag);
                Assert.Equal("test.glanced", o.Unseen.HalfSeenFlag);
                r.Alert("guard", 0.4f);
                r.W.Publish(new WatcherAlert { WatcherEntityId = "someone_else", Meter = 1f });
                r.Tick(0.25);
                Assert.True(r.W.Flags.IsTrue("test.glanced"));
                Assert.False(r.Failed);
                r.Alert("guard", 1f);
                r.Tick(0.5);
                Assert.True(r.Failed);
                Assert.Equal("seen", r.Runner.LastResult.FailId);
            }
        }

        [Fact]
        public void Unseen_DeliverWithWatchers_FullMeterSetsTheStageFailFlag()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " + Guard + " ], 'objectives': [ " +
                "{ 'id': 'carry', 'type': 'deliver', 'hud': { 'en': 'Carry.' }, 'location': 'loc_b', 'params': { 'watchers': ['guard'], 'detect_meter_s': 2.5 } } ], " +
                "'fail': [ { 'id': 'searched', 'when': { 'type': 'flag', 'flag': 'test.searched', 'equals': true }, 'reason': { 'en': 'Searched.' } } ], 'next': 'pass' }"))
            {
                r.Start();
                Assert.NotNull(r.Runner.Tracker.Active[0].Unseen);
                r.Alert("guard", 1f);
                r.Tick(0.5);
                Assert.True(r.W.Flags.IsTrue("test.searched"));
                Assert.True(r.Failed);
            }
        }

        [Fact]
        public void Unseen_PatrolsAndAStageFailCounter_CountSightingsNotFrames()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ { 'do': 'spawn_npc', 'id': 'pickets', 'npc': 'npc_s_padati', 'model': 'picket_x6', 'location': 'loc_b' } ], 'objectives': [ " +
                "{ 'id': 'hide', 'type': 'reach_unseen', 'hud': { 'en': 'Hide.' }, 'location': 'loc_b', 'params': { 'patrols': 'pickets' } } ], " +
                "'fail': [ { 'id': 'seen_thrice', 'when': { 'type': 'counter_at_least', 'counter': 'seen_by_pickets', 'value': 3 }, 'reason': { 'en': 'Seen three times.' } } ], 'next': 'pass' }"))
            {
                r.Start();
                for (int i = 0; i < 2; i++)
                {
                    r.Alert("pickets", 1f);
                    r.Alert("pickets", 1f); // still full: the same sighting
                    r.Alert("pickets", 0.6f);
                }
                r.Tick(0.5);
                Assert.Equal(2, r.Ctx.GetCounter("seen_by_pickets"));
                Assert.False(r.Failed);
                r.Alert("pickets", 1f);
                r.Tick(0.5);
                Assert.True(r.Failed);
                Assert.Equal("seen_thrice", r.Runner.LastResult.FailId);
            }
        }

        [Fact]
        public void Unseen_FollowWithADetectTime_TheTargetWatches_AndTheStageFailFlagIsSet()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                "{ 'id': 'tail', 'type': 'follow', 'hud': { 'en': 'Tail.' }, 'target': 'thief', 'location': 'loc_b', 'params': { 'detect_meter_s': 2.5 } } ], " +
                "'fail': [ { 'id': 'spotted', 'when': { 'type': 'flag', 'flag': 'test.spotted', 'equals': true }, 'reason': { 'en': 'Spotted.' } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 10, 0);
                r.Alert("thief", 1f);
                r.Tick(0.5);
                Assert.True(r.W.Flags.IsTrue("test.spotted"));
                Assert.True(r.Failed);
            }
        }

        [Fact]
        public void Unseen_AnObjectiveWithNoStealthParams_HasNoUnseenRule()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " + Thief + " ], 'objectives': [ " +
                "{ 'id': 'f', 'type': 'follow', 'hud': { 'en': 'Follow.' }, 'target': 'thief', 'location': 'loc_b' } ], 'next': 'pass' }"))
            {
                r.Start();
                Assert.Null(r.Runner.Tracker.Active[0].Unseen);
                r.Alert("thief", 1f);
                r.Tick(0.5);
                Assert.False(r.Failed);
            }
        }

        // ------------------------------------------------------------ posts (wait, defend)

        [Fact]
        public void Wait_AtALocationWithAMovedFlag_LeavingTheRadiusSetsIt()
        {
            using (var r = new Run("{ 'id': 's', 'objectives': [ " +
                "{ 'id': 'watch', 'type': 'wait', 'hud': { 'en': 'Watch.' }, 'location': 'loc_a', 'radius_m': 10, 'params': { 'seconds': 60, 'moved_flag': 'test.left_post' } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.Tick(1);
                Assert.False(r.W.Flags.IsTrue("test.left_post")); // never inside yet
                r.W.MovePlayerTo("loc_a", 3, 0);
                r.Tick(1);
                Assert.False(r.W.Flags.IsTrue("test.left_post"));
                r.W.MovePlayerTo("loc_a", 30, 0);
                r.Tick(0.5);
                Assert.True(r.W.Flags.IsTrue("test.left_post"));
            }
        }

        [Fact]
        public void Defend_WithAStayRadius_TimeOnlyCountsAtThePost()
        {
            using (var r = new Run("{ 'id': 's', 'objectives': [ " +
                "{ 'id': 'hold', 'type': 'defend', 'hud': { 'en': 'Hold.' }, 'location': 'loc_a', 'params': { 'seconds': 4, 'stay_in_radius_m': 10, 'fail_flag': 'test.left' } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.Tick(5); // the player is 1 km away: nothing counts
                Assert.False(r.Done("hold"));
                Assert.True(r.W.Flags.IsTrue("test.left"));
                r.W.MovePlayerTo("loc_a", 2, 0);
                r.Tick(4.5);
                Assert.True(r.Passed);
            }
        }

        // the hold ends with the last foe, but what was said as the stage began is heard to its end first (20 s at most)
        [Theory]
        [InlineData("play_dialogue", 1, 3, 6)]
        [InlineData("play_dialogue", 9, 19, 3)]
        [InlineData("set_flag", 1, 0, 1.5)]
        public void Defend_UntilObjective_WaitsForTheTalkOfItsStage(string start, int count, double still, double then)
        {
            string act = start == "set_flag" ? "{ 'do': 'set_flag', 'flag': 'test.x', 'value': true }" : "{ 'do': 'play_dialogue', 'conversation': 'c' }";
            string line = "{ 'speaker': 'npc_x_tester', 'text': { 'en': '" + string.Join(" ", System.Linq.Enumerable.Repeat("x", 18)) + "' } }"; // 6.9 s
            using (var r = new Run("{ 'id': 's', 'on_enter': [ " + act + " ], 'objectives': [ " +
                "{ 'id': 'fight', 'type': 'wait', 'hud': { 'en': 'Fight.' }, 'params': { 'seconds': 2 } }, " +
                "{ 'id': 'hold', 'type': 'defend', 'hud': { 'en': 'Hold.' }, 'params': { 'seconds': 90, 'until_objective': 'fight' } } ], 'next': 'pass' }",
                "'dialogue': [ { 'id': 'c', 'kind': 'scripted', 'lines': [ " + string.Join(", ", System.Linq.Enumerable.Repeat(line, count)) + " ] } ],"))
            {
                r.Start();
                while (!r.Done("fight")) r.Tick(0.25);
                r.Tick(still);
                if (still > 0) Assert.False(r.Done("hold"));
                r.Tick(then);
                Assert.True(r.Done("hold"));
            }
        }

        // the hold ends with the last who came against him (params.until_down), one down and one gone; the clock is only the longest it can last
        [Theory]
        [InlineData("defend", "'raiders'")]
        [InlineData("survive", "[ 'raiders_1', 'raiders_2' ]")]
        public void Hold_UntilDown_EndsWithTheLastFoe(string type, string who)
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ { 'do': 'spawn_npc', 'id': 'raiders_1', 'npc': 'npc_x', 'location': 'loc_a' }, { 'do': 'spawn_npc', 'id': 'raiders_2', 'npc': 'npc_x', 'location': 'loc_a' } ], 'objectives': [ " +
                "{ 'id': 'hold', 'type': '" + type + "', 'hud': { 'en': 'Hold.' }, 'params': { 'seconds': 90, 'until_down': " + who + " } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.Tick(3);
                r.W.Publish(new NpcDown { EntityId = r.W.SpawnedNpcs[0].EntityId, NpcId = "npc_x" });
                r.Tick(2);
                Assert.False(r.Done("hold"));
                ((INpcService)r.W).Despawn(r.W.SpawnedNpcs[1].EntityId);
                r.Tick(0.5);
                Assert.True(r.Passed);
            }
        }

        // nobody holds out lying on the ground at 0 prana
        [Theory]
        [InlineData("defend")]
        [InlineData("survive")]
        public void Hold_WhileHeLies_NoTimeCounts(string type)
        {
            using (var r = new Run("{ 'id': 's', 'objectives': [ { 'id': 'hold', 'type': '" + type + "', 'hud': { 'en': 'Hold.' }, 'params': { 'seconds': 5 } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.Tick(3);
                r.Runner.Ctx.PlayerLying = true;
                r.Tick(5);
                Assert.False(r.Done("hold"));
                r.Runner.Ctx.PlayerLying = false;
                r.Tick(0.5);
                Assert.False(r.Done("hold"));
                r.Tick(1);
                Assert.True(r.Passed);
            }
        }

        // "Keep the horses fresh" lasts as long as the drive (params.until_objective) and is lost with spent horses (params.lost_if_flag)
        [Theory]
        [InlineData(false)]
        [InlineData(true)]
        public void Wait_UntilObjective_IsWonWithItOrLostByTheFlag(bool spent)
        {
            using (var r = new Run("{ 'id': 's', 'objectives': [ { 'id': 'drive', 'type': 'wait', 'hud': { 'en': 'Drive.' }, 'params': { 'seconds': 4 } }, " +
                "{ 'id': 'fresh', 'type': 'wait', 'optional': true, 'hud': { 'en': 'Fresh.' }, 'params': { 'until_objective': 'drive', 'lost_if_flag': 'test.spent' } }, " +
                "{ 'id': 'last', 'type': 'wait', 'hud': { 'en': 'Wait.' }, 'params': { 'seconds': 9 } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.Tick(2);
                Assert.False(r.Done("fresh"));
                if (spent) r.Runner.Ctx.SetFlag("test.spent", true);
                r.Tick(3);
                Assert.True(r.Done("drive"));
                Assert.Equal(!spent, r.Done("fresh"));
                r.Tick(6);
                Assert.True(r.Passed);
            }
        }

        // he is there to listen (params.eavesdrop_conversation): the goal is over when it was said
        [Fact]
        public void ReachUnseen_Eavesdrop_StaysUntilItIsSaid()
        {
            using (var r = new Run("{ 'id': 's', 'on_enter': [ { 'do': 'play_dialogue', 'conversation': 'c' } ], 'objectives': [ " +
                "{ 'id': 'ear', 'type': 'reach_unseen', 'hud': { 'en': 'Listen.' }, 'location': 'loc_a', 'radius_m': 6, 'params': { 'eavesdrop_conversation': 'c' } } ], 'next': 'pass' }",
                "'dialogue': [ { 'id': 'c', 'kind': 'scripted', 'lines': [ { 'speaker': 'npc_x_tester', 'text': { 'en': 'one two three four five six seven eight nine ten' } } ] } ],"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 1, 0);
                r.Tick(1);
                Assert.False(r.Done("ear"));
                r.Tick(8);
                Assert.True(r.Passed);
            }
        }

        // where leaving the post fails the stage, one step out is not the end: params.left_after_s
        [Fact]
        public void Wait_LeftAfterS_OnlySoManySecondsAwayInOneGoSetTheFlag()
        {
            using (var r = new Run("{ 'id': 's', 'objectives': [ " +
                "{ 'id': 'door', 'type': 'wait', 'hud': { 'en': 'Stand.' }, 'location': 'loc_a', 'params': { 'seconds': 60, 'stay_in_radius_m': 8, 'moved_flag': 'test.left', 'left_after_s': 10 } } ], 'next': 'pass' }"))
            {
                r.Start();
                r.W.MovePlayerTo("loc_a", 3, 0);
                r.Tick(1);
                r.W.MovePlayerTo("loc_a", 12, 0);
                r.Tick(8);
                Assert.False(r.W.Flags.IsTrue("test.left"));
                r.W.MovePlayerTo("loc_a", 3, 0);
                r.Tick(1);
                r.W.MovePlayerTo("loc_a", 12, 0);
                r.Tick(8);
                Assert.False(r.W.Flags.IsTrue("test.left")); // back in between: it counts from the start
                r.Tick(3);
                Assert.True(r.W.Flags.IsTrue("test.left"));
            }
        }

        // no mark shows a post with no named place: moved out of it, he has a new one where he stands still
        [Theory]
        [InlineData("wait")]
        [InlineData("defend")]
        public void Post_WithNoNamedPlace_IsWhereHeStandsStillAgain(string type)
        {
            string stage = "{ 'id': 's', 'objectives': [ { 'id': 'hold', 'type': '" + type + "', 'hud': { 'en': 'Hold.' }, " +
                "'params': { 'seconds': 10, 'stay_in_radius_m': 8, 'moved_flag': 'test.moved' } } ], 'next': 'pass' }";
            using (var r = new Run(stage))
            {
                r.Start();
                r.Tick(4);
                Assert.False(r.W.Flags.IsTrue("test.moved"));
                r.W.PlayerPosition = new WorldPos(4.03, 5.0); // a scene put him 30 m away
                r.Tick(3);
                Assert.True(r.W.Flags.IsTrue("test.moved"));
                Assert.False(r.Done("hold"));
                r.Tick(7);
                Assert.True(r.Passed);
            }
            using (var r = new Run(stage))
            {
                r.Start();
                for (int i = 0; i < 80; i++) // he walks about for 20 s: only the first 8 m count
                {
                    r.W.PlayerPosition = new WorldPos(4.0 + 0.0005 * i, 5.0);
                    r.Tick(0.25);
                }
                Assert.False(r.Done("hold"));
            }
        }

        // ------------------------------------------------------------ race

        [Fact]
        public void Race_LoseFlag_PlaceNeeded_AndLeadFlag()
        {
            const string stage = "{ 'id': 's', 'objectives': [ { 'id': 'run', 'type': 'race', 'hud': { 'en': 'Race.' }, 'params': { %P% } } ], " +
                "'fail': [ { 'id': 'beaten', 'when': { 'type': 'flag', 'flag': 'test.beaten', 'equals': true }, 'reason': { 'en': 'Beaten.' } } ], 'next': 'pass' }";
            using (var r = new Run(stage.Replace("%P%", "'lose_flag': 'test.lost'")))
            {
                r.Start();
                r.W.Publish(new RaceFinished { Place = 2, ObjectiveId = "other" });
                r.Tick(0.25);
                Assert.False(r.Done("run"));
                r.W.Publish(new RaceFinished { Place = 2 });
                r.Tick(0.5);
                Assert.True(r.W.Flags.IsTrue("test.lost"));
                Assert.True(r.Passed);
            }
            using (var r = new Run(stage.Replace("%P%", "'place': 1")))
            {
                r.Start();
                r.W.Publish(new RaceFinished { Place = 2, ObjectiveId = "run" });
                r.Tick(0.5);
                Assert.True(r.Failed);
                Assert.Equal("beaten", r.Runner.LastResult.FailId);
            }
            using (var r = new Run(stage.Replace("%P%", "'place': 1, 'lead_flag': { 'flag': 'test.big_lead', 'meters': 500 }")))
            {
                r.Start();
                r.W.Publish(new RaceFinished { Place = 1, LeadM = 650 });
                r.Tick(0.5);
                Assert.True(r.Passed);
                Assert.True(r.W.Flags.IsTrue("test.big_lead"));
            }
        }
    }
}
