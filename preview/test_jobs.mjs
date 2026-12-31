// Automatic check of the side activities of free roam (src/game/activities.js): each one started through its own
// spot (the prompt, E and the wager board by real keys), finished through the test hooks (the courier's place, the
// bout's blows, the bow by the real mouse, the race's marks, the dasyu's defeat), the pay in the purse, the record kept
// and written to the save, giving up by Esc twice and by walking off, nothing starting while a story mission runs.
//   node preview/test_jobs.mjs            (after: npm run build)
// Writes preview/out/jobs/report.json and pictures; exits with 1 on a failed check or a page error.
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
const OUT = path.join(HERE, 'out', 'jobs');
fs.mkdirSync(OUT, { recursive: true });
const report = { started: new Date().toISOString(), checks: [], errors: [], console: [], shots: [] };
let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SLOW = process.env.CI ? 3 : 1;

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') report.console.push(m.text()); });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/?q=low&autosave=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded', loadErr.length === 0 && (await E(() => !!(window.__preview.game && window.__preview.game.jobs()))), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const J = () => E(() => window.__preview.game.jobs().state());
  const jobs = (fn, ...a) => E(([f, args]) => window.__preview.game.jobs()[f](...args), [fn, a]);
  const until = async (what, fn, ms = 90000) => {
    const end = Date.now() + ms * SLOW;
    for (;;) { const s = await J(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, s); return s; } await frames(1); }
  };
  const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const shot = async (file, note) => { await frames(2); const f = path.join(OUT, `${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push({ file: path.relative(HERE, f), note }); };
  const key = async (k) => { if (/^Digit/.test(k)) await answer(page, k.slice(5)); else await page.keyboard.press(k); await frames(2); };
  // JOBS_BUSY=4500: every frame holds the page for so long from the first menu's opening to its answer (a machine that is busy with
  // its first pictures); the test ends when that answer is taken
  const BUSY = Number(process.env.JOBS_BUSY || 0);
  const money = () => E(() => window.__preview.game._game.money);

  // the rest of the world streams in after the start: on a slow runner its frames take many seconds each, and the people
  // of a spot come after 6 s of game time; the test starts once it is all there
  await page.waitForFunction(() => !window.__preview.streaming, null, { timeout: 600000, polling: 1000 });
  await frames(4);
  await E(() => { const g = window.__preview.game._game; g.money = 20; window.__preview.game.campaign().events(false); });

  // ---------------------------------------------------------------- the spots on the map
  let s = await until('five side blips', (x) => x.blips.length === 5);
  check('each activity has its own side blip, letter and label', s.blips.every((b) => b.kind === 'side' && b.letter && b.label) && new Set(s.blips.map((b) => b.letter)).size === 5, s.blips);

  // ---------------------------------------------------------------- 1. courier: E at the palagala, the leaf to its place
  step('courier');
  await jobs('goTo', 'courier');
  s = await until('courier offered at its spot', (x) => x.offered === 'courier' && /Courier|courier/.test(x.prompt || ''));
  await until('the palagala stands at the gate', (x) => x.people.includes('courier'), 120000);
  if (BUSY) await E((ms) => { window.__busy = true; const f = () => { const e = performance.now() + ms; while (performance.now() < e); if (window.__busy) requestAnimationFrame(f); }; requestAnimationFrame(f); }, BUSY);
  await key('KeyE');
  s = await until('the board opens on E', (x) => x.menu && x.menu[0] === 'go:0');
  await key('Digit1');
  s = await until('courier run started with a timer', (x) => x.run && x.run.kind === 'courier' && x.timer > 0 && x.objective);
  if (BUSY) { check(`held for ${BUSY} ms in every frame: the menu's button wakes and takes the 1`, !!s.run, s.run); await E(() => { window.__busy = false; }); await browser.close(); server.close(); console.log(failed ? 'FAILED' : 'PASSED: the busy menu'); process.exit(failed ? 1 : 0); }
  check('courier: a named place and a time limit', !!s.run.to && s.run.left > 30, s.run);
  await shot('1_courier_run', 'courier: the HUD timer and the place to go');
  const m0 = await money();
  await jobs('toTarget');
  s = await until('courier delivered', (x) => !x.run && x.card && x.card.kind === 'courier');
  // (the pay: by speed, and the metal's bonus on top, activities_twists.js)
  check('courier: delivered, paid by speed', s.card.won && s.card.pay - s.card.bonus >= 1 && s.card.pay - s.card.bonus <= 3 && Math.abs((await money()) - m0 - s.card.pay) < 0.011, { card: s.card, money: await money() });
  check('courier: record kept', s.rec.courier.runs === 1 && Object.keys(s.rec.courier.best).length === 1, s.rec.courier);
  await shot('2_courier_card', 'courier: the result card with the best time');

  // ---------------------------------------------------------------- 2. malla-yuddha: a wager of 2, fists only
  step('malla');
  await jobs('goTo', 'malla');
  await until('the wrestler stands in the arena', (x) => x.people.includes('malla'), 60000);
  s = await until('wrestling offered', (x) => x.offered === 'malla');
  await key('KeyE');
  s = await until('wager board', (x) => x.menu && x.menu.includes('go:2'));
  { const q = await E(() => document.querySelector('#game-ui .g-choices .g-asked')?.textContent || ''); check('the board says what the work is, over the bets', /^Wrestling bout: \S+/.test(q), q); }
  const m1 = await money();
  await key('Digit2');
  s = await until('bout started', (x) => x.run && x.run.kind === 'malla');
  check('malla: the wager is laid', Math.abs((await money()) - (m1 - 2)) < 0.011, await money());
  await frames(6);
  await shot('3_malla_bout', 'malla-yuddha: the bout in the arena');
  for (let i = 0; i < 12 && (await J()).run; i++) { await jobs('hitOpponent', 40); await frames(2); }
  s = await until('bout won', (x) => !x.run && x.card && x.card.kind === 'malla');
  check('malla: won, the pot paid (prize 2 + twice the wager, and the metal\'s bonus)', s.card.won && s.card.pay - s.card.bonus === 6 && Math.abs((await money()) - (m1 - 2 + s.card.pay)) < 0.011, { card: s.card, money: await money() });
  check('malla: record kept', s.rec.malla.wins === 1 && s.rec.malla.best != null, s.rec.malla);

  // ---------------------------------------------------------------- 3. archery: five arrows by the real mouse
  step('archery');
  await jobs('goTo', 'archery');
  s = await until('archery offered', (x) => x.offered === 'archery');
  await key('KeyE'); await until('wager board', (x) => !!x.menu);
  check('the card of the last work is gone when the next board opens (it lay over the answers)', await E(() => !document.querySelector('.g-jobcard.on')));
  await key('Digit1');
  s = await until('archery round started', (x) => x.run && x.run.kind === 'archery' && x.run.rival > 0);
  for (let i = 1; i <= 5; i++) {
    await E((n) => window.__preview.game.aimAt(n), ((i - 1) % 3) + 1);
    await frames(2);
    await page.mouse.move(640, 360); await page.mouse.down();
    await page.waitForFunction(() => { const a = window.__preview.game.state().arch; return a && a.draw >= 0.95; }, null, { timeout: 120000 * SLOW });
    await page.mouse.up(); await frames(3);
    if (i === 3) await shot('4_archery', 'archery contest: the score against the range archer');
    await page.waitForFunction(() => { const a = window.__preview.game.state().arch; return !a || a.inFlight === 0; }, null, { timeout: 120000 * SLOW });
  }
  await E(() => window.__preview.game.clearAim());
  s = await until('archery round over', (x) => !x.run && x.card && x.card.kind === 'archery');
  // (a gust comes across the range after the second arrow: the last three drift, so 30 and up)
  check('archery: rings scored, the rival beaten, prize paid', s.card.won && s.rec.archery.best >= 30 && s.card.pay - s.card.bonus === 2, { card: s.card, rec: s.rec.archery });

  const road = await jobs('routeBlocked');
  check('the race road from the start line to the turning post is open ground', road && road.blocked === 0, road);
  // ---------------------------------------------------------------- 4. horse race: the horse, the countdown, the marks
  step('race');
  await E(() => window.__preview.hero._h.mount.spawnHorse());
  await page.waitForFunction(() => !!window.__preview.hero._h.mount.horse, null, { timeout: 120000 });
  await E(() => { const h = window.__preview.hero._h; h.mount.horse.pos.copy(h.state.pos).add({ x: 1.6, y: 0, z: 0 }); h.mount.horse.state = 'waiting'; h.mount.mount(); });
  await frames(3);
  await jobs('goTo', 'race');
  s = await until('race offered on horseback', (x) => x.offered === 'race');
  await key('KeyE'); await until('wager board', (x) => !!x.menu);
  const m3 = await money();
  await key('Digit3');                                       // the wager of 5
  s = await until('race: countdown, then go', (x) => x.run && x.run.kind === 'race' && x.run.stage === 'go' && x.horse, 120000);
  check('race: wager of 5 laid', Math.abs((await money()) - (m3 - 5)) < 0.011, await money());
  await frames(30);
  await shot('5_race', 'horse race: the suta on his horse beside the hero');
  await jobs('toTarget'); await frames(2);
  s = await until('race: turning post passed', (x) => x.run && x.run.next === 1);
  await jobs('toTarget');
  s = await until('race won', (x) => !x.run && x.card && x.card.kind === 'race');
  check('race: won, pot paid (prize 3 + twice 5, and the metal\'s bonus)', s.card.won && s.card.pay - s.card.bonus === 13 && Math.abs((await money()) - (m3 - 5 + s.card.pay)) < 0.011, { card: s.card, money: await money() });
  check('race: best time kept', s.rec.race.best != null && s.rec.race.wins === 1, s.rec.race);
  // a race lost: the suta home first
  await key('KeyE'); s = await until('board again', (x) => !!x.menu);
  await key('Digit1');
  s = await until('second race running', (x) => x.run && x.run.kind === 'race' && x.run.stage === 'go', 120000);
  await jobs('rivalTo', 5000);
  s = await until('race lost when the suta is home first', (x) => !x.run && x.card && x.card.kind === 'race' && !x.card.won);
  await E(() => window.__preview.hero._h.mount.dismount(true));

  // ---------------------------------------------------------------- 5. giving up: Esc twice, and walking off
  step('abandon');
  await jobs('goTo', 'courier');
  await until('courier offered again', (x) => x.offered === 'courier');
  await key('KeyE'); await until('board', (x) => !!x.menu); await key('Digit1');
  await until('courier running', (x) => x.run && x.run.kind === 'courier');
  await key('Escape');
  s = await J();
  check('first Esc only asks (no pause menu)', s.run && (await E(() => window.__preview.ui.mode())) === 'play', { run: s.run, mode: await E(() => window.__preview.ui.mode()) });
  await key('Escape');
  s = await until('second Esc gives the run up', (x) => !x.run && x.card && /Gave up/.test(x.card.res));
  check('given up cleanly: no timer, no target, blips back', s.timer === null && !s.blips.some((b) => b.id === 'job:target'), s);
  await jobs('goTo', 'malla');
  await until('wrestling offered again', (x) => x.offered === 'malla');
  const m5 = await money();
  await key('KeyE'); await until('board', (x) => !!x.menu); await key('Digit2');
  await until('bout running', (x) => x.run && x.run.kind === 'malla');
  await jobs('goTo', 'malla', 60);
  s = await until('walking off the ring gives the bout up', (x) => !x.run && x.card && /left/.test(x.card.res));
  check('the wager is lost on giving up, the bout is over', Math.abs((await money()) - (m5 - 2)) < 0.011 && !(await E(() => window.__preview.hero.state().spars.some((x) => !x.over))), { money: await money() });

  // on a phone there is no Esc: the pause menu has the way out
  await jobs('goTo', 'courier'); await until('courier offered a third time', (x) => x.offered === 'courier');
  await key('KeyE'); await until('board', (x) => !!x.menu); await key('Digit1');
  await until('courier running', (x) => x.run && x.run.kind === 'courier');
  await page.locator('[data-ui="pausebtn"], .ui-pausebtn').first().evaluate((b) => b.click()); await page.waitForSelector('.pz-list [data-ui="resume"]', { timeout: 60000 });
  const row = await page.evaluate(() => { const b = document.querySelector('.pz-list [data-ui="leave"]'); if (b) b.click(); return !!b; });
  if (row) { await page.waitForSelector('[data-ui="modal_yes"]', { timeout: 60000 }); await page.evaluate(() => document.querySelector('[data-ui="modal_yes"]').click()); }
  s = row ? await until('"Leave this work" in the pause menu gives it up', (x) => !x.run && x.card && /Gave up/.test(x.card.res)) : await J();
  check('the pause menu has "Leave this work" while a job runs, and it ends it', row && !s.run && (await E(() => window.__preview.ui.mode())) === 'play', { row, run: s.run });

  // ---------------------------------------------------------------- 5b. beaten by the bandit: the bounty is over as he gets up (he fell again and again between the same three men)
  step('bounty lost');
  await jobs('goTo', 'bounty', 25);
  await until('the bandit\'s camp', (x) => x.run && x.run.kind === 'bounty', 60000);
  await E(() => { const g = window.__preview.game._game; g.sys.origHurt ? g.sys.origHurt(999) : g.sys.hurtHero(999); });
  s = await until('beaten: the bounty ends', (x) => !x.run && x.card && x.card.kind === 'bounty', 60000);
  check('beaten by the bandit: the bounty is lost, the camp is gone, he is on his feet', !s.card.won && await E(() => { const g = window.__preview.game._game; return g.sys.heroHp > 0 && ![...g.npcs.values()].some((n) => /bounty|vrika|dasyu/i.test(n.id) && !n.gone); }), s.card);
  await E(() => { const g = window.__preview.game._game; g.sys.heroHp = 100; g.jobs.cool.bounty = 0; });
  // ---------------------------------------------------------------- 6. bounty: the dasyu's camp, taken alive to the gate
  step('bounty');
  await jobs('goTo', 'bounty', 25);
  s = await until('bounty starts at the camp', (x) => x.run && x.run.kind === 'bounty', 60000);
  await frames(20);
  await shot('6_bounty', 'bandit bounty: the dasyu at his camp');
  for (let i = 0; i < 6 && (await J()).run?.stage === 'fight'; i++) { await jobs('hitDasyu', 25); await frames(3); }
  s = await until('the dasyu is bound and follows', (x) => x.run && x.run.stage === 'bring');
  const m6 = await money();
  await jobs('toTarget');
  s = await until('the dasyu brought to the gate', (x) => !x.run && x.card && x.card.kind === 'bounty', 60000);
  check('bounty: paid 8 alive (and the metal\'s bonus), Dharma and standing up', s.card.won && s.card.pay - s.card.bonus === 8 && Math.abs((await money()) - m6 - s.card.pay) < 0.011 && s.rec.bounty.alive === 1 && s.standing > 0, { card: s.card, rec: s.rec.bounty, standing: s.standing, dharma: s.dharma });
  check('bounty: the camp waits a while before a new dasyu', !s.blips.some((b) => b.id === 'job:bounty'), s.blips);

  // ---------------------------------------------------------------- 7. the records in the save (autosave after a run)
  step('save');
  await page.waitForFunction(() => Object.keys(localStorage).filter((k) => /^rathayuga\.save\.auto_\d+$/.test(k)).some((k) => { try { return JSON.parse(localStorage.getItem(k)).body.jobs.rec.bounty.alive === 1; } catch { return false; } }), null, { timeout: 60000 });
  await frames(4);
  const saved = await E(() => {
    const keys = Object.keys(localStorage).filter((k) => /^rathayuga\.save\.auto_\d+$/.test(k));
    const all = keys.map((k) => JSON.parse(localStorage.getItem(k))).filter((x) => x && x.body && x.body.jobs);
    all.sort((a, b) => (b.body.jobs.rec.bounty.taken + b.body.jobs.rec.race.races) - (a.body.jobs.rec.bounty.taken + a.body.jobs.rec.race.races));
    return all[0] ? all[0].body.jobs : null;
  });
  check('the save keeps the records', saved && saved.rec.courier.runs >= 1 && saved.rec.malla.wins === 1 && saved.rec.archery.best >= 30 && saved.rec.race.best != null && saved.rec.bounty.alive === 1, saved && saved.rec);
  await jobs('reset');
  s = await J(); check('a new game clears the records', s.rec.malla.wins === 0 && s.rec.race.best == null, s.rec);
  await jobs('fromJson', saved);
  s = await J(); check('loading the save puts the records back', s.rec.malla.wins === 1 && s.rec.bounty.alive === 1 && s.rec.archery.best === saved.rec.archery.best, s.rec);

  // ---------------------------------------------------------------- 8. nothing starts while a story mission runs
  step('story mission');
  await jobs('goTo', 'courier');
  await until('courier offered', (x) => x.offered === 'courier');
  await key('KeyE'); await until('board', (x) => !!x.menu); await key('Digit1');
  await until('courier running before the mission', (x) => x.run && x.run.kind === 'courier');
  const next = await E(() => window.__preview.game.campaign().state().next);
  const started = await E(async (id) => window.__preview.game.campaign().start(id), next);
  await frames(4);
  s = await until('a story mission gives the run up and hides the spots', (x) => !x.run && x.blips.length === 0 && !x.offered && x.people.length === 0, 60000);
  const busy = await E(() => window.__preview.game._game.runner.busy);
  const tried = await E(() => window.__preview.game._game.jobs.start('malla', 0));
  check('no activity can start in a story mission', started && busy && tried === false, { started, busy, tried });
  await E(() => { const g = window.__preview.game._game; g.endCine(true); g.runner.quit(); });
  s = await until('free roam again: the spots come back', (x) => x.blips.length >= 4, 60000);

  // ---------------------------------------------------------------- Hindi words and the map
  await E(() => window.__preview.game.lang('hi')); await frames(12);
  s = await J(); check('Hindi labels', s.blips.some((b) => /[ऀ-ॿ]/.test(b.label || '')), s.blips);
  await E(() => window.__preview.game.lang('en'));
  await jobs('goTo', 'archery', 6); await frames(20);
  await shot('7_spot_label', 'the archery spot: blue marker, name over it');
  // the map (behind the pause menu the 3D view is not drawn: wait by the clock, not by frames)
  await page.keyboard.press('KeyM'); await new Promise((r) => setTimeout(r, 2500));
  await page.keyboard.press('Equal'); await page.keyboard.press('Equal'); await new Promise((r) => setTimeout(r, 1500));
  { const f = path.join(OUT, '8_map.png'); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push({ file: path.relative(HERE, f), note: 'the map: the side activities with their letters' }); }
  await page.keyboard.press('Escape'); await new Promise((r) => setTimeout(r, 1500));
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); }
check('no page errors', report.errors.length === 0, report.errors);
report.passed = !failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
console.log(`${report.checks.filter((c) => c.ok).length} / ${report.checks.length} checks passed`);
console.log(failed ? 'JOBS: FAILED' : 'JOBS: ALL PASSED');
process.exit(failed ? 1 : 0);
