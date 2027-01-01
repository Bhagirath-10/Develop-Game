// The land's plan, made from the map data (game/world/regions.json, locations.json): rivers, roads, settlements,
// fords and ferries, the biome of every 1 km square, for the whole drawn land (src/land).  No three.js here: the land
// worker (src/workers/land.worker.js) makes the same plan from the same data.
//
// The heartland (x 0..16, y 0..16 km, docs/design/04-world-map.md) is the map of regions.json as it is.  Round it the
// land goes on for 24 km each way, drawn after the real country round the Kuru land (the same compression, about
// 1:23 of the real land, the same directions): the Himavat to the north (the Siwalik foothills, then the snow
// mountains, the Ganga and the Yamuna coming out of them), the desert where the Sarasvati sinks to the west, the
// Aravalli and the Vindhya hills to the south-west and south, the Chambal ravines, the Ganga plain to the east with
// the Yamuna meeting the Ganga at Prayaga.  The far realms of regions.json (Magadha, Anarta, Gandhara) are journeys:
// their towns stand where regions.json puts them, x 18..22, east of the heartland (a stand-in: not the real direction);
// the great roads leave the heartland at its gates and go on to the edge of the drawn land.
import { hash2, clamp, vnoise, smooth } from './noise.js';
import { TILE_RIVERS, TILES, HOLD, REACH } from './tile_rivers.js';
import { planForms } from './forms.js';
import { planSea } from './sea.js';
import { windingStreet } from './town_viratanagara.js';
import { planSites } from './sites.js';
import { planLooks } from './region_look.js';
import { dryLine } from './road_lines.js';

export const DOMAIN = { x0: -24, y0: -20, x1: 40, y1: 44 };       // the drawn land (km)
export const HEART = { x0: 0, y0: 0, x1: 16, y1: 16 };            // the heartland of regions.json
export const WATER_Y = 0.65;                                       // the rivers' surface (tile_build.py, main.js)
// The bed of deep water, the same colour on the land and on the built tiles: a tenth of it shows through the water, and
// two beds of other colours beside each other were a straight line across the river at a tile's edge.
export const BED = [0.11, 0.095, 0.06];
export const bedAt = (h) => { const t = Math.min(1, Math.max(0, (WATER_Y - 0.5 - h) / 1.3)); return t * t * (3 - 2 * t); };   // 0 at half a metre of water, 1 at 1.8 m
// the kinds of land only the far realms have, drawn as the nearest of the land's own
const FAR_BIOME = { rocky_hills_valley: 'aravalli_scrub', coast: 'dry_grassland', sea_coast: 'dry_grassland', northwest_upland: 'dry_grassland' };

// The lakes of the story: water that stands, cut into the land as a river's bed is (height.js), [x, y, width m] along their middle.  Each lies
// beside its places of locations.json, whose people stand on the bank.  [EPIC] Dvaipayana, where Duryodhana hid in the water, and Dvaita; the
// pool in the Kamyaka forest and all their shapes are ours.
export const LAKES = [
  { id: 'dvaipayana_lake', pts: [[4.485, 13.37, 80], [4.56, 13.388, 150], [4.67, 13.393, 160], [4.76, 13.44, 90]] },
  { id: 'dvaita_lake', pts: [[3.641, 8.856, 116], [3.745, 8.916, 170], [3.865, 8.94, 110]] },
  { id: 'kamyaka_pool', pts: [[0.768, 9.012, 38], [0.738, 9.03, 46]] },
];
// the rivers past the heartland's edge: upstream (before the first point) and downstream (after the last), [x, y, width m]
const RIVER_EXT = {
  ganga: { up: [[16.0, 40.0, 120], [15.0, 34.5, 140], [14.0, 30.0, 160], [12.8, 26.0, 180], [11.6, 23.0, 200], [10.9, 20.5, 220], [10.6, 18.0, 240]],
    down: [[18.5, -0.5, 720], [21.0, -3.0, 740], [24.0, -6.5, 760], [25.2, -8.5, 900], [28.0, -9.0, 920], [31.0, -9.6, 940], [34.0, -11.0, 960], [40.5, -13.0, 980]] },
  yamuna: { up: [[3.6, 44.5, 60], [4.0, 36.0, 80], [4.6, 30.0, 90], [5.2, 25.0, 100], [6.0, 21.0, 110], [6.4, 18.0, 115]],
    down: [[9.6, -2.0, 420], [11.5, -3.6, 440], [14.5, -5.0, 460], [18.0, -6.5, 480], [21.5, -7.6, 500], [25.2, -8.5, 520]] },
  sarasvati: { up: [[5.4, 28.0, 25], [5.0, 24.0, 28], [4.9, 21.0, 30], [4.6, 18.0, 30]], down: [] },
  drishadvati: { up: [[6.0, 19.0, 15], [5.9, 17.0, 18]], down: [] },
  ramganga: { up: [[16.5, 27.0, 40], [16.0, 23.0, 50], [15.2, 19.0, 55]], down: [] },
  hindon: { up: [[8.5, 17.5, 15], [8.3, 15.5, 18]], down: [] },
  krishni: { up: [[8.7, 14.0, 8]], down: [] },
  banganga: { up: [[-7.0, 5.0, 12], [-4.5, 4.5, 13], [-2.0, 3.6, 14]], down: [] },
  charmanvati: { up: [[4.0, -24.0, 160], [7.0, -18.0, 170], [10.0, -13.0, 180], [12.5, -9.0, 190], [14.6, -6.0, 195], [15.4, -3.5, 200], [14.8, -1.4, 200]], down: [] },
};
// rivers wholly outside the heartland (the Gomti of the east plain, the Sutlej's last stretch in the north-west hills)
const RIVER_MORE = [
  { id: 'gomati', name: 'Gomati', pts: [[22.0, 9.5, 40], [24.0, 4.0, 60], [27.0, -1.0, 80], [30.0, -5.0, 100], [32.4, -9.4, 120]] },
  { id: 'shatadru', name: 'Shatadru', pts: [[-6.0, 44.5, 120], [-9.0, 36.0, 140], [-13.0, 28.0, 160], [-18.0, 22.0, 180], [-24.5, 19.0, 200]] },
];
// the rivers that sink into the sand (the width goes to nothing over the last third)
const SINKS = new Set(['sarasvati', 'drishadvati']);

