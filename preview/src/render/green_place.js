// Where the plants of the open land stand, and which (green.js draws them).  Plain numbers in typed arrays, made cell
// by cell from a seed of the cell's place: the same place always has the same plants.
//
// What is asked of the land (src/land, only read): its kinds, wetness, sand, fields and places (fn.sample, on a grid of
// 8 m kept while he is near), its ground as it is drawn (the chunks' own grids: height, slope and colour), its trees
// (trunks, and shade), its roads, houses, pens, and the places missions use.  On a built tile the 1 m map of its own
// plants (groundlife.js) says where the ground is open; there ours only fringe the edge to the land.
import { vnoise, smooth, clamp, hash2, fbm } from '../land/noise.js';
import { gridHeight } from '../land/build.js';
import { WATER_Y } from '../land/spec.js';
import { coastAt } from '../land/sea.js';
import { landPlot } from '../land/plots.js';
import { sitesNear } from '../land/sites.js';
import { wear } from './wear.js';

export const F_IN = 0.68;              // a plant begins to sink at this part of its distance
const SPREAD = 0.24, POW = 0.86;       // a quarter of the grass goes on to the full reach, the rest ends sooner
const FRINGE = 75;                     // m of a built tile's edge where ours thin out
const NB = 48, NB2 = NB * NB, FN = 13; // the grid of what the land says (8 m, rolls with him) and its numbers:
const FARM = 0, FOREST = 1, TOWN = 2, WET = 3, SAND = 4, DUNE = 5, ROCK = 6, LUSH = 7, STILL = 8, GULLY = 9, ROAD = 10, N15 = 11, N90 = 12;          // (and two slow noises: patches of 15 m, pastures of 90 m)
const G_ = 0, F_ = 1, L_ = 2, S_ = 3, B_ = 4;  // the five draws: grass, flowers, single leaves, stones (the town's meshes, groundlife.js), and the big ones: reeds, or turned round a bush

const hash = (i, j, k) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
let seed = 1;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;

class Layer {
  // caps: how many of each draw a cell can hold
  constructor(size, R, caps) {
    this.size = size; this.R = R; this.caps = caps; const c = caps[0] + caps[1] + caps[2] + caps[3] + caps[4];
    this.M = R ? Math.ceil((2 * R) / size) + 3 : 0; this.cells = [];
    const T = this.M * this.M, M = new Float32Array(T * c * 16), C = new Float32Array(T * c * 3), F = new Float32Array(T * c), off = [0, caps[0], caps[0] + caps[1], caps[0] + caps[1] + caps[2], c - caps[4]];
    // a cell: a matrix, a colour and how far it is seen for each plant, of each draw the ones seen farthest first
    for (let k = 0; k < T; k++) this.cells.push({ i: 2 ** 30, j: 0, ok: false, n: [0, 0, 0, 0, 0], off, M: M.subarray(k * c * 16, (k + 1) * c * 16), C: C.subarray(k * c * 3, (k + 1) * c * 3), F: F.subarray(k * c, (k + 1) * c), ox: 0, oz: 0, total: 0, y: 0, up: 0, born: -1, src: null });
    // the cells round him, the nearest first
    const r = Math.ceil(R / size) + 1, o = []; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(Math.max(0, Math.abs(i) - 1), Math.max(0, Math.abs(j) - 1)) * size; if (R && d <= R) o.push([i, j, Math.hypot(i, j)]); }
    o.sort((a, b) => a[2] - b[2]); this.ring = new Int16Array(o.length * 2); o.forEach((q, k) => { this.ring[k * 2] = q[0]; this.ring[k * 2 + 1] = q[1]; });
    this.at = 0; this.ci = NaN; this.cj = NaN;
  }
  cell(i, j) { return this.cells[mod(j, this.M) * this.M + mod(i, this.M)]; }
}

export class GreenPlace {
  constructor(world) {
    this.world = world; this.land = world.land; this.fn = this.land.fn; this.layers = [];
    this.gi = new Int32Array(NB2).fill(2 ** 30); this.gj = new Int32Array(NB2); this.gv = new Float32Array(NB2 * FN); this.look = {}; this.e = new Float32Array(FN); this.vary = new Uint8Array(FN); this.varyN = 0; this.sq = new Int32Array(4);
    this.now = () => performance.now(); this.bare = 1e9; this.askTile = false; this.logs = new Float64Array(96); this.logN = 0; this.sig = ''; this.againT = 0; this.index = new WeakMap(); this.g = { h: 0, sx: 0, sz: 0, r: 0, g: 0, b: 0 };
    this.tr = new Float32Array(3 * 96); this.trN = 0; this.legs = new Float64Array(5 * 128); this.legN = 0; this.sp = new Float32Array(3 * 24); this.spN = 0; this.places = []; this.box = new Float64Array(6 * 64); this.boxN = 0;
  }
  setLevel(L) {
    this.L = L;
this.layers = [new Layer(8, L.r, [Math.ceil(L.n * 0.8), Math.ceil(L.n * 0.12), L.flat, L.stone, Math.ceil(L.n * 0.45)]), new Layer(25, L.big, [Math.ceil(L.m * 0.5), 0, 0, Math.ceil(L.m * 0.6), L.m])];
    this.sig = '';
  }
  // the small cells within r m of him that wait for their ground
  holes(r) { const Y = this.layers[0]; let n = 0; for (const c of Y.cells) if (Math.hypot(c.i - Y.ci, c.j - Y.cj) * Y.size < r && !c.ok) n++; return n; }
  // cells still to come round him
  left() { let n = 0; if (this.layers.some((Y) => Y.R && Number.isNaN(Y.ci))) return -1; for (const Y of this.layers) for (let k = 0; k < Y.ring.length; k += 2) { const i = Y.ci + Y.ring[k], j = Y.cj + Y.ring[k + 1], c = Y.cell(i, j); if (c.i !== i || c.j !== j || !c.seen) n++; } return n; }

