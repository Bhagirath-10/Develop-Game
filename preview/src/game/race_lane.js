// Where a race's rivals drive.  Each has a lane beside the course's middle line (laneOf), all on the same side, so that
// who comes back from the turning post does not meet who drives to it; at the start they stand in rows.  The lane gives
// way to walls (the free road to either side is looked up once every 4 m of course, by the hero's own wall test, a
// little ahead of whoever comes first), and no car drives into the hero's or another rival's: it goes round, and where
// the road is too narrow for two it keeps behind.
import * as THREE from 'three';

const CAR = { l: 2.0, w: 0.8 }, MAN = { l: 0.35, w: 0.35 }, GAP = 0.4;      // half length, half width of car and team; the air between
// m of course a look, m before and after a corner in which it is turned, m to a side, m/s from lane to lane
const STEP = 4, TURN = 4, WIDE = 8.5, EASE = 2.6;
const _s = new THREE.Vector3(), _p = new THREE.Vector3();

export class Lanes {
  // line(m): the middle line's point (frame 0) m metres down the course; corners: where it turns sharply (metres)
  constructor(g, line, len, corners, onFoot) { this.g = g; this.line = line; this.len = len; this.corners = corners; this.B = onFoot ? MAN : CAR; this.rooms = new Map(); this.looks = 0; this.t = 0; this.cars = new Map(); }
  dir(a, b) { const p = this.line(Math.max(0, Math.min(this.len, a))), q = this.line(Math.max(0, Math.min(this.len, b))), l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return [(q.x - p.x) / l, (q.z - p.z) / l]; }
  // the frame of the course at m: the point, the way on (x, z) and the lanes' plus side (sx, sz).  Round a corner the frame
  // turns within 8 m; at a turning post it turns so that a car on the plus side drives a half circle round the post.
  // Before the start (m < 0): straight back from it
  at(m) {
    const p0 = this.line(Math.max(0, Math.min(this.len, m))), c = this.corners.find((q) => q > 0 && q < this.len && Math.abs(q - m) < TURN); let x, z;
    if (c === undefined) [x, z] = this.dir(Math.min(this.len - 1.5, Math.max(0, m - 0.75)), Math.max(1.5, Math.min(this.len, m + 0.75)));
    else { const [ax, az] = this.dir(c - TURN - 1, c - 0.1), [bx, bz] = this.dir(c + 0.1, c + TURN + 1); let t = Math.atan2(bx * az - bz * ax, ax * bx + az * bz); if (t > 2.6) t -= 2 * Math.PI; const k = t * (m - c + TURN) / (2 * TURN), s = Math.sin(k), o = Math.cos(k); x = ax * o + az * s; z = az * o - ax * s; }
    const p = m < 0 ? { x: p0.x + x * m, z: p0.z + z * m } : p0; return { p, x, z, sx: z, sz: -x };
  }
  // metres from p to the first wall that way, at most WIDE
  free(p, x, z) {
    const W = this.g.c.wallAhead; if (!W) return WIDE; const o = this.g.sceneOf(_p.copy(p)), hit = (d) => { this.looks++; return !!W(o, _s.set(x, 0, z), d); }; if (!hit(WIDE)) return WIDE;
    let lo = 0, hi = WIDE; for (let i = 0; i < 5; i++) { const mid = (lo + hi) / 2; if (hit(mid)) hi = mid; else lo = mid; } return lo;
  }
  look(i) {
    let r = this.rooms.get(i); if (r && (!r.far || this.t - r.t < 2)) return r; const m = Math.min(this.len, i * STEP), F = this.at(m), p = this.g.onGround(new THREE.Vector3(F.p.x, 0, F.p.z)); const turn = this.corners.some((c) => Math.abs(c - m) < 5), half = (turn ? this.B.l : this.B.w) + GAP;
    r = { hi: this.free(p, F.sx, F.sz) - half, lo: half - this.free(p, -F.sx, -F.sz), t: this.t, far: this.g.heroF0().distanceTo(p) > 120 }; this.rooms.set(i, r); return r;
  }
  // the lanes free of walls for a car's whole length at m: [lowest, highest], or the middle of a road too narrow
  room(m) {
    const a = Math.floor((m - this.B.l) / STEP), b = Math.ceil((Math.min(this.len, m) + this.B.l) / STEP); let hi = 1e9, lo = -1e9; for (let i = a; i <= b; i++) { const r = this.look(i); hi = Math.min(hi, r.hi); lo = Math.max(lo, r.lo); }
    return lo <= hi ? [lo, hi] : [(lo + hi) / 2, (lo + hi) / 2];
  }
  // is the ground open d metres back from the start?
  behind(d) { const F = this.at(0); return this.free(this.g.onGround(new THREE.Vector3(F.p.x, 0, F.p.z)), -F.x, -F.z) > Math.min(WIDE - 0.1, d + this.B.l); }
  // does a car at m in this lane stand in one of the others ({ x, z, yaw })?
  hits(F, lane, others) {
    const B = this.B, x = F.p.x + F.sx * lane, z = F.p.z + F.sz * lane;
    for (const o of others) {
      const dx = o.x - x, dz = o.z - z; if (dx * dx + dz * dz > 40) continue; const c = Math.abs(Math.sin(o.yaw) * F.x + Math.cos(o.yaw) * F.z), s = Math.sqrt(Math.max(0, 1 - c * c)), O = o.box || B;
      if (Math.abs(dx * F.x + dz * F.z) < B.l + GAP + c * O.l + s * O.w && Math.abs(dx * F.sx + dz * F.sz) < B.w + GAP + s * O.l + c * O.w) return true;
    }
    return false;
  }
  // (far from the player the walls may not be there yet: looked at again after 2 s)
  // one step of rival rv toward metre m in his lane `want`; hero: the player's car { x, z, yaw }.
  // -> { pos, yaw, ahead }.  He who stays in his lane gives way
  // to those before him, he who changes it to all; two who hold each other up for 4 s pass by each other all the same
  // (not before the finish: there they stop in a row)
  drive(rv, m, want, hero, dt) {
    const all = [hero], fore = [hero], mine = rv.m ?? 1e9; if (!(rv.held > 4 && rv.m < this.len - 40)) for (const [k, c] of this.cars) if (k !== rv) { all.push(c); if (c.m > mine || (c.m === mine && c.n < (this.cars.get(rv) || {}).n)) fore.push(c); }
    const first = rv.m === undefined; let to = first ? m : Math.min(m, rv.m + 13 * dt), best = null;
    for (let back = 0; back <= (first ? 20 : 0) && !best; back += 1) {
      const u = to - back; if (u < 0 && !this.behind(-u)) break; const F = this.at(u), [lo, hi] = this.room(u), w = Math.max(lo, Math.min(hi, want)), near = this.room(Math.min(this.len, u + 7)), aim = Math.max(lo, Math.min(hi, Math.max(near[0], Math.min(near[1], w))));      // (he moves over before the wall comes)
      for (let k = 0; k < 30; k++) {
        const c = aim + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.6; if (c < lo - 1e-6 || c > hi + 1e-6) continue; if (this.hits(F, c, !first && Math.abs(c - rv.lane) < 0.05 ? fore : all)) continue;
        const lane = first ? c : rv.lane + Math.max(-EASE * dt, Math.min(EASE * dt, c - rv.lane)), l = Math.max(lo, Math.min(hi, lane)); if (first || !this.hits(F, l, Math.abs(l - rv.lane) < 0.05 ? fore : all)) best = { m: u, lane: l, F }; break;
      }
    }
    rv.held = best ? Math.max(0, (rv.held || 0) - dt * 2) : (rv.held || 0) + dt;
    if (!best) { const u = first ? m : rv.m, F = this.at(u), [lo, hi] = this.room(u); best = { m: u, lane: Math.max(lo, Math.min(hi, first ? want : rv.lane)), F }; }       // no room beside: he waits behind
    rv.m = best.m; rv.lane = best.lane; const F = best.F, yaw = Math.atan2(F.x, F.z); this.cars.set(rv, { x: F.p.x + F.sx * rv.lane, z: F.p.z + F.sz * rv.lane, yaw, m: rv.m, n: this.cars.has(rv) ? this.cars.get(rv).n : this.cars.size }); return { pos: new THREE.Vector3(F.p.x + F.sx * rv.lane, 0, F.p.z + F.sz * rv.lane), yaw, ahead: new THREE.Vector3(F.p.x + F.sx * rv.lane + F.x * 25, 0, F.p.z + F.sz * rv.lane + F.z * 25) };
  }
}
export const laneOf = (i) => (i % 2 ? 4.6 : 2.4);
// the course of systems.js' race: its metres where it turns by more than 25 degrees (and both ends)
export function cornersOf(start, path) {
  const P = [start, ...path.map((k) => k.km)], out = [0]; let m = 0;
  for (let i = 1; i < P.length; i++) { m += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y) * 1000; if (i + 1 >= P.length) { out.push(m); break; } const a = Math.atan2(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y), b = Math.atan2(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y); if (Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) > 0.44) out.push(m); }
  return out;
}
