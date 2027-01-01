// Roadside scenes, avenues, border stones (plan 27, 5.5; package M7): WHERE they are.  What they look like: sites_kit.js; the living part of
// it (what is near the hero is built, stops him, may be used): sites_live.js; the words: sites_words.js.
// Used in the page and in the land worker: no three.js and nothing of the game in this file (the worker only plans).
//
// planSites(spec, regions, locs): once, at the end of makeSpec (spec.js).  Every road is walked from its beginning.  A place, a village, an avenue
// is something to see; where the next one is too far, a scene is put down: about every 430 m on the king's roads, 500 m on the others, never more than
// 600.  It stands beside the road, 40 m from every place of a mission, off every road, away from water; which one it is comes from the land there
// and from what was seen last (the same kind not again for a good while).  The same for everybody, nothing of it in a saved game.
//   spec.sites = [{ id, kind, v (which of its forms), R (m), alts: [[x, y, rot]...] (km; the first that the ground allows is taken), road }]
//   the avenues are trees in spec.roadTrees; the border stones are sites of the kind 'border'
// How the ground lies there only the land itself knows (height.js, and hills may still be raised): settle(s, fn) looks at it the first time
// anybody asks.
import { hash2 } from './noise.js';
import { FIND_SPOTS } from '../game/finds_spots.js';

const hyp = (a, b) => Math.sqrt(a * a + b * b);          // (Math.hypot is ten times as slow, and this is asked a million times)

export const CORE = [[8, 9], [9, 9], [8, 10], [9, 10]];                          // the squares of the first city: a world of their own
const HALF = { kings_road: 3.6, village_track: 1.9, pilgrim_path: 1.0, track: 1.6 }; // spec.js ROAD_HALF (m)
export const SPOT_M = 40, GAP_M = 600, DRY = 1.2;
const AVENUE_M = 400, AVENUE_STEP = 14, STEP = 0.014;

