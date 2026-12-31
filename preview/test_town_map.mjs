// The capitals with a plan of their own (src/land/town_plans.js) on the painted map of the real page, and their streets with their people in them (test_look.mjs has none).
//   each town, seen: the pause map there at three zooms (the whole town, a quarter, a street): the map is drawn, no page error; pictures out/town_map/
//   PEOPLE=name/x/y/deg/time/height,...   pictures of the streets by day with the people of the town (height: seen from a roof, that many metres over the ground)
//   node test_town_map.mjs         TOWNS=kampilya,...
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'town_map'); fs.mkdirSync(OUT, { recursive: true });
const AT = { kampilya: [13, 3], indraprastha: [5.5, 6.9], mathura: [7, 2.2], ahichchhatra: [13.8, 8.8] }, TOWNS = (process.env.TOWNS ?? 'kampilya,indraprastha,mathura,ahichchhatra').split(',').filter(Boolean), PEOPLE = (process.env.PEOPLE || '').split(',').filter(Boolean);
let failed = 0; const say = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d === undefined ? '' : ' ' + JSON.stringify(d)}`); }, server = await serve(0);
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await browser.newContext({ ...pw.devices['Pixel 7 landscape'] })).newPage(), errs = [];
page.setDefaultTimeout(600000); page.on('pageerror', (e) => errs.push(String(e))); const E = (f, a) => page.evaluate(f, a), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=0&title=0&mission=0&events=0&dynres=0`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { polling: 500 });
const put = (x, y, z, deg) => E(([x, y, z, deg]) => window.__preview.placeKm(x, y, z, deg), [x, y, z, deg]), go = async (x, y, deg = 0) => { await put(x, y, null, deg); await E(([x, y]) => window.__preview.land.ready(x, y), [x, y]); await page.waitForFunction(() => !window.__preview.streaming, null, { polling: 500, timeout: 300000 }).catch(() => {}); await sleep(7000); };
for (const id of TOWNS) {
  const [x, y] = AT[id]; await go(x, y - 0.1); await E(([x, y]) => window.__preview.land.reveal(x, y, 3), [x, y]);
  await page.tap('.ui-pausebtn'); await page.waitForFunction(() => window.__preview.ui.mode() === 'pause'); if (!(await E(() => !!window.__preview.ui.map()))) await page.tap('[data-ui="map"]').catch(() => page.click('[data-ui="tab_map"]').catch(() => {})); await sleep(1500);
  const box = await page.evaluate(() => { const c = [...document.querySelectorAll('canvas')].map((c) => [c, c.getBoundingClientRect()]).filter(([c, r]) => c.id !== 'view' && r.width > 300).sort((a, b) => b[1].width - a[1].width)[0]; return c && [c[1].left + c[1].width / 2, c[1].top + c[1].height / 2]; });
  say(`${id}: the map is open`, !!box, box); if (!box) continue;
  for (const [n, want] of [['town', 330], ['quarter', 900], ['street', 2600]]) {
    for (let i = 0; i < 60; i++) { const s = (await E(() => window.__preview.ui.map())).s; if (Math.abs(Math.log(s / want)) < 0.12) break; await E(([x, y, d]) => document.elementFromPoint(x, y).dispatchEvent(new WheelEvent('wheel', { deltaY: d, clientX: x, clientY: y, bubbles: true, cancelable: true })), [...box, s < want ? -100 : 100]); await sleep(60); }
    await sleep(2500); const v = await E(() => window.__preview.ui.map()); say(`${id}, ${n}: the map is at this zoom, over the town`, v && v.s > want * 0.6 && v.s < want * 1.7 && Math.hypot(v.x - x, v.y - y) < 0.5, v); await page.screenshot({ path: path.join(OUT, `${id}_${n}.png`) });
  }
  await page.tap('[data-ui="back"]').catch(() => {}); for (let i = 0; i < 4 && (await E(() => window.__preview.ui.mode())) !== 'play'; i++) { await page.keyboard.press('Escape'); await sleep(700); }
}
for (const a of PEOPLE) {
  const [n, x, y, deg, time, z] = a.split('/'); await E((i) => window.__preview.setTime(i), Math.max(0, ['afternoon', 'morning', 'noon', 'evening', 'night'].indexOf(time || 'morning'))); await go(+x, +y, +deg); await sleep(15000); await put(+x, +y, null, +deg); await sleep(4000);
  await E(([h, deg]) => { const P = window.__preview, c = P.camera; c.updateMatrixWorld = Object.getPrototypeOf(c).updateMatrixWorld; if (!h) return; const a = deg * Math.PI / 180, up = c.updateMatrixWorld, q = P.state.pos.clone(); c.updateMatrixWorld = function (...v) { this.position.set(q.x, q.y + h, q.z); this.lookAt(q.x + Math.sin(a) * 60, q.y + h - 9, q.z - Math.cos(a) * 60); return up.apply(this, v); }; }, [z ? +z : 0, +deg]); await sleep(2500);
  await E(() => { const s = document.createElement('style'); s.textContent = 'body > *:not(#view) { display: none !important; }'; document.head.append(s); }); const q = await E(() => { const q = window.__preview.quality(); return { draws: q.calls, triangles: q.triangles }; }); await page.screenshot({ path: path.join(OUT, `p_${n}.png`) }); say(`${n}: within the budget of a town, 99 draws and 495,000 triangles, with its people`, q.draws <= 99 && q.triangles <= 495000, q);
}
say('no page error', !errs.length, errs.slice(0, 3)); await browser.close(); server.close(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
