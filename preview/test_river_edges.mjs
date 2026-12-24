// The rivers at the edges of the built towns' tiles: the tile has its river on one line (pipeline/world_shape.py), the open
// land made its own (land/spec.js), and they did not meet: the Hindon and the Krishni ended at the tile's edge like ponds, their
// other half 16 to 358 m beside them.  Now the land takes the tiles' line near them (land/tile_rivers.js, land/height.js).
//   node test_river_edges.mjs                       without a browser: do they meet, is the line smooth, is each place that lay
//                                                   on dry land still dry (test_dry.mjs asks it of every place more closely)
//   RIVER_PICS=1 (after npm run build)              and a picture of each break from 90 m up without the haze and from the bank (out/river_edges)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { code } from './doc21_world.mjs'; import { TILE_RIVERS, TILES } from './src/land/tile_rivers.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8')), OUT = path.join(HERE, 'out/river_edges');
let failed = 0; const check = (what, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${typeof more === 'string' ? more : JSON.stringify(more)}`); if (!ok) failed++; };
const M = await code(), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), on = (x, y) => TILES.includes(`t_${String(Math.floor(x)).padStart(2, '0')}_${String(Math.floor(y)).padStart(2, '0')}`);
const to = (L, x, y) => { let b = { d: 1e9 }; for (let j = 1; j < L.length; j++) { const p = L[j - 1], q = L[j], u = q[0] - p[0], v = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * u + (y - p[1]) * v) / (u * u + v * v || 1))), d = Math.hypot(p[0] + u * t - x, p[1] + v * t - y) * 1000; if (d < b.d) b = { d, w: p[2] + (q[2] - p[2]) * t }; } return b; };
// where each river leaves a built tile, and a point 1 m by 1 m along it
const breaks = [];
for (const [id, runs] of Object.entries(TILE_RIVERS)) for (const run of runs) {
  const D = []; for (let i = 1; i < run.length; i++) { const a = run[i - 1], b = run[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1000)); for (let k = 0; k < n; k++) D.push(a.map((v, j) => v + (b[j] - v) * k / n)); }
  for (let i = 1; i < D.length; i++) if (on(D[i - 1][0], D[i - 1][1]) !== on(D[i][0], D[i][1])) breaks.push({ id, D, i, inside: on(D[i][0], D[i][1]) ? 1 : -1 });
}
check('every built tile\'s river is followed past its edge', breaks.length >= 7, breaks.map((b) => `${b.id} ${b.D[b.i][0].toFixed(2)} ${b.D[b.i][1].toFixed(2)}`));
for (const { id, D, i } of breaks) {
  const L = spec.rivers.find((r) => r.id === id).pts, [x, y, w] = D[i], t = to(L, x, y);
  check(`${id} at ${x.toFixed(2)} ${y.toFixed(2)}: the land's river goes on where the tile's ends`, t.d < 5 && Math.abs(t.w - w) < 25, { apart_m: +t.d.toFixed(1), tile_width: Math.round(w), land_width: Math.round(t.w) });
}
// and nothing dams it on the open land beside the tile: a place put down in the new line made an island 20 m wide across the Hindon
{
  const land = new M.LandFn(spec);
  for (const [id, runs] of Object.entries(TILE_RIVERS)) {
    const dry = []; let n = 0; for (const run of runs) for (let i = 1; i < run.length; i++) { const a = run[i - 1], b = run[i], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1000 / 4)); for (let k = 0; k < m; k++) { const x = a[0] + (b[0] - a[0]) * k / m, y = a[1] + (b[1] - a[1]) * k / m; if (on(x, y)) continue; const t = to(spec.rivers.find((r) => r.id === id).pts, x, y); if (t.d > 5) continue; n++; const h = land.height(x, y); if (h > 0.3) dry.push([+x.toFixed(3), +y.toFixed(3), +h.toFixed(2)]); } }
    check(`${id}: water in the river's middle all along the tiles' line`, n > 0 && !dry.length, { of: n, dry: dry.length, where: dry.slice(0, 5) });
  }
}
// smooth: no corner sharper than the river is wide (a turn of more than 60 degrees within one width)
for (const r of spec.rivers.filter((r) => TILE_RIVERS[r.id])) {
  let worst = 0, at = null; const P = r.pts, S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const pt = (s) => { let i = 1; while (i < P.length - 1 && S[i] < s) i++; const k = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k, P[i][2] / 1000]; };
  for (let s = 0.2; s < S[S.length - 1] - 0.2; s += 0.02) { const m = pt(s), w = Math.max(0.03, m[2] * 0.5), a = pt(s - w), b = pt(s + w); let d = Math.abs(Math.atan2(b[1] - m[1], b[0] - m[0]) - Math.atan2(m[1] - a[1], m[0] - a[0])); if (d > Math.PI) d = 2 * Math.PI - d; if (d > worst) { worst = d; at = [m[0].toFixed(2), m[1].toFixed(2)]; } }
  check(`${r.id}: no sharp corner`, worst < 1.25, { degrees: Math.round(worst * 57.3), at });
}
if (process.env.RIVER_PICS) {
  fs.mkdirSync(OUT, { recursive: true }); const { serve } = await import('./serve.mjs'), require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
  const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await b.newContext({ viewport: { width: 800, height: 360 } })).newPage(), errors = []; page.setDefaultTimeout(400000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&skipintro=1&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 300 });
  for (const { id, D, i, inside } of breaks) {
    // he stands on the bank inside the tile, 60 m before its edge, and looks along the river over the edge; the high one from behind him
    const [x, y, w] = D[i], k = Math.max(0, Math.min(D.length - 1, i + inside * 60)), a = D[k], u = [x - a[0], y - a[1]], l = Math.hypot(...u) || 1, n = [-u[1] / l, u[0] / l], half = (w / 2 + 16) / 1000, far = [x + u[0] / l * 0.12, y + u[1] / l * 0.12];
    for (const side of [1, -1]) {
      const st = [a[0] + n[0] * half * side, a[1] + n[1] * half * side], hi = [x - u[0] / l * 0.13, y - u[1] / l * 0.13];
      const got = await page.evaluate(async ([st, x, y]) => {
        const P = window.__preview, g = P.game._game, f = () => new Promise((r) => requestAnimationFrame(r)), at = (p, h) => { const v = g.sceneOf(g.onGround(g.kmToF0({ x: p[0], y: p[1] }))); v.y += h; return v; };
        g.placeHero(g.onGround(g.kmToF0({ x: st[0], y: st[1] })), Math.atan2(x - st[0], y - st[1])); g.camOverride = () => ({ pos: at([st[0] - (x - st[0]) * 0.07, st[1] - (y - st[1]) * 0.07], 2.3), look: at([x, y], 1) }); const t = performance.now(); for (let i = 0; i < 30 || (performance.now() - t < 40000 && i < 160); i++) await f();
        const h = g.ground(g.heroF0()); return { tile: !!g.world.tileAt(x, y), ground: h === null ? null : +h.toFixed(2) };
      }, [st, x, y]);
      if (side > 0) {
        const line = []; for (let k = -100; k <= 100; k += 5) if (D[i + k]) line.push(D[i + k].slice(0, 2));
        const dry = await page.evaluate((line) => { const g = window.__preview.game._game; return line.map(([x, y]) => [x, y, g.ground(g.kmToF0({ x, y }))]).filter((q) => q[2] === null || q[2] > 0.3).map((q) => q.map((v) => v === null ? null : +v.toFixed(3))); }, line);
        check(`${id} at ${x.toFixed(2)} ${y.toFixed(2)}: water in the river's middle for 100 m on both sides of the tile's edge`, !dry.length, { dry: dry.length, of: line.length, where: dry.slice(0, 4) });
      }
      const name = `${id}_${x.toFixed(2)}_${y.toFixed(2)}`; await page.screenshot({ path: path.join(OUT, `${name}_bank${side > 0 ? 'A' : 'B'}.jpg`), type: 'jpeg', quality: 82 }); console.log(`   picture ${name} bank ${side}`, JSON.stringify(got));
      if (side < 0) { await page.evaluate(async ([x, y, far, hi]) => { const P = window.__preview, g = P.game._game, f = () => new Promise((r) => requestAnimationFrame(r)), at = (p, h) => { const v = g.sceneOf(g.onGround(g.kmToF0({ x: p[0], y: p[1] }))); v.y += h; return v; }; const L = P.three.look, set = Object.getPrototypeOf(L).setTime, thin = new Map(), clear = (t) => { if (!thin.has(t)) thin.set(t, { ...t, fogD: 0.00004, skyHaze: 0 }); return thin.get(t); }; L.setTime = (t, m) => set.call(L, clear(t), m === undefined ? null : m); const was = L.time; L.setTime(was); Object.defineProperty(L, 'overview', { configurable: true, get: () => true, set() {} }); g.camOverride = () => ({ pos: at(hi, 90), look: at([x, y], 0) }); for (let i = 0; i < 60; i++) await f(); window.__was = was; }, [x, y, far, hi]); await page.screenshot({ path: path.join(OUT, `${name}_high.jpg`), type: 'jpeg', quality: 82 }); await page.evaluate(() => { const L = window.__preview.three.look; delete L.setTime; delete L.overview; L.overview = false; L.setTime(window.__was); }); }
    }
  }
  // the places that live by the Hindon: is there water before them, and how do they look from the road
  for (const [loc, wet] of [['loc_hindon_ford', 45], ['loc_reed_bed_hindon', 45], ['loc_hindon_river_watch', 45], ['loc_hindon_tow_start', 45], ['loc_varanavata_road', 0]]) {
    const got = await page.evaluate(async (loc) => {
      const P = window.__preview, g = P.game._game, f = () => new Promise((r) => requestAnimationFrame(r)), c = g.location(loc), at = (e, n, h) => { const v = g.sceneOf(g.onGround(g.kmToF0({ x: c.x + e / 1000, y: c.y + n / 1000 }))); v.y += h; return v; };
      g.camOverride = null; g.placeHero(g.onGround(g.kmToF0(c)), 0); const t = performance.now(); for (let i = 0; i < 40 || (performance.now() - t < 40000 && i < 200); i++) await f();
      let best = null; for (let r = 4; r <= 120 && !best; r += 4) for (let k = 0; k < 24 && !best; k++) { const e = Math.sin(k * 0.2618) * r, n = Math.cos(k * 0.2618) * r, h = g.ground(g.kmToF0({ x: c.x + e / 1000, y: c.y + n / 1000 })); if (h !== null && h !== undefined && h < 0.4) best = { r, e: e / r, n: n / r }; }
      const d = best || { e: -1, n: 0 }; g.placeHero(g.onGround(g.kmToF0({ x: c.x - d.e * 0.006, y: c.y - d.n * 0.006 })), Math.atan2(d.e, d.n)); g.camOverride = () => ({ pos: at(-d.e * 16 + d.n * 3, -d.n * 16 - d.e * 3, 4.5), look: at(d.e * 14, d.n * 14, 0.5) }); for (let i = 0; i < 40; i++) await f();
      return { water_m: best && best.r, ground: +(g.ground(g.kmToF0(c)) ?? -99).toFixed(2), tile: !!g.world.tileAt(c.x, c.y) };
    }, loc);
    if (wet) check(`${loc}: dry ground, and the river at most ${wet} m off`, got.water_m !== null && got.water_m <= wet && got.ground > 0.65, got); else console.log(`   ${loc}`, JSON.stringify(got));
    await page.screenshot({ path: path.join(OUT, `place_${loc.slice(4)}.jpg`), type: 'jpeg', quality: 82 });
  }
  check('no page errors', !errors.length, errors); await b.close(); s.close();
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
