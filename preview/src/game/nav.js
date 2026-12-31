// GPS path finding for the radar (src/ui/radar.js): a coarse walk grid made from the built tiles' own colliders, and a
// time-sliced A* over it.  The built tiles carry no road network a route could follow (their placements name the
// roads only, the map's roads are 1 km sketches), so the route goes over open ground and through the gates, round
// the houses and walls the hero bumps into.
//
// The grid: cells of 1000 / 320 = 3.125 m (a 6.5 m town gate always keeps one whole free cell), per 1 km tile, made
// once when a route first needs the tile: every collider triangle is sampled (0.75 m along, 1.5 m across) and a cell
// is blocked when a sample sits between knee and head height over the floor before it (a low plinth or step does not
// block, a gate's arch overhead does not either), deep water blocks, so do the dressed places' huts and wells.
// Everything is sliced: build() and the planner are generators the caller runs for a few ms at a time.
import * as THREE from 'three';

export const TILE_CELLS = 320;
export const CELL = 1000 / TILE_CELLS;
const BAND_LO = 0.6, BAND_HI = 2.0;        // a solid between these heights over the ground blocks walking
const FLOOR_MAX = 2.1;                     // a level face this high over the ground is a floor to walk on, higher a roof (game.js ground)
const DEEP_Y = 0.65 - 1.1;                 // the river is too deep below this ground height (main.js WATER_Y - DEEP)
const DOOR_IN = 4;                         // a doorway's way: this far before and behind the wall (m)
const SLICE_MS = 0.7;                      // a tile's grid is made in slices of about this long: a slice is a hitch in the picture on a phone
const PASS_M = 0.5, BAR_M = 1.7;           // a man goes through a gap this wide; what is no longer than this he walks round
const MAX_SIDE = 480;                      // the planner's window: at most 480 x 480 cells (1.5 km)
const FAR_SIDE = 960, FAR_EXPAND = 300000;  // the player's own line, when both ends are open ground and the only gate lies outside that window: 3 km
const MAX_EXPAND = 120000;                 // and at most this many cells looked at (a third in the first window), else a straight line

// --------------------------------------------------------------- one tile's grid
function heightGrid(tile, ground) {
  const n = tile.grid_n, step = tile.grid_m;
  if (!n || !step || !ground) return () => null;
  const H = new Float32Array(n * n).fill(NaN);
  const gp = ground.geometry.attributes.position;
  for (let k = 0; k < gp.count; k++) {
    const i = Math.round(gp.getX(k) / step), j = Math.round(-gp.getZ(k) / step);
    if (i >= 0 && j >= 0 && i < n && j < n) H[j * n + i] = gp.getY(k);
  }
  const at = (x, y) => {
    let fx = x / step, fy = y / step; fx = fx < 0 ? 0 : fx > n - 1.001 ? n - 1.001 : fx; fy = fy < 0 ? 0 : fy > n - 1.001 ? n - 1.001 : fy; const i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * n + i;
    const r = (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + n] * (1 - u) + H[k + n + 1] * u) * v;
    return r !== r ? null : r;          // (NaN)
  };
  // the highest ground under a box (metres), or NaN where some of it is not known or lies over the edge
  at.top = (x0, x1, y0, y1) => {
    if (!(x0 >= 0 && y0 >= 0 && x1 < (n - 1) * step && y1 < (n - 1) * step)) return NaN; let m = -Infinity; const I = (x1 / step | 0) + 1, J = (y1 / step | 0) + 1;
    for (let j = y0 / step | 0; j <= J; j++) for (let i = x0 / step | 0; i <= I; i++) { const h = H[j * n + i]; if (h !== h) return NaN; if (h > m) m = h; }
    return m;
  };
  return at;
}

