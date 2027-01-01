// Karna's last day (docs/design/26-big-missions.md, 5.17), asked for with plain params of a goal; the C# runtime needs none of them, a
// mission without them pays nothing:
//   flood  (any goal)   ten thousand of his own side run away, straight at him: { "from": loc, "to": loc, "beyond_m": 70 }.  He drives from `from` to
//          `to`; they come from beyond `to`.  They are the men of the ranks (army.js), so they cost what the army costs.  They part round every
//          car and person of the story (army_look.js uPart).  A winding lane stays free in the crowd, now and then a car without a driver
//          comes down it: he keeps to the other side.  Out of the lane his horses go at a walk; who drives fast there rides men down
//          (params.trample_counter).  A car that strikes his costs health (params.damage_counter counts it: tallies.js).
//   lane   (any goal)   both armies stand still on the two sides of his way, silent: { "from": loc, "to": loc, "conch_m": metres from the start }.
//   beside (any goal)   somebody walks at the wheel of his car: { "who": id }.
//   arrows_lead: true    the army's volleys come thick and fall where his car comes to if it goes straight on: who turns is missed
//   heave  (survive)    the wheel in the earth (N12): { "wheel": prop, "with": id, "again": conversation, "over": conversation }.  He holds the
//          button and they lift together; it rises, stops, and sinks back, three times, each time less.  Nobody can win it and nobody can
//          lose it: the third time it is over, and Karna says so.  Who does not press is told again, and then his hands do it alone.
//   waits_m (follow)    a number: who drives before him goes slower when he is farther behind than this, almost at a walk 14 m later: he is not lost.
//          In a chase to a place his horses are also spent after half a minute: who only trots after him has him in the end
//   no_fall (any goal)  a number: his health never falls below it while the stage lasts, and no blow of his counts: this stage has no "failed".
// Cost: no draw of its own; the flood takes the ground from a small table, not anew for each man.
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { MODE } from './army_look.js';
import { Grip } from './set_pieces.js';
import { MOVES } from './player/body.js';
import { runAction } from './mission.js';
import { takeStanding } from './prop_looks.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== undefined ? Number(v) : d);
MOVES.act_tired_wheel = { armR: [0.3, -0.9, 0.3, 0.05, -0.75, 0.65, 0.85], armL: [-0.3, -0.9, 0.3, -0.05, -0.75, 0.65, 0.85], spine: [0, 0.42, 0] };          // (the wheel has sunk back: he gets his breath, his hands on his knees)
const SAY = {
  slow: { en: 'Slow! They are your own men!', hi: 'धीरे! ये आपके अपने लोग हैं!' }, knock: { en: 'A loose chariot! Keep to the other side!', hi: 'बेलगाम रथ! दूसरी ओर रहिए!' },
  hold: { en: 'Press and hold: push the wheel with him.', hi: 'दबाए रखिए: उनके साथ पहिया धकेलिए।' }, again: { en: 'It sinks back. Hold again!', hi: 'पहिया फिर धँसा। फिर दबाए रखिए!' }, once: { en: 'Once more. Hold!', hi: 'एक बार और। दबाए रखिए!' },
  over: { en: 'The earth holds it. No one can lift it.', hi: 'धरती ने पकड़ रखा है। इसे कोई नहीं उठा सकता।' }, push: { en: 'PUSH', hi: 'धकेलो' },
};

// ---------------------------------------------------------------- the rules, without a picture (preview/test_karna_day.mjs)
export const FLOW = { row: 1.55, men: 6, back: 22, mps: 4.2, gap: 4.2, cars: 4, every: 78, carMps: 6.4, carSide: 1.9, carLong: 5.2, carSees: 17, carWide: 2.05, carHit: 1.8, crowdMps: 3.4, tooFast: 5.2, deep: 1.1, table: 6 };
const hash = (n, k = 0) => { const x = Math.sin(n * 127.1 + k * 311.7 + 74.7) * 43758.5453; return x - Math.floor(x); };
// the middle of the free lane, at A metres of the crowd (it runs with them)
export const laneAt = (A) => 7 * Math.sin(A / 34);
// one after the other each slot of a list stands in the row of the same number, the rows go on for ever: which row is slot r now, if the first one seen is lo
export const rowOf = (r, rows, lo) => { const first = Math.ceil(lo); return first + ((((r - first) % rows) + rows) % rows); };
// the c-th man of row n of the crowd: [along, across] in the crowd's own metres.  Two of a row close to the lane on either side, the others farther out
export function flowMan(n, c) {
  const side = c % 2 ? 1 : -1, u = hash(n, c), ring = c >> 1, j = ring === 0 ? Math.floor(u * 3) : ring === 1 ? 3 + Math.floor(u * 4) : 7 + Math.floor(u * u * 14);
  const A = n * FLOW.row + (hash(n, c + 9) - 0.5) * 0.4; return [A, laneAt(A) + side * (FLOW.gap + 0.6 + j * 1.45 + (hash(n, c + 17) - 0.5) * 0.3)];
}
// the c-th man of row n beside the silent way: three ranks on each side, the banner of a row behind them
export function laneMan(n, c) { const side = c % 2 ? 1 : -1, j = c >> 1; return [n * 2 + (j % 2) + (hash(n, c) - 0.5) * 0.3, side * (6.6 + j * 1.9 + (hash(n, c + 5) - 0.5) * 0.3)]; }
// is he in the thick of them (dx: metres from the middle of the lane)
export const inCrowd = (dx) => Math.abs(dx) > FLOW.gap + FLOW.deep;
// where a loose car runs that would strike his: it is turned aside, and never stands in him.  dx, dz: it from him, across and along; returns the way across it has to go
export function carAside(dx, dz, sees = FLOW.carSees) { if (Math.abs(dz) > sees || Math.abs(dx) >= FLOW.carWide + 0.25) return 0; return (dx < 0 ? -1 : 1) * (FLOW.carWide + 0.25) - dx; }
// on which side of the lane he should drive, for the cars that come (each {z: how far ahead, s: its side}): the other one, for the next that is near
export function freeSide(cars, was = 1) { let best = null; for (const c of cars) if (c.z > -5 && c.z < 42 && (!best || c.z < best.z)) best = c; return best ? -Math.sign(best.s) || 1 : was; }

