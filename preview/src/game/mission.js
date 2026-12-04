// Mission runner for the browser preview: a JavaScript port of the engine-neutral C# mission core
// (unity/Assets/Rathayuga/Code/Runtime/Missions: MissionRunner, MissionCtx, ConditionEval, ActionExec,
// ObjectiveTracker, Objectives/*, SubtitleDialoguePlayer, TriggerManager).  It reads the real mission
// files (game/missions/*.json) and keeps the same rules, so what works here works in the engine.
// It knows nothing about three.js: the page gives it services (world, npcs, inventory, hud, clock),
// like the C# ServiceHub, and talks to it with events on a small bus (the C# EventBus).
//
// Differences to the C# core are marked "PREVIEW:" in the comments.

// ---------------------------------------------------------------- event bus
export class Bus {
  constructor() { this.subs = new Map(); }
  on(type, fn) {
    if (!this.subs.has(type)) this.subs.set(type, new Set());
    this.subs.get(type).add(fn);
    return () => this.subs.get(type).delete(fn);
  }
  emit(type, evt = {}) {
    const s = this.subs.get(type); if (!s) return;
    for (const fn of [...s]) fn(evt);
  }
}

// ---------------------------------------------------------------- text
// The text for the player: the lookup's text for the key (other languages), else "en", else the key (MissionText.Get).
export function textOf(t, lookup) {
  if (t == null) return '';
  if (typeof t === 'string') return t;
  if (typeof t !== 'object') return '';
  const found = t.key && lookup ? lookup(t.key, t) : null;
  if (found) return found;
  return t.en ?? t.key ?? '';
}

// ---------------------------------------------------------------- flags (FlagValues)
export function isTruthy(v) {
  if (v === undefined || v === null) return false;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.length > 0;
  return true;
}
export function flagEquals(value, wanted) {
  if (wanted === undefined || wanted === null) wanted = true;
  if (typeof wanted === 'boolean') return isTruthy(value) === wanted;
  if (value === undefined || value === null) return false;
  if (typeof wanted === 'number' && typeof value === 'number') return Math.abs(wanted - value) < 1e-9;
  return String(value) === String(wanted);
}

// Flat distance in metres between two world places {x: km east, y: km north}.
export const flatM = (a, b) => Math.hypot((a.x - b.x) * 1000, (a.y - b.y) * 1000);

const P = (def, k) => (def.params && def.params[k] !== undefined ? def.params[k] : undefined);
const PNum = (def, k, fb) => { const v = P(def, k); return typeof v === 'number' ? v : fb; };

// ---------------------------------------------------------------- conditions (ConditionEval)
const GRADES = ['padati', 'ardharathi', 'rathi', 'atirathi', 'maharathi'];
export const CONDITIONS = {
  all: (o, c) => (o.of || []).every((x) => evalCond(x, c)),
  any: (o, c) => (o.of || []).some((x) => evalCond(x, c)),
  not: (o, c) => !(o.of || []).some((x) => evalCond(x, c)),
  flag: (o, c) => flagEquals(c.getFlag(o.flag), o.equals),
  mission_passed: (o, c) => c.log.isPassed(o.mission),
  chapter_at_least: (o, c) => c.progress.chapter >= o.value,
  objective_done: (o, c) => c.doneObjectives.has(o.objective),
  stage_reached: (o, c) => c.stagesReached.has(o.stage),
  approach_is: (o, c) => { const a = c.approach ?? c.getFlag('approach'); return a != null && a === o.approach; },   // ApproachChosen, or the flag 'approach' (schema)
  fails_at_least: (o, c) => c.log.failsAt(c.def.id, c.checkpointStage ?? c.stageId) >= o.value,
  dharma_at_least: (o, c) => c.progress.dharma >= o.value,
  dharma_at_most: (o, c) => c.progress.dharma <= o.value,
  standing_at_least: (o, c) => (c.progress.standing[o.org] || 0) >= o.value,
  skill_at_least: (o, c) => (c.progress.skill[o.skill] || 0) >= o.value,
  level_at_least: (o, c) => c.progress.level >= o.value,
  grade_at_least: (o, c) => GRADES.indexOf(c.progress.grade) >= GRADES.indexOf(o.grade),
  kings_men_at_least: (o, c) => c.progress.kingsMen >= o.value,
  nishka_at_least: (o, c) => c.hub.inventory.nishka() >= o.value,
  has_item: (o, c) => c.hub.inventory.count(o.item) >= Math.max(1, o.value ?? 1),
  timer_expired: (o, c) => c.timerExpired(o.timer),
  counter_at_least: (o, c) => c.getCounter(o.counter) >= o.value,
  time_between: (o, c) => inHours(c.hub.clock.hour, o.from, o.to),
  player_dead: (o, c) => c.playerDead,
  npc_dead: (o, c) => c.hub.npcs.isDead(c.entityIdOf(o.npc)),
  npc_hurt_by_player: (o, c) => c.hub.npcs.wasHurtByPlayer(c.entityIdOf(o.npc)),
  entity_destroyed: (o, c) => c.isGoneOrDead(o.entity),
  distance_greater: (o, c) => { const d = condDistance(o, c); return d !== null && d > o.meters; },
  distance_less: (o, c) => { const d = condDistance(o, c); return d !== null && d < o.meters; },
  player_in_area: (o, c) => { const d = c.playerDistanceTo(o.location); return d !== null && d <= (o.meters ?? 25); },
};
export function inHours(h, from, to) { return from <= to ? h >= from && h < to : h >= from || h < to; }
function condDistance(o, c) {
  const from = o.entity ? c.positionOf(o.entity) : c.playerPosition();
  const to = c.positionOf(o.npc ?? o.location);
  return from && to ? flatM(from, to) : null;
}
export function evalCond(cond, ctx) {
  if (!cond) return true;
  const fn = CONDITIONS[cond.type];
  if (!fn) { ctx.warnOnce(`unknown condition type '${cond.type}'`); return false; }
  return fn(cond, ctx);
}

// ---------------------------------------------------------------- mission log (passed, fails, unlocks)
export class MissionLog {
  constructor() { this.passed = new Map(); this.fails = new Map(); this.unlocks = new Set(); }
  isPassed(id) { return this.passed.has(id); }
  failsAt(id, stage) { return this.fails.get(id + ':' + stage) || 0; }
  addFail(id, stage) { const k = id + ':' + stage; const n = (this.fails.get(k) || 0) + 1; this.fails.set(k, n); return n; }
  markPassed(id, rec) { this.passed.set(id, rec); }
  unlock(u) { this.unlocks.add(u); }
}

// ---------------------------------------------------------------- mission state (MissionCtx)
export class MissionCtx {
  constructor(def, hub, log, runner) {
    this.def = def; this.hub = hub; this.log = log; this.runner = runner;
    this.stageId = null; this.checkpointStage = null;
    this.stagesReached = new Set(); this.doneObjectives = new Set();
    this.timers = new Map(); this.counters = new Map();
    this.finishedConversations = new Set(); this.choices = new Map();
    this.approach = null; this.playerDead = false; this.destroyed = new Set();
    this.elapsed = 0; this.cleanup = []; this.blips = new Set();
    this.flagOriginals = new Map(); this.journal = []; this.warned = new Set();
    this.locCache = new Map();
    this.crew = new Map(); this.playerVehicle = runner && runner.vehicle ? runner.vehicle : null;
  }
  get stage() { return this.def.stages.find((s) => s.id === this.stageId) || null; }
  get progress() { return this.hub.progress; }
  get heroId() { return this.hub.world.heroId; }
  info(m) { this.hub.log && this.hub.log(`[mission ${this.def.id}] ${m}`); }
  warnOnce(m) { if (!this.warned.has(m)) { this.warned.add(m); this.info(m); } }
  text(t) { return textOf(t, this.hub.lookup); }
  eval(c) { return evalCond(c, this); }
  conversation(id) { return (this.def.dialogue || []).find((d) => d.id === id) || null; }

