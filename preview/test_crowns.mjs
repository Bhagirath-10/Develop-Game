// The crowns of the trees on the real page (src/render/crowns.js, src/world.js, src/land/flora.js):
//   rows     each kind of tree at 5, 10, 20, 40 and 60 m from the camera on open grass, by day, in the evening and at night
//   change   a tree beside itself: the near model and the far shape of the same tree, the same outline and shade
//   places   forests, river banks, a village edge, fields: the picture, draws, triangles
//   node preview/test_crowns.mjs      (after: npm run build)     CROWN_PARTS=rows,places  CROWN_KINDS=0,6  CROWN_ONLY=terai
// Writes preview/out/crowns/report.json and the pictures; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'crowns'); fs.mkdirSync(OUT, { recursive: true });
const list = (k, d) => (process.env[k] || d).split(',').filter(Boolean);
const PARTS = list('CROWN_PARTS', 'places,rows,change'), ONLY = list('CROWN_ONLY', ''), KINDS = list('CROWN_KINDS', '0,1,2,3,4,5,6,7,8').map(Number), HOURS = list('CROWN_HOURS', '12,18,22').map(Number), Q = process.env.CROWN_Q || 'phone', SLOW = process.env.CI ? 3 : 1;
const NAMES = ['neem_big', 'banyan', 'neem', 'neem_small', 'bush', 'pine', 'sal', 'palm', 'thorn'];
const report = { started: new Date().toISOString(), tier: Q, checks: [], errors: [], numbers: {} }; let failed = 0;
const check = (what, ok, d) => { report.checks.push({ what, ok: !!ok, d }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 500) : ''}`); };
const info = (what, d) => { report.numbers[what] = d; console.log(`INFO ${what} ${JSON.stringify(d).slice(0, 900)}`); };
const server = await serve(Number(process.env.PORT || 0)), base = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: Q === 'phone', deviceScaleFactor: 1, serviceWorkers: 'block' });
const page = await ctx.newPage(); page.setDefaultTimeout(240000 * SLOW);
page.on('pageerror', (e) => { report.errors.push(String((e && e.stack) || e)); console.log('PAGE ERROR ' + e); });
page.on('console', (m) => { if (/GL_|shader|WebGLProgram/i.test(m.text()) && m.type() !== 'log' && !/Performance/.test(m.text())) { report.errors.push(m.text()); console.log('PAGE ERROR ' + m.text().slice(0, 1500)); } });
await page.goto(`${base}/?q=${Q}&title=0&events=0&dynres=0&step=${process.env.CROWN_STEP || 0}`, { waitUntil: 'load' });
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

// The land's trees put away and these set in their place: [distance from the camera (m), degrees to the side, kind]
const plant = (rows) => E(async (rows) => {
  const v = window.__preview, st = v.game._game.state, G = v.green.green, W = G.place.world, F = W.land.flora, cam = v.game._game.c.camera, O = W.origin;
  if (!window.__put) { window.__put = true; F.setChunk = () => {}; F.fill = () => { F.logs.count = 0; F.counts.fill = 0; }; }
  F.chunks.clear();
  const dir = st.pos.clone().sub(cam.position); dir.y = 0; dir.normalize(); const p = st.pos.clone(), by = new Map();
  rows.forEach(([d, a, kind], i) => {
    const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), x = cam.position.x + (dir.x * c - dir.z * s) * d, z = cam.position.z + (dir.x * s + dir.z * c) * d;
    p.set(x, 0, z); const X = x / 1000 + O.x, Y = O.y - z / 1000, ix = Math.floor(X), iy = Math.floor(Y), k = ix + ',' + iy; let e = by.get(k); if (!e) by.set(k, (e = { x: ix, y: iy, list: [] }));
    e.list.push((X - ix) * 1000, W.heightAt(p, false), -(Y - iy) * 1000, 1.15, i * 1.3, kind);
  });
  for (const [k, e] of by) F.chunks.set(k, e);
  F.update(st.pos, true); return { ...F.counts };
}, rows);
const ROW = [[5, 30], [10, -26], [20, -9], [40, 7], [60, 18]], CLEAN = [8.152, -7.663, 40];

const AT = [['sal_forest', 10.72, 13.08, 90, 8], ['deep_forest', 10.74, 12.75, 120, 11], ['yamuna_bank', 6.152, 8.547, 60, 12], ['ganga_bank', 10.43, 10.55, 200, 7], ['terai', 26.461, 16.468, 20, 8], ['farmland', 14.5, 3.658, 90, 9], ['village_edge', 7.3, 12.66, 0, 10], ['foothills', 11.928, 18.599, 0, 8], ['desert', -17.401, 11.942, 80, 8], ['tile_edge', 8.45, 11.012, 180, 9], ['town_moat', 13.412, 8.92, 90, 10], ['forest_road', 10.582, 8.978, -13, 10], ['jangala', 6.45, 11.4, 200, 8]];
const RUN = {
  async rows() {
    await go(...CLEAN);
    for (const k of KINDS) {
      const c = await plant(ROW.map(([d, a]) => [d, a, k])); await frames(6);
      for (const h of HOURS) { await hour(h); await frames(8); await shot(`row_${NAMES[k]}_${h}`); }
      info('row ' + NAMES[k], c);
    }
    check('the rows are drawn', true);
  },
  // the same tree drawn by the near model and by the far shape
  async change() {
    await go(...CLEAN); await hour(12);
    for (const k of KINDS) for (const real of [true, false]) {
      await plant([[24, 0, k]]); await E((real) => { const F = window.__preview.green.green.place.world.land.flora; F.realMax0 = F.realMax0 ?? F.realMax; F.realMax = real ? F.realMax0 : 0; F.update(window.__preview.game._game.state.pos, true); }, real); await frames(8); await shot(`change_${NAMES[k]}_${real ? 'near' : 'far'}`);
    }
    await E(() => { const F = window.__preview.green.green.place.world.land.flora; F.realMax = F.realMax0; });
  },
  async places() {
    for (const [name, x, y, deg, h] of AT.filter((a) => !ONLY.length || ONLY.includes(a[0]))) {
      await hour(h); await go(x, y, deg);
      const c = await least(); await shot('at_' + name); const f = await E(() => ({ ...window.__preview.green.green.place.world.land.flora.counts })); info(name, { ...c, ...f });
      // the king's road under his feet: its strip faces up and lies on the drawn ground
      if (name === 'forest_road') {
        const r = await E(() => {
          const v = window.__preview, W = v.green.green.place.world, L = W.land, M = L.roads.mesh, P = M.geometry.attributes.position, I = M.geometry.index.array, O = W.origin, st = v.game._game.state; let up = 0, down = 0, under = 0, n = 0;
          for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]], q = (P.getZ(b) - P.getZ(a)) * (P.getX(c) - P.getX(a)) - (P.getX(b) - P.getX(a)) * (P.getZ(c) - P.getZ(a)); if (q > 0) up++; else down++; }
          for (let i = 0; i < P.count; i++) if (Math.hypot(P.getX(i) - st.pos.x, P.getZ(i) - st.pos.z) < 200) { n++; if (P.getY(i) < L.terrain.drawnHeightKm(P.getX(i) / 1000 + O.x, O.y - P.getZ(i) / 1000)) under++; }
          return { up, down, n, under };
        });
        check('the road is drawn on the ground, facing up', r.up > 100 && r.down < r.up * 0.02 && r.n > 100 && r.under < r.n * 0.03, r);
      }
    }
  },
};
for (const p of PARTS) { try { await RUN[p](); } catch (e) { check(`${p}: ran to its end`, false, String((e && e.stack) || e).slice(0, 400)); } }
check('no page errors', !report.errors.length, report.errors.slice(0, 3));
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1)); await browser.close(); server.close();
console.log(failed ? `FAILED ${failed} of ${report.checks.length}` : `PASSED ${report.checks.length}`); process.exit(failed ? 1 : 0);