  // fills missing cells round x, z (absolute metres, x east, z south), the nearest first, for at most `ms`; how many
  fill(x, z, t, ms) {
    const T = this.land.terrain, sig = `${T.stats.built},${this.land.tileKeys}`, t0 = this.now(); let made = 0;
    // the ground was made again somewhere, or a tile came or went: every cell is looked at once more
    if (sig !== this.sig || this.fn.tiles !== this.keys) { if (this.fn.tiles !== this.keys) { this.keys = this.fn.tiles;          // (a new list each time: also when a tile's colours come in after it)
      this.gi.fill(2 ** 30); this.changed = true; } this.sig = sig; for (const Y of this.layers) Y.at = 0; }
    if (this.changed) { this.changed = false; for (const Y of this.layers) for (const c of Y.cells) c.src = undefined; }
    if (t > this.againT) { this.againT = t + 1; for (const Y of this.layers) if (Y.holes) { Y.holes = false; Y.at = 0; } }
    for (const Y of this.layers) {
      if (!Y.R) continue;
      const ci = Math.floor(x / Y.size), cj = Math.floor(z / Y.size); if (ci !== Y.ci || cj !== Y.cj) { Y.ci = ci; Y.cj = cj; Y.at = 0; }
      while (Y.at < Y.ring.length) {
        const i = ci + Y.ring[Y.at], j = cj + Y.ring[Y.at + 1], c = Y.cell(i, j), g = this.ground(i * Y.size + 1, j * Y.size + 1);
        if (c.i === i && c.j === j && c.seen && c.src === g) { Y.at += 2; continue; }
        if (this.now() - t0 > ms) { if (Y === this.layers[0]) this.bare = Math.hypot((i + 0.5) * Y.size - x, (j + 0.5) * Y.size - z); return made; }
        const same = c.i === i && c.j === j && c.seen;
        if (!g) { if (!same || this.world.tileAt((i + 0.5) * Y.size / 1000, -(j + 0.5) * Y.size / 1000)) { c.i = i; c.j = j; c.ok = false; c.seen = false; c.total = 0; } Y.holes = true; Y.at += 2; continue; }
        c.i = i; c.j = j; c.src = g; c.seen = true; c.ok = true; this.cell(Y, c, g); made++;
        // one that comes late, inside the reach, grows out of the ground
        const d = Math.hypot((i + 0.5) * Y.size - x, (j + 0.5) * Y.size - z); if (!same) c.born = d < Y.R * 0.8 ? t : -1;
        Y.at += 2;
      }
      this.bare = 1e9;
    }
    this.bare = 1e9; return made;
  }

