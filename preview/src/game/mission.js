// Mission runner for the browser preview: a JavaScript port of the engine-neutral C# mission core
// (unity/Assets/Rathayuga/Code/Runtime/Missions: MissionRunner, MissionCtx, ConditionEval, ActionExec,
// ObjectiveTracker, Objectives/*, SubtitleDialoguePlayer, TriggerManager).  It reads the real mission
// files (game/missions/*.json) and keeps the same rules, so what works here works in the engine.
// It knows nothing about three.js: the page gives it services (world, npcs, inventory, hud, clock),
// like the C# ServiceHub, and talks to it with events on a small bus (the C# EventBus).
//
// Differences to the C# core are marked "PREVIEW:" in the comments.
import { subtitlePages } from './subpages.js';       // PREVIEW: a long line of speech in pages on screen
import { airOf } from '../render/weather.js';       // PREVIEW: the haze of a dust storm or of a far storm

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
// A countdown that runs on over a checkpoint: Retry gives back what was left when the stage began, but never less than half of
// its full time (who came with 5 seconds got 5 seconds at every Retry and could not win).  The same rule: MissionTimer.ForCheckpoint.
export const keptTimer = (t) => ({ ...t, left: t.running ? Math.max(t.left, t.seconds / 2) : t.left });
// The text for the player: the lookup's text for the key (other languages), else "en", else the key (MissionText.Get).
export function textOf(t, lookup) {
  if (t == null) return '';
  if (typeof t === 'string') return t;
  if (typeof t !== 'object') return '';
  const found = lookup ? lookup(t.key, t) : null;          // (a text without a key has its Hindi beside it all the same)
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

// "if" on an action or a goal (doc 26 N4): what he did before changes what stands on the field.  A goal whose condition is false is left out:
// the stage is played as if the file had never named it.  begun: its on_enter has run, and what was left out there is known
export function playedStage(s, c, begun) {
  const goals = s.objectives || [], acts = s.on_enter || []; if (!goals.some((o) => o.if) && !acts.some((a) => a.if)) return s;
  for (const o of goals) if (o.if) { if (evalCond(o.if, c)) c.leftOut.delete(o.id); else c.leftOut.add(o.id); }
  return { ...s, objectives: goals.filter((o) => !c.leftOut.has(o.id)), on_enter: acts.filter((a) => !a.if || (begun ? !c.leftActs.has(a) : evalCond(a.if, c))) };
}

// done, or left out by its "if": nobody waits for it
const isLeftOut = (c, id) => !!(c.leftOut && c.leftOut.has(id)), isOver = (c, id) => c.doneObjectives.has(id) || isLeftOut(c, id);
// the goals of a stage without those left out (c: the run; a test's stand-in has none to leave out)
export const goalsOf = (c, st) => (st ? (c && c.goalsOf ? c.goalsOf(st) : st.objectives || []) : []);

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
    this.finishedConversations = new Set(); this.choices = new Map(); this.heldTalks = new Set();      // (leftToGoal)
    this.approach = null; this.playerDead = false; this.destroyed = new Set();
    this.elapsed = 0; this.cleanup = []; this.past = []; this.restored = false;          // (past: the first selves of people made again, comings.js)
    this.blips = new Set();
    this.flagOriginals = new Map(); this.journal = []; this.warned = new Set();
    this.locCache = new Map(); this.leftOut = new Set(); this.leftActs = new Set(); this.looked = new Set();
    this.crew = new Map(); this.playerVehicle = runner && runner.vehicle ? runner.vehicle : null;
  }
  // the stage that runs, without what its "if" leaves out (playedStage): which goals these are is decided as the stage is entered, and
  // once more as its goals begin (on_enter may set what they ask for); then it stays, no goal goes away under his hands
  get stage() { if (this.stageId !== this._stageId) this.decideStage(false); return this._stage; }
  decideStage(begun) { this._stageId = this.stageId; const s = this.def.stages.find((x) => x.id === this.stageId) || null; this._stage = s && playedStage(s, this, begun); }
  // the goals of any stage of the mission as he played them, or would play them now
  goalsOf(s) { return !s ? [] : s.id === this.stageId ? (this.stage && this.stage.objectives) || [] : (s.objectives || []).filter((o) => !o.if || this.doneObjectives.has(o.id) || (!this.leftOut.has(o.id) && evalCond(o.if, this))); }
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
  // the part is skipped: a clock that runs on into a part still to come (one of its fails, or one of the mission, asks for it) has half of
  // its time at least, as after Retry; run out, it would lose him the next part in its first second
  clocksForSkip() {
    const named = new Set(), look = (w) => { if (!w) return; if (w.type === 'timer_expired') named.add(w.timer); for (const x of w.of || []) look(x); };
    for (const s of [this.def.global_fail, ...this.def.stages.filter((x) => !this.stagesReached.has(x.id)).map((x) => x.fail)]) for (const f of s || []) look(f.when);
    for (const n of named) { const t = this.timers.get(n); if (t && (t.running || t.left <= 0)) { t.left = Math.max(t.left, t.seconds / 2); t.running = true; } }
  }
  tickTimers(dt) { for (const t of this.timers.values()) { if (!t.running) continue; t.left -= dt; if (t.left <= 0) { t.left = 0; t.running = false; } } }

  // hero numbers are journaled so Retry can undo them
  addNumber(kind, key, amount) {
    const p = this.progress; if (!amount) return;
    if (kind === 'xp') p.xp += amount;
    else if (kind === 'dharma') { const was = p.dharma; p.dharma = Math.max(-100, Math.min(100, was + amount)); amount = p.dharma - was; if (!amount) return; }          // (held within 100 both ways; Retry takes back what really moved)
    else if (kind === 'standing') p.standing[key] = (p.standing[key] || 0) + amount;
    else if (kind === 'skill') p.skill[key] = (p.skill[key] || 0) + amount;
    else if (kind === 'kings_men') p.kingsMen = amount;
    this.journal.push({ kind, key, amount });
  }
  count(j, sign) {
    const p = this.progress, n = j.amount * sign;
    if (j.kind === 'xp') p.xp += n; else if (j.kind === 'dharma') p.dharma += n;
    else if (j.kind === 'standing') p.standing[j.key] += n; else if (j.kind === 'skill') p.skill[j.key] += n;
  }
  undoJournal(mark) { while (this.journal.length > mark) this.count(this.journal.pop(), -1); }

  // entities: mission-local id ("drona"), roster id ("npc_drona"), group ("princes" = every spawned model "prince").
  // An "obj_" id the mission did not spawn under that name means the same as the name without "obj_" (MissionCtx.Bare):
  // "obj_gate_guards" = the spawned "gate_guards", "obj_panchala_scouts" = every spawned model "panchala_scout".
  findSpawned(id) {
    const b = bareId(id);
    return this.cleanup.find((e) => e.localId === id) || this.cleanup.find((e) => e.npcId === id && !e.past) || this.cleanup.find((e) => e.npcId === id) || (b && this.cleanup.find((e) => e.localId === b)) || null;
  }
  entityIdOf(id) { if (id == null) return null; const e = this.findSpawned(id); return e ? e.entityId : id; }
  entitiesFor(id) {
    const one = this.findSpawned(id); if (one) return [one];
    return this.cleanup.filter((e) => !e.past && inGroup(e, id));
  }
  matches(target, entityId, npcId, tag) {
    if (target == null) return true;
    if (this.cleanup.some((x) => x.entityId === entityId && x.past)) return false;
    if (tag != null && tag === target) return true;
    if (npcId != null && npcId === target) return true;
    if (entityId != null && entityId === target) return true;
    const e = this.cleanup.find((x) => x.entityId === entityId);
    if (!e) return false;
    const b = bareId(target);
    return e.localId === target || e.npcId === target || e.model === target || inGroup(e, target) || (!!b && (e.localId === b || e.model === b));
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
  // the nearest of those who are this speaker (one role may stand at two places): how far, where, who; or null
  nearest(sp, up = false) {          // (up: only one who is still on his feet)
    let best = null; for (const id of [sp, ...this.cleanup.filter((e) => e.npcId === sp || e.localId === sp).map((e) => e.entityId)]) { if (up && this.isOut(id)) continue; const pos = this.positionOf(id), d = pos ? flatM(this.playerPosition(), pos) : null; if (d !== null && (!best || d < best.d)) best = { id, pos, d }; }
    return best;
  }
  playerDistanceTo(id) { const p = this.positionOf(id); return p ? flatM(this.playerPosition(), p) : null; }
  isOut(id) { const ent = this.entityIdOf(id), N = this.hub.npcs; return !!ent && (this.destroyed.has(ent) || N.isDead(ent) || !!(N.isDown && N.isDown(ent))); }
  isGoneOrDead(id) {
    const ent = this.entityIdOf(id); if (!ent) return false;
    if (this.destroyed.has(ent) || this.hub.npcs.isDead(ent)) return true;
    const e = this.findSpawned(id);
    return e ? !(this.hub.npcs.exists(e.entityId) || this.hub.world.position(e.entityId)) : false;
  }

  setMoon(on) { this.moon = on; const k = this.hub.clock; if (k && k.setMoon) k.setMoon(on); }
  setAir(name, now) { this.air = name || null; const k = this.hub.clock; if (k && k.setAir) k.setAir(this.air, now); }
  // checkpoints (TakeCheckpoint / RestoreCheckpoint)
  itemsUsed() {
    if (!this._items) { const s = new Set(); JSON.stringify(this.def, (k, v) => { if (typeof v === 'string' && v.startsWith('item_')) s.add(v); return v; }); this._items = [...s]; }
    return this._items;
  }
  takeCheckpoint(stageId) {
    const inv = this.hub.inventory;
    return {
      stageId, moon: this.moon !== false, air: this.air || null, journalMark: this.journal.length, approach: this.approach, crew: new Map(this.crew),
      timers: new Map([...this.timers].map(([k, t]) => [k, keptTimer(t)])),
      counters: new Map(this.counters),
      flags: new Map([...this.flagOriginals.keys()].map((f) => [f, this.hub.flags.get(f)])),
      done: new Set(this.doneObjectives), reached: new Set(this.stagesReached),
      heard: new Set(this.finishedConversations), choices: new Map(this.choices),
      items: new Map(this.itemsUsed().map((i) => [i, inv.count(i)])), nishka: inv.nishka(),
      entities: this.cleanup.filter((e) => !e.past).map((e) => ({ localId: e.localId, kind: e.kind, npcId: e.npcId, model: e.model, spawnAction: e.spawnAction, lastTaskAction: e.lastTaskAction })),
    };
  }
  restoreCheckpoint(cp) {
    this.timers = new Map([...cp.timers].map(([k, t]) => [k, { ...t }]));
    this.counters = new Map(cp.counters);
    for (const [f, orig] of this.flagOriginals) this.hub.flags.set(f, cp.flags.has(f) ? cp.flags.get(f) : orig);
    this.setMoon(cp.moon !== false); this.setAir(cp.air || null, true);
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
  for (const g of [group, bareId(group)]) {
    if (!g) continue;
    if (e.model && e.model + 's' === g) return true;
    if (e.localId && e.localId.startsWith(g + '_')) return true;
  }
  return false;
}
// "obj_gate_guards" -> "gate_guards"; null for any other id
export function bareId(id) { return typeof id === 'string' && id.startsWith('obj_') && id.length > 4 ? id.slice(4) : null; }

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
  perform: (a, c) => {
    // scene direction (acting.js): a person does an act (a gesture, kneeling, the bow drawn, weeping ...), at a target
    const list = c.entitiesFor(a.id); const args = { target: a.target ?? null, loop: a.loop, seconds: a.seconds };
    if (!list.length) { if (c.hub.npcs.perform) c.hub.npcs.perform(a.id, a.act, args); return DONE; }
    for (const e of list) if (e.kind === 'npc' && c.hub.npcs.perform) c.hub.npcs.perform(e.entityId, a.act, args);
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
  show_hint: (a, c) => { c.hub.hud.showHint(c.text(a.text), 5, a.text && a.text.key); return DONE; },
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
  // (of the weather the preview shows the moon, a clear_no_moon night has none whatever the air does after, and a haze of dust or of a far storm: render/weather.js)
  set_weather: (a, c) => {
    if (a.value === 'clear_no_moon') c.setMoon(false); else if (a.value === 'clear_night' || a.value === 'clear_full_moon') c.setMoon(true);
    c.setAir(airOf(a.value)); return DONE;
  },
  open_area: (a, c) => { unlock('area:' + a.id, c); return DONE; },
  // the music and the camera (doc 26 N2 and N6: mission_cues.js; a page without them, the tests without a browser, leaves them out)
  set_music: (a, c) => { if (c.hub.cues) c.hub.cues.music(a.value, a.sting, a.seconds); return DONE; },
  look: (a, c) => { if (c.looked.has(a) || !c.hub.cues) return DONE; c.looked.add(a); return c.hub.cues.look(a, c) || DONE; },          // (once in a run of the mission: not again at every Retry)
  lock_area: (a, c) => { c.warnOnce('lock_area: not yet'); return DONE; },
  unlock_mission: (a, c) => { unlock('mission:' + a.mission, c); return DONE; },
};
export function runAction(a, c) {
  const fn = a && ACTIONS[a.do];
  if (!fn) { c.warnOnce(`unknown action '${a && a.do}'`); return DONE; }
  if (a.if) { if (!evalCond(a.if, c)) { c.leftActs.add(a); return DONE; } c.leftActs.delete(a); }
  return fn(a, c) || DONE;
}
export function spawn(a, c) {
  let pos = a.location ? c.resolveLocation(a.location) : null;
  if (!pos) pos = c.playerPosition();
  const isNpc = a.do === 'spawn_npc';
  // (the same thing at the same place again: the one that stands there goes.  The house of lac, the fires of the camp and the hut of reeds stood twice in each other)
  if (!isNpc && a.id) for (const e of c.cleanup.filter((e) => e.kind === 'prop' && e.localId === a.id && e.model === a.model && e.spawnAction && e.spawnAction.location === a.location && (e.stage !== c.stage || e.spawnAction === a))) { despawnEntity(e, c.hub); c.cleanup.splice(c.cleanup.indexOf(e), 1); }
  const entityId = isNpc
    ? c.hub.npcs.spawn({ npcId: a.npc, model: a.model, position: pos, localId: a.id, location: a.location, task: a.task, faces: a.faces })
    : c.hub.world.spawnProp(a.model, pos, { localId: a.id, location: a.location });
  if (!entityId) { c.info('spawn of ' + a.id + ' failed'); return null; }
  const e = { localId: a.id, entityId, kind: isNpc ? 'npc' : 'prop', npcId: a.npc, model: a.model, spawnAction: a, stage: c.stage, lastTaskAction: null };
  c.cleanup.push(e); return e;
}
function despawnEntity(e, hub) { if (e.kind === 'npc') hub.npcs.despawn(e.entityId); else hub.world.despawn(e.entityId); }
function playConversation(a, c) {
  const conv = c.conversation(a.conversation);
  if (!conv) { c.info('no conversation ' + a.conversation); return DONE; }
  // a conversation plays once per mission run (Retry puts back the list of heard ones)
  if (c.finishedConversations.has(conv.id) || leftToGoal(conv.id, c)) return DONE;
  // (a goal's params.eavesdrop_conversation: "Listen behind the sura house" is said there, not as he sets out a street away)
  const D = c.runner.dialogue, ear = (c.stage.objectives || []).find((o) => P(o, 'eavesdrop_conversation') === conv.id); if (ear && c.runner.phase === 'entering') { D.keep(conv, c, 0, ear); return DONE; }
  const i = c.runner.phase === 'entering' ? waitsAtGoal(conv, c) : -1; if (i === 0 && !D.isQueuedOrPlaying(conv.id)) { D.keep(conv, c, 0); return DONE; }
  const h = D.play(conv, c); if (i > 0) D.part(conv.id, i); return h;
}
export function unlock(u, c) {
  if (!u) return;
  c.log.unlock(u);
  const i = u.indexOf(':'); if (i > 0) c.setFlag(`unlocked.${u.slice(0, i)}.${u.slice(i + 1)}`, true);
}

// Runs a list of actions in order; a blocking handle that is not done (a fade) makes the rest wait.
export class ActionQueue {
  constructor() { this.list = null; }
  get idle() { return this.list === null; }
  start(list, c) { this.list = list && list.length ? list : null; this.next = 0; this.asked = -1; this.waiting = null; this.pump(c, true); }
  clear() { this.list = null; this.waiting = null; }
  pump(c, begins = false) {
    const t0 = performance.now(), H = c.hub, share = H.pace && c.runner && c.runner.phase === 'entering' ? H.pace : 0; let n = 0;
    while (this.list) {
      // (who and what a stage brings, set up behind the dark on a phone: so many milliseconds in one picture, and the rest in the next.  No goal and no word begins before all of it is there.
      // In the light all at once, but for what comes far from him, where he does not see it come: that begins a picture after the stage itself)
      if (share && this.next < this.list.length && (n ? performance.now() - t0 > share : begins)) { const a = this.list[this.next]; if ((n && H.dark && H.dark()) || (/^spawn_/.test(a.do) && H.far && H.far(a, c))) return; } n++;
      if (this.waiting) { if (!this.waiting.done) return; this.waiting = null; }
      if (this.next >= this.list.length) { this.list = null; return; }
      // (what must stand before this one is put there: the halls round a chariot, a piece in every picture on a phone; asked once)
      if (this.asked !== this.next) { this.asked = this.next; const w = c.hub.first && c.hub.first(this.list[this.next], c); if (w && !w.done) { this.waiting = w; continue; } }
      const list = this.list; const h = runAction(list[this.next++], c);
      if (this.list !== list) return;
      if (h && h.blocking && !h.done) this.waiting = h;
    }
  }
}

// ---------------------------------------------------------------- objectives (ObjectiveTracker, Objectives/*)
export const BEFORE_TALK = new Set(['go_to', 'drive_chariot', 'escort', 'follow', 'race', 'reach_unseen', 'talk_to', 'deliver', 'collect', 'defeat', 'wait', 'defend', 'survive', 'hit_targets', 'minigame', 'recite']);          // (myTurn)
const isTalkOf = (o, conv) => (o.type === 'watch_cutscene' || o.type === 'choose') && (P(o, 'conversation') ?? o.target) === conv;
// a talk that is a goal of the stage has its turn (ConversationObjective below) also where on_enter names it: most files do
// both, and the scene at the end of the way ran in the stage's first second.  True: leave it to the goal.
function leftToGoal(conv, c) {
  const s = c.stage; if (!s || c.runner.phase !== 'entering' || s.complete_when === 'any') return false;
  const i = (s.objectives || []).findIndex((o) => isTalkOf(o, conv)); if (i < 0 || s.objectives[i].optional || c.doneObjectives.has(s.objectives[i].id)) return false;
  if (!s.objectives.slice(0, i).some((o) => !o.optional && BEFORE_TALK.has(o.type) && !c.doneObjectives.has(o.id))) return false;
  c.heldTalks.add(conv); return true;
}
// A talk of the stage's start whose speaker stands at its goal, far ahead of him ("Look at it! Forty horses in our well"): it
// was paused, and dropped when the road was cut.  It is kept until he is there (DialoguePlayer.atGoal).
const VOICE_M = 60, FAR_AHEAD_M = 150, AT_GOAL_M = 60, CALL_M = 40, HOLD_S = 20;
const nobody = (sp) => !sp || sp === 'hero' || sp === 'narrator';
const openGoal = (c) => c.stage && (c.stage.objectives || []).find((o) => !o.optional && !c.doneObjectives.has(o.id));
// who comes to his side in a moment (follow_player), who rides with him
const follows = (e, sp, c) => (e && (e.lastTaskAction || e.spawnAction).task === 'follow_player') || (c.stage.on_enter || []).some((a) => a.do === 'set_npc_task' && a.task === 'follow_player' && (a.id === sp || (e && a.id === e.localId)));
const rides = (e, sp, c) => (c.stage.objectives || []).some((o) => [P(o, 'passenger')].flat().some((p) => p && (p === sp || (e && p === e.localId))));
// one whom the same list of actions brings after the talk (the doorkeeper of the west gate)
function comes(sp, c) { const a = (c.stage.on_enter || []).find((x) => x.do === 'spawn_npc' && x.npc === sp && x.location && (!x.if || evalCond(x.if, c))), pos = a && c.resolveLocation(a.location); return pos ? { id: null, pos, d: flatM(c.playerPosition(), pos) } : null; }
// from which line on the talk belongs to the goal, or -1: to nobody there (then it plays at once, as ever)
function waitsAtGoal(conv, c) {
  const o = openGoal(c); if (!o || conv.kind !== 'scripted' || (c.stage.objectives || []).some((x) => isTalkOf(x, conv.id))) return -1;
  // (params.start_at: he is set down there in a moment; there, and where he has to come unseen, a line that waits for him to go
  // closer sends him past the eyes: ch18, the old king's servants)
  const goal = o.location ? c.resolveLocation(o.location) : null, set = P(o, 'start_at') ? c.resolveLocation(P(o, 'start_at')) : null, reach = conv.max_distance_m ?? 25, far = set || o.type === 'reach_unseen' ? reach : Math.max(FAR_AHEAD_M, reach); let first = true;          // (the hero's own words before the first of them belong to the place too: "Pillars like a forest of white trees")
  for (let i = 0; i < conv.lines.length; i++) {
    const sp = conv.lines[i].speaker; if (nobody(sp) || sp === c.heroId) continue; const n = c.nearest(sp) || comes(sp, c); if (!n) continue;
    const e = c.cleanup.find((x) => x.entityId === n.id) || c.findSpawned(sp); if ((set ? flatM(n.pos, set) : n.d) <= far || rides(e, sp, c) || follows(e, sp, c)) { first = false; continue; }
    if ((goal && flatM(n.pos, goal) <= AT_GOAL_M) || (o.target && c.matches(o.target, n.id, sp, null))) return first ? 0 : i;
    return -1;
  }
  return -1;
}
const FIGHTS = new Set(['survive', 'defend', 'defeat']);
class Objective {
  constructor(def, ctx) { this.def = def; this.ctx = ctx; this.state = 'active'; this.elapsed = 0; this.subs = []; this.ruleMet = false; this.heard = new Set(); }
  begin() {
    if (this.ctx.doneObjectives.has(this.def.id)) { this.state = 'done'; return; }
    // what world systems report about this objective (a jolt, a spill, a clean kill): the flag or counter its param names
    this.listen('ObjectiveIncident', (e) => { if (e.objectiveId === this.def.id) incident(this, e.param, e.amount, e.value); });
    // unseen: who watches, and what a full / partly filled detect meter does (Unseen)
    this.unseen = Unseen.for(this);
    if (this.unseen) this.listen('WatcherAlert', (a) => this.unseen.alert(a));
    this.onStart(); this.checkDone();
  }
  tick(dt) {
    if (this.state !== 'active') return;
    this.elapsed += dt;
    if (this.unseen && this.unseen.mustFail) { this.fail(); return; }        // seen, with nothing to set: it cannot be done unseen any more
    this.onTick(dt); this.checkDone();
  }
  end() { this.subs.forEach((u) => u()); this.subs = []; if (this.unseen) this.unseen.end(); }
  // PREVIEW: is it this one's turn?  All objectives of a stage begin together, but the files write them in the order
  // they are played (ride to the palace, say the message, hear the answer).  A small game waits for all that stands
  // before it; a talk (`games`) for the small games, the way, the work and the time before it: the elders quarrelled "in
  // front of the line" while he was still half a kilometre off, the grandsire fell in the first second of the 150 he is
  // held.  Not where one of them is enough, nor an optional one; a talk on the way itself has params.during (below).
  myTurn(games) {
    const t = this.ctx.runner.tracker; if (this.def.optional || !t.stage || t.stage.complete_when === 'any') return true;
    for (const o of t.active) {
      if (o === this) return true;
      if (!o.def.optional && (o.state === 'active' || o.state === 'waiting') && (!games || o instanceof Minigame || o instanceof Recite || BEFORE_TALK.has(o.def.type))) return false;
    }
    return true;
  }
  // the small game asked for once, when it is its turn (from onStart and onTick)
  askGame(game) { if (!this.asked && this.myTurn()) { this.asked = true; this.requestMinigame(game); } }
  onStart() {} onTick() {}
  listen(type, fn) { this.subs.push(this.ctx.hub.bus.on(type, (e) => { if (this.state !== 'active') return; fn(e); this.checkDone(); })); }
  met() { this.ruleMet = true; }
  fail() { if (this.state === 'active') this.state = 'failed'; }
  checkDone() {
    if (this.state !== 'active' || !this.ruleMet) return;
    // he lies at 0 prana: the mission fails in 2 s (tactics.js getUp).  The clock of a goal ran out in them, or a friend felled the last
    // foe, and it was "won" (ch12 the Trigarta riders, ch14 the banner)
    if (this.ctx.lying && FIGHTS.has(this.def.type)) return;
    if (this.def.done_when && !this.ctx.eval(this.def.done_when)) return;
    this.state = 'done'; this.ctx.doneObjectives.add(this.def.id);
    for (const p of DONE_FLAGS) this.setFlagParam(p, true);
    this.ctx.hub.bus.emit('ObjectiveCompleted', { missionId: this.ctx.def.id, objectiveId: this.def.id });
  }
  // PREVIEW: the person this goal waits for him to go to (the marker is at him: Tracker.toWhom), or null; of several the nearest
  // he has not talked to, then the nearest: an entity id
  whom() { return null; }
  nextOf(target) {
    const c = this.ctx, all = [...new Set([c.entityIdOf(target), ...c.cleanup.filter((e) => c.matches(target, e.entityId, e.npcId, null)).map((e) => e.entityId)])]
      .map((id) => ({ id, d: c.isOut(id) ? null : c.playerDistanceTo(id), old: this.heard.has(id) })).filter((x) => x.d !== null);
    const fresh = all.filter((x) => !x.old), L = fresh.length ? fresh : all; return L.length ? L.reduce((a, b) => (b.d < a.d ? b : a)).id : null;
  }
  get placeId() { const d = this.def; return d.location ?? (d.target && d.target.startsWith('loc_') ? d.target : null); }
  // (somebody who stands at two places of the mission: the nearer one, whom the marker is at.  Dhaumya at the Ganga took no
  // offering, for the first Dhaumya still stood at the pyres, 7 km off)
  playerNear(id, r) { const c = this.ctx, n = id && String(id).startsWith('npc_') ? c.nearest(id) : null, d = n ? n.d : id ? c.playerDistanceTo(id) : null; return d !== null && d <= (n || !/^loc_/.test(id) || !c.hub.world.ring ? r : c.hub.world.ring(c.positionOf(id), r)); }
  radius(fb) { return this.def.radius_m > 0 ? this.def.radius_m : fb; }
  count(fb = 1) { return this.def.count > 0 ? this.def.count : fb; }
  get durationS() { return this.def.time_limit_s > 0 ? this.def.time_limit_s : PNum(this.def, 'seconds', 0); }
  countInto(n, ...params) { for (const p of params) { const c = P(this.def, p); if (c) this.ctx.addCounter(c, n); } }
  setFlagParam(p, v) { const f = P(this.def, p); if (f) this.ctx.setFlag(f, v); }
  requestMinigame(game) { if (game) this.ctx.hub.bus.emit('MinigameRequested', { minigame: game, objectiveId: this.def.id, params: this.def.params || {} }); }
  isMine(r, game) { return r.objectiveId != null ? r.objectiveId === this.def.id : game != null && r.minigame === game; }
}

// params of any objective set to true when it is done
const DONE_FLAGS = ['done_flag', 'found_flag'];
// ObjectiveIncident: a world system reports that what params[param] names happened: a param with "flag" in its name sets
// that flag (to value, default true), any other adds amount (default 1) to the counter it names (Objective.Incident).
// The param may be a name or an object with the name in "flag" / "counter" ({"flag": "ch08.big_lead", "meters": 500}).
export function incident(o, param, amount, value) {
  const raw = P(o.def, param);
  const name = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw.flag ?? raw.counter : raw;
  if (typeof name !== 'string' || !name) { o.ctx.warnOnce(`incident ${param} of ${o.def.id}: the objective has no such flag or counter param`); return; }
  if (param.includes('flag')) o.ctx.setFlag(name, value ?? true);
  else o.ctx.addCounter(name, typeof amount === 'number' ? amount : 1);
}
// the first of these params the objective gives (aliases the mission files use for the same thing)
const PFirst = (def, ...keys) => { for (const k of keys) { const v = P(def, k); if (typeof v === 'string' && v) return v; } return null; };
const PNumFirst = (def, keys, fb) => { for (const k of keys) { const v = P(def, k); if (typeof v === 'number') return v; } return fb; };
// a chase: the player came within params.catch_m (follow / escort: default 3 m) of params.chase (a thing) or, for
// follow / escort, of the target
// Who stands within reach as the chase begins has a start: he is not caught before he was once out of reach, or before
// CHASE_START_S are over ("Catch it!" was done in the moment it was said).  The C# engine: Objective.Caught.
const CHASE_START_S = 5;
function caught(o) {
  const fu = o.def.type === 'follow' || o.def.type === 'escort';
  const m = PNum(o.def, 'catch_m', fu ? 3 : 0); if (m <= 0) return false;
  const ch = P(o.def, 'chase');
  const who = typeof ch === 'string' ? ch : o.def.type === 'follow' || o.def.type === 'escort' ? o.def.target : null;
  if (!who) return false;
  let near = false, seen = false;
  for (const id of [who, ...o.ctx.entitiesFor(who).map((e) => e.entityId)]) { const d = o.ctx.playerDistanceTo(id); if (d !== null) { seen = true; if (d <= m) near = true; } }
  if (seen && !near) o.gotAway = true;
  return near && (o.gotAway || o.elapsed >= CHASE_START_S);
}

class GoTo extends Objective {
  onStart() { this.onTick(0); }
  onTick() { if (this.playerNear(this.placeId ?? this.def.target, this.radius(5))) this.met(); }
}
class Deliver extends Objective {
  // what he is to bring is still to be gathered (a collect goal before this one in the stage): standing at the place does
  // not count yet.  The fuel for the pyres was "brought" as the stage began, he stood at the pyres; then a widow fainted
  // there while he was at the carts, 1 km off (ch17_fuel_for_the_pyres/smoke, lost three times)
  unfetched() { const b = this.body(); if (b && !b.on) return true; const t = this.ctx.runner && this.ctx.runner.tracker; for (const o of (t && t.active) || []) { if (o === this) return false; if (o.def.type === 'collect' && !o.def.optional && (o.state === 'active' || o.state === 'waiting')) return true; } return false; }
  // who is carried there over the shoulder (bearing.js): until he has him the mark is at him, and nothing counts
  body() { const w = this.ctx.hub.world; return P(this.def, 'carry') && w.bears ? w.bears(this.def.id) : null; }
  whom() { const d = this.def, b = this.body(); if (b) return b.on ? null : b.who; return !this.placeId && P(d, 'deliver_to') == null && String(d.target).startsWith('npc_') ? this.nextOf(d.target) : null; }
  onTick() {
    const d = this.def; const isItem = (id) => id && id.startsWith('item_');
    let place = this.placeId ?? P(d, 'deliver_to');
    if (!place && d.target && !isItem(d.target)) place = d.target;
    if (!this.playerNear(place, this.radius(4)) || this.unfetched()) return;
    if (isItem(d.target) && this.ctx.hub.inventory.count(d.target) < this.count()) return;
    this.met();
  }
}
// reach_unseen: reach the place (radius_m, default 3 m) unseen (Unseen).
const EAR_S = 30;
class ReachUnseen extends Objective {
  onTick(dt) {
    if (!this.playerNear(this.placeId ?? this.def.target, this.radius(3))) return;
    // params.eavesdrop_conversation: he is there to listen, so he stays until it is said (EAR_S at most)
    const ear = P(this.def, 'eavesdrop_conversation'), D = this.ctx.runner.dialogue; if (ear && (this.earS = (this.earS || 0) + dt) < EAR_S && (D.kept.some((k) => k.conv.id === ear) || D.isQueuedOrPlaying(ear))) return;
    this.met();
  }
}
// Unseen (UnseenRule): the player must not be seen while the objective runs. reach_unseen always; follow and escort
// with a seen / half flag param, params.watchers / patrols / detect_meter_s or stay_hidden = true; any other type with
// params.watchers / patrols / detect_meter_s, stay_hidden = true or a seen flag param.
// Who watches: params.watchers, else params.patrols (a name or a list), else (follow) the target, else any watcher.
// A full detect meter (WatcherAlert meter 1) sets seen_flag / detect_flag / (reach_unseen, follow) fail_flag, else the
// stage's first fail flag; with none of those it adds 1 to the counter of the stage's first counter_at_least fail;
// and it adds 1 to count_spotted_in. Seen with nothing of these to set, the objective fails.
// A partly filled meter sets half_seen_flag / half_flag / glance_flag, else "<first part of the seen flag>.half_seen".
const SEEN = ['seen_flag', 'detect_flag'];
const HALF = ['half_seen_flag', 'half_flag', 'glance_flag'];
class Unseen {
  static for(o) {
    const d = o.def; const t = d.type; const has = (k) => P(d, k) != null; if (isQuiet(d)) return null;          // (its guards cry out, the goal goes on as a fight: mission_fights.js)
    const own = t === 'reach_unseen' || t === 'follow';
    const marks = has('watchers') || has('patrols') || has('detect_meter_s') || P(d, 'stay_hidden') === true || [...SEEN, ...HALF].some(has) || (t === 'follow' && has('fail_flag'));
    return t === 'reach_unseen' || marks ? new Unseen(o, own) : null;
  }
  constructor(o, own) {
    const d = o.def; const c = o.ctx; this.o = o; this.seen = false;
    this.seenFlag = PFirst(d, ...SEEN, ...(own ? ['fail_flag'] : [])) ?? stageFail(c.stage, 'flag');
    this.seenCounter = this.seenFlag ? null : stageFail(c.stage, 'counter');
    this.halfFlag = PFirst(d, ...HALF) ?? (this.seenFlag ? this.seenFlag.split('.')[0] + '.half_seen' : null);
    const named = (v) => (Array.isArray(v) ? v : typeof v === 'string' && v ? [v] : null);
    // (they went home before: whoever told Kanaka's man that the ford is drowned meets nobody there)
    const gone = P(d, 'watchers_skipped_if_flag'); if (gone && c.getFlag(gone)) for (const t of named(P(d, 'watchers')) ?? []) if (c.entitiesFor(t).length) ACTIONS.despawn({ do: 'despawn', id: t }, c);
    const w = named(P(d, 'watchers')) ?? named(P(d, 'patrols')) ?? (d.type === 'follow' && d.target ? [d.target] : null);
    if (w) { this.watchers = new Set(); for (const t of w) { for (const e of c.entitiesFor(t)) this.watchers.add(e.entityId); const id = c.entityIdOf(t); if (id) this.watchers.add(id); } }
    // PREVIEW: tell the page who watches and how fast the meter fills (the C# stealth lane owns this)
    c.hub.bus.emit('StealthStarted', { objectiveId: d.id, watchers: this.watchers ? [...this.watchers] : null, detectS: PNum(d, 'detect_meter_s', 1.5), sight: PNum(d, 'sight_m', 0), place: d.type === 'reach_unseen' ? o.placeId : null, target: d.target, follow: d.type === 'follow' });
  }
  // counters count sightings: a watcher's meter coming up full (not each frame it stays full)
  alert(a) {
    const id = a.watcherEntityId;
    if (this.watchers && !this.watchers.has(id)) return;
    const c = this.o.ctx; this.full = this.full || new Set();
    if (a.meter >= 1) {
      if (this.seenFlag) c.setFlag(this.seenFlag, true);
      if (!this.full.has(id)) { this.full.add(id); if (!this.seenFlag && this.seenCounter) c.addCounter(this.seenCounter, 1); this.o.countInto(1, 'count_spotted_in'); }
      this.seen = true;
    } else {
      this.full.delete(id);
      if (a.meter > 0 && this.halfFlag) c.setFlag(this.halfFlag, true);
    }
  }
  // seen, and nothing (flag, counter) to report it with
  get mustFail() { return this.seen && !this.seenFlag && !this.seenCounter && P(this.o.def, 'count_spotted_in') == null; }
  end() { this.o.ctx.hub.bus.emit('StealthEnded', { objectiveId: this.o.def.id }); }
}
// the stage's first fail check of a kind: 'flag' (a flag that must be true; inside any / all too) or 'counter'
// (counter_at_least): its flag / counter name
function stageFail(stage, kind) {
  const first = (c) => {
    if (!c) return null;
    if (kind === 'flag' && c.type === 'flag') return c.equals === undefined || c.equals === true ? c.flag : null;
    if (kind === 'counter' && c.type === 'counter_at_least') return c.counter || null;
    if ((c.type === 'any' || c.type === 'all') && c.of) for (const x of c.of) { const f = first(x); if (f) return f; }
    return null;
  };
  for (const f of (stage && stage.fail) || []) { const x = first(f.when); if (x) return x; }
  return null;
}
class TalkTo extends Objective {
  // params.each_once: each of them counts once (one man, tapped twelve times, was twelve sleepers); params.then_task: what he does from
  // then on (the one who was woken gets up and comes along)
  had(id) { return P(this.def, 'each_once') === true && this.heard.has(id); }
  onStart() { this.n = 0; this.listen('TalkedTo', (t) => { if (!this.ctx.matches(this.def.target, t.entityId, t.npcId, null) || this.had(t.entityId)) return; const then = P(this.def, 'then_task'); if (typeof then === 'string') this.ctx.hub.npcs.setTask(t.entityId, then, {}); this.n++; this.heard.add(t.entityId); this.countInto(1, 'count_in'); if (this.n >= this.count()) this.met(); }); }
  whom() { return this.nextOf(this.def.target); }
  // how many of them he has told, beside the goal and before the metres to the next one ("(6)" stood there from the first to the last)
  get note() { return this.count() > 1 && this.n > 0 ? { en: `${this.n} / ${this.count()}`, hi: `${this.n} / ${this.count()}`, way: true } : null; }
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
// hit_targets: count hits; with a minigame the round must also be over, or every arrow (params.arrows, else
// params.max_shots) must have hit. A round that is over (MinigameResult for it) with fewer hits than count fails the
// objective (the mission's retry gives a new round).
class HitTargets extends Objective {
  onTick() { this.askGame(this.def.minigame); }
  onStart() {
    this.hits = 0; this.roundOver = false;
    this.askGame(this.def.minigame);
    this.listen('TargetHit', (h) => {
      if (this.def.target != null && h.target != null && h.target !== this.def.target && !this.ctx.matches(this.def.target, h.entityId, null, h.target)) return;
      this.hits++; this.countInto(PNum(this.def, 'hit_value', 1), 'count_hits_in'); this.check();
    });
    this.listen('MinigameResult', (r) => {
      if (!this.isMine(r, this.def.minigame)) return;
      this.roundOver = true; this.check();
      if (this.hits < this.count()) this.fail();
    });
  }
  check() {
    if (this.hits < this.count()) return;
    const arrows = PNumFirst(this.def, ['arrows', 'max_shots'], 0);
    if (this.def.minigame == null || this.roundOver || (arrows > 0 && this.hits >= arrows)) this.met();
  }
}
// minigame: the minigame reported success (sets success_flag and win_flag, adds 1 to win_counter). A loss sets
// lost_flag / lose_flag and then counts as done (the story goes on from a lost bout); with no such flag a loss fails
// the objective. Either way the result's score is added to wins_counter, count_good_in, count_falls_won_in and
// count_hits_in.
class Minigame extends Objective {
  get game() { return this.def.minigame ?? P(this.def, 'kind'); }
  onTick() { this.askGame(this.game); }
  onStart() {
    this.askGame(this.game);
    this.listen('MinigameResult', (r) => {
      if (!this.isMine(r, this.game)) return;
      if (r.score > 0) this.countInto(r.score, 'wins_counter', 'count_good_in', 'count_falls_won_in', 'count_hits_in');
      if (r.success) { this.setFlagParam('success_flag', true); this.setFlagParam('win_flag', true); this.countInto(1, 'win_counter'); this.met(); return; }
      const lost = PFirst(this.def, 'lost_flag', 'lose_flag');
      if (lost) { this.ctx.setFlag(lost, true); this.met(); } else this.fail();
    });
  }
}
// wait: done when every rule the file gives is met (with no rule: at once): the time (time_limit_s / params.seconds;
// with params.stay_in_radius_m, or stay_in_radius = true for 5 m, time only counts while the player stays near where he
// started, and leaving sets params.moved_flag / fail_flag), params.until_timer ran out, params.switch_to is the hero now,
// params.game_days game days passed: they pass by themselves while he waits, one each DAY_S, when all that stands before this
// goal in its stage is done and nobody of the story speaks (no clock runs in a mission, and a player has no bed: he stood
// there for ever, only the tests' robot turned the days).  The goal's line counts them. A wait with a location and moved_flag / fail_flag but no stay radius is a post:
// leaving the location's radius_m after being inside sets that flag (time counts as usual).
const DAY_S = 2;
class Wait extends Objective {
  get days() { return PNum(this.def, 'game_days', 0); }
  get daysGone() { return (this.ctx.hub.clock.day ?? 1) - this.startDay; }
  get note() { const n = this.days; if (!(n > 0) || !this.dayT) return null; const k = Math.min(n, this.daysGone + 1); return { en: `Day ${k} of ${n}`, hi: `दिन ${k} / ${n}` }; }
  dayGoesBy(dt) {
    if (!(this.days > 0) || this.daysGone >= this.days || !this.myTurn() || this.ctx.runner.dialogue.current) return;
    this.dayT = (this.dayT || 0) + dt; if (this.dayT < DAY_S * ((this.turned || 0) + 1) - 1e-6) return;
    this.turned = (this.turned || 0) + 1; if (this.ctx.hub.clock.restDay) this.ctx.hub.clock.restDay();
  }
  onStart() { this.counted = 0; this.work = !!(P(this.def, 'activity') && this.placeId); this.post = new Post(this, true); this.startDay = this.ctx.hub.clock.day ?? 1; this.check(); }
  onTick(dt) {
    // work with the hands (params.activity at a place): only there, and only while he stands still (works.js shows it)
    if (this.work) { const p = this.ctx.playerPosition(), q = this.last || p; this.last = { ...p }; this.working = flatM(p, q) < 0.6 * dt + 0.002 && this.playerNear(this.placeId, Math.max(3, this.radius(5))); }
    if (this.post.inside(dt) && (!this.work || this.working)) this.counted += dt;
    this.dayGoesBy(dt); this.check();
  }
  // params.until_objective: it lasts as long as that goal ("Keep the horses fresh", while he drives); params.lost_if_flag: the flag that
  // says he did not (set before: nothing to keep any more), it is lost then.  They were ticked off as the drive began
  check() {
    const lf = P(this.def, 'lost_if_flag'); if (lf && isTruthy(this.ctx.getFlag(lf))) { this.fail(); return; }
    const uo = P(this.def, 'until_objective'); if (uo && !isOver(this.ctx, uo)) return;
    const need = this.durationS;
    if (need > 0 && this.counted < need) return;
    const t = P(this.def, 'until_timer'); if (t && !this.ctx.timerExpired(t)) return;
    const hero = P(this.def, 'switch_to'); if (hero && this.ctx.heroId !== hero) return;
    if (this.days > 0 && this.daysGone < this.days) return;
    this.met();
  }
}
// The place a wait or defend keeps the player at (StayPost): params.stay_in_radius_m (stay_in_radius = true: 5 m)
// around its location, if it has one, else where he stood when it started: time only counts inside, and
// being outside sets moved_flag / fail_flag. With no stay radius but a location and one of those flags: leaving the
// location's radius_m after being inside sets the flag, and time counts everywhere.  params.left_after_s: only when he was
// out so long in one go (where leaving fails the stage: one step too far after a man who presses lost the door at once).
// A post with no named place has no mark, so nobody can be sent back to it: moved out of it (a scene, a talk, a push of
// the crowd), he has a new one where he then stands still for STILL_S, and the time goes on from where it was (the flag
// stays set).  A named place stays the post: its mark is on the map and in the world while the goal is open.
const STILL_S = 1.5;
const BACK = { en: 'Back to your place!', hi: 'अपनी जगह लौटो!' };
export class Post {
  constructor(o, atLocation) {
    const d = o.def; this.o = o; this.was = false;
    this.flag = PFirst(d, 'moved_flag', 'fail_flag'); this.after = PNum(d, 'left_after_s', 0);
    this.r = PNum(d, 'stay_in_radius_m', 0); if (this.r <= 0 && P(d, 'stay_in_radius') === true) this.r = d.location && d.radius_m > 0 ? d.radius_m : 5;
    const loc = d.location ? o.ctx.resolveLocation(d.location) : null;
    if (this.r > 0) { const named = atLocation && loc; this.centre = named || { ...o.ctx.playerPosition() }; this.counts = true; this.moves = !named; }
    else if (loc && this.flag) { this.centre = loc; this.r = d.radius_m > 0 ? d.radius_m : 5; this.counts = false; }
  }
  // (he is told at once that he is out, and again every 3 s)
  callBack(dt) { const h = this.o.ctx.hub.hud; this.toldS = this.outS <= dt ? 0 : (this.toldS || 0) - dt; if (this.toldS <= 0) { this.toldS = 3; if (h && h.toast) h.toast(BACK[h.lang] || BACK.en, 2.2); } }
  // true while the time counts; sets the flag when the player is out (longer than params.left_after_s, if given)
  inside(dt = 0) {
    if (!this.centre) return true;
    const p = this.o.ctx.playerPosition(), inR = flatM(p, this.centre) <= this.r;
    if (this.moves) {
      const q = this.last || p; this.last = { ...p }; this.still = !inR && flatM(p, q) < 0.6 * dt + 0.002 ? (this.still || 0) + dt : 0;
      if (this.still >= STILL_S) { this.centre = { ...p }; this.still = 0; }
    }
    if (inR) this.was = true;
    const out = !inR && (this.counts || this.was); this.outS = out ? (this.outS || 0) + dt : 0;
    if (out && this.flag && this.outS > this.after) this.o.ctx.setFlag(this.flag, true); else if (out && this.after > 0) this.callBack(dt);
    return this.counts ? inR : true;
  }
}
// defend: the target (an NPC or prop; a place cannot die) stays alive until the time runs out, or until
// params.until_objective / params.until (an objective id, a timer or a flag) is met. The target dying fails it.
// With a stay radius, time only counts while the player is at his post (Post).
// until_objective: the last foe is down, but what was said as the stage began is still heard to its end (END_TALK_S at most): Krishna
// praised him for the held door in the middle of the jailer's sentence.  Not where the speaker was left behind (paused).
// params.until_down (defend and survive; a person or a group of the mission, or a list of them): when the last of them is down, driven off or gone,
// nobody is left to hold out against and the goal is done, after the same talk.  The time stays, as the longest it can last.
const END_TALK_S = 20;
function stageTalks(c) {
  const D = c.runner && c.runner.dialogue; if (!D || D.paused) return false;
  return ((c.stage && c.stage.on_enter) || []).some((a) => a.do === 'play_dialogue' && D.isQueuedOrPlaying(a.conversation));
}
function beaten(o) {
  const w = P(o.def, 'until_down'), names = Array.isArray(w) ? w : typeof w === 'string' ? [w] : []; if (!names.length || o.elapsed <= 1) return false;
  const c = o.ctx, N = c.hub.npcs, list = names.flatMap((id) => c.entitiesFor(id)); if (!list.length || !list.every((e) => c.isOut(e.entityId) || !N.exists(e.entityId))) return false;
  if (o.talkTo == null) o.talkTo = o.elapsed + END_TALK_S; return o.elapsed >= o.talkTo || !stageTalks(c);
}
function targetLost(o) { const t = o.def.target; return !!t && !t.startsWith('loc_') && o.ctx.isGoneOrDead(t); }
class Defend extends Objective {
  onStart() { this.held = 0; this.post = new Post(this, true); this.check(); }
  onTick(dt) { if (this.post.inside(dt) && !this.ctx.lying) this.held += dt; this.check(); }
  check() {
    if (targetLost(this)) { this.fail(); return; }
    const need = this.durationS; const c = this.ctx;
    const timeOver = need > 0 && this.held >= need;
    const named = P(this.def, 'until_objective'), uo = named && isLeftOut(c, named) ? undefined : named, u = P(this.def, 'until');          // (left out by its "if": the time alone counts)
    const fought = uo && c.doneObjectives.has(uo); if (fought && this.talkTo == null) this.talkTo = this.elapsed + END_TALK_S;
    const untilMet = (fought && (this.elapsed >= this.talkTo || !stageTalks(c))) || (u && (c.doneObjectives.has(u) || c.timerExpired(u) || isTruthy(c.getFlag(u))));
    if (timeOver || untilMet || beaten(this) || (need <= 0 && uo == null && u == null)) this.met();
  }
}
// survive: the time ran out and the target (if any) is alive.
// params.until_down: as with a defend, above.
class Survive extends Objective {
  onStart() { this.check(); }
  onTick(dt) { if (this.ctx.lying) this.elapsed -= dt; this.check(); }
  check() { if (targetLost(this)) { this.fail(); return; } if (this.elapsed >= this.durationS || beaten(this)) this.met(); }
}
// defeat: count (default 1) of the target (or params.group) are down or fled (NpcDown).  params.must_catch: he is to be
// caught, so who gets away does not count (the thief of the iron was "caught" when he was 45 m off); the stage's clock ends it
// defeat in groups (params.groups) and unseen (params.quiet): what the file asks; the men are mission_fights.js's
export const groupsOf = (d) => { const G = d && d.type === 'defeat' && P(d, 'groups'); return Array.isArray(G) && G.length ? G : null; };
export const isQuiet = (d) => !!d && d.type === 'defeat' && P(d, 'quiet') === true;
// params.hard_men: on Hard so many men in all, fewer than count (a fight that is lost there otherwise).  They are taken from the biggest groups, so
// that they still come from every side; no group waits for more felled men than came before it, and the number in the goal's words is the new one
export const onHard = () => typeof document !== 'undefined' && !!document.body && ['maharathi', 'hard'].includes(document.body.dataset.difficulty);
export function menNow(d, hard = onHard()) {
  const hold = hard && d && (d.type === 'survive' || d.type === 'defend') && Number(P(d, 'hard_seconds')); if (hold > 0) return { ...d, params: { ...d.params, seconds: hold } };          // (a hold that is lost on Hard otherwise: so many seconds of it there)
  const G = groupsOf(d), all = d && (d.count > 0 ? d.count : menOf(d)), want = hard && d && d.type === 'defeat' ? Number(P(d, 'hard_men')) || 0 : 0; if (!(want > 0 && want < all)) return d;
  const say = (t) => (typeof t === 'string' ? t.replace(`(${all})`, `(${want})`) : t), out = { ...d, count: want, hud: d.hud && { ...d.hud, en: say(d.hud.en), hi: say(d.hud.hi) } }; if (!G) return out;
  const n = G.map((q) => Math.max(1, Number(q.count) || 1)); for (let left = n.reduce((a, b) => a + b, 0) - want; left > 0; left--) { let k = 0; for (let i = 1; i < n.length; i++) if (n[i] > 0 && n[i] >= n[k]) k = i; n[k]--; }
  let before = 0; const groups = []; G.forEach((q, i) => { if (!n[i]) return; groups.push({ ...q, count: n[i], ...(q.after_felled ? { after_felled: Math.min(q.after_felled, before) } : {}) }); before += n[i]; });
  return { ...out, params: { ...d.params, groups } };
}
const menOf = (d) => (groupsOf(d) || []).reduce((n, g) => n + Math.max(1, Number(g.count) || 1), 0);
class Defeat extends Objective {
  count() { return this.def.count > 0 ? this.def.count : menOf(this.def) || 1; }          // (params.groups: all of them)
  onStart() {
    this.n = 0;
    this.listen('NpcDown', (d) => {
      const g = P(this.def, 'group');
      const ok = this.ctx.matches(this.def.target, d.entityId, d.npcId, d.tag) || (Array.isArray(g) && g.some((t) => this.ctx.matches(t, d.entityId, d.npcId, d.tag)));
      if (!ok || (d.fled && P(this.def, 'must_catch') === true)) return;
      this.n++; this.countInto(1, 'count_in');
      if (d.killed) { this.countInto(1, 'kill_counter', 'count_kills_in'); this.setFlagParam('on_kill_flag', true); }
      if (this.n >= this.count()) this.met();
    });
  }
}
// follow / escort (TargetReachesPlaceObjective): the target reached its end point: the location (within radius_m,
// default 8 m), or, with no location, the end of its route: the place of its walk_to task in the mission, or
// NpcArrived for it (a follow needs one of these or a chase: MissionDb checks it at load).
// A chase (params.catch_m, or params.chase / params.catch = true): done when the player is within catch_m (default 3 m)
// of the target; the target reaching the location is its escape (sets the lost flag, else the objective fails).
// Distance limit (max_distance_m, leash_m, max_gap_m, keep_within_m, max_m, lose_distance_m, keep_between_m[1] or
// keep_distance_m[1] when it is a band [min, max]): the
// player further away than that for params.lost_after_s (default 10 s) sets the lost flag (lost_flag; for escort also
// fail_flag), or without one the objective fails. Too close (min_distance_m, min_gap_m, min_m, keep_distance_m,
// keep_between_m[0] or keep_distance_m[0]): each time adds 1 to too_close_counter / slack_counter.
// params.settle_s: neither counts until the player was once inside the band (or keeps the distance), at most so many
// seconds (he may start beside the target or behind him).
// Unseen (follow: params.watchers, else the target watches): see Unseen.
const LEASH = ['max_distance_m', 'leash_m', 'max_gap_m', 'keep_within_m', 'max_m', 'lose_distance_m'];
export const leashOf = (d) => PNumFirst(d, LEASH, between(d, 1));          // (as far as he may fall behind)
const NEAR_MIN = ['min_distance_m', 'min_gap_m', 'min_m', 'keep_distance_m'];
// a band [min, max] in keep_between_m or keep_distance_m (keep_distance_m may also be a plain minimum)
export const between = (d, i) => { for (const k of ['keep_between_m', 'keep_distance_m']) { const v = P(d, k); if (Array.isArray(v) && typeof v[i] === 'number') return v[i]; } return 0; };
export function isChase(d) { return PNum(d, 'catch_m', 0) > 0 || P(d, 'chase') === true || P(d, 'catch') === true; }
// the place a follow / escort ends at: its location, else the place of the target's walk_to task (null when none)
export function routeEnd(def, ctx) {
  if (def.location) return def.location;
  for (const e of ctx.entitiesFor(def.target)) { const t = e.lastTaskAction; if (t && t.task === 'walk_to' && t.location) return t.location; }
  return null;
}
const CUT_WAIT_S = 20;
class TargetReachesPlace extends Objective {
  onStart() {
    const d = this.def; const c = this.ctx;
    this.farFor = 0; this.lost = false; this.close = false; this.chase = isChase(d);
    this.lostFlag = PFirst(d, 'lost_flag', ...(d.type === 'escort' ? ['fail_flag'] : []));
    this.listen('NpcArrived', (a) => {
      if (!c.matches(d.target, a.entityId, null, null)) return;
      if (d.location && a.locationId && a.locationId !== d.location) return;
      if (this.chase) { if (d.location) this.escaped(); return; }
      this.met();
    });
  }
  escaped() {
    if (this.lost) return;
    this.lost = true;
    if (this.lostFlag) this.ctx.setFlag(this.lostFlag, true); else this.fail();
  }
  onTick(dt) {
    const c = this.ctx; const d = this.def;
    if (this.chase) {
      if (caught(this)) { this.met(); return; }
      if (d.location) { const t = c.positionOf(d.target), goal = c.resolveLocation(d.location); if (t && goal && flatM(t, goal) <= this.radius(8)) this.escaped(); }
    } else {
      const end = routeEnd(d, c);
      if (end) { const t = c.positionOf(d.target), goal = c.resolveLocation(end); const near = c.playerDistanceTo(d.target), far = t && goal && near !== null && near < 4 && c.hub.world.ring ? c.hub.world.ring(goal, this.radius(8)) : this.radius(8); if (t && goal && flatM(t, goal) <= far) { this.met(); return; } }          // (he sits beside him in the car: it stops before the door)
    }
    const dist = c.playerDistanceTo(d.target);
    const min = PNumFirst(d, NEAR_MIN, between(d, 0)), limit = PNumFirst(d, LEASH, between(d, 1));
    if (!this.settled) {
      this.settleFor = (this.settleFor ?? 0) + (c.runner && c.runner.inScene ? 0 : dt);
      if (this.settleFor < PNum(d, 'settle_s', 0) && !(dist !== null && dist >= min && (limit <= 0 || dist <= limit))) return;
      this.settled = true;
    }
    if (min > 0 && dist !== null) {
      if (dist < min && !this.close) { this.close = true; this.countInto(1, 'too_close_counter', 'slack_counter'); } else if (dist >= min) this.close = false;
    }
    if (limit <= 0 || this.lost) return;
    // (his road is still to be cut, a talk holds it back: he cannot be near yet.  "Walk in behind Shona" was lost in ten seconds, she stood 2 km off)
    // It waits while people speak and CUT_WAIT_S besides, no longer: a cut that never comes does not switch the rule off
    const say = c.runner && c.runner.dialogue, heard = !!(say && !say.paused && (say.current || say.queue.length)) || !!(c.runner && c.runner.inScene);
    if ((this.cutFor || 0) < CUT_WAIT_S && c.hub.world.roadToCut && c.hub.world.roadToCut(d.id)) { if (!heard) this.cutFor = (this.cutFor || 0) + dt; this.farFor = 0; this.farNote(null); return; }
    // (whom he must fetch first is far off as the stage begins: the rule holds once he was near, or once the goals before
    // it are done.  "Go to the Chedi camp for the prince": ten seconds later the prince was lost, 347 m away)
    if (dist !== null && dist <= limit) this.been = true; if (!this.been && !this.itsTurn()) { this.farNote(null); return; }
    if (dist !== null && dist > limit) { if (!(c.runner && c.runner.inScene)) this.farFor += dt; } else this.farFor = 0;          // (not while he watches the scene before it)
    // told while there is still time to close up: the mission failed after ten quiet seconds
    const left = PNum(d, 'lost_after_s', 10) - this.farFor;
    this.farNote(this.farFor > 0 && left > 0 ? left : null);
    if (left > 0) return;
    this.escaped();
  }
  itsTurn() { const t = this.ctx.runner && this.ctx.runner.tracker; for (const o of (t && t.active) || []) { if (o === this) return true; if (!o.def.optional && (o.state === 'active' || o.state === 'waiting')) return false; } return true; }
  farNote(left) { const hud = this.ctx.hub.hud; if (left === null && !this.noted) return; this.noted = left !== null; if (hud && hud.farWarning) hud.farWarning(left); }
  end() { super.end(); this.farNote(null); }
}
class Follow extends TargetReachesPlace {}
class Escort extends TargetReachesPlace {}
// drive_chariot: the player reached the place (default 10 m) while on a vehicle; or, a chase (params.catch_m and
// params.chase), came within catch_m of the chased thing while on a vehicle.  With params.seconds it is a battle from the
// chariot: he drives that long, counted while he is in range: the nearest of params.range_of (one spawned foe, or a list) no
// farther than range_m[1] (120 m), else inside the place; done, too, when none of them stands any more.  (Before, the seconds
// were read by nobody: he stood in the place, or on the very chariot that was the target, and the battle was over at once.)
class DriveChariot extends Objective {
  onStart() { this.held = 0; this.seen = false; this.far = false; }
  onTick(dt) {
    if (PNum(this.def, 'seconds', 0) > 0) { this.battle([P(this.def, 'range_of') || []].flat(), dt); return; }
    const has = caught(this); if (!this.ctx.playerVehicle) return; if (has || this.playerNear(this.placeId ?? (P(this.def, 'chase') ? null : this.def.target), this.radius(10))) this.met();          // (a chase: near the runner is not caught yet)
  }
  battle(ids, dt) {
    const c = this.ctx, up = [...new Set(ids.flatMap((id) => c.entitiesFor(id)))].filter((e) => !c.isGoneOrDead(e.entityId) && !c.isOut(e.entityId)), d = up.map((e) => c.playerDistanceTo(e.entityId)).filter((x) => x !== null);
    if (up.length) this.seen = true; const near = ids.length ? d.length > 0 && Math.min(...d) <= (P(this.def, 'range_m') || [0, 120])[1] : this.playerNear(this.placeId ?? this.def.target, this.radius(10));
    this.far = !near && (d.length > 0 || !ids.length); if (c.playerVehicle && near) this.held += dt;
    if (this.held >= this.durationS || (this.seen && !up.length)) this.met();
  }
}
// race: the player crossed the finish line (RaceFinished). Place 1 sets params.win_flag, else lost_flag / lose_flag;
// params.place_flag gets the place number. params.place: the place the player must make: finishing behind it sets
// lost_flag / lose_flag, else the stage's first fail flag, else fails the objective. params.lead_flag
// {flag, meters}: won with the nearest rival at least that far behind (RaceFinished leadM) sets the flag.
class Race extends Objective {
  onStart() {
    this.requestMinigame(this.def.minigame);
    this.listen('RaceFinished', (r) => {
      if (r.objectiveId != null && r.objectiveId !== this.def.id) return;
      const lostFlag = PFirst(this.def, 'lost_flag', 'lose_flag');
      if (r.place === 1) this.setFlagParam('win_flag', true); else if (lostFlag) this.ctx.setFlag(lostFlag, true);
      this.setFlagParam('place_flag', r.place);
      const lead = P(this.def, 'lead_flag');
      if (r.place === 1 && lead && typeof lead.flag === 'string' && (r.leadM ?? 0) >= (Number(lead.meters) || 0)) this.ctx.setFlag(lead.flag, true);
      const need = PNum(this.def, 'place', 0);
      if (need > 0 && r.place > need && !lostFlag) { const f = stageFail(this.ctx.stage, 'flag'); if (f) this.ctx.setFlag(f, true); else { this.fail(); return; } }
      this.met();
    });
  }
}
// recite: the spoken-message minigame passed. Each wrong word (ReciteMistake) adds 1 to params.mistakes_counter
// (and count_mistakes_in); a failed round fails the objective.
class Recite extends Objective {
  get game() { return this.def.minigame ?? P(this.def, 'minigame') ?? 'recite_message'; }
  onTick() { this.askGame(this.game); }
  onStart() {
    this.askGame(this.game);
    this.listen('ReciteMistake', (m) => { if (m.objectiveId != null && m.objectiveId !== this.def.id) return; this.countInto(1, 'mistakes_counter', 'count_mistakes_in'); });
    this.listen('MinigameResult', (r) => { if (!this.isMine(r, this.game)) return; if (r.success) this.met(); else this.fail(); });
  }
}
// watch_cutscene and choose: find the conversation (params.conversation, else the target) and start it
// Its turn (myTurn) comes when what stands before it is done.  Two do not wait for that: params.at, a talk with a place of
// its own on the way, and params.during, one that is spoken on the way or while he stands guard ("Shall I tell you a story
// while we drive").  It begins some way into it, never in its first second: 25 m on, or 20 s; standing still 4 s; a
// number: so many seconds.  With a person as its target it begins when he comes by him (10 m) or taps him; a road that is
// cut sets that person down on the rest of it (systems.js cutRoad).
const WAYS = new Set(['go_to', 'drive_chariot', 'escort', 'follow', 'race', 'reach_unseen']), RIDE_M = 25, RIDE_S = 20, STAND_S = 4;
class ConversationObjective extends Objective {
  hasTurn(dt) {
    if (P(this.def, 'at') != null || this.myTurn(true)) return true;
    const during = P(this.def, 'during'), c = this.ctx; if (!during) return false;
    if (c.runner.dialogue.cur || c.runner.dialogue.queue.length) { this.from = null; return false; }      // (what is said at the start is said first)
    if (!this.from) { this.from = { ...c.playerPosition() }; this.into = 0; } this.into += dt || 0;
    if (typeof during === 'number') return this.into >= during;
    const way = c.runner.tracker.active.some((o) => o !== this && o.state === 'active' && !o.def.optional && WAYS.has(o.def.type));
    return way && !this.person ? this.into >= RIDE_S || flatM(this.from, c.playerPosition()) >= RIDE_M : this.into >= STAND_S;
  }
  startConversation() {
    const c = this.ctx; const d = this.def;
    this.convId = P(d, 'conversation') ?? (c.conversation(d.target) ? d.target : null);
    if (!this.convId) return;
    const waitTalk = d.target && d.target !== this.convId && (d.target.startsWith('npc_') || c.findSpawned(d.target)) && !c.heldTalks.has(this.convId);
    this.person = !!waitTalk; this.waits = !this.hasTurn(0);
    // ("talk to him", then "answer him": one tap is both, so the tap is remembered until its turn comes)
    if (this.waits) { if (waitTalk && !this.hears) { this.hears = true; this.listen('TalkedTo', (t) => { if (c.matches(d.target, t.entityId, t.npcId, null)) this.tappedAt = this.elapsed; }); } return; }
    if (c.finishedConversations.has(this.convId) || c.choices.has(this.convId)) { this.started = true; return; }
    if (c.runner.dialogue.isQueuedOrPlaying(this.convId)) { this.started = true; return; }
    if (waitTalk && !(this.elapsed - this.tappedAt < 1.5)) { this.listen('TalkedTo', (t) => { if (!this.started && c.matches(d.target, t.entityId, t.npcId, null)) this.play(); }); return; }
    if (P(d, 'at') == null) this.play();
  }
  onTick(dt) {
    if (this.waits) { if (this.hasTurn(dt)) this.startConversation(); return; }
    if (!this.started && this.person && P(this.def, 'during') && this.playerNear(this.def.target, 10)) this.play();
    if (!this.started && this.convId && P(this.def, 'at') != null && this.playerNear(P(this.def, 'at'), 5)) this.play();
  }
  // it waits for him to talk to that person now (game.js talkGoals)
  get awaits() { return !!this.person && !this.waits && !this.started && P(this.def, 'at') == null; }
  whom() { return this.awaits ? this.nextOf(this.def.target) : null; }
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
      this.listen('ApproachChosen', (a) => {
        if (ids.length && !ids.includes(a.approachId)) return;
        c.approach = a.approachId; c.setFlag('approach', a.approachId);
        // the approach's Dharma lean (schema: approaches[].dharma), journaled so Retry puts it back
        const ap = (c.def.approaches || []).find((x) => x.id === a.approachId);
        if (ap && typeof ap.dharma === 'number' && ap.dharma) c.addNumber('dharma', null, ap.dharma);
        this.met();
      });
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

const KEEPS_MARK = /^(race|follow|escort|defeat|defend|survive)$/;
class Tracker {
  constructor(runner) { this.runner = runner; this.active = []; this.hudText = null; this.blips = new Set(); }
  startStage(stage, ctx) {
    this.stop(); this.stage = stage; this.ctx = ctx;
    for (const def of stage.objectives || []) {
      const T = OBJECTIVES[def.type];
      if (!T) { ctx.info('unknown objective type ' + def.type); continue; }   // PREVIEW: types this page cannot play are skipped
      this.active.push(new T(menNow(def), ctx));
    }
    // params.after (the id of an objective of this stage): it begins only when that one is done (the others begin together)
    for (const o of this.active) if (P(o.def, 'after') && !ctx.doneObjectives.has(o.def.id) && !isOver(ctx, P(o.def, 'after'))) o.state = 'waiting';
    for (const o of this.active) if (o.state !== 'waiting') this.begin(o);
    this.updateHud();
  }
  begin(o) {
      const ctx = this.ctx;
      // PREVIEW: the page sets up what the engine's systems would (pickups, a race, a minigame panel, who walks where)
      if (!ctx.doneObjectives.has(o.def.id)) ctx.hub.bus.emit('ObjectiveStarted', { missionId: ctx.def.id, objectiveId: o.def.id, type: o.def.type, def: o.def });
      o.begin();
  }
  tick(dt) {
    for (const o of this.active) { if (o.state === 'waiting' && isOver(this.ctx, P(o.def, 'after'))) { o.state = 'active'; this.begin(o); } o.tick(dt); }
    this.updateHud();
  }
  get complete() {
    if (!this.stage) return false;
    const req = this.active.filter((o) => !o.def.optional);
    if (!req.length) return true;
    const done = req.filter((o) => o.state === 'done').length;
    return this.stage.complete_when === 'any' ? done > 0 : done === req.length;
  }
  // (one of two ways is lost: the stage goes on by the other, params.way)
  get firstFailed() { return this.active.find((o) => !o.def.optional && o.state === 'failed' && !(P(o.def, 'way') && this.stage && this.stage.complete_when === 'any' && this.active.some((q) => q !== o && (q.state === 'active' || q.state === 'done') && P(q.def, 'way')))) || null; }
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
    if (text !== this.hudText) { this.hudText = text; this.ctx.hub.hud.setObjective(text, show && show.def.id, show && !!P(show.def, 'during')); this.noteText = null; }
    const note = show && show.note ? this.ctx.text(show.note) : null; if (note !== (this.noteText || null)) { this.noteText = note; this.ctx.hub.hud.setObjectiveNote(note, !!(note && show.note.way)); }          // ("Day 3 of 13" beside the goal)
    for (const o of this.active) {
      const id = 'obj:' + o.def.id;
      // (tracks are read where he stands: the place they lead to is not known yet.  "Read the tracks  1.1 km" stood there while he had lost them)
      const reads = o.def.type === 'minigame' && o.def.minigame === 'tracking', want = o.state === 'active' && ((o.def.show_blip !== false && !reads) || !!(this.turned && this.turned.o === o));
      const place = o.placeId;
      if (want && place && !this.blips.has(id)) {
        const b = this.blipOf(o); if (b) { this.ctx.hub.hud.setBlip(id, b); this.blips.add(id); }
      } else if (!want && this.blips.has(id)) { this.ctx.hub.hud.clearBlip(id); this.blips.delete(id); }
    }
    this.toWhom(show); this.toThing(show); this.toRunner(show);
  }
  // PREVIEW: one who is to be caught runs from the first second, also while the line still says "Drive off the thieves": his mark does not
  // wait for his goal to be the one shown (then it is toThing's)
  toRunner(show) {
    const w = this.ctx.hub.world, hud = this.ctx.hub.hud, o = (w.markOf && this.active.find((x) => x !== show && x.state === 'active' && !x.def.optional && x.def.type === 'defeat' && P(x.def, 'must_catch') === true && !x.placeId && x.def.show_blip !== false)) || null;
    const m = o && w.markOf(o.def, false), id = m && 'obj:' + o.def.id, key = m ? id + ' ' + m.key : null, r = this.quarry; if (key === (r ? r.key : null)) return;
    if (r) { this.quarry = null; if (!(this.thing && this.thing.id === r.id)) { hud.clearBlip(r.id); this.blips.delete(r.id); } }
    if (m) { this.quarry = { id, key }; hud.setBlip(id, { pos: m.pos, kind: 'objective', radius: 2, follow: m.follow }); this.blips.add(id); }
  }
  blipOf(o) {
    const t = this.talk; if (t && t.id === 'obj:' + o.def.id) return { pos: this.ctx.positionOf(t.who), follow: t.who, kind: 'objective', radius: 2 };
    // (a chase: whom he is after; one named in params.chase, for the target may be his own chariot: "5 m" to go all the way)
    const run = P(o.def, 'chase'), chase = isChase(o.def) && (typeof run === 'string' && this.ctx.positionOf(run) ? run : o.def.target), pos = this.ctx.resolveLocation(o.placeId);
    // (one to follow: the mark and the metres are his, for the player walks behind him: "Follow the princes to the meadow. 2029 m")
    const lead = !chase && o.def.type === 'follow' && pos && this.ctx.positionOf(o.def.target); if (lead) return { pos: lead, kind: 'objective', radius: 2, follow: o.def.target };
    return pos && { pos, kind: 'objective', radius: chase ? 2 : o.def.radius_m || 0, ...(chase ? { follow: chase } : { location: o.placeId }) };
  }
  // PREVIEW: somebody to talk to: while that goal is the one shown, the marker and the metres are his, wherever he stands or
  // walks (with several: the nearest not talked to yet).  A goal with a place keeps that for one who comes along anyway.
  toWhom(show) {
    const hud = this.ctx.hub.hud, o = show && show.def.show_blip !== false ? show : null, id = o && 'obj:' + o.def.id, t = this.talk;
    const has = o && o.body && o.body();          // (he has him on his shoulder: the mark goes on to the place)
    if (t && (!o || t.id !== id || (has && has.on))) { hud.clearBlip(t.id); this.blips.delete(t.id); this.talk = null; }
    if (!o || (this.turned && this.turned.id === id) || (t && t.id === id && t.n === o.n && !o.started && !this.ctx.isOut(t.who) && this.ctx.positionOf(t.who))) return;
    const who = o.whom(), pos = who && this.ctx.positionOf(who); if (!who && t && t.id === id) { hud.clearBlip(id); this.blips.delete(id); this.talk = null; } if (!pos || (o.placeId && follows(this.ctx.cleanup.find((e) => e.entityId === who), o.def.target, this.ctx))) return;
    const rest = [...(hud.blips instanceof Map ? hud.blips : [])].filter(([k, b]) => k !== id && b.kind === 'objective'); for (const [k] of rest) hud.clearBlip(k);          // (the first of them is the one whose metres are read: game.js)
    this.talk = { id, who, n: o.n }; hud.clearBlip(id); hud.setBlip(id, this.blipOf(o)); this.blips.add(id); for (const [k, b] of rest) hud.setBlip(k, b);
  }
  // PREVIEW: a goal without a place, or one whose things are carried somewhere: the marker and the metres are at the nearest thing still
  // to be taken, and with full arms at the place it goes to (systems.js markOf; "Carry river water to the herds" had no mark on an empty plain)
  toThing(show) {
    if (this.turned) return; if (this.talk && this.thing && this.thing.id === this.talk.id) this.thing = null;
    const w = this.ctx.hub.world, hud = this.ctx.hub.hud, o = show && w.markOf && !this.talk && show.def.show_blip !== false && (!show.placeId || P(show.def, 'carry_to') || P(show.def, 'apart_m') || P(show.def, 'apart_at') || P(show.def, 'fetch_m') || P(show.def, 'carts') || show.def.type === 'deliver' || show.def.type === 'collect') ? show : null;
    const m = o && w.markOf(o.def, !!o.placeId), id = o && 'obj:' + o.def.id, key = m ? id + ' ' + m.key : null; if (key === (this.thing ? this.thing.key : null)) return;
    if (this.thing) { const t = this.thing; hud.clearBlip(t.id); this.blips.delete(t.id); this.thing = null; const b = !m && t.o.placeId && t.o.state === 'active' && this.blipOf(t.o); if (b) { hud.setBlip(t.id, b); this.blips.add(t.id); } }
    if (!m) return; const rest = [...(hud.blips instanceof Map ? hud.blips : [])].filter(([k, b]) => k !== id && b.kind === 'objective'); for (const [k] of rest) hud.clearBlip(k);
    this.thing = { id, key, o }; hud.setBlip(id, { pos: m.pos, kind: 'objective', radius: 2, ...(m.follow ? { follow: m.follow } : {}) }); this.blips.add(id); for (const [k, b] of rest) hud.setBlip(k, b);
  }
  clearBlips() { if (this.ctx) for (const id of this.blips) this.ctx.hub.hud.clearBlip(id); this.blips.clear(); this.talk = this.turned = this.thing = this.quarry = null; }
  // one who stopped speaking because the player walked off (DialoguePlayer.waitsFor): the marker of the open goal is at him
  // until the player is back, then at the goal again.  A goal that moves on, a fight and one against the time keep their own.
  turnTo(who) {
    const hud = this.ctx && this.ctx.hub.hud, t = this.turned; if (!hud || (t && t.who === who && this.blips.has(t.id)) || (!t && !who)) return;
    if (this.thing) this.thing.key = '';
    if (t) { this.turned = null; const b = t.o.def.show_blip !== false && this.blips.has(t.id) && this.blipOf(t.o); if (b) hud.setBlip(t.id, b); else if (t.own) { hud.clearBlip(t.id); this.blips.delete(t.id); } }
    const o = who && (this.active.find((x) => x.state === 'active' && !x.def.optional) || this.active.find((x) => x.state === 'active')), id = o && 'obj:' + o.def.id;
    const heard = this.runner && this.runner.dialogue && this.runner.dialogue.current, itsTalk = !!o && o.def.type === 'watch_cutscene' && !!heard && isTalkOf(o.def, heard);          // (the scene's own talk stands still, he is too far off: "Too far. Go closer.", and no word where)
    if (!o || (o.def.show_blip === false && !itsTalk) || KEEPS_MARK.test(o.def.type) || o.durationS > 0 || isChase(o.def)) return;
    const pos = this.ctx.positionOf(who); if (!pos) return;
    // (a question has no mark of its own: "Too far. Go closer.", and no word where he stands)
    const own = !this.blips.has(id); this.turned = { id, who, o, own }; this.blips.add(id); hud.setBlip(id, { pos, follow: who, kind: 'objective', radius: 2 });
  }
}

// ---------------------------------------------------------------- dialogue (SubtitleDialoguePlayer)
// Each line is a subtitle for a time that grows with the number of words. One conversation at a time.
// PREVIEW additions (the C# comment allows the engine's player to add them): the player can skip to the next line
// (Enter) or skip the conversation (Space, SkipConversation event, like C#); a line of a scripted or choice
// conversation waits while its speaker is farther than max_distance_m (default 25 m) from the player.
export class DialoguePlayer {
  constructor(hub) {
    this.hub = hub; this.queue = []; this.kept = []; this.cur = null; this.waitingChoice = false; this.lineLeft = 0; this.line = 0; this.paused = false;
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
  // ---- a talk whose speaker waits at the goal (waitsAtGoal): kept from line `from` on, and said when he is there
  keep(conv, ctx, from, goal = openGoal(ctx)) { if (!this.kept.some((k) => k.conv.id === conv.id)) this.kept.push({ conv, ctx, from, goal }); }
  part(id, from) { const e = [this.cur, ...this.queue].find((x) => x && x.conv.id === id); if (e) e.rest = from; }
  // the first lines are said here, the rest is for the goal: true when it was put by
  restForGoal() {
    const c = this.cur; if (!c || !c.rest) return false; this.keep(c.conv, c.ctx, Math.max(c.rest, this.line));
    this.cur = null; this.lineLeft = 0; this.unpause(); this.hub.hud.showSubtitle(null); return true;
  }
  atGoal(ctx) {
    if (!this.kept.length) return; const on = [this.cur, ...this.queue].filter(Boolean);
    if (on.length) { if (on.some((e) => (ctx.stage.objectives || []).some((o) => isTalkOf(o, e.conv.id)))) this.kept = []; return; }          // (the scene he came for has begun: nothing more is said over it)
    for (const k of this.kept) {
      const sp = k.conv.lines.slice(k.from).map((l) => l.speaker).find((x) => !nobody(x) && x !== ctx.heroId && ctx.nearest(x)), n = sp && ctx.nearest(sp, true); if (!n) {          // (he is gone, felled or fled: nobody waits for his words)
        this.kept = this.kept.filter((x) => x !== k); return; }
      const max = k.conv.max_distance_m ?? 25, g = k.goal, at = g.location ? ctx.playerDistanceTo(g.location) : null, reach = ctx.doneObjectives.has(g.id) || (at !== null && at <= (g.radius_m || 8)) ? Math.max(max, CALL_M) : max; if (n.d > reach) continue;          // (he is there: one who stands at the edge of the place calls out to him)
      this.kept = this.kept.filter((x) => x !== k); this.queue.push({ conv: k.conv, ctx, from: k.from, reach, held: 0, handle: { done: false, blocking: false } }); this.startNext(); return;
    }
  }
  // the stage does not go on while he is told what waited for him there (at most HOLD_S)
  holds(dt) { const c = this.cur; return !!(c && c.held != null && !this.paused && (c.held += dt) < HOLD_S); }
  isQueuedOrPlaying(id) { return (this.cur && this.cur.conv.id === id) || this.queue.some((e) => e.conv.id === id); }
  tick(dt) {
    if (!this.cur) { if (this.queue.length) this.startNext(); return; }
    if (this.waitingChoice) return;
    if (this.cur.held != null) { const c = this.cur, l = c.conv.lines[Math.min(this.line, c.conv.lines.length - 1)], sp = l && l.speaker; if (sp && c.ctx.nearest(sp) && !c.ctx.nearest(sp, true)) { this.finish(); return; } }          // (felled while he spoke)
    const far = this.speakerTooFar();
    if (far && this.cur.rest) { this.away = (this.away || 0) + dt; if (this.line >= this.cur.rest || this.queue.length || this.away > 3) { this.away = 0; this.restForGoal(); return; } } else this.away = 0;
    if (far !== this.paused) { this.paused = far; this.hub.hud.dialoguePaused(far, this.cur && this.cur.conv.id); if (!far) this.showLine(true); }
    // PREVIEW: talk left behind (the speaker stayed back) gives way to the next conversation, as if it had ended
    // (never a conversation with choices: its choice would never be offered)
    if (far && this.queue.length && !(this.cur.conv.choices || []).length) { this.cur.ctx.info('conversation ' + this.cur.conv.id + ' cut: its speaker is too far'); this.finish(); return; }
    if (far) return;
    this.lineLeft -= dt;
    if (this.lineLeft <= 0 && this.hub.voice && this.hub.voice.holds()) { this.lineLeft = 0; return; }          // PREVIEW: his voice is still at the line (audio/spoken.js)
    while (this.cur && !this.waitingChoice && this.lineLeft <= 0) {
      // PREVIEW: a long line is shown in pages (subpages.js); its next page before the next line
      if (this.pages && this.page < this.pages.length - 1) { this.page++; this.showPage(); continue; }
      if (this.waitsForBody()) { this.lineLeft = 0; return; }
      this.line++; if (this.line === this.cur.rest && this.speakerTooFar() && this.restForGoal()) return;
      if (this.line < this.cur.conv.lines.length) this.showLine(); else this.endLines();
    }
  }
  speakerTooFar() {
    const c = this.cur; if (!c || c.conv.kind === 'cutscene') return false;
    const line = c.conv.lines[Math.min(this.line, c.conv.lines.length - 1)]; if (!line) return false;
    const sp = line.speaker; if (!sp || sp === 'hero' || sp === 'narrator') return false;
    let d = c.ctx.playerDistanceTo(sp); if (d === null) return false;
    // one role spawned at two places (the farmers at the banyan, the farmers at the forest): the nearest one speaks
    for (const e of c.ctx.cleanup) if (e.npcId === sp) { const m = c.ctx.playerDistanceTo(e.entityId); if (m !== null && m < d) d = m; }
    return d > (c.reach ?? c.conv.max_distance_m ?? 25) && !this.asVoice(c, sp, d);
  }
  // a remark beside a goal from somebody far away, not where the player is going: it is heard as a voice and goes on.  It stood
  // still, "Too far. Go closer.", and the mark of the goal went to him: to a foot soldier 4.6 km off (ch12, the ford).  A talk the
  // game waits for (a goal's, a question, one kept for the goal) waits for the player as before, and so does one he has just left
  asVoice(c, sp, d) {
    if (c.voice && c.voice.has(sp)) return true; const x = c.ctx, s = x.stage; if (c.conv.kind !== 'scripted' || c.rest || c.held != null || (c.conv.choices || []).length || !s) return false;
    // (while he has to come somewhere unseen nobody goes back to hear a line out, least of all to the one who looks for him)
    const o = openGoal(x), sneaks = o && o.type === 'reach_unseen'; if (d <= VOICE_M && !sneaks) return false;
    if ((s.objectives || []).some((o) => isTalkOf(o, c.conv.id) || P(o, 'conversation') === c.conv.id)) return false;
    const n = x.nearest(sp), goal = o && o.location ? x.resolveLocation(o.location) : null; if (n && o && !sneaks && ((goal && flatM(n.pos, goal) <= AT_GOAL_M) || (o.target && x.matches(o.target, n.id, sp, null)))) return false;
    (c.voice = c.voice || new Set()).add(sp); return true;
  }
  // who waits for the player to come back and hear him out (an entity id), or null: his line has stood still for a second; it is
  // over when the player is 2.5 m inside his reach (no flicker at the edge).  Not one who comes after the player himself.
  waitsFor(dt) {
    const c = this.cur, l = c && c.conv.kind !== 'cutscene' && c.conv.lines[Math.min(this.line, c.conv.lines.length - 1)], sp = l && l.speaker;
    const n = !nobody(sp) && sp !== c.ctx.heroId && (this.paused || this.waiter) ? c.ctx.nearest(sp, true) : null, e = n && (c.ctx.cleanup.find((x) => x.entityId === n.id) || c.ctx.findSpawned(sp));
    if (!n || n.id == null || follows(e, sp, c.ctx) || (!this.paused && n.d < (c.reach ?? c.conv.max_distance_m ?? 25) - 2.5)) { this.waitS = 0; this.waiter = null; return null; }
    if (this.waiter !== n.id) { this.waitS = this.paused ? (this.waitS || 0) + dt : 0; this.waiter = this.waiter || this.waitS >= 1 ? n.id : null; }
    return this.waiter;
  }
  nextLine() { if (this.cur && !this.waitingChoice && !this.paused) { this.lineLeft = 0; if (this.hub.voice) this.hub.voice.stop(); } }
  stopAll() { this.queue = []; this.kept = []; this.cur = null; this.waitingChoice = false; this.unpause(); this.hub.hud.showSubtitle(null); }
  unpause() { if (this.paused) { this.paused = false; this.hub.hud.dialoguePaused(false, null); } }
  // a scene waits until the body of everyone who speaks in it is there, 15 s of the clock at most: a phone reads a new body
  // in for a moment, and the camera looked at an empty place while he spoke
  waits() {
    const e = this.queue[0], there = this.hub.npcs && this.hub.npcs.bodyThere; if (!there || !e.conv || e.conv.kind !== 'cutscene') return false;
    e.since = e.since || performance.now(); if (performance.now() - e.since > 15000) return false;
    const first = e.conv.lines[0]; return e.conv.lines.map((l) => { const id = l.speaker === 'narrator' ? l.view : l.speaker; return id && id !== 'hero' && !there(id, l === first ? e.since : -1); }).includes(true);          // (since when: his whole body is asked for with him, and waited for if he speaks first)  // (whom the storyteller tells of, too)
  }
  // PREVIEW: who has a question for him walks up to him first (comes_up.js); he waits for nobody who stands near or cannot come
  walksUp() {
    const e = this.queue[0], N = this.hub.npcs; if (!N || !N.comesUp || e.from || e.conv.kind === 'cutscene' || !(e.conv.choices || []).length) return false;
    const l = e.conv.lines[0], sp = l && l.speaker; if (!l || nobody(sp) || sp === 'hero' || sp === e.ctx.heroId) return false;
    const n = e.ctx.nearest(sp, true); return !!n && N.comesUp(n.id);
  }
  // the scene began without a body that took longer than that: the line before his stays until he is there, 6 s more at most
  waitsForBody() {
    const c = this.cur, l = c.conv.kind === 'cutscene' && c.conv.lines[this.line + 1], sp = l && l.speaker, there = this.hub.npcs && this.hub.npcs.bodyThere;
    if (!there || nobody(sp) || there(sp)) { c.bodyOf = null; return false; }
    if (c.bodyOf !== this.line) { c.bodyOf = this.line; c.bodySince = performance.now(); }
    return performance.now() - c.bodySince < 6000;
  }
  startNext() {
    if (!this.queue.length || this.waits() || this.walksUp()) return;
    this.unpause();
    this.cur = this.queue.shift(); this.line = this.cur.from || 0; this.waitingChoice = false; this.lineLeft = 0;
    this.hub.bus.emit('DialogueStarted', { conversation: this.cur.conv.id, kind: this.cur.conv.kind });
    if (!this.cur) return;
    if (!this.cur.conv.lines.length) this.endLines(); else this.showLine();
  }
  showLine(again) {
    const line = this.cur.conv.lines[this.line]; const ctx = this.cur.ctx;
    if (!again) { this.pages = subtitlePages(ctx.text(line.text)); this.page = 0; }
    this.showPage(again);
    if (!again) this.hub.bus.emit('DialogueLine', { conversation: this.cur.conv.id, index: this.line, speaker: line.speaker, key: line.text && line.text.key });
  }
  showPage(again) {
    const line = this.cur.conv.lines[this.line]; const ctx = this.cur.ctx;
    const pages = this.pages || [ctx.text(line.text)]; const text = pages[Math.min(this.page || 0, pages.length - 1)];
    const V = this.hub.voice, said = { page: this.page || 0, pages: pages.length, allPages: pages, full: ctx.text(line.text), chapter: ctx.def && ctx.def.chapter };
    const secs = this.spokenSeconds(line.speaker === 'hero' ? ctx.heroId : line.speaker, text, said);
    if (!again) { this.lineLeft += secs; if (this.lineLeft <= 0) this.lineLeft = secs; }
    const speaker = line.speaker === 'hero' ? ctx.heroId : line.speaker;
    this.hub.hud.showSubtitle(speaker, text, secs, { conversation: this.cur.conv.id, kind: this.cur.conv.kind, index: this.line, count: this.cur.conv.lines.length, mood: line.mood, textObj: pages.length > 1 ? null : line.text, ...said });
    const next = this.cur && this.cur.conv.lines[this.line + 1]; if (V && next && !again) V.ahead([[next.speaker === 'hero' ? ctx.heroId : next.speaker, ctx.text(next.text)]]);
  }
  // the voice's own time where the line is recorded (never so short that the eye cannot follow), else the time to read it
  spokenSeconds(who, text, said) { const read = this.lineSeconds(text), v = this.hub.voice ? this.hub.voice.seconds(who, text, said) : 0; return v ? Math.max(v, Math.min(read, 0.6 * read + 0.6)) : read; }
  seconds(conv, ctx) { const of = (l) => { const full = ctx.text(l.text), all = subtitlePages(full); return all.reduce((q, t, i) => q + this.spokenSeconds(l.speaker === 'hero' ? ctx.heroId : l.speaker, t, { page: i, pages: all.length, allPages: all, full, chapter: ctx.def && ctx.def.chapter }), 0); }; return conv.lines.reduce((s, l) => s + of(l), 0); }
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
const LAST_S = 15;          // the scene that ends a mission holds its pass for its own length and this, at most (lastScene)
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
    this.ctx.setMoon(true); this.ctx.setAir(null, true);          // (its own night: a mission that has no moon says so; and clear air)
    this.startCp = this.ctx.takeCheckpoint(def.start_stage);
    this.enterStage(def.start_stage);
    return true;
  }
  enterStage(stageId) {
    const ctx = this.ctx; const stage = ctx.def.stages.find((s) => s.id === stageId);
    if (!stage) { this.failMission('bad_stage', 'Mission error: no stage ' + stageId, false); return; }
    this.state = 'stage'; ctx.stageId = stageId; ctx.decideStage(false); ctx.stagesReached.add(stageId);
    this.warnLeft.clear(); this.hideHudTimers(); this.dialogue.kept = []; this.held = false; this.ending = null;          // (what was kept for a goal goes with its stage)
    if (stage.checkpoint || ctx.checkpointStage == null) {
      ctx.checkpointStage = stageId;            // the first stage is always a retry point
      if (stage.checkpoint) this.cp = ctx.takeCheckpoint(stageId);
    }
    this.hub.bus.emit('StageStarted', { missionId: ctx.def.id, stageId, checkpoint: !!stage.checkpoint });
    this.phase = 'entering';
    this.queue.start(stage.on_enter, ctx);
    if (this.ctx === ctx && this.state === 'stage' && this.phase === 'entering' && this.queue.idle && !(this.hub.dark && this.hub.dark())) this.beginObjectives();
    if (this.ctx === ctx && this.state === 'stage') this.updateHudTimers();
  }
  // a count-down stands still while he watches or answers what he came for: Vidura's farewell (41 s) at the end of a way of
  // 100 s let him leave before he had said goodbye.  Not for a talk on the way (params.during, params.at).
  // Nor does it run under the black bars of any other scene (barsOn, game.js), where it is not shown either.
  get inScene() {
    if (this.ending || (this.barsOn && this.barsOn())) return true; const e = this.dialogue.cur || this.dialogue.queue[0]; if (!e || this.phase !== 'running') return false; if (this.held && this.dialogue.cur && this.dialogue.cur.held != null) return true;
    return this.tracker.active.some((o) => o instanceof ConversationObjective && o.state === 'active' && !o.def.optional && o.convId === e.conv.id && P(o.def, 'at') == null && !P(o.def, 'during') && o.myTurn(true));
  }
  beginObjectives() { this.phase = 'running'; this.ctx.restored = false; this.ctx.decideStage(true); this.tracker.startStage(this.ctx.stage, this.ctx); }
  tick(dt) {
    let dark = !!(this.hub.dark && this.hub.dark(dt));          // (a stage that begins in the dark: no goal, no clock and no fail before he sees it, dark.js)
    if (this.state !== 'stage' || !this.ctx) { if (this.state === 'idle') this.dialogue.tick(dt); return; }
    const ctx = this.ctx;
    if (!this.ending) ctx.elapsed += dt; if (!dark && !(this.clockHeld && this.clockHeld()) && !this.inScene) ctx.tickTimers(dt); if (!dark) this.dialogue.tick(dt);        // (held: a small game covers the count-down; no words run while it is black)
    if (this.state !== 'stage' || this.ctx !== ctx) return;
    this.queue.pump(ctx); dark = !!(this.hub.dark && this.hub.dark()); if (dark) return;
    if (this.phase === 'entering' && this.queue.idle) this.beginObjectives();
    if (this.phase === 'running') { this.dialogue.atGoal(ctx); this.tracker.turnTo(this.dialogue.waitsFor(dt)); this.tracker.tick(dt); if (this.state !== 'stage' || this.ctx !== ctx) return; this.dialogue.atGoal(ctx); }
    this.updateHudTimers();
    if (this.phase !== 'exiting' && this.checkFails(dt)) return;
    if (this.phase === 'running') {
      const f = this.tracker.firstFailed;
      if (f) { this.failMission('objective_' + f.def.id, ctx.text({ key: 'fail.goal', en: 'You failed: ', hi: 'विफल: ' }) + ctx.text(f.def.hud), false); return; }
      if (this.tracker.complete && !(this.held = this.dialogue.holds(dt))) this.beginExit();
    }
    if (this.phase === 'exiting' && this.queue.idle && this.state === 'stage' && this.ctx === ctx && !this.lastScene(dt)) this.goNext();
  }
  beginExit() { this.phase = 'exiting'; this.tracker.stop(); this.queue.start(this.ctx.stage.on_exit, this.ctx); }
  // the scene that ends the mission (the last stage's on_exit begins it, or his last answer leads to it): the mission is passed
  // when it is over.  It was passed in the same moment, that took the scene's camera away, and the last words ran over the
  // hero's back.  Until then no clock runs, nothing fails and nobody hurts him (inScene); it ends with the scene or its skip,
  // and at the latest LAST_S after the time its words take.
  // (the outcome's own scene too: it is played here, before the pass, which would take its picture away: the last words of
  // the whole game were read over the open field, with the buttons on.  The ending he saw is the one he gets: pass() takes this one)
  lastScene(dt) {
    const c = this.ctx, D = this.dialogue;
    if (!c.shown && this.exitTo() === 'pass') { const o = c.outcome = this.outcomeOf(c); c.shown = new Set(); for (const a of (o && o.actions) || []) if (a.do === 'play_cutscene') { c.shown.add(a.conversation); runAction(a, c); } }
    const own = (id) => (c.shown && c.shown.has(id)) || (c.stage.on_exit || []).some((a) => /^play_/.test(a.do) && a.conversation === id) || (c.def.dialogue || []).some((d) => (d.choices || []).some((x) => x.then === id && c.choices.get(d.id) === x.id));
    const l = [D.cur, ...D.queue].filter((e) => e && e.ctx === c && e.conv.kind === 'cutscene' && own(e.conv.id));
    if (!l.length || this.exitTo() !== 'pass') { this.ending = null; return false; }
    if (!this.ending) this.ending = { t: 0, max: LAST_S + l.reduce((s, e) => s + D.seconds(e.conv, c), 0) };
    if ((this.ending.t += dt) < this.ending.max) return true;
    D.stopAll(); this.ending = null; return false;
  }
  // the hero's numbers and the mission's flags as they were at the checkpoint, while fn reads them for a save: a save keeps the
  // checkpoint and he plays the stage again.  With the numbers of now he got the Dharma of an answer twice (the page closed after it)
  atCheckpoint(fn) {
    const c = this.ctx, cp = this.cp || this.startCp; if (!c || !cp || (this.state !== 'stage' && this.state !== 'failed')) return fn();
    const F = this.hub.flags, now = [...c.flagOriginals.keys()].map((f) => [f, F.has(f), F.get(f)]), later = c.journal.slice(cp.journalMark || 0), put = (f, has, v) => { if (has) F.set(f, v); else F.delete(f); };
    for (const j of later) c.count(j, -1); for (const [f, orig] of c.flagOriginals) { const v = cp.flags.has(f) ? cp.flags.get(f) : orig; put(f, v !== undefined, v); }
    try { return fn(); } finally { for (const j of later) c.count(j, 1); for (const x of now) put(...x); }
  }
  // next: a stage id, or (like the C# parser) a list of branches {if, goto}; else the stage's branches
  exitTo() {
    const stage = this.ctx.stage; if (typeof stage.next === 'string') return stage.next;
    const b = (Array.isArray(stage.next) ? stage.next : stage.branches || []).find((x) => !x.if || this.ctx.eval(x.if)); return b ? b.goto : null;
  }
  goNext() {
    const stage = this.ctx.stage, target = this.exitTo(); this.ending = null;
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
      const ever = global && (f.when || {}).type !== 'player_dead';          // (his own death counts like a fail of the stage: after two of them he may skip it)
      if (!f.warn_first) { this.failMission(f.id, this.ctx.text(f.reason), ever); return true; }
      if (!this.warnLeft.has(key)) { this.warnLeft.set(key, f.warn_seconds ?? 0); this.hub.hud.showWarning(this.ctx.text(f.warn_first), f.warn_seconds ?? 0); continue; }
      const left = this.warnLeft.get(key) - dt;
      if (left <= 0) { this.failMission(f.id, this.ctx.text(f.reason), ever); return true; }
      this.warnLeft.set(key, left); this.hub.hud.showWarning(this.ctx.text(f.warn_first), left);
    }
    return false;
  }
  warnSecondsLeft(id) { return this.warnLeft.get('g:' + id) ?? this.warnLeft.get('s:' + id) ?? -1; }
  // global: never skipped (somebody he must protect or must not strike, the disguise, leaving); not his own death
  failMission(failId, reason, global) {
    const ctx = this.ctx; if (this.ending) return;          // (he has done it all: the last scene plays)
    this.state = 'failed'; this.cuesBack(); this.tracker.stop(); this.dialogue.stopAll(); this.queue.clear(); this.warnLeft.clear(); this.hideHudTimers();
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
  // the whole mission again, from its start (the fail card's Restart); the later checkpoint is forgotten
  restart() {
    if (this.state !== 'failed' || !this.ctx) return false;
    const cp = this.startCp; this.cp = null;
    this.restoreTo(cp);
    this.hub.bus.emit('MissionRetry', { missionId: this.ctx.def.id, stageId: cp.stageId });
    this.enterStage(cp.stageId);
    return true;
  }
  skip() {
    if (this.state !== 'failed' || !this.canSkip || !this.ctx) return false;
    const c = this.ctx; for (const o of c.stage.objectives || []) c.doneObjectives.add(o.id);
    this.state = 'stage'; this.canSkip = false; this.warnLeft.clear(); c.playerDead = c.lying = false; c.clocksForSkip();
    this.hub.bus.emit('MissionSkipped', { missionId: c.def.id, stageId: c.stageId });          // (the page gets him up and clears the field: skipped.js)
    this.beginExit(); if (this.queue.idle && !this.lastScene(0)) this.goNext();
    return true;
  }
  // the mood of the music and the camera are the player's again: at the end, a fail, a retry, a skip, and when a save is loaded
  cuesBack() { if (this.hub.cues) this.hub.cues.off(); }
  quit() { if (!this.ctx || (this.state !== 'failed' && this.state !== 'stage')) return false; this.endMission(false); return true; }
  restoreTo(cp) {
    const ctx = this.ctx; this.cuesBack();
    this.tracker.stop(); this.dialogue.stopAll(); this.queue.clear(); this.warnLeft.clear(); this.hideHudTimers(); this.clearBlips(ctx);
    for (const e of [...ctx.cleanup, ...ctx.past]) despawnEntity(e, this.hub);
    ctx.cleanup = []; ctx.past = []; ctx.restored = true;
    ctx.restoreCheckpoint(cp); ctx.checkpointStage = cp.stageId;
    // spawn what was there at the checkpoint, fresh, and give each its last task again
    for (const e of cp.entities) { const n = spawn(e.spawnAction, ctx); if (n) n.stage = null; }          // (null: the part that begins again may put the same thing there anew)
    const done = new Set();
    for (const e of cp.entities) if (e.lastTaskAction && !done.has(e.lastTaskAction)) { done.add(e.lastTaskAction); runAction(e.lastTaskAction, ctx); }
  }
  outcomeOf(ctx) { return (ctx.def.outcomes || []).find((o) => !o.when || ctx.eval(o.when)) || null; }
  pass() {
    const ctx = this.ctx; const def = ctx.def;
    this.state = 'passed';
    const result = { missionId: def.id, passed: true, medals: [], outcome: null, seconds: Math.round(ctx.elapsed) };
    for (const m of def.medals || []) if (m.check && ctx.eval(m.check)) result.medals.push(m.id);
    const outcome = ctx.shown ? ctx.outcome : this.outcomeOf(ctx);
    result.outcome = outcome ? outcome.id : null;
    this.applyRewards(def.rewards, ctx);
    if (outcome) { this.applyRewards(outcome.rewards, ctx); for (const a of outcome.actions || []) if (!(a.do === 'play_cutscene' && ctx.shown && ctx.shown.has(a.conversation))) runAction(a, ctx); }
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
    this.state = 'cleanup'; this.cuesBack(); this.ending = null; this.tracker.stop();
    if (!passed) this.dialogue.stopAll();
    this.queue.clear(); this.warnLeft.clear(); this.hideHudTimers(); this.clearBlips(ctx);
    this.hub.hud.setObjective(null); this.hub.hud.showWarning(null);
    const keep = passed ? (ctx.def.cleanup?.despawn_mission_entities === false ? null : new Set(ctx.def.cleanup?.keep || [])) : new Set();
    // (a passed mission's people walk off where the player sees them: comings.js; a failed one's go at once, the fail card is up)
    for (const e of ctx.cleanup) if (!keep || !keep.has(e.localId)) { if (keep) (passed && e.kind === 'npc' && this.hub.npcs.retire ? this.hub.npcs.retire(e.entityId) : passed && e.kind === 'prop' && this.hub.world.rests && this.hub.world.rests(e.entityId) || despawnEntity(e, this.hub)); }
    if (!passed) for (const e of ctx.past) despawnEntity(e, this.hub);
    if (!passed && this.startCp) ctx.restoreCheckpoint(this.startCp);
    if (passed && ctx.def.player && !ctx.def.player.keep_loadout_after) for (const i of ctx.def.player.loadout || []) this.hub.inventory.take(i, 1);
    if (!passed && !this.lastResult) this.lastResult = { missionId: ctx.def.id, passed: false, failId: 'quit' };
    ctx.setAir(null);          // (won, lost for good or left: the air is clear again)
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