// the king's roads past the map gates (doc 04 B6: the four journeys), to the edge of the drawn land
const ROAD_EXT = {
  road_north: [[-6.0, 17.6], [-14.0, 19.6], [-24.5, 21.0]],                // Uttarapatha to Gandhara
  road_east: [[19.5, -0.6], [23.5, -6.6], [27.0, -8.0], [32.0, -9.0], [40.5, -11.4]],    // to Kashi and Magadha
  road_west: [[-5.0, -0.6], [-12.0, -3.0], [-24.5, -6.5]],                 // to Anarta (Dwaraka)
  road_south: [[12.6, -4.0], [13.2, -10.0], [13.0, -20.5]],                // to Chedi and Avanti
  path_gangadvara: [[10.7, 17.5], [11.2, 20.0]],                           // the pilgrims' way up the Ganga
};
export const ROAD_HALF = { kings_road: 3.6, village_track: 1.9, pilgrim_path: 1.0, track: 1.6 };

// ---------------------------------------------------------------- geometry
export function segDist(px, py, ax, ay, bx, by) {        // distance (same units) and position along (0..1)
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
  let t = L2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - px, qy = ay + dy * t - py;
  return [Math.sqrt(qx * qx + qy * qy), t];
}
// corner cutting (Chaikin), the ends kept: a smoother line from the data's 1-2 km legs
function chaikin(pts, n = 2) {
  for (let k = 0; k < n; k++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      out.push(a.map((v, j) => v * 0.75 + b[j] * 0.25), a.map((v, j) => v * 0.25 + b[j] * 0.75));
    }
    out.push(pts[pts.length - 1]); pts = out;
  }
  return pts;
}
// a gentle meander across the line (km), none at the two ends
// A river near the built towns' tiles: the tiles have it on a line of their own (tile_rivers.js), up to 359 m beside this one, and
// it broke off at their edge.  There it lies on the tiles' line; from HOLD to REACH past them it slides over to the land's own.
const TILE_AT = TILES.map((t) => [Number(t.slice(2, 4)), Number(t.slice(5, 7))]), pastTiles = (x, y) => Math.min(...TILE_AT.map(([a, b]) => Math.hypot(Math.max(0, a - x, x - a - 1), Math.max(0, b - y, y - b - 1))));
function onTileLine(id, pts) {
  for (const run of TILE_RIVERS[id] || []) {
    const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const at = (s) => { let i = 1; while (i < pts.length - 1 && S[i] < s) i++; const t = clamp((s - S[i - 1]) / (S[i] - S[i - 1] || 1), 0, 1); return pts[i - 1].map((v, j) => v + (pts[i][j] - v) * t); };
    const near = (x, y) => { let bd = 1e9, bs = 0; for (let i = 1; i < pts.length; i++) { const [d, t] = segDist(x, y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); if (d < bd) { bd = d; bs = S[i - 1] + (S[i] - S[i - 1]) * t; } } return bs; };
    const Q = []; for (let i = 1; i < run.length; i++) { const n = Math.max(1, Math.ceil(Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]) / 0.03)); for (let k = 0; k < n; k++) Q.push(run[i - 1].map((v, j) => v + (run[i][j] - v) * k / n)); } Q.push(run[run.length - 1]);
    const share = (q) => { const t = clamp((REACH - pastTiles(q[0], q[1])) / (REACH - HOLD), 0, 1); return t * t * (3 - 2 * t); };
    let last = -1; const mid = []; let s0 = null;
    for (const q of Q) { const k = share(q), s = Math.max(last, near(q[0], q[1])); if (k < 0.002) { if (s0 === null || !mid.length) s0 = s; last = s; if (mid.length) mid.push(at(s)); continue; } if (s0 === null) s0 = s; last = s; const p = at(s); mid.push(p.map((v, j) => v + (q[j] - v) * k)); }
    // (one that ends there, the Krishni in the Hindon, ends as the tiles have it)
    const ends = share(Q[Q.length - 1]) > 0.5; pts = [...pts.filter((_, i) => S[i] < s0 - 0.01), ...mid, ...(ends ? [] : pts.filter((_, i) => S[i] > last + 0.01))];
  }
  return pts;
}
function meander(pts, amp, seed) {
  let L = 0; const cum = [0];
  for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cum.push(L); }
  return pts.map((p, i) => {
    if (i === 0 || i === pts.length - 1) return p;
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const s = cum[i];
    const off = amp * (Math.sin(s * 3.7 + seed) * 0.6 + Math.sin(s * 9.1 + seed * 2.3) * 0.4) * Math.min(1, s / 0.6, (L - s) / 0.6);
    return [p[0] - (dy / l) * off, p[1] + (dx / l) * off, ...p.slice(2)];
  });
}
const lenOf = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };

