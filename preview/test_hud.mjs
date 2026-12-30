// The play HUD's layout check (src/ui/controls.js, src/game/hud.js, site/index.html): in every context of play (on
// foot, carrying for a mission, a fight with the sword drawn, the bow, on a horse, on the chariot, the talk menu, a
// market stall's panel, swimming, a mission prompt) on three phones held sideways (640 x 360, 844 x 390, 932 x 430,
// touch) and a desktop (1280 x 720), the boxes of every HUD element shown are measured, and the check fails on
//   - two HUD elements on top of each other,
//   - an element off the screen,
//   - a touch target smaller than 44 px (touch),
//   - a keyboard sign on a touch screen (a kbd box, "TAP"),
//   - two controls for one action (touch: the mission's prompt and the context button both shown).
// The HUD is checked in the "Always on" mode (every piece shown: the strictest); on foot it is also checked in the
// Compass mode (the strip in place of the radar) and with a notch (the safe-area insets faked: every piece inside them).
// test_hudmode.mjs checks the modes' timing and the touch layout editor.
// A picture of every context and size goes to preview/out/hud/.
//   node preview/test_hud.mjs            (after: npm run build)
// Env: HUD_ONLY=phone|desktop, HUD_CTX=foot,notch,compass,melee,... (some contexts only), HUD_MODE=classic|fade|compass
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('HUD_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'hud');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const PHONES = [[640, 360], [844, 390], [932, 430]];
const ONLY_CTX = (process.env.HUD_CTX || '').split(',').filter(Boolean);

// ---- in the page: the boxes of the HUD elements shown now
function measure() {
  const W = innerWidth, H = innerHeight;
  const touch = document.body.classList.contains('hero-touch');
  // world-anchored marks and full-screen washes are not HUD boxes; containers are measured by their children
  const SKIP = '#foe-warn, .hm-dot, .hc-safe, .hc-focus, .hc-flash, .g-vignette, .g-letterbox, .g-screen, .g-card, .g-chapter, .g-reticle, .hc-ring, .hc-mark, .hc-bubble, .label, .perf-box';
  const CONT = '#game-ui, #hero-ui, .g-bottom, .g-top, .g-right, .g-toast, .g-feed, .g-timers, .hc-touch, .g-touch, .hc-status, .hc-rail, .hc-tray, .g-choices';
  const LEAF = '.hm-strip, .g-objective, .g-next, .gg-how, .g-jobstat, .g-hint, .g-warning, .g-toastline, .g-timers > div, .g-sub, .g-choice, .g-bigtitle, .g-prompt, .hc-prompt, .g-archery, .g-carry, .g-dharma, .hc-wpn, .g-feedline, .hc-btn, .g-tbtn, .hc-panel, .hc-wheel, .g-heat, .g-lang, .pt-chip, .pt-panel, .g-teaser, .g-jobcard, .hc-stick, .hc-bars';
  const shown = (e) => {
    if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    for (let p = e; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (parseFloat(cs.opacity) < 0.05) return false; }
    return true;
  };
  const name = (e) => (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).filter((c) => !/^(on|lit|down|new|up|big)$/.test(c)).join('.') : e.tagName.toLowerCase()) + (e.dataset.hc ? `[${e.dataset.hc}]` : '');
  const cand = new Set();
  for (const s of ['#minimap', '.ui-pausebtn']) for (const e of document.querySelectorAll(s)) cand.add(e);
  for (const root of [document.getElementById('game-ui'), document.getElementById('hero-ui')]) {
    if (!root) continue;
    for (const e of root.querySelectorAll('*')) {
      if (e.closest(SKIP)) continue;
      if (e.matches(CONT)) continue;
      // inside a leaf: part of it
      const up = e.parentElement && e.parentElement.closest(LEAF); if (up && root.contains(up)) continue;
      if (e.matches(LEAF) || getComputedStyle(e).position === 'fixed') cand.add(e);
    }
  }
  const boxes = [];
  for (const e of cand) {
    if (!shown(e)) continue;
    const r = e.getBoundingClientRect();
    boxes.push({ n: name(e), l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), text: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60), el: e });
  }
  const hits = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (ox > 1 && oy > 1) hits.push(`${a.n} "${a.text.slice(0, 24)}" x ${b.n} "${b.text.slice(0, 24)}" (${ox}x${oy})`);
  }
  const off = boxes.filter((b) => b.l < -0.5 || b.t < -0.5 || b.r > W + 0.5 || b.b > H + 0.5).map((b) => `${b.n} [${b.l},${b.t},${b.r},${b.b}]`);
  // the safe area (a notch faked by the test through --safe-*): every piece inside it
  const de = getComputedStyle(document.documentElement), ins = (k) => parseFloat(de.getPropertyValue(k)) || 0;
  const sa = { t: ins('--safe-t'), r: ins('--safe-r'), b: ins('--safe-b'), l: ins('--safe-l') };
  const unsafe = boxes.filter((b) => b.l < sa.l - 0.5 || b.t < sa.t - 0.5 || b.r > W - sa.r + 0.5 || b.b > H - sa.b + 0.5).map((b) => `${b.n} [${b.l},${b.t},${b.r},${b.b}]`);
  // touch targets: every control shown in the HUD, at least 44 x 44 px
  const small = [], keys = [], twice = [];
  if (touch) {
    // (a [data-hc] that is not a button is a label for the tests, not a control: the purse, a keeper's line)
    const ctl = [...document.querySelectorAll('#game-ui button, #hero-ui button, .ui-pausebtn, .g-choice, .hc-row, .sh-row, .sh-tab, #game-ui [role=button], #hero-ui [role=button]')].filter(shown);
    for (const e of new Set(ctl)) { const r = e.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) small.push(`${name(e)} ${Math.round(r.width)}x${Math.round(r.height)} "${(e.textContent || '').trim().slice(0, 16)}"`); }
    for (const e of document.querySelectorAll('#game-ui kbd, #hero-ui kbd')) if (shown(e)) keys.push(`${name(e.parentElement)}: ${e.textContent}`);
    for (const b of boxes) if (!/gg-how/.test(b.n) && /(^|\s)(TAP|Tap|टैप)(\s|$)/.test(b.text)) keys.push(`${b.n}: "${b.text}"`);          // (the line under the goal names a real button of the screen: "Tap [Talk]")
    const gp = document.querySelector('#game-ui .g-prompt'); const cb = document.querySelector('#hero-ui .hc-btn[data-hc="context"]');
    if (gp && shown(gp) && cb && shown(cb)) twice.push(`prompt "${gp.textContent.trim()}" and the context button "${cb.textContent.trim()}"`);
  }
  return { W, H, touch, boxes: boxes.map(({ el, ...b }) => b), hits, off, unsafe, sa, small, keys, twice };
}

