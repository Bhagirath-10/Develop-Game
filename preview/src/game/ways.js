// The ways of the people: whoever walks somewhere by himself goes round walls, houses, moats and deep water and
// through the gates and streets.  (They walked straight at their goal, slid along what was in the way and, held up for
// two seconds, went through it: a companion through the town wall, a watchman out of a house's side.)
//   walk(n, goal, dt, speed, stopAt)   one step of a mission person or a walking thing (systems.js step(), so everybody:
//                                      the led, the escorted, companions, foes, the watch, those who walk to a place)
//   follow(n, hero, dt, gap, speed)    one who keeps by the player (systems.js keepNear) and is far behind
//   turn(key, pos, goal, dt)           the next corner on the way for anything else that moves (the called horse)
//   planNow(a, b, swim)                a whole way at once (km): the test's own player (autopilot.js), a road cut short
// The rule: seen, nobody passes a wall, ever.  One who makes no headway for 5 s looks for his way again, then steps
// aside; only when the player sees neither him nor the spot is he moved on, along his way.
// Cheap: one straight look every half second a person; a way is planned only when that look meets a wall or water, one
// at a time for all of them, 1.5 ms a step (nav_land.js, nav.js), and is kept while its end can be led on to the goal.
import * as THREE from 'three';
import { WayPlan, wallsOf, DEEP_Y } from './ways_land.js';
import { Nav } from './nav.js';
import { TileWays } from './ways_tile.js';
import { inPicture } from './comings.js';

const LOOK_S = 0.55, STUCK_S = 5, ASIDE_S = 1.2, FAIL_S = 6, NEAR_M = 0.8;
const BUDGET_MS = 1.5, BUDGET_TEST_MS = 12;
const BROOK_M = 6, LEAD_S = 45, LEAD_M = 5, LEAD_R = 12;          // so wide a strip of deep water is waded; when one who leads or is escorted and gets nowhere is moved on
const NEAR_BY_M = 40, NO_WALLS_S = 30;                // so long, at the most, those who follow wait for the walls of a town where he is
const ROAD_M = 60;                    // so far back on his own track one who has caught up may stand
const LOOK_M = 30;                    // so far a level look over a tile's ground is trusted
const SHOULDER = 0.3;                 // a felt way has this much room to both sides (m)
const AFLOAT = /boat|raft|ferry|dugout|barge|canoe|float/i;          // things that go on the water: their way is the water
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();

