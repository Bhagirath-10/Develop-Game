using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Missions;

namespace Rathayuga.Tests.Missions
{
    /// <summary>
    /// A test double for the whole world: implements every Core service interface the mission
    /// system uses (IWorld, INpcService, IInventory, ISaveService, IHud) and IHeroProgress.
    /// It records every call in Calls, keeps simple state a test can look at, and lets a
    /// test move the player and fire events through the hub's EventBus.
    /// </summary>
    public sealed class FakeWorld : IWorld, INpcService, IInventory, ISaveService, IHud, IHeroProgress
    {
        public readonly ServiceHub Hub;
        public readonly FlagStore Flags = new FlagStore();
        public readonly List<string> Calls = new List<string>();

        public FakeWorld(ServiceHub hub = null)
        {
            Hub = hub ?? new ServiceHub(seed: 7);
            Hub.World = this;
            Hub.Npcs = this;
            Hub.Inventory = this;
            Hub.Save = this;
            Hub.Hud = this;
            Hub.Register<IHeroProgress>(this);
            Hub.Register<IFlagStore>(Flags);
        }

        /// <summary>Sends an event on the hub's bus, as the world, the UI or a minigame would.</summary>
        public void Publish<T>(T evt) => Hub.Bus.Publish(evt);

        // ============================================================ IWorld

        public string ActiveHeroId { get; set; } = "p_sainik";
        public WorldPos PlayerPosition { get; set; } = new WorldPos(8, 8);
        public float PlayerHeadingDeg { get; set; }

        /// <summary>loc_ ids the world knows. Unknown ids are not found (missions must cope).</summary>
        public readonly Dictionary<string, WorldPos> Locations = new Dictionary<string, WorldPos>(StringComparer.Ordinal);
        public readonly HashSet<string> OpenAreas = new HashSet<string>(StringComparer.Ordinal);
        public readonly Dictionary<string, FakeProp> Props = new Dictionary<string, FakeProp>(StringComparer.Ordinal);
        private int _nextId = 1;

        public sealed class FakeProp
        {
            public string Model;
            public WorldPos Pos;
        }

        public void TeleportPlayer(WorldPos pos, float headingDeg)
        {
            Calls.Add("TeleportPlayer " + pos);
            PlayerPosition = pos;
            PlayerHeadingDeg = headingDeg;
        }

        public bool TryResolveLocation(string locationId, out WorldPos pos) => Locations.TryGetValue(locationId ?? "", out pos);

        public void PinTiles(string owner, IReadOnlyList<string> tileIds) => Calls.Add("PinTiles " + owner);

        public void UnpinTiles(string owner) => Calls.Add("UnpinTiles " + owner);

        public bool IsAreaOpen(string regionId) => OpenAreas.Contains(regionId);

        public void OpenArea(string regionId)
        {
            Calls.Add("OpenArea " + regionId);
            OpenAreas.Add(regionId);
        }

        public string SpawnProp(string model, WorldPos pos, float yawDeg)
        {
            string id = "prop_" + (_nextId++) + "_" + model;
            Props[id] = new FakeProp { Model = model, Pos = pos };
            Calls.Add("SpawnProp " + model);
            return id;
        }

        bool IWorld.Despawn(string entityId)
        {
            Calls.Add("World.Despawn " + entityId);
            return Props.Remove(entityId ?? "");
        }

        bool IWorld.TryGetPosition(string entityId, out WorldPos pos)
        {
            if (entityId != null && Props.TryGetValue(entityId, out FakeProp p))
            {
                pos = p.Pos;
                return true;
            }
            pos = default;
            return false;
        }

        // ---- test helpers

        /// <summary>Puts the player at a known place, plus an offset in metres.</summary>
        public void MovePlayerTo(string locationId, double eastM = 0, double northM = 0)
        {
            PlayerPosition = Locations[locationId].OffsetM(eastM, northM);
        }

