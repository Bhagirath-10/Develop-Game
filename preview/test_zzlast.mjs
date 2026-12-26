// The hero's shield (face, inner side, on his back; noon, evening, night), a fight with both sides (from the hero, and 25 m away; day, evening, night) and Virata's men: dyes as before (0.12) | now
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'zzlast'); fs.mkdirSync(OUT, { recursive: true });
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let failed = 0;
const open = async (q) => { const page = await (await browser.newContext({ viewport: { width: 800, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1.5 })).newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => { failed++; console.log('PAGE ERROR ' + String(e).slice(0, 300)); }); await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=0&dynres=0&title=0&events=0&encounters=0${q}`); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length)); return page; };
const hour = (page, h) => page.evaluate((h) => { const P = window.__preview, G = P.game._game; const c = P.game.campaign && P.game.campaign(); if (G.campaign && c && c.setHour) c.setHour(h); else G.setHour(h); if (G.sys) G.sys.stopClock = true; return G.hour; }, h);
const save = (name, L) => { for (const [k, u] of L) fs.writeFileSync(path.join(OUT, `${name}_${k}.jpg`), Buffer.from(u.split(',')[1], 'base64')); };
// 1 the shield
let page = await open(''); await sleep(6000);
for (const h of [12, 18, 22]) { console.log('hour set', await hour(page, h)); await sleep(4000);
  const L = await page.evaluate(async () => { const P = window.__preview, G = P.game._game, h = (P.game.controls && P.game.controls._hero) || G.ctl || null, find = () => { let m = null; G.c.scene.traverse((o) => { if (o.name === 'weapon_shield' && !m) { let v = true; for (let q = o; q; q = q.parent) v = v && q.visible; if (v) m = o; } }); return m; };
    const r = P.three.renderer, S = G.c.scene, V = G.heroF0().constructor, out = [], m = find(); if (!m) return { out, no: true };
    const shot = (k, sign, d, fov) => { m.updateWorldMatrix(true, false); const c = new V().setFromMatrixPosition(m.matrixWorld), z = new V(m.matrixWorld.elements[8], m.matrixWorld.elements[9], m.matrixWorld.elements[10]).normalize().multiplyScalar(sign), cam = G.camera.clone(); cam.clearViewOffset(); cam.fov = fov; cam.position.copy(c).addScaledVector(z, d); cam.position.y += 0.25; cam.updateProjectionMatrix(); cam.lookAt(c); cam.updateMatrixWorld(); r.render(S, cam); out.push([k, r.domElement.toDataURL('image/jpeg', 0.93)]); };
    shot('back_4m', 1, 3.6, 36); shot('back_1m', 1, 1.3, 36);
    // the same mesh turned round in front of the camera shows its inner side
    { const q = m.rotation.y; m.rotation.y += Math.PI; m.position.z -= 0.35; shot('inner', -1, 1.3, 36); m.rotation.y = q; m.position.z += 0.35; m.updateWorldMatrix(true, false); }
    return { out, tris: m.geometry.attributes.position.count / 3, programs: r.info.programs.length, night: window.__people_look.w }; });
  console.log('shield', h, JSON.stringify({ ...L, out: L.out.length })); if (L.no) { failed++; console.log('FAIL no shield seen'); } save(`shield_h${h}`, L.out); }
await page.close();
// 2 a fight with both sides, 3 Virata's men
for (const [m, stage, at, ch, only] of [['ch14_the_first_morning_p', 'clash', 'loc_vajra_slot_p', 14, ''], ['ch12_deed_herds_of_matsya', 'muster', 'loc_virata_palace', 12, 'virata']]) {
  page = await open(`&mission=${m}&ahead=0`); await sleep(4000);
  await page.evaluate(async ([m, stage, at, ch]) => { const W = window.__preview, G = W.game._game; G.progress.chapter = ch; W.game.teleport(at, 1); if (G.world.land) await G.world.land.ready(G.f0ToKm(G.heroF0()), 30000).catch(() => {}); G.triggers.accept(m); G.step(0.05); W.game.teleport(at, 1); await new Promise((r) => setTimeout(r, 3000)); W.game.card.enterStage(stage); }, [m, stage, at, ch]);
  await page.evaluate(() => { const g = window.__preview.game._game; setInterval(() => { g.sys.heroHp = 100; }, 50); });          // (he fell, and the picture was grey)
  await sleep(45000);
  for (const h of [11, 18, 22]) { await hour(page, h); await sleep(5000);
    const L = await page.evaluate((only) => { const P = window.__preview, G = P.game._game, r = P.three.renderer, S = G.c.scene, V = G.heroF0().constructor, T = window.__people_tune[0], now = T.w, out = [], hero = G.face('hero').clone();
      const men = [...G.npcs.entries()].filter(([k, n]) => n.rig && !n.gone && n.rig.root.visible).map(([k, n]) => { const f = G.face(n).clone(); return { k, f, d: f.distanceTo(hero), team: n.team || n.side || (n.foe ? 'foe' : ''), body: n.rig.bodyId }; }).sort((a, b) => a.d - b.d);
      const two = (name, cam) => { for (const [w, x] of [['before', 0.12], ['now', now]]) { T.w = x; r.render(S, cam); out.push([`${name}_${w}`, r.domElement.toDataURL('image/jpeg', 0.92)]); } T.w = now; };
      two('game', G.camera);
      const to = (men.find((x) => only ? x.k.includes(only) : x.d > 1) || { f: hero.clone() }).f;
      const dir = to.clone().sub(hero); dir.y = 0; if (dir.length() < 0.5) dir.set(0, 0, 1); dir.normalize(); const sideways = new V(dir.z, 0, -dir.x);
      for (const [n, d, fov] of [['at_4m', 4, 50], ['at_25m', 25, 22]]) { const mid = d > 10 ? hero.clone().add(to).multiplyScalar(0.5) : to.clone(), cam = G.camera.clone(); cam.clearViewOffset(); cam.fov = fov; cam.position.copy(mid).addScaledVector(only ? dir.clone().negate() : sideways, d); cam.position.y += d > 10 ? 2.2 : 0.3; cam.updateProjectionMatrix(); cam.lookAt(mid.x, mid.y - 0.4, mid.z); cam.updateMatrixWorld(); two(n, cam); }
      return { out, men: men.slice(0, 12).map((x) => [x.k, +x.d.toFixed(1), x.team, x.body]) }; }, only);
    save(`${m.slice(0, 4)}_h${h}`, L.out); console.log('==', m, stage, h, JSON.stringify(L.men)); if (!L.men.length) { failed++; console.log('FAIL nobody'); } }
  await page.close(); }
await browser.close(); server.close?.(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