// what of a tile's walls lies over its edge (the palace's platform reaches 76 m into the next tile) goes into out.over:
// the global cells there; it was left out, and the ways and the gold line went through it
function* buildTile(e, out, tiles) {
  const N = TILE_CELLS, blk = out.blk, over = out.over;
  const hAt = heightGrid(e.tile, e.ground), next = new Map(), far = 1000;
  // the ground's height at (x, y) metres in this tile's frame, over its edge the next tile's (not loaded: the edge's own)
  const ground = (x, y) => {
    if (x >= 0 && y >= 0 && x < far && y < far) return hAt(x, y); const i = Math.floor(x / far), j = Math.floor(y / far), k = i * 64 + j;
    if (!next.has(k)) { const q = tiles && tiles.get(tileId(e.tile.x + i, e.tile.y + j)); next.set(k, q ? heightGrid(q.tile, q.ground) : null); }
    const h = next.get(k); return h ? h(x - i * far, y - j * far) : hAt(x, y);
  };
  let since = performance.now(), work = 0;
  // deep water
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) { const h = hAt((i + 0.5) * CELL, (j + 0.5) * CELL); if (h !== null && h < DEEP_Y) blk[j * N + i] = 1; }
    if (performance.now() - since > SLICE_MS) { yield; since = performance.now(); }
  }
  const mark = (x, y) => { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); if (i >= 0 && j >= 0 && i < N && j < N) blk[j * N + i] = 1; else over.add(cellKey(e.tile.x * N + i, e.tile.y * N + j)); };
  // the school's rope fences: a horse is not jumped over them, so the route goes round their ends
  for (const run of e.place?.dressFences || []) for (let i = 0; i < run.length - 1; i++) {
    const [x0, y0] = run[i], [x1, y1] = run[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (CELL * 0.4));
    for (let k = 0; k <= n; k++) mark(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n);
  }
  const col = e.collider; if (!col) return;
  const pos = col.geometry.attributes.position.array, idx = col.geometry.index ? col.geometry.index.array : null;
  const triCount = idx ? idx.length / 3 : pos.length / 9;
  // the collider is made in the tile group's own frame (x east, -z north, metres from the tile's south-west corner)
  const P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  // the floors built on the ground (a plinth, a stair's treads, the palace's platform), one look a square metre, in cm:
  // a wall is as high as it stands over the floor before it.  Measured from the earth, every step of the palace's stair
  // was a wall 0.9 to 1.8 m high, and the walls that stand on its platform began over a man's head
  const F0 = 100, FN = 1200, floor = new Uint8Array(FN * FN), T3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let t = 0; t < triCount; t++) {
    const a3 = (idx ? idx[t * 3] : t * 3) * 3, b3 = (idx ? idx[t * 3 + 1] : t * 3 + 1) * 3, c3 = (idx ? idx[t * 3 + 2] : t * 3 + 2) * 3, ax = pos[a3], az = -pos[a3 + 2];
    const ux = pos[b3] - ax, uz = -pos[b3 + 2] - az, vx = pos[c3] - ax, vz = -pos[c3 + 2] - az, ny = ux * vz - uz * vx; if (ny < 0.12 && ny > -0.12) continue;
    const ay = pos[a3 + 1], uy = pos[b3 + 1] - ay, vy = pos[c3 + 1] - ay, nx = uy * vz - uz * vy, nz = ux * vy - uy * vx; if (ny * ny < 0.64 * (nx * nx + ny * ny + nz * nz)) continue;
    const x0 = ax + Math.min(0, ux, vx), x1 = ax + Math.max(0, ux, vx), z0 = az + Math.min(0, uz, vz), z1 = az + Math.max(0, uz, vz);
    { const g = ground((x0 + x1) / 2, (z0 + z1) / 2); if (g !== null && x1 - x0 < 30 && z1 - z0 < 30 && ay + Math.min(0, uy, vy) - g > FLOOR_MAX + 1) continue; }          // (a roof)
    for (let j = Math.max(0, Math.ceil(z0 + F0 - 0.5)); j < Math.min(FN, z1 + F0 - 0.5); j++) for (let i = Math.max(0, Math.ceil(x0 + F0 - 0.5)); i < Math.min(FN, x1 + F0 - 0.5); i++) {
      const x = i - F0 + 0.5, z = j - F0 + 0.5, a = ((x - ax) * vz - (z - az) * vx) / ny, b = ((z - az) * ux - (x - ax) * uz) / ny; if (a < 0 || b < 0 || a + b > 1) continue; work++;
      const g = ground(x, z), up = g === null ? 0 : ay + uy * a + vy * b - g; if (up > 0.05 && up < FLOOR_MAX) { const c = Math.round(up * 100), k = j * FN + i; if (c > floor[k]) floor[k] = c; }
    }
    if ((work > 300 || (t & 31) === 31) && ((work = 0), performance.now() - since > SLICE_MS)) { yield; since = performance.now(); }
  }
  const floorAt = (x, z) => { const i = Math.floor(x + F0), j = Math.floor(z + F0); return i >= 0 && j >= 0 && i < FN && j < FN ? floor[j * FN + i] / 100 : 0; };
  for (let t = 0; t < triCount; t++) {
    if ((t & 255) === 255 && performance.now() - since > SLICE_MS) { yield; since = performance.now(); }
    for (let k = 0; k < 3; k++) { const v = idx ? idx[t * 3 + k] : t * 3 + k; P[k].set(pos[v * 3], pos[v * 3 + 1], -pos[v * 3 + 2]); }   // (east, up, north)
    // (high over the ground: a roof, an upper floor, no wall for one who walks)
    { const [A, B, C] = P, low = Math.min(A.y, B.y, C.y), top = hAt.top ? hAt.top(Math.min(A.x, B.x, C.x), Math.max(A.x, B.x, C.x), Math.min(A.z, B.z, C.z), Math.max(A.z, B.z, C.z)) : NaN; if (low - top >= BAND_HI + FLOOR_MAX) { work++; continue; } }
    // the longest edge is the base; slices from it up to the apex, each slice sampled along at 0.75 m
    let a = 0; let best = -1;
    for (let k = 0; k < 3; k++) { const d = P[k].distanceToSquared(P[(k + 1) % 3]); if (d > best) { best = d; a = k; } }
    const A = P[a], B = P[(a + 1) % 3], C = P[(a + 2) % 3];
    const base = Math.sqrt(best); if (base < 1e-4) continue;
    const area2 = _c.subVectors(B, A).cross(_d.subVectors(C, A)).length();
    // (a level face stops nobody: the hero is stopped at knee and breast height by what stands up.  The palace's floor,
    // 1.7 m over the street, shut the whole hall below it for the ways)
    if (Math.abs(_c.y) > 0.8 * area2) continue; const flat = Math.hypot(_c.x, _c.z) || 1, sx = _c.x / flat * 0.8, sz = _c.z / flat * 0.8;      // (to its two sides)
    const kt = Math.max(1, Math.ceil(area2 / base / 1.5));
    for (let s = 0; s <= kt; s++) {
      const f = s / kt;
      const x0 = A.x + (C.x - A.x) * f, y0 = A.y + (C.y - A.y) * f, z0 = A.z + (C.z - A.z) * f;
      const x1 = B.x + (C.x - B.x) * f, y1 = B.y + (C.y - B.y) * f, z1 = B.z + (C.z - B.z) * f;
      const ks = Math.max(1, Math.ceil(base * (1 - f) / 0.75));
      for (let q = 0; q <= ks; q++) {
        const g = q / ks, x = x0 + (x1 - x0) * g, y = y0 + (y1 - y0) * g, n = z0 + (z1 - z0) * g;
        if (x >= 0 && n >= 0 && x < far && n < far && blk[(n / CELL | 0) * N + (x / CELL | 0)]) continue;          // (shut already)
        const h = ground(x, n);
        let up = y - (h === null ? Math.min(A.y, B.y, C.y) : h); if (up <= BAND_LO || up >= BAND_HI + FLOOR_MAX) continue;
        up -= Math.min(floorAt(x + sx, n + sz), floorAt(x - sx, n - sz)); if (up > BAND_LO && up < BAND_HI) mark(x, n);
      }
      work += ks;
    }
    if ((work > 300 || (t & 31) === 31) && ((work = 0), performance.now() - since > SLICE_MS)) { yield; since = performance.now(); }
  }
  // the doorways cut into the palace (render/doorways.js) are narrower than a cell and its neighbours: the cells along
  // the middle of each are free all the same, DOOR_IN metres to both sides
  for (const d of (e.place && e.place.doors) || []) for (let a = -DOOR_IN; a <= DOOR_IN; a++) {
    const x = d.x + d.dx * a, y = d.y + d.dy * a, i = Math.floor(x / CELL), j = Math.floor(y / CELL);
    if (i >= 0 && j >= 0 && i < N && j < N) blk[j * N + i] = 0; else over.delete(cellKey(e.tile.x * N + i, e.tile.y * N + j));
  }
}
const GRIDS = new WeakMap();
const _c = new THREE.Vector3(), _d = new THREE.Vector3();
export const cellKey = (gx, gy) => gx * 1048576 + gy;
const cellOf = (k) => [Math.floor(k / 1048576), k % 1048576];

