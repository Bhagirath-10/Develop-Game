// Wild animals of the open land (doc 12 C13; task T3): herds that graze, look up and run together, birds that go up
// when he gallops near, jackals that howl at night, vultures turning over an old battlefield, elephants by the water
// that warn before they charge.  Killing a peaceful animal lowers Dharma; nothing is ever gained by it.
//   wild_mind.js   who lives where and what they do (plain numbers, tested by node)
//   wild_draw.js   a herd of one kind is one instanced mesh a step of detail; all small birds one draw
//   wild_words.js  words and voices
//   this file      asks the world (the ground's height, walls, trees, houses, fires, water), wakes and puts to sleep the
//                  herds round the hero, and tells the game what happened
// Started by one line in main.js (attachWild); it takes its turn behind hero.js's own update, so it stands still with the
// menus.  The kinds of animals are those of the manifest: a species of wild_mind.js SPECIES comes by itself as soon
// as its model is there; the model is fetched (world.animals.need) when a herd of it is chosen, one kind after the other,
// and the herd waits unseen until it is in.  Nothing is written into the save.
// Off: in a room with other players (g.sabha), in cutscenes, the cold open and the endings; in a mission no dangerous
// animals come, and none at all where the mission has animals of its own.  Off under a test driver unless ?wild=1.
// ?wild=0 turns them off.
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { RQ } from '../render/quality.js';
import { content } from '../ui/content.js';
import { STREET_ANIMALS } from '../life.js';
import { gridHeight } from '../land/build.js';
import { sitesNear } from '../land/sites.js';

import { ShaderWarmer } from '../render/warmup.js';
import { SPECIES, HERDS, FLOCKS, CLIPS, CELL, Herd, Flock, activity, cellPlan, fits, gaits, gaitAt, hash, landOf, musterOf, partOfDay, rng, wrap } from './wild_mind.js';
import { SkinHerd, Blobs, Birds, Bones, Far } from './wild_draw.js';
import { installWild, ww } from './wild_words.js';
import { WATER_Y } from './player/moves.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const KINDS = Object.keys(SPECIES);          // (each kind's place in the table of the far draw)
const REACH = 14;          // herds are made up to this far past the distance they are drawn at, and given up for a nearer one beyond it
const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp;
const _p = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = V(1, 1, 1), _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = V(), _w = V();
const DOWN = V(0, -1, 0), EAST = V(1, 0, 0), SOUTH = V(0, 0, 1);

// how much is awake, by the tier: animals, herds, birds, how far they are drawn (fading out over the last fifth), up to
// where the model's own two steps are used and by how many animals
const LIMITS = {
  phone: { max: 14, herds: 3, birds: 20, flocks: 2, show: 130, lod0: 7, n0: 1, lod1: 26, n1: 4, slow: true },
  low: { max: 10, herds: 2, birds: 14, flocks: 2, show: 105, lod0: 0, n0: 0, lod1: 20, n1: 3, slow: true },
  lite: { max: 6, herds: 1, birds: 8, flocks: 1, show: 85, lod0: 0, n0: 0, lod1: 14, n1: 2, slow: true },
  desk: { max: 26, herds: 5, birds: 40, flocks: 4, show: 190, lod0: 16, n0: 4, lod1: 65, n1: 12, slow: false },
};
// a mission that brings animals of its own, a hunt or a burning forest: ours keep out of it
const OWN_SCENE = /elephant|cattle|\bcows?\b|\bherds?\b|deer|chital|\bboar|\bhunt|jackal|vulture|khandava|forest_fire|burning/i;
const PROP_R = { cart_solid: 1.4, cart_spoked: 1.4, straw_heap: 1.5, well: 1.3, fodder_trough: 0.8, water_trough: 0.9, tree_platform: 1.9, shrine: 1.1, fence_wattle: 1.2, fence_rail: 1.2, hearth: 0.6, charpai: 1, cloth_line: 1.3, dung_wall: 1, hitching_rail: 1.2, firewood_stack: 0.8, chicken_coop: 0.6, archery_target: 0.7 };
// a trunk's half width at scale 1, by the land's kinds of trees (src/land/flora.js TRUNK_R)
const TRUNK = [0.45, 0.5, 0.4, 0.3, 0.9, 0.3, 0.32];          // (4: a bush, wide at the foot)
const HOME = /^(charpai|hearth|water_pot|pot_|mortar|chicken_coop|stall_|storage_jar|grain_|cloth_line|shrine)/;
const FIRE = /^(hearth|fire_|lamp_|pyre|torch)/;
const UP = { horse: 1.15, cow: 0.95, bullock: 1, donkey: 0.8, chital: 0.65, chital_doe: 0.6, elephant: 1.6, elephant_young: 0.95, calf: 0.6, goat: 0.42, jackal: 0.33, vulture: 0.35, crow: 0.15 };      // the middle of the body over the ground

