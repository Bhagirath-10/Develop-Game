// The painted map of a built tile (the radar, src/ui/radar.js, and the pause map, src/ui/map.js): a clean top-down
// game map made once per tile from what the world already holds, not the tile's photo (that one read as a grey grid
// on a phone).  Ground colour by the tile's own ground colours and height (a soft hill shade, water under the river
// line), the fields, yards and roads of the static town mesh, the houses from their roofs and walls (the solid parts
// the collider is made of), the school's huts, fences and footpaths, the river, and the trees as round crowns.
// Painted a few ms at a time after the tile has loaded (time-sliced like the GPS planner): nothing at load, nothing
// per frame once it is done.  One picture per tile: 1024 px for a town tile, 512 px for open country.
import { RQ } from '../render/quality.js';
import * as THREE from 'three';
import { PATHS as SCHOOL_PATHS } from '../school.js';

const WATER_Y = 0.65;                      // the river's surface (tile_build.py)
const TREE_R = [7.7, 7.2, 5.0, 4.8, 6.3, 5.3, 3.7, 2.4];   // crown radius of the tile tree models at scale 1 (world.js)
// the palette (sRGB): warm, readable on a small screen, a little like a painted campaign map
const C = {
  water: '#4f8fa8', waterDeep: '#3f7b96', waterEdge: 'rgba(30,60,70,0.55)',
  field: '#a9ad62', fieldLine: 'rgba(90,96,40,0.35)', yard: '#d3bf93', road: '#efe2c2', roadEdge: 'rgba(70,48,24,0.75)',
  path: 'rgba(232,214,170,0.9)', wall: '#7d5f45', roofThatch: '#b4925a', roofTile: '#b0603f', roofLime: '#ddd2bb', fence: 'rgba(80,58,34,0.9)',
  tree: '#4d6a32', treeHi: 'rgba(150,180,90,0.45)', bush: '#5f7a3a', shadow: 'rgba(25,18,10,0.45)',
};
const ROOF = { thatch: C.roofThatch, tile: C.roofTile, lime: C.roofLime, dress_thatch: C.roofThatch };
const WALL = new Set(['mud', 'brick', 'earthwork', 'stone', 'dress_mud', 'dress_stone']);
const WATERS = new Set(['river', 'water', 'moat']);
let current = null;
export function tileMaps() { return current; }

export class TileMapPainter {
  constructor(world, manifest) {
    this.w = world; this.m = manifest;
    this.maps = new Map();               // tile id -> { cv, job, done, ms }
    this.stats = { painted: 0, ms: 0, lastMs: 0 };
    current = this;
  }
  // the finished picture of a tile (or the one being painted, once its ground is down), else null
  get(id) { const r = this.maps.get(id); return r && r.shown ? r.cv : null; }
  done(id) { const r = this.maps.get(id); return !!(r && r.done); }
  // work for `budgetMs` on the pictures of the loaded tiles, the tile under the hero first
  pump(budgetMs, near) {
    const t0 = performance.now();
    if (this.w.tiles.size === this.stats.painted && this.maps.size === this.stats.painted) return false;     // all done (the usual frame)
    // (the pictures of tiles let go are let go too)
    for (const [id, r] of this.maps) if (!this.w.tiles.has(id)) { if (r.done) this.stats.painted--; this.maps.delete(id); }
    for (const e of this.w.tiles.values()) {
      const r = this.maps.get(e.tile.id);
      // a tile loaded again (its entry is new): painted again from its new meshes
      if (!r || r.e !== e) { if (r && r.done) this.stats.painted--; this.maps.set(e.tile.id, { e, cv: null, job: null, done: false, shown: false, ms: 0 }); }
    }
    const open = [...this.maps.values()].filter((r) => !r.done);
    if (!open.length) return false;
    if (near) open.sort((a, b) => dist(a.e.tile, near) - dist(b.e.tile, near));
    for (const r of open) {
      if (!r.job) r.job = this.paint(r);
      while (performance.now() - t0 < budgetMs) {
        const s0 = performance.now();
        const x = r.job.next(); r.ms += performance.now() - s0;
        if (x.done) { r.done = true; r.shown = true; this.stats.painted++; this.stats.ms += r.ms; this.stats.lastMs = r.ms; break; }
      }
      if (performance.now() - t0 >= budgetMs) break;
    }
    return true;
  }
  // the painting goes on in the page's idle time as well (between frames), the tile nearest `near` first
  idle(near) {
    this.nearKm = near;
    if (this.idleOn || typeof requestIdleCallback !== 'function') return;
    this.idleOn = true;
    const go = (dl) => {
      const more = this.pump(Math.max(1, Math.min(12, dl.timeRemaining() - 1)), this.nearKm);
      if (more) requestIdleCallback(go, { timeout: 1000 }); else this.idleOn = false;
    };
    requestIdleCallback(go, { timeout: 1000 });
  }
  // every tile now (the tests, the pause map opened before the radar painted)
  finish(ms = 4000) { const t0 = performance.now(); while (this.pump(50) && performance.now() - t0 < ms); }

