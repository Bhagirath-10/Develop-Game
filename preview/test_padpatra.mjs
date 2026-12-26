// Automatic check of the controller on phones and the Patra as a real leaf (doc 18 MO7, HUD7; src/ui/padmode.js,
// padnav.js, patra_leaf.js).  A gamepad is emulated in the page (navigator.getGamepads gives a standard pad whose
// buttons the test presses), as a Bluetooth pad gives it in a phone's browser and in the Android app's WebView.
//   node preview/test_padpatra.mjs            (after: npm run build)
// menus (1280 x 720): the first "Who is playing?" screen (d-pad along the crests, A plays), the title, the main menu
//   with its glyph hints and the gold ring, Journey, Kirti, Settings (a setting changed and back), B back.
// desktop (1280 x 720): the pad takes over (glyph on the prompt), the talk rows (Y opens, d-pad, A glyph, B closes),
//   the Patra (a tap of View opens it, A reads a letter: the drawn leaf and the leaf in his hands; B, View close; a hold
//   of View is the first-person view), a mission's choices and the What-next card by the pad, the pause menu (Start,
//   LB / RB tabs, the map's cross and X mark), the market's panel, then a key brings the key caps back.
// phone (640 x 360 and 800 x 360, touch): the pad hides the touch buttons and the stick, the Patra's leaf at half speed
//   of time, the panel fits; a touch brings the buttons back.
// Env: PADPATRA_ONLY=menus|desktop|phone.  Pictures in preview/out/padpatra/; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'padpatra');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOW = process.env.CI ? 3 : 1;
let failed = false; let passes = 0;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const only = process.env.PADPATRA_ONLY;

// the emulated pad: standard mapping (0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 12-15 d-pad)
function padInit() {
  const pad = { id: 'Test pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), axes: [0, 0, 0, 0] };
  window.__testPad = { pad, on: false, reads: 0 };
  Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value() { window.__testPad.reads++; return [window.__testPad.on ? pad : null, null, null, null]; } });
}
const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