// how fast the one before him drives, `far` metres ahead, if he waits from `m` metres on
export const waitPace = (base, far, m) => base * clamp(1 - (far - m) / 14, 0.12, 1);
// what a hunted team still has in it, t seconds after it fled
export const spent = (t) => 1 - 0.85 * clamp((t - 30) / 20, 0, 1);

// The wheel.  Each heave ends where TOPS says, after HOLD_S seconds with the button down (all of them together, he may let go and press again), sinks
// back and lies deeper.  Not pressed for HINT_S he is told again, for ALONE_S his hands do it by themselves
export const TOPS = [0.72, 0.54, 0.36], HOLD_S = [3.4, 3.8, 4.4], REST_S = 2.6, HINT_S = 6, ALONE_S = 13;
export class Heave {
  constructor() { this.n = 0; this.v = 0; this.held = 0; this.rest = 0; this.idle = 0; this.told = false; this.done = false; this.deep = 0; this.alone = false; }
  get lifts() { return !this.done && this.rest <= 0 && this.pressed; }
  step(dt, down) {
    if (this.done) { this.v = Math.max(0, this.v - dt * 0.9); return null; }
    if (this.rest > 0) { this.rest -= dt; this.v = Math.max(0, this.v - dt * 0.9); this.pressed = false; return null; }
    if (down) { this.idle = 0; this.alone = false; } else this.idle += dt; if (this.idle >= ALONE_S) this.alone = true; this.pressed = down || this.alone;
    if (this.pressed) {
      this.held += dt; const top = TOPS[this.n], k = clamp(this.held / HOLD_S[this.n], 0, 1); this.v = Math.max(this.v, 0) + (top * Math.sin(Math.min(1, k * 1.5) * Math.PI / 2) - this.v) * Math.min(1, dt * 4);
      if (this.held >= HOLD_S[this.n]) { this.n++; this.held = 0; this.idle = 0; this.told = false; this.alone = false; this.deep = this.n / TOPS.length; if (this.n >= TOPS.length) { this.done = true; return 'over'; } this.rest = REST_S; return this.n === 1 ? 'again' : 'once'; }
      return null;
    }
    this.v = Math.max(0, this.v - dt * 0.3); if (this.idle >= HINT_S && !this.told) { this.told = true; return 'hold'; } return null;
  }
  bot() { return true; }          // the test robot holds it down
}

// who walks with the car: at its wheel, or in its own track behind it where a tent leaves no room at the wheel ([x, z] from the middle of the car)
export const walkAt = (yaw, side, behind) => { const r = behind ? 0 : 2.5 * side, f = behind ? -3.4 : 0.2, s = Math.sin(yaw), k = Math.cos(yaw); return [k * r + s * f, -s * r + k * f]; };

// his pace there: [to the side, forward] in m/s, from where he is beside the car (x, z in the car's own metres) and the pace of the car.  To fall
// behind he stands still till the car is past, then steps into its track; to come back he first steps out of the track.  He never walks backwards
export function walkPace(x, z, side, behind, mps) {
  const tx = behind && z < -1.9 ? 0 : 2.5 * side, tz = behind || Math.abs(x) < 1.9 && z < -1.5 ? -3.4 : 0.2;
  return [Math.max(-1.4, Math.min(1.4, (tx - x) * 1.6)), Math.max(0, Math.min(mps + 1.8, mps + (tz - z) * 1.6))];
}

