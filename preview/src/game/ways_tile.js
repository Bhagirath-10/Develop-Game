// A way on the old built tiles (nav.js: 3 m cells from the colliders) whose end stands in a yard, a stall or a narrow
// lane: the coarse cells round it are shut and the plan finds nothing.  From such an end the way out is felt in 1 m
// steps with the hero's own wall test (open(a, b)), until ground is reached that the coarse grid knows as open.  Sliced
// as the others (generators); a yard is a few hundred looks.  Nothing found: nobody can walk there.
import { CELL, cellKey, groundOf } from './nav.js';

const STEP = 1.0, FINE = 0.5, MOST = 2600, REACH = 48, OPEN_CELLS = 1200, LOOKS = 10;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class TileWays {
  // open(a, b): could a man walk straight from a to b (km)?
  // wall(a, b): the same for the walls alone, whatever stands about
  constructor(nav, open, wall = null) { this.nav = nav; this.open = open; this.wall = wall; this.stats = { felt: 0, looks: 0, shut: 0 }; this.kept = new Map(); this.keptAt = null; }
  *plan(a, b) {
    // (an end known to lie in a closed piece: no search over the whole town for it, that is the dear kind)
    const N = this.nav, shut = (p) => { const i = Math.floor(p.x * 1000 / CELL), j = Math.floor(p.y * 1000 / CELL); return N.knows(i, j) && !N.blockedGlobal(i, j) && !this.wide(i, j, new Map()); };
    if (N.fresh) N.fresh();
    // (the very seam of two tiles has no ground: one centimetre beside it)
    const off = (v) => (Math.abs(v - Math.round(v)) < 5e-6 ? Math.round(v) + 1e-5 : v), offSeam = (p) => (off(p.x) === p.x && off(p.y) === p.y ? p : { ...p, x: off(p.x), y: off(p.y) }); a = offSeam(a); b = offSeam(b);
    // (an end in a room of the story: the grid has it closed as a whole, the way through its door is felt)
    const room = (p) => N.rooms().has(cellKey(Math.floor(p.x * 1000 / CELL), Math.floor(p.y * 1000 / CELL)));
    const closed = room(a) || room(b) || shut(a) || shut(b); let r = closed ? null : yield* N.plan(a, b); const asked = !r && !closed;
    // (a goal in a shut cell: the plan ends on the nearest open one, and that may lie behind the wall it stands at)
    const last = r && r[r.length - 1], ends = () => hyp(last, b) < 1e-5 || (hyp(last, b) < 0.02 && this.open(last, b));
    if (r && r.length > 1 && this.open(r[0], r[1]) && this.open(r[r.length - 2], last) && ends()) { if (hyp(last, b) > 1e-5) r.push(b); return r; }
    const out = (yield* this.exit(a)) || (yield* this.exit(a, null, FINE)); if (!out) { this.stats.shut++; return null; }
    const inn = yield* this.into(b, a);
    // nobody can walk there: to the nearest place he can reach, not into the wall
    if (!inn) { this.stats.shut++; r = yield* N.plan(out.end, b); if (!r || !this.open(r[0], r[1] || r[0])) { const q = this.beside(b); r = q && (yield* N.plan(out.end, q)); } if (!r) return null; return [...out.pts, ...r.slice(1)]; }
    if (inn.met) return [a, ...inn.pts.slice().reverse()].filter((p, i, l) => !i || hyp(p, l[i - 1]) > 1e-5);
    // (asked already from just these two spots: not twice.  The player's line, N.far: once more in a window of 3 km, a town's
    // only gate on that side may lie a kilometre away; the road's own line ran through the wall there)
    r = asked && hyp(out.end, a) < 1e-6 && hyp(inn.end, b) < 1e-6 ? null : yield* N.plan(out.end, inn.end); if (!r && N.far) r = yield* N.search(out.end, inn.end, 'far'); if (!r) { this.stats.none = [out.end, inn.end]; return null; }
    const line = [...out.pts, ...r.slice(1, -1), ...inn.pts.slice().reverse()]; return line.filter((p, i, l) => !i || hyp(p, l[i - 1]) > 1e-5);
  }
  // the way out of the goal, felt once: the gold line asks again every 1.5 s, and round a goal nobody can come to 10 000 spots
  // are felt each time (the line never came).  Kept until the walls change; not when the start lies so near that it is met.
  *into(b, a) {
    if (hyp(a, b) * 1000 < REACH + 5) return (yield* this.exit(b, a)) || (yield* this.exit(b, a, FINE));
    let done = 0; for (const g of this.nav.grids.values()) if (g.done) done++; const now = groundOf(this.nav.world) + ':' + (this.nav.world.roomsAt || 0) + ':' + done; if (this.keptAt !== now) { this.keptAt = now; this.kept.clear(); }
    const k = b.x.toFixed(5) + ',' + b.y.toFixed(5); if (this.kept.has(k)) { const q = this.kept.get(k); return q && { ...q, pts: q.pts.slice() }; }
    const r = (yield* this.exit(b, a)) || (yield* this.exit(b, a, FINE)); if (this.kept.size > 30) this.kept.clear(); this.kept.set(k, r && { ...r, pts: r.pts.slice() }); return r;
  }
  // the nearest cell to p (within 45 m) that is part of open ground: its middle, or null
  beside(p) {
    const known = new Map(), I = Math.floor(p.x * 1000 / CELL), J = Math.floor(p.y * 1000 / CELL); let best = null, least = 1e9;
    for (let r = 0; r <= 14 && (r - 1) * CELL < least; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) { const q = { x: (I + i + 0.5) * CELL / 1000, y: (J + j + 0.5) * CELL / 1000 }, d = hyp(p, q) * 1000; if (d < least && this.wide(I + i, J + j, known)) { least = d; best = q; } }
    return best;
  }
  // from p to ground that is open on the coarse grid (or straight to `to`, when that is met on the way)
  *exit(p, to = null, step = STEP) {
    const N = this.nav, known = new Map(), key = (i, j) => (i + 512) * 1024 + j + 512, at = (i, j) => ({ x: p.x + i * step / 1000, y: p.y + j * step / 1000 }), from = new Map([[key(0, 0), -1]]), Q = [[0, 0]]; this.stats.felt++;
    const back = (i, j, met) => { const pts = []; let k = key(i, j); while (k !== -1) { const u = Math.floor(k / 1024) - 512, v = (k % 1024) - 512; pts.push(u || v ? at(u, v) : p); k = from.get(k); } pts.reverse(); if (met) pts.push(to); const s = this.pull(pts); return { pts: s, end: s[s.length - 1], met: !!met }; };
    let looks = 0;
    // p itself is in something that stands about (the middle of a hall is a man's seat, a cart stands on the spot): from the nearest free spots beside it
    const self = this, seed = function* () { for (let r = Math.max(1, Math.round(1 / step)), R = 4 / step; r <= R; r++) { let n = 0; for (let k = 0; k < 12; k++) {
      const u = Math.round(Math.sin(k * 0.5236) * r), v = Math.round(Math.cos(k * 0.5236) * r), q = at(u, v), k2 = key(u, v); if (from.has(k2) || self.wall(p, q) === false || !DIRS.some(([dx, dy]) => self.open(q, at(u + dx, v + dy)))) continue; from.set(k2, key(0, 0)); Q.push([u, v]); n++; }
      yield; if (n) return true; } return false; };
    let tried = !this.wall; if (!tried && !DIRS.some(([dx, dy]) => this.open(p, at(dx, dy)))) { tried = true; yield* seed(); }
    // (pressed against a wall he can go only along it, the look back from each step away from it meets the wall behind him: from the
    // free spots beside him then.  A man there was "shut in" in the open street)
    for (let n = 0; n < MOST / step / step; n++) {
      if (n >= Q.length) { if (tried) break; tried = true; if (!(yield* seed())) break; }
      const [i, j] = Q[n], a = at(i, j);
      if (to && hyp(a, to) < 0.02 && this.open(a, to)) return back(i, j, true);
      if (this.wide(Math.floor(a.x * 1000 / CELL), Math.floor(a.y * 1000 / CELL), known)) return back(i, j);
      for (const [dx, dy] of DIRS) {
        const u = i + dx, v = j + dy, k = key(u, v); if (from.has(k) || Math.hypot(u, v) * step > REACH) continue; looks++; this.stats.looks++;
        if (this.open(a, at(u, v))) { from.set(k, key(i, j)); Q.push([u, v]); } if (looks % LOOKS === 0) yield;
      }
    }
    return null;
  }
  // is this coarse cell part of ground that goes on and on (a street, a field), not of a yard?
  wide(gx, gy, known) {
    const N = this.nav, k0 = gx * 1e6 + gy; if (known.has(k0)) return known.get(k0); if (N.blockedGlobal(gx, gy)) { known.set(k0, false); return false; }
    const seen = new Set([k0]), Q = [[gx, gy]]; for (let n = 0; n < Q.length && Q.length < OPEN_CELLS; n++) for (let d = 0; d < 4; d++) { const x = Q[n][0] + DIRS[d][0], y = Q[n][1] + DIRS[d][1], k = x * 1e6 + y; if (!seen.has(k) && !N.blockedGlobal(x, y)) { seen.add(k); Q.push([x, y]); } }
    const w = Q.length >= OPEN_CELLS; for (const k of seen) known.set(k, w); return w;
  }
  // fewer corners: straight on wherever one can walk straight
  pull(pts) { const out = [pts[0]]; let i = 0; while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 12); while (j > i + 1 && !this.open(pts[i], pts[j])) j--; out.push(pts[j]); i = j; } return out; }
}
