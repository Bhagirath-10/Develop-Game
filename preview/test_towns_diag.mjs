// two places of the real town in the page: the crack between two houses, the corner in the lane
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const pw = createRequire(import.meta.url)('playwright'); fs.mkdirSync('out', { recursive: true });
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage(); page.setDefaultTimeout(400000);
await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&encounters=0&dynres=0&title=0&events=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 }); await page.evaluate(() => window.__preview.ui && window.__preview.ui.skipToPlay && window.__preview.ui.skipToPlay());
const put = (x, y, yaw) => page.evaluate(([x, y, yaw]) => { const P = window.__preview, g = P.game._game, s = g.state, w = g.world; const p = w.toLocal(x, y); p.y = w.heightAt(p, false); s.pos.copy(p); s.yaw = s.camYaw = yaw; s.speed = 0; }, [x, y, yaw]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [name, x, y, yaw, high] of [['corner', 8.808936, 9.637418, 3.927, 0], ['corner_above', 8.808936, 9.637418, 3.927, 1], ['crack_above', 8.8335, 9.4455, 1.571, 1]]) {
  await page.evaluate(([a, b]) => window.__preview.placeKm(a, b, null, 0), [x, y]); await wait(9000); await put(x, y, yaw); await wait(2500);
  if (high) { await page.evaluate(() => { const g = window.__preview.game._game, s = g.state; s.view = 'free'; const c = g.camera; c.near = 0.1; c.position.set(s.pos.x, s.pos.y + 1.75 + 1.1, s.pos.z + 0.01); c.lookAt(s.pos.x, s.pos.y, s.pos.z); c.updateProjectionMatrix(); }); await wait(2500); }
  console.log(name, JSON.stringify(await page.evaluate(() => { const g = window.__preview.game._game, k = g.world.toWorldKm(g.state.pos); return [k.x, k.y, g.state.pos.y, g.state.view, g.camera.position.toArray()]; }))); await page.screenshot({ path: `out/${name}.jpg`, type: 'jpeg', quality: 88 });
  await page.evaluate(() => { window.__preview.game._game.state.view = 'follow'; });
}

// the young elephant beside its mahout, the crocodile of the reed ford
const enter = async (id, stage, loc) => { await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&title=0&events=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500, timeout: 300000 });
  return page.evaluate(async (a) => { const P = window.__preview, g = P.game._game, cam = g.campaign; P.heroes?.fly?.(false); P.ui.skipToPlay(); if (g.runner.busy) { g.runner.dialogue.stopAll(); g.runner.quit(); }
    cam.jumpToMission(a.id, {}); const def = await cam.load(a.id); for (const r of (def.availability || {}).requires || []) if (r.type === 'flag') g.flags.set(r.flag, r.equals ?? true);
    cam.register(def); g.triggers.missions[a.id] = def; g.def = def; P.ui.skipToPlay(); const ok = g.triggers.accept(a.id); g.runner.dialogue.stopAll(); g.endCine(true); P.game.teleport(a.loc, 4, 0); return { ok, entered: P.game.card.enterStage(a.stage) }; }, { id, stage, loc }); };
const beside = (local, m, side) => page.evaluate((a) => { const g = window.__preview.game._game, n = [...g.npcs.values()].find((x) => x.localId === a.local && !x.gone); if (!n) return null; const s = g.state, p = g.sceneOf(n.pos), v = p.clone(); v.x += Math.sin(a.side) * a.m; v.z += Math.cos(a.side) * a.m; s.pos.copy(g.sceneOf(g.onGround(g.free(v.clone().sub(g.root.position), 2, 0.5)))); s.yaw = s.camYaw = Math.atan2(p.x - s.pos.x, p.z - s.pos.z); return n.localId; }, { local, m, side });
const them = () => page.evaluate(() => { const g = window.__preview.game._game, h = g.heroF0(); return { stage: g.runner.ctx?.stageId, hp: g.sys.heroHp, hy: +h.y.toFixed(2), n: [...g.npcs.values()].filter((n) => !n.gone && /mugger|mahout|young_elephant|boatman/.test(n.localId || '')).map((n) => `${n.localId} ${n.animalId || 'man'} d${Math.hypot(n.pos.x - h.x, n.pos.z - h.z).toFixed(1)} y${n.pos.y.toFixed(2)} at ${n.pos.x.toFixed(1)},${n.pos.z.toFixed(1)}`) }; });
try {
  console.log('elephant', JSON.stringify(await enter('ch08_the_elephant_king', 'runaway', 'loc_terai_grama'))); await wait(4000);
  for (let i = 0; i < 40; i++) { if ((await them()).stage === 'turn_elephant') break; await beside('small_boy', 1.5, 0); await wait(600); }
  for (let i = 0; i < 6; i++) { await beside('mahout', 7, i); await wait(2500); console.log(i, JSON.stringify(await them())); await page.screenshot({ path: `out/elephant_${i}.png` }); await wait(2500); }
  console.log('crocodile', JSON.stringify(await enter('ch13_prep_check_fords', 'mugger', 'loc_khandava_reed_ford')));
  await page.evaluate(() => { const g = window.__preview.game._game, s = g.state; setInterval(() => { const h = g.heroF0(), n = [...g.npcs.values()].find((x) => x.localId === 'mugger' && !x.gone); if (n) s.camYaw = Math.atan2(n.pos.x - h.x, n.pos.z - h.z); }, 60); });
  for (let i = 0; i < 12; i++) { console.log(i, JSON.stringify(await them())); await page.screenshot({ path: `out/crocodile_${String(i).padStart(2, '0')}.png` }); await wait(1500); }
} catch (e) { console.log('FAIL pictures', String(e.message || e).slice(0, 400)); }
console.log('PASS pictures made'); await browser.close(); server.close(); process.exit(0);