// land: what kind of land each likes (biomes of regions.json, 3 the most); near: 'river' (within 350 m), 'village' (within 1.2 km);
// main: king's roads only; R: metres round its middle; trees: [east, north..] see below: x along the road, z towards the road (m), kind of build.js
const FARM = { riverine_farmland: 3, terai_grassland: 2, coast: 1, rocky_hills_valley: 1, northwest_upland: 1, dry_grassland: 1, ravines: 1 };
const DRYL = { dry_grassland: 3, thar_margin: 3, aravalli_scrub: 3, ravines: 2, northwest_upland: 2, battlefield_plain: 1, rocky_hills_valley: 1 };
const WOOD = { sal_forest: 3, dry_deciduous_forest: 3, siwalik_foothills: 2, terai_grassland: 1, aravalli_scrub: 0.5 };
const ANY = { any: 1.4 };
export const KINDS = {
  well: { R: 8, land: { ...ANY, ...FARM, dry_grassland: 2 }, trees: [[-3.5, -5.5, 1]] },             // a well under a banyan, women with pots
  chariot: { R: 7, land: { any: 1.6 }, main: true },                                                // a broken chariot and its driver
  shrine: { R: 6, land: ANY, trees: [[0.4, -4.6, 1]] },                                             // a small shrine with fresh flowers under a fig
  caravan: { R: 9, land: { any: 1.6, ...DRYL }, main: true, trees: [[6.5, -6.5, 0]] },               // two carts, bullocks, a pot on the fire
  kiln: { R: 8, land: FARM, near: 'village' },                                                       // a potter's kiln
  landing: { R: 7, land: ANY, near: 'river' },                                                       // those who wait for the ferry
  hermit: { R: 7, land: { ...WOOD, rocky_hills_valley: 2, siwalik_foothills: 3, any: 0.3 }, trees: [[-5, -4, 1]] },
  pyre: { R: 7, land: { any: 0.7 }, near: 'river', lone: true },                                       // a cremation ground
  watch: { R: 6, land: { any: 1 }, main: true },                                                      // a post of the king's guard
  harvest: { R: 9, land: FARM },                                                                     // a field at harvest
  bones: { R: 8, land: { battlefield_plain: 6, dry_grassland: 1.5, ravines: 1.5, thar_margin: 1, aravalli_scrub: 1, northwest_upland: 1 }, lone: true },
  charcoal: { R: 7, land: WOOD },                                                                    // charcoal burners
  honey: { R: 6, land: WOOD, trees: [[0, -2.8, 0]] },                                                // the honey tree
  machan: { R: 6, land: { ...FARM, terai_grassland: 3 } },                                           // the stand of a field's watcher
  swing: { R: 7, land: { riverine_farmland: 2, terai_grassland: 1, coast: 1, any: 0.4 }, near: 'village', trees: [[0, -5.6, 1]] },
  threshing: { R: 8, land: { ...FARM, battlefield_plain: 1 } },                                      // the threshing floor
  mango: { R: 7, land: { ...FARM, any: 0.8 }, trees: [[-3.4, -4.6, 0]] },                             // fruit for sale in the shade
  fish: { R: 7, land: { coast: 4, any: 1.4 }, near: 'river' },                                       // fish on the racks
  dyers: { R: 8, land: { riverine_farmland: 2, coast: 2, any: 0.8 }, near: 'village' },              // coloured cloth on the lines
  yajna: { R: 7, land: { any: 0.9, siwalik_foothills: 2 } },                                         // a fire altar and two priests
  mound: { R: 7, land: { any: 0.6, battlefield_plain: 2, dry_grassland: 2, thar_margin: 1.5, aravalli_scrub: 1.5, rocky_hills_valley: 1.5 }, lone: true },
  snake: { R: 6, land: { ...WOOD, any: 0.9 }, trees: [[3.6, -4.2, 2]] },                              // an ant hill with a snake, a bowl of milk
  salt: { R: 7, land: { thar_margin: 5, coast: 3, dry_grassland: 2, aravalli_scrub: 2, any: 0.6 } }, // the salt seller and his donkey
  wrestlers: { R: 7, land: { any: 1 }, near: 'village' },
  elephant: { R: 8, land: { sal_forest: 3, terai_grassland: 3, riverine_farmland: 1, siwalik_foothills: 2 }, main: true, trees: [[-5.6, -5, 0]] },
  rest: { R: 9, land: { any: 1.2 }, main: true, trees: [[7, -6, 1]] },                                // a rest house
  herd: { R: 8, land: { dry_grassland: 4, aravalli_scrub: 3, thar_margin: 3, terai_grassland: 2, any: 0.9 }, trees: [[-3.8, -4.6, 0]] },
  cutters: { R: 7, land: WOOD },                                                                     // wood cutters
  soldiers: { R: 8, land: { any: 0.9, battlefield_plain: 4, northwest_upland: 2 }, main: true },      // soldiers at dice
  teller: { R: 7, land: { any: 1 }, near: 'village', trees: [[0.6, -6.4, 1]] },                        // a teller of tales
  carver: { R: 7, land: { rocky_hills_valley: 4, aravalli_scrub: 3, siwalik_foothills: 2, northwest_upland: 2, any: 0.4 } },
  goats: { R: 7, land: { ...DRYL, siwalik_foothills: 2 } },                                          // goats at a thorn tree
  jackals: { R: 6, land: { battlefield_plain: 3, ravines: 3, thar_margin: 1.5, sal_forest: 0.8, dry_deciduous_forest: 0.8 }, lone: true }, // a dead ox, vultures
  border: { R: 3, land: {} },
};
const NAMES = Object.keys(KINDS).filter((k) => k !== 'border');

// the region (regions.json) a point lies in: the smallest box round it; null: far land
export function regionAt(regions, x, y) {
  let best = null, a = 1e9; for (const r of regions.regions) { const b = r.bbox_km; if (!b || x < b[0] || y < b[1] || x >= b[2] || y >= b[3]) continue; const q = (b[2] - b[0]) * (b[3] - b[1]); if (q < a) { a = q; best = r.id; } } return best;
}

