using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    /// <summary>
    /// Runs the "do" actions of a mission (doc 02 B14, doc 14 B9.2): one handler per action.
    /// Handlers call the Core services (IWorld, INpcService, IInventory, IHud, GameClock) and the
    /// mission services (IHeroProgress, IDialoguePlayer ...). An action that takes time returns
    /// an ActionHandle; all others return ActionHandle.Done.
    /// </summary>
    public sealed class ActionExec
    {
        private readonly Dictionary<string, Func<JObject, MissionCtx, ActionHandle>> _types =
            new Dictionary<string, Func<JObject, MissionCtx, ActionHandle>>(StringComparer.Ordinal);
        private readonly Dictionary<string, string[]> _required = new Dictionary<string, string[]>(StringComparer.Ordinal);

        /// <summary>How long a hint stays on screen.</summary>
        public float HintSeconds = 6f;

        public ActionExec()
        {
            // --- entities
            Add("spawn_npc", (a, ctx) => { Spawn(a, ctx); return ActionHandle.Done; }, "id", "npc|model");
            Add("spawn_prop", (a, ctx) => { Spawn(a, ctx); return ActionHandle.Done; }, "id", "model");
            Add("despawn", Despawn, "id");
            Add("set_npc_task", SetNpcTask, "id", "task");
            PerformAction.Register(this);                        // scene direction (PerformAction.cs)
            CueActions.Register(this);                           // the music and the camera (CueActions.cs)

            // --- flags, counters, timers
            Add("set_flag", (a, ctx) => { ctx.SetFlag(Str(a, "flag"), a["value"] ?? true); return ActionHandle.Done; }, "flag");
            Add("add_counter", (a, ctx) => { ctx.AddCounter(Str(a, "counter"), Amount(a, 1)); return ActionHandle.Done; }, "counter");
            Add("start_timer", (a, ctx) => { ctx.StartTimer(Str(a, "timer"), Num(a, "seconds", 0)); return ActionHandle.Done; }, "timer", "seconds");
            Add("stop_timer", (a, ctx) => { ctx.StopTimer(Str(a, "timer")); return ActionHandle.Done; }, "timer");

            // --- items and money
            Add("give_item", GiveItem, "item");
            Add("take_item", TakeItem, "item");
            Add("add_nishka", AddNishka, "amount");

            // --- hero numbers
            Add("add_cattle", (a, ctx) => { ctx.AddCattle(Amount(a, 0)); return ActionHandle.Done; }, "amount");
            Add("add_dharma", (a, ctx) => { ctx.AddDharma(Amount(a, 0)); return ActionHandle.Done; }, "amount");
            Add("add_standing", (a, ctx) => { ctx.AddStanding(Str(a, "org"), Amount(a, 0)); return ActionHandle.Done; }, "org", "amount");
            Add("add_skill_xp", (a, ctx) => { ctx.AddSkillXp(Str(a, "skill"), Amount(a, 0)); return ActionHandle.Done; }, "skill", "amount");
            Add("add_xp", (a, ctx) => { ctx.AddXp(Amount(a, 0)); return ActionHandle.Done; }, "amount");
            Add("set_kings_men", (a, ctx) => { ctx.SetKingsMen(Amount(a, 0)); return ActionHandle.Done; }, "amount");

            // --- talk and screen
            Add("play_cutscene", PlayConversation, "conversation");
            Add("play_dialogue", PlayConversation, "conversation");
            Add("show_hint", (a, ctx) => { ctx.Hub.Hud?.ShowHint(ctx.Text(a["text"]), HintSeconds); return ActionHandle.Done; }, "text");
            Add("fade_out", (a, ctx) => Fade(a, ctx, true));
            Add("fade_in", (a, ctx) => Fade(a, ctx, false));
            Add("set_blip", SetBlip, "id");
            Add("remove_blip", RemoveBlip, "id");
            Add("send_message", SendMessage, "text");

            // --- world rules
            Add("set_time", SetTime, "hour");
            Add("set_weather", SetWeather, "value");
            Add("open_area", (a, ctx) => { OpenArea(Str(a, "id"), ctx); return ActionHandle.Done; }, "id");
            Add("lock_area", (a, ctx) => { ctx.WarnOnce("lock_area: not yet (IWorld has no LockArea), area " + Str(a, "id")); return ActionHandle.Done; }, "id");
            Add("unlock_mission", (a, ctx) => { Unlock("mission:" + Str(a, "mission"), ctx); return ActionHandle.Done; }, "mission");
        }

        public IEnumerable<string> Types => _types.Keys;

        public bool IsKnown(string type) => type != null && _types.ContainsKey(type);

        /// <summary>Adds or replaces an action handler.</summary>
        public void Register(string type, Func<JObject, MissionCtx, ActionHandle> run, params string[] requiredFields)
        {
            _types[type] = run ?? throw new ArgumentNullException(nameof(run));
            _required[type] = requiredFields ?? new string[0];
        }

        /// <summary>Runs one action now. Returns its handle (ActionHandle.Done when instant).</summary>
        public ActionHandle Run(JObject action, MissionCtx ctx)
        {
            string type = Str(action, "do");
            if (type == null || !_types.TryGetValue(type, out var fn))
            {
                ctx.WarnOnce("unknown action '" + type + "'");
                return ActionHandle.Done;
            }
            if (!Conditional.Holds(action, ctx)) return ActionHandle.Done;          // "if": left out when it does not hold now
            return fn(action, ctx) ?? ActionHandle.Done;
        }

        /// <summary>Runs a list of actions at once, not waiting for any handle (choice effects, outcome actions).</summary>
        public void RunAll(JArray actions, MissionCtx ctx)
        {
            if (actions == null) return;
            foreach (JToken t in actions) if (t is JObject a) Run(a, ctx);
        }

        /// <summary>Checks one action at load time: known type and required fields.</summary>
        public void Validate(JToken action, string where, List<string> errors)
        {
            if (!(action is JObject o))
            {
                errors.Add(where + ": action is not an object");
                return;
            }
            string type = Str(o, "do");
            if (type == null || !_types.ContainsKey(type))
            {
                errors.Add(where + ": unknown action '" + type + "'");
                return;
            }
            ConditionEval.CheckRequired(o, _required[type], where + " (" + type + ")", errors);
        }

        // ------------------------------------------------------------ entities

        /// <summary>Spawns the NPC or prop of a spawn_npc / spawn_prop action and adds it to the cleanup list.</summary>
        public SpawnedEntity Spawn(JObject a, MissionCtx ctx)
        {
            string localId = Str(a, "id");
            string loc = Str(a, "location");
            WorldPos pos = ctx.PlayerPosition;
            if (loc != null && !ctx.TryResolveLocation(loc, out pos))
            {
                pos = ctx.PlayerPosition;
                ctx.WarnOnce("spawn " + localId + ": unknown location " + loc + ", spawned at the player");
            }

            bool isNpc = Str(a, "do") == "spawn_npc";
            string entity = null;
            if (isNpc)
            {
                if (ctx.Hub.Npcs == null) { ctx.WarnOnce("no INpcService: " + localId + " not spawned"); return null; }
                entity = ctx.Hub.Npcs.Spawn(new NpcSpawnRequest
                {
                    NpcId = Str(a, "npc"),
                    Model = Str(a, "model"),
                    Position = pos,
                    HeadingDeg = 0f,
                    Task = Str(a, "task"),
                    Faction = Str(a, "org"),
                });
            }
            else
            {
                if (ctx.Hub.World == null) { ctx.WarnOnce("no IWorld: " + localId + " not spawned"); return null; }
                entity = ctx.Hub.World.SpawnProp(Str(a, "model"), pos, 0f);
            }
            if (entity == null)
            {
                ctx.Info("spawn of " + localId + " failed");
                return null;
            }
            var e = new SpawnedEntity
            {
                LocalId = localId,
                EntityId = entity,
                Kind = isNpc ? SpawnKind.Npc : SpawnKind.Prop,
                NpcId = Str(a, "npc"),
                Model = Str(a, "model"),
                SpawnAction = a,
            };
            ctx.Cleanup.Add(e);
            return e;
        }

        private static ActionHandle Despawn(JObject a, MissionCtx ctx)
        {
            string id = Str(a, "id");
            List<SpawnedEntity> list = ctx.EntitiesFor(id);
            if (list.Count == 0)
            {
                // Not ours: ask the world to remove it by its id.
                if (ctx.Hub.World == null || !ctx.Hub.World.Despawn(id)) ctx.Info("despawn: nothing called " + id);
                return ActionHandle.Done;
            }
            foreach (SpawnedEntity e in list)
            {
                CleanupList.Despawn(e, ctx.Hub.Npcs, ctx.Hub.World);
                ctx.Cleanup.Remove(e);
            }
            return ActionHandle.Done;
        }

        private static ActionHandle SetNpcTask(JObject a, MissionCtx ctx)
        {
            if (ctx.Hub.Npcs == null) { ctx.WarnOnce("no INpcService: set_npc_task skipped"); return ActionHandle.Done; }
            string id = Str(a, "id");
            string task = Str(a, "task");
            var args = (JObject)a.DeepClone();
            string loc = Str(a, "location");
            if (loc != null && ctx.TryResolveLocation(loc, out WorldPos p))
            {
                args["x_km"] = p.XKm;
                args["y_km"] = p.YKm;
            }
            List<SpawnedEntity> list = ctx.EntitiesFor(id);
            if (list.Count == 0)
            {
                // A world NPC (roster id) that the mission did not spawn.
                ctx.Hub.Npcs.SetTask(id, task, args);
                return ActionHandle.Done;
            }
            foreach (SpawnedEntity e in list)
            {
                ctx.Hub.Npcs.SetTask(e.EntityId, task, args);
                e.LastTaskAction = a;
            }
            return ActionHandle.Done;
        }

        // ------------------------------------------------------------ items

        private static ActionHandle GiveItem(JObject a, MissionCtx ctx)
        {
            if (ctx.Hub.Inventory == null) { ctx.WarnOnce("no IInventory: give_item skipped"); return ActionHandle.Done; }
            ctx.Hub.Inventory.Give(ctx.HeroId, Str(a, "item"), Math.Max(1, Amount(a, 1)));
            return ActionHandle.Done;
        }

        private static ActionHandle TakeItem(JObject a, MissionCtx ctx)
        {
            if (ctx.Hub.Inventory == null) { ctx.WarnOnce("no IInventory: take_item skipped"); return ActionHandle.Done; }
            string item = Str(a, "item");
            int want = Math.Max(1, Amount(a, 1));
            // Take what is there (the player may have lost some): never fail a stage end on this.
            int have = ctx.Hub.Inventory.Count(ctx.HeroId, item);
            if (have > 0) ctx.Hub.Inventory.Take(ctx.HeroId, item, Math.Min(have, want));
            return ActionHandle.Done;
        }

        private static ActionHandle AddNishka(JObject a, MissionCtx ctx)
        {
            if (ctx.Hub.Inventory == null) { ctx.WarnOnce("no IInventory: add_nishka skipped"); return ActionHandle.Done; }
            ctx.Hub.Inventory.AddNishka(ctx.HeroId, Num(a, "amount", 0));
            return ActionHandle.Done;
        }

        // ------------------------------------------------------------ talk and screen

        private static ActionHandle PlayConversation(JObject a, MissionCtx ctx)
        {
            string id = Str(a, "conversation");
            ConversationDef conv = ctx.Def.GetConversation(id);
            if (conv == null)
            {
                ctx.Info("no conversation " + id);
                return ActionHandle.Done;
            }
            // A conversation plays once per mission run (Retry puts back the list of heard ones).
            // Many files have a watch_cutscene objective on X (which starts X at once) AND play X
            // again in the stage's on_exit: without this the player saw X twice and the next
            // stage's timers ran out during the replay.
            if (ctx.FinishedConversations.Contains(id))
            {
                ctx.Info("conversation " + id + " was already heard in this mission: not played again");
                return ActionHandle.Done;
            }
            if (ctx.Dialogue == null)
            {
                // Nobody can play it: count it as heard so the mission does not get stuck.
                ctx.WarnOnce("no dialogue player: conversations end at once");
                ctx.FinishedConversations.Add(id);
                ctx.Hub.Bus.Publish(new DialogueFinished { Conversation = id });
                return ActionHandle.Done;
            }
            // Conversations run beside the stage; objectives (watch_cutscene) wait for them.
            return ctx.Dialogue.Play(conv, ctx);
        }

        private static ActionHandle Fade(JObject a, MissionCtx ctx, bool toBlack)
        {
            float seconds = (float)Num(a, "seconds", 0.5);
            if (ctx.Hub.TryGet(out IScreenFader fader)) return fader.Fade(toBlack, seconds) ?? ActionHandle.Done;
            ctx.WarnOnce("no IScreenFader: fades are instant");
            return ActionHandle.Done;
        }

        private static ActionHandle SetBlip(JObject a, MissionCtx ctx)
        {
            if (ctx.Hub.Hud == null) return ActionHandle.Done;
            string id = Str(a, "id");
            if (!ctx.TryGetPositionOf(id, out WorldPos pos) && !TryObjectiveLocationFor(id, ctx, out pos))
            {
                ctx.Info("set_blip: no place known for " + id);
                return ActionHandle.Done;
            }
            string blipId = "act:" + id;
            string kind = id.StartsWith("loc_", StringComparison.Ordinal) ? "area" : "npc";
            ctx.Hub.Hud.SetBlip(blipId, pos, kind, 0f);
            ctx.Blips.Add(blipId);
            return ActionHandle.Done;
        }

        // A blip on a world NPC we cannot see: use the place of the stage objective that targets it.
        private static bool TryObjectiveLocationFor(string id, MissionCtx ctx, out WorldPos pos)
        {
            pos = default;
            StageDef s = ctx.Stage;
            if (s == null) return false;
            foreach (ObjectiveDef o in s.Objectives)
            {
                if (o.Target == id && o.Location != null) return ctx.TryResolveLocation(o.Location, out pos);
            }
            return false;
        }

        private static ActionHandle RemoveBlip(JObject a, MissionCtx ctx)
        {
            string blipId = "act:" + Str(a, "id");
            ctx.Hub.Hud?.ClearBlip(blipId);
            ctx.Blips.Remove(blipId);
            return ActionHandle.Done;
        }

        private static ActionHandle SendMessage(JObject a, MissionCtx ctx)
        {
            string from = Str(a, "npc") ?? ctx.Def.Giver.Npc;
            string text = ctx.Text(a["text"]);
            if (ctx.Hub.TryGet(out IMessenger messenger)) messenger.Send(from, ctx.HeroId, text, ctx.Def.Id);
            else ctx.Hub.Bus.Publish(new MessageSent { FromNpc = from, Text = text, MissionId = ctx.Def.Id });
            return ActionHandle.Done;
        }

        // ------------------------------------------------------------ world rules

        private static ActionHandle SetTime(JObject a, MissionCtx ctx)
        {
            GameClock clock = ctx.Hub.Clock;
            if (clock == null) return ActionHandle.Done;
            double hour = Num(a, "hour", 0);
            int total = (int)Math.Round(hour * 60.0) % GameClock.MinutesPerDay;
            int h = total / 60, m = total % 60;
            // Time should not run back. A small step back (under an hour) is allowed so a mission
            // that starts at 6:10 and sets 6:00 does not skip a whole day; a bigger one goes to tomorrow.
            double now = clock.MinuteOfDayExact;
            bool tomorrow = total < now - 60;
            clock.SetTimeOfDay(h, m, tomorrow);
            return ActionHandle.Done;
        }

        private static ActionHandle SetWeather(JObject a, MissionCtx ctx)
        {
            string w = a["value"]?.ToString();
            if (ctx.Hub.TryGet(out IWeatherControl weather)) weather.SetWeather(w);
            else ctx.WarnOnce("no IWeatherControl: set_weather " + w + " not shown");
            return ActionHandle.Done;
        }

        /// <summary>Opens a region in the world and remembers the unlock.</summary>
        public static void OpenArea(string area, MissionCtx ctx)
        {
            if (string.IsNullOrEmpty(area)) return;
            if (ctx.IsReplay)
            {
                // A replay is a sandbox: the first pass already opened what the story opens.
                ctx.WarnOnce("replay: area " + area + " not opened (sandbox)");
                return;
            }
            ctx.Hub.World?.OpenArea(area);
            Unlock("area:" + area, ctx);
        }

        /// <summary>
        /// Gives an unlock string ("mission:x", "job:x", "area:x" ...): kept in the mission log
        /// and as the flag "unlocked.&lt;kind&gt;.&lt;id&gt;" = true, so it is saved with the flags.
        /// </summary>
        public static void Unlock(string unlock, MissionCtx ctx)
        {
            if (string.IsNullOrEmpty(unlock)) return;
            if (!ctx.IsReplay) ctx.Log.Unlock(unlock); // a replay keeps the log as it was (its flag below is undone at the end)
            int colon = unlock.IndexOf(':');
            if (colon > 0) ctx.SetFlag("unlocked." + unlock.Substring(0, colon) + "." + unlock.Substring(colon + 1), true);
        }

        // ------------------------------------------------------------ helpers

        private void Add(string type, Func<JObject, MissionCtx, ActionHandle> fn, params string[] required)
        {
            _types[type] = fn;
            _required[type] = required;
        }

        private static string Str(JObject o, string key) => MissionParser.Str(o, key);

        private static double Num(JObject o, string key, double fallback) => MissionParser.Num(o, key, fallback);

        private static int Amount(JObject a, int fallback) => MissionParser.Int(a, "amount", fallback);
    }

    /// <summary>
    /// Runs a list of actions in order (a stage's on_enter or on_exit). When an action returns a
    /// Blocking handle that is not done (a fade), the rest waits for it.
    /// </summary>
    public sealed class ActionQueue
    {
        private JArray _list;
        private int _next;
        private ActionHandle _waiting;

        /// <summary>True when every action ran and no blocking handle is open.</summary>
        public bool Idle => _list == null;

        public void Start(JArray actions, MissionCtx ctx)
        {
            _list = actions != null && actions.Count > 0 ? actions : null;
            _next = 0;
            _waiting = null;
            Pump(ctx);
        }

        public void Tick(MissionCtx ctx) => Pump(ctx);

        public void Clear()
        {
            _list = null;
            _waiting = null;
        }

        private void Pump(MissionCtx ctx)
        {
            while (_list != null)
            {
                if (_waiting != null)
                {
                    if (!_waiting.IsDone) return;
                    _waiting = null;
                }
                if (_next >= _list.Count)
                {
                    _list = null;
                    return;
                }
                JArray list = _list;
                JObject a = list[_next++] as JObject;
                if (a == null) continue;
                ActionHandle h = ctx.Actions.Run(a, ctx);
                if (_list != list) return; // the action ended the stage (Clear was called)
                if (h != null && h.Blocking && !h.IsDone) _waiting = h;
            }
        }
    }
}
