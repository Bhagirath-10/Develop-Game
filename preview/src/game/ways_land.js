// The walls of the big land for everybody who walks there without the player's hand on him: the mission's people, the
// watch, a called horse, the test's own player.  Pure logic, no three.js, all points in km (x east, y north).
//   LandWalls   the walls, towers and houses of land/towns.js (lay(s).solids) in a grid of 16 m, asked one point or one
//               step at a time: at(x, y, pad), cross(a, b, pad), and the deep water: wet(x, y), river(a, b)
//   WayPlan     one way from a to b through the gates and streets (nav_land.js, the radar's own planner), round what it
//               leaves in the way (a river in the open, a house beside the start), over the built tiles with their walk
//               grid (nav.js).  plan() is a generator: run it a millisecond or two at a time.
import { LandNav } from './nav_land.js';

export const DEEP_Y = 0.65 - 1.1;          // ground lower than this is too deep to stand in (the water is at 0.65)
const CELL = 16;                           // m, the grid of the walls
const SQ = 0.5;                            // km, the squares the places are listed by
const HORIZON = 1.7;                       // km of way planned at a time (nav_land.js plans the places within 2 km)
const ROOM = 1.3;                          // the planner's own distance from a wall (nav_land.js PAD)
const hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class LandWalls {
  constructor(world) { this.world = world; this.index = new WeakMap(); this.squares = new Map(); this.chap = null; }
  get land() { const l = this.world.land; return l && l.towns && l.spec ? l : null; }
  // the places whose square reaches the half kilometre round a point
  near(x, y) {
    const l = this.land; if (!l) return NONE; const ch = l.towns.chapter ? l.towns.chapter() >= 13 : 0; if (ch !== this.chap || this.rooms !== this.world.rooms) { this.chap = ch; this.rooms = this.world.rooms; this.squares.clear(); }
    const i = Math.floor(x / SQ), j = Math.floor(y / SQ), k = i * 65536 + j; let a = this.squares.get(k); if (a) return a; a = [];
    for (const s of l.spec.settlements) {
      if (Math.abs(s.x - x) > s.size + 2.5 || Math.abs(s.y - y) > s.size + 2.5 || l.towns.builtSquare(s.x, s.y)) continue;
      const L = l.towns.lay(s); if (!L.solids.length) continue; const r = (L.R + 30) / 1000;
      if (s.x + r > i * SQ && s.x - r < (i + 1) * SQ && s.y + r > j * SQ && s.y - r < (j + 1) * SQ) a.push(s);
    }
    for (const s of this.world.rooms || []) { const r = (s.L.R + 30) / 1000; if (s.x + r > i * SQ && s.x - r < (i + 1) * SQ && s.y + r > j * SQ && s.y - r < (j + 1) * SQ) a.push(s); }          // (the story's halls and houses: scene_places.js)
    this.squares.set(k, a); return a;
  }
  grid(s) {
    const L = s.L || this.land.towns.lay(s); let g = this.index.get(L); if (g) return g; g = new Map();
    for (const b of L.solids) {
      if (b.ring || b.door) continue; const c = Math.abs(Math.cos(b.rot)), n = Math.abs(Math.sin(b.rot)), rx = c * b.hw + n * b.hd + 1.6, ry = n * b.hw + c * b.hd + 1.6;
      const o = { s, x: b.x, y: b.y, hw: b.hw, hd: b.hd, c: Math.cos(b.rot), n: Math.sin(b.rot) };
      for (let j = Math.floor((b.y - ry) / CELL); j <= Math.floor((b.y + ry) / CELL); j++) for (let i = Math.floor((b.x - rx) / CELL); i <= Math.floor((b.x + rx) / CELL); i++) { const k = i * 65536 + j; let a = g.get(k); if (!a) g.set(k, (a = [])); a.push(o); }
    }
    this.index.set(L, g); return g;
  }
  // the wall or house at a point, a body `pad` metres wide each way (at most 1.5), or null
  at(x, y, pad = 0) {
    for (const s of this.near(x, y)) {
      const lx = (x - s.x) * 1000, ly = (y - s.y) * 1000, a = this.grid(s).get(Math.floor(lx / CELL) * 65536 + Math.floor(ly / CELL)); if (!a) continue;
      for (const b of a) { const dx = lx - b.x, dy = ly - b.y; if (Math.abs(dx * b.c + dy * b.n) < b.hw + pad && Math.abs(-dx * b.n + dy * b.c) < b.hd + pad) return b; }
    }
    return null;
  }
  // the first wall on the straight way a -> b: { x, y } (km) of where it is met and t (0..1), or null.  One who stands
  // closer to a wall than pad may go along it and away from it; one inside a wall may come out.
  cross(a, b, pad = 0) {
    const len = hyp(a, b) * 1000; if (!this.land || len < 1e-6) return null; let best = null;
    const n = Math.max(1, Math.ceil(len / 200)); if (n > 1) { for (let i = 0; i < n; i++) { const p = lerp(a, b, i / n), c = this.cross(p, lerp(a, b, (i + 1) / n), i && this.at(p.x, p.y, pad) ? 0 : pad); if (c) return { x: c.x, y: c.y, t: (i + c.t) / n }; } return null; }
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, set = new Set([...this.near(mx, my), ...this.near(a.x, a.y), ...this.near(b.x, b.y)]);
    for (const s of set) {
      const g = this.grid(s), ax = (a.x - s.x) * 1000, ay = (a.y - s.y) * 1000, dx = (b.x - a.x) * 1000, dy = (b.y - a.y) * 1000, seen = len > CELL ? new Set() : null;
      const steps = Math.ceil(len / (CELL * 0.5)); let last = NaN;
      for (let i = 0; i <= steps; i++) {
        const cx = Math.floor((ax + dx * i / steps) / CELL), cy = Math.floor((ay + dy * i / steps) / CELL), k = cx * 65536 + cy; if (k === last) continue; last = k;
        // (a corner of a cell cut between two samples: its neighbours too, the boxes are listed 1.6 m wide)
        for (const q of i && steps > 1 ? [k, k - 65536, k + 65536, k - 1, k + 1] : [k]) for (const o of g.get(q) || NONE) {
          if (seen) { if (seen.has(o)) continue; seen.add(o); }
          let p = pad; const rx = (ax - o.x) * o.c + (ay - o.y) * o.n, ry = -(ax - o.x) * o.n + (ay - o.y) * o.c;
          if (Math.abs(rx) < o.hw + p && Math.abs(ry) < o.hd + p) { p = 0; if (Math.abs(rx) < o.hw && Math.abs(ry) < o.hd) continue; }
          const t = enter(rx, ry, dx * o.c + dy * o.n, -dx * o.n + dy * o.c, o.hw + p, o.hd + p); if (t !== null && (best === null || t < best)) best = t;
        }
      }
    }
    return best === null ? null : { t: best, x: a.x + (b.x - a.x) * best, y: a.y + (b.y - a.y) * best };
  }
  // too deep to stand in (off the built tiles)
  wet(x, y) { const l = this.land; return !!l && !this.world.tileAt(x, y) && l.fn.height(x, y) < (this.deepY ?? DEEP_Y); }
  // the first deep water on the straight way, looked at every 4 m; one who is in it already may come out of it
  river(a, b) {
    if (!this.land) return null; const n = Math.max(1, Math.ceil(hyp(a, b) * 250)); let out = !this.wet(a.x, a.y);
    for (let i = 1; i <= n; i++) { const p = lerp(a, b, i / n), w = this.wet(p.x, p.y); if (w && out) return { ...p, t: i / n }; if (!w) out = true; }
    return null;
  }
  // may he walk straight?
  clear(a, b, pad = 0.7, swim = false) { return !this.cross(a, b, pad) && (swim || !this.river(a, b)); }
  // the nearest open spot to p (r metres of room) with nothing between: p itself, or null when there is none within 24 m
  free(p, r = ROOM, swim = false) {
    if (!this.at(p.x, p.y, r)) return p; const out = swim || !this.wet(p.x, p.y);
    for (let d = 0.8; d < 24; d += d < 6 ? 0.8 : 1.6) for (let k = 0, n = Math.max(12, Math.round(d * 4)); k < n; k++) {
      const a = k / n * Math.PI * 2, q = { x: p.x + Math.sin(a) * d / 1000, y: p.y + Math.cos(a) * d / 1000 };
      if (!this.at(q.x, q.y, r) && !this.cross(p, q, 0) && (swim || !out || !this.wet(q.x, q.y))) return q;
    }
    return null;
  }
}

