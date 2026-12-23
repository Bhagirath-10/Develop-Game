// The faded edges of the built tiles' roads (src/render/roadedge.js) on the real page: the west gate, the north gate, the
// fork before it, the road from the side and where two tiles meet; each picture without and with them, draws, triangles.
//   node preview/test_roadedge.mjs      (after: npm run build)     EDGE_Q=phone|low|high
// Writes preview/out/roadedge/ (roadedge_low/, roadedge_high/)report.json and the pictures; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'roadedge' + (process.env.EDGE_Q && process.env.EDGE_Q !== 'phone' ? '_' + process.env.EDGE_Q : '')); fs.mkdirSync(OUT, { recursive: true });
const Q = process.env.EDGE_Q || 'phone', SLOW = process.env.CI ? 3 : 1;
const report = { started: new Date().toISOString(), tier: Q, checks: [], errors: [], numbers: {} }; let failed = 0;
const check = (what, ok, d) => { report.checks.push({ what, ok: !!ok, d }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 500) : ''}`); };
const info = (what, d) => { report.numbers[what] = d; console.log(`INFO ${what} ${JSON.stringify(d).slice(0, 900)}`); };
const server = await serve(Number(process.env.PORT || 0)), base = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: Q === 'phone', deviceScaleFactor: 1, serviceWorkers: 'block' });
const page = await ctx.newPage(); page.setDefaultTimeout(240000 * SLOW);
page.on('pageerror', (e) => { report.errors.push(String((e && e.stack) || e)); console.log('PAGE ERROR ' + e); });
page.on('console', (m) => { if (/GL_|shader|WebGLProgram/i.test(m.text()) && m.type() !== 'log' && !/Performance/.test(m.text())) { report.errors.push(m.text()); console.log('PAGE ERROR ' + m.text().slice(0, 1500)); } });
await page.goto(`${base}/?q=${Q}&title=0&events=0&dynres=0&step=${process.env.EDGE_STEP || 0}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
const E = (fn, a) => page.evaluate(fn, a);
const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
const hour = (h) => E((x) => window.__preview.game.campaign().setHour(x), h);
const look = (deg, pitch) => E(([d, p]) => { const s = window.__preview.game._game.state; s.camYaw = s.yaw = Math.PI - (d * Math.PI) / 180; s.camPitch = p; }, [deg, pitch]);
const go = async (x, y, deg, pitch = -0.16) => {
  for (let i = 0; i < 2; i++) { await E(([a, b]) => window.__preview.teleportKm(a, b), [x, y]); await look(deg, pitch); await frames(2); await E(([a, b]) => window.__preview.land.ready(a, b), [x, y]); }
  await frames(12); await page.waitForTimeout(600); await frames(2);
};
const least = () => E(async () => { const v = window.__preview; let f = v.frames, n = 0, calls = 1e9, tris = 1e9; const t0 = performance.now(); while (n < 6) { await new Promise((r) => requestAnimationFrame(r)); if (v.frames === f) continue; f = v.frames; n++; const q = v.quality(); calls = Math.min(calls, q.calls); tris = Math.min(tris, q.triangles); } return { calls, tris, ms: Math.round((performance.now() - t0) / 6) }; });
const shot = (name) => page.screenshot({ path: path.join(OUT, name + '.png'), timeout: 300000 });
await E(() => { const g = window.__preview.game._game; if (g.runner.busy && g.runner.abort) g.runner.abort('test'); });
const err = await E(() => window.__preview.errors.slice()); if (err.length) check('the page loaded', false, err);

