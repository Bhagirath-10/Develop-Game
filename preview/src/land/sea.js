// The sea at Dwaraka and its shore (plan 27, 5.7; package M8).  Used in the page and in the land worker: no three.js here.
// The sheet of water that lies under the whole land (terrain.js) shows wherever the ground is lower: so a sea is only ground that lies low, and costs no draw.
// Its foam and its swell are in the shader of that sheet, where `open` says sea.
// planSea(spec, regions, locs): once, at the end of makeSpec (spec.js).  makeSea(spec) -> { lower(x, y, h, o), open(x, y) }: asked in LandFn.sample
// (height.js) after the rivers and before the spits of earth that lead to a place in the water; the level ground in the capitals is laid there too.
import { levelTowns } from './town_plans.js';
import { vnoise } from './noise.js';
const WATER_Y = 0.65;          // (spec.js has it; it asks this file while it is made itself)

// the coast, km, the water inside: from the south-west round by the fishers' village, the wall of Dwaraka, the headland with the road race on it, and north
export const COAST = [[16.62, 5.05], [17.5, 4.9], [18.5, 5.02], [19.1, 5.25], [19.24, 5.8], [19.21, 6.45], [18.95, 6.68], [18.6, 6.95], [18.42, 7.25], [18.36, 7.5], [18.355, 7.8], [18.35, 7.975], [18.2, 8.075], [18.0, 8.2], [17.92, 8.31],
  [17.98, 8.43], [18.14, 8.5], [18.28, 8.62], [18.38, 8.85], [18.5, 9.2], [18.6, 9.6], [18.52, 10.1], [18.3, 10.6], [17.95, 10.92], [17.3, 11.02], [16.8, 10.8], [16.6, 10.2], [16.68, 9.2], [16.58, 8.2], [16.66, 7.1], [16.56, 6.0]];
// the causeway: a dam of earth from the quay before the sea gate out to the low quarter, a broad heap where the last houses stand, and on to the light at its end
// (a mission leads the last families away from there: it is broad and level)
export const MOLE = { line: [[18.41, 7.957], [18.36, 7.945], [18.3, 7.93], [18.235, 7.9]], half: 0.0125, heap: [18.3, 7.93, 0.034], h: WATER_Y + 1.15 };
const BOX = { x0: 16.4, x1: 19.5, y0: 4.7, y1: 11.25 }, DEEPEST = 7;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const toLine = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1), u = a[0] + dx * t - x, v = a[1] + dy * t - y; return u * u + v * v; };

// metres from the coast: into the water +, on the land -; bays of 400 m, 90 m and 25 m are in it (less before the town, where the quay is)
export function coastAt(x, y) {
  if (x < BOX.x0 || x > BOX.x1 || y < BOX.y0 || y > BOX.y1) return -999;
  let d = 1e9, inside = false;
  for (let i = 0, n = COAST.length, j = n - 1; i < n; j = i++) { const a = COAST[i], b = COAST[j], q = toLine(x, y, a, b); if (q < d) d = q; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; }
  const m = Math.sqrt(d) * 1000 * (inside ? 1 : -1); if (m < -180 || m > 500) return m;
  const quay = 1 - 0.75 * (1 - soft(0.35, 0.6, Math.abs(y - 7.95))) * soft(18.0, 18.3, x);
  const wide = soft(0.75, 1.3, Math.abs(y - 8.05));
  return m + (vnoise(x * 2.3, y * 2.3, 93) - 0.58) * 190 * wide + ((vnoise(x * 11, y * 11, 91) - 0.5) * 34 + (vnoise(x * 40, y * 40, 92) - 0.5) * 12) * quay;
}
// the line of the shore for the painted map, closed (km)
export function coastLine(step = 0.04) {
  const out = []; for (let i = 0; i < COAST.length; i++) { const a = COAST[i], b = COAST[(i + 1) % COAST.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L, n = Math.max(1, Math.round(L / step)), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, s = coastAt(mx + nx * 0.05, my + ny * 0.05) > coastAt(mx - nx * 0.05, my - ny * 0.05) ? 1 : -1;
    for (let k = 0; k < n; k++) { let x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; for (let q = 0; q < 4; q++) { const m = coastAt(x, y) / 1000 * s; x -= nx * m; y -= ny * m; } out.push([x, y]); } }
  return out;
}
// the height of the dam where it is higher than what is there, else null
const dam = (x, y) => {
  if (x < 18.17 || x > 18.46 || y < 7.85 || y > 8.0) return null; let q = 1e9; const L = MOLE.line; for (let i = 1; i < L.length; i++) q = Math.min(q, toLine(x, y, L[i - 1], L[i]));
  const r = Math.min(Math.sqrt(q) - MOLE.half, Math.hypot(x - MOLE.heap[0], y - MOLE.heap[1]) - MOLE.heap[2]) * 1000; return r > 26 ? null : MOLE.h - Math.max(0, r) * 0.3;          // (its sides go down a metre in three)
};

export function planSea(spec) {
  const at = (id) => { const p = spec.spots.find((q) => q[3] === id); return p && [p[0], p[1]]; }, a = at('loc_race_road_start'), b = at('loc_race_road_post');
  if (!a || !b || spec.roads.some((r) => r.id === 'race_road_dwaraka')) return;
  // the road of the race: from the quay along the headland past the turning post
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  spec.roads.push({ id: 'race_road_dwaraka', name: null, cls: 'kings_road', race: true, pts: [[18.408, 8.012], a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, [b[0] + u[0] * 0.05, b[1] + u[1] * 0.05]] });
}

export function makeSea(spec) {
  const towns = levelTowns(spec);
  return {
    open: (x, y) => soft(-12, 12, coastAt(x, y)),
    lower(x, y, h, o) {
      const m = coastAt(x, y);
      if (m > -90) {
        // the beach rises 5 cm in a metre and steeper further up; out to 25 m he wades, then he swims; by 160 m it is 7 m deep
        const p = m <= 0 ? WATER_Y - m * 0.05 + (m / 70) ** 2 * 8 : WATER_Y - Math.min(DEEPEST, m * 0.052 + (m / 90) ** 2 * 1.6);
        if (p < h) { h = p; o.farm *= soft(-90, -60, -m); }
        o.sand = Math.max(o.sand, soft(-46, -20, m)); o.wet = Math.max(o.wet, soft(-16, 0, m)); o.road *= 1 - soft(-4, 6, m); o.town *= 1 - soft(-40, -18, m);
        const e = dam(x, y); if (e !== null && e > h) { h = e; o.sand = Math.max(o.sand, 0.5); }
      }
      return towns.lower(x, y, h, o);
    },
  };
}
// the part that is drawn (land/parts.js): none, the water is the land's own sheet
export function make() { return null; }
