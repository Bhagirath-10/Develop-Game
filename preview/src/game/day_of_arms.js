// The drives of "The Day of Arms" (docs/design/26-big-missions.md, 5.2), asked for with plain params of a goal; the C# runtime
// needs none of them, a mission without them pays nothing:
//   sunset    (any goal)       the sun sinks while the goal runs: { "from_h": 17, "to_h": 17.7, "seconds": 110 }.
//   crossers  (drive, deliver) somebody crosses the street on his way before his car: { "n": 4, "every_s": 9 }.  She hurries over, and jumps
//             back from a car that is close, so nobody is run down by a driver who looks: the price is the way round him.
//   stones    (drive_chariot)  men beside the road throw at his car: { "who": [ids], "every_s": 2.2 }.
//             They aim where he is, not where he will be: who drives on is missed, who stands for STAND_S or crawls is hit (shake, sound; params.touched_counter counts it, tallies.js).
// Cost: one person who crosses (one at a time), one small stone in the air for each throw.
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), len2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SAY = { stones: { en: 'They throw stones! Keep moving!', hi: 'वे पत्थर मार रहे हैं! रुकिए मत!' } };

// ---------------------------------------------------------------- the rules, without a picture (preview/test_day_of_arms.mjs)
export const sunAt = (c, t) => c.from_h + (c.to_h - c.from_h) * Math.min(1, Math.max(0, t / (c.seconds || 60)));
export const flightS = (m) => 0.5 + m / 24;          // how long a stone is in the air
export const LEAD = 0.1, HIT_M = 1.3, REACH_M = 30, AHEAD_M = 36, START_MS = 3.5, START_S = 7, STAND_S = 4;          // (nobody throws before the car is under way, or START_S after he took the reins)
// where he aims: hardly ahead of a car that moves (p, v: metres and metres a second on the ground)
export const aimAt = (p, v, m) => ({ x: p.x + v.x * flightS(m) * LEAD, z: p.z + v.z * flightS(m) * LEAD });
export const hits = (stone, car) => len2(stone, car) < HIT_M;
// where the next one crosses: at(m): the way m metres on.  The street must run straight there, and there must be some of it left; else null
export function spot(at) { const a = at(AHEAD_M - 6), q = at(AHEAD_M), b = at(AHEAD_M + 6); if (!a || !q || !b || len2(a, b) < 11.4) return null; const l = len2(a, b); return { q: V(q.x, 0, q.z), w: V((b.x - a.x) / l, 0, (b.z - a.z) / l) }; }
// what one who crosses does: 'wait' until the car is near, 'cross', 'jump' out of its way
export function crossing(state, metres, ahead, speed = 6) { if (state === 'jump') return 'jump'; if (ahead && metres < Math.max(5.5, speed * 1.1)) return 'jump'; return state === 'cross' || metres < 26 ? 'cross' : 'wait'; }

