// The gold line of the radar through the towns of the big land (src/land/towns.js: capitals with a wall and four gates,
// towns, villages).  The roads' network (land/roads.js) knows no walls: its line, and the straight one over the last
// 450 m, ran through them, and the player stood before a wall and had to look for the gate.  Here the part of a route
// that lies in or beside such a place is planned again on a walk grid of its walls, towers and houses, round the moat
// and through the gates and streets.  Pure logic, no three.js.
//   world: { land: { towns: { lay(s), builtSquare(x, y) }, spec: { settlements }, fn: { height(x, y) } }, tileAt(x, y) }
// Everything is sliced: plan() is a generator the radar runs for a few ms at a time (like nav.js).
export const CELL_M = 2;                   // a gate is 14 m wide, a street 7 m
const PAD = 1.3;                           // a man's half width and a little air beside a wall
const DEEP_Y = 0;                          // the moat and a river deeper than 0.65 m (their surface is at 0.65): round it
const NEAR_KM = 2;                         // the places planned: those within this of the hero (the rest when he comes nearer)
const SLICE = 250;
const FREE = 1, WALL = 0, ASK = 2;         // ASK: open ground, its water not looked at yet
const SQ2 = Math.SQRT2;

export class LandNav {
  constructor(world) { this.world = world; this.grids = new Map(); this.last = null; this.stats = { plans: 0, looked: 0, ms: 0 }; }
  land() { const l = this.world.land; return l && l.towns && l.spec ? l : null; }
  // the places whose walls and houses stand near the line's points and near the hero
  places(line, me) {
    const l = this.land(); if (!l) return [];
    const out = [];
    for (const s of l.spec.settlements) {
      if (Math.hypot(s.x - me.x, s.y - me.y) > NEAR_KM + s.size || l.towns.builtSquare(s.x, s.y)) continue;
      const L = l.towns.lay(s); if (!L.solids.length) continue;
      const r = (L.R + 45) / 1000; if (cut(line, s, r)) out.push({ s, L, r });
    }
    // (the halls and houses of the story that stand alone in the open land: scene_places.js; one in a town belongs to the town's square, solids below)
    for (const s of this.world.rooms || []) if (!s.tile && Math.hypot(s.x - me.x, s.y - me.y) < NEAR_KM && !out.some((p) => Math.max(Math.abs(p.s.x - s.x), Math.abs(p.s.y - s.y)) < p.r - s.L.R / 1000) && cut(line, s, (s.L.R + 20) / 1000)) out.push({ s, L: s.L, r: (s.L.R + 20) / 1000 });
    return out;
  }
  // the walls and houses in a place's square: its own, and those of the places beside it (a contest ground at a town's wall)
  solids(pl) {
    const l = this.land(), out = [];
    for (const s of l.spec.settlements) {
      const own = s === pl.s, dx = (s.x - pl.s.x) * 1000, dy = (s.y - pl.s.y) * 1000; if (!own && (Math.max(Math.abs(dx), Math.abs(dy)) > pl.r * 1000 + s.size * 600 + 120 || l.towns.builtSquare(s.x, s.y))) continue;
      const L = own ? pl.L : l.towns.lay(s); if (!own && Math.max(Math.abs(dx), Math.abs(dy)) > pl.r * 1000 + L.R) continue;
      for (const b of L.solids) if (!b.ring) out.push(own ? b : { x: b.x + dx, y: b.y + dy, hw: b.hw, hd: b.hd, rot: b.rot });
    }
    if (pl.s.L) out.push(...pl.L.solids);
    for (const s of this.world.rooms || []) { const dx = (s.x - pl.s.x) * 1000, dy = (s.y - pl.s.y) * 1000; if (s !== pl.s && Math.max(Math.abs(dx), Math.abs(dy)) < pl.r * 1000 + s.L.R) for (const b of s.L.solids) out.push({ ...b, x: b.x + dx, y: b.y + dy }); }
    return out;
  }
  *grid(pl) {
    const id = pl.s.id + ':' + pl.L.solids.length + (this.world.rooms ? ':' + this.world.roomsAt : '') + (this.deepY === undefined ? '' : ':y' + this.deepY), had = this.grids.get(id); if (had) { this.grids.delete(id); this.grids.set(id, had); return had; }
    const H = Math.ceil((pl.r * 1000 + 12) / CELL_M), N = 2 * H + 1, c = new Uint8Array(N * N).fill(ASK), S = pl.s.walled ? pl.s.wallS * 1000 - 12 : 0, solids = this.solids(pl); let n = 0;
    if (S) { const k = Math.floor(S / CELL_M); for (let j = H - k; j <= H + k; j++) c.fill(FREE, j * N + H - k, j * N + H + k + 1); }      // (level and dry inside the walls)
    for (const b of solids) {
      if (b.door) continue; if (++n % 200 === 0) yield;
      const cs = Math.cos(b.rot), sn = Math.sin(b.rot), hw = b.hw + PAD, hd = b.hd + PAD, rx = Math.abs(cs) * hw + Math.abs(sn) * hd, ry = Math.abs(sn) * hw + Math.abs(cs) * hd;
      for (let j = Math.max(0, Math.ceil((b.y - ry) / CELL_M) + H); j <= Math.min(N - 1, Math.floor((b.y + ry) / CELL_M) + H); j++) for (let i = Math.max(0, Math.ceil((b.x - rx) / CELL_M) + H); i <= Math.min(N - 1, Math.floor((b.x + rx) / CELL_M) + H); i++) {
        const dx = (i - H) * CELL_M - b.x, dy = (j - H) * CELL_M - b.y; if (Math.abs(dx * cs + dy * sn) < hw && Math.abs(-dx * sn + dy * cs) < hd) c[j * N + i] = WALL;
      }
    }
    // a wall thinner than a cell must not slip between two cells: its middle line is closed as well
    for (const b of solids) { if (b.door || Math.min(b.hw, b.hd) + PAD > CELL_M / 2) continue; const long = b.hw > b.hd, L = long ? b.hw : b.hd, ux = long ? Math.cos(b.rot) : -Math.sin(b.rot), uy = long ? Math.sin(b.rot) : Math.cos(b.rot); for (let t = -L; t <= L; t += CELL_M / 2) { const i = Math.round((b.x + ux * t) / CELL_M) + H, j = Math.round((b.y + uy * t) / CELL_M) + H; if (i >= 0 && j >= 0 && i < N && j < N) c[j * N + i] = WALL; } }
    // the door of a room is open, whatever the cells beside it say
    for (const b of solids) if (b.door) for (let j = Math.floor((b.y - 5) / CELL_M) + H; j <= Math.ceil((b.y + 5) / CELL_M) + H; j++) for (let i = Math.floor((b.x - 5) / CELL_M) + H; i <= Math.ceil((b.x + 5) / CELL_M) + H; i++) { const dx = (i - H) * CELL_M - b.x, dy = (j - H) * CELL_M - b.y; if (i >= 0 && j >= 0 && i < N && j < N && Math.abs(dx * Math.cos(b.rot) + dy * Math.sin(b.rot)) <= b.hw && Math.abs(-dx * Math.sin(b.rot) + dy * Math.cos(b.rot)) <= b.hd) c[j * N + i] = FREE; }
    const g = { H, N, c, s: pl.s }; this.grids.set(id, g); if (this.grids.size > 6) this.grids.delete(this.grids.keys().next().value);
    return g;
  }
  open(g, k) {
    const v = g.c[k]; if (v !== ASK) return v === FREE;
    const i = k % g.N, j = (k - i) / g.N, x = g.s.x + (i - g.H) * CELL_M / 1000, y = g.s.y + (j - g.H) * CELL_M / 1000;
    const wet = this.world.land.fn.height(x, y) < (this.deepY ?? DEEP_Y); g.c[k] = wet ? WALL : FREE; return !wet;
  }
  cell(g, p) { const f = (v) => Math.max(0, Math.min(g.N - 1, Math.round(v * 1000 / CELL_M) + g.H)); return f(p.y - g.s.y) * g.N + f(p.x - g.s.x); }
  km(g, k) { const i = k % g.N; return { x: g.s.x + (i - g.H) * CELL_M / 1000, y: g.s.y + ((k - i) / g.N - g.H) * CELL_M / 1000 }; }
  // the free cell nearest to one in a wall (the goal is a well, a door)
  freeNear(g, k) {
    if (this.open(g, k)) return k; const N = g.N, i = k % N, j = (k - i) / N;
    for (let r = 1; r < 20; r++) { let best = -1, bd = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N) continue; const d = a * a + b * b; if (d < bd && this.open(g, y * N + x)) { bd = d; best = y * N + x; } } if (best >= 0) return best; }
    return -1;
  }
  // may he walk straight from one cell to the other?
  sees(g, a, b) {
    const N = g.N, ax = a % N, ay = (a - ax) / N, bx = b % N, by = (b - bx) / N, n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
    for (let t = 1; t < n; t++) { const x = Math.round(ax + (bx - ax) * t / n), y = Math.round(ay + (by - ay) * t / n); if (!this.open(g, y * N + x)) return false; }
    return true;
  }
  *search(g, a, b) {
    const N = g.N, from = new Int32Array(N * N).fill(-1), cost = new Float32Array(N * N).fill(Infinity), bx = b % N, by = (b - bx) / N, heap = [], fs = [];
    const h = (k) => { const x = Math.abs(k % N - bx), y = Math.abs((k - k % N) / N - by); return Math.max(x, y) + (SQ2 - 1) * Math.min(x, y); };
    const push = (k, f) => { let i = heap.length; heap.push(k); fs.push(f); while (i > 0) { const p = (i - 1) >> 1; if (fs[p] <= f) break; heap[i] = heap[p]; fs[i] = fs[p]; i = p; } heap[i] = k; fs[i] = f; };
    const pop = () => { const top = heap[0], k = heap.pop(), f = fs.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && fs[c + 1] < fs[c]) c++; if (fs[c] >= f) break; heap[i] = heap[c]; fs[i] = fs[c]; i = c; } heap[i] = k; fs[i] = f; } return top; };
    const done = new Uint8Array(N * N); cost[a] = 0; push(a, h(a)); let looked = 0;
    while (heap.length) {
      const k = pop(); if (done[k]) continue; done[k] = 1; if (k === b) break; if (++looked % SLICE === 0) yield;
      const i = k % N, j = (k - i) / N;
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        if (!x && !y) continue; const p = i + x, q = j + y; if (p < 0 || q < 0 || p >= N || q >= N) continue; const m = q * N + p; if (done[m] || !this.open(g, m)) continue;
        if (x && y && (!this.open(g, j * N + p) || !this.open(g, q * N + i))) continue;          // not over a corner
        const c = cost[k] + (x && y ? SQ2 : 1); if (c < cost[m]) { cost[m] = c; from[m] = k; push(m, c + h(m)); }
      }
    }
    this.stats.looked += looked; if (from[b] < 0 && a !== b) return null;
    const cells = []; for (let k = b; k >= 0; k = from[k]) cells.push(k); cells.reverse();
    // the corners only
    const out = [cells[0]]; let at = 0;
    while (at < cells.length - 1) { let lo = at + 1; for (let step = 64; step >= 1; step >>= 1) while (lo + step < cells.length && this.sees(g, cells[at], cells[lo + step])) lo += step; out.push(cells[lo]); at = lo; yield; }
    return out;
  }
  // the line again, from the hero to the target: the last plan while he keeps to it and no new place came near
  kept(line, me) {
    const L = this.last, end = line[line.length - 1]; if (!L || Math.hypot(L.end.x - end.x, L.end.y - end.y) > 0.006) return null;
    if (this.places(L.path, me).some((p) => !L.ids.has(p.s.id))) return null;
    let bi = -1, bd = 0.012;          // (at most 12 m beside it)
    for (let i = 0; i + 1 < L.path.length; i++) { const d = off(me, L.path[i], L.path[i + 1]); if (d < bd) { bd = d; bi = i; } }
    return bi < 0 ? null : [{ x: me.x, y: me.y }, ...L.path.slice(bi + 1).map((p) => ({ x: p.x, y: p.y }))];
  }
  *plan(line, me) {
    const had = this.kept(line, me); if (had) return had;
    this.stats.plans++; let path = line.map((p) => ({ x: p.x, y: p.y })); const ids = new Set();
    for (const pl of this.places(path, me)) {
      ids.add(pl.s.id); const c = cut(path, pl.s, pl.r); if (!c) continue;
      const g = yield* this.grid(pl), a0 = this.cell(g, c.a), b0 = this.cell(g, c.b), b = this.freeNear(g, b0); let a = this.freeNear(g, a0);
      // he comes over a river: from its bank on
      for (let t = 1; a < 0 && t < 40; t++) a = this.freeNear(g, this.cell(g, { x: c.a.x + (c.b.x - c.a.x) * t / 40, y: c.a.y + (c.b.y - c.a.y) * t / 40 }));
      if (a < 0 || b < 0) continue;
      const way = yield* this.search(g, a, b); if (!way) continue;
      path = [...path.slice(0, c.i + 1), ...(c.inA ? [] : [c.a]), ...way.slice(a === a0 ? 1 : 0, b === b0 ? -1 : undefined).map((k) => this.km(g, k)), ...(c.inB ? [] : [c.b]), ...path.slice(c.j)];
    }
    this.last = { end: { x: line[line.length - 1].x, y: line[line.length - 1].y }, path, ids };
    return path.map((p) => ({ x: p.x, y: p.y }));
  }
}