// the button for it: not a strength to be kept in the gold, only how far they have come with this heave
class Push extends Grip {
  // (beside Karna, not on his legs; its words stand at the top already)
  show(S, words) { super.show(S, words); if (this.el) { this.el.style.position = 'relative'; this.el.style.left = '-155px'; this.el.querySelector('span').style.display = 'none'; } }
  draw() {
    const S = this.S; if (!this.cv || !S) return; const c = this.cv.getContext('2d'), k = this.k; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 104, 104); c.translate(52, 52); c.beginPath(); c.arc(0, 0, 50, 0, 7); c.fillStyle = S.lifts ? 'rgba(74,44,14,0.86)' : 'rgba(10,6,3,0.78)'; c.fill();
    c.lineWidth = 7; c.strokeStyle = 'rgba(241,227,196,0.25)'; c.beginPath(); c.arc(0, 0, 44, 0, 7); c.stroke(); c.strokeStyle = '#ffd873'; c.beginPath(); const to = clamp(S.held / (HOLD_S[S.n] || 1), 0, 1); c.arc(0, 0, 44, -Math.PI / 2, -Math.PI / 2 + to * Math.PI * 2); c.stroke();
    if (!S.lifts && S.rest <= 0) { const p = (performance.now() / 700) % 1; c.lineWidth = 3; c.strokeStyle = `rgba(255,216,115,${1 - p})`; c.beginPath(); c.arc(0, 0, 28 + p * 20, 0, 7); c.stroke(); }
    c.font = '700 17px system-ui'; c.textAlign = 'center'; c.fillStyle = S.rest > 0 ? 'rgba(241,227,196,0.4)' : '#fff3d6'; c.fillText(SAY.push[this.g.hud.lang] || SAY.push.en, 0, 6);
  }
}

