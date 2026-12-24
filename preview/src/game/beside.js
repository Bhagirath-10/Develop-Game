// Who goes with the player stands beside him when a mission goes on from a checkpoint: after Retry, Skip or a loaded game.
// The checkpoint makes everybody anew at the place where he first came in (mission.js restoreTo), and a companion was often
// kilometres away then: his line was not said, he came late or not at all.  In a run without a fail nothing here is done.
//   With him by the story: his last task before the checkpoint is follow_player; or the last goal before it was to escort
//   him or to drive with him.  Everybody else stays where the mission puts him.
import * as THREE from 'three';

const flat = (v) => new THREE.Vector3(v.x, 0, v.z);
const BIG = /chariot|cart|wagon|elephant|horse|cattle|herd|_x\d+$/;          // wheels, animals and groups need more room
// ways round him, from where he looks: at his sides first, then behind to either side; never between him and the camera
const ROUND = [1.6, -1.6, 2.1, -2.1, 1.25, -1.25, 2.5, -2.5];

const ROOM = 0.35;          // from his middle to a wall (m); in the built towns 0.3 more (main.js wallAhead)

// the people and things of the mission (its own list) who are with the player at a checkpoint
export function companions(ctx) {
  const before = [...ctx.stagesReached].filter((id) => id !== ctx.stageId).pop(), stage = ctx.def.stages.find((s) => s.id === before);
  const last = stage && (stage.objectives || []).filter((o) => !o.optional).pop(), p = (last && last.params) || {}, led = new Set();
  if (last && last.type === 'escort') for (const t of [last.target, ...(p.group || []), ...(p.walkers || []), ...(p.chain || [])]) if (t) led.add(t);
  // (his own chariot too, where the next goal is a thing to do on it: the wheel to be changed was 340 m away after Retry.  To drive on, it is brought to him anyway)
  const now = ctx.def.stages.find((x) => x.id === ctx.stageId); if (last && last.type === 'drive_chariot' && /^obj_/.test(last.target || '') && now && (now.objectives || []).some((o) => !o.optional && o.target === last.target && !/^(drive_chariot|race)$/.test(o.type))) led.add(last.target);
  if (last && /^(escort|drive_chariot)$/.test(last.type)) for (const t of [p.passenger].flat()) if (typeof t === 'string') led.add(t);
  return ctx.cleanup.filter((e) => {
    const t = e.lastTaskAction ? e.lastTaskAction.task : e.spawnAction && e.spawnAction.task; if (t === 'follow_player') return true;
    if (!led.has(e.localId) && !led.has(e.npcId)) return false;
    return !t || t === 'idle' || (t === 'walk_to' && !!last.location && e.lastTaskAction.location === last.location);
  });
}

export class Beside {
  constructor(g) {
    this.g = g; this.next = false; this.count = 0;
    g.bus.on('MissionFailed', () => { this.next = true; }); g.bus.on('MissionRetry', () => { this.next = true; }); g.bus.on('MissionEnded', () => { this.next = false; });
    g.bus.on('StageStarted', () => { if (this.next) { this.next = false; this.gather(); } });          // (before the stage's own actions: they have the last word)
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
