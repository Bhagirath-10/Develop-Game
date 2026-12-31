// The HUD modes and the touch layout (doc 18 HUD1, HUD3, HUD4, HUD5; src/ui/hudmode.js, touch_layout.js,
// touch_editor.js, controls.js) on a phone held sideways (touch):
//   - Fade (the default): in free roam the bars, the weapon line and the radar are away; a change (a hit) brings the
//     bars back at once, they stay ~4 s and fade; a tap on the radar's corner brings it for a while; riding and a way
//     mark bring it too;
//   - Always on: every piece shown; Compass: a strip with the quarters (they move as the camera turns), no radar;
//   - the context button shows a sign of what it will do (talk);
//   - the editor (Settings > Touch layout > Edit): a button moved and made bigger and more see-through, a drop on
//     another button refused, the change in play at once, kept after a reload, kept per player (a second player has the
//     defaults; the first gets his back), Reset;
//   - a notch faked (safe-area insets): every piece inside them, the editor refuses a drop in the notch;
//   - Hindi: the HUD's text a size bigger, line height 1.4;
//   - each mode at 640x360, 740x360, 844x390 and 932x430: no two HUD pieces overlap, all on the screen, every
//     touch target 44 px or more; pictures to preview/out/hudmode/; no page errors.
//   node preview/test_hudmode.mjs            (after: npm run build)
// Env: HM_PARTS=fade,classic,compass,editor,places,notch,hindi,sizes,busy (some parts only)
// busy: the goal card, the hero's card, the arrow with its metres, names and what people say count too: on foot, in a fight while the
// watch looks for him and somebody speaks, on horseback with a clock; 640x360, 800x360, 915x412; English and Hindi
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('HM_PARTS', ['classic', 'compass', 'editor', 'fade', 'hindi', 'map', 'notch', 'places', 'sizes', 'busy']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'hudmode');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), checks: [], shots: [], errors: [] };
let failed = false, pass = 0;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (ok) pass++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${!ok && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`); };
const PARTS = (process.env.HM_PARTS || '').split(',').filter(Boolean);
const want = (p) => !PARTS.length || PARTS.includes(p);
const SIZES = [[640, 360], [740, 360], [844, 390], [932, 430]];
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);

// ---- in the page: the HUD's boxes (as test_hud.mjs measures them): overlaps, off screen, outside the safe area, small targets
function measure(all) {
  const W = innerWidth, H = innerHeight;
  const SKIP = '#foe-warn, .hm-dot, .hc-safe, .hc-focus, .hc-flash, .g-vignette, .g-letterbox, .g-screen, .g-card, .g-chapter, .g-reticle, .hc-ring, .hc-mark, .hc-bubble, .label, .perf-box';
  const CONT = '#game-ui, #hero-ui, .g-bottom, .g-top, .g-right, .g-toast, .g-feed, .g-timers, .hc-touch, .g-touch, .hc-status, .hc-rail, .hc-tray, .g-choices';
  const LEAF = '.hm-strip, .g-objective, .g-next, .gg-how, .g-jobstat, .g-hint, .g-warning, .g-toastline, .g-timers > div, .g-sub, .g-choice, .g-bigtitle, .g-prompt, .hc-prompt, .g-archery, .g-carry, .g-dharma, .hc-wpn, .g-feedline, .hc-btn, .g-tbtn, .hc-panel, .hc-wheel, .g-heat, .g-lang, .pt-chip, .pt-panel, .g-teaser, .g-jobcard, .hc-stick, .hc-bars';
  const shown = (e) => {
    if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    for (let p = e; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (parseFloat(cs.opacity) < 0.05) return false; }
    return true;
  };
  const name = (e) => (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).filter((c) => !/^(on|lit|down|new|up|big|hm-f|hm-off)$/.test(c)).join('.') : e.tagName.toLowerCase()) + (e.dataset.hc ? `[${e.dataset.hc}]` : '');
  const cand = new Set();
  for (const s of ['#minimap', '.ui-pausebtn']) for (const e of document.querySelectorAll(s)) cand.add(e);
  for (const root of [document.getElementById('game-ui'), document.getElementById('hero-ui')]) {
    if (!root) continue;
    for (const e of root.querySelectorAll('*')) {
      if (e.closest(SKIP) || e.matches(CONT)) continue;
      const up = e.parentElement && e.parentElement.closest(LEAF); if (up && root.contains(up)) continue;
      if (e.matches(LEAF) || getComputedStyle(e).position === 'fixed') cand.add(e);
    }
  }
  if (all) for (const e of document.querySelectorAll('#goal-card.on, #hs-ui .hs-card.on, .gg-pin.on > b, .gg-pin.on > i, .gg-pin.on svg path, .hc-bubble, .label, .sg-p')) cand.add(e);
  const boxes = [];
  for (const e of cand) { if (!shown(e)) continue; const r = e.getBoundingClientRect(); boxes.push({ n: name(e), l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), text: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40), el: e }); }
  const hits = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j]; if (a.el.contains(b.el) || b.el.contains(a.el)) continue; if (a.el.closest('.gg-pin') && b.el.closest('.gg-pin')) continue;
    const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (ox > 1 && oy > 1) hits.push(`${a.n} "${a.text.slice(0, 20)}" x ${b.n} "${b.text.slice(0, 20)}" (${ox}x${oy})`);
  }
  const de = getComputedStyle(document.documentElement), ins = (k) => parseFloat(de.getPropertyValue(k)) || 0;
  const sa = { t: ins('--safe-t'), r: ins('--safe-r'), b: ins('--safe-b'), l: ins('--safe-l') };
  const off = boxes.filter((b) => b.l < sa.l - 0.5 || b.t < sa.t - 0.5 || b.r > W - sa.r + 0.5 || b.b > H - sa.b + 0.5).map((b) => `${b.n} [${b.l},${b.t},${b.r},${b.b}]`);
  const small = [];
  for (const e of new Set([...document.querySelectorAll('#game-ui button, #hero-ui button, .ui-pausebtn, .g-choice, .hc-row')].filter(shown))) { const r = e.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) small.push(`${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`); }
  return { W, H, sa, boxes: boxes.map(({ el, ...b }) => b), hits, off, small };
}

const ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: ua });
const page = await ctx.newPage();
page.setDefaultTimeout(240000);
page.on('pageerror', (e) => report.errors.push(String(e)));
const E = (fn, a) => page.evaluate(fn, a);
const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
const cdp = await ctx.newCDPSession(page);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
const tapAt = async (p) => { await touch('touchStart', [{ x: p.x, y: p.y, id: 7 }]); await touch('touchEnd', []); await frames(2); };
// a tap on a menu or the editor (the game is paused: no frames)
const tapUi = async (p) => { await touch('touchStart', [{ x: p.x, y: p.y, id: 7 }]); await touch('touchEnd', []); await sleep(300); };
const drag = async (a, b, n = 6) => { await touch('touchStart', [{ x: a.x, y: a.y, id: 8 }]); for (let i = 1; i <= n; i++) { await touch('touchMove', [{ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n, id: 8 }]); await sleep(30); } await touch('touchEnd', []); await sleep(150); };
const centre = (sel) => E((s) => { const e = document.querySelector(s); if (!e || !e.checkVisibility()) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }, sel);
const tapSel = async (sel) => { await page.waitForSelector(sel, { state: 'visible', timeout: 60000 }); await page.locator(sel).scrollIntoViewIfNeeded(); await page.tap(sel); await sleep(250); };
const HM = () => E(() => window.__preview.hudmode.shown());
const setMode = async (m) => { await E((x) => { const p = window.__preview.ui.profiles; p.setSetting('hud_mode', x); p.setSetting('radar_mode', ''); }, m);          // (the small map as the HUD mode has it; its own three: the part `map`)
  await frames(3); await sleep(700); };
const boot = async () => {
  await page.goto(`http://127.0.0.1:${port}/?q=phone`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  await page.waitForFunction(() => window.__preview.hudmode && window.__preview.hero, null, { timeout: 60000 });
  await frames(4);
};
const shot = async (file, note) => { const f = path.join(OUT, file); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push({ file: path.relative(HERE, f), note }); };
const layoutCheck = async (tag, all = false) => {
  const m = await E((a) => window.__hm(a), all);
  check(`${tag}: no two HUD pieces overlap`, m.hits.length === 0, m.hits);
  check(`${tag}: every piece on the screen${m.sa.l || m.sa.r || m.sa.b ? ' and inside the safe area' : ''}`, m.off.length === 0, m.off);
  check(`${tag}: every touch target at least 44 px`, m.small.length === 0, m.small);
  return m;
};
const atSizes = async (tag, note, sizes = SIZES) => {
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h }); await frames(3); await sleep(300);
    await layoutCheck(`${tag} ${w}x${h}`);
    await shot(`${tag}_${w}x${h}.png`, `${note} (${w}x${h})`);
  }
  await page.setViewportSize({ width: 844, height: 390 }); await frames(3); await sleep(200);
};
const btnBox = (n) => E((x) => { const b = document.querySelector(`#hero-ui .hc-btn[data-hc="${x}"]`); if (!b || !b.classList.contains('on')) return null; const r = b.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), s: Math.round(r.width), o: String(Math.round(Number((getComputedStyle(b).backgroundColor.match(/[\d.]+/g) || [])[3] ?? 1) / 0.5 * getComputedStyle(b).opacity * 100) / 100) }; }, n);      // (o: see-through by its colour, half of --op: controls.js .hc-btn)
const goHome = async () => { await E(() => { const P = window.__preview; P.teleportKm(window.__home.x, window.__home.y); P.face(0); P.setView('follow'); }); await frames(3); };

