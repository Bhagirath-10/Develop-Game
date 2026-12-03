using System.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>Test (c): fail conditions fail the mission; Retry from the checkpoint works; Skip and Quit.</summary>
    public class FailRetryTests
    {
        [Fact]
        public void TimerFail_ThenRetryFromCheckpoint_ResetsTheStage_AndTheMissionCanPass()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.PlayTo("collect_arrows");
                string firstArrows = h.Entity("spent_arrows");
                string arrowsId = firstArrows;
                // Pick up 5 of 12, then wait too long.
                for (int i = 0; i < 5; i++) h.W.Publish(new ItemPicked { EntityId = arrowsId });
                h.RunUntil(() => h.Runner.State == MissionState.Failed, 160, "the arrows timer to fail the mission");

                Assert.Equal("too_slow", h.Runner.LastResult.FailId);
                Assert.Equal("The princes started shooting again with arrows still on the range.", h.Runner.LastResult.FailReason);
                Assert.Contains("failed too_slow", h.Events);
                Assert.Equal(1, h.Log.FailsAt(SchoolOfArmsHarness.Id, "collect_arrows"));
                Assert.False(h.Runner.CanSkip); // only after 3 fails
                Assert.Empty(h.W.Timers);

                Assert.True(h.Runner.Retry());
                Assert.Equal(MissionState.Stage, h.Runner.State);
                Assert.Equal("collect_arrows", h.Stage);
                // Fresh stage: a new arrow group, full timers, the old pickups do not count.
                string newArrows = h.Entity("spent_arrows");
                Assert.NotEqual(firstArrows, newArrows);
                Assert.False(h.W.Props.ContainsKey(firstArrows));
                Assert.Equal(150, h.Ctx.Timers["arrows"].Left, 3);
                Assert.Equal(1, h.W.Props.Values.Count(p => p.Model == "arrow_group_12"));
                // NPCs of the checkpoint are spawned again, with their tasks.
                Assert.Equal(6, h.W.Npcs.Count);
                Assert.All(h.W.Npcs.Values.Where(n => n.Model == "prince"), p => Assert.Equal("train_archery", p.Task));
                Assert.Single(h.W.Props.Values, p => p.Model == "wooden_bird");

                for (int i = 0; i < 11; i++) h.W.Publish(new ItemPicked { EntityId = newArrows });
                h.Run(1);
                Assert.Equal("collect_arrows", h.Stage); // 11 of 12 is not enough
                h.W.Publish(new ItemPicked { EntityId = newArrows });
                h.RunUntil(() => h.Stage == "practice", 5, "arrows collected after retry");

                h.Practice(5);
                h.Report("refuse");
                Assert.True(h.Runner.LastResult.Passed);
                Assert.Contains("fast_arrows", h.Runner.LastResult.Medals); // the retried timer counts
            }
        }

        [Fact]
        public void HurtingATeacher_FailsAtOnce_RetryRespawnsHimUnhurt_AndRestoresItems()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.PlayTo("carry_bows");
                Assert.Equal(1, h.W.Count(null, "item_bow_bundle"));
                string drona = h.Entity("drona");
                h.W.Npcs[drona].HurtByPlayer = true;
                h.Run(0.25);

                Assert.Equal(MissionState.Failed, h.Runner.State);
                Assert.Equal("hurt_school", h.Runner.LastResult.FailId);
                Assert.False(h.Runner.CanSkip); // a global fail is never skipped

                Assert.True(h.Runner.Retry());
                Assert.Equal("intro", h.Stage); // the last checkpoint stage
                string drona2 = h.Entity("drona");
                Assert.NotEqual(drona, drona2);
                Assert.False(h.W.Npcs[drona2].HurtByPlayer);
                Assert.False(h.W.Npcs.ContainsKey(drona));
                Assert.Equal(6, h.W.Npcs.Count);
                Assert.Equal(0, h.W.Count(null, "item_bow_bundle")); // back to the checkpoint

                h.Intro();
                Assert.Equal(1, h.W.Count(null, "item_bow_bundle")); // given once, not twice
                h.CarryBows();
                Assert.Equal("set_target", h.Stage);
                Assert.Equal(1, h.Log.FailsAt(SchoolOfArmsHarness.Id, "intro")); // one fail so far
            }
        }

        [Fact]
        public void DroppingTheBows_FailsTheStage()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.PlayTo("carry_bows");
                h.W.Take(null, "item_bow_bundle", 1);
                h.Run(0.25);
                Assert.Equal(MissionState.Failed, h.Runner.State);
                Assert.Equal("dropped_bows", h.Runner.LastResult.FailId);
                Assert.Equal("You lost the princes' bows.", h.Runner.LastResult.FailReason);
            }
        }

        [Fact]
        public void LeavingTheSchool_WarnsFirst_ComingBackCancels_StayingAwayFails()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.PlayTo("carry_bows");
                h.W.MovePlayerTo("loc_hastinapura_school", 0, -300);
                h.Run(1);
                Assert.Equal(MissionState.Stage, h.Runner.State);
                Assert.Contains("Go back to the school.", h.W.Warnings);
                Assert.InRange(h.Runner.WarnSecondsLeft("left_school"), 8.5, 10);

                // Back within the 10 s: no fail, the warning is reset.
                h.Run(4);
                h.W.MovePlayerTo("loc_hastinapura_school", 0, -50);
                h.Run(1);
                Assert.Equal(MissionState.Stage, h.Runner.State);
                Assert.Equal(-1, h.Runner.WarnSecondsLeft("left_school"));

                // Away again for longer than 10 s: fail.
                h.W.MovePlayerTo("loc_hastinapura_school", 0, -300);
                h.Run(9);
                Assert.Equal(MissionState.Stage, h.Runner.State);
                h.Run(2.5);
                Assert.Equal(MissionState.Failed, h.Runner.State);
                Assert.Equal("left_school", h.Runner.LastResult.FailId);
                Assert.Equal(2, h.W.Warnings.Count);
            }
        }

        [Fact]
        public void SeenPlacingTheBird_Fails_RetryPutsTheFlagsBack()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.PlayTo("set_target");
                // A prince half turns, then sees the player.
                h.W.Publish(new WatcherAlert { WatcherEntityId = h.Entity("duryodhana"), Meter = 0.4f });
                Assert.True(h.W.Flags.IsTrue("ch01.half_seen"));
                // Someone who is not a watcher sees nothing that matters.
                h.W.Publish(new WatcherAlert { WatcherEntityId = "npc#999_somebody", Meter = 1f });
                h.Run(0.5);
                Assert.Equal(MissionState.Stage, h.Runner.State);

                h.W.Publish(new WatcherAlert { WatcherEntityId = h.Entity("duryodhana"), Meter = 1f });
                Assert.True(h.W.Flags.IsTrue("ch01.seen_placing"));
                h.Run(0.25);
                Assert.Equal(MissionState.Failed, h.Runner.State);
                Assert.Equal("seen", h.Runner.LastResult.FailId);

                Assert.True(h.Runner.Retry());
                Assert.Equal("set_target", h.Stage);
                Assert.Null(h.W.Flags.Get("ch01.seen_placing"));
                Assert.Null(h.W.Flags.Get("ch01.half_seen"));
                Assert.Equal(1, h.W.Count(null, "item_wooden_bird"));

                h.SetTarget();
                h.TheTest();
                h.CollectArrows();
                h.Practice(5);
                h.Report("refuse");
                Assert.Contains("unseen", h.Runner.LastResult.Medals); // the failed try does not count
            }
        }

        [Fact]
        public void OutOfArrows_FailsThePractice()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.PlayTo("practice");
                h.W.Publish(new TargetHit { Target = "straw_targets" });
                h.W.Publish(new TargetHit { Target = "straw_targets" });
                h.W.Take(null, "item_reed_arrows_5", 1); // all arrows shot, only 2 hits
                h.W.Publish(new MinigameResult { Minigame = "archery", Success = false, Score = 2 });
                h.Run(0.25);
                Assert.Equal(MissionState.Failed, h.Runner.State);
                Assert.Equal("out_of_arrows", h.Runner.LastResult.FailId);

                Assert.True(h.Runner.Retry());
                Assert.Equal("practice", h.Stage);
                Assert.Equal(1, h.W.Count(null, "item_reed_arrows_5"));
                Assert.Equal(1, h.W.Count(null, "item_practice_bow"));
                Assert.Equal(0, h.Ctx.GetCounter("hits"));
                h.Practice(3);
                Assert.Equal("report", h.Stage);
            }
        }

        [Fact]
        public void AfterThreeFails_SkipIsOffered_AndMovesOn()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.PlayTo("collect_arrows");
                for (int i = 1; i <= 3; i++)
                {
                    h.RunUntil(() => h.Runner.State == MissionState.Failed, 160, "fail " + i);
                    Assert.Equal(i == 3, h.Runner.CanSkip);
                    if (i < 3) Assert.True(h.Runner.Retry());
                }
                Assert.True(h.Runner.Skip());
                Assert.Equal("practice", h.Stage);
                Assert.Equal(MissionState.Stage, h.Runner.State);
                Assert.False(h.Ctx.Timers["arrows"].Running); // on_exit stopped the timers
            }
        }

        [Fact]
        public void Quit_PutsEverythingBack_AndTheMissionStaysAvailable()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.PlayTo("practice");
                h.W.Npcs[h.Entity("kripa")].HurtByPlayer = true;
                h.Run(0.25);
                Assert.Equal(MissionState.Failed, h.Runner.State);

                Assert.True(h.Runner.Quit());
                Assert.Equal(MissionState.Idle, h.Runner.State);
                Assert.Empty(h.W.Npcs);
                Assert.Empty(h.W.Props);
                Assert.Equal(0, h.W.Count(null, "item_practice_bow"));
                Assert.Equal(0, h.W.Count(null, "item_reed_arrows_5"));
                Assert.Equal(0, h.W.Count(null, "item_bow_bundle"));
                Assert.False(h.Log.IsPassed(SchoolOfArmsHarness.Id));
                Assert.Empty(h.W.AutoSaves);

                h.Hub.Clock.SetTimeOfDay(7, 0);
                Assert.True(h.Triggers.IsAvailable(SchoolOfArmsHarness.Db.Get(SchoolOfArmsHarness.Id)));
            }
        }

        [Fact]
        public void PlayerDeath_FailsTheMission()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.PlayTo("carry_bows");
                h.W.Publish(new PlayerDied { HeroId = "p_sainik" });
                h.Run(0.25);
                Assert.Equal(MissionState.Failed, h.Runner.State);
                Assert.Equal("died", h.Runner.LastResult.FailId);
                Assert.True(h.Runner.Retry());
                h.Run(0.5);
                Assert.Equal(MissionState.Stage, h.Runner.State); // alive again after the retry
            }
        }
    }
}
