// The ground has no holes: from ten places in the town, at its gates and on the open ground kept for story places, the
// sky or the land's water is never seen where the camera looks at a built tile's ground.
//   node preview/test_ground.mjs          (after npm run build)     GROUND_Q=phone,low (tiers)   SITE_DIR: another page
// How: the sky and the land's water plane are taken out and each view (four ways round) is drawn on two plain colours;
// what changes is covered by nothing.  A pixel counts when its ray meets the ground (world.heightAt) within 150 m on a
// built tile.
// Then the lists: each ground piece has the triangles of its whole mesh, none left out and none folded to a point.
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
let failed = 0; const check = (name, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
const TOWN = { market: [8.9975, 9.26], street: [9.0, 9.345], lane: [8.836, 9.33], gate: [8.9692, 9.846], outside_gate: [8.9692, 9.93], school: [8.68, 9.28], gate_fight: [8.4, 9.459] };
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const Q of (process.env.GROUND_Q || 'phone,low').split(',')) {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 288 } })).newPage(); page.setDefaultTimeout(400000); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=${Q}&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 });
  // the open grounds of the story places on built tiles, after the town's places: ten in all, or more
  const open = await page.evaluate(() => { const W = window.__preview.game._game.world, s = W.land && W.land.spec; if (!s) return []; const l = [...s.pois.filter((p) => p.clear > 0).map((p) => [p.x, p.y, p.clear]), ...s.spots.filter((q) => q[4] > 0).map((q) => [q[0], q[1], q[4]])]; return l.filter(([x, y]) => W.m.tiles.some((t) => t.x === Math.floor(x) && t.y === Math.floor(y))); });
  const places = [...Object.entries(TOWN), ...open.map((p, i) => [`open_ground_${i + 1}`, p])]; check(`${Q}: ten places or more, open grounds among them`, places.length >= 10 && open.length > 0, { places: places.length, open: open.length });
  for (const [name, [x, y]] of places) {
    await page.evaluate(([a, b]) => window.__preview.placeKm(a, b, null, 0), [x, y]);
    await page.waitForFunction(([a, b]) => { const P = window.__preview, W = P.game._game.world; const here = W.m.tiles.filter((t) => t.x === Math.floor(a) && t.y === Math.floor(b)); return here.every((t) => W.tiles.has(t.id)); }, [x, y], { polling: 300 }).catch(() => null);
    const r = await page.evaluate(async () => {
      const P = window.__preview, { scene, renderer } = P.three, W = P.game._game.world, d0 = P.drawn; while (P.drawn < d0 + 6) await new Promise((k) => requestAnimationFrame(k));
      const cam = P.three.camera.clone(), V = cam.position.constructor, w = renderer.domElement.width, h = renderer.domElement.height, gl = renderer.getContext();
      let Colour = null; scene.traverse((o) => { if (!Colour && o.color && o.color.isColor) Colour = o.color.constructor; });
      const hero = P.hero && P.hero.obj ? P.hero.obj.position : P.three.camera.position; cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(hero.x, W.heightAt(new V(hero.x, 400, hero.z)) + 6, hero.z);
      const out = []; scene.traverse((o) => { if ((o.name === 'sky' || o.name === 'land_water') && o.visible) out.push(o); });
      const px = [new Uint8Array(w * h * 4), new Uint8Array(w * h * 4)], ac = renderer.autoClear, rt = renderer.getRenderTarget(), col = renderer.getClearColor(new Colour()), al = renderer.getClearAlpha();
      const res = { looked: 0, holes: 0, first: null, skyAndWater: out.map((o) => o.name) };
      for (const o of out) o.visible = false; renderer.autoClear = true; renderer.setRenderTarget(null);
      try {
        for (const deg of [0, 90, 180, 270]) {
          cam.lookAt(cam.position.x + Math.sin(deg * Math.PI / 180) * 10, cam.position.y - 2, cam.position.z - Math.cos(deg * Math.PI / 180) * 10); cam.updateMatrixWorld();
          [0x000000, 0xffffff].forEach((c, k) => { renderer.setClearColor(c, 1); renderer.render(scene, cam); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px[k]); });
          for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
            const v = new V((x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1, 0.5).unproject(cam).sub(cam.position).normalize(); if (v.y > -0.03) continue; res.looked++;
            const q = (y * w + x) * 4; if (Math.abs(px[0][q] - px[1][q]) < 60) continue;
            for (let t = 2; t < 150; t += 1.5) {
              const at = cam.position.clone().addScaledVector(v, t), g = W.heightAt(new V(at.x, 400, at.z)); if (g === null || at.y > g) continue;
              const km = W.toWorldKm(at); if (W.tileAt(km.x, km.y)) { res.holes++; res.first ||= { deg, m: Math.round(t), km: [+km.x.toFixed(3), +km.y.toFixed(3)] }; } break;
            }
          }
        }
      } finally { for (const o of out) o.visible = true; renderer.setClearColor(col, al); renderer.autoClear = ac; renderer.setRenderTarget(rt); }
      return res;
    });
    check(`${Q}: ${name}: no sky and no water through the ground`, r.looked > 1000 && r.holes === 0, r);
  }
  const lists = await page.evaluate(() => { const res = []; window.__preview.three.scene.traverse((o) => { if (!o.isMesh || !o.userData.isGround || !o.userData.chunked) return; const c = o.parent.children.find((x) => x.isBatchedMesh && x.name === o.name + '_piece'); let t = o; while (t && !/^t_\d/.test(t.name)) t = t.parent;
    const set = (ix) => { const m = new Set(); let points = 0; for (let i = 0; i < ix.length; i += 3) { const a = [ix[i], ix[i + 1], ix[i + 2]].sort((p, q) => p - q); if (a[0] === a[1] || a[1] === a[2]) points++; else m.add(a.join()); } return [m, points]; };
    const [A] = set(o.geometry.index.array), [B, points] = c ? set(c.geometry.index.array) : [new Set(), 0]; res.push({ tile: t && t.name, triangles: A.size, missing: [...A].filter((k) => !B.has(k)).length, folded: points }); }); return res; });
  check(`${Q}: every ground piece has its triangles`, lists.length > 0 && lists.every((l) => !l.missing && !l.folded), lists.filter((l) => l.missing || l.folded).slice(0, 4).concat({ tiles: lists.length }));
  check(`${Q}: no error in the page`, !errs.length, errs.slice(0, 3));
  await page.close();
}
console.log(failed ? `GROUND: ${failed} FAILED` : 'GROUND: ALL PASSED'); await browser.close(); server.close(); process.exit(failed ? 1 : 0);
