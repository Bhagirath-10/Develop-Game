// Pictures of the open land from the same places, morning, noon and dusk (docs/design/27-better-map.md, packages M4 and M5): what does one see from the gates,
// the ghats and the roads that calls one there?  To be looked at by a person, before and after a change.  It also counts what each view draws, and
// fails on an error of the page or when the hero stands in or over the ground.
//   node preview/test_landviews.mjs      LANDV_ONLY=ghats,ridge   LANDV_HOURS=7,12,18   LANDV_STEP=0|1|2   LANDV_W=1200 (points across)   LANDV_AT=x,y,deg/x,y,deg (other places)   LANDV_AIR=storm_far (weather.js)     pictures: out/landviews/
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'landviews'); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${d === undefined ? '' : JSON.stringify(d)}`); };
// name: km x, y, the way he looks (degrees, 0 north, 90 east), what is to be seen there
export const VIEWS = {
  south_field: [9.06, 8.15, 0],        // Hastinapura from the fields
  ghats: [9.70, 9.02, 80],             // over the Ganga to the far bank
  ridge: [4.15, 5.05, 48],             // the Matsya road before the gap in the Ridge, Indraprastha behind it
  govardhana: [6.10, 1.32, 278],       // Krishna's hill from the cow meadows
  raiders: [0.86, 6.02, 2],            // the pass in the Matsya hills
  virata: [1.52, 2.55, 292],           // the rocks before Virata's town
  girivraja: [19.2, 13.45, 338],       // the five hills of Magadha
  raivataka: [20.55, 8.68, 38],        // the hill behind Dwaraka
  gorge: [10.61, 10.62, 0],            // Tiger Gorge
  hunters: [8.62, 12.82, 312],         // Hunters' Hill
  baka: [9.86, 4.78, 188],             // Baka's hill from the king's road to Kampilya
  gandhara: [19.25, 1.75, 215],        // the ridge of Takshashila
};
for (const [i, v] of (process.env.LANDV_AT || '').split(/[;\/]/).filter(Boolean).entries()) { if (!i) for (const k of Object.keys(VIEWS)) if (!process.env.LANDV_ONLY) delete VIEWS[k]; VIEWS['at_' + v.replace(/,/g, '_')] = v.split(',').map(Number); }
const only = (process.env.LANDV_ONLY || '').split(',').filter(Boolean), hours = (process.env.LANDV_HOURS || '7,12,18').split(',').map(Number), step = process.env.LANDV_STEP || '0', W = Number(process.env.LANDV_W || 1200);
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: W / 800 })).newPage(); page.setDefaultTimeout(400000);
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (/shader error|not compiled|land part/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&step=${step}&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 });
// (only the world: the mission card and the map lay over the horizon)
await page.evaluate(() => { window.__preview.three.renderer.domElement.classList.add('only-this'); }); await page.addStyleTag({ content: 'body *{visibility:hidden!important} canvas.only-this{visibility:visible!important}' });
for (const [name, [x, y, deg]] of Object.entries(VIEWS)) {
  if (only.length && !only.includes(name) && !name.startsWith('at_')) continue;
  const at = await page.evaluate(async ([kx, ky, d]) => {
    const P = window.__preview, W = P.game._game.world, L = W.land; P.placeKm(kx, ky, null, d); await L.ready({ x: kx, y: ky }); P.placeKm(kx, ky, null, d); P.face(d);
    const t0 = performance.now(); let still = 0; while (performance.now() - t0 < 60000 && still < 6) { await new Promise((q) => setTimeout(q, 250)); still = L.worker.busy() || (L.parts.on.farworld && L.parts.on.farworld.need) || [...L.terrain.chunks.values()].some((c) => c.trees && !c.treeList && !L.terrain.hasTile(c.x, c.y)) ? 0 : still + 1; }
    P.placeKm(kx, ky, null, d); P.face(d); const s0 = L.o.state.pos; return { over: +(s0.y - (W.heightAt(s0) ?? 0)).toFixed(2), wait: Math.round(performance.now() - t0) };
  }, [x, y, deg]);
  check(`${name}: he stands on the ground`, Math.abs(at.over) < 0.4, at);
  for (const h of hours) {
    const q = await page.evaluate(async ([hh, air]) => { const P = window.__preview; { const c = P.game.campaign && P.game.campaign(); if (c && c.setHour) c.setHour(hh); else P.game._game.setHour(hh); } if (air) P.game._game.c.looks.setAir(air, true); const d = P.drawn, t0 = performance.now(); while (P.drawn < d + 14 && performance.now() - t0 < 60000) await new Promise((k) => requestAnimationFrame(k)); const Q = P.quality(); return { draws: Q.calls, triangles: Q.triangles, js: Q.js, parts: P.game._game.world.land.parts.testApi() }; }, [h, process.env.LANDV_AIR || null]);
    fs.writeFileSync(path.join(OUT, `${name}_${String(h).padStart(2, '0')}.jpg`), await page.screenshot({ type: 'jpeg', quality: 88 }));
    console.log('VIEW', name, h, JSON.stringify(q));
  }
}
check('no page or shader errors', !errs.length, errs);
await b.close(); s.close(); console.log(bad ? `LANDVIEWS: ${bad} FAILED` : 'LANDVIEWS: ALL PASSED'); process.exit(bad ? 1 : 0);
