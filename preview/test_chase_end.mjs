// Who is to be caught is caught by hand, or he gets away and the mission says so (params.must_catch): each chase once with the
// honest player, and one where the player stands still: the thief runs off, that never counts, the clock ends it with the mission's
// own words, and Retry begins the chase as the first time: the thief as near as then (one who comes with the stage starts 25 m off, systems.js
// firstStart), and who runs after him now has him by hand with a quarter of the clock left.  Pictures in out/chase_end/.
//   node test_chase_end.mjs            CHASES=<n,..> only these of the list below;  LOST=0 without the lost one
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/chase_end'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const LIST = [
  // by chariot, at a gallop (11 m/s); the gap, both speeds and what held him, every 5 s (who only canters loses him: test_drive_chase.mjs)
  { m: 'ch16_shalya_takes_the_reins', stages: ['vrishasena', 'cut_off'], who: 'obj_panchala_raider', goal: 'cut_off_catch', at: 'loc_field_middle', chapter: 16, wheels: ['gallops'], clock: 75 },
  { m: 'ch09_gates_of_the_rajasuya', stages: ['the_thief'], who: 'cutpurse', goal: 'catch_thief', at: 'loc_rajasuya_gate', chapter: 9, lost: true },
  { m: 'ch01_iron_for_the_smith', stages: ['through_market', 'ambush'], who: 'runner', goal: 'catch_runner', at: 'loc_market_lane', chapter: 1 },
  { m: 'ch12_the_festival_of_brahma', stages: ['crowd', 'the_cutpurse'], who: 'cutpurse', goal: 'thief', at: 'loc_virata_arena', chapter: 12 },
  { m: 'ch13_prep_check_fords', stages: ['the_watcher', 'watcher_runs'], who: 'watcher', goal: 'catch', at: 'loc_khandava_far_bank', chapter: 13 },
];
const only = (process.env.CHASES || '').split(',').filter(Boolean).map(Number), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const check = (n, ok, x) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${JSON.stringify(x ?? '')}`); if (!ok) failed++; };
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [n, c] of LIST.entries()) {
  if (only.length && !only.includes(n)) continue;
  for (const lost of c.wheels || (c.lost && process.env.LOST !== '0' ? [true, false] : [false])) {
    const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true }), page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => check('no page error', false, String(e).slice(0, 200)));
    const E = (f, a) => page.evaluate(f, a), name = `${c.m}/${c.stages.at(-1)}${lost === true ? ' (he stands still)' : lost ? ` (he ${lost})` : ''}`;
    // (a picture is taken when the page has drawn four new frames: on a slow machine it showed the world of long before)
    const drawn = async () => { await E(() => { const g = window.__preview.game; if (g.autopilot && window.__chase && window.__chase.ap) g.autopilot().render(4); }); const f = await E(() => window.__preview.frames); await page.waitForFunction((x) => window.__preview.frames >= x, f + 4, { timeout: 90000 }); };
    const shot = async (t) => { await drawn(); await sleep(300); await page.screenshot({ path: path.join(OUT, `${n}_${lost === true ? 'lost' : lost || 'caught'}_${t}.jpg`), type: 'jpeg', quality: 80 }); };
    try {
      await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&mission=${c.m}`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
      const began = await E(async (c) => {
        const W = window.__preview, G = W.game._game; G.progress.chapter = c.chapter; W.game.teleport(c.at, 2); if (G.world.land) await G.world.land.ready(G.f0ToKm(G.heroF0()), 20000).catch(() => {});
        const ok = G.triggers.accept(c.m); W.game.teleport(c.at, 2);
        const L = window.__chase = { who: c.who, downs: [], stages: [] }; L.man = () => [...G.npcs.values()].find((x) => x.localId === c.who && !x.gone); L.far = () => { const x = L.man(); return x ? +Math.hypot(x.pos.x - G.heroF0().x, x.pos.z - G.heroF0().z).toFixed(1) : null; };
        G.bus.on('NpcDown', (e) => { if (e.tag === c.who) { L.downs.push({ fled: e.fled, m: L.far() }); if (L.ap) L.ap.paused = true; } }); G.bus.on('StageStarted', (e) => L.stages.push(e.stageId));
        for (const s of c.stages) { W.game.card.enterStage(s); L.first = L.far(); for (let t = 0; t < 1; t += 0.05) G.step(0.05); G.bus.emit('SkipConversation', {}); }
        return { ok, stage: G.runner.ctx && G.runner.ctx.stageId };
      }, c);
      check(`${name}: the chase begins`, began.ok !== false && began.stage === c.stages.at(-1), began);
      await page.waitForFunction(() => { const x = window.__chase.man(); return x && x.loaded; }, null, { timeout: 60000 }).catch(() => {});
      const look = () => E(() => { const G = window.__preview.game._game, x = window.__chase.man(), s = G.state; if (x) s.camYaw = s.yaw = Math.atan2(x.pos.x - s.pos.x, x.pos.z - s.pos.z) + 0.2; s.camDist = 6; s.camPitch = -0.2; return { m: window.__chase.far(), task: x && x.task, speed: x && +(x.speed || 0).toFixed(1) }; });
      await look(); await shot('1_begins');
      if (c.wheels) {
        await E((stage) => {
          window.__preview.game.autopilot({ simPerFrame: 2, realMsPerFrame: 250, honest: true, choice: 0, retries: 0 });
          window.__preview.game.autopilot().peek((g, ap) => {
            const L = window.__chase, m = g.c.heroControls.mount, w = ap.watch.bind(ap), ride = ap.feet.ride.bind(ap.feet); L.ap = ap; L.rows = []; let t = 0, was = null; ap.feet.ride = (d, l, v, dt) => ride(d, l, 11, dt);
            ap.watch = () => {
              w(); if (ap.paused || g.cine || g.failInfo || !g.runner.ctx || g.runner.ctx.stageId !== stage) return; const x = L.man(), h = g.heroF0(); if (!x) return; if (t % 5 < 0.05 || 5 - (t % 5) < 0.05) { const p = [x.pos.x, x.pos.z], q = [h.x, h.z], v = (a, b) => +(Math.hypot(a[0] - b[0], a[1] - b[1]) / 5).toFixed(1);
                L.rows.push({ s: Math.round(t), gap: L.far(), he: was ? v(p, was.p) : 0, me: was ? v(q, was.q) : 0, gait: m.gait, on: m.driving, by: g.state.blocked || '', held: { ...ap.feet.blocked }, near: [...g.npcs.values()].filter((n) => n !== x && !n.gone && Math.hypot(n.pos.x - h.x, n.pos.z - h.z) < 9).map((n) => n.localId || n.id).slice(0, 4).join(' ') }); was = { p, q }; }
              t += ap.opts.step; L.t = t;
            };
          });
        }, c.stages.at(-1));
        const t0 = Date.now(); let half = false, r = null;
        while (Date.now() - t0 < 240000) { r = await E((s) => { const G = window.__preview.game._game, L = window.__chase; return { t: +(L.t || 0).toFixed(1), fail: G.failInfo && G.failInfo.reason, stage: G.runner.ctx && G.runner.ctx.stageId, over: !G.runner.ctx || G.runner.ctx.stageId !== s }; }, c.stages.at(-1)); if (r.fail || r.over) break;
          if (!half && r.t > 8) { half = true; await E(() => { window.__chase.ap.paused = true; }); await shot('2_chase'); await E(() => { window.__chase.ap.paused = false; }); } await sleep(300); }
        for (const x of await E(() => window.__chase.rows)) console.log('     ', JSON.stringify(x)); await shot('3_end');
        check(`${name}: he has him, with two fifths of the clock left`, !r.fail && r.over && r.t <= c.clock * 0.6, r);
      } else if (lost) {
        let far = 0, mid = null, over = null;
        for (let t = 0; t < 200 && !over; t += 2) { const r = await E(() => { const G = window.__preview.game._game; for (let k = 0; k < 40 && !G.failInfo; k++) G.step(0.05); return { m: window.__chase.far(), fail: G.failInfo && { ...G.failInfo }, card: window.__preview.game.card.fail() }; }); far = Math.max(far, r.m || 0); if (!mid && r.m > 20) { mid = await look(); await shot('2_he_runs'); } if (r.fail) over = r; }
        const downs = await E(() => window.__chase.downs); check(`${name}: he gets away and does not count`, far > 45 && !downs.length, { far, downs }); check(`${name}: the mission says so`, !!over && /got away/i.test(over.card ? over.card.why : over.fail.reason), over); await shot('3_got_away');
        const again = await E(async () => { const G = window.__preview.game._game; G.retry(); const at_once = window.__chase.far(); for (let k = 0; k < 40; k++) G.step(0.05); return { stage: G.runner.ctx && G.runner.ctx.stageId, first: window.__chase.first, at_once, after_2_s: window.__chase.far(), fail: !!G.failInfo }; }); check(`${name}: Retry begins the chase as the first time`, again.stage === c.stages.at(-1) && again.at_once !== null && again.at_once <= again.first + 2 && !again.fail, again); await look(); await shot('4_again');
      }
      if (!c.wheels) {
        await E(() => { const a = window.__preview.game.autopilot({ simPerFrame: 2, realMsPerFrame: 250, honest: true, choice: 0 }); window.__preview.game.autopilot().peek((g, ap) => { window.__chase.ap = ap; }); return !!a; });
        const t0 = Date.now(); let half = false; while (Date.now() - t0 < 200000) { const r = await E(() => ({ downs: window.__chase.downs.length, sim: window.__preview.game.autopilot().status().simSeconds, m: window.__chase.far(), fail: !!window.__preview.game._game.failInfo })); if (r.downs || r.fail) break; if (!half && r.m > 6) { half = true; await E(() => { window.__chase.ap.paused = true; }); await look(); await shot('2_chase'); await E(() => { window.__chase.ap.paused = false; }); } await sleep(300); }
        const r = await E((g) => { const G = window.__preview.game._game; return { downs: window.__chase.downs, sim_s: Math.round(window.__preview.game.autopilot().status().simSeconds), done: G.runner.ctx ? G.runner.ctx.doneObjectives.has(g) : null, left: G.runner.ctx && G.runner.ctx.timers.size ? Math.min(...[...G.runner.ctx.timers.values()].map((x) => +(x.left / x.seconds).toFixed(2))) : null, fail: G.failInfo && G.failInfo.reason }; }, c.goal);
        await look(); await shot('3_caught'); if (lost) check(`${name}: after Retry with a quarter of the clock left`, r.left !== null && r.left >= 0.25, r.left); check(`${name}: caught by hand`, r.downs.length === 1 && !r.downs[0].fled && r.downs[0].m < 4 && !r.fail, r); check(`${name}: not in the first second`, r.sim_s >= 2, r.sim_s);
      }
    } catch (e) { check(`${name}: played`, false, String(e).slice(0, 300)); }
    await ctx.close().catch(() => {});
  }
}
await browser.close(); server.close?.(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
