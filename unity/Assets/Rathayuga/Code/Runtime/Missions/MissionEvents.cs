namespace Rathayuga.Missions
{
    // Events on the EventBus that the mission system listens to or sends (doc 14 B9.2).
    //
    // They are small structs with public fields, so a sender writes for example
    //     bus.Publish(new TalkedTo { NpcId = "npc_drona", EntityId = id });
    //
    // Words used below:
    // - EntityId: the runtime id the NPC or prop service gave when it spawned the thing.
    // - NpcId:    the roster id ("npc_drona"). A world NPC that the mission did not spawn is
    //             matched by this id.
    // - Tag:      an optional group name set by the world (for example "obj_panchala_scouts").
    //             Objectives whose target is a group match it.
    //
    // NOTE for the lead: these live in Rathayuga.Missions so this lane did not touch Core.
    // The world / character lanes publish most of them; they may move to Core later.

    // ------------------------------------------------------------ world -> missions

    /// <summary>The player greeted an NPC with Namaskara (objective talk_to, trigger talk_to_npc).</summary>
    public struct TalkedTo
    {
        public string EntityId;
        public string NpcId;
    }

    /// <summary>The player picked something up (objective collect, trigger pick_up_item).</summary>
    public struct ItemPicked
    {
        /// <summary>The prop entity that was picked up, or null.</summary>
        public string EntityId;
        /// <summary>The item id ("item_iron_bar") or null.</summary>
        public string ItemId;
        public string Tag;
        /// <summary>How many were picked up. 0 counts as 1.</summary>
        public int Count;
    }

    /// <summary>An NPC is out of the fight: dead, knocked down or fled (objective defeat).</summary>
    public struct NpcDown
    {
        public string EntityId;
        public string NpcId;
        public string Tag;
        public bool Fled;
        public bool Killed;
    }

    /// <summary>A prop or NPC was destroyed (condition entity_destroyed).</summary>
    public struct EntityDestroyed
    {
        public string EntityId;
    }

    /// <summary>A shot hit a target in a minigame or in the world (objective hit_targets).</summary>
    public struct TargetHit
    {
        /// <summary>Target group, for example "straw_targets". Null = any target.</summary>
        public string Target;
        public string EntityId;
    }

    /// <summary>A minigame round ended (objectives minigame, hit_targets, recite, race).</summary>
    public struct MinigameResult
    {
        /// <summary>archery, dice, wrestling, recite_message ...</summary>
        public string Minigame;
        /// <summary>The objective that started it, or null.</summary>
        public string ObjectiveId;
        public bool Success;
        public int Score;
    }

    /// <summary>One wrong word in the spoken-message minigame (objective recite).</summary>
    public struct ReciteMistake
    {
        public string ObjectiveId;
    }

    /// <summary>A watcher's detect meter changed (objective reach_unseen). Meter 1 = full = seen.</summary>
    public struct WatcherAlert
    {
        public string WatcherEntityId;
        public float Meter;
    }

    /// <summary>An NPC reached the end of its walk (objectives follow, escort).</summary>
    public struct NpcArrived
    {
        public string EntityId;
        /// <summary>The loc_ id it reached, or null.</summary>
        public string LocationId;
    }

    /// <summary>The player crossed the finish line (objective race). Place 1 = winner.</summary>
    public struct RaceFinished
    {
        public int Place;
        /// <summary>The race objective it ends, or null (any race objective).</summary>
        public string ObjectiveId;
        /// <summary>Won: metres the nearest rival was behind at the finish (0 = not known). params.lead_flag.</summary>
        public double LeadM;
    }

    /// <summary>
    /// A world system reports that something an objective's params name happened (a jolt of the cart,
    /// a spilt pot, a clean kill, the hero struck a fleeing man). The runner sets the flag or adds to
    /// the counter that params[Param] names: a Param with "flag" in its name sets that flag (to Value,
    /// default true), any other adds Amount (0 counts as 1) to the counter it names.
    /// Example: bus.Publish(new ObjectiveIncident { ObjectiveId = "drive", Param = "jolt_counter" }).
    /// </summary>
    public struct ObjectiveIncident
    {
        public string ObjectiveId;
        public string Param;
        public int Amount;
        public Newtonsoft.Json.Linq.JToken Value;
    }

    /// <summary>The player died (condition player_dead).</summary>
    public struct PlayerDied
    {
        public string HeroId;
    }

    /// <summary>The player got on or off a chariot, cart, horse or boat. Vehicle null = on foot.</summary>
    public struct PlayerVehicleChanged
    {
        public string Vehicle;
    }

    /// <summary>A runner's spoken message reached the hero (trigger message_received).</summary>
    public struct MessageReceived
    {
        public string FromNpc;
        /// <summary>The mission the message is about, or null.</summary>
        public string MissionId;
    }

    /// <summary>The player picked a reply in a choice conversation (sent by the UI).</summary>
    public struct PlayerChoseOption
    {
        public string Conversation;
        public string ChoiceId;
    }

    /// <summary>The player chose a deed approach (objective choose with target "approaches").</summary>
    public struct ApproachChosen
    {
        public string ApproachId;
    }

    /// <summary>The player chose an NPC for a crew role (objective choose with target "crew").</summary>
    public struct CrewChosen
    {
        public string Role;
        public string NpcId;
    }

    /// <summary>The player pressed "skip" during a conversation (sent by the UI).</summary>
    public struct SkipConversation
    {
        public string Conversation;
    }

    /// <summary>The player said yes to a mission offer (sent by the UI).</summary>
    public struct MissionStartAccepted
    {
        public string MissionId;
    }

    /// <summary>The player said no to a mission offer (sent by the UI).</summary>
    public struct MissionStartDeclined
    {
        public string MissionId;
    }

    // ------------------------------------------------------------ missions -> UI / world

    /// <summary>A mission can start: show "press to start" (trigger with ask_to_start).</summary>
    public struct MissionOffered
    {
        public string MissionId;
        public string Title;
    }

    /// <summary>The offer is gone (the player walked away).</summary>
    public struct MissionOfferWithdrawn
    {
        public string MissionId;
    }

    public struct MissionStarted
    {
        public string MissionId;
        /// <summary>A replay from the journal (a sandbox), not the first play.</summary>
        public bool Replay;
    }

    public struct StageStarted
    {
        public string MissionId;
        public string StageId;
    }

    public struct ObjectiveCompleted
    {
        public string MissionId;
        public string ObjectiveId;
    }

    /// <summary>The mission failed: show the fail screen (Retry / Skip / Quit).</summary>
    public struct MissionFailed
    {
        public string MissionId;
        public string FailId;
        public string Reason;
        public bool CanSkip;
    }

    /// <summary>The mission passed (after rewards).</summary>
    public struct MissionPassed
    {
        public string MissionId;
        public string OutcomeId;
        public string[] Medals;
        /// <summary>A replay from the journal: nothing in the save changed but medals and the best time.</summary>
        public bool Replay;
    }

    /// <summary>The mission is over and cleaned up (passed or quit).</summary>
    public struct MissionEnded
    {
        public string MissionId;
        public bool Passed;
        /// <summary>The mission was a replay (everything it changed is put back).</summary>
        public bool Replay;
    }

    /// <summary>The hero died in a mission with on_death = wake_at_healer.</summary>
    public struct WakeAtHealer
    {
        public string HeroId;
    }

    public struct DialogueStarted
    {
        public string Conversation;
        /// <summary>cutscene, scripted, choice or message.</summary>
        public string Kind;
    }

    /// <summary>A conversation ended (objective watch_cutscene).</summary>
    public struct DialogueFinished
    {
        public string Conversation;
    }

    /// <summary>A choice conversation waits for the player: show the replies.</summary>
    public struct ChoiceOffered
    {
        public string Conversation;
        public string[] ChoiceIds;
    }

    /// <summary>A reply was taken and its effects applied (objective choose).</summary>
    public struct ChoiceMade
    {
        public string Conversation;
        public string ChoiceId;
    }

    /// <summary>A mission sent a runner with a spoken message (action send_message, no messenger service).</summary>
    public struct MessageSent
    {
        public string FromNpc;
        public string Text;
        public string MissionId;
    }

    /// <summary>A minigame should start now (when no IMinigameHost is registered).</summary>
    public struct MinigameRequested
    {
        public string Minigame;
        public string ObjectiveId;
        public Newtonsoft.Json.Linq.JObject Params;
    }
}
