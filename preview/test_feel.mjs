// The first minutes under the thumb (review of the first hour, points 4, 6, 7, 9 and the small ones), on a phone held
// sideways, in English or Hindi.     cd preview && npm run build && node test_feel.mjs
// Parts (FEEL_PARTS, comma; default all):
//   title   a tap anywhere on the title opens the menu and presses nothing in it; the same for a double tap
//   opening a tap goes to the next line from the first one on; the button a hint asks for glows; no feed in the battle
//   fight   the first school fight (ch01 the_shove): fists, one at a time, nobody dies, the block it teaches pays
//   bow     the bow lesson by touch, in the player's language
//   after   after the first mission: one text at a time, the horse first, one meter explained
//   marker  the next mission's line in free roam: one line with any name, then only the letter and the distance
//   small   the language on the first screen, 48 px top buttons, a fail tip that helps
// Env: FEEL_LANG=en|hi  FEEL_VP=800|640       Pictures and report.json: preview/out/feel/
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('FEEL_PARTS', ['title', 'opening', 'fight', 'bow', 'after', 'marker', 'small']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const LANG = process.env.FEEL_LANG === 'hi' ? 'hi' : 'en';
const VP = process.env.FEEL_VP === '640' ? { width: 640, height: 360 } : { width: 800, height: 360 };
const PARTS = (process.env.FEEL_PARTS || 'title,opening,fight,bow,after,marker,small').split(',');
const OUT = path.join(HERE, 'out', 'feel'); fs.mkdirSync(OUT, { recursive: true });
const SLOW = process.env.CI ? 3 : 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now(); const report = { lang: LANG, vp: VP, checks: [], shots: [], errors: [] }; let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`); return !!ok; };
const step = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);
const server = await serve(Number(process.env.PORT || 0)); const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function phone(name, query, opts = {}) {
  const ctx = await browser.newContext({ viewport: VP, deviceScaleFactor: 2, locale: opts.locale || 'en-IN', ...(opts.mouse ? {} : { isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent }) });
  const page = await ctx.newPage(); page.setDefaultTimeout(200000 * SLOW);
  page.on('pageerror', (e) => { report.errors.push(`${name}: ${String(e).slice(0, 300)}`); console.log('  page error:', String(e).slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${port}/${query}${opts.noLang ? '' : (query.includes('?') ? '&' : '?') + 'lang=' + LANG}`, { waitUntil: 'load' });
  const E = (fn, a) => page.evaluate(fn, a); const cdp = await ctx.newCDPSession(page); let n = 0;
  const ready = () => page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 * SLOW });
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k); };
  const shot = async (file, note) => { const f = path.join(OUT, `${name}_${LANG}_${VP.width}_${String(++n).padStart(2, '0')}_${file}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 78, timeout: 300000 }); report.shots.push({ file: path.basename(f), note }); };
  const tapAt = async (p, hold = 0) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }); if (hold) await sleep(hold); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  // a real quick tap: both ends sent at once (each answer waits for a frame, and a frame takes long here)
  const quickTap = (p) => Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]);
  const mode = () => E(() => window.__preview.ui.mode());
  const waitMode = (m) => page.waitForFunction((x) => window.__preview.ui && window.__preview.ui.mode() === x, m);
  return { ctx, page, E, cdp, ready, frames, shot, tapAt, quickTap, mode, waitMode };
}
// the pass screen away, as a thumb does it
const goOn = async (P) => { await P.page.waitForSelector('.g-screen.on [data-action="continue"]', { timeout: 120000 * SLOW }).catch(() => {}); for (let k = 0; k < 10 && (await P.E(() => { const b = document.querySelector('.g-screen.on [data-action="continue"]'); if (b) b.click(); return !!b; })); k++) await sleep(300); };
const start = (P, id, stage) => P.E(async ([i, s]) => { const W = window.__preview, g = W.game._game; if (g.runner.busy) g.runner.quit(); W.game.campaign().jumpToMission(i, {}); await g.campaign.load(i); g.def = g.campaign.defs.get(i); if (g.ensureGiver) g.ensureGiver(g.def); W.game.teleport(g.def.giver.location, 2); g.triggers.accept(i); W.game.teleport('loc_school_range', 1); if (s === 'the_shove') W.game.card.enterStage('report');       /* (the second bully comes in there) */ if (s) W.game.card.enterStage(s); g.hud.card.click(); return W.game.state().stage; }, [id, stage]);

// ---------------------------------------------------------------- title
async function partTitle() {
  const P = await phone('title', '?title=1');
  await P.page.waitForFunction(() => window.__preview && window.__preview.ready && ['who', 'title'].includes(window.__preview.ui.mode()), null, { timeout: 400000 * SLOW });
  if ((await P.mode()) === 'who') { await P.page.tap('[data-ui="who_play"]'); await P.waitMode('title'); }
  const at = () => P.E(() => ({ mode: window.__preview.ui.mode(), panel: (document.querySelector('.ui-panel') || { dataset: {} }).dataset.screen || null }));
  const again = async () => { await P.E(() => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }))); if ((await P.mode()) !== 'title') { await P.page.reload({ waitUntil: 'load' }); await P.ready(); await P.waitMode('title'); } };
  for (const [fx, fy, twice] of [[0.5, 0.5], [0.5, 0.8], [0.2, 0.4], [0.2, 0.6], [0.4, 0.6], [0.2, 0.5, true]]) {
    // (the shield of the tap before is gone first: it stands two frames and 0.4 s, and with frames of 1.7 s both taps fell on it)
    await P.page.waitForFunction(() => !document.querySelector('.ui-shield'), null, { polling: 50 });
    await sleep(500); const p = { x: VP.width * fx, y: VP.height * fy };
    // (a double tap is two taps within 0.4 s by the page's own clock, sent in one go; a busy machine may still send the second one later:
    // that is a tap on the menu the player has seen, and it is tried again)
    await P.E(() => { if (window.__hit) return; window.__hit = []; for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'click']) window.addEventListener(k, (e) => window.__hit.push([k, Math.round(e.timeStamp), Math.round(performance.now()), String(e.target.className || e.target.nodeName), e.target.isConnected, window.__preview.ui.mode()]), true); });
    if (twice) await P.E(() => { window.__taps = []; window.addEventListener('pointerdown', (e) => window.__taps.push(e.timeStamp), true); });
    for (let k = 0; k < 5; k++) {
      if (!twice) { await P.tapAt(p, 60); break; }
      await P.E(() => { window.__taps.length = 0; }); await Promise.all([P.quickTap(p), sleep(120).then(() => P.quickTap(p))]); await sleep(900);
      const T = await P.E(() => window.__taps.slice()), gap = T.length > 1 ? Math.round(T[1] - T[0]) : null; console.log('  the two taps are', gap, 'ms apart'); if (gap !== null && gap < 400) break;
      await again(); await P.E(() => { if (!window.__taps) { window.__taps = []; window.addEventListener('pointerdown', (e) => window.__taps.push(e.timeStamp), true); } }); await sleep(500);
    }
    await sleep(1200); await P.page.waitForFunction(() => window.__preview.ui.mode() === 'menu', null, { polling: 100, timeout: 6000 }).catch(() => {}); const s = await at(); if (s.mode !== 'menu') s.hit = await P.E(() => (window.__hit || []).slice(-6));      // (the click comes with the next picture, 1.7 s later on a slow machine: up to 6 s for it; what a tap hit that did nothing is written down)
    check(`title: a ${twice ? 'double ' : ''}tap at ${fx} ${fy} opens the menu and nothing in it`, s.mode === 'menu' && !s.panel, s);
    if (fx === 0.5 && fy === 0.5) await P.shot('menu', 'after one tap in the middle of the title');
    await again();
  }
  // the letters move under the finger (their font comes, the "Continue" is set in): it is one tap on the title all the same
  await P.page.waitForFunction(() => !document.querySelector('.ui-shield'), null, { polling: 50 }); await sleep(500);
  const nm = await P.E(() => { const r = document.querySelector('.t-name').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom - 6, id: 6 }; });
  await P.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [nm] }); await P.E(() => { document.querySelector('.t-mid').style.marginTop = '-90px'; }); await sleep(120); await P.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await P.page.waitForFunction(() => window.__preview.ui.mode() === 'menu', null, { polling: 100, timeout: 15000 }).catch(() => {}); const mv = await at(); check('title: the letters move under the finger, the tap opens the menu all the same', mv.mode === 'menu' && !mv.panel, mv); await again();
  await P.ctx.close();
}

// ---------------------------------------------------------------- the first school fight
async function partFight() {
  const P = await phone('fight', '?title=0&events=0'); await P.ready();
  check('fight: the stage begins', (await start(P, 'ch01_school_of_arms', 'the_shove')) === 'the_shove');
  // a thumb inside the page, by game time: "mash" taps Strike every half second, "learn" holds Block while an arm is up
  await P.E(() => {
    const g = window.__preview.game._game, h = window.__preview.hero._h, B = window.__bot = { men: [], how: null, t: 0, tap: 0, log: [], hp: [], both: 0 };
    const was = g.step.bind(g);
    g.step = (dt) => {
      was(dt); if (!B.how || !(dt > 0)) return; B.t += dt; const f = h.fair.state(); for (const n of h.fair.men) if (!B.men.includes(n)) B.men.push(n); B.hp.push(Math.round(g.sys.heroHp)); if (g.failInfo) B.fail = true;
      if (f.men.filter((m) => m.phase === 'wind').length > 1) B.both++;
      B.armed = B.armed || f.men.some((m) => m.weapon); B.state = f; B.stopped = Math.max(B.stopped || 0, f.stopped); if (!f.men.length || f.men.every((m) => m.down)) { if (!B.end && B.t > 2) { B.end = B.t; h.input.release('t:block'); } return; }
      B.tap -= dt; const wind = f.men.some((m) => m.phase === 'wind'), open = f.men.some((m) => m.phase === 'open' && m.dist < 2.2);
      if (B.how === 'learn') { if (wind) h.input.press('t:block'); else h.input.release('t:block'); if (open && B.tap <= 0) { h.input.tap('t:attack'); B.tap = 0.4; } }
      else if (B.tap <= 0) { h.input.tap('t:attack'); B.tap = 0.5; }
    };
  });
  await P.page.waitForFunction(() => window.__preview.hero.fair().men.length === 2);
  await P.frames(6); await P.shot('start', 'the first moment');
  await P.page.waitForFunction(() => window.__preview.hero.fair().men.some((m) => m.phase === 'wind'), null, { polling: 50 }); await P.shot('wind', 'an arm is up: the Block button glows');
  { const c = await P.E(() => !!document.querySelector('.hs-card.on')); check('fight: no card about the hero lies over the fight', !c, { card: c }); }
  const glow = await P.E(() => [...document.querySelectorAll('.btn-glow')].map((b) => b.textContent.trim())); check('fight: the Block button glows', glow.length === 1, glow);
  check('fight: no hint about the sword', !/sword|तलवार/i.test(await P.E(() => window.__preview.game._game.hud.lastHint || '')), await P.E(() => window.__preview.game._game.hud.lastHint));
  const play = async (how) => {
    await P.E((x) => { Object.assign(window.__bot, { how: x, t: 0, tap: 0, hp: [], end: null, fail: false, both: 0, stopped: 0, downs0: window.__preview.hero.fair().downs }); }, how);
    // (180 s of the game for tapping alone: it wins in 34 to 57, but who falls three times in it had one man down and the other at 7 health after 91; 90 s for the lesson; by the clock on the wall a busy machine was stopped at 37, the men at 5 and 3 health)
    const till = Date.now() + 600000 * SLOW; let seen = false, B;
    for (;;) { await sleep(250); B = await P.E(() => { const b = window.__bot, f = window.__preview.hero.fair(); return { t: Math.round(b.t), end: b.end, fail: b.fail, both: b.both, armed: b.armed, min: Math.min(...b.hp), downs: f.downs - b.downs0, down: f.down, stopped: b.stopped, st: b.state && b.state.men }; });
      if (B.down && !seen) { seen = true; await P.frames(1); await P.shot(how + '_down', 'on the ground'); } if (B.end || B.fail || B.t > (how === 'mash' ? 180 : 90) || Date.now() > till) break; }
    console.log('FIGHT', how, JSON.stringify(B)); await P.shot(how + '_end', 'the end'); return B;
  };
  const learn = await play('learn');
  check('fight: block, then strike: won in 40 s', learn.end && learn.end < 40, learn); check('fight: never two at once, no weapons', !learn.both && !learn.armed); check('fight: no fail', !learn.fail);
  await P.E(() => { window.__bot.how = null; }); await goOn(P); await P.frames(8); await P.shot('after', 'they stand up again');
  check('fight: they stand up again', await P.E(() => window.__bot.men.every((n) => n.gone || !n.down)));
  await start(P, 'ch01_school_of_arms', 'the_shove'); await P.frames(3);
  const mash = await play('mash');
  check('fight: only tapping Strike never kills him, and takes longer than the lesson', mash.end && !mash.fail && mash.end > learn.end, { mash: mash.end, learn: learn.end, downs: mash.downs });
  await P.ctx.close();
}
// ---------------------------------------------------------------- the bow lesson, with a real finger
async function partBow() {
  const P = await phone('bow', '?title=0&events=0'); await P.ready();
  check('bow: the stage begins', (await start(P, 'ch01_school_of_arms', 'practice')) === 'practice');
  await P.page.waitForFunction(() => !!window.__preview.game._game.arch && document.querySelector('.g-tbtn.draw'));
  // (a hint of the lesson stands 60 s of the clock; a busy machine came to look later than that.  How long each stood is kept: gone
  // before its time is a fault, gone after it is not)
  await P.E(() => { const b = window.__preview.game._game.hud.hintBox, H = window.__hint = { text: '', from: 0, stood: 0 }; const see = () => { const on = b.classList.contains('on'), t = performance.now(); if (on && b.textContent !== H.text) Object.assign(H, { text: b.textContent, from: t, stood: 0 }); else if (!on && H.text && !H.stood) H.stood = t - H.from; }; see(); new MutationObserver(see).observe(b, { attributes: true, childList: true, characterData: true, subtree: true }); });
  const st = () => P.E(() => { const g = window.__preview.game._game, d = document.querySelector('.g-tbtn.draw'), r = d.getBoundingClientRect(), a = g.arch; return { words: [...document.querySelectorAll('.g-tbtn')].map((b) => b.textContent), glow: d.classList.contains('btn-glow'), hint: g.hud.hintBox.classList.contains('on') ? g.hud.hintBox.textContent : window.__hint.stood > 55000 ? window.__hint.text : '', stood: Math.round(window.__hint.stood / 1000), on: g.hud.hintBox.classList.contains('on'), left: a && a.left, draw: a && a.draw, talk: !!g.runner.dialogue.current, yaw: g.state.camYaw, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; });
  // (nobody aims at the player or at the teacher: a prince who turns to the speaker lowers his bow; the view turns to the straw men)
  const bows = () => P.E(() => { const g = window.__preview.game._game, ry = Math.atan2(g.rangeDir.x, g.rangeDir.z), d = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return [...g.npcs.values()].filter((n) => n.model === 'prince' && n.act).map((n) => ({ who: n.localId, off: +d(n.yaw - ry).toFixed(2), act: n.act.id })); });
  // (seen in two looks with frames between them: in the frame in which he turns the bow is still up)
  const drawn = []; let up = new Set(); const look = async () => { await P.frames(2); const now = new Set(); for (const b of await bows()) if (b.off > 0.45 && b.act === 'shoot_bow') { if (up.has(b.who)) drawn.push(b); now.add(b.who); } up = now; };
  for (let k = 0; k < 12; k++) { await sleep(150); await look(); }
  await P.page.waitForFunction(() => { const g = window.__preview.game._game; if (g.runner.dialogue.current) g.runner.dialogue.nextLine(); return !g.runner.dialogue.current && document.querySelector('.g-tbtn.draw.btn-glow'); }, null, { polling: 200 });
  for (let k = 0; k < 8; k++) { await sleep(150); await look(); }
  check('bow: no prince turns round with his bow drawn', !drawn.length, drawn.slice(0, 4));
  check('bow: the view has turned to the targets', await P.E(() => { const g = window.__preview.game._game, h = g.heroF0(), T = g.straw[Math.floor(g.straw.length / 2)].pos, a = Math.atan2(T.x - h.x, T.z - h.z) - g.state.camYaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.45; }));
  await P.frames(2); let s = await st();
  check('bow: the two buttons are in the language of the game', LANG === 'hi' ? s.words.join() === 'साधें,खींचें' : s.words.join() === 'Aim,Draw', s.words);
  check('bow: Draw glows; the hint names the button, not a mouse', s.glow && (LANG === 'hi' ? /खींचें/ : /Draw/).test(s.hint) && !/mouse|माउस/i.test(s.hint), [s.hint, s.stood]);
  await P.shot('hold', 'the lesson: the button glows, the hint names it');
  const T = (type, x, y) => P.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 7 }] });
  const x0 = s.x, y0 = s.y, yaw0 = s.yaw;
  await T('touchStart', x0, y0); await P.page.waitForFunction(() => window.__preview.game._game.arch.draw > 0.9, null, { polling: 50 });
  for (let i = 1; i <= 6; i++) { await T('touchMove', x0 - i * 8, y0 - i * 2); await P.frames(1); }
  s = await st(); check('bow: held down, the thumb slides and the view turns', Math.abs(s.yaw - yaw0) > 0.02 && s.left === 5, { yaw0, yaw: s.yaw }); check('bow: the next word: slide, let go; no glow while he draws', s.hint && !s.glow, [s.hint, s.stood]);
  await P.shot('slide', 'drawing: the second word');
  await T('touchEnd'); await P.frames(3); s = await st();
  check('bow: the finger lifts: the arrow flies, the lesson is over', s.left === 4 && !s.glow && !s.on, s);
  await T('touchStart', x0, y0); await P.frames(2); await T('touchEnd'); await P.frames(2); s = await st(); check('bow: it does not come again', !s.glow && !s.on, s);
  await P.shot('done', 'after the first arrow');
  await P.ctx.close();
}

// ---------------------------------------------------------------- the opening: taps, the glow of Roll, no feed in the fight
async function partOpening() {
  const P = await phone('opening', '?title=1&events=1'); await P.ready();
  await P.page.waitForFunction(() => ['who', 'title'].includes(window.__preview.ui.mode()));
  if ((await P.mode()) === 'who') { await P.page.tap('[data-ui="who_play"]'); await P.waitMode('title'); }
  const plan = await P.E(() => window.__preview.ui.openingPlan()); const sum = (a) => a.reduce((x, y) => x + y, 0);
  const free = sum(plan.cold.slice(2)) + plan.cards + sum(plan.intro) + plan.loading; check('opening: from the battle to the school at most 32 s, untouched', free <= 32, { s: Math.round(free * 10) / 10, plan });
  await sleep(600); await P.tapAt({ x: 320, y: 180 }, 40); await P.waitMode('menu'); await sleep(1500); await P.E(() => window.__preview.ui.holdIntro(true)); await P.page.tap('[data-ui="new_game"]'); await P.waitMode('intro');
  const line = () => P.E(() => ({ i: window.__preview.ui.introLine(), t: performance.now(), mode: window.__preview.ui.mode() }));
  // (the clock of the lines is held before the game starts: a page that stood still for the 3.8 s of the first line went past it unseen)
  await P.page.waitForFunction(() => window.__preview.ui.introLine() === 0); await sleep(700); await P.shot('first_line', 'the first line; "Tap: next"');
  await P.quickTap({ x: 320, y: 180 }); await P.page.waitForFunction(() => window.__preview.ui.introLine() === 1, null, { timeout: 30000 }).catch(() => {}); check('opening: a tap goes to the next line, from the first one on', (await line()).i === 1, await line());
  await sleep(900); await P.quickTap({ x: 320, y: 180 }); await P.page.waitForFunction(() => window.__preview.ui.fight().on, null, { timeout: 120000 * SLOW }).catch(() => {}); await P.E(() => window.__preview.ui.holdIntro(false)); check('opening: a second tap: the battle', await P.E(() => window.__preview.ui.fight().on));
  const act = () => P.E(() => [...document.querySelectorAll('.btn-glow')].map((b) => b.dataset.hc));
  const wave = (n) => P.E((k) => { const g = window.__preview.game._game, F = g.c.heroControls.c.ui.cold.fight; while (F.wave < k) { for (const f of F.foes) if (!f.down) g.sys.damage ? g.sys.damage(f, 999, 'hero') : (f.down = true); for (const f of F.foes) f.down = true; F.nextWave(); } const me = g.heroF0(); F.standing().forEach((f, i) => { f.pos.copy(me).add({ x: 2 + i, y: 0, z: 2 }); }); }, n);
  await wave(0); await P.page.waitForFunction(() => document.querySelector('.btn-glow'), null, { timeout: 60000, polling: 50 }).catch(() => {}); check('opening: Strike glows for the first man', (await act()).includes('attack'), await act());
  await wave(1); await P.page.waitForFunction(() => [...document.querySelectorAll('.btn-glow')].some((b) => b.dataset.hc === 'dodge'), null, { timeout: 60000, polling: 50 }).catch(() => {}); check('opening: Roll glows for the two', (await act()).join() === 'dodge', await act()); await P.shot('roll', '"Tap Roll", and the button glows');
  await P.page.tap('[data-hc="dodge"]'); await P.frames(4); check('opening: used once, it is out', !(await act()).includes('dodge'), await act());
  await P.E(() => { const g = window.__preview.game._game; g.hud.consequence('<b>?</b> Someone nearby needs help', 'event_blue', 8); g.hud.consequence('<b>+2 Dharma</b>', 'good', 5, 'dharma'); }); await P.frames(4);
  check('opening: no feed line in the battle', await P.E(() => !document.querySelector('.g-feedline'))); 
  await P.E(() => window.__preview.game._game.c.heroControls.c.ui.cold.fight.finish('held')); await P.waitMode('intro');
  const t0 = Date.now(); for (let k = 0; k < 40 && (await P.mode()) === 'intro'; k++) { const was = (await line()).i; await sleep(320); await P.quickTap({ x: 320, y: 180 }); await sleep(500); if (k === 0) report.firstAfter = [was, (await line()).i]; }
  await P.waitMode('play'); step(`taps from the battle to the school: ${Math.round((Date.now() - t0) / 1000)} s of the clock`); await P.frames(4); await P.shot('school', 'the school');
  await P.ctx.close();
}

// ---------------------------------------------------------------- after the first mission: one text at a time, the horse first
async function partAfter() {
  const P = await phone('after', '?title=0&events=1&next=1'); await P.ready();
  await start(P, 'ch01_school_of_arms'); await P.frames(4);
  await P.E(() => { const g = window.__preview.game._game, L = window.__seen = []; const on = (q) => { const e = document.querySelector(q); return e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && e.textContent.trim() ? e.textContent.trim() : null; };
    window.__texts = () => ({ sub: on('.g-sub.on'), hint: on('.g-hint.on'), teaser: on('.g-teaser.on'), title: on('.g-chapter.on'), card: on('.nx:not(.mini):not(.out)'), pill: on('.nx.mini:not(.out)'), feed: on('.g-feedline:not(.out)'), feeds: document.querySelectorAll('.g-feedline:not(.out)').length, next: on('.g-next.on') });
    const was = g.step.bind(g); g.step = (dt) => { was(dt); if (g.passResult || g.passShown || g.runner.busy) return; const t = window.__texts(), k = ['sub', 'hint', 'teaser', 'title', 'card', 'feed'].filter((x) => t[x]); const key = k.join('+') + (t.pill ? '+pill' : '') + (t.next ? '|next' : '') + '|' + g.opening.step + '|' + (t.feed || t.teaser || ''); if (!L.length || L[L.length - 1].key !== key) L.push({ key, k, feeds: t.feeds, next: !!t.next, step: g.opening.step, t: Math.round(g.oneText.t * 10) / 10, text: (t.feed || t.teaser || t.card || t.hint || t.sub || t.title || '').slice(0, 70) }); }; });
  check('after: the first mission passes (test hook)', await P.E(() => window.__preview.ui.profiles.finishMission())); await goOn(P);
  const step_ = () => P.E(() => window.__preview.game.opening().state());
  await P.page.waitForFunction(() => { const g = window.__preview.game._game; return g.opening.step === 'horse' && g.hud.hintBox.classList.contains('on'); }, null, { timeout: 200000 * SLOW, polling: 100 }); await P.shot('horse', 'first the horse alone'); console.log('NOW', JSON.stringify(await P.E(() => window.__texts())));
  await P.page.waitForFunction(() => { const o = window.__preview.game.opening().state(); return o.horse && o.horse.dist < 4; }, null, { timeout: 200000 * SLOW, polling: 200 }).catch(() => {});
  await P.E(() => window.__preview.game._game.c.heroControls.mount.mount()); await P.page.waitForFunction(() => window.__preview.game.opening().state().riding, null, { timeout: 120000 * SLOW }); await P.frames(3); await P.shot('mounted', 'in the saddle: the title card alone');
  // (150 s of the game: the line comes at about 105, after respect, the next mission, two rumours, trouble and the level; 260 s of a busy machine's clock ended at 64)
  const till = Date.now() + 900000 * SLOW, gone = () => P.E(() => window.__preview.game._game.oneText.t > 150); let pic = {}; while (Date.now() < till && !(await gone())) { await sleep(300); const t = await P.E(() => window.__texts()); for (const k of ['teaser', 'feed', 'pill']) if (t[k] && !pic[k]) { pic[k] = t[k]; await P.shot(k, t[k].slice(0, 60)); } if (pic.pill) break; }
  const L = await P.E(() => window.__seen); report.after = L; for (const x of L) console.log('TEXT', x.t, x.step, x.k.join('+') || '-', x.next ? '(next)' : '', x.text);
  // (somebody who begins to speak while a line of the feed stands there is no fault: speech does not wait; a new line on top of speech is one)
  const spoke = (x, i) => x.k.join() === 'sub,feed' && i > 0 && L[i - 1].k.includes('feed');
  check('after: never two texts at once', !L.some((x, i) => (x.k.filter((q) => q !== 'sub' || !x.k.includes('hint')).length > 1 && !spoke(x, i)) || x.feeds > 1), L.filter((x) => x.k.length > 1).slice(0, 6));
  check('after: while the horse waits: no card, no feed, no Next line', !L.some((x) => (x.step === 'horse' || x.step === 'wait') && (x.k.includes('teaser') || x.k.includes('card') || x.k.includes('feed') || x.next)), L.filter((x) => x.step === 'horse').slice(0, 5));
  check('after: riding, "What next?" is one line, not a card over the horse', !!pic.pill && !L.some((x) => x.k.includes('card')), pic);
  const one = await P.E(() => ({ st: window.__preview.game._game.oneText.state(), flags: [...window.__preview.game._game.flags].filter(([k]) => /hint\.meter/.test(k)) })); console.log('METERS', JSON.stringify(one));
  // (respect, level and fame, and the lesson that belongs to one of them, wait till the first two free minutes are over: one_text.js EARLY)
  check('after: at most one meter explained, and what only counts waits', one.flags.filter(([k, v]) => v === true).length <= 1 && (one.st.waiting.includes('respect') || one.flags.length === 1), one);
  if (pic.pill && (await P.E(() => !!document.querySelector('.nx.mini:not(.out) header')))) { await P.page.tap('.nx.mini header'); await P.frames(3); await P.shot('card', 'the tap opens the card'); check('after: a tap on the line opens the card', await P.E(() => !!document.querySelector('.nx:not(.mini):not(.out)')));
    const R = await P.E(() => [...document.querySelectorAll('.nx header small, .nx-o, .nx-x')].map((e) => { const r = e.getBoundingClientRect(); return { n: e.dataset.ui || 'title', l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; }));
    check('after: story, side job and rumour can all be tapped, none over another', R.length === 5 && R.every((a, i) => a.r - a.l > 30 && R.every((b, j) => j <= i || a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t)), R); }
  await P.ctx.close();
}

// ---------------------------------------------------------------- the next mission's line
// the longest names of the story missions in this language, on a touch phone and on a page of that size with a mouse
async function partMarker() {
  const names = fs.readdirSync(path.join(HERE, '../game/missions')).filter((f) => /^ch\d.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', f), 'utf8')).title).filter(Boolean).map((t) => t[LANG]).sort((a, b) => b.length - a.length);
  for (const mouse of [false, true]) {
    const P = await phone(mouse ? 'marker_mouse' : 'marker', '?title=0&events=0', { mouse }); await P.ready(); await P.page.waitForSelector('.g-next.on');
    const own = await P.E(() => document.querySelector('.g-next').textContent);
    for (const [i, name, m] of [[0, names[0], 523], [1, names[1], 1234]]) {
      const look = () => P.E(() => { const q = (x) => { const e = document.querySelector('.g-next ' + x), r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), o: +getComputedStyle(e).opacity, text: e.textContent, cut: e.scrollWidth > e.clientWidth + 1 }; };
        const b = document.querySelector('.g-next').getBoundingClientRect(); return { box: [Math.round(b.left), Math.round(b.width), Math.round(b.height)], t: q('.t'), d: q('.d') }; });
      await P.E(([n, d]) => { const h = window.__preview.game._game.hud, C = Object.getPrototypeOf(h); h.setNext = () => {}; h.nextDistance = () => {}; C.setNext.call(h, h.t('next') + ': ' + n, 'A'); C.nextDistance.call(h, d); }, [name, m]);
      // (two lines since the goal line names what it is, ui/goal_card.js: what kind of goal on top, the name and the way under it; the name stays)
      const fits = (v) => v.box[2] <= 56 && v.t.h <= 26 && v.d.h <= 26 && v.t.w > 60 && !/ /.test(v.d.text) && v.box[0] >= 0 && v.box[0] + v.box[1] <= 664;
      const a = await look(); check(`marker${mouse ? ' (mouse)' : ''}: the name and the way in one line under what it is`, fits(a), { name, ...a }); await P.shot(`name${i}`, 'a new goal: ' + name);
      await sleep(8500); const b = await look(); check(`marker${mouse ? ' (mouse)' : ''}: the name stays`, fits(b) && b.t.o > 0.5, b); if (!i) await P.shot('stays', 'after eight seconds');
    }
    console.log('  its own line:', own); await P.ctx.close();
  }
}

// ---------------------------------------------------------------- the first screen's language, the top buttons, the fail tips
async function partSmall() {
  let P = await phone('small', '?who=1&title=1', { locale: 'hi-IN', noLang: true }); await P.page.waitForFunction(() => window.__preview && window.__preview.ui && window.__preview.ui.mode() === 'who', null, { timeout: 400000 * SLOW });
  const lang = () => P.E(() => ({ html: document.documentElement.lang, h: document.querySelector('.pf-who h2')?.textContent, on: document.querySelector('.pf-lbtn.on')?.textContent }));
  let s = await lang(); check('small: a Hindi phone starts in English too, and offers both', s.on === 'English' && /Who/.test(s.h), s); await P.shot('who_en', 'the first screen on a Hindi phone');
  await P.page.fill('[data-ui="who_name"]', 'Asha'); await P.page.tap('[data-ui="who_lang_hi"]'); await sleep(300); s = await lang(); const nm = await P.E(() => document.querySelector('[data-ui="who_name"]').value);
  check('small: a tap on Hindi: Hindi at once, the name stays', s.on === 'हिन्दी' && /[\u0900-\u097f]/.test(s.h) && nm === 'Asha', { ...s, nm }); await P.shot('who_hi', 'after a tap on Hindi');
  await P.page.tap('[data-ui="who_play"]'); await P.waitMode('title'); await P.page.reload({ waitUntil: 'load' }); await P.page.waitForFunction(() => window.__preview && window.__preview.ui && window.__preview.ui.mode() === 'title', null, { timeout: 400000 * SLOW });
  check('small: the choice is kept after a reload', (await P.E(() => document.documentElement.lang)) === 'hi'); await P.ctx.close();
  P = await phone('small', '?title=0&events=0'); await P.ready(); await start(P, 'ch01_school_of_arms', 'carry_bows'); await P.frames(6);
  const B = await P.E(() => [...document.querySelectorAll('.ui-pausebtn, .hc-btn.on, .pt-tbtn')].map((b) => { const r = b.getBoundingClientRect(); return { n: b.dataset.hc || b.className, l: r.left, r: r.right, t: r.top, w: r.width, h: r.height }; }).filter((b) => b.w && b.t < 40).sort((a, b) => a.l - b.l));
  check('small: the top buttons are 48 px and 8 px apart', B.length >= 5 && B.every((b) => b.w >= 47.9 && b.h >= 47.9) && B.every((b, i) => !i || b.l - B[i - 1].r >= 7.9), B.map((b) => [b.n, Math.round(b.l), Math.round(b.w)])); await P.shot('top', 'the top buttons');
  const tip = await P.E(() => { const g = window.__preview.game._game; const out = {}; g.runner.failMission('zz', 'Test.', false); out.stage = g.runner.ctx && g.runner.ctx.stageId; out.tip = g.failInfo && g.failInfo.tip; return out; }); check('small: the fail tip says what to do', tip.tip && !/new way|नया तरीका/.test(tip.tip), tip); await P.frames(2); await P.shot('fail', 'the fail card');
  await P.ctx.close();
}

const ALL = { title: partTitle, fight: partFight, bow: partBow, opening: partOpening, after: partAfter, marker: partMarker, small: partSmall };
try {
  for (const p of PARTS) { step(p); await ALL[p](); }
  check('no page errors', !report.errors.length, report.errors.slice(0, 5));
} catch (e) { failed = true; console.error('FAIL', e); } finally { fs.writeFileSync(path.join(OUT, `report_${PARTS.join('-')}_${LANG}_${VP.width}.json`), JSON.stringify(report, null, 1)); await browser.close(); server.close(); }
console.log(`${failed ? 'FAILED' : 'PASSED'} (${report.shots.length} pictures, ${Math.round((Date.now() - T0) / 1000)} s)`);
process.exit(failed ? 1 : 0);
