// TEST ONLY: the feet of the test's own player (autopilot.js).  He moves as the player does, by the same tests: on foot
// with the hero's own step (player/moves.js stepMove: walls, fences, people, trunks), on a horse or a chariot with the
// mount's own drive (player/mount.js), over the ground the hero's feet find; the way by ways.js, as the gold line leads.
// Two modes, said in every result (report().mode):
//   'honest'     every metre is walked, swum or ridden
//   'shortcuts'  long roads and the way to a place or a person are jumped to save time; a jump is made only when there is
//                a way there that the player could walk (planned first, wall by wall); else it is refused and written down
//                (report().jumps.refused), and he walks as far as he can get: the mission stops there, as for a player
import * as THREE from 'three';
import { carWay } from './autopilot_car.js';
import { groundOf } from './nav.js';
import { lane, parkAt } from './set_down.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const PIECE = 0.3, WATER_Y = 0.65, AFLOAT = 1.15, HEAD_OUT = 1.25;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Feet {
  constructor(ap) { this.ap = ap; this.g = ap.g; this.way = null; this.t = 0; this.known = new Map(); this.jumps = { made: 0, refused: [], unproven: [] }; this.stuck = null; this.blocked = {}; }
  get ways() { return this.g.sys.ways; }
  get ctl() { return this.g.c.heroControls; }
  get seat() { const m = this.ctl && this.ctl.mount; return m ? (m.riding && m.horse) || (m.driving && m.chariot) || null : null; }

  // ---------------------------------------------------------------- the way
  // the whole way from a to b (frame 0), or null when a player could not walk it: { pts, len, unproven }
  // (with a horse or a team: a dry way first; through deep water, where a team stands still, only when there is no other)
  route(a, b) { const r = this.seat ? this.routeBy(a, b, false) : null; return r && r.pts ? r : this.routeBy(a, b, true); }
  routeBy(a, b, swim) {
    const W = this.ways, pts = []; let at = W.km(a), len = 0, unproven = false; const to = W.km(b), end = W.walls.free(to, 0.9, true) || to;
    for (let k = 0; k < 60; k++) {
      const r = W.planNow(at, end, swim); if (!r || !r.ok) return { pts: null, why: `${r ? r.why : 'no plan'} at ${r ? `${r.end.x.toFixed(4)},${r.end.y.toFixed(4)}` : '?'}` };
      // (the spots he learned by running against them closed the last gap: forgotten, and looked once more)
      if (r.loose && W.shun.length) { W.shun = []; return this.routeBy(a, b, swim); }
      if (r.loose) return { pts: null, why: 'shut in on the old ground' };
      for (let i = 0; i + 1 < r.path.length; i++) { const p = r.path[i], q = r.path[i + 1]; len += Math.hypot(q.x - p.x, q.y - p.y) * 1000; const f = W.f0(q); if (W.onTile(p) || W.onTile(q)) { const e = W.f0(p); if (d2(e, f) > 0.5 && !this.open(e, f)) unproven = true; } pts.push(f); }
      if (!r.more) { const miss = Math.hypot(r.end.x - end.x, r.end.y - end.y) * 1000; return miss > 6 ? { pts: null, why: `ends ${Math.round(miss)} m short` } : { pts, len, unproven }; }
      if (Math.hypot(r.end.x - at.x, r.end.y - at.y) < 0.02) return { pts: null, why: 'goes nowhere' }; at = r.end;
    }
    return { pts: null, why: 'too long' };
  }
  open(a, b) { const g = this.g, A = g.onGround(V(a.x, 0, a.z)), B = g.onGround(V(b.x, 0, b.z)); return this.ways.clear(A, B, 0.2, true); }
  // could the player walk from where he is to q?  (looked up again for the same two spots)
  reach(q) {
    const h = this.g.heroF0(); if (this.ways.clear(h, q, 0.2, true)) return { len: d2(h, q), pts: [q] };
    const k = [h.x, h.z, q.x, q.z].map((v) => Math.round(v / 2)).join(); let r = this.known.get(k); if (!r) { r = this.route(h, q); this.known.set(k, r); if (this.known.size > 200) this.known.delete(this.known.keys().next().value); }
    return r;
  }
  // put him at q if a player could have walked there.  false: refused (and written down)
  jump(q, why) {
    const g = this.g, W = this.ways, k = W.km(q); if (W.walls.at(k.x, k.y, 0.5)) { const f = W.walls.free(k, 0.8, true); if (f) { const p = W.f0(f); q = g.onGround(V(p.x, 0, p.z)); } }
    const r = this.reach(q); if (!r.pts) { this.refuse(q, r.why, why); return false; }
    if (r.unproven && this.jumps.unproven.length < 30) { const a = W.km(g.heroF0()), b = W.km(q); this.jumps.unproven.push(`${why || ''} ${a.x.toFixed(3)},${a.y.toFixed(3)} -> ${b.x.toFixed(3)},${b.y.toFixed(3)}`); }
    this.put(q); this.jumps.made++; return true;
  }
  put(q) { const g = this.g, s = g.state; this.puts = (this.puts || 0) + 1;          // (the overlap detector looks away for a moment: solid_probe.js)
    s.pos.copy(g.sceneOf(q)); s.vy = 0; s.speed = 0; if (this.seat) this.seat.pos.copy(s.pos); this.way = null; this.stuck = null; this.out = null; }
  refuse(q, reason, why) { const b = this.ways.km(q), at = `no way to ${b.x.toFixed(2)},${b.y.toFixed(2)}`, t = `${why || ''}: ${at} (${b.x.toFixed(4)},${b.y.toFixed(4)}: ${reason})`; if (!this.jumps.refused.some((x) => x.includes(at)) && this.jumps.refused.length < 30) { this.jumps.refused.push(t); this.g.hub.log('autopilot: jump refused, ' + t); } }
  // over a long road: to the point `left` metres before its end, on the way itself; is that in a river, then to this side of it
  skip(p, left) {
    const r = this.reach(p); if (!r.pts) { this.refuse(p, r.why, 'long road'); return 0; } const W = this.ways, pts = [this.g.heroF0(), ...r.pts]; let m = left, i = pts.length - 1;
    while (i > 0 && d2(pts[i], pts[i - 1]) < m) { m -= d2(pts[i], pts[i - 1]); i--; } let q = null;
    for (; i > 0; i--, m = 0) { const d = d2(pts[i], pts[i - 1]); for (; m <= d && d > 0; m += 10, left += 10) { q = V(pts[i].x + (pts[i - 1].x - pts[i].x) * m / d, 0, pts[i].z + (pts[i - 1].z - pts[i].z) * m / d); const k = W.km(q); if (!W.walls.wet(k.x, k.y)) break; q = null; } if (q) break; }
    if (!q || r.len - left < 50) return 0; const M = this.ctl && this.ctl.mount;
    // (a team stands where the whole of it has room, its noses along the way)
    if (M && M.driving && M.chariot) { const b = pts[i] && d2(pts[i], q) > 1 ? pts[i] : pts[i + 1], s = this.g.state, S = b && parkAt(this.g, this.g.onGround(q), Math.atan2(b.x - q.x, b.z - q.z), 'team', 9); if (S) { q = S.at; M.chariot.yaw = s.yaw = s.camYaw = S.yaw; } }
    this.put(this.g.onGround(q)); this.jumps.made++; return r.len - left;
  }
  // is the straight line free for what he has under him: a man, or a team a metre and more to each side (a gate's tower stood 0.9 m into its way)
  sees(a, b, pad) {
    if (!this.ways.clear(a, b, this.seat ? 1.4 : pad, !this.seat)) return false; if (!this.seat) return true; const L = d2(a, b); if (L < 3) return true;
    const x = (b.z - a.z) / L * 1.1, z = -(b.x - a.x) / L * 1.1, f = Math.min(4, L / 2) / L, at = (p, s) => this.g.onGround(V(p.x + x * s, 0, p.z + z * s)), from = V(a.x + (b.x - a.x) * f, 0, a.z + (b.z - a.z) * f);
    return this.ways.clear(at(from, 1), at(b, 1), 0.2, true) && this.ways.clear(at(from, -1), at(b, -1), 0.2, true);
  }
  // may the first corner be left out, the second one in a straight line?  (not through the walls of a story's own place: "sees" knows only the town's;
  // he left out every corner round the dice hall and pushed at its back wall from inside for four hours)
  past(h, q) { const p = this.g.onGround(V(q.x, 0, q.z)); return this.sees(h, p, 0.7) && !(d2(h, p) < 40 && this.ways.trunk(h, p)); }
  // the next corner toward p
  corner(p, dt, stop = 0) {
    const g = this.g, h = g.heroF0(); if (this.was && d2(this.was, h) > 20) { this.way = this.leads = this.out = this.stuck = this.ring = null; this.known.clear(); } this.was = { x: h.x, z: h.z };          // (a road was cut: the corners of the old way are behind him, he ran back to them)
    // the walls of a town came in after the way was made (it ran straight at the gate's tower): anew, as a player steers when he sees the gate
    const built = groundOf(g.world); if (this.built !== built) { this.built = built; this.known.clear(); this.ways.shun = []; if (this.way && !this.way.car) { this.way.again = true; this.way.look = 0; } }
    let w = this.way; this.t += dt; const moved = w ? d2(w.to, p) : 1e9;
    // he takes the reins: the first metres by the free lane before the team's nose, and from there a team's way.  (Straight at the
    // goal he turned it on the spot, out of its lane and into the stables it stood beside)
    const mt = this.ctl && this.ctl.mount, team = (mt && mt.driving && mt.chariot) || null;
    if (team !== this.team) { this.team = team; this.off = null; if (team && d2(h, p) > 20 && !g.sys.race && lane(g, h, team.yaw, 'team')) this.off = { x: h.x + Math.sin(team.yaw) * 9, z: h.z + Math.cos(team.yaw) * 9, till: this.t + 8 }; }
    if (this.off) { if (team && this.t < this.off.till && d2(this.off, h) > 2.5) return this.off; this.off = null; if (team) { this.wantCar = true; w = this.way = null; } }
    // held with the team: from here a way that is wide enough for it (autopilot_car.js), kept until he is there
    if (w && w.car) { if (moved < 3 && this.seat) { while (w.pts.length > 1 && d2(w.pts[0], h) < 3) w.pts.shift(); if (this.t < w.till && !(w.part && w.pts.length === 1 && d2(w.pts[0], h) < 4)) return w.pts[0]; } w = this.way = null; }
    // (still far from the place: the same as far as the way goes in the next 80 m, past stalls and carts the way of a man on foot leads between)
    if (this.wantCar && this.seat && d2(h, p) >= 130) { this.wantCar = false; const r = this.route(h, p); let q = null, left = 80, a = h; for (const b of r.pts || []) { const d = d2(a, b); if (d >= left) { q = V(a.x + (b.x - a.x) * left / d, 0, a.z + (b.z - a.z) * left / d); break; } left -= d; a = b; q = V(b.x, 0, b.z); }
      const pts = q && d2(h, q) > 8 ? carWay(g, h, g.onGround(q), 4) : null; if (pts && pts.length) { w = this.way = { to: V().copy(p), look: 0, pts, car: true, part: true, till: this.t + 60 }; this.out = null; return pts[0]; } }
    if (this.wantCar && this.seat && d2(h, p) < 130) { this.wantCar = false; const pts = carWay(g, h, p, Math.max(stop, 3)); if (pts && pts.length) { w = this.way = { to: V().copy(p), look: 0, pts, car: true, till: this.t + 60 }; this.out = null; return pts[0]; } }
    if (!w || this.t > w.look || moved > 3) {
      if (d2(h, p) < 200 && this.sees(h, p, 0.5) && !(d2(h, p) < 40 && this.ways.trunk(h, p))) w = this.way = { to: V().copy(p), look: this.t + 0.4, pts: null };
      else if (!w || !w.pts || moved > Math.max(3, d2(h, p) * 0.1) || w.again) { const r = this.route(h, p); w = this.way = { to: V().copy(p), look: this.t + (r.pts ? 0.4 : 5), pts: r.pts ? r.pts.slice() : null, why: r.pts ? null : r.why }; if (!r.pts) this.refuse(p, r.why, 'walking');
        // (after somebody who runs the way is made anew every moment, and its first corner is often a step behind him: he ran to and fro at the corner of a house)
        else for (let i = 0; i < 2 && w.pts.length > 1 && this.past(h, w.pts[1]); i++) w.pts.shift(); }
      else { w.look = this.t + 0.4; if (w.pts.length > 1 && this.past(h, w.pts[1])) w.pts.shift(); }
    }
    if (w.pts) { const near = this.seat ? 3 : 0.7; while (w.pts.length > 1 && d2(w.pts[0], h) < near) w.pts.shift(); return w.pts.length > 1 || d2(w.pts[0], h) > near ? w.pts[0] : p; }      // (the last corner is up to a few metres beside the place itself)
    return p;
  }

  // the spot `gap` metres behind somebody, on the way he came; before he has gone that far, straight behind him if that is open
  behind(n, gap, dir) {
    let T = this.track; const p = n.pos, l = T && T.pts[T.pts.length - 1]; if (!T || T.n !== n || d2(l, p) > 8) T = this.track = { n, pts: [V().copy(p)] }; else if (d2(l, p) > 0.6) { T.pts.push(V().copy(p)); if (T.pts.length > 160) T.pts.splice(0, 40); }
    let left = gap, at = p; for (let i = T.pts.length - 1; i >= 0; i--) { const q = T.pts[i], d = d2(at, q); if (d >= left) return this.g.onGround(V(at.x + (q.x - at.x) * left / d, 0, at.z + (q.z - at.z) * left / d)); left -= d; at = q; }
    const s = this.g.onGround(V(at.x + dir.x * left, 0, at.z + dir.z * left)); return this.ways.clear(at, s, 0.4, true) ? s : V().copy(at);
  }
  // where to creep to on the way to p: p itself, or the next corner round what stands between (looked at every 3 s anew)
  lead(p) {
    const h = this.g.heroF0(), ok = (q) => this.ways.clear(h, this.g.onGround(V(q.x, 0, q.z)), 0.45, true); if (ok(p)) { this.leads = null; return p; }
    let L = this.leads; const t = this.ap.simT; if (!L || t - L.t > 3 || d2(L.to, p) > 3) { const r = this.route(h, p); L = this.leads = { t, to: V().copy(p), pts: r.pts ? r.pts.slice() : [p] }; }
    while (L.pts.length > 1 && (d2(L.pts[0], h) < 1 || ok(L.pts[1]))) L.pts.shift(); return L.pts[0];
  }

  // on foot, and a chariot or a cart with its team stands across the straight way to c: to the corner of it that he sees, on the
  // shorter side, as anybody goes who sees it.  (ways.js knows walls, not what a mission has put there: he pushed at the box between
  // the wheels, was eased along it and back, and a mark at the wheel on the other side was never reached.)
  // side: held on the way round (a man stands there), he takes the other side for a while
  roundCar(h, c) {
    const g = this.g, M = this.ctl && this.ctl.mount, teams = g.sys.teams, cars = [...g.props.values()].filter((p) => p.look && !p.gone && p.obj.visible !== false && (p.car || (teams && teams.of(p)))).flatMap((p) => (teams && teams.of(p) && !/chariot/.test(p.model) ? teams.bodies(p).map((u) => ({ at: u.at, yaw: u.yaw, end: u.ox.length ? 4.1 : 2.8 })) : [{ at: p.pos, yaw: p.look.rotation.y, end: /chariot/.test(p.model || '') ? 3.7 : 2.8 }])); if (M && M.chariot && M.chariot.pos && !M.driving) cars.push({ at: M.chariot.pos.clone().sub(g.sceneOf(V())), yaw: M.chariot.yaw, end: 3.7 });
    for (const q of cars) {
      if (d2(q.at, h) > 9) continue; const S = Math.sin(q.yaw), C = Math.cos(q.yaw), own = (p) => { const x = p.x - q.at.x, z = p.z - q.at.z; return [x * S + z * C, x * C - z * S]; }, A = own(h), B = own(c);          // ([along it, to its side])
      // how much of the straight way a->b lies in its body
      const inside = (a, b) => { let t0 = 0, t1 = 1; for (const [k, lo, hi] of [[0, -1.2, q.end], [1, -1, 1]]) { const d = b[k] - a[k]; if (Math.abs(d) < 1e-6) { if (a[k] <= lo || a[k] >= hi) return 0; continue; } const u = (lo - a[k]) / d, v = (hi - a[k]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t1 > t0 ? (t1 - t0) * Math.hypot(b[0] - a[0], b[1] - a[1]) : 0; };
      const body = (p) => p[0] > -1.2 && p[0] < q.end && Math.abs(p[1]) < 0.96;          // (narrower than settled.js inCar: a pin put down 3 cm beside the wheel was taken for one under the car, and he pushed at the wheel from the other side)
      if (inside(A, B) < 0.25 || body(B)) continue;
      const near = Math.sign(A[1]) || 1, far = Math.sign(B[1]) || -near, W = 1.55, len = (l) => l.slice(1).reduce((m, p, i) => m + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);
      const ways = [-1.75, q.end + 0.55].map((a) => { const l = [A, [a, near * W], [a, far * W], B]; for (let i = 1; i + 1 < l.length;) { if (inside(l[i - 1], l[i + 1]) < 0.05) l.splice(i, 1); else i++; } return l; }).sort((a, b) => len(a) - len(b));
      const o = this.other && this.other.till > this.t ? 1 : 0, to = ways[o].find((p, i) => i && Math.hypot(p[0] - A[0], p[1] - A[1]) > 0.35) || B; this.rounds = this.t;
      return V(q.at.x + to[0] * S + to[1] * C, c.y || 0, q.at.z + to[0] * C - to[1] * S);
    }
    return c;
  }
  // ---------------------------------------------------------------- one step toward p; stop: metres before it
  go(p, speed, dt, stop) {
    const g = this.g, s = g.state, h = g.heroF0(), c0 = this.corner(p, dt, stop), c = this.seat ? c0 : this.roundCar(h, c0), x = s.pos.x, z = s.pos.z; const len = d2(h, c), last = c === p;
    this.circle(dt, c, h, d2(h, p) - stop);
    // (shut in with the team on every side but his back: the stick pulled back for 7 s, as a player does; the team steps back and comes round)
    if (this.seat && this.rein > 0) { this.rein -= dt; const m = this.ctl.mount, a = this.reinYaw; if (m.gait < 1) m.gait = 1; m.drive(dt, { dir: V(Math.sin(a), 0, Math.cos(a)), mag: 1, hold: true }); s.camYaw = this.seat.yaw; if (this.rein <= 0) { this.wantCar = true; this.way = null; } }
    else if (len > 1e-3) { const dir = V((c.x - h.x) / len, 0, (c.z - h.z) / len); if (this.seat) this.ride(dir, last ? Math.max(0, len - stop) : len, speed, dt); else this.foot(dir, Math.min(last ? Math.max(0, len - stop) + 0.02 : len, speed * dt), speed); }
    // no headway for 5 s: the way again, then a few steps to a side; what held him is counted
    const S = this.stuck || (this.stuck = { x, z, t: 0, k: 0 }); if (Math.hypot(s.pos.x - S.x, s.pos.z - S.z) > 1) { this.stuck = null; return; }
    S.t += dt; if (S.t > 5) { S.t = 0; S.k++; if (this.way) this.way.again = true; this.way && (this.way.look = 0); const by = s.blocked || 'nothing'; this.blocked[by] = (this.blocked[by] || 0) + 1; this.hold(S.k, c, h); if (this.seat && S.k % 3 === 0 && !(this.rein > 0)) { this.rein = 7; this.reinYaw = this.seat.yaw + Math.PI; } this.side = { t: 1.2, a: (S.k % 2 ? 1 : -1) * (1.2 + 0.4 * (S.k % 3)) }; }
  }
  // he moves, but to and fro on one spot (round a man, a cart, a corner): after 12 s inside 4 m he is held there too (12 m on wheels: before
  // the steps of the assembly hall he turned the team in rings of 8 m for ten minutes; a player gets off)
  circle(dt, c, h, left) {
    const R = this.ring; if (!R || d2(R, h) > (this.seat ? 12 : 4) || left < 1) { this.ring = { x: h.x, z: h.z, t: 0, k: 0 }; return; }
    R.t += dt; if (R.t < 12) return; R.t = 0; R.k++; this.blocked.round = (this.blocked.round || 0) + 1; if (this.seat) { this.wantCar = true; this.way = null; } else this.hold(2, c, h);
  }
  // held twice at one spot: whatever stands there (a man, a cart, a trunk) is planned round for a while
  hold(k, c, h) {
    const W = this.ways; W.shun = W.shun.filter((s) => s.till > this.t); if (k < 2) return; const d = d2(c, h) || 1, m = Math.min(0.8, d);
    W.shun.push({ x: h.x + (c.x - h.x) / d * m, z: h.z + (c.z - h.z) / d * m, r: 0.7, till: this.t + 60 });
    this.known.clear(); this.way = null; if (!this.seat && this.t - (this.rounds ?? -9) < 1) this.other = { till: this.t + (this.other && this.other.till > this.t ? 0 : 20) };
  }
  // where he stands and what holds him, for a report (null: nothing does)
  held() {
    const R = this.ring, S = R && (R.k || R.t > 8) ? R : this.stuck; if (!S || (S.k < 1 && S.t < 3)) return null; const g = this.g, h = g.heroF0(), k = (p) => { const q = g.f0ToKm(p); return [+q.x.toFixed(4), +q.y.toFixed(4)]; }, w = this.way;
    return { at: k(h), next: w && w.pts && w.pts[0] ? k(w.pts[0]) : null, no_way: (w && w.why) || undefined, times: S.k, by: { ...this.blocked }, seat: this.seat ? (this.ctl.mount.driving ? 'chariot' : 'horse') : undefined,
      near: [...g.npcs.values(), ...g.props.values()].filter((n) => !n.gone && n.pos && d2(n.pos, h) < 3).map((n) => `${n.npcId || n.localId || n.id} ${d2(n.pos, h).toFixed(1)}`).slice(0, 5) };
  }
  foot(dir, len) {
    const g = this.g, s = g.state, m = this.ctl && this.ctl.moves, dt = this.ap.opts.step; if (this.side && this.side.t > 0) { this.side.t -= dt; dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.side.a); }
    s.blocked = ''; let left = len;
    while (left > 1e-4) {
      const k = Math.min(PIECE, left), x = s.pos.x, z = s.pos.z; left -= k; if (m) m.stepMove(dir.clone(), k, false); else if (!g.c.wallAhead(s.pos, dir, k)) s.pos.addScaledVector(dir, k);
      // a man or a trunk before him: round it, as anybody would
      if (s.pos.x === x && s.pos.z === z) { let on = false; if (m) for (const a of [0.7, -0.7, 1.3, -1.3]) { m.stepMove(dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a), k, false); if (s.pos.x !== x || s.pos.z !== z) { on = true; break; } } if (!on) break; }
      this.stand();
    }
    s.speed = len > 0 ? len / dt : 0; s.yaw = s.camYaw = Math.atan2(dir.x, dir.z);
  }
  // his feet on the ground, or he floats (player/moves.js)
  stand() {
    const g = this.g, s = g.state, bed = g.world.heightAt(s.pos, false); if (bed !== null && WATER_Y - bed > AFLOAT) { s.pos.y = WATER_Y - HEAD_OUT; return; }
    const f = this.ctl && this.ctl.floorAt ? this.ctl.floorAt(s.pos, Math.max(s.pos.y, WATER_Y - HEAD_OUT)) : null; if (f !== null) s.pos.y = f; else s.pos.copy(g.sceneOf(g.onGround(g.heroF0())));
  }
  // the reins: as fast as the way before him allows; for a tight turn he stops and turns the team.  Something before the
  // horses: he turns to where there is room, drives a few metres off and looks for his way again, as a player does
  ride(dir, len, speed, dt) {
    const m = this.ctl.mount, x = this.seat, s = this.g.state; if (x.pos.distanceTo(s.pos) > 0.5) x.pos.copy(s.pos);
    let O = this.out; if (O) { dir = O.dir; len = Math.max(1, O.far - O.m); O.t += dt; if (O.m >= O.far || O.t > 16) { O = this.out = null; if (this.way) { this.way.again = true; this.way.look = 0; } } }
    const off = Math.abs(wrap(Math.atan2(dir.x, dir.z) - x.yaw)), top = speed > 8 ? 4 : 3, hunt = this.hunt && !O, gait = hunt && this.hunt === 'race' ? (off > 1.2 ? 1 : off > 0.5 ? 3 : 4) : off > 0.9 || (off > 0.35 && len < 12) ? 0 : O || (len < 7 && !hunt) || off > 0.5 ? 1 : len < 22 && !hunt ? 2 : top; this.hunt = false;
    m.gait = Math.min(gait, m.gait + (this.t - (this.gaitT || 0) > 0.4 ? (this.gaitT = this.t, 1) : 0)); s.blocked = ''; const px = x.pos.x, pz = x.pos.z; m.drive(dt, { dir, mag: 1, hold: gait > 0 }); s.camYaw = x.yaw;
    const gone = Math.hypot(x.pos.x - px, x.pos.z - pz); if (O) O.m += gone;
    if (s.blocked && gone < 1e-3 && gait > 0) { this.blocked[s.blocked] = (this.blocked[s.blocked] || 0) + 1; if ((this.offs = (this.offs || 0) + 1) % 3 === 0) { this.wantCar = true; if (this.way) { this.way.look = 0; this.way.car = false; } } this.turnOff(dir, (O ? O.n : 0) + 1); }
  }
  turnOff(dir, n) {
    const g = this.g, p = this.seat.pos, a0 = Math.atan2(dir.x, dir.z), l = n % 2 ? 1 : -1, room = (d) => { for (const k of [0, 1.3, -1.3]) { const q = V(p.x - d.z * k, p.y, p.z + d.x * k); if (g.c.wallAhead(q, d, 10)) return false; } return !this.ctl.bumpInto || !this.ctl.bumpInto(V(p.x + d.x * 6, p.y, p.z + d.z * 6)); };
    for (const a of [0.7, -0.7, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, Math.PI].slice(Math.min(6, (n - 1) * 2))) { const b = a0 + a * l, d = V(Math.sin(b), 0, Math.cos(b)); if (room(d)) { this.out = { dir: d, m: 0, t: 0, far: 7, n }; return; } }
    this.out = { dir: V(-dir.x, 0, -dir.z), m: 0, t: 0, far: 3, n: 0 };
  }
  report() { return { made: this.jumps.made, refused: this.jumps.refused.slice(), unproven: this.jumps.unproven.slice(), blocked: { ...this.blocked } }; }
}