export class Ways {
  constructor(g) {
    this.g = g; this.on = true; this.shun = []; this.walls = wallsOf(g.world); this.planner = new WayPlan(g.world, this.walls, g.world.tiles && g.world.tiles.values ? new TileWays(new Nav(g.world), (a, b) => this.roomy(this.f0(a), this.f0(b)), (a, b) => this.leave(this.g.onGround(new THREE.Vector3(this.f0(a).x, 0, this.f0(a).z)), this.g.onGround(new THREE.Vector3(this.f0(b).x, 0, this.f0(b).z)))) : null);
    this.queue = []; this.job = null; this.t = 0;
    this.counts = { plans: 0, none: 0, held: 0, aside: 0, moved: 0, rejoined: 0, swam: 0 }; this.ms = 0; this.noWay = [];
  }
  km(p) { return this.g.f0ToKm(p); }
  f0(k) { return { x: (k.x - this.g.origin0.x) * 1000, z: -(k.y - this.g.origin0.y) * 1000 }; }
  onTile(k) { const e = this.g.world.tileAt(k.x, k.y); return !!(e && e.collider); }
  // may one go straight from a to b (frame 0)?  the land's walls and deep water, a built tile's collider
  clear(a, b, pad = 0.55, swim = false) {
    const A = this.km(a), B = this.km(b); if (!this.walls.clear(A, B, pad, swim)) return false;
    const w = this.g.c && this.g.c.wallAhead; if (!w || (!this.onTile(A) && !this.onTile(B))) return true;
    const len = d2(a, b); if (len < 0.05) return true; if (!swim && this.tileRiver(a, b, len)) return false;
    // (a long look goes along the ground, piece by piece: a level one ran under a town's gate that stands a metre higher)
    if (len > LOOK_M) { const n = Math.ceil(len / (LOOK_M * 0.8)), at = (i) => (i ? this.g.onGround(new THREE.Vector3(a.x + (b.x - a.x) * i / n, a.y ?? 0, a.z + (b.z - a.z) * i / n)) : a); let p = a; for (let i = 1; i <= n; i++) { const q = at(i); if (!this.clear(p, q, pad, true)) return false; p = q; } return true; }
    const dir = _d.set((b.x - a.x) / len, 0, (b.z - a.z) / len);
    if (this.onTile(A) && w(this.g.sceneOf(_a.set(a.x, a.y ?? 0, a.z)), dir, len)) return false;
    return !(this.onTile(B) && w(this.g.sceneOf(this.g.onGround(new THREE.Vector3(b.x, a.y ?? 0, b.z))), dir.negate(), len));          // (back too: a collider's faces are seen from one side only)
  }
  // from where he stands, maybe pressed against a wall, to b: nothing before him, and from half a metre on nothing either way
  leave(a, b) {
    if (this.clear(a, b, 0.2, true)) return true; const l = d2(a, b), w = this.g.c && this.g.c.wallAhead; if (!w || l < 0.9) return false; const k = 0.5 / l, m = this.g.onGround(new THREE.Vector3(a.x + (b.x - a.x) * k, a.y, a.z + (b.z - a.z) * k));
    const d = new THREE.Vector3((b.x - a.x) / l, 0, (b.z - a.z) / l); return !w(this.g.sceneOf(a.clone()), d, 0.5) && !w(this.g.sceneOf(m.clone()), d.clone().negate(), 0.2) && this.clear(m, b, 0.2, true);          // (the short look back: a wall between, of which only the far face is seen)
  }
  // the same for a way felt on the tiles, with room for his shoulders: a line that brushed a corner was a way in the plan,
  // and he stood before that corner for good
  roomy(A, B) {
    const l = Math.hypot(B.x - A.x, B.z - A.z) || 1, x = (B.z - A.z) / l * SHOULDER, z = -(B.x - A.x) / l * SHOULDER, at = (p, s) => this.g.onGround(new THREE.Vector3(p.x + x * s, 0, p.z + z * s));
    for (const s of [0, 1, -1]) if (!this.clear(at(A, s), at(B, s), 0.2, true)) return false; return !this.ledge(at(A, 0), at(B, 0)) && !this.trunk(A, B);
  }
  // a ledge higher than a step (0.65 m) but under the height the walls are asked at (0.75 m): nobody steps up it, and a cart, a
  // horse or one who is led is not sent down it either
  ledge(a, b) {
    const w = this.g.c && this.g.c.wallAhead, l = d2(a, b); if (!w || l < 0.05) return false; const dir = _d.set((b.x - a.x) / l, 0, (b.z - a.z) / l), low = (p) => { const q = this.g.sceneOf(p.clone()); q.y -= 0.08; return q; };
    return !!((this.onTile(this.km(a)) && w(low(a), dir, l)) || (this.onTile(this.km(b)) && w(low(b), dir.negate(), l)));
  }
  // deep water of a built tile on the way (the land's own: ways_land.js)
  tileRiver(a, b, len) {
    const g = this.g, y = (t) => g.world.heightAt(g.sceneOf(_a.set(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t)), false); if (len < 1.5) { const h = y(1); return h !== null && h < DEEP_Y && !((h2) => h2 !== null && h2 < DEEP_Y)(y(0)); }
    const n = Math.min(20, Math.ceil(len / 7)); let dry = false; for (let i = 0; i <= n; i++) { const h = y(i / n); if (h === null || h >= DEEP_Y) dry = true; else if (dry) return true; }
    return false;
  }
  // does this one step go into a wall or from the bank into deep water?
  bars(a, b, swim) { if (!swim && b.y < DEEP_Y && a.y >= DEEP_Y) return true; const A = this.km(a), B = this.km(b); return !!this.walls.cross(A, B, 0.12) || (!swim && this.walls.wet(B.x, B.y) && !this.walls.wet(A.x, A.y)); }
  seen(p) { const g = this.g; return inPicture(g.c && g.c.camera, g.sceneOf(new THREE.Vector3(p.x, p.y ?? 0, p.z)), 1, 80); }
  // the same and some 9 degrees more to every side: nobody is set on so near to the edge of the picture that the next small turn
  // of the camera shows him elsewhere (a companion was, 4 m, two steps beside it: doc 21 A9)
  nearlySeen(p) { const g = this.g, c = g.c && g.c.camera, q = g.sceneOf(new THREE.Vector3(p.x, p.y ?? 0, p.z)); return !!c && (this.seen(p) || inPicture(c, q, 1 + 0.16 * c.position.distanceTo(q), 80)); }