  * paint(r) {
    const e = r.e, t = e.tile;
    const big = (t.counts && t.counts.buildings > 0) || (t.settlements && t.settlements.length);
    const N = (big ? 1024 : 512) * (RQ.low ? 0.75 : 1), k = N / 1000;
    const cv = r.cv = document.createElement('canvas'); cv.width = cv.height = N;
    const x = cv.getContext('2d');
    x.lineJoin = 'round'; x.lineCap = 'round';
    yield* this.ground(e, x, N);
    r.shown = true; yield;
    // tile metres (x east, y north) -> pixels
    const P = (ex, ny) => [ex * k, (1000 - ny) * k];
    const place = e.place || {};
    // fields (placements): soft patches with furrows, under the town's own crop mesh
    for (const f of place.fields || []) {
      const [cx, cy] = P(f.pos[0], f.pos[1]); const w = f.size[0] * k, h = f.size[1] * k;
      x.save(); x.translate(cx, cy); x.rotate(-(f.rot || 0));
      x.fillStyle = C.field; x.globalAlpha = 0.85; x.fillRect(-w / 2, -h / 2, w, h); x.globalAlpha = 1;
      x.strokeStyle = C.fieldLine; x.lineWidth = 1; x.beginPath();
      for (let s = -w / 2 + 3; s < w / 2; s += Math.max(3, 4 * k)) { x.moveTo(s, -h / 2 + 1); x.lineTo(s, h / 2 - 1); }
      x.stroke(); x.restore();
    }
    yield;
    // the static town mesh and the dressed place, by material, top-down
    const groups = new Map();
    const add = (name, mesh) => { let g = groups.get(name); if (!g) groups.set(name, (g = [])); g.push(mesh); };
    const st = e.group.getObjectByName('static');
    if (st) st.traverse((o) => { if (o.isMesh && !o.userData.chunk && o.geometry) add(o.material.name || 'mud', o); });
    if (e.dressed && e.dressed.root) e.dressed.root.traverse((o) => { if (o.isMesh && o.geometry) add(o.name || o.material.name, o); });
    e.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(e.group.matrixWorld).invert();
    const fillMeshes = function* (names, style, opts = {}) {
      x.fillStyle = style;
      if (opts.shadow) { x.shadowColor = opts.shadow; x.shadowBlur = opts.blur ?? 0; x.shadowOffsetX = opts.dx ?? 0; x.shadowOffsetY = opts.dy ?? 0; }
      for (const n of names) for (const mesh of groups.get(n) || []) yield* tris(mesh, inv, k, x, opts.minArea ?? 0.04);
      x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetX = 0; x.shadowOffsetY = 0;
    };
    yield* fillMeshes(['river', 'water', 'moat'], C.water, { shadow: C.waterEdge, blur: 3 });
    yield* fillMeshes(['crop'], C.field);
    yield* fillMeshes(['yard'], C.yard);
    // footpaths of the school of arms (src/school.js)
    const poi = (this.m.pois || []).find((p) => p.id === 'school_of_arms');
    if (poi && e.dressed && SCHOOL_PATHS) {
      const o = [(poi.pos_km[0] - t.x) * 1000, (poi.pos_km[1] - t.y) * 1000];
      x.strokeStyle = C.path;
      for (const p of SCHOOL_PATHS) {
        x.lineWidth = Math.max(1.5, p.w * k * 1.3); x.globalAlpha = p.a ?? 1; x.beginPath();
        p.pts.forEach(([pe, pn], i) => { const [a, b] = P(o[0] + pe, o[1] + pn); if (i) x.lineTo(a, b); else x.moveTo(a, b); }); x.stroke();
      }
      x.globalAlpha = 1;
    }
    yield* fillMeshes(['road'], C.road, { shadow: C.roadEdge, blur: 2.5 });
    // houses: the walls, then the roofs over them with a small shadow (to the south-east: lit from the north-west)
    const names = [...groups.keys()];
    yield* fillMeshes(names.filter((n) => WALL.has(n)), C.wall, { shadow: C.shadow, blur: 2, dx: 1.5, dy: 1.5, minArea: 0.25 });
    for (const n of names.filter((n) => ROOF[n])) yield* fillMeshes([n], ROOF[n], { shadow: C.shadow, blur: 2, dx: 1.5, dy: 1.5, minArea: 0.2 });
    // the school's fences: thin rope lines
    if (place.dressFences) {
      x.strokeStyle = C.fence; x.lineWidth = Math.max(1, 0.35 * k * 2);
      for (const run of place.dressFences) { x.beginPath(); run.forEach(([fx, fy], i) => { const [a, b] = P(fx, fy); if (i) x.lineTo(a, b); else x.moveTo(a, b); }); x.stroke(); }
    }
    // the dressed place's small solids (dummies, the well, racks): dots
    x.fillStyle = C.wall;
    for (const s of place.dressSolids || []) if (s.r < 1.6) { const [a, b] = P(s.x, s.y); x.beginPath(); x.arc(a, b, Math.max(1, s.r * k), 0, Math.PI * 2); x.fill(); }
    yield;
    // trees: round crowns with a shadow and a light edge (lit from the north-west)
    const trees = place.trees || [];
    for (let pass = 0; pass < 3; pass++) {
      x.fillStyle = pass === 0 ? C.shadow : pass === 1 ? C.tree : C.treeHi;
      x.beginPath();
      for (const tr of trees) {
        const m = Math.min(tr.model ?? 0, TREE_R.length - 1);
        const rr = Math.max(1.2, TREE_R[m] * 0.62 * (tr.size || 1) * 0.62 * k);
        const [a, b] = P(tr.pos[0], tr.pos[1]);
        const dx = pass === 0 ? rr * 0.35 : pass === 2 ? -rr * 0.25 : 0, rad = pass === 2 ? rr * 0.55 : rr;
        x.moveTo(a + dx + rad, b + dx); x.arc(a + dx, b + dx, rad, 0, Math.PI * 2);
      }
      x.fill();
      if (pass === 1) yield;
    }
    for (const d of place.dressTrees || []) { const [a, b] = P(d.x, d.y); x.fillStyle = C.tree; x.beginPath(); x.arc(a, b, d.r * k, 0, Math.PI * 2); x.fill(); }
    // houses that reach over the edge (the palace stands on two pieces, its walls belong to one): each two pictures that
    // meet give each other what hangs over, whichever is painted last
    r.painted = true; r.met = new Set();
    for (const o of this.maps.values()) {
      if (o === r || !o.painted || o.met.has(r) || r.met.has(o) || Math.max(Math.abs(o.e.tile.x - t.x), Math.abs(o.e.tile.y - t.y)) > 1) continue;
      o.met.add(r); r.met.add(o); yield* this.over(o.e, r); yield* this.over(r.e, o);
    }
  }
  // what of e's houses stands on the ground of r's picture
  * over(e, r) {
    const st = e.group.getObjectByName('static'); if (!st || !r.cv) return; const N = r.cv.width, k = N / 1000, x = r.cv.getContext('2d'), by = new Map();
    st.traverse((o) => { const n = o.isMesh && !o.userData.chunk && o.geometry && (o.material.name || 'mud'); if (n && (WALL.has(n) || ROOF[n])) by.set(n, [...(by.get(n) || []), o]); });
    e.group.updateMatrixWorld(true); r.e.group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(r.e.group.matrixWorld).invert();
    x.shadowColor = C.shadow; x.shadowBlur = 2; x.shadowOffsetX = x.shadowOffsetY = 1.5;
    for (const [n, l] of [...by].sort((a, b) => !!ROOF[a[0]] - !!ROOF[b[0]])) { x.fillStyle = ROOF[n] || C.wall; for (const mesh of l) yield* tris(mesh, inv, k, x, ROOF[n] ? 0.2 : 0.25, N); }
    x.shadowColor = 'transparent'; x.shadowBlur = x.shadowOffsetX = x.shadowOffsetY = 0;
  }

