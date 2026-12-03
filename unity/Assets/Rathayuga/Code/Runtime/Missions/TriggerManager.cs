using System;
using System.Collections.Generic;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    /// <summary>
    /// Watches which missions can start (doc 02 B14, doc 14 B9.2). About once a second, for each
    /// mission: is it available (availability.requires, hours, max_kings_men, not passed or
    /// repeatable after its cooldown, and the right hero)? Then it shows or hides the giver's
    /// blip and listens for the mission's trigger:
    ///
    /// - enter_blip / enter_area: the player is within radius_m (default 3 m) of the place
    ///   (trigger.location, else the giver's location);
    /// - talk_to_npc: a TalkedTo event for trigger.npc;
    /// - message_received: a MessageReceived event from trigger.npc (or for this mission);
    /// - pick_up_item: an ItemPicked event for trigger.item;
    /// - mission_passed: trigger.mission is passed;
    /// - time_of_day: the clock is inside trigger.hours;
    /// - random_spawn: once per game hour, with spawn_chance, when the player is near the place.
    ///
    /// ask_to_start (default true): the mission is offered (MissionOffered) and starts on
    /// MissionStartAccepted (or Accept). Otherwise it starts at once.
    /// Nothing is offered while a mission runs; blips are hidden then.
    /// </summary>
    public sealed class TriggerManager : IDisposable
    {
        public float CheckIntervalSeconds = 1f;
        /// <summary>Radius for enter_blip / enter_area when the file gives none.</summary>
        public double DefaultTriggerRadiusM = 3;
        /// <summary>Radius around the place for random_spawn.</summary>
        public double RandomSpawnRadiusM = 150;

        private readonly ServiceHub _hub;
        private readonly MissionDb _db;
        private readonly MissionLog _log;
        private readonly MissionRunner _runner;
        private readonly List<IDisposable> _subs = new List<IDisposable>();
        private readonly HashSet<string> _available = new HashSet<string>(StringComparer.Ordinal);
        private readonly HashSet<string> _blips = new HashSet<string>(StringComparer.Ordinal);
        // Event triggers seen since the last check (mission ids).
        private readonly HashSet<string> _fired = new HashSet<string>(StringComparer.Ordinal);
        private readonly HashSet<string> _declined = new HashSet<string>(StringComparer.Ordinal);
        private readonly Dictionary<string, MissionCtx> _ctxCache = new Dictionary<string, MissionCtx>(StringComparer.Ordinal);
        private float _acc;
        private bool _hourPassed;

        /// <summary>The mission waiting for the player's yes, or null.</summary>
        public string Offered { get; private set; }

        /// <summary>Missions available at the last check.</summary>
        public IReadOnlyCollection<string> Available => _available;

        public TriggerManager(ServiceHub hub, MissionDb db, MissionLog log, MissionRunner runner)
        {
            _hub = hub ?? throw new ArgumentNullException(nameof(hub));
            _db = db ?? throw new ArgumentNullException(nameof(db));
            _log = log ?? runner?.Log ?? throw new ArgumentNullException(nameof(log));
            _runner = runner ?? throw new ArgumentNullException(nameof(runner));

            _subs.Add(hub.Bus.Subscribe<TalkedTo>(e => OnEvent("talk_to_npc", m => m.Trigger.Npc != null && (m.Trigger.Npc == e.NpcId || m.Trigger.Npc == e.EntityId))));
            _subs.Add(hub.Bus.Subscribe<MessageReceived>(e => OnEvent("message_received",
                m => (e.MissionId != null && e.MissionId == m.Id) || (e.MissionId == null && m.Trigger.Npc != null && m.Trigger.Npc == e.FromNpc))));
            _subs.Add(hub.Bus.Subscribe<ItemPicked>(e => OnEvent("pick_up_item", m => m.Trigger.Item != null && m.Trigger.Item == e.ItemId)));
            _subs.Add(hub.Bus.Subscribe<MissionStartAccepted>(e => Accept(e.MissionId)));
            _subs.Add(hub.Bus.Subscribe<MissionStartDeclined>(e => Decline(e.MissionId)));
            _subs.Add(hub.Bus.Subscribe<GameHourPassed>(e => _hourPassed = true));
        }

        /// <summary>Call every frame; checks once per CheckIntervalSeconds.</summary>
        public void Tick(float realDt)
        {
            _acc += realDt;
            if (_acc < CheckIntervalSeconds) return;
            _acc = 0;
            Check();
        }

        /// <summary>Checks every mission now.</summary>
        public void Check()
        {
            if (_runner.IsBusy)
            {
                HideAllBlips();
                WithdrawOffer();
                _fired.Clear();
                return;
            }

            _available.Clear();
            foreach (MissionDef m in _db.All)
            {
                if (IsAvailable(m)) _available.Add(m.Id);
            }
            UpdateBlips();

            bool hour = _hourPassed;
            _hourPassed = false;

            // Keep an offer while its trigger still holds (the player stays in the blip).
            if (Offered != null && !(_available.Contains(Offered) && TriggerHolds(_db.Get(Offered), false))) WithdrawOffer();

            foreach (MissionDef m in _db.All)
            {
                if (!_available.Contains(m.Id) || Offered == m.Id) continue;
                bool fire = _fired.Contains(m.Id) || TriggerHolds(m, hour);
                if (!fire)
                {
                    _declined.Remove(m.Id); // left the blip: may be offered again next time
                    continue;
                }
                if (_declined.Contains(m.Id) && !_fired.Contains(m.Id)) continue;
                Fire(m);
                if (_runner.IsBusy || Offered != null) break;
            }
            _fired.Clear();
        }

        /// <summary>Starts the offered mission (the player said yes).</summary>
        public bool Accept(string missionId)
        {
            if (missionId == null || Offered != missionId) return false;
            Offered = null;
            bool ok = _runner.Start(missionId);
            if (ok) HideAllBlips();
            return ok;
        }

        /// <summary>The player said no: not offered again until he leaves and comes back.</summary>
        public void Decline(string missionId)
        {
            if (missionId == null || Offered != missionId) return;
            _declined.Add(missionId);
            WithdrawOffer();
        }

        // ------------------------------------------------------------ availability

        /// <summary>True when the mission may start now (its trigger is checked separately).</summary>
        public bool IsAvailable(MissionDef m)
        {
            if (m == null) return false;
            if (_log.IsPassed(m.Id))
            {
                if (!m.Availability.Repeatable) return false;
                PassedRecord r = _log.GetPassed(m.Id);
                if (m.Availability.CooldownHours > 0 && _hub.Clock != null &&
                    _hub.Clock.AbsoluteMinute - r.LastPassMinute < m.Availability.CooldownHours * 60) return false;
            }
            string hero = _hub.World?.ActiveHeroId;
            if (m.Player.StartAs != "hero" && hero != null && hero != m.Player.StartAs) return false;
            if (m.Availability.HasHours)
            {
                if (_hub.Clock == null || !ConditionEval.InHours(_hub.Clock.HourOfDay, m.Availability.HoursFrom, m.Availability.HoursTo)) return false;
            }
            MissionCtx ctx = CtxFor(m);
            if (m.Availability.MaxKingsMen >= 0 && ctx.Progress != null &&
                ctx.Progress.KingsMenLevel(ctx.HeroId) > m.Availability.MaxKingsMen) return false;
            foreach (var c in m.Availability.Requires)
            {
                if (!_runner.Conditions.Eval(c, ctx)) return false;
            }
            return true;
        }

        // A ctx without a running mission, only for availability checks.
        private MissionCtx CtxFor(MissionDef m)
        {
            if (!_ctxCache.TryGetValue(m.Id, out MissionCtx ctx))
            {
                ctx = new MissionCtx(m, _hub, _log) { Conditions = _runner.Conditions, Actions = _runner.Actions, Logger = _runner.Logger };
                _ctxCache[m.Id] = ctx;
            }
            return ctx;
        }

        // ------------------------------------------------------------ triggers

        private bool TriggerHolds(MissionDef m, bool hourPassed)
        {
            if (m == null) return false;
            TriggerDef t = m.Trigger;
            switch (t.Type)
            {
                case "enter_blip":
                case "enter_area":
                    return PlayerNear(m, t.Location ?? m.Giver.Location, t.RadiusM > 0 ? t.RadiusM : DefaultTriggerRadiusM);
                case "mission_passed":
                    return _log.IsPassed(t.Mission);
                case "time_of_day":
                    return _hub.Clock != null && (!t.HasHours || ConditionEval.InHours(_hub.Clock.HourOfDay, t.HoursFrom, t.HoursTo));
                case "random_spawn":
                    if (!hourPassed || _hub.Random == null) return false;
                    if (!PlayerNear(m, t.Location ?? m.Giver.Location, t.RadiusM > 0 ? t.RadiusM : RandomSpawnRadiusM)) return false;
                    return _hub.Random.Chance(t.SpawnChance);
                default:
                    // talk_to_npc, message_received, pick_up_item come as events (_fired).
                    return false;
            }
        }

        private bool PlayerNear(MissionDef m, string location, double radius)
        {
            return location != null && CtxFor(m).TryPlayerDistanceTo(location, out double d) && d <= radius;
        }

        private void OnEvent(string triggerType, Func<MissionDef, bool> matches)
        {
            if (_runner.IsBusy) return;
            foreach (MissionDef m in _db.All)
            {
                if (m.Trigger.Type != triggerType || !matches(m)) continue;
                // Only an available mission reacts; check now, the event is gone by the next check.
                if (!IsAvailable(m)) continue;
                _fired.Add(m.Id);
            }
        }

        private void Fire(MissionDef m)
        {
            if (m.Trigger.AskToStart)
            {
                Offered = m.Id;
                _hub.Bus.Publish(new MissionOffered { MissionId = m.Id, Title = MissionText.Get(m.Title, CtxFor(m).TextLookup) });
            }
            else
            {
                if (_runner.Start(m.Id)) HideAllBlips();
            }
        }

        private void WithdrawOffer()
        {
            if (Offered == null) return;
            string id = Offered;
            Offered = null;
            _hub.Bus.Publish(new MissionOfferWithdrawn { MissionId = id });
        }

        // ------------------------------------------------------------ blips

        private void UpdateBlips()
        {
            IHud hud = _hub.Hud;
            if (hud == null) return;
            foreach (MissionDef m in _db.All)
            {
                string id = "mission:" + m.Id;
                bool want = _available.Contains(m.Id) && m.Giver.Location != null;
                if (want && !_blips.Contains(id))
                {
                    if (CtxFor(m).TryResolveLocation(m.Giver.Location, out WorldPos p))
                    {
                        hud.SetBlip(id, p, "mission_" + (m.Giver.BlipIcon ?? "story"), 0f);
                        _blips.Add(id);
                    }
                }
                else if (!want && _blips.Remove(id)) hud.ClearBlip(id);
            }
        }

        private void HideAllBlips()
        {
            IHud hud = _hub.Hud;
            if (hud != null) foreach (string id in _blips) hud.ClearBlip(id);
            _blips.Clear();
        }

        public void Dispose()
        {
            foreach (IDisposable s in _subs) s.Dispose();
            _subs.Clear();
        }
    }
}
