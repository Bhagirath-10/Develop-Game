// Never a stuck mission.  Solid bodies have a price: one who is led, escorted, follows or walks to a mission's place
// can be held up for good by a wall, a body or a prop he does not get round (the test robot showed it: ch17, the
// charioteer behind a house wall, "waiting for npc_daruka" for ever).  Whoever steers him (the way finder) has the
// first seconds.  Here is the guard behind every steering, in one place (systems.js step, the one walk of the
// mission's people): he makes no headway for HOLD seconds -> he is let through as soon as the player does not look
// (out of the picture, behind a wall, far off): set on the next free spot on his way past what held him, else at his
// goal's free spot.  Looked at all the time, he is let through after LAST seconds all the same.
import { wallBetween } from './player/sight.js';

export const HOLD = 4, LAST = 14;
const MOVED = 0.7;              // less than this in HOLD seconds is no headway (m)
const SIGHT = 40;               // further from the hero than this nobody watches him (m)

export class Headway {
  constructor(g) { this.g = g; this.counts = { held: 0, unseen: 0, last: 0 }; this.log = []; }
  // does the player see the point p (frame 0, feet)?
  seen(p) {
    const g = this.g, hero = g.heroF0(); const dx = p.x - hero.x, dz = p.z - hero.z;
    if (dx * dx + dz * dz > SIGHT * SIGHT) return false;
    const a = g.sceneOf(p), cam = g.camera;
    if (cam && !(g.autopilot && g.autopilot.on)) {
      const e = cam.matrixWorld.elements; const fx = -e[8], fz = -e[10]; const tx = a.x - cam.position.x, tz = a.z - cam.position.z; const tl = Math.hypot(tx, tz), fl = Math.hypot(fx, fz);
      // outside the picture's width (and a little more): behind the lens or beside it
      if (tl > 1.5 && fl > 0.2) { const half = Math.atan(Math.tan(((cam.fov || 55) * Math.PI) / 360) * (cam.aspect || 1.78)) + 0.15; if ((fx * tx + fz * tz) / (tl * fl) < Math.cos(half)) return false; }
    }
    return !wallBetween(g.c.wallAhead, g.sceneOf(hero), a);
  }
  // n walks to goal (frame 0) and stops stopAt before it; called each step he wants to walk.  true: he was set on.
  watch(n, goal, dt, stopAt = 0) {
    if (!(dt > 0) || n.rig === undefined || n.down || n.dead) return false;
    const g = this.g, now = this.now || 0; let H = n._hw;
    if (!H || this.tick - H.tick > 30) H = n._hw = { x: n.pos.x, z: n.pos.z, t: 0, tick: this.tick };
    H.tick = this.tick;
    if (Math.hypot(n.pos.x - H.x, n.pos.z - H.z) > MOVED) { H.x = n.pos.x; H.z = n.pos.z; H.t = 0; return false; }
    H.t += dt;
    if (H.t < HOLD) return false;
    if (H.t - dt < HOLD) this.counts.held++;
    // (a foe who waits his turn behind his fellows, a few steps from the hero, is not stuck: he is left where he is)
    const last = H.t >= LAST && !(n.task === 'fight_player' && Math.hypot(goal.x - n.pos.x, goal.z - n.pos.z) < 8);
    if (!last && (this.seen(n.pos) || (H.t * 2 | 0) === ((H.t - dt) * 2 | 0))) return false;      // (asked twice a second)
    const to = this.spot(n, goal, stopAt); if (!to) { if (last) H.t = HOLD; return false; }
    if (!last && this.seen(to)) return false;                   // he does not pop up before the player's eyes either
    // (for the tests: what held him: a wall or prop a step ahead, a body, or nothing that is seen)
    const sol = g.solid, dx = goal.x - n.pos.x, dz = goal.z - n.pos.z, dl = Math.hypot(dx, dz) || 1; let why = { dist: Math.round(dl * 10) / 10, task: n.task || (n.escort ? 'escort' : n.lead ? 'lead' : ''), stage: g.runner && g.runner.ctx ? g.runner.ctx.stageId : null, blocked: Math.round((n.blocked || 0) * 10) / 10, tile: g.world.heightAt(g.sceneOf(n.pos), false) !== null, y: Math.round(n.pos.y * 10) / 10, way: n.way ? (n.way.none ? 'none' : n.way.straight ? 'straight' : n.way.path ? 'path' : 'asks') : '' };
    if (sol && sol.on) { const q = g.sceneOf(n.pos); q.x += (dx / dl) * 0.6; q.z += (dz / dl) * 0.6; why.held = !sol.clearAt(q, { self: n, people: false }) ? 'wall or prop' : !sol.clearAt(q, { self: n }) ? 'a body' : 'nothing seen'; }
    { const at = g.sceneOf(n.pos), dir = at.clone().set(dx / dl, 0, dz / dl), nx = at.clone().addScaledVector(dir, 0.3); const r = [];
      if (g.c.wallAhead && g.c.wallAhead(at, dir, 0.6)) r.push('wall'); if (g.c.treeAt && g.c.treeAt(nx, 0.3)) r.push('tree');
      const gy = g.world.heightAt(nx, false), g0 = g.world.heightAt(at, false); if (gy !== null && gy < 0.15 && (g0 === null || gy < g0)) r.push('water rule (ground ' + gy.toFixed(2) + ')');
      const hp = g.heroF0(); for (const m of [{ pos: hp, id: 'hero' }, ...g.npcs.values()]) if (m !== n && !m.gone && Math.hypot(m.pos.x - n.pos.x - (dx / dl) * 0.3, m.pos.z - n.pos.z - (dz / dl) * 0.3) < 0.75) r.push('person ' + (m.localId || m.npcId || m.id));
      why.rules = r.join(', '); }
    g.placeNpc(n, g.onGround(to)); n.blocked = 0; n.way = null; n._hw = null;
    this.counts[last ? 'last' : 'unseen']++; if (this.log.length < 40) this.log.push({ who: n.localId || n.npcId || n.id, t: Math.round(now), last, ...why });
    return true;
  }
  // the next free spot on his straight way past what holds him (3 to 25 m on), else the free spot at his goal
  // (with the way finder: on his own way, ways.js past(); no way, no spot: nobody is set down behind a wall)
  spot(n, goal, stopAt) {
    const g = this.g, sol = g.solid, W = g.sys && g.sys.ways; const dx = goal.x - n.pos.x, dz = goal.z - n.pos.z; const len = Math.hypot(dx, dz); if (len < 1e-3) return null;
    const end = Math.max(0, len - Math.max(stopAt, 0.9)); const p = n.pos.clone();
    const free = (q) => { if (!sol || !sol.on) return true; const s = g.sceneOf(q); const y = g.world.heightAt(s, false); if (y !== null) s.y = y; return sol.clearAt(s, { self: n }); };
    if (W && W.on) return W.past(n, goal, stopAt, free);
    for (const d of [3, 4.5, 6, 8, 11, 15, 20, 25]) { if (d >= end) break; p.set(n.pos.x + (dx / len) * d, n.pos.y, n.pos.z + (dz / len) * d); if (free(p)) return p; }
    p.set(n.pos.x + (dx / len) * end, goal.y, n.pos.z + (dz / len) * end);
    if (free(p)) return p;
    if (sol && sol.on) { const s = g.sceneOf(p); const y = g.world.heightAt(s, false); if (y !== null) s.y = y; return sol.safeSpot(s, { self: n, maxR: 6 }).sub(g.root.position); }
    return p;
  }
  frame(t) { this.tick = (this.tick || 0) + 1; this.now = t; }
}