  getFlag(f) { return this.hub.flags.get(f); }
  setFlag(f, v) {
    if (!f) return;
    if (!this.flagOriginals.has(f)) this.flagOriginals.set(f, this.hub.flags.get(f));
    this.hub.flags.set(f, v);
  }
  getCounter(n) { return this.counters.get(n) || 0; }
  addCounter(n, a) { if (n) this.counters.set(n, this.getCounter(n) + a); }
  startTimer(n, s) { if (n) this.timers.set(n, { seconds: s, left: s, running: true }); }
  stopTimer(n) { const t = this.timers.get(n); if (t) t.running = false; }
  timerExpired(n) { const t = this.timers.get(n); return !!t && t.left <= 0; }
  tickTimers(dt) { for (const t of this.timers.values()) { if (!t.running) continue; t.left -= dt; if (t.left <= 0) { t.left = 0; t.running = false; } } }

  // hero numbers are journaled so Retry can undo them
  addNumber(kind, key, amount) {
    const p = this.progress; if (!amount) return;
    if (kind === 'xp') p.xp += amount; else if (kind === 'dharma') p.dharma += amount;
    else if (kind === 'standing') p.standing[key] = (p.standing[key] || 0) + amount;
    else if (kind === 'skill') p.skill[key] = (p.skill[key] || 0) + amount;
    else if (kind === 'kings_men') p.kingsMen = amount;
    this.journal.push({ kind, key, amount });
  }
  undoJournal(mark) {
    const p = this.progress;
    while (this.journal.length > mark) {
      const j = this.journal.pop();
      if (j.kind === 'xp') p.xp -= j.amount; else if (j.kind === 'dharma') p.dharma -= j.amount;
      else if (j.kind === 'standing') p.standing[j.key] -= j.amount; else if (j.kind === 'skill') p.skill[j.key] -= j.amount;
    }
  }

  // entities: mission-local id ("drona"), roster id ("npc_drona"), group ("princes" = every spawned model "prince")
  findSpawned(id) { return this.cleanup.find((e) => e.localId === id) || this.cleanup.find((e) => e.npcId === id) || null; }
  entityIdOf(id) { if (id == null) return null; const e = this.findSpawned(id); return e ? e.entityId : id; }
  entitiesFor(id) {
    const one = this.findSpawned(id); if (one) return [one];
    return this.cleanup.filter((e) => inGroup(e, id));
  }
  matches(target, entityId, npcId, tag) {
    if (target == null) return true;
    if (tag != null && tag === target) return true;
    if (npcId != null && npcId === target) return true;
    if (entityId != null && entityId === target) return true;
    const e = this.cleanup.find((x) => x.entityId === entityId);
    return !!e && (e.localId === target || e.npcId === target || e.model === target || inGroup(e, target));
  }
  resolveLocation(id) {
    if (!id) return null;
    if (this.locCache.has(id)) return this.locCache.get(id);
    const p = this.hub.world.resolveLocation(id);
    if (!p) { this.warnOnce('unknown location ' + id); return null; }
    this.locCache.set(id, p); return p;
  }
  positionOf(id) {
    if (!id) return null;
    if (id.startsWith('loc_')) return this.resolveLocation(id);
    const ent = this.entityIdOf(id);
    return this.hub.npcs.position(ent) || this.hub.world.position(ent);
  }
  playerPosition() { return this.hub.world.playerPosition(); }
  playerDistanceTo(id) { const p = this.positionOf(id); return p ? flatM(this.playerPosition(), p) : null; }
  isGoneOrDead(id) {
    const ent = this.entityIdOf(id); if (!ent) return false;
    if (this.destroyed.has(ent) || this.hub.npcs.isDead(ent)) return true;
    const e = this.findSpawned(id);
    return e ? !(this.hub.npcs.exists(e.entityId) || this.hub.world.position(e.entityId)) : false;
  }

  // checkpoints (TakeCheckpoint / RestoreCheckpoint)
  itemsUsed() {
    if (!this._items) { const s = new Set(); JSON.stringify(this.def, (k, v) => { if (typeof v === 'string' && v.startsWith('item_')) s.add(v); return v; }); this._items = [...s]; }
    return this._items;
  }
  takeCheckpoint(stageId) {
    const inv = this.hub.inventory;
    return {
      stageId, journalMark: this.journal.length, approach: this.approach, crew: new Map(this.crew),
      timers: new Map([...this.timers].map(([k, t]) => [k, { ...t }])),
      counters: new Map(this.counters),
      flags: new Map([...this.flagOriginals.keys()].map((f) => [f, this.hub.flags.get(f)])),
      done: new Set(this.doneObjectives), reached: new Set(this.stagesReached),
      heard: new Set(this.finishedConversations), choices: new Map(this.choices),
      items: new Map(this.itemsUsed().map((i) => [i, inv.count(i)])), nishka: inv.nishka(),
      entities: this.cleanup.map((e) => ({ localId: e.localId, kind: e.kind, npcId: e.npcId, model: e.model, spawnAction: e.spawnAction, lastTaskAction: e.lastTaskAction })),
    };
  }
  restoreCheckpoint(cp) {
    this.timers = new Map([...cp.timers].map(([k, t]) => [k, { ...t }]));
    this.counters = new Map(cp.counters);
    for (const [f, orig] of this.flagOriginals) this.hub.flags.set(f, cp.flags.has(f) ? cp.flags.get(f) : orig);
    this.approach = cp.approach; this.crew = new Map(cp.crew || []);
    this.doneObjectives = new Set(cp.done); this.stagesReached = new Set(cp.reached);
    this.finishedConversations = new Set(cp.heard); this.choices = new Map(cp.choices);
    const inv = this.hub.inventory;
    for (const [item, n] of cp.items) { const now = inv.count(item); if (now > n) inv.take(item, now - n); else if (now < n) inv.give(item, n - now); }
    const money = inv.nishka(); if (Math.abs(money - cp.nishka) > 1e-9) inv.addNishka(cp.nishka - money);
    this.undoJournal(cp.journalMark);
    this.playerDead = false; this.destroyed.clear();
  }
}
function inGroup(e, group) {
  if (e.model && e.model + 's' === group) return true;
  return !!(e.localId && e.localId.startsWith(group + '_'));
}

