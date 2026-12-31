// Where a race's rivals drive.  Each has a lane beside the course's middle line (laneOf), all on the same side, so that
// who comes back from the turning post does not meet who drives to it; at the start they stand in rows.  The lane gives
// way to walls (the free road to either side is looked up once every 4 m of course, by the hero's own wall test, a
// little ahead of whoever comes first), and no car drives into the hero's or another rival's: it goes round, and where
// the road is too narrow for two it keeps behind.
import * as THREE from 'three';
import { solidAt } from './player/mountcollide.js';

// metres behind and ahead of the origin (a car's is its axle: solid_bodies.js SHAPE), half the width, and the air between
const CAR = { b: 1.55, f: 4.05, w: 0.8 }, MAN = { b: 0.35, f: 0.35, w: 0.35 }, HORSE = { b: 1.1, f: 1.3, w: 0.4 }, GAP = 0.4;
// m of course a look, m before and after a corner in which it is turned, before and after a post one at a time, m to a side, m/s from lane to lane, m of course looked at to come past the player
const STEP = 4, TURN = 4, IN = 11, OUT = 9, WIDE = 8.5, EASE = 2.6, AWAY = 22, STAY = 12;
const _s = new THREE.Vector3(), _p = new THREE.Vector3();

export class Lanes {
  // line(m): the middle line's point (frame 0) m metres down the course; corners: where it turns sharply (metres)
  constructor(g, line, len, corners, onFoot, horses) { this.onFoot = !!onFoot; this.horses = !!horses; this.g = g; this.line = line; this.len = len; this.corners = corners; this.B = onFoot ? MAN : horses ? HORSE : CAR; this.rooms = new Map(); this.looks = 0; this.t = 0; this.cars = new Map(); this.asked = new Map(); this.his = null; }
  dir(a, b) { const p = this.line(Math.max(0, Math.min(this.len, a))), q = this.line(Math.max(0, Math.min(this.len, b))), l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return [(q.x - p.x) / l, (q.z - p.z) / l]; }
  // the frame of the course at m: the point, the way on (x, z) and the lanes' plus side (sx, sz).  Round a corner the frame
  // turns within 8 m; at a turning post it turns so that a car on the plus side drives a half circle round the post.
  // Before the start (m < 0): straight back from it; after the finish straight on
  at(m) {
    const p0 = this.line(Math.max(0, Math.min(this.len, m))), c = this.corners.find((q) => q > 0 && q < this.len && Math.abs(q - m) < TURN); let x, z;
    if (c === undefined) [x, z] = this.dir(Math.min(this.len - 1.5, Math.max(0, m - 0.75)), Math.max(1.5, Math.min(this.len, m + 0.75)));
    else { const [ax, az] = this.dir(c - TURN - 1, c - 0.1), [bx, bz] = this.dir(c + 0.1, c + TURN + 1); let t = Math.atan2(bx * az - bz * ax, ax * bx + az * bz); if (t > 2.6) t -= 2 * Math.PI; const k = t * (m - c + TURN) / (2 * TURN), s = Math.sin(k), o = Math.cos(k); x = ax * o + az * s; z = az * o - ax * s; }
    const e = m < 0 ? m : Math.max(0, m - this.len), p = e ? { x: p0.x + x * e, z: p0.z + z * e } : p0; return { p, x, z, sx: z, sz: -x };
  }
  // metres from p to the first wall, trunk, cart or well that way, at most WIDE
  free(p, x, z, wide = WIDE) {
    const w = this.g.world, o = this.g.sceneOf(p); let far = this.wallAt(p, x, z, wide); if (w && w.toWorldKm) for (let d = 0.5; d < far; d += 0.5) if (solidAt(w, _p.set(o.x + x * d, o.y, o.z + z * d), 0.25)) { far = Math.max(0, d - 0.5); break; } return far;
  }
  wallAt(p, x, z, wide = WIDE) {
    const W = this.g.c.wallAhead; if (!W) return wide; const o = this.g.sceneOf(_p.copy(p)), hit = (d) => { this.looks++; return !!W(o, _s.set(x, 0, z), d); }; if (!hit(wide)) return wide;
    let lo = 0, hi = wide; for (let i = 0; i < 5; i++) { const mid = (lo + hi) / 2; if (hit(mid)) hi = mid; else lo = mid; } return lo;
  }
  look(i) {
    let r = this.rooms.get(i); if (r && (!r.far || this.t - r.t < 2)) return r; const m = i * STEP, F = this.at(m), p = this.g.onGround(new THREE.Vector3(F.p.x, 0, F.p.z)); const turn = this.corners.some((c) => Math.abs(c - m) < 5), half = (turn ? this.B.f : this.B.w) + GAP, wide = turn ? WIDE + this.B.f : WIDE;
    r = { hi: this.free(p, F.sx, F.sz, wide) - half, lo: half - this.free(p, -F.sx, -F.sz, wide), t: this.t, far: this.g.heroF0().distanceTo(p) > 120 }; this.rooms.set(i, r); return r;
  }
  // the lanes free of walls for a car's whole length at m: [lowest, highest], or the middle of a road too narrow
  room(m) {
    const a = Math.floor((m - this.B.b) / STEP), b = Math.ceil((m + this.B.f) / STEP); let hi = 1e9, lo = -1e9; for (let i = a; i <= b; i++) { const r = this.look(i); hi = Math.min(hi, r.hi); lo = Math.max(lo, r.lo); }
    return lo <= hi ? [lo, hi] : [(lo + hi) / 2, (lo + hi) / 2];
  }
  // is the ground open d metres back from the start?
  behind(d) { const F = this.at(0); return this.free(this.g.onGround(new THREE.Vector3(F.p.x, 0, F.p.z)), -F.x, -F.z) > Math.min(WIDE - 0.1, d + this.B.b); }
  // two cars, a at (x, z) looking along (fx, fz): does b ({ x, z, yaw }) reach into it?  gap: the air kept; more: m added before b
  meet(x, z, fx, fz, b, gap, more = 0) {
    const B = this.B, l = (B.f + B.b) / 2, bl = l + more / 2, sx = Math.sin(b.yaw), cz = Math.cos(b.yaw), o = (B.f - B.b) / 2, bo = o + more / 2;
    const dx = b.x + sx * bo - x - fx * o, dz = b.z + cz * bo - z - fz * o; if (dx * dx + dz * dz > 400) return false; const c = Math.abs(sx * fx + cz * fz), s = Math.abs(sx * fz - cz * fx);
    return Math.abs(dx * fx + dz * fz) < l + gap + c * bl + s * B.w && Math.abs(dx * fz - dz * fx) < B.w + gap + s * bl + c * B.w && Math.abs(dx * sx + dz * cz) < bl + gap + c * l + s * B.w && Math.abs(dx * cz - dz * sx) < B.w + gap + s * l + c * B.w;
  }
  hits(F, lane, others, more = 0) { const x = F.p.x + F.sx * lane, z = F.p.z + F.sz * lane; return others.some((o) => this.meet(x, z, F.x, F.z, o, GAP, o.hero ? more : 0)); }
  // how deep (m) does b reach into it, with 0.1 m of air?  0 or less: they are apart
  over(x, z, fx, fz, b) {
    const B = this.B, l = (B.f + B.b) / 2, o = (B.f - B.b) / 2, sx = Math.sin(b.yaw), cz = Math.cos(b.yaw), dx = b.x + sx * o - x - fx * o, dz = b.z + cz * o - z - fz * o; if (dx * dx + dz * dz > 400) return -1;
    const c = Math.abs(sx * fx + cz * fz), s = Math.abs(sx * fz - cz * fx), L = l + 0.1 + c * l + s * B.w, W = B.w + 0.1 + s * l + c * B.w;
    return Math.min(L - Math.abs(dx * fx + dz * fz), W - Math.abs(dx * fz - dz * fx), L - Math.abs(dx * sx + dz * cz), W - Math.abs(dx * cz - dz * sx));
  }
  // from (x, z, yaw) to there: into b, or deeper into it?  (out of it he may always)
  into(x0, z0, yaw0, x1, z1, yaw1, b) { const d = this.over(x1, z1, Math.sin(yaw1), Math.cos(yaw1), b); return d > 0 && d > this.over(x0, z0, Math.sin(yaw0), Math.cos(yaw0), b) + 1e-4; }
  // the player's chariot at p (frame 0) goes `step` m along his yaw: into a rival's?  -> that rival's pace, else null
  stops(p, yaw, step) {
    for (const [k, c] of this.cars) if (!c.thru && this.into(p.x, p.z, yaw, p.x + Math.sin(yaw) * step, p.z + Math.cos(yaw) * step, yaw, c)) {
      // (nose to nose, and he has pushed for a second and a half: that one makes room)
      if (step > 0 && Math.cos(yaw - c.yaw) < 0.3) { if (!(this.t - this.pushT < 0.3)) this.push0 = this.t; this.pushT = this.t; if (this.t - this.push0 > 1.5) this.asked.set(k, this.t); } return c.v; }
    return null;
  }
  // he turns from yaw0 to yaw1 on the spot: does his team or his box sweep into a rival's?  (Forward he was held, and the pole
  // swung into the other car all the same; once in it nothing held either of them)
  // The rival in the way of his turn is asked to make room (give); look: only looked at
  turns(p, yaw0, yaw1, look) { let hit = false; for (const [k, c] of this.cars) if (!c.thru && this.into(p.x, p.z, yaw0, p.x, p.z, yaw1, c)) { hit = true; if (look) break; this.asked.set(k, this.t); this.wheelT = this.t; } return hit; }
  // what the player does, looked at once a step: wheelT, when he last turned his team on the spot; stayT, since when he has not stirred
  watch(hero) {
    const H = this.his; if (!H) { this.his = { x: hero.x, z: hero.z, yaw: hero.yaw, t: this.t }; this.stayT = this.t; this.wheelT = this.wheelT ?? -99; return; } if (H.t === this.t) return;
    const go = Math.hypot(hero.x - H.x, hero.z - H.z), turn = Math.abs(Math.atan2(Math.sin(hero.yaw - H.yaw), Math.cos(hero.yaw - H.yaw))), dt = Math.max(1e-3, Math.abs(this.t - H.t));
    if (turn / dt > 0.1 && go / dt < 1.2) this.wheelT = this.t; if (go > 0.02 || turn > 0.005) this.stayT = this.t; H.x = hero.x; H.z = hero.z; H.yaw = hero.yaw; H.t = this.t;
  }
  // how near (m) does a car at (x, z) looking along (fx, fz) come to the player's axle?  He turns on the spot about it, and his pole is 4.05 m long
  round(x, z, fx, fz, hero) { const B = this.B, dx = hero.x - x, dz = hero.z - z, a = dx * fx + dz * fz, b = Math.abs(dx * fz - dz * fx); return Math.hypot(Math.max(0, a - B.f, -B.b - a), Math.max(0, b - B.w)); }
  // may rival rv drive to F, lane, while the player turns there?  Not nearer to him than his pole reaches
  sweeps(rv, F, lane, hero) {
    if (this.onFoot || this.t - this.wheelT > 1.2) return false; const q = this.cars.get(rv), reach = Math.hypot(this.B.f, this.B.w) + 0.15, d = this.round(F.p.x + F.sx * lane, F.p.z + F.sz * lane, F.x, F.z, hero); return !!q && d < reach && d < this.round(q.x, q.z, Math.sin(q.yaw), Math.cos(q.yaw), hero) - 1e-4;
  }
  // the player's way is held by him: straight back in his lane until there is room, and whoever stands behind him too; is that no way out
  // (the pole is before his wheels), then on
  give(rv, hero, dt) {
    if (!(this.t - this.asked.get(rv) < 0.6)) return null; const now = this.at(rv.m);
    for (const way of [-1, 1]) {
      const u = Math.max(0, Math.min(this.len, rv.m + way * 3 * dt)), F = this.at(u), [lo, hi] = this.room(u), l = Math.max(lo, Math.min(hi, rv.lane)); let free = u !== rv.m && !this.presses(rv, F, l, hero);
      if (free) for (const [k, c] of this.cars) if (k !== rv && this.hits(F, l, [c]) && !this.hits(now, rv.lane, [c])) { this.asked.set(k, this.t); free = false; } if (free) return { m: u, lane: l, F };
    }
    return null;
  }
  // the player is close beside him, and he drives on: not over into him
  presses(rv, F, lane, hero) { const q = this.cars.get(rv); return !!q && this.into(q.x, q.z, q.yaw, F.p.x + F.sx * lane, F.p.z + F.sz * lane, Math.atan2(F.x, F.z), hero); }
  isPost(c) { const [ax, az] = this.dir(c - 5, c - 0.1), [bx, bz] = this.dir(c + 0.1, c + 5); return ax * bx + az * bz < -0.3; }
  // a turning post ahead of metre m with another team in the turn (a team is 5.5 m long): how far he may go now, else null.
  // One at a time round it; who has waited 8 s (3 s for the player) goes all the same.  (Horses are short: no waiting)
  turnFree(rv, m, hero) {
    if (this.onFoot || this.horses || rv.wait > 8 || rv.round) return null; this.posts = this.posts || this.corners.filter((c) => c > 0 && c < this.len && this.isPost(c));
    const c = this.posts.find((q) => rv.m <= q - IN && m > q - IN); if (c === undefined) return null; const P = this.line(c);
    for (const [k, o] of this.cars) if (k !== rv && o.m > c - IN && o.m < c + OUT) return c - IN; return Math.hypot(hero.x - P.x, hero.z - P.z) < IN - 3 && !(rv.wait > 3) ? c - IN : null;
  }
  // (far from the player the walls may not be there yet: looked at again after 2 s)
  // the lane nearest his own on which he comes past the player where that one stands now, for the next AWAY metres (round a post
  // too: outside of him, half a circle).  null: there is none
  past(rv, hero) {
    const m0 = Math.max(0, rv.m - 2), n = Math.min(this.len, rv.m + AWAY), F = []; let lo = -1e9, hi = 1e9; for (let m = m0; m <= n; m += 1) { F.push(this.at(m)); const [a, b] = this.room(m); lo = Math.max(lo, a); hi = Math.min(hi, b); }
    if (this.corners.some((c) => c > m0 && c < n && c < this.len - 1 && this.isPost(c))) lo = Math.max(lo, 1);          // (not inside of the post: he would turn on the spot)
    for (let k = 0; k < 40; k++) { const c = rv.lane + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5; if (c >= lo && c <= hi && !F.some((f) => this.hits(f, c, [hero]))) return c; } return null;
  }
  // nose to nose with him: a step back, and over to that lane.  null: no such lane, somebody behind him, or he is there
  backOff(rv, hero, all, dt) {
    const c = rv.round ? rv.round.lane : this.past(rv, hero); if (c === null) return null; rv.round = rv.round || { lane: c, to: rv.m + AWAY };
    const u = Math.max(0, rv.m - 3 * dt), F = this.at(u), lane = rv.lane + Math.max(-EASE * dt, Math.min(EASE * dt, c - rv.lane)), x = F.p.x + F.sx * lane, z = F.p.z + F.sz * lane, q = this.cars.get(rv);
    if (this.hits(F, lane, all) || (this.meet(x, z, F.x, F.z, hero, 0.05) && !this.meet(q.x, q.z, Math.sin(q.yaw), Math.cos(q.yaw), hero, 0.05))) return null;
    rv.back = Math.abs(lane - c) < 0.05 ? 0 : Math.max(0, rv.back - 3 * dt); return { m: u, lane, F };
  }
  // one step of rival rv toward metre m in his lane `want`; hero: the player's car { x, z, yaw }.  -> { pos, yaw, ahead }.
  // He who stays in his lane gives way to those before him, he who changes it to all; two who hold each other up for 4 s
  // pass by each other all the same (not before the finish: there they stop in a row).  He makes room for the player who
  // comes up behind him; no room: he drives on before him
  drive(rv, m, want, hero, dt) {
    hero.hero = true; this.watch(hero); const all = [], fore = [], mine = rv.m ?? 1e9; if (!(rv.held > 4 && rv.m < this.len - 40)) for (const [k, c] of this.cars) if (k !== rv) { all.push(c); if (c.m > mine || (c.m === mine && c.n < (this.cars.get(rv) || {}).n)) fore.push(c); }
    const F0 = rv.m === undefined ? null : this.at(rv.m), on = F0 && this.hits(F0, rv.lane, [hero]), first = !F0 || (on && this.t < 3); let to = first ? m : Math.min(m, rv.m + 13 * dt), best = null; const stop = first ? null : rv.thru > 0 ? null : this.turnFree(rv, to, hero); if (stop !== null) { to = Math.max(rv.m, Math.min(to, stop)); rv.wait = (rv.wait || 0) + dt; }
    // (the player is behind him, or in him from behind: he is no reason to stand still)
    const back0 = F0 && (hero.x - F0.p.x - F0.sx * rv.lane) * F0.x + (hero.z - F0.p.z - F0.sz * rv.lane) * F0.z < (on ? 1 : -1);
    if (rv.thru > 0) { if ((rv.thru -= dt) <= 0 && on) rv.thru = 0.5; } else if (rv.held > 1.2 && !(rv.back > 0) && !first && this.hits(this.at(to), rv.lane, [hero], 2)) { if ((rv.tries || 0) < 2) { rv.tries = (rv.tries || 0) + 1; rv.back = 7; rv.held = 0; rv.round = null; } else if (rv.held > 2.5 && this.t - this.stayT > STAY) rv.thru = 3; }          // (nose to nose with the player, neither can go on: he backs off and comes round him.  Twice in vain he waits; only past one who has not stirred for 12 s, across a road too narrow, he drives through him, once, and does not stop in him)
    if (rv.round) { if (rv.m >= rv.round.to || rv.held > 1.2) { if (rv.m >= rv.round.to) rv.tries = 0; rv.round = null; } else want = rv.round.lane; }
    if (rv.back > 0) { best = this.backOff(rv, hero, all, dt); if (!best) rv.back = 0; }
    if (!best && !first && !(rv.thru > 0)) best = this.give(rv, hero, dt);
    if (!best) for (const mode of first ? [0] : back0 ? (on ? [6, 0, -1] : [6, 0]) : [0]) {
      const H = mode < 0 || rv.thru > 0 ? [] : [hero], more = Math.max(0, mode);
      for (let back = 0; back <= (first ? 24 : 0) && !best; back += 1) {
        const u = to - back; if (u < 0 && !this.behind(-u)) break; const F = this.at(u), [lo, hi] = this.room(u), w = Math.max(lo, Math.min(hi, want)), near = this.room(u + 7), aim = Math.max(lo, Math.min(hi, Math.max(near[0], Math.min(near[1], w))));      // (he moves over before the wall comes)
        for (let k = 0; k < 30; k++) {
          const c = aim + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.6; if (c < lo - 1e-6 || c > hi + 1e-6) continue; if (this.hits(F, c, !first && Math.abs(c - rv.lane) < 0.05 ? [...H, ...fore] : [...H, ...all], more)) continue;
          const lane = first ? c : rv.lane + Math.max(-EASE * dt, Math.min(EASE * dt, c - rv.lane)), l = Math.max(lo, Math.min(hi, lane)); if (first || !(this.hits(F, l, [...(more && !(rv.thru > 0) ? [hero] : H), ...(Math.abs(l - rv.lane) < 0.05 ? fore : all)]) || (!first && !(rv.thru > 0) && ((mode < 0 && this.presses(rv, F, l, hero)) || this.sweeps(rv, F, l, hero))))) best = { m: u, lane: l, F }; break;
        }
      }
      if (best) break;
    }
    rv.held = best ? Math.max(0, (rv.held || 0) - dt * 2) : (rv.held || 0) + dt;
    // side by side where the road grows narrow: the one behind reins back until the other is before him
    if (!best && rv.held > 0.8) {
      const u = rv.m - 2.5 * dt, F = this.at(u), [lo, hi] = this.room(u), l = Math.max(lo, Math.min(hi, rv.lane)); let near = false; for (const [k, c] of this.cars) if (k !== rv && (c.m > mine || (c.m === mine && c.n < (this.cars.get(rv) || {}).n)) && c.m - mine < 7) near = true;
      if (near && !this.hits(F, l, all) && !this.presses(rv, F, l, hero)) best = { m: u, lane: l, F };
    }
    if (!best) { const u = first ? m : rv.m, F = this.at(u), [lo, hi] = this.room(u); best = { m: u, lane: Math.max(lo, Math.min(hi, first ? want : rv.lane)), F }; }       // no room beside: he waits behind
    const v = F0 && dt > 0 ? Math.max(0, best.m - rv.m) / dt : 0, F = best.F, yaw = Math.atan2(F.x, F.z), n = this.cars.has(rv) ? this.cars.get(rv).n : this.cars.size; if (stop === null && best.m > rv.m) rv.wait = 0; rv.m = best.m; rv.lane = best.lane;
    const x = F.p.x + F.sx * rv.lane, z = F.p.z + F.sz * rv.lane; this.cars.set(rv, { x, z, yaw, v, m: rv.m, n, thru: rv.thru > 0 }); return { pos: new THREE.Vector3(x, 0, z), yaw, ahead: new THREE.Vector3(x + F.x * 25, 0, z + F.z * 25) };
  }
}
export const laneOf = (i) => (i % 2 ? 4.6 : 2.4);
// the course of systems.js' race: its metres where it turns by more than 25 degrees (and both ends)
export function cornersOf(start, path) {
  const P = [start, ...path.map((k) => k.km)], out = [0]; let m = 0;
  for (let i = 1; i < P.length; i++) { m += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y) * 1000; if (i + 1 >= P.length) { out.push(m); break; } const a = Math.atan2(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y), b = Math.atan2(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y); if (Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) > 0.44) out.push(m); }
  return out;
}
// the marks { km } of a race that are nearer to the finish than he who starts at `start` (a road that was cut: the rest of it)
export const stillAhead = (start, marks, end) => { const d = (p) => Math.hypot(p.x - end.x, p.y - end.y), s = d(start); return marks.filter((k) => d(k.km) < s); };