// ================================================================ what the animals know of the land (absolute metres: x
// east, z south; the floating origin does not move them).  Two sources: the built tiles (their meshes, asked by rays and
// kept in a window of points), and round them the land of src/land (its ground as it is drawn, its trunks, houses, walls,
// pens, fires, fields and roads from its plan).  A square of the land is given out like a tile: { land, tile, c, trees }.
const NB = 8, NS = 1 << NB, NM = NS - 1;          // a window of 256 x 256 one-metre points that rolls with the herds
class Sense {
  constructor(world) {
    this.w = world; this.key = new Int32Array(NS * NS * 2).fill(2 ** 31 - 1); this.H = new Float32Array(NS * NS); this.F = new Uint8Array(NS * NS);
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true; this.o = V(); this.hits = []; this.tiles = new Map(); this.far = new Map(); this.rays = 0; this.lands = new Map(); this.homes = new Map(); this.gen = 1; this.tileKey = 0; this.look = {};
    if (world.leaving) world.leaving.push((e) => { const T = this.tiles.get(e.tile.id); if (T && T.e === e && world.tiles.get(e.tile.id) !== e) this.tiles.delete(e.tile.id); if (this.last === e) this.last = null; });          // (a town let go: not remembered, near its herds or not)
  }
  ox() { return this.w.origin.x * 1000; }
  oz() { return -this.w.origin.y * 1000; }
  tile(x, z) {
    const e = this.last, xk = x / 1000, yk = -z / 1000;
    if (e && xk >= e.tile.x && xk < e.tile.x + 1 && yk >= e.tile.y && yk < e.tile.y + 1 && (e.land ? e.gen === this.gen : this.w.tiles.get(e.tile.id) === e)) return e;
    return (this.last = this.w.tileAt(xk, yk) || this.square(Math.floor(xk), Math.floor(yk)));
  }
  // a square of the land round the tiles, once its ground and trees are in
  square(i, j) {
    const L = this.w.land; if (!L) return null; const id = i * 4096 + j; let e = this.lands.get(id);
    if (e && e.gen === this.gen) return e;
    const key = `${i},${j}`, c = L.terrain.chunks.get(key), f = L.flora.chunks.get(key); if (!c || !c.data || !f) return null;
    const cell = L.fn.cell(i + 0.5, j + 0.5), S = []; if (cell) for (const it of cell.sett) if (it.s) S.push(it.s);
    e = { land: L, gen: this.gen, tile: { id: 'land' + key, x: i, y: j }, c, trees: f.list, sett: S, roads: cell ? cell.road : [] }; this.lands.set(id, e); return e;
  }
  // tiles that came in or went, squares of the land made or let go: what is known of the ground is asked again
  changed() {
    let n = this.w.tiles.size; for (const e of this.w.tiles.values()) n = (n * 31 + e.tile.x * 64 + e.tile.y) | 0;
    if (n !== this.tileKey) { this.tileKey = n; this.gen++; this.lands.clear(); this.forget(); return true; }
    const L = this.w.land; if (L) for (const [id, e] of this.lands) { const k = `${e.tile.x},${e.tile.y}`, f = L.flora.chunks.get(k); if (L.terrain.chunks.get(k) !== e.c || !f || f.list !== e.trees) { this.lands.delete(id); this.tiles.delete(e.tile.id); this.gen++; this.lands.clear(); this.forget(); return true; } }
    return false;
  }
  // the land's ground as it is drawn there (its own heightKm answers for the finest squares only)
  landH(e, x, z) { const xk = x / 1000, yk = -z / 1000; return e.c.data ? gridHeight(e.c.data, xk, yk) : e.land.fn.height(xk, yk); }
  // a house, a wall, a pen or a tent of the land's places on this point?
  solid(e, x, z) {
    const xk = x / 1000, yk = -z / 1000;
    for (const s of e.sett) {
      const dx = (xk - s.x) * 1000, dy = (yk - s.y) * 1000, reach = s.size * 500 + 110; if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
      for (const b of e.land.towns.lay(s).solids) {
        const qx = dx - b.x, qy = dy - b.y;
        if (b.ring) { if (Math.abs(Math.hypot(qx, qy) - b.ring) < 0.7) return true; continue; }
        const r = b.hw + b.hd + 1; if (Math.abs(qx) > r || Math.abs(qy) > r) continue;
        const c = Math.cos(b.rot), n = Math.sin(b.rot); if (Math.abs(qx * c + qy * n) < b.hw + 0.5 && Math.abs(-qx * n + qy * c) < b.hd + 0.5) return true;
      }
    }
    return false;
  }
  one(obj, far) { this.hits.length = 0; this.rays++; this.ray.far = far; this.ray.intersectObject(obj, false, this.hits); return this.hits.length ? this.hits[0] : null; }
  // the point ix, iz: its height, and whether something solid stands there (a wall, a house, a high step)
  node(ix, iz) {
    const k = ((iz & NM) << NB) | (ix & NM); if (this.key[k * 2] === ix && this.key[k * 2 + 1] === iz) return k;
    const e = this.tile(ix, iz); if (!e) return -1;
    if (e.land) { const h = this.landH(e, ix, iz); this.key[k * 2] = ix; this.key[k * 2 + 1] = iz; this.H[k] = h; this.F[k] = (this.solid(e, ix, iz) ? 1 : 0) | (h < WATER_Y - 0.3 ? 2 : 0); return k; }
    this.o.set(ix - this.ox(), 400, iz - this.oz()); this.ray.set(this.o, DOWN); const g = this.one(e.ground, 600); if (!g) return -1;
    const h = g.point.y; let f = 0;
    if (e.collider) {
      const c = this.one(e.collider, 600); if (c && c.point.y > h + 0.35) f = 1;
      if (!f && this.town(ix, iz) < 45) {          // a thin wall between two points: looked for sideways near houses
        this.o.set(ix - this.ox() - 0.6, h + 0.6, iz - this.oz()); this.ray.set(this.o, EAST); if (this.one(e.collider, 1.2)) f = 1;
        if (!f) { this.o.x += 0.6; this.o.z -= 0.6; this.ray.set(this.o, SOUTH); if (this.one(e.collider, 1.2)) f = 1; }
      }
    }
    if (h < WATER_Y - 0.3) f |= 2;                    // deeper than their knees
    this.key[k * 2] = ix; this.key[k * 2 + 1] = iz; this.H[k] = h; this.F[k] = f; return k;
  }
  h(x, z) {
    const e = this.tile(x, z); if (e && e.land) return this.landH(e, x, z);
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = this.node(i, j), b = this.node(i + 1, j), c = this.node(i, j + 1), d = this.node(i + 1, j + 1); if (a < 0 || b < 0 || c < 0 || d < 0) return NaN;
    return (this.H[a] * (1 - u) + this.H[b] * u) * (1 - v) + (this.H[c] * (1 - u) + this.H[d] * u) * v;
  }
  free(x, z, r) {
    const i0 = Math.round(x - r * 0.75), i1 = Math.round(x + r * 0.75), j0 = Math.round(z - r * 0.75), j1 = Math.round(z + r * 0.75); let lo = 1e9, hi = -1e9;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = this.node(i, j); if (k < 0 || this.F[k]) return false; const h = this.H[k]; if (h < lo) lo = h; if (h > hi) hi = h; }
    if (hi - lo > 0.9 * (Math.max(i1 - i0, j1 - j0) || 1)) return false;          // a bank too steep to stand on
    return !this.disc(x, z, r);
  }
  // trunks, huts, wells, carts, fences: circles in 8 m squares, made once a tile (again when its things change)
  place(e) {
    const P = e.place || {}, n = e.land ? e.trees.length : (P.trees || []).length * 7 + (P.life || []).length * 3 + (P.dressSolids || []).length; let T = this.tiles.get(e.tile.id); if (T && T.e === e && T.n === n) return T;
    T = { e, n, cells: new Map(), homes: [], fires: [], trees: [], fields: [] }; this.tiles.set(e.tile.id, T); this.far.clear();
    const X = e.tile.x * 1000, Z = -e.tile.y * 1000;
    if (e.land) return this.landPlace(e, T, X, Z);
    const put = (lx, ly, r) => { const x = X + lx, z = Z - ly; for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) { const k = i * 65536 + j; let a = T.cells.get(k); if (!a) T.cells.set(k, (a = [])); a.push(x, z, r); } };
    for (const t of P.trees || []) { put(t.pos[0], t.pos[1], 0.3 + 0.25 * (t.size || 1)); T.trees.push(X + t.pos[0], Z - t.pos[1]); }
    for (const s of P.dressSolids || []) { put(s.x, s.y, s.r); T.homes.push(X + s.x, Z - s.y); }
    for (const t of P.dressTrees || []) T.trees.push(X + t.x, Z - t.y);
    for (const run of P.dressFences || []) for (let i = 0; i < run.length - 1; i++) { const [ax, ay] = run[i], [bx, by] = run[i + 1], m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.8)); for (let k = 0; k <= m; k++) put(ax + ((bx - ax) * k) / m, ay + ((by - ay) * k) / m, 0.4); }
    const seen = new Set(), home = (lx, ly) => { const k = Math.floor(lx / 12) * 1000 + Math.floor(ly / 12); if (seen.has(k)) return; seen.add(k); T.homes.push(X + lx, Z - ly); };
    for (const b of P.buildings || []) { if (b.pos) home(b.pos[0], b.pos[1]); if (b.box) for (const [x, y] of [[0, 1], [2, 1], [0, 3], [2, 3]]) home(b.box[x], b.box[y]); }
    for (const l of P.life || []) { const [x, y] = l.pos; if (l.type === 'animal') { put(x, y, 0.9); continue; } const r = PROP_R[l.id]; if (r) put(x, y, r); if (HOME.test(l.id)) home(x, y); if (FIRE.test(l.id)) T.fires.push(X + x, Z - y); }
    for (const f of P.fields || []) if (f.pos && f.size) T.fields.push([X + f.pos[0], Z - f.pos[1], f.size[0] / 2 + 1, f.size[1] / 2 + 1, f.rot || 0]);
    return T;
  }
  // the trunks of a square of the land ([x, height, z, scale, turn, kind] each, src/land/build.js buildTrees)
  landPlace(e, T, X, Z) {
    const A = e.trees; T.n = A.length;
    for (let q = 0; q < A.length; q += 6) {
      const x = X + A[q], z = Z + A[q + 2], r = TRUNK[A[q + 5] | 0] * A[q + 3] + 0.1; T.trees.push(x, z);
      for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) { const k = i * 65536 + j; let a = T.cells.get(k); if (!a) T.cells.set(k, (a = [])); a.push(x, z, r); }
    }
    // (the roadside scenes: no herd grazes through a camp)
    for (const s of sitesNear(e.land.fn, X / 1000 + 0.5, -Z / 1000 + 0.5, 0.75)) { const x = s.at[0] * 1000, z = -s.at[1] * 1000, r = s.kind === 'border' ? 2 : s.R; for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) { const k = i * 65536 + j; let a = T.cells.get(k); if (!a) T.cells.set(k, (a = [])); a.push(x, z, r); } }
    return T;
  }
  disc(x, z, r) {
    const e = this.tile(x, z); if (!e) return true; const T = this.place(e);
    for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) { const a = T.cells.get(i * 65536 + j); if (a) for (let k = 0; k < a.length; k += 3) { const R = r + a[k + 2]; if ((a[k] - x) ** 2 + (a[k + 1] - z) ** 2 < R * R) return true; } }
    return false;
  }
  open(x, z) {
    const e = this.tile(x, z); if (!e) return false;
    // the land: not on a road or a street, nor in the fields right round a village
    if (e.land) { const o = e.land.fn.sample(x / 1000, -z / 1000, this.look); return o.road < 0.25 && o.street < 0.3 && o.farm < 0.9; }
    const m = e.groundLife;
    if (m) { const v = m.mask[clamp(Math.floor(-z - e.tile.y * 1000), 0, m.N - 1) * m.N + clamp(Math.floor(x - e.tile.x * 1000), 0, m.N - 1)]; return v < 2; }
    for (const [fx, fz, a, b, rot] of this.place(e).fields) { const c = Math.cos(rot), s = Math.sin(rot), dx = x - fx, dz = z - fz; if (Math.abs(dx * c - dz * s) < a && Math.abs(dx * s + dz * c) < b) return false; }
    return true;
  }
  // how far to the nearest of the things of a kind, looked up once a 10 m square
  nearest(x, z, what) {
    const i = Math.floor(x / 10), j = Math.floor(z / 10), key = (i * 65536 + j) * 2 + (what === 'fires' ? 1 : 0); let d = this.far.get(key); if (d !== undefined) return d;
    const cx = i * 10 + 5, cz = j * 10 + 5; d = 1e9;
    for (const e of this.w.tiles.values()) { const X = e.tile.x * 1000, Z = -e.tile.y * 1000; if (cx < X - 300 || cx > X + 1300 || cz > Z + 300 || cz < Z - 1300) continue; const a = this.place(e)[what]; for (let k = 0; k < a.length; k += 2) { const q = (a[k] - cx) ** 2 + (a[k + 1] - cz) ** 2; if (q < d) d = q; } }
    d = Math.sqrt(d); if (this.w.land) d = Math.min(d, this.places(cx, cz, what));
    if (this.far.size > 6000) this.far.clear(); this.far.set(key, d); return d;
  }
  // the same for the land's own places: to their edge, or to the fire in the middle of a camp or a hermitage.  A place
  // that stands on a built tile is the tile's own affair (`all`: these too)
  places(x, z, what, all = false) {
    const L = this.w.land, xk = x / 1000, yk = -z / 1000, war = L.o && L.o.chapter ? L.o.chapter() >= 13 : true; let d = 1e9;
    for (const s of L.spec.settlements) {
      if (Math.abs(s.x - xk) > (all ? 4 : 1.8) || Math.abs(s.y - yk) > (all ? 4 : 1.8) || (s.kind === 'war_camp' && !war)) continue;
      const dx = Math.abs(s.x - xk) * 1000, dy = Math.abs(s.y - yk) * 1000; let q;
      if (what === 'fires') { if (!/^(ashrama|camp|herders_camp|war_camp)$/.test(s.kind)) continue; q = Math.hypot(dx, dy); } else q = Math.max(0, s.walled ? Math.max(dx, dy) - s.wallS * 1000 : Math.hypot(dx, dy) - s.size * 500);
      if (q < d && (all || !L.towns.builtSquare(s.x, s.y))) d = q;
    }
    return d;
  }
  // to the nearest place of people in the whole land, looked up once a 50 m square
  home(x, z) { if (!this.w.land) return 0; const i = Math.floor(x / 50), j = Math.floor(z / 50), k = i * 65536 + j; let d = this.homes.get(k); if (d === undefined) { d = Math.min(this.nearest(x, z, 'homes'), this.places(i * 50 + 25, j * 50 + 25, 'homes', true)); if (this.homes.size > 3000) this.homes.clear(); this.homes.set(k, d); } return d; }
  road(x, z, r) {
    const e = this.tile(x, z); if (!e || !e.land) return false; const xk = x / 1000, yk = -z / 1000;
    for (const it of e.roads) { const dx = it.bx - it.ax, dy = it.by - it.ay, L2 = dx * dx + dy * dy, t = L2 > 0 ? clamp(((xk - it.ax) * dx + (yk - it.ay) * dy) / L2, 0, 1) : 0; if (Math.hypot(it.ax + dx * t - xk, it.ay + dy * t - yk) * 1000 < r + it.hw * 1000) return true; }
    return false;
  }
  town(x, z) { return this.nearest(x, z, 'homes'); }
  fire(x, z) { return this.nearest(x, z, 'fires'); }
  cover(x, z, r) { const e = this.tile(x, z); if (!e) return 0; const a = this.place(e).trees; let n = 0; for (let k = 0; k < a.length; k += 2) if ((a[k] - x) ** 2 + (a[k + 1] - z) ** 2 < r * r) n++; return n; }
  water(x, z, r) { for (let q = r; q > 8; q -= 16) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, e = this.tile(px, pz); if (e && e.land) { if (this.landH(e, px, pz) < WATER_Y - 0.1) return true; continue; } const k = this.node(Math.round(px), Math.round(pz)); if (k >= 0 && this.H[k] < WATER_Y - 0.1) return true; } return false; }
  forget() { this.key.fill(2 ** 31 - 1); this.far.clear(); this.homes.clear(); this.last = null; for (const [id, T] of this.tiles) if (T.e.land) this.tiles.delete(id); }
}