  // ------------------------------------------------------------------ the planning: one at a time, a little a step
  tick(dt) { this.t += dt; const auto = this.g.autopilot && this.g.autopilot.on; if (this.job || this.queue.length) this.pump(auto ? BUDGET_TEST_MS : BUDGET_MS); }
  ask(n, from, goal, swim) {
    const w = n.way; if (w.asked) return; w.asked = true; w.since = 0;
    this.queue.push({ n, w, from: this.km(from), goal: { x: goal.x, y: goal.y, z: goal.z }, to: this.km(goal), swim });
  }
  pump(ms) {
    const t0 = performance.now();
    while (this.job || this.queue.length) {
      if (!this.job) { const q = this.queue.shift(); if (q.n.gone || q.n.way !== q.w) { q.w.asked = false; continue; } q.run = this.planner.plan(q.from, q.to, { swim: q.swim }); this.job = q; this.counts.plans++; }
      let r; try { r = this.job.run.next(); } catch (e) { this.error = String(e && e.message); r = { done: true, value: null }; }
      if (r.done) { const q = this.job; this.job = null; this.got(q, r.value); }
      if (performance.now() - t0 > ms) break;
    }
    this.ms = performance.now() - t0;
  }
  got(q, r) {
    const w = q.w; w.asked = false; if (q.n.way !== w) return;
    if (r && !r.ok && !q.swim && !this.dry(q.n)) { w.swim = true; this.counts.swam++; this.ask(q.n, q.n.pos, q.goal, true); return; }       // no dry way: he swims it, as the player does
    w.fails = r && r.ok ? 0 : (w.fails || 0) + 1; w.none = !(r && r.ok); w.loose = !!(r && r.ok && r.loose); w.failAt = this.t; if (w.none) { this.counts.none++; if (this.noWay.length < 40) this.noWay.push({ id: q.n.npcId || q.n.localId || q.n.id, why: r ? r.why : 'error', from: q.from, to: q.to }); }
    // (no way and not a step nearer: he waits, and looks again after a while)
    w.path = r ? r.path.slice(1).map((k) => this.f0(k)) : null; if (w.none && w.path && !w.path.some((p) => d2(p, q.n.pos) > 1)) w.path = null; w.goal = q.goal;
    w.more = !!(r && r.more); w.short = r && r.ok && !r.more ? Math.hypot(r.end.x - q.to.x, r.end.y - q.to.y) * 1000 : 0; w.at = false; w.look = 0.2;
  }
  // foes and the watch do not swim after him: he may be lost
  dry(n) { return !!(n.watch || n.task === 'fight_player' || (this.g.sys.isFoe && !this.g.sys.isProp(n) && this.g.sys.isFoe(n))); }

  // ------------------------------------------------------------------ the next corner: { x, z }, the goal itself, or null (wait)
  turn(n, pos, goal, dt) {
    let w = n.way; if (!w || (w.px !== undefined && Math.hypot(w.px - pos.x, w.pz - pos.z) > 4)) w = n.way = { look: 0, since: 9, path: null, straight: false };          // (put somewhere else: anew)
    w.px = pos.x; w.pz = pos.z; w.look -= dt; w.since += dt; const off = w.goal ? d2(w.goal, goal) : 1e9;
    if (w.look <= 0 || (off > 6 && !w.path && !w.straight)) {
      w.look = LOOK_S * (0.8 + Math.random() * 0.4); const far = d2(pos, goal);
      if (far < 160 && this.clear(pos, goal, 0.55, w.swim)) { w.straight = true; w.path = null; w.none = w.loose = false; w.at = false; w.fails = 0; w.goal = { x: goal.x, z: goal.z }; if (w.swim && !this.walls.river(this.km(pos), this.km(goal)) && !this.walls.wet(this.km(pos).x, this.km(pos).y)) w.swim = false; }
      else {
        w.straight = false; const p = w.path, end = p && p.length ? p[p.length - 1] : null;
        if (end && !w.none && !w.more && off > 1.5 && p.length < 16 && far < 160 && this.clear({ x: end.x, y: pos.y, z: end.z }, goal, 0.55, w.swim)) { p.push({ x: goal.x, z: goal.z }); w.goal = { x: goal.x, z: goal.z }; w.short = 0; }
        else if ((!p || off > Math.max(2.5, far * 0.12)) && !w.asked && w.since > 1.4 && !(w.none && off < 12 && this.t - w.failAt < FAIL_S)) this.ask(n, pos, goal, w.swim);
        else if (!p && w.none && !w.asked && this.t - w.failAt > FAIL_S * Math.min(5, w.fails || 1)) this.ask(n, pos, goal, w.swim);
        // (one who comes with the player and whose way ended metres short of him looks again after a while: the led bull stood
        // round the corner for good while the player stood and waited for him)
        else if (w.at && w.short > 2.5 && (n.escort || n.task === 'follow_player') && !w.asked && this.t - w.failAt > FAIL_S) this.ask(n, pos, goal, w.swim);
        if (p && p.length > 1 && this.clear(pos, { x: p[1].x, y: pos.y, z: p[1].z }, 0.7, w.swim)) p.shift();
      }
    }
    if (w.straight) return goal; const p = w.path; if (!p) return null;
    while (p.length && d2(p[0], pos) < NEAR_M) { p.shift(); w.look = Math.min(w.look, 0.1); }
    if (p.length) { if (w.more && p.length < 2 && d2(p[0], pos) < 60 && !w.asked && w.since > 1.4) this.ask(n, pos, goal, w.swim); return p[0]; }
    if (w.none) { w.path = null; return null; } if (w.more && !w.asked) this.ask(n, pos, goal, w.swim); else if (!w.none && !w.more && w.goal && d2(w.goal, goal) < 2) w.at = true; else if (!w.none) w.path = null;
    return null;
  }
  // the same for a scene point (the called horse, player/mount.js)
  turnScene(key, pos, goal, dt) { const o = this.g.root.position, G = { x: goal.x - o.x, y: goal.y, z: goal.z - o.z }, c = this.turn(key, { x: pos.x - o.x, y: pos.y, z: pos.z - o.z }, G, dt); return c === G ? goal : c && { x: c.x + o.x, z: c.z + o.z }; }
  seenScene(p) { return inPicture(this.g.c.camera, p, 1, 80); }
  // his way ended as near to the goal as a man can stand (a well, a door, a place in a house's wall)
  atEnd(n, goal) { const w = n.way; return !!(w && w.at && w.goal && d2(w.goal, goal) < 2 && w.short < 14); }

