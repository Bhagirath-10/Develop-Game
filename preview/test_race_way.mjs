// The player stands with his team in a rival's way, nose to nose, in the race of the new city: the rival backs off and comes round
// him; he drove through him (both teams 1.4 m in each other for 1.6 s).  The rule itself is judged without a browser in
// test_ways.mjs; here the real bodies on the real ground, with the overlap detector, and pictures in out/race_way.
//   node test_race_way.mjs      (after: npm run build)
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'race_way'); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(d)}`); };
const ID = 'ch06_race_of_the_new_city', AT = 70, s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 440 } })).newPage(); page.setDefaultTimeout(400000); const errs = []; page.on('pageerror', (e) => errs.push(String(e))); const E = (f, a) => page.evaluate(f, a), shot = (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) });
await page.goto(`http://127.0.0.1:${s.address().port}/?q=low&skipintro=1&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 100 });
await E(async (i) => { const W = window.__preview, g = W.game._game; if (g.runner.busy) g.runner.quit(); W.game.campaign().jumpToMission(i, {}); await g.campaign.load(i); }, ID); await page.waitForTimeout(1500);
await E((i) => { const g = window.__preview.game._game; if (!g.runner.busy) { g.def = g.campaign.defs.get(i) || g.def; g.runner.missions[i] = g.runner.missions[i] || g.def; g.runner.start(i); } g.endCine(true); g.runner.dialogue.stopAll(); g.runner.enterStage('at_the_start'); }, ID); await page.waitForTimeout(9000);
await E(() => { const g = window.__preview.game._game; g.endCine(true); g.runner.dialogue.stopAll(); g.placeHero(g.onGround(g.kmToF0(g.location('loc_ip_race_line'))), Math.PI); g.runner.enterStage('the_race'); }); await page.waitForTimeout(3000);
await E(() => { const g = window.__preview.game._game; g.endCine(true); g.runner.dialogue.stopAll(); }); await page.waitForFunction(() => { const r = window.__preview.game._game.sys.race; return r && r.lanes && r.lanes.cars.size > 2; }); await shot('0_start');
// he stands in the first rival's lane, his horses toward him; the race's own clock goes on
const put = await E((at) => { const P = window.__preview, g = P.game._game, r = g.sys.race, L = r.lanes, M = g.c.heroControls.mount, F = L.at(at), v = r.rivals[0], p = g.onGround(g.root.position.clone().set(F.p.x + F.sx * v.lane, 0, F.p.z + F.sz * v.lane)), yaw = Math.atan2(-F.x, -F.z); if (!M.driving) return null;
  g.placeHero(p, yaw); M.chariot.pos.copy(g.sceneOf(p)); M.chariot.yaw = yaw; M.chariot.speed = 0; g.state.camYaw = yaw + 0.9; const pr = P.solidProbe(); pr.reset(); pr.start(); window.__w = { back: 0, passed: 0, m0: v.m, thru: 0 };
  const f = L.drive.bind(L); L.drive = (rv, ...a) => { const q = f(rv, ...a), w = window.__w; if (rv === v) { if (rv.back > 0) w.back++; if (rv.thru > 0) w.thru++; w.m = rv.m; w.lane = rv.lane; w.round = !!rv.round; if (rv.m > at + 9 && !w.passed) w.passed = r.t; if (rv.m > at - 12 && !w.met) w.met = r.t; if ([rv.m > at - 16, rv.back > 0, rv.round && !(rv.back > 0) && rv.m > at - 4, w.passed][w.n || 0]) { w.n = (w.n || 0) + 1; g.timeScale = 0; } } return q; }; return { m: Math.round(v.m), lane: v.lane }; }, AT);
check('he sits on his chariot in the race', !!put, put);
if (put) {
  // (the game stands still for each picture: a slow machine draws one a second, and he was past before it was taken)
  for (const [k, n] of ['1_he_comes', '2_he_backs_off', '3_he_comes_round', '4_past'].entries()) {
    const there = await page.waitForFunction((i) => window.__w.n > i, k, { timeout: 180000, polling: 50 }).catch(() => null); if (!there) { console.log('  not seen:', n); break; } await page.waitForTimeout(1500); await shot(n); await E(() => { window.__preview.game._game.timeScale = 1; });
  }
  const w = await E(() => window.__w), r = await E(() => window.__preview.solidProbe().stop().report(5)), cars = (r.events || []).filter((e) => e.type === 'mount/mount' && e.cm > 10);
  check('the rival backs off and comes past him, not through him', w.passed > 0 && !w.thru, { back: w.back, through: w.thru, seconds: +(w.passed - w.met).toFixed(1) }); check('no team stands in another', !cars.length, cars.map((e) => [e.names, e.cm, e.s]));
}
check('no page error', !errs.length, errs); await b.close(); s.close(); console.log(bad ? `RACE WAY: ${bad} FAILED` : 'RACE WAY: ALL PASSED'); process.exit(bad ? 1 : 0);