const edges = (on) => E((on) => { const W = window.__preview.green.green.place.world; let n = 0, tris = 0, shown = 0; for (const e of W.tiles.values()) for (const f of e.edges || []) { n++; tris += f.userData.tris; if (f.visible) shown++; f.material.visible = on; } return { tiles: W.tiles.size, n, tris, shown }; }, on);
// how far the land's road is from each point where a tile's road ends (it lay up to 8 m beside it)
const ends = () => E(() => { const v = window.__preview, W = v.green.green.place.world, O = W.origin; let g = null; W.root.parent.traverse((o) => { if (o.name === 'land_roads') g = o; }); const p = g.geometry.attributes.position, out = []; for (const e of W.tiles.values()) for (const f of e.edges || []) for (const [mx, mz] of f.userData.ends) { const x = e.tile.x + mx / 1000, y = e.tile.y - mz / 1000; let d = 1e9; for (let i = 0; i < p.count; i++) d = Math.min(d, Math.hypot(p.getX(i) / 1000 + O.x - x, -p.getZ(i) / 1000 + O.y - y) * 1000); out.push([x.toFixed(4), y.toFixed(4), +d.toFixed(2), e.tile.id]); } return out; });
// [name, x, y (km), looks to (degrees from north), hour]
const AT = [['west_gate', 8.485, 9.369, 270, 9], ['west_gate_evening', 8.485, 9.369, 270, 18], ['north_gate', 8.969, 9.915, 0, 9], ['fork', 8.969, 9.94, 0, 15], ['road_side', 8.43, 9.384, 230, 9], ['tile_end', 8.02, 9.611, 270, 9], ['tile_end_2', 8.018, 10.905, 310, 9]];
for (const [name, x, y, deg, h] of AT) {
  await hour(h); await go(x, y, deg, -0.22); const off = (await edges(false), await frames(3), await least()); await shot(`${name}_before`); const st = await edges(true); await frames(3); const on = await least(); await shot(`${name}_after`);
  let built = false;
  if (name.startsWith('tile_end')) { const m = (await ends()).filter((q) => Math.hypot(q[0] - x, q[1] - y) < 0.1);
    // a page with more tiles: the neighbour is built too, no road of the land between them; then the two tiles' roads meet
    const two = m.length === 2 && m[0][3] !== m[1][3]; built = two;
    if (two) check(`${name}: the two tiles' roads meet`, Math.hypot(m[0][0] - m[1][0], m[0][1] - m[1][1]) * 1000 < 2 && m.every((q) => Math.abs(q[0] - Math.round(q[0])) < 0.002), m);
    else check(`${name}: the land's road meets the tile's road`, m.length === 1 && m[0][2] < 0.7, m); }
  const lie = await E(() => { const W = window.__preview.green.green.place.world, O = W.origin, T = W.land.terrain; let g = null; W.root.parent.traverse((o) => { if (o.name === 'land_roads') g = o; }); const p = g.geometry.attributes.position, h = window.__preview.game._game.state.pos; let n = 0, under = 0; for (let i = 0; i < p.count; i++) { if (Math.hypot(p.getX(i) - h.x, p.getZ(i) - h.z) > 200) continue; n++; if (p.getY(i) < T.drawnHeightKm(p.getX(i) / 1000 + O.x, -p.getZ(i) / 1000 + O.y) + 0.03) under++; } return { n, under }; });
  if (name.startsWith('tile_end')) check(`${name}: the land's roads near him lie on the drawn ground`, (built || lie.n > 0) && lie.under === 0, lie);
  info(name, { off, on, st }); check(`${name}: a faded edge is there, in one draw a tile near him`, st.n > 0 && st.n <= st.tiles && st.shown > 0, st);
}
// the rule for the tiles' roads, over every loaded tile: no point that can be seen more than 15 cm over the ground or more
// than 20 cm under the water (0.65 m)
const rule = await E(() => { const W = window.__preview.green.green.place.world, out = { tiles: 0, points: 0, over: [], wet: [] };
  for (const e of W.tiles.values()) {
    const H = new Map(), step = e.tile.grid_m || 10, G = e.ground.geometry.attributes.position; for (let i = 0; i < G.count; i++) H.set(Math.round(G.getX(i) / step) + ',' + Math.round(-G.getZ(i) / step), G.getY(i));
    const high = (x, z) => { const u = Math.min(99.999, Math.max(0, x / step)), v = Math.min(99.999, Math.max(0, -z / step)), a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b, h = (i, j) => H.get(i + ',' + j); return (h(a, b) * (1 - s) + h(a + 1, b) * s) * (1 - t) + (h(a, b + 1) * (1 - s) + h(a + 1, b + 1) * s) * t; };
    const list = (e.edges || []).slice(); e.town.traverse((o) => { if (o.isMesh && !o.userData.chunk && o.material.name === 'road') list.push(o); }); out.tiles++; e.group.updateMatrixWorld(true); const inv = e.group.matrixWorld.clone().invert();
    for (const o of list) { const m = inv.clone().multiply(o.matrixWorld).elements, p = o.geometry.attributes.position, c = o.material.transparent ? o.geometry.attributes.color : null, I = o.geometry.index.array, at = (i) => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], c ? c.getW(i) : 1]; };
      for (let k = 0; k < I.length; k += 3) { if (I[k] === I[k + 1]) continue; const A = at(I[k]), B = at(I[k + 1]), C = at(I[k + 2]);
        for (const [a, b] of [[1 / 3, 1 / 3], [0.5, 0.5], [0.5, 0], [0, 0.5], [0, 0], [1, 0], [0, 1]]) { const q = A.map((v, i) => v * (1 - a - b) + B[i] * a + C[i] * b); if (q[3] < 0.05) continue; out.points++; const up = q[1] - high(q[0], q[2]); if (up > 0.15) out.over.push([e.tile.id, Math.round(q[0]), Math.round(-q[2]), +up.toFixed(2)]); if (q[1] < 0.45) out.wet.push([e.tile.id, Math.round(q[0]), Math.round(-q[2]), +q[1].toFixed(2)]); } } } }
  return { ...out, nOver: out.over.length, nWet: out.wet.length, over: out.over.slice(0, 5), wet: out.wet.slice(0, 5) }; });
check("the tiles' roads lie on the ground and end at the water", rule.points > 1000 && !rule.nOver && !rule.nWet, rule);
// three banks: the capital's road at the river (from the water and from the road), two of the land's roads
for (const [name, x, y, deg, h] of [['bank_tile', 9.752, 9.262, 318, 9], ['bank_tile_down', 9.718, 9.302, 122, 9], ['bank_kurukshetra', 7.9, 10.997, 306, 10], ['bank_indraprastha', 7.057, 8.545, 196, 16]]) { await hour(h); await go(x, y, deg, -0.2); await shot(name); info(name, await least()); }
await go(8.7, 9.5, 0); const far = await edges(true); info('inside the town', far);
// two streets with trees in the yards beside them: a look at the near leaves in the town
for (const [name, x, y, deg] of [['town_street', 8.583, 9.488, 0], ['town_street_2', 8.583, 9.495, 75], ['town_trees', 8.969, 9.755, 8], ['town_trees_2', 8.969, 9.62, 270]]) { await hour(10); await go(x, y, deg, -0.05); await shot(name); info(name, await least()); }
check('no page errors', !report.errors.length, report.errors.slice(0, 3));
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1)); await browser.close(); server.close();
console.log(failed ? `FAILED ${failed} of ${report.checks.length}` : `PASSED ${report.checks.length}`); process.exit(failed ? 1 : 0);
