// Somebody carried over the shoulder (src/game/bearing.js), on the real page: the widow in the smoke, Dhruva, the child in
// the river.  He lies there and is drawn; the hero comes to him and has him on his shoulder; shield, bow and weapon are put
// away; Jump does nothing; Strike lays him down, and he is lifted again when the hero comes back; a retry puts him where he
// lay at first; at the goal he lies on the ground and is still there.  Pictures from before, behind and the side.
//   BEAR="mission:stage of the way to him:stage of the carrying;..." node preview/test_bearing.mjs        (after: npm run build)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'bearing'); fs.mkdirSync(OUT, { recursive: true });
const LIST = (process.env.BEAR || 'ch17_fuel_for_the_pyres:smoke:smoke_out;ch14_the_first_morning_p:dhruva:dhruva_out;ch18_a_month_by_the_ganga:current:current_out').split(/[;/]/).map((s) => s.trim().split(':'));
const server = await serve(0), port = server.address().port, browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0; const check = (what, ok, more) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${more === undefined ? '' : JSON.stringify(more).slice(0, 400)}`); };
for (const [mission, way, carry] of LIST) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true }), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(240000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const E = (f, a) => page.evaluate(f, a), frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k); };
  const until = async (f, a, ms = 60000) => page.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  const shot = async (tag) => { await frames(2); await page.screenshot({ path: path.join(OUT, `${mission}_${tag}.jpg`), type: 'jpeg', quality: 80 }); };
  const look = (yaw) => E((y) => { const g = window.__preview.game._game; g.state.camYaw = g.state.yaw + y; g.state.camPitch = -0.18; g.state.camDist = 3.6; }, yaw);
  // the numbers of the one who is carried
  const S = () => E((c) => { const g = window.__preview.game._game, h = g.c.heroControls, B = h.bear, o = g.runner.tracker.active.find((x) => (x.def.params || {}).carry), t = o ? o.def.target : c.t; const n = (o && g.sys.entities(o.def.target)[0]) || (window.__who && g.npcs.get(window.__who)); if (n) window.__who = n.id;
    let hip = null; if (n && n.rig) { const b = n.rig.bones['DEF-spine'], v = g.state.pos.clone(); b.getWorldPosition(v); hip = +(v.y - g.state.pos.y).toFixed(2); }
    const w = h.weapons, seen = ['back', 'shield'].filter((k) => w.attached[k] && w.attached[k].mesh.visible).concat((w.bowMeshes || []).some((m) => m.visible) ? ['bow'] : [], w.hand ? ['hand ' + w.hand] : []);
    return { stage: g.runner.ctx && g.runner.ctx.stageId, on: !!B.on, k: B.k, who: n && n.npcId, model: n && n.model, body: n && n.charId, sees: !!(n && n.obj.visible && n.rig), act: n && n.act && n.act.id, hip, d: n && +Math.hypot(n.pos.x - g.heroF0().x, n.pos.z - g.heroF0().z).toFixed(2), seen, y: +(g.state.pos.y).toFixed(2), vy: h.moves.vy || 0, state: g.runner.state, context: h.context && h.context() }; }, { t: null });
  const beside = (m) => E((d) => { const g = window.__preview.game._game, n = g.npcs.get(window.__who), a = Math.atan2(g.heroF0().x - n.pos.x, g.heroF0().z - n.pos.z); g.sys.putHero(g.onGround(n.pos.clone().add({ x: Math.sin(a) * d, y: 0, z: Math.cos(a) * d }))); g.state.yaw = a + Math.PI; }, m);
  console.log('== ' + mission);
  try {
    await page.goto(`http://127.0.0.1:${port}/?q=low&mission=${mission}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
    await E(async ([id, st]) => { const W = window.__preview, g = W.game._game; if (g.runner.busy) g.runner.quit(); W.game.campaign().jumpToMission(id, { side: 'pandava' }); await g.campaign.load(id); g.def = g.campaign.defs.get(id);
      const s = g.def.stages.find((x) => x.id === st), a = s.on_enter.find((x) => /_lying/.test(x.model || '')); W.game.teleport(a.location, 6); W.game.army().start(id); W.game.army().jump(st); g.sys.hurtHero = () => {}; window.__loc = a.location; window.__npc = a.npc; }, [mission, way]);
    const there = await until(() => { const g = window.__preview.game._game, n = [...g.npcs.values()].find((x) => x.npcId === window.__npc && !x.gone && x.loaded && x.rig); if (n) window.__who = n.id; return !!n && !(g.hub.dark && g.hub.dark()); }, null, 200000); check('somebody lies there and is loaded', there);
    await frames(6); await beside(2.4); await E(() => { const g = window.__preview.game._game, n = g.npcs.get(window.__who); g.state.camYaw = g.state.yaw; g.state.camPitch = -0.35; g.state.camDist = 3.5; void n; }); await frames(3); let s = await S(); await shot('1_lies'); check('he is drawn and lies on the ground', s.sees && s.act === 'lie' && s.hip < 0.6, s); const first = await E(() => window.__preview.game._game.npcs.get(window.__who).pos.toArray());
    await E((c) => { const A = window.__preview.game._game; if (A.runner.ctx.stageId !== c) window.__preview.game.army().jump(c); }, carry); await frames(2); await beside(1.4);
    const up = await until(() => window.__preview.game._game.c.heroControls.bear.k >= 1, null, 90000); s = await S(); check('he has him on his shoulder', up && s.on && s.hip > 1.1 && s.hip < 2, s); check('shield, bow and weapon are put away', !s.seen.length, s.seen);
    for (const [tag, y] of [['2_behind', 0], ['3_before', Math.PI], ['4_right', Math.PI / 2], ['5_left', -Math.PI / 2]]) { await look(y); await frames(3); await look(y); await shot(tag); }
    await page.keyboard.press('Space'); await frames(3); const j = await S(); check('Jump does nothing', j.on && Math.abs(j.vy) < 0.1 && Math.abs(j.y - s.y) < 0.4, { y: [s.y, j.y], vy: j.vy });
    await page.keyboard.down('KeyW'); await frames(12); await look(Math.PI * 0.75); await shot('6_runs'); await page.keyboard.up('KeyW'); await frames(4); s = await S(); check('he runs with him', s.on && s.d < 0.1, s);
    await page.keyboard.press('KeyG'); await frames(6); s = await S(); await look(0.6); await shot('7_put_down'); check('put down he lies on the ground', !s.on && s.act === 'lie' && s.hip < 0.6 && s.sees, s);
    await beside(3.4); await frames(3); await beside(1.4); check('and is lifted again when he comes back', await until(() => window.__preview.game._game.c.heroControls.bear.k >= 1, null, 60000));
    await E(() => { const g = window.__preview.game._game; g.runner.failMission('test', 'test', true); }); await frames(3); await E(() => window.__preview.game._game.retry()); await until(() => { const g = window.__preview.game._game; return g.runner.state === 'stage' && !(g.hub.dark && g.hub.dark()) && [...g.npcs.values()].some((x) => x.npcId === window.__npc && !x.gone && x.rig); }, null, 90000); await frames(4);
    const again = await E((f) => { const g = window.__preview.game._game, B = g.c.heroControls.bear, all = [...g.npcs.values()].filter((x) => x.npcId === window.__npc && !x.gone); window.__who = all[0] && all[0].id; return { on: !!B.on, many: all.length, off: all[0] && +Math.hypot(all[0].pos.x - f[0], all[0].pos.z - f[2]).toFixed(1), stage: g.runner.ctx.stageId }; }, first); check('after a retry one of him lies where he lay', !again.on && again.many === 1 && again.off < 6, again);
    await E((c) => { const A = window.__preview.game._game; if (A.runner.ctx.stageId !== c) window.__preview.game.army().jump(c); }, carry); await frames(2); await beside(1.4); check('lifted after the retry', await until(() => window.__preview.game._game.c.heroControls.bear.k >= 1, null, 60000));
    await E(() => { const g = window.__preview.game._game, o = g.runner.tracker.active.find((x) => (x.def.params || {}).carry), at = g.locF0(o.def.location); g.sys.putHero(g.onGround(g.free(at, 6, 1))); });
    const met = await until((c) => { const r = window.__preview.game._game.runner; return !r.ctx || r.ctx.stageId !== c || r.state !== 'stage'; }, carry, 60000); await frames(5);
    const end = await E(() => { const g = window.__preview.game._game, n = g.npcs.get(window.__who); if (!n) return { gone: true }; const a = g.heroF0(); return { on: !!g.c.heroControls.bear.on, act: n.act && n.act.id, seen: n.obj.visible, d: +Math.hypot(n.pos.x - a.x, n.pos.z - a.z).toFixed(1), h: +(n.obj.position.y - (g.ground(n.pos) ?? 0)).toFixed(2), stage: g.runner.ctx && g.runner.ctx.stageId }; });
    await look(0.5); await shot('8_goal'); check('at the goal he lies on the ground, not gone in the air', met && !end.gone && !end.on && end.seen && end.act === 'lie' && Math.abs(end.h) < 0.3, end);
    check('no page errors', !errors.length, errors);
  } catch (e) { check('the test ran to its end', false, String(e).slice(0, 300)); await page.screenshot({ path: path.join(OUT, `${mission}_x.jpg`), type: 'jpeg' }).catch(() => {}); }
  await ctx.close();
}
await browser.close(); server.close(); console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
