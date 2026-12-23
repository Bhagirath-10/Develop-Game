import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'housepics'); fs.mkdirSync(OUT, { recursive: true });
const PL = (process.env.PLACES || 'loc_royal_storehouse,loc_market_lane,loc_dice_hall,loc_smith_quarter,loc_palace_store,loc_royal_stables').split(','), Q = process.env.PIC_Q || 'phone';
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
for (const kind of ['after', 'before']) {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage(); page.setDefaultTimeout(400000); page.on('pageerror', (e) => { bad++; console.log('PAGE ERROR ' + e); }); page.on('console', (m) => { if (/land clear/.test(m.text())) { bad++; console.log('PAGE ERROR ' + m.text()); } });
  await page.addInitScript((old) => { const W = window.Worker, post = W.prototype.postMessage; W.prototype.postMessage = function (m, ...r) { if (m && m.type === 'houses') { const t0 = performance.now(); (window.__h ||= []).push({ sent: Math.round(t0), mb: +((m.part.P.byteLength + m.part.I.byteLength) / 1e6).toFixed(1) }); if (old) { setTimeout(() => this.onmessage({ data: { id: m.id, gone: new Uint8Array(m.part.P.length / 3).fill(2) } }), 0); return; } } return post.call(this, m, ...r); }; }, kind === 'before');
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=${Q}&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 });
  for (const id of PL) {
    const at = await page.evaluate((id) => { const s = window.__preview.game._game.world.land.spec, p = s.pois.find((q) => q.id === id), q = s.spots.find((q) => q[3] === id); return p ? [p.x, p.y, p.clear] : q ? [q[0], q[1], q[4]] : null; }, id); if (!at) { console.log('no place', id); continue; }
    const r = await page.evaluate(async ([x, y, rad]) => {
      const P = window.__preview, W = P.game._game.world; P.placeKm(x, y, null, 0); const t0 = performance.now(); while (performance.now() - t0 < 90000 && !(W.tileAt(x, y) && W.tileAt(x, y).cleared)) await new Promise((k) => setTimeout(k, 50)); const d0 = P.drawn; while (P.drawn < d0 + 12) await new Promise((k) => requestAnimationFrame(k)); await W.land.clearing; const d1 = P.drawn; while (P.drawn < d1 + 4) await new Promise((k) => requestAnimationFrame(k));
      const { scene, renderer } = P.three, cam = P.three.camera.clone(), V = cam.position.constructor, h = P.game._game.state.pos, g = W.heightAt(new V(h.x, 400, h.z)) ?? h.y, out = []; const hid = P.hero && P.hero.obj; if (hid) hid.visible = false;
      const shot = () => { cam.updateMatrixWorld(); renderer.setRenderTarget(null); renderer.render(scene, cam); out.push(renderer.domElement.toDataURL('image/jpeg', 0.85)); }; const R = rad + 14;
      cam.fov = 60; cam.updateProjectionMatrix(); cam.position.set(h.x, g + R * 1.5, h.z + R * 0.55); cam.lookAt(h.x, g, h.z); shot();
      for (const a of [0, 2.1, 4.2]) { cam.position.set(h.x - Math.sin(a) * rad * 0.7, g + 3.2, h.z + Math.cos(a) * rad * 0.7); cam.lookAt(h.x + Math.sin(a) * rad, g + 3, h.z - Math.cos(a) * rad); shot(); }
      if (hid) hid.visible = true; return { out, spans: P.perf.spans ? P.perf.spans.land_clear : null, h: window.__h, ms: Math.round(performance.now() - t0) };
    }, at);
    r.out.forEach((u, i) => fs.writeFileSync(path.join(OUT, `${id}_${i}_${kind}.jpg`), Buffer.from(u.split(',')[1], 'base64'))); delete r.out; console.log('INFO', kind, id, JSON.stringify(r));
  }
  await page.close();
}
console.log(bad ? 'FAILED' : 'PASSED'); await browser.close(); server.close(); process.exit(bad ? 1 : 0);
