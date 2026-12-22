// The medals' tallies in the real page (src/game/tallies.js), one mission each of chapters 4, 5 and 6, played with the
// real keys and the real body (the rules of every family: test_tallies.mjs, without a browser):
//   - ch04_purochanas_mule_car: the car driven into a wall breaks a jar (the counter, the word on the screen); a retry from
//     the checkpoint gives it back;
//   - ch05_the_bow_contest: a man of the crowd struck with the fist in the hold of the crowd: the flag is set;
//   - ch06_picket_at_the_fire: he walks about in the barley: nothing; he goes far off: the flag is set, once.
//   cd preview && npm run build && node test_tallies_live.mjs        Pictures: preview/out/tallies_live/.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'tallies_live'); fs.mkdirSync(OUT, { recursive: true });
const SLOW = process.env.CI ? 3 : 1, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0, failed = 0; const check = (what, ok, d) => { n++; if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const server = await serve(Number(process.env.PORT || 0));
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 360 } }); page.setDefaultTimeout(240000 * SLOW);
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
const E = (fn, a) => page.evaluate(fn, a);
const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k); };
const until = async (fn, ms = 60000) => { const end = Date.now() + ms * SLOW; for (;;) { const v = await E(fn).catch(() => null); if (v) return v; if (Date.now() > end) return null; await frames(1); } };
const shot = async (f) => { await frames(2); await page.screenshot({ path: path.join(OUT, f + '.png') }); };
const look = () => E(() => { const g = window.__preview.game._game, c = g.runner.ctx; return { state: g.runner.state, stage: c && c.stageId, log: g.tallies.log.slice(-4), jars: c && c.counters.get('jars_broken') || 0, struck: g.flags.get('ch05.struck_crowd') || false, left: g.flags.get('ch06.left_the_field') || false, toast: [...document.querySelectorAll('[class*=toast]')].map((x) => x.textContent).join('|').slice(0, 120) }; });
// a mission at one of its stages, the talk skipped
const stage = async (id, at) => {
  const ok = await E(async ([mid, st]) => {
    const P = window.__preview, g = P.game._game, cam = g.campaign;
    if (g.runner.busy) { g.runner.dialogue.stopAll(); g.runner.quit(); } g.hud.failScreen(null); g.failInfo = null; g.endCine(true);
    cam.jumpToMission(mid); const def = await cam.load(mid); cam.register(def); g.triggers.missions[mid] = def; g.def = def; P.ui.skipToPlay();
    if (!g.triggers.accept(mid)) return false; g.endCine(true); g.runner.dialogue.stopAll(); g.runner.enterStage(st); return g.runner.ctx.stageId === st;
  }, [id, at]);
  check(`${id}: at ${at}`, ok); await frames(4);
  for (let i = 0; i < 6; i++) { await E(() => { const g = window.__preview.game._game; if (g.runner.dialogue.current && !g.choice) g.bus.emit('SkipConversation', {}); }); await frames(2); }
};
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&title=0&events=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
  await E(() => window.__preview.ui.skipToPlay());

  // chapter 5: a blow on a man of the crowd
  await stage('ch05_the_bow_contest', 'hold_the_crowd');
  let s = await look(); check('ch05: nothing counted at the start', !s.struck, s);
  const who = await until(() => {
    const g = window.__preview.game._game, h = g.c.heroControls, me = g.heroF0();
    const l = [...g.npcs.values()].filter((x) => !x.gone && !x.down && x.pos && !g.sys.isFoe(x)).sort((a, b) => a.pos.distanceTo(me) - b.pos.distanceTo(me)); const m = l[0]; if (!m) return null;
    const p = m.pos.clone(); p.x += 0.9; g.onGround(p); g.placeHero(p, -Math.PI / 2); h.weapons.select && h.weapons.select('fists'); return m.localId || m.id;
  });
  check('ch05: a man of the crowd in reach', !!who, who);
  for (let i = 0; i < 8 && !(await look()).struck; i++) { await page.mouse.move(400, 180); await page.mouse.down(); await sleep(60); await page.mouse.up(); await frames(8); }
  s = await look(); check('ch05: struck with the fist: the medal is lost', s.struck, s); await shot('ch05_struck');

  // chapter 6: the barley left
  await stage('ch06_picket_at_the_fire', 'sparks');
  const step = (m) => E((d) => { const g = window.__preview.game._game; const o = g.runner.tracker.active.find((x) => x.def.id === 'beat_sparks'); const id = o.def.target; const pos = g.npcs.get(id)?.pos || g.props.get('mission:' + id)?.pos || [...g.props.values()].find((x) => x.localId === id)?.pos; const c = o.ctx.playerDistanceTo(id); if (pos) { const p = pos.clone(); p.x += d; g.onGround(p); g.placeHero(p); } return { c, pos: !!pos }; }, m);
  let at = await step(4); await frames(6); at = await step(15); await frames(8); s = await look(); check('ch06: within the barley nothing is counted', !s.left && at.pos, { ...s, at });
  await step(70); await frames(10); s = await look(); check('ch06: gone 70 m off: the medal is lost, told on the screen', s.left, s); await shot('ch06_left');

  // chapter 4: the car against a wall
  await stage('ch04_purochanas_mule_car', 'drive');
  await until(() => { const m = window.__preview.game._game.c.heroControls.mount; if (!m.driving && !m.asked) { m.asked = true; m.missionVehicle('obj_mule_car'); } return m.driving; }, 30000);
  s = await E(() => { const m = window.__preview.game._game.c.heroControls.mount; return { driving: m.driving, car: !!m.chariot }; }); check('ch04: he drives the car', s.driving, s);
  const wall = await E(() => {                 // the nearest wall ahead of some heading; the car is turned to it with a run-up of 25 m
    const g = window.__preview.game._game, h = g.c.heroControls, x = h.mount.chariot; const V = x.pos.constructor;
    for (const [px, pz] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30], [60, 0], [0, 60], [-60, 0], [0, -60]]) for (let k = 0; k < 16; k++) {
      const y = k * Math.PI / 8, f = new V(Math.sin(y), 0, Math.cos(y)), p = x.pos.clone().add(new V(px, 0, pz)); if (!h.wallAhead(p, f, 40) || h.wallAhead(p, f, 20)) continue;
      x.pos.copy(p); x.yaw = y; g.state.pos.copy(p); g.state.yaw = y; return { px, pz, k };
    } return null;
  });
  check('ch04: a wall to drive at', !!wall, wall);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('KeyW'); await frames(2); }
  await page.waitForFunction(() => (window.__preview.game._game.runner.ctx?.counters.get('jars_broken') || 0) > 0, null, { timeout: 90000 * SLOW }).catch(() => {});
  s = await look(); check('ch04: the car into the wall: a jar is broken', s.jars > 0, s); await shot('ch04_jar');
  await E(() => { const g = window.__preview.game._game; g.runner.failMission('test', 'test', false); }); await frames(3);
  await E(() => { const g = window.__preview.game._game; g.hud.failScreen(null); g.failInfo = null; g.runner.retry(); }); await frames(4);
  s = await look(); check('ch04: tried again from the checkpoint: the jars are whole', s.jars === 0 && s.state === 'stage', s);
  check('no page errors', !errors.length, errors);
} catch (e) { failed++; console.log('FAIL the test stopped: ' + (e.stack || e)); await page.screenshot({ path: path.join(OUT, 'error.png') }).catch(() => {}); }
await browser.close(); server.close();
console.log(`${failed ? 'FAILED' : 'PASSED'}: ${n - failed} of ${n} checks`); process.exit(failed ? 1 : 0);
