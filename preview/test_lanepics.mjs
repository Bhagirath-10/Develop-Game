// scratch: the main street and two mouths, before and after
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'lanepics'); fs.mkdirSync(OUT, { recursive: true });
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
// name, where he stands (km), camera: metres east, north, up from him, and what it looks at (east, north, up)
const SHOTS = [['mouth_street', 9.004, 9.305, [-9, -4, 3.2], [16, 1, 0.5]], ['mouth_above', 9.004, 9.305, [2, -20, 22], [6, 1, 0]], ['mouth_driver', 9.004, 9.305, [-2, 14, 3], [9, 0, 0.8]], ['main_south', 9.0, 9.345, [0, 0, 3.4], [0, -60, 1]], ['main_north', 9.0, 9.255, [0, 0, 3.4], [0, 60, 1]], ['main_above', 9.0, 9.30, [0, -70, 45], [0, 5, 0]], ['well_new', 9.0, 9.215, [-7, -6, 3], [9, 4, 0.8]], ['mouth_west', 8.996, 9.305, [8, -8, 4], [-16, 0, 0.5]]];
for (const kind of ['after', 'before']) {
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage(); page.setDefaultTimeout(400000); page.on('pageerror', (e) => { bad++; console.log('PAGE ERROR ' + e); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=${process.env.PIC_Q || 'phone'}&encounters=0&dynres=0${kind === 'before' ? '&lanes_old=1' : ''}`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 });
  for (const [name, x, y, c, t] of SHOTS) {
    const r = await page.evaluate(async ([x, y, c, t]) => {
      const P = window.__preview, W = P.game._game.world, C = P.game._game.city; P.placeKm(x, y, null, 0); const t0 = performance.now(); while (performance.now() - t0 < 90000 && !(W.tileAt(x, y) && W.tileAt(x, y).cleared)) await new Promise((k) => setTimeout(k, 50));
      const d0 = P.drawn; while (P.drawn < d0 + 25) await new Promise((k) => requestAnimationFrame(k)); W.nearAt = null; const d1 = P.drawn; while (P.drawn < d1 + 8) await new Promise((k) => requestAnimationFrame(k));
      const { scene, renderer } = P.three, cam = P.three.camera.clone(), V = cam.position.constructor, k0 = W.toLocal ? W.toLocal(x, y) : null, h = k0 || P.game._game.state.pos, g = W.heightAt(new V(h.x, 400, h.z), false) ?? P.game._game.state.pos.y, hid = P.hero && P.hero.obj; if (hid) hid.visible = false;
      cam.fov = 60; cam.updateProjectionMatrix(); cam.position.set(h.x + c[0], g + c[2], h.z - c[1]); cam.lookAt(h.x + t[0], g + t[2], h.z - t[1]); cam.updateMatrixWorld(); renderer.setRenderTarget(null); renderer.render(scene, cam); const u = renderer.domElement.toDataURL('image/jpeg', 0.88); if (hid) hid.visible = true;
      // whoever of the market sits or stands in a wall or hangs over nothing
      const M = C && C.testApi().market, e = W.tileAt(9.004, 9.3); return { u, props: W.props.shown, market: M && M.people ? M.people().length : null, off: e.place.life.filter((q) => q.zone === 'market_street' || q.zone === 'well_square').map((q) => { const o = e.group.position, v = new V(o.x + q.pos[0], 400, o.z - q.pos[1]), a = W.heightAt(v, false), b = W.heightAt(v, true); return [q.id, q.pos, +(q.z + o.y - a).toFixed(2), +(b - a).toFixed(2)]; }).filter((q) => Math.abs(q[2]) > 0.12 || q[3] > 0.3) };
    }, [x, y, c, t]); fs.writeFileSync(path.join(OUT, `${name}_${kind}.jpg`), Buffer.from(r.u.split(',')[1], 'base64')); delete r.u; console.log('INFO', kind, name, JSON.stringify(r));
  }
  await page.close();
}
console.log(bad ? 'FAILED' : 'PASSED'); await browser.close(); server.close(); process.exit(bad ? 1 : 0);