// Where the king's roads leave the built tiles of Hastinapura (km, just outside; test_roadedge.mjs reads them from the
// tiles' files): the tile's builder led them from the gates, up to 8 m beside the plan's line, on a road 9 m wide.
const TILE_ENDS = [['road_hastina_indraprastha', 7.9994, 9.6108], ['road_hastina_kurukshetra', 7.9995, 10.9204]];
// the line led through (x, y): moved there at its nearest point, less and less over 80 m either way
function leadTo(pts, x, y) {
  const R = 0.08, step = 0.008, S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let bd = 0.02, bs = -1; for (let i = 1; i < pts.length; i++) { const [d, t] = segDist(x, y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); if (d < bd) { bd = d; bs = S[i - 1] + (S[i] - S[i - 1]) * t; } }
  if (bs < 0) return pts;
  const at = (s) => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const t = Math.min(1, Math.max(0, (s - S[i - 1]) / ((S[i] - S[i - 1]) || 1))); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; };
  const p = at(bs), dx = x - p[0], dy = y - p[1], out = pts.filter((_, i) => S[i] <= bs - R);
  for (let s = -R; s <= R + 1e-9; s += step) { if (bs + s < 0 || bs + s > S[S.length - 1]) continue; const t = 1 - Math.abs(s) / R, f = t * t * (3 - 2 * t), q = at(bs + s); out.push([q[0] + dx * f, q[1] + dy * f]); }
  return out.concat(pts.filter((_, i) => S[i] >= bs + R));
}

// ---------------------------------------------------------------- biomes
// the biome of a 1 km square outside the heartland, after the real country round it
export function outerBiome(cx, cy) {
  if (cy >= 16) return cy >= 20.5 ? 'himalaya' : 'siwalik_foothills';
  if (cx < 0) {
    if (cy > 4) return cx < -10 ? 'thar_desert' : 'thar_margin';
    return cx < -12 || cy < -12 ? 'thar_margin' : 'aravalli_scrub';
  }
  if (cx >= 16) return cy >= 13 ? 'terai_grassland' : cy < -12 ? 'vindhya' : 'riverine_farmland';
  if (cy < -12) return 'vindhya';
  if (cx < 8) return 'aravalli_scrub';
  return cy > -6 ? 'ravines' : 'dry_grassland';
}

// ---------------------------------------------------------------- the plan
// regions: game/world/regions.json; locs: game/world/locations.json (optional: its fords)
// The places missions use are kept clear of crops, thick forest and bushes for 35 m (people fight there and must be
// seen), save those meant to lie in a field or among trees, named here: a lair, a thicket, a tunnel's mouth, the
// forest fires, a watch tree, the deer's hollow; fields named for their crop or furrow, the tall terai grass.
export const CLEAR_KM = 0.035;
export const greenPlace = (kind, id) => /lair|thicket|tunnel|fire_start|gangadvara_forest|maya_escape|watch_tree|deer_hollow|barley|furrow|potters_field|kitchen_garden|rhino_grass|netline|horse_village/.test(id);