function off(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0; return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); }
// where a line first comes into the square of half side r km round s and where it last leaves it: { a, b: the points; i: the
// last point of the line before a; j: the first after b; inA, inB: the line begins / ends inside } or null
export function cut(line, s, r) {
  const inside = (p) => Math.abs(p.x - s.x) <= r && Math.abs(p.y - s.y) <= r; let first = null, last = null;
  for (let i = 0; i + 1 < line.length; i++) {
    const p = line[i], q = line[i + 1], dx = q.x - p.x, dy = q.y - p.y; let t0 = 0, t1 = 1;
    for (const [o, d, m] of [[p.x, dx, s.x], [p.y, dy, s.y]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(o - m) > r) t1 = -1; continue; } const u = (m - r - o) / d, v = (m + r - o) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
    if (t0 > t1) continue;
    if (!first) first = { p: { x: p.x + dx * t0, y: p.y + dy * t0 }, i }; last = { p: { x: p.x + dx * t1, y: p.y + dy * t1 }, j: i + 1 };
  }
  if (!first) return null;
  const inA = inside(line[0]), inB = inside(line[line.length - 1]);
  return { a: inA ? line[0] : first.p, b: inB ? line[line.length - 1] : last.p, i: inA ? 0 : first.i, j: inB ? line.length - 1 : last.j, inA, inB };
}