// ---------------------------------------------------------------- actions (ActionExec)
const DONE = { done: true, blocking: false };
export const ACTIONS = {
  spawn_npc: (a, c) => { spawn(a, c); return DONE; },
  spawn_prop: (a, c) => { spawn(a, c); return DONE; },
  despawn: (a, c) => {
    const list = c.entitiesFor(a.id);
    if (!list.length) { if (!c.hub.world.despawn(a.id)) c.info('despawn: nothing called ' + a.id); return DONE; }
    for (const e of list) { despawnEntity(e, c.hub); c.cleanup.splice(c.cleanup.indexOf(e), 1); }
    return DONE;
  },
  set_npc_task: (a, c) => {
    const args = { ...a };
    if (a.location) { const p = c.resolveLocation(a.location); if (p) { args.x_km = p.x; args.y_km = p.y; } }
    const list = c.entitiesFor(a.id);
    if (!list.length) { c.hub.npcs.setTask(a.id, a.task, args); return DONE; }
    for (const e of list) { c.hub.npcs.setTask(e.entityId, a.task, args); e.lastTaskAction = a; }
    return DONE;
  },
  set_flag: (a, c) => { c.setFlag(a.flag, a.value ?? true); return DONE; },
  add_counter: (a, c) => { c.addCounter(a.counter, a.amount ?? 1); return DONE; },
  start_timer: (a, c) => { c.startTimer(a.timer, a.seconds ?? 0); return DONE; },
  stop_timer: (a, c) => { c.stopTimer(a.timer); return DONE; },
  give_item: (a, c) => { c.hub.inventory.give(a.item, Math.max(1, a.amount ?? 1)); return DONE; },
  take_item: (a, c) => {
    // take what is there (the player may have lost some): never fail a stage end on this
    const have = c.hub.inventory.count(a.item); if (have > 0) c.hub.inventory.take(a.item, Math.min(have, Math.max(1, a.amount ?? 1)));
    return DONE;
  },
  add_nishka: (a, c) => { c.hub.inventory.addNishka(a.amount ?? 0); return DONE; },
  add_cattle: (a, c) => { c.addNumber('cattle', null, a.amount ?? 0); return DONE; },
  add_dharma: (a, c) => { c.addNumber('dharma', null, a.amount ?? 0); return DONE; },
  add_standing: (a, c) => { c.addNumber('standing', a.org, a.amount ?? 0); return DONE; },
  add_skill_xp: (a, c) => { c.addNumber('skill', a.skill, a.amount ?? 0); return DONE; },
  add_xp: (a, c) => { c.addNumber('xp', null, a.amount ?? 0); return DONE; },
  set_kings_men: (a, c) => { c.addNumber('kings_men', null, a.amount ?? 0); return DONE; },
  play_cutscene: (a, c) => playConversation(a, c),
  play_dialogue: (a, c) => playConversation(a, c),
  show_hint: (a, c) => { c.hub.hud.showHint(c.text(a.text), 6); return DONE; },
  fade_out: (a, c) => c.hub.fade ? c.hub.fade(true, a.seconds ?? 0.5) : DONE,
  fade_in: (a, c) => c.hub.fade ? c.hub.fade(false, a.seconds ?? 0.5) : DONE,
  set_blip: (a, c) => {
    let pos = c.positionOf(a.id);
    if (!pos) { const o = (c.stage?.objectives || []).find((x) => x.target === a.id && x.location); if (o) pos = c.resolveLocation(o.location); }
    if (!pos) { c.info('set_blip: no place known for ' + a.id); return DONE; }
    const id = 'act:' + a.id;
    c.hub.hud.setBlip(id, { pos, follow: a.id.startsWith('loc_') ? null : a.id, kind: a.id.startsWith('loc_') ? 'area' : 'npc', radius: 0 });
    c.blips.add(id); return DONE;
  },
  remove_blip: (a, c) => { const id = 'act:' + a.id; c.hub.hud.clearBlip(id); c.blips.delete(id); return DONE; },
  send_message: (a, c) => { c.hub.bus.emit('MessageSent', { from: a.npc ?? c.def.giver?.npc, text: c.text(a.text) }); return DONE; },
  set_time: (a, c) => { c.hub.clock.setHour(a.hour ?? 0); return DONE; },
  set_weather: (a, c) => { c.warnOnce('set_weather: the preview has one weather'); return DONE; },
  open_area: (a, c) => { unlock('area:' + a.id, c); return DONE; },
  lock_area: (a, c) => { c.warnOnce('lock_area: not yet'); return DONE; },
  unlock_mission: (a, c) => { unlock('mission:' + a.mission, c); return DONE; },
};
export function runAction(a, c) {
  const fn = a && ACTIONS[a.do];
  if (!fn) { c.warnOnce(`unknown action '${a && a.do}'`); return DONE; }
  return fn(a, c) || DONE;
}
export function spawn(a, c) {
  let pos = a.location ? c.resolveLocation(a.location) : null;
  if (!pos) pos = c.playerPosition();
  const isNpc = a.do === 'spawn_npc';
  const entityId = isNpc
    ? c.hub.npcs.spawn({ npcId: a.npc, model: a.model, position: pos, localId: a.id, location: a.location, task: a.task })
    : c.hub.world.spawnProp(a.model, pos, { localId: a.id, location: a.location });
  if (!entityId) { c.info('spawn of ' + a.id + ' failed'); return null; }
  const e = { localId: a.id, entityId, kind: isNpc ? 'npc' : 'prop', npcId: a.npc, model: a.model, spawnAction: a, lastTaskAction: null };
  c.cleanup.push(e); return e;
}
function despawnEntity(e, hub) { if (e.kind === 'npc') hub.npcs.despawn(e.entityId); else hub.world.despawn(e.entityId); }
function playConversation(a, c) {
  const conv = c.conversation(a.conversation);
  if (!conv) { c.info('no conversation ' + a.conversation); return DONE; }
  // a conversation plays once per mission run (Retry puts back the list of heard ones)
  if (c.finishedConversations.has(conv.id)) return DONE;
  return c.runner.dialogue.play(conv, c);
}
export function unlock(u, c) {
  if (!u) return;
  c.log.unlock(u);
  const i = u.indexOf(':'); if (i > 0) c.setFlag(`unlocked.${u.slice(0, i)}.${u.slice(i + 1)}`, true);
}

// Runs a list of actions in order; a blocking handle that is not done (a fade) makes the rest wait.
class ActionQueue {
  constructor() { this.list = null; }
  get idle() { return this.list === null; }
  start(list, c) { this.list = list && list.length ? list : null; this.next = 0; this.waiting = null; this.pump(c); }
  clear() { this.list = null; this.waiting = null; }
  pump(c) {
    while (this.list) {
      if (this.waiting) { if (!this.waiting.done) return; this.waiting = null; }
      if (this.next >= this.list.length) { this.list = null; return; }
      const list = this.list; const h = runAction(list[this.next++], c);
      if (this.list !== list) return;
      if (h && h.blocking && !h.done) this.waiting = h;
    }
  }
}

// ---------------------------------------------------------------- objectives (ObjectiveTracker, Objectives/*)
class Objective {
  constructor(def, ctx) { this.def = def; this.ctx = ctx; this.state = 'active'; this.elapsed = 0; this.subs = []; this.ruleMet = false; }
  begin() {
    if (this.ctx.doneObjectives.has(this.def.id)) { this.state = 'done'; return; }
    this.onStart(); this.checkDone();
  }
  tick(dt) { if (this.state !== 'active') return; this.elapsed += dt; this.onTick(dt); this.checkDone(); }
  end() { this.subs.forEach((u) => u()); this.subs = []; }
  onStart() {} onTick() {}
  listen(type, fn) { this.subs.push(this.ctx.hub.bus.on(type, (e) => { if (this.state !== 'active') return; fn(e); this.checkDone(); })); }
  met() { this.ruleMet = true; }
  fail() { if (this.state === 'active') this.state = 'failed'; }
  checkDone() {
    if (this.state !== 'active' || !this.ruleMet) return;
    if (this.def.done_when && !this.ctx.eval(this.def.done_when)) return;
    this.state = 'done'; this.ctx.doneObjectives.add(this.def.id);
    this.ctx.hub.bus.emit('ObjectiveCompleted', { missionId: this.ctx.def.id, objectiveId: this.def.id });
  }
  get placeId() { const d = this.def; return d.location ?? (d.target && d.target.startsWith('loc_') ? d.target : null); }
  playerNear(id, r) { const d = id ? this.ctx.playerDistanceTo(id) : null; return d !== null && d <= r; }
  radius(fb) { return this.def.radius_m > 0 ? this.def.radius_m : fb; }
  count(fb = 1) { return this.def.count > 0 ? this.def.count : fb; }
  get durationS() { return this.def.time_limit_s > 0 ? this.def.time_limit_s : PNum(this.def, 'seconds', 0); }
  countInto(n, ...params) { for (const p of params) { const c = P(this.def, p); if (c) this.ctx.addCounter(c, n); } }
  setFlagParam(p, v) { const f = P(this.def, p); if (f) this.ctx.setFlag(f, v); }
  requestMinigame(game) { if (game) this.ctx.hub.bus.emit('MinigameRequested', { minigame: game, objectiveId: this.def.id, params: this.def.params || {} }); }
  isMine(r, game) { return r.objectiveId != null ? r.objectiveId === this.def.id : game != null && r.minigame === game; }
}