export function makeSpec(regions, locs, { asWas = false } = {}) {          // (asWas: the roads as the map data has them, some of them in the rivers; for test_roads_dry.mjs)
  const dry = asWas ? (id, pts) => pts : dryLine;
  const spec = { domain: DOMAIN, heart: HEART, rivers: [], roads: [], settlements: [], pois: [], fords: [], ferries: [], spots: [], biome: new Map() };
  // biomes of the heartland squares
  for (const t of regions.tiles || []) spec.biome.set(t.x + ',' + t.y, FAR_BIOME[t.biome] || t.biome);
  spec.biomeAt = (ix, iy) => spec.biome.get(ix + ',' + iy) || outerAt(ix, iy);
  // outside the heartland the borders between countries wander (a slow noise of a few km), not along the squares
  const outerAt = (ix, iy) => {
    const x = ix + 0.5, y = iy + 0.5, far = Math.min(1, Math.max(0, Math.max(-x, x - 16, -y, y - 16) / 3));
    return outerBiome(x + (vnoise(x * 0.22, y * 0.22, 7) - 0.5) * 7 * far, y + (vnoise(x * 0.22 + 9, y * 0.22, 8) - 0.5) * 6 * far);
  };

  // rivers: [x, y, width] points, the ends carried on past the heartland
  const feat = regions.features || {};
  const rivList = [];
  for (const r of feat.rivers || []) {
    const P = r.points.map((p) => [p[0], p[1]]); const L = lenOf(P) || 1; let s = 0;
    const w0 = (r.width_m || [40, 40])[0], w1 = (r.width_m || [40, 40])[1];
    const pts = P.map((p, i) => { if (i) s += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); return [p[0], p[1], w0 + (w1 - w0) * (s / L)]; });
    const ext = RIVER_EXT[r.id] || { up: [], down: [] };
    rivList.push({ id: r.id, name: r.name, pts: [...ext.up, ...pts, ...ext.down], sink: SINKS.has(r.id) });
  }
  for (const r of RIVER_MORE) rivList.push({ id: r.id, name: r.name, pts: r.pts.slice(), sink: false, outer: true });
  rivList.forEach((r, k) => {
    let pts = chaikin(r.pts, 2);
    pts = meander(pts, Math.min(0.09, 0.025 + (pts[0][2] || 40) / 6000), k * 1.7 + 0.3);
    pts = onTileLine(r.id, pts);
    if (r.sink) { const L = lenOf(pts); let s = 0; pts = pts.map((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); const f = clamp((L - s) / (L * 0.33), 0.12, 1); return [p[0], p[1], p[2] * f]; }); }
    spec.rivers.push({ id: r.id, name: r.name, pts, outer: !!r.outer });
  });

  // settlements and the named places (POIs): the heartland's, and the far realms' (journeys: they stand in the land east
  // of the heartland, `from` the chapter that opens them: explore.js, the map)
  for (const reg of regions.regions || []) {
    for (const s of reg.settlements || []) spec.settlements.push({ id: s.id, name: s.name, kind: s.kind, x: s.pos_km[0], y: s.pos_km[1], size: s.size || 0.2, region: reg.id, biome: reg.biome, ...(reg.map !== 'heartland' && { from: reg.unlock_chapter || 1 }) });
    for (const p of reg.poi || []) if (p.pos_km) spec.pois.push({ id: p.id, name: p.name, kind: p.kind, x: p.pos_km[0], y: p.pos_km[1], clear: p.clear_radius_m || 0 });
  }

  // roads: the plan's own (not the far realms'), carried on past the gates; a road that ends in a walled town comes
  // in at its nearest gate and goes up the main street to the middle (not across the houses)
  const walled = spec.settlements.filter((s) => ['capital', 'city', 'town', 'hill_fort', 'fort'].includes(s.kind));
  const toGates = (pts) => {
    for (const end of [0, 1]) {
      const P = end ? pts.slice().reverse() : pts.slice();
      const t = walled.find((s) => Math.max(Math.abs(P[0][0] - s.x), Math.abs(P[0][1] - s.y)) < s.size * 0.5 * 0.86 + 0.02);
      if (!t) { pts = end ? P.reverse() : P; continue; }
      const S = t.size * 0.5 * 0.86, out = S + 0.07;
      // the first point outside the wall (the leg crossing it cut there)
      let k = 1; while (k < P.length && Math.max(Math.abs(P[k][0] - t.x), Math.abs(P[k][1] - t.y)) < out) k++;
      if (k >= P.length) { pts = end ? P.reverse() : P; continue; }
      const q = P[k], ang = Math.atan2(q[1] - t.y, q[0] - t.x);
      // the gate on that side (east, north, west, south)
      const side = Math.round(ang / (Math.PI / 2)) & 3, gx = [1, 0, -1, 0][side], gy = [0, 1, 0, -1][side];
      const gate = [t.x + gx * S, t.y + gy * S], before = [t.x + gx * out, t.y + gy * out];
      const np = [[t.x, t.y], gate, before, ...P.slice(k)];
      pts = end ? np.reverse() : np;
    }
    return pts;
  };
  // the capitals with a plan of their own (town_plans.js): their streets run straight from the gates to the middle, and so do the roads on them (one that
  // swung 18 m aside ran through a gate tower and through houses)
  const PLANNED = new Set(['kampilya', 'indraprastha', 'mathura', 'ahichchhatra', 'dwaraka', 'girivraja', 'viratanagara', 'takshashila']), planned = walled.filter((t) => PLANNED.has(t.id));
  // (Viratanagara's main street winds, and the king's road with it: a point each 12 m)
  const wind = (pts) => { const t = planned.find((q) => q.id === 'viratanagara'), S = t ? t.size * 0.43 : 0, on = (p) => t && Math.abs(p[1] - t.y) < 0.03 && Math.abs(p[0] - t.x) < S + 0.002, out = []; for (let i = 0; i < pts.length; i++) { if (i && on(pts[i - 1]) && on(pts[i])) { const a = pts[i - 1], b = pts[i], n = Math.ceil(Math.abs(b[0] - a[0]) / 0.012); for (let k = 1; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, t.y]); } out.push(pts[i]); } return t ? out.map((p) => (on(p) ? [p[0], t.y + windingStreet((p[0] - t.x) * 1000) / 1000, ...p.slice(2)] : p)) : pts; };
  const onStreet = (pts) => wind(pts.map((p) => {
    for (const t of planned) {
      const dx = p[0] - t.x, dy = p[1] - t.y, a = Math.max(Math.abs(dx), Math.abs(dy)), S = t.size * 0.5 * 0.86, k = 1 - smooth(S + 0.02, S + 0.1, a); if (a > S + 0.1 || Math.min(Math.abs(dx), Math.abs(dy)) > 0.03) continue;
      return Math.abs(dx) < Math.abs(dy) ? [p[0] - dx * k, p[1], ...p.slice(2)] : [p[0], p[1] - dy * k, ...p.slice(2)];
    }
    return p;
  }));
  for (const r of feat.roads || []) {
    // (one that goes on past a walled town, Gandhara's: in at one gate and out at another)
    const P = [...r.points.map((p) => [p[0], p[1]]), ...(ROAD_EXT[r.id] || [])], mid = P[0][0] > 16.5 ? P.findIndex((p, i) => i && i < P.length - 1 && walled.some((s) => s.x === p[0] && s.y === p[1])) : -1;
    for (const [k, leg] of (mid < 0 ? [P] : [P.slice(0, mid + 1), P.slice(mid)]).entries()) spec.roads.push({ id: r.id + (k ? '_on' : ''), name: r.name || r.id, cls: r.cls, pts: dry(r.id + (k ? '_on' : ''), onStreet(meander(chaikin(toGates(leg), 2), r.cls === 'kings_road' ? 0.02 : 0.035, r.id.length))), ...(P[0][0] > 16.5 && { far: true }) });
  }
  // a quick index of the river legs (1 km cells) for the distances below
  const rgrid = new Map(), rkey = (i, j) => i * 4096 + j;
  for (const r of spec.rivers) for (let i = 0; i < r.pts.length - 1; i++) {
    const a = r.pts[i], b = r.pts[i + 1], m = Math.max(a[2], b[2]) / 2000 + 1.2;
    for (let gx = Math.floor(Math.min(a[0], b[0]) - m); gx <= Math.floor(Math.max(a[0], b[0]) + m); gx++) for (let gy = Math.floor(Math.min(a[1], b[1]) - m); gy <= Math.floor(Math.max(a[1], b[1]) + m); gy++) {
      const k = rkey(gx, gy); let l = rgrid.get(k); if (!l) rgrid.set(k, (l = [])); l.push([a, b, r]);
    }
  }
  const riverDist = (x, y) => { let best = 9, w = 0; for (const [a, b] of rgrid.get(rkey(Math.floor(x), Math.floor(y))) || []) { const [d, t] = segDist(x, y, a[0], a[1], b[0], b[1]); const ww = (a[2] + (b[2] - a[2]) * t) / 2000; if (d - ww < best) { best = d - ww; w = ww; } } return [best, w]; };

  // hamlets: small unnamed farm villages on the open farmland, about one in three squares (doc 04 B5), and fewer in
  // the land round the heartland; never near a named place or in a river
  const occ = new Map(), okey = (x, y) => Math.floor(x) * 4096 + Math.floor(y);
  const put = (s) => { const k = okey(s.x, s.y); let l = occ.get(k); if (!l) occ.set(k, (l = [])); l.push(s); };
  spec.settlements.forEach(put);
  const near = (x, y, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of occ.get(okey(x + i, y + j)) || []) if (Math.hypot(s.x - x, s.y - y) < r) return true; return false; };
  for (let iy = DOMAIN.y0 + 1; iy < DOMAIN.y1 - 1; iy++) for (let ix = DOMAIN.x0 + 1; ix < DOMAIN.x1 - 1; ix++) {
    const b = spec.biomeAt(ix, iy), inHeart = ix >= 0 && iy >= 0 && ix < 16 && iy < 16;
    const p = { riverine_farmland: 0.36, dry_grassland: 0.22, terai_grassland: 0.18, battlefield_plain: 0.12, ravines: 0.1, aravalli_scrub: 0.1, thar_margin: 0.06 }[b] || 0;
    if (!p || hash2(ix, iy, 811) > p * (inHeart ? 1 : 0.55)) continue;
    const x = ix + 0.2 + hash2(ix, iy, 812) * 0.6, y = iy + 0.2 + hash2(ix, iy, 813) * 0.6;
    if (near(x, y, inHeart ? 0.75 : 1.2) || riverDist(x, y)[0] < 0.22) continue;
    const herd = b === 'dry_grassland' || b === 'thar_margin' || b === 'aravalli_scrub';
    put(spec.settlements[spec.settlements.push({ id: `hamlet_${ix}_${iy}`, name: null, kind: herd && hash2(ix, iy, 814) < 0.5 ? 'herders_camp' : 'hamlet', x, y, size: 0.12 + hash2(ix, iy, 815) * 0.06, biome: b, made: true }) - 1]);
  }

  // tracks: every place not on a road gets a cart track to the nearest road (a bend in the middle); the heartland's keep
  // to the heartland's roads
  const onRoad = (x, y) => { let best = null; for (const r of spec.roads) { if (r.cls === 'track' || (r.far && x < 17)) continue; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1]; if (best && (Math.min(a[0], b[0]) - x > best.d || x - Math.max(a[0], b[0]) > best.d || Math.min(a[1], b[1]) - y > best.d || y - Math.max(a[1], b[1]) > best.d)) continue; const [d, t] = segDist(x, y, a[0], a[1], b[0], b[1]); if (best && d >= best.d) continue; const q = { d, x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t }; if (!asWas && (d > 0.12 || r.cls === 'pilgrim_path')) { const [e, w] = riverDist(q.x, q.y); if (w > 0.02 && e < w * 0.36 + 0.012) continue; } best = q; } } return best; };          // (a track does not begin in the middle of a river)
  // (the road's nearest point lies within the walls of a far city, or of one with streets of its own: out at its gate, not through the wall)
  const inFar = (r) => walled.find((t) => (t.x > 16.5 || PLANNED.has(t.id)) && Math.max(Math.abs(r.x - t.x), Math.abs(r.y - t.y)) < t.size * 0.5 * 0.86 + (t.x > 16.5 ? 0.07 : 0));
  const fromGate = (t, s) => { const p = toGates([[t.x, t.y], [s.x, s.y]]); return p[1][1] > t.y + 0.1 ? p.slice(1) : p; };          // (the king's house stands north of the middle)
  const byDist = spec.settlements.filter((s) => s.kind !== 'war_camp').map((s) => ({ s, r: onRoad(s.x, s.y) })).sort((a, b) => a.r.d - b.r.d);
  for (const { s } of byDist) {
    const r = onRoad(s.x, s.y); if (!r || r.d < 0.12 || r.d > 9) continue;
    const mx = (s.x + r.x) / 2 + (hash2(s.x * 100, s.y * 100, 5) - 0.5) * r.d * 0.25, my = (s.y + r.y) / 2 + (hash2(s.x * 100, s.y * 100, 6) - 0.5) * r.d * 0.25;
    const cls = s.kind === 'ashrama' ? 'pilgrim_path' : s.made ? 'track' : 'village_track';
    spec.roads.push({ id: 'track_' + s.id, name: null, cls, pts: dry('track_' + s.id, chaikin(inFar(r) ? fromGate(inFar(r), s) : s.from && walled.includes(s) ? toGates([[r.x, r.y], [s.x, s.y]]) : [[r.x, r.y], [mx, my], [s.x, s.y]], 2)), to: s.id, ...(s.x >= 17 && { far: true }) });
  }

  // a ring road round each walled capital, a little outside its moat (the race of ch06 goes twice round the walls)
  for (const t of walled) {
    if (t.kind !== 'capital' && t.kind !== 'city') continue;
    const R = t.size * 0.5 * 0.86 + 0.06, c = 0.06, pts = [];
    for (let k = 0; k < 4; k++) {
      const a0 = k * Math.PI / 2;
      const cx = t.x + (k === 0 || k === 3 ? 1 : -1) * (R - c), cy = t.y + (k < 2 ? 1 : -1) * (R - c);
      for (let q = 0; q <= 4; q++) { const a = a0 + (q / 4) * Math.PI / 2; pts.push([cx + Math.cos(a) * c, cy + Math.sin(a) * c]); }
    }
    pts.push(pts[0]);
    spec.roads.push({ id: 'ring_' + t.id, name: null, cls: 'village_track', race: true, pts });
    // and a worn road out of each gate to it (where no road of the plan comes in already)
    const S = t.size * 0.5 * 0.86;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const gx = t.x + dx * S, gy = t.y + dy * S;
      if (spec.roads.some((r) => !r.race && r.pts.some((q) => Math.hypot(q[0] - gx, q[1] - gy) < 0.03))) continue;
      spec.roads.push({ id: 'gate_' + t.id + '_' + dx + '_' + dy, name: null, cls: 'village_track', race: true, pts: [[t.x + dx * (S - 0.06), t.y + dy * (S - 0.06)], [gx, gy], [t.x + dx * (R + 0.01), t.y + dy * (R + 0.01)]] });
    }
  }

  // life along the roads: about every 200 m something by the way (a well under a shade tree, a parked cart, a sacred
  // tree on its stone platform, a stone seat, a milestone every krosha, a seller's awning near a village), on one side
  spec.roadside = []; spec.roadTrees = [];
  for (const r of spec.roads) {
    if (r.cls === 'track' || r.race || !/kings_road|village_track/.test(r.cls)) continue;
    const hw = (ROAD_HALF[r.cls] || 2) / 1000; let walked = 0, next = 0.12 + hash2(r.id.length, 3, 71) * 0.1, mile = 0.9;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue;
      const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
      for (let t = 0; t < L; t += 0.01) {
        walked += 0.01; const x = a[0] + ux * t, y = a[1] + uy * t;
        if (x < DOMAIN.x0 + 1 || y < DOMAIN.y0 + 1 || x > DOMAIN.x1 - 1 || y > DOMAIN.y1 - 1) continue;
        const k = Math.round(walked * 100), side = hash2(k, r.pts.length, 72) < 0.5 ? -1 : 1, off = hw + 0.007 + hash2(k, 1, 73) * 0.004;
        const px = x - uy * off * side, py = y + ux * off * side, rot = Math.atan2(ux, -uy) + (side > 0 ? Math.PI : 0);
        if (walked >= mile) { mile += 3.2; spec.roadside.push({ x: x - uy * (hw + 0.003) * side, y: y + ux * (hw + 0.003) * side, kind: 'mile', rot }); }
        if (walked < next) continue;
        next = walked + 0.17 + hash2(k, 2, 74) * 0.08;
        if (planned.some((t) => Math.max(Math.abs(px - t.x), Math.abs(py - t.y)) < t.size * 0.5 * 0.86)) continue;          // (in the streets of a capital: its own plan)
        const near = spec.settlements.some((s) => Math.hypot(s.x - px, s.y - py) < s.size * 0.5 + 0.25);
        const h = hash2(k, 3, 75), kind = near ? (h < 0.5 ? 'stall' : h < 0.75 ? 'cart' : 'well') : h < 0.28 ? 'well' : h < 0.5 ? 'cart' : h < 0.7 ? 'shrine' : h < 0.85 ? 'seat' : 'grove';
        spec.roadside.push({ x: px, y: py, kind, rot });
        // a shade tree by the well, the seat and the grove; a sacred fig on the shrine's platform
        if (kind !== 'cart' && kind !== 'stall') spec.roadTrees.push([px - uy * side * 0.006, py + ux * side * 0.006, kind === 'shrine' ? 1 : hash2(k, 4, 76) < 0.5 ? 0 : 1, kind === 'shrine' ? [px, py] : null]);
      }
    }
  }

  // where a road crosses a river: a ford where the water is narrow (under 140 m), else a ferry on both banks
  for (const road of spec.roads) for (let i = 0; i < road.pts.length - 1; i++) {
    const a = road.pts[i], b = road.pts[i + 1];
    const seen = new Set();
    for (let gx = Math.floor(Math.min(a[0], b[0])); gx <= Math.floor(Math.max(a[0], b[0])); gx++) for (let gy = Math.floor(Math.min(a[1], b[1])); gy <= Math.floor(Math.max(a[1], b[1])); gy++) for (const [c, d, r] of rgrid.get(rkey(gx, gy)) || []) {
      if (seen.has(c)) continue; seen.add(c);
      const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(den) < 1e-12) continue;
      const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, w = c[2] + (d[2] - c[2]) * u;
      if (spec.fords.some((f) => Math.hypot(f.x - x, f.y - y) < 0.15) || spec.ferries.some((f) => Math.hypot(f.x - x, f.y - y) < 0.3)) continue;
      const along = [(d[0] - c[0]), (d[1] - c[1])]; const l = Math.hypot(along[0], along[1]) || 1;
      if (w < 140) spec.fords.push({ x, y, r: w / 2000 + 0.03, river: r.id, road: road.id, w });
      else spec.ferries.push({ x, y, river: r.id, road: road.id, w, dir: [along[0] / l, along[1] / l] });
    }
  }
  // an army's camp that a river cuts: a ford where its main street (west to east through the middle, towns.js armyCamp)
  // meets the water, for the men, the horses and the cars between the tents and the gate to the field
  for (const s of spec.settlements) if (s.kind === 'war_camp') {
    const R = s.size * 0.5 + 0.03, seen = new Set();
    for (let gx = Math.floor(s.x - R); gx <= Math.floor(s.x + R); gx++) for (const [c, d, r] of rgrid.get(rkey(gx, Math.floor(s.y))) || []) {
      if (seen.has(c) || (c[1] - s.y) * (d[1] - s.y) > 0) continue; seen.add(c);
      const t = (s.y - c[1]) / (d[1] - c[1] || 1e-9), x = c[0] + (d[0] - c[0]) * t, w = c[2] + (d[2] - c[2]) * t; if (Math.abs(x - s.x) > R || w > 140) continue;
      if (!spec.fords.some((f) => Math.hypot(f.x - x, f.y - s.y) < 0.1)) spec.fords.push({ x, y: s.y, r: w / 2000 + 0.03, river: r.id, road: null, camp: s.id, dir: [1, 0], w });
    }
  }
  // the plan's ferry villages and ferry places that are not on a road: a ferry there too
  for (const s of spec.settlements) if (s.kind === 'ghat_village') {
    const [d, ] = riverDist(s.x, s.y); if (d > 0.5 || spec.ferries.some((f) => Math.hypot(f.x - s.x, f.y - s.y) < 0.8)) continue;
    spec.ferries.push({ x: s.x, y: s.y, river: null, road: null, w: 0, at: s.id });
  }
  // fords of locations.json (kind "ford"): a shallow crossing at the place
  if (locs && locs.locations) {
    const byId = new Map(locs.locations.map((l) => [l.id, l]));
    const sett = new Map(spec.settlements.map((s) => [s.id, s]));
    const pos = (l, depth = 0) => {
      if (!l || depth > 6) return null; const at = typeof l.at === 'string' ? { poi: l.at } : l.at || {};
      let base = null;
      if (at.settlement && sett.has(at.settlement)) { const s = sett.get(at.settlement); base = [s.x, s.y]; }
      if (!base && at.poi) { const p = spec.pois.find((q) => q.id === at.poi); if (p) base = [p.x, p.y]; }
      if (!base && at.location) base = pos(byId.get(at.location), depth + 1);
      if (!base) return null; const o = Array.isArray(l.offset_m) ? l.offset_m : [0, 0];
      return [base[0] + (o[0] || 0) / 1000, base[1] + (o[1] || 0) / 1000];
    };
    // every place of the missions and the world (a town's houses keep off them: towns.js)
    spec.spots = [];
    // (the sixth: the place is meant to lie in crops or among trees, so they are left round it: GREEN_PLACE)
    for (const l of locs.locations) { const p = pos(l); if (p) spec.spots.push([p[0], p[1], l.kind || 'other', l.id, l.clear_radius_m || 0, greenPlace(l.kind, l.id), !!l.in_water, l.trodden_m || 0, l.set ? (l.clear_radius_m || 0) + 2 : 0]); }      // (the seventh: it lies in the water, height.js; the ninth: so much room the yard, the hamlet or the market takes that stands there, scene_places.js; the eighth: so far round it no plant stands, green_place.js)
    // (nor does a stall, a well or a cart by the road stand in such a place, or in a mission's open ground: a seller's awning stood in the
    // snake people's yard and one in Maya's hall)
    { const room = spec.spots.filter((q) => q[8] || q[4]), free = (x, y) => !room.some((q) => Math.hypot(q[0] - x, q[1] - y) * 1000 < Math.max(q[8] || 0, q[4] || 0) + 2.5); spec.roadside = spec.roadside.filter((t) => free(t.x, t.y)); spec.roadTrees = spec.roadTrees.filter((t) => !t[3] || free(t[3][0], t[3][1])); }
    // the race road of the arena (ch02): a straight track from its start past its turning post, a stand beside it
    const at = (id) => spec.spots.find((q) => q[3] === id);
    const st = at('loc_arena_road_start'), po = at('loc_arena_road_post'), sd = at('loc_arena_road_stand');
    if (st && po) {
      const dx = po[0] - st[0], dy = po[1] - st[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      spec.roads.push({ id: 'race_track_arena', name: null, cls: 'kings_road', race: true, pts: [[st[0] - ux * 0.04, st[1] - uy * 0.04], [po[0] + ux * 0.06, po[1] + uy * 0.06]] });
      if (sd) spec.settlements.push({ id: 'ground_arena_stand', name: null, kind: 'grandstand', x: sd[0], y: sd[1], size: 0.06, made: true, face: [st[0] - sd[0], st[1] - sd[1]], along: [ux, uy] });
    }
    // contest grounds out in the open (the svayamvara field, a race line, an archery range): stands round them
    const inWalls = (x, y) => spec.settlements.some((s) => ['capital', 'city', 'town', 'hill_fort', 'fort'].includes(s.kind) && Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) < s.size * 0.5 * 0.86 + 0.04);
    for (const [x, y, kind, id] of spec.spots) {
      if (!/svayamvara|contest|archery_range|wrestl|tourney/.test(id) || inWalls(x, y)) continue;
      if (spec.settlements.some((s) => s.kind === 'contest' && Math.hypot(s.x - x, s.y - y) < 0.12)) continue;
      spec.settlements.push({ id: 'ground_' + id, name: null, kind: 'contest', x, y, size: 0.1, made: true });
    }
    for (const p of spec.pois) spec.spots.push([p.x, p.y]);
    for (const l of locs.locations) if (l.kind === 'ford') {
      const p = pos(l); if (!p) continue; const [d, w] = riverDist(p[0], p[1]);
      if (d < 0.2 && w * 2000 < 300 && !spec.fords.some((f) => Math.hypot(f.x - p[0], f.y - p[1]) < 0.1)) spec.fords.push({ x: p[0], y: p[1], r: w * 1.35 + 0.03, river: null, road: null, loc: l.id, w: w * 2000 });
    }
  }
  for (const [id, x, y] of TILE_ENDS) { const r = spec.roads.find((q) => q.id === id); if (r) r.pts = leadTo(r.pts, x, y); }
  for (const plan of [planForms, planSea, planSites, planLooks]) plan(spec, regions, locs);          // (the better map, docs/design/27: each in its own file)
  return spec;
}