  // the ground: the tile's own ground colours (brighter, a little more colour), a soft hill shade, water below the river line
  * ground(e, x, N) {
    const G = 96;
    // the tile's ground colours (its _ground.bin, sRGB bytes on the tile's height grid; the page fetched it at load,
    // so this comes from the cache): the PBR tiles' layer colours are not ground colours a map can use
    let bin = null, waiting = !!(e.tile.ground && this.w.base);
    if (waiting) fetch(this.w.base + e.tile.ground).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { bin = b ? new Uint8Array(b) : null; }, () => {}).finally(() => { waiting = false; });
    while (waiting) yield;
    const sumC = new Float32Array(G * G * 3), sumH = new Float32Array(G * G), cnt = new Float32Array(G * G);
    const meshes = [];
    if (e.ground) meshes.push(e.ground);
    const layers = e.group.getObjectByName('ground_layers');
    if (layers) layers.traverse((o) => { if (o.isMesh && o !== e.ground) meshes.push(o); });
    e.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(e.group.matrixWorld).invert(); const m = new THREE.Matrix4(); const v = new THREE.Vector3();
    const base = new THREE.Color(biomeColour(e.tile.biome));      // (linear, as the vertex colours)
    for (const mesh of meshes.slice(0, 1)) {
      const g = mesh.geometry, pos = g.attributes.position, col = g.attributes.color; if (!pos) continue;
      m.multiplyMatrices(inv, mesh.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        const cx = Math.floor(v.x / 1000 * G), cy = Math.floor(-v.z / 1000 * G);
        if (cx < 0 || cy < 0 || cx >= G || cy >= G) continue;
        const c = cy * G + cx; cnt[c]++; sumH[c] += v.y;
        if (col) { sumC[c * 3] += col.getX(i); sumC[c * 3 + 1] += col.getY(i); sumC[c * 3 + 2] += col.getZ(i); }
        else { sumC[c * 3] += base.r; sumC[c * 3 + 1] += base.g; sumC[c * 3 + 2] += base.b; }
      }
    }
    if (bin && e.tile.grid_n) {
      const n = e.tile.grid_n, step = e.tile.grid_m || 1000 / (n - 1);
      if (bin.length >= n * n * 3) for (let cy = 0; cy < G; cy++) for (let cx = 0; cx < G; cx++) {
        const c = cy * G + cx; const k = cnt[c] || 1;
        const i = Math.min(n - 1, Math.round(((cx + 0.5) * 1000 / G) / step)), j = Math.min(n - 1, Math.round(((cy + 0.5) * 1000 / G) / step)), o = (j * n + i) * 3;
        for (let q = 0; q < 3; q++) sumC[c * 3 + q] = toLinear(bin[o + q] / 255) * k;
      }
    }
    yield;
    // empty cells take their neighbours' (a coarse ground mesh)
    for (let pass = 0; pass < 6; pass++) {
      let empty = 0;
      for (let c = 0; c < G * G; c++) {
        if (cnt[c]) continue; empty++;
        const cx = c % G, cy = (c / G) | 0; let n = 0, h = 0, r = 0, gg = 0, b = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= G || Y >= G) continue; const d = Y * G + X; if (!cnt[d] || cnt[d] < 0) continue;
          n++; h += sumH[d] / cnt[d]; r += sumC[d * 3] / cnt[d]; gg += sumC[d * 3 + 1] / cnt[d]; b += sumC[d * 3 + 2] / cnt[d];
        }
        if (n) { cnt[c] = -1; sumH[c] = h / n; sumC[c * 3] = r / n; sumC[c * 3 + 1] = gg / n; sumC[c * 3 + 2] = b / n; }
      }
      for (let c = 0; c < G * G; c++) if (cnt[c] < 0) cnt[c] = 1;
      if (!empty) break;
    }
    const H = (cx, cy) => { cx = Math.max(0, Math.min(G - 1, cx)); cy = Math.max(0, Math.min(G - 1, cy)); const c = cy * G + cx; return cnt[c] ? sumH[c] / cnt[c] : WATER_Y + 1; };
    const small = document.createElement('canvas'); small.width = small.height = G;
    const sx = small.getContext('2d'); const img = sx.createImageData(G, G); const d = img.data;
    const rgb = [0, 0, 0], tmp = [0, 0, 0];
    const baseS = hexRgb(biomeColour(e.tile.biome)), water = hexRgb(C.water), deepW = hexRgb(C.waterDeep), sand = hexRgb('#d8c79a');
    for (let cy = 0; cy < G; cy++) for (let cx = 0; cx < G; cx++) {
      const c = cy * G + cx, o = ((G - 1 - cy) * G + cx) * 4;           // north up
      const h = H(cx, cy);
      if (h < WATER_Y - 0.15) mix(water, deepW, Math.min(1, (WATER_Y - h) / 2.5), rgb);
      else {
        const n = cnt[c] || 1;
        for (let j = 0; j < 3; j++) tmp[j] = toSrgb(sumC[c * 3 + j] / n) * 255;       // the vertex colours are linear
        mix(tmp, baseS, 0.3, rgb);
        saturate(rgb, 1.35, 1.1, 10);
        // the hill shade: the slope toward the north-west light
        const sl = (H(cx - 1, cy) - H(cx + 1, cy)) + (H(cx, cy + 1) - H(cx, cy - 1));
        const sh = THREE.MathUtils.clamp(1 + sl * 0.09, 0.8, 1.16);
        for (let j = 0; j < 3; j++) rgb[j] *= sh;
        if (h < WATER_Y + 0.6) mix(rgb, sand, 0.45, rgb);               // a sandy bank next to the water
      }
      d[o] = clamp255(rgb[0]); d[o + 1] = clamp255(rgb[1]); d[o + 2] = clamp255(rgb[2]); d[o + 3] = 255;
    }
    sx.putImageData(img, 0, 0);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    // half a cell out at the edges so the cells' centres sit where they belong
    const cell = N / G; x.drawImage(small, -cell / 2, -cell / 2, N + cell, N + cell);
    // a fine grain, so the big flat areas read as land, not as a flat fill
    let seed = (e.tile.x * 73856093) ^ (e.tile.y * 19349663); const rnd = () => ((seed = (seed * 16807 + 11) % 2147483647) / 2147483647);
    for (let i = 0; i < N * 1.6; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,245,215,0.06)' : 'rgba(40,30,10,0.06)'; x.beginPath(); x.arc(rnd() * N, rnd() * N, 1 + rnd() * 3.5 * (N / 512), 0, Math.PI * 2); x.fill(); }
  }

  // the named places of the loaded tiles, for labels: { name, x, y (km), kind, r (m) }
  places() {
    const out = [];
    for (const e of this.w.tiles.values()) {
      for (const s of (e.place && e.place.settlements) || []) {
        if (!s.name || !s.pos) continue;
        const x = e.tile.x + s.pos[0] / 1000, y = e.tile.y + s.pos[1] / 1000;
        if (out.some((o) => o.name === s.name && Math.hypot(o.x - x, o.y - y) < 1.5)) continue;   // a town over several tiles: once
        out.push({ name: s.name, x, y, kind: s.kind, r: s.radius || 200 });
      }
    }
    for (const p of this.m.pois || []) if (p.name && p.pos_km) out.push({ name: p.name, x: p.pos_km[0], y: p.pos_km[1], kind: 'poi', r: p.clear_m || 60 });
    return out;
  }
  testApi() {
    return {
      stats: () => ({ ...this.stats, tiles: [...this.maps.entries()].map(([id, r]) => ({ id, done: r.done, ms: Math.round(r.ms), px: r.cv ? r.cv.width : 0 })) }),
      finish: (ms) => { this.finish(ms); return this.stats.painted; },
      // colour statistics of a tile's picture: how varied (not a flat grey), and how many road-coloured pixels
      look: (id) => {
        const r = this.maps.get(id); if (!r || !r.cv) return null;
        const d = r.cv.getContext('2d').getImageData(0, 0, r.cv.width, r.cv.height).data;
        let n = 0, sr = 0, sg = 0, sb = 0, s2 = 0, road = 0, grey = 0, water = 0, roof = 0;
        for (let i = 0; i < d.length; i += 16) {
          const R = d[i], G2 = d[i + 1], B = d[i + 2]; n++; sr += R; sg += G2; sb += B; s2 += R * R + G2 * G2 + B * B;
          if (Math.abs(R - 239) < 14 && Math.abs(G2 - 226) < 14 && Math.abs(B - 194) < 16) road++;
          if (Math.abs(R - G2) < 8 && Math.abs(G2 - B) < 8) grey++;
          if (B > R + 15 && B > 120) water++;
          if (R > 150 && R - B > 60 && G2 < 150) roof++;
        }
        const mean = (sr + sg + sb) / (3 * n); const vari = s2 / (3 * n) - mean * mean;
        return { n, mean: Math.round(mean), sd: Math.round(Math.sqrt(Math.max(0, vari))), road, grey, water, roof, avg: [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)] };
      },
      dataUrl: (id) => { const r = this.maps.get(id); return r && r.cv ? r.cv.toDataURL('image/png') : null; },
    };
  }
}

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function mix(a, b, t, out) { for (let j = 0; j < 3; j++) out[j] = a[j] + (b[j] - a[j]) * t; return out; }
// more colour and a little lighter (sRGB 0..255): away from the grey by `sat`, times `lit`, plus `add`
function saturate(c, sat, lit, add) { const m = (c[0] + c[1] + c[2]) / 3; for (let j = 0; j < 3; j++) c[j] = (m + (c[j] - m) * sat) * lit + add; }
const dist = (t, km) => Math.hypot(t.x + 0.5 - km.x, t.y + 0.5 - km.y);
function biomeColour(b) {
  return { city: '#a99470', farmland: '#9aa35e', scrub: '#b39b68', riverine_farmland: '#9c9a62', forest: '#5f7a40', grassland: '#a8a865' }[b] || '#a8996b';
}
// the triangles of a mesh seen from above, filled into the picture (tile pixels); skips the upright ones (walls seen
// edge-on) and the tiny ones; a few thousand a step
const _m = new THREE.Matrix4();
// (N: only those that touch a picture of N pixels)
function* tris(mesh, inv, k, x, minArea, N = 0) {
  const g = mesh.geometry, pos = g.attributes.position, idx = g.index; if (!pos) return;
  _m.multiplyMatrices(inv, mesh.matrixWorld); const e = _m.elements;
  const nv = pos.count, PX = new Float32Array(nv), PY = new Float32Array(nv);
  for (let i = 0; i < nv; i++) {
    const a = pos.getX(i), b = pos.getY(i), c = pos.getZ(i);
    PX[i] = (e[0] * a + e[4] * b + e[8] * c + e[12]) * k;
    PY[i] = (1000 + (e[2] * a + e[6] * b + e[10] * c + e[14])) * k;          // -z is north: y = 1000 - north
    if (i % 12000 === 11999) yield;
  }
  const n = idx ? idx.count : nv, ia = idx ? idx.array : null;
  const min2 = minArea * 2 * k * k;
  const STEP = RQ.phone ? 1000 : 2500;
  for (let s = 0; s < n; s += STEP * 3) {
    x.beginPath(); let any = false;
    const end = Math.min(n, s + STEP * 3);
    for (let t = s; t < end; t += 3) {
      const a = ia ? ia[t] : t, b = ia ? ia[t + 1] : t + 1, c = ia ? ia[t + 2] : t + 2;
      const ax = PX[a], ay = PY[a], bx = PX[b], by = PY[b], cx = PX[c], cy = PY[c];
      const cr = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (cr < min2 && cr > -min2) continue;
      if (N && ((ax <= 0 && bx <= 0 && cx <= 0) || (ay <= 0 && by <= 0 && cy <= 0) || (ax >= N && bx >= N && cx >= N) || (ay >= N && by >= N && cy >= N))) continue;
      // all one way round: overlapping faces (a roof's top and its underside) add up instead of cancelling
      if (cr > 0) { x.moveTo(ax, ay); x.lineTo(bx, by); x.lineTo(cx, cy); } else { x.moveTo(ax, ay); x.lineTo(cx, cy); x.lineTo(bx, by); }
      x.closePath(); any = true;
    }
    if (any) x.fill('nonzero');
    yield;
  }
}
