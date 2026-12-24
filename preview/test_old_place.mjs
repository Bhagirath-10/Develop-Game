// A save from before the house of lac was moved (22 December: km 7.5, 9.4 to 7.66, 9.4) opens on a spot from which the
// player can walk to his goal.  The hero of the save stands at the old place, in the middle of "The Tunnel"; since then
// the houses stand there again.  Needs the built town of Varanavata (tile t_07_09): NO_TOWNS=1 or a page without it says so.
//   node preview/test_old_place.mjs
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(import.meta.dirname, 'out', 'old_place'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${d === undefined ? '' : JSON.stringify(d)}`); };
const SLOW = process.env.CI ? 3 : 1, OLD = [7.5, 9.4], TILE = 't_07_09';
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 800, height: 360 } })).newPage(); page.setDefaultTimeout(240000 * SLOW); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${s.address().port}/?q=low&title=1&encounters=0`); await page.waitForFunction(() => window.__preview && window.__preview.ui && window.__preview.ready, null, { polling: 500 });
await page.evaluate(() => window.__preview.ui.skipToPlay()); await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { polling: 500 });
const here = await page.evaluate((id) => window.__preview.game._game.manifest.tiles.some((t) => t.id === id), TILE);
if (!here) { console.log(`${process.env.CI ? 'FAIL' : 'NOT RUN'} the page has no ${TILE}`); await b.close(); process.exit(process.env.CI ? 1 : 0); }
const spots = [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14], [24, 24], [-24, -24]], out = [];
for (const [dx, dy] of spots) {
  const at = [OLD[0] + dx / 1000, OLD[1] + dy / 1000];
  const r = await page.evaluate(async ([x, y, stage]) => {
    const P = window.__preview, G = P.game._game, R = G.runner, wait = (f, ms) => new Promise((q) => { const t0 = performance.now(), t = () => (f() || performance.now() - t0 > ms ? q(f()) : setTimeout(t, 200)); t(); });
    const id = 'ch04_deed_the_tunnel'; if (G.campaign && !R.missions[id]) await G.campaign.load(id);
    if (R.ctx) { R.dialogue.stopAll(); R.quit(); } R.start(id); G.endCine(true); R.enterStage(stage); await wait(() => G.cpHero && G.cpHero.stage === stage, 20000);
    if (!G.cpHero) return { why: 'no checkpoint' }; G.cpHero.pos = G.onGround(G.kmToF0({ x, y })); const saved = await P.ui.saveTo('manual_03'); R.dialogue.stopAll(); R.quit(); P.ui.loadSlot('manual_03');
    await new Promise((q) => setTimeout(q, 1500)); await wait(() => P.ui.mode() === 'play' && R.ctx && R.ctx.stageId === stage, 90000); await new Promise((q) => setTimeout(q, 2500));
    const me = G.f0ToKm(G.heroF0()), goal = G.location('loc_earth_ditch'), W = G.sys.ways, w = W.planNow(W.km(G.heroF0()), W.km(G.locF0('loc_earth_ditch')), false);
    return { saved, stage: R.ctx && R.ctx.stageId, moved_m: +(Math.hypot(me.x - x, me.y - y) * 1000).toFixed(1), clear: P.game._game.solid ? P.game._game.solid.clearAt(G.state.pos, { self: G.state }) : null, way: !!(w && w.ok && !w.loose), way_m: w && w.path ? Math.round(w.path.reduce((t, q, i) => t + (i ? Math.hypot(q.x - w.path[i - 1].x, q.y - w.path[i - 1].y) : 0), 0) * 1000) : null, goal: Math.round(Math.hypot(goal.x - me.x, goal.y - me.y) * 1000) };
  }, [...at, 'last_earth']);
  out.push([dx, dy, r]); fs.writeFileSync(path.join(OUT, `old_${dx}_${dy}.png`), await page.screenshot());
}
check('every save made at the old place of the house of lac opens in the stage it was made in', out.every(([, , r]) => r.saved && r.stage === 'last_earth'), out.map(([x, y, r]) => [x, y, r.saved, r.stage]));
check('and from where he stands there is a way on foot to the goal', out.every(([, , r]) => r.way), out);
// and one of free play, with no mission that sets him down anew: he stands free, and gets 60 m away in some direction
const free = [];
for (const [dx, dy] of spots) free.push([dx, dy, await page.evaluate(async ([x, y]) => {
  const P = window.__preview, G = P.game._game, R = G.runner, sleep = (ms) => new Promise((q) => setTimeout(q, ms)); if (R.ctx) { R.dialogue.stopAll(); R.quit(); }
  const p = G.onGround(G.kmToF0({ x, y })); G.state.pos.copy(G.sceneOf(p)); const saved = await P.ui.saveTo('manual_04'); P.placeKm(7.66, 9.38, null, 0); P.ui.loadSlot('manual_04'); await sleep(1500);
  for (let t = 0; t < 90000 && P.ui.mode() !== 'play'; t += 300) await sleep(300); for (let t = 0; t < 30000 && (G.walledIn.key !== null || G.walledIn.to || t < 2500); t += 300) await sleep(300); await sleep(2500);
  const W = G.sys.ways, me = W.km(G.heroF0()); let ways = 0; for (let k = 0; k < 8; k++) { const w = W.planNow(me, { x: me.x + Math.cos(k * 0.785) * 0.06, y: me.y + Math.sin(k * 0.785) * 0.06 }, false); if (w && w.ok && !w.loose) ways++; }
  return { saved, moved_m: +(Math.hypot(me.x - x, me.y - y) * 1000).toFixed(1), clear: G.solid ? G.solid.clearAt(G.state.pos, { self: G.state }) : null, ways, set_free: G.walledIn.counts.moved }; }, [OLD[0] + dx / 1000, OLD[1] + dy / 1000])]);
check('a save of free play made there opens too, near that spot, free, with a way out', free.every(([, , r]) => r.saved && r.moved_m < 50 && r.clear !== false && r.ways > 0), free);
check('no page errors', !errs.length, errs.slice(0, 3)); await b.close(); s.close(); console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