// --------------------------------------------------------------- a binary heap of cell indices by f
class Heap {
  constructor() { this.i = new Int32Array(4096); this.f = new Float32Array(4096); this.n = 0; }
  clear() { this.n = 0; }
  push(c, f) {
    if (this.n === this.i.length) { const i = new Int32Array(this.n * 2); i.set(this.i); this.i = i; const g = new Float32Array(this.n * 2); g.set(this.f); this.f = g; }
    let k = this.n++; const I = this.i, F = this.f;
    while (k > 0) { const p = (k - 1) >> 1; if (F[p] <= f) break; I[k] = I[p]; F[k] = F[p]; k = p; }
    I[k] = c; F[k] = f;
  }
  pop() {
    const I = this.i, F = this.f; const top = I[0]; const lc = I[--this.n], lf = F[this.n]; let k = 0;
    for (;;) { let c = 2 * k + 1; if (c >= this.n) break; if (c + 1 < this.n && F[c + 1] < F[c]) c++; if (F[c] >= lf) break; I[k] = I[c]; F[k] = F[c]; k = c; }
    I[k] = lc; F[k] = lf; return top;
  }
}

// --------------------------------------------------------------- the grids of the loaded tiles and the planner
// What stands in the way of a story's place (scene_places.js: the same rounds that stop the hero) as far as it bars a way:
// a hut, or a row a man cannot pass between (a yard's mud wall is a row of rounds 0.55 m apart).  A single post, jar or
// lamp is walked round.
export function bars(all) {
  const S = all.filter((s) => !s.room);          // (the walls of a room are told by its plan)
  const n = S.length, g = new Int32Array(n).map((_, i) => i), at = (i) => { while (g[i] !== i) i = g[i] = g[g[i]]; return i; };
  const by = [...S.keys()].sort((a, b) => S[a].x - S[b].x); let R = 0; for (const s of S) R = Math.max(R, s.r);
  for (let i = 0; i < n; i++) { const p = S[by[i]]; for (let j = i + 1; j < n; j++) { const q = S[by[j]]; if (q.x - p.x > p.r + R + PASS_M) break; if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 < (p.r + q.r + PASS_M) ** 2) g[at(by[j])] = at(by[i]); } }
  const box = new Map(); S.forEach((s, i) => { const k = at(i), b = box.get(k) || [1e9, 1e9, -1e9, -1e9]; box.set(k, [Math.min(b[0], s.x - s.r), Math.min(b[1], s.y - s.r), Math.max(b[2], s.x + s.r), Math.max(b[3], s.y + s.r)]); });
  return S.filter((s, i) => { const b = box.get(at(i)); return Math.max(b[2] - b[0], b[3] - b[1]) > BAR_M; });
}
// a number that changes when the ground of the loaded tiles changes: walls came in, houses were taken off a story's
// ground, a story's place was set up or taken away.  A way made before that is made again
export function groundOf(world) { let k = 0; const T = world.tiles; if (T && T.values) for (const e of T.values()) { if (e.collider) k += 1 + e.collider.geometry.id * 3; k += lastOf(e.place && e.place.dressSolids) * 7; } return k; }
const NUM = new WeakMap(); let nums = 0;
const lastOf = (S) => { if (!S || !S.length) return 0; const s = S[S.length - 1]; if (!NUM.has(s)) NUM.set(s, ++nums); return NUM.get(s) * 1009 + S.length; };