// things by their square, for quick questions
class Grid {
  constructor(size) { this.size = size; this.m = new Map(); }
  put(x, y, it, r = 0) { const s = this.size; for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++) for (let j = Math.floor((y - r) / s); j <= Math.floor((y + r) / s); j++) { const k = i * 65536 + j; const l = this.m.get(k); if (l) l.push(it); else this.m.set(k, [it]); } }
  leg(a, b, it, r) { const n = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / this.size * 2)); let last = null; for (let q = 0; q <= n; q++) { const x = a[0] + (b[0] - a[0]) * q / n, y = a[1] + (b[1] - a[1]) * q / n, s = this.size; for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++) for (let j = Math.floor((y - r) / s); j <= Math.floor((y + r) / s); j++) { const k = i * 65536 + j; let l = this.m.get(k); if (!l) this.m.set(k, (l = [])); if (l[l.length - 1] !== it) l.push(it); } } void last; }
  at(x, y) { return this.m.get(Math.floor(x / this.size) * 65536 + Math.floor(y / this.size)) || NONE; }
}
const NONE = [];
const legDist = (l, x, y) => { const dx = l.bx - l.ax, dy = l.by - l.ay, q = dx * dx + dy * dy; let t = q > 0 ? ((x - l.ax) * dx + (y - l.ay) * dy) / q : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return hyp(l.ax + dx * t - x, l.ay + dy * t - y); };

