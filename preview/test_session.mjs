// Automatic check of the short-session pieces (docs/design/18-gta-research.md OB7, MO1, MO5, CE7, MS1, MS3):
//   - the title: no save, no Continue; with a save, Continue is the first, focused item (per player, saves.js);
//   - the mission start card: title, a line, "About N min" (est_minutes or the estimate from the objectives);
//   - the fail card: why, one tip from the mission's fail_tips, Retry / Restart (a later checkpoint) / Quit, Skip after
//     2 fails at the same checkpoint; Restart goes back to the start, Skip to the next stage;
//   - putting the page away (visibilitychange hidden; on the phone the Android hook) writes the suspend save at once
//     (position, mission, time of day, money, things, wanted level); a reload offers it as Continue, focused, and
//     Continue puts the hero back at the same spot with the same money, things, time and wanted level;
//   - offline: after the first load (?sw=1: the service worker; a test browser has none otherwise) the server is
//     stopped and the network cut, and a reload still plays (the title, Continue, play);
//   - pictures on a desktop and a phone held sideways (Pixel 7); no page errors.
//   node preview/test_session.mjs            (after: npm run build)
// Env: SESSION_ONLY=desktop|phone.  Writes preview/out/session/report.json and pictures; exits 1 on a failed check or a
// page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('SESSION_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'session');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const FIRST = 'ch01_school_of_arms';
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(name, opts) {
  const R = { checks: [], errors: [], console: [], shots: [] };
  report.runs[name] = R;
  const touch = name === 'phone';
  let pass = 0;
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (ok) pass++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
  const server = await serve(0);
  const sockets = new Set(); server.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
  const port = server.address().port;
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const E = (fn, a) => page.evaluate(fn, a);
  const mode = () => E(() => window.__preview.ui.mode());
  const waitMode = (m, timeout = 180000) => page.waitForFunction((x) => window.__preview.ui.mode() === x, m, { timeout });
  const S = () => E(() => window.__preview.game.state());
  const C = (fn, a) => E(([f, x]) => window.__preview.game.card[f](...(x || [])), [fn, a]);
  const until = (what, fn, timeout = 180000) => page.waitForFunction((src) => { const s = window.__preview.game.state(); return new Function('x', 'return ' + src)(s); }, fn, { timeout }).catch(() => { check(`waited for: ${what}`, false); });
  const draw = async (k = 2) => { await E((x) => window.__preview.draw(x), k); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 240000 }); };
  const shot = async (file, note) => {
    await draw(2);
    await E(() => Promise.race([new Promise((ok) => setTimeout(ok, 2500)), Promise.all(document.getAnimations()
      .filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))]));
    const f = path.join(OUT, `${name}_${file}.png`);
    await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); step(path.basename(f));
  };
  const press = async (sel) => { await page.waitForSelector(sel, { state: 'visible' }); if (touch) await page.tap(sel); else await page.click(sel); await sleep(250); };
  const URL = `http://127.0.0.1:${port}/?title=1&q=low&draw=demand&sw=1`;
  const loaded = async (what) => {
    await page.waitForFunction(() => window.__preview && window.__preview.ui && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
    const err = await E(() => window.__preview.errors.slice());
    check(`page loaded (${what})`, err.length === 0, err);
    return err.length === 0;
  };
  const where = () => E(() => { const g = window.__preview.game._game, s = window.__preview.state(); return { x: s.x_km, y: s.y_km, money: g.money, items: Object.fromEntries([...g.items].filter(([, n]) => n > 0)), time: window.__preview.ui.testTime(), heat: g.heat ? g.heat.level : 0, mission: g.runner.state }; });
  const metres = (a, b) => Math.hypot((a.x - b.x) * 1000, (a.y - b.y) * 1000);

  // ------------------------------------------------------------------ first start: no save, no Continue
  await page.goto(URL, { waitUntil: 'load' });
  if (!(await loaded('first start'))) { await ctx.close(); server.close(); return; }
  check('title first', (await mode()) === 'title');
  check('no save: no Continue on the title', !(await page.$('.t-go')) && !!(await page.$('.t-press')));

  // ------------------------------------------------------------------ the mission start card
  if (touch) await page.tap('.ui-title .t-press'); else await page.keyboard.press('Enter');
  await waitMode('menu');
  await sleep(700);
  await press('[data-ui="chapters"]');
  await page.waitForFunction(() => window.__preview.ui.screen() === 'chapters', null, { timeout: 30000 }).catch(() => {});
  step('screen: ' + (await E(() => window.__preview.ui.screen())));
  await sleep(500);
  await press(`[data-ui="play_${FIRST}"]`);
  await page.waitForFunction(() => window.__preview.game.card.start().on, null, { timeout: 180000 });
  await E(() => window.__preview.game.slow(0.02));      // hold the card on screen for the checks and its picture
  await waitMode('play');
  const sc = await C('start');
  const est = await C('est');
  check('start card: the title, a line and the minutes', sc.on && /School of Arms/.test(sc.title) && sc.line.length > 0 && sc.line.length <= 80 && sc.minutes === est && /^About \d+ min$/.test(sc.text.trim()), sc);
  check('start card: minutes from the objectives (2-12 for this story mission)', est >= 2 && est <= 12, est);
  await shot('start_card', 'mission start card: title, one line, About N min');
  await E(() => window.__preview.game.slow(1));
  await press('#game-ui .g-card.on');
  check('start card: a tap closes it', !(await C('start')).on);
  await until('the mission runs', 'x.mission === "stage"');

  // ------------------------------------------------------------------ the fail card
  step('fail at a later checkpoint (set_target)');
  await C('enterStage', ['set_target']);
  await until('stage set_target', 'x.stage === "set_target"');
  const start0 = await E(() => { const g = window.__preview.game._game; return g.startHero ? { x: g.startHero.pos.x, z: g.startHero.pos.z } : null; });
  check('the start place is kept for Restart', !!start0, start0);
  check('fail 1: the stage fails with its own fail', (await C('failNow')) === 'seen');
  await page.waitForSelector('.g-screen.on.sf [data-action="retry"]');
  let F = await C('fail');
  check('fail card: why in a few words', F.why === 'The princes saw you.' && F.why.split(/\s+/).length <= 8, F.why);
  check('fail card: one tip from the mission data', /Wait until the princes look away\./.test(F.tip), F.tip);
  check('fail card: Retry (checkpoint), Restart (start), Quit; no Skip after one fail', JSON.stringify(F.actions) === JSON.stringify(['retry', 'restart', 'quit']), F.actions);
  await shot('fail_1', 'fail card: why, a tip, Retry from the checkpoint, Restart, Quit');
  await press('.g-screen.on.sf [data-action="retry"]');
  await until('retry: back at set_target', 'x.mission === "stage" && x.stage === "set_target" && !x.fail');
  check('Retry goes back to the checkpoint', (await S()).stage === 'set_target');
  if (touch) await E(() => window.__preview.ui.profiles.setSetting('language', 'hi'));      // the phone shows the card in Hindi
  check('fail 2: the stage fails again', (await C('failNow')) === 'seen');
  await page.waitForSelector('.g-screen.on.sf [data-action="skip"]');
  F = await C('fail');
  check('fail card: Skip after 2 fails at the same checkpoint', F.actions.includes('skip') && F.info.fails === 2 && F.info.canSkip, { actions: F.actions, fails: F.info.fails });
  if (touch) check('fail card in Hindi: why, tip and buttons', /[\u0900-\u097F]/.test(F.tip) && /राजकुमारों/.test(F.tip) && /छोड़ें/.test(await E(() => document.querySelector('[data-action="skip"]').textContent)), { tip: F.tip, why: F.why });
  // a finger that was down before the card (on Strike) and lifts over Retry is no press on it
  { const at = await E(() => { const r = document.querySelector('.g-screen.on.sf [data-action="retry"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await page.waitForSelector('.g-screen.on.sf [data-action="retry"]:enabled');
    await E(() => { const g = window.__preview.game._game; g.hud.screen.style.visibility = 'hidden'; });
    const cdp = touch ? await page.context().newCDPSession(page) : null, ev = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y, id: 3 }] : [] });
    if (touch) await ev('touchStart', { x: at.x + 9, y: at.y + 9 }); else { await page.mouse.move(at.x + 9, at.y + 9); await page.mouse.down(); }
    await E(() => { window.__preview.game._game.hud.screen.style.visibility = ''; }); await sleep(500);
    if (touch) await ev('touchEnd'); else await page.mouse.up(); await sleep(400);
    check('fail card: a finger down before the card and lifted over Retry is not taken', await E(() => !!window.__preview.game._game.failInfo)); }
  await shot('fail_2_skip', 'fail card after two fails: Skip offered' + (touch ? ' (Hindi)' : ''));
  if (touch) await E(() => window.__preview.ui.profiles.setSetting('language', 'en'));
  await press('.g-screen.on.sf [data-action="restart"]');
  await until('restart: back at the start stage', 'x.mission === "stage" && x.stage === "intro" && !x.fail');
  const back0 = await E(() => { const g = window.__preview.game._game, p = g.heroF0(); return { x: p.x, z: p.z }; });
  check('Restart: the start stage, the hero at the start place', (await S()).stage === 'intro' && Math.hypot(back0.x - start0.x, back0.z - start0.z) < 2.5, { back0, start0 });
  await C('enterStage', ['set_target']);
  await until('stage set_target again', 'x.stage === "set_target"');
  await C('failNow');
  await page.waitForSelector('.g-screen.on.sf [data-action="skip"]');
  await press('.g-screen.on.sf [data-action="skip"]');
  await until('skip: the next stage', 'x.mission === "stage" && x.stage !== "set_target" && !x.fail');
  check('Skip goes on to the next stage', (await S()).stage === 'the_test', (await S()).stage);

  // the card takes nothing before he has seen it: every 20 ms a press on Retry (the button, Enter, R) from the moment he fails
  await C('enterStage', ['carry_bows']); await until('stage carry_bows for the hammering', 'x.stage === "carry_bows"');
  const hammer = await E(() => new Promise((done) => {
    const P = window.__preview, g = P.game._game, h = { seen: null, gone: null, tries: 0 }, t0 = performance.now();
    P.game.card.failNow();
    const id = setInterval(() => {
      const now = performance.now() - t0, card = document.querySelector('.g-screen.on.sf .sfc');
      if (!g.failInfo || now > 60000) { h.gone = Math.round(now); clearInterval(id); done(h); return; }
      // (on a slow machine a look can fall between the button's answer and the end of the fail: the card is away already, the mission not yet back.  What
      //  counts is how long he saw it before that)
      const lit = !!card && Number(getComputedStyle(card).opacity) >= 0.5; if (lit) h.seen = h.seen ?? Math.round(now); else if (h.seen !== null) { h.was = { from: h.seen, ms: Math.round(now) - h.seen }; h.seen = null; }
      h.tries++; const b = card && card.querySelector('[data-action="retry"]'); if (b) b.click();
      for (const code of ['Enter', 'KeyR']) { if (!g.failInfo) break; document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true })); }
    }, 20);
  }));
  check('fail card: hammered from the first moment, it goes only after he has seen it for 0.4 s', (hammer.seen !== null ? hammer.gone - hammer.seen : hammer.was ? hammer.was.ms : 0) >= 330 && hammer.gone < 60000, hammer);
  check('fail card: it comes in once and stays, it does not blink', !hammer.was || hammer.seen === null, hammer);
  // it never stays deaf: with its fade stopped (feel.hold) the buttons work 3 s after the fail
  await C('enterStage', ['carry_bows']); await until('stage carry_bows for the stopped fade', 'x.stage === "carry_bows"');
  const still = await E(() => new Promise((done) => {
    const P = window.__preview; P.feel.hold(true); const t0 = performance.now(); P.game.card.failNow();
    const id = setInterval(() => { const card = document.querySelector('.g-screen.on.sf .sfc'), b = card && card.querySelector('[data-action="retry"]'), now = Math.round(performance.now() - t0);
      if ((b && !b.disabled) || now > 20000) { clearInterval(id); done({ awake_ms: now, opacity: card && Number(getComputedStyle(card).opacity) }); } }, 20);
  }));
  check('fail card: with the fade stopped its buttons wake 3 s after the fail all the same', still.opacity < 0.5 && still.awake_ms >= 2900 && still.awake_ms < 5000, still);
  await E(() => window.__preview.feel.hold(false));
  // a controller: A hammered while the card is deaf does nothing; as it wakes the ring stands on Retry by itself, and one A takes it
  await C('enterStage', ['carry_bows']); await until('stage carry_bows for the pad', 'x.stage === "carry_bows"');
  const pad = await E(async () => {
    const g = window.__preview.game._game, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), own = navigator.getGamepads;
    const p = { id: 'Test pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), axes: [0, 0, 0, 0] };
    navigator.getGamepads = () => [p, null, null, null]; const inp = window.__preview.hero._h.input, b = p.buttons[0];
    const A = async () => { b.pressed = true; b.value = 1; p.timestamp++; for (let k = 0; k < 200 && !inp.down0.has('p:0'); k++) await wait(10); b.pressed = false; b.value = 0; p.timestamp++; for (let k = 0; k < 200 && inp.down0.has('p:0'); k++) await wait(10); };
    await A(); window.__preview.game.card.failNow(); const btn = () => document.querySelector('.g-screen.on.sf [data-action="retry"]'), o = { deafPresses: 0 };
    // (to a quarter of a second after it is to be seen: a press that began before it woke and ended after would be a true one)
    let seen = null; const card = () => document.querySelector('.g-screen.on.sf .sfc'); while (btn() && btn().disabled && (seen === null || performance.now() - seen < 250)) { if (Number(getComputedStyle(card()).opacity) >= 0.5) seen ??= performance.now(); await A(); if (btn() && btn().disabled) o.deafPresses++; }
    for (let k = 0; k < 500 && btn() && btn().disabled; k++) await wait(10);
    o.there = !!g.failInfo; for (let k = 0; k < 100 && !document.querySelector('.pn-focus'); k++) await wait(20);
    const f = document.querySelector('.pn-focus'); o.ring = f && f.dataset.action; await A(); await wait(200); o.gone = !g.failInfo; navigator.getGamepads = own; return o;
  });
  check('fail card with a controller: deaf to A at first, then the ring is on Retry without a push of the stick, and A takes it', pad.deafPresses > 0 && pad.there && pad.ring === 'retry' && pad.gone, pad);
  await page.keyboard.press('ShiftLeft'); await page.waitForFunction(() => !document.body.classList.contains('pad-on'), null, { timeout: 20000 }).catch(() => check('the controller put away: the touch buttons are back', false));

  // ------------------------------------------------------------------ putting the page away: the suspend save
  step('free roam: a place, money, things, the time, the watch after the hero');
  await E(() => { const g = window.__preview.game._game; g.runner.dialogue.stopAll(); g.runner.quit(); g.hud.failScreen(null); g.failInfo = null; });
  await until('mission over', 'x.mission !== "stage"');
  await E(() => {
    const P = window.__preview, g = P.game._game, s = P.state();
    P.teleportKm(s.x_km + 0.03, s.y_km + 0.012); P.face(120);
    g.money = 7.25; g.items.set('item_reed_arrows_5', 2); g.onItems();
    P.setTime(2);
    P.game.heat.crime('strike_person', true);
  });
  await sleep(500);
  const before = await where();
  check('the watch is after the hero before it is put away', before.heat >= 1, before.heat);
  if (touch) await E(() => window.__rathayugaSuspend());               // the Android app's onPause
  else await E(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const sus = await E(() => window.__preview.ui.lastSuspend());
  check('put away: the suspend save is written at once (< 150 ms)', sus && sus.ok && sus.ms < 150 && sus.why === (touch ? 'app' : 'hidden'), sus);
  const latest = await E(() => window.__preview.ui.latestSave());
  check('the suspend save is the one Continue offers', latest && latest.slot === 'suspend', latest);

  // ------------------------------------------------------------------ a reload: Continue first and focused, back at the spot
  await page.goto(URL, { waitUntil: 'load' });
  if (!(await loaded('reload'))) { await ctx.close(); server.close(); return; }
  await page.waitForSelector('[data-ui="title_continue"]', { timeout: 60000 });
  const tc = await E(() => { const b = document.querySelector('[data-ui="title_continue"]'); const f = [...document.querySelectorAll('.ui-title [data-f]')]; return { focused: b.classList.contains('focus'), first: f[0] === b, line: b.innerText, menu: !!document.querySelector('[data-ui="title_menu"]') }; });
  check('title: Continue is the first, focused item', tc.focused && tc.first && tc.menu, tc);
  check('title: Continue says where and when ("Last time ... ago")', /Last time/.test(tc.line) && /(just now|min ago)/.test(tc.line), tc.line);
  await sleep(500);
  await shot('title_continue', 'title with a save: dark, Continue first and focused, Menu');
  if (touch) await page.tap('[data-ui="title_continue"]'); else await page.keyboard.press('Enter');
  await waitMode('play', 180000);
  await sleep(600);
  const after = await where();
  check('Continue: the same spot (< 1.5 m)', metres(before, after) < 1.5, { before, after, m: Math.round(metres(before, after) * 100) / 100 });
  check('Continue: the same money and things', Math.abs(after.money - before.money) < 1e-6 && JSON.stringify(after.items) === JSON.stringify(before.items), { before: [before.money, before.items], after: [after.money, after.items] });
  check('Continue: the same time of day', after.time === before.time, { before: before.time, after: after.time });
  check('Continue: the wanted level comes back', after.heat === before.heat, { before: before.heat, after: after.heat });
  await shot('continued', 'play again at the same spot after the reload');

  // ------------------------------------------------------------------ offline: the server gone, the network cut
  if (!touch) {
    step('offline');
    await page.waitForFunction(() => { const o = window.__preview.offline(); return o.state === 'ready' && o.controlled; }, null, { timeout: 300000 }).catch(() => {});
    const off = await E(() => window.__preview.offline());
    check('the service worker controls the page and has the files', off.state === 'ready' && off.controlled && off.cached > 20 && !!off.version, off);
    await ctx.setOffline(true);
    server.close(); for (const s of sockets) s.destroy();
    await page.goto(URL, { waitUntil: 'load' }).catch((e) => check('offline reload opens', false, String(e)));
    if (await loaded('offline reload')) {
      check('offline: the title with Continue', (await mode()) === 'title' && !!(await page.$('[data-ui="title_continue"]')));
      await page.keyboard.press('Enter');
      await waitMode('play', 180000).catch(() => {});
      const o2 = await where();
      check('offline: Continue plays at the same spot', (await mode()) === 'play' && metres(before, o2) < 1.5, { m: Math.round(metres(before, o2) * 100) / 100 });
      const err = await E(() => window.__preview.errors.slice());
      check('offline: no load errors', err.length === 0, err);
      await shot('offline', 'offline: the server stopped, the network cut, still playing');
    }
  }
  check('no page errors', R.errors.length === 0, R.errors);
  R.pass = pass;
  await ctx.close(); server.close(); for (const s of sockets) s.destroy();
}

try {
  const only = process.env.SESSION_ONLY;
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } });
  if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] });
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); }
report.passed = !failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close();
const total = Object.values(report.runs).reduce((a, r) => a + r.checks.filter((c) => c.ok).length, 0);
console.log(failed ? `SESSION: FAILED (${total} passed)` : `SESSION: ALL ${total} PASSED`);
process.exit(failed ? 1 : 0);
