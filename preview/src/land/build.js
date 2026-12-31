// The land's pieces as plain arrays (src/land): a chunk's ground mesh, its trees, the painted map.  Made in the land
// worker (src/workers/land.worker.js), or here in the page where a worker cannot be made.  No three.js.
import { smooth, lerp, hash2, fbm, vnoise } from './noise.js';
import { WATER_Y, CLEAR_KM, BED, bedAt } from './spec.js';
import { landPlot } from './plots.js';

const SAND = [0.52, 0.43, 0.29], ROAD = [0.36, 0.29, 0.2], EARTH = [0.27, 0.22, 0.15], ROCK = [0.2, 0.18, 0.15], SNOW = [0.82, 0.84, 0.88];
const MEADOW = [0.11, 0.13, 0.06];
const PHOTO = 0.94;                                  // what the land's own sand photo leaves of a colour (terrain.js landMaterial; edge_colour.js)

// The ground of a square: x0, y0 (km, its south-west corner), size (km), segs (squares a side); skirt: the depth (m) of
// the curtain round its edge that hides the cracks between chunks of other detail.  Positions in metres from the
// south-west corner (x east, y up, z = -north).  Returns { pos, nrm, col, aux (farm, forest, road, town as 0..255),
// h (the heights of the grid, (segs+1)^2, for the walking), segs }.
export function buildChunk(fn, x0, y0, size, segs, skirt = 0, seam = false) {
  const N = segs + 1, G = segs + 3, step = size / segs, stepM = step * 1000;
  const H = new Float32Array(G * G);
  const nv = N * N + (skirt ? 4 * segs : 0);
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), aux = new Uint8Array(nv * 4);
  const hgrid = new Float32Array(N * N);
  const o = {};
  // the heights with one more ring round (for the normals at the edge); the look on the grid itself
  const look = new Array(N * N);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const x = x0 + (i - 1) * step, y = y0 + (j - 1) * step;
    const inner = i >= 1 && j >= 1 && i <= N && j <= N;
    fn.sample(x, y, o);
    H[j * G + i] = o.h;
    if (inner) look[(j - 1) * N + (i - 1)] = { r: o.r, g: o.g, b: o.b, farm: o.farm, forest: o.forest, road: o.road, town: o.town, sand: o.sand, wet: o.wet, rock: o.rock, street: o.street, tile: o.tile };
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, h = H[(j + 1) * G + (i + 1)];
    hgrid[k] = h;
    pos[k * 3] = i * stepM; pos[k * 3 + 1] = h; pos[k * 3 + 2] = -j * stepM;
    // normal by central differences (x east, y up, z south)
    const dx = (H[(j + 1) * G + i + 2] - H[(j + 1) * G + i]) / (2 * stepM), dy = (H[(j + 2) * G + i + 1] - H[j * G + i + 1]) / (2 * stepM);
    let nx = -dx, ny = 1, nz = dy; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    nrm[k * 3] = nx; nrm[k * 3 + 1] = ny; nrm[k * 3 + 2] = nz;
    const L = look[k], x = x0 + i * step, y = y0 + j * step;
    let r = L.r, g = L.g, b = L.b;
    // under the trees: darker earth and leaf litter; open forest floor a little greener
    const fo = L.forest * Math.max(smooth(0.35, 0.6, fbm(x * 2.2, y * 2.2, 2, 61)), smooth(0.7, 0.85, L.forest) * 0.9) * (1 - L.road) * (1 - L.tile);
    r = lerp(r, r * 0.45, fo * 0.85); g = lerp(g, g * 0.55, fo * 0.85); b = lerp(b, b * 0.38, fo * 0.85);
    // grass on the damp land by the water, meadows high up
    const mead = Math.max(L.wet * 0.55, smooth(900, 1600, h) * (1 - smooth(2600, 3200, h)) * 0.7) * (1 - L.sand);
    r = lerp(r, MEADOW[0], mead * 0.5); g = lerp(g, MEADOW[1], mead * 0.5); b = lerp(b, MEADOW[2], mead * 0.5);
    // bare rock on steep slopes
    const slope = 1 - ny, rk = smooth(0.22, 0.45, slope) * (0.25 + L.rock * 0.75) + smooth(0.45, 0.7, slope) * 0.5;
    r = lerp(r, ROCK[0], Math.min(1, rk)); g = lerp(g, ROCK[1], Math.min(1, rk)); b = lerp(b, ROCK[2], Math.min(1, rk));
    // snow high in the Himavat (less on the steepest faces)
    const snow = smooth(3000, 3500, h + (vnoise(x * 1.5, y * 1.5, 71) - 0.5) * 700) * (1 - smooth(0.55, 0.8, slope));
    r = lerp(r, SNOW[0], snow); g = lerp(g, SNOW[1], snow); b = lerp(b, SNOW[2], snow);
    // the river's sand and the wet edge
    r = lerp(r, SAND[0], L.sand * 0.85); g = lerp(g, SAND[1], L.sand * 0.85); b = lerp(b, SAND[2], L.sand * 0.85);
    // (wet sand darker toward the water, its line uneven: no straight cut)
    const wl = WATER_Y + 0.5 + (vnoise(x * 60, y * 60, 73) - 0.5) * 0.7;
    const wetDark = lerp(Math.min(1 - 0.2 * L.wet * (1 - L.sand), 0.58 + 0.42 * smooth(WATER_Y - 0.1, wl, h)), 1, L.tile);          // (beside a built tile its colour has the wet edge in it already)
    r *= wetDark; g *= wetDark; b *= wetDark;
    // packed earth of roads, yards and streets
    const ro = Math.max(L.road * 0.9, L.street * 0.5, smooth(0.5, 1, L.town) * 0.3) * (1 - L.tile);          // (a built tile's edge has its own: with it twice the land stood paler all along the tile)
    const E = L.road > L.town ? ROAD : EARTH;
    r = lerp(r, E[0], ro); g = lerp(g, E[1], ro); b = lerp(b, E[2], ro);
    const bed = bedAt(h); if (bed) { r = lerp(r, BED[0] / PHOTO, bed); g = lerp(g, BED[1] / PHOTO, bed); b = lerp(b, BED[2] / PHOTO, bed); }
    col[k * 3] = r; col[k * 3 + 1] = g; col[k * 3 + 2] = b;
    aux[k * 4] = Math.round(L.farm * (1 - fo) * (1 - bed) * 255); aux[k * 4 + 1] = Math.round(fo * (1 - bed) * 255); aux[k * 4 + 2] = Math.round(Math.max(L.road, L.street) * 255); aux[k * 4 + 3] = Math.round(L.town * 255);
  }
  // seam: the squares beside this one may be half as fine (always on the phone).  The corners they do not have come to the middle of
  // their neighbours' height and look, so both sides have the same edge: a corner lying lower left a gap in which the
  // other square's dark skirt showed, a sharp dark patch beside the road.  (Not toward a built tile: its edge is met point by point.)
  if (seam) for (const [from, along, nx, ny] of [[0, 1, 0.5, -0.5], [segs * N, 1, 0.5, 1.5], [0, N, -0.5, 0.5], [segs, N, 1.5, 0.5]]) {
    if (fn.inTile(x0 + nx * size, y0 + ny * size)) continue;
    for (let i = 1; i < segs; i += 2) {
      const k = from + i * along, a = k - along, b = k + along;
      hgrid[k] = pos[k * 3 + 1] = (hgrid[a] + hgrid[b]) / 2;
      for (let q = 0; q < 3; q++) { nrm[k * 3 + q] = (nrm[a * 3 + q] + nrm[b * 3 + q]) / 2; col[k * 3 + q] = (col[a * 3 + q] + col[b * 3 + q]) / 2; }
      for (let q = 0; q < 4; q++) aux[k * 4 + q] = Math.round((aux[a * 4 + q] + aux[b * 4 + q]) / 2);
    }
  }
  // the skirt: the edge's corners again, lower (one ring, anticlockwise from the south-west)
  if (skirt) {
    let v = N * N;
    const ring = [];
    for (let i = 0; i < segs; i++) ring.push(i);                          // south, west to east
    for (let j = 0; j < segs; j++) ring.push(j * N + segs);               // east, south to north
    for (let i = segs; i > 0; i--) ring.push(segs * N + i);               // north, east to west
    for (let j = segs; j > 0; j--) ring.push(j * N);                      // west, north to south
    for (const k of ring) {
      pos[v * 3] = pos[k * 3]; pos[v * 3 + 1] = pos[k * 3 + 1] - skirt; pos[v * 3 + 2] = pos[k * 3 + 2];
      for (let q = 0; q < 3; q++) { nrm[v * 3 + q] = nrm[k * 3 + q]; col[v * 3 + q] = col[k * 3 + q] * 0.85; }
      for (let q = 0; q < 4; q++) aux[v * 4 + q] = aux[k * 4 + q];
      v++;
    }
  }
  return { pos, nrm, col, aux, h: hgrid, segs, size, x0, y0 };
}