export function planSites(spec, regions) {
  spec.sites = []; const S = spec.sites, D = spec.domain;
  // ---- what is there already
  const spots = new Grid(0.1), legs = new Grid(0.1), water = new Grid(0.5), mine = new Grid(0.25), wide = new Grid(4.5);
  for (const q of spec.spots) spots.put(q[0], q[1], q, 0.055);
  for (const r of spec.roads) for (let i = 0; i + 1 < r.pts.length; i++) { const a = r.pts[i], b = r.pts[i + 1]; legs.leg(a, b, { ax: a[0], ay: a[1], bx: b[0], by: b[1], hw: HALF[r.cls] || 1.6, r }, 0.03); }
  for (const r of spec.rivers) for (let i = 0; i + 1 < r.pts.length; i++) { const a = r.pts[i], b = r.pts[i + 1]; water.leg(a, b, { ax: a[0], ay: a[1], bx: b[0], by: b[1], w: Math.max(a[2] || 0, b[2] || 0) / 2 }, 0.5); }
  const river = (x, y) => { let d = 9; for (const l of water.at(x, y)) d = Math.min(d, legDist(l, x, y) - l.w / 1000); return d; };          // km to the water's edge (over 0.5: 9)
  const reach = (s) => s.size * 0.5 * (s.walled || /capital|city|town|fort/.test(s.kind) ? 1.12 : 1.25) + (s.kind === 'capital' ? 0.16 : 0.05);          // how far a place goes
  const towns = new Grid(0.5), places = new Grid(1); for (const s of spec.settlements) places.put(s.x, s.y, s, 1.3 + s.size * 0.5); for (const s of spec.settlements) towns.put(s.x, s.y, s, reach(s) + 0.07);
  const inTown = (x, y, pad) => towns.at(x, y).some((s) => Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) < reach(s) + pad);
  const inCore = (x, y, pad = 0) => CORE.some(([i, j]) => x > i - pad && y > j - pad && x < i + 1 + pad && y < j + 1 + pad);
  const inLand = (x, y) => x > D.x0 + 1.1 && y > D.y0 + 1.1 && x < D.x1 - 1.1 && y < D.y1 - 1.1;
  // may a circle of R metres lie there?
  const free = (x, y, R, apart) => {
    if (!inLand(x, y) || inCore(x, y, 0.15) || inTown(x, y, R / 1000 + 0.02)) return false;
    for (const q of spots.at(x, y)) if (hyp(q[0] - x, q[1] - y) * 1000 < Math.max(SPOT_M, (q[4] || 0) + 4) + R) return false;
    for (const l of legs.at(x, y)) if (legDist(l, x, y) * 1000 < l.hw + R + 1.6) return false;
    if (river(x, y) * 1000 < R + 14) return false;
    for (const f of spec.fords) if (hyp(f.x - x, f.y - y) < f.r + 0.03) return false;
    for (const s of mine.at(x, y)) if (s.alts.some((a) => hyp(a[0] - x, a[1] - y) < apart)) return false;
    return true;
  };
  const roads = spec.roads.filter((r) => !r.race && r.pts.length > 1);
  const RANK = { kings_road: 0, village_track: 1, pilgrim_path: 2, track: 3 };
  const lines = roads.map((r) => line(r)).sort((a, b) => RANK[a.r.cls] - RANK[b.r.cls]);          // (sort keeps the order inside a class)

  // ---- the avenues: the last 400 m before a capital's walls (the first city: before its squares)
  const caps = spec.settlements.filter((s) => s.kind === 'capital'), rows = [];
  for (const L of lines) {
    if (L.r.cls !== 'kings_road') continue; L.avenue = [];
    for (const s of caps) {
      const core = s.id === 'hastinapura', out = (x, y) => (core ? !inCore(x, y, 0.01) : Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) > reach(s) - 0.03);
      for (const end of [0, 1]) {
        const p0 = L.at(end ? L.len : 0); if (hyp(p0[0] - s.x, p0[1] - s.y) > s.size * 0.5 + 0.3) continue;
        let d = 0; const go = (q) => L.at(end ? L.len - q : q); while (d < L.len && !out(...go(d))) d += 0.004; if (d + 0.1 > L.len) continue;
        const to = Math.min(L.len - 0.02, d + AVENUE_M / 1000), kind = AVENUE[s.id] ?? 0, step = AVENUE_STEP / 1000; L.avenue.push(end ? [L.len - to, L.len - d] : [d, to]);
        for (let q = d + 0.004, i = 0; q < to; q += step, i++) { const [x, y, ux, uy] = go(q); for (const side of [-1, 1]) { const off = (HALF.kings_road + 4.6) / 1000; rows.push([x - uy * off * side, y + ux * off * side, i % 5 === 4 ? kind : AVENUE_2[kind] ?? kind, L.r]); } }
      }
    }
  }
  const mean = [], row = new Grid(0.05);
  for (const [x, y, kind] of rows) {
    if (!inLand(x, y) || inCore(x, y)) continue; if (legs.at(x, y).some((l) => legDist(l, x, y) * 1000 < l.hw + 2.6) || river(x, y) * 1000 < 12) continue;
    if (row.at(x, y).some((t) => hyp(t[0] - x, t[1] - y) < 0.0085)) continue; const t = [x, y, kind, [x, y]]; mean.push(t); row.put(x, y, t, 0.009);
  }
  // (the wells and carts that stood in its row give way to it)
  const inRow = (x, y, m) => row.at(x, y).some((t) => hyp(t[0] - x, t[1] - y) * 1000 < m); spec.roadside = spec.roadside.filter((t) => !inRow(t.x, t.y, 4.5)); spec.roadTrees = spec.roadTrees.filter((t) => !inRow(t[0], t[1], 8)).concat(mean); spec.avenues = mean.length;

  // ---- the border stones: a pair where a road goes from one region into another (each its own name)
  for (const L of lines) {
    if (L.r.cls === 'track') continue; let was = null, last = -9;
    for (let d = 0; d <= L.len; d += 0.01) {
      const [x, y] = L.at(d), g = regionAt(regions, x, y); if (g === was) continue; const from = was; was = g; if (d === 0 || (!from && !g) || d - last < 0.3) continue;
      for (const o of [0, 0.02, -0.02, 0.04, -0.04, 0.07, -0.07, 0.1, -0.1, 0.14, -0.14, 0.18, -0.18]) {
        const q = d + o; if (q < 0.03 || q > L.len - 0.03) continue; const [bx, by, ux, uy] = L.at(q), off = L.hw + 2.4;
        const sides = [-1, 1].map((s) => [bx - uy * off / 1000 * s, by + ux * off / 1000 * s]);
        if (inCore(bx, by, 0.15) || inTown(bx, by, 0.05) || river(bx, by) < 0.03 || sides.some(([sx, sy]) => legs.at(sx, sy).some((l) => l.r !== L.r && legDist(l, sx, sy) * 1000 < l.hw + 1.5) || spots.at(sx, sy).some((p) => hyp(p[0] - sx, p[1] - sy) * 1000 < SPOT_M + 3))) continue;
        if (mine.at(bx, by).some((s) => hyp(s.alts[0][0] - bx, s.alts[0][1] - by) < 0.16)) continue;
        const s = { id: 'b' + S.length, kind: 'border', v: S.length % 3, R: off + 1.2, alts: [[bx, by, Math.atan2(uy, ux)]], road: L.r.id, off, from, to: g, d: q }; S.push(s); mine.put(bx, by, s, 0.17); last = d; break;
      }
    }
  }

  // ---- the scenes
  const uses = {};
  for (const L of lines) {
    // what is there already along this road: places, the first city, avenues, border stones, scenes of the roads done before
    const seen = L.stops = []; let open = null;
    for (let d = 0; d <= L.len + 1e-9; d += 0.03) {
      const [x, y] = L.at(d), on = inTown(x, y, 0.06) || inCore(x, y, 0.03) || !inLand(x, y) || (L.avenue || []).some(([a, b]) => d >= a && d <= b) || mine.at(x, y).some((s) => hyp(s.alts[0][0] - x, s.alts[0][1] - y) < s.R / 1000 + 0.03);
      if (on) { if (open === null) open = d; } else if (open !== null) { seen.push([open, d]); open = null; }
    }
    if (open !== null) seen.push([open, L.len]);
    const most = GAP_M / 1000 - 0.03, want = L.r.cls === 'kings_road' ? 0.43 : 0.5; let p = seen.length && seen[0][0] <= 0.05 ? seen[0][1] : 0, i = 0; const recent = [], no = new Set();
    // (a scene begins a road too: half the way of a gap from its end)
    for (let guard = 0; guard < 400; guard++) {
      while (i < seen.length && seen[i][1] <= p) i++; const next = i < seen.length ? seen[i][0] : L.len + 0.25;
      if (next - p <= most) { if (i >= seen.length) break; p = seen[i][1]; for (const s of S) if (s.road === L.r.id && Math.abs(s.d - p) < 0.05) recent.push(s.kind); continue; }
      // not one short piece at the end: the way that is left is parted evenly
      const n = Math.ceil((next - p) / want - 0.25) || 1, aim = p + Math.min(want, (next - p) / Math.max(2, n)) * (0.94 + 0.12 * hash2(Math.round(p * 500), L.salt, 11));
      let done = null; const tries = []; const a0 = Math.round(aim / STEP); for (let q = 0; q <= 22; q++) { tries.push(a0 - q); if (q) tries.push(a0 + q); }
      for (const k of tries) {
        const d = k * STEP; if (d < p + 0.16 || d > p + most || d > L.len - 0.01 || no.has(k)) continue; const [x, y] = L.at(d); const o = pick(x, y, L, d, recent); if (!o) { no.add(k); continue; } done = o; break;
      }
      if (!done) { p += 0.05; L.short = (L.short || 0) + 1; continue; }          // (no room: the test counts such stretches)
      S.push(done); wide.put(done.alts[0][0], done.alts[0][1], done); for (const a of done.alts) mine.put(a[0], a[1], done, 0.17); recent.push(done.kind); p = done.d;
    }
  }
  // which scene, and where beside the road; null: nothing fits here
  function pick(x, y, L, d, recent) {
    if (!place(L, d, 6, 1).length) return null;
    const biome = spec.biomeAt ? spec.biomeAt(Math.floor(x), Math.floor(y)) : 'riverine_farmland', wet = river(x, y), main = L.r.cls === 'kings_road'; let vil = 9; for (const s of places.at(x, y)) vil = Math.min(vil, hyp(s.x - x, s.y - y) - s.size * 0.5);
    const near = {}; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of wide.at(x + i * 4.5, y + j * 4.5)) { const a = s.alts[0], q = hyp(a[0] - x, a[1] - y); if (q < 4.5) near[s.kind] = Math.min(near[s.kind] ?? 9, q); }
    for (const [apart, back] of [[2.6, 9], [1.3, 6], [0.6, 4]]) {          // (where many small tracks run side by side the kinds would run out)
    const list = NAMES.map((k, n) => {
      const K = KINDS[k]; let w = K.land[biome] ?? K.land.any ?? 0; if (!w || (K.main && !main)) return null; if (K.near === 'river') { if (wet > 0.35) return null; w *= 2.4; } if (K.near === 'village') { if (vil > 1.2) return null; w *= 1.4; } if (K.lone && vil < 0.35) return null;
      const ago = recent.lastIndexOf(k); if (ago >= 0 && recent.length - ago < back) return null; const q = near[k]; if (q !== undefined) { if (q < apart) return null; w *= 0.25 + 0.75 * (q - apart) / 1.9; } w /= 1 + 0.07 * (uses[k] || 0);
      return [k, Math.pow(hash2(Math.round(x * 997), Math.round(y * 991), 31 + n), 1 / w)];
    }).filter(Boolean).sort((a, b) => b[1] - a[1]);
    for (const [k] of list) { const K = KINDS[k], alts = place(L, d, K.R); if (!alts.length) continue; const v = uses[k] || 0; uses[k] = v + 1; return { id: 's' + S.length, kind: k, v, R: K.R, alts, road: L.r.id, d }; }
    }
    return null;
  }
  // the circles of R metres beside the road near d, the best first (at most eight; the ground chooses later)
  function place(L, d, R, most = 8) {
    const out = [], main = L.r.cls !== 'track', first = hash2(Math.round(d * 1000), L.salt, 12) < 0.5 ? -1 : 1;
    for (const [along, far] of [[0, 0], [0.012, 0], [-0.012, 0], [0, 5], [0.024, 2], [-0.024, 2], [0.02, 11], [-0.02, 11]]) for (const side of [first, -first]) {
      const q = d + along; if (q < 0.005 || q > L.len - 0.005 || out.length >= most) continue; const [x, y, ux, uy] = L.at(q), off = (L.hw + 2.6 + R + far) / 1000 * side, X = x - uy * off, Y = y + ux * off;
      if (free(X, Y, R, main ? 0.16 : 0.128)) out.push([X, Y, Math.atan2(uy, ux) + (side > 0 ? 0 : Math.PI)]);
    }
    return out;
  }
  // ---- what stood there by the road before gives way to a scene
  const gone = (x, y, m) => mine.at(x, y).some((s) => s.kind !== 'border' && s.alts.some((a) => hyp(a[0] - x, a[1] - y) * 1000 < s.R + m)) || mine.at(x, y).some((s) => s.kind === 'border' && hyp(s.alts[0][0] - x, s.alts[0][1] - y) * 1000 < s.R + m);
  spec.roadside = spec.roadside.filter((t) => !gone(t.x, t.y, 3)); spec.roadTrees = spec.roadTrees.filter((t) => t[3] && t[3][0] === t[0] ? true : !gone(t[3] ? t[3][0] : t[0], t[3] ? t[3][1] : t[1], 5));
  spec.siteLines = lines.map((L) => ({ id: L.r.id, cls: L.r.cls, len: L.len, stops: L.stops, short: L.short || 0 }));
}
// a neem or a fig or what grows there; every fifth of a row is of the first kind
const AVENUE = { hastinapura: 1, indraprastha: 1, ahichchhatra: 0, kampilya: 1, mathura: 0, viratanagara: 0, girivraja: 1, dwaraka: 7, takshashila: 2 }, AVENUE_2 = { 1: 0, 0: 2 };