        // ============================================================ INpcService

        public sealed class FakeNpc
        {
            public string EntityId;
            public string NpcId;
            public string Model;
            public WorldPos Pos;
            public string Task;
            /// <summary>The args of the last SetTask (a walk_to gets x_km / y_km of its place), or null.</summary>
            public JObject TaskArgs;
            public bool Dead;
            public bool HurtByPlayer;
            public readonly List<string> Tasks = new List<string>();
        }

        public readonly Dictionary<string, FakeNpc> Npcs = new Dictionary<string, FakeNpc>(StringComparer.Ordinal);

        /// <summary>Every NPC ever spawned (including despawned ones), in order.</summary>
        public readonly List<FakeNpc> SpawnedNpcs = new List<FakeNpc>();

        public string Spawn(NpcSpawnRequest request)
        {
            string id = "npc#" + (_nextId++) + "_" + (request.NpcId ?? request.Model);
            var n = new FakeNpc { EntityId = id, NpcId = request.NpcId, Model = request.Model, Pos = request.Position, Task = request.Task };
            Npcs[id] = n;
            SpawnedNpcs.Add(n);
            Calls.Add("Spawn " + request.NpcId);
            return id;
        }

        bool INpcService.Despawn(string entityId)
        {
            Calls.Add("Npcs.Despawn " + entityId);
            return Npcs.Remove(entityId ?? "");
        }

        public bool Exists(string entityId) => entityId != null && Npcs.ContainsKey(entityId);

        public bool IsDead(string entityId) => entityId != null && Npcs.TryGetValue(entityId, out FakeNpc n) && n.Dead;

        public bool WasHurtByPlayer(string entityId) => entityId != null && Npcs.TryGetValue(entityId, out FakeNpc n) && n.HurtByPlayer;

        public void SetTask(string entityId, string task, JObject args)
        {
            Calls.Add("SetTask " + entityId + " " + task);
            if (entityId != null && Npcs.TryGetValue(entityId, out FakeNpc n))
            {
                n.Task = task;
                n.TaskArgs = args;
                n.Tasks.Add(task);
            }
        }

        bool INpcService.TryGetPosition(string entityId, out WorldPos pos)
        {
            if (entityId != null && Npcs.TryGetValue(entityId, out FakeNpc n))
            {
                pos = n.Pos;
                return true;
            }
            pos = default;
            return false;
        }

        /// <summary>The live NPC spawned for a roster id, or null.</summary>
        public FakeNpc LiveNpc(string npcId)
        {
            foreach (FakeNpc n in Npcs.Values) if (n.NpcId == npcId) return n;
            return null;
        }

        // ============================================================ IInventory

        private readonly Dictionary<string, int> _items = new Dictionary<string, int>(StringComparer.Ordinal);
        private readonly Dictionary<string, double> _money = new Dictionary<string, double>(StringComparer.Ordinal);

        private string Key(string hero, string item) => (hero ?? ActiveHeroId) + "|" + item;

        public int Count(string heroId, string itemId) => _items.TryGetValue(Key(heroId, itemId), out int n) ? n : 0;

        public void Give(string heroId, string itemId, int count)
        {
            Calls.Add("Give " + itemId + " " + count);
            _items[Key(heroId, itemId)] = Count(heroId, itemId) + count;
        }

        public bool Take(string heroId, string itemId, int count)
        {
            Calls.Add("Take " + itemId + " " + count);
            int have = Count(heroId, itemId);
            if (have < count) return false;
            _items[Key(heroId, itemId)] = have - count;
            return true;
        }

        public double Nishka(string heroId) => _money.TryGetValue(heroId ?? ActiveHeroId, out double m) ? m : 0;

        public void AddNishka(string heroId, double amount)
        {
            Calls.Add("AddNishka " + amount);
            _money[heroId ?? ActiveHeroId] = Math.Max(0, Nishka(heroId) + amount);
        }