// The race is over: who is still on the road comes in behind him.  Each rival stood on foot where he was at that moment, a hundred
// metres off, and in the talk at the line the player went back for him ("A pretty race, old man", and the old man was not there).
// Two and two behind the player, where he does not look; [[rival, x, z]] for the rivals not home after t seconds.
export function comesIn(rivals, t, pos, yaw, horses) {
  const s = Math.sin(yaw), c = Math.cos(yaw), row = horses ? 4 : 2.5, wide = horses ? 3.2 : 2.6;
  return rivals.filter((r) => r.time >= t && r.time < Infinity).map((r, i) => { const back = 7 + row * Math.floor(i / 2), side = i % 2 ? wide : -wide; return [r, pos.x - s * back + c * side, pos.z - c * back - s * side]; });
}

// params.rival_near: a race needs him in the picture.  He keeps some ten metres before the player, in a lane well beside him (27 m off he was hidden by the player's own team and the metres on the arrow): he waits a little for one who is far
// behind and drives harder when he is passed; on the last quarter of the road each drives as he can.  r.t / rv.time stays the
// part of the road he has done, as for every rival (his time is what it would be at this pace)
export const NEAR = { ahead: 8, soft: 14, lane: 3.6, slow: 0.25, fast: 1.2, last: [0.92, 1.1], wait_s: 12 };          // (he holds his horses till the player starts: he was a dot on the plain before the words were read)
export function doneOf(r, me) {          // how far along the road the player is, metres; never back, never a jump over a loop of it
  let prev = r.start, m = 0, best = null; const was = r.mine || 0;
  for (const k of r.path || r.route) { const a = prev, b = k.km, x = (b.x - a.x) * 1000, y = (b.y - a.y) * 1000, l2 = x * x + y * y, l = Math.sqrt(l2); if (l > 0) { const t = Math.max(0, Math.min(1, (((me.x - a.x) * x + (me.y - a.y) * y) * 1000) / l2)), d = Math.hypot((a.x - me.x) * 1000 + x * t, (a.y - me.y) * 1000 + y * t), at = m + l * t; if (at > was - 30 && at < was + 80 && (!best || d < best.d)) best = { d, at }; } m += l; prev = b; }
  return (r.mine = best ? Math.max(was, best.at) : was);
}
// The player's gold line on the map is the rival's road too, from before they start (Ashu had a straight line of 474 m through the city wall,
// the player 778 m by the gate: nobody saw him after the first field).  line: km points, from the player to the goal.
export function sameRoad(r, line) {
  if (r.asLine || r.off || r.route.length !== 1 || !line || line.length < 3) return false; const end = r.route[0].km, m = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000, z = line[line.length - 1]; if (m(z, end) > 40 || m(line[0], r.start) > 70) return false;
  for (const rv of r.rivals) if (!rv.v && Number.isFinite(rv.time) && rv.time < 1e8) rv.v = r.len / rv.time;
  r.asLine = true; r.path = [...line.slice(1).filter((q) => m(q, end) > 2).map((km) => ({ km })), { km: end }]; let len = 0, p = r.start; for (const k of r.path) { len += m(p, k.km); p = k.km; } r.len = len; r.lanes = null; r.mine = 0; for (const rv of r.rivals) if (rv.v) rv.time = len / rv.v; return true;
}
export function nearRival(rv, r, me, dt) {
  if (rv.home || !Number.isFinite(rv.time) || !(r.len > 0)) return; const v = rv.v || (rv.v = r.len / rv.time), s = rv.s || 0, mine = doneOf(r, me), last = s > r.len * 0.75 && mine > r.len * 0.6, gap = s - mine - (last ? 0 : NEAR.ahead);
  if (!r.off) { if (mine < 4 && r.t < NEAR.wait_s) { rv.s = 0; rv.time = 1e9; return; } r.off = true; }
  const [lo, hi] = last ? NEAR.last : [NEAR.slow, NEAR.fast], k = Math.max(lo, Math.min(hi, 1 - gap / NEAR.soft)); rv.s = Math.min(r.len, s + v * k * dt); rv.time = r.t * r.len / Math.max(0.01, rv.s); if (rv.s >= r.len) { rv.home = true; rv.time = r.t; }
}