async function run(name, opts, query, sizes) {
  const R = { checks: [], errors: [], console: [], shots: [] };
  report.runs[name] = R;
  const touch = name === 'phone';
  let pass = 0;
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (ok) pass++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${!ok && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`); };
  const ctx = await browser.newContext(opts);
  // the HUD mode of Settings (src/ui/hudmode.js): "Always on" unless asked
  await ctx.addInitScript((m) => { try { const k = 'rathayuga.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.hud_mode = m; localStorage.setItem(k, JSON.stringify(s)); } catch { /* */ } }, process.env.HUD_MODE || 'classic');
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  await page.goto(`http://127.0.0.1:${port}/${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded', loadErr.length === 0 && (await E(() => !!window.__preview.hero)), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const S = () => E(() => window.__preview.hero.state());
  const G = () => E(() => window.__preview.game.state());
  const until = async (what, fn, ms = 90000, get = S) => {
    const end = Date.now() + ms * (process.env.CI ? 3 : 1);
    for (;;) { const s = await get(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, { ctx: s.ctx, mode: s.mode, mount: s.mount, stage: s.stage }); return s; } await frames(1); }
  };
  const cdp = touch ? await ctx.newCDPSession(page) : null;
  const tapAt = async (p) => { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await frames(2); };
  const btn = (n) => E((x) => { const b = document.querySelector(`#hero-ui .hc-btn[data-hc="${x}"]`); if (!b || !b.classList.contains('on') || !b.checkVisibility()) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, n);
  const tapBtn = async (n) => { let p = await btn(n); const end = Date.now() + 60000; while (!p && Date.now() < end) { await frames(1); p = await btn(n); } if (!p) { check(`touch button ${n} shown`, false); return false; } await tapAt(p); return true; };
  const H = () => E(() => window.__preview.hero._h);
  void H;
  await E((m) => { window.__hudMeasure = new Function(`return (${m})()`); }, measure.toString());
  await E(() => { const st = window.__preview.state(); window.__home = { x: st.x_km, y: st.y_km }; });
  const home = async () => { await E(() => { const P = window.__preview; P.teleportKm(window.__home.x, window.__home.y); P.face(0); P.setView('follow'); }); await frames(3); };
  const base = page.viewportSize();

  // every context: set it up, then measure (and picture) it at each size
  const look = async (cname, note, extra) => {
    for (const [w, h] of sizes) {
      if (w !== page.viewportSize().width || h !== page.viewportSize().height) { await page.setViewportSize({ width: w, height: h }); await frames(3); await sleep(150); }
      await frames(2);
      const m = await E(() => window.__hudMeasure());
      const tag = `${cname} ${w}x${h}`;
      check(`${tag}: no two HUD elements overlap`, m.hits.length === 0, m.hits);
      check(`${tag}: every HUD element on the screen`, m.off.length === 0, m.off);
      if (m.sa.l || m.sa.r || m.sa.t || m.sa.b) check(`${tag}: every HUD element inside the safe area ${JSON.stringify(m.sa)}`, m.unsafe.length === 0, m.unsafe);
      if (touch) {
        check(`${tag}: every touch control at least 44 px`, m.small.length === 0, m.small);
        check(`${tag}: no keyboard signs on a touch screen`, m.keys.length === 0, m.keys);
        check(`${tag}: one control per action (no prompt beside the context button)`, m.twice.length === 0, m.twice);
      }
      if (extra) await extra(m, tag);
      const f = path.join(OUT, `${name}_${cname}_${w}x${h}.png`);
      await page.screenshot({ path: f, timeout: 300000 });
      R.shots.push({ file: path.relative(HERE, f), note: `${note} (${w}x${h})`, boxes: m.boxes.map((b) => `${b.n} [${b.l},${b.t},${b.r},${b.b}]`) });
    }
    if (page.viewportSize().width !== base.width) { await page.setViewportSize(base); await frames(2); }
  };
  const want = (c) => !ONLY_CTX.length || ONLY_CTX.includes(c);
  const shownBtns = (m) => m.boxes.filter((b) => b.n.includes('hc-btn')).map((b) => b.n.replace(/.*\[(.*)\]/, '$1'));
  const ACTION = ['attack', 'second', 'third', 'dodge', 'target', 'faster', 'slower', 'context'];

  // ------------------------------------------------------------------ on foot
  await frames(6);
  if (want('foot')) {
    step('foot');
    await home();
    await look('foot', 'on foot in the school', async (m, tag) => {
      if (touch) { const a = shownBtns(m).filter((n) => ACTION.includes(n)); check(`${tag}: at most 4 action buttons on foot`, a.length <= 4, a); }
    });
  }
  // ------------------------------------------------------------------ a notch: the safe-area insets faked (a phone held
  // sideways with its notch on the left, round corners on the right, the home bar at the bottom)
  if (want('notch') && touch) {
    step('notch');
    await home();
    await E(() => { const r = document.documentElement.style; r.setProperty('--safe-l', '44px'); r.setProperty('--safe-r', '24px'); r.setProperty('--safe-b', '20px'); });
    await frames(3);
    await look('notch', 'on foot with a notch (44 px left, 24 px right, 20 px bottom)', async (m, tag) => {
      const ok = await E(() => { const p = document.querySelector('.ui-pausebtn').getBoundingClientRect(); return p.left >= 44 + 12 - 1; });
      check(`${tag}: the pause button clear of the notch (12 px)`, ok);
    });
    await E(() => { const r = document.documentElement.style; for (const k of ['--safe-l', '--safe-r', '--safe-b']) r.removeProperty(k); });
    await frames(3);
  }
  // ------------------------------------------------------------------ the Compass mode: the strip in place of the radar
  if (want('compass')) {
    step('compass');
    await home();
    await E(() => window.__preview.ui.profiles.setSetting('hud_mode', 'compass'));
    await frames(4); await sleep(700);
    await look('compass', 'on foot in the Compass mode', async (m, tag) => {
      check(`${tag}: the compass strip shown, the radar not`, m.boxes.some((b) => b.n.includes('hm-strip')) && !m.boxes.some((b) => b.n.includes('minimap')), m.boxes.map((b) => b.n).filter((n) => /strip|minimap/.test(n)));
    });
    await E((md) => window.__preview.ui.profiles.setSetting('hud_mode', md), process.env.HUD_MODE || 'classic');
    await frames(4); await sleep(700);
  }
  // ------------------------------------------------------------------ a fight, the sword drawn
  if (want('melee')) {
    step('melee');
    await home();
    if (touch) await tapBtn('weapon'); else { await page.keyboard.press('KeyR'); await frames(2); }
    await E(() => window.__preview.hero.spawnFoe(3.2));
    await until('a fight', (s) => s.ctx === 'melee' && s.drawn, 60000);
    await look('melee', 'a fight with the copper sword drawn', async (m, tag) => {
      if (touch) { const a = shownBtns(m).filter((n) => ACTION.includes(n)); check(`${tag}: 3-4 action buttons in a fight`, a.length >= 3 && a.length <= 4, a); }
    });
    await E(() => { const g = window.__preview.game._game; for (const n of [...g.npcs.values()]) if (n.localId === 'test_bandit') g.despawnNpc(n.id); window.__preview.hero._h.melee.unlock(); });
  }
  // ------------------------------------------------------------------ the bow
  if (want('bow')) {
    step('bow');
    await home();
    await E(() => { const h = window.__preview.hero._h; h.weapons.choose('bow'); });
    await E(() => window.__preview.hero.spawnFoe(14));
    await until('the bow in hand', (s) => s.ctx === 'bow', 60000);
    await look('bow', 'the bow drawn, a foe far off');
    await E(() => { const g = window.__preview.game._game; for (const n of [...g.npcs.values()]) if (n.localId === 'test_bandit') g.despawnNpc(n.id); const h = window.__preview.hero._h; h.melee.unlock(); h.weapons.choose('sword'); if (h.weapons.drawn) h.weapons.toggleDraw(); });
    await frames(3);
  }
  // ------------------------------------------------------------------ the horse
  if (want('horse')) {
    step('horse');
    await home();
    await E(async () => { const h = window.__preview.hero._h; const m = h.mount; if (!m.horse) await m.spawnHorse(); m.horse.pos.copy(h.state.pos); m.horse.state = 'waiting'; m.mount(); m.faster(); m.faster(); });
    await until('riding', (s) => s.mount.riding && s.ctx === 'horse', 60000);
    await look('horse', 'on horseback at a trot');
    // an archery round in the saddle: Aim and Draw beside Faster, not on it
    await E(() => { const g = window.__preview.game._game; g.startArchery({ objectiveId: 'test_round', params: { arrows: 5 } }); });
    await page.waitForFunction(() => window.__preview.hero._h.mount.riding && !!window.__preview.game._game.arch && !!document.querySelector('.g-tbtn.draw'), null, { polling: 200, timeout: 60000 }); await frames(3);
    await look('horse_round', 'an archery round on horseback');
    await E(() => window.__preview.game._game.stopArchery());
    await E(() => { const m = window.__preview.hero._h.mount; m.gait = 0; m.dismount(true); });
    await frames(3);
  }
  // ------------------------------------------------------------------ the chariot
  if (want('chariot')) {
    step('chariot');
    await home();
    await E(() => window.__preview.hero.emitVehicle('test_chariot'));
    await until('on the chariot', (s) => s.mount.driving, 60000);
    await E(() => { const m = window.__preview.hero._h.mount; m.faster(); });
    await frames(3);
    await look('chariot', 'driving the chariot');
    for (let i = 0; i < 20 && (await S()).mount.driving; i++) { await E(() => { const m = window.__preview.hero._h.mount; m.gait = 0; if (m.chariot) m.chariot.speed = 0; m.leaveChariot(); }); await frames(3); }
  }
  // ------------------------------------------------------------------ the talk menu
  if (want('talk')) {
    step('talk');
    await home();
    // a walker with nothing to pick up nearer (a pot at the hero's feet takes the button, as it should)
    for (let i = 1; i < 10; i++) { await E((k) => { const h = window.__preview.hero; if (h._h.carry.held) h._h.carry.drop(); h.goToWalker(k); }, i); await frames(3); if ((await S()).context === 'talk') break; }
    if (touch) await tapBtn('context'); else { await page.keyboard.press('KeyF'); await frames(2); }
    await until('the talk menu', (s) => !!s.menu, 60000);
    await look('talk', 'the talk menu with a person of the town');
    await E(() => window.__preview.hero._h.social.close()); await frames(2);
  }
  // ------------------------------------------------------------------ a market stall's panel
  if (want('shop')) {
    step('shop');
    const km = await E(() => window.__preview.econ.marketKm());
    await E((k) => { window.__preview.teleportKm(k.x + 0.02, k.y); window.__preview.face(270); }, km);
    await until('the stalls are built', (s) => s.built && s.keepers.some((k) => k.id === 'food' && k.loaded), 120000, () => E(() => window.__preview.econ.state()));
    await E(() => window.__preview.econ.goTo('food')); await frames(4);
    await E(() => window.__preview.econ.open('food')); await frames(3);
    await until('the panel open', (s) => s.shopOpen, 30000, () => E(() => window.__preview.econ.state()));
    await look('shop', 'the food stall\'s panel');
    await E(() => window.__preview.econ.close()); await frames(2);
  }
  // ------------------------------------------------------------------ swimming
  if (want('swim')) {
    step('swim');
    const water = await E(() => window.__preview.hero.waterSpot(9.78, 9.27, 0.3));
    if (water) {
      await E((w) => { window.__preview.placeKm(w.x_km, w.y_km); window.__preview.setView('follow'); }, water);
      await until('swimming', (s) => s.swim, 60000);
      await look('swim', 'swimming in the Ganga');
    } else check('deep water found', false);
  }
  // ------------------------------------------------------------------ a mission prompt (the armoury master offers ch01)
  if (want('prompt') || want('carry')) {
    step('prompt');
    await home();
    await E(() => { const P = window.__preview, g = P.game._game; if (g.ensureGiver) g.ensureGiver(g.def); P.game.teleport(g.def.giver.npc); P.game.face(g.def.giver.npc); });
    await until('the mission offered', (s) => !!s.offered && !!s.prompt, 60000, G);
    if (want('prompt')) await look('prompt', 'the armoury master offers the first mission', async (m, tag) => {
      if (touch) check(`${tag}: the mission's prompt is the context button`, shownBtns(m).includes('context'), shownBtns(m));
    });
  }
  // ------------------------------------------------------------------ carrying the bows for the mission (ch01)
  if (want('carry')) {
    step('carry');
    await E(() => { const g = window.__preview.game._game; g.triggers.accept(g.def.id); });
    for (let i = 0; i < 30; i++) {
      const s = await G();
      if (s.stage === 'carry_bows' && !s.cine && !s.conversation) break;
      await page.keyboard.press('Enter'); await frames(3);
    }
    await until('carrying the bows', (s) => s.stage === 'carry_bows' && !s.cine, 60000, G);
    await frames(4);
    await look('carry', 'carrying the bows to the range (ch01)');
  }

  R.errors.push(...(await E(() => window.__preview.errors.slice())));
  check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
  R.pass = pass; R.seconds = Math.round((Date.now() - t0) / 1000);
  await ctx.close();
}

try {
  const only = process.env.HUD_ONLY;
  if (!only || only === 'phone') {
    const ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
    await run('phone', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: ua }, '?q=phone', PHONES);
  }
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } }, '?q=low', [[1280, 720]]);
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); }
report.passed = !failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
const n = Object.values(report.runs).reduce((a, r) => a + (r.pass || 0), 0);
console.log(failed ? `HUD: FAILED (${n} passed)` : `HUD: ALL PASSED (${n})`);
process.exit(failed ? 1 : 0);