// the triangles of a chunk of `segs` (the same for every chunk of that detail): the grid (each square cut from its
// south-west to its north-east corner, as heightAt reads it) and the skirt
const IDX = new Map();
export function chunkIndex(segs, skirt) {
  const key = segs + (skirt ? 's' : '');
  if (IDX.has(key)) return IDX.get(key);
  const N = segs + 1, out = [];
  for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) {
    const a = j * N + i, b = a + 1, c = a + N, d = c + 1;      // a south-west, b south-east, c north-west, d north-east
    out.push(a, b, d, a, d, c);
  }
  if (skirt) {
    const ring = [];
    for (let i = 0; i < segs; i++) ring.push(i);
    for (let j = 0; j < segs; j++) ring.push(j * N + segs);
    for (let i = segs; i > 0; i--) ring.push(segs * N + i);
    for (let j = segs; j > 0; j--) ring.push(j * N);
    const base = N * N, R = ring.length;
    for (let q = 0; q < R; q++) {
      const t0 = ring[q], t1 = ring[(q + 1) % R], s0 = base + q, s1 = base + (q + 1) % R;
      out.push(t0, s0, s1, t0, s1, t1, t0, s1, s0, t0, t1, s1);        // both faces (seen from in and out)
    }
  }
  const I = N * N + (skirt ? 4 * segs : 0) > 65535 ? new Uint32Array(out) : new Uint16Array(out);
  IDX.set(key, I);
  return I;
}