class GoTo extends Objective {
  onStart() { this.onTick(0); }
  onTick() { if (this.playerNear(this.placeId ?? this.def.target, this.radius(5))) this.met(); }
}
class Deliver extends Objective {
  onTick() {
    const d = this.def; const isItem = (id) => id && id.startsWith('item_');
    let place = this.placeId ?? P(d, 'deliver_to');
    if (!place && d.target && !isItem(d.target)) place = d.target;
    if (!this.playerNear(place, this.radius(4))) return;
    if (isItem(d.target) && this.ctx.hub.inventory.count(d.target) < this.count()) return;
    this.met();
  }
}
// reach_unseen: reach the place with no watcher's detect meter full (a full meter sets the stage's fail flag;
// a partly filled one sets "<first part of that flag>.half_seen").
class ReachUnseen extends Objective {
  onStart() {
    const d = this.def;
    this.seenFlag = P(d, 'seen_flag') ?? P(d, 'detect_flag') ?? stageFailFlag(this.ctx.stage);
    this.halfFlag = P(d, 'half_seen_flag') ?? (this.seenFlag ? this.seenFlag.split('.')[0] + '.half_seen' : null);
    const w = P(d, 'watchers');
    if (Array.isArray(w)) {
      this.watchers = new Set();
      for (const t of w) { for (const e of this.ctx.entitiesFor(t)) this.watchers.add(e.entityId); this.watchers.add(this.ctx.entityIdOf(t)); }
    }
    this.listen('WatcherAlert', (a) => {
      if (this.watchers && !this.watchers.has(a.watcherEntityId)) return;
      if (a.meter >= 1) { if (this.seenFlag) this.ctx.setFlag(this.seenFlag, true); this.countInto(1, 'count_spotted_in'); this.seen = true; }
      else if (a.meter > 0 && this.halfFlag) this.ctx.setFlag(this.halfFlag, true);
    });
    // PREVIEW: tell the page who watches and how fast the meter fills (the C# stealth lane owns this)
    this.ctx.hub.bus.emit('StealthStarted', { objectiveId: d.id, watchers: this.watchers ? [...this.watchers] : null, detectS: PNum(d, 'detect_meter_s', 1.5), place: this.placeId, target: d.target });
  }
  onTick() {
    if (this.seen && !this.seenFlag && P(this.def, 'count_spotted_in') == null) { this.fail(); return; }
    if (this.playerNear(this.placeId ?? this.def.target, this.radius(3))) this.met();
  }
  end() { super.end(); this.ctx.hub.bus.emit('StealthEnded', { objectiveId: this.def.id }); }
}
function stageFailFlag(stage) {
  const first = (c) => {
    if (!c) return null;
    if (c.type === 'flag') return c.equals === undefined || c.equals === true ? c.flag : null;
    if ((c.type === 'any' || c.type === 'all') && c.of) for (const x of c.of) { const f = first(x); if (f) return f; }
    return null;
  };
  for (const f of (stage && stage.fail) || []) { const x = first(f.when); if (x) return x; }
  return null;
}
class TalkTo extends Objective {
  onStart() { this.n = 0; this.listen('TalkedTo', (t) => { if (!this.ctx.matches(this.def.target, t.entityId, t.npcId, null)) return; this.n++; this.countInto(1, 'count_in'); if (this.n >= this.count()) this.met(); }); }
}
class Collect extends Objective {
  onStart() {
    this.n = 0;
    this.listen('ItemPicked', (p) => {
      const match = (p.itemId != null && p.itemId === this.def.target) || this.ctx.matches(this.def.target, p.entityId, null, p.tag);
      if (!match) return;
      const k = Math.max(1, p.count || 1); this.n += k; this.countInto(k, 'count_in');
      if (this.n >= this.count()) this.met();
    });
  }
}
// hit_targets: count hits; with a minigame the round must also be over, or every arrow must have hit.
class HitTargets extends Objective {
  onStart() {
    this.hits = 0; this.roundOver = false;
    this.requestMinigame(this.def.minigame);
    this.listen('TargetHit', (h) => {
      if (this.def.target != null && h.target != null && h.target !== this.def.target && !this.ctx.matches(this.def.target, h.entityId, null, h.target)) return;
      this.hits++; this.countInto(1, 'count_hits_in'); this.check();
    });
    this.listen('MinigameResult', (r) => { if (!this.isMine(r, this.def.minigame)) return; this.roundOver = true; this.check(); });
  }
  check() {
    if (this.hits < this.count()) return;
    const arrows = PNum(this.def, 'arrows', 0);
    if (this.def.minigame == null || this.roundOver || (arrows > 0 && this.hits >= arrows)) this.met();
  }
}
class Minigame extends Objective {
  get game() { return this.def.minigame ?? P(this.def, 'kind'); }
  onStart() {
    this.requestMinigame(this.game);
    this.listen('MinigameResult', (r) => { if (!this.isMine(r, this.game)) return; if (r.success) { this.setFlagParam('success_flag', true); this.met(); } else this.fail(); });
  }
}
// wait: done when every rule the file gives is met (with no rule: at once): the time (time_limit_s / params.seconds;
// with params.stay_in_radius_m, or stay_in_radius = true for 5 m, time only counts while the player stays near where he
// started, and leaving sets params.moved_flag), params.until_timer ran out, params.switch_to is the hero now,
// params.game_days game days passed.
class Wait extends Objective {
  onStart() { this.counted = 0; this.start = this.ctx.playerPosition(); this.startDay = this.ctx.hub.clock.day ?? 1; this.check(); }
  onTick(dt) {
    const r = this.stayRadius();
    if (r > 0 && flatM(this.ctx.playerPosition(), this.start) > r) this.setFlagParam('moved_flag', true);
    else this.counted += dt;
    this.check();
  }
  stayRadius() { let r = PNum(this.def, 'stay_in_radius_m', 0); if (r <= 0 && P(this.def, 'stay_in_radius') === true) r = 5; return r; }
  check() {
    const need = this.durationS;
    if (need > 0 && this.counted < need) return;
    const t = P(this.def, 'until_timer'); if (t && !this.ctx.timerExpired(t)) return;
    const hero = P(this.def, 'switch_to'); if (hero && this.ctx.heroId !== hero) return;
    const days = PNum(this.def, 'game_days', 0); if (days > 0 && (this.ctx.hub.clock.day ?? 1) - this.startDay < days) return;
    this.met();
  }
}
// defend: the target (an NPC or prop; a place cannot die) stays alive until the time runs out, or until
// params.until_objective / params.until (an objective id, a timer or a flag) is met. The target dying fails it.
function targetLost(o) { const t = o.def.target; return !!t && !t.startsWith('loc_') && o.ctx.isGoneOrDead(t); }
class Defend extends Objective {
  onStart() { this.check(); }
  onTick() { this.check(); }
  check() {
    if (targetLost(this)) { this.fail(); return; }
    const need = this.durationS; const c = this.ctx;
    const timeOver = need > 0 && this.elapsed >= need;
    const uo = P(this.def, 'until_objective'), u = P(this.def, 'until');
    const untilMet = (uo && c.doneObjectives.has(uo)) || (u && (c.doneObjectives.has(u) || c.timerExpired(u) || isTruthy(c.getFlag(u))));
    if (timeOver || untilMet || (need <= 0 && uo == null && u == null)) this.met();
  }
}
// survive: the time ran out and the target (if any) is alive.
class Survive extends Objective {
  onStart() { this.check(); }
  onTick() { this.check(); }
  check() { if (targetLost(this)) { this.fail(); return; } if (this.elapsed >= this.durationS) this.met(); }
}
// defeat: count (default 1) of the target (or params.group) are down or fled (NpcDown).
class Defeat extends Objective {
  onStart() {
    this.n = 0;
    this.listen('NpcDown', (d) => {
      const g = P(this.def, 'group');
      const ok = this.ctx.matches(this.def.target, d.entityId, d.npcId, d.tag) || (Array.isArray(g) && g.some((t) => this.ctx.matches(t, d.entityId, d.npcId, d.tag)));
      if (!ok) return;
      this.n++; this.countInto(1, 'count_in');
      if (d.killed) { this.countInto(1, 'kill_counter', 'count_kills_in'); this.setFlagParam('on_kill_flag', true); }
      if (this.n >= this.count()) this.met();
    });
  }
}
// follow / escort: the target reached its end point (the location within radius_m, default 8 m, or NpcArrived).
// With a distance limit (max_distance_m, leash_m, max_gap_m, keep_within_m) and the player further away than that
// for params.lost_after_s (default 10 s), params.lost_flag is set, or without that flag the objective fails.
class TargetReachesPlace extends Objective {
  onStart() {
    this.farFor = 0; this.lost = false;
    this.listen('NpcArrived', (a) => {
      if (!this.ctx.matches(this.def.target, a.entityId, null, null)) return;
      if (this.def.location && a.locationId && a.locationId !== this.def.location) return;
      this.met();
    });
  }
  onTick(dt) {
    const c = this.ctx; const d = this.def;
    // a chase (params.catch_m): caught when the player is that close. NOT in the C# runner yet (it ignores catch_m,
    // so such a follow without a place never ends there); the preview reads it so these missions can be played
    const catchM = PNum(d, 'catch_m', 0);
    if (catchM > 0) { const dist = c.playerDistanceTo(d.target); if (dist !== null && dist <= catchM) { this.met(); return; } }
    if (d.location) {
      const t = c.positionOf(d.target), goal = c.resolveLocation(d.location);
      if (t && goal && flatM(t, goal) <= this.radius(8)) { this.met(); return; }
    }
    const limit = PNum(d, 'max_distance_m', PNum(d, 'leash_m', PNum(d, 'max_gap_m', PNum(d, 'keep_within_m', 0))));
    if (limit <= 0 || this.lost) return;
    const dist = c.playerDistanceTo(d.target);
    if (dist !== null && dist > limit) this.farFor += dt; else this.farFor = 0;
    if (this.farFor < PNum(d, 'lost_after_s', 10)) return;
    this.lost = true;
    if (P(d, 'lost_flag') != null) this.setFlagParam('lost_flag', true); else this.fail();
  }
}
class Follow extends TargetReachesPlace {}
class Escort extends TargetReachesPlace {}
// drive_chariot: the player reached the place (default 10 m) while on a vehicle.
class DriveChariot extends Objective {
  onTick() { if (!this.ctx.playerVehicle) return; if (this.playerNear(this.placeId ?? this.def.target, this.radius(10))) this.met(); }
}
// race: the player crossed the finish line (RaceFinished). Place 1 sets params.win_flag, else params.lost_flag;
// params.place_flag gets the place number.
class Race extends Objective {
  onStart() {
    this.requestMinigame(this.def.minigame);
    this.listen('RaceFinished', (r) => {
      if (r.objectiveId != null && r.objectiveId !== this.def.id) return;
      if (r.place === 1) this.setFlagParam('win_flag', true); else this.setFlagParam('lost_flag', true);
      this.setFlagParam('place_flag', r.place);
      this.met();
    });
  }
}
// recite: the spoken-message minigame passed. Each wrong word (ReciteMistake) adds 1 to params.mistakes_counter
// (and count_mistakes_in); a failed round fails the objective.
class Recite extends Objective {
  get game() { return this.def.minigame ?? P(this.def, 'minigame') ?? 'recite_message'; }
  onStart() {
    this.requestMinigame(this.game);
    this.listen('ReciteMistake', (m) => { if (m.objectiveId != null && m.objectiveId !== this.def.id) return; this.countInto(1, 'mistakes_counter', 'count_mistakes_in'); });
    this.listen('MinigameResult', (r) => { if (!this.isMine(r, this.game)) return; if (r.success) this.met(); else this.fail(); });
  }
}
// watch_cutscene and choose: find the conversation (params.conversation, else the target) and start it
class ConversationObjective extends Objective {
  startConversation() {
    const c = this.ctx; const d = this.def;
    this.convId = P(d, 'conversation') ?? (c.conversation(d.target) ? d.target : null);
    if (!this.convId) return;
    if (c.finishedConversations.has(this.convId) || c.choices.has(this.convId)) { this.started = true; return; }
    if (c.runner.dialogue.isQueuedOrPlaying(this.convId)) { this.started = true; return; }
    const waitTalk = d.target && d.target !== this.convId && (d.target.startsWith('npc_') || c.findSpawned(d.target));
    if (waitTalk) { this.listen('TalkedTo', (t) => { if (!this.started && c.matches(d.target, t.entityId, t.npcId, null)) this.play(); }); return; }
    if (P(d, 'at') == null) this.play();
  }
  onTick() { if (!this.started && this.convId && P(this.def, 'at') != null && this.playerNear(P(this.def, 'at'), 5)) this.play(); }
  play() { this.started = true; runAction({ do: 'play_dialogue', conversation: this.convId }, this.ctx); }
}
class WatchCutscene extends ConversationObjective {
  onStart() {
    this.listen('DialogueFinished', (d) => { if (d.conversation === this.convId) this.met(); });
    this.startConversation();
    if (this.convId && this.ctx.finishedConversations.has(this.convId)) this.met();
  }
}
// choose: a choice was made in the objective's conversation; or, with target (or params.from) "approaches", an
// approach was chosen (ApproachChosen: ctx.approach and the flag "approach"); or with "crew", every crew role got an NPC.
class Choose extends ConversationObjective {
  get mode() { const f = P(this.def, 'from'); return f ?? (this.def.target === 'approaches' || this.def.target === 'crew' ? this.def.target : null); }
  onStart() {
    const c = this.ctx;
    if (this.mode === 'approaches') {
      const ids = (c.def.approaches || []).map((a) => a.id);
      this.listen('ApproachChosen', (a) => { if (ids.length && !ids.includes(a.approachId)) return; c.approach = a.approachId; c.setFlag('approach', a.approachId); this.met(); });
      if (c.approach != null) this.met();
      return;
    }
    if (this.mode === 'crew') {
      this.listen('CrewChosen', (e) => { c.crew.set(e.role, e.npcId); this.checkCrew(); });
      this.checkCrew();
      return;
    }
    this.listen('ChoiceMade', (e) => { if (e.conversation === this.convId) this.met(); });
    this.startConversation();
    if (this.convId && c.choices.has(this.convId)) this.met();
  }
  checkCrew() {
    const roles = (this.ctx.def.crew || []).map((r) => r.role);
    if (roles.some((r) => !this.ctx.crew.has(r))) return;
    if (roles.length || this.ctx.crew.size) this.met();
  }
}
export const OBJECTIVES = { go_to: GoTo, deliver: Deliver, reach_unseen: ReachUnseen, talk_to: TalkTo, collect: Collect, hit_targets: HitTargets,
  minigame: Minigame, wait: Wait, watch_cutscene: WatchCutscene, choose: Choose, defeat: Defeat, defend: Defend, survive: Survive,
  follow: Follow, escort: Escort, drive_chariot: DriveChariot, race: Race, recite: Recite };

