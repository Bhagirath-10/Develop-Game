// The regions of the land in the real page (docs/design/27-better-map.md, 5.4; package M9): would one know from the picture alone in which land he stands?
// The colour of the ground and of the air is measured in pictures of ten regions; no tree far off is whiter than what stands behind it (before Hastinapura's wall);
// no pale line between the plain and the hills (Khandava); the name of a region comes once when he rides in, in English and Hindi, and not in a scene or fight.
//   node preview/test_regionlook.mjs     PARTS=faults,regions,khandava,name    LOOKPIC=1 (also the pictures with the far trees and hills away)     pictures: out/regionlook/
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'regionlook'); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${d === undefined ? '' : JSON.stringify(d).slice(0, 900)}`); };
const PARTS = (process.env.PARTS || 'faults,regions,khandava,name').split(',');
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1.5 })).newPage(); page.setDefaultTimeout(400000);
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (/shader error|not compiled|land part/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&step=0&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 });
await page.evaluate(() => { window.__preview.three.renderer.domElement.classList.add('only-this'); }); const bare = await page.addStyleTag({ content: 'body *{visibility:hidden!important} canvas.only-this{visibility:visible!important}' });
const frames = (n) => page.evaluate(async (k) => { const P = window.__preview, d = P.drawn, t0 = performance.now(); while (P.drawn < d + k && performance.now() - t0 < 60000) await new Promise((q) => requestAnimationFrame(q)); }, n);
const hour = async (h) => { await page.evaluate((hh) => { const P = window.__preview, c = P.game.campaign && P.game.campaign(); if (c && c.setHour) c.setHour(hh); else P.game._game.setHour(hh); }, h); await frames(14); };
const go = async (x, y, d) => { await page.evaluate(async ([kx, ky, d]) => {
  const P = window.__preview, W = P.game._game.world, L = W.land; P.placeKm(kx, ky, null, d); await L.ready({ x: kx, y: ky }); P.placeKm(kx, ky, null, d); P.face(d);
  const t0 = performance.now(); let still = 0; while (performance.now() - t0 < 60000 && still < 6) { await new Promise((q) => setTimeout(q, 250)); still = L.worker.busy() || (L.parts.on.farworld && L.parts.on.farworld.need) || [...L.terrain.chunks.values()].some((c) => c.trees && !c.treeList && !L.terrain.hasTile(c.x, c.y)) ? 0 : still + 1; }
  P.placeKm(kx, ky, null, d); P.face(d);
}, [x, y, d]); };
const shot = async (name) => { const f = path.join(OUT, name + '.png'); await page.screenshot({ path: f }); return f; };
// a picture's pixels, read in the page itself: numbers from fn(px, w, h, second picture)
const read = (files, fn, arg) => page.evaluate(async ([list, code, arg]) => { const P = []; let w, h; for (const q of list) { const im = new Image(); im.src = 'data:image/png;base64,' + q; await im.decode(); const c = document.createElement('canvas'); w = c.width = im.width; h = c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); P.push(x.getImageData(0, 0, w, h).data); } return new Function('return ' + code)()(P, w, h, arg); }, [files.map((f) => fs.readFileSync(f).toString('base64')), fn.toString(), arg]);
const hide = (names, on) => page.evaluate(([list, on]) => { const P = window.__preview; P.three.scene.traverse((o) => { const m = o.material; if (list.includes('trees') ? (o.isBatchedMesh || o.isInstancedMesh) && m && m.defines && m.defines.FAR_KEEP === 1 && m.name !== 'land_rocks' : list.includes(o.name)) { if (on) { o.userData.wasL = o.layers.mask; o.layers.mask = 0; } else if (o.userData.wasL !== undefined) o.layers.mask = o.userData.wasL; } }); }, [names, on]);

if (PARTS.includes('faults')) {
  // ---- 1. a far tree goes over into what stands behind it: never lighter than that (the picture with the trees and the one without them)
  for (const [n, x, y, d] of [['wall', 9.03, 8.34, 0], ['field', 9.06, 8.15, 0]]) {
    await go(x, y, d); await hour(12);
    const a = await shot(n + '_12'); await hide(['trees'], true); await frames(3); const c = await shot(n + '_12_no_trees'); await hide(['trees'], false); await frames(2);
    const q = await read([a, c], (P, w, h) => { const l = (p, i) => p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; let white = 0, tree = 0, top = 0; for (let y = Math.floor(h * 0.18); y < h * 0.26; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, d = l(P[0], i) - l(P[1], i); if (Math.abs(d) > 6) tree++; if (d > 8) { white++; top = Math.max(top, d); } } return { white, tree, top: Math.round(top) }; });
    check(`${n}: no far tree stands as a white spot before what is behind it`, q.tree > 100 && q.white < 40, q);
  }
  // ---- 2. between the plain and the hills no pale line: a row of light points in the air's own colour (by day white, at night blue) with darker ones just above and just below
  for (const h of [12, 0]) {
    await go(3.05, 3.6, 337); await hour(h); const f = await shot('khandava_line_' + String(h).padStart(2, '0'));
    const q = await read([f], ([p], w, h, night) => { const l = (x, y) => { const i = (y * w + x) * 4; return p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; }, rows = {}; let cols = 0; for (let x = 0; x < w; x++) { let hit = 0; for (let y = Math.floor(h * 0.222); y < h * 0.248; y++) for (const t of [1, 2, 3, 4]) { const m = l(x, y), i = (y * w + x) * 4; if (!(night ? p[i + 2] > p[i] * 1.6 : p[i] - p[i + 2] < 26)) break; if (m - Math.max(l(x, y - t), l(x, y + t)) > 6 && m > 24) { hit = 1; rows[y] = (rows[y] || 0) + 1; break; } } cols += hit; } const best = Object.entries(rows).sort((a, b) => b[1] - a[1])[0] || [0, 0]; return { row: +best[0], points: best[1], of: w }; }, h === 0);
    check(`the hills by Khandava stand on the plain, no pale line under them (${h} h)`, q.points < q.of * 0.25, q);
  }
}
if (PARTS.includes('regions')) {
  // ---- 3. ten lands at noon: the ground before him and the air over the horizon
  const L = { hastinapura: [9.06, 8.15, 0], nishada_forest: [11.98, 12.79, 332], indraprastha: [5.53, 5.77, 217], kurujangala: [5.98, 12.3, 345], himavat_foothills: [6.2, 14.6, 0], panchala_terai: [13.19, 14.6, 65], charmanvati_ravines: [11.42, 0.58, 80], surasena: [6.09, 0.58, 339], sarasvati_banks: [1.0, 12.0, 300], anarta: [20.2, 8.2, 50] }, seen = {};
  for (const [id, v] of Object.entries(L)) { await go(...v); await hour(12); const f = await shot(id + '_12'); seen[id] = await read([f], ([p], w, h) => { const box = (x0, x1, y0, y1) => { const s = [0, 0, 0]; let n = 0; for (let y = Math.floor(h * y0); y < h * y1; y += 2) for (let x = Math.floor(w * x0); x < w * x1; x += 2) { const i = (y * w + x) * 4; s[0] += p[i]; s[1] += p[i + 1]; s[2] += p[i + 2]; n++; } return s.map((v) => Math.round(v / n)); }; const a = box(0.02, 0.36, 0.62, 0.96), b = box(0.64, 0.98, 0.62, 0.96), far = box(0, 1, 0.36, 0.5); return { ground: a.map((v, t) => (v + b[t]) / 2), far }; }); }
  const ids = Object.keys(seen), alike = [], all = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const A = seen[ids[i]], B = seen[ids[j]], d = Math.hypot(...[0, 1, 2].map((t) => A.ground[t] - B.ground[t])) + 0.7 * Math.hypot(...[0, 1, 2].map((t) => A.far[t] - B.far[t])); all.push(d); if (d < 22) alike.push(`${ids[i]}|${ids[j]} ${d.toFixed(0)}`); }
  all.sort((a, b) => a - b); console.log('LANDS', JSON.stringify(seen)); check('of ten lands no two look alike (the ground before him and the far land; before the regions had their looks the middle of the differences was 76)', !alike.length && all[all.length >> 1] > 110, { alike: alike.length, pairs: all.length, middle: Math.round(all[all.length >> 1]), list: alike });
}
if (PARTS.includes('khandava')) {
  // ---- 3b. Khandava before the fire, after it and when the grass is back: the same place, changed while he stands there (nothing loaded anew)
  const at = [5.3, 8.55, 60], mean = {}; await go(...at); await hour(12);
  for (const [ch, n] of [[3, 'forest'], [8, 'burned'], [12, 'regrowth']]) {
    await page.evaluate(async (c) => { const L = window.__preview.game._game.world.land, k = L.parts.on.look; if (k && k.o) k.o.chapter = () => c; const t0 = performance.now(); let still = 0; while (performance.now() - t0 < 60000 && still < 8) { await new Promise((q) => setTimeout(q, 250)); still = L.worker.busy() || [...L.terrain.chunks.values()].some((q) => q.stale || q.busy) ? 0 : still + 1; } }, ch); await go(...at); await frames(20);
    const f = await shot('khandava_' + n); mean[n] = await read([f], ([p], w, h) => { const s = [0, 0, 0]; let n = 0; for (let y = Math.floor(h * 0.6); y < h * 0.95; y += 2) for (let x = 0; x < w * 0.36; x += 2) { const i = (y * w + x) * 4; for (let t = 0; t < 3; t++) s[t] += p[i + t]; n++; } return s.map((v) => Math.round(v / n)); });
  }
  const l = (c) => c[0] + c[1] + c[2], g = (c) => c[1] - c[0]; check('Khandava changes with the story: black after the fire, then green', l(mean.burned) < l(mean.forest) - 15 && g(mean.regrowth) > g(mean.burned) + 6, mean);
}
if (PARTS.includes('name')) {
  // ---- 4. the name when he comes in
  await bare.evaluate((e) => e.remove()); const T = () => page.evaluate(() => { const p = window.__preview.game._game.world.land.parts.testApi().look; return p && p.shown ? p : { shown: [] }; });
  const wait = async (sec) => { const t0 = Date.now(); for (;;) { const t = await T(); if ((t.up && t.shown.at(-1).id === t.now) || Date.now() - t0 > sec * 1000) return t; await page.waitForTimeout(150); } };
  const step = (x, y, d) => page.evaluate(([x, y, d]) => { const P = window.__preview; P.placeKm(x, y, null, d); P.face(d); const k = P.game._game.world.land.parts.on.look; if (k && k.seen) { k.seen.clear(); k.last = -1e9; k.now = 'x'; k.hide(); } }, [x, y, d]);
  await page.evaluate(() => { const g = window.__preview.game._game; if (g.runner && g.runner.state !== 'idle' && g.runner.abandon) g.runner.abandon(); }); await go(5.98, 12.3, 345); await hour(9); await page.waitForTimeout(3000);
  await go(2.68, 2.61, 158); await step(2.68, 2.61, 158); let t = await wait(60); await page.waitForTimeout(900); await shot('name_en'); const words = await page.evaluate(() => { const e = document.querySelector('.land-name'); if (!e) return null; const r = e.getBoundingClientRect(), b = e.children[0].getBoundingClientRect(); return { text: e.innerText, on: e.classList.contains('on'), top: Math.round(r.top), size: Math.round(b.height), wide: b.width <= innerWidth }; });
  check('he comes into Matsya: its name stands there, large, with one line', t.up && !!words && /Matsya/.test(words.text) && words.size >= 30, { shown: t.shown, words, quiet: t.quiet });
  await page.waitForFunction(() => { const p = window.__preview.game._game.world.land.parts.testApi().look; return !p || !p.up; }, null, { timeout: 60000 }).catch(() => {}); await page.waitForTimeout(2500); const n = (await T()).shown.length; t = await wait(8); check('it goes again and does not come a second time', !!words && !t.up && t.shown.length === n, { shown: t.shown.length });
  await page.evaluate(() => window.__preview.ui.setSetting('language', 'hi')); await go(1.0, 12.0, 300); await step(1.0, 12.0, 300); t = await wait(60); await page.waitForTimeout(900); await shot('name_hi'); const hi = await page.evaluate(() => { const e = document.querySelector('.land-name'); return e && e.innerText; }); check('in Hindi in the Hindi game', !!hi && /सरस्वती/.test(hi), { hi, lang: await page.evaluate(() => window.__preview.ui.lang && window.__preview.ui.lang()) });
}
check('no page or shader errors', !errs.length, errs);
await b.close(); s.close(); console.log(bad ? `REGIONLOOK: ${bad} FAILED` : 'REGIONLOOK: ALL PASSED'); process.exit(bad ? 1 : 0);
