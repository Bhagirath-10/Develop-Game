// Who goes with the player stands beside him when a mission goes on from a checkpoint: after Retry, Skip or a loaded game.
// The checkpoint makes everybody anew at the place where he first came in (mission.js restoreTo), and a companion was often
// kilometres away then: his line was not said, he came late or not at all.  In a run without a fail nothing here is done.
//   With him by the story: his last task before the checkpoint is follow_player; or the last goal before it was to escort
//   him or to drive with him.
//   At the checkpoints of the list PLACES everybody else who stood quietly stands there again, where he stood then, and not where he first came
//   in: Krishna was 9 km off after a loaded game, his scene on empty white ground, and the last goal of ch17 led the player
//   all the way back to Bhima.  The checkpoint (and so the save) keeps his place for it: `place` at his entry in its list.
//   Foes, who runs, rides, swims, lies or is carried, animals and things come back where the mission puts them.
import * as THREE from 'three';
import { roleOf } from './acting_rules.js';
import { LYING } from './bearing.js';
import { tooDeep, ANKLE } from './dry_ground.js';
import { goalsOf } from './mission.js';

const flat = (v) => new THREE.Vector3(v.x, 0, v.z);
const BIG = /chariot|cart|wagon|elephant|horse|cattle|herd|_x\d+$/;          // wheels, animals and groups need more room
// ways round him, from where he looks: at his sides first, then behind to either side; never between him and the camera
const ROUND = [1.6, -1.6, 2.1, -2.1, 1.25, -1.25, 2.5, -2.5];

const ROOM = 0.35;          // from his middle to a wall (m); in the built towns 0.3 more (main.js wallAhead)

// the people and things of the mission (its own list) who are with the player at a checkpoint
export function companions(ctx) {
  const before = [...ctx.stagesReached].filter((id) => id !== ctx.stageId).pop(), stage = ctx.def.stages.find((s) => s.id === before);
  const last = stage && goalsOf(ctx, stage).filter((o) => !o.optional).pop(), p = (last && last.params) || {}, led = new Set();
  if (last && last.type === 'escort') for (const t of [last.target, ...(p.group || []), ...(p.walkers || []), ...(p.chain || [])]) if (t) led.add(t);
  // (his own chariot too, where the next goal is a thing to do on it: the wheel to be changed was 340 m away after Retry.  To drive on, it is brought to him anyway)
  const now = ctx.def.stages.find((x) => x.id === ctx.stageId); if (last && last.type === 'drive_chariot' && /^obj_/.test(last.target || '') && now && goalsOf(ctx, now).some((o) => !o.optional && o.target === last.target && !/^(drive_chariot|race)$/.test(o.type))) led.add(last.target);
  if (last && /^(escort|drive_chariot)$/.test(last.type)) for (const t of [p.passenger].flat()) if (typeof t === 'string') led.add(t);
  return ctx.cleanup.filter((e) => {
    const t = e.lastTaskAction ? e.lastTaskAction.task : e.spawnAction && e.spawnAction.task; if (t === 'follow_player') return true;
    if (!led.has(e.localId) && !led.has(e.npcId)) return false;
    return !t || t === 'idle' || (t === 'walk_to' && !!last.location && e.lastTaskAction.location === last.location);
  });
}

export const BACK_M = 15;          // (nearer to where he comes back anyway: left alone)
const WORTH_M = 11, OFF_M = 4;          // so far from where he came in is worth writing down; so far from his place a free spot may be
// where the places count: null everywhere, or a Set of '<mission>/<checkpoint>'.  These four first: there the player had kilometres to go
// back, or his scene lay on empty white ground
export const PLACES = { only: new Set(['ch17_the_jewel_p/the_jewel', 'side_re_cattle_thief/judge', 'ch18_the_caravan_from_dwaraka/indraprastha', 'ch18_the_forest_fire/farewell']) };
const counts = (ctx, id) => !PLACES.only || PLACES.only.has(`${ctx.def.id}/${id}`);

