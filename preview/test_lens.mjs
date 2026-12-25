// Automatic check of who is drawn (src/render/crowd.js), on the phone tier and the desktop: a walker right before the lens
// is not drawn and comes back when he has gone by, not so in a staged shot; and where a mission's animal stands in a
// person's place, that person's own body stays hidden.
//   node preview/test_lens.mjs            (after: npm run build)
// Writes preview/out/lens/report.json and the pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'lens'); fs.mkdirSync(OUT, { recursive: true });
const report = { checks: [] }; let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(detail ?? null).slice(0, 400)}`); };
const server = await serve(0);
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, q, viewport] of [['phone', 'phone', { width: 760, height: 340 }], ['desktop', 'low', { width: 760, height: 430 }]]) {
  const page = await browser.newPage({ viewport }); page.setDefaultTimeout(300000);
  const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=${q}&title=0&events=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length));
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check(`[${name}] page loaded`, loadErr.length === 0, loadErr); if (loadErr.length) { await page.close(); continue; }
  await E(() => { window.__fr = async (k) => { const f = window.__preview.frames; while (window.__preview.frames < f + k) await new Promise((r) => setTimeout(r, 30)); }; });
  await E(() => window.__fr(6));
  // a walker 60 cm before the camera for as long as it takes to draw two frames, then back where he was
  const lens = (staged) => E(async (staged) => {
    const g = window.__preview.game._game; const w = g.c.walkers().find((n) => n.rig && !n.gone); const cam = g.c.camera; const home = w.obj.position.clone();
    if (staged) g.cine = g.cine || { conv: null, shot: null, test: true };
    let seen = null; const end = window.__preview.frames + 3;
    while (window.__preview.frames < end) {
      const d = cam.getWorldDirection(cam.position.clone()); const p = cam.position.clone(); p.x += d.x * 0.6; p.z += d.z * 0.6; w.obj.parent.worldToLocal(p);
      w.obj.position.set(p.x, p.y - 1.5, p.z);      // (on a step, or the camera low by a wall: his chest at the lens)
      await new Promise((r) => setTimeout(r, 0)); seen = w.rig.root.visible; if (seen === false) break;
    }
    if (staged && g.cine && g.cine.test) g.cine = null;
    w.obj.position.copy(home); await window.__fr(3);
    return { at_lens: seen, lens_y: Math.round((cam.position.y - g.c.state.pos.y) * 100) / 100, crowd_staged: window.__preview.ui.mode(), lens_after: !!w.rig.lens };
  }, staged);
  const a = await lens(false);
  check(`[${name}] a walker right before the lens is not drawn, and is himself again when he has gone by`, a.at_lens === false && !a.lens_after, a);
  // one at the hero's back, in the line from the camera to him: not drawn; a foe and a fallen one are; beside the line he is
  const line = await E(async () => {      // (a tall one: over the head of a short one the camera looks at the hero, she covers his shins only; which walker comes first depends on the page's people)
    const g = window.__preview.game._game, ctl = g.c.heroControls, cam = g.c.camera, all = g.c.walkers().filter((n) => n.rig && !n.gone), tall = (n) => n.rig.height || 1.8, w = all.reduce((a, b) => (tall(b) > tall(a) ? b : a)), home = w.obj.position.clone(), out = {}, isFoe = ctl.melee.isFoe;
    const at = async (t, side) => { let seen = null; const end = window.__preview.frames + 4; while (window.__preview.frames < end) {
      const h = g.c.state.pos, dx = h.x - cam.position.x, dz = h.z - cam.position.z, l = Math.hypot(dx, dz), p = cam.position.clone(); p.x += dx * t - dz / l * side; p.z += dz * t + dx / l * side; p.y = h.y; w.obj.parent.worldToLocal(p); w.obj.position.copy(p); await new Promise((r) => setTimeout(r, 0)); seen = w.rig.root.visible; } return seen; };
    const C0 = window.__preview.three.crowd; out.first = [all[0].id || all[0].cid || null, tall(all[0]), !!all[0].down]; out.who = [w.id || w.cid || null, tall(w), !!w.down]; out.on = { between: C0.between, staged: C0.staged, eyes: C0.eyes };
    out.m = Math.hypot(g.c.state.pos.x - cam.position.x, g.c.state.pos.z - cam.position.z).toFixed(1);
    out.behind = await at(0.5, 0.3); out.beside = await at(0.5, 1.3); out.before = await at(1.4, 0);
    // a step beside the line: he stands there, but not while the hero aims a bow (crowd.aims, main.js says it every frame)
    const C = window.__preview.three.crowd; out.step = await at(0.5, 0.95); Object.defineProperty(C, 'aims', { get: () => true, set() {}, configurable: true, enumerable: true });
    out.aimed = await at(0.5, 0.95); out.aimedFar = await at(0.5, 1.6); delete C.aims; C.aims = false;
    ctl.melee.isFoe = (a) => a.ref === w || isFoe.call(ctl.melee, a); out.foe = await at(0.5, 0.3); ctl.melee.isFoe = isFoe;
    const was = w.down; w.down = true; out.fallen = await at(0.5, 0.3); w.down = was; w.obj.position.copy(home); await window.__fr(3); return out;
  });
  check(`[${name}] one at the hero's back does not stand before him in the picture; a foe or a fallen man is always drawn`, line.behind === false && line.beside && line.before && line.foe && line.fallen, line);
  check(`[${name}] while he aims a bow a spectator's back a step beside the line is not before him either; two steps off he is drawn`, line.step && line.aimed === false && line.aimedFar, line);
  // a mission's cow: the cow, not the person whose place she takes
  const c = await E(async () => {
    const g = window.__preview.game._game; const id = g.spawnNpc({ npcId: 'cow', model: 'cow', localId: 'cow_1', entityId: 'lens_cow' }); const n = g.npcs.get(id);
    const end = Date.now() + 90000; while (!(n.animalObj && n.animalObj.visible && n.animalObj.children.length) && Date.now() < end) await new Promise((r) => setTimeout(r, 200));
    const cam = g.c.camera; const d = cam.getWorldDirection(cam.position.clone()); const p = cam.position.clone().addScaledVector(d, 8); n.obj.parent.worldToLocal(p); n.obj.position.x = p.x; n.obj.position.z = p.z;
    await window.__fr(4); const m = []; n.animalObj.updateMatrixWorld(true); const v = p.clone(); let shown = 0;
    n.animalObj.traverse((o) => { if (o.isMesh) { o.getWorldPosition(v); m.push([o.name, o.visible, o.scale.x, v.distanceTo(cam.position).toFixed(1)]); if (o.visible) shown++; } });
    return { shown, meshes: m.slice(0, 4), h: n.height, keys: Object.keys(n.animal || {}), animal: !!n.animalObj, person_drawn: !!(n.rig && n.rig.root.visible && n.rig.root.parent) };
  });
  await page.screenshot({ path: path.join(OUT, `${name}_cow.png`), timeout: 300000 });
  check(`[${name}] a mission's cow is a cow, with no person standing in her`, c.shown > 0 && !c.person_drawn, c);
  // every animal of the world and of this mission in ONE of its versions (both were drawn, one inside the other)
  const two = await E(() => {
    const out = { beasts: 0, both: [], simple: 0 };
    window.__preview.game._game.c.scene.traverse((o) => {
      if (!o.isSkinnedMesh || !/_LOD0/.test(o.name)) return; out.beasts++;
      const kin = []; (o.parent || o).traverse((k) => { if (k.isSkinnedMesh) kin.push(k); }); const f = kin.some((k) => /_LOD0/.test(k.name) && k.visible), l = kin.some((k) => /_LOD1/.test(k.name) && k.visible);
      if (f && l) out.both.push(o.name); if (l && !f) out.simple++;
    });
    return out;
  });
  check(`[${name}] no animal is drawn in both its fine and its simple version`, two.beasts > 0 && !two.both.length, two);
  // a herd's cow: fine beside the player, simple a street away, and fine again
  const herd = await E(async () => {
    const g = window.__preview.game._game, A = g.world.animals, cam = g.c.camera; if (!(await A.need('cow'))) return null;
    const a = A.take('cow'); a.base = { x: 0, y: 0, z: 0, rot: 0 }; a.pace = null; A.group.add(a.o); const out = [];
    const d = cam.getWorldDirection(cam.position.clone());
    for (const m of [5, 40, 5]) {
      a.o.position.copy(cam.position).addScaledVector(d, m); for (let i = 0; i < 5; i++) { const was = A.live; A.live = new Map([['test', a]]); A.tick(0.02, null); A.live = was; }
      const n = { fine: 0, simple: 0 }; a.o.traverse((o) => { if (o.isMesh && o.visible) n[/_LOD1/.test(o.name) ? 'simple' : 'fine']++; }); out.push(n);
    }
    A.group.remove(a.o); return out;
  });
  check(`[${name}] a herd's cow is fine near by and simple a street away, never both`, !!herd && herd.every((n, i) => (i === 1 ? n.simple > 0 && !n.fine : n.fine > 0 && !n.simple)), herd);
  check(`[${name}] no page errors`, errs.length === 0, errs);
  await page.close();
}
await browser.close(); server.close();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(failed ? 'FAILED' : 'PASSED'); process.exit(failed ? 1 : 0);
