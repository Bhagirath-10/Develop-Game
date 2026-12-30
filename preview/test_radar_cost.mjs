import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const server = await serve(0), port = server.address().port, browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ ...playwright.devices['Pixel 7 landscape'] }), page = await ctx.newPage(); page.setDefaultTimeout(600000);
await page.goto(`http://127.0.0.1:${port}/`); await page.waitForFunction(() => window.__preview && window.__preview.ready && window.__preview.radar, null, { timeout: 300000 });
const frames = async (k) => { const f0 = await page.evaluate(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k); };
for (const [name, x, y, v, way] of [['street', 9.0, 9.2, 1.5, [250, 64]], ['palace', 9.0, 9.42, 0, null], ['river', 9.6, 9.2, 1.5, [200, 60]], ['open', 6.6, 8.5, 6.6, [1300, -130]], ['gallop', 9.3, 10.4, 12.2, [100, 900]]]) {
  await page.evaluate(([x, y, w]) => { const P = window.__preview; P.setView('follow'); P.teleportKm(x, y); P.radar.setWaypoint(w ? { x: x + w[0] / 1000, y: y + w[1] / 1000 } : null); }, [x, y, way]); await frames(8); await new Promise((r) => setTimeout(r, 25000)); await frames(8);
  console.log('COST', name, JSON.stringify(await page.evaluate((v) => {
    const m = window.__preview.radar.self, s = m.o.state, cam = m.o.camera, g = m.cv.getContext('2d'), p0 = s.pos.clone(), q0 = cam.quaternion.clone(), out = {};
    let now = performance.now() + 1000; const one = (flush) => { now += 95; const a = performance.now(); m.draw(now); if (flush) g.getImageData(0, 0, 1, 1); return performance.now() - a; };
    for (let i = 0; i < 1500; i++) { one(false); }          // (all pictures and squares made)
    for (const flush of [false, true]) for (const move of [0, 1]) { const t = []; for (let i = 0; i < 300; i++) { if (move) { s.pos.z -= v * 0.095 * (i < 150 ? 1 : -1); cam.rotateY(0.01); cam.updateMatrixWorld(); } t.push(one(flush)); } const avg = t.reduce((a, b) => a + b, 0) / t.length; t.sort((a, b) => a - b); out[(flush ? 'painted' : 'calls') + (move ? '_moving' : '_still')] = { avg: +avg.toFixed(2), half: +t[150].toFixed(2), of20_19: +t[285].toFixed(2), most: +t[299].toFixed(1) }; }
    s.pos.copy(p0); cam.quaternion.copy(q0); out.R = Math.round(m.R); if (m.pieces) out.pieces = { ...m.pieces.stats, busy: !!m.pieces.job }; out.painterBusy = m.painter.pump(1, m.heroKm()); return out; }, v)));
}
await browser.close(); server.close();