class Tracker {
  constructor(runner) { this.runner = runner; this.active = []; this.hudText = null; this.blips = new Set(); }
  startStage(stage, ctx) {
    this.stop(); this.stage = stage; this.ctx = ctx;
    for (const def of stage.objectives || []) {
      const T = OBJECTIVES[def.type];
      if (!T) { ctx.info('unknown objective type ' + def.type); continue; }   // PREVIEW: types this page cannot play are skipped
      this.active.push(new T(def, ctx));
    }
    for (const o of this.active) {
      // PREVIEW: the page sets up what the engine's systems would (pickups, a race, a minigame panel, who walks where)
      if (!ctx.doneObjectives.has(o.def.id)) ctx.hub.bus.emit('ObjectiveStarted', { missionId: ctx.def.id, objectiveId: o.def.id, type: o.def.type, def: o.def });
      o.begin();
    }
    this.updateHud();
  }
  tick(dt) { for (const o of this.active) o.tick(dt); this.updateHud(); }
  get complete() {
    if (!this.stage) return false;
    const req = this.active.filter((o) => !o.def.optional);
    if (!req.length) return true;
    const done = req.filter((o) => o.state === 'done').length;
    return this.stage.complete_when === 'any' ? done > 0 : done === req.length;
  }
  get firstFailed() { return this.active.find((o) => !o.def.optional && o.state === 'failed') || null; }
  stop() {
    for (const o of this.active) { o.end(); if (this.ctx) this.ctx.hub.bus.emit('ObjectiveEnded', { objectiveId: o.def.id, type: o.def.type, state: o.state }); }
    this.active = []; this.clearBlips(); this.stage = null;
    if (this.hudText !== null) { this.ctx && this.ctx.hub.hud.setObjective(null); this.hudText = null; }
  }
  // the HUD line shows the first open objective (non-optional first); blips mark the open ones
  updateHud() {
    if (!this.ctx) return;
    let show = null;
    for (const o of this.active) { if (o.state !== 'active') continue; if (!show || (show.def.optional && !o.def.optional)) show = o; }
    const text = show ? this.ctx.text(show.def.hud) : null;
    if (text !== this.hudText) { this.hudText = text; this.ctx.hub.hud.setObjective(text, show && show.def.id); }
    for (const o of this.active) {
      const id = 'obj:' + o.def.id;
      const want = o.state === 'active' && o.def.show_blip !== false;
      const place = o.placeId;
      if (want && place && !this.blips.has(id)) {
        const p = this.ctx.resolveLocation(place);
        if (p) { this.ctx.hub.hud.setBlip(id, { pos: p, kind: 'objective', radius: o.def.radius_m || 0, location: place }); this.blips.add(id); }
      } else if (!want && this.blips.has(id)) { this.ctx.hub.hud.clearBlip(id); this.blips.delete(id); }
    }
  }
  clearBlips() { if (this.ctx) for (const id of this.blips) this.ctx.hub.hud.clearBlip(id); this.blips.clear(); }
}

