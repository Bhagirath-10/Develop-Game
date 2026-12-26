using System.Collections.Generic;
using Newtonsoft.Json.Linq;

namespace Rathayuga.Core
{
    // The service interfaces of doc 14 B2 rule 4.
    //
    // Missions (and other gameplay code) talk to the world, the NPCs, the inventory, the save
    // system and the HUD ONLY through these interfaces. The real classes live in their own
    // folders (World/, Characters/, Save/, UI/ ...) and are put into the ServiceHub at boot.
    // Tests put small fake classes in instead.
    //
    // Common words:
    // - "entity id": a runtime handle (string) for something spawned in the world (an NPC, a prop).
    //   It is made by the service that spawned it and is only valid until it is despawned.
    // - "hero id": p_sainik, p_bhanu or p_vasanti (doc 07 decision 1). null = the active hero.
    // - Positions are always WorldPos (world km), never Unity metres.

    /// <summary>The world: player position, places, tiles, open areas and simple props.</summary>
    public interface IWorld
    {
        /// <summary>Hero the player controls now (p_sainik, p_bhanu, p_vasanti).</summary>
        string ActiveHeroId { get; }

        /// <summary>Where the active hero stands now.</summary>
        WorldPos PlayerPosition { get; }

        /// <summary>Heading of the active hero in degrees (0 = north, 90 = east).</summary>
        float PlayerHeadingDeg { get; }

        /// <summary>Puts the active hero at a place (fast travel, mission start). The world streams around it.</summary>
        void TeleportPlayer(WorldPos pos, float headingDeg);

        /// <summary>Finds a "loc_..." id (game/world/locations.json) or a POI / settlement id. False if unknown.</summary>
        bool TryResolveLocation(string locationId, out WorldPos pos);

        /// <summary>Keeps these tiles loaded until Unpin with the same owner (missions pin their tiles, doc 14 B6.5).</summary>
        void PinTiles(string owner, IReadOnlyList<string> tileIds);

        /// <summary>Lets the streamer drop the tiles pinned by this owner.</summary>
        void UnpinTiles(string owner);

        /// <summary>True when a region (regions.json id) is open to the player.</summary>
        bool IsAreaOpen(string regionId);

        /// <summary>Opens a region (mission action "open_area").</summary>
        void OpenArea(string regionId);

        /// <summary>Places a prop (model id) and returns its entity id.</summary>
        string SpawnProp(string model, WorldPos pos, float yawDeg);

        /// <summary>Removes a prop or any other world entity. False if it was not there.</summary>
        bool Despawn(string entityId);

        /// <summary>Where an entity is now. False if it does not exist.</summary>
        bool TryGetPosition(string entityId, out WorldPos pos);
    }

    /// <summary>What to spawn for "spawn_npc".</summary>
    public sealed class NpcSpawnRequest
    {
        /// <summary>Roster id "npc_drona", or an extra "npc_x_name" (doc 07 decision 5).</summary>
        public string NpcId;
        /// <summary>Archetype used when there is no model for NpcId: "guru", "prince", "guard" ...</summary>
        public string Model;
        public WorldPos Position;
        public float HeadingDeg;
        /// <summary>First task, e.g. "idle", "train_archery". Null = idle.</summary>
        public string Task;
        /// <summary>Extra task settings straight from the mission JSON. May be null.</summary>
        public JObject TaskArgs;
        /// <summary>Faction / kingdom id or null.</summary>
        public string Faction;
    }

    /// <summary>NPCs: spawn, despawn, tasks and the facts missions ask about.</summary>
    public interface INpcService
    {
        /// <summary>Spawns an NPC and returns its entity id.</summary>
        string Spawn(NpcSpawnRequest request);

        /// <summary>Removes the NPC. False if it was not there.</summary>
        bool Despawn(string entityId);

        /// <summary>True while the NPC exists in the world (spawned and not despawned).</summary>
        bool Exists(string entityId);

        /// <summary>True when the NPC is dead.</summary>
        bool IsDead(string entityId);

        /// <summary>True when the player has hurt this NPC (condition "npc_hurt_by_player").</summary>
        bool WasHurtByPlayer(string entityId);

        /// <summary>Gives the NPC a new task ("set_npc_task"): "idle", "follow", "go_to", "train_archery" ...</summary>
        void SetTask(string entityId, string task, JObject args);

