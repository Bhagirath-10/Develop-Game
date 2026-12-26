// Automatic check of what round 1 found in the menus and the HUD (docs/rounds/1-menus-hud.md), on a small phone:
//   phone    640x360 held sideways with a camera cut-out left and right: every button of the menus is 44 px high and
//            stands beside the cut-out, a long list shows that it goes on; Hindi menus without English; the last night
//            of the war without townspeople; the goal on its dark plate; the lock ring beside the lesson's words;
//            Reset asks first and keeps the language; a loaded save leaves the settings alone;
//   nostore  a browser that keeps nothing: the language chosen first holds for the session;
//   pad      a controller: the lesson names its buttons, the Menu button held skips the fight.
//   font     a phone set to large letters (?font=1.15): the game's large text is on at the first start.
//   node preview/test_menus.mjs              (after: npm run build)
// Env: MENUS_ONLY=phone|nostore|pad|font.  Writes preview/out/menus/report.json and pictures; exits 1 on a failed check.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'menus');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const NOTCH = { l: 40, r: 30 };

async function open(name, opts, init, query = '') {
  const R = { checks: [], errors: [] }; report.runs[name] = R;
  const touch = !!opts.hasTouch;
  const ctx = await browser.newContext(opts);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  const T = { R, ctx, page, touch };
  T.check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
  T.E = (fn, a) => page.evaluate(fn, a);
  T.mode = () => T.E(() => window.__preview.ui.mode());
  T.waitMode = (m) => page.waitForFunction((x) => window.__preview.ui.mode() === x, m, { timeout: 200000 });
  T.press = async (id) => { const sel = `[data-ui="${id}"]`; await page.waitForSelector(sel, { state: 'visible' }); if (touch) await page.tap(sel); else await page.click(sel); await sleep(450); };
  T.shot = async (f) => { await page.screenshot({ path: path.join(OUT, `${name}_${f}.jpg`), type: 'jpeg', quality: 70, timeout: 300000 }); };
  await page.goto(`http://127.0.0.1:${port}/?title=1&who=1&q=phone${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && window.__preview.ui && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  T.check('page loaded', !(await T.E(() => window.__preview.errors.length)));
  return T;
}
const done = async (T) => { T.check('no page errors', !T.R.errors.length, T.R.errors); await T.ctx.close(); };
const PHONE = { viewport: { width: 640, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'en-IN' };

// every button one can see in the menu: its height and where it stands (the scrolled ones when they are in view)
const rows = (T) => T.E(({ l, r }) => {
  const low = [], under = []; let n = 0;
  for (const b of document.querySelectorAll('.ui-layer button, .ui-layer input[type="range"]')) {
    const q = b.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(b).visibility === 'hidden') continue;
    const x = q.left + q.width / 2, y = q.top + q.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
    const top = document.elementFromPoint(x, y); if (!top || !(b === top || b.contains(top) || top.contains(b))) continue;
    n++; const t = (b.dataset.ui || b.textContent || b.className).trim().slice(0, 30);
    // (the main menu's rows run out to the right: their words stand at the left)
    // (a setting's arrows and slider stand in a row that is 44 px high itself)
    const row = b.closest('.set-row, .s-row') || b; if (Math.max(q.height, row.getBoundingClientRect().height) < 43.5 || q.height < 39.5) low.push(`${t} ${Math.round(q.height)}`);
    if (q.left < l - 0.5 || (q.right > innerWidth - r + 0.5 && !b.closest('.mm-list, .pz-list'))) under.push(`${t} ${Math.round(q.left)}..${Math.round(q.right)}`);
  }
  return { n, low, under };
}, NOTCH);
const latin = (T) => T.E(() => { const out = []; for (const e of document.querySelectorAll('.ui-layer *')) { if (e.children.length || !e.offsetWidth || !/[A-Za-z]{3}/.test(e.textContent)) continue; if (!/RATHAYUGA|^English$/.test(e.textContent.trim())) out.push(e.textContent.trim().slice(0, 40)); } return out; });

async function phone() {
  const T = await open('phone', PHONE); const { check, E, press, page } = T;
  await page.addStyleTag({ content: `:root{--safe-l:${NOTCH.l}px !important;--safe-r:${NOTCH.r}px !important}` });
  // (a tap on the title puts a shield over the menu for two frames and 0.4 s, 4 s at most, so that a second tap presses nothing: the
  // count begins when it is gone.  How long it stood is printed: a player's taps do nothing that long)
  const look = async (what) => { const w = await T.E(async () => { const t0 = performance.now(), on = () => document.querySelector('.ui-shield') || document.querySelector('.ui-fade.on'), a = on(), first = a && a.className; while (on() && performance.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 50)); return first ? [first, Math.round(performance.now() - t0)] : null; });
    if (w) console.log('  over the screen:', JSON.stringify(w)); const r = await rows(T); check(`${what}: buttons 44 px high, beside the cut-out`, r.n > 0 && !r.low.length && !r.under.length, r.n ? r : { ...r, ...await T.E(() => { const b = document.querySelector('.ui-layer button'), q = b && b.getBoundingClientRect(), t = q && document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return { mode: window.__preview.ui.mode(), shield: !!document.querySelector('.ui-shield'), curtain: !!document.querySelector('.ui-fade.on'), buttons: document.querySelectorAll('.ui-layer button').length, over: t && (t.className || t.tagName) }; }) }); };
  await look('who is playing');
  await press('who_lang_hi'); await press('who_play'); await T.waitMode('title'); await sleep(500);
  await page.touchscreen.tap(300, 200); await T.waitMode('menu'); await sleep(900);
  await look('main menu'); check('main menu in Hindi: no English', !(await latin(T)).length, await latin(T)); await T.shot('main_hi');
  await press('chapters'); await sleep(400); await look('chapters');
  check('chapters: the list and the chapter side by side, the start button in view', await E(() => { const a = document.querySelector('.ch-list').getBoundingClientRect(), b = document.querySelector('.ch-detail').getBoundingClientRect(), p = document.querySelector('[data-ui^="play_"]').getBoundingClientRect(); return b.left >= a.right - 1 && p.bottom <= innerHeight; }));
  check('chapters: a sign that the list goes on', await E(() => { const c = document.querySelector('.ch-list'); return c.classList.contains('more-dn') && getComputedStyle(c.querySelector('.u-more-dn')).display !== 'none'; }));
  { const n = T.R.errors.length, back = await E(async () => { const c = document.querySelector('.ch-list'), row = [...c.children].find((x) => x.offsetHeight > 0 && !x.classList.contains('u-more-dn')), next = row.nextSibling, nap = () => new Promise((r) => setTimeout(r, 400)); row.remove(); await nap(); c.insertBefore(row, next); await nap(); return c.contains(row) && c.classList.contains('more-dn'); }); check('chapters: a row taken out of the list raises no error, and the sign stays', back && T.R.errors.length === n, T.R.errors.slice(n)); }
  await T.shot('chapters_hi'); await press('back');
  await press('settings'); await look('settings');

  // Reset asks, "No" first, and the language stays
  await E(() => window.__preview.ui.profiles.setSetting('big_text', true));
  await E(() => document.querySelector('[data-ui="set_reset"]').scrollIntoView({ block: 'center' })); await sleep(300); await press('set_reset');
  const q = await E(() => ({ box: !!document.querySelector('[data-ui="modal_no"]'), on: window.__preview.ui.focused(), large: window.__preview.ui.settings().big_text }));
  check('Reset asks first, "No" stands ready', q.box && q.on === 'modal_no' && q.large === true, q); await T.shot('reset');
  await press('modal_yes');
  const st = await E(() => window.__preview.ui.settings()); check('Reset: the settings go back, the language stays', st.big_text === false && st.language === 'hi', { large: st.big_text, lang: st.language });
  await press('back');

  // the last night of the war
  await press('new_game'); if (await page.$('[data-ui="modal_yes"]')) await press('modal_yes');
  await page.waitForFunction(() => { const f = window.__preview.ui.fight(); return f && f.on; }, null, { timeout: 200000 });
  let folk = 0, clash = 0, seen = 0, run = 0;
  for (let i = 0; i < 25; i++) {
    const s = await E(() => {
      const g = window.__preview.game._game, box = (e) => e && e.offsetWidth ? e.getBoundingClientRect() : null;
      const ring = [...document.querySelectorAll('.hc-ring')].map(box)[0], hint = box(document.querySelector('#game-ui .g-hint.on'));
      return { folk: (g.city ? g.city.live.length : 0) + [...document.querySelectorAll('.hc-bubble')].filter((b) => b.offsetWidth).length,
        both: !!(ring && hint), over: !!(ring && hint && ring.left < hint.right && ring.right > hint.left && ring.top < hint.bottom && ring.bottom > hint.top) };
    });
    folk += s.folk; if (s.both) seen++; run = s.over ? run + 1 : 0; if (run > 1) clash++; await sleep(500);      // (the frame in which the words come up may still have it)
  }
  check('the last night: no townspeople, no speech bubbles', !folk, folk); check('the lock ring is never on the lesson\'s words', !clash, { seen, clash });
  const plate = await E(() => { const e = document.querySelector('#game-ui .g-objective'); const m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(e).backgroundColor); const c = m ? m[1].split(',').map(Number) : []; return { text: e.innerText, c }; });
  check('the goal stands on a dark plate', plate.text.length > 0 && plate.c[0] < 60 && (plate.c[3] ?? 1) >= 0.45, plate); await T.shot('night');
  await E(() => { window.__preview.ui.skipFight(); });
  for (let i = 0; i < 60; i++) { if ((await T.mode()) === 'intro') await E(() => window.__preview.ui.skipToPlay()); if ((await T.mode()) === 'play' && !(await E(() => !!window.__preview.game._game.coldOpen))) break; await sleep(1000); }

  // a save keeps the game, not the player's settings; an old save that still has them is read without them
  await E(() => window.__preview.ui.saveTo('slot_1')); await sleep(1500);
  const had = await E(() => { let n = 0, found = 0; for (const k of Object.keys(localStorage)) { try { const s = JSON.parse(localStorage.getItem(k)); if (!s || !s.body || !s.body.missions) continue; n++; if (s.body.settings) found++; s.body.settings = { big_text: false, difficulty: 'easy', language: 'en' }; delete s.checksum; localStorage.setItem(k, JSON.stringify(s)); } catch (e) { /* another key */ } } return { n, found }; });
  check('a new save holds no settings', had.n > 0 && !had.found, had);
  await E(() => { const p = window.__preview.ui.profiles; p.setSetting('big_text', true); p.setSetting('difficulty', 'hard'); });
  const ok = await E(async () => { const r = await window.__preview.ui.loadSlot('slot_1'); return r !== false; }); await sleep(1500);
  const s2 = await E(() => { const s = window.__preview.ui.settings(); return { large: s.big_text, dif: s.difficulty, lang: s.language, mode: window.__preview.ui.mode(), last: window.__preview.ui.lastLoad() }; });
  check('loading an old save leaves the settings alone', ok && s2.large === true && s2.dif === 'hard' && s2.lang === 'hi', s2);
  await T.waitMode('play'); await sleep(800);
  await page.tap('.ui-pausebtn'); await T.waitMode('pause'); await sleep(600); await look('pause'); check('pause in Hindi: no English', !(await latin(T)).length, await latin(T)); await T.shot('pause_hi');
  check('pause: a sign that the list goes on', await E(() => document.querySelector('.pz-list').classList.contains('more-dn')));
  await done(T);
}

async function nostore() {
  const T = await open('nostore', PHONE, () => { const no = () => { throw new DOMException('blocked', 'SecurityError'); }; for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(window, k, { get: no }); });
  await T.press('who_lang_hi'); await T.press('who_play'); await T.waitMode('title'); await sleep(500);
  T.check('no storage: the title is in Hindi', (await T.E(() => window.__preview.ui.lang())) === 'hi');
  await T.page.touchscreen.tap(300, 200); await T.waitMode('menu'); await sleep(600);
  await T.press('new_game'); await T.waitMode('play'); await sleep(1500);
  T.check('no storage: the game is in Hindi', (await T.E(() => window.__preview.ui.lang() + window.__preview.game._game.hud.lang)) === 'hihi');
  await done(T);
}

async function pad() {
  const T = await open('pad', { viewport: { width: 960, height: 540 }, locale: 'en-IN' }, () => {
    const b = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })); const p = { id: 'Test pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: b, timestamp: 1 };
    window.__pad = (i, on) => { b[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; p.timestamp = performance.now(); }; navigator.getGamepads = () => [p, null, null, null];
  });
  const tap = async (i) => { await T.E((k) => window.__pad(k, true), i); await sleep(350); await T.E((k) => window.__pad(k, false), i); await sleep(500); };
  await T.press('who_play'); await T.waitMode('title'); await sleep(500); await tap(0); await T.waitMode('menu'); await sleep(700);
  await T.press('new_game'); await tap(8); await T.page.waitForFunction(() => { const f = window.__preview.ui.fight(); return f && f.on; }, null, { timeout: 200000 });
  await tap(5);
  let hint = ''; for (let i = 0; i < 225 && !hint; i++) { hint = await T.E(() => document.querySelector('#game-ui .g-hint.on')?.textContent || ''); await sleep(400); }          // (it comes when the first man has walked up to 4 m: on a slow machine 16 s were not enough)
  T.check('a controller: the first lesson names its button', /\b(RB|RT|B)\b/.test(hint) && !/click|mouse/i.test(hint), hint); await T.shot('hint');
  await T.E(() => window.__pad(9, true)); let over = false; for (let i = 0; i < 30 && !over; i++) { await sleep(400); over = !(await T.E(() => window.__preview.ui.fight().on)); } await T.E(() => window.__pad(9, false));
  T.check('a controller: the Menu button held skips the fight', over);
  await done(T);
}

// a phone set to large letters: a new player starts with the game's large text; what he chooses stays
async function font() {
  let T = await open('font', PHONE, null, '&font=1.15'); const S = () => T.E(() => ({ on: window.__preview.ui.settings().big_text, body: document.body.className }));
  T.check('phone letters 1.15: large text is on at the first start', (await S()).on === true, await S());
  await T.press('who_play'); await T.waitMode('title'); T.check('and stays on after the first screen', (await S()).on === true);
  await T.page.touchscreen.tap(300, 200); await T.waitMode('menu'); await sleep(900);
  const r = await T.E(() => [...document.querySelectorAll('.ui-layer button')].filter((b) => b.offsetWidth && b.scrollWidth > b.clientWidth + 2).map((b) => b.textContent.trim())); T.check('large text: no word cut in the main menu', !r.length, r); await T.shot('main');
  await T.E(() => window.__preview.ui.profiles.setSetting('big_text', false)); await T.page.reload({ waitUntil: 'load' });
  await T.page.waitForFunction(() => window.__preview && window.__preview.ui && window.__preview.ready, null, { timeout: 300000 });
  T.check('switched off by the player: off after the next start', (await S()).on === false, await S()); await done(T);
  T = await open('font1', PHONE, null, '&font=1.1'); T.check('phone letters 1.1: as designed', (await S()).on === false); await done(T);
}

const ALL = { phone, nostore, pad, font };
for (const [k, fn] of Object.entries(ALL)) {
  if (process.env.MENUS_ONLY && process.env.MENUS_ONLY !== k) continue;
  try { await fn(); } catch (e) { failed = true; console.log(`FAIL [${k}] ${e.stack}`); (report.runs[k] ||= {}).crash = String(e); }
}
report.failed = failed; fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close(); console.log(failed ? 'FAILED' : 'PASSED'); process.exit(failed ? 1 : 0);