// The height on a chunk's grid at a point (km), as its mesh has it (the same triangle split)
export function gridHeight(c, x, y) {
  const step = c.size / c.segs, N = c.segs + 1;
  let fx = (x - c.x0) / step, fy = (y - c.y0) / step;
  fx = Math.min(c.segs - 1e-6, Math.max(0, fx)); fy = Math.min(c.segs - 1e-6, Math.max(0, fy));
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
  const h = c.h, a = h[j * N + i], b = h[j * N + i + 1], cc = h[(j + 1) * N + i], d = h[(j + 1) * N + i + 1];
  return u >= v ? a + (b - a) * u + (d - b) * v : a + (d - cc) * u + (cc - a) * v;
}

// The trees of a 1 km square: a jittered grid, kept by the land's forest (in patches), a few lone trees over the open
// land, avenues along the king's roads; none on roads, in towns, fields, water, on sand or a built tile.
// Returns Float32Array of [x m east, height m, z m (-north), scale, turn, kind] from the square's south-west corner.
// kind: 0 big neem, 1 fig / banyan, 2 neem, 3 small neem, 4 bush, 5 pine (high hills), 6 sal (tall, slim)
export function buildTrees(fn, x0, y0, cell = 0.013, max = 4000, box = null) {
  const out = [], o = {};
  const n = Math.round(1 / cell);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const ix = Math.round(x0) * 1000 + i, iy = Math.round(y0) * 1000 + j;
    const x = x0 + (i + 0.15 + hash2(ix, iy, 91) * 0.7) * cell, y = y0 + (j + 0.15 + hash2(ix, iy, 92) * 0.7) * cell;
    if (box && (x < box[0] || y < box[1] || x > box[2] || y > box[3])) continue;
    fn.sample(x, y, o);
    if (o.h < WATER_Y + 0.5 || o.tile > 0.02) continue;
    // a forest in patches; the deep forests (Khandava, Kamyaka, Dvaita, Hidimba's, the sal woods) close in, with
    // only small glades; a lone tree now and then over the open land
    const deep = smooth(0.7, 0.85, o.forest);
    const patch = Math.max(smooth(0.32, 0.58, fbm(x * 2.2, y * 2.2, 2, 61)), deep * smooth(0.18, 0.3, fbm(x * 3.1, y * 3.1, 2, 62)));
    let p = o.forest * patch * 0.97 + 0.012;
    p *= (1 - o.farm * 0.96) * (1 - o.town) * (1 - o.sand) * (1 - o.road);
    // round the places missions use, a grove a little way off (something to see), the place itself kept clear
    const sd = fn.spotDist(x, y);
    if (sd < 0.12 && o.town < 0.3 && o.road < 0.2) p = Math.max(p, 0.1 * (1 - o.farm * 0.5));
    // lines of trees along some fields' edges (the bunds), and a grove round each village: something stands in every view
    let edgeTree = false;
    if (o.farm > 0.45 && o.town < 0.2 && o.road < 0.15 && sd > 0.04) {
      const pl = landPlot(x * 1000, y * 1000);
      if (pl.edge < 3 && pl.hs * 7 % 1 < 0.42 && hash2(ix, iy, 95) < 0.8) { p = 1; edgeTree = true; }
    }
    if (o.town > 0.04 && o.town < 0.35 && o.road < 0.2) p = Math.max(p, 0.28);
    if (o.street > 0.5) p = 0;
    // the places missions use: nothing within 35 m (spec.js CLEAR_KM), save where the place is meant to lie among
    // trees, which keeps only its own few metres
    if (sd < 0.006 || fn.clearDist(x, y) < CLEAR_KM) p = 0;
    if (o.h > 3600) p = 0;                                 // above the tree line
    if (p < 0.004 || hash2(ix, iy, 93) > p) continue;
    const r = hash2(ix, iy, 94);
    let kind; const dry = o.dune > 0.25 || o.gully > 0.4 || (o.rock > 0.35 && o.forest < 0.3);
    // (thorn trees where the land is dry; fan palms by the water and the villages)
    if (dry && o.h < 500) kind = r < 0.62 ? 8 : r < 0.72 ? 0 : 4;
    else if (o.forest < 0.4 && r > 0.72 && r < 0.9 && !edgeTree && ((o.town > 0.04 && o.town < 0.35) || o.h < WATER_Y + 3)) kind = 7;
    else if (edgeTree) kind = r < 0.45 ? 2 : r < 0.7 ? 0 : r < 0.85 ? 1 : 4;
    else if (o.h > 500) kind = r < 0.8 ? 5 : 6;
    else if (o.forest > 0.85 && o.h < 200) kind = r < 0.45 ? 6 : r < 0.68 ? 2 : r < 0.8 ? 0 : 4;
    else if (deep > 0.3) kind = r < 0.4 ? 6 : r < 0.65 ? 2 : r < 0.8 ? 3 : r < 0.85 ? 1 : 4;          // (tall trunks, crowns high: one sees under them)
    else if (o.forest < 0.2) kind = r < 0.35 ? 1 : r < 0.7 ? 0 : 4;
    else kind = r < 0.25 ? 0 : r < 0.4 ? 1 : r < 0.75 ? 2 : r < 0.9 ? 3 : 4;
    const sc = 0.8 + hash2(ix, iy, 95) * 0.6 + (kind === 1 && o.forest < 0.2 ? 0.5 : 0);
    out.push((x - x0) * 1000, o.h, -(y - y0) * 1000, sc, hash2(ix, iy, 96) * 6.283, kind);
  }
  // no tree in a well, a cart or a stall by the road (the shade trees have their own place beside those)
  const by = (fn.s.roadside || []).filter((t) => t.x > x0 - 0.01 && t.y > y0 - 0.01 && t.x < x0 + 1.01 && t.y < y0 + 1.01).map((t) => [(t.x - x0) * 1000, -(t.y - y0) * 1000]);
  if (by.length) for (let i = out.length - 6; i >= 0; i -= 6) if (by.some((b) => Math.hypot(b[0] - out[i], b[1] - out[i + 2]) < 3)) out.splice(i, 6);
  // the shade trees by the roads (spec.js roadside): big old neems and figs
  for (const t of fn.s.roadTrees || []) {
    const [x, y, kind, at] = t; if (x < x0 || y < y0 || x >= x0 + 1 || y >= y0 + 1) continue;
    const tx = at ? at[0] : x, ty = at ? at[1] : y; fn.sample(tx, ty, o); if (o.h < WATER_Y + 0.5 || o.tile > 0.02 || o.town > 0.45 || o.street > 0.3 ||          // (in a town: towns.js leaves the things of the road out there too)
      fn.clearDist(tx, ty) < CLEAR_KM) continue;
    out.unshift((tx - x0) * 1000, o.h, -(ty - y0) * 1000, 1.3 + hash2(Math.round(tx * 1e4), Math.round(ty * 1e4), 97) * 0.4, hash2(Math.round(tx * 1e4), 1, 98) * 6.283, kind);
  }
  // over the cap: every k-th kept, over the whole square (not its southern part only)
  if (out.length > max * 6) { const k = out.length / 6 / max, th = []; for (let i = 0; i < out.length / 6; i++) if (Math.floor(i / k) !== Math.floor((i - 1) / k)) for (let q = 0; q < 6; q++) th.push(out[i * 6 + q]); return new Float32Array(th); }
  return new Float32Array(out);
}