// ---------------------------------------------------------------- the men of the ranks as a crowd that runs, or as two still walls (army.js calls it each step)
export class Stream {
  // a: the army; from, to: F0 places; still: the lane between the armies
  constructor(g, a, from, to, o) {
    this.g = g; this.a = a; this.o = o; this.still = !!o.still; this.at = V(from.x, 0, from.z); const d = V(to.x - from.x, 0, to.z - from.z); this.len = d.length() || 1; this.w = d.multiplyScalar(1 / this.len); this.l = V(this.w.z, 0, -this.w.x);
    this.run = 0; this.r = this.still ? 3.2 : 4.2; this.h = new Map(); this.cars = []; this.last = this.len + num(o.beyond_m, 70); this.off = V(); this.fresh = true;
    const f = a.meshes.foot, n = f ? f.count : 0; this.rows = Math.max(1, Math.floor(n / FLOW.men)); this.yaw = Math.atan2(-this.w.x, -this.w.z);
    for (const k of ['horse', 'elephant']) if (a.meshes[k]) a.meshes[k].visible = false;
    if (f) { const c = new THREE.Color(), B = f.geometry.attributes.aB.array, A = f.geometry.attributes.aA.array; for (let i = 0; i < n; i++) { B[i * 4] = 0; B[i * 4 + 2] = 0; if (!this.still) { f.getColorAt(i % Math.max(1, a.ranges.foot[0][1]), c); f.setColorAt(i, c); } else { const own = i % FLOW.men % 2; A[i * 4 + 1] = own; f.getColorAt(own ? (i % Math.max(1, a.ranges.foot[1][1])) + a.ranges.foot[1][0] : i % Math.max(1, a.ranges.foot[0][1]), c); (this.tint || (this.tint = [])).push(c.clone()); } }
      if (this.tint) this.tint.forEach((q, i) => f.setColorAt(i, q)); f.instanceColor.needsUpdate = true; f.geometry.attributes.aA.needsUpdate = true; f.geometry.attributes.aB.needsUpdate = true; for (const m of Object.values(a.meshes)) if (m) m.userData.halted = null; }
    const C = a.meshes.chariot; if (C) { const arr = C.instanceMatrix.array, B = C.geometry.attributes.aB.array; for (let i = 0; i < C.count; i++) { arr.fill(0, i * 16, i * 16 + 11); B[i * 4] = 0; B[i * 4 + 2] = 0; } C.instanceMatrix.needsUpdate = true; C.geometry.attributes.aB.needsUpdate = true; if (!this.still) for (let i = 0; i < Math.min(FLOW.cars, C.count); i++) this.cars.push({ i, z: null, s: i % 2 ? 1 : -1, x: 0, hit: 0 }); }
    // (the flags are those of the men they stand among)
    const b = a.meshes.banner, R = a.ranges && a.ranges.banner; if (b && R && R[0] && R[0][1]) { const c = new THREE.Color(), T = [0, 1].map((k) => { const r = this.still && k && R[1] && R[1][1] ? R[1] : R[0], l = []; for (let i = 0; i < b.count; i++) { b.getColorAt(r[0] + i % r[1], c); l.push(c.clone()); } return l; }); for (let i = 0; i < b.count; i++) b.setColorAt(i, T[i % 2][i]); b.instanceColor.needsUpdate = true; }
    a.nearDirty = true;
  }
  // his place: along the way and across it
  local(p) { const x = p.x - this.at.x, z = p.z - this.at.z; return { a: x * this.w.x + z * this.w.z, x: x * this.l.x + z * this.l.z }; }
  world(a, x, y = 0) { return V(this.at.x + this.w.x * a + this.l.x * x, y, this.at.z + this.w.z * a + this.l.z * x); }
  // the height of the ground, from a table of points 6 m apart along the way and 14 m across (each is asked for once)
  ground(a, x) {
    const s = FLOW.table, i = Math.floor(a / s), j = Math.floor(x / 14), u = a / s - i, v = x / 14 - j, H = (p, q) => { const k = p * 1000 + q; let y = this.h.get(k); if (y === undefined) { y = this.g.ground(this.world(p * s, q * 14)) ?? this.y0 ?? 0; this.y0 = y; this.h.set(k, y); } return y; };
    return (H(i, j) * (1 - v) + H(i, j + 1) * v) * (1 - u) + (H(i + 1, j) * (1 - v) + H(i + 1, j + 1) * v) * u;
  }
  // the lane at the hero, and how far he is out of its middle
  hero(p) { const q = this.local(p); q.dx = q.x - (this.still ? 0 : laneAt(q.a + this.run)); return q; }
  tick(dt) {
    if (this.later && (this.later.t -= dt) <= 0) { const id = this.later.id; this.later = null; this.a.stage(id, true); return; }
    const a = this.a, U = a.U, own = a.sides[0], foe = a.sides[1], f = a.meshes.foot, me = this.local(this.g.heroF0()); if (!this.g.cine) this.run += (this.still ? 0 : FLOW.mps) * dt;
    this.off.copy(this.w).multiplyScalar(-this.run); own.off.copy(this.off); foe.off.copy(this.off); U.uOff0.value.copy(this.off); U.uOff1.value.copy(this.off);
    own.mode = foe.mode = U.uMode0.value = U.uMode1.value = this.still || this.g.cine ? MODE.still : MODE.flee; own.turn = foe.turn = U.uTurn0.value = U.uTurn1.value = 0; U.uPart.value = 1; U.uWay.value.set(this.w.x, this.w.z);
    if (a.F) { a.lineS = V(this.at.x + this.w.x * (me.a + 22), 0, this.at.z + this.w.z * (me.a + 22)).sub(V(a.F.front.x, 0, a.F.front.z)).dot(a.F.fwd); a.latS = V(this.g.heroF0().x - a.F.front.x, 0, this.g.heroF0().z - a.F.front.z).dot(a.F.lat); }          // (the dust: over them, before him)
    if (!f) return; const arr = f.instanceMatrix.array, step = this.still ? 2 : FLOW.row, lo = (me.a + this.run - FLOW.back) / step, fresh = this.fresh; this.fresh = false; if (!this.now) this.now = new Int32Array(this.rows).fill(-2147483648);
    for (let r = 0; r < this.rows; r++) {
      const n = rowOf(r, this.rows, lo), moved = this.now[r] !== n; this.now[r] = n;
      for (let c = 0; c < FLOW.men; c++) {
        const i = r * FLOW.men + c, o = i * 16, [A, X] = this.still ? laneMan(n, c) : flowMan(n, c), at = A - this.run, seen = at < this.last && (!this.still || at > -26);
        if (moved || fresh) {
          const h = 0.93 + hash(n, c + 31) * 0.14, y = this.still ? Math.atan2(-this.l.x * Math.sign(X), -this.l.z * Math.sign(X)) + (hash(n, c + 23) - 0.5) * 0.3 : this.yaw + (hash(n, c + 23) - 0.5) * 0.36, s = Math.sin(y) * h, k = Math.cos(y) * h, p = this.world(A, X);
          arr[o] = k; arr[o + 1] = 0; arr[o + 2] = -s; arr[o + 4] = 0; arr[o + 5] = h; arr[o + 6] = 0; arr[o + 8] = s; arr[o + 9] = 0; arr[o + 10] = k; arr[o + 12] = p.x; arr[o + 14] = p.z; arr[o + 15] = 1; this.up = true;
        }
        if (!seen) { arr[o] = arr[o + 2] = arr[o + 5] = arr[o + 8] = arr[o + 10] = 0; this.now[r] = -2147483648; } else arr[o + 13] = this.ground(at, X);
      }
    }
    for (let i = this.rows * FLOW.men; i < f.count; i++) arr.fill(0, i * 16, i * 16 + 11);
    f.instanceMatrix.clearUpdateRanges(); f.instanceMatrix.needsUpdate = true; if (this.up) { a.pickT = Math.min(a.pickT, 0.1); this.up = false; }
    const b = a.meshes.banner; if (b) { const e = b.instanceMatrix.array, gap = this.still ? 14 : 19, l0 = (me.a + this.run - FLOW.back) / gap; for (let i = 0; i < b.count; i++) { const o = i * 16, side = i % 2 ? 1 : -1, r = i >> 1, n = rowOf(r, Math.max(1, b.count >> 1), l0), A = n * gap + side * 3, at = A - this.run, X = this.still ? side * 12.6 : laneAt(A) + side * (9 + hash(n, side) * 9), p = this.world(A, X), h = at < this.last && (!this.still || at > -26) && r < b.count >> 1 ? 1 : 0, y = this.still ? Math.atan2(-this.l.x * side, -this.l.z * side) : this.yaw, s = Math.sin(y) * h, k = Math.cos(y) * h;
      e[o] = k; e[o + 1] = 0; e[o + 2] = -s; e[o + 4] = 0; e[o + 5] = h; e[o + 6] = 0; e[o + 8] = s; e[o + 9] = 0; e[o + 10] = k; e[o + 12] = p.x; e[o + 13] = this.ground(at, X); e[o + 14] = p.z; e[o + 15] = 1; } b.instanceMatrix.clearUpdateRanges(); b.instanceMatrix.needsUpdate = true; }
    this.drive(dt, me);
  }
  // the cars without a driver: down the lane, faster than the men, on one side of it.  What they do to him: this.knock(car)
  drive(dt, me) {
    const m = this.a.meshes.chariot; if (!m || !this.cars.length) return; const arr = m.instanceMatrix.array, scene = this.g.cine; let far = Math.max(me.a, ...this.cars.map((c) => c.z ?? -1e9));
    for (const c of this.cars) {
      if (c.z === null || c.z < me.a - 26) { far = Math.max(far + num(this.o.every_m, FLOW.every), me.a + 62); c.z = far; c.s = hash(Math.round(far), c.i) < 0.5 ? 1 : -1; c.x = 0; c.told = false; c.hit = 0; }
      if (!scene) c.z -= FLOW.carMps * dt; c.hit = Math.max(0, c.hit - dt); const X0 = laneAt(c.z + this.run) + c.s * FLOW.carSide, dz = c.z - me.a, want = carAside(X0 - me.x, dz);
      if (want && !c.told && !scene && this.knock && Math.abs(dz) < FLOW.carLong && Math.abs(X0 - me.x) < FLOW.carHit) { c.told = true; this.knock(c); }          // (it is turned aside before it comes: they strike wheel on wheel, and never stand in each other)
      c.x += clamp((Math.abs(dz) > FLOW.carSees ? 0 : want || c.x) - c.x, -5 * dt, 5 * dt); const left = carAside(X0 + c.x - me.x, dz, FLOW.carLong); if (left) c.x += left;
      const X = X0 + c.x, on = c.z < this.last, p = this.world(c.z, X), o = c.i * 16, y = this.yaw + Math.atan((laneAt(c.z + this.run + 1) - laneAt(c.z + this.run - 1)) / -2) * 0.6, s = Math.sin(y), k = Math.cos(y); p.sub(this.off);
      if (!on) { arr.fill(0, o, o + 11); continue; } arr[o] = k; arr[o + 1] = 0; arr[o + 2] = -s; arr[o + 4] = 0; arr[o + 5] = 1; arr[o + 6] = 0; arr[o + 8] = s; arr[o + 9] = 0; arr[o + 10] = k; arr[o + 12] = p.x; arr[o + 13] = this.ground(c.z, X) + Math.abs(Math.sin(this.run * 1.9 + c.i)) * 0.05; arr[o + 14] = p.z; arr[o + 15] = 1;
    }
    m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.needsUpdate = true;
  }
  // the ranks are laid out anew by the next stage (army.js stage)
  end() { const a = this.a; if (a.flow !== this) return; a.flow = null; a.U.uPart.value = 0; for (const s of a.sides) s.form = null; for (const k of ['horse', 'elephant']) if (a.meshes[k]) a.meshes[k].visible = true; if (a.ranges) for (const [k, m] of Object.entries(a.meshes)) if (m && a.ranges[k] && m.geometry.attributes.aA) { const A = m.geometry.attributes.aA; a.ranges[k].forEach(([i0, n], s) => { for (let i = i0; i < i0 + n; i++) A.array[i * 4 + 1] = s; }); A.needsUpdate = true; } }
}

