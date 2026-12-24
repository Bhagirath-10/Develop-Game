// A save from before the house of lac was moved (22 December: km 7.5, 9.4 to 7.66, 9.4) opens on a spot from which the
// player can walk to his goal.  The hero of the save stands at the old place, in the middle of a mission or in free play;
// since then the houses stand there again.  Needs the built town of Varanavata (tile t_07_09): NO_TOWNS=1 or a page without it says so.
//   node preview/test_old_place.mjs
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(import.meta.dirname, 'out', 'old_place'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${d === undefined ? '' : JSON.stringify(d)}`); };
const SLOW = process.env.CI ? 3 : 1, OLD = (process.env.OLD || '7.5,9.4').split(',').map(Number), TILE = `t_${OLD.map((v) => String(Math.floor(v)).padStart(2, '0')).join('_')}`;          // (OLD=x,y: another closed spot, where that town is missing)
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 800, height: 360 } })).newPage(); page.setDefaultTimeout(240000 * SLOW); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${s.address().port}/?q=low&title=1&encounters=0`); await page.waitForFunction(() => window.__preview && window.__preview.ui && window.__preview.ready, null, { polling: 500 });
await page.evaluate(() => window.__preview.ui.skipToPlay()); await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { polling: 500 });
const here = await page.evaluate((id) => window.__preview.game._game.manifest.tiles.some((t) => t.id === id), TILE);
if (!here) { console.log(`${process.env.CI ? 'FAIL' : 'NOT RUN'} the page has no ${TILE}`); await b.close(); process.exit(process.env.CI ? 1 : 0); }
const spots = [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14], [24, 24], [-24, -24]], out = [];
// which stages: some of chapter 4 begin where the one before ended, round the house of lac, and put him nowhere themselves (no
// start_at): there a save opens on the very spot it holds.  (Not the mule car's: entered here by itself it has no car and fails.)  "The Tunnel" sets him down by the new house (start_at): one is enough.
const STAY = [['ch04_escort_to_varanavata', 'the_house', spots], ['ch04_prep_digging_tools', 'carry', [[0, 0]]]];
const cases = STAY.flatMap(([id, stage, at]) => at.map(([dx, dy]) => [id, stage, dx, dy, true])).concat([['ch04_deed_the_tunnel', 'last_earth', 0, 0, false], ['ch04_prep_guard_watches', 'report', 0, 0, false]]);          // (the road of the last one is cut to 70 m from its goal: the game brings him on)
for (const [id, stage, dx, dy, stays] of cases) {
  const at = [OLD[0] + dx / 1000, OLD[1] + dy / 1000];
  const r = await page.evaluate(async ([id, stage, x, y]) => {
    const P = window.__preview, G = P.game._game, R = G.runner, sleep = (ms) => new Promise((q) => setTimeout(q, ms)), wait = async (f, ms) => { const t0 = performance.now(); while (!f() && performance.now() - t0 < ms) await sleep(200); return f(); };
    if (G.campaign && !R.missions[id]) await G.campaign.load(id);
    if (R.ctx) { R.dialogue.stopAll(); R.quit(); } R.start(id); G.endCine(true); R.enterStage(stage); await wait(() => G.cpHero && G.cpHero.stage === stage, 20000);
    if (!G.cpHero || G.cpHero.stage !== stage) return { why: 'no checkpoint' }; G.cpHero.pos = G.onGround(G.kmToF0({ x, y })); const saved = await P.ui.saveTo('manual_03'); R.dialogue.stopAll(); R.quit(); P.placeKm(7.7, 9.3, null, 0);
    const n0 = G.walledIn.counts.moved; P.ui.loadSlot('manual_03'); await sleep(1500);
    await wait(() => P.ui.mode() === 'play' && R.ctx && R.ctx.stageId === stage, 90000); await sleep(1500);
    // (the question waits until a scene is over, as in play: the scene is ended here, and what held the question is written down)
    const held = {}; await wait(() => { if (G.cine) { held.scene = 1; G.endCine(true); } if (G.walledIn.key !== null && G.clearingNear(G.heroF0(), 25)) held.houses = 1; return G.walledIn.key === null && !G.walledIn.to && !G.sys.dark; }, 60000); const answered = G.walledIn.key === null; await sleep(2000);
    const W = G.sys.ways, me = W.km(G.heroF0()); let ways = 0; for (let k = 0; k < 8; k++) { const w = W.planNow(me, { x: me.x + Math.cos(k * 0.785) * 0.06, y: me.y + Math.sin(k * 0.785) * 0.06 }, false); if (w && w.ok && !w.loose) ways++; }
    return { saved, stage: R.ctx && R.ctx.stageId, at: [+me.x.toFixed(4), +me.y.toFixed(4)], moved_m: +(Math.hypot(me.x - x, me.y - y) * 1000).toFixed(1), clear: G.solid ? G.solid.clearAt(G.state.pos, { self: G.state }) : null, ways, set_free: G.walledIn.counts.moved - n0, answered, held: Object.keys(held).join(' '), trace: G.walledIn.trace.slice() };
  }, [id, stage, ...at]);
  out.push([id.slice(5), stage, dx, dy, stays, r]); console.log('   ', JSON.stringify(out[out.length - 1])); fs.writeFileSync(path.join(OUT, `old_${stage}_${dx}_${dy}.png`), await page.screenshot());
}
check('every save made at the old place of the house of lac opens in the stage it was made in', out.every(([, st, , , , r]) => r.saved && r.stage === st), out.map(([m, , x, y, , r]) => [m, x, y, r.stage]));
check('the question whether he is shut in there was answered', out.every((o) => o[5].answered), out.map(([m, , x, y, , r]) => [m, x, y, r.answered, r.held]));
check('where the stage puts him nowhere he stands near the spot of the save, each on his own', out.every(([, , , , stays, r]) => !stays || r.moved_m < 50) && new Set(out.filter((o) => o[1] === 'the_house').map((o) => String(o[5].at))).size === spots.length, out.map(([m, , x, y, , r]) => [m, x, y, r.at, r.moved_m]));
check('and he can walk away from there: free, with a way out', out.every((o) => o[5].clear !== false && o[5].ways > 0), out.map(([m, , x, y, , r]) => [m, x, y, r.clear, r.ways, r.set_free]));
// and one of free play, with no mission that sets him down anew: he stands free, and gets 60 m away in some direction
const free = [];
for (const [dx, dy] of spots) free.push([dx, dy, await page.evaluate(async ([x, y]) => {
  const P = window.__preview, G = P.game._game, R = G.runner, sleep = (ms) => new Promise((q) => setTimeout(q, ms)); if (R.ctx) { R.dialogue.stopAll(); R.quit(); }
  const p = G.onGround(G.kmToF0({ x, y })); G.state.pos.copy(G.sceneOf(p)); const saved = await P.ui.saveTo('manual_04'); P.placeKm(7.66, 9.38, null, 0); const n0 = G.walledIn.counts.moved; P.ui.loadSlot('manual_04'); await sleep(1500);
  for (let t = 0; t < 90000 && P.ui.mode() !== 'play'; t += 300) await sleep(300); for (let t = 0; t < 30000 && (G.walledIn.key !== null || G.walledIn.to || t < 2500); t += 300) await sleep(300); await sleep(2500);
  const W = G.sys.ways, me = W.km(G.heroF0()); let ways = 0; for (let k = 0; k < 8; k++) { const w = W.planNow(me, { x: me.x + Math.cos(k * 0.785) * 0.06, y: me.y + Math.sin(k * 0.785) * 0.06 }, false); if (w && w.ok && !w.loose) ways++; }
  return { saved, at: [+me.x.toFixed(4), +me.y.toFixed(4)], moved_m: +(Math.hypot(me.x - x, me.y - y) * 1000).toFixed(1), clear: G.solid ? G.solid.clearAt(G.state.pos, { self: G.state }) : null, ways, set_free: G.walledIn.counts.moved - n0 }; }, [OLD[0] + dx / 1000, OLD[1] + dy / 1000])]);
check('a save of free play made there opens too, near that spot, free, with a way out', free.every(([, , r]) => r.saved && r.moved_m < 50 && r.clear !== false && r.ways > 0) && new Set(free.map((f) => String(f[2].at))).size === spots.length, free);
check('no page errors', !errs.length, errs.slice(0, 3)); await b.close(); s.close(); console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