// The painted map of a box of the land: rgba bytes, w x h pixels (north up), relief shading lit from the north-west,
// water, sand, forest green, fields, roads left to the map's own lines.  box = [x0, y0, x1, y1] km.
export function paintLand(fn, box, w, h) {
  const px = new Uint8ClampedArray(w * h * 4), o = {};
  const sx = (box[2] - box[0]) / w, sy = (box[3] - box[1]) / h;
  const H = new Float32Array((w + 1) * (h + 1));
  const T = (c) => Math.max(0, Math.min(255, Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255)));
  const look = [];
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
    const x = box[0] + i * sx, y = box[3] - j * sy;
    fn.sample(x, y, o); H[j * (w + 1) + i] = o.h;
    if (i < w && j < h) look.push(o.r, o.g, o.b, o.forest * smooth(0.32, 0.58, fbm(x * 2.2, y * 2.2, 2, 61)), o.farm, o.sand, o.town);
  }
  const mpp = sx * 1000;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, L = k * 7, hh = H[j * (w + 1) + i];
    let r = look[L], g = look[L + 1], b = look[L + 2];
    // forests greener and darker, fields a fresh green-gold, towns earthen
    r = lerp(r, 0.05, look[L + 3] * 0.8); g = lerp(g, 0.075, look[L + 3] * 0.8); b = lerp(b, 0.03, look[L + 3] * 0.8);
    r = lerp(r, 0.2, look[L + 4] * 0.55); g = lerp(g, 0.22, look[L + 4] * 0.55); b = lerp(b, 0.07, look[L + 4] * 0.55);
    r = lerp(r, SAND[0] * 1.2, look[L + 5] * 0.8); g = lerp(g, SAND[1] * 1.2, look[L + 5] * 0.8); b = lerp(b, SAND[2] * 1.2, look[L + 5] * 0.8);
    const tw = smooth(0.6, 1, look[L + 6]) * 0.35; r = lerp(r, 0.34, tw); g = lerp(g, 0.27, tw); b = lerp(b, 0.18, tw);
    // the hill shade: the slope toward the light in the north-west, stronger on steep ground
    const dzx = (H[j * (w + 1) + i + 1] - hh) / mpp, dzy = (H[(j + 1) * (w + 1) + i] - hh) / mpp;
    const shade = Math.max(0.55, Math.min(1.35, 1 + (-dzx + dzy) * 1.6));
    r *= shade; g *= shade; b *= shade;
    // snow and high ground paler
    const snow = smooth(2900, 3500, hh); r = lerp(r, 0.85, snow); g = lerp(g, 0.87, snow); b = lerp(b, 0.9, snow);
    if (hh < WATER_Y) { const d = Math.min(1, (WATER_Y - hh) / 3); r = lerp(0.2, 0.12, d); g = lerp(0.36, 0.27, d); b = lerp(0.42, 0.36, d); }
    px[k * 4] = T(r * 1.25); px[k * 4 + 1] = T(g * 1.25); px[k * 4 + 2] = T(b * 1.25); px[k * 4 + 3] = 255;
  }
  return px;
}