  // ------------------------------------------------------------------ one step.  true: moved (or he waits) here
  walk(n, goal, dt, speed, stopAt = 0) {
    const g = this.g, sys = g.sys, prop = sys.isProp(n); if (!this.on || !(dt > 0) || (prop && AFLOAT.test(`${n.localId || ''} ${n.id || ''} ${n.model || ''}`))) return false;
    if ((n.lead || n.escort || n.task === 'walk_to') && speed >= 0.3 && d2(n.pos, goal) > stopAt + 1 && this.leads(n, dt, goal)) return true;
    const c = this.turn(n, n.pos, goal, dt), w = n.way; if (!c) { n.speed = 0; if (w.asked && !w.none && !prop && !w.swim) this.lean(n, goal, dt, speed); if (!w.at) this.headway(n, dt, w.none || w.asked ? 0 : speed, goal); return true; }
    let dx = c.x - n.pos.x, dz = c.z - n.pos.z, len = Math.hypot(dx, dz); const go = len - (c === goal ? stopAt : 0); if (go <= 1e-3) return true;
    let s = Math.min(go, speed * dt); if (!(s > 0)) return true; dx /= len; dz /= len;
    if (w.aside > 0) { w.aside -= dt; dx = w.ax; dz = w.az; s = speed * dt; }
    const x = n.pos.x, z = n.pos.z, y = n.pos.y, to = new THREE.Vector3(x + dx * s, y, z + dz * s), swims = w.swim || this.inWater(n.pos);
    if (!prop && s < 1.5 && !swims && g.world.heightAt(g.sceneOf(n.pos), false) !== null) {
      g.moveToward(n, to, dt, speed);
      if (this.bars({ x, y, z }, n.pos)) { n.pos.set(x, y, z); n.speed = 0; }
      if (Math.hypot(n.pos.x - x, n.pos.z - z) < s * 0.2) { w.held = (w.held || 0) + dt; if (w.held > 1.5 && (this.clear({ x, y, z }, to, 0.1) || this.brook(n, to, dx, dz))) { this.put(n, to, false, speed, dx, dz); this.counts.held++; } } else w.held = 0;      // (a man or a trunk in the way for long: past him; never a wall)
    } else {
      // a thing, a big step, a swimmer: in pieces, each looked at
      const k = Math.ceil(s / 0.5); let px = x, pz = z; for (let i = 1; i <= k; i++) { const q = { x: x + dx * s * i / k, y, z: z + dz * s * i / k }; if (!this.clear({ x: px, y, z: pz }, q, 0.1, swims)) break; px = q.x; pz = q.z; }
      if (px !== x || pz !== z) this.put(n, new THREE.Vector3(px, y, pz), swims, speed, dx, dz), w.held = 0; else { n.speed = 0; w.held = (w.held || 0) + dt; if (!swims && w.held > 1.5 && this.brook(n, to, dx, dz)) this.put(n, to, false, speed, dx, dz); }
    }
    w.px = n.pos.x; w.pz = n.pos.z; this.headway(n, dt, speed, goal); return true;
  }
  // the next step (to) goes into a strip of deep water the long look has missed (it looks every 4 m): he wades through it if there is
  // ground to stand on again within BROOK_M straight on, and no wall; the watch and foes do not (dry).  Bhima's chariot stood for ten
  // minutes before two metres of it, "straight on" said the look and "no" said every step
  brook(n, to, dx, dz) {
    if (this.dry(n) || !this.clear(n.pos, to, 0.1, true)) return false; const wet = (m) => this.deep(_b.set(n.pos.x + dx * m, 0, n.pos.z + dz * m));
    let on = false; for (let m = 0.1; m <= BROOK_M; m += 0.2) { const w = wet(m); if (on && !w) return true; on = on || w; } return false;
  }
  // his way is still being looked for (a slow phone: seconds): he turns to where he will go and walks on that way while it
  // is open.  (He stood and stared at the player beside him: Kanaka, who is followed unseen, had seen him in 1.5 s)
  lean(n, goal, dt, speed) {
    const g = this.g, dx = goal.x - n.pos.x, dz = goal.z - n.pos.z, l = Math.hypot(dx, dz); if (l < 1) return; const x = n.pos.x, y = n.pos.y, z = n.pos.z, at = (m) => new THREE.Vector3(x + dx / l * m, y, z + dz / l * m);
    if (speed * dt < 1 && this.clear(n.pos, at(1.2), 0.3)) { g.moveToward(n, at(speed * dt), dt, speed); if (this.bars({ x, y, z }, n.pos)) n.pos.set(x, y, z); n.way.px = n.pos.x; n.way.pz = n.pos.z; }
    n.speed = Math.max(n.speed || 0, 0.06); n.walkDir = new THREE.Vector3(dx / l, 0, dz / l);
  }
  put(n, to, swims, speed, dx, dz) { const g = this.g, sys = g.sys, at = g.onGround(to); sys.moveThing(n, (swims || n.escort) && !sys.isProp(n) && sys.afloat ? sys.afloat(at) : at); n.speed = speed; n.walkDir = new THREE.Vector3(dx, 0, dz); }
  inWater(p) { const k = this.km(p); if (p.y < DEEP_Y) return true; return this.walls.wet(k.x, k.y); }
  headway(n, dt, speed, goal) {
    const w = n.way, A = w.anchor; if (!A || d2(A, n.pos) > 1.2) { w.anchor = { x: n.pos.x, z: n.pos.z, t: 0, k: 0 }; return; } if (speed < 0.3) return; A.t += dt;
    if (A.t > STUCK_S && A.k === 0) { A.k = 1; w.path = null; w.straight = false; w.none = false; if (!w.asked) this.ask(n, n.pos, goal, w.swim); }
    else if (A.t > STUCK_S + 2 && A.k === 1) { A.k = 2; this.aside(n, goal); }
    else if (A.t > STUCK_S + 5) { if (!this.moveOn(n, goal)) { A.t = STUCK_S - 2; A.k = 0; } }
  }
  // too deep to stand in there, by the plan of the land or by the ground that is drawn
  deep(p) { const g = this.g, k = this.km(p), h = g.world.heightAt(g.sceneOf(p.clone()), false); return this.walls.wet(k.x, k.y) || (h !== null && h < DEEP_Y); }
  // the player stands in the open, on the ground: not in water or on a boat, on a roof, in a house or in one of the story's rooms
  open(p) { const k = this.km(p), h = this.g.world.heightAt(this.g.sceneOf(p.clone()), false); return !this.deep(p) && !this.walls.at(k.x, k.y, 0) && (h === null || p.y - h < 2) && !(this.g.world.rooms || []).some((s) => Math.hypot(s.x - k.x, s.y - k.y) * 1000 < s.L.R); }
  // the last guard for one the goal waits for, who leads the player, walks to his place or is escorted by him: whatever holds him, he is set some metres on
  // along his own way to a free spot, or beside the player he goes with: always on ground to stand on, on the way he may walk (past: no
  // wall between), or with no wall between him and a player who stands in the open.  (The steps aside above begin the count of STUCK_S anew each
  // time.  Not nearer by LEAD_M, and still within LEAD_R of one spot: who goes behind a player who walks on is never nearer)
  leads(n, dt, goal) {
    const L = n.lead || (n.guard || (n.guard = {})), d = d2(n.pos, goal);
    if (L.near === undefined || d < L.near - LEAD_M || d2(L.at, n.pos) > LEAD_R) { L.near = d; L.at = { x: n.pos.x, z: n.pos.z }; L.still = 0; return false; }
    L.still += dt; if (L.still < LEAD_S) return false; L.still = LEAD_S - 10; const w = n.way, hw = this.g.sys.headway; if (!w || w.at || !hw) return false;
    const had = w.swim; w.firm = true; w.swim = had || !this.dry(n); const at = hw.spot(n, goal, 0); w.swim = had; w.firm = false; if (at) { this.put(n, at, false, 0, 0, 1); n.way = null; } else if (!n.escort || !this.open(this.g.heroF0()) || !this.rejoin(n, this.g.heroF0(), 3, true)) return false;
    L.near = undefined; this.counts.led = (this.counts.led || 0) + 1; return true;
  }
  aside(n, goal) {
    const w = n.way, a0 = Math.atan2(goal.x - n.pos.x, goal.z - n.pos.z), left = Math.random() < 0.5 ? 1 : -1;
    for (const a of [1.6 * left, -1.6 * left, 2.4 * left, -2.4 * left, Math.PI]) { const q = { x: n.pos.x + Math.sin(a0 + a) * 2, y: n.pos.y, z: n.pos.z + Math.cos(a0 + a) * 2 }; if (!this.clear(n.pos, q, 0.3)) continue; w.aside = ASIDE_S; w.ax = Math.sin(a0 + a); w.az = Math.cos(a0 + a); this.counts.aside++; return; }
  }
  // out of the player's sight only: a few metres on along his own way
  moveOn(n, goal) {
    const w = n.way; if (this.nearlySeen(n.pos)) return false; let at = { x: n.pos.x, y: n.pos.y, z: n.pos.z }, left = 5; const pts = w.straight ? [goal] : w.path || []; if (!pts.length || w.none) return false;
    for (const p of pts) { const d = d2(at, p), s = Math.min(left, d), q = { x: at.x + (p.x - at.x) * (d ? s / d : 0), y: at.y, z: at.z + (p.z - at.z) * (d ? s / d : 0) }; if (!this.clear(at, q, 0.1, w.swim)) break; at = q; left -= s; if (left <= 0.01) break; }
    if (d2(at, n.pos) < 1 || this.nearlySeen(at)) return false; this.put(n, new THREE.Vector3(at.x, at.y, at.z), !!w.swim, 0, 0, 1); n.way = null; this.counts.moved++; return true;
  }

