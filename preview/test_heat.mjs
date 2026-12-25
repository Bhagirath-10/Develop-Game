// Automatic check of the wanted level, Raja-danda (src/game/player/heat.js): a crime seen by others brings the town
// watch, a blow on a watchman raises the level, losing them brings it back to 0, yielding pays the fine (or a night in
// the cells), a watchman's last blow is "seized by the watch" (no death, no mission failure).
//   node preview/test_heat.mjs            (after: npm run build)
// Writes preview/out/heat/report.json and pictures of a chase; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { answer } from './awake.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'heat');
fs.mkdirSync(OUT, { recursive: true });
const R = { started: new Date().toISOString(), checks: [], errors: [], console: [], shots: [] };
let failed = false;
const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
page.setDefaultTimeout(240000);
page.on('pageerror', (e) => R.errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
try {
  await page.goto(`http://127.0.0.1:${port}/?q=low`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded with the game and the hero', loadErr.length === 0 && (await E(() => !!(window.__preview.hero && window.__preview.game && window.__preview.game.heat))), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const H = () => E(() => window.__preview.game.heat.state());
  const until = async (what, fn, ms = 90000) => {
    const end = Date.now() + ms * (process.env.CI ? 3 : 1);
    for (;;) { const s = await H(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, s); return s; } await frames(1); }
  };
  const shot = async (file, note) => { await frames(2); const f = path.join(OUT, `${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); };
  const click = async () => { await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.up(); };
  const key = async (k) => { if (/^Digit/.test(k)) await answer(page, k.slice(5)); else await page.keyboard.press(k); await frames(2); };
  await E(() => { const st = window.__preview.state(); window.__home = { x: st.x_km, y: st.y_km }; });
  const home = async () => { await E(() => { const P = window.__preview; P.teleportKm(window.__home.x, window.__home.y); P.face(0); P.setView('follow'); }); await frames(3); };
  await frames(6);

  // ---------------------------------------------------------------- 1. a townsman struck in front of others
  step('strike a person');
  let s = await H();
  check('no heat at the start, the marks hidden', s.level === 0 && !(s.hud && s.hud.on), s);
  const walkers = await E(() => window.__preview.hero.walkers());
  check('people stand about to see it', walkers.length >= 2, walkers);
  const who = await E(() => window.__preview.hero.goToWalker(0, 0.9)); await frames(3);
  for (let k = 0; k < 4 && (await H()).level < 1; k++) { await click(); await frames(8); }
  s = await until('the level rises after a seen blow', (x) => x.level >= 1, 60000);
  check(`striking ${who} in view of others: level 1, the crime seen`, s.level >= 1 && s.log.some((l) => l === 'strike_person seen'), { level: s.level, log: s.log, shout: s.shout });
  s = await until('watchmen come', (x) => x.guards.filter((g) => !g.down).length >= 2, 60000);
  const spawns = s.log.filter((l) => l.startsWith('spawn'));
  check('two watchmen come for level 1, 30-70 m off and out of the camera\'s view', s.guards.length >= 2 && spawns.length >= 2 && spawns.every((l) => { const m = Number(l.split(' ')[1]); return m >= 30 && m <= 70 && l.endsWith('unseen'); }), { spawns, guards: s.guards });
  s = await until('the HUD shows one staff', (x) => x.hud && x.hud.on && x.hud.filled === 1, 20000);
  check('the HUD: one staff of five filled', s.hud && s.hud.on && s.hud.filled === 1, s.hud);

  // ---------------------------------------------------------------- 2. the chase: they see him and run at him
  step('chase');
  s = await until('a watchman sees the hero and runs at him', (x) => x.seen && x.guards.some((g) => g.sees && g.dist < 20), 120000);
  check('chased: a watchman sees the hero (the marks solid)', s.seen && s.guards.some((g) => g.sees) && s.hud && !s.hud.unseen, { seen: s.seen, guards: s.guards, hud: s.hud });
  await E(() => window.__preview.game.heat.faceGuard()); await frames(3);
  await shot('chase', 'the watch running at the hero; the staff marks under the minimap, red dots on it');

  // ---------------------------------------------------------------- 3. a blow on a watchman
  step('strike a watchman');
  const lv0 = (await H()).level;
  await E(() => window.__preview.game.heat.guardTo(1.3)); await frames(2);
  await key('KeyQ');
  for (let k = 0; k < 4 && (await H()).level <= lv0; k++) { await E(() => window.__preview.game.heat.faceGuard()); await click(); await frames(8); }
  s = await until('the level rises after striking the watch', (x) => x.level > lv0, 60000);
  check('striking a watchman: level 2 at least (strike_guard)', s.level >= 2 && s.log.includes('strike_guard seen'), { before: lv0, level: s.level, log: s.log });
  await until('more watchmen come for the higher level', (x) => x.guards.filter((g) => !g.down).length >= 3, 60000);
  await E(() => window.__preview.game.heat.faceGuard()); await frames(3);
  await shot('chase_level2', 'level 2: three watchmen; two staves filled');

  // ---------------------------------------------------------------- 4. yield: pay the fine
  step('yield, pay the fine');
  await E(() => { window.__preview.game.heat.setMoney(10); window.__preview.game.heat.setHp(100); });
  const d0 = (await E(() => window.__preview.hero.state())).dharma;
  await E(() => window.__preview.game.heat.guardTo(1.8)); await frames(2);
  s = await until('the yield is offered next to a watchman', (x) => x.canYield || x.parley, 20000);
  const ctxWord = (await E(() => window.__preview.hero.state())).context;
  check('next to a watchman the context button is Yield', ctxWord === 'yield' || !!s.parley, ctxWord);
  await key('KeyE');
  s = await until('the yield box', (x) => !!x.parley, 20000);
  const lvY = s.level;
  check('the yield box: pay the fine, a bribe (level 2), run', s.parley && s.parley.includes('fine') && s.parley.includes('run') && (lvY > 2 || s.parley.includes('bribe')), s.parley);
  await shot('yield', 'the yield box next to a watchman');
  await key('Digit1');
  s = await until('the fine paid, the level 0', (x) => x.level === 0, 20000);
  const d1 = (await E(() => window.__preview.hero.state())).dharma;
  check(`the fine paid: ${lvY} nishka, level 0, Dharma +1`, s.level === 0 && Math.abs(s.money - (10 - lvY)) < 1e-6 && d1 === d0 + 1 && s.log.includes('fined'), { money: s.money, level: s.level, dharma: [d0, d1], log: s.log });
  s = await until('the watch walks off', (x) => x.guards.every((g) => g.mode === 'leave' || g.down), 10000);
  check('the watch walks off (no longer foes)', s.guards.every((g) => g.mode === 'leave' ? g.task === null : g.down), s.guards);

  // ---------------------------------------------------------------- 5. busted: the last blow is "seized by the watch"
  step('busted');
  await home();
  await E(() => window.__preview.game.heat.crime('strike_guard'));
  s = await until('watchmen come again', (x) => x.level >= 2 && x.guards.some((g) => g.mode !== 'leave' && !g.down && g.loaded), 60000);
  await E(() => { const h = window.__preview.game.heat; h.setMoney(3); h.setHp(4); h.guardTo(1.5); });
  const mBefore = await E(() => window.__preview.game.state().mission);
  s = await until('seized by the watch', (x) => x.log.includes('busted') && x.level === 0 && !x.busting, 60000);
  const gs = await E(() => window.__preview.game.state());
  check('seized: no death, prana 60 (then it heals as ever), fined all up to 2 per level, level 0, the watch gone', s.level === 0 && s.hp >= 60 && s.hp <= 72 && s.money === 0 && s.guards.length === 0 && !gs.fail && gs.mission === mBefore, { hp: s.hp, money: s.money, guards: s.guards.length, fail: gs.fail, mission: [mBefore, gs.mission], log: s.log });

  // ---------------------------------------------------------------- 6. escape: far away and out of sight
  step('escape');
  await home();
  await E(() => window.__preview.game.heat.crime('strike_person', true));
  s = await until('level 1 again', (x) => x.level === 1, 20000);
  await until('the watch comes', (x) => x.guards.filter((g) => !g.down).length >= 1, 60000);
  await E(() => { const P = window.__preview; P.teleportKm(window.__home.x + 0.22, window.__home.y + 0.05); P.setView('follow'); });
  await frames(3);
  s = await until('unseen: the marks flash', (x) => !x.seen && x.hud && x.hud.unseen, 30000);
  check('out of their sight the marks flash, the search area is round the last-seen place', !s.seen && s.hud.unseen && s.lastSeen > s.searchRadius, { seen: s.seen, hud: s.hud, lastSeen: s.lastSeen, searchRadius: s.searchRadius });
  await shot('search', 'unseen: the staff flashes, the red search area on the minimap');
  const tLose = Date.now();
  s = await until('the watch loses him', (x) => x.level === 0, 180000);
  check(`lost them: level 0 (18 s unseen at level 1, twice as fast outside the search area)`, s.level === 0 && s.log.includes('lost') && !(s.hud && s.hud.on), { secs: Math.round((Date.now() - tLose) / 1000), log: s.log, hud: s.hud });

  // ---------------------------------------------------------------- 7. yield with no money: a night in the cells
  step('cells');
  await home();
  await E(() => window.__preview.game.heat.crime('strike_person', true));
  await until('the watch comes', (x) => x.level === 1 && x.guards.some((g) => g.mode !== 'leave' && !g.down), 60000);
  await E(() => { const h = window.__preview.game.heat; h.setMoney(0); h.setHp(100); h.guardTo(1.8); });
  const items0 = await E(() => JSON.stringify(window.__preview.hero.state().items));
  const day0 = (await H()).day;
  await until('the yield is offered', (x) => x.canYield, 20000);
  await key('KeyE');
  s = await until('the yield box (no money)', (x) => !!x.parley, 20000);
  check('no money: no bribe offered', !s.parley.includes('bribe'), s.parley);
  await key('Digit1');
  s = await until('a night in the cells', (x) => x.log.includes('cells') && x.level === 0 && !x.busting && x.hour >= 6 && x.hour < 6.5, 20000);
  const items1 = await E(() => JSON.stringify(window.__preview.hero.state().items));
  check('a night in the cells: morning, the next day, the things kept, level 0', s.level === 0 && s.hour >= 6 && s.hour < 6.5 && s.day > day0 && items0 === items1 && s.guards.length === 0, { hour: s.hour, day: [day0, s.day], items: items1 === items0 });

  // ---------------------------------------------------------------- 8. the page
  await frames(4);
  check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
} catch (e) {
  check('the test ran to the end', false, String(e && e.stack || e));
}
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(R, null, 2));
console.log(`${R.checks.filter((c) => c.ok).length} / ${R.checks.length} checks passed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
