// Pictures of single stages as the player finds them: the stages before it are entered in order (their people come), then the
// last one; the first picture when it begins, the second when he stands at the goal, the third a look round from there.
//   LOOKS=<mission>:<stage>,<stage>:<place to stand>[*<metres short of it>][:<look at place or person>][;...] node test_stage_look.mjs      ('/' works like ';', GitHub's request allows no '+')      pictures in out/stage_look/
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/stage_look'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const LIST = (process.env.LOOKS || '').split(/[;/]/).filter(Boolean).map((s) => { const [m, st, at, to] = s.split(':'); return { m, stages: st.split(','), at, to }; }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = LIST.length ? 0 : 1; const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [n, c] of LIST.entries()) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true }), page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => { failed++; console.log('PAGE ERROR ' + String(e).slice(0, 200)); });
  const E = (f, a) => page.evaluate(f, a), shot = async (t) => { const f = await E(() => window.__preview.frames); await page.waitForFunction((x) => window.__preview.frames >= x, f + 4, { timeout: 90000 }); await sleep(300); await page.screenshot({ path: path.join(OUT, `${n}_${c.m}_${t}.jpg`), type: 'jpeg', quality: 80 }); };
  try {
    c.chapter = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', c.m + '.json'), 'utf8')).chapter;
    await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&mission=${c.m}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
    const r = await E(async (c) => {
      const W = window.__preview, G = W.game._game, run = (s) => { for (let t = 0; t < s; t += 0.05) { G.step(0.05); if (G.runner.dialogue.current) G.bus.emit('SkipConversation', {}); } }; G.progress.chapter = c.chapter;
      const ready = async () => { if (G.world.land) await G.world.land.ready(G.f0ToKm(G.heroF0()), 25000).catch(() => {}); }; const [at, m] = c.at.split('*'); c.away = Number(m) || 0; c.place = at; W.game.teleport(at, c.away || 2); await ready(); G.triggers.accept(c.m); window.__run = run; window.__landReady = ready;
      run(1); for (const s of c.stages) { if (!G.runner.ctx || G.runner.ctx.stageId !== s) W.game.card.enterStage(s); run(3); }          // (the first stage has begun already: entered twice, all its people and carts stood there double)
      await ready(); window.__c = c; return { stage: G.runner.ctx && G.runner.ctx.stageId, goal: G.hud.render.objective };
    }, c); const right = r.stage === c.stages.at(-1); if (!right) failed++; console.log(`${right ? 'PASS' : 'FAIL'} ${c.m}: ${JSON.stringify(r)}`);
    await sleep(6000); await E(() => window.__run(2)); await shot('1_begins');
    await E(async ({ at, to }) => { const W = window.__preview, G = W.game._game; { const [p, m] = at.split('*'); if (m) W.game.teleport(p, 0, Number(m)); else W.game.teleport(p, 0.5); } await window.__landReady(); window.__run(1); const n = to && !to.startsWith('loc_') && G.npcByMission(to), p = to && (n ? n.pos : G.locF0(to)), s = G.state; if (p) s.camYaw = s.yaw = Math.atan2(p.x - s.pos.x, p.z - s.pos.z); s.camPitch = -0.2; s.camDist = 7; }, c); await sleep(5000); await shot('2_there');
    const who = await E(() => { const G = window.__preview.game._game, h = G.heroF0(); G.state.camYaw += Math.PI; return [...G.npcs.values()].filter((x) => !x.gone && x.pos && Math.hypot(x.pos.x - h.x, x.pos.z - h.z) < 80).map((x) => `${x.npcId || x.id} ${Math.round(Math.hypot(x.pos.x - h.x, x.pos.z - h.z))} m`); }); console.log('      within 80 m: ' + who.join(', ')); await shot('3_behind');
  } catch (e) { failed++; console.log(`FAIL ${c.m}: ${String(e).slice(0, 300)}`); }
  await ctx.close().catch(() => {});
}
await browser.close(); server.close?.(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
