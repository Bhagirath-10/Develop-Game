// The rivers at the edges of the built towns' tiles: the tile has its river on one line (pipeline/world_shape.py), the open
// land made its own (land/spec.js), and they did not meet: the Hindon and the Krishni ended at the tile's edge like ponds, their
// other half 16 to 358 m beside them.  Now the land takes the tiles' line near them (land/tile_rivers.js, land/height.js).
//   node test_river_edges.mjs                       without a browser: do they meet, is the line smooth, is each place that lay
//                                                   on dry land still dry (test_dry.mjs asks it of every place more closely)
//   RIVER_PICS=1 (after npm run build)              and a picture of each break from 90 m up without the haze and from the bank (out/river_edges)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { code } from './doc21_world.mjs'; import { TILE_RIVERS, TILES } from './src/land/tile_rivers.js'; import { LAKES, WATER_Y } from './src/land/spec.js'; import { buildChunk, gridHeight } from './src/land/build.js';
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
// the lakes of the story (land/spec.js LAKES): each lies whole on the open land, its place stands dry on the bank with the water in sight, and the coarser squares
// further off (31 and 62 m; a phone has no more than the 31 m ones) show the water in the same place
{
  const land = new M.LandFn(spec), PLACE = { dvaipayana_lake: 'loc_dvaipayana_lake', dvaita_lake: 'loc_dvaita_lake', kamyaka_pool: 'loc_kamyaka_pool' };
  for (const L of LAKES) {
    const xs = L.pts.map((p) => p[0]), ys = L.pts.map((p) => p[1]), S = 0.004, C = new Map(), n = { water: 0, on_tiles: 0 }, both = { 64: 0, 32: 0, 16: 0 }, any = { 64: 0, 32: 0, 16: 0 }, home = spec.spots.find((p) => p[3] === PLACE[L.id]); let near = 1e9;
    for (let x = Math.min(...xs) - 0.12; x < Math.max(...xs) + 0.12; x += S) for (let y = Math.min(...ys) - 0.12; y < Math.max(...ys) + 0.12; y += S) {
      const wet = land.height(x, y) < WATER_Y; if (wet) { n.water++; if (on(x, y)) n.on_tiles++; near = Math.min(near, Math.hypot(x - home[0], y - home[1]) * 1000); }
      for (const q of [64, 32, 16]) { const k = [Math.floor(x), Math.floor(y), q].join(); if (!C.has(k)) C.set(k, buildChunk(land, Math.floor(x), Math.floor(y), 1, q, 0, q === 64)); const drawn = gridHeight(C.get(k), x, y) < WATER_Y; if (wet && drawn) both[q]++; if (wet || drawn) any[q]++; }
    }
    const same = Object.fromEntries([64, 32, 16].map((q) => [q, +(both[q] / any[q]).toFixed(2)])), small = L.id === 'kamyaka_pool';          // (the pool is 40 m wide: 2 km off, in its forest, nobody sees it)
    check(`${L.id}: whole on the open land, its place dry beside it, drawn in the same place from far`, n.water > 200 && !n.on_tiles && land.height(home[0], home[1]) > WATER_Y + 0.3 && near < 30 && same[64] > 0.85 && same[32] > (small ? 0.7 : 0.85) && (small || same[16] > 0.75), { water_m2: Math.round(n.water * S * S * 1e6), water_from_the_place_m: Math.round(near), drawn_alike: same });
  }
}
if (process.env.RIVER_PICS) {
  fs.mkdirSync(OUT, { recursive: true }); const { serve } = await import('./serve.mjs'), require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
  const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await b.newContext({ viewport: { width: 800, height: 360 } })).newPage(), errors = []; page.setDefaultTimeout(400000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&skipintro=1&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 300 });
  // the sheet of water against the built tiles' own water at the same height, and against the ground at the shore: low over it, the camera moving.
  // For the measure the sheet is painted red and the tiles' water green (their places in depth stay): a red point with green beside it on both sides
  // is the sheet fighting the tile's water, and a tile's water that is all there in one step is all there in the next.  To know that the measure can go red it
  // is taken once with a sheet that writes its depth too
  // (calm: no step of the camera takes or gives more than 5 % of the tile's water.  He walks toward the tile's edge, so by the Hindon it grows less by an even 2.1 % a step, 10.6 % in
  // six; that much from the first to the last was counted as flicker.  With a sheet that writes its depth the Ganga's jumps by 85 %)
  const calm = (r) => r.each.every((v, i) => !i || Math.abs(v - r.each[i - 1]) <= 0.05 * Math.max(...r.each) + 50);
  // (what is judged is the sheet: measured without the plants, no point at all may fight.  With them it is told for information, red only above 40: a lotus stalk is cut by the
  // two waters a hair apart, 6 points by the Hindon on GitHub's page and all of them on that flower.  An offset by the slope takes them away and with them the river: from the
  // height of his eyes the Hindon then ended 97 m off, the looks from 1.5 to 40 m further down go red)
  for (const [name, from, to, h] of [['ganga over the edge of a tile', [9.93, 9.20], [10.08, 8.98], 1.8], ['ganga over the edge of a tile, higher', [9.9, 9.24], [10.08, 8.98], 14], ['hindon over the edge of a tile', [7.003, 9.832], [6.96, 9.87], 1.8], ['hindon from the tile, along it', [7.0165, 8.24], [6.99, 8.285], 1.8], ['shore of the open hindon', [6.9765, 10.215], [6.955, 10.33], 1.8], ['shore of the open ganga', [10.2, 8.86], [10.42, 8.72], 1.8]].filter(([n]) => !process.env.RIVER_ONLY || process.env.RIVER_ONLY.split(',').some((r) => n.includes(r)))) {
    const got = await page.evaluate(async ([a, l, h]) => {
      const P = window.__preview, T = P.three, g = P.game._game, fr = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); }, at = (p, up) => { const v = g.sceneOf(g.kmToF0({ x: p[0], y: p[1] })); v.y = 0.65 + up; return v; };
      let step = 0; g.placeHero(g.onGround(g.kmToF0({ x: a[0], y: a[1] })), 0); g.camOverride = () => { const p = at(a, h), q = at(l, 0), u = q.clone().sub(p).setY(0).normalize(); return { pos: p.addScaledVector(u, step * 0.07).add({ x: 0, y: step * 0.01, z: 0 }), look: q }; };
      const t = performance.now(); while (performance.now() - t < 40000) await fr(5); let W = null; const tile = []; T.scene.traverse((o) => { if (o.name === 'land_water') W = o; else if (o.isMesh && o.material && /^(river|water|moat)/.test(o.material.name || '')) tile.push(o); });
      // one plain colour for each: the shader of the thing stays out, its place in depth is the same
      const plain = (m, rgb) => { const c = m.clone(); c.name = 'plain'; c.transparent = true; c.fog = false; c.onBeforeCompile = (sh) => { sh.fragmentShader = `void main() { gl_FragColor = vec4(${rgb}, 1.0); }`; }; c.customProgramCacheKey = () => 'plain' + rgb; return c; };
      const X = 800, Y = 360, c = document.createElement('canvas'); c.width = X; c.height = Y; const x = c.getContext('2d', { willReadFrequently: true }), R = T.renderer, red = plain(W.material, '1.0, 0.0, 0.0'), sheet = W.material, green = tile.map((o) => (Array.isArray(o.material) ? o.material : plain(o.material, '0.0, 1.0, 0.0'))), own = tile.map((o) => o.material);
      const shot = () => { W.material = red; tile.forEach((o, i) => { o.material = green[i]; }); R.render(T.scene, g.c.camera); x.drawImage(R.domElement, 0, 0, X, Y); W.material = sheet; tile.forEach((o, i) => { o.material = own[i]; }); const d = x.getImageData(0, 0, X, Y).data, m = new Uint8Array(X * Y); for (let i = 0; i < X * Y; i++) { const r = d[i * 4], G = d[i * 4 + 1], b = d[i * 4 + 2]; m[i] = r > 200 && G < 60 && b < 60 ? 1 : G > 200 && r < 60 && b < 60 ? 2 : 0; } return m; };
      const run = async (f, u, writes) => { red.polygonOffset = !!(f || u); red.polygonOffsetFactor = f; red.polygonOffsetUnits = u; red.depthWrite = writes; const each = []; const where = []; let fight = 0, reds = 0, greens = 0, turns = 0, old = null; const N = 6;
        for (step = 0; step < N; step++) { await fr(3); const m = shot(), g0 = greens;
          for (let y = 1; y < Y - 1; y++) for (let q = 1; q < X - 1; q++) { const i = y * X + q; if (m[i] === 1) { reds++; if ((m[i - 1] === 2 && m[i + 1] === 2) || (m[i - X] === 2 && m[i + X] === 2)) { fight++; if (where.length < 24) where.push([step, q, y]); } } else if (m[i] === 2) { greens++; if ((m[i - 1] === 1 && m[i + 1] === 1) || (m[i - X] === 1 && m[i + X] === 1)) { fight++; if (where.length < 24) where.push([step, q, y]); } } if (old && (old[i] === 1) !== (m[i] === 1)) turns++; } old = m; each.push(greens - g0); }
        return { fighting_px: Math.round(fight / N), where: where.map((w) => w.join(' ')).join(', '), each, sheet_px: Math.round(reds / N), tile_water_px: Math.round(greens / N), changed_a_step: Math.round(turns / (N - 1)), tile_water_least_most: [Math.min(...each), Math.max(...each)] }; };
      const plants = []; T.scene.traverse((o) => { if (o.name === 'green' || /^(green_|ground_life)/.test(o.name || '')) plants.push(o); });
      const now = await run(sheet.polygonOffset ? sheet.polygonOffsetFactor : 0, sheet.polygonOffset ? sheet.polygonOffsetUnits : 0, sheet.depthWrite), slope = await run(2, 6, true), writes = await run(0, 0, true), seen = plants.map((o) => o.visible); plants.forEach((o) => { o.visible = false; }); const open = await run(sheet.polygonOffset ? sheet.polygonOffsetFactor : 0, sheet.polygonOffset ? sheet.polygonOffsetUnits : 0, sheet.depthWrite); plants.forEach((o, i) => { o.visible = seen[i]; }); step = 0; await fr(3); shot(); const colours = c.toDataURL('image/png'); return { colours, tile: !!g.world.tileAt(a[0], a[1]), tile_waters: tile.length, plants: plants.length, now, without_the_plants: open, slope_offset: slope, if_it_writes_depth: writes };
    }, [from, to, h]).catch((e) => ({ error: String(e).slice(0, 200) }));
    if (got.colours) { fs.writeFileSync(path.join(OUT, `sheet_${name.replace(/[^a-z]+/g, '_')}_colours.png`), Buffer.from(got.colours.split(',')[1], 'base64')); delete got.colours; }
    await page.screenshot({ path: path.join(OUT, `sheet_${name.replace(/[^a-z]+/g, '_')}.jpg`), type: 'jpeg', quality: 85 });
    check(`${name}: the sheet of water does not flicker`, !got.error && got.now.sheet_px + got.now.tile_water_px > 2000 && got.without_the_plants.fighting_px === 0 && got.now.fighting_px <= 40 && calm(got.now) && calm(got.without_the_plants) && got.now.changed_a_step < 6000, got);
  }
  // the water lies at its own height whatever way one looks: low over a bank that is 7 to 100 cm above it (Karna's place of prayer by the Ganga; Kunti comes to him
  // there), in eight directions.  The two waters in plain colours; the points of the picture whose ground stands more than 5 cm out of the water may show none.
  // As a control the sheet once more in 8 x 8 squares over the whole land, as it was: looking east it covered the bank
  const land = new M.LandFn(spec), low = (id, near) => { const R = spec.rivers.find((r) => r.id === id).pts; let k = 1, b = 1e9; R.forEach((p, n) => { const d = Math.hypot(p[0] - near[0], p[1] - near[1]); if (n && n < R.length - 1 && d < b) { b = d; k = n; } }); const l = Math.hypot(R[k + 1][0] - R[k - 1][0], R[k + 1][1] - R[k - 1][1]), n = [-(R[k + 1][1] - R[k - 1][1]) / l, (R[k + 1][0] - R[k - 1][0]) / l]; for (let m = 5; m < 400; m++) for (const q of [1, -1]) { const x = R[k][0] + n[0] * m * q / 1000, y = R[k][1] + n[1] * m * q / 1000, h = land.height(x, y); if (h > 0.72 && h < 1) return { x, y, h: +h.toFixed(2) }; } return null; };
  let red = null; const banks = [['Karna\'s place of prayer', null], ['a low bank of the open Hindon', low('hindon', [6.97, 10.25])], ['a low bank of the open Ganga', low('ganga', [10.3, 8.6])]];
  for (const [where, spot] of banks) {
    const got = await page.evaluate(async (spot) => {
      const P = window.__preview, T = P.three, g = P.game._game, fr = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); }, c = spot || g.location('loc_karna_prayer_place'), LINE = 0.65;
      g.camOverride = null; g.placeHero(g.onGround(g.kmToF0(c)), 0); const t = performance.now(); while (performance.now() - t < 40000) await fr(5); let W = null; const tile = []; T.scene.traverse((o) => { if (o.name === 'land_water') W = o; else if (o.isMesh && o.visible && o.material && /^(river|water|moat)/.test(o.material.name || '')) tile.push(o); });
      const X = 800, Y = 360, cv = document.createElement('canvas'); cv.width = X; cv.height = Y; const x = cv.getContext('2d', { willReadFrequently: true }), all = [W, ...tile], own = all.map((o) => o.material);
      const plain = own.map((m) => { const k = m.clone(); k.name = 'plain'; k.fog = false; k.onBeforeCompile = (sh) => { sh.fragmentShader = 'void main() { gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0); }'; }; k.customProgramCacheKey = () => 'plain_magenta'; return k; });
      const look = async (k) => {
        const a = k * Math.PI / 4, org = g.sceneOf(g.kmToF0(c)), f0 = g.kmToF0(c), at = (e, n, up) => { const v = g.sceneOf(g.kmToF0({ x: c.x + e / 1000, y: c.y + n / 1000 })); v.y = 0.72 + up; return v; }; g.camOverride = () => ({ pos: at(-Math.sin(a) * 6, -Math.cos(a) * 6, 2.4), look: at(0, 0, 1) }); await fr(6);
        all.forEach((o, i) => { o.material = plain[i]; }); T.renderer.render(T.scene, g.c.camera); all.forEach((o, i) => { o.material = own[i]; }); x.drawImage(T.renderer.domElement, 0, 0, X, Y); const d = x.getImageData(0, 0, X, Y).data, o = g.c.camera.position, v = o.clone(); let dry = 0, wet = 0, sees = 0, highest = 0;
        for (let j = 4; j < Y; j += 6) for (let i = 4; i < X; i += 6) { v.set((i + 0.5) / X * 2 - 1, 1 - (j + 0.5) / Y * 2, 0.5).unproject(g.c.camera).sub(o).normalize(); if (v.y >= -0.002) continue; const m = (LINE - o.y) / v.y, q = (j * X + i) * 4, water = d[q] > 200 && d[q + 1] < 60 && d[q + 2] > 200; if (water) sees++; if (m > 80) continue; const p = f0.clone(); p.x += o.x + v.x * m - org.x; p.z += o.z + v.z * m - org.z; let h = g.ground(p); if (h === null || h === undefined) continue; const km = g.f0ToKm(p); if (!g.world.tileAt(km.x, km.y)) h = Math.min(h, g.world.land.terrain.drawnHeightKm(km.x, km.y)); if (h < LINE + 0.05) continue; dry++;          // (on the open land the drawn squares and the ground he walks on may differ by some cm)
          if (water) { wet++; highest = Math.max(highest, h - LINE); } }
        return { looking: k * 45, dry, water_over_it: wet, highest_m: +highest.toFixed(2), sees_water: sees };
      };
      const out = []; for (let k = 0; k < 8; k++) out.push(await look(k)); const L = g.world.land.terrain, F = L.far.userData, m = F.segs * F.cell * 1000, G = W.geometry, S = W.position.clone(), wide = new G.constructor(m, m, 8, 8).rotateX(-Math.PI / 2); wide.translate(m / 2, 0, -m / 2); W.geometry = wide; const lay = L.layWater; L.layWater = () => {}; W.position.set((F.x0 - g.world.origin.x) * 1000, 0.65, -(F.y0 - g.world.origin.y) * 1000); const was = []; for (let k = 0; k < 8; k++) was.push(await look(k)); W.geometry = G; L.layWater = lay; wide.dispose(); plain.forEach((m) => m.dispose()); W.position.copy(S); g.camOverride = null; return { out, was };
    }, spot).catch((e) => ({ error: String(e).slice(0, 300) }));
    check(`${where}: the water does not lie over the dry ground, whatever way one looks`, !got.error && got.out.every((o) => o.dry > 200 && o.water_over_it <= o.dry * 0.01) && got.out.some((o) => o.sees_water > 300), got.error || { spot, looks: got.out });
    if (!got.error) { const w = got.was.reduce((a, o) => (o.water_over_it > a.water_over_it ? o : a)); console.log(`   ${where}: with the sheet in squares of 8 km`, JSON.stringify(got.was.map((o) => o.water_over_it))); if (!red || w.water_over_it > red.water_over_it) red = w; }
  }
  check('this measure goes red with one sheet in squares of 8 km', !!red && red.water_over_it > red.dry * 0.2, red);
  // (the game lays it at most 15 m off the camera, and after the camera has its place in that picture, main.js: a cut of a scene has it right at once)
  // the sheet laid anew as he walks: the same picture from the same camera before and after that, and with the camera a step on; and what the sheet costs
  {
    const got = await page.evaluate(async (spot) => {
      const P = window.__preview, T = P.three, g = P.game._game, R = T.renderer, fr = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); }, L = g.world.land.terrain, X = 800, Y = 360, cv = document.createElement('canvas'); cv.width = X; cv.height = Y; const x = cv.getContext('2d', { willReadFrequently: true });
      const at = (e, n, up) => { const v = g.sceneOf(g.kmToF0({ x: spot.x + e / 1000, y: spot.y + n / 1000 })); v.y = 0.65 + up; return v; }; g.placeHero(g.onGround(g.kmToF0(spot)), 0); const out = []; let W = null; T.scene.traverse((o) => { if (o.name === 'land_water') W = o; });
      const own = W.material, plain = own.clone(); plain.name = 'plain'; plain.fog = false; plain.onBeforeCompile = (sh) => { sh.fragmentShader = 'void main() { gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0); }'; }; plain.customProgramCacheKey = () => 'plain_magenta';
      const shot = () => { W.material = plain; R.render(T.scene, g.c.camera); W.material = own; x.drawImage(R.domElement, 0, 0, X, Y); const d = x.getImageData(0, 0, X, Y).data, m = new Uint8Array(X * Y); for (let i = 0; i < m.length; i++) m[i] = d[i * 4] > 200 && d[i * 4 + 1] < 60 && d[i * 4 + 2] > 200 ? 1 : 0; return m; }, differ = (a, b) => { const D = new Uint8Array(X * Y); let n = 0, patch = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { D[i] = 1; n++; } for (let y = 1; y < Y - 1; y++) for (let q = 1; q < X - 1; q++) { const i = y * X + q; if (D[i] && D[i - 1] && D[i + 1] && D[i - X] && D[i + X]) patch++; } return { n, patch }; };          // (patch: points whose four neighbours changed too: more than an edge)
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; let step = 0; g.camOverride = () => ({ pos: at(-Math.sin(a) * (8 - step), -Math.cos(a) * (8 - step), 2.2), look: at(0, 0, 0.3) }); await fr(6); const cam = g.c.camera, one = shot(); const lay = (dx, dz) => { L.waterAt.x = NaN; L.layWater({ x: cam.position.x + dx, z: cam.position.z + dz }); W.updateMatrixWorld(true); };
        const moved = []; for (const [dx, dz] of [[14, 0], [-14, 9], [12, -12]]) { lay(dx, dz); moved.push(differ(one, shot())); } lay(0, 0); const again = differ(one, shot()); step = 0.1; await fr(4); const next = shot(); out.push({ water_px: one.reduce((s, v) => s + v, 0), laid_anew: moved, the_same_again: again, a_step_of_10_cm: differ(one, next) }); }
      R.info.reset(); R.render(T.scene, g.c.camera); const A = { ...R.info.render }; W.visible = false; R.info.reset(); R.render(T.scene, g.c.camera); const B = { ...R.info.render }; W.visible = true; plain.dispose(); g.camOverride = null; return { out, sheet_draws: A.calls - B.calls, sheet_triangles: A.triangles - B.triangles, all_draws: A.calls, all_triangles: A.triangles };
    }, banks[1][1]).catch((e) => ({ error: String(e).slice(0, 300) }));
    check('laid anew as he walks, the sheet shows the same shore', !got.error && got.out.every((o) => o.laid_anew.every((d) => d.patch <= 5 && d.n <= o.water_px * 0.005)) && got.out.some((o) => o.water_px > 5000), got.error || got.out);
    check('the sheet is one draw and under a thousand triangles', got.sheet_draws === 1 && got.sheet_triangles < 1000, { ...got, out: undefined });
  }
  // how far off does a shallow river still show its water?  Over the middle of the Hindon on the open land: the picture with and without the sheet
  {
    const R = spec.rivers.find((r) => r.id === 'hindon').pts, L = []; let k0 = R.findIndex((p, k) => k > 2 && p[1] > 10.15 && p[0] < 7), dir = R[k0 + 1][1] > R[k0][1] ? 1 : -1; for (let k = k0; L.length < 100 && R[k + dir]; k += dir) { const a = R[k], b = R[k + dir], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 200)); for (let j = 0; j < n; j++) L.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }
    for (const [h, to] of [[4, 170], [1.5, 170], [12, 185], [40, 200]]) {
      const got = await page.evaluate(async ([L, h, first]) => {
        const P = window.__preview, g = P.game._game, fr = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); }, at = (p, up) => { const v = g.sceneOf(g.kmToF0({ x: p[0], y: p[1] })); v.y = 0.65 + up; return v; };
        if (first) { g.placeHero(g.onGround(g.kmToF0({ x: L[0][0] + 0.06, y: L[0][1] })), 0); const t = performance.now(); while (performance.now() - t < 60000) await fr(5); }
        g.camOverride = () => ({ pos: at(L[0], h), look: at(L[60], 0) }); await fr(12); let W = null; P.three.scene.traverse((o) => { if (o.name === 'land_water') W = o; });
        const grab = async () => { await fr(3); const c = document.createElement('canvas'); c.width = 800; c.height = 360; const x = c.getContext('2d'); x.drawImage(P.three.renderer.domElement, 0, 0, 800, 360); return x.getImageData(0, 0, 800, 360).data; };
        const A = await grab(); W.visible = false; const B = await grab(); W.visible = true; await fr(2); const cam = g.c.camera, out = [];
        for (const p of L.slice(12)) { const v = at(p, 0), z = v.distanceTo(cam.position); v.project(cam); if (Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98 || v.z > 1) continue; const q = (Math.round((1 - v.y) * 180) * 800 + Math.round((v.x + 1) * 400)) * 4; out.push([Math.round(z), Math.abs(A[q] - B[q]) + Math.abs(A[q + 1] - B[q + 1]) + Math.abs(A[q + 2] - B[q + 2])]); }
        return out;
      }, [L, h, h === 4]);
      const near = got.filter(([z]) => z < to), gone = near.filter(([, d]) => d < 12); await page.screenshot({ path: path.join(OUT, `far_water_from_${h}m.jpg`), type: 'jpeg', quality: 82 });
      check(`from ${h} m above it the Hindon shows its water ${to} m away`, near.length > 8 && gone.length <= near.length * 0.15, { looked_at: near.length, without_water: gone.map(([z]) => z), farthest_seen: Math.max(0, ...got.filter(([, d]) => d >= 12).map(([z]) => z)) });
    }
  }
  let worstOver = 0; const only = process.env.RIVER_ONLY || '';
  for (const { id, D, i, inside } of process.env.RIVER_PICS === 'water' ? [] : breaks.filter((q) => !only || only.includes(q.id))) {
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
      // the ground under the water line shows water: a tile's upper layers and the roads are blended, and must come before the water.  The two waters in plain colours, as the game
      // draws them: a point of water that is gone is painted over.  And once with the order taken out: that must be seen
      const over = await page.evaluate(() => {
        const P = window.__preview, T = P.three, g = P.game._game, X = 800, Y = 360, c = document.createElement('canvas'); c.width = X; c.height = Y; const x = c.getContext('2d', { willReadFrequently: true }), water = [], layers = [], others = {};
        T.scene.traverse((o) => { if (!o.material) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (o.name === 'land_water' || /^(river|water|moat)/.test(m.name || '')) { if (!Array.isArray(o.material)) water.push(o); return; }
          if (!m.transparent) return; let q = o, under = false; while (q) { if (q.name === 'ground_layers' || q.name === 'land_roads' || q.name === 'road_edge') under = true; q = q.parent; } if (under) layers.push(o); else if (o.visible && o.renderOrder >= 0) others[o.name || m.name || o.type] = (others[o.name || m.name || o.type] || 0) + 1; });
        const own = water.map((o) => o.material), plain = own.map((m) => { const k = m.clone(); k.name = 'plain'; k.fog = false; k.onBeforeCompile = (sh) => { sh.fragmentShader = 'void main() { gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0); }'; }; k.customProgramCacheKey = () => 'plain_magenta'; return k; });
        const shot = () => { water.forEach((o, i) => { o.material = plain[i]; }); T.renderer.render(T.scene, g.c.camera); water.forEach((o, i) => { o.material = own[i]; }); x.drawImage(T.renderer.domElement, 0, 0, X, Y); const d = x.getImageData(0, 0, X, Y).data, m = new Uint8Array(X * Y); for (let i = 0; i < m.length; i++) m[i] = d[i * 4] > 200 && d[i * 4 + 1] < 60 && d[i * 4 + 2] > 200 ? 1 : 0; return m; };
        const vis = layers.map((o) => o.visible), now = shot(); layers.forEach((o) => { o.visible = false; }); const bare = shot(); layers.forEach((o, i) => { o.visible = vis[i]; }); const order = layers.map((o) => o.renderOrder); layers.forEach((o, i) => { o.renderOrder = order[i] + 40; }); const without = shot(); layers.forEach((o, i) => { o.renderOrder = order[i]; });
        // (at the shore a layer may stand a little above the water where the earth under it does not: there it is seen rightly.  So the measure is taken against the
        // same layers drawn solid, before the water: what water is left then lies over them, and must be seen in the game)
        const mine = layers.map((o) => o.material), solid = mine.map((m) => { const one = (q) => { const k = q.clone(); k.transparent = false; k.depthWrite = true; return k; }; return Array.isArray(m) ? m.map(one) : one(m); });
        layers.forEach((o, i) => { o.material = solid[i]; }); const truth = shot(); layers.forEach((o, i) => { o.material = mine[i]; });
        const lost = (m) => { let n = 0; for (let i = 0; i < m.length; i++) if (truth[i] && !m[i]) n++; return n; }; [...plain, ...solid.flat()].forEach((m) => m.dispose());
        return { water_px: truth.reduce((a, v) => a + v, 0), water_without_layers_px: bare.reduce((a, v) => a + v, 0), painted_over: lost(now), with_the_order_taken_out: lost(without), layers: layers.length, others };
      });
      worstOver = Math.max(worstOver, over.with_the_order_taken_out);
      check(`${id} at ${x.toFixed(2)} ${y.toFixed(2)}, bank ${side > 0 ? 'A' : 'B'}: the ground under the water line shows water`, over.water_px > 500 && over.painted_over <= Math.max(20, over.water_px * 0.002), over);
      if (side < 0) { await page.evaluate(async ([x, y, far, hi]) => { const P = window.__preview, g = P.game._game, f = () => new Promise((r) => requestAnimationFrame(r)), at = (p, h) => { const v = g.sceneOf(g.onGround(g.kmToF0({ x: p[0], y: p[1] }))); v.y += h; return v; }; const L = P.three.look, set = Object.getPrototypeOf(L).setTime, thin = new Map(), clear = (t) => { if (!thin.has(t)) thin.set(t, { ...t, fogD: 0.00004, skyHaze: 0 }); return thin.get(t); }; L.setTime = (t, m) => set.call(L, clear(t), m === undefined ? null : m); const was = L.time; L.setTime(was); Object.defineProperty(L, 'overview', { configurable: true, get: () => true, set() {} }); g.camOverride = () => ({ pos: at(hi, 90), look: at([x, y], 0) }); for (let i = 0; i < 60; i++) await f(); window.__was = was; }, [x, y, far, hi]); await page.screenshot({ path: path.join(OUT, `${name}_high.jpg`), type: 'jpeg', quality: 82 }); await page.evaluate(() => { const L = window.__preview.three.look; delete L.setTime; delete L.overview; L.overview = false; L.setTime(window.__was); }); }
    }
  }
  if (process.env.RIVER_PICS !== 'water') check('this measure goes red when the order is taken out', worstOver > 1000, { painted_over: worstOver });
  // the places that live by the Hindon: is there water before them, and how do they look from the road
  if (process.env.RIVER_PICS !== 'water' && !only) for (const [loc, wet] of [['loc_hindon_ford', 45], ['loc_reed_bed_hindon', 45], ['loc_hindon_river_watch', 45], ['loc_hindon_tow_start', 45], ['loc_varanavata_road', 0]]) {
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
