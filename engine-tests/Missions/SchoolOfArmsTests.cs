using System.Linq;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;
using Xunit;

namespace Rathayuga.Tests.Missions
{
    /// <summary>Test (b): ch01_school_of_arms played from the trigger to PASSED with the real file.</summary>
    public class SchoolOfArmsTests
    {
        [Fact]
        public void NotAvailable_BeforeThePrologue_OrAtNight()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                MissionDef m = SchoolOfArmsHarness.Db.Get(SchoolOfArmsHarness.Id);
                Assert.True(h.Triggers.IsAvailable(m));

                h.W.Flags.Set("prologue.done", null);
                Assert.False(h.Triggers.IsAvailable(m));
                h.W.Flags.Set("prologue.done", true);

                h.Hub.Clock.SetTimeOfDay(22, 0); // hours 5..11 only
                Assert.False(h.Triggers.IsAvailable(m));
                h.Hub.Clock.SetTimeOfDay(7, 0);

                h.W.SetKingsMenLevel(null, 1); // max_kings_men 0
                Assert.False(h.Triggers.IsAvailable(m));
                h.W.SetKingsMenLevel(null, 0);
                Assert.True(h.Triggers.IsAvailable(m));
            }
        }

        [Fact]
        public void BlipShows_AndOffer_OnlyInsideTheTriggerRadius()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.Run(1.1);
                Assert.True(h.W.Blips.ContainsKey("mission:" + SchoolOfArmsHarness.Id));
                Assert.Empty(h.Offers); // the player is 500 m away

                h.W.MovePlayerTo("loc_school_armoury", 0, -1);
                h.Run(1.1);
                Assert.Equal(new[] { SchoolOfArmsHarness.Id }, h.Offers);
                Assert.Equal(SchoolOfArmsHarness.Id, h.Triggers.Offered);

                // Walk away: the offer is withdrawn.
                h.W.MovePlayerTo("loc_school_armoury", 0, -20);
                h.Run(1.1);
                Assert.Null(h.Triggers.Offered);
                Assert.Equal(MissionState.Idle, h.Runner.State);
            }
        }

        [Fact]
        public void PlayedStartToPassed_AppliesRewardsFlagsAndOutcome()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                FakeWorld w = h.W;
                h.StartByTrigger();
                Assert.False(w.Blips.ContainsKey("mission:" + SchoolOfArmsHarness.Id)); // blips hidden while on a mission

                // intro: the teachers, the princes at their training and Krita's two boys; time set to 6:00, the cutscene plays.
                Assert.Equal(8, w.Npcs.Count);
                Assert.Equal(6, h.Hub.Clock.Hour);
                Assert.Equal(0, h.Hub.Clock.Minute);
                var princes = w.Npcs.Values.Where(n => n.Model == "prince").ToList();
                Assert.Equal(4, princes.Count);
                Assert.All(princes, p => Assert.Equal("train_archery", p.Task));
                Assert.Equal("guru", w.LiveNpc("npc_drona").Model);
                h.Intro();
                Assert.Contains("heard c_bundle", h.Events);
                Assert.Contains(w.Subtitles, s => s.StartsWith("p_sainik: That is her bread."));

                // the_shove: a fist fight before anything else
                Assert.Contains("Fists only. Block, then strike.", w.Hints);
                h.Shove();
                Assert.Empty(w.Timers);

                // carry_bows
                Assert.Equal("Carry the bows to the practice field", w.Objective);
                h.CarryBows();
                Assert.Equal(0, w.Count(null, "item_bow_bundle")); // on_exit took the bows
                Assert.Equal(6, w.Npcs.Count);                     // Krita's boys went

                // practice: five hits (a medal)
                h.Practice(5);
                Assert.Equal(5, h.Ctx.GetCounter("hits"));

                // set_target (unseen)
                Assert.Equal(1, w.Count(null, "item_wooden_bird"));
                h.SetTarget();
                Assert.Equal(0, w.Count(null, "item_wooden_bird"));
                Assert.Contains(w.Props.Values, p => p.Model == "wooden_bird");

                // the_test; Kripa has five more arrows for him who kept the secret
                Assert.Equal(0, w.Count(null, "item_reed_arrows_5"));
                h.TheTest();
                Assert.Contains("heard c_the_test", h.Events);
                Assert.Equal(1, w.Count(null, "item_reed_arrows_5"));

                // report: the retainer's choice.
                Assert.Contains(w.Npcs.Values, n => n.NpcId == "npc_x_kaurava_retainer");
                h.Report("refuse");

                // PASSED
                Assert.Equal(MissionState.Idle, h.Runner.State);
                MissionResult r = h.Runner.LastResult;
                Assert.True(r.Passed);
                Assert.Equal("honest_boy", r.OutcomeId);
                Assert.Equal(new[] { "five_hits", "quick_fists", "unseen" }, r.Medals.OrderBy(x => x));
                Assert.Contains("passed honest_boy", h.Events);
                Assert.True(h.Log.IsPassed(SchoolOfArmsHarness.Id));
                Assert.Equal("honest_boy", h.Log.GetPassed(SchoolOfArmsHarness.Id).Outcome);

                // Flags: rewards.flags, the choice effect, the outcome action, the unlocks.
                FlagStore f = w.Flags;
                Assert.Equal("passed", (string)f.Get("ch01.school_of_arms"));
                Assert.True(f.IsTrue("ch01.refused_gossip"));
                Assert.False(f.IsTrue("ch01.sold_gossip"));
                Assert.True(f.IsTrue("npc.kaurava_retainer.hostile"));
                Assert.True(f.IsTrue("ch01.horse_lent")); // the master's horse waits in free roam
                Assert.True(f.IsTrue("unlocked.mission.ch01_ekalavya"));
                Assert.True(f.IsTrue("unlocked.job.gopa"));
                Assert.True(f.IsTrue("unlocked.activity.archery_range_school"));
                Assert.True(h.Log.IsUnlocked("mission:side_courier_palace"));
                Assert.Contains("hastinapura", w.OpenAreas);
                Assert.Null(f.Get("ch01.seen_placing"));
                Assert.Null(f.Get("ch01.half_seen"));

                // Rewards: money, XP, skills, standing (base city +1, outcome pandava +1), Dharma from the choice.
                Assert.Equal(1.0, w.Nishka(null), 6);
                Assert.Equal(120, w.Xp(null));
                Assert.Equal(60, w.SkillXp(null, "dhanus"));
                Assert.Equal(25, w.SkillXp(null, "gudha"));
                Assert.Equal(10, w.SkillXp(null, "bala"));
                Assert.Equal(1, w.Standing(null, "city"));
                Assert.Equal(1, w.Standing(null, "pandava"));
                Assert.Equal(0, w.Standing(null, "kuru"));
                Assert.Equal(5, w.Dharma(null));
                Assert.Equal(1, w.Count(null, "item_practice_bow")); // the one he shot with is his now (a second one lay in his bag for good)

                // Cleanup: every NPC gone, the bird target stays (cleanup.keep).
                Assert.Empty(w.Npcs);
                Assert.Single(w.Props);
                Assert.Equal("wooden_bird", w.Props.Values.Single().Model);
                Assert.Null(w.Objective);
                Assert.DoesNotContain(w.Blips.Keys, k => k.StartsWith("act:") || k.StartsWith("obj:"));

                // Saves: a checkpoint at each checkpoint stage, one auto save after the pass.
                Assert.Equal(new[] { "intro", "the_shove", "practice", "set_target" },
                    w.Checkpoints.Select(c => (string)c["checkpoint_stage"]));
                Assert.Single(w.AutoSaves);

                // Not offered again (not repeatable); the next mission of the chain is offered instead.
                h.W.MovePlayerTo("loc_school_armoury");
                h.Run(2);
                Assert.Single(h.Offers, SchoolOfArmsHarness.Id);
                Assert.Contains("ch01_ekalavya", h.Offers);
            }
        }

        [Fact]
        public void SellingGossip_GivesTheOtherOutcome_AndHalfSeenLosesTheMedal()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.StartByTrigger();
                h.Intro();
                h.Run(41); // the fist fight takes too long for the medal
                h.Shove();
                h.CarryBows();
                h.Practice(3);
                h.SetTarget(halfSeen: true);
                h.TheTest();
                h.Report("sell");

                MissionResult r = h.Runner.LastResult;
                Assert.True(r.Passed);
                Assert.Equal("open_ears", r.OutcomeId);
                Assert.Empty(r.Medals);
                Assert.True(h.W.Flags.IsTrue("ch01.half_seen"));
                Assert.True(h.W.Flags.IsTrue("ch01.sold_gossip"));
                Assert.True(h.W.Flags.IsTrue("unlocked.mission.side_duryodhana_ears"));
                Assert.Equal(-5, h.W.Dharma(null));
                Assert.Equal(1, h.W.Standing(null, "kuru"));
                Assert.Equal(-1, h.W.Standing(null, "pandava"));
                Assert.Equal(2.0, h.W.Nishka(null), 6); // 1 from the retainer + 1 reward
            }
        }

        [Fact]
        public void TheBird_CanBeGivenToKripa_AndTheTestGoesOnWithoutTheMedal()
        {
            using (var h = new SchoolOfArmsHarness())
            {
                h.PlayTo("set_target");
                h.W.Publish(new TalkedTo { NpcId = "npc_kripa", EntityId = h.Entity("kripa") });
                h.RunUntil(() => h.Stage == "the_test", 5, "the bird given away");
                Assert.Equal(0, h.W.Count(null, "item_wooden_bird"));
                Assert.Contains(h.W.Props.Values, p => p.Model == "wooden_bird");
                h.TheTest();
                Assert.Equal(0, h.W.Count(null, "item_reed_arrows_5"));
                h.Report("refuse");
                Assert.True(h.Runner.LastResult.Passed);
                Assert.DoesNotContain("unseen", h.Runner.LastResult.Medals);
            }
        }

        [Fact]
        public void SaveDuringTheMission_ResumesAtTheCheckpoint_InANewSession()
        {
            JObject body = new JObject();
            using (var h = new SchoolOfArmsHarness())
            {
                h.PlayTo("practice");
                h.Run(5);
                h.Runner.Capture(body);
                h.W.Flags.Capture(body);
            }
            JObject active = (JObject)body["missions"]["active"];
            Assert.Equal(SchoolOfArmsHarness.Id, (string)active["id"]);
            Assert.Equal("practice", (string)active["checkpoint_stage"]);

            using (var h2 = new SchoolOfArmsHarness())
            {
                h2.W.Flags.Restore(body);
                h2.W.MovePlayerTo("loc_school_range");
                h2.Runner.Restore(body);
                Assert.Equal(MissionState.Stage, h2.Runner.State);
                Assert.Equal("practice", h2.Stage);
                // The setup of earlier stages was run again: teachers, princes, the bow and arrows.
                Assert.Equal(6, h2.W.Npcs.Count);
                Assert.Equal(1, h2.W.Count(null, "item_reed_arrows_5"));
                Assert.Empty(h2.W.Checkpoints); // loading does not write the checkpoint again

                h2.Practice(5);
                h2.SetTarget();
                h2.TheTest();
                h2.Report("refuse");
                Assert.True(h2.Runner.LastResult.Passed);
                Assert.True(h2.Log.IsPassed(SchoolOfArmsHarness.Id));
            }
        }
    }
}