  // ------------------------------------------------------------ what the land says
  // the ground under a point: a chunk's data, a built tile's own map, or null (not in yet)
  ground(x, z) {
    const xk = Math.floor(x / 1000), yk = Math.floor(-z / 1000), key = xk * 4096 + yk;
    if (this.lastKey === key && this.lastSig === this.sig) return this.lastG;
    const e = this.world.tileAt(xk + 0.5, yk + 0.5); let g = null;
    if (e) { g = e.groundLife || null; if (!g) this.askTile = true; } else { const c = this.land.terrain.chunks.get(xk + ',' + yk); g = c && c.data && (c.treeList || !c.trees) ? c.data : null; }
    if (g) { this.lastKey = key; this.lastSig = this.sig; this.lastG = g; } return g;
  }
  // the numbers of the 8 m grid at a corner (kept)
  corner(i, j) {
    const s = mod(j, NB) * NB + mod(i, NB), o = s * FN; if (this.gi[s] === i && this.gj[s] === j) return o;
    this.gi[s] = i; this.gj[s] = j; const v = this.gv, q = this.fn.sample(i * 0.008, -j * 0.008, this.look), flow = Math.max(q.sand, q.wet);
    // (no field is painted under a forest: land/build.js, `fo`)
    const fo = q.farm > 0 && q.forest > 0 ? q.forest * Math.max(smooth(0.35, 0.6, fbm(i * 0.0176, -j * 0.0176, 2, 61)), smooth(0.7, 0.85, q.forest) * 0.9) * (1 - q.road) : 0;
    v[o + FARM] = q.farm * (1 - fo); v[o + FOREST] = q.forest; v[o + TOWN] = Math.max(q.town, q.street); v[o + WET] = q.wet; v[o + SAND] = q.sand; v[o + DUNE] = Math.min(1, q.dune); v[o + ROCK] = q.rock;
    // how green the country is, from its colour: the terai and the sal forest most, the desert least
    v[o + LUSH] = smooth(0.78, 1.16, q.g * (q.gg ?? 0.995) * 0.965 / Math.max(0.01, q.r * (q.gr ?? 0.96))); v[o + STILL] = q.h < WATER_Y && flow < 0.03 ? 1 : 0; v[o + GULLY] = q.gully; v[o + ROAD] = q.road; v[o + N15] = vnoise(i * (8 / 15), j * (8 / 15), 201); v[o + N90] = vnoise(i * (8 / 90), j * (8 / 90), 203); return o;
  }
  // all of them at a point, between the four corners, into this.e
  env(x, z) {
    const fx = x / 8, fz = z / 8, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, w = fz - j, a = this.corner(i, j), b = this.corner(i + 1, j), c = this.corner(i, j + 1), d = this.corner(i + 1, j + 1), v = this.gv, e = this.e;
    const p = (1 - u) * (1 - w), q = u * (1 - w), r = (1 - u) * w, s = u * w; for (let k = 0; k < FN; k++) e[k] = v[a + k] * p + v[b + k] * q + v[c + k] * r + v[d + k] * s; return e;
  }
  // the same inside one square of the grid (an 8 m cell): what is the same at its four corners is set once
  square(i, j) {
    const a = this.corner(i, j), b = this.corner(i + 1, j), c = this.corner(i, j + 1), d = this.corner(i + 1, j + 1), v = this.gv, e = this.e, V = this.vary; this.varyN = 0;
    for (let k = 0; k < FN; k++) { const q = v[a + k]; e[k] = q; if (v[b + k] !== q || v[c + k] !== q || v[d + k] !== q) { const o = this.varyN++; V[o] = k; } } this.sq[0] = a; this.sq[1] = b; this.sq[2] = c; this.sq[3] = d;
  }
  in8(u, w) {
    const v = this.gv, e = this.e, V = this.vary, a = this.sq[0], b = this.sq[1], c = this.sq[2], d = this.sq[3], p = (1 - u) * (1 - w), q = u * (1 - w), r = (1 - u) * w, s = u * w;
    for (let n = 0; n < this.varyN; n++) { const k = V[n]; e[k] = v[a + k] * p + v[b + k] * q + v[c + k] * r + v[d + k] * s; } return e;
  }
  // the drawn ground at a point: height, slope, colour (linear) into this.g; false: nothing there
  drawn(G, x, z) {
    const o = this.g;
    if (G.col) {
      const N = G.segs + 1, st = 1000 / G.segs, fx = clamp((x - G.x0 * 1000) / st, 0, G.segs - 1e-6), fy = clamp((-z - G.y0 * 1000) / st, 0, G.segs - 1e-6), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, h = G.h, k = j * N + i, a = h[k], b = h[k + 1], c = h[k + N], d = h[k + N + 1];
      if (u >= v) { o.h = a + (b - a) * u + (d - b) * v; o.sx = (b - a) / st; o.sz = -(d - b) / st; } else { o.h = a + (d - c) * u + (c - a) * v; o.sx = (d - c) / st; o.sz = -(c - a) / st; }
      const C = G.col, p = (1 - u) * (1 - v), q = u * (1 - v), r = (1 - u) * v, s = u * v, m = k * 3, n = m + N * 3;
      o.r = C[m] * p + C[m + 3] * q + C[n] * r + C[n + 3] * s; o.g = C[m + 1] * p + C[m + 4] * q + C[n + 1] * r + C[n + 4] * s; o.b = C[m + 2] * p + C[m + 5] * q + C[n + 2] * r + C[n + 5] * s;
      // (the grass that grows here has its region's colour, not that of the bare earth: land/region_look.js)
      const T = G.grass; if (T) { const t = k * 4; o.r *= T[t] / 122.4; o.g *= T[t + 1] / 126.9; o.b *= T[t + 2] / 71.4; } return true;
    }
    // a built tile: open ground only (its 1 m map)
    const lx = mod(x, 1000), ly = mod(-z, 1000), mk = G.mask[Math.min(G.N - 1, Math.floor(ly)) * G.N + Math.min(G.N - 1, Math.floor(lx))]; if (mk !== 0) return false;
    const fx = Math.min(G.n - 1.001, lx / G.step), fy = Math.min(G.n - 1.001, ly / G.step), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * G.n + i, a = G.H[k], b = G.H[k + 1], c = G.H[k + G.n], d = G.H[k + G.n + 1];
    o.h = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v; if (!(o.h === o.h)) return false; o.sx = (b - a) / G.step; o.sz = -(c - a) / G.step; o.r = 0.17; o.g = 0.15; o.b = 0.08; return true;
  }
  // the trees of a square of the land by 25 m squares (made once for each list)
  treesOf(list) {
    let I = this.index.get(list); if (I) return I; const n = list.length / 6, head = new Int16Array(1600).fill(-1), next = new Int16Array(n);
    for (let k = 0; k < n; k++) { const i = Math.min(39, Math.floor(list[k * 6] / 25)), j = Math.min(39, Math.floor(-list[k * 6 + 2] / 25)), s = j * 40 + i; next[k] = head[s]; head[s] = k; }
    I = { head, next }; this.index.set(list, I); return I;
  }
  // what stands near a cell: trees (with their shade), road legs, mission places, towns and villages
  around(x0, z0, size) {
    this.trN = this.legN = this.spN = this.boxN = 0; this.places.length = 0; const x1 = x0 + size, z1 = z0 + size, P = 6;
    for (let sj = Math.floor((x0 - P) / 1000); sj <= Math.floor((x1 + P) / 1000); sj++) for (let sk = Math.floor(-(z1 + P) / 1000); sk <= Math.floor(-(z0 - P) / 1000); sk++) {
      const ch = this.land.flora.chunks.get(sj + ',' + sk), X = sj * 1000, Z = -sk * 1000;
      if (ch && !this.world.tileAt(sj + 0.5, sk + 0.5)) {
        const L = ch.list, I = this.treesOf(L), i0 = Math.max(0, Math.floor((x0 - P - X) / 25)), i1 = Math.min(39, Math.floor((x1 + P - X) / 25)), j0 = Math.max(0, Math.floor((Z - z1 - P) / 25)), j1 = Math.min(39, Math.floor((Z - z0 + P) / 25));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = I.head[j * 40 + i]; k >= 0; k = I.next[k]) { const x = X + L[k * 6], z = Z + L[k * 6 + 2]; if (x < x0 - P || x > x1 + P || z < z0 - P || z > z1 + P || this.trN >= 96) continue; const q = this.trN++ * 3; this.tr[q] = x; this.tr[q + 1] = z; this.tr[q + 2] = (L[k * 6 + 5] === 4 ? 0.8 : 1) * L[k * 6 + 3]; }
      }
    }
    // a built tile's own trees
    const e = this.world.tileAt((x0 + size / 2) / 1000, -(z0 + size / 2) / 1000);
    if (e && e.groundLife) { const X = e.tile.x * 1000, Z = -e.tile.y * 1000; for (const t of e.groundLife.trees) { const x = X + t.x, z = Z - t.y; if (x < x0 - P || x > x1 + P || z < z0 - P || z > z1 + P || this.trN >= 96) continue; const q = this.trN++ * 3; this.tr[q] = x; this.tr[q + 1] = z; this.tr[q + 2] = 1; } }
    const c = this.fn.cell((x0 + size / 2) / 1000, -(z0 + size / 2) / 1000); if (!c) return;
    for (const it of c.road) {
      const ax = it.ax * 1000, az = -it.ay * 1000, bx = it.bx * 1000, bz = -it.by * 1000, w = it.hw * 1000 + 3; if (Math.min(ax, bx) > x1 + w || Math.max(ax, bx) < x0 - w || Math.min(az, bz) > z1 + w || Math.max(az, bz) < z0 - w || this.legN >= 48) continue;
      const o = this.legN++ * 5; this.legs[o] = ax; this.legs[o + 1] = az; this.legs[o + 2] = bx - ax; this.legs[o + 3] = bz - az; this.legs[o + 4] = it.hw * 1000;
    }
    // the footpaths and cart tracks (wear.js)
    for (const W of wear.net(this.land).in(x0 - P, -z1 - P, x1 + P, -z0 + P)) { const p = W.p, w = W.w + 3; for (let k = 0; k + 3 < p.length && this.legN < 128; k += 2) { const ax = p[k], az = -p[k + 1], bx = p[k + 2], bz = -p[k + 3]; if (Math.min(ax, bx) > x1 + w || Math.max(ax, bx) < x0 - w || Math.min(az, bz) > z1 + w || Math.max(az, bz) < z0 - w) continue; const o = this.legN++ * 5; this.legs[o] = ax; this.legs[o + 1] = az; this.legs[o + 2] = bx - ax; this.legs[o + 3] = bz - az; this.legs[o + 4] = W.w; } }
    const mx = x0 + size / 2, mz = z0 + size / 2;
    for (const it of c.spot) { const x = it.ax * 1000, z = -it.ay * 1000; if (Math.abs(x - mx) < 45 && Math.abs(z - mz) < 45 && this.spN < 24) { this.sp[this.spN * 3] = x; this.sp[this.spN * 3 + 1] = z; this.sp[this.spN++ * 3 + 2] = it.trod || 0; } }
    for (const s of sitesNear(this.land.fn, mx / 1000, -mz / 1000, 0.045)) if (this.spN < 24) { this.sp[this.spN * 3] = s.at[0] * 1000; this.sp[this.spN * 3 + 1] = -s.at[1] * 1000; this.sp[this.spN++ * 3 + 2] = s.kind === 'border' ? 0 : s.R * 0.8; }          // (the roadside scenes: trodden)
    for (const it of c.sett) if (it.s) { const s = it.s, r = s.size * 500 + 115 + size; if (Math.abs(s.x * 1000 - mx) > r || Math.abs(s.y * 1000 + mz) > r || (s.kind === 'war_camp' && this.land.o.chapter && this.land.o.chapter() < 13)) continue; this.places.push(s);
      // its houses, walls and pens at this cell
      if (this.land.towns.builtSquare(s.x, s.y)) continue;          // (a built tile has the place itself: its own map says where)
      const ox = s.x * 1000, oz = -s.y * 1000, h = size * 0.71 + 2; for (const b of this.land.towns.lay(s).solids) { const w = b.ring || b.hw + b.hd; if (Math.abs(ox + b.x - mx) > w + h || Math.abs(oz - b.y - mz) > w + h || this.boxN >= 64) continue; const q = this.boxN++ * 6, B = this.box; B[q] = ox + b.x; B[q + 1] = oz - b.y; B[q + 2] = b.ring ? 0 : Math.cos(b.rot); B[q + 3] = b.ring ? 0 : Math.sin(b.rot); B[q + 4] = b.ring ? b.ring + 0.8 : b.hw + 1.1; B[q + 5] = b.ring ? -1 : b.hd + 1.1; } }
  }
  // metres from the edge of the nearest road (under 3 m looked at; 9: none)
  road(x, z) { let best = 9; for (let k = 0; k < this.legN; k++) { const o = k * 5, L = this.legs, dx = L[o + 2], dz = L[o + 3], l2 = dx * dx + dz * dz, t = l2 > 0 ? clamp(((x - L[o]) * dx + (z - L[o + 1]) * dz) / l2, 0, 1) : 0, d = Math.hypot(L[o] + dx * t - x, L[o + 1] + dz * t - z) - L[o + 4] * 1.3; if (d < best) best = d; } return best; }
  // inside a place of people: 1 trodden ground (or a wall, a house, a pen), else 0; near one: 0..1 grazed
  // more: metres kept free beside a house beyond the usual (reeds and bushes: not before a tent's mouth)
  town(x, z, more = 0) {
    for (let k = 0; k < this.boxN; k++) { const q = k * 6, B = this.box, dx = x - B[q], dy = B[q + 1] - z; if (B[q + 5] < 0) { if (dx * dx + dy * dy < (B[q + 4] + more) ** 2) return 1; } else if (Math.abs(dx * B[q + 2] + dy * B[q + 3]) < B[q + 4] + more && Math.abs(-dx * B[q + 3] + dy * B[q + 2]) < B[q + 5] + more) return 1; }
    let near = 0;
    for (const s of this.places) {
      const dx = x - s.x * 1000, dy = -z - s.y * 1000, d = Math.hypot(dx, dy);
      if (s.walled) { if (Math.max(Math.abs(dx), Math.abs(dy)) < s.wallS * 1000 + 42) return 1; } else if (d < s.size * 500 * 0.92 + 3) return 1;
      near = Math.max(near, 1 - smooth(s.size * 500, s.size * 500 + 110, d));
    }
    return near * 0.98;
  }
  // how much of ours grows at a point of a built tile: all at its edge to the land, nothing further in
  fringe(x, z) {
    const xk = Math.floor(x / 1000), yk = Math.floor(-z / 1000), lx = mod(x, 1000), ly = mod(-z, 1000); let d = 1e9; const T = this.land.towns;
    if (lx < FRINGE && !T.builtSquare(xk - 0.5, yk + 0.5)) d = Math.min(d, lx); if (1000 - lx < FRINGE && !T.builtSquare(xk + 1.5, yk + 0.5)) d = Math.min(d, 1000 - lx);
    if (ly < FRINGE && !T.builtSquare(xk + 0.5, yk - 0.5)) d = Math.min(d, ly); if (1000 - ly < FRINGE && !T.builtSquare(xk + 0.5, yk + 1.5)) d = Math.min(d, 1000 - ly);
    return 1 - smooth(0, FRINGE, d);
  }

  // ------------------------------------------------------------ a cell
  // k: which draw; h below 0: turned round (a bush); it lies on the slope (level: on water); long: its length for its width
  put(k, x, z, y, w, h, fade, level = false, long = 1) {
    const c = this.c, Y = this.Y; let i = c.n[k]; if (i >= Y.caps[k]) return; c.n[k]++; c.total++; const o0 = c.off[k], F = c.F, C = c.C, M = c.M;
    // in its place by how far it is seen
    let o = o0 + i; while (i > 0 && F[o - 1] < fade) { F[o] = F[o - 1]; for (let e = o * 3; e < o * 3 + 3; e++) C[e] = C[e - 3]; const q = o * 16; for (let e = 0; e < 16; e++) M[q + e] = M[q - 16 + e]; o--; i--; }
    const a = rnd() * 6.2832, cw = Math.cos(a) * w, sw = Math.sin(a) * w, sx = level ? 0 : this.g.sx, sz = level ? 0 : this.g.sz, q = o * 16;
    M[q] = cw; M[q + 1] = sx * cw - sz * sw; M[q + 2] = -sw; M[q + 3] = 0; M[q + 4] = 0; M[q + 5] = h; M[q + 6] = 0; M[q + 7] = 0; M[q + 8] = sw * long; M[q + 9] = (sx * sw + sz * cw) * long; M[q + 10] = cw * long; M[q + 11] = 0; M[q + 12] = x - c.ox; M[q + 13] = y; M[q + 14] = z - c.oz; M[q + 15] = 1;
    F[o] = fade; C[o * 3] = this.r; C[o * 3 + 1] = this.gg; C[o * 3 + 2] = this.b;
    this.lo = Math.min(this.lo, y); this.hi = Math.max(this.hi, y + Math.abs(h));
  }
  cell(Y, c, G) {
    this.Y = Y; this.c = c; c.n.fill(0); c.total = 0; this.lo = 1e9; this.hi = -1e9; c.ox = this.world.origin.x * 1000; c.oz = -this.world.origin.y * 1000;
    const x0 = c.i * Y.size, z0 = c.j * Y.size, D = this.land.spec.domain; this.base = hash(c.i, c.j, Y.size);
    if (x0 > D.x0 * 1000 + 300 && x0 < D.x1 * 1000 - 300 && z0 < -D.y0 * 1000 - 300 && z0 > -D.y1 * 1000 + 300) { this.around(x0, z0, Y.size); this.fallen(x0, z0, Y.size); if (Y.size === 8) this.small(x0, z0, G, Y.R); else this.large(x0, z0, G, Y.R); }
    if (c.total) { c.y = (this.lo + this.hi) / 2; c.up = (this.hi - this.lo) / 2; }
  }
  // what every plant asks first: 0 when nothing may stand here, else how freely it grows (0..1)
  open(G, x, z, more = 0) {
    if (!this.drawn(G, x, z)) return 0; const g = this.g, rd = this.road(x, z); if (rd < 0.25) return 0; this.rd = rd;
    this.graze = 0; if (this.places.length) { this.graze = this.town(x, z, more); if (this.graze === 1) return 0; }
    let k = 1; if (!G.col) { k = this.fringe(x, z); if (k <= 0.01) return 0; }
    const slope = Math.hypot(g.sx, g.sz); k *= (1 - smooth(0.42, 0.8, slope)) * (1 - smooth(2500, 3150, g.h));
    // trees: nothing in a trunk; the shade counted
    this.shade = 0; for (let i = 0; i < this.trN; i++) { const q = i * 3, d2 = (this.tr[q] - x) ** 2 + (this.tr[q + 1] - z) ** 2, s = this.tr[q + 2]; if (d2 < (0.55 * s + 0.35) ** 2) return 0; const r = 4.2 * s; if (d2 < r * r) this.shade = Math.max(this.shade, 1 - d2 / (r * r)); }
    // a place a mission uses: low things only within 28 m, few within 5 m, none where the ground is trodden (locations.json trodden_m: tufts stood on the plates of a feast)
    this.low = false; for (let i = 0; i < this.spN; i++) { const d2 = (this.sp[i * 3] - x) ** 2 + (this.sp[i * 3 + 1] - z) ** 2, t = this.sp[i * 3 + 2]; if (d2 < t * t) return 0; if (d2 < 28 * 28) { this.low = true; if (d2 < 25) k *= 0.3; } }
    return k;
  }
  // the poles and young trees that land/flora.js (fill) sets between a deep forest's own: on a seeded grid, in no list,
  // so the same grid is asked here (its cell and hashes: keep the two alike; test_green looks at the trunks)
  pole(x, z) {
    for (let k = 0; k < this.logN; k++) { const o = k * 4, L = this.logs, u = (x - L[o]) * L[o + 2] - (z - L[o + 1]) * L[o + 3], v = (x - L[o]) * L[o + 3] + (z - L[o + 1]) * L[o + 2]; if (Math.abs(u) < 4.3 && Math.abs(v) < 0.62) return true; }
    const c = this.land.flora.phone ? 6.5 : 5, y = -z, i = Math.floor(x / c), j = Math.floor(y / c); if (hash2(i, j, 84) < 0.3) return false;
    return ((i + 0.15 + hash2(i, j, 81) * 0.7) * c - x) ** 2 + ((j + 0.15 + hash2(i, j, 82) * 0.7) * c - y) ** 2 < 0.25;
  }
  // the fallen trunks of that grid (3 to 8 m long) that reach into a cell
  fallen(x0, z0, size) {
    this.logN = 0; const c = this.land.flora.phone ? 6.5 : 5;
    for (let j = Math.floor((-z0 - size - 4.5) / c); j <= Math.floor((-z0 + 4.5) / c); j++) for (let i = Math.floor((x0 - 4.5) / c); i <= Math.floor((x0 + size + 4.5) / c); i++) {
      if (hash2(i, j, 83) <= 0.97 || this.logN >= 24) continue; const o = this.logN++ * 4, a = hash2(i, j, 87) * 6.283, L = this.logs;
      L[o] = (i + 0.15 + hash2(i, j, 81) * 0.7) * c; L[o + 1] = -(j + 0.15 + hash2(i, j, 82) * 0.7) * c; L[o + 2] = Math.cos(a); L[o + 3] = Math.sin(a);
    }
  }
  bundAt(e, n) { return landPlot(e, n).edge; }
  // on a field nothing grows but on the bunds between the plots (crops stand from 0.45 on: land/cover.js)
  field(x, z, e, w) { const farm = smooth(0.3, 0.45, e[FARM]); if (farm <= 0) return 1; const d = landPlot(x, -z).edge; this.bund = d < w; return d < w ? 1 : d < 2.4 && farm > 0.4 ? 0 : 1 - farm; }

  // the small things: grass, weeds, flowers, reeds; leaves and lotus; pebbles.  Tried n times, the ones that are seen farthest first
  small(x0, z0, G, R) {
    this.square(x0 / 8, z0 / 8);
    const L = this.L, N = L.n, beach = coastAt((x0 + 4) / 1000, -(z0 + 4) / 1000) > -62;          // (by the salt sea no reeds and no kasa: a few dry tufts)
    for (let q = 0; q < N; q++) {
      seed = this.base + Math.imul(q, 0x9e3779b1); const u = (q + 0.5) / N, x = x0 + rnd() * 8, z = z0 + rnd() * 8, r0 = rnd(), r1 = rnd(), r2 = rnd(), r3 = rnd(), fade = R * Math.min(1, Math.pow(SPREAD / u, POW));
      const free = this.open(G, x, z); if (!free) continue; const g = this.g, e = this.in8((x - x0) / 8, (z - z0) / 8); this.bund = false; if (e[FOREST] > 0.5 && this.pole(x, z)) continue;
      const f = this.field(x, z, e, 0.85); if (!f || r0 > f) continue;
      const n1 = e[N15], n2 = vnoise(x / 4.3, z / 4.3, 202), big = e[N90], patch = n1 * 0.62 + n2 * 0.38;
      const dune = e[DUNE], wood = smooth(0.3, 0.7, e[FOREST]), sand = e[SAND], wet = e[WET] * (1 - sand), up = g.h - WATER_Y;
      const lush = clamp(e[LUSH] + wet * 0.7 - dune * 0.5 - e[GULLY] * 0.3, 0, 1);
      // ------------ the water's edge
      if (beach && (up < 1.1 || r2 > 0.5)) continue;
      if (up < 0.75) {
        if (up < -0.45) continue; const stand = vnoise(x / 24, z / 24, 211) * 0.7 + n2 * 0.3; if (this.low || stand < (up < 0.1 ? 0.46 : 0.38) || r0 > 0.85 * free) continue;
        if (up < 0.12 || r1 < 0.5) this.tint(0.21 + 0.05 * r2, 0.29 + 0.05 * r3, 0.1, 0.1), this.put(B_, x, z, g.h - 0.05, 0.6 + 0.4 * r1, 1.0 + 0.9 * stand * (0.5 + r2), fade);
        else this.tint(0.3 + 0.06 * r2, 0.36 + 0.05 * r3, 0.14, 0.12), this.put(G_, x, z, g.h - 0.04, 0.4 + 0.3 * r1, 0.3 + 0.35 * r2, fade);
        continue;
      }
      // how thick: in patches, thin on sand, dunes and under the trees
      const grazed = Math.max(smooth(0.52, 0.64, big), this.graze * 0.9) * (1 - dune);
      let dens = 0.16 + 1.25 * smooth(0.26, 0.66, patch); dens = dens * (0.72 + 0.4 * lush) + grazed * 0.25;
      if (dune > 0.02) dens = dens + (0.62 * smooth(0.5, 0.74, patch) + 0.02 - dens) * smooth(0.1, 0.8, dune);
      dens *= (1 - 0.86 * sand) * (1 - 0.35 * wood) * (1 - 0.45 * this.shade) * (1 - 0.4 * e[ROCK]) * (this.bund ? 1.5 : 1) * free * (0.3 + 0.7 * smooth(0.25, 1.1, this.rd)); if (wood > 0.1) dens = Math.max(dens, (0.42 + 0.5 * smooth(0.3, 0.55, patch)) * wood * free * smooth(0.25, 0.9, this.rd)); if (this.rd < 4.5 && dune < 0.3) dens += 0.35 * smooth(0.3, 0.9, this.rd) * (1 - smooth(2.2, 4.5, this.rd)) * free; if (r0 > dens) continue;
      const y = g.h - 0.03, s = 0.75 + 0.5 * r3, low = this.low, verge = smooth(0.3, 0.9, this.rd) * (1 - smooth(2.2, 4.5, this.rd));
      if (sand > 0.35 && dune < 0.3) {          // the bank: kasa and munja in stands, else a few dry tufts
        if (!low && !beach && patch > 0.52 && r1 < 0.6) this.tint(0.42, 0.45, 0.28, 0.05), this.put(B_, x, z, y, 0.7 * s, 1.15 + 0.75 * r2, fade); else this.tint(0.42, 0.38, 0.2, 0.15), this.put(G_, x, z, y, 0.42 * s, 0.24 + 0.2 * r2, fade);
      } else if (dune > 0.4) {                    // the desert: tussocks of sewan
        this.tint(0.46 + 0.1 * r2, 0.36 + 0.07 * r2, 0.17, 0.2); this.put(G_, x, z, y, (0.6 + 0.45 * r3) * (r1 < 0.7 ? 1 : 0.6), r1 < 0.7 ? 0.32 + 0.26 * r2 : 0.2, fade);
      } else if (wood > 0.45 && (this.shade > 0.1 || r1 < wood * 0.55)) {          // the forest's floor: low leafy things and thin grass
        if (r2 < 0.2 + 0.12 * smooth(0.45, 0.65, n2)) this.tint(0.24 + 0.14 * r3, 0.33 + 0.08 * r3, 0.1 + 0.03 * r1, 0.3), this.put(B_, x, z, y, 0.95 * s, -(0.4 + 0.35 * r1) * s, fade * 0.8);
        else if (r2 < 0.55) this.tint(0.18 + 0.05 * r3, 0.26 + 0.05 * r3, 0.07, 0.2), this.put(G_, x, z, y, 0.85 * s, 0.38 * s, fade);
        else this.tint(0.27 + 0.1 * r3, 0.29 + 0.05 * r3, 0.1, 0.25), this.put(G_, x, z, y, 0.66 * s, (0.4 + 0.3 * n2) * s, fade);
      } else if (r1 < grazed) {                  // cropped short by the herds, with a few flowers they leave
        if (r2 > (n2 > 0.58 ? 0.86 : 0.985)) this.tint(1, 1, 1, 0), this.put(F_, x, z, y, 0.36 * s, 0.3 * s, fade);
        // what they leave standing: a coarse tuft here and there, in loose groups
        else if (!low && r3 > 0.93 - 0.28 * smooth(0.45, 0.68, n2)) this.grass(lush * 0.8, r2, 0.2), this.put(G_, x, z, y, 0.72 * s, (0.5 + 0.3 * r2) * s, fade);
        else this.grass(lush + 0.18, r2, 0.5), this.put(G_, x, z, y, 0.54 * s, (0.19 + 0.15 * r3) * (0.8 + 0.6 * patch), fade);
      } else {
        const tall = Math.max(smooth(0.44, 0.64, patch) * (1 - smooth(0.46, 0.6, big)), 0.75 * verge, this.bund ? 0.6 : 0), t = r2 * 0.6 + n2 * 0.4;
        if (!low && r3 < tall * 0.7) {
          if (lush > 0.55 && r1 > 0.2) this.grass(lush, r2, 0.15), this.put(G_, x, z, y, 0.66 * s, (0.65 + 0.65 * tall * lush) * (0.75 + 0.5 * r2), fade);
          else this.tint(0.47 + 0.08 * r2, 0.38 + 0.06 * r2, 0.18, 0.18), this.put(G_, x, z, y, 0.6 * s, (0.65 + 0.35 * tall) * (0.8 + 0.4 * r1), fade);
        } else if (r1 > (verge > 0.3 ? 0.88 : n2 > 0.56 ? 0.925 : 0.985) && lush > 0.25) this.tint(1, 1, 1, 0), this.put(F_, x, z, y, 0.42 * s, 0.42 * s, fade);
        else if (r1 > 0.9) this.grass(lush + 0.25, r2, 0.2), this.put(G_, x, z, y, 0.55 * s, 0.22 * s, fade);
        else if (t > 0.18 + lush * 0.75) this.grass(lush - 0.25, r2, 0.22), this.put(G_, x, z, y, 0.6 * s, (0.26 + 0.2 * patch) * (0.8 + 0.5 * r3), fade);
        else this.grass(lush, r2, 0.22), this.put(G_, x, z, y, 0.5 * s, (0.25 + 0.22 * patch) * (0.8 + 0.5 * r3), fade);
      }
    }
    // lying flat: leaves under the trees, lotus where water stands still
    for (let q = 0; q < L.flat; q++) {
      seed = this.base + Math.imul(q + 5000, 0x9e3779b1); const u = (q + 0.5) / L.flat, x = x0 + rnd() * 8, z = z0 + rnd() * 8, r0 = rnd(), r1 = rnd(), r2 = rnd(), fade = R * 0.5 * Math.min(1, Math.pow(0.3 / u, 0.8)), e = this.in8((x - x0) / 8, (z - z0) / 8), g = this.g; if (e[FOREST] > 0.5 && this.pole(x, z)) continue;
      // (also in the moat of a town, where nothing else of ours grows)
      if (e[STILL] > 0.6 && G.col) {
        if (r0 < 0.8 && vnoise(x / 11, z / 11, 221) > 0.5 && this.drawn(G, x, z) && g.h < WATER_Y - 0.4 && g.h > WATER_Y - 2.6) {
          this.r = 0.16 + 0.06 * r2; this.gg = 0.3; this.b = 0.12; this.put(L_, x, z, WATER_Y + 0.004, 1.9 + 0.7 * r1, 0.9, R * 0.95, true, 0.46);
          if (r1 < 0.22) this.r = 1, this.gg = 0.55, this.b = 0.75, this.put(F_, x + 0.5, z, WATER_Y - 0.1, 0.4, 0.42, R * 0.8, true);
        } continue;
      }
      if (!this.open(G, x, z)) continue; const up = g.h - WATER_Y;
      if (up < 0.4 || !G.col) continue; const f = this.field(x, z, e, 0.7); if (r0 > f) continue;
      const wood = smooth(0.3, 0.7, e[FOREST]), leafy = Math.max(this.shade, wood * 0.42 * vnoise(x / 9, z / 9, 222));
      if (r1 < leafy * 1.6) { const k = 0.55 + 0.55 * r2, c = rnd(); this.r = k * (0.21 + 0.09 * c); this.gg = k * (0.15 + 0.03 * c); this.b = k * (0.085 - 0.02 * c); this.put(L_, x, z, g.h + 0.01, 0.1 + 0.07 * c, 0.6, fade, false, 1.4); }
    }
    for (let q = 0; q < L.stone; q++) {
      seed = this.base + Math.imul(q + 9000, 0x9e3779b1); const x = x0 + rnd() * 8, z = z0 + rnd() * 8, r0 = rnd(), r1 = rnd(), r2 = rnd(), free = this.open(G, x, z); if (!free) continue; const g = this.g, e = this.in8((x - x0) / 8, (z - z0) / 8); if (g.h < WATER_Y + 0.05 || this.field(x, z, e, 0.9) < 1) continue; if (e[FOREST] > 0.5 && this.pole(x, z)) continue;
      if (r0 > (0.14 + 0.75 * e[ROCK] + 0.3 * e[GULLY] + 0.35 * smooth(0.1, 0.4, e[SAND])) * (1 - 0.75 * e[DUNE])) continue; const s = 0.06 + 0.16 * r1 * r1; this.rock(r2); this.put(S_, x, z, g.h - 0.02, s * 2.6, s * 2.6, R * (0.16 + 1.6 * s));
    }
  }
  // the big things: bushes, thorn scrub, clumps of munja and kasa, saplings, rocks
  large(x0, z0, G, R) {
    const N = coastAt((x0 + 12) / 1000, -(z0 + 12) / 1000) > -40 ? 0 : this.L.m;
    for (let q = 0; q < N; q++) {
      seed = this.base + Math.imul(q, 0x9e3779b1); const x = x0 + rnd() * 25, z = z0 + rnd() * 25, r0 = rnd(), r1 = rnd(), r2 = rnd(), r3 = rnd(), free = this.open(G, x, z, 1); if (!free || this.low) continue;
      const g = this.g, e = this.env(x, z); this.bund = false; if (e[FOREST] > 0.5 && this.pole(x, z)) continue; const f = this.field(x, z, e, 1.3); if (!f || r0 > f) continue; if (this.rd < 1.1) continue;
      const clump = vnoise(x / 42, z / 42, 231) * 0.6 + vnoise(x / 13, z / 13, 232) * 0.4, dune = e[DUNE], wood = smooth(0.3, 0.7, e[FOREST]), sand = e[SAND], wet = e[WET] * (1 - sand), up = g.h - WATER_Y, y = g.h - 0.06, s = 0.75 + 0.5 * r3, lush = clamp(e[LUSH] + wet * 0.7 - dune * 0.4, 0, 1), fade = R * (0.62 + 0.38 * r1), rock = e[ROCK] + 0.35 * e[GULLY];
      if (up < 0.7) { if (up > -0.4 && clump > 0.5 && r0 < 0.8) { this.tint(0.17, 0.24, 0.08, 0.1); this.put(B_, x, z, y, 1.3 * s, 1.5 + 0.7 * r2, fade * 0.9); } continue; }
      if (rock > 0.12 && r2 < rock * 0.42) { const w = 0.3 + 0.75 * r1 * r1; this.rock(r3); this.put(S_, x, z, g.h - 0.06, w * 1.7, w * 1.6, R * Math.min(1, 0.35 + 0.6 * w)); continue; }
      const river = Math.max(sand * 0.9, wet);
      if (river > 0.25 && r1 < 0.7) {               // by the river: munja and white kasa
        if (r0 > 1.35 * smooth(0.44, 0.62, clump)) continue; const kasa = vnoise(x / 60, z / 60, 233) > 0.5;
        if (kasa) this.tint(0.42, 0.45, 0.28, 0.05); else this.tint(0.42 + 0.05 * r2, 0.4, 0.2, 0.1); this.put(B_, x, z, y, 1.35 * s, 1.7 + 0.7 * r2, fade); continue;
      }
      let p = 0.1 + 0.75 * smooth(0.5, 0.68, clump); p *= (1 - 0.7 * this.graze) * (1 - 0.35 * smooth(0.52, 0.64, e[N90])) * free; if (dune > 0.3) p = 0.07 + 0.5 * smooth(0.52, 0.7, clump); if (this.bund) p = 0.55; if (wood > 0.4) p = 0.42 + 0.55 * smooth(0.36, 0.58, clump); else if (this.rd < 7 && dune < 0.3) p += 0.22 * free; if (r0 > p) continue;
      if (dune > 0.3 || (lush < 0.12 && r2 < 0.55)) {          // thorn scrub: karira, ber, dry twigs
        const w = (0.95 + 0.9 * r1) * s; if (r2 < 0.42) this.tint(0.2, 0.25, 0.09, 0.1), this.put(B_, x, z, y, w * 1.25, -(w * 1.05), fade); else if (r2 < 0.7) this.tint(0.22, 0.24, 0.11, 0.15), this.put(B_, x, z, y, w * 1.35, -(w * 0.9), fade); else if (r2 < 0.86) this.tint(0.34, 0.28, 0.19, 0.15), this.put(B_, x, z, y, w, -(w * 0.8), fade * 0.8); else this.tint(0.48, 0.38, 0.18, 0.2), this.put(G_, x, z, y, 1.2 * s, 0.75 * s, fade * 0.8);
      } else if (wood > 0.4) {                    // under the trees: vasa bushes, saplings
        const w = (0.8 + 0.9 * r1) * s; if (r2 < 0.62) this.tint(0.17, 0.245, 0.075, 0.12), this.put(B_, x, z, y, w * 1.3, -(w), fade); else if (r2 < 0.82) this.tint(0.15, 0.21, 0.06, 0.1), this.put(G_, x, z, y, 0.95 * s, 0.75 + 0.4 * r1, fade * 0.8); else this.tint(0.19, 0.22, 0.09, 0.15), this.put(B_, x, z, y, w * 1.3, -(w * 0.9), fade);
      } else {
        const w = (0.85 + 0.8 * r1) * s;
        if (r2 < 0.42) this.tint(0.2, 0.24, 0.1, 0.12), this.put(B_, x, z, y, w * 1.4, -(w * 0.95), fade);
        else if (r2 < 0.54 && lush > 0.3) this.tint(0.15, 0.21, 0.06, 0.1), this.put(B_, x, z, y, w * 1.25, -(w), fade);
        else if (r2 < 0.62) this.tint(0.36, 0.3, 0.2, 0.15), this.put(B_, x, z, y, w, -(w * 0.75), fade * 0.8);
        else if (lush > 0.6 && r3 < 0.5) this.grass(lush, r1, 0.1), this.put(B_, x, z, y, 1.25 * s, 1.15 + 0.5 * r1, fade * 0.8);
        else this.tint(0.44 + 0.06 * r1, 0.39, 0.2, 0.12), this.put(B_, x, z, y, 1.25 * s, 1.2 + 0.6 * r1, fade * 0.9);
      }
    }
  }
  // the colour of a plant: its own, a part of the ground's it grows in
  // (as bright as the plant's own colour, with some of the hue of the ground: a red earth made orange grass)
  tint(r, g, b, k) { const G = this.g, l = G.r * 0.3 + G.g * 0.59 + G.b * 0.11 || 0.01, s = Math.min(2.1, 0.34 / l), q = s * 0.7, w = s * l * 0.3; this.r = r + (G.r * q + w - r) * k; this.gg = g + (G.g * q + w - g) * k; this.b = b + (G.b * q + w - b) * k; }
  // grass between straw (0) and green (1)
  grass(l, r, k) { const t = clamp(l * 0.9 + (r - 0.5) * 0.45, 0, 1); this.tint(0.45 + (0.235 - 0.45) * t, 0.36 + (0.315 - 0.36) * t, 0.165 + (0.085 - 0.165) * t, k); }
  rock(r) { const k = 0.1 + 0.07 * r;          // (0.24 to 0.4, as light as lime wash: the rocks lay in the grass like sheets of paper)
    this.tint(k * 1.06, k * 0.95, k * 0.8, 0.25); }

  // every plant within r of a point (absolute metres): [draw, x, z, y, width, height, how far it is seen]
  list(x, z, r) {
    const out = [];
    for (const Y of this.layers) for (const c of Y.cells) { if (!c.ok || !c.total || Math.hypot(c.i - Y.ci, c.j - Y.cj) * Y.size > Y.R + Y.size * 2 || Math.abs((c.i + 0.5) * Y.size - x) > r + Y.size || Math.abs((c.j + 0.5) * Y.size - z) > r + Y.size) continue; for (let k = 0; k < 5; k++) for (let i = 0; i < c.n[k]; i++) { const o = c.off[k] + i, q = o * 16, M = c.M, px = M[q + 12] + c.ox, pz = M[q + 14] + c.oz; if (Math.hypot(px - x, pz - z) < r) out.push([k, px, pz, M[q + 13], Math.hypot(M[q], M[q + 2]), M[q + 5], c.F[o]]); } }
    return out;
  }
}
