// The rooms of the story (src/game/scene_rooms.js: halls, chambers, houses, a kitchen) in the real page: at every place that has one the
// room stands, he stands on its floor, its walls stop him everywhere but at the door, a way leads in from outside, the camera stays
// inside with him, and what it costs on q=phone.  Pictures (by day, at night, from outside) in out/rooms/.   ROOMS=<place>,<place> for some of them
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
import { PLANS } from './src/game/scene_rooms_plan.js';
const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/rooms'); fs.mkdirSync(OUT, { recursive: true });
const locs = JSON.parse(fs.readFileSync(path.join(HERE, '../game/world/locations.json'))).locations, only = (process.env.ROOMS || '').split(',').filter(Boolean), list = locs.filter((l) => PLANS[l.set] && (!only.length || only.includes(l.id)));
const server = await serve(0), port = server.address().port, browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; const check = (n, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${more ? ' ' + more : ''}`); if (!ok) bad++; };
const page = await (await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true })).newPage(); page.setDefaultTimeout(180000); const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${port}/?q=phone&mission=ch12_the_night_watch&autosave=0`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 240000 });
await page.evaluate(() => { window.__preview.game.autopilot({}).peek((g, ap) => { window.G = g; window.AP = ap; }); document.head.append(Object.assign(document.createElement('style'), { textContent: '.mc{display:none!important}' })); });
await page.waitForFunction(() => window.G.runner.state === 'stage' && window.G.runner.ctx, null, { timeout: 120000 });
await page.evaluate(() => { const g = window.G; window.AP.paused = true; g.endCine(true); g.runner.dialogue.stopAll(); g.runner.failMission = () => {}; for (const n of g.npcs.values()) { n.gone = true; n.obj.visible = false; } for (const p of g.props.values()) p.obj.visible = false; });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), draw = async (n = 3) => { const f = await page.evaluate((k) => { window.AP.renderLeft = k; return window.__preview.drawn; }, n); await page.waitForFunction(([a, b]) => window.__preview.drawn >= a + b, [f, n], { timeout: 90000 }).catch(() => {}); };
const cost = () => page.evaluate(() => { const q = window.__preview.quality(); return [q.calls, q.triangles]; });
for (const l of list) {
  const P = PLANS[l.set]; try {
    await page.evaluate((id) => { const g = window.G, r = g.rawLocation(id, 0) ?? g.sys.rawPlace(id); window.__preview.teleportKm(r.x, r.y); g.hub.clock.setHour(11); }, l.id);
    await sleep(800); await draw(3); await page.waitForFunction(() => !window.__preview.quality().streaming, null, { timeout: 60000 }).catch(() => {}); await page.waitForFunction((id) => { const w = window.G.world; window.AP.renderLeft = 2; return window.G.places.live.has(id) && [...w.tiles.values()].every((e) => e.cleared || !w.land); }, l.id, { timeout: 90000 }).catch(() => check(`${l.id}: the houses of the town are off its ground`, false)); await sleep(500); await draw(2);
    const r = await page.evaluate(({ id, P }) => {
      const g = window.G, L = g.places.live.get(id); if (!L) return null; const o = L.group.position.clone(), a = L.group.rotation.y, c = Math.cos(a), s = Math.sin(a), V3 = o.constructor, at = (x, z) => new V3(o.x + x * c + z * s, o.y, o.z + z * c - x * s), W = P.w / 2, D = P.d / 2;
      const stop = (v) => g.places.bump(v, 0.25) || (g.c.treeAt && g.c.treeAt(g.sceneOf(v), 0.25)), gate = (x, z) => { const dw = ((P.door && P.door.w) || 3.2) / 2; return (z > 0 && Math.abs(x) < dw + 0.3) || (z < 0 && P.back !== undefined && Math.abs(x - P.back) < 1.1); };
      const leaks = []; for (let i = 0; i < 180; i++) { const t = i / 180 * Math.PI * 2, dx = Math.sin(t), dz = Math.cos(t); for (let m = 0; m < 60; m += 0.2) { const x = dx * m, z = dz * m; if (stop(at(x, z))) break; if (Math.abs(x) > W + 0.5 || Math.abs(z) > D + 0.5) { const k = Math.min(W / Math.abs(dx || 1e-9), D / Math.abs(dz || 1e-9)); if (!gate(dx * k, dz * k)) leaks.push([+(dx * k).toFixed(1), +(dz * k).toFixed(1)]); break; } } }
      const mid = []; for (let i = 0; i < 6; i++) { const t = i * 2.1 + 0.7; const v = at(Math.sin(t) * 2.2, Math.cos(t) * 2.2); if (stop(v)) mid.push(i); }
      const h = at(0, 0.6), W2 = g.sys.ways, out = [[0, D + 16], [W + 16, 0], [0, -D - 16], [-W - 16, 0]].map(([x, z]) => { const q = g.free(at(x, z), 8, 0.6), w = W2.planNow(W2.km(q), W2.km(h), false); return w && w.ok ? Math.hypot(w.end.x - W2.km(h).x, w.end.y - W2.km(h).y) * 1000 : -1; });
      const st = g.state; st.pos.copy(g.sceneOf(g.onGround(h))); st.speed = 0; const e = g.ground(at(0, D + 12)); return { leaks, mid, out, y: +(g.onGround(h).y - o.y).toFixed(3), step: +(o.y - e).toFixed(2), tris: L.group.children.reduce((n, m) => n + (m.isMesh && m.visible ? (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 : 0), 0), meshes: L.group.children.filter((m) => m.isMesh && m.visible).length, tile: !!L.tile };
    }, { id: l.id, P });
    if (!r) { check(`${l.id}: the ${l.set} stands`, false); continue; }
    check(`${l.id} (${l.set}): walls all round, only the door open`, !r.leaks.length, JSON.stringify(r.leaks.slice(0, 6)));
    check(`${l.id}: he stands on its floor`, Math.abs(r.y) < 0.05, `${r.y}, ${r.step} m over the ground before it`); check(`${l.id}: the middle is free for those who speak`, !r.mid.length, JSON.stringify(r.mid));
    check(`${l.id}: a way leads in from every side`, r.out.every((d) => d >= 0 && d < 3), JSON.stringify(r.out.map((d) => +d.toFixed(1))));
    const cam = []; for (let k = 0; k < 4; k++) { await page.evaluate((k) => { const s = window.G.state; s.camYaw = s.yaw = k * Math.PI / 2 + 0.3; s.camDist = 6.5; s.camPitch = -0.22; }, k); await draw(6);
      const p = await page.evaluate((id) => { const g = window.G, L = g.places.live.get(id), v = window.__preview.three.camera.position.clone().sub(g.root.position).sub(L.group.position), a = L.group.rotation.y; return [v.x * Math.cos(a) - v.z * Math.sin(a), v.y, v.z * Math.cos(a) + v.x * Math.sin(a)].map((q) => +q.toFixed(2)); }, l.id);
      if (Math.abs(p[0]) > P.w / 2 || (Math.abs(p[2]) > P.d / 2 && !(p[2] > 0 && Math.abs(p[0]) < 2.6)) || p[1] < 0) cam.push(p); if (k === 0 || k === 2) await page.screenshot({ path: path.join(OUT, `${l.id}_in${k}.jpg`), type: 'jpeg', quality: 72 }); }
    check(`${l.id}: the camera stays in the room`, !cam.length, JSON.stringify(cam));
    const a = await cost(); await page.evaluate((id) => { window.G.places.live.get(id).group.visible = false; window.__roomTick = window.G.places.tick; window.G.places.tick = () => {}; }, l.id); await draw(3); const b = await cost(); await page.evaluate((id) => { window.G.places.live.get(id).group.visible = true; window.G.places.tick = window.__roomTick; }, l.id);
    console.log(`     ${l.id}: ${r.meshes} draws ${Math.round(r.tris)} triangles; the picture ${a[0]} draws ${Math.round(a[1] / 1000)}k with it, ${b[0]} draws ${Math.round(b[1] / 1000)}k without${r.tile ? ' (built tile)' : ''}`);
    await page.evaluate(() => { window.G.hub.clock.setHour(21.5); }); await draw(3); await sleep(1500); await draw(6); await page.screenshot({ path: path.join(OUT, `${l.id}_night.jpg`), type: 'jpeg', quality: 72 }); await page.evaluate(() => { window.G.hub.clock.setHour(11); });
    await page.evaluate(({ id, D }) => { const g = window.G, L = g.places.live.get(id), a = L.group.rotation.y, o = L.group.position, V3 = o.constructor, z = D + 9, x = 2; const v = new V3(o.x + x * Math.cos(a) + z * Math.sin(a), 0, o.z + z * Math.cos(a) - x * Math.sin(a)); g.state.pos.copy(g.sceneOf(g.onGround(v))); g.state.camYaw = g.state.yaw = a + Math.PI + 0.1; g.state.camDist = 7; g.state.camPitch = -0.16; }, { id: l.id, D: P.d / 2 }); await draw(6); await page.screenshot({ path: path.join(OUT, `${l.id}_out.jpg`), type: 'jpeg', quality: 72 });
  } catch (e) { check(l.id, false, String(e).slice(0, 300)); }
}
check('no error in the page', !errs.length, errs.slice(0, 3).join(' | ')); await browser.close(); server.close?.(); console.log(bad ? `FAILED ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