// --------------------------------------------------------------------------- one way
export class WayPlan {
  // tiles: the walk grid of the built tiles (nav.js Nav), or null
  constructor(world, walls, tiles) { this.world = world; this.walls = walls; this.nav = new LandNav(world); this.tiles = tiles; this.n = 0; }
  // -> { path: [km points, from `from` on], ok: nothing solid and (without swim) no deep water on it, end: where it ends,
  //      more: it goes on past the end (planned again when he is near it), why: what is in the way when not ok }
  *plan(from, to, o = {}) {
    const W = this.walls, swim = !!o.swim, land = W.land; let line = [from, to], more = false; this.loose = false;
    if (!land) return this.done(yield* this.overTiles(line), false, null);
    const a = W.free(from, ROOM, swim) || from, b = W.free(to, ROOM, swim) || to, inWall = !!W.at(to.x, to.y, 0.3);
    if (hyp(a, b) > 0.45) { const had = land.roads.last; land.roads.last = null; line = land.roads.route(a, b) || [a, b]; land.roads.last = had; yield; } else line = [a, b];
    const c = this.cutAt(line, o.horizon || HORIZON); if (c) { line = c; more = true; }
    this.nav.last = null; let path = yield* this.nav.plan(line, a); yield;
    path = yield* this.overTiles(path); let bad = null;
    for (let k = 0; k < 6; k++) {
      bad = this.firstBad(path, swim); if (!bad) break; yield; if (bad.why === 'wall') { const w = this.wider(path, bad, swim); if (w) { path = w; continue; } } const r = yield* this.round(path, bad, swim); if (!r) break; path = r;
    }
    if (bad && !swim && bad.why === 'water' && !o.roads) { const r = yield* this.byFord(a, b); if (r) return r; }
    if (bad) path = [...path.slice(0, bad.i + 1), back(path[bad.i], bad, 1.5)];
    if (a !== from) path.unshift(from); if (!bad && !more && b !== to && !inWall) path.push(to);
    return this.done(path, more, bad ? bad.why : null);
  }
  // loose: no way was found on a built tile, the line there is drawn straight
  done(path, more, why) { path = path.map((p) => ({ x: p.x, y: p.y })); return { path, ok: !why, end: path[path.length - 1], more, why, loose: this.loose }; }
  // the first km of a long line; the end never in or beside a place, where a wall would be planned to
  cutAt(line, km) {
    let s = 0; for (let i = 0; i + 1 < line.length; i++) {
      const d = hyp(line[i], line[i + 1]); if (s + d <= km) { s += d; continue; }
      for (let u = km - s; ; u -= 0.05) { if (u < 0) break; const p = lerp(line[i], line[i + 1], u / d); if (!this.walls.near(p.x, p.y).some((q) => Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) < ((q.L || this.walls.land.towns.lay(q)).R + 60) / 1000) && !this.walls.wet(p.x, p.y)) return [...line.slice(0, i + 1), p]; }
      return i > 0 ? this.cutBack(line.slice(0, i + 1)) : [line[0], lerp(line[0], line[1], Math.min(1, km / d))];
    }
    return null;
  }
  cutBack(l) { while (l.length > 2 && this.walls.near(l[l.length - 1].x, l[l.length - 1].y).some((q) => hyp(q, l[l.length - 1]) < ((q.L || this.walls.land.towns.lay(q)).R + 60) / 1000)) l.pop(); return l; }
  firstBad(path, swim) {
    for (let i = 0; i + 1 < path.length; i++) {
      const p = path[i], q = path[i + 1]; if (this.world.tileAt((p.x + q.x) / 2, (p.y + q.y) / 2)) continue;
      const c = this.walls.cross(p, q, 0.3); if (c) return { i, x: c.x, y: c.y, why: 'wall' }; const r = swim ? null : this.walls.river(p, q); if (r) return { i, x: r.x, y: r.y, why: 'water' };
    }
    return null;
  }
  // a line that only grazes a house beside one of its corners: that corner a step further out from the house
  wider(path, bad, swim) {
    const W = this.walls, b = W.at(bad.x, bad.y, 0.5); if (!b || !b.s) return null; const cx = b.s.x + b.x / 1000, cy = b.s.y + b.y / 1000;
    for (const i of [bad.i + 1, bad.i]) {
      if (i < 1 || i > path.length - 2) continue; const p = path[i], d = Math.hypot(p.x - cx, p.y - cy); if (hyp(p, bad) > 0.012 || d < 1e-6) continue;
      for (const m of [0.0006, 0.0012, 0.002]) {
        const q = { x: p.x + (p.x - cx) / d * m, y: p.y + (p.y - cy) / d * m }; if (W.at(q.x, q.y, 0.4)) continue; const l = path.slice(); l[i] = q;
        const clear = (u, v) => !W.cross(u, v, 0.3) && (swim || !W.river(u, v)); if (clear(path[i - 1], q) && clear(q, path[i + 1])) return l;
      }
    }
    return null;
  }
  // round one thing the towns' plan left on the way: a walk grid of its own from the corner before it to the first good
  // corner behind it
  *round(path, bad, swim) {
    const W = this.walls, from = path[bad.i]; let j = bad.i + 1, goal = path[j]; const a0 = hyp(from, bad) > 0.35 ? back(from, bad, 300) : from;
    while (j + 1 < path.length && (W.at(goal.x, goal.y, ROOM) || (!swim && W.wet(goal.x, goal.y)))) goal = path[++j];
    let b0 = goal; if (hyp(bad, goal) > 0.4) { b0 = null; for (let d = 0.06; d < 0.6; d += 0.03) { const p = lerp(bad, path[bad.i + 1], Math.min(1, d / hyp(bad, path[bad.i + 1]))); if (!W.at(p.x, p.y, ROOM) && (swim || !W.wet(p.x, p.y))) { b0 = p; break; } } if (!b0) return null; }
    const d = hyp(a0, b0), r = Math.min(0.55, Math.max(0.09, d * 0.75 + 0.06)); if (d > 1) return null;
    const pl = { s: { id: 'way' + ++this.n, x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2, size: 0, walled: false }, L: { solids: [], R: 0 }, r };
    const g = yield* this.nav.grid(pl); for (const k of [...this.nav.grids.keys()]) if (k.startsWith(pl.s.id + ':')) this.nav.grids.delete(k); if (swim) for (let k = 0; k < g.c.length; k++) if (g.c[k] === 2) g.c[k] = 1;
    const a = this.nav.freeNear(g, this.nav.cell(g, a0)), b = this.nav.freeNear(g, this.nav.cell(g, b0)); if (a < 0 || b < 0) return null;
    const way = yield* this.nav.search(g, a, b); if (!way) return null; const pts = way.map((k) => this.nav.km(g, k));
    if (W.cross(a0, pts[0], 0) || W.cross(pts[pts.length - 1], b0, 0)) return null;
    return [...path.slice(0, bad.i + 1), ...(a0 === from ? [] : [a0]), ...pts.slice(1, -1), b0, ...path.slice(b0 === goal ? j + 1 : j)];
  }
  // no dry way straight over: by the roads and their fords, however long
  *byFord(a, b) {
    const R = this.walls.land.roads; if (!R.search) return null; const line = R.search(a, b, Math.max(0.5, hyp(a, b) * 1.5)); yield; if (!line) return null;
    const cut = this.cutAt(line, HORIZON); this.nav.last = null; const path = yield* this.nav.plan(cut || line, a); const bad = this.firstBad(path, false);
    return bad ? null : this.done(path, !!cut, null);
  }
  *overTiles(path) { const o = {}, r = yield* overTiles(this.world, this.tiles, path, o); if (o.loose) this.loose = true; return r; }
}
// the parts of a line on the loaded built tiles by their own walk grid (3 m cells made from the colliders), in pieces of a
// kilometre at most (nav.js looks 1.3 km far, the rest it draws straight).  tiles: TileWays; o.loose: a piece had no way; o.shut: the first one, he
// himself does not come out.  Each piece begins where it was asked from: its first point was left out, and the leg from the road's
// last corner to the first corner in the town was another line than the one looked at, through the houses
export function* overTiles(world, tiles, path, o = {}) {
    const w = world; if (!tiles || !w.tiles || !w.tiles.size) return path; const on = (p) => !!w.tileAt(p.x, p.y), pts = [];
    for (let i = 0; i < path.length; i++) { pts.push(path[i]); if (i + 1 < path.length) { const n = Math.floor(hyp(path[i], path[i + 1]) / 0.05); for (let k = 1; k < n; k++) pts.push({ ...lerp(path[i], path[i + 1], k / n), add: true }); } }
    if (!pts.some(on)) return path; const out = [], join = (r) => { for (const p of r) if (!out.length || hyp(out[out.length - 1], p) > 1e-6) out.push({ x: p.x, y: p.y }); };
    for (let i = 0; i < pts.length;) {
      if (!on(pts[i])) { if (!pts[i].add) out.push(pts[i]); i++; continue; }
      let j = i; while (j + 1 < pts.length && on(pts[j + 1])) j++; let p = pts[Math.max(0, i - 1)]; const q = pts[Math.min(pts.length - 1, j + 1)];
      for (let k = i; hyp(p, q) > PIECE_KM && k < j;) {
        let m = k; while (m + 1 < j && hyp(p, pts[m + 1]) < PIECE_KM - 0.05) m++; if (m === k) break; const c = tiles.beside(pts[m]) || pts[m], r = yield* tiles.plan(p, c); if (!r) break;
        join(r); p = c; i = k = m;
      }
      const r = p === q ? null : yield* tiles.plan(p, q); if (!r && p !== q) { o.loose = true; if (p === path[0]) o.shut = true; }
      if (r) join(r); else for (let k = i; k <= j; k++) if (!pts[k].add) out.push(pts[k]);
      i = j + 2; if (j + 1 >= pts.length) break;
    }
    return out.length > 1 ? out : path;
}

const PIECE_KM = 1;
const NONE = [];
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
// the point m metres before b on the way from a
const back = (a, b, m) => { const d = hyp(a, b) * 1000; return d <= m ? { x: a.x, y: a.y } : lerp(a, b, 1 - m / d); };
// where a step (dx, dy) from (x, y) enters the box, 0..1, or null
function enter(x, y, dx, dy, hw, hd) {
  let t0 = 0, t1 = 1;
  for (const [p, d, h] of [[x, dx, hw], [y, dy, hd]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) >= h) return null; continue; } const u = (-h - p) / d, v = (h - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
  return t0 < t1 ? t0 : null;
}
// one LandWalls a world: the people, the free-spot search (main.js) and the tests read the same grid
const ALL = new WeakMap();
export function wallsOf(world) { let w = ALL.get(world); if (!w) ALL.set(world, (w = new LandWalls(world))); return w; }
// a scene point off the built tiles with `room` metres to every wall and house (main.js clearAround)
export function landRoom(world, p, room) { const k = world.toWorldKm(p); return !wallsOf(world).at(k.x, k.y, Math.min(1.5, room)); }
