// The sea at Dwaraka (src/land/sea.js; plan 27, 5.7), without a browser.
//   1. it is there: deep water west and south of the town, "open" for the shader, and no river of the land counts as sea;
//   2. nothing stands in it: no settlement, no roadside scene, no road, no place of a mission;
//   3. the race road, its turning post, its crowd and the causeway are dry, wide enough for three teams, and one walks to them from the sea gate;
//   4. the shore is a beach: he wades first and swims after that, a horse (0.9 m of water) stops; no step in it that throws a team.
//   node test_sea.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { makeSpec, WATER_Y } from './src/land/spec.js'; import { LandFn } from './src/land/height.js'; import { COAST, coastAt } from './src/land/sea.js'; import { buildTrees } from './src/land/build.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8')); let failed = 0;
const check = (n, ok, x) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : ' ' + JSON.stringify(x))); if (!ok) failed++; };
const spec = makeSpec(read('world/regions.json'), read('world/locations.json')), fn = new LandFn(spec), H = (x, y) => fn.height(x, y), at = (id) => { const s = spec.spots.find((q) => q[3] === id); return [s[0], s[1]]; };
const W = WATER_Y;
{
  const deep = [[17.6, 8], [18.1, 7.2], [18.8, 6], [18, 10]].map(([x, y]) => +(W - H(x, y)).toFixed(1)), rivers = spec.rivers.flatMap((r) => r.pts).filter((p) => fn.sea.open && fn.sea.open(p[0], p[1]) > 0).length;
  check('the sea is there, deep, and no river counts as sea', deep.every((d) => d > 5) && fn.sea.open(17.6, 8) === 1 && !rivers, { deep, rivers });
}
{
  const inIt = []; for (const s of spec.settlements) { const m = Math.max(coastAt(s.x, s.y), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => coastAt(s.x + Math.cos(k * 0.785) * s.size * 0.5, s.y + Math.sin(k * 0.785) * s.size * 0.5))); if (m > -8) inIt.push([s.id, Math.round(m)]); }
  for (const s of spec.sites || []) if (coastAt(s.x, s.y) > -10) inIt.push(['scene', s.k || s.kind, s.x, s.y]);
  for (const s of spec.spots) if (s[3] && coastAt(s[0], s[1]) > -300 && H(s[0], s[1]) < W + 0.8) inIt.push([s[3], +(H(s[0], s[1]) - W).toFixed(2)]);
  for (const r of spec.roads) for (let i = 0; i + 1 < r.pts.length; i++) for (let k = 0; k < 20; k++) { const x = r.pts[i][0] + (r.pts[i + 1][0] - r.pts[i][0]) * k / 20, y = r.pts[i][1] + (r.pts[i + 1][1] - r.pts[i][1]) * k / 20; if (coastAt(x, y) > -120 && H(x, y) < W + 0.8) { inIt.push(['road', r.id, x, y]); k = 20; } }
  check('no village, no scene, no road and no mission place stands in it', !inIt.length, inIt.slice(0, 8));
}
{
  const a = at('loc_race_road_start'), b = at('loc_race_road_post'), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; let low = 9; for (let k = -0.05; k <= 1.06; k += 0.01) for (let e = -12; e <= 12; e += 4) low = Math.min(low, H(a[0] + (b[0] - a[0]) * k + n[0] * e / 1000, a[1] + (b[1] - a[1]) * k + n[1] * e / 1000));
  check('the race road is dry, 24 m wide, to beyond its post', low > W + 1.2, +(low - W).toFixed(2));
  const S = 0.004, key = (i, j) => i * 4096 + j, x0 = 17.8, y0 = 7.7, from = [18.42, 8.0], seen = new Set(), Q = [[Math.round((from[0] - x0) / S), Math.round((from[1] - y0) / S)]]; seen.add(key(...Q[0]));
  while (Q.length) { const [i, j] = Q.pop(), h = H(x0 + i * S, y0 + j * S); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = i + u, q = j + v, k = key(p, q); if (p < 0 || q < 0 || p > 200 || q > 230 || seen.has(k)) continue; const g = H(x0 + p * S, y0 + q * S); if (g < W + 0.4 || Math.abs(g - h) > 2.2) continue; seen.add(k); Q.push([p, q]); } }
  const lost = ['loc_race_road_start', 'loc_race_road_crowd', 'loc_race_road_post', 'loc_dwaraka_causeway'].filter((id) => { const p = at(id); return !seen.has(key(Math.round((p[0] - x0) / S), Math.round((p[1] - y0) / S))); });
  check('one walks dry from the sea gate to the race, its post and the causeway', !lost.length, lost);
  const c = at('loc_dwaraka_causeway'); let dry = 0, all = 0; for (let r = 0; r <= 30; r += 5) for (let k = 0; k < 16; k++) { all++; if (H(c[0] + Math.cos(k * 0.3927) * r / 1000, c[1] + Math.sin(k * 0.3927) * r / 1000) > W + 0.5) dry++; } check('the low quarter on the causeway has room for the families: 30 m round', dry === all, { dry, all });
  let sea = 0; for (let k = 0; k < 24; k++) if (H(c[0] + Math.cos(k * 0.2618) * 0.058, c[1] + Math.sin(k * 0.2618) * 0.058) < W - 0.9) sea++; check('and the sea is round it', sea > 11, sea);
}
{
  let n = 0, wade = 1e9, swim = 0, steep = 0; const bad = []; for (let i = 0; i < COAST.length; i++) { const a = COAST[i], b = COAST[(i + 1) % COAST.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), o = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, s = coastAt(x + o[0] * 0.05, y + o[1] * 0.05) > coastAt(x - o[0] * 0.05, y - o[1] * 0.05) ? 1 : -1;
    if (Math.abs(y - 7.95) < 0.15 && x > 18) continue; let edge = null, w = null, z = null, was = null; for (let d = -160; d < 220; d += 1) { const h = H(x + s * o[0] * d / 1000, y + s * o[1] * d / 1000); if (was !== null && Math.abs(coastAt(x + s * o[0] * d / 1000, y + s * o[1] * d / 1000)) < 60) steep = Math.max(steep, Math.abs(h - was)); was = h; if (edge === null && h < W && coastAt(x + s * o[0] * d / 1000, y + s * o[1] * d / 1000) > -8) edge = d; if (edge !== null && w === null && h < W - 0.45) w = d; if (edge !== null && z === null && h < W - 1.15) z = d; }
    n++; if (edge === null || z === null) { bad.push(i); continue; } wade = Math.min(wade, w - edge); swim = Math.max(swim, z - edge); }
  check('the shore: water to the knee first, deep enough to swim by 60 m, no step in it', n > 20 && !bad.length && wade >= 4 && swim <= 60 && steep < 0.45, { looked: n, wade_from: wade, swims_by: swim, steepest_m_in_a_metre: +steep.toFixed(2), bad });
}
{          // 5. what grows by it: no tree on the open beach, behind it palms (7) and scrub (4), no fig or banyan
  const wet = [], wrong = []; let n = 0; for (const x0 of [17, 18, 19]) for (const y0 of [6, 7, 8, 9]) { const T = buildTrees(fn, x0, y0); for (let i = 0; i < T.length; i += 6) { const x = x0 + T[i] / 1000, y = y0 - T[i + 2] / 1000, d = -coastAt(x, y); if (d > 85) continue; n++; if (d < 23.9) wet.push([+x.toFixed(3), +y.toFixed(3), Math.round(d)]); else if (T[i + 5] !== 7 && T[i + 5] !== 4) wrong.push([+x.toFixed(3), +y.toFixed(3), T[i + 5]]); } }
  check('by the sea grow palms and scrub, and nothing on the open beach', n > 0 && !wet.length && !wrong.length, { trees: n, wet: wet.slice(0, 5), wrong: wrong.slice(0, 5) });
}
console.log(failed ? `${failed} FAILED` : 'ALL PASSED'); process.exit(failed ? 1 : 0);