async function run(name, opts, url) {
  const errors = [];
  const check = (what, ok, detail) => { if (ok) passes++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(padInit);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000 * SLOW);
  page.on('pageerror', (e) => errors.push(String(e)));
  const t0 = Date.now(); const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  await page.goto(`http://127.0.0.1:${port}/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded', loadErr.length === 0, loadErr);
  if (loadErr.length) { await ctx.close(); return; }
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 * SLOW }); };
  const shot = async (file, note, play = true) => { if (play) await frames(2); else await sleep(300); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); step(`picture ${path.relative(HERE, f)}: ${note}`); };
  const set = (i, on, v) => E(([b, o, val]) => { const P = window.__testPad; P.on = true; const x = P.pad.buttons[b]; x.pressed = o; x.value = o ? (val ?? 1) : 0; P.pad.timestamp++; }, [i, on, v]);
  // menus: the UI reads the pad every 33 ms (ui.js pollPad); play: the hero reads it once a frame (input.js)
  // (a slow software-drawn title can hold the page's timers back for a second: a press lasts till the page has read the
  // pad a few times, as a real thumb's 100 ms press does on a phone)
  const polls = async (n) => { const r0 = await E(() => window.__preview.ui.padPolls()); await page.waitForFunction((r) => window.__preview.ui.padPolls() >= r, r0 + n, { timeout: 60000 * SLOW, polling: 10 }); };
  const mtap = async (b) => { await set(BTN[b], true); await polls(1); await set(BTN[b], false); await polls(1); await sleep(40); };
  // play: held till the hero's input has it down, let go at once (a tap: a press of at most two frames), or held 0.45 s
  // and three frames more (a hold)
  const heroDown = (b, on) => page.waitForFunction(([n, o]) => window.__preview.hero._h.input.down0.has(n) === o, ['p:' + BTN[b], on], { timeout: 120000 * SLOW, polling: 5 });
  // (a quick thumb: the button is let go right after the frame that saw it go down, as a 100 ms tap is on a phone at
  // 30 frames a second; a software-drawn test page could otherwise run three slow frames before the release lands)
  const ptap = async (b) => {
    await E((i) => { const inp = window.__preview.hero._h.input; const T = window.__testPad; const n = 'p:' + i; const own = inp.pollPad;
      inp.pollPad = function () { own.call(this); if (this.down0.has(n)) { T.pad.buttons[i].pressed = false; T.pad.buttons[i].value = 0; delete this.pollPad; } };
      T.on = true; T.pad.buttons[i].pressed = true; T.pad.buttons[i].value = 1; T.pad.timestamp++; }, BTN[b]);
    await page.waitForFunction(() => !Object.prototype.hasOwnProperty.call(window.__preview.hero._h.input, 'pollPad'), null, { timeout: 120000 * SLOW, polling: 5 });
    await heroDown(b, false); await frames(2);
  };
  const phold = async (b) => { await set(BTN[b], true); await heroDown(b, true); await frames(3); await sleep(450); await frames(2); await set(BTN[b], false); await heroDown(b, false); await frames(2); };
  const U = () => E(() => ({ mode: window.__preview.ui.mode(), screen: window.__preview.ui.screen(), focus: window.__preview.ui.focused() }));
  const until = async (what, fn, ms = 60000) => { const end = Date.now() + ms * SLOW; for (;;) { let v = null; try { v = await fn(); } catch { v = null; } if (v) return v; if (Date.now() > end) { check(what, false); return null; } await sleep(150); } };
  // the d-pad pressed until the focus is on id (at most n presses)
  const focusTo = async (id, dir = 'DOWN', n = 16) => { for (let i = 0; i < n; i++) { if ((await U()).focus === id) return true; await mtap(dir); } return (await U()).focus === id; };
  const ringed = () => E(() => { const f = document.querySelector('#ui [data-f].focus'); if (!f) return null; const cs = getComputedStyle(f); return { ui: f.dataset.ui, outline: cs.outlineStyle, w: cs.outlineWidth }; });

  if (name === 'menus') {
    // ---------------------------------------------------------------- the Who screen, the title, the main menu
    await until('the first "Who is playing?" screen', async () => (await U()).mode === 'who', 120000);
    await mtap('RIGHT');
    const w1 = await U();
    check('Who: the pad is taken (body.pad-on), the ring is on a crest', (await E(() => document.body.classList.contains('pad-on'))) && /^crest_/.test(w1.focus || ''), w1);
    await mtap('RIGHT');
    const w2 = await U();
    check('Who: d-pad right goes along the crests', /^crest_/.test(w2.focus || '') && w2.focus !== w1.focus, { from: w1.focus, to: w2.focus });
    const r1 = await ringed();
    check('Who: the focused crest has a visible gold ring', !!r1 && r1.outline === 'solid', r1);
    await mtap('A');
    check('Who: A picks the crest', await E((id) => document.querySelector(`[data-ui="${id}"]`)?.classList.contains('on'), w2.focus));
    await shot('who', 'Who is playing: the ring on a crest', false);
    check('Who: the d-pad reaches Play', await focusTo('who_play'), await U());
    await mtap('A');
    await until('A on Play: the title', async () => (await U()).mode === 'title', 60000);
    await mtap('A');
    await until('A on the title: the main menu', async () => (await U()).mode === 'menu', 30000);
    const hints = await E(() => [...document.querySelectorAll('.ui-hints kbd')].map((k) => k.className + ':' + k.textContent));
    check('menu: the hints show the pad\'s glyphs (A select, B back)', hints.some((h) => /pg-a/.test(h) && /A$/.test(h)) && hints.some((h) => /pg-b/.test(h)), hints);
    await shot('menu', 'the main menu with the pad: the ring and the glyphs', false);
    // Journey, Kirti from it, B back
    check('menu: the d-pad reaches Journey', await focusTo('journey'), await U());
    await mtap('A');
    let u = await until('A opens Journey', async () => { const x = await U(); return x.screen === 'journey' ? x : null; });
    check('Journey: something is ringed', !!(u && u.focus), u);
    await shot('journey', 'Journey by the pad', false);
    const kb = await E(() => { const b = [...document.querySelectorAll('#ui [data-f]')].find((x) => /kirti/.test(x.dataset.ui || '')); return b ? b.dataset.ui : null; });
    if (kb) {
      check('Journey: the d-pad reaches the Kirti button', await focusTo(kb, 'DOWN', 30) || await focusTo(kb, 'RIGHT', 30), { want: kb, now: await U() });
      await mtap('A');
      u = await until('A opens Kirti', async () => { const x = await U(); return x.screen === 'kirti' ? x : null; });
      await mtap('DOWN');
      check('Kirti: the ring moves on its rows', !!(await ringed()), await U());
      await shot('kirti', 'Kirti by the pad', false);
      await mtap('B');
      u = await U();
      check('Kirti: B goes back', u.screen !== 'kirti', u);
    } else check('Journey has the Kirti button', false);
    for (let i = 0; i < 3 && (await U()).screen !== 'main'; i++) await mtap('B');
    u = await U();
    check('B back to the main menu', u.screen === 'main', u);
    // Settings: a row changed with the d-pad and back (the ring stands on Journey, where he left the menu; the list has an end and does not go round, and Settings stands above it)
    check('menu: the d-pad reaches Settings', await focusTo('settings', 'UP') || await focusTo('settings'), await U());
    await mtap('A');
    u = await until('A opens Settings', async () => { const x = await U(); return x.screen === 'settings' ? x : null; });
    const s0 = await E(() => window.__preview.ui.settings());
    let changed = null;
    for (let i = 0; i < 6 && !changed; i++) {
      await mtap('DOWN');
      const f = (await U()).focus;
      if (!f || /language|reset|touch/.test(f)) continue;
      await mtap('RIGHT');
      const s1 = await E(() => window.__preview.ui.settings());
      const k = Object.keys(s1).find((x) => JSON.stringify(s1[x]) !== JSON.stringify(s0[x]));
      if (k) { changed = { row: f, key: k, from: s0[k], to: s1[k] }; await mtap('LEFT'); }
    }
    const s2 = await E(() => window.__preview.ui.settings());
    check('Settings: d-pad right changes a setting, left puts it back', !!changed && JSON.stringify(s2[changed.key]) === JSON.stringify(s0[changed.key]), changed);
    await shot('settings', 'Settings by the pad', false);
    await mtap('B');
    check('Settings: B back', (await U()).screen === 'main', await U());
  }

  if (name === 'desktop' || name === 'phone') {
    const touch = name === 'phone';
    await E(() => window.__preview.ui.skipToPlay && window.__preview.ui.skipToPlay());
    await frames(4);
    const H = () => E(() => window.__preview.hero.state());
    const P = () => E(() => window.__preview.hero.patra.state());
    const L = () => E(() => window.__preview.hero.leaf());
    const vis = (sel) => E((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }, sel);
    if (touch) {
      check('phone: the touch buttons show at first', (await E(() => document.body.classList.contains('hero-touch'))) && (await vis('#hero-ui .hc-btn[data-hc="context"]')));
    }
    // ---- the pad takes over
    await ptap('LB');
    const m1 = await E(() => ({ pad: document.body.classList.contains('pad-on'), touchCls: document.body.classList.contains('hero-touch'), dev: window.__preview.hero.state().device, toast: document.getElementById('pm-toast')?.textContent || null }));
    check('a pad button: the pad mode (pad-on, the hero\'s device is the pad; a phone keeps its layout)', m1.pad && m1.dev === 'pad' && m1.touchCls === touch, m1);
    check('a small "Controller on" note', m1.toast === 'Controller on', m1);
    if (touch) {
      const hid = await E(() => { const t = document.querySelector('#hero-ui .hc-touch'); const st = document.querySelector('.hc-stick'); const pb = document.querySelector('.ui-pausebtn');
        return { touch: t ? getComputedStyle(t).display : null, stick: st ? getComputedStyle(st).display : null, pause: pb ? getComputedStyle(pb).display : null }; });
      check('phone: with the pad the touch buttons, the stick and the pause button hide', hid.touch === 'none' && hid.stick === 'none' && hid.pause === 'none', hid);
      await shot('pad_hud', 'phone with a pad: no touch buttons');
    }
    // ---- the prompt and the talk rows
    await E(() => window.__preview.hero.goToWalker(1)); await frames(4);
    await until('by a person: the context is talk', async () => (await H()).context === 'talk', 60000);
    await frames(2);
    // the hero's prompt (talk) or the mission's own (a giver near): either carries the pad's Y, no key letter
    const pr = await E(() => [...document.querySelectorAll('.hc-prompt.on, #game-ui .g-prompt.on')].filter((p) => p.getBoundingClientRect().width > 0).map((p) => p.innerHTML));
    check('the prompt shows the pad\'s Y glyph (not a key)', pr.length > 0 && pr.every((h) => /pg-y/.test(h) && !/<kbd>[A-Z]<\/kbd>/.test(h)), pr);
    await ptap('Y');
    let tk = await until('Y opens the talk rows', async () => { const s = await H(); return s.menu ? s : null; }, 30000);
    const sel0 = await E(() => window.__preview.hero._h.social.menu?.sel ?? null);
    await ptap('DOWN');
    const sel1 = await E(() => window.__preview.hero._h.social.menu?.sel ?? null);
    const rows = await E(() => [...document.querySelectorAll('#hero-ui .tk.on .tk-row')].map((r) => ({ sel: r.classList.contains('sel'), a: !!r.querySelector('kbd.pg-a'), kbd: r.querySelectorAll('kbd:not(.pg)').length })));
    check('talk: d-pad down moves the choice', sel0 !== null && sel1 === (sel0 + 1) % (tk ? tk.menu.length : 1), { sel0, sel1 });
    check('talk: the chosen row is lit and carries the A glyph, no key digits', rows.filter((r) => r.sel).length === 1 && rows.find((r) => r.sel).a && rows.every((r) => r.kbd === 0), rows);
    await shot('talk', 'talk rows with the pad');
    await ptap('B');
    tk = await H();
    check('talk: B closes the rows', !tk.menu, tk.menu);
    // ---- the Patra: a letter, View opens it, A reads it
    await E((m) => { const g = window.__preview.game._game; g.runner.log.markPassed(m, {}); g.flags.set(m + '.done', true); g.bus.emit('MissionEnded', { missionId: m, passed: true }); }, 'ch01_school_of_arms');
    await until('Drona\'s letter comes', async () => (await P()).got.some((x) => x.id === 'drona_range'), 120000);
    // the mission's pass card (a card of play: the pad's ring, A continues)
    const card = await until('the pass card or free play', () => E(() => (document.querySelector('.g-screen.on') ? 'card' : !window.__preview.game._game.inputLocked() ? 'free' : null)), 60000);
    if (card === 'card') {
      await frames(2);
      const ring = await E(() => window.__preview.hero.padNav());
      check('the pass card: the ring is on its button, the A hint shows', !!ring.focus && ring.hint, ring);
      if (!touch) await shot('pass_card', 'the pass card with the pad');
      await ptap('A');
      await until('A on the pass card goes on to play', () => E(() => !document.querySelector('.g-screen.on') && !window.__preview.game._game.inputLocked()), 60000);
    }
    const first0 = await E(() => window.__preview.hero._h.view.first);
    await ptap('VIEW');
    let s = await P();
    check('a tap of View opens the Patra (not the first-person view)', s.open && (await E(() => window.__preview.hero._h.view.first)) === first0,
      { open: s.open, why: await E(() => { const h = window.__preview.hero._h; return { canOpen: h.patra.canOpen(), locked: window.__preview.game._game.inputLocked(), mode: window.__preview.ui.mode(), screen: document.querySelector('.g-screen')?.className, nav: h.padNav.state(), first: h.view.first }; }) });
    const helpPad = await E(() => document.querySelector('.pt-help')?.textContent || '');
    check('the Patra\'s help speaks of the pad\'s buttons', /LB|A:/.test(helpPad), helpPad);
    await E(() => window.__preview.hero.patra.tab('msgs'));
    const rowA = await E(() => { const r = document.querySelector('.pt-row.sel'); return r ? { id: r.dataset.pt, a: !!r.querySelector('kbd.pg-a') } : null; });
    check('Patra: the chosen row is lit with the A glyph', !!rowA && rowA.a, rowA);
    for (let i = 0; i < 25 && (await E(() => document.querySelector('.pt-row.sel')?.dataset.pt)) !== 'msg_drona_range'; i++) await ptap('DOWN');
    await ptap('A');
    s = await P();
    check('A reads Drona\'s letter', s.reading === 'drona_range', { reading: s.reading });
    const leafDom = await E(() => { const l = document.querySelector('.pt-leaf'); if (!l) return null; const r = l.getBoundingClientRect(); const pr = document.querySelector('.pt-panel').getBoundingClientRect();
      return { border: l.querySelectorAll('.lf-b').length, holes: l.querySelectorAll('.lf-h').length, font: getComputedStyle(l.querySelector('p')).fontFamily, size: parseFloat(getComputedStyle(l.querySelector('p')).fontSize), w: r.width, h: r.height,
        fits: pr.top >= 0 && pr.bottom <= innerHeight && pr.left >= 0 && pr.right <= innerWidth, words: l.querySelector('p').textContent.split(/\s+/).length }; });
    check('the letter is a palm leaf: a border of marks, string holes, a plain readable font', !!leafDom && leafDom.border === 2 && leafDom.holes === 2 && /system-ui|sans/i.test(leafDom.font) && !/Georgia/.test(leafDom.font) && leafDom.size >= 13, leafDom);
    check('the leaf and the panel fit the screen', !!leafDom && leafDom.fits, leafDom);
    await frames(6);
    const lf = await L();
    check('the hero holds the leaf in his hands (a mesh at his chest, the pose)', lf.held && lf.inScene && lf.k > 0.5, lf);
    const ts = (await H()).timeScale;
    check(touch ? 'phone: time goes at half speed while he reads (not stopped)' : 'desktop: time goes on at full speed while he reads', touch ? ts === 0.5 : ts === 1, { ts, lf });
    await shot('leaf', 'the palm leaf read with the pad');
    // the hero with the leaf, the panel faded for the picture
    await E(() => { document.querySelector('.pt-panel').style.opacity = '0.12'; });
    await shot('leaf_hands', 'the hero holds the leaf (panel faded)');
    // and from the front (the camera turned round for the picture)
    await E(() => { const h = window.__preview.hero._h; window.__cam = [h.state.camYaw, h.state.camDist]; h.state.camYaw = h.state.yaw + Math.PI; h.state.camDist = 2.2; });
    await frames(4);
    await shot('leaf_front', 'the leaf in his hands, from the front');
    await E(() => { const st = window.__preview.hero._h.state; [st.camYaw, st.camDist] = window.__cam; document.querySelector('.pt-panel').style.opacity = ''; });
    await ptap('B');
    s = await P();
    check('B goes back to the list (still open)', s.open && !s.reading, { open: s.open, reading: s.reading });
    await ptap('VIEW');
    s = await P();
    check('View closes the Patra', !s.open, s.open);
    await frames(8);
    check('the leaf is put away when it closes', !(await L()).held, await L());
    check('time back at full speed', (await H()).timeScale === 1, (await H()).timeScale);
    await phold('VIEW');
    const fp = await E(() => window.__preview.hero._h.view.first);
    s = await P();
    check('a hold of View is the first-person view (the Patra stays shut)', fp !== first0 && !s.open, { fp, open: s.open });
    await phold('VIEW');
    check('a second hold: back to the third person', (await E(() => window.__preview.hero._h.view.first)) === first0);
    if (touch) {
      // the leaf at 800 x 360 too
      await page.setViewportSize({ width: 800, height: 360 }); await frames(3);
      await ptap('VIEW'); await E(() => window.__preview.hero.patra.read('drona_range')); await frames(3);
      const fit2 = await E(() => { const r = document.querySelector('.pt-panel').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight, left: r.left, right: r.right, vw: innerWidth }; });
      check('phone 800 x 360: the leaf panel fits', fit2.top >= 0 && fit2.bottom <= fit2.vh && fit2.left >= 0 && fit2.right <= fit2.vw, fit2);
      await shot('leaf_800', 'the leaf at 800 x 360');
      await ptap('VIEW'); await frames(2);
      // a touch brings the touch buttons back
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 500, y: 150, id: 3 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await frames(3);
      const back = await E(() => ({ touchCls: document.body.classList.contains('hero-touch'), pad: document.body.classList.contains('pad-on'), disp: getComputedStyle(document.querySelector('#hero-ui .hc-touch')).display }));
      check('phone: the next touch brings the touch buttons back', back.touchCls && !back.pad && back.disp !== 'none', back);
      await shot('touch_back', 'the touch buttons back after a touch');
    } else {
      // ---- a mission's choices by the pad (padnav.js)
      await E(() => { window.__picked = null; window.__preview.game._game.hud.choices([{ id: 'c_one', label: 'Walk on' }, { id: 'c_two', label: 'Help him' }], (id) => { window.__picked = id; window.__preview.game._game.hud.choices(null); }); });
      await frames(2);
      await ptap('DOWN');
      const nav = await E(() => window.__preview.hero.padNav());
      check('choices: the ring is on the second choice, the A / B hint shows', nav.focus === 'c_two' && nav.hint, nav);
      await shot('choices', 'a mission\'s choices with the pad');
      const dodge0 = (await H()).counts;
      await ptap('A');
      check('choices: A picks the ringed one', (await E(() => window.__picked)) === 'c_two', await E(() => window.__picked));
      check('choices: the A press did nothing else (no sprint, no jump)', JSON.stringify((await H()).counts) === JSON.stringify(dodge0), (await H()).counts);
      await frames(2);
      check('the hint goes with the choices', !(await E(() => window.__preview.hero.padNav())).hint);
      // ---- the What-next card (the first mission is running in this test: its own clock would take the card away,
      // and a mission that starts takes it too; it is held still for the check, and asked again if it went)
      await E(() => { const mu = window.__preview.game._game.c.heroControls.c.ui.medals; mu.__tick = mu.tick; mu.tick = () => {}; });
      let nxDone = null;
      for (let k = 0; k < 3 && !nxDone; k++) {
        await E(() => window.__preview.ui.medals.showNext('test'));
        let nx = null;
        for (let i = 0; i < 60 && !nx; i++) { nx = await E(() => { const n = window.__preview.ui.medals.next(); return n && n.shown ? n : null; }); if (!nx) await sleep(250); }
        if (!nx) { step('no What-next card here (nothing to offer now)'); break; }
        await frames(1);
        const ring = await E(() => window.__preview.hero.padNav());
        if (!/^next_/.test(ring.focus || '')) { step('the card went before the press: ' + JSON.stringify(ring)); continue; }
        const kind = ring.focus;
        await ptap('A'); await frames(2);
        nxDone = { kind, ...(await E(() => ({ next: window.__preview.ui.medals.next(), wp: window.__preview.ui.waypoint(), nav: window.__preview.hero.padNav() }))) };
      }
      if (nxDone) check('What next: the ring is on the first offer, A takes it (a way mark), the card goes', !nxDone.next && !!nxDone.wp, nxDone);
      await E(() => { const mu = window.__preview.game._game.c.heroControls.c.ui.medals; mu.tick = mu.__tick; });
      // ---- the pause menu: Start, tabs by LB / RB, the map's cross and X
      await set(BTN.START, true); await polls(1); await set(BTN.START, false); await polls(1);
      let u = await until('Start pauses', async () => { const x = await U(); return x.mode === 'pause' ? x : null; }, 30000);
      check('pause: the d-pad reaches the map', await focusTo('map'), await U());
      await mtap('A');
      u = await U();
      check('pause: A opens the map', u.screen === 'map', u);
      const wp0 = await E(() => window.__preview.ui.waypoint());
      // the left stick moves the map under the cross, X marks there
      await E(() => { window.__testPad.pad.axes[0] = 0.9; }); await sleep(400); await E(() => { window.__testPad.pad.axes[0] = 0; }); await sleep(150);
      await mtap('X');
      const wp1 = await E(() => window.__preview.ui.waypoint());
      const cross = await E(() => { const c = document.querySelector('.mp-cross'); return c ? getComputedStyle(c).display : null; });
      const mh = await E(() => document.querySelector('.mp-help')?.innerHTML || '');
      check('map: the cross shows with the pad and its help has the glyphs', cross === 'block' && /pg-x/.test(mh), { cross, mh });
      check('map: X marks the place under the cross', !!wp1 && JSON.stringify(wp1) !== JSON.stringify(wp0), { wp0, wp1 });
      await shot('map', 'the map with the pad: the cross', false);
      await mtap('RB');
      check('pause: RB steps to the next tab', (await U()).screen === 'journal', await U());
      await mtap('LB');
      check('pause: LB steps back to the map', (await U()).screen === 'map', await U());
      await set(BTN.START, true); await polls(1); await set(BTN.START, false); await polls(1);
      await until('Start again: back to play', async () => (await U()).mode === 'play', 30000);
      // ---- the market's panel by the pad
      const km = await E(() => { const p = window.__preview; return p.econ && p.econ.marketKm ? p.econ.marketKm() : null; });
      if (km) {
        await E((k) => { window.__preview.teleportKm(k.x + 0.02, k.y); window.__preview.face(270); }, km);
        const ok = await until('the stalls and their keepers', () => E(() => { const st = window.__preview.econ.state(); return st.built && st.keepers.some((k) => k.id === 'horse' && k.keeper && k.loaded); }), 150000);
        if (ok) {
          await E(() => window.__preview.econ.goTo('horse')); await frames(4);
          await until('the horse trader at his stall', () => E(() => { const e = window.__preview.game._game.economy; return !!e.keeperUp(e.stalls.find((x) => x.id === 'horse')); }), 90000);
          await E(() => window.__preview.econ.open('horse')); await frames(3);
          const e0 = await E(() => window.__preview.econ.state());
          await ptap('DOWN');
          const e1 = await E(() => window.__preview.econ.state());
          const shopRow = await E(() => { const r = document.querySelector('.hc-shop .sh-row.sel'); return r ? { a: !!r.querySelector('kbd.pg-a'), digits: r.querySelectorAll('kbd:not(.pg)').length } : null; });
          const help = await E(() => document.querySelector('.hc-shop .sh-help')?.textContent || '');
          check('market: the panel opens, d-pad down moves the row', e0.shopOpen && e1.sel === Math.min(e0.sel + 1, (e0.rows || []).length - 1), { s0: e0.sel, s1: e1.sel, open: e0.shopOpen });
          check('market: the chosen row has the A glyph, the help names the pad\'s buttons', !!shopRow && shopRow.a && shopRow.digits === 0 && /A:|D-pad|डी-पैड/.test(help), { shopRow, help });
          await shot('market', 'the market panel with the pad');
          await ptap('B');
          check('market: B closes the panel', !(await E(() => window.__preview.econ.state().shopOpen)));
        }
      }
      // ---- a key brings the key caps back
      await page.keyboard.press('KeyZ'); await frames(3);
      const kbm = await E(() => ({ pad: document.body.classList.contains('pad-on') }));
      check('a key press: the pad mode ends (key caps again)', !kbm.pad, kbm);
    }
  }
  check('no page errors', errors.length === 0, errors.slice(0, 5));
  await ctx.close();
}

try {
  if (!only || only === 'menus') await run('menus', { viewport: { width: 1280, height: 720 } }, '?q=low&title=1&who=1');
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } }, '?q=low');
  if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'], viewport: { width: 640, height: 360 } }, '?q=low');
} catch (e) { console.error(e); failed = true; }
await browser.close(); server.close();
console.log(`${failed ? 'FAILED' : 'OK'}: ${passes} checks passed`);
process.exit(failed ? 1 : 0);
