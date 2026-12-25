// A horse, an ox and an elephant close by: before the look | now, by day and by night
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'zzcoat'); fs.mkdirSync(OUT, { recursive: true });
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let failed = 0;
const page = await (await browser.newContext({ viewport: { width: 800, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })).newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => { failed++; console.log('PAGE ERROR ' + String(e).slice(0, 300)); });
await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=0&dynres=0&title=0&events=0&encounters=0`); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length)); await sleep(15000);

// the horse is whistled for; an ox and an elephant out of the game's own store are set down before the hero (a page thrown away after)
console.log(JSON.stringify(await page.evaluate(async () => { const P = window.__preview, G = P.game._game, h = P.hero._h, W = h.world, A = W.animals, out = { hero: !!(h && h.mount) };
  window.__zoo = {}; const s = h && h.state ? h.state.pos : G.heroF0();
  if (h && h.mount) { h.mount.whistle(); for (let k = 0; k < 1200 && !(h.mount.horse && h.mount.horse.state === 'waiting'); k++) await new Promise((r) => setTimeout(r, 50)); if (h.mount.horse) { window.__zoo.horse = h.mount.horse.H.o; out.horse = h.mount.horse.state; } }
  for (const [id, x] of [['bullock', 5], ['elephant', 11]]) { const m = await A.need(id); if (!m) { out[id] = 'none'; continue; } const o = m.g.scene; o.position.set(s.x + x, s.y, s.z + 4); G.c.scene.add(o); o.updateMatrixWorld(true); window.__zoo[id] = o; }
  return { ...out, zoo: Object.keys(window.__zoo) }; })));
for (const hour of [9, 23]) { await page.evaluate((h) => { const P = window.__preview, G = P.game._game, c = P.game.campaign && P.game.campaign(); if (G.campaign && c && c.setHour) c.setHour(h); else G.setHour(h); }, hour); await sleep(6000);
  const L = await page.evaluate(() => { const P = window.__preview, G = P.game._game, r = P.three.renderer, S = G.c.scene, V = G.heroF0().constructor, look = window.__people_look, out = [], list = [];
    for (const [k, o] of Object.entries(window.__zoo)) { o.updateWorldMatrix(true, true); const c = new V().setFromMatrixPosition(o.matrixWorld), z = new V(); o.getWorldDirection(z); const big = k === 'elephant' ? 2.2 : 1, kinds = new Set(); o.traverse((q) => { if (q.isMesh) for (const m of [q.material].flat()) kinds.add((m.defines && m.defines.PEOPLE_LOOK) || 0); });
      for (const [n, az, d, up, at] of [['side', 1.35, 2.5, 1.3, 0], ['neck', 0.7, 1.5, 1.7, 0.7]]) { const cam = G.camera.clone(), a = Math.atan2(z.x, z.z), t = c.clone().addScaledVector(z, at * big); cam.clearViewOffset(); cam.fov = 48; cam.position.set(t.x + Math.sin(a + az) * d * big, c.y + up * big, t.z + Math.cos(a + az) * d * big); cam.updateProjectionMatrix(); cam.lookAt(t.x, c.y + (at ? 1.45 : 1.05) * big, t.z); cam.updateMatrixWorld();
        for (const [w, x] of [['before', 0], ['now', 1]]) { look.x = x; r.render(S, cam); out.push([`${k}_${n}_${w}`, r.domElement.toDataURL('image/jpeg', 0.93)]); } look.x = 1; }
      list.push([k, 'kinds of the look on it: ' + [...kinds].join(',')]); }
    return { out, list, night: look.w, hour: G.hour }; });
  for (const [k, u] of L.out) fs.writeFileSync(path.join(OUT, `h${hour}_${k}.jpg`), Buffer.from(u.split(',')[1], 'base64')); console.log('==', hour, JSON.stringify(L.list), 'night', L.night, 'hour', L.hour); if (L.list.length < 3) { failed++; console.log('FAIL an animal is missing'); } }
await browser.close(); server.close?.(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