        /// <summary>Where the NPC is now. False if it does not exist.</summary>
        bool TryGetPosition(string entityId, out WorldPos pos);
    }

    /// <summary>Items and money of each hero (doc 10). Money is in nishka.</summary>
    public interface IInventory
    {
        /// <summary>How many of this item the hero has.</summary>
        int Count(string heroId, string itemId);

        /// <summary>Adds items ("give_item").</summary>
        void Give(string heroId, string itemId, int count);

        /// <summary>Removes items ("take_item"). False (and nothing taken) if the hero has fewer.</summary>
        bool Take(string heroId, string itemId, int count);

        /// <summary>Money of the hero in nishka.</summary>
        double Nishka(string heroId);

        /// <summary>Adds (or with a minus number removes) money ("add_nishka"). Money never goes below 0.</summary>
        void AddNishka(string heroId, double amount);
    }

    /// <summary>
    /// A system that keeps part of the save file (doc 14 B10). Capture writes into the save body,
    /// Restore reads from it. The body is a JObject: unknown fields must be left as they are.
    /// </summary>
    public interface ISaveable
    {
        /// <summary>Short name for logs, e.g. "clock", "inventory".</summary>
        string SaveKey { get; }

        void Capture(JObject body);

        void Restore(JObject body);
    }

    /// <summary>
    /// A system whose save goes on from an earlier moment than now (a mission: its last checkpoint). The save system
    /// lets every system capture inside AsSaved, where the hero has what he had at that moment.
    /// </summary>
    public interface ISaveFrame
    {
        void AsSaved(System.Action capture);
    }

    /// <summary>The save system (doc 11 C11, doc 14 B10).</summary>
    public interface ISaveService
    {
        /// <summary>Adds a system to every snapshot.</summary>
        void Register(ISaveable saveable);

        /// <summary>
        /// A checkpoint stage starts: write the "checkpoint" slot. activeMission is the
        /// body.missions.active object (id, checkpoint_stage, timers, counters, flags).
        /// </summary>
        void WriteCheckpoint(JObject activeMission);

        /// <summary>Writes the next rotating auto slot (auto_1..3). reason is for the log.</summary>
        void AutoSave(string reason);

        /// <summary>Writes a named slot ("manual_01".."manual_16", "suspend"). False if it failed.</summary>
        bool SaveToSlot(string slot);

        /// <summary>Loads a slot and restores every registered system. False if the slot is missing or broken.</summary>
        bool LoadSlot(string slot);

        /// <summary>True if the slot has a save.</summary>
        bool HasSlot(string slot);
    }

    /// <summary>
    /// The HUD (doc 11). Text given here is already in the player's language
    /// (missions look up the Localization key and fall back to "en").
    /// </summary>
    public interface IHud
    {
        /// <summary>The objective line at the bottom. Null or empty hides it.</summary>
        void SetObjective(string text);

        /// <summary>A help box for some seconds ("show_hint").</summary>
        void ShowHint(string text, float seconds);

        /// <summary>A red warning line (e.g. "Go back to the school or the mission fails").</summary>
        void ShowWarning(string text, float seconds);

        /// <summary>One line of speech under the picture.</summary>
        void ShowSubtitle(string speaker, string text, float seconds);

        /// <summary>Shows a count-down timer. id lets the mission change or hide it later.</summary>
        void ShowTimer(string id, string label, float secondsLeft);

        void HideTimer(string id);

        /// <summary>A mark on the mini-map and the world ("set_blip"). kind: "objective", "npc", "area" ...</summary>
        void SetBlip(string id, WorldPos pos, string kind, float radiusM);

        void ClearBlip(string id);
    }

    /// <summary>
    /// Random numbers from a seed, so the same seed gives the same game (tests, replays).
    /// Use this, not System.Random or UnityEngine.Random, in gameplay code.
    /// </summary>
    public interface IRandom
    {
        /// <summary>The seed this generator started from.</summary>
        ulong Seed { get; }

        /// <summary>A number from minInclusive up to (not including) maxExclusive.</summary>
        int Range(int minInclusive, int maxExclusive);

        /// <summary>A number from 0 up to (not including) 1.</summary>
        double NextDouble();

        /// <summary>A number from min up to (not including) max.</summary>
        double Range(double min, double max);

        /// <summary>True with this chance (0..1).</summary>
        bool Chance(double probability);
    }
}