// ---------------------------------------------------------------- dialogue (SubtitleDialoguePlayer)
// Each line is a subtitle for a time that grows with the number of words. One conversation at a time.
// PREVIEW additions (the C# comment allows the engine's player to add them): the player can skip to the next line
// (Enter) or skip the conversation (Space, SkipConversation event, like C#); a line of a scripted or choice
// conversation waits while its speaker is farther than max_distance_m (default 25 m) from the player.
export class DialoguePlayer {
  constructor(hub) {
    this.hub = hub; this.queue = []; this.cur = null; this.waitingChoice = false; this.lineLeft = 0; this.line = 0; this.paused = false;
    hub.bus.on('PlayerChoseOption', (e) => this.onChoice(e));
    hub.bus.on('SkipConversation', (e) => this.onSkip(e));
  }
  get current() { return this.cur ? this.cur.conv.id : null; }
  play(conv, ctx) {
    if (this.cur && this.cur.conv.id === conv.id) return this.cur.handle;
    const q = this.queue.find((e) => e.conv.id === conv.id); if (q) return q.handle;
    const entry = { conv, ctx, handle: { done: false, blocking: false } };
    this.queue.push(entry);
    if (!this.cur) this.startNext();
    return entry.handle;
  }
  isQueuedOrPlaying(id) { return (this.cur && this.cur.conv.id === id) || this.queue.some((e) => e.conv.id === id); }
  tick(dt) {
    if (!this.cur) { if (this.queue.length) this.startNext(); return; }
    if (this.waitingChoice) return;
    const far = this.speakerTooFar();
    if (far !== this.paused) { this.paused = far; this.hub.hud.dialoguePaused(far, this.cur && this.cur.conv.id); if (!far) this.showLine(true); }
    // PREVIEW: talk left behind (the speaker stayed back) gives way to the next conversation, as if it had ended
    // (never a conversation with choices: its choice would never be offered)
    if (far && this.queue.length && !(this.cur.conv.choices || []).length) { this.cur.ctx.info('conversation ' + this.cur.conv.id + ' cut: its speaker is too far'); this.finish(); return; }
    if (far) return;
    this.lineLeft -= dt;
    while (this.cur && !this.waitingChoice && this.lineLeft <= 0) {
      this.line++;
      if (this.line < this.cur.conv.lines.length) this.showLine(); else this.endLines();
    }
  }
  speakerTooFar() {
    const c = this.cur; if (!c || c.conv.kind === 'cutscene') return false;
    const line = c.conv.lines[Math.min(this.line, c.conv.lines.length - 1)]; if (!line) return false;
    const sp = line.speaker; if (!sp || sp === 'hero' || sp === 'narrator') return false;
    const d = c.ctx.playerDistanceTo(sp);
    return d !== null && d > (c.conv.max_distance_m ?? 25);
  }
  nextLine() { if (this.cur && !this.waitingChoice && !this.paused) this.lineLeft = 0; }
  stopAll() { this.queue = []; this.cur = null; this.waitingChoice = false; this.unpause(); this.hub.hud.showSubtitle(null); }
  unpause() { if (this.paused) { this.paused = false; this.hub.hud.dialoguePaused(false, null); } }
  startNext() {
    if (!this.queue.length) return;
    this.unpause();
    this.cur = this.queue.shift(); this.line = 0; this.waitingChoice = false; this.lineLeft = 0;
    this.hub.bus.emit('DialogueStarted', { conversation: this.cur.conv.id, kind: this.cur.conv.kind });
    if (!this.cur) return;
    if (!this.cur.conv.lines.length) this.endLines(); else this.showLine();
  }
  showLine(again) {
    const line = this.cur.conv.lines[this.line]; const ctx = this.cur.ctx;
    const text = ctx.text(line.text); const secs = this.lineSeconds(text);
    if (!again) { this.lineLeft += secs; if (this.lineLeft <= 0) this.lineLeft = secs; }
    const speaker = line.speaker === 'hero' ? ctx.heroId : line.speaker;
    this.hub.hud.showSubtitle(speaker, text, secs, { conversation: this.cur.conv.id, kind: this.cur.conv.kind, index: this.line, count: this.cur.conv.lines.length, mood: line.mood, textObj: line.text });
    this.hub.bus.emit('DialogueLine', { conversation: this.cur.conv.id, index: this.line, speaker: line.speaker, key: line.text && line.text.key });
  }
  lineSeconds(text) { const words = (text || '').split(/\s+/).filter(Boolean).length; return Math.max(2, Math.min(8, 1.5 + 0.3 * words)); }
  endLines() {
    const c = this.cur;
    if (c.conv.choices && c.conv.choices.length) {
      this.waitingChoice = true;
      const ids = c.conv.choices.filter((x) => !x.requires || c.ctx.eval(x.requires)).map((x) => x.id);
      this.hub.bus.emit('ChoiceOffered', { conversation: c.conv.id, choiceIds: ids, choices: c.conv.choices.filter((x) => ids.includes(x.id)) });
      return;
    }
    this.finish();
  }
  finish() {
    const done = this.cur; this.cur = null; this.waitingChoice = false; this.lineLeft = 0; this.unpause();
    this.hub.hud.showSubtitle(null);
    done.ctx.finishedConversations.add(done.conv.id); done.handle.done = true;
    this.hub.bus.emit('DialogueFinished', { conversation: done.conv.id });
    if (!this.cur && this.queue.length) this.startNext();
  }
  onChoice(evt) {
    const c = this.cur; if (!c || c.conv.id !== evt.conversation) return;
    const choice = (c.conv.choices || []).find((x) => x.id === evt.choiceId);
    if (!choice) { c.ctx.info('no choice ' + evt.choiceId); return; }
    if (choice.requires && !c.ctx.eval(choice.requires)) return;
    for (const a of choice.effects || []) runAction(a, c.ctx);
    c.ctx.choices.set(c.conv.id, choice.id);
    if (choice.then) { const next = c.ctx.conversation(choice.then); if (next && !this.isQueuedOrPlaying(next.id)) this.queue.unshift({ conv: next, ctx: c.ctx, handle: { done: false } }); }
    this.hub.bus.emit('ChoiceMade', { conversation: c.conv.id, choiceId: choice.id });
    if (this.cur === c) this.finish();
  }
  onSkip(evt) {
    if (!this.cur || this.waitingChoice) return;
    if (evt.conversation && evt.conversation !== this.cur.conv.id) return;
    this.line = this.cur.conv.lines.length; this.endLines();
  }
}

