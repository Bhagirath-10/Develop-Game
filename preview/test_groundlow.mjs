// The ground has no holes: from ten places in the town, at its gates and on the open ground kept for story places, the
// sky or the land's water is never seen where the camera looks at a built tile's ground.
//   node preview/test_ground.mjs          (after npm run build)     GROUND_Q=phone,low (tiers)   SITE_DIR: another page
// How: the sky and the land's water plane are taken out and each view (four ways round) is drawn on two plain colours;
// what changes is covered by nothing.  A pixel counts when its ray meets the ground (world.heightAt) within 150 m on a
// built tile.
// Then the lists: each ground piece has the triangles of its whole mesh, none left out and none folded to a point.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
let failed = 0; const check = (name, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
const TOWN = { market: [8.9975, 9.26], street: [9.0, 9.345], lane: [8.836, 9.33], gate: [8.9692, 9.846], outside_gate: [8.9692, 9.93], school: [8.68, 9.28], gate_fight: [8.4, 9.459] };
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// GROUND_ONLY=open_ground_25 (names, commas): only these places, the one before each visited first; GROUND_TIMES=5: each
// time on a fresh page.  Then a hole is followed up (doc 21 S6): where the look leaves the ground, what stands there, what
// came in during the last frames, which drawn thing makes the hole, a picture, and the same look after 60 and 300 frames.
const ONLY = (process.env.GROUND_ONLY || '').split(',').filter(Boolean), TIMES = Math.max(1, Number(process.env.GROUND_TIMES || 1)), OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'groundlow');
for (const Q0 of (process.env.GROUND_Q || 'phone,low').split(',')) for (let turn = 1; turn <= TIMES; turn++) {
  const Q = Q0 + (TIMES > 1 ? ` ${turn}` : '');
  const page = await (await browser.newContext({ viewport: { width: 640, height: 288 } })).newPage(); page.setDefaultTimeout(400000); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=${Q0}&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 });
  // the open grounds of the story places on built tiles, after the town's places: ten in all, or more
  const open = await page.evaluate(() => { const W = window.__preview.game._game.world, s = W.land && W.land.spec; if (!s) return []; const l = [...s.pois.filter((p) => p.clear > 0).map((p) => [p.x, p.y, p.clear]), ...s.spots.filter((q) => q[4] > 0).map((q) => [q[0], q[1], q[4]])]; return l.filter(([x, y]) => W.m.tiles.some((t) => t.x === Math.floor(x) && t.y === Math.floor(y))); });
  const places = [...Object.entries(TOWN), ...open.map((p, i) => [`open_ground_${i + 1}`, p])]; check(`${Q}: ten places or more, open grounds among them`, places.length >= 10 && open.length > 0, { places: places.length, open: open.length });
  if (ONLY.length) await page.evaluate(() => { const P = window.__preview, W = P.game._game.world, log = (window.__came = []); let seen = new Map(); (function f() { const now = new Map([...W.tiles.keys()].map((k) => ['tile ' + k, 1])); for (const [k, c] of W.land.terrain.chunks) if (c.mesh) now.set('land ' + k, c.mesh.uuid); for (const [k, v] of now) if (seen.get(k) !== v) log.push([P.drawn, k, 'in']); for (const k of seen.keys()) if (!now.has(k)) log.push([P.drawn, k, 'gone']); seen = now; requestAnimationFrame(f); })(); });
  for (const [i, [name, [x, y]]] of places.entries()) {
    const wanted = !ONLY.length || ONLY.includes(name); if (!wanted && !(places[i + 1] && ONLY.includes(places[i + 1][0]))) continue;
    await page.evaluate(([a, b]) => window.__preview.placeKm(a, b, null, 0), [x, y]);
    await page.waitForFunction(([a, b]) => { const P = window.__preview, W = P.game._game.world; const here = W.m.tiles.filter((t) => t.x === Math.floor(a) && t.y === Math.floor(b)); return here.every((t) => W.tiles.has(t.id)); }, [x, y], { polling: 300 }).catch(() => null);
    if (!wanted) { await page.evaluate(async () => { const P = window.__preview, d0 = P.drawn; while (P.drawn < d0 + 6) await new Promise((k) => requestAnimationFrame(k)); }); continue; }
    const look = (follow, wait = 6) => page.evaluate(async ([follow, wait]) => {
      const P = window.__preview, { scene, renderer } = P.three, W = P.game._game.world, d0 = P.drawn; while (P.drawn < d0 + wait) await new Promise((k) => requestAnimationFrame(k));
      const cam = P.three.camera.clone(), V = cam.position.constructor, w = renderer.domElement.width, h = renderer.domElement.height, gl = renderer.getContext();
      let Colour = null; scene.traverse((o) => { if (!Colour && o.color && o.color.isColor) Colour = o.color.constructor; });
      const hero = P.hero && P.hero.obj ? P.hero.obj.position : P.three.camera.position; cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(hero.x, W.heightAt(new V(hero.x, 400, hero.z)) + 6, hero.z);
      const out = []; scene.traverse((o) => { if ((o.name === 'sky' || o.name === 'land_water') && o.visible) out.push(o); });
      const px = [new Uint8Array(w * h * 4), new Uint8Array(w * h * 4)], ac = renderer.autoClear, rt = renderer.getRenderTarget(), col = renderer.getClearColor(new Colour()), al = renderer.getClearAlpha();
      const res = { looked: 0, holes: 0, first: null, skyAndWater: out.map((o) => o.name) }; if (follow) Object.assign(res, { frame: P.drawn, camera: cam.position.toArray().map((v) => +v.toFixed(2)), follow: [], came: window.__came.filter((c) => c[0] > P.drawn - 30) });
      // one hole: each drawn thing hidden in turn, looked at through 3 x 3 pixels: without its maker the hole is gone
      const tell = (x, y, v, at, km, deg) => {
        const one = new Uint8Array(4), hole = () => { const c = [0x000000, 0xffffff].map((c) => { renderer.setClearColor(c, 1); renderer.render(scene, cam); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); return one[0]; }); return Math.abs(c[0] - c[1]) >= 60; };
        const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }, nameOf = (o) => { let n = o.name || o.type; for (let p = o.parent; p; p = p.parent) if (p.name) n = p.name + '/' + n; return n.slice(-90) + ' | ' + ((o.material && (o.material.name || o.material.type)) || ''); };
        const drawn = [], ground = []; scene.traverse((o) => {
          if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; if (shown(o)) drawn.push(o);
          if (!(o.name === 'land_far' || o.name === 'land_chunk' || o.userData.isGround || /ground_layers/.test(nameOf(o)))) return;
          let b = null; if (!o.isBatchedMesh) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); }
          if (!b || (b.min.x <= at.x && b.max.x >= at.x && b.min.z <= at.z && b.max.z >= at.z)) ground.push([nameOf(o), shown(o)]);
        });
        const pr = renderer.getPixelRatio(); renderer.setScissorTest(true); renderer.setScissor((x - 1) / pr, (y - 1) / pr, 3 / pr, 3 / pr);
        const again = hole(), makers = []; if (again) for (const o of drawn) { o.visible = false; if (!hole()) makers.push(nameOf(o)); o.visible = true; } renderer.setScissorTest(false);
        return { pixel: [x, y], deg, dir: v.toArray().map((q) => +q.toFixed(4)), leaves: at.toArray().map((q) => +q.toFixed(2)), km: [+km.x.toFixed(4), +km.y.toFixed(4)], again, made_by: makers, ground: ground.slice(0, 14) };
      };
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
              const km = W.toWorldKm(at); if (W.tileAt(km.x, km.y)) { if (follow && res.follow.length < 3) res.follow.push(tell(x, y, v, at, km, deg)); res.holes++; res.first ||= { deg, m: Math.round(t), km: [+km.x.toFixed(3), +km.y.toFixed(3)] }; } break;
            }
          }
        }
      } finally { for (const o of out) o.visible = true; renderer.setClearColor(col, al); renderer.autoClear = ac; renderer.setRenderTarget(rt); }
      if (follow && res.holes) {
        const a = res.first.deg * Math.PI / 180; for (const o of out) o.visible = false; renderer.setRenderTarget(null); renderer.setClearColor(0xff00ff, 1); cam.lookAt(cam.position.x + Math.sin(a) * 10, cam.position.y - 2, cam.position.z - Math.cos(a) * 10); cam.updateMatrixWorld();
        renderer.render(scene, cam); res.picture = renderer.domElement.toDataURL('image/png'); for (const o of out) o.visible = true; renderer.setClearColor(col, al); renderer.setRenderTarget(rt);
      }
      return res;
    }, [follow, wait]);
    const r = await look(!!ONLY.length), keep = (q, tag) => { if (!q.picture) return; fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, `${Q0}_${turn}_${name}_${tag}.png`), Buffer.from(q.picture.split(',')[1], 'base64')); delete q.picture; };
    if (ONLY.length) { keep(r, 'first'); console.log('LOOK ' + Q + ' ' + name + ' ' + JSON.stringify(r)); if (r.holes) for (const [w, at] of [[60, 60], [240, 300]]) { const q = await look(true, w); keep(q, 'plus' + at); console.log(`LOOK ${Q} ${name} after ${at} frames ` + JSON.stringify(q)); } }
    delete r.follow; delete r.came;
    check(`${Q}: ${name}: no sky and no water through the ground`, r.looked > 1000 && r.holes === 0, r);
  }
  if (turn === TIMES) try {      // the ground over the built tiles' edges, looked at from 25 m inside
    const list = await page.evaluate(() => { const T = window.__preview.game._game.world.m.tiles, has = (x, y) => T.some((t) => t.x === x && t.y === y), out = []; for (const t of T) for (const [dx, dy, deg] of [[-1, 0, 270], [1, 0, 90], [0, 1, 0], [0, -1, 180]]) if (!has(t.x + dx, t.y + dy)) out.push([t.id, t.x + 0.5 + dx * 0.475, t.y + 0.5 + dy * 0.475, deg]); return out; });
    const some = list.filter((l) => /t_07_09|t_08_09/.test(l[0])).concat(list).slice(0, 6); console.log('EDGES ' + JSON.stringify(list.length) + ' ' + JSON.stringify(some)); fs.mkdirSync(OUT, { recursive: true });
    for (const [id, x, y, deg] of some) {
      await page.evaluate(async ([a, b, d]) => { const P = window.__preview, g = P.game._game; P.placeKm(a, b, null, d); await P.land.ready(a, b); g.setHour(12); const d0 = P.drawn; while (P.drawn < d0 + 40) await new Promise((k) => requestAnimationFrame(k)); const s = g.state; s.camYaw = s.yaw = Math.PI - d * Math.PI / 180; s.camPitch = -0.2; const d1 = P.drawn; while (P.drawn < d1 + 8) await new Promise((k) => requestAnimationFrame(k)); }, [x, y, deg]);
      const c = await page.evaluate((id) => { const W = window.__preview.game._game.world, e = W.tiles.get(id); return e ? Object.keys(e).filter((k) => /edge|colour/i.test(k)) : null; }, id); await page.screenshot({ path: path.join(OUT, `edge_${Q0}_${id}_${deg}.png`), timeout: 300000 }); console.log('EDGE ' + id + ' ' + deg + ' ' + JSON.stringify(c));
    }
  } catch (e) { console.log('EDGE part: ' + e); }
  const lists = await page.evaluate(() => { const res = []; window.__preview.three.scene.traverse((o) => { if (!o.isMesh || !o.userData.isGround || !o.userData.chunked) return; const c = o.parent.children.find((x) => x.isBatchedMesh && x.name === o.name + '_piece'); let t = o; while (t && !/^t_\d/.test(t.name)) t = t.parent;
    const set = (ix) => { const m = new Set(); let points = 0; for (let i = 0; i < ix.length; i += 3) { const a = [ix[i], ix[i + 1], ix[i + 2]].sort((p, q) => p - q); if (a[0] === a[1] || a[1] === a[2]) points++; else m.add(a.join()); } return [m, points]; };
    const [A] = set(o.geometry.index.array), [B, points] = c ? set(c.geometry.index.array) : [new Set(), 0]; res.push({ tile: t && t.name, triangles: A.size, missing: [...A].filter((k) => !B.has(k)).length, folded: points }); }); return res; });
  check(`${Q}: every ground piece has its triangles`, lists.length > 0 && lists.every((l) => !l.missing && !l.folded), lists.filter((l) => l.missing || l.folded).slice(0, 4).concat({ tiles: lists.length }));
  check(`${Q}: no error in the page`, !errs.length, errs.slice(0, 3));
  await page.close();
}
console.log(failed ? `GROUND: ${failed} FAILED` : 'GROUND: ALL PASSED'); await browser.close(); server.close(); process.exit(failed ? 1 : 0);