export class KarnaDay {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.F = this.H = this.B = null; this.floor = 0; this.grip = null; this.log = []; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => this.end(e.objectiveId)); for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped', 'StageStarted']) b.on(k, () => this.clear());
  }
  get ctx() { return this.sys.ctx; }
  words(k) { return SAY[k][this.g.hud.lang] || SAY[k].en; }
  say(k, s = 2.4) { this.log.push(k); if (this.log.length > 40) this.log.shift(); this.g.hud.toast(this.words(k), s); }
  sound(id, o) { try { audio.play(id, o); } catch { /* no sound */ } }
  shake(k) { const f = this.g.feel; if (f && f.shake) f.shake(k); }
  live(id) { const T = this.g.runner && this.g.runner.tracker; return T ? T.active.find((o) => o.def.id === id && o.state === 'active') : null; }
  talk(id) { if (id && this.ctx) runAction({ do: 'play_dialogue', conversation: id }, this.ctx); }
  count(k) { const c = this.F && (this.F.d.params || {})[k]; if (c && this.ctx) this.ctx.addCounter(c, 1); }
  get peace() { return this.floor > 0; }          // (no blow of his counts: accident.js)
  get car() { const m = this.g.c.heroControls && this.g.c.heroControls.mount; return m && m.driving && m.chariot ? m.chariot : null; }
  hard() { const d = typeof document !== 'undefined' && document.body.dataset.difficulty; return d === 'maharathi' ? 1.5 : d === 'katha' ? 0.6 : 1; }
  begin(d) {
    const p = d && d.params; if (!p) return;
    if (p.no_fall) { this.floor = num(p.no_fall, 35); this.sys.hpFloor = this.floor; if (this.sys.heroHp < this.floor) this.sys.heroHp = this.floor; }
    if (p.arrows_lead && this.g.army) { this.g.army.leads = true; this.led = d.id; }
    if (p.flood) this.stream(d, p.flood, false); if (p.lane) this.stream(d, p.lane, true);
    if (p.waits_m) this.W = { d, m: num(p.waits_m, 48), was: null, base: new Map() };
    if (p.beside) this.B = { id: d.id, c: p.beside, n: null }; if (p.heave) this.H = { id: d.id, c: p.heave, R: new Heave(), t: 0, over: 0, fresh: true };
  }
  // a goal that is over: the crowd runs on till the next stage lays the ranks out (army.js stage; when that stage begins with a fade, in the dark)
  end(id) { if (this.led === id) this.lead0(); if (this.W && this.W.d.id === id) this.W = null; if (this.F && this.F.d.id === id) { this.F.over = true; this.F.S.knock = null; } if (this.B && this.B.id === id) this.leave(); if (this.H && this.H.id === id) this.letGo(); }
  lead0() { this.led = null; if (this.g.army) this.g.army.leads = false; }
  clear() { this.lead0(); this.W = null; this.leave(); this.letGo(); this.F = null; if (this.floor) { this.floor = 0; this.sys.hpFloor = 0; } }
  stream(d, c, still) {
    const a = this.g.army, A = this.g.locF0(c.from), B = this.g.locF0(c.to); if (!a || !a.on || !a.meshes || !A || !B) return;
    if (this.F && this.F.still && still && a.flow === this.F.S) { this.F.d = d; this.F.over = false; return; }          // (the next goal of the same lane)
    if (a.flow) a.flow.end();
    const S = new Stream(this.g, a, A, B, { ...c, still }); a.flow = S; this.F = { d, c, S, still, t: 0, deep: 0, wait: 0, side: 1, blown: false }; S.knock = (q) => this.knock(q);
  }
  update(dt) { if (!(dt > 0)) return; if (this.F) this.flows(dt); if (this.B) this.walks(); if (this.W) this.waits(); if (this.H) this.heaves(dt); }
  playing() { const g = this.g; return !g.cine && g.runner && g.runner.state === 'stage' && !(this.sys.dark && this.sys.dark.scene); }

  // who drives before him looks back and waits.  His car begins with its horses towards that one, also after the road was cut; and after a Retry
  // the mission's standing copy of the car he already drives is taken away (it was drawn beside him without a driver)
  waits() {
    const W = this.W, sys = this.sys, me = this.g.heroF0(); if (!this.car || !this.playing()) return;
    if (!W.was || Math.hypot(W.was.x - me.x, W.was.z - me.z) > 20) { const x = sys.entities(W.d.target)[0]; if (x) sys.faceHim(x); takeStanding(sys.entities((W.d.params || {}).vehicle).filter((p) => sys.isProp(p))); }
    W.was = this.g.heroF0().clone();
    for (const x of sys.entities(W.d.target)) if (x.lead && x.lead.objectiveId === W.d.id) { const r = x.lead.run, far = Math.hypot(x.pos.x - W.was.x, x.pos.z - W.was.z); if (!W.base.has(x)) W.base.set(x, r ? r.f : x.lead.speed); if (r) r.f = waitPace(W.base.get(x), far, W.m) * spent(r.t); else x.lead.speed = waitPace(W.base.get(x), far, W.m); }
  }

  // ---------------------------------------------------------------- the flood, and the way between the armies
  flows(dt) {
    const F = this.F, car = this.car; if (F.over || !this.playing()) return; F.t += dt; const q = F.S.hero(this.g.heroF0());
    if (F.still) { if (!F.blown && F.c.conch_m && q.a > F.c.conch_m) { F.blown = true; this.talk(F.c.say); try { audio.music.sting('conch'); } catch { /* no sound */ } } return; }
    F.wait -= dt; if (!car || !inCrowd(q.dx) || q.a > F.S.last - 8) { F.deep = 0; return; } F.deep += dt; if (car.speed > FLOW.tooFast && F.deep > 0.35 && F.wait <= 0 && F.t > 2) { F.wait = 3; this.say('slow'); this.count('trample_counter'); this.shake(0.08); this.sound('hit_ground', { gain: 0.7 }); }
    if (F.deep > 0.25 && car.speed > FLOW.crowdMps) car.speed += (FLOW.crowdMps - car.speed) * Math.min(1, dt * 3.2);
  }
  knock() {
    const F = this.F, car = this.car; if (!F || F.over || !this.playing()) return; if (car) car.speed *= 0.45; if (F.d.type !== 'survive') { this.sys.hurtHero(13 * this.hard()); this.say('knock'); }          // (told to stand and hold his horses he cannot keep to the other side: a fright, no wound)
    this.shake(0.22); this.sound('hit_wood', { gain: 1, rate: 0.8 }); this.sound('neigh', { gain: 0.9 });
  }
  // for the test robot: where a driver who looks ahead drives to now, or null
  way(d) {
    const F = this.F; if (!F || F.d.id !== d.id || F.over || F.still) return null; const S = F.S, q = S.hero(this.g.heroF0()), on = 13; if (q.a > S.len - 24) return null;
    F.side = freeSide(S.cars.filter((c) => c.z !== null).map((c) => ({ z: c.z - q.a, s: c.s })), F.side); const a = q.a + on; return this.g.onGround(S.world(a, laneAt(a + S.run + on * FLOW.mps / 7) + F.side * 2.1));
  }

  // ---------------------------------------------------------------- he walks at the wheel of the car
  walks() {
    const B = this.B; if (!B.n) { const n = this.sys.entities(B.c.who)[0]; if (!n || !n.pos) return; B.n = n; n.path = null; n.task = null; n.karna = true; n.ai = (m, hero, s) => this.step(m, s); }
  }
  step(n, dt) {
    const B = this.B, g = this.g, m = g.c.heroControls && g.c.heroControls.mount, car = m && m.chariot; if (!B || !car) { n.speed = 0; return true; }
    const c = car.pos.clone().sub(g.root.position), s = Math.sin(car.yaw), k = Math.cos(car.yaw), side = B.c.side ?? -1, behind = this.tight(B, car, s, k, side, dt), [wx, wz] = walkAt(car.yaw, side, behind), at = V(c.x + wx, 0, c.z + wz), d = Math.hypot(at.x - n.pos.x, at.z - n.pos.z);
    // (the road was cut, or a start at this checkpoint: he is there with the car)
    if (d > 9 || B.fresh !== false) { B.fresh = false; this.sys.moveThing(n, g.onGround(at)); n.speed = 0; n.faceTarget = at.clone().add(V(s * 5, 0, k * 5)); return true; }
    const ox = n.pos.x - c.x, oz = n.pos.z - c.z, [vx, vf] = walkPace(ox * k - oz * s, ox * s + oz * k, side, behind, Math.max(0, car.speed || 0)), v = Math.hypot(vx, vf), p = n.pos.clone(); p.x += (k * vx + s * vf) * dt; p.z += (k * vf - s * vx) * dt;
    if (v > 0.08) this.sys.moveThing(n, g.onGround(p)); n.speed = v > 0.08 ? Math.min(3.4, v) : 0; n.walkDir = V(s, 0, k); n.faceTarget = at.add(V(s * 5, 0, k * 5)); return true;
  }
  // is there a wall or a tent where he walks, or where he will be in a few steps?  (looked at four times a second; then he stays behind for a while)
  tight(B, car, s, k, side, dt) {
    B.lookT = (B.lookT || 0) - dt; B.behindT = (B.behindT || 0) - dt; const see = this.g.c.wallAhead;
    if (B.lookT <= 0 && see) { B.lookT = 0.25; const out = V(k * side, 0, -s * side); for (const f of [-1, 0.5, 3, 5.5]) if (see(V(car.pos.x + s * f, car.pos.y, car.pos.z + k * f), out, 3.2)) { B.behindT = 2; break; } }
    return B.behindT > 0;
  }
  leave() { const B = this.B; this.B = null; if (B && B.n) { B.n.ai = null; B.n.karna = false; B.n.speed = 0; } }

  // ---------------------------------------------------------------- the wheel in the earth
  frame(o) { const k = o.look || o.obj, a = Math.PI / 4 + (k ? k.rotation.y : 0), s = Math.sin(a), c = Math.cos(a); return { p: o.look ? o.look.position : o.pos, out: V(c, 0, -s), fwd: V(s, 0, c) }; }          // (prop_plain.js sunkCar: the wheel stands at the prop's place)
  heaves(dt) {
    const H = this.H, g = this.g, R = H.R, o = this.live(H.id), wheel = this.sys.entities(H.c.wheel)[0], who = this.sys.entities(H.c.with)[0]; if (!wheel || !wheel.pos || !o) return;
    const f = this.frame(wheel), s = g.state, to = (n, a, b) => g.onGround(V(f.p.x + f.out.x * a + f.fwd.x * b, 0, f.p.z + f.out.z * a + f.fwd.z * b)), look = Math.atan2(-f.out.x, -f.out.z);
    if (H.fresh) {
      H.fresh = false; const m = g.c.heroControls && g.c.heroControls.mount; if (m && m.driving) m.leaveChariot(); this.army = g.army && g.army.volley; if (g.army) g.army.volley = null;          // (while they lift nobody shoots: both armies look on)
      const p = to(null, 0.82, -0.62); this.sys.putHero(p, look, V(1, 0, 0)); s.camYaw = look + 0.62; s.camPitch = -0.16; if (!this.grip) this.grip = new Push(g); this.grip.show(R, this.words('hold')); this.say('hold', 3.5);
      if (who) { who.path = null; who.task = null; H.at = to(null, 0.82, 0.62); this.sys.moveThing(who, H.at); H.who = who; }          // (no mind of his own, or he acts nothing: acting.js)
      H.me = s.pos.clone(); H.far = s.camDist; if (s.camDist > 3) s.camDist = 3;
      const all = wheel.look && wheel.look.children[0]; H.body = all && all.children[0] ? { o: all.children[0], z: all.children[0].rotation.z, y: all.children[0].position.y } : null;
    }
    if (!this.playing()) { this.grip.down = false; return; }
    H.t += dt; const said = R.step(dt, !H.over && this.grip.held()); this.grip.draw(); s.speed = 0; if (Math.hypot(s.pos.x - H.me.x, s.pos.z - H.me.z) > 0.04) s.pos.copy(H.me);          // (the stick does not take him from the wheel)
    if (H.who) { const w = H.who; w.speed = 0; w.yaw = look; w.faceTarget = f.p; if (Math.hypot(w.pos.x - H.at.x, w.pos.z - H.at.z) > 0.05) this.sys.moveThing(w, H.at); }
    H.act = (H.act || 0) - dt; if (H.pose !== R.lifts || H.act <= 0) { H.pose = R.lifts; this.pose(R.lifts); }
    if (said) { if (said !== 'over') this.say(said, said === 'hold' ? 4 : 2.8); if (said === 'again' || said === 'once') { this.slide(); if (said === 'again') this.talk(H.c.again); } if (said === 'hold') this.grip.el && this.grip.el.classList.add('on'); if (said === 'over') { this.slide(); this.say('over', 4.5); this.grip.hide(); H.over = 0.01; } this.grip.el && (this.grip.el.querySelector('span').textContent = said === 'over' ? '' : this.words(said)); }
    if (R.lifts) { H.creak = (H.creak || 0) - dt; if (H.creak <= 0) { H.creak = 0.9 + Math.random() * 0.7; this.sound('hit_wood', { gain: 0.35, rate: 0.42 + Math.random() * 0.12 }); this.shake(0.03); } }
    if (H.body) { const j = R.lifts ? Math.sin(H.t * 31) * 0.004 : 0; H.body.o.rotation.z = H.body.z + R.v * 0.13 + j - R.deep * 0.035; H.body.o.position.y = H.body.y + R.v * 0.1 - R.deep * 0.05; }
    if (H.over) { const was = H.over; H.over += dt; if (was < 1.6 && H.over >= 1.6) this.talk(H.c.over); if (H.over > 6) o.elapsed = Math.max(o.elapsed, o.durationS); }
    else if (o.elapsed > o.durationS - 0.5) o.elapsed = o.durationS - 0.5;          // (the clock of the goal does not end it: the third heave does, press he or not)
  }
  slide() { this.sound('hit_ground', { gain: 0.8, rate: 0.6 }); this.sound('hit_wood', { gain: 0.6, rate: 0.5 }); this.shake(0.12); }
  pose(lifts) {
    const H = this.H, h = this.g.c.heroControls; H.act = 9; if (h && h.heroGesture) h.heroGesture(lifts ? 'act_wrestle' : 'act_tired_wheel', 10);
    if (H.who && this.g.acting && H.did !== lifts) { H.did = lifts; this.g.acting.perform(H.who.id, lifts ? 'wrestle' : 'sad', { loop: true }); }
  }
  letGo() { const H = this.H; this.H = null; if (this.grip) this.grip.hide(); if (H && H.far) this.g.state.camDist = H.far; if (H && H.who) { H.who.faceTarget = null; if (this.g.acting) this.g.acting.stop(H.who.id); } if (H && this.army && this.g.army && this.g.army.on) { this.g.army.volley = null; this.army = null; } }
}
