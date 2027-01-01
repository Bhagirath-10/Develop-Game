// Makes src/land/road_lines.js: the stretches of roads that lie in a river, led along the bank (test_roads_dry.mjs says which).  Run again only when that
// test fails after a change of the rivers or roads in the map data.   node make_road_lines.mjs
// A way is looked for over squares of 25 m: water costs twelve times as much as land (so it goes over only where it must, by the shortest way; a ford that has a name rather than another), the first
// 50 m of the bank a little more, a steep slope more, places of missions and houses much more.  First the plan's roads, then the tracks that begin on them.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { makeSpec, WATER_Y, segDist } from './src/land/spec.js'; import { LandFn } from './src/land/height.js'; import { ROAD_LINES } from './src/land/road_lines.js';
import { wetRuns, wrong } from './test_roads_dry.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'src/land/road_lines.js'), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8')), hyp = Math.hypot;
const regions = read('world/regions.json'), locs = read('world/locations.json'), C = 0.025; for (const k of Object.keys(ROAD_LINES)) delete ROAD_LINES[k];
const NB = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if ((i || j) && !(i % 2 === 0 && j % 2 === 0)) NB.push([i, j, hyp(i, j)]);
function way(spec, fn, road, A, B, KEEP) {
  const pad = 0.9, x0 = Math.min(A[0], B[0]) - pad, y0 = Math.min(A[1], B[1]) - pad, nx = Math.ceil((Math.max(A[0], B[0]) + pad - x0) / C), ny = Math.ceil((Math.max(A[1], B[1]) + pad - y0) / C), N = nx * ny, at = (k) => [x0 + (k % nx + 0.5) * C, y0 + (Math.floor(k / nx) + 0.5) * C];
  const h = new Float32Array(N), near = new Float32Array(N).fill(9); for (let k = 0; k < N; k++) h[k] = fn.height(...at(k));
  const R = Math.ceil(0.075 / C); for (let k = 0; k < N; k++) if (h[k] < WATER_Y + 0.3) { const i = k % nx, j = Math.floor(k / nx); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= nx || q >= ny) continue; const d = hyp(a, b) * C; if (d < near[q * nx + p]) near[q * nx + p] = d; } }
  const named = [...spec.pois.filter((p) => p.kind === 'ferry'), ...spec.fords.filter((f) => f.loc)];          // (the fords and ferries that have a name)
  const cost = new Float32Array(N); for (let k = 0; k < N; k++) {
    const [x, y] = at(k); let c = 1; if (h[k] < WATER_Y + 0.3) c = named.some((p) => hyp(p.x - x, p.y - y) < 0.09) ? 3 : 12; else if (near[k] < 0.05) c = 1.1 + (0.05 - near[k]) * 24;
    for (const s of spec.settlements) { const d = Math.max(Math.abs(s.x - x), Math.abs(s.y - y)); if (d < s.size * 0.5 + 0.03 && s.id !== road.to) c += 5; }
    for (const p of spec.spots) if (Math.abs(p[0] - x) < 0.05 && hyp(p[0] - x, p[1] - y) < Math.max(0.018, (p[4] || 0) / 1000 + 0.012) && hyp(p[0] - A[0], p[1] - A[1]) > 0.01 && hyp(p[0] - B[0], p[1] - B[1]) > 0.01) c += 4;
    let d = 9; for (let i = 0; i + 1 < road.pts.length; i++) { const p = road.pts[i], q = road.pts[i + 1]; if (Math.min(p[0], q[0]) - x > d || x - Math.max(p[0], q[0]) > d) continue; d = Math.min(d, segDist(x, y, p[0], p[1], q[0], q[1])[0]); } cost[k] = c + d * KEEP;
  }
  const id = ([x, y]) => Math.floor((y - y0) / C) * nx + Math.floor((x - x0) / C), a = id(A), b = id(B), G = new Float64Array(N).fill(1e9), from = new Int32Array(N).fill(-1); G[a] = 0;
  const heap = [[0, a]], push = (v) => { heap.push(v); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { const l = 2 * i + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
  while (heap.length) { const [g, k] = pop(); if (g > G[k]) continue; if (k === b) break; const i = k % nx, j = Math.floor(k / nx); for (const [di, dj, l] of NB) { const p = i + di, q = j + dj; if (p < 0 || q < 0 || p >= nx || q >= ny) continue; const m = q * nx + p, wet = h[m] < WATER_Y + 0.3 || h[k] < WATER_Y + 0.3, slope = wet ? 0 : Math.abs(h[m] - h[k]) / (l * C * 1000), v = g + l * ((cost[k] + cost[m]) / 2 + slope * 14); if (v < G[m]) { G[m] = v; from[m] = k; push([v, m]); } } }
  const out = []; for (let k = b; k >= 0; k = from[k]) out.push(at(k)); out.reverse(); out[0] = A; out[out.length - 1] = B; return out;
}
// fewer points (nothing further than tol km from the line)
function thin(p, tol) { if (p.length < 3) return p; let b = 0, at = 0; for (let i = 1; i < p.length - 1; i++) { const d = segDist(p[i][0], p[i][1], ...p[0], ...p[p.length - 1])[0]; if (d > b) { b = d; at = i; } } return b < tol ? [p[0], p[p.length - 1]] : [...thin(p.slice(0, at + 1), tol).slice(0, -1), ...thin(p.slice(at), tol)]; }
function round(p, n) { for (let k = 0; k < n; k++) { const o = [p[0]]; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(p[p.length - 1]); p = o; } return p; }
// over a wide river straight across: from landing to landing
function straight(spec, fn, p) {
  for (const r of spec.rivers) for (let i = 0; i + 1 < r.pts.length; i++) for (let k = 0; k + 1 < p.length; k++) {
    const [a, b] = [p[k], p[k + 1]], [c, d] = [r.pts[i], r.pts[i + 1]], den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(den) < 1e-12) continue;
    const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
    const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, l = hyp(d[0] - c[0], d[1] - c[1]), nx = -(d[1] - c[1]) / l, ny = (d[0] - c[0]) / l, ends = [];
    for (const s of [1, -1]) for (let q = 1; q < 300; q++) { const h = fn.height(x + nx * s * q * 0.005, y + ny * s * q * 0.005); if (h > 1.6) { ends.push([[x + nx * s * q * 0.005, y + ny * s * q * 0.005], [x + nx * s * (q * 0.005 + 0.03), y + ny * s * (q * 0.005 + 0.03)]]); break; } }
    if (ends.length < 2) continue; const S = [0]; for (let q = 1; q < p.length; q++) S.push(S[q - 1] + hyp(p[q][0] - p[q - 1][0], p[q][1] - p[q - 1][1])); const mid = S[k] + (S[k + 1] - S[k]) * t, w = hyp(ends[0][0][0] - ends[1][0][0], ends[0][0][1] - ends[1][0][1]) / 2 + 0.06;
    const pre = p.filter((_, q) => S[q] < mid - w), post = p.filter((_, q) => S[q] > mid + w), last = pre[pre.length - 1] || p[0], f = hyp(last[0] - ends[0][1][0], last[1] - ends[0][1][1]) < hyp(last[0] - ends[1][1][0], last[1] - ends[1][1][1]) ? ends : ends.slice().reverse();
    return [pre.length ? pre : [p[0]], [f[0][1], f[0][0], f[1][0], f[1][1]], post.length ? post : [p[p.length - 1]]];
  }
  return [p];
}
const save = () => { const body = Object.entries(ROAD_LINES).map(([k, l]) => `  ${k.includes('-') ? `'${k}'` : k}: [${l.map((p) => '[' + p.map((q) => `[${q.map((v) => +v.toFixed(3))}]`).join(',') + ']').join(', ')}],`).join('\n'), s = fs.readFileSync(OUT, 'utf8'); fs.writeFileSync(OUT, s.replace(/export const ROAD_LINES = \{[\s\S]*?\};/, `export const ROAD_LINES = {${body ? '\n' + body + '\n' : ''}};`)); };
const tries = {};
for (const tracks of [false, true]) for (let turn = 0; turn < 16; turn++) {
  const spec = makeSpec(regions, locs), fn = new LandFn(spec), runs = wetRuns(spec, fn).runs.filter((r) => /^(track|gate|ring)_/.test(r.id) === tracks && wrong(spec, r)); if (!runs.length) { console.log(tracks ? 'tracks' : 'roads', 'done', turn); break; }
  for (const id of new Set(runs.map((r) => r.id))) {
    if (ROAD_LINES[id]) { delete ROAD_LINES[id]; tries[id] = (tries[id] || 0) + 1; continue; }          // (not mended yet: from its old line again, a longer stretch)
    const road = spec.roads.find((r) => r.id === id), mine = runs.filter((r) => r.id === id), S = [0]; for (let i = 1; i < road.pts.length; i++) S.push(S[i - 1] + hyp(road.pts[i][0] - road.pts[i - 1][0], road.pts[i][1] - road.pts[i - 1][1]));
    const L = S[S.length - 1], at = (s) => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const t = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); return [0, 1].map((k) => road.pts[i - 1][k] + (road.pts[i][k] - road.pts[i - 1][k]) * t); };
    const walls = (q) => spec.settlements.some((t) => t.walled && Math.max(Math.abs(t.x - q[0]), Math.abs(t.y - q[1])) < t.wallS + 0.075);
    const join = []; for (const r of mine) { let a = r.s, b = r.s + r.m / 1000; const room = Math.min(0.35, 0.12 + r.m / 4000) + (tries[id] || 0) * 0.08; a -= room; b += room; const dryAt = (s, d) => { while (s > 0 && s < L && fn.height(...at(s)) < 1.5) s += d; return s; }; a = dryAt(Math.max(0, a), -0.01); b = dryAt(Math.min(L, b), 0.01); while (a < r.s - 0.03 && walls(at(a))) a += 0.01; while (b > r.s + r.m / 1000 + 0.03 && walls(at(b))) b -= 0.01; const l = join[join.length - 1]; if (l && a < l[1] + 0.3) l[1] = Math.max(l[1], b); else join.push([a, b]); }
    const list = []; for (const [a, b] of join) {
      const A = at(Math.max(0, a)), B = at(Math.min(L, b)), via = [];
      // (a place of a mission that lies on the road stays on it: the east gate)
      for (let q = Math.max(0, a) + 0.03; q < Math.min(L, b) - 0.03; q += 0.01) { const o = at(q); for (const p of spec.spots) if (p[3] && hyp(p[0] - o[0], p[1] - o[1]) < 0.03 && fn.height(p[0], p[1]) > 1 && !via.some((v) => hyp(v[0] - p[0], v[1] - p[1]) < 0.06)) via.push([p[0], p[1], p[3]]); }
      const stops = [A, ...via, B], raw = stops.slice(1).flatMap((p, i) => thin(way(spec, fn, road, stops[i].slice(0, 2), p.slice(0, 2), tries[id] ? 0.15 : 0.35), 0.016).slice(i ? 1 : 0)); if (via.length) console.log('  past', via.map((v) => v[2]).join(' '));
      const P = straight(spec, fn, raw), pts = P.length === 1 ? round(P[0], 2) : [...round([...P[0], P[1][0]], 2), P[1][1], P[1][2], ...round([P[1][3], ...P[2]], 2)];
      const T = thin(pts, 0.002); T[0] = A; T[T.length - 1] = B; list.push(T); console.log(turn, id, a.toFixed(2), b.toFixed(2), 'points', T.length);
    } ROAD_LINES[id] = list;
  } save();
}