export class DayOfArms {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.S = this.C = this.T = null; this.air = []; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => this.end(e.objectiveId)); for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => this.end(null));
  }
  say(k, s) { const w = SAY[k]; this.g.hud.toast(w[this.g.hud.lang] || w.en, s); }
  begin(d) {
    const p = d && d.params; if (!p) return;
    if (p.sunset) this.S = { id: d.id, c: p.sunset, t: 0, wait: 0 };
    if (p.crossers) { this.dropFolk(); this.C = { id: d.id, c: p.crossers, goal: d.location, at: [], made: 0, wait: 2 }; }
    if (p.stones) { this.T = { id: d.id, c: p.stones, wait: 0.5, k: 0, t: 0, off: false }; if (!this.told) { this.told = true; this.say('stones', 3); } }
  }
  end(id) {
    if (this.S && (id === null || this.S.id === id)) this.S = null; if (this.C && (id === null || this.C.id === id)) this.dropFolk();
    if (this.T && (id === null || this.T.id === id)) this.T = null; if (id === null) { this.told = false; for (const s of this.air) this.g.root.remove(s.o); this.air = []; }
  }
  dropFolk() { if (this.C) for (const x of this.C.at) if (!x.gone) this.g.despawnNpc(x.n.id); this.C = null; }
  car() { const m = this.g.c.heroControls && this.g.c.heroControls.mount, c = m && m.driving && m.chariot; if (!c) return null; const p = this.g.heroF0(); return { p, v: { x: Math.sin(c.yaw) * (c.speed || 0), z: Math.cos(c.yaw) * (c.speed || 0) }, yaw: c.yaw, speed: Math.abs(c.speed || 0) }; }
  update(dt) {
    if (!(dt > 0) || (!this.S && !this.C && !this.T && !this.air.length)) return; const g = this.g;
    if (!g.cine) { this.sink(dt); const car = this.C || this.T ? this.car() : null; if (this.C && car) this.cross(car, dt); if (this.T && car) this.throwing(car, dt); }
    if (this.air.length) this.fly(dt);
  }
  sink(dt) { const S = this.S; if (!S) return; S.t += dt; S.wait -= dt; if (S.wait > 0) return; S.wait = 0.5; this.g.setHour(sunAt(S.c, S.t)); }
  // ---------------------------------------------------------------- across the street
  // where the next one crosses: on the way he drives, AHEAD_M before the car ({ q, w: the way's direction there }), or null
  ahead(goal) {
    const g = this.g, W = this.sys.ways, km = goal && this.sys.ctx && this.sys.ctx.resolveLocation(goal); if (!km) return null; const p = g.heroF0(), road = W.whole(g.f0ToKm(p), km, false); if (!road) return null;
    const at = (m) => { let a = p; for (const r of road) { const b = g.kmToF0(r.km || r), l = len2(a, b); if (l >= m) return l < 1e-3 ? V(b.x, 0, b.z) : V(a.x + (b.x - a.x) * m / l, 0, a.z + (b.z - a.z) * m / l); m -= l; a = b; } return null; };
    const s = spot(at); if (s) s.q.y = p.y; return s;
  }
  cross(car, dt) {
    const g = this.g, C = this.C, f = { x: Math.sin(car.yaw), z: Math.cos(car.yaw) }; C.wait -= dt;
    if (C.wait <= 0 && C.made < (C.c.n || 4) && car.speed > 2.5 && C.at.every((x) => x.gone)) {
      C.wait = 1; const h = this.ahead(C.goal); if (h && ((h.q.x - car.p.x) * f.x + (h.q.z - car.p.z) * f.z) > 0.8 * len2(h.q, car.p) && Math.abs(h.w.x * f.x + h.w.z * f.z) > 0.7) {
        const s0 = V(h.w.z, 0, -h.w.x), off = [4, 3.2, 2.4].find((m) => this.sys.ways.clear(h.q.clone().addScaledVector(s0, m), h.q.clone().addScaledVector(s0, -m))); if (!off) return;          // (well beside his car where the street is wide enough: he sees her set out; never in a wall)
        const k = C.made++, id = g.spawnNpc({ npcId: 'npc_a_townswoman', model: 'townswoman', localId: `crosser_${k}`, entityId: `crosser_${k}_${Math.round(g.simT || performance.now())}` }), n = g.npcs.get(id), side = s0.multiplyScalar(k % 2 ? 1 : -1);
        if (n) { const x = { q: h.q, off, n, side, state: 'wait', gone: false }; this.sys.moveThing(n, g.onGround(h.q.clone().addScaledVector(side, off))); n.extraFor = C.id; n.ai = (y, hero, s) => { this.walk(x, s); return true; }; C.at.push(x); C.wait = Number(C.c.every_s) || 9; }
      }
    }
    for (const x of C.at) {
      if (x.gone) continue; const r = { x: x.n.pos.x - car.p.x, z: x.n.pos.z - car.p.z }, d = Math.hypot(r.x, r.z), along = r.x * f.x + r.z * f.z, off = Math.abs(r.x * f.z - r.z * f.x); if ((along < 0 && d > 14) || d > 70) { g.despawnNpc(x.n.id); x.gone = true; continue; }
      const was = x.state; x.clear = off > 3; x.state = crossing(x.state, d, along > 0 && off < 2.4, car.speed); if (x.state === 'jump' && was !== 'jump') { const s = r.x * f.z - r.z * f.x; x.out = V(f.z, 0, -f.x).multiplyScalar(s < 0 ? -1 : 1); if (g.acting) g.acting.perform(x.n.id, 'afraid', { seconds: 1 }); }
    }
  }
  walk(x, dt) {
    const n = x.n, g = this.g; if (x.state === 'wait') { n.speed = 0; return; }
    const to = x.state === 'jump' ? n.pos.clone().addScaledVector(x.out, 3) : V(x.q.x, n.pos.y, x.q.z).addScaledVector(x.side, -x.off); if (x.state === 'jump' ? x.clear : len2(n.pos, to) < 0.4) {          // (she runs till his way is free: one who stopped before the horses held the car up)
      n.speed = 0; return; } this.sys.step(n, g.onGround(to), dt, x.state === 'jump' ? 5 : 1.7, 0);
  }
  // ---------------------------------------------------------------- stones
  throwing(car, dt) {
    const T = this.T, g = this.g; T.t += dt; if (car.speed > START_MS || T.t > START_S) T.off = true; if (!T.off) return; T.stands = car.speed < 1.5 ? (T.stands || 0) + dt : 0; T.wait -= dt; if (T.wait > 0 || (T.stands > 0 && T.stands < STAND_S)) return; T.wait = Number(T.c.every_s) || 2.2;
    const men = [].concat(T.c.who || []).map((w) => this.sys.entities(w)[0]).filter((n) => n && !this.sys.isProp(n) && !n.down && !n.gone && len2(n.pos, car.p) < REACH_M && len2(n.pos, car.p) > 2.5).sort((a, b) => len2(a.pos, car.p) - len2(b.pos, car.p)); const n = men[T.k++ % Math.max(1, Math.min(2, men.length))]; if (!n) { T.wait = 0.4; return; }
    const m = len2(n.pos, car.p), a = aimAt(car.p, car.v, m); n.faceTarget = car.p.clone(); if (g.acting) g.acting.perform(n.id, 'point', { seconds: 0.8 });
    if (!this.mesh) this.mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19, 0), new THREE.MeshStandardMaterial({ color: 0xd9c9a6, roughness: 1 })); const o = this.mesh.clone(); o.position.set(n.pos.x, n.pos.y + 1.7, n.pos.z); g.root.add(o);
    this.air.push({ o, id: T.id, a: o.position.clone(), b: V(a.x, car.p.y + 1, a.z), t: 0, T: flightS(m) }); audio.play('hit_wood', { gain: 0.25, rate: 1.5 });
  }
  fly(dt) {
    for (const s of [...this.air]) {
      s.t += dt; const k = Math.min(1, s.t / s.T); s.o.position.lerpVectors(s.a, s.b, k); s.o.position.y += Math.sin(k * Math.PI) * 1.8; s.o.rotation.x += dt * 9; if (k < 1) continue;
      this.air.splice(this.air.indexOf(s), 1); this.g.root.remove(s.o); const car = this.car(); if (!car || !hits(s.b, car.p)) { audio.play('hit_wood', { gain: 0.35, rate: 1.2 }); continue; }
      this.g.bus.emit('StoneHit', { objectiveId: s.id }); if (this.g.feel && this.g.feel.shake) this.g.feel.shake(0.1); audio.play('hit_wood', { gain: 1, rate: 0.8 });
    }
  }
}