// ---------------------------------------------------------------- the runner (MissionRunner)
export class MissionRunner {
  constructor(hub, missions) {
    this.hub = hub; this.missions = missions; this.log = hub.missionLog || new MissionLog();
    this.state = 'idle'; this.ctx = null; this.lastCtx = null; this.lastResult = null; this.canSkip = false;
    this.queue = new ActionQueue(); this.tracker = new Tracker(this); this.dialogue = new DialoguePlayer(hub);
    this.warnLeft = new Map(); this.hudTimers = new Set();
    hub.bus.on('PlayerDied', () => { if (this.ctx) this.ctx.playerDead = true; });
    hub.bus.on('EntityDestroyed', (e) => { if (this.ctx && e.entityId) this.ctx.destroyed.add(e.entityId); });
    hub.bus.on('PlayerVehicleChanged', (e) => { this.vehicle = e.vehicle || null; if (this.ctx) this.ctx.playerVehicle = this.vehicle; });
  }
  get busy() { return this.state !== 'idle'; }
  start(id) {
    if (this.state !== 'idle') return false;
    const def = this.missions[id]; if (!def) return false;
    this.ctx = new MissionCtx(def, this.hub, this.log, this);
    this.state = 'starting'; this.lastResult = null; this.cp = null;
    this.hub.bus.emit('MissionStarted', { missionId: def.id });
    for (const item of def.player?.loadout || []) if (this.hub.inventory.count(item) === 0) this.hub.inventory.give(item, 1);
    this.startCp = this.ctx.takeCheckpoint(def.start_stage);
    this.enterStage(def.start_stage);
    return true;
  }
  enterStage(stageId) {
    const ctx = this.ctx; const stage = ctx.def.stages.find((s) => s.id === stageId);
    if (!stage) { this.failMission('bad_stage', 'Mission error: no stage ' + stageId, false); return; }
    this.state = 'stage'; ctx.stageId = stageId; ctx.stagesReached.add(stageId);
    this.warnLeft.clear(); this.hideHudTimers();
    if (stage.checkpoint || ctx.checkpointStage == null) {
      ctx.checkpointStage = stageId;            // the first stage is always a retry point
      if (stage.checkpoint) this.cp = ctx.takeCheckpoint(stageId);
    }
    this.hub.bus.emit('StageStarted', { missionId: ctx.def.id, stageId, checkpoint: !!stage.checkpoint });
    this.phase = 'entering';
    this.queue.start(stage.on_enter, ctx);
    if (this.ctx === ctx && this.state === 'stage' && this.phase === 'entering' && this.queue.idle) this.beginObjectives();
    if (this.ctx === ctx && this.state === 'stage') this.updateHudTimers();
  }
  beginObjectives() { this.phase = 'running'; this.tracker.startStage(this.ctx.stage, this.ctx); }
  tick(dt) {
    if (this.state !== 'stage' || !this.ctx) { if (this.state === 'idle') this.dialogue.tick(dt); return; }
    const ctx = this.ctx;
    ctx.elapsed += dt; ctx.tickTimers(dt); this.dialogue.tick(dt);
    if (this.state !== 'stage' || this.ctx !== ctx) return;
    this.queue.pump(ctx);
    if (this.phase === 'entering' && this.queue.idle) this.beginObjectives();
    if (this.phase === 'running') this.tracker.tick(dt);
    this.updateHudTimers();
    if (this.phase !== 'exiting' && this.checkFails(dt)) return;
    if (this.phase === 'running') {
      const f = this.tracker.firstFailed;
      if (f) { this.failMission('objective_' + f.def.id, 'You failed: ' + ctx.text(f.def.hud), false); return; }
      if (this.tracker.complete) this.beginExit();
    }
    if (this.phase === 'exiting' && this.queue.idle && this.state === 'stage' && this.ctx === ctx) this.goNext();
  }
  beginExit() { this.phase = 'exiting'; this.tracker.stop(); this.queue.start(this.ctx.stage.on_exit, this.ctx); }
  goNext() {
    // next: a stage id, or (like the C# parser) a list of branches {if, goto}; else the stage's branches
    const stage = this.ctx.stage; let target = typeof stage.next === 'string' ? stage.next : null;
    const branches = Array.isArray(stage.next) ? stage.next : stage.branches || [];
    if (target == null) for (const b of branches) if (!b.if || this.ctx.eval(b.if)) { target = b.goto; break; }
    if (target == null) { this.failMission('no_branch', 'Mission error: no branch of stage ' + stage.id + ' fits', false); return; }
    if (target === 'pass') this.pass(); else if (target === 'fail') this.failMission('stage_' + stage.id, 'You failed.', false); else this.enterStage(target);
  }
  checkFails(dt) {
    const ctx = this.ctx;
    if (this.checkFailList(ctx.def.global_fail || [], 'g:', true, dt)) return true;
    return !!ctx.stage && this.checkFailList(ctx.stage.fail || [], 's:', false, dt);
  }
  checkFailList(list, prefix, global, dt) {
    for (const f of list) {
      const key = prefix + f.id;
      if (!this.ctx.eval(f.when)) { if (this.warnLeft.has(key)) this.hub.hud.showWarning(null); this.warnLeft.delete(key); continue; }
      if (!f.warn_first) { this.failMission(f.id, this.ctx.text(f.reason), global); return true; }
      if (!this.warnLeft.has(key)) { this.warnLeft.set(key, f.warn_seconds ?? 0); this.hub.hud.showWarning(this.ctx.text(f.warn_first), f.warn_seconds ?? 0); continue; }
      const left = this.warnLeft.get(key) - dt;
      if (left <= 0) { this.failMission(f.id, this.ctx.text(f.reason), global); return true; }
      this.warnLeft.set(key, left); this.hub.hud.showWarning(this.ctx.text(f.warn_first), left);
    }
    return false;
  }
  warnSecondsLeft(id) { return this.warnLeft.get('g:' + id) ?? this.warnLeft.get('s:' + id) ?? -1; }
  failMission(failId, reason, global) {
    const ctx = this.ctx;
    this.state = 'failed'; this.tracker.stop(); this.dialogue.stopAll(); this.queue.clear(); this.warnLeft.clear(); this.hideHudTimers();
    this.hub.hud.showWarning(null);
    const cpStage = ctx.checkpointStage ?? ctx.def.start_stage;
    const fails = this.log.addFail(ctx.def.id, cpStage);
    const need = ctx.def.retry?.skip_after_fails ?? 0; const st = ctx.stage;
    this.canSkip = need > 0 && fails >= need && !global && !!st && st.next !== 'fail' &&
      !(st.objectives || []).some((o) => o.type === 'choose' && (o.params?.cannot_skip || o.params?.great_choice));
    this.lastResult = { missionId: ctx.def.id, passed: false, failId, failReason: reason, stage: ctx.stageId, checkpoint: cpStage };
    this.hub.bus.emit('MissionFailed', { missionId: ctx.def.id, failId, reason, canSkip: this.canSkip, checkpoint: cpStage });
  }
  retry() {
    if (this.state !== 'failed' || !this.ctx) return false;
    const cp = this.ctx.def.retry?.from === 'start' ? this.startCp : (this.cp || this.startCp);
    this.restoreTo(cp);
    this.hub.bus.emit('MissionRetry', { missionId: this.ctx.def.id, stageId: cp.stageId });
    this.enterStage(cp.stageId);
    return true;
  }
  skip() {
    if (this.state !== 'failed' || !this.canSkip || !this.ctx) return false;
    for (const o of this.ctx.stage.objectives || []) this.ctx.doneObjectives.add(o.id);
    this.state = 'stage'; this.canSkip = false; this.warnLeft.clear();
    this.beginExit(); if (this.queue.idle) this.goNext();
    return true;
  }
  quit() { if (!this.ctx || (this.state !== 'failed' && this.state !== 'stage')) return false; this.endMission(false); return true; }
  restoreTo(cp) {
    const ctx = this.ctx;
    this.tracker.stop(); this.dialogue.stopAll(); this.queue.clear(); this.warnLeft.clear(); this.hideHudTimers(); this.clearBlips(ctx);
    for (const e of ctx.cleanup) despawnEntity(e, this.hub);
    ctx.cleanup = [];
    ctx.restoreCheckpoint(cp); ctx.checkpointStage = cp.stageId;
    // spawn what was there at the checkpoint, fresh, and give each its last task again
    for (const e of cp.entities) spawn(e.spawnAction, ctx);
    const done = new Set();
    for (const e of cp.entities) if (e.lastTaskAction && !done.has(e.lastTaskAction)) { done.add(e.lastTaskAction); runAction(e.lastTaskAction, ctx); }
  }
  pass() {
    const ctx = this.ctx; const def = ctx.def;
    this.state = 'passed';
    const result = { missionId: def.id, passed: true, medals: [], outcome: null, seconds: Math.round(ctx.elapsed) };
    for (const m of def.medals || []) if (m.check && ctx.eval(m.check)) result.medals.push(m.id);
    const outcome = (def.outcomes || []).find((o) => !o.when || ctx.eval(o.when)) || null;
    result.outcome = outcome ? outcome.id : null;
    this.applyRewards(def.rewards, ctx);
    if (outcome) { this.applyRewards(outcome.rewards, ctx); for (const a of outcome.actions || []) runAction(a, ctx); }
    this.log.markPassed(def.id, { hero: ctx.heroId, medals: result.medals, outcome: result.outcome, seconds: result.seconds });
    this.lastResult = result;
    this.hub.bus.emit('MissionPassed', { missionId: def.id, outcome: result.outcome, medals: result.medals, result });
    this.endMission(true);
  }
  applyRewards(r, ctx) {
    if (!r) return;
    const nishka = (r.nishka || 0) + (r.krishnala || 0) / 100; if (nishka) this.hub.inventory.addNishka(nishka);
    if (r.xp) ctx.addNumber('xp', null, r.xp);
    if (r.dharma) ctx.addNumber('dharma', null, r.dharma);
    for (const [k, v] of Object.entries(r.standing || {})) ctx.addNumber('standing', k, v);
    for (const [k, v] of Object.entries(r.skill_xp || {})) ctx.addNumber('skill', k, v);
    for (const i of r.items || []) this.hub.inventory.give(i, 1);
    for (const u of r.unlocks || []) unlock(u, ctx);
    for (const [k, v] of Object.entries(r.flags || {})) ctx.setFlag(k, v);
  }
  endMission(passed) {
    const ctx = this.ctx;
    this.state = 'cleanup'; this.tracker.stop();
    if (!passed) this.dialogue.stopAll();
    this.queue.clear(); this.warnLeft.clear(); this.hideHudTimers(); this.clearBlips(ctx);
    this.hub.hud.setObjective(null); this.hub.hud.showWarning(null);
    const keep = passed ? (ctx.def.cleanup?.despawn_mission_entities === false ? null : new Set(ctx.def.cleanup?.keep || [])) : new Set();
    for (const e of ctx.cleanup) if (!keep || !keep.has(e.localId)) { if (keep) despawnEntity(e, this.hub); }
    if (!passed && this.startCp) ctx.restoreCheckpoint(this.startCp);
    if (passed && ctx.def.player && !ctx.def.player.keep_loadout_after) for (const i of ctx.def.player.loadout || []) this.hub.inventory.take(i, 1);
    if (!passed && !this.lastResult) this.lastResult = { missionId: ctx.def.id, passed: false, failId: 'quit' };
    this.lastCtx = ctx; this.ctx = null; this.cp = null; this.startCp = null; this.canSkip = false;
    this.state = 'idle';
    this.hub.bus.emit('MissionEnded', { missionId: ctx.def.id, passed });
  }
  clearBlips(ctx) { for (const id of ctx.blips) this.hub.hud.clearBlip(id); ctx.blips.clear(); }
  // the HUD shows a count-down for a running timer only when running out of it fails the mission
  updateHudTimers() {
    for (const [name, t] of this.ctx.timers) {
      if (t.running && this.isFailTimer(name)) { this.hub.hud.showTimer(name, this.tracker.hudText || '', t.left); this.hudTimers.add(name); }
      else if (this.hudTimers.delete(name)) this.hub.hud.hideTimer(name);
    }
  }
  isFailTimer(name) {
    const uses = (c) => !!c && ((c.type === 'timer_expired' && c.timer === name) || (c.of || []).some(uses));
    return (this.ctx.def.global_fail || []).some((f) => uses(f.when)) || (this.ctx.stage?.fail || []).some((f) => uses(f.when));
  }
  hideHudTimers() { for (const n of this.hudTimers) this.hub.hud.hideTimer(n); this.hudTimers.clear(); }
}