// ================================================================ the wild
export function attachWild(g, h, opts) {
  installWild();
  const w = new Wild(g, h, opts); g.wild = w; return w;
}
export class Wild {
  constructor(g, h, { world, state, camera }) {
    this.g = g; this.h = h; this.world = world; this.state = state; this.camera = camera;
    const P = g.params && g.params.get ? g.params.get('wild') : null;
    this.on = P === '0' ? false : P === '1' ? true : !navigator.webdriver;
    this.env = new Sense(world); this.group = new THREE.Group(); this.group.name = 'wild'; world.root.add(this.group);
    this.herds = []; this.flocks = []; this.models = new Map(); this.done = new Map(); this.t = 0; this.spawnT = 0; this.flockT = 4; this.freshT = 0; this.toastT = -99; this.frame = 0; this.ms = 0; this.log = []; this.seed = 7;
    this.hero = { x: 0, z: 0, v: 0, how: 1, still: 0, there: true, r: 0.4 }; this.lastAt = null;
    this.crowd = { n: 0, x: new Float64Array(48), z: new Float64Array(48), r: new Float32Array(48) }; this.bodies = []; this.bodyR = []; this.crowdT = 0;
    this.fr = new THREE.Frustum(); this.sph = new THREE.Sphere(); this.near = []; this.targets = [];
    // his blows and arrows, and big bodies in his way
    const mel = h.melee, resolve = mel.resolve.bind(mel); mel.resolve = (at) => resolve(at) || this.blow(at);
    const targets = g.arrowTargets.bind(g); g.arrowTargets = () => this.addTargets(targets());
    const bump = h.bumpInto; h.bumpInto = (p, from) => bump(p, from) || this.inWay(p);
    const update = h.update.bind(h); h.update = (dt, real) => { update(dt, real); this.update(dt); };
    g.bus.on('Commotion', (e) => { if (e && e.pos) this.noise(e.pos.x, e.pos.z, e.radius || 20); });
  }
  limits() { return RQ.lite ? LIMITS.lite : RQ.phone ? (RQ.low ? LIMITS.low : LIMITS.phone) : LIMITS.desk; }
  // is there a model of it, and is its file here (the phone app fetches some later)?
  has(id) { const a = this.world.animals, l = a && a.list; return !!(l && l.has(id) && !(this.bad && this.bad.has(id)) && (a.src.has(id) || content.has(a.base + id + '.glb'))); }
  lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  note(s) { this.log.push(s); if (this.log.length > 40) this.log.shift(); }
  hour() { return this.g.hour ?? 12; }
  day() { return (this.g.sys && this.g.sys.day) || 0; }

  // ------------------------------------------------------------ when they must not be here
  //   false: they may;  'hide': a scene plays, they wait unseen;  'off': none at all
  off() {
    const g = this.g;
    if (!this.on) return 'off';
    if (g.sabha && (g.sabha.on || g.sabha.retry)) return 'off';
    if (g.coldOpen || g.endingRunning) return 'off';
    if (g.runner.busy && this.ownScene()) return 'off';
    if (g.cine) return 'hide';
    return false;
  }
  mission() { return !!this.g.runner.busy; }
  ownScene() {
    const g = this.g, d = (g.runner.ctx && g.runner.ctx.def) || g.def; if (!d) return false;
    if (this.sceneOf !== d) { this.sceneOf = d; this.sceneOwn = OWN_SCENE.test(JSON.stringify([d.id, d.tags, d.stages])); }
    return this.sceneOwn;
  }