export class Nav {
  constructor(world) {
    this.world = world;
    // tile id -> { blk, done, job, entry }: one set for all who plan in this world (the radar and the people each made
    // every tile's grid for themselves, half a second's work a tile).  A tile that is let go takes its grid with it
    this.grids = GRIDS.get(world);
    if (!this.grids) { const G = this.grids = new Map(); GRIDS.set(world, G); if (world.leaving) world.leaving.push((e) => { const g = G.get(e.tile.id); if (g && g.entry === e && (world.tiles.get(e.tile.id) !== e || g.geo !== (e.collider && e.collider.geometry))) G.delete(e.tile.id); }); }
    this.heap = new Heap();
    this.stats = { plans: 0, expanded: 0, lastMs: 0, built: 0, buildMs: 0, fails: 0 };
  }
  grid(e) {
    let g = this.grids.get(e.tile.id);
    const geo = e.collider ? e.collider.geometry : null;          // (a new one: the houses on a story place's ground are gone, land.js clearTile)
    if (g && (g.entry !== e || g.geo !== geo)) { this.grids.delete(e.tile.id); g = null; }
    if (!g) { g = { blk: new Uint8Array(TILE_CELLS * TILE_CELLS), over: new Set(), done: false, entry: e, geo, job: null, sig: 0, dress: null }; g.job = buildTile(e, g, this.world.tiles); this.grids.set(e.tile.id, g); }
    if (g.done) this.dress(g, e);
    return g;
  }
  // the walls of the story's places that stand on it now: marked when a place is set up, taken out again when it goes.
  // Only the cells round the place are touched (well under a millisecond)
  dress(g, e) {
    const S = e.place && e.place.dressSolids, sig = lastOf(S); if (sig === g.sig) return; const t0 = performance.now(), N = TILE_CELLS; g.sig = sig;
    if (g.dress) { for (const k of g.dress.own) g.blk[k] = 0; for (const k of g.dress.over) g.over.delete(k); } const D = g.dress = { own: [], over: [] };
    const door = (x, y) => ((e.place.doors || []).some((d) => Math.hypot(x - d.x, y - d.y) < DOOR_IN + 1));
    const mark = (x, y) => { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); if (i >= 0 && j >= 0 && i < N && j < N) { const k = j * N + i; if (!g.blk[k] && !door(x, y)) { g.blk[k] = 1; D.own.push(k); } } else { const k = cellKey(e.tile.x * N + i, e.tile.y * N + j); if (!g.over.has(k)) { g.over.add(k); D.over.push(k); } } };
    // (the posts of a town's districts stay as long as the tile: marked once, for good; town_districts.js)
    const put = (list) => { for (const s of bars(list)) { mark(s.x, s.y); if (s.r > CELL * 0.4) for (let y = s.y - s.r; y <= s.y + s.r; y += CELL * 0.5) for (let x = s.x - s.r; x <= s.x + s.r; x += CELL * 0.5) if ((x - s.x) ** 2 + (y - s.y) ** 2 <= s.r * s.r) mark(x, y); } };
    if (S && S.length) { let n = 0; while (n < S.length && S[n].town) n++; if (n && !g.town) { put(S.slice(0, n)); g.town = true; D.own = []; D.over = []; } if (n < S.length) put(S.slice(n)); }
    this.stats.dressed = (this.stats.dressed || 0) + 1; this.stats.dressMs = Math.max(this.stats.dressMs || 0, performance.now() - t0);
  }
  // the grids that are made, brought up to date with the story's places (asked before a cell is looked at outside a plan)
  fresh() { for (const [id, g] of this.grids) if (g.done && this.world.tiles.get(id) === g.entry) this.dress(g, g.entry); }
  // one slice of a tile's grid; is there more to do?
  make(g, e) {
    if (g.done) return false; const tb = performance.now(), r = g.job.next(); this.stats.buildMs += performance.now() - tb;
    if (r.done) { g.done = true; g.job = null; this.stats.built++; this.dress(g, e); } return !g.done;
  }
  // is the cell (global, CELL metres from the world's 0,0 km) blocked?  Ground not built: open.
  blockedGlobal(gx, gy) {
    const tx = Math.floor(gx / TILE_CELLS), ty = Math.floor(gy / TILE_CELLS);
    const e = this.world.tiles.get(tileId(tx, ty));
    if (!e) return this.overAt(gx, gy) ? 1 : 0; const g = this.grids.get(e.tile.id); if (!g || !g.done) return 0;          // (beside the last built tile its walls reach out all the same)
    return g.blk[(gy - ty * TILE_CELLS) * TILE_CELLS + (gx - tx * TILE_CELLS)] || (this.overAt(gx, gy) || this.rooms().has(cellKey(gx, gy)) ? 1 : 0);
  }
  // the cells under the rooms of the story (scene_places.js plans: they come and go after a tile's grid is made, and were not
  // in it: a way led through their walls).  Closed as a whole; the way out by the door is felt (ways_tile.js)
  rooms() {
    const w = this.world; if (this.roomsAt === w.roomsAt && this.roomCells) return this.roomCells; this.roomsAt = w.roomsAt; const out = (this.roomCells = new Set());
    for (const r of w.rooms || []) {
      if (!r.tile) continue; const c = Math.cos(r.rot), s = Math.sin(r.rot), n = Math.ceil(r.hw / CELL * 2), m = Math.ceil(r.hd / CELL * 2);
      for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const x = r.hw * i / n, z = r.hd * j / m; out.add(cellKey(Math.floor((r.x * 1000 + x * c + z * s) / CELL), Math.floor((r.y * 1000 + x * s - z * c) / CELL))); }
    }
    return out;
  }
  // is the grid under this cell made?
  knows(gx, gy) { const e = this.world.tiles.get(tileId(Math.floor(gx / TILE_CELLS), Math.floor(gy / TILE_CELLS))), g = e && this.grids.get(e.tile.id); return !!(g && g.done); }
  overAt(gx, gy) { const k = cellKey(gx, gy); for (const g of this.grids.values()) if (g.done && g.over.size && g.over.has(k)) return true; return false; }
  blockedKm(x, y) { return this.blockedGlobal(Math.floor(x * 1000 / CELL), Math.floor(y * 1000 / CELL)); }

  // A generator: plans from km point a to km point b; yields while working, returns [{x, y}, ...] in km (or null)
  *plan(a, b) {
    // a window round the two ends first (quick); when the way round is wider than that, the whole 1.5 km square
    const fails = this.stats.fails;
    let r = yield* this.search(a, b, false);
    if (!r) { r = yield* this.search(a, b, true); this.stats.fails = fails + (r ? 0 : 1); }
    return r;
  }
  *search(a, b, wide) {
    const t0 = performance.now(); let spent = 0, mark = t0;
    const pause = () => { spent += performance.now() - mark; };
    const resume = () => { mark = performance.now(); };
    // the window: the box round both ends with 100 m to spare, at most 1.5 km a side; a farther target is reached
    // through the point on the straight line at the window's edge (the rest of the way drawn straight)
    let tx = b.x, ty = b.y; const far = Math.hypot(b.x - a.x, b.y - a.y);
    const reach = (MAX_SIDE * CELL - 220) / 1000;
    if (far > reach) { tx = a.x + (b.x - a.x) * reach / far; ty = a.y + (b.y - a.y) * reach / far; }
    const ax = Math.floor(a.x * 1000 / CELL), ay = Math.floor(a.y * 1000 / CELL), bx = Math.floor(tx * 1000 / CELL), by = Math.floor(ty * 1000 / CELL);
    const pad = Math.round(Math.max(120, far * 1000 * 0.35) / CELL);
    const side = wide === 'far' ? FAR_SIDE : MAX_SIDE, W = wide ? side : Math.min(MAX_SIDE, Math.abs(ax - bx) + 2 * pad + 1), H = wide ? side : Math.min(MAX_SIDE, Math.abs(ay - by) + 2 * pad + 1);
    const x0 = Math.round((ax + bx) / 2 - W / 2), y0 = Math.round((ay + by) / 2 - H / 2);
    // the grids of the tiles under the window, made first (sliced)
    for (let gy = Math.floor(y0 / TILE_CELLS); gy <= Math.floor((y0 + H) / TILE_CELLS); gy++) for (let gx = Math.floor(x0 / TILE_CELLS); gx <= Math.floor((x0 + W) / TILE_CELLS); gx++) {
      const e = this.world.tiles.get(tileId(gx, gy)); if (!e) continue;
      const g = this.grid(e);
      while (this.make(g, e)) { this.making = e.tile.id; pause(); yield; resume(); } this.making = null;      // (somebody else's plan may finish it between two slices)
    }
    // the window's own copy of the blocked cells
    const n = W * H;
    if (!this.blk || this.blk.length < n) { this.blk = new Uint8Array(n); this.gs = new Float32Array(n); this.from = new Int32Array(n); this.seen = new Uint8Array(n); }
    const blk = this.blk, gs = this.gs, from = this.from, seen = this.seen;
    blk.fill(0, 0, n);
    for (let ty = Math.floor(y0 / TILE_CELLS); ty <= Math.floor((y0 + H - 1) / TILE_CELLS); ty++) for (let tx = Math.floor(x0 / TILE_CELLS); tx <= Math.floor((x0 + W - 1) / TILE_CELLS); tx++) {
      const e = this.world.tiles.get(tileId(tx, ty)); const g = e && this.grids.get(e.tile.id); if (!g || !g.done) continue;
      const ix0 = Math.max(x0, tx * TILE_CELLS), ix1 = Math.min(x0 + W, (tx + 1) * TILE_CELLS), iy0 = Math.max(y0, ty * TILE_CELLS), iy1 = Math.min(y0 + H, (ty + 1) * TILE_CELLS);
      for (let y = iy0; y < iy1; y++) { const src = (y - ty * TILE_CELLS) * TILE_CELLS - tx * TILE_CELLS; blk.set(g.blk.subarray(src + ix0, src + ix1), (y - y0) * W + (ix0 - x0)); }
    }
    for (const L of [this.rooms(), ...[...this.grids.values()].filter((g) => g.done).map((g) => g.over)]) for (const k of L) { const [x, y] = cellOf(k); if (x >= x0 && y >= y0 && x < x0 + W && y < y0 + H) blk[(y - y0) * W + (x - x0)] = 1; }
    seen.fill(0, 0, n);
    // start and goal on free cells (the nearest free one round a blocked end).  Not one behind a rope fence or a wall: a rider who had just
    // come round its end stood in a closed cell, the nearest free one lay on the other side, and the gold line led him back into
    // the fence (chapter 1, the bows to the field: the horse stood there for good)
    const ropes = this.ropes(x0, y0, W, H);
    const free = (cx, cy, at) => {
      const X = at.x * 1000, Y = at.y * 1000; let first = -1, last = 12;
      for (let r = 0; r < last; r++) {
        let best = -1, least = Infinity;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= W || y >= H || blk[y * W + x]) continue;
          if (first < 0) { first = y * W + x; if (!r) return first; last = Math.min(12, r + 5); }
          const u = (x0 + x + 0.5) * CELL, v = (y0 + y + 0.5) * CELL, d = Math.hypot(u - X, v - Y);
          if (d < least && !ropes.some((q) => crosses(X, Y, u, v, q)) && !this.walled(X, Y, u, v)) { least = d; best = y * W + x; }
        }
        if (best >= 0) return best;
      }
      return first;
    };
    const s = free(ax - x0, ay - y0, a), goal = free(bx - x0, by - y0, { x: tx, y: ty });
    if (s < 0 || goal < 0) { this.stats.fails++; return null; }
    const gxg = goal % W, gyg = (goal / W) | 0;
    const hx = (c) => { const dx = Math.abs((c % W) - gxg), dy = Math.abs(((c / W) | 0) - gyg); return (dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy)) * 1.25; };
    const heap = this.heap; heap.clear();
    gs[s] = 0; from[s] = -1; seen[s] = 1; heap.push(s, hx(s));
    const near = (x, y) => {   // a cell beside a wall costs more: the route keeps a cell off the walls where it can
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = x + dx, v = y + dy; if (u >= 0 && v >= 0 && u < W && v < H && blk[v * W + u]) return 1.5; }
      return 0;
    };
    let found = false, count = 0;
    while (heap.n) {
      const c = heap.pop(); if (seen[c] === 2) continue; seen[c] = 2;
      if (c === goal) { found = true; break; }
      const cx = c % W, cy = (c / W) | 0;
      for (let k = 0; k < 8; k++) {
        const dx = DX[k], dy = DY[k], x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const q = y * W + x; if (blk[q] || seen[q] === 2) continue;
        if (dx && dy && (blk[cy * W + x] || blk[y * W + cx])) continue;    // no cutting a corner
        const g = gs[c] + (dx && dy ? Math.SQRT2 : 1) * (1 + near(x, y));
        if (seen[q] === 1 && gs[q] <= g) continue;
        seen[q] = 1; gs[q] = g; from[q] = c; heap.push(q, g + hx(q));
      }
      if ((++count & 255) === 0) { if (count > (wide === 'far' ? FAR_EXPAND : wide ? MAX_EXPAND : MAX_EXPAND / 3)) break; pause(); yield; resume(); }
    }
    this.stats.expanded = count;
    if (!found) { this.stats.fails++; this.stats.lastMs = spent + performance.now() - mark; return null; }
    const cells = []; for (let c = goal; c >= 0; c = from[c]) cells.push(c); cells.reverse();
    // string pulling: straight runs where the line keeps a cell clear of every wall (else the grid steps)
    const out = [cells[0]];
    let i = 0;
    while (i < cells.length - 1) {
      let j = i + 1;
      for (let k = Math.min(cells.length - 1, i + 160); k > j; k -= Math.max(1, (k - j) >> 2)) { if (this.clear(cells[i], cells[k], W, H)) { j = k; break; } }
      // a finer look just past the coarse step
      while (j + 1 < cells.length && this.clear(cells[i], cells[j + 1], W, H)) { j++; if (performance.now() - mark > SLICE_MS) { pause(); yield; resume(); } }
      out.push(cells[j]); i = j; if (performance.now() - mark > SLICE_MS) { pause(); yield; resume(); }
    }
    const pts = out.map((c) => ({ x: (x0 + (c % W) + 0.5) * CELL / 1000, y: (y0 + ((c / W) | 0) + 0.5) * CELL / 1000 }));
    pts[0] = { x: a.x, y: a.y };
    if (tx !== b.x || ty !== b.y) pts.push({ x: b.x, y: b.y });
    else if (!blk[(by - y0) * W + (bx - x0)]) pts[pts.length - 1] = { x: b.x, y: b.y };
    this.stats.plans++; this.stats.lastMs = spent + performance.now() - mark;
    return this.byDoors(pts);
  }
  // does a wall of the tile stand between two places (metres of the world), at the height of a man's chest?
  walled(X, Y, u, v) {
    const w = this.world, e = w.tiles.get(tileId(Math.floor(X / 1000), Math.floor(Y / 1000))), T = e && e.collider && e.collider.geometry.boundsTree; if (!T || !w.heightAt || !w.toLocal) return false;
    const g = w.heightAt(w.toLocal(X / 1000, Y / 1000), false); if (g === null || g === undefined) return false; const L = Math.hypot(u - X, v - Y); if (L < 0.01) return false;
    RAY.origin.set(X - e.tile.x * 1000, g + 1.2 - (e.group ? e.group.position.y : 0), -(Y - e.tile.y * 1000)); RAY.direction.set((u - X) / L, 0, -(v - Y) / L);
    const h = T.raycastFirst(RAY, THREE.DoubleSide); return !!h && h.distance < L;
  }
  // the rope fences in a window of cells: [x0, y0, x1, y1] in metres of the world
  ropes(x0, y0, W, H) {
    const out = [], in0 = (x, y) => x > x0 * CELL && y > y0 * CELL && x < (x0 + W) * CELL && y < (y0 + H) * CELL;
    for (const e of this.world.tiles.values()) for (const run of (e.place && e.place.dressFences) || []) for (let i = 0; i + 1 < run.length; i++) {
      const q = [e.tile.x * 1000 + run[i][0], e.tile.y * 1000 + run[i][1], e.tile.x * 1000 + run[i + 1][0], e.tile.y * 1000 + run[i + 1][1]]; if (in0(q[0], q[1]) || in0(q[2], q[3])) out.push(q);
    }
    return out;
  }
  // through a doorway along its middle: the cells beside it have their middles at its posts
  byDoors(pts) {
    for (const g of this.grids.values()) if (g.done) for (const d of (g.entry.place && g.entry.place.doors) || []) {
      const X = g.entry.tile.x * 1000 + d.x, Y = g.entry.tile.y * 1000 + d.y, at = (p) => { const u = p.x * 1000 - X, v = p.y * 1000 - Y; return { a: u * d.dx + v * d.dy, off: Math.abs(u * d.dy - v * d.dx) }; };
      const put = (a) => ({ x: (X + d.dx * a) / 1000, y: (Y + d.dy * a) / 1000 }), In = DOOR_IN - 1;
      for (let i = 0; i + 1 < pts.length; i++) {
        // the leg that goes through the wall there
        const p = at(pts[i]), q = at(pts[i + 1]); if (p.a === q.a || (p.a > 0) === (q.a > 0)) continue; const f = p.a / (p.a - q.a); if (p.off + (q.off - p.off) * f > CELL + 0.1) continue;
        const s = p.a < 0 ? -1 : 1; let from = i, to = i + 1; while (from > 0 && Math.abs(at(pts[from]).a) < In) from--; while (to < pts.length - 1 && Math.abs(at(pts[to]).a) < In) to++;
        const A = Math.abs(at(pts[from]).a) < In ? [] : [put(s * In)], B = Math.abs(at(pts[to]).a) < In ? [] : [put(-s * In)]; pts.splice(from + 1, to - from - 1, ...A, put(0), ...B); break;
      }
    }
    return pts;
  }
  // the line between two cell centres passes no blocked cell nor one beside it
  clear(c0, c1, W, H) {
    const x0 = c0 % W, y0 = (c0 / W) | 0, x1 = c1 % W, y1 = (c1 / W) | 0;
    const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) || 1;
    const blk = this.blk;
    for (let k = 0; k <= steps; k++) {
      const fx = x0 + (x1 - x0) * k / steps + 0.5, fy = y0 + (y1 - y0) * k / steps + 0.5;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = ix + dx, v = iy + dy; if (u < 0 || v < 0 || u >= W || v >= H || blk[v * W + u]) return false; }
    }
    return true;
  }
}
const RAY = new THREE.Ray();
// does the line from (x, y) to (u, v) cross the fence q?
const turn3 = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
const crosses = (x, y, u, v, q) => turn3(x, y, u, v, q[0], q[1]) * turn3(x, y, u, v, q[2], q[3]) <= 0 && turn3(q[0], q[1], q[2], q[3], x, y) * turn3(q[0], q[1], q[2], q[3], u, v) <= 0;
const tileId = (x, y) => `t_${String(x).padStart(2, '0')}_${String(y).padStart(2, '0')}`;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