// a road as a line: at(d) -> [x, y, ux, uy] d km from its beginning
function line(r) {
  const P = r.pts, acc = [0]; for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); let salt = 7; for (const c of r.id) salt = (salt * 31 + c.charCodeAt(0)) % 65521; let k = 0;
  return { r, len: acc[acc.length - 1], hw: HALF[r.cls] || 1.6, salt, at(d) {
    if (d < acc[k]) k = 0; while (k < P.length - 2 && acc[k + 1] < d) k++; const a = P[k], b = P[k + 1], L = acc[k + 1] - acc[k] || 1e-9, t = Math.max(0, Math.min(1, (d - acc[k]) / L)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / L, (b[1] - a[1]) / L];
  } };
}

// ---------------------------------------------------------------- on the ground (page and worker)
const o1 = {};
// The place the ground allows: dry, off the roads, as level as can be had.  Sets s.at = [x, y, rot] (km), or null: no scene here
export function settle(s, fn) {
  if (s.at !== undefined) return s.at; s.at = null; let best = 1e9;
  for (const a of s.alts) {
    let lo = 1e9, hi = -1e9, bad = false; const R = s.R / 1000;
    for (let k = 0; k < 13 && !bad; k++) {
      const q = k === 12 ? 0 : k < 8 ? 1 : 0.5, w = k * (k < 8 ? 0.7854 : 1.5708); fn.sample(a[0] + Math.cos(w) * R * q, a[1] + Math.sin(w) * R * q, o1);
      if (s.kind === 'border' && k < 12) { if (o1.h < DRY) bad = true; continue; }
      if (o1.h < DRY || o1.moat > 0.2 || (q < 1 && s.kind !== 'border' && o1.road > 0.5)) bad = true; if (o1.h < lo) lo = o1.h; if (o1.h > hi) hi = o1.h;
    }
    if (bad) continue; const rough = hi - lo; if (rough > 1.2 * s.R) continue;          // (a hillside; the most level of its places is taken)
    if (rough < best) { best = rough; s.at = a; s.rough = rough; } if (rough < 0.12 * s.R) break;
  }
  return s.at;
}
// the scenes by their square km (once a plan)
function squares(spec) {
  if (spec.siteCells) return spec.siteCells; const m = new Map(); for (const s of spec.sites || []) for (const k of new Set(s.alts.flatMap((a) => [-1, 1].flatMap((i) => [-1, 1].map((j) => Math.floor(a[0] + i * 0.02) + ',' + Math.floor(a[1] + j * 0.02)))))) { if (!m.has(k)) m.set(k, []); m.get(k).push(s); }
  return (spec.siteCells = m);
}
// the scenes within r km of a point, settled
export function sitesNear(fn, x, y, r) {
  const m = squares(fn.s), out = []; for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (let j = Math.floor(y - r); j <= Math.floor(y + r); j++) for (const s of m.get(i + ',' + j) || []) if (!out.includes(s) && settle(s, fn) && hyp(s.at[0] - x, s.at[1] - y) < r) out.push(s); return out;
}
// the high places, secrets and small finds (game/finds.js) keep their ground free in the same way: by the square km
const FOUND = new Map(); for (const s of FIND_SPOTS) if (s.at && s.kind !== 'none') for (const i of new Set([Math.floor(s.at[0] - 0.02), Math.floor(s.at[0] + 0.02)])) for (const j of new Set([Math.floor(s.at[1] - 0.02), Math.floor(s.at[1] + 0.02)])) { const k = i + ',' + j; if (FOUND.has(k)) FOUND.get(k).push(s); else FOUND.set(k, [s]); }
const onFind = (x, y, m) => { for (const s of FOUND.get(Math.floor(x) + ',' + Math.floor(y)) || []) if (hyp(s.at[0] - x, s.at[1] - y) * 1000 < s.R + m) return true; return false; };
export const findsNear = (x, y, r) => { const out = []; for (const i of new Set([Math.floor(x - r), Math.floor(x + r)])) for (const j of new Set([Math.floor(y - r), Math.floor(y + r)])) for (const s of FOUND.get(i + ',' + j) || []) if (!out.includes(s) && hyp(s.at[0] - x, s.at[1] - y) < r + s.R / 1000) out.push(s); return out; };
// is the point (km) in a scene's ground, widened by m metres?
export function onSite(fn, x, y, m = 0) {
  if (onFind(x, y, m)) return true;
  const l = squares(fn.s).get(Math.floor(x) + ',' + Math.floor(y)); if (!l) return false;
  for (const s of l) { const a = settle(s, fn); if (!a) continue; const d = hyp(a[0] - x, a[1] - y) * 1000; if (s.kind === 'border' ? d < s.R + m && Math.abs((x - a[0]) * Math.cos(a[2]) + (y - a[1]) * Math.sin(a[2])) * 1000 < 1.6 + m : d < s.R + m) return true; } return false;
}
// a point of a scene: x metres along its road, z towards the road -> km.  (rot: the way the road goes, turned so that the road lies on its right)
export function sitePoint(a, x, z) { const c = Math.cos(a[2]), s = Math.sin(a[2]); return [a[0] + (x * c + z * s) / 1000, a[1] + (x * s - z * c) / 1000]; }
// the trees of a square (build.js buildTrees): none grows in a scene, each scene brings its own
export function siteTrees(fn, x0, y0, out) {
  const l = squares(fn.s).get(x0 + ',' + y0) || [], F = FOUND.get(x0 + ',' + y0) || []; if (!l.length && !F.length) return;
  for (let i = out.length - 6; i >= 0; i -= 6) if (onSite(fn, x0 + out[i] / 1000, y0 - out[i + 2] / 1000, out[i + 5] === 4 ? 0.6 : 3)) out.splice(i, 6);
  for (const s of [...l, ...F]) { const a = settle(s, fn); if (a) for (const [x, z, kind, sc] of (s.set ? s.trees : KINDS[s.kind].trees) || []) { const [tx, ty] = sitePoint(a, s.v % 2 ? -x : x, z); if (tx < x0 || ty < y0 || tx >= x0 + 1 || ty >= y0 + 1) continue; fn.sample(tx, ty, o1); out.unshift((tx - x0) * 1000, o1.h, -(ty - y0) * 1000, sc || 1.35 + hash2(Math.round(tx * 1e4), Math.round(ty * 1e4), 97) * 0.35, hash2(Math.round(tx * 1e4), 1, 98) * 6.283, kind); } }
}