  // ------------------------------------------------------------ a frame
  update(dt) {
    const t0 = performance.now(), off = this.off();
    if (off !== this.wasOff) { if (!off && this.wasOff === undefined) this.fresh(); this.wasOff = off; this.group.visible = !off; if (off === 'off') this.clear(); }
    if (off || dt <= 0) { if (off === 'off' && this.models.size) this.tidy(dt || 0.03); return; }
    if (!this.world.animals || !this.world.animals.list) return;
    this.t += dt; this.frame++; const L = this.limits(); this.L = L;
    this.look(dt);
    if ((this.spawnT -= dt) <= 0) { this.spawnT = 0.4; if (this.env.changed()) this.moved(); if (!this.still) { this.prune(L); this.settle(L); } this.tidy(0.4); }
    if ((this.flockT -= dt) <= 0) { this.flockT = 1; if (!this.still) this.birdsCome(L); }
    this.camera.updateMatrixWorld(); _m.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); this.fr.setFromProjectionMatrix(_m);
    for (const H of this.herds) this.tickHerd(H, dt, L);
    for (let i = this.flocks.length - 1; i >= 0; i--) this.tickFlock(this.flocks[i], dt, L);
    this.draw(dt, L);
    const ms = performance.now() - t0; this.ms += (ms - this.ms) * 0.03; if (ms > (this.msMax || 0)) this.msMax = ms;
  }
  // the hero as they see him, and the people, horses and carts they walk round
  look(dt) {
    const s = this.state, h = this.h, he = this.hero, ox = this.env.ox(), oz = this.env.oz(), x = s.pos.x + ox, z = s.pos.z + oz;
    if (this.lastAt && Math.hypot(x - he.x, z - he.z) > 60) this.fresh();
    this.lastAt = true; const v = s.speed || 0, m = h.mount; he.x = x; he.z = z; he.v = v; he.r = m.riding ? 0.9 : m.driving ? 1.4 : 0.4;
    he.how = h.moves.crouch && v < 2.6 ? 0 : v > 7.5 ? 3 : v > 2.6 ? 2 : 1; he.still = v < 0.3 ? he.still + dt : 0; he.there = !this.g.inputLocked() && !s.fast && !this.blind;
    if ((this.crowdT -= dt) <= 0) {
      this.crowdT = 0.35; this.bodies.length = this.bodyR.length = 0;
      const add = (o, r) => { if (o && this.bodies.length < 48 && Math.abs(o.x - s.pos.x) < 110 && Math.abs(o.z - s.pos.z) < 110) { this.bodies.push(o); this.bodyR.push(r); } };
      if (m.horse && !m.riding) add(m.horse.pos, 1.1); if (m.chariot && !m.driving) add(m.chariot.pos, 1.8);
      for (const n of this.g.npcs.values()) if (n.obj && n.loaded && !n.gone && n.obj.visible) { if (!n._wild) n._wild = V(); n._wild.copy(n.pos).add(this.g.root.position); add(n._wild, 0.45); }
      for (const n of h.walkers()) if (n.obj) add(n.obj.position, 0.45);
      for (const a of this.world.animals.live.values()) add(a.o.position, 0.9);
    }
    const c = this.crowd; c.n = this.bodies.length; for (let i = 0; i < c.n; i++) { c.x[i] = this.bodies[i].x + ox; c.z[i] = this.bodies[i].z + oz; c.r[i] = this.bodyR[i]; }
  }
  // after a jump (travel, a load, a mission) the land round him is filled again before he looks about
  fresh() { this.freshT = this.t + 2.5; this.spawnT = 0; this.flockT = Math.min(this.flockT, 0.5); }
  seen(x, y, z, r) { this.sph.center.set(x - this.env.ox(), y, z - this.env.oz()); this.sph.radius = r; return this.fr.intersectsSphere(this.sph); }
  dist(x, z) { return Math.hypot(x - this.hero.x, z - this.hero.z); }

  // the ground changed under some of them (a tile came in over the land, or went): a herd that would stand in something
  // is given up when nobody sees it, the others feel for the ground again
  moved() {
    this.lands = null;
    for (let i = this.herds.length - 1; i >= 0; i--) { const H = this.herds[i], y = this.env.h(H.cx, H.cz); for (const m of H.m) m.still = 0; if (!H.shown && (!(y === y) || !this.env.free(H.cx, H.cz, 1) || this.env.town(H.cx, H.cz) < H.K.town * 0.5)) this.drop(H); }
  }

  // ------------------------------------------------------------ who comes, who goes
  prune(L) {
    const mis = this.mission(), hour = this.hour();
    for (let i = this.herds.length - 1; i >= 0; i--) {
      const H = this.herds[i], d = this.dist(H.cx, H.cz), out = !H.shown || H.gone; let go = false;
      if (H.gone || !H.alive()) go = out && (H.gone || d > 45);
      if (d > L.show + 70) go = true;
      if (!H.forced && out && d > 30 && (activity(H.K.hours, hour) < 0.04 || (mis && /danger|skulk/.test(H.K.temper)))) go = true;
      if (go) { if (H.cell && (H.fled || H.gone || !H.alive())) this.done.set(H.cell, this.t); this.drop(H); }
    }
    if (this.done.size > 300) this.done.clear();
  }
  drop(H) { const i = this.herds.indexOf(H); if (i >= 0) this.herds.splice(i, 1); for (const m of H.m) { const K = this.models.get(m.id); if (K && m.row !== undefined) this.table.back(m.row); m.row = undefined; if (m.pin) { m.pin.clear(); m.pin.removeFromParent(); m.pin = null; } } }
  awake() { let n = 0; for (const H of this.herds) n += H.m.length; return n; }
  // the cows, bullocks and goats of a town with a plan of its own, each few at their place (land/town_life.js): the nearest places first
  townHerds(L) {
    const T = this.world.land && this.world.land.towns; if (!T || !T.places) return false; let best = null, bd = L.show;
    for (const pl of T.places.values()) for (const [i, h] of (pl.lay.herds || []).entries()) {
      const x = pl.s.x * 1000 + h.x, z = -(pl.s.y * 1000 + h.y), d = this.dist(x, z), key = `town:${pl.s.id}:${i}`; if (d > bd || this.herds.some((H) => H.cell === key) || this.done.has(key) || !this.has(h.ids[0])) continue;
      const y = this.env.h(x, z); if (!(y === y) || (d < L.show * 0.9 && this.t > this.freshT && this.seen(x, y + 1, z, h.r + 2))) continue; bd = d; best = { x, z, h, key };
    }
    if (!best) return false; const full = () => this.herds.length >= L.herds + 2 || this.awake() >= L.max - 1;
    // (the animals count, not the pens: a cow alone is a herd too.  And the one farthest of those he does not see makes room for a nearer one, or for one he looks at: the first three kept their places up to 200 m behind him, and every pen he came to stood empty)
    if (full()) this.makeRoom(L); if (full()) { const ahead = this.seen(best.x, 2, best.z, 4); let far = null, fd = ahead ? 45 : bd + 25; for (const H of this.herds) { const d = this.dist(H.cx, H.cz); if (d > fd && !H.shown && !H.forced) { fd = d; far = H; } } if (far) this.drop(far); if (full()) return false; }
    const H = this.make(best.h.kind, best.x, best.z, hash(Math.round(best.x), Math.round(best.z)), best.key, L, undefined, undefined, best.h.ids.filter((s) => this.has(s)).slice(0, L.max - this.awake())); H.tie = best.h.r; if (best.h.stand !== undefined) { const m = H.m[0]; Object.assign(m, { x: best.x, z: best.z, yaw: best.h.stand, stand: true, act: 'graze', fresh: true }); } return true;
  }
  settle(L) {
    if (this.townHerds(L)) return;
    if (this.herds.length >= L.herds || this.awake() >= L.max - 2) { if (this.herds.length) this.makeRoom(L); if (this.herds.length >= L.herds || this.awake() >= L.max - 2) return; }
    const he = this.hero, R = L.show + REACH, hour = this.hour(), part = partOfDay(hour), day = this.day(), mis = this.mission(); const c0 = Math.floor((he.x - R) / CELL), c1 = Math.floor((he.x + R) / CELL), r0 = Math.floor((he.z - R) / CELL), r1 = Math.floor((he.z + R) / CELL);
    const list = []; let read = 0;
    for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
      const key = `${i},${j},${day},${part}`; if (this.done.has(key)) continue; let q = false; for (const H of this.herds) if (H.cell === key || (H.ci === i && H.cj === j)) q = true; if (q) continue;
      const cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL, e = this.env.tile(cx, cz); if (!e) continue; if (e.land && !this.env.tiles.has(e.tile.id) && read++) continue;          // (the trunks of one new square of the land a turn)
      const land = this.landAt(cx, cz);
      const plan = cellPlan(i, j, { seed: this.seed, day, hour, land, has: (s) => this.has(s) }); if (!plan) { this.done.set(key, this.t); continue; }
      const d = this.dist(plan.x, plan.z); if (d < 34 || d > R) continue; list.push({ d, plan, key, i, j });
    }
    list.sort((a, b) => a.d - b.d);
    for (const { d, plan, key, i, j } of list) {
      for (const kind of plan.kinds) {
        const K = HERDS[kind]; if (mis && /danger|skulk/.test(K.temper)) continue;
        if (this.herds.some((H) => H.kind === kind && kind !== 'deer' && kind !== 'cattle')) continue;
        if (K.temper === 'danger' && d < 60) continue;
        // nobody appears where he looks: past the distance they are drawn at, or out of the picture
        const y = this.env.h(plan.x, plan.z); if (!(y === y)) { break; }
        if (d < L.show * 0.98 && this.seen(plan.x, y + 1, plan.z, 14) && this.t > this.freshT) break;
        if (mis && this.crowdNear(plan.x, plan.z, 45)) break;
        const ok = fits(kind, plan.x, plan.z, this.env); if (ok !== true) continue;
        this.make(kind, plan.x, plan.z, hash(i, j, day, part), key, L, i, j); return;
      }
      if (!this.seen(plan.x, 2, plan.z, 14) || this.t <= this.freshT || d > L.show) { let any = false; for (const kind of plan.kinds) if (fits(kind, plan.x, plan.z, this.env) === true) any = true; if (!any) this.done.set(key, this.t); }
    }
  }
  // a herd far behind him gives its place to one near by
  makeRoom(L) { let far = null, fd = L.show + REACH + 10; for (const H of this.herds) { const d = this.dist(H.cx, H.cz); if (d > fd && !H.shown && !H.forced) { fd = d; far = H; } } if (far) this.drop(far); }
  crowdNear(x, z, r) { const c = this.crowd; for (let i = 0; i < c.n; i++) if ((c.x[i] - x) ** 2 + (c.z[i] - z) ** 2 < r * r) return true; return false; }
  // the kind of land there: a tile's biome; on the land round the tiles the biome of the square, its forest only where the
  // trees really stand, and the field of Kurukshetra a battlefield only once the war has been
  landAt(x, z) {
    const e = this.env.tile(x, z); if (!e) return null; if (!e.land) return this.tileLand(e);
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = i * 65536 + j, M = this.lands || (this.lands = new Map()); let l = M.get(k); if (l) return l;
    l = landOf(e.land.spec.biomeAt(e.tile.x, e.tile.y)); const trees = this.env.cover(x, z, 60);
    if (trees >= 9) l = 'forest'; else if (l === 'forest') l = trees >= 4 ? 'forest' : 'grassland';
    if (l === 'battlefield' && !(this.g.progress && this.g.progress.chapter >= 14)) l = 'grassland';
    if (M.size > 2000) M.clear(); M.set(k, l); return l;
  }
  tileLand(e) { if (e.wildLand === undefined) { const t = e.tile, war = (e.place.markers || []).some((m) => /battle|field_of|arrow_bed|samanta|kurukshetra/i.test(`${m.id} ${m.kind}`)); e.wildLand = war ? 'battlefield' : landOf(/city|farm/.test(t.biome || '') ? t.biome : t.biome || t.region); } return e.wildLand; }
  make(kind, x, z, seed, key, L, ci, cj, own) {
    const r = rng(seed), ids = own || musterOf(kind, r, (s) => this.has(s), Math.max(2, L.max - this.awake()));
    const H = new Herd(kind, ids, x, z, seed, (id) => this.gaitsOf(id), this.env);
    H.cell = key || null; H.ci = ci; H.cj = cj; H.shown = false; H.thinkT = 0; H.acc = 0; H.voiceT = 3 + r() * 14; H.vis = 0; this.herds.push(H); for (const id of new Set(ids)) this.model(id); this.note(`${kind} ${ids.length} at ${Math.round(this.dist(x, z))} m`); return H;
  }
  gaitsOf(id) { const K = this.gait || (this.gait = {}); if (!K[id]) K[id] = gaits(this.world.animals.list.get(id).clips || {}); return K[id]; }
  model(id) {
    let K = this.models.get(id); if (K) return K;
    if (!this.table) { this.table = new Bones(LIMITS.desk.max + 6); this.farDraw = new Far(KINDS.length, LIMITS.desk.max + 6, this.table); this.group.add(this.farDraw.mesh); this.lane = Promise.resolve(this.warm(this.farDraw.mesh)).catch(() => null); }
    K = new SkinHerd(id, { bones: this.table, far: this.farDraw, slot: KINDS.indexOf(id), cap: 14, shadows: !RQ.phone && !!this.world.animals.shadows }); K.idle = 0; this.models.set(id, K); this.group.add(K.group);
    K.building = (this.lane || Promise.resolve()).then(() => (K.gone ? null : this.world.animals.need(id))).then((s) => { if (K.gone) return null; if (!s) throw new Error('no model'); return K.build(s.g, s.clips, () => new Promise((ok) => setTimeout(ok, 24))); }).then(() => (K.gone ? null : this.warm(K.group))).then(() => { K.warm = !K.gone; }).catch((e) => { K.failed = true; (this.bad || (this.bad = new Set())).add(id); this.note(`model ${id}: ${e.message || e}`); console.warn('wild:', id, e); });
    this.lane = K.building; return K;
  }
  warm(root) {
    const c = this.g.c, L = c.looks; if (!c.renderer || !L) return null;
    if (!this.warmer) this.warmer = new ShaderWarmer({ renderer: c.renderer, scene: c.scene, camera: this.camera, target: () => (L.composer ? L.composer.inputBuffer : null) });
    return this.warmer.warm(root, () => new Promise((ok) => setTimeout(ok, 20)));
  }
  // a kind that nobody needs any more gives its memory back after half a minute
  tidy(dt) { for (const [id, K] of this.models) { let used = false; for (const H of this.herds) if (H.m.some((m) => m.id === id)) used = true; K.idle = used ? 0 : K.idle + dt; if (K.idle > 30) { K.dispose(!STREET_ANIMALS.has(id) && !this.townHas(id)); this.models.delete(id); } } if (!this.models.size && this.farDraw) { this.farDraw.dispose(); this.table.dispose(); this.farDraw = this.table = null; } if (!this.flocks.length && this.birds && (this.birdIdle = (this.birdIdle || 0) + dt) > 40) { this.birds.dispose(); this.birds = null; } else if (this.flocks.length) this.birdIdle = 0; }
  townHas(id) { const a = this.world.animals; if (a.free.has(id)) return true; for (const x of a.live.values()) if (x.id === id) return true; return false; }
  clear() { while (this.herds.length) this.drop(this.herds[0]); this.flocks.length = 0; }

  // ------------------------------------------------------------ a herd's turn
  tickHerd(H, dt, L) {
    const d = this.dist(H.cx, H.cz); H.d = d;
    // its models are made while it waits; it is there from the first moment nobody is looking (or past the distance they
    // are drawn at), never out of nothing before his eyes
    if (!H.live) { H.asleep = true; H.shown = false; if (!H.m.every((m) => { const K = this.models.get(m.id); return K && (K.warm || K.failed); })) return;
      if (H.m.some((m) => this.models.get(m.id).failed)) { H.m = H.m.filter((m) => !this.models.get(m.id).failed); H.m.forEach((m, i) => { m.i = i; }); if (!H.m.length) { H.gone = true; return; } } if (!H.forced && this.t > this.freshT && d < L.show * 0.98 && this.seen(H.cx, (this.env.h(H.cx, H.cz) || 2) + 1, H.cz, 14)) return; H.live = true; }
    if (d > L.show + 20 && H.state !== 'flee') { H.asleep = true; H.shown = false; return; }          // asleep: nobody sees it
    H.asleep = false; const he = this.hero, calm = H.state === 'calm' || H.state === 'look';
    const quiet = this.mission() && H.K.temper === 'danger'; const was = he.there; if (quiet) he.there = false;
    H.thinkT += dt; if (H.thinkT >= (d > 70 && calm ? 0.45 : 0.18)) { H.think(H.thinkT, this.env, he); H.thinkT = 0; }
    // out of the picture, or far and calm: it steps every second or third frame, by the time it missed
    H.acc += dt; const every = L.slow && calm ? (d > 60 ? 3 : H.shown ? 1 : 2) : 1; if ((this.frame + (H.seed & 3)) % every === 0) { H.move(H.acc, this.env, he, this.crowd); H.acc = 0; }
    he.there = was;
    if (H.events.length) { for (const e of H.events) this.happened(H, e); H.events.length = 0; }
    if ((H.voiceT -= dt) <= 0) { H.voiceT = 9 + Math.random() * 18; if (d < 70 && H.state === 'calm') { const m = H.m[Math.floor(Math.random() * H.m.length)]; if (!m.dead && /cattle|goats|horses|donkeys|crows/.test(H.kind)) this.voice(H.kind === 'cattle' && Math.random() < 0.5 ? 'cattle_bell' : m.S.call, m, 0.5, 5); } }
  }
  voice(name, m, gain = 0.7, ref = 6, rate = 1, delay = 0) { if (!name) return; const y = this.env.h(m.x, m.z); _v.set(m.x - this.env.ox(), (y === y ? y : 2) + 1, m.z - this.env.oz()); audio.play(name, { pos: _v, gain, ref, prio: 1, rate, delay }); }
  toast(k, secs) { if (this.t - this.toastT < 6) return; this.toastT = this.t; this.g.hud.toast(ww(this.lang(), k), secs); this.lastToast = k; }
  happened(H, e) {
    const L = H.guard >= 0 ? H.m[H.guard] : H.leader(); if (e !== 'look') this.note(`${H.kind}: ${e}`); if (!L) return;
    switch (e) {
      case 'look': if (H.kind === 'deer' && Math.random() < 0.6) this.voice('wild_alarm', L, 0.55, 9); break;
      case 'flee': H.fled = true; if (H.kind === 'deer') this.voice('wild_alarm', L, 0.8, 10); else if (H.kind !== 'jackals') this.voice(L.S.call, L, 0.7, 7); if (L.S.r > 0.3) this.voice('wild_hooves', L, 0.75, 9, L.S.r > 0.5 ? 0.85 : 1.1); break;
      case 'fly': H.fled = true; this.voice('wild_wings', L, 0.9, 8, H.kind === 'vultures' ? 0.7 : 1); if (L.S.call) this.voice(L.S.call, L, 0.6, 7); break;
      case 'howl': for (let i = 0, k = 0; i < H.m.length; i++) if (!H.m[i].dead) this.voice('wild_howl', H.m[i], 0.85, 16, 0.94 + 0.12 * H.m[i].ph, 0.1 + 0.8 * k++); break;
      case 'warn': this.voice('wild_trumpet', L, 1, 16); this.toast('warn', 2.6); if (this.h.buzz) this.h.buzz(30); break;
      case 'warn_again': this.voice('wild_trumpet', L, 0.8, 14, 0.9); break;
      case 'charge': this.voice('wild_trumpet', L, 1, 18, 1.12); this.toastT = -99; this.toast('charge', 2); if (this.h.buzz) this.h.buzz(60); break;
      case 'mock': this.voice('wild_trumpet', L, 0.7, 14, 0.85); break;
      case 'hit': this.trampled(L); break;
      default: break;
    }
  }
  // the elephant reaches him: a hard blow and he is thrown back, out of its way; never more than a third of his life
  trampled(m) {
    const h = this.h, s = this.state; if (h.melee.iframes && h.melee.iframes()) { this.note('dodged'); return; }
    this.g.sys.hurtHero(h.mount.riding || h.mount.driving ? 18 : 30); audio.play('hit_body', { pos: s.pos, gain: 1, ref: 5 });
    if (!h.mount.riding && !h.mount.driving && !h.moves.swim) { _v.set(Math.sin(m.yaw) + Math.cos(m.yaw) * 0.6, 0, Math.cos(m.yaw) - Math.sin(m.yaw) * 0.6); h.moves.dash(_v, 4.2, 0.42); }
    this.note('hit');
  }

  // ------------------------------------------------------------ what he does to them
  // big ones stand in his way (only when he walks into them: he can always step back)
  inWay(p) {
    if (!this.herds.length || !this.group.visible) return null; const x = p.x + this.env.ox(), z = p.z + this.env.oz(), he = this.hero, hx = this.state.pos.x + this.env.ox(), hz = this.state.pos.z + this.env.oz();
    for (const H of this.herds) { if (H.asleep) continue; for (const m of H.m) {
      if (!m.S.solid || m.dead || m.flying) continue; const R = m.S.r + 0.32, L = m.S.len - m.S.r, s = Math.sin(m.yaw), c = Math.cos(m.yaw);
      if ((m.x - x) ** 2 + (m.z - z) ** 2 > (R + L) ** 2) continue;
      const k = clamp((x - m.x) * s + (z - m.z) * c, -L, L), qx = m.x + s * k, qz = m.z + c * k, d = Math.hypot(qx - x, qz - z); if (d >= R) continue;
      const k0 = clamp((hx - m.x) * s + (hz - m.z) * c, -L, L); if (d < Math.hypot(m.x + s * k0 - hx, m.z + c * k0 - hz) - 1e-4) return m.id;
    } } void he; return null;
  }
  blow(at) {
    if (!this.herds.length || this.off()) return 0; const h = this.h, s = this.state, w = at.weapon === 'kick' ? { dmg: [6, 6], reach: 1.1 } : h.weapons.def, reach = w.reach + 0.5, x = this.state.pos.x + this.env.ox(), z = this.state.pos.z + this.env.oz(); let best = null, bd = 1e9, bh = null;
    for (const H of this.herds) { if (H.asleep) continue; for (const m of H.m) {
      if (m.dead || m.alt > 1) continue; const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz), body = m.S.r + (m.S.len - m.S.r) * Math.abs(Math.cos(wrap(Math.atan2(dx, dz) - m.yaw))); if (d - body > reach) continue;
      if (d > 0.4 && (dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) / d < 0.45) continue; if (d - body < bd) { bd = d - body; best = m; bh = H; }
    } }
    if (!best) return 0;
    audio.play('hit_body', { pos: s.pos, gain: 0.7, ref: 4 }); if (h.buzz) h.buzz(20);
    this.strike(bh, best, w.dmg[at.kind === 'heavy' ? 1 : 0] * (at.weapon === 'kick' || w.lethal === false ? 0.5 : 1), x, z, !(at.weapon === 'kick' || w.lethal === false)); return 1;
  }
  // points of a blow or an arrow; bare hands and kicks only drive an animal off
  strike(H, m, points, x, z, deadly) {
    if (!deadly && m.hp - points < 1) points = Math.max(0, m.hp - 1); const r = H.hurt(m, points, x, z);
    this.voice(m.S.call, m, 0.9, 7, 1.1); if (r !== 'dead') return r;
    m.deadAt = this.t; this.note(`killed ${m.id}`); if (m.S.dharma) { const why = /^(cow|bullock|calf)$/.test(m.id) ? 'wild_cow' : 'wild_kill'; this.h.addDharma(m.S.dharma, why); if (this.g.campaign) { this.toastT = -99; this.toast(why, 3); } }          // (the story's Dharma line shows only the number)
    this.carcass = { x: m.x, z: m.z, t: this.t, m }; return r;
  }
  addTargets(out) {
    if (!this.herds.length || !this.group.visible) return out; const ox = this.env.ox(), oz = this.env.oz();
    for (const H of this.herds) { if (H.asleep || H.d > 110) continue; for (const m of H.m) {
      if (m.dead || !(m.y === m.y) || m.y === undefined) continue; if (!m.hits) m.hits = [-1, 1].map((k) => ({ id: 'wild_' + m.id, kind: 'npc', k, centre: V(), radius: 0.3, onHit: (a) => this.arrow(H, m, a) }));
      const up = (UP[m.id] || 0.8) + m.alt, L = m.S.len * 0.42; for (const t of m.hits) { t.radius = Math.max(0.2, m.S.r * 0.95); t.centre.set(m.x + Math.sin(m.yaw) * L * t.k - ox, m.y + up, m.z + Math.cos(m.yaw) * L * t.k - oz); out.push(t); }
    } }
    return out;
  }
  arrow(H, m, a) {
    const he = this.hero, mine = a.owner === 'player'; this.strike(H, m, mine ? 45 : 0, mine ? he.x : m.x - 5, mine ? he.z : m.z, mine);
    if (!m.pin) { m.pin = new THREE.Object3D(); this.group.add(m.pin); } (this.pinned || (this.pinned = [])).push([m, a.mesh]); return true;          // the arrow stays in it (draw())
  }
  // a noise: a fight, a shout, a call (scene metres)
  noise(sx, sz, radius) { const x = sx + this.env.ox(), z = sz + this.env.oz(); for (const H of this.herds) { if (H.asleep || !H.K.noise) continue; if (Math.hypot(H.cx - x, H.cz - z) < Math.min(H.K.noise, radius * 2.2)) H.scare(x, z, 1); } }

  // ------------------------------------------------------------ small birds
  birdsCome(L) {
    if (this.flocks.length >= L.flocks) return; let n = 0; for (const F of this.flocks) n += F.b.length; if (n > L.birds - 4) return;
    const he = this.hero, r = Math.random, hour = this.hour(), can = (k) => hour > FLOCKS[k].hours[0] && hour < FLOCKS[k].hours[1] && !this.flocks.some((F) => F.kind === k), land = this.landAt(he.x, he.z); if (!land) return;
    // vultures over a dead animal (after a while), or turning over the old battlefield
    const c = this.carcass; if (c && this.t - c.t > 240) this.carcass = null;
    if (can('vulture') && ((c && this.t - c.t > 14) || (land === 'battlefield' && r() < 0.5))) { const x = c ? c.x : he.x + (r() - 0.5) * 160, z = c ? c.z : he.z + (r() - 0.5) * 160, y = this.env.h(x, z); if (y === y) { this.flock('vulture', 'soar', x, y + 34 + r() * 14, z); return; } }
    if (c && this.t - c.t > 30 && this.has('vulture') && activity('day', hour) > 0.5 && !this.herds.some((H) => H.kind === 'vultures') && this.dist(c.x, c.z) > 32 && !this.seen(c.x, c.m.y || 2, c.z, 8) && this.awake() < L.max - 2) { this.make('vultures', c.x + 1.6, c.z + 1.2, hash(c.x, c.z), null, L); return; }
    // white egrets walk with grazing cattle
    if (can('egret')) for (const H of this.herds) if (H.kind === 'cattle' && H.state === 'calm' && !H.birds && H.d > 25 && (!H.shown || H.d > L.show * 0.7 || this.t < this.freshT)) { H.birds = true; const y = this.env.h(H.cx, H.cz); if (y === y && this.env.free(H.cx + 3, H.cz + 3, 0.3)) { const F = this.flock('egret', 'ground', H.cx + 3, y, H.cz + 3); F.host = H; return; } }
    if (can('parakeet') && land !== 'battlefield' && r() < 0.05) { const a = r() * TAU, d = r() < 0.5 ? 1 : -1, x = he.x + Math.sin(a) * 25 - Math.cos(a) * d * 130, z = he.z + Math.cos(a) * 25 + Math.sin(a) * d * 130, y = this.env.h(he.x, he.z); if (y === y && !this.seen(x, y + 16, z, 6)) { this.flock('parakeet', 'pass', x, y + 13 + r() * 5, z, Math.atan2(Math.cos(a) * d, -Math.sin(a) * d)); return; } }
    // mynas (and egrets on wet ground) pecking in the open
    if (r() < 0.35 || this.t < this.freshT) { const a = r() * TAU, d = 35 + r() * 45, x = he.x + Math.sin(a) * d, z = he.z + Math.cos(a) * d, y = this.env.h(x, z); if (!(y === y) || !this.env.free(x, z, 1.5) || !this.env.open(x, z) || this.env.fire(x, z) < 12) return; if (this.seen(x, y, z, 5) && this.t > this.freshT) return; const kind = this.env.water(x, z, 34) && can('egret') ? 'egret' : 'myna'; if (can(kind) && this.env.town(x, z) > (kind === 'myna' ? 18 : 60)) this.flock(kind, 'ground', x, y, z); }
  }
  flock(kind, how, x, y, z, dir) { const F = new Flock(kind, how, x, y, z, hash(x, z, this.frame), dir); const L = this.L || this.limits(); let n = 0; for (const o of this.flocks) n += o.b.length; F.b.length = Math.max(2, Math.min(F.b.length, L.birds - n)); this.flocks.push(F); if (!this.birds) { this.birds = new Birds(LIMITS.desk.birds); this.group.add(this.birds.mesh); this.warm(this.birds.mesh); } this.note(`${kind} ${how} ${F.b.length} at ${Math.round(this.dist(x, z))} m`); return F; }
  tickFlock(F, dt, L) {
    const he = this.hero, d = this.dist(F.x, F.z); F.d = d;
    if (F.how === 'ground') {
      if (F.host) { if (F.host.state === 'flee' || !this.herds.includes(F.host)) F.host = null; else if (this.herds.includes(F.host)) { F.x += (F.host.cx + 3 - F.x) * Math.min(1, dt * 0.05); F.z += (F.host.cz + 3 - F.z) * Math.min(1, dt * 0.05); } }
      let near = 1e9; for (const b of F.b) near = Math.min(near, this.dist(b.x, b.z)); let fright = he.there && near < F.F.notice[he.how];
      if (!fright) for (const H of this.herds) if (H.state === 'flee' && Math.hypot(H.cx - F.x, H.cz - F.z) < 22) { fright = true; break; }
      if (fright) { F.start(he.x, he.z, F.flights < 2 ? this.landing(F) : null); this.birdSound(F); }
    }
    if (F.how === 'up' || F.how === 'pass') { const g = this.env.h(F.x, F.z); if (F.y < g + 4 && !(F.to && Math.hypot(F.to.x - F.x, F.to.z - F.z) < 25)) F.y += Math.min(g + 4 - F.y, 8 * dt); }          // (over the hills, not through them)
    F.update(dt, this.env);
    if (F.how === 'soar' && (this.hour() > 18.2 || d > 420)) F.gone = true;
    if (F.gone || (F.how !== 'soar' && d > L.show * 1.25) || (this.hour() > 19.2 && F.how === 'ground' && d > 40)) { if (F.how === 'soar' && F.b.some((b) => this.seen(b.x, b.y, b.z, 2))) { F.y += 3 * dt; if (F.y < 130) return; } this.flocks.splice(this.flocks.indexOf(F), 1); }
    if (F.how === 'pass' && !F.called && d < 45) { F.called = true; this.birdSound(F); }
  }
  birdSound(F) { _v.set(F.x - this.env.ox(), F.y + 1, F.z - this.env.oz()); if (F.how === 'up') audio.play('wild_wings', { pos: _v, gain: 0.8, ref: 7, rate: F.F.size > 0.25 ? 0.75 : 1.2 }); if (F.F.call) audio.play(F.F.call, { pos: _v, gain: 0.6, ref: 8 }); }
  landing(F) { const he = this.hero, a0 = Math.atan2(F.x - he.x, F.z - he.z); for (let k = 0; k < 6; k++) { const a = a0 + (Math.random() - 0.5) * 2, d = 45 + Math.random() * 40, x = F.x + Math.sin(a) * d, z = F.z + Math.cos(a) * d, y = this.env.h(x, z); if (y === y && this.env.free(x, z, 1.2) && this.env.open(x, z) && this.dist(x, z) > 40) return { x, y, z }; } return null; }

  // ------------------------------------------------------------ the picture
  draw(dt, L) {
    const cam = this.camera.position, ox = this.env.ox(), oz = this.env.oz(), near = this.near; if (!this.blobs) { this.blobs = new Blobs(40); this.group.add(this.blobs.mesh); }
    for (const K of this.models.values()) if (K.ready) K.begin(); if (this.farDraw) this.farDraw.begin(); this.blobs.begin(); near.length = 0; let shown = 0;
    if (this.pinned && this.pinned.length) { for (const [m, mesh] of this.pinned) if (m.pin) { this.matrix(m, ox, oz); m.pin.matrix.copy(_m); m.pin.matrixAutoUpdate = false; m.pin.updateMatrixWorld(true); m.pin.attach(mesh); } this.pinned.length = 0; }
    for (const H of this.herds) {
      H.shown = false; if (H.asleep) continue;
      for (const m of H.m) {
        const K = this.models.get(m.id); if (!K || !K.ready || !K.warm) continue;
        if (m.row === undefined) { m.row = this.table.row(); if (m.row < 0) { m.row = undefined; continue; } }
        this.animate(m, K, dt);
        const dx = m.x - ox - cam.x, dz = m.z - oz - cam.z, d = Math.hypot(dx, dz); m.camD = d; m.lod = -1;
        if (d > L.show || (m.flying && m.alt > 45)) continue; this.groundY(m, dt); if (!(m.y === m.y)) continue;
        this.sph.center.set(m.x - ox, m.y + m.alt + 1, m.z - oz); this.sph.radius = m.S.len + 0.8; if (!this.fr.intersectsSphere(this.sph)) continue;
        near.push(m); m.H = H; shown++; H.shown = true;
      }
    }
    // the few nearest get the model's own steps, all others the light one
    near.sort(byNear); let n0 = 0, n1 = 0;
    for (const m of near) {
      const K = this.models.get(m.id), d = m.camD; let k = 2; const keep = m.was === 0 ? 1.15 : 1, keep1 = m.was === 1 ? 1.12 : 1;
      if (d < L.lod0 * keep && n0 < L.n0) { k = 0; n0++; } else if (d < L.lod1 * keep1 && n1 < L.n1) { k = 1; n1++; } m.was = k;
      // the bones: every frame near by, every second or third far off
      const every = d < 18 ? 1 : d < 45 ? 2 : 3; if (m.posed === undefined || (this.frame + m.row) % (L.slow ? every : Math.min(2, every)) === 0) { this.pose(m, K); m.posed = true; }
      this.matrix(m, ox, oz); const f = clamp((L.show - d) / (L.show * 0.2), 0, 1); m.vis = Math.min(1, (m.vis ?? 1) + dt); if (k < 2 || f > 0.02) K.put(k, m.row, _m, k === 2 ? f : 1, 1 + (m.ph - 0.5) * 2 * m.S.tint);
      if (m.pin) { m.pin.matrix.copy(_m); m.pin.matrixAutoUpdate = false; m.pin.updateMatrixWorld(true); }
      if (d < 48 && !m.flying) { const s = m.S, near = Math.min(1, (48 - d) / 10);          // (they shrink away towards 48 m, so a far herd is one draw)
        _e.set(-m.pitch, m.yaw, 0); _q.setFromEuler(_e); _b.compose(_p.set(m.x - ox, m.y + 0.04, m.z - oz), _q, _s.set((s.r * 2.6 + (m.dead ? s.r * 2 * m.fall : 0)) * near, 1, s.len * 2.3 * near)); this.blobs.put(_b); }
    }
    for (const K of this.models.values()) if (K.ready) K.end(); if (this.farDraw) { this.farDraw.end(); this.table.end(); } this.blobs.end(); this.shown = shown;
    if (this.birds) {
      this.birds.begin();
      for (const F of this.flocks) for (const b of F.b) {
        const d = Math.hypot(b.x - ox - cam.x, b.z - oz - cam.z), far = F.kind === 'vulture' ? 480 : L.show; if (d > far) continue; this.sph.center.set(b.x - ox, b.y, b.z - oz); this.sph.radius = 1; if (!this.fr.intersectsSphere(this.sph)) continue;
        const v = Math.hypot(b.vx, b.vz), s = F.F.size * b.k * clamp((far - d) / (far * 0.15), 0, 1); _e.set(b.shut > 0.5 ? 0 : -Math.atan2(b.vy, Math.max(2, v)) * 0.6, b.yaw, -b.bank); _q.setFromEuler(_e); _m.compose(_p.set(b.x - ox, b.y, b.z - oz), _q, _s.set(s, s, s)); this.birds.put(_m, F.F, b.beat, b.shut, b.neck, F.F.leg);
      }
      this.birds.end();
    }
  }
  // the ground under it and how it slopes along the body
  groundY(m, dt) {
    if (m.y !== undefined && (m.dead || (m.x === m.gx && m.z === m.gz && m.yaw === m.ga && m.still > 20 && m.still % 40))) { m.still++; return m.y; } m.still = m.x === m.gx && m.z === m.gz && m.yaw === m.ga ? (m.still || 0) + 1 : 0; m.gx = m.x; m.gz = m.z; m.ga = m.yaw; const l = m.S.len * 0.65, s = Math.sin(m.yaw) * l, c = Math.cos(m.yaw) * l, a = this.env.h(m.x + s, m.z + c), b = this.env.h(m.x - s, m.z - c); let y = (a + b) / 2, p = Math.atan2(a - b, 2 * l); if (!(y === y)) { y = this.env.h(m.x, m.z); p = 0; } if (!(y === y)) { if (m.y === undefined) m.y = NaN; return NaN; }
    if (m.y === undefined || !(m.y === m.y)) { m.y = y; m.pitch = p; } else { const k = Math.min(1, dt * 12); m.y += (y - m.y) * k; if (Math.abs(y - m.y) > 0.6) m.y = y; m.pitch += (clamp(p, -0.5, 0.5) - m.pitch) * k; } return m.y;
  }
  matrix(m, ox, oz) {
    const f = m.dead ? smooth(m.fall) : 0; _e.set(-(m.pitch || 0), m.yaw, 0); _q.setFromEuler(_e); if (f) { _q2.setFromAxisAngle(_w.set(0, 0, 1), f * 1.48 * (m.ph > 0.5 ? 1 : -1)); _q.multiply(_q2); }
    const k = 0.95 + m.ph * 0.1; _m.compose(_p.set(m.x - ox, (m.y || 0) + m.alt + f * m.S.r * 0.72, m.z - oz), _q, _s.set(k, k, k));
  }
  // which clip, how far in it, and the change from the last one
  animate(m, K, dt) {
    let want, rate = 1; const C = K.clips;
    if (m.fresh) { m.fresh = false; m.clip2 = undefined; if (ONCE[m.act]) m.once = true; }
    if (m.dead) { want = m.clip || 'idle'; rate = 0; } else if (m.v > 0.12 && !m.flying) { const g = m.act === 'charge' && C.charge && m.v > 3 ? CHARGE(C) : gaitAt(m.G, m.v, m.clip); want = g.clip; rate = clamp(m.v / g.v, 0.35, 2); m.once = false; } else if (Math.abs(m.turn || 0) > 0.25 && !m.flying) { want = C.walk ? 'walk' : 'idle'; rate = 0.75; m.once = false; } else { const list = CLIPS[m.act] || CLIPS.idle; want = 'idle'; for (const c of list) if (C[c]) { want = c; break; } }
    if (!C[want]) want = C.idle ? 'idle' : Object.keys(C)[0];
    if (want !== m.clip || (m.once && m.onceOf !== m.act)) {
      const a = C[m.clip], b = C[want]; m.from = m.clip || want; m.fromT = m.clipT || 0; m.fade = m.clip ? 1 : 0; const gait = a && b && a.speed > 0 && b.speed > 0; m.clipT = !b.loop ? 0 : gait ? ((m.clipT || 0) / a.dur) * b.dur : m.ph * b.dur; m.clip = want; m.fadeFor = m.flying ? 0.12 : m.v > 2 ? 0.16 : 0.34; m.onceOf = m.act;
    }
    const c = C[m.clip]; m.clipT += dt * rate; if (c.loop) m.clipT %= c.dur; else if (m.clipT >= c.dur) { m.clipT = c.dur; m.once = false; if (m.act === m.onceOf && !m.flying) m.act = 'idle'; }
    if (m.fade > 0) { m.fade = Math.max(0, m.fade - dt / m.fadeFor); const a = C[m.from]; m.fromT += dt * rate; if (a.loop) m.fromT %= a.dur; else m.fromT = Math.min(m.fromT, a.dur); }
  }
  pose(m, K) { K.pose(m.row, m.clip, m.clipT, m.from, m.fromT, smooth(m.fade)); }

  // ------------------------------------------------------------ for the tests: window.__preview.wild
  testApi() {
    const W = this, abs = (H) => ({ kind: H.kind, state: H.state, n: H.m.length, alive: H.alive(), d: Math.round(H.d ?? W.dist(H.cx, H.cz)), shown: H.shown, asleep: !!H.asleep, km: [+(H.cx / 1000).toFixed(4), +(-H.cz / 1000).toFixed(4)], m: H.m.map((m) => ({ id: m.id, clip: m.clip, act: m.act, v: +m.v.toFixed(2), d: +W.dist(m.x, m.z).toFixed(1), lod: m.was, dead: m.dead, hp: m.hp, y: m.y })) });
    return {
      on: (v = true) => { W.on = v; W.fresh(); return W.on; }, still: (v = true) => { W.still = v; }, blind: (v = true) => { W.blind = v; }, clear: () => { W.clear(); },
      state: () => ({ on: W.on, off: W.off(), t: +W.t.toFixed(1), awake: W.awake(), shown: W.shown || 0, herds: W.herds.map(abs), flocks: W.flocks.map((F) => ({ kind: F.kind, how: F.how, n: F.b.length, d: Math.round(W.dist(F.x, F.z)), y: +F.y.toFixed(1) })), models: [...W.models].map(([id, K]) => ({ id, ready: K.ready && !!K.warm, bakeMs: +K.bakeMs.toFixed(1), tris: K.tris, failed: !!K.failed, now: K.counts.slice() })), species: Object.keys(SPECIES).filter((s) => W.has(s)), loaded: [...W.world.animals.src.keys()], ms: +W.ms.toFixed(3), msMax: +(W.msMax || 0).toFixed(2), rays: W.env.rays, toast: W.lastToast || null, log: W.log.slice(), hero: { ...W.hero } }),
      // a herd put down `d` metres off at `deg` from where he looks (0 ahead, 90 to his right), on the nearest good ground
      put: (kind, d = 25, deg = 0, ids = null) => { const a = W.state.camYaw - THREE.MathUtils.degToRad(deg); let spot = null; for (let k = 0; k < 60 && !spot; k++) { const b = a + (k % 2 ? 1 : -1) * Math.floor(k / 2) * 0.09, x = W.hero.x + Math.sin(b) * d, z = W.hero.z + Math.cos(b) * d; if (W.env.free(x, z, 1.2)) spot = [x, z]; } if (!spot) return null; const H = W.make(kind, spot[0], spot[1], 77 + W.herds.length, null, W.limits()); if (ids) { W.herds.pop(); const H2 = new Herd(kind, ids, spot[0], spot[1], 78, (id) => W.gaitsOf(id), W.env); H2.shown = false; H2.thinkT = 0; H2.acc = 0; H2.voiceT = 9; W.herds.push(H2); for (const id of new Set(ids)) W.model(id); H2.forced = true; return abs(H2); } H.forced = true; return abs(H); },
      birds: (kind, how = 'ground', d = 20, deg = 0, up = 0) => { const a = W.state.camYaw - THREE.MathUtils.degToRad(deg), x = W.hero.x + Math.sin(a) * d, z = W.hero.z + Math.cos(a) * d; const F = W.flock(kind, how, x, W.env.h(x, z) + up, z, a + 1.57); return { kind, how, n: F.b.length }; },
      ready: () => [...W.models.values()].every((K) => (K.ready && K.warm) || K.failed), hit: (i = 0, j = 0, points = 99) => W.strike(W.herds[i], W.herds[i].m[j], points, W.hero.x, W.hero.z, true),
      scare: (i = 0) => W.herds[i].scare(W.hero.x, W.hero.z, 0), hold: (secs) => { W.herds.forEach((H) => { H.homeT = secs; }); }, at: (i, j) => { const m = W.herds[i].m[j]; return { x: m.x - W.env.ox(), y: m.y, z: m.z - W.env.oz(), yaw: m.yaw }; },
      // every animal awake: is it on the land, off trees and walls, on its feet?
      check: () => { const bad = []; let feet = 0; for (const H of W.herds) for (const m of H.m) { if (m.gone || m.flying || H.asleep || m.dead) continue; if (!W.env.free(m.x, m.z, m.S.r * 0.85)) bad.push([H.kind, m.id, 'in something']); if (m.y !== undefined) { const p = V(m.x - W.env.ox(), 0, m.z - W.env.oz()), E2 = W.env.tile(m.x, m.z), y = E2 && E2.land ? W.env.landH(E2, m.x, m.z) : W.world.heightAt(p, false); if (y !== null) feet = Math.max(feet, Math.abs(y - m.y)); } } return { bad, feet: +feet.toFixed(3) }; },
      plans: (hour) => { const out = {}; const L = W.limits(); void L; for (const e of W.world.tiles.values()) for (let i = Math.floor(e.tile.x * 8); i < e.tile.x * 8 + 8; i++) for (let j = -e.tile.y * 8 - 8; j < -e.tile.y * 8; j++) { const p = cellPlan(i, j, { seed: W.seed, day: W.day(), hour, land: W.tileLand(e), has: (s) => W.has(s) }); if (!p) continue; let got = 'none'; for (const k of p.kinds) if (fits(k, p.x, p.z, W.env) === true) { got = k; break; } const T = (out[e.tile.id] = out[e.tile.id] || { land: W.tileLand(e), at: [] }); T[got] = (T[got] || 0) + 1; if (got !== 'none') T.at.push([got, +(p.x / 1000).toFixed(3), +(-p.z / 1000).toFixed(3)]); } return out; },
      memory: () => ({ ...W.g.c.renderer.info.memory }), noise: (r) => W.noise(W.state.pos.x + 5, W.state.pos.z, r), _wild: W,
    };
  }
}
const byNear = (a, b) => a.camD - b.camD;
const smooth = (x) => x * x * (3 - 2 * x);
const ONCE = { trumpet: 1, howl: 1, takeoff: 1 };
let chargeGait = null; const CHARGE = (C) => { if (!chargeGait || chargeGait.C !== C) chargeGait = { C, clip: 'charge', v: C.charge.speed || 5.6 }; return chargeGait; };