try {
  await boot();
  await E((m) => { window.__hm = new Function('all', `return (${m})(all)`); }, measure.toString());
  await E(() => { const st = window.__preview.state(); window.__home = { x: st.x_km, y: st.y_km }; });
  check('page loaded', (await E(() => window.__preview.errors.length)) === 0, await E(() => window.__preview.errors.slice(0, 3)));
  check('the default HUD mode is Fade', (await E(() => window.__preview.hudmode.mode())) === 'fade' && (await E(() => document.body.classList.contains('hm-fade'))));

  // ------------------------------------------------------------------ Fade: the timing
  if (want('fade')) {
    step('fade');
    await goHome();
    // the way to the next mission is on the radar (Guide: Path): it stays while "Next mission" stands on the screen
    { const e0 = Date.now() + 60000; let on = false; while (!on && Date.now() < e0) { await frames(2); on = await E(() => { const b = document.querySelector('.g-next'); return !!b && b.classList.contains('on') && window.__preview.hudmode.shown().radar; }); } check('Fade: the radar shows the way to the next mission', on); }
    await E(() => window.__preview.ui.profiles.setSetting('guidance', 'wind'));          // (with no path it goes away at rest)
    // at rest, nothing changing: the bars, the weapon line and the radar go away
    const end = Date.now() + 60000; let s = await HM();
    while ((s.bars || s.radar || s.status) && Date.now() < end) { await frames(2); s = await HM(); }
    await sleep(800);
    const opNow = () => E(() => ({ bars: getComputedStyle(document.querySelector('.hc-bars')).opacity, map: getComputedStyle(document.getElementById('minimap')).opacity, wpn: getComputedStyle(document.querySelector('.hc-wpn')).opacity }));
    let op = await opNow(); for (const e1 = Date.now() + 30000; (op.bars !== '0' || op.map !== '0' || op.wpn !== '0') && Date.now() < e1;) { await frames(2); op = await opNow(); }          // (the fade is drawn picture by picture: slow here)
    s = await HM();
    check('Fade, free roam at rest: the bars, the weapon line and the radar are away', !s.bars && !s.radar && !s.status && op.bars === '0' && op.map === '0' && op.wpn === '0', { s, op });
    await shot('fade_rest.png', 'Fade: free roam at rest (only the controls)');
    // a hit: the bars come at once ...
    const hit = () => E(() => { const W = window.__preview, g = W.game._game; return { hp: W.hero._h.hp(), barsAge: Math.round(W.hudmode.since().bars), view: !!(g.sys.view && g.sys.view.on), drawn: W.drawn }; });
    const h0 = await hit(); // (the page itself looks at every picture: a look from here can take longer than the 4 s the bars stay)
    const seenBars = E(() => new Promise((ok) => { const W = window.__preview, t0 = performance.now(); W.hero.hurt(6); const f = () => { const v = W.hudmode.shown(); if (v.bars || performance.now() - t0 > 20000) ok(v); else requestAnimationFrame(f); }; f(); }));
    s = await seenBars; const h1 = await hit(); let t = Date.now();
    check('Fade: a hit brings the bars back at once', s.bars, { ...s, before: h0, hit: h1, now: await hit() });
    await shot('fade_hit.png', 'Fade: the bars after a hit');
    // ... stay while the change is under 4 s old, and fade after it
    let seen = [], again = 0;
    t = Date.now();
    for (;;) {
      const r = await E(() => ({ s: window.__preview.hudmode.shown(), since: window.__preview.hudmode.since().bars }));
      seen.push([Math.round(r.since), r.s.bars]);
      // a slow runner's picture can take longer than the 4 s: a first look that late says nothing, so he is hit once more
      if (seen.length === 1 && r.since >= 3600 && again < 4) { again++; seen = []; await E(() => window.__preview.hero.hurt(6)); await frames(1); continue; }
      if (!r.s.bars || Date.now() - t > 40000) break;
      await sleep(250);
    }
    const early = seen.filter(([ms]) => ms < 3600);
    const gone = seen[seen.length - 1];
    check('Fade: the bars stay while the last change is under 4 s old', early.length > 0 && early.every(([, on]) => on), { early: early.slice(0, 8), seen: seen.slice(0, 3), again });
    // the age of the last change at the frame that hid them: 4-6 s, or the first frame past 4 s (a slow runner's frames are seconds apart)
    const hid = await E(() => window.__preview.hudmode.hid());
    check('Fade: the bars fade 4 s after the last change (within 2 s)', !gone[1] && !!hid && hid.age >= 3900 && (hid.age < 6000 || hid.prev < 4000), { gone, hid });
    // the radar's corner: a tap brings the radar
    const pk = await centre('.hm-peek.on');
    check('Fade: the radar\'s corner can be tapped while it is away', !!pk, pk);
    if (pk) {
      // the radar fades in and is up for 6 s; a slow machine's frames are seconds apart, and asked from outside it was gone
      // again before the first answer: the page itself notes at each frame what it showed
      await E(() => { const M = document.getElementById('minimap'); window.__pk = { radar: false, o: 0, n: 0 }; const f = () => { const p = window.__pk; if (!p) return; p.n++; p.radar = p.radar || window.__preview.hudmode.shown().radar; p.o = Math.max(p.o, +getComputedStyle(M).opacity); requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await tapAt(pk); let r = null;
      for (const e1 = Date.now() + 9000 * (process.env.CI ? 3 : 1); Date.now() < e1;) { r = await E(() => ({ ...window.__pk })); if (r.radar && r.o === 1) break; await sleep(150); }
      await E(() => { window.__pk = null; }); const o = String(r.o);
      check('Fade: a tap on the corner shows the radar', r.radar && o === '1', { r, o });
      await shot('fade_peek.png', 'Fade: the radar after a tap on its corner');
      const e2 = Date.now(); let r2 = r; while (r2.radar && Date.now() - e2 < 30000) { await frames(1); r2 = await HM(); }
      check('Fade: the radar goes away again after a while', !r2.radar);
    }
    // a way mark brings the radar
    const km = await E(() => window.__preview.state());
    await E((k) => window.__preview.radar.setWaypoint({ x: k.x_km + 0.15, y: k.y_km + 0.1 }), km);
    await frames(3); await sleep(300);
    check('Fade: a way mark brings the radar', (await HM()).radar);
    await E(() => window.__preview.radar.setWaypoint(null)); await frames(2);
    // riding brings the radar
    await E(async () => { const h = window.__preview.hero._h; const m = h.mount; if (!m.horse) await m.spawnHorse(); m.horse.pos.copy(h.state.pos); m.horse.state = 'waiting'; m.mount(); });
    const e3 = Date.now(); let rr = await HM(); while (!rr.radar && Date.now() - e3 < 60000) { await frames(1); rr = await HM(); }
    check('Fade: riding brings the radar', rr.radar);
    await shot('fade_ride.png', 'Fade: on horseback (the radar back)');
    await E(() => { const m = window.__preview.hero._h.mount; m.gait = 0; m.dismount(true); }); await frames(4);
    // the horse waits 60 m off, out of the way of the walkers met next (by it, the context button is Mount)
    await E(() => { const m = window.__preview.hero._h.mount; if (m.horse) { m.horse.pos.x += 60; m.horse.state = 'waiting'; } }); await frames(2);
  }

  // ------------------------------------------------------------------ the context button's sign (HUD4)
  if (want('fade') || want('classic')) {
    await goHome();
    await E(() => window.__preview.hero.goToWalker(1)); await frames(4);
    const c = await E(() => { const b = document.querySelector('#hero-ui .hc-btn[data-hc="context"]'); return b && b.classList.contains('on') ? { svg: !!b.querySelector('svg path'), word: b.textContent.trim(), s: Math.round(b.getBoundingClientRect().width) } : null; });
    check('the context button shows a sign and one word (Talk), 72 px', !!c && c.svg && c.word === 'Talk' && c.s >= 70, c);
    const a = await btnBox('attack');
    check('the main button (Strike) is 72 px', !!a && a.s >= 70, a);
    await shot('context_talk.png', 'the context button with its sign: Talk');
    await goHome();
  }

  // ------------------------------------------------------------------ Always on, Compass
  if (want('classic')) {
    step('classic');
    await setMode('classic');
    const s = await HM();
    check('Always on: the radar, the bars and the weapon line are shown', s.radar && s.bars && s.status, s);
    await atSizes('classic', 'Always on: on foot');
  }
  if (want('compass')) {
    step('compass');
    await setMode('compass');
    await goHome();
    await frames(4);
    const c0 = await E(() => window.__preview.hudmode.compass());
    check('Compass: the strip is shown, the radar is not', c0.on && (await E(() => getComputedStyle(document.getElementById('minimap')).display)) === 'none', c0);
    const q = (c) => c.marks.filter((m) => m.startsWith('q ')).map((m) => m.split(':')[1]).sort().join('');
    await E(() => { window.__preview.face(180); }); await frames(6); await sleep(400);
    const c1 = await E(() => window.__preview.hudmode.compass());
    check('Compass: the quarters on the strip move as the view turns', q(c0) !== q(c1) || JSON.stringify(c0.marks) !== JSON.stringify(c1.marks), { a: c0.marks, b: c1.marks });
    await E(() => window.__preview.face(0)); await frames(4);
    await atSizes('compass', 'Compass: the strip in place of the radar');
    await setMode('fade');
  }

  // ------------------------------------------------------------------ the small map's own row: Round, Strip, Fades after 6 s
  if (want('map')) {
    step('map');
    await goHome(); await E(() => window.__preview.ui.profiles.setSetting('guidance', 'wind'));
    const map = async (m) => { await E((x) => window.__preview.ui.profiles.setSetting('radar_mode', x), m); await frames(4); await sleep(700); return { ...(await HM()), map: await E(() => window.__preview.hudmode.map()), strip: (await E(() => window.__preview.hudmode.compass())).on, box: await E(() => { const e = document.getElementById('minimap'); return getComputedStyle(e).display !== 'none'; }) }; };
    await setMode('fade'); let q = await map('round'); await sleep(7000); await frames(3); q = { ...q, ...(await HM()) };
    check('Round map: always there, though the rest of the HUD fades', q.map === 'round' && q.radar && q.box && !q.strip, q);
    q = await map('strip'); check('Compass strip: the strip, no round map', q.map === 'strip' && q.strip && !q.box, q);
    await map('fade'); { const km = await E(() => window.__preview.state()); await E((k) => window.__preview.radar.setWaypoint({ x: k.x_km + 0.15, y: k.y_km + 0.1 }), km); await frames(3); }
    // (the mode is asked ten times a second: three quick pictures can be sooner, one slow one later)
    let on = false; for (let i = 0; i < 40 && !on; i++) { on = (await HM()).radar; if (!on) await sleep(250); }
    // (noted by the page itself at each picture: how long after the way mark went the map was still there)
    const ms = await E(() => new Promise((ok) => { const M = window.__preview.hudmode, t0 = performance.now(); let last = 0; window.__preview.radar.setWaypoint(null); const f = () => { const t = performance.now() - t0; if (M.shown().radar) last = t; if ((t > 1500 && !M.shown().radar) || t > 90000) ok([Math.round(last), Math.round(t)]); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
    check('Fades after 6 s: the map stays 6 s after its reason is gone, then goes', on && ms[1] >= 5900 && ms[1] < 90000 && ms[0] < 12000, { on, ms });
    await E(() => { window.__preview.ui.profiles.setSetting('guidance', 'path'); window.__preview.ui.profiles.setSetting('radar_mode', ''); });
    // the row in Settings, in Hindi
    await E(() => window.__preview.ui.profiles.setSetting('language', 'hi')); await frames(3); await tapUi(await centre('.ui-pausebtn')); await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 30000 }); await tapSel('[data-ui="settings"]');
    const row = await E(() => { const r = document.querySelector('[data-ui="set_radar_mode"]'); if (r) r.scrollIntoView({ block: 'center' }); return r && r.textContent; }); await sleep(300); await shot('map_row_hi.png', 'Settings in Hindi: the small map');
    check('Settings has the row of the small map, in Hindi', /छोटा नक्शा/.test(row || '') && /गोल नक्शा|दिशा पट्टी|अपने आप छिपे/.test(row || ''), row);
    await page.keyboard.press('Escape'); await sleep(300); await page.keyboard.press('Escape'); await sleep(300); await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 30000 });
    await E(() => window.__preview.ui.profiles.setSetting('language', 'en')); await setMode('fade');
  }

  // ------------------------------------------------------------------ every button keeps its place
  if (want('places')) {
    step('places');
    await setMode('fade'); await goHome();
    const vp0 = page.viewportSize();
    const boxes = () => E(() => Object.fromEntries([...document.querySelectorAll('#hero-ui .hc-btn.on')].map((b) => { const r = b.getBoundingClientRect(); return [b.dataset.hc, r.width ? [Math.round(r.left), Math.round(r.top)] : null]; }).filter((x) => x[1])));
    const food = (on) => E((v) => { const h = window.__preview.hero._h, q = h.satchel; window.__food = window.__food || q.items().map((x) => [x.id, q.count(x.id)]); if (v) for (const [id, n] of window.__food) q.give(id, n - q.count(id)); else for (const [id] of window.__food) q.take(id, q.count(id)); h.ui.lastKey = ''; }, on);
    for (const [vw, vh] of [[640, 360], [915, 412]]) {
      await page.setViewportSize({ width: vw, height: vh }); await sleep(300); await frames(3);
      await food(false); await frames(3); let no = await boxes(); for (const e1 = Date.now() + 20000; no.quick && Date.now() < e1;) { await frames(2); no = await boxes(); } await shot(`places_${vw}_nofood.png`, `${vw}x${vh}: no food: its place is empty`);
      await food(true); await frames(3); let yes = await boxes(); for (const e1 = Date.now() + 20000; !yes.quick && Date.now() < e1;) { await frames(2); yes = await boxes(); } await shot(`places_${vw}_food.png`, `${vw}x${vh}: food has come`);
      const moved = Object.keys(no).filter((k) => yes[k] && (yes[k][0] !== no[k][0] || yes[k][1] !== no[k][1]));
      check(`${vw}x${vh}: food comes and no button moves (the satchel stays where it was)`, !no.quick && !!yes.quick && !!no.satchel && moved.length === 0, { moved, no, yes });
    }
    // the editor's panel (size, opacity) is never on the button it is about, whichever set and button
    await page.setViewportSize({ width: 640, height: 360 }); await sleep(300); await frames(3);
    await tapUi(await centre('.ui-pausebtn')); await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 30000 });
    await tapSel('[data-ui="settings"]'); await tapSel('[data-ui="set_touch_layout_open"]'); await page.waitForSelector('#te', { timeout: 30000 });
    const over = []; let seen = 0;
    for (let k = 0; k < 6; k++) {
      const st = await E(() => window.__preview.ui.touchEditor());
      for (const n of Object.keys(st.places)) {
        await tapUi(st.places[n]);
        const r = await E((x) => { const b = document.querySelector(`#te [data-n="${x}"]`).getBoundingClientRect(), p = document.querySelector('#te .te-panel.on')?.getBoundingClientRect(); return { sel: window.__preview.ui.touchEditor().sel, p: p && [p.left, p.top, p.right, p.bottom].map(Math.round), hit: !p || (p.left < b.right && p.right > b.left && p.top < b.bottom && p.bottom > b.top) }; }, n);
        seen++; if (r.sel !== n || r.hit) over.push([st.set, n, r]);
        if (st.set === 'fight' && n === 'dodge') await shot('places_editor_640.png', 'the editor at 640x360: Roll chosen, the panel at the far side');
      }
      await tapSel('[data-ui="te_next"]');
    }
    check('editor at 640x360: the size panel lies on none of the buttons it is about', seen >= 18 && over.length === 0, { seen, over });
    await tapSel('[data-ui="te_done"]'); await page.setViewportSize(vp0); await page.keyboard.press('Escape'); await sleep(300); await page.keyboard.press('Escape'); await sleep(300);
    await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 30000 }); await goHome();
  }
  // ------------------------------------------------------------------ the editor
  if (want('editor')) {
    step('editor');
    await setMode('fade');
    await goHome();
    const a0 = await btnBox('attack');
    const pb = await centre('.ui-pausebtn'); await tapUi(pb);
    await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 30000 });
    await tapSel('[data-ui="settings"]');
    await tapSel('[data-ui="set_touch_layout_open"]');
    await page.waitForSelector('#te', { timeout: 30000 });
    let st = await E(() => window.__preview.ui.touchEditor());
    check('the editor opens from Settings with the On foot set', !!st && st.set === 'foot' && !!st.places.attack, st);
    await shot('editor_open.png', 'the touch layout editor: On foot');
    // move Strike up and to the left
    const from = st.places.attack, to = { x: from.x - 170, y: from.y - 40 };
    await drag(from, to);
    st = await E(() => window.__preview.ui.touchEditor());
    let L = await E(() => window.__preview.ui.touchLayout());
    check('editor: Strike dragged to a new place (kept)', Math.abs(st.places.attack.x - to.x) < 3 && Math.abs(st.places.attack.y - to.y) < 3 && !!L.sets.foot && !!L.sets.foot.attack, { place: st.places.attack, to, rec: L.sets.foot });
    // tap it: its size and opacity
    await tapUi(st.places.attack);
    check('editor: a tap chooses the button (its size and opacity)', (await E(() => window.__preview.ui.touchEditor().sel)) === 'attack' && !!(await centre('#te .te-panel.on')));
    await page.locator('[data-ui="te_size"]').fill('120'); await sleep(150);
    await page.locator('[data-ui="te_opacity"]').fill('50'); await sleep(150);
    L = await E(() => window.__preview.ui.touchLayout());
    st = await E(() => window.__preview.ui.touchEditor());
    check('editor: Strike made bigger (120 %) and more see-through (50 %)', L.sets.foot.attack.k === 1.2 && L.sets.foot.attack.o === 0.5 && st.places.attack.s >= 86, { rec: L.sets.foot.attack, s: st.places.attack.s });
    await shot('editor_resized.png', 'the editor: Strike moved, 120 %, 50 % opacity');
    // a drop on another button: refused, the button goes back
    const sec = st.places.second, thirdP = st.places.third;
    await drag(thirdP, { x: sec.x + 4, y: sec.y + 2 });
    await sleep(1200);
    st = await E(() => window.__preview.ui.touchEditor()); L = await E(() => window.__preview.ui.touchLayout());
    check('editor: a drop on another button is refused (it goes back)', !L.sets.foot.third && Math.abs(st.places.third.x - thirdP.x) < 2 && Math.abs(st.places.third.y - thirdP.y) < 2, { third: st.places.third, was: thirdP });
    // other sets: the horse set has its own buttons
    await tapSel('[data-ui="te_next"]');
    check('editor: the next set (Fight) has its own buttons', (await E(() => window.__preview.ui.touchEditor().set)) === 'fight' && !!(await E(() => window.__preview.ui.touchEditor().places.dodge)));
    await shot('editor_fight.png', 'the editor: the Fight set');
    await tapSel('[data-ui="te_done"]');
    check('editor: Done closes it', !(await E(() => window.__preview.ui.touchEditor())));
    await page.keyboard.press('Escape'); await sleep(300); await page.keyboard.press('Escape'); await sleep(300);
    await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 30000 });
    await frames(4); await sleep(300);
    const a1 = await btnBox('attack');
    check('in play: Strike where it was put, bigger, see-through', !!a1 && Math.abs(a1.x - to.x) < 4 && Math.abs(a1.y - to.y) < 4 && a1.s >= 86 && Math.abs(Number(a1.o) - 0.5) < 0.02, { a0, a1, to });
    await layoutCheck('in play with the moved Strike');
    await shot('play_moved.png', 'in play: Strike moved, bigger and see-through');

    // a reload keeps it; per player: the first player owns the plain keys, a second one has the defaults
    await boot();
    await E((m) => { window.__hm = new Function('all', `return (${m})(all)`); }, measure.toString());
    await E(() => { const st = window.__preview.state(); window.__home = { x: st.x_km, y: st.y_km }; });
    const a2 = await btnBox('attack');
    check('after a reload: Strike still where it was put', !!a2 && Math.abs(a2.x - a1.x) < 4 && Math.abs(a2.y - a1.y) < 4 && a2.s === a1.s, { a1, a2 });
    // the player whose layout it is: the one playing now (the page may have made one), else the first one made now
    let p1 = await E(() => window.__preview.ui.profiles.active());
    if (!p1) p1 = await E(() => window.__preview.ui.profiles.create('Asha', 'sun'));
    await frames(3);
    const a3 = await btnBox('attack');
    check('the player playing keeps the layout made before', !!p1 && !!a3 && Math.abs(a3.x - a1.x) < 4, { p1, a3 });
    const p2 = await E(() => window.__preview.ui.profiles.create('Bina', 'lotus'));
    await frames(3); await sleep(300);
    const a4 = await btnBox('attack');
    check('a second player has the default layout', !!p2 && !!a4 && Math.abs(a4.x - a0.x) < 4 && Math.abs(a4.y - a0.y) < 4 && a4.s === a0.s, { a0, a4 });
    await E((id) => window.__preview.ui.profiles.switchTo(id), p1); await frames(3); await sleep(300);
    const a5 = await btnBox('attack');
    check('back to the first player: his layout comes back', !!a5 && Math.abs(a5.x - a1.x) < 4 && Math.abs(a5.y - a1.y) < 4, { a1, a5 });
    // Reset
    await tapUi(await centre('.ui-pausebtn'));
    await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 30000 });
    await tapSel('[data-ui="settings"]');
    await tapSel('[data-ui="set_touch_layout_open"]');
    await page.waitForSelector('#te', { timeout: 30000 });
    await tapSel('[data-ui="te_reset"]');
    L = await E(() => window.__preview.ui.touchLayout());
    check('Reset: the On foot set back to the defaults', !L.sets.foot, L);
    await tapSel('[data-ui="te_done"]');
    await page.keyboard.press('Escape'); await sleep(300); await page.keyboard.press('Escape'); await sleep(300);
    await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 30000 });
    await frames(4); await sleep(300);
    const a6 = await btnBox('attack');
    check('after Reset, in play: Strike in its default place', !!a6 && Math.abs(a6.x - a0.x) < 4 && Math.abs(a6.y - a0.y) < 4 && a6.s === a0.s, { a0, a6 });
  }

  // ------------------------------------------------------------------ a notch (safe-area insets faked)
  if (want('notch')) {
    step('notch');
    await goHome();
    await E(() => { const r = document.documentElement.style; r.setProperty('--safe-l', '44px'); r.setProperty('--safe-r', '24px'); r.setProperty('--safe-b', '18px'); });
    await frames(3); await sleep(300);
    await setMode('classic');
    await atSizes('notch', 'a notch on the left (44 px), round corners (24 px), the home bar (18 px)', [[640, 360], [844, 390], [932, 430]]);
    const pb = await centre('.ui-pausebtn');
    check('notch: the pause button 12 px clear of the notch', pb && pb.x - pb.w / 2 >= 44 + 12 - 1, pb);
    // the editor refuses a drop in the notch
    await tapUi(pb);
    await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 30000 });
    await tapSel('[data-ui="settings"]');
    await tapSel('[data-ui="set_touch_layout_open"]');
    await page.waitForSelector('#te', { timeout: 30000 });
    const st = await E(() => window.__preview.ui.touchEditor());
    await drag(st.places.third, { x: 20, y: 250 });
    await sleep(1200);
    const L = await E(() => window.__preview.ui.touchLayout());
    check('notch: the editor refuses a drop in the notch', !(L.sets.foot && L.sets.foot.third), L.sets.foot);
    await shot('notch_editor.png', 'the editor with a notch: the kept places hatched');
    await tapSel('[data-ui="te_done"]');
    await page.keyboard.press('Escape'); await sleep(300); await page.keyboard.press('Escape'); await sleep(300);
    await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 30000 });
    await E(() => { const r = document.documentElement.style; for (const k of ['--safe-l', '--safe-r', '--safe-b']) r.removeProperty(k); });
    await setMode('fade');
  }

  // ------------------------------------------------------------------ Hindi
  if (want('hindi')) {
    step('hindi');
    await setMode('classic');
    await E(() => window.__preview.ui.profiles.setSetting('language', 'hi')); await frames(4); await sleep(1500);
    const f = await E(() => { const g = document.getElementById('game-ui'), h = document.getElementById('hero-ui'); const cs = getComputedStyle(g); return { hi: g.classList.contains('hi') && h.classList.contains('hi'), fs: cs.getPropertyValue('--hud-fs').trim(), lh: (() => { const c = getComputedStyle(g.querySelector('.g-top')); return +(parseFloat(c.lineHeight) / parseFloat(c.fontSize)).toFixed(2); })(), btn: getComputedStyle(document.querySelector('#hero-ui .hc-btn')).fontSize }; });
    check('Hindi: the HUD text a size bigger (16 px), line height 1.4, button words 12 px', f.hi && f.fs === '16px' && Math.abs(f.lh - 1.4) < 0.02 && f.btn === '12px', f);
    await atSizes('hindi', 'Hindi: Always on, on foot', [[640, 360], [932, 430]]);
    await E(() => window.__preview.ui.profiles.setSetting('language', 'en')); await frames(3);
    await setMode('fade');
  }

  // ------------------------------------------------------------------ every mode at the phone sizes (Fade in a fight: the bars shown)
  if (want('sizes')) {
    step('sizes');
    await setMode('fade');
    await goHome();
    await E(() => window.__preview.hero.hurt(3)); await frames(2);
    await atSizes('fade', 'Fade: just hit (the bars shown)');
  }

  // ------------------------------------------------------------------ much at once (30 Dec: "one thing lies over the other in many places")
  if (want('busy')) {
    step('busy'); await setMode('fade'); await goHome();
    const all = async (tag) => { for (const l of ['en', 'hi']) { await E((x) => window.__preview.ui.profiles.setSetting('language', x), l); for (const [w, h] of [[640, 360], [800, 360], [915, 412]]) { await page.setViewportSize({ width: w, height: h }); await frames(3); await sleep(700); await frames(1); const m = await E(() => window.__hm(true)); check(`busy, ${tag}, ${l} ${w}x${h}: nothing lies over another`, !m.hits.length, m.hits); const o = m.off.filter((x) => !/hc-|label/.test(x)); check(`busy, ${tag}, ${l} ${w}x${h}: the arrow and the cards are on the screen`, !o.length, o); await shot(`busy_${tag}_${l}_${w}.png`, `${tag}, ${l}, ${w}x${h}`); } } await E(() => window.__preview.ui.profiles.setSetting('language', 'en')); };
    await E(() => window.__preview.hero.goToWalker(1)); await frames(4); await all('people');
    await E(() => window.__preview.game._game.startArchery({ objectiveId: 't', params: { arrows: 5 } })); await frames(4); await all('archery'); await E(() => { const g = window.__preview.game._game; g.stopArchery(); }); await frames(2);
    await E(() => { window.__preview.goal.open('ask'); }); await frames(2); for (const [w, h] of [[640, 360], [800, 360], [915, 412]]) { await page.setViewportSize({ width: w, height: h }); await E(() => { const G = window.__preview.game._game.goalCard; if (!G.card.classList.contains('on')) G.open('ask'); }); await frames(3); await sleep(500); const m = await E(() => window.__hm(true)); check(`busy, the goal card ${w}x${h}: nothing lies over another`, !m.hits.length, m.hits); await shot(`busy_card_${w}.png`, `the goal card, ${w}x${h}`); } await E(() => window.__preview.game._game.goalCard.close());
    await E(() => { const P = window.__preview, H = P.game._game.hud; P.hero.spawnFoe(3.2); P.hero._h.weapons.choose('sword'); P.game.heat.crime('strike_person', true); H.showTimer('t', 'Time', 3400); H.showWarning('You are leaving the place', 9); H.showSubtitle('npc_drona', 'Stop them at the gate, all of you!', 600); }); await frames(6); await all('fight');
    await E(async () => { const P = window.__preview, g = P.game._game, x = P.hero._h, m = x.mount; for (const n of [...g.npcs.values()]) if (n.localId === 'test_bandit') g.despawnNpc(n.id); x.melee.unlock(); g.hud.showWarning(null); g.hud.showSubtitle('npc_drona', 'Ride to the ford!', 0.1); if (!m.horse) await m.spawnHorse(); m.horse.pos.copy(x.state.pos); m.horse.state = 'waiting'; m.mount(); m.faster(); P.game.heat.crime('strike_person', true); }); await frames(8); await all('ride');
  }

  report.errors.push(...(await E(() => window.__preview.errors.slice())));
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String((e && e.stack) || e); }
check('no page errors', report.errors.length === 0, report.errors.slice(0, 5));
report.passed = !failed; report.seconds = Math.round((Date.now() - t0) / 1000);
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
console.log(failed ? `HUDMODE: FAILED (${pass} passed)` : `HUDMODE: ALL PASSED (${pass})`);
process.exit(failed ? 1 : 0);