// does he stand quietly, one whose place is worth keeping?
export function quiet(x, g) {
  if (!x || !x.pos || x.gone || x.retired || x.down || x.dead || x.fled || x.flight || x.borne || x.heldDown || x.arrowBed || x.inBoat || x.round || x.leftPost) return false;
  if (x.mountObj || x.rideOn || x.raceCar || x.carFor || x.racePace != null || x.reins || x.mounted || x.animalObj || x.folk || x.hostileFor || LYING.test(x.model || '')) return false;
  if (/^(flee|fight_player|follow_player|sleep|lie|go_home)/.test(x.task || '')) return false;
  const R = roleOf(x.model, x.localId, x.npcId); if (R.animal || R.mount || R.aboard) return false;
  const S = g.sys; if (S && ((S.isFoe && S.isFoe(x)) || (S.aboard && S.aboard.on && S.aboard.on.has(x)))) return false;
  return !(g.ground && tooDeep(g, x.pos, ANKLE));
}
// is he one to be fought in this stage, or sent against the player as it begins?
const foeThere = (ctx, e) => { const s = ctx.stage; return !!s && ((s.objectives || []).some((o) => [o.type === 'defeat' ? o.target : null, (o.params || {}).attackers, (o.params || {}).threat].flat().some((t) => typeof t === 'string' && ctx.matches(t, e.entityId, e.npcId, null))) || (s.on_enter || []).some((a) => a.do === 'set_npc_task' && a.task === 'fight_player' && ctx.matches(a.id, e.entityId, e.npcId, null))); };