// ---------------------------------------------------------------- triggers (TriggerManager, the parts the preview needs)
// About once a second: which missions are available (requires, hours, max_kings_men, not passed)? Shows the
// giver's blip and offers the mission when the player enters the blip (enter_blip / enter_area, radius default 3 m).
export class TriggerManager {
  constructor(hub, runner, missions) { this.hub = hub; this.runner = runner; this.missions = missions; this.acc = 1; this.available = new Set(); this.offered = null; this.declined = new Set(); }
  ctxFor(def) { return (this._ctx ||= {})[def.id] ||= new MissionCtx(def, this.hub, this.runner.log, this.runner); }
  isAvailable(def) {
    const a = def.availability || {}; const c = this.ctxFor(def);
    if (this.runner.log.isPassed(def.id) && !a.repeatable) return false;
    if ((a.requires || []).some((r) => !evalCond(r, c))) return false;
    if (a.hours && !inHours(this.hub.clock.hour, a.hours.from, a.hours.to)) return false;
    if (a.max_kings_men != null && this.hub.progress.kingsMen > a.max_kings_men) return false;
    return true;
  }
  place(def) { return def.trigger?.location ?? def.giver?.location; }
  tick(dt) {
    if (this.runner.busy) { this.hideAll(); this.offered = null; return; }
    this.acc += dt; if (this.acc < 1 && !this.offered) return; this.acc = 0;
    for (const def of Object.values(this.missions)) {
      const ok = this.isAvailable(def); const id = 'giver:' + def.id;
      if (ok && !this.available.has(def.id)) {
        const p = this.ctxFor(def).resolveLocation(this.place(def));
        if (p) this.hub.hud.setBlip(id, { pos: p, kind: 'giver', letter: def.giver?.blip?.letter, color: def.giver?.blip?.color, missionId: def.id });
        this.available.add(def.id);
      } else if (!ok && this.available.has(def.id)) { this.hub.hud.clearBlip(id); this.available.delete(def.id); }
      if (!ok) continue;
      const t = def.trigger || {};
      if (t.type === 'enter_blip' || t.type === 'enter_area') {
        const d = this.ctxFor(def).playerDistanceTo(this.place(def));
        const inside = d !== null && d <= (t.radius_m || 3);
        if (inside && this.offered !== def.id && !this.declined.has(def.id)) {
          if (t.ask_to_start === false) this.accept(def.id);
          else { this.offered = def.id; this.hub.bus.emit('MissionOffered', { missionId: def.id }); }
        } else if (!inside) { if (this.offered === def.id) { this.offered = null; this.hub.bus.emit('MissionOfferWithdrawn', { missionId: def.id }); } this.declined.delete(def.id); }
      }
    }
  }
  accept(id) { if (this.runner.busy) return false; this.offered = null; this.hideAll(); return this.runner.start(id); }
  decline(id) { this.declined.add(id); this.offered = null; this.hub.bus.emit('MissionOfferWithdrawn', { missionId: id }); }
  hideAll() { for (const id of this.available) this.hub.hud.clearBlip('giver:' + id); this.available.clear(); }
}