  // the first free spot 3 to 25 m on along his own way (headway.js sets one who is stuck there), or null
  past(n, goal, stopAt, free) {
    const w = n.way; if (!w || w.none) return null; const pts = w.straight ? [goal] : w.path || []; let at = { x: n.pos.x, y: n.pos.y, z: n.pos.z }, gone = 0;
    for (const p of pts) for (;;) {
      const d = d2(at, p) - (p === goal ? Math.max(stopAt || 0, 0.9) : 0); if (d < 0.05) break; const l = d2(at, p), s = Math.min(1, d), q = { x: at.x + (p.x - at.x) * s / l, y: at.y, z: at.z + (p.z - at.z) * s / l };
      if (!this.clear(at, q, 0.1, w.swim)) return null; at = q; gone += s; const v = new THREE.Vector3(q.x, q.y, q.z); if (gone >= 3 && !(w.firm && this.deep(v)) && free(v)) return v; if (gone > 25) return null;
    }
    return null;
  }

  // ------------------------------------------------------------------ one who goes with the player and is far behind
  follow(n, hero, dt, gap, speed) {
    // (a road was cut and the walls of the town are not there yet: he stands there for the moment only and is set on the road when they
    // come, systems.js layAgain.  Nobody catches up before: the women's carts did, into a yard shut in by houses, and stayed there.
    // In the light he who is near walks on beside him)
    const D = this.g.sys.dark; if (!(D && D.snap) && !(d2(n.pos, hero) > NEAR_BY_M && this.unbuilt(this.km(hero)))) n.noWalls = 0; else if ((n.noWalls = (n.noWalls || 0) + dt) < NO_WALLS_S) { n.speed = 0; return true; }
    const far = d2(n.pos, hero); n.farT = (n.farT || 0) + dt;
    if ((far > 40 || n.farT > 2.5) && (n.joinT = (n.joinT || 0) - dt) <= 0) { n.joinT = 0.5; const w = n.way, lost = w && w.loose && w.path && far > 30; if ((far > 90 || !this.nearlySeen(n.pos) || (lost && !this.clear(hero, n.pos, 0.1, true))) && this.onward(n, hero, gap, far)) return true; }          // (lost: in the picture's frame, but there are houses between)
    // (several who come after him do not all run for one spot: each for his own place in the row, where nothing is in between)
    const own = this.g.sys.followSpot && this.g.sys.followSpot(n, hero);
    return this.walk(n, own && own !== hero && this.clear(n.pos, own, 0.3) ? own : hero, dt, speed, gap);
  }
  // nobody stands where he is about to be set (two of the envoy's men were set on one spot of the road, and ran on in each other)
  alone(n, p) { for (const m of this.g.npcs.values()) if (m !== n && !m.gone && d2(m.pos, p) < (this.g.sys.isProp(m) ? 0 : 0.9)) return false; return true; }
  // out of sight he goes faster: on along his own way (round the wall, through the gate) as far as the player cannot see;
  // from a long way off, when there is a way, he has caught up with the player
  onward(n, hero, gap, far) {
    const w = n.way; if (!w || w.none || !(w.straight || (w.path && w.path.length))) return false;
    if (far > 300) return this.rejoin(n, hero, gap);
    // (his line is drawn through the houses, for the town has no way from where he stands: that is no way.  He is beside him again, and
    // where he stands in a room or on the water on the road he came there by, before the door)
    if (w.loose && w.path) return this.rejoin(n, hero, gap, true, !this.open(hero));
    let at = { x: n.pos.x, y: n.pos.y, z: n.pos.z }, best = null, gone = 0, used = 0; const pts = w.straight ? [hero] : w.path;
    for (let i = 0; i < pts.length && gone < 300; i++) for (;;) {
      const p = pts[i], d = d2(at, p); if (d < 0.05) { used = i + 1; break; } const s = Math.min(4, d), q = { x: at.x + (p.x - at.x) * s / d, y: at.y, z: at.z + (p.z - at.z) * s / d };
      if (d2(q, hero) < Math.max(6, gap * 1.5) || !this.clear(at, q, 0.1, w.swim)) { i = pts.length; break; } at = q; gone += s; if (!this.nearlySeen(q) && this.alone(n, q)) best = { q, gone, i };
    }
    if (!best || best.gone < 3) return false; this.put(n, new THREE.Vector3(best.q.x, best.q.y, best.q.z), !!w.swim, 0, 0, 1); if (w.path) w.path = w.path.slice(best.i); this.counts.rejoined++; return true;
  }
  // a piece of the town that is on the phone and is being built, its walls are not known yet
  unbuilt(k) { const s = this.g.sys; return !!(this.g.manifest && s.builtTile && s.toCome && s.builtTile(k) && !this.onTile(k) && !s.toCome(k)); }
  // on the player's own track, or round him where nothing stands between them
  rejoin(n, hero, gap, firm, road) {
    const g = this.g, cart = g.sys.isProp(n), H = this.km(hero), swims = this.walls.wet(H.x, H.y) && !this.dry(n), ok = (p) => { const d = d2(p, hero); if (d < Math.max(1.5, gap * 0.8) || d > 14 || this.nearlySeen(p) || !this.alone(n, p) || (firm && this.deep(p))) return false; const k = this.km(p); return !this.walls.at(k.x, k.y, 0.5) && (swims || !this.walls.wet(k.x, k.y)) && this.clear(hero, p, 0.1, swims) && (!cart || !this.onTile(k) || this.roomy(hero, p)); };      // (the player swims: beside him in the water.  A cart is not set behind a gap it cannot come out by)
    let at = null; const T = g.trail || []; if (!road) for (let i = T.length - 1; i >= Math.max(0, T.length - 40) && !at; i -= 2) if (ok(T[i])) at = T[i].clone();
    if (!road) for (let r = Math.max(gap, 2.5); r < 13 && !at; r += 2.5) for (let k = 0; k < 10 && !at; k++) { const a = g.state.yaw + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.63, q = new THREE.Vector3(hero.x + Math.sin(a) * r, hero.y, hero.z + Math.cos(a) * r); if (ok(q)) at = q; }
    // (no room round him: the next free spot on the road he came by, where he walked himself; never in water, on a roof or in a house)
    const was = d2(n.pos, hero); for (let i = T.length - 2; i >= 0 && !at; i--) { const p = T[i], d = d2(p, hero), k = this.km(p); if (d > ROAD_M) break; if (d > (road ? Math.max(gap, 2.5) : 14) && d < was && !this.nearlySeen(p) && this.alone(n, p) && this.open(p) && !this.walls.at(k.x, k.y, 0.5) && d2(p, T[i + 1]) < 4 && (cart ? this.roomy(p, T[i + 1]) : this.clear(p, T[i + 1], 0.1))) at = p.clone(); }
    if (!at) return false; g.onGround(at); n.path = null; g.sys.moveThing(n, at); n.way = null; this.counts.rejoined++; return true;
  }
  // where one who runs from the player runs to: away from him, along what stands there, never into a wall
  fleeTo(n, hero, m = 5) {
    const w = n.fleeDir; if (w && this.t < w.until && d2(n.pos, w) > 1) return new THREE.Vector3(w.x, n.pos.y, w.z);
    const a0 = Math.atan2(n.pos.x - hero.x, n.pos.z - hero.z); let best = null;
    for (const a of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1]) { const q = { x: n.pos.x + Math.sin(a0 + a) * m, y: n.pos.y, z: n.pos.z + Math.cos(a0 + a) * m }; if (this.clear(n.pos, q, 0.5)) { best = q; break; } }
    if (!best) best = { x: n.pos.x, z: n.pos.z }; n.fleeDir = { x: best.x, z: best.z, until: this.t + 1.2 }; return new THREE.Vector3(best.x, n.pos.y, best.z);
  }

  // ------------------------------------------------------------------ a whole way at once (km points): tests, a road cut in the dark
  planNow(a, b, swim = true, horizon) {
    if (this.job) { this.queue.unshift({ ...this.job, run: null }); this.job = null; }          // (one plan at a time: theirs begins again)
    const run = this.planner.plan(a, b, { swim, horizon }); let r; do r = run.next(); while (!r.done); return r.value;
  }
  // a whole long way, piece by piece (km points without the first), or null
  whole(a, b, swim) { const c = []; let at = a; for (let i = 0; i < 20; i++) { const r = this.planNow(at, b, swim); if (!r.ok) return null; c.push(...r.path.slice(1)); if (!r.more) return c; at = r.end; } return null; }
  // the same for wheels and a horse, through water to the knee at the most (deep: metres): or null when there is none
  ford(a, b, deep) { return this.shallow(() => this.whole(a, b, false), deep); }
  // whatever is planned in f goes through water this deep at the most (at once: no plan of somebody else runs in between)
  shallow(f, deep = 0.42) { const y = 0.65 - deep, W = this.walls, N = this.planner.nav, had = [W.deepY, N.deepY]; W.deepY = N.deepY = y; try { return f(); } finally { [W.deepY, N.deepY] = had; } }
  // the course of a race with the walls and rivers in it gone round: the marks' points with the corners between (km)
  course(start, marks) {
    const out = [], known = new Map(); let a = start;
    for (const b of marks) {
      const k = [a.x, a.y, b.x, b.y].join(); let c = known.get(k);
      if (!c) { c = []; if (this.on && !this.walls.clear(a, b, 0.7, false)) { c = this.whole(a, b, false); if (!c) { this.noWay.push(`race to ${b.x},${b.y}: no dry way`); c = this.whole(a, b, true) || []; } } known.set(k, c); }
      out.push(...c.filter((p) => Math.hypot(p.x - b.x, p.y - b.y) > 0.002).map((km) => ({ km })), { km: b }); a = b;
    }
    return out;
  }
  // the spot m metres before the goal on the way from `from` (frame 0): where a cut road goes on
  before(goal, from, m) {
    const r = this.wayBack(goal, from, m); if (!r || r.path.length < 2) return null; let left = m / 1000;
    for (let i = 0; i + 1 < r.path.length; i++) { const p = r.path[i], q = r.path[i + 1], d = Math.hypot(q.x - p.x, q.y - p.y); if (left > d) { left -= d; continue; } const k = d ? left / d : 0; return this.stand({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k }); }
    return r.more || r.ok ? this.stand(r.end) : null;
  }
  // the way from the goal back toward `from`, at least m metres of it (km points)
  wayBack(goal, from, m, swim = true) {
    let r = null; const long = (p) => p.reduce((t, q, i) => t + (i ? Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0) * 1000;
    for (let h = Math.max(0.3, m / 1000 + 0.15), i = 0; i < 4; i++, h *= 2) { r = this.planNow(this.km(goal), this.km(from), swim, h); if (!r || !r.more || long(r.path) >= m) break; }          // (its cut end never lies in a town: from the middle of a wide one it was cut to nothing, and he was set down on the goal)
    if (r && r.loose && swim) r = this.streets(this.km(goal), this.km(from), m) || r;          // (a line over the houses is no way)
    if (r && !r.loose && r.path.length > 2) r.path = this.noSpur(r.path, m); return r;
  }
  // a way that runs some metres off to the road and comes back past its own start (the shrine beside the road: 10 m out and
  // 10 m back, and he was set down 14 m from it, not 30): it begins where it passes
  noSpur(path, m) {
    const a = path[0]; let gone = 0, cut = null;
    for (let i = 0; i + 1 < path.length && gone < m; i++) { const p = path[i], q = path[i + 1], L = Math.hypot(q.x - p.x, q.y - p.y) * 1000;
      for (let d = 0; d < L && gone + d < m; d += 3) { const k = d / L, c = { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k }, s = Math.hypot(c.x - a.x, c.y - a.y) * 1000; if (gone + d > 8 && s < (gone + d) * 0.6 && this.walls.clear(a, c, 0.7, false)) cut = [a, c, ...path.slice(i + 1)]; }
      gone += L; }
    return cut || path;
  }
  // a way over the built town's own streets from a (km): to b, or when b is outside it to a spot that way, then to the
  // sides (a long line comes from the map of the roads, and its cut end may lie in a house)
  streets(a, b, m) {
    const T = this.planner.tiles; if (!T || !this.onTile(a)) return null; const look = (p) => { const run = T.plan(a, p); let r; do r = run.next(); while (!r.done); return r.value && r.value.length > 1 ? { path: r.value, end: r.value[r.value.length - 1], ok: true } : null; };
    const w = Math.atan2(b.y - a.y, b.x - a.x), d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 1.5 && this.onTile(b)) { const r = look(b); if (r) return r; }
    for (const k of [0, 1, -1, 2, -2, 3, -3, 4]) { const p = { x: a.x + Math.cos(w + k * 0.785) * (m + 60) / 1000, y: a.y + Math.sin(w + k * 0.785) * (m + 60) / 1000 }, r = this.onTile(p) && look(p); if (r) return r; }
    return null;
  }
  // a trunk, a hut, or a spot of `shun` ({ x, z, r }: where the test's player was held) between two spots?  Only for a
  // plan on the built tiles and for the test's player: whoever walks looks at the walls and steps round a trunk
  trunk(a, b) {
    const g = this.g, T = g.c && g.c.treeAt, S = this.shun, d = d2(a, b), n = Math.max(1, Math.ceil(d / 0.5)); if (!T && !S.length) return false; const p = new THREE.Vector3();
    for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (S.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < s.r * s.r)) return true; if (T && T(g.sceneOf(p.set(x, a.y || 0, z)), 0.15)) return true; }
    return false;
  }
  // a spot meant for somebody beside `at`: itself, or when a wall is between, the nearest open one on this side
  beside(at, p) {
    const g = this.g; g.onGround(p); if (this.clear(at, p, 0.3)) return p;
    for (let r = 1.6; r < 7; r += 0.9) for (let k = 0; k < 12; k++) { const q = new THREE.Vector3(at.x + Math.sin(k * 0.524) * r, at.y, at.z + Math.cos(k * 0.524) * r); g.onGround(q); if (this.clear(at, q, 0.3) && ![...g.npcs.values()].some((m) => !m.gone && d2(m.pos, q) < 0.8)) return q; }
    return at.clone();
  }
  stand(k) { const q = this.walls.free(k, 1.0) || k, f = this.f0(q); return new THREE.Vector3(f.x, 0, f.z); }
  state() { return { ...this.counts, waiting: this.queue.length + (this.job ? 1 : 0), ms: Math.round(this.ms * 10) / 10, felt: this.planner.tiles ? this.planner.tiles.stats : null, noWay: this.noWay.slice(-5), error: this.error }; }
}