export class Beside {
  constructor(g) {
    this.g = g; this.next = false; this.count = 0; this.back = null; this.set = 0;
    // Retry, Restart and a loaded save all come by the runner's restoreTo (it is made after this one: asked for as a mission starts)
    g.bus.on('MissionStarted', () => { const R = g.runner; this.back = null; if (this.asked === R) return; this.asked = R; const to = R.restoreTo; R.restoreTo = (cp) => { to.call(R, cp); this.back = cp; }; });
    g.bus.on('MissionFailed', () => { this.next = true; }); g.bus.on('MissionRetry', () => { this.next = true; }); g.bus.on('MissionEnded', () => { this.next = false; });
    // (before the stage's own actions: they have the last word)
    g.bus.on('StageStarted', () => { const cp = this.back; this.back = null; if (cp) this.places(cp); if (this.next) { this.next = false; this.gather(); } this.note(cp); });
  }
  // the checkpoint just taken: where they stand now, also one who was fetched for a scene (he had gone on with the caravan since, and
  // the place he was fetched from lay 21 km back) (km, height, turn; the last number: he was walking to a place, and walks on from here).  After
  // Retry it is the same checkpoint: the same places
  note(from) {
    const g = this.g, R = g.runner, ctx = R.ctx, cp = R.cp; if (!ctx || !cp || cp.stageId !== ctx.stageId || !counts(ctx, cp.stageId)) return;
    if (from) { const old = new Map(from.entities.filter((e) => e.place).map((e) => [e.spawnAction, e.place])); for (const e of cp.entities) if (old.has(e.spawnAction)) e.place = old.get(e.spawnAction); return; }
    const now = ctx.cleanup.filter((e) => !e.past); cp.entities.forEach((e, i) => {
      const x = e.kind === 'npc' && now[i] && now[i].spawnAction === e.spawnAction ? g.npcs.get(now[i].entityId) : null; if (!quiet(x, g)) return;
      const at = x.pos, k = g.f0ToKm(at), first = e.spawnAction.location && ctx.resolveLocation(e.spawnAction.location), m = (p) => Math.hypot(p.x - k.x, p.y - k.y) * 1000;
      if (first && m(first) < WORTH_M) return; const walks = x.task === 'walk_to';
      e.place = [+k.x.toFixed(5), +k.y.toFixed(5), +(at.y || 0).toFixed(2), +(x.yaw || 0).toFixed(2), ...(walks ? [1] : [])];
    });
  }
  // back at the checkpoint: whoever stood quietly elsewhere stands there again
  places(cp) {
    const g = this.g, ctx = g.runner.ctx; if (!ctx || !counts(ctx, cp.stageId)) return;
    for (const c of cp.entities) {
      const P = c.place; if (!Array.isArray(P) || P.length < 4 || !P.every(Number.isFinite)) continue;
      const e = ctx.cleanup.find((q) => !q.past && q.spawnAction === c.spawnAction), x = e && g.npcs.get(e.entityId); if (!x || x.gone || foeThere(ctx, e)) continue;
      const to = g.kmToF0({ x: P[0], y: P[1] }); to.y = P[2]; if (flat(to).distanceTo(flat(x.pos)) <= BACK_M) continue;
      const at = this.good(to); if (!at) continue;
      x.path = null; x.way = null; x.farT = 0; x.speed = 0; x.yaw = P[3]; g.sys.moveThing(x, at); if (x.home) x.home.copy(at);
      if (!P[4] && /^(walk_to|flee)$/.test(x.task || '')) { x.task = null; x.taskArgs = null; }          // (that way was behind him: it does not lead him off again)
      if (g.settled) g.settled.put(x, 'npc'); this.set++;
    }
  }
  // his own place or free, dry ground beside it; the place itself where the ground is still to come (settled.js looks again)
  good(to) {
    const g = this.g; if (g.world.heightAt(g.sceneOf(to), false) === null) return to;
    const p = g.onGround((g.spot ? g.spot(to.clone(), 3, 0.5) : g.free(to.clone(), 3, 0.5))); return flat(p).distanceTo(flat(to)) > OFF_M || Math.abs(p.y - to.y) > 1.6 || tooDeep(g, p, ANKLE) || (g.spot && !g.beingCleared(p) && this.atWall(p)) ? null : p;
  }
  gather() {
    const g = this.g, ctx = g.runner.ctx; if (!ctx) return; const taken = [], hero = g.heroF0();
    for (const e of companions(ctx)) {
      const x = g.npcs.get(e.entityId) || g.props.get(e.entityId); if (!x || !x.pos || x.gone || x.down || x.dead) continue;
      const big = BIG.test(x.model || ''), near = flat(x.pos).distanceTo(flat(hero)); if (near < (big ? 8 : 5) && !taken.some(([q]) => flat(q).distanceTo(flat(x.pos)) < 1)) { taken.push([x.pos, big]); continue; }
      const at = this.spot(hero, big, taken); if (!at) continue;          // (no room for a chariot here: he has it where it stood)
      x.path = null; x.way = null; x.farT = 0; x.yaw = g.state.yaw; g.sys.moveThing(x, at); taken.push([at, big]); this.count++;
    }
  }
  // is a wall, all round him, nearer than a man's own room?
  atWall(p) {
    const g = this.g; if (!g.c.wallAhead) return false; const o = g.sceneOf(p);
    for (let k = 0; k < 8; k++) if (g.c.wallAhead(o, new THREE.Vector3(Math.sin(k * Math.PI / 4), 0, Math.cos(k * Math.PI / 4)), ROOM)) return true;
    return false;
  }
  // free, dry ground 2 to 4 m from him (5 to 6 m for a chariot) with no wall between, apart from who stands there already
  spot(hero, big, taken) {
    const g = this.g, low = (p) => Math.min(0.6, g.world.heightAt(g.sceneOf(p), false) ?? 0.6), deep = low(hero) - 0.1; if (deep < 0) return null;          // (the water is at 0.65: dry, or no deeper than he stands himself; he swims: nobody is put into the water)
    for (const r of big ? [5, 6] : [2.4, 3.2, 4]) for (const a of ROUND) {
      const w = g.state.yaw + a, d = new THREE.Vector3(Math.sin(w), 0, Math.cos(w)), p = g.onGround(g.free(hero.clone().addScaledVector(d, r), big ? 1.5 : 0.8, big ? 2.2 : 0.5));
      const m = flat(p).distanceTo(flat(hero)); if (m < (big ? 4 : 1.8) || m > (big ? 7.5 : 4.8) || Math.abs(p.y - hero.y) > 1.6 || low(p) < deep) continue;
      if (this.atWall(p)) continue;          // (free() found nothing open there: it gives the asked spot itself back)
      if (taken.some(([q, b]) => flat(q).distanceTo(flat(p)) < (big || b ? 3.2 : 1.1))) continue;
      const way = flat(p).sub(flat(hero)).normalize(); if (g.c.wallAhead && g.c.wallAhead(g.sceneOf(hero), way, m)) continue;
      return p;
    }
    return null;
  }
}
