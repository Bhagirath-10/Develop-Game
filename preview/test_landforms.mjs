// The hills, gorges and passes of the land (docs/design/27-better-map.md, 5.2, package M5; src/land/forms.js, rocks.js), without a browser:
//   each hill is there, as high as it says, and a horse finds a way up; the plain between them is as flat as it was;
//   nothing that was there is moved: every place of a mission on level ground and as dry as before, every road no steeper than a team can pull, every town, village,
//   ford, ferry and river as it lay (the same land without the hills is asked beside it);
//   the height is the same number whether it is asked once or a thousand times (page and worker), and asking costs little;
//   no rock on a road, in a village, in the water, near a mission's place, in a tree, and he does not walk through one.
//   node test_landforms.mjs          LIST=1: every hill, its way up, its places
import fs from 'node:fs';
import { makeSpec, WATER_Y, ROAD_HALF } from './src/land/spec.js';
import { LandFn } from './src/land/height.js';
import { rocksOf, packRocks, unpackRocks } from './src/land/rock_places.js';
import { make } from './src/land/rocks.js';
import { buildTrees } from './src/land/build.js';
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${d === undefined ? '' : JSON.stringify(d)}`); };
const J = (f) => JSON.parse(fs.readFileSync(new URL('../game/world/' + f, import.meta.url))), spec = makeSpec(J('regions.json'), J('locations.json')), fn = new LandFn(spec), old = new LandFn({ ...spec, noForms: true });
const F = spec.forms, LIST = process.env.LIST === '1'; if (old.forms) { console.log('FAIL the land without its hills cannot be made'); process.exit(1); }
const up = (x, y) => fn.height(x, y) - old.height(x, y);

// ---- the hills
check('35 hills, each with its names, its sign and its line', F.length === 35 && new Set(F.map((f) => f.id)).size === 35 && F.every((f) => f.en && /[ऀ-ॿ]/.test(f.hi) && f.look && f.h > 5 && f.r > 0.05 && f.pts.length), F.length);
{
  const N = 64, low = [], hard = [], list = [];
  for (const f of F) {
    const m = 0.75, X = f.pts.map((p) => p[0]), Y = f.pts.map((p) => p[1]), i0 = Math.floor((Math.min(...X) - m) * N), j0 = Math.floor((Math.min(...Y) - m) * N), w = Math.ceil((Math.max(...X) + m) * N) - i0, h = Math.ceil((Math.max(...Y) + m) * N) - j0;
    const H = new Float32Array(w * h), U = new Float32Array(w * h); let top = -1, best = -1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i0 + i) / N, y = (j0 + j) / N, k = j * w + i; H[k] = fn.height(x, y); U[k] = H[k] - old.height(x, y); if (Math.min(...f.pts.map((p) => Math.hypot(p[0] - x, p[1] - y))) < f.r && U[k] > best) { best = U[k]; top = k; } }
    // the steepest step on the easiest way from the foot to the top (to within a tenth of it: a crag on the crest is for goats), and to each place of a mission up there
    const wayFrom = (S) => { const G = new Float32Array(w * h).fill(9), Q = S.map((k) => [0, k]); for (const k of S) G[k] = 0; while (Q.length) { let b = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[b][0]) b = i; const [g, k] = Q[b]; Q[b] = Q[Q.length - 1]; Q.pop(); if (g > G[k]) continue; if (U[k] < best * 0.06 && H[k] > WATER_Y + 0.3) return g; const i = k % w, j = (k / w) | 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { if (!p && !q) continue; const a = i + p, c = j + q; if (a < 0 || c < 0 || a >= w || c >= h) continue; const n = c * w + a, s = Math.max(g, Math.abs(H[n] - H[k]) / (Math.hypot(p, q) * 1000 / N)); if (s < G[n] - 1e-4) { G[n] = s; Q.push([s, n]); } } } return 9; };
    const near = (k) => Math.min(...f.pts.map((p) => Math.hypot(p[0] - (i0 + k % w) / N, p[1] - (j0 + ((k / w) | 0)) / N))) < f.r, tops = []; for (let k = 0; k < w * h; k++) if (U[k] > best * 0.9 && near(k)) tops.push(k); const way = wayFrom(tops);
    for (const s of spec.spots) { const i = Math.round(s[0] * N) - i0, j = Math.round(s[1] * N) - j0; if (i < 1 || j < 1 || i > w - 2 || j > h - 2 || U[j * w + i] < Math.max(3, best * 0.1)) continue; const g = wayFrom([j * w + i]); if (g > 0.33) hard.push([s[3] || s.slice(0, 2), +g.toFixed(2)]); }
    let steep = 0; for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (U[k] > 1) steep = Math.max(steep, Math.hypot(H[k + 1] - H[k - 1], H[k + w] - H[k - w]) / 2 / (1000 / N)); }
    const low0 = [...H].filter((h, k) => U[k] < 0.5 && h > WATER_Y).sort((a, b) => a - b); best = Math.max(...[...H].filter((h, k) => U[k] > best * 0.7 && Math.min(...f.pts.map((p) => Math.hypot(p[0] - (i0 + k % w) / N, p[1] - (j0 + ((k / w) | 0)) / N))) < f.r)) - low0[low0.length >> 1];
    if (best < f.h * 0.72 || best > f.h * 1.35) low.push([f.id, f.h, Math.round(best)]); if (way > 0.33) hard.push([f.id, +way.toFixed(2)]); list.push([f.id, 'says', f.h, 'is', Math.round(best), 'way up', +way.toFixed(2), 'steepest', +steep.toFixed(2)]);
  }
  if (LIST) for (const l of list) console.log('   ', l.join(' '));
  check('each is about as high as it says', !low.length, low); check('a horse finds a way up each of them, and to every place of a mission up there (no step over 33 in 100)', !hard.length, hard);
}

// ---- the places of the missions
{
  const steep = [], wet = [], high = []; let on = 0;
  for (const p of spec.spots) {
    const [x, y] = p, u = up(x, y); if (Math.abs(u) > 0.3) on++; const slope = (L) => { let s = 0; for (const [a, b] of [[1, 0], [0, 1], [0.7, 0.7], [0.7, -0.7]]) s = Math.max(s, Math.abs(L.height(x + a * 0.012, y + b * 0.012) - L.height(x - a * 0.012, y - b * 0.012)) / 24); return s; };
    const s = slope(fn), s0 = slope(old); if (s > 0.12 && s > s0 + 0.02) steep.push([p[3] || `${x},${y}`, +s.toFixed(2), +s0.toFixed(2)]); if ((fn.height(x, y) < WATER_Y + 0.2) !== (old.height(x, y) < WATER_Y + 0.2)) wet.push(p[3] || [x, y]);
    if (LIST && u > 1) console.log('    place on a hill', p[3] || `${x.toFixed(2)},${y.toFixed(2)}`, '+' + u.toFixed(0), 'm, slope', s.toFixed(2));
  }
  check(`every place of a mission (${spec.spots.length}, ${on} of them on a hill) lies on level ground, or as it lay before`, !steep.length, steep); check('and as dry as before', !wet.length, wet);
}

// ---- roads, towns, water
{
  const climbs = [], tilts = []; let n = 0, most = 0; const MAX = { kings_road: 0.1, village_track: 0.13, pilgrim_path: 0.2, track: 0.16 };
  for (const r of spec.roads) {
    let last = null; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; for (let t = 0; t < L; t += 0.012) {
      const x = a[0] + ux * t, y = a[1] + uy * t; n++; const u = up(x, y); if (Math.abs(u) < 0.05 && Math.abs(up(x + ux * 0.012, y + uy * 0.012)) < 0.05) continue; const g = Math.abs(fn.height(x + ux * 0.006, y + uy * 0.006) - fn.height(x - ux * 0.006, y - uy * 0.006)) / 12, g0 = Math.abs(old.height(x + ux * 0.006, y + uy * 0.006) - old.height(x - ux * 0.006, y - uy * 0.006)) / 12;
      if (g > MAX[r.cls] && g > g0 + 0.02) { if (last !== r.id) climbs.push([r.id, +x.toFixed(2), +y.toFixed(2), +g.toFixed(2)]); last = r.id; } most = Math.max(most, Math.abs(u));
      const w = (ROAD_HALF[r.cls] || 1.5) / 1000, c = Math.abs(fn.height(x - uy * w, y + ux * w) - fn.height(x + uy * w, y - ux * w)) / (2000 * w); if (c > 0.12) tilts.push([r.id, +x.toFixed(2), +y.toFixed(2), +c.toFixed(2)]);
    } }
  }
  check(`no road climbs more than a team can pull, none lies on its side (${n} points; a hill lifts a road by ${most.toFixed(1)} m at most)`, !climbs.length && !tilts.length, { climbs: climbs.slice(0, 8), tilts: tilts.slice(0, 8) });
  const T = []; for (const s of spec.settlements) for (let k = 0; k < 9; k++) { const a = k * 0.785, d = k ? s.size * 0.5 : 0, x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d; if (Math.abs(up(x, y)) > 0.1) { T.push([s.id, +up(x, y).toFixed(1)]); break; } }
  check('every town, village and camp lies as it lay', !T.length, T);
  const W = []; for (const r of spec.rivers) for (const p of r.pts) for (const q of [-0.4, 0, 0.4]) { const x = p[0] + q * p[2] / 1000, y = p[1]; if (old.height(x, y) < WATER_Y - 0.1 && fn.height(x, y) > WATER_Y) W.push([r.id, p[0].toFixed(2), p[1].toFixed(2)]); } for (const f of [...spec.fords, ...spec.ferries]) if (Math.abs(up(f.x, f.y)) > 0.1) W.push([f.river || f.at, f.x.toFixed(2)]);
  check('no river is dammed, every ford and ferry lies as it lay', !W.length, W.slice(0, 8));
  let flat = 0, same = 0; for (let y = 0.05; y < 16; y += 0.1) for (let x = 0.05; x < 16; x += 0.1) { flat++; if (Math.abs(up(x, y)) < 0.05) same++; } check('the plain stays a plain: nine tenths of the heartland is as it was', same / flat > 0.88 && same / flat < 0.97, +(same / flat).toFixed(3));
  const E = []; for (const [tx, ty] of [[7, 8], [7, 9], [8, 8], [8, 9], [8, 10], [9, 8], [9, 9], [9, 10]]) for (let t = -0.13; t <= 1.13; t += 0.02) for (const [x, y] of [[tx + t, ty - 0.125], [tx + t, ty + 1.125], [tx - 0.125, ty + t], [tx + 1.125, ty + t]]) if (up(x, y) > 0.1) E.push([tx, ty]); check('no hill within 125 m of a built tile', !E.length, E.slice(0, 5));
}

// ---- the same number each time, and cheap
{
  const a = new LandFn(spec), b = new LandFn(spec); let most = 0; for (const f of F) for (let k = 0; k < 40; k++) { const x = f.pts[0][0] + Math.cos(k) * f.r * k / 40, y = f.pts[0][1] + Math.sin(k) * f.r * k / 40; const one = a.height(x, y); for (let q = 0; q < 8; q++) b.height(x, y); most = Math.max(most, Math.abs(one - b.height(x, y))); }
  check('a height asked once is the height asked often (the page and the worker have the same land)', most < 0.02, +most.toFixed(4));
  const time = (L, x0, y0) => { let best = 1e9; for (let r = 0; r < 4; r++) { const t = performance.now(); for (let i = 0; i < 60000; i++) L.height(x0 + (i % 250) / 400, y0 + ((i / 250) | 0) / 400); best = Math.min(best, performance.now() - t); } return best / 60; };
  const on = time(fn, 4.3, 6.4) / time(old, 4.3, 6.4), off = time(fn, 13.2, 6.0) / time(old, 13.2, 6.0); check('a height costs hardly more on a hill and nothing in the plain', on < 1.45 && off < 1.15, { onAHill: +on.toFixed(2), inThePlain: +off.toFixed(2), us: +time(fn, 4.3, 6.4).toFixed(2) });
  check('what is kept of the hills is small', fn.forms.parts.size <= 64, { pieces: fn.forms.parts.size, kB: Math.round(fn.forms.parts.size * 17 * 17 * 7 / 1024 + fn.forms.at.length / 1024) });
}

// ---- the rocks
{
  let n = 0, big = 0, ms = 0, most = 0; const wrong = [], H = [[0.8, 6.6], [1.1, 2.8], [2.95, 1.75], [4.5, 6.9], [19.0, 14.7], [21.1, 9.5], [0.4, 10.3], [4.2, 9.6], [5.7, 1.45], [18.5, 3.5], [2.2, 6.0], [3.5, 4.5], [7.5, 15.0]], all = [];
  for (const [cx, cy] of H) for (let Y = Math.floor((cy - 0.4) * 8); Y < (cy + 0.4) * 8; Y++) for (let X = Math.floor((cx - 0.4) * 8); X < (cx + 0.4) * 8; X++) {
    const t0 = performance.now(), L = rocksOf(fn, X, Y); const t = performance.now() - t0; ms += t; most = Math.max(most, t); const T = L.length ? buildTrees(fn, Math.floor(X / 8), Math.floor(Y / 8), 0.014, 1e9, [X / 8, Y / 8, (X + 1) / 8, (Y + 1) / 8]) : [];
    for (const r of L) { n++; all.push(r); const R = Math.max(r.sx, r.sz) / 1000; if (R > 0.003) big++; const q = fn.sample(r.x, r.y, {});
      if (q.road > 0.01 || q.town > 0.06 || q.h < WATER_Y + 1) wrong.push(['road, town or water', r.x, r.y]); if (fn.clearDist(r.x, r.y) < 0.035) wrong.push(['a mission place', r.x, r.y]); if (r.h - r.sy > q.h || r.h + r.sy * 0.75 < q.h + 0.3) wrong.push(['in the air or in the ground', r.x, r.y]);
      for (let i = 0; i < T.length; i += 6) if (Math.hypot(Math.floor(X / 8) + T[i] / 1000 - r.x, Math.floor(Y / 8) - T[i + 2] / 1000 - r.y) < R * 0.85) wrong.push(['a tree', r.x, r.y]); }
  }
  check(`rocks lie on the hills (${n} round ${H.length} places, ${big} of them larger than he is), none where it may not`, n > 900 && big > 60 && !wrong.length, { wrong: wrong.slice(0, 5), all: wrong.length, msEach: +(ms / H.length / 49).toFixed(2), most: +most.toFixed(1) });
  { const at = [[8, 22], [12, 7], [60, 40]], a = unpackRocks(packRocks(fn, at)), b = at.map(([X, Y]) => rocksOf(fn, X, Y)); check("the worker's answer says the same as asking here", JSON.stringify(a) === JSON.stringify(b) && b[0].length > 0, b.map((l) => l.length)); }
  const plain = [[8.5, 5.5], [12, 7], [14, 11], [9, 9.4]].reduce((s, [x, y]) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) s += rocksOf(fn, Math.floor(x * 8) + i, Math.floor(y * 8) + j).length; return s; }, 0); check('there is none in the plain', plain === 0, plain);
  const R = Object.create(Object.getPrototypeOf(make({ world: { origin: { x: 0, y: 0 } }, fn, group: { add() {} } }))); Object.assign(R, { world: { origin: { x: 0, y: 0 } }, fn, squares: { get: (k) => rocksOf(fn, Math.floor(k / 4096), k % 4096) }, counts: {} }); const big1 = all.filter((r) => r.sx > 2).slice(0, 40), at = (r, d) => ({ x: (r.x) * 1000 + d, y: fn.height(r.x + d / 1000, r.y), z: -r.y * 1000 });
  check('he does not walk through one, and he is free beside it', big1.length > 20 && big1.every((r) => R.bump(at(r, 0), 0.3) === 'solid') && !R.bump({ x: 8500, y: 4, z: -5500 }, 0.3), big1.length);
}
console.log(bad ? `LANDFORMS: ${bad} FAILED` : 'LANDFORMS: ALL PASSED'); process.exit(bad ? 1 : 0);