        // ============================================================ ISaveService

        public readonly List<JObject> Checkpoints = new List<JObject>();
        public readonly List<string> AutoSaves = new List<string>();
        public readonly List<ISaveable> Saveables = new List<ISaveable>();

        public void Register(ISaveable saveable) => Saveables.Add(saveable);

        public void WriteCheckpoint(JObject activeMission)
        {
            Calls.Add("WriteCheckpoint " + activeMission["checkpoint_stage"]);
            Checkpoints.Add(activeMission);
        }

        public void AutoSave(string reason)
        {
            Calls.Add("AutoSave " + reason);
            AutoSaves.Add(reason);
        }

        public bool SaveToSlot(string slot) => true;

        public bool LoadSlot(string slot) => false;

        public bool HasSlot(string slot) => false;

        // ============================================================ IHud

        public string Objective;
        public readonly List<string> ObjectiveHistory = new List<string>();
        public readonly List<string> Hints = new List<string>();
        public readonly List<string> Warnings = new List<string>();
        public readonly List<string> Subtitles = new List<string>();
        public readonly Dictionary<string, float> Timers = new Dictionary<string, float>(StringComparer.Ordinal);
        public readonly Dictionary<string, WorldPos> Blips = new Dictionary<string, WorldPos>(StringComparer.Ordinal);

        public void SetObjective(string text)
        {
            Objective = text;
            if (!string.IsNullOrEmpty(text)) ObjectiveHistory.Add(text);
        }

        public void ShowHint(string text, float seconds) => Hints.Add(text);

        public void ShowWarning(string text, float seconds) => Warnings.Add(text);

        public void ShowSubtitle(string speaker, string text, float seconds) => Subtitles.Add(speaker + ": " + text);

        public void ShowTimer(string id, string label, float secondsLeft) => Timers[id] = secondsLeft;

        public void HideTimer(string id) => Timers.Remove(id);

        public void SetBlip(string id, WorldPos pos, string kind, float radiusM) => Blips[id] = pos;

        public void ClearBlip(string id) => Blips.Remove(id);

        // ============================================================ IHeroProgress

        public int Chapter { get; set; } = 1;
        public readonly Dictionary<string, int> Numbers = new Dictionary<string, int>(StringComparer.Ordinal);

        private int Get(string key) => Numbers.TryGetValue(key, out int v) ? v : 0;

        private void Add(string key, int amount) => Numbers[key] = Get(key) + amount;

        private string H(string hero) => hero ?? ActiveHeroId;

        public int Dharma(string heroId) => Get(H(heroId) + ".dharma");
        public void AddDharma(string heroId, int amount) => Add(H(heroId) + ".dharma", amount);
        public int Standing(string heroId, string org) => Get(H(heroId) + ".standing." + org);
        public void AddStanding(string heroId, string org, int amount) => Add(H(heroId) + ".standing." + org, amount);
        public int Skill(string heroId, string skill) => Get(H(heroId) + ".skill." + skill) / 10;
        public void AddSkillXp(string heroId, string skill, int amount) => Add(H(heroId) + ".skill." + skill, amount);
        public int SkillXp(string heroId, string skill) => Get(H(heroId) + ".skill." + skill);
        public int Xp(string heroId) => Get(H(heroId) + ".xp");
        public void AddXp(string heroId, int amount) => Add(H(heroId) + ".xp", amount);
        public int Level(string heroId) => 1 + Xp(heroId) / 1000;
        public string Grade(string heroId) => "padati";
        public int KingsMenLevel(string heroId) => Get(H(heroId) + ".kings_men");
        public void SetKingsMenLevel(string heroId, int level) => Numbers[H(heroId) + ".kings_men"] = level;
        public void AddCattle(string heroId, int amount) => Add(H(heroId) + ".cattle", amount);
        public void AddGrain(string heroId, int amount) => Add(H(heroId) + ".grain", amount);
    }
}
