// A new player on a phone (wave 6, "realplay"): the owner played an APK and found too much text, hard English,
// overlaps, buttons that did nothing and missions that got stuck.  This test plays the game the way he did, with
// touch only, on two phone sizes held sideways, from the very first launch, and takes a picture at every step.
// Every picture is also checked by a screen audit (the page's own layout): words cut off or outside the screen,
// two pieces of text over each other, a key letter on a touch screen, a line of more than 12 words.
//   first  800 x 360: the "Who is playing?" screen, the title, the menu, New game, the cold open's fight (taps on
//          Strike), the opening skipped by a hold, chapter 1 (the start card, the master's words tapped through, the
//          bows walked with the stick, the rest played by the test autopilot with a picture at each stage), the
//          "Mission complete" card, the lent horse taken with the context button, and then free roam with every
//          button a player sees: the market (buy a meal), side work (the job post), the horse, a talk, the wanted
//          level and getting away from it, a Patra letter, the map, the Journey and the Chronicle, the settings.
//   small  640 x 360: free roam (ch01 passed) with the same screens, on the smallest phone.
//   later (wave 7, test_realplay3.mjs): the story further on, from the Chapters screen (a chapter's save): chapters 2,
//          7, 14 at 800 x 360 and 4, 10, 17 at 640 x 360: Travel, the marker, the start card, the talk tapped through,
//          the answers tapped (the great choice of chapter 10), a fight by taps on Strike, a chariot race on the stick;
//          Kirti from the Journey, a witness who runs for the watch, the Guide's three modes, an ending and after it.
//   hour (on its own): what of the first hour no robot may do for him, by the thumb alone, in one language (HOUR_LANG=en|hi):
//          arrows (Draw held, the thumb slid to the straw man, let go), fists (Block at the gold sign, then Strike), the ox
//          cart on the stick, the river (the one arrow, a man pulled out swimming), and the game put away in the middle of
//          ch01_raising_the_arena and gone on with.  HOUR_ONLY=arrows,cart: only these.
// Env: REALPLAY_PARTS=first,small (default both; later on its own), REALPLAY_OUT (the pictures' folder under out/),
// FIRST_LANG=hi ("first" in Hindi, chosen on the first screen), LATER_CH=2,10 (some chapters of "later" only).  Pictures: preview/out/realplay/*.png, report.json there.
//   node preview/test_realplay.mjs            (after: npm run build)
// Exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('REALPLAY_PARTS', ['first', 'small', 'later', 'hour']); knownParts('HOUR_ONLY', ['arrows', 'fists', 'cart', 'river', 'away', 'bird', 'looks', 'marks', 'fight']);
import { awake } from './awake.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', process.env.REALPLAY_OUT || 'realplay');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOW = process.env.CI ? 3 : 1;
const PARTS = (process.env.REALPLAY_PARTS || 'first,small').split(',');
const report = { started: new Date().toISOString(), checks: [], shots: [], errors: [], audit: [] };
let failed = false, passes = 0;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; else passes++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); return !!ok; };
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const T0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);
const PHONE_UA = playwright.devices['Pixel 7 landscape'].userAgent;

// ---------------------------------------------------------------- the screen audit (runs in the page)
// What a player would see as broken on this picture: text cut off (an ellipsis or a box too small for its words),
// text outside the screen, two texts over each other, a key letter on a touch screen, a line of more than 12 words.
function auditPage() {
  const vw = innerWidth, vh = innerHeight;
  const seen = (e) => {
    for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
      const cs = getComputedStyle(x);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.15) return false;
    }
    return true;
  };
  const ownText = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
  const roots = [...document.querySelectorAll('#game-ui, #hero-ui, .ui-layer, #labels, #loading, .pf-who, #ob6')];
  const boxes = [];
  for (const root of roots) for (const e of root.querySelectorAll('*')) {
    if (/^(SCRIPT|STYLE|svg|path|circle|line|g|rect|polyline|polygon|CANVAS)$/i.test(e.tagName)) continue;
    const t = ownText(e); const isBtn = e.tagName === 'BUTTON';
    if (!t && !isBtn) continue;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    if (!seen(e)) continue;
    // what of it can be seen: the box clipped by the scrolling or clipping boxes round it (a list's row scrolled away)
    let v = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) {
      const cs = getComputedStyle(x); if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const q = x.getBoundingClientRect(); v = { left: Math.max(v.left, q.left), top: Math.max(v.top, q.top), right: Math.min(v.right, q.right), bottom: Math.min(v.bottom, q.bottom) };
    }
    const vis = { ...v, width: Math.max(0, v.right - v.left), height: Math.max(0, v.bottom - v.top) };
    boxes.push({ e, t: t || (e.textContent || '').replace(/\s+/g, ' ').trim(), r, vis, isBtn, root: root.id || root.className });
  }
  const out = { cut: [], off: [], overlap: [], keys: [], long: [], latin: [], n: boxes.length };
  const name = (b) => `${b.e.tagName.toLowerCase()}${b.e.className && typeof b.e.className === 'string' ? '.' + b.e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} "${b.t.slice(0, 40)}"`;
  const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  for (const b of boxes) {
    const cs = getComputedStyle(b.e);
    if (b.t && (cs.textOverflow === 'ellipsis' || cs.overflow === 'hidden' || cs.overflowX === 'hidden') && b.e.scrollWidth > b.e.clientWidth + 2) out.cut.push(name(b));
    if (b.r.right > vw + 1 || b.r.bottom > vh + 1 || b.r.left < -1 || b.r.top < -1) {
      // a panel that scrolls is fine: only what sits outside a scrolling parent's box counts
      let sc = false; for (let x = b.e.parentElement; x; x = x.parentElement) { const s = getComputedStyle(x); if (/(auto|scroll)/.test(s.overflowY + s.overflowX)) { sc = true; break; } }
      if (!sc) out.off.push(`${name(b)} [${Math.round(b.r.left)},${Math.round(b.r.top)} ${Math.round(b.r.width)}x${Math.round(b.r.height)}]`);
    }
    if (touch && b.e.tagName === 'KBD') out.keys.push(name(b));
    if (touch && /\b(Press|press) [A-Z]\b|\bkey\b|\bEsc\b|\bShift\b|\bCtrl\b|\bSpace\b/.test(b.t)) out.keys.push(name(b));
    const nw = b.t.split(/\s+/).filter(Boolean).length; if (nw > 12 && !/[ऀ-ॿ]/.test(b.t)) out.long.push(`${nw} words: ${b.t.slice(0, 90)}`);
  }
  out.latin = boxes.filter((b) => b.t && /[A-Za-z]{3,}/.test(b.t) && !/[\u0900-\u097F]/.test(b.t)).map(name);          // (English words; read only when the game is in Hindi)
  // two pieces of text over each other (not one inside the other; only the leaves with words)
  const leaves = boxes.filter((b) => b.t && !boxes.some((c) => c !== b && b.e.contains(c.e) && c.t));
  for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) {
    const a = leaves[i], b = leaves[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    // words of one line that wraps (a speaker's name and his words): not two texts over each other
    if (a.e.parentElement === b.e.parentElement && (getComputedStyle(a.e).display === 'inline' || getComputedStyle(b.e).display === 'inline')) continue;
    const A = a.vis, B = b.vis; if (A.width < 2 || A.height < 2 || B.width < 2 || B.height < 2) continue;
    const ix = Math.min(A.right, B.right) - Math.max(A.left, B.left), iy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
    if (ix <= 3 || iy <= 3) continue;
    // the sign of a blow (gold, red) stands over the head of him who strikes, so on his own name, for less than a second
    if ([[a, b], [b, a]].some(([p, q]) => p.e.classList.contains('fw') && q.e.classList.contains('g-tag')) && Math.abs(A.left + A.right - B.left - B.right) < 24) continue;
    const small = Math.min(A.width * A.height, B.width * B.height);
    if (ix * iy > 0.2 * small) {
      // the one drawn on top hides the other: count it only if neither is fully covered by an opaque panel between
      out.overlap.push(`${name(a)} x ${name(b)}`);
    }
  }
  return out;
}

async function openPhone(name, vp, query, opts = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: PHONE_UA });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000 * SLOW);
  const errors = [];
  page.on('pageerror', (e) => { errors.push(`${name}: ${e}`); report.errors.push(`${name}: ${String(e).slice(0, 300)}`); console.log('  page error:', String(e).slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) { errors.push(`${name} console: ${m.text()}`); } });
  const tLoad = Date.now();
  await page.goto(`http://127.0.0.1:${port}/${query}`, { waitUntil: 'load' });
  const E = (fn, a) => page.evaluate(fn, a);
  const cdp = await ctx.newCDPSession(page);
  const frames = async (k) => { const f0 = await E(() => window.__preview ? window.__preview.frames : 0); await page.waitForFunction((f) => window.__preview && window.__preview.frames >= f, f0 + k, { timeout: 240000 * SLOW }); };
  let n = 0;
  const audit = async () => E(`(${auditPage.toString()})()`);
  const shot = async (file, note, o = {}) => {
    const mode = await E(() => (window.__preview && window.__preview.ui ? window.__preview.ui.mode() : 'loading')).catch(() => 'loading');
    if (mode === 'play' && !o.still) { await E(() => { const g = window.__preview.game && window.__preview.game._game; if (g && g.autopilot && g.autopilot.on) g.autopilot.renderLeft = Math.max(g.autopilot.renderLeft || 0, 4); }); await frames(2); } else await sleep(700);
    const f = path.join(OUT, `${name}_${String(++n).padStart(2, '0')}_${file}.png`);
    await page.screenshot({ path: f, timeout: 300000 });
    const a = await audit().catch((e) => ({ err: String(e) }));
    report.shots.push({ file: path.relative(HERE, f), note, audit: a });
    const bad = a && ((a.cut || []).length + (a.off || []).length + (a.overlap || []).length + (a.keys || []).length + (a.long || []).length);
    step(`picture ${path.basename(f)}${bad ? '  AUDIT ' + JSON.stringify({ cut: a.cut, off: a.off, overlap: a.overlap, keys: a.keys, long: a.long }).slice(0, 900) : ''}`);
    report.audit.push({ file: path.basename(f), ...a });
    return a;
  };
  // touch: a tap of one finger (id 5) at a point; a button of the hero's touch layout by name
  const tapAt = async (p, holdMs = 0) => {
    if (!holdMs) { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await frames(2); return; }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }); await frames(3); await sleep(holdMs);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(2);
  };
  const centre = (sel) => E((s) => { const b = document.querySelector(s); if (!b) return null; const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return r.width && cs.display !== 'none' && cs.visibility !== 'hidden' ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : null; }, sel);
  const btn = (hc) => centre(`#hero-ui .hc-btn.on[data-hc="${hc}"]`);
  const tapBtn = async (hc, holdMs = 0, waitMs = 60000) => {
    let p = await btn(hc); const end = Date.now() + waitMs * SLOW; while (!p && Date.now() < end) { await frames(1); p = await btn(hc); }
    if (!p) return false; await tapAt(p, holdMs); return true;
  };
  // a tap on a menu element (the page's own tap: touch events and the click)
  const tapSel = async (sel, waitMs = 60000) => { const ok = await page.waitForSelector(sel, { state: 'visible', timeout: waitMs * SLOW }).then(() => true).catch(() => false); if (!ok) return false; await page.tap(sel).catch(() => {}); await sleep(300); return true; };
  // the stick: push toward a direction in the screen (dx right, dy down; -1..1) for some frames
  const stick = async (dx, dy, nFrames) => {
    const st = { x: vp.width * 0.16, y: vp.height * 0.72, id: 1 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [st] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...st, x: st.x + dx * 50, y: st.y + dy * 50 }] });
    await frames(nFrames);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(1);
  };
  return { ctx, page, E, frames, shot, audit, tapAt, tapBtn, tapSel, btn, centre, stick, errors, cdp, tLoad, vp };
}

// the hero walks with the stick toward a point (F0 metres) for a while, steering by the camera
async function walkTo(P, getTarget, maxFrames = 40, near = 3, push = 48) {
  const { E, cdp, frames, vp } = P;
  const st = { x: vp.width * 0.16, y: vp.height * 0.72, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [st] });
  let d0 = null, d = null;
  for (let i = 0; i < maxFrames; i++) {
    const s = await E(getTarget);
    if (!s) break; d = s.d; if (d0 === null) d0 = d; if (d < near) break;
    // the target's bearing against the camera's yaw: the stick's x, y
    const a = s.bearing - s.camYaw; const sx = -Math.sin(a), sy = -Math.cos(a);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...st, x: st.x + sx * push, y: st.y + sy * push }] });
    await frames(2);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(1);
  return { d0, d };
}

// ================================================================= first: a new player, from the first launch
const FIRST_HI = process.env.FIRST_LANG === 'hi';
async function partFirst() {
  const vp = { width: 800, height: 360 };
  const P = await openPhone(FIRST_HI ? 'first_hi' : 'first', vp, '?who=1&title=1');
  const { page, E, frames, shot, tapSel, tapBtn, tapAt } = P;
  // the loading screen, as early as it can be seen
  await page.waitForSelector('#loading', { timeout: 60000 }).catch(() => {});
  await shot('loading', 'the first launch: the loading screen');
  await page.waitForFunction(() => window.__preview && window.__preview.ui && ['who', 'title'].includes(window.__preview.ui.mode()), null, { timeout: 300000 * SLOW });
  const firstScreenS = Math.round((Date.now() - P.tLoad) / 100) / 10;
  const mode0 = await E(() => window.__preview.ui.mode());
  check('first: a first launch asks "Who is playing?"', mode0 === 'who', mode0);
  report.times = { first_screen_s: firstScreenS };
  let a = await shot('who', 'Who is playing?: a name and a crest, one Play button');
  check('first: the Who screen fits the phone (nothing cut, nothing off the screen)', a.cut.length === 0 && a.off.length === 0 && a.overlap.length === 0, a);
  if (FIRST_HI) {                    // the language as a new player picks it: a tap on the first screen
    await tapSel('[data-ui="who_lang_hi"]'); await sleep(800); a = await shot('who_hi', 'Who is playing?, after a tap on the Hindi button');
    check('first: the Hindi button turns the Who screen into Hindi, and it still fits', await E(() => /[\u0900-\u097F]/.test(document.querySelector('[data-ui="who_play"]')?.textContent || '')) && a.cut.length === 0 && a.off.length === 0 && a.overlap.length === 0, a);
  }
  await tapSel('[data-ui="who_play"]');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'title', null, { timeout: 60000 * SLOW });
  a = await shot('title', 'the title after the player is made');
  await page.waitForFunction(() => window.__preview.ready, null, { timeout: 400000 * SLOW });
  report.times.ready_s = Math.round((Date.now() - P.tLoad) / 1000);
  await tapSel('.ui-title');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'menu', null, { timeout: 60000 * SLOW });
  a = await shot('menu', 'the main menu on a phone');
  check('first: the main menu fits (nothing cut or off the screen)', a.cut.length === 0 && a.off.length === 0, a);
  await tapSel('[data-ui="new_game"]');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'intro', null, { timeout: 120000 * SLOW });
  await sleep(2500); await shot('cold_line', 'the cold open: its first line');
  // ---- the fight at the gate: taps on Strike while a man is near
  await page.waitForFunction(() => window.__preview.ui.fight().on, null, { timeout: 240000 * SLOW });
  await sleep(800); a = await shot('fight', 'the fight at the gate: the spear, the first hint');
  let taps = 0, pic = false; const fEnd = Date.now() + 420000 * SLOW;
  for (;;) {
    const st = await E(() => window.__preview.ui.fight());
    if (!st.on) break;
    if (Date.now() > fEnd) { step('the fight takes too long here: Skip'); await E(() => window.__preview.ui.skipFight()); break; }
    const near = st.foes.filter((f) => !f.down && !f.gone && f.dist < 3.2);
    if (near.length) { await tapBtn('attack', 0, 5000); taps++; if (!pic && st.wave >= 1) { pic = true; await shot('fight_wave2', 'the second wave'); } } else await frames(2);
  }
  const fr = await E(() => window.__preview.ui.fightResult());
  check('first: the fight at the gate ends (taps on Strike land)', !!fr && fr.landed >= 1, { fr, taps });
  // ---- the question and the title card, then the rest held to skip (a new player does that after a while)
  await page.waitForFunction(() => { const u = window.__preview.ui; if (u.mode() === 'intro' && u.introLine() >= 3) { u.holdIntro(true); return true; } return u.mode() === 'play'; }, null, { timeout: 240000 * SLOW, polling: 100 });
  if ((await E(() => window.__preview.ui.mode())) === 'intro') {
    await sleep(1200); await shot('question', 'after the fight: the question');
    await E(() => window.__preview.ui.holdIntro(false));
    await page.waitForFunction(() => { if (document.querySelector('.in-title')) { window.__preview.ui.holdIntro(true); return true; } return window.__preview.ui.mode() === 'play'; }, null, { timeout: 240000 * SLOW, polling: 100 });
    await sleep(1200); await shot('title_card', 'the title card');
    await E(() => window.__preview.ui.holdIntro(false));
    await page.waitForFunction(() => !!document.querySelector('.in-years') || window.__preview.ui.mode() === 'play', null, { timeout: 240000 * SLOW, polling: 100 });
    await sleep(1500); await shot('years', 'the years card of the opening');
    // hold to skip: a finger held on the screen (the opening's own pointer handlers)
    const held = await E(() => { const v = document.querySelector('.ui-intro'); if (!v) return false; v.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true })); return true; });
    await sleep(2500);
    await E(() => { const v = document.querySelector('.ui-intro'); if (v) v.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', isPrimary: true })); });
    step(`hold to skip: ${held ? 'held' : 'no opening screen to hold'}`);
  }
  const tSkip = Date.now();
  await page.waitForFunction(() => window.__preview.ui.mode() !== 'intro', null, { timeout: 240000 * SLOW });
  if ((await E(() => window.__preview.ui.mode())) === 'loading') { step('a loading screen after the opening'); await shot('loading2', 'the loading screen between the opening and chapter 1', { still: true }); }
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 240000 * SLOW });
  report.times.opening_skip_to_play_s = Math.round((Date.now() - tSkip) / 1000); step(`in play ${report.times.opening_skip_to_play_s} s after the skip`);
  await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 180000 * SLOW });
  // ---- chapter 1: the start card
  await sleep(600); a = await shot('ch01_card', 'chapter 1: the mission start card');
  const card = await E(() => { const c = document.querySelector('.g-card.mc.on'); return c ? c.textContent.replace(/\s+/g, ' ').trim() : null; });
  report.ch01_card = card;
  // the master's words: a tap on the picture moves the lines on (as a player does)
  const G = () => E(() => window.__preview.game.state());
  let s = await G(); let tapsCut = 0; let picCut = false;
  const cEnd = Date.now() + 300000 * SLOW;
  while (s.stage === 'intro' && Date.now() < cEnd) {
    if (!picCut && (s.cine || s.conversation)) { picCut = true; await shot('ch01_cutscene', 'the master speaks: letterbox, the line, "Tap: next"'); }
    await tapAt({ x: vp.width * 0.5, y: vp.height * 0.45 }); tapsCut++; await frames(2); s = await G();
  }
  check('first: ch01\'s first talk moves on with taps on the screen', s.stage !== 'intro', { stage: s.stage, taps: tapsCut, conversation: s.conversation });
  // the bows: the HUD with the objective and the radar, then a walk with the stick toward the range
  for (let i = 0; i < 30 && ((s = await G()).cine || s.conversation === 'c_intro'); i++) { await tapAt({ x: vp.width * 0.5, y: vp.height * 0.45 }); }
  await P.frames(6);
  const apart = await E(() => { const g = window.__preview.game._game; const m = g.npcByMission('npc_o_armoury_master'); const me = g.heroF0(); return m ? Math.round(Math.hypot(m.pos.x - me.x, m.pos.z - me.z) * 100) / 100 : null; });
  check('first: after the master\'s first words he does not stand inside the hero (0.6 m or more)', apart === null || apart >= 0.6, { metres: apart });
  a = await shot('ch01_bows', 'Carry the bows to the practice field: objective, radar route, the buttons');
  check('first: the play HUD on an 800 x 360 phone has no text over other text', a.overlap.length === 0 && a.cut.length === 0, { overlap: a.overlap, cut: a.cut });
  if (FIRST_HI) check('first: goal and buttons are in Hindi', await E(() => [document.querySelector('#game-ui .g-objective'), document.querySelector('#hero-ui .hc-btn.on[data-hc="attack"]')].every((e) => e && /[\u0900-\u097F]/.test(e.textContent))), { goal: await E(() => document.querySelector('#game-ui .g-objective')?.textContent || null), latin: a.latin });
  const toRange = () => { const g = window.__preview.game._game; const R = g.locF0('loc_school_range'); const me = g.heroF0(); const st = g.state;
    return { d: Math.hypot(R.x - me.x, R.z - me.z), bearing: Math.atan2(R.x - me.x, R.z - me.z), camYaw: st.camYaw }; };
  const w = await walkTo(P, toRange, 30);
  check('first: the stick walks the hero toward the range (the distance goes down)', w.d0 !== null && w.d < w.d0 - 2, w);
  await shot('ch01_walk', 'walking with the bows (the stick)');
  // the rest of ch01 by the test autopilot, a picture at each new stage
  await E(() => { const a = window.__preview.game.autopilot({ simPerFrame: 1.5 }); a.configure({ on: true }); });
  let lastStage = (await G()).stage; const seen = [lastStage]; const aEnd = Date.now() + 1500000 * SLOW; let ap;
  for (;;) {
    await sleep(1500);
    ap = await E(() => window.__preview.game.autopilot().status());
    s = await G();
    if (s.stage && s.stage !== lastStage) { lastStage = s.stage; seen.push(s.stage); await shot('ch01_' + s.stage, `ch01 stage ${s.stage}: ${s.objective || ''}`); }
    if (['passed', 'failed', 'softlock'].includes(ap.status) || s.mission !== 'stage' || Date.now() > aEnd) break;
  }
  check('first: chapter 1 is played to its end (no stuck stage)', ap.status === 'passed' || (s.mission !== 'stage' && s.lastResult === 'passed'), { status: ap.status, why: ap.why, stage: ap.stage, seen, mission: s.mission, fails: ap.fails });
  await E(() => window.__preview.game.autopilot().configure({ on: false }));
  // the "Mission complete" card
  await page.waitForSelector('[data-ui="mission_card"], .g-screen.pass', { timeout: 60000 * SLOW }).catch(() => {});
  a = await shot('ch01_done', 'Mission complete: medal, time, Continue');
  check('first: the Mission complete card fits (nothing cut or off the screen)', a.cut.length === 0 && a.off.length === 0, a);
  const cont = (await tapSel('[data-ui="card_continue"]', 20000)) || (await tapSel('.g-screen.pass [data-action="continue"]', 5000));
  check('first: Continue on the Mission complete card', cont);
  await roam(P, 'first');
  if (FIRST_HI) step('first: words left in English letters, by picture: ' + JSON.stringify(report.audit.filter((x) => (x.latin || []).length).map((x) => [x.file, x.latin])).slice(0, 6000));
  check('first: no page errors', P.errors.length === 0, P.errors.slice(0, 6));
  await P.ctx.close();
}

// ================================================================= free roam: every button a player sees
async function roam(P, name) {
  const { page, E, frames, shot, tapSel, tapBtn, tapAt, vp } = P;
  const H = () => E(() => window.__preview.hero.state());
  const G = () => E(() => window.__preview.game.state());
  // ---- the lent horse: it comes, the context button gets on it
  if (name === 'first') {
    await page.waitForFunction(() => { const o = window.__preview.game.opening().state(); return o && o.horse && o.horse.state === 'waiting' && o.horse.dist < 4; }, null, { timeout: 240000 * SLOW, polling: 500 }).catch(() => {});
    let o = await E(() => window.__preview.game.opening().state());
    await shot('horse_waits', 'free roam: the master\'s mare waits; one hint');
    const word = await E(() => { const b = document.querySelector('#hero-ui .hc-btn.on[data-hc="context"]'); return b ? b.textContent.trim() : null; });
    for (let k = 0; k < 4 && !(await H()).mount.riding; k++) await tapBtn('context', 0, 20000);
    o = await E(() => window.__preview.game.opening().state());
    check(`${name}: the context button says Mount and gets on the lent horse`, o.riding && /Mount|Ride|Take|चढ/i.test(word || ''), { word, o: { riding: o.riding, step: o.step } });
    await sleep(800); await shot('riding', 'on the horse: the title card "Hastinapura"');
    await page.waitForFunction(() => window.__preview.game.opening().state().step === 'done', null, { timeout: 180000 * SLOW, polling: 500 }).catch(() => {});
    await shot('town_opens', 'the town opens: a rumour, side work, the next story mission');
    // get off: the context button on horseback
    await tapBtn('context', 0, 10000); await frames(4);
    check(`${name}: the context button gets off the horse`, !(await H()).mount.riding, (await H()).mount);
  }
  // ---- the market: walk up to a stall, the context button says Trade, buy a meal
  const km = await E(() => window.__preview.econ.marketKm());
  await E((k) => { window.__preview.teleportKm(k.x + 0.02, k.y); window.__preview.face(270); }, km);
  await page.waitForFunction(() => { const s = window.__preview.econ.state(); return s.built && s.keepers.every((k) => k.keeper && k.loaded); }, null, { timeout: 180000 * SLOW, polling: 500 }).catch(() => {});
  await E(() => window.__preview.econ.goTo('food')); await frames(4);
  await page.waitForFunction(() => window.__preview.econ.state().near === 'food', null, { timeout: 60000 * SLOW, polling: 300 }).catch(() => {});
  await shot('market', 'at the food stall: the context button, the keeper');
  const ctxWord = await E(() => { const b = document.querySelector('#hero-ui .hc-btn.on[data-hc="context"]'); return b ? b.textContent.trim() : null; });
  await tapBtn('context', 0, 10000);
  let es = await E(() => window.__preview.econ.state());
  for (let i = 0; i < 10 && !es.shopOpen; i++) { await frames(2); es = await E(() => window.__preview.econ.state()); }
  check(`${name}: the context button at a stall opens the stall (Trade)`, es.shopOpen, { word: ctxWord, menu: (await H()).menu, near: es.near });
  if (!es.shopOpen) {
    // a talk menu with Trade in it: its first row
    await tapSel('.tk-row', 5000); await frames(3);
    es = await E(() => window.__preview.econ.state());
  }
  let a = await shot('shop', 'the stall\'s panel: goods, prices, Buy');
  check(`${name}: the stall's panel fits (nothing cut or off the screen)`, a.cut.length === 0 && a.off.length === 0, { cut: a.cut, off: a.off, overlap: a.overlap });
  const m0 = await E(() => window.__preview.game._game.money);
  const items0 = (await H()).items.item_meal_odana || 0;
  // buy: a tap on the first row's Buy (or the row)
  const bought = await E(() => { const b = document.querySelector('.hc-shop.on .sh-row'); return b ? b.textContent.trim() : null; });
  await tapSel('.hc-shop.on .sh-row', 5000); await frames(4);
  if (((await H()).items.item_meal_odana || 0) === items0) { await tapSel('.hc-shop.on .sh-row', 5000); await frames(4); }      // (a first tap may choose the row)
  const items1 = (await H()).items.item_meal_odana || 0; const m1 = await E(() => window.__preview.game._game.money);
  check(`${name}: a tap buys a meal (money down, the meal in the satchel)`, items1 > items0 || m1 < m0, { bought, items0, items1, m0, m1 });
  await shot('shop_bought', 'after a buy');
  // close: the panel's close, or Back
  await tapSel('.hc-shop.on [data-hc="shop_close"]', 5000); await frames(3);
  check(`${name}: the stall's panel closes`, !(await E(() => window.__preview.econ.state())).shopOpen);
  // ---- talk: the nearest person, the talk menu (at most 4 rows), close
  const talk = await E(() => { const g = window.__preview.game._game; const n = g.nearestTalkable && g.nearestTalkable(); return n ? n.npcId : null; });
  await shot('before_talk', 'by a person');
  // ---- side work: the job post / a job spot
  const js = await E(() => { const j = window.__preview.game.jobs(); return j ? j.state() : null; });
  report[name + '_jobs'] = js && { blips: js.blips, offered: js.offered };
  const kinds = js ? [...new Set(js.blips.map((b) => b.id.split(':')[1]))] : [];
  let jobKind = kinds.includes('courier') ? 'courier' : kinds[0];
  if (jobKind) {
    await E((k) => window.__preview.game.jobs().goTo(k), jobKind); await frames(6);
    await shot('job_spot', `side work: at the ${jobKind} spot`);
    const jw = await E(() => { const b = document.querySelector('#hero-ui .hc-btn.on[data-hc="context"]'); return b ? b.textContent.trim() : null; });
    await tapBtn('context', 0, 10000); await frames(4);
    let j = await E(() => window.__preview.game.jobs().state());
    a = await shot('job_offer', 'side work: the offer');
    check(`${name}: the context button at a job spot offers the job`, !!(j.menu || j.run || j.offered), { word: jw, menu: j.menu, run: j.run, offered: j.offered });
    // take the first choice: a tap on the first row of the offer
    if (j.menu) { await tapSel('.g-choice', 5000); await frames(4); j = await E(() => window.__preview.game.jobs().state()); }
    if (j.run) {
      a = await shot('job_run', `side work under way: ${j.objective || ''}`);
      check(`${name}: a side job starts: an objective and a short status`, !!j.objective, { objective: j.objective, status: j.status });
      await E(() => window.__preview.game._game.jobs.abandon(null, true)); await frames(3);
    }
  } else check(`${name}: side work is on the map`, false, js);
  // ---- the whistle: the horse comes (the rail's whistle button)
  await tapBtn('whistle', 0, 10000);
  await page.waitForFunction(() => { const m = window.__preview.hero.state().mount; return m.horse && m.horse.state === 'waiting'; }, null, { timeout: 180000 * SLOW, polling: 500 }).catch(() => {});
  let h = await H();
  check(`${name}: the whistle button calls the horse`, h.mount.horse && h.mount.horse.state === 'waiting', h.mount);
  await shot('whistle', 'the whistled horse waits by him');
  // ---- the wanted level: a crime seen, the drums, then away on the horse until it goes
  await E(() => window.__preview.game.heat.crime('strike_person', true)); await frames(4);
  let ht = await E(() => window.__preview.game.heat.state());
  a = await shot('wanted', 'wanted: the drums, the watch comes');
  check(`${name}: a crime seen raises the wanted level`, ht.level >= 1, { level: ht.level });
  for (let k = 0; k < 4 && !(await H()).mount.riding; k++) await tapBtn('context', 0, 10000);
  // ride away: teleport far from the last seen place (as a long gallop would), and wait for the search to end
  await E(() => { const g = window.__preview.game._game; const me = g.heroF0(); const p = me.clone(); p.x += 260; g.onGround(g.free(p, 20, 1)); const h = window.__preview.hero._h; if (h.mount.riding) h.mount.horse.pos.copy(g.sceneOf(p)); g.placeHero(p); });
  const hEnd = Date.now() + 300000 * SLOW; let shotLost = false;
  while (Date.now() < hEnd) { ht = await E(() => window.__preview.game.heat.state()); if (ht.level === 0) break; if (!shotLost && !ht.seen) { shotLost = true; await shot('wanted_lost', 'out of sight: the drums fade, the search circle'); } await frames(4); }
  check(`${name}: away from the watch, the wanted level goes back to 0`, ht.level === 0, { level: ht.level, seen: ht.seen, unseenT: ht.unseenT, lose: ht.lose });
  if ((await H()).mount.riding) { await tapBtn('context', 0, 10000); await frames(3); }
  // ---- a Patra letter: the rail's button, a letter read, closed
  const pt = () => E(() => { const p = window.__preview.hero._h.patra; return p ? p.testApi().state() : null; });
  await E(() => { const p = window.__preview.hero._h.patra; if (p) p.testApi().check(true); }); await frames(2);
  let opened = await tapSel('#hero-ui .pt-tbtn', 3000);
  if (!opened) { await tapBtn('more', 0, 5000); await frames(2); await shot('more', 'the More button opens its tray'); opened = await tapSel('#hero-ui .pt-tbtn', 10000); }
  let ps = await pt();
  a = await shot('patra', 'the Patra: letters');
  check(`${name}: the Patra button opens the letters`, opened && ps && ps.open, { opened, open: ps && ps.open, unread: ps && ps.unread });
  if (ps && ps.got && ps.got.length) { await E((id) => window.__preview.hero._h.patra.testApi().read(id), ps.got[0].id); await frames(2); a = await shot('patra_letter', 'a letter read'); check(`${name}: a letter fits the phone (nothing cut or off the screen)`, a.cut.length === 0 && a.off.length === 0, { cut: a.cut, off: a.off, long: a.long }); }
  await E(() => window.__preview.hero._h.patra.testApi().show(false)); await frames(2);
  // ---- the pause menu: map, Journey, Chronicle, settings
  await page.tap('.ui-pausebtn').catch(() => {});        // (behind the pause menu no frames are drawn: no frame wait here)
  await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 60000 * SLOW }).catch(() => {});
  // (the menu fades in over 0.4 s: the picture was taken before, a hero at a wall without a menu, and nothing on it could be cut or off the screen)
  const menu = () => { const v = document.querySelector('.ui-pause'); if (!v || Number(getComputedStyle(v).opacity) < 0.95) return 0; return [...v.querySelectorAll('.pz-list button')].filter((b) => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return b.textContent.trim() && e && b.contains(e); }).length; };
  await page.waitForFunction(menu, null, { timeout: 60000 * SLOW, polling: 50 }).catch(() => {}); const rows = await E(menu);
  a = await shot('pause', 'the pause menu', { still: true });
  check(`${name}: the pause button opens the pause menu, all of it on the screen`, (await E(() => window.__preview.ui.mode())) === 'pause' && rows >= 5 && a.off.length === 0 && a.cut.length === 0, { rows, off: a.off, cut: a.cut });
  for (const [id, note] of [['map', 'the map'], ['journey', 'the Journey'], ['settings', 'the settings'], ['journal', 'the journal'], ['controls', 'the controls page']]) {
    if (id !== 'map' && await E(() => !!document.querySelector('[data-ui=map_more]'))) { await tapSel('[data-ui="map_more"]', 5000); await sleep(200); }          // (on the map the other pages are under "More")
    const ok = await tapSel(`[data-ui="${id}"]`, 10000) || await tapSel(`[data-ui="tab_${id}"]`, 5000);
    await sleep(1500);
    a = await shot('pause_' + id, note, { still: true });
    check(`${name}: ${note} opens and fits (nothing cut or off the screen)`, ok && a.cut.length === 0 && a.off.length === 0, { ok, cut: a.cut, off: a.off, overlap: a.overlap.slice(0, 4) });
    if (id === 'controls') check(`${name}: the controls page on a phone shows the touch buttons, no key letters`, a.keys.length === 0, a.keys);
    if (id === 'map') {
      const words = await E(() => [...document.querySelectorAll('.mp-tool.word')].map((b) => b.textContent.trim()));
      check(`${name}: the map's buttons say what they do (Me, Show), not "Aa"`, words.length >= 1 && !words.includes('Aa') && words.every((x) => /[\p{L}\p{M}]{2,}/u.test(x)), words);
      const narrow = vp.width <= 640;
      if (narrow) {
        const t = await tapSel('[data-ui="map_legend"]', 5000); await sleep(600);
        const leg = await E(() => { const e = document.querySelector('.mp-side'); const r = e && e.getBoundingClientRect(); return e && getComputedStyle(e).display !== 'none' ? { w: Math.round(r.width), h: Math.round(r.height), items: e.querySelectorAll('.mp-item').length } : null; });
        a = await shot('pause_map_legend', 'the small phone\'s map legend, shown by its button', { still: true });
        check(`${name}: on a 640 px phone the map's Legend button shows the legend over the map, all of it on the screen`, t && leg && leg.items >= 3 && a.off.length === 0 && a.cut.length === 0, { leg, off: a.off, cut: a.cut });
        await tapSel('[data-ui="map_sheet_close"]', 5000); await sleep(400);
        check(`${name}: its cross hides the legend`, await E(() => getComputedStyle(document.querySelector('.mp-side')).display === 'none'));
      }
    }
    if (id === 'journey') {
      const ch = await tapSel('[data-ui="journey_chronicle"]', 5000);
      if (ch) { await sleep(1200); a = await shot('chronicle', 'the Chronicle', { still: true }); check(`${name}: the Chronicle opens and fits`, a.cut.length === 0 && a.off.length === 0, { cut: a.cut, off: a.off }); await tapSel('[data-ui="back"]', 5000); }
      else check(`${name}: the Journey has a Chronicle button`, false);
    }
    await tapSel('[data-ui="back"]', 5000); await sleep(500);
  }
  await tapSel('[data-ui="resume"]', 10000);
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 60000 * SLOW }).catch(() => {});
  // ---- the bala at rest (the phone check that failed once on CI): a sprint with the stick, then the stick let go
  const st = { x: vp.width * 0.16, y: vp.height * 0.72, id: 1 };
  await P.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [st] });
  await P.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...st, y: st.y - 100 }] });
  const sEnd = Date.now() + 90000 * SLOW; let hs = await H();
  while (Date.now() < sEnd && !(hs.mode === 'sprint' && hs.speed > 4)) { await frames(1); hs = await H(); }
  await frames(4); const hs2 = await H();
  check(`${name}: a sprint on the stick costs no bala (running is free)`, hs2.mode === 'sprint' && hs2.bala >= 99, { mode: hs2.mode, bala: hs2.bala, speed: hs2.speed });
  await P.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await E(() => window.__preview.hero.setBala(40));       // (spent by the special moves)
  const b0 = (await H()).bala; const bEnd = Date.now() + 60000 * SLOW; let b1 = b0;
  while (Date.now() < bEnd && b1 <= b0) { await frames(2); b1 = (await H()).bala; }
  check(`${name}: bala fills again at rest after a sprint on the stick`, b1 > b0, { sprint: hs.mode, b0, b1 });
}

// ================================================================= small: the smallest phone, in free roam
async function partSmall() {
  const vp = { width: 640, height: 360 };
  const P = await openPhone('small', vp, '');
  const { page, E } = P;
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 * SLOW });
  // ch01 passed and the town open (as after the first mission), the hero by the school
  await E(() => { const g = window.__preview.game._game; g.flags.set('ch01.horse_lent', true); g.flags.set('ch01.horse_taken', true); g.flags.set('opening.town', true); g.money = Math.max(g.money, 1); });
  await P.frames(4);
  let a = await P.shot('play', 'free roam on a 640 x 360 phone: the HUD and the buttons');
  check('small: the play HUD on a 640 x 360 phone has no text over other text or cut', a.overlap.length === 0 && a.cut.length === 0 && a.off.length === 0, a);
  // a 12-word line of speech on the smallest phone: three lines at most (it was four, in a strip kept clear of a fight's Roll button)
  await E(() => window.__preview.game._game.hud.showSubtitle('echo_crier', 'A warrior struck a townsman today. Keep the children in.', 0, { kind: 'echo' }));
  await P.frames(3);
  const sub = await E(() => { const e = document.querySelector('#game-ui .g-sub.on'); if (!e) return null; const r = e.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(e).lineHeight) || 20; return { w: Math.round(r.width), h: Math.round(r.height), lines: Math.round((r.height - 6) / lh) }; });
  a = await P.shot('subtitle', 'a 12-word subtitle on a 640 x 360 phone');
  check('small: a 12-word subtitle takes three lines at most and sits clear of the buttons', sub && sub.lines <= 3 && a.overlap.length === 0, { sub, overlap: a.overlap });
  await E(() => window.__preview.game._game.hud.showSubtitle(null, null));
  await roam(P, 'small');
  check('small: no page errors', P.errors.length === 0, P.errors.slice(0, 6));
  await P.ctx.close();
}

// ================================================================= later: the story further on, as a player who comes back
// The chapters screen (a chapter's save, as the story makes one when it reaches it), the Travel button to the next
// story mission, the walk to its marker, the start card, the talk tapped through, the answers tapped, a fight with
// taps on Strike, a chariot mission, then Kirti, the Guide's three modes, a witness who runs for the watch and the
// world after the end.  800 x 360: chapters 2, 7, 14 (a fight, a chariot), Kirti, a witness; 640 x 360: chapters 4,
// 10 (the great choice), 17, the Guide's modes, after the end.
const LATER = [
  // [phone, chapter, mission, jump options, what is looked at]
  ['wide', 2, 'ch02_race_for_anga', {}, { drive: true }],
  ['wide', 7, 'ch07_the_road_to_girivraja', {}, { fight: true }],
  ['wide', 14, 'ch14_the_first_morning_p', { side: 'pandava' }, { fight: true }],
  ['narrow', 4, 'ch04_the_buyers_of_lac', {}, {}],
  ['narrow', 10, 'ch10_the_road_to_exile', {}, { big: true }],
  ['narrow', 17, 'ch17_the_guest_by_night', { side: 'pandava' }, {}],      // (its race is on foot: the autopilot runs it)
];
const ONLY_CH = (process.env.LATER_CH || '').split(',').filter(Boolean).map(Number);

// the saves a player who has come this far has: one per chapter reached (ui.js makes it when the chapter starts)
async function seedChapters(P, list) {
  const { E, frames } = P;
  for (const [, n, id, opts] of list) {
    await E(async (a) => { const W = window.__preview, g = W.game._game; if (g.runner.busy) g.runner.quit(); W.game.campaign().jumpToMission(a.id, a.opts); W.ui.skipToPlay(); await W.ui.saveTo('chapter_' + String(a.n).padStart(2, '0')); }, { n, id, opts });
    await frames(2);
  }
}

async function toTitle(P) {
  const { page, E, tapSel } = P;
  await page.tap('.ui-pausebtn').catch(() => {});
  await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 60000 * SLOW }).catch(() => {});
  await tapSel('[data-ui="quit_title"]', 10000); await tapSel('[data-ui="modal_yes"]', 10000);
  const ok = await page.waitForFunction(() => window.__preview.ui.mode() === 'title', null, { timeout: 30000 * SLOW }).then(() => true).catch(() => false);
  if (!ok) { step(`the pause menu's Quit did not reach the title (mode ${await E(() => window.__preview.ui.mode())}): quit by the test`); await E(() => window.__preview.ui._quit && window.__preview.ui._quit()); }
  await page.waitForFunction(() => window.__preview.ui.mode() === 'title', null, { timeout: 60000 * SLOW });
}

// from the title: Chapters, chapter n, Play chapter; true when in play there
async function openChapter(P, n, pics) {
  const { page, E, shot, tapSel } = P;
  if (pics) await shot('title', 'the title with a save: Continue, Menu, the player', { still: true });
  if (!(await tapSel('[data-ui="title_menu"]', 5000))) await tapSel('.t-press', 5000);
  await page.waitForFunction(() => window.__preview.ui.mode() === 'menu', null, { timeout: 60000 * SLOW });
  if (pics) await shot('menu', 'the main menu with saves: Continue first');
  await tapSel('[data-ui="chapters"]', 10000); await sleep(800);
  await tapSel(`[data-ui="chapter_${n}"]`, 10000); await sleep(800);
  const a = await shot(`ch${n}_select`, `Chapters: chapter ${n} chosen`, { still: true });
  check(`later: the chapters screen fits (chapter ${n}; nothing cut or off the screen)`, a.cut.length === 0 && a.off.length === 0 && a.overlap.length === 0, { cut: a.cut, off: a.off, overlap: a.overlap });
  const ok = await tapSel(`[data-ui="play_chapter_${n}"]`, 10000);
  check(`later: chapter ${n} has its Play button (its save is kept)`, ok);
  if (!ok) return false;
  await sleep(500); await tapSel('[data-ui="modal_yes"]', 10000);          // (it is played on the second road; the question says that his story stays)
  const tL = Date.now(); let pic = false;
  for (const end = Date.now() + 240000 * SLOW; Date.now() < end;) {
    const m = await E(() => window.__preview.ui.mode());
    if (m === 'play') break;
    if (m === 'loading' && !pic) { pic = true; await shot(`ch${n}_loading`, `loading chapter ${n}`, { still: true }); }
    await sleep(300);
  }
  report.times = report.times || {}; report.times[`chapter_${n}_load_s`] = Math.round((Date.now() - tL) / 100) / 10;
  return (await E(() => window.__preview.ui.mode())) === 'play';
}

const G_ = (P) => P.E(() => window.__preview.game.state());
const ctxWord = (P) => P.E(() => { const b = document.querySelector('#hero-ui .hc-btn.on[data-hc="context"]'); return b ? b.textContent.trim() : null; });

// one story mission as a player plays it: travel, the marker, the card, the talk, the answers, a fight, the rest
async function playLater(P, n, id, look) {
  const { page, E, frames, shot, tapSel, tapBtn, tapAt, vp } = P;
  const tag = `ch${String(n).padStart(2, '0')}`;
  const res = { id, chapter: n };
  await frames(4);
  let cs = await E(() => window.__preview.game.campaign().state());
  res.next = cs.next;
  check(`later ${tag}: the story's next mission is ${id}`, cs.next === id, { next: cs.next, chapter: cs.chapter });
  let a = await shot(`${tag}_back`, `chapter ${n} loaded: what a returning player sees`);
  res.hud = await E(() => ({ objective: document.querySelector('#game-ui .g-objective')?.textContent?.trim() || null, prompt: document.querySelector('#hero-ui .hc-btn.on[data-hc="context"]')?.textContent?.trim() || null,
    chapter: document.querySelector('.g-chapter')?.textContent?.trim() || null }));
  // the Travel button (the context button, far from the next mission)
  let w = await ctxWord(P); const tW = Date.now();
  if (/Talk/i.test(w || '')) { await P.stick(0, -1, 12); w = await ctxWord(P); }      // (someone to talk to beside him: a few steps on)
  res.loadedOn = w;
  check(`later ${tag}: a chapter loads with the hero on foot (not on the chariot of the last mission)`, !/Get off/i.test(w || ''), w);
  if (/Get off/i.test(w || '')) { await tapBtn('context', 0, 5000); await frames(4); w = await ctxWord(P); }
  while (!/Travel|Go there/i.test(w || '') && Date.now() - tW < 20000 * SLOW && !(Date.now() - tW > 3000 && await E(() => !window.__preview.game.campaign().state().travel))) { await frames(2); w = await ctxWord(P); }
  res.travelWord = w; res.travelWaitS = Math.round((Date.now() - tW) / 100) / 10;
  const near = await E(() => !window.__preview.game.campaign().state().travel);      // (no Travel when the mission is a walk away)
  check(`later ${tag}: back in the chapter, far from the mission, the context button offers Travel (none when it is near)`, /Travel|Go there/i.test(w || '') || near, { word: w, near, waited_s: res.travelWaitS, hud: res.hud });
  if (/Travel|Go there/i.test(w || '')) {
    await tapBtn('context', 0, 5000); await frames(1); await tapBtn('context', 0, 5000);          // (the first tap asks, the second goes)
    await page.waitForFunction(() => !window.__preview.game._game.campaign.travelling, null, { timeout: 60000 * SLOW, polling: 300 }).catch(() => {});
    await frames(6);
    await shot(`${tag}_travelled`, 'after Travel: by the mission');
  } else {
    // no Travel offered (close by): the test walks there by teleport to 30 m off, as a ride would
    await E((i) => { const c = window.__preview.game._game.campaign; const m = c.meta(i); if (m && m.place) window.__preview.game.teleport(m.place, 25); }, id);
    await frames(6);
  }
  // walk to the marker with the stick until the context button offers the start
  const target = () => { const g = window.__preview.game._game; const c = g.campaign; const nx = c.next(); const km = nx && nx.place && g.location(nx.place); if (!km) return null; const R = g.kmToF0(km); const me = g.heroF0();
    return { d: Math.hypot(R.x - me.x, R.z - me.z), bearing: Math.atan2(R.x - me.x, R.z - me.z), camYaw: g.state.camYaw }; };
  const wk = await walkTo(P, target, 60);
  res.walk = wk;
  for (let i = 0; i < 20 && !(await E(() => window.__preview.game._game.triggers.offered)); i++) await frames(2);
  w = await ctxWord(P); res.startWord = w;
  a = await shot(`${tag}_marker`, 'at the marker: the start prompt');
  check(`later ${tag}: at the marker the context button offers the mission`, /Start|Play|Begin/i.test(w || ''), { word: w, walk: wk });
  if (!(await tapBtn('context', 0, 5000))) await E(() => window.__preview.game._game.interact());
  await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 60000 * SLOW }).catch(() => {});
  await sleep(500);
  a = await shot(`${tag}_card`, 'the mission start card');
  res.card = await E(() => { const c = document.querySelector('.g-card.mc.on'); return c ? c.textContent.replace(/\s+/g, ' ').trim() : null; });
  // the first talk: taps on the screen move it on
  let s = await G_(P); let taps = 0, picTalk = false;
  for (const end = Date.now() + 120000 * SLOW; Date.now() < end && (s.conversation || s.cine) && !s.choice && taps < 40;) {
    if (!picTalk) { picTalk = true; await shot(`${tag}_talk`, 'the first talk: the line, the speaker'); res.firstLine = s.subtitle; }
    await tapAt({ x: vp.width * 0.5, y: vp.height * 0.45 }); taps++; await frames(2); s = await G_(P);
  }
  res.talkTaps = taps;
  // the rest: the autopilot, a picture at each stage; it stops at each answer (tapped here), and a fight is fought here
  const leave = [...(look.fight ? ['defeat'] : []), ...(look.drive ? ['drive_chariot', 'race'] : [])];      // (the test plays these by touch)
  await E((L) => { const a = window.__preview.game.autopilot({ simPerFrame: 1.5 }); a.configure({ on: true, campaign: false, pauseAt: '*', choice: 0, leave: L }); const g = window.__preview.game._game; const ap = g.autopilot; ap.status = 'running'; ap.started = true; ap.oldResult = g.runner.lastResult; ap.fails = []; ap.shotsTaken = new Set(); ap.paused = false; }, leave);
  let last = (await G_(P)).stage; const seen = [last]; let ap; let fought = 0, drove = 0, choices = [];
  const t0 = Date.now();
  for (const end = Date.now() + 900000 * SLOW; ;) {
    await sleep(1000);
    ap = await E(() => window.__preview.game.autopilot().status());
    s = await G_(P);
    if (ap.paused && ap.shot === 'choice') {
      await E(() => window.__preview.game.autopilot().configure({ on: false }));
      await frames(3);
      const ch = await E(() => ({ cam: (() => { const g = window.__preview.game._game; const r = (v) => v && [v.x, v.y, v.z].map((k) => Math.round(k * 100) / 100); const h = g.heroHead();
          return { ang: g.bigChoice ? g.bigChoice.ang : 'none', cine: !!g.cine, cam: r(g.camera.position), head: r(h), dist: Math.round(g.camera.position.distanceTo(h) * 100) / 100, los: g.lineOfSight(h, g.camera.position.clone()),
            roof: Math.round(((g.world.heightAt(g.state.pos, true) ?? 0) - (g.world.heightAt(g.state.pos, false) ?? 0)) * 100) / 100, loc: g.runner.ctx && g.runner.ctx.stageId, moved: Object.keys(Object.fromEntries(g.moved)).slice(0, 8) }; })(),
        title: document.querySelector('.g-bigtitle')?.textContent || null, big: !!document.querySelector('#game-ui .g-choices.big'), rows: [...document.querySelectorAll('#game-ui .g-choice')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()) }));
      a = await shot(`${tag}_choice${choices.length + 1}`, `an answer to pick: ${ch.rows.join(' | ').slice(0, 120)}`);
      choices.push({ ...ch, audit: { cut: a.cut, overlap: a.overlap, long: a.long, off: a.off } });
      // a tap on the answer: the first (the second at the great choice, the other side)
      const k = look.big && ch.big ? 1 : 0;
      await awake(page);
      const p = await P.centre(`#game-ui .g-choice:nth-of-type(${k + 1})`) || await P.centre('#game-ui .g-choice');
      if (p) await tapAt(p);
      for (let i = 0; i < 30 && (await G_(P)).choice; i++) await frames(2);
      const left = (await G_(P)).choice;
      if (left) { step('the tap on the answer did not take: chosen by the test'); choices[choices.length - 1].tapFailed = true; await E(() => { const g = window.__preview.game._game; const l = g.choice && g.choice.choices; if (l && l[0]) g.choose(l[0].id); }); }
      await E(() => { const a = window.__preview.game.autopilot(); a.configure({ on: true }); a.pause(false); });
      continue;
    }
    // a fight: the autopilot steps aside, the test taps Strike by the nearest foe
    const fightOn = look.fight && fought < 1 && (ap.objectives || []).some((o) => o.state === 'active' && ['defeat'].includes(o.type) && !o.optional);
    if (fightOn) { fought++; res.fight = await handFight(P, tag); continue; }
    const driveOn = look.drive && drove < 1 && (ap.objectives || []).some((o) => o.state === 'active' && ['drive_chariot', 'race'].includes(o.type));
    if (driveOn) { drove++; res.drive = await handDrive(P, tag); continue; }
    if (s.stage && s.stage !== last) { last = s.stage; seen.push(s.stage); await shot(`${tag}_${s.stage}`.slice(0, 50), `stage ${s.stage}: ${s.objective || ''}`); }
    // (he fell or lost it, here or in the fight by hand: the card's Try again is taken, as a player does; the autopilot counts
    // its tries and gives up by itself)
    if (s.mission === 'failed' && ap.status === 'running' && Date.now() < end) {
      const why = await E(() => { const g = window.__preview.game._game, f = g.failInfo; return f && { reason: f.reason, failId: f.failId, stage: g.runner.ctx && g.runner.ctx.stageId, hp: Math.round(g.sys.heroHp) }; });
      const was = res.lost && res.lost[res.lost.length - 1]; if (why && (!was || was.reason !== why.reason || was.stage !== why.stage)) { (res.lost = res.lost || []).push(why); step(`lost and tried again: ${JSON.stringify(why)}`); await shot(`${tag}_lost${res.lost.length}`, `the mission lost: ${why.reason}`); }
      await frames(1); continue;
    }
    if (['passed', 'failed', 'softlock'].includes(ap.status) || s.mission !== 'stage' || Date.now() > end) break;
  }
  res.seconds = Math.round((Date.now() - t0) / 1000);
  res.status = ap.status; res.why = ap.why; res.fails = ap.fails; res.stages = seen; res.choices = choices; res.simSeconds = ap.simSeconds; res.notes = ap.notes;
  check(`later ${tag}: ${id} is played to its end`, ap.status === 'passed' || (s.mission !== 'stage' && s.lastResult && s.lastResult.passed), { status: ap.status, mission: s.mission, lost: res.lost, why: ap.why, stage: ap.stage, seen, fails: ap.fails });
  check(`later ${tag}: the Start at the story marker starts the story mission (not a side job on the same spot)`, (s.lastResult && s.lastResult.missionId ? s.lastResult.missionId === id : true) && ap.def === id, { def: ap.def, last: s.lastResult && s.lastResult.missionId });
  if (look.big) check(`later ${tag}: the great choice is staged ("This choice is remembered")`, choices.some((c) => c.big && /remembered/i.test(c.title || '')), choices.map((c) => ({ big: c.big, title: c.title, rows: c.rows })));
  for (const c of choices) check(`later ${tag}: an answer list fits (no cut, no overlap, short lines)`, c.audit.cut.length === 0 && c.audit.overlap.length === 0 && c.audit.off.length === 0, c);
  await E(() => window.__preview.game.autopilot().configure({ on: false }));
  await page.waitForSelector('[data-ui="mission_card"], .g-screen.pass', { timeout: 60000 * SLOW }).catch(() => {});
  await sleep(800);
  a = await shot(`${tag}_done`, 'Mission complete');
  check(`later ${tag}: the Mission complete card fits`, a.cut.length === 0 && a.off.length === 0, { cut: a.cut, off: a.off });
  res.doneCard = await E(() => document.querySelector('[data-ui="mission_card"]')?.textContent.replace(/\s+/g, ' ').trim() || document.querySelector('.g-screen.pass')?.textContent.replace(/\s+/g, ' ').trim() || null);
  (await tapSel('[data-ui="card_continue"]', 20000)) || (await tapSel('.g-screen.pass [data-action="continue"]', 5000));
  await sleep(1500); await frames(4);
  await shot(`${tag}_after`, 'after the mission: the next goal');
  res.after = await E(() => ({ next: window.__preview.game.campaign().state().next, feed: [...document.querySelectorAll('.g-feedline')].map((x) => x.textContent) }));
  (report.later = report.later || []).push(res);
  return res;
}

// a fight by touch: the stick toward the nearest foe, taps on Strike; what a player sees (hits, the foe's health)
async function handFight(P, tag) {
  const { E, frames, shot, tapBtn, vp } = P;
  await E(() => window.__preview.game.autopilot().configure({ on: false }));
  await frames(3);
  const foes = () => E(() => { const g = window.__preview.game._game; const me = g.heroF0(); return g.sys.foes().map((f) => ({ id: f.id, hp: Math.round(f.hp ?? 100), d: Math.round(Math.hypot(f.pos.x - me.x, f.pos.z - me.z) * 10) / 10 })).sort((x, y) => x.d - y.d); });
  let f0 = await foes();
  for (const end = Date.now() + 20000 * SLOW; !f0.length && Date.now() < end;) { await frames(3); f0 = await foes(); }
  const dbg = await E(() => { const g = window.__preview.game._game; return { ad: g.sys.activeDefeat().map((o) => ({ id: o.def.id, target: o.def.target, ents: g.sys.defeatEntities(o.def).map((x) => ({ id: x.id, local: x.localId, down: !!x.down, gone: !!x.gone, dead: !!x.dead, task: x.task, hp: x.hp })) })),
    npcs: [...g.npcs.values()].map((n) => `${n.localId || n.id}${n.down ? ' down' : ''}${n.gone ? ' gone' : ''}`).slice(0, 20) }; });
  const out = { dbg, foes0: f0.length, nearest0: f0[0] || null, taps: 0, hits: 0, downs: 0, heroHp0: (await E(() => window.__preview.game._game.sys.heroHp)) };
  await shot(`${tag}_fight`, `a fight: ${f0.length} foes, the nearest ${f0[0] ? f0[0].d + ' m' : '-'}`);
  const target = () => { const g = window.__preview.game._game; const me = g.heroF0(); const f = g.sys.foes().sort((x, y) => Math.hypot(x.pos.x - me.x, x.pos.z - me.z) - Math.hypot(y.pos.x - me.x, y.pos.z - me.z))[0]; if (!f) return null;
    return { d: Math.hypot(f.pos.x - me.x, f.pos.z - me.z), bearing: Math.atan2(f.pos.x - me.x, f.pos.z - me.z), camYaw: g.state.camYaw }; };
  let pic = false;
  // (counted in frames, at least 300 of them: a slow runner draws one in 4 to 12 s and he walked 20 m for ten minutes)
  const f00 = await E(() => window.__preview.frames), drawn = async () => (await E(() => window.__preview.frames)) - f00;
  for (const end = Date.now() + 240000, last = Date.now() + 2400000; (Date.now() < end || (await drawn()) < 300) && Date.now() < last;) {
    const fs = await foes(); if (!fs.length) break;
    // (to a blow's reach: the walk stopped at 3 m, and between 3 and 2.2 m he neither walked nor struck)
    if (fs[0].d > 2) { await walkTo(P, target, 12, 1.9); continue; }
    const hp0 = fs[0].hp; const id0 = fs[0].id;
    await tapBtn('attack', 0, 5000); out.taps++; await frames(3);
    const after = await E((i) => { const g = window.__preview.game._game; const n = g.npcs.get(i); if (!n) return null;
      // how far his head is from over his feet (a struck man bent over like a hinge, more with each blow)
      const H = n.rig && n.rig.bones && n.rig.bones['DEF-spine.006']; let lean = null;
      if (H && !n.down) { const v = H.getWorldPosition(n.obj.position.clone()), o = n.obj.getWorldPosition(n.obj.position.clone()); lean = Math.round(Math.hypot(v.x - o.x, v.z - o.z) * 100) / 100; }
      return { hp: Math.round(n.hp ?? 100), down: !!n.down, lean }; }, id0);
    if (after && after.lean != null) out.lean = Math.max(out.lean || 0, after.lean);
    if (after && (after.hp < hp0 || after.down)) out.hits++;
    if (after && after.down) out.downs++;
    if (!pic && out.taps >= 3) { pic = true; await shot(`${tag}_fight_hit`, 'in the fight: Strike tapped'); }
    if (out.taps > 60) break;
  }
  out.foesLeft = (await foes()).length; out.heroHp = await E(() => window.__preview.game._game.sys.heroHp);
  out.hero = await E(() => { const s = window.__preview.hero.state(); return { weapon: s.weapon, drawn: s.drawn, melee: s.melee.slice(-6), lock: s.lock }; });
  await shot(`${tag}_fight_end`, `after the fight: ${out.downs} down`);
  check(`later ${tag}: taps on Strike land in a mission fight`, out.taps > 0 && out.hits > 0, out);
  if (out.lean != null) check(`later ${tag}: a struck man stays upright (his head within 0.45 m of over his feet)`, out.lean < 0.45, out.lean);
  await E(() => window.__preview.game.autopilot().configure({ on: true, leave: [] }));
  return out;
}

// a drive by touch: on the chariot (the context button, else the mission puts him on it), Faster tapped, the stick
// toward the next mark of the race or the place the mission wants, for a minute; pictures while it moves
async function handDrive(P, tag) {
  const { E, frames, shot, tapBtn, cdp, vp } = P;
  await E(() => window.__preview.game.autopilot().configure({ on: false }));
  await frames(3);
  const H = () => E(() => window.__preview.hero.state());
  let h = await H(); const out = { word0: await ctxWord(P), driving0: h.mount.driving };
  if (!h.mount.driving && /Board|Reins|Drive|Chariot/i.test(out.word0 || '')) { await tapBtn('context', 0, 5000); await frames(4); h = await H(); }
  if (!h.mount.driving) { out.putOn = true; await E(() => { const g = window.__preview.game._game; const o = g.runner.tracker.active.find((x) => x.state === 'active' && ['drive_chariot', 'race'].includes(x.def.type)); if (o) g.sys.mount(o.def); }); for (let i = 0; i < 30 && !(await H()).mount.driving; i++) await frames(2); }
  h = await H(); out.driving = h.mount.driving;
  await shot(`${tag}_drive_on`, 'on the chariot: before it moves');
  const target = () => { const g = window.__preview.game._game; const ap = g.autopilot; const me = g.heroF0(); let p = null;
    const r = g.sys.race; if (r && r.route[r.next]) p = g.kmToF0(r.route[r.next].km);
    if (!p) { const o = g.runner.tracker.active.find((x) => x.state === 'active' && ['drive_chariot', 'race', 'go_to', 'escort', 'follow', 'deliver'].includes(x.def.type)); if (o) p = ap.posOf(ap.placeOf(o)); }
    if (!p) return null; return { d: Math.hypot(p.x - me.x, p.z - me.z), bearing: Math.atan2(p.x - me.x, p.z - me.z), camYaw: g.state.camYaw }; };
  for (let k = 0; k < 4; k++) await tapBtn('faster', 0, 3000);
  const st = { x: vp.width * 0.16, y: vp.height * 0.72, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [st] });
  const t0 = Date.now(); let pics = 0; const path = [];
  while (Date.now() - t0 < 70000 * SLOW) {
    const s = await E(target); if (!s) break;
    const a = s.bearing - s.camYaw; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...st, x: st.x - Math.sin(a) * 48, y: st.y - Math.cos(a) * 48 }] });
    await frames(3);
    const m = (await H()).mount; path.push({ d: Math.round(s.d), gait: m.gait, speed: m.chariot ? m.chariot.speed : null });
    if (Date.now() - t0 > (pics + 1) * 20000 * SLOW && pics < 3) { pics++; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...st, x: st.x - Math.sin(a) * 48, y: st.y - Math.cos(a) * 48 }] }); await shot(`${tag}_driving${pics}`, `driving: ${Math.round(s.d)} m to the mark`); }
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(1);
  out.path = path.filter((_, i) => i % 5 === 0).slice(0, 40); out.race = await E(() => window.__preview.game._game.sys.state().race);
  out.mount = (await H()).mount;
  check(`later ${tag}: the chariot moves on the stick and Faster (the mark comes nearer)`, path.length > 3 && Math.min(...path.map((x) => x.d)) < path[0].d - 20, { first: path[0], min: Math.min(...path.map((x) => x.d)), driving: out.driving, putOn: out.putOn });
  await E(() => window.__preview.game.autopilot().configure({ on: true, leave: [] }));
  return out;
}

async function partLater() {
  // the later chapters' long lines: shown in pages of 13 words at most, every word kept, in order (subpages.js)
  const { subtitlePages } = await import('./src/game/subpages.js');
  const longLines = ['Eat. Then eat again. Nobody fights well on an empty belly, and nobody knows when the next meal is.',
    "Standing guard at the door of the hall, the Sainik hears Krishna's counsel: before any rajasuya, Jarasandha of Magadha and his eighty-six captive kings must be dealt with.",
    'आज रात अपने स्वामी के रथ के पास सोना। कोई पट्टा काट सकता है और फिर हम सब हार जाएँगे इस दौड़ में कल सुबह।'];
  const paged = longLines.map((t) => subtitlePages(t));
  check('later: a long line of speech is shown in pages of 13 words or less, every word kept', paged.every((ps, i) => ps.length > 1 && ps.every((x) => x.split(/\s+/).length <= 13) && ps.join(' ') === longLines[i]) &&
    subtitlePages('Six chariots, three laps. Three nishka for the winner!').length === 1, paged);
  for (const kind of ['wide', 'narrow']) {
    const list = LATER.filter((x) => x[0] === kind && (!ONLY_CH.length || ONLY_CH.includes(x[1])));
    const extras = !ONLY_CH.length || process.env.LATER_EXTRAS === '1';
    if (!list.length && !extras) continue;
    const vp = kind === 'wide' ? { width: 800, height: 360 } : { width: 640, height: 360 };
    const name = kind === 'wide' ? 'later' : 'later_small';
    const P = await openPhone(name, vp, '?events=0');
    const { page, E } = P;
    await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 * SLOW });
    await E(() => { const g = window.__preview.game._game; g.flags.set('ch01.horse_lent', true); g.flags.set('ch01.horse_taken', true); g.flags.set('opening.town', true); });
    await seedChapters(P, list);
    await toTitle(P);
    let first = true;
    for (const [, n, id, , look] of list) {
      if (!first) await toTitle(P);
      const ok = await openChapter(P, n, first); first = false;
      if (!ok) continue;
      await playLater(P, n, id, look).catch((e) => { check(`later ch${n}: no crash`, false, String(e).slice(0, 300)); });
    }
    if (extras && kind === 'wide') await laterWide(P);
    if (extras && kind === 'narrow') await laterNarrow(P);
    check(`${name}: no page errors`, P.errors.length === 0, P.errors.slice(0, 6));
    await P.ctx.close();
  }
}

// Kirti (from the Journey) and a witness who runs for the watch
async function laterWide(P) {
  const { page, E, frames, shot, tapSel, tapBtn } = P;
  if ((await E(() => window.__preview.ui.mode())) !== 'play') { await E(() => window.__preview.ui.skipToPlay()); await frames(3); }
  await page.tap('.ui-pausebtn').catch(() => {});
  await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 60000 * SLOW }).catch(() => {});
  await tapSel('[data-ui="journey"]', 10000); await sleep(1200);
  let a = await shot('journey', 'the Journey later in the story', { still: true });
  const kb = await tapSel('[data-ui="journey_kirti"]', 10000); await sleep(1200);
  a = await shot('kirti', 'Kirti: the groups and the percent', { still: true });
  check('later: Kirti opens from the Journey and fits', kb && a.cut.length === 0 && a.off.length === 0 && a.overlap.length === 0, { cut: a.cut, off: a.off, overlap: a.overlap });
  report.kirti = await E(() => ({ pct: document.querySelector('[data-ui="kirti_pct"]')?.textContent, groups: [...document.querySelectorAll('[data-ui^="kirti_g_"]')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()) }));
  for (const gid of ['story', 'people', 'stones']) {
    const ok = await tapSel(`[data-ui="kirti_g_${gid}"]`, 5000); await sleep(900);
    a = await shot(`kirti_${gid}`, `Kirti: the ${gid} list`, { still: true });
    check(`later: Kirti's ${gid} list fits`, ok && a.cut.length === 0 && a.off.length === 0 && a.overlap.length === 0, { ok, cut: a.cut, off: a.off, overlap: a.overlap.slice(0, 4), long: a.long.slice(0, 4) });
    await tapSel('[data-ui="kirti_back"]', 5000); await sleep(500);
  }
  await tapSel('[data-ui="back"]', 5000); await sleep(400); await tapSel('[data-ui="back"]', 5000); await sleep(400);
  await tapSel('[data-ui="resume"]', 10000);
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 60000 * SLOW }).catch(() => {});
  // ---- a witness: a blow in the market, he runs for the watch; the hero runs after him
  const km = await E(() => window.__preview.econ.marketKm());
  await E((k) => { window.__preview.teleportKm(k.x + 0.03, k.y + 0.01); window.__preview.face(0); }, km); await frames(8);
  await E(() => window.__preview.game.heat.reset()); await frames(2);
  const who = await E(() => window.__preview.hero.goToWalker(0, 0.9)); await frames(3);
  for (let k = 0; k < 4; k++) { const s = await E(() => window.__preview.game.heat.state()); if ((s.wit && s.wit.runners.some((r) => r.state === 'run')) || s.level > 0) break; await tapBtn('attack', 0, 5000); await frames(8); }
  await page.waitForFunction(() => { const s = window.__preview.game.heat.state(); return s.wit && s.wit.runners.some((r) => r.state === 'run'); }, null, { timeout: 30000 * SLOW, polling: 300 }).catch(() => {});
  let hs = await E(() => window.__preview.game.heat.state());
  a = await shot('witness_runs', `a witness runs for the watch (struck: ${who})`);
  report.witness = { who, runners: hs.wit && hs.wit.runners, said: hs.wit && hs.wit.said, level: hs.level };
  check('later: a blow seen: a witness runs for the watch, and the screen says so', hs.wit && hs.wit.runners.some((r) => r.state === 'run'), report.witness);
  // after him with the stick
  const tgt = () => { const g = window.__preview.game._game; const w = g.heat.wit; const r = w && w.list.find((x) => x.state === 'run'); if (!r) return null; const me = g.state.pos; const p = r.a.pos(me.clone()); return { d: Math.hypot(p.x - me.x, p.z - me.z), bearing: Math.atan2(p.x - me.x, p.z - me.z), camYaw: g.state.camYaw }; };
  const ch = await walkTo(P, tgt, 40).catch((e) => ({ err: String(e) }));
  hs = await E(() => window.__preview.game.heat.state());
  a = await shot('witness_chase', 'after the witness: caught or not');
  report.witness.chase = { ch, parley: hs.wit && hs.wit.parley, level: hs.level, runners: hs.wit && hs.wit.runners };
  if (hs.wit && hs.wit.parley) {
    a = await shot('witness_caught', 'caught: Pay / Scare / Let go');
    check('later: the caught box fits the phone', a.cut.length === 0 && a.off.length === 0 && a.overlap.length === 0, a);
    await tapSel('#game-ui .g-choice', 5000);
  }
  await E(() => window.__preview.game.heat.reset()); await frames(2);
}

// the Guide's three modes on the smallest phone, then the end of the story and the world after it
async function laterNarrow(P) {
  const { page, E, frames, shot, tapSel } = P;
  if ((await E(() => window.__preview.ui.mode())) !== 'play') { await E(() => window.__preview.ui.skipToPlay()); await frames(3); }
  for (const m of ['path', 'wind', 'clues']) {
    await E((x) => window.__preview.ui.profiles.setSetting('guidance', x), m); await frames(6);
    const a = await shot(`guide_${m}`, `the Guide set to ${m}: how the way to the next mission is shown`);
    report['guide_' + m] = await E(() => ({ radar: !!document.querySelector('#game-ui .g-radar, .rd-wrap'), obj: document.querySelector('#game-ui .g-objective')?.textContent || null, body: document.body.dataset.guidance }));
  }
  await E(() => window.__preview.ui.profiles.setSetting('guidance', 'path')); await frames(2);
  // ---- the end: chapter 17's save, an ending, the credits, Keep playing
  await E(async () => { const W = window.__preview, g = W.game._game; if (g.runner.busy) g.runner.quit(); g.campaign.jumpToChapter(17, { side: 'pandava', dharma: 30 }); W.ui.skipToPlay(); await W.ui.saveTo('chapter_17'); });
  await E(() => { const g = window.__preview.game._game; g.flags.set('ending', 'dharma'); g.flags.set('game.complete', true); window.__preview.ui.playEnding('dharma'); });
  await page.waitForFunction(() => window.__preview.ui.mode() === 'ending', null, { timeout: 60000 * SLOW }).catch(() => {});
  await sleep(2500); let a = await shot('ending', 'the ending: its first card', { still: true });
  for (let i = 0; i < 30; i++) { const e = await E(() => window.__preview.ui.ending()); if (!e || e.credits) break; await E(() => window.__preview.ui.endingNext()); await sleep(400); }
  await sleep(1500); a = await shot('credits', 'the credits: endings found, the eve, Keep playing', { still: true });
  check('later: the credits fit the phone', a.cut.length === 0 && a.off.length === 0, { cut: a.cut, off: a.off });
  const kept = await tapSel('[data-ui="ending_keep"]', 10000);
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 90000 * SLOW }).catch(() => {});
  await frames(6);
  a = await shot('after_war', 'Keep playing: the world after the war');
  report.after = await E(() => ({ chapter: document.querySelector('.g-chapter')?.textContent || null, obj: document.querySelector('#game-ui .g-objective')?.textContent || null, next: window.__preview.game.campaign().state().next }));
  check('later: Keep playing brings the world after the war, with a line that says so', kept && /After the war/.test(report.after.chapter || ''), report.after);
  // a walk in the world after: the HUD, a person, the map
  await P.stick(0, -1, 30);
  a = await shot('after_walk', 'a walk after the war');
  check('later: the HUD after the war has no overlap', a.overlap.length === 0 && a.cut.length === 0, a);
}

// ================================================================= hour: the first hour by the thumb
const HOUR_LANG = process.env.HOUR_LANG === 'hi' ? 'hi' : 'en';
async function partHour() {
  const only = (process.env.HOUR_ONLY || 'arrows,fists,cart,river,away').split(','), vp = { width: 800, height: 360 };
  const P = await openPhone(`hour_${HOUR_LANG}`, vp, `?events=0&autosave=1&lang=${HOUR_LANG}`), { page, E, frames, shot, tapBtn, tapAt, cdp } = P;
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 * SLOW });
  const G = () => E(() => window.__preview.game.state()), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 7 }] });
  // the talks on the way are tapped on, as a player does; false when one will not end
  const talksOn = async () => { for (let k = 0; k < 60; k++) { const s = await G(); if (!s.conversation && !s.cine) return true; if (s.choice) return true; await tapAt({ x: vp.width * 0.5, y: vp.height * 0.4 }); await frames(2); } return false; };
  const begin = async (id, stage, at) => {
    await E(async ([i, st, at]) => { const W = window.__preview, g = W.game._game; W.game.autopilot({ honest: true, simPerFrame: 1.5 }).configure({ on: false }); if (g.runner.busy) g.runner.quit(); g.failInfo = null; g.choice = null; g.hud.choices(null); g.passResult = null; g.passShown = false; g.hud.failScreen(null);          // (the card of the part before came up over this one)
      const mt = g.c.heroControls && g.c.heroControls.mount; if (mt && mt.driving) mt.leaveChariot(); else if (mt && mt.riding) mt.dismount(true);          // (nor its cart: he sat on it at the river and could not swim)
      W.game.campaign().jumpToMission(i, {}); await g.campaign.load(i); g.def = g.campaign.defs.get(i); if (g.ensureGiver) g.ensureGiver(g.def); W.game.teleport((g.def.trigger && g.def.trigger.location) || g.def.giver.location, 2); g.triggers.accept(i);
      if (at) W.game.teleport(at, 1.5); if (st && g.runner.ctx.stageId !== st) W.game.card.enterStage(st); g.hud.card.click(); }, [id, stage, at]);
    await frames(6); await talksOn(); return (await G()).stage;
  };
  const open = (id) => E((i) => window.__preview.game._game.runner.tracker.active.some((o) => o.def.id === i && o.state === 'active'), id);
  // where the gold mark on his small map is, seen from him: what a player follows
  const mark = () => { const g = window.__preview.game._game, B = [...g.hud.blips].filter(([k]) => k.startsWith('obj:')), b = (B.find(([k]) => k === 'obj:' + g.hud.objId) || B[0] || [])[1]; if (!b || !b.pos) return null; const p = g.kmToF0(b.pos), me = g.heroF0();
    return { d: Math.hypot(p.x - me.x, p.z - me.z), bearing: Math.atan2(p.x - me.x, p.z - me.z), camYaw: g.state.camYaw }; };
  // one arrow by the thumb on Draw: held, slid until the straw man (or the crocodile) is under the point, a little higher for the way it falls
  const shootOne = async (name, asMan = false, beside = 0, kind = 'straw') => {          // (asMan: the point on the middle of the target, as a person aims who knows nothing of the arrow's fall)
    const b = await P.centre('.g-tbtn.draw'); if (!b) return { no: 'no Draw button' };
    const off = () => E(([asMan, beside, kind]) => { const g = window.__preview.game._game, a = g.arch; if (!a) return null; const all = g.arrowTargets(), own = Array.isArray(kind) ? [{ centre: { x: kind[0] - g.heroF0().x + g.sceneOf(g.heroF0()).x, y: kind[1] - g.heroF0().y + g.sceneOf(g.heroF0()).y, z: kind[2] - g.heroF0().z + g.sceneOf(g.heroF0()).z } }] : all.filter((t) => (kind === 'bird' ? t.id === 'bird_head' : t.kind === kind)), men = all.filter((t) => t.kind === 'npc'), c = g.camera.position; let best = null;          // (a straw man or the mark on the beast, never a person: the first try shot at Drona and lost, rightly)
      for (const t of own) { const p = t.centre, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), y = Math.atan2(dx, dz) - g.state.camYaw, e = { yaw: Math.atan2(Math.sin(y), Math.cos(y)), pitch: Math.atan2(p.y + (asMan ? 0 : 0.5 * 9.81 * (d / 42) ** 2) - c.y, d) - g.state.camPitch, d: Math.round(d) }; e.behind = men.some((n) => { const nx = n.centre.x - c.x, nz = n.centre.z - c.z, l = (nx * dx + nz * dz) / d; return l > 0 && l < d && Math.hypot(nx - dx / d * l, nz - dz / d * l) < 0.5; }); if (e.behind) e.d += 200; if (!best || e.d + 20 * Math.abs(e.yaw) < best.d + 20 * Math.abs(best.yaw)) best = e; }          // (the near ones, of them the one he looks at)
      if (best) best.yaw += beside / (best.d % 200 || 1); return { ...best, draw: a.draw, left: a.left }; }, [asMan, beside, kind]);
    await page.waitForFunction(() => { const a = window.__preview.game._game.arch; return !a || !a.look; }, null, { polling: 100, timeout: 20000 * SLOW }).catch(() => {});          // (the view turns to the targets by itself first)
    let x = b.x, y = b.y, e = await off(); const from = e; if (!e || e.yaw === undefined) return { no: 'nothing to shoot at', e };
    await T('touchStart', x, y); await page.waitForFunction(() => { const a = window.__preview.game._game.arch; return !a || a.draw > 0.9; }, null, { polling: 50, timeout: 60000 * SLOW });
    for (let k = 0; k < 25; k++) { e = await off(); if (!e || (Math.abs(e.yaw) < 0.012 && Math.abs(e.pitch) < 0.012)) break;
      x = Math.max(4, Math.min(vp.width - 4, x - Math.max(-60, Math.min(60, e.yaw / 0.0026)))); y = Math.max(4, Math.min(vp.height - 4, y - Math.max(-60, Math.min(60, e.pitch / 0.0026)))); await T('touchMove', x, y); await frames(1); }
    if (name) await shot(name, 'Draw held, the target under the point'); await T('touchEnd'); await frames(3); return { from, e, drag: [Math.round(x - b.x), Math.round(y - b.y)] };
  };
  // to the mark with the stick, the round button when it offers something, until the goal is done
  const goByHand = async (id, tag, maxS, push = 48) => {
    const r = { id, from: null, near: null, swam: 0, stood: 0, words: [] }; let pic = false; const t0 = Date.now();
    while (await open(id) && Date.now() - t0 < maxS * 1000 * SLOW) {
      await talksOn(); const m = await E(mark); if (!m) { await frames(4); continue; } r.from ??= Math.round(m.d); r.near = Math.min(r.near ?? 1e9, Math.round(m.d));
      const w = await ctxWord(P); if (w && m.d < 6 && !r.words.includes(w)) r.words.push(w); if (w && m.d < 6) { await tapBtn('context', 0, 3000); await frames(3); if (!(await open(id))) break; }
      await walkTo(P, mark, m.d > 15 ? 30 : 8, m.d < 6 ? 0.6 : 3, m.d > 8 ? push : 48);          // (a thumb that stays down while it is far)
      const wet = await E(() => { const h = window.__preview.hero, q = window.__preview.game._game.c.heroControls.moves; return { deep: Math.round(q.depthUnder() * 100) / 100, swim: q.swim, talk: !!window.__preview.game._game.cine, left: Math.min(...[...(window.__preview.game._game.runner.ctx?.timers || new Map()).values()].filter((t) => t.running).map((t) => Math.round(t.left)), 9999) }; });
      if (wet.left < 9999) (r.clock ||= []).push([wet.left, Math.round(m.d), wet.swim ? 'swims' : 'walks']);
      if (wet.swim) r.swam++; if (wet.deep > 1.3 && !wet.swim) r.stood++; if (wet.deep > 1.15 && wet.talk) r.talkInDeep = wet.deep; if (wet.swim && !pic) { pic = true; await shot(`${tag}_swim`, 'in the deep water'); }
    }
    r.done = !(await open(id)); r.s = Math.round((Date.now() - t0) / 1000); r.stage = (await G()).stage; r.failed = await E(() => window.__preview.game._game.failInfo?.failId || null); return r;
  };
  report.hour = {}; const does = async (name, fn) => { if (!only.includes(name)) return; step(`hour: ${name}`); try { report.hour[name] = await fn(); } catch (e) { check(`hour ${name}: no crash`, false, String(e).slice(0, 300)); } };

  await does('arrows', async () => {          // no. 5
    // through the test at the tree, as he comes to it in the story: the teachers and the princes stand where that scene leaves them
    const all = []; for (let round = 1; round <= Number(process.env.HOUR_BOWS || 1); round++) {
    await begin('ch01_school_of_arms', 'the_test', 'loc_school_tree_target'); await E(() => { const g = window.__preview.game._game, L = (window.__said = []); let last = ''; const t0 = performance.now(); clearInterval(window.__saidBy); window.__saidBy = setInterval(() => { const dark = !!(g.sys && g.sys.dark), c = g.runner.dialogue.current, t = c ? `${c.id || c} ${g.runner.dialogue.line} ${[...document.querySelectorAll('#game-ui [class*=sub]')].map((e) => e.textContent.trim()).sort((a, b) => b.length - a.length)[0] || ''}` : '', now = `${g.runner.ctx && g.runner.ctx.stageId}|${dark ? 'dark' : 'light'}|${t}`; if (now !== last && L.length < 200) { last = now; L.push([Math.round((performance.now() - t0) / 100) / 10, now]); } }, 50); }); for (let k = 0; k < 40 && (await G()).stage === 'the_test'; k++) { await talksOn(); await frames(4); }
    check('hour arrows: the bow lesson begins', (await G()).stage === 'practice', await G().then((q) => q.stage)); await frames(6);
    await page.waitForFunction(() => !!window.__preview.game._game.arch && !!document.querySelector('.g-tbtn.draw'), null, { timeout: 120000 * SLOW });          // (Kripa's words are not tapped on: are they heard whole?)
    await page.waitForFunction(() => !window.__preview.game._game.runner.dialogue.current && !window.__preview.game._game.runner.dialogue.queue.length, null, { polling: 200, timeout: 90000 * SLOW }).catch(() => {});
    // who stands before the straw men, from where he stands: he may not hit a person
    const line = await E(() => { const g = window.__preview.game._game, h = g.sceneOf(g.heroF0()), all = g.arrowTargets(); return all.filter((t) => t.kind === 'straw' && Math.hypot(t.centre.x - h.x, t.centre.z - h.z) < 40).map((t) => { const dx = t.centre.x - h.x, dz = t.centre.z - h.z, d = Math.hypot(dx, dz);
      const by = {}; for (const n of all) if (n.kind === 'npc') { const nx = n.centre.x - h.x, nz = n.centre.z - h.z, l = (nx * dx + nz * dz) / d, o = Math.abs(nx * dz - nz * dx) / d; if (l > 0.3 && l < d && o < 1) by[n.id] = [Math.round(l * 10) / 10, Math.round(o * 100) / 100]; } return { d: Math.round(d * 10) / 10, by }; }); });
    const to = await E(() => { const g = window.__preview.game._game, h = g.heroF0(), m = (p) => p && Math.round(Math.hypot(p.x - h.x, p.z - h.z)); return { range: m(g.rangeAt), tree: m(g.tree && g.tree.pos), straw: g.straw.map((s) => [m(s.pos), !!s.temp]) }; }); step('hour arrows: m from him: ' + JSON.stringify(to));
    step('hour arrows: straw men and who is within 1 m of the line [m away, m beside]: ' + JSON.stringify(line)); await shot(`arrow_first_look_${round}`, 'before he touches anything');
    const n = () => E(() => { const g = window.__preview.game._game, o = g.runner.tracker.active.find((x) => x.def.id === 'shoot_straw'); return { left: g.arch && g.arch.left, hits: g.arch ? g.arch.hits : null, lost: g.failInfo && g.failInfo.failId, open: !!o && o.state === 'active', text: document.querySelector('#game-ui .g-objective')?.textContent || '' }; });
    const L = []; for (let k = 0; k < 5 && (await n()).open && (await n()).left > 0; k++) { const s = await shootOne(k === 0 ? `arrow_drawn_${round}` : '', true, round === 3 && k === 0 ? 1.3 : 0); await page.waitForFunction(() => { const a = window.__preview.game._game.arch; return !a || !a.inFlight; }, null, { timeout: 30000 * SLOW }).catch(() => {}); await frames(2); L.push({ ...s, ...(await n()) }); if (k === 0) await shot(`arrow_landed_${round}`, 'the first arrow has landed: the counter'); }
    const end = (await G()).stage, said = await E(() => { clearInterval(window.__saidBy); return window.__said.filter((x) => /^practice/.test(x[1])); }); step('hour arrows: the lesson, s from the start of the test scene: ' + JSON.stringify(said));
    check(`hour arrows: he stands 10 to 20 m from the three straw men and nobody in his line (try ${round})`, line.length === 3 && line.every((q) => q.d > 10 && q.d < 20 && !Object.values(q.by).some((v) => v[1] < 0.5)), line);
    check(`hour arrows: three straw men hit by the thumb alone, the point on the target's middle, the story goes on (try ${round})`, end !== 'practice' && !(await open('shoot_straw')), { end, L }); if (round === 3) check('hour arrows: the first arrow of the third try, aimed 1.3 m beside, hits nothing', !!L[0] && L[0].hits === 0 && !L[0].lost, L[0]); all.push(L);
    } return all;
  });

  // what a player sees as an archery round begins, nobody's hand on the screen (the pictures of test_side_late are turned to the people by that test itself, and
  // looked as if the game showed him the archers): 1 s and 4 s of the game's clock after the stage began.  HOUR_ONLY=looks, only when asked for
  await does('looks', async () => {
    const out = []; for (const [mission, st, from, at] of [['ch01_school_of_arms', 'practice', 'the_test', 'loc_school_tree_target'], ['side_act_archery_contest', 'still', null, null], ['side_act_archery_contest', 'swing', 'swing', 'loc_school_range'], ['side_act_archery_contest', 'gust', 'gust', 'loc_school_range']]) {
      await E((want) => { const g = window.__preview.game._game; window.__look = { t: null }; if (!g.__own) { g.__own = g.step.bind(g); g.step = (dt, ...a) => { const L = window.__look; if (L.t !== null) L.t += dt; else if (g.runner.ctx && g.runner.ctx.stageId === L.want) L.t = 0; return g.__own(dt, ...a); }; } window.__look.want = want; }, st);
      if (from && from !== st) { await begin(mission, from, at); for (let k = 0; k < 60 && (await G()).stage !== st; k++) { await talksOn(); await frames(4); } }
      else if (!from) { await begin(mission, null, null); for (let k = 0; k < 60 && (await G()).stage !== st; k++) { await talksOn(); await frames(4); } }
      else await begin(mission, st, at);
      const see = () => E(() => { const g = window.__preview.game._game, h = g.sceneOf(g.heroF0()), all = g.arrowTargets(), T = all.filter((t) => t.kind === 'straw'), m = T[1] || T[0], y = m ? Math.atan2(m.centre.x - h.x, m.centre.z - h.z) - g.state.camYaw : 9, off = Math.atan2(Math.sin(y), Math.cos(y)), v = m && m.centre.clone().project(g.camera);
        return { s: window.__look.t === null ? null : Math.round(window.__look.t * 10) / 10, stage: g.runner.ctx && g.runner.ctx.stageId, dark: !!(g.sys && g.sys.inDark), straw_m: T.map((t) => Math.round(Math.hypot(t.centre.x - h.x, t.centre.z - h.z) * 10) / 10), middle_off_deg: Math.round(off * 57.3), on_screen: v ? [Math.round((v.x + 1) * 50), Math.round((1 - v.y) * 50), v.z < 1] : null, says: g.runner.dialogue.current ? 1 : 0 }; });
      const r = { mission, stage: st }; for (const sec of [1, 4]) { await page.waitForFunction((q) => window.__look.t !== null && window.__look.t >= q, sec, { polling: 50, timeout: 300000 * SLOW }).catch(() => {}); r[`at_${sec}`] = await see(); await shot(`look_${st}_${sec}s`, 'nobody touches the screen'); r[`after_${sec}`] = await see(); }
      step('hour looks: ' + JSON.stringify(r)); const q = r.after_4; check(`hour looks: ${st}, 4 s after it began: light, the middle straw target in the middle part of the screen, 10 to 20 m off`, q.stage === st && !q.dark && q.straw_m.length === 3 && q.straw_m.every((d) => d > 10 && d < 20) && !!q.on_screen && q.on_screen[2] && q.on_screen[0] > 25 && q.on_screen[0] < 75, r); out.push(r);
    } return out;
  });

  // goals of the type hit_targets that name a thing which is drawn (gourds, beacons, field stones): an arrow at that thing by the thumb, does it count?  And are
  // there other marks in sight?  HOUR_ONLY=marks, only when asked for; HOUR_MARKS=<mission>,.. some of them
  // a fight fought like a person of no great skill: one gold sign is blocked, then two strikes, on and on, for so many seconds of the
  // fight after the first foe is near; every blow with its second, and what he and they have
  const pace = async () => { const f0 = await E(() => window.__preview.frames), t1 = Date.now(); await sleep(2000); return (await E(() => window.__preview.frames) - f0) / ((Date.now() - t1) / 1000); };
  // (fps0: measured before the foes come: he stood idle for the measuring and lost 22 to 29 of 100 before his first strike.  eat: the food button when he is under 40, twice at most; HOUR_EAT=1, off by itself: a new game's bag is empty, only a test's page puts food into it)
  const fightLike = async (tag, secs, fps0 = 0, eat = false) => {
    const F = { strikes: 0, blocks: 0, signs: 0, meals: 0 }, look = () => E(() => { const g = window.__preview.game._game, h = g.c.heroControls, me = g.heroF0(); return { t: Math.round(g.simT * 10) / 10, hp: Math.round(g.sys.heroHp), lost: g.failInfo ? g.failInfo.reason : null, near: g.sys.foes().filter((f) => Math.hypot(f.pos.x - me.x, f.pos.z - me.z) < 5).length, foes: g.sys.foes().map((f) => [f.localId || f.npcId, f.tac && f.tac.kind, Math.round(f.hp), f.maxHp]), men_down: g.runner.tracker.active.filter((o) => o.def.type === 'defeat').map((o) => [o.def.id, o.n || 0, o.def.count || 1, o.state]), weapon: h.weapons.current, shield: !!h.weapons.shieldOn, bala: Math.round(h.moves.bala), helpers: [...g.npcs.values()].filter((n) => !n.down && !n.gone && (n.task === 'follow_player' || n.ally) && Math.hypot(n.pos.x - me.x, n.pos.z - me.z) < 15).length }; });
    const fps = fps0 || await pace(); await E((k) => { window.__preview.game._game.timeScale = k; const g = window.__preview.game._game, y = g.sys, h = g.c.heroControls; window.__fl = { b: [], tl: h.tactics.log.length, ml: h.melee.log.length }; if (!y.__fl) { y.__fl = y.hurtHero.bind(y); y.hurtHero = (n) => { const was = y.heroHp; y.__fl(n); if (y.heroHp < was) window.__fl.b.push([Math.round(g.simT * 10) / 10, Math.round(was - y.heroHp), y.hitKind || '']); }; } }, Math.max(0.15, Math.min(1, fps / 15)));          // (few pictures a second: slowed by as much, as in the fight with the bullies)
    const near = () => { const g = window.__preview.game._game, me = g.heroF0(), f = g.sys.foes().sort((a, b) => Math.hypot(a.pos.x - me.x, a.pos.z - me.z) - Math.hypot(b.pos.x - me.x, b.pos.z - me.z))[0]; return f ? { d: Math.hypot(f.pos.x - me.x, f.pos.z - me.z), bearing: Math.atan2(f.pos.x - me.x, f.pos.z - me.z), camYaw: g.state.camYaw, sign: g.sys.foes().some((x) => x.tac && x.tac.state === 'windup' && Math.hypot(x.pos.x - me.x, x.pos.z - me.z) < 3.5) } : null; };
    F.at_first = await look(); let from = null; const stop = () => E(() => { const g = window.__preview.game._game; return !!g.failInfo || !g.sys.foes().length; });
    for (const t0 = Date.now(); Date.now() - t0 < 500000 * SLOW;) { const c = await look(); if (c.lost) break; if (from === null && c.near) from = c.t; if (from !== null && c.t >= from + secs) break; if (eat && F.meals < 2 && c.hp > 0 && c.hp < 40 && !(await E(() => !!window.__preview.hero._h.satchel.eating))) { F.meals++; (F.ate_at ||= []).push(c.hp); await tapBtn('quick', 0, 3000); await frames(1); F.food = await E(() => window.__preview.hero._h.satchel.log.slice(-1)[0] || null); } const n = await E(near); if (!n) { if (from !== null && await stop()) { F.all_down = true; break; } await frames(2); continue; }
      if (n.sign && !(F.after > 0)) { F.signs++; F.after = 2; const b = await P.btn('second'); if (b) { await T('touchStart', b.x, b.y); await page.waitForFunction(() => !window.__preview.game._game.sys.foes().some((x) => x.tac && ['windup', 'strike'].includes(x.tac.state)), null, { timeout: 8000 * SLOW, polling: 50 }).catch(() => {}); await T('touchEnd'); F.blocks++; } continue; }
      if (n.d > 2.2) { await walkTo(P, near, 6, 1.9); continue; } F.after--; await tapBtn('attack', 0, 3000); F.strikes++; if (F.strikes === 1) await shot(`${tag}_first_strike`, 'they are there'); }
    await E(() => { window.__preview.game._game.timeScale = 1; }); F.end = await look(); F.s = from === null ? null : Math.round((F.end.t - from) * 10) / 10; Object.assign(F, await E((from) => { const g = window.__preview.game._game, h = g.c.heroControls, m = {}; for (const l of h.melee.log.slice(window.__fl.ml)) { const k = String(l).split(' ')[0]; m[k] = (m[k] || 0) + 1; } return { blows: window.__fl.b.map((b) => [Math.round((b[0] - (from || 0)) * 10) / 10, b[1], b[2]]), his: m }; }, from)); await shot(`${tag}_after_${secs}s`, 'he has blocked and struck'); return F;
  };
  // the same hand in a fight that counts as fair: HOUR_FIGHT=mission/stage/place
  if (only.includes('fight')) await does('fight', async () => {
    const [m, st, at] = (process.env.HOUR_FIGHT || 'ch12_the_spies_return/trigarta_riders/').split('/'); await begin(m, st, at || null); for (let k = 0, quiet = 0; k < 80 && quiet < 3; k++) { const q = await G(); if (!q.conversation && !q.cine) { quiet++; await frames(5); continue; } quiet = 0; await talksOn(); await frames(4); }
    await page.waitForFunction(() => window.__preview.game._game.sys.foes().length > 0, null, { timeout: 240000 * SLOW }).catch(() => {}); await shot('fight_begin', m); const F = await fightLike('fight', 30); step('hour fight: ' + JSON.stringify({ m, st, ...F })); check('hour fight: it was fought', F.s !== null && F.strikes > 0, F); return F;
  });
  await does('marks', async () => {
    const out = []; for (const [mission, st, goal, at, up] of [['side_w_nishada_boy', 'lesson', 'show', 'loc_nishada_village', 1.05], ['ch12_deed_herds_of_matsya', 'to_the_pass', 'torches_up', 'loc_raiders_pass', 0.3], ['ch13_prep_escort_riders', 'trial_spear', 'pegs', 'loc_upaplavya_parade_ground', 0.18]]) {
      if (process.env.HOUR_MARKS && !process.env.HOUR_MARKS.split(',').includes(mission)) continue; const r = { mission, goal };
      // (before the mission begins: on a slow machine the riders were there and had been moved before this looked.  Metres on the map: who is only set on the ground has not gone anywhere)
      await E(() => { const g = window.__preview.game._game, y = g.sys; window.__moved = []; window.__made = {}; if (!y.__move) { const sp = g.spawnNpc.bind(g); g.spawnNpc = (q) => { const id = sp(q); window.__made[id] = window.__preview.frames; return id; }; y.__move = y.moveThing.bind(y); y.moveThing = (x, to) => { if (x.npcId === 'npc_s_samshaptaka' && Math.hypot(to.x - x.pos.x, to.z - x.pos.z) > 0.3) { const h = g.heroF0(), m = (p) => Math.round(Math.hypot(p.x - h.x, p.z - h.z)), v = g.sceneOf(x.pos).clone(); v.y += 1.2; v.project(g.camera); window.__moved.push({ frame: window.__preview.frames, made_in_frame: (window.__made || {})[x.id] ?? null, body: !!x.loaded, from: m(x.pos), to: m(to), cine: !!g.cine, dark: !!g.sys.inDark || !!(g.stageFade && g.stageFade.on), on_screen: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1, stage: g.runner.ctx && g.runner.ctx.stageId }); } return y.__move(x, to); }; } });
      await begin(mission, st, at);
      // every blow he takes: when (his own clock), how much, in a scene or not, who of his foes stands near
      await E(() => { const g = window.__preview.game._game, y = g.sys; window.__blows = []; window.__t0 = g.time || 0; if (!y.__hurt) { y.__hurt = y.hurtHero.bind(y); y.hurtHero = (n) => { const h = g.heroF0(), was = y.heroHp; y.__hurt(n); if (y.heroHp < was) window.__blows.push({ at_s: Math.round((g.runner.tracker.active.find((o) => o.def.id === 'drums_now')?.elapsed || 0) * 10) / 10, stage: g.runner.ctx && g.runner.ctx.stageId, hp: Math.round(y.heroHp), scene: !!g.cine || !!(g.runner.dialogue && g.runner.dialogue.current), hits: g.arch ? g.arch.hits : null, left: g.arch ? g.arch.left : null, near: [...g.npcs.values()].filter((x) => !x.gone && x.task === 'fight_player' && Math.hypot(x.pos.x - h.x, x.pos.z - h.z) < 4).length }); }; } });
      const people = () => E(() => { const g = window.__preview.game._game, h = g.heroF0(); return [...g.npcs.values()].filter((n) => !n.gone && !n.down).map((n) => [n.localId || n.npcId, Math.round(Math.hypot(n.pos.x - h.x, n.pos.z - h.z) * 10) / 10]).filter((q) => q[1] < 60); });
      if (st === 'to_the_pass') for (let k = 0; k < 400 && !['stampede', 'king_taken'].includes((await G()).stage); k++) { await talksOn(); await frames(6); }          // (the long note, 15 s: from there on the mission's own order)
      for (let k = 0, quiet = 0; k < 80 && quiet < 3; k++) { const q = await G(); if (!q.conversation && !q.cine) { quiet++; await frames(5); continue; } quiet = 0; await talksOn(); await frames(4); }
      const state = () => E(() => { const g = window.__preview.game._game, h = g.heroF0(), F = [...g.npcs.values()].filter((x) => !x.gone && x.task === 'fight_player'); return { hp: Math.round(g.sys.heroHp), stage: g.runner.ctx && g.runner.ctx.stageId, open: g.runner.tracker.active.map((o) => o.def.id + ':' + o.state), foes: F.length, nearest_m: F.length ? Math.round(Math.min(...F.map((x) => Math.hypot(x.pos.x - h.x, x.pos.z - h.z)))) : null, blows: window.__blows.length, lost: g.failInfo ? g.failInfo.reason : null }; });
      r.at_first = await state();
      await page.waitForFunction((i) => { const g = window.__preview.game._game; return !!g.arch && g.arch.objectiveId === i && !(g.sys && g.sys.inDark); }, goal, { timeout: 120000 * SLOW }).catch(() => {}); await page.waitForFunction(() => { const a = window.__preview.game._game.arch; return !a || !a.look; }, null, { polling: 100, timeout: 20000 * SLOW }).catch(() => {}); await frames(4);
      const see = () => E((up) => { const g = window.__preview.game._game, a = g.arch, h = g.heroF0(), H = g.sceneOf(h), scr = (p) => { const v = p.clone().project(g.camera); return v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 ? [Math.round((v.x + 1) * 50), Math.round((1 - v.y) * 50)] : null; };
        const own = [...g.props.values()].filter((p) => a && p.localId === a.target).map((p) => ({ model: p.model, m: Math.round(Math.hypot(p.pos.x - h.x, p.pos.z - h.z) * 10) / 10, screen: scr(g.sceneOf(p.pos)), at: (([x, z]) => { const w = p.look.localToWorld(p.pos.clone().set(x, up, z)); return [w.x + h.x - H.x, w.y + h.y - H.y, w.z + h.z - H.z]; })({ gourd_target_x3: [-0.8, -0.512], beacon_pile_x3: [-1.5, -0.96], field_stone_group_12: [-1.35, -0.738] }[p.model] || [0, 0]), prop: p.id })); // the first piece of it: prop_plain.js places
        for (const p of [...g.props.values()].filter((q) => a && q.localId === a.target)) { const near = [...g.npcs.values()].filter((n) => !n.gone && Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z) < 4).map((n) => [n.npcId || n.localId, Math.round(Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z) * 10) / 10]); const o = own.find((q) => q.prop === p.id); if (o) { o.people = near; o.ground_free = g.free ? Math.round(Math.hypot(g.free(p.pos.clone(), 4, 1.2).x - p.pos.x, g.free(p.pos.clone(), 4, 1.2).z - p.pos.z) * 10) / 10 : null; o.burning = p.look ? p.look.children.filter((c) => c.name === 'flame').length : null; } }
        const marks = g.arrowTargets().filter((t) => t.kind === 'straw').map((t) => ({ id: t.id, m: Math.round(Math.hypot(t.centre.x - H.x, t.centre.z - H.z) * 10) / 10, screen: scr(t.centre) })); return { target: a && a.target, arrows: a && a.left, need: a && a.need, words: document.querySelector('#game-ui .g-objective')?.textContent || '', own, marks, hour: g.hourNow ? g.hourNow() : null, riding: !!(g.c.heroControls.mount && g.c.heroControls.mount.riding) }; }, up);
      r.see = await see(); await shot(`marks_${goal}_first_look`, 'what he sees'); step('hour marks: ' + JSON.stringify(r.see)); if (st === 'to_the_pass') { r.people = await people(); r.moved = await E(() => window.__moved.filter((q) => q.stage === 'stampede')); step('hour marks people: ' + JSON.stringify({ people: r.people, moved: r.moved })); check('hour marks: the riders wait 15 m off or more, his own stay by him', r.people.filter((q) => q[0] === 'trigartas').every((q) => q[1] >= 15) && r.people.some((q) => q[0] === 'dhenuka' && q[1] < 6) && r.people.some((q) => q[0] === 'gopas' && q[1] < 6), r.people); check('hour marks: nobody vanishes before his eyes', r.moved.length > 0 && r.moved.every((q) => !q.body || q.dark || q.frame === q.made_in_frame), r.moved); }
      // he goes to the thing the words name until he is about 12 m off, then one arrow at its middle, then one at another mark
      const thing = () => { const g = window.__preview.game._game, h = g.heroF0(), p = [...g.props.values()].find((x) => g.arch && x.localId === g.arch.target); return p ? { d: Math.hypot(p.pos.x - h.x, p.pos.z - h.z), bearing: Math.atan2(p.pos.x - h.x, p.pos.z - h.z), camYaw: g.state.camYaw } : null; };
      for (let k = 0; k < 40; k++) { const b = await E(thing); if (!b || b.d <= 13) break; await walkTo(P, thing, 12, 12, 48); }
      await E(() => { const g = window.__preview.game._game; window.__arrow = null; if (!g.__land) { g.__land = g.arrowLanded.bind(g); g.arrowLanded = (a, t) => { window.__arrow = t ? t.kind + ' ' + t.id : 'nothing'; return g.__land(a, t); }; } });
      const fps0 = st === 'to_the_pass' ? await pace() : 0; const s2 = await see(); r.then_m = s2.own[0] && s2.own[0].m; const hits = () => E(() => { const a = window.__preview.game._game.arch; return a ? [a.hits, a.left] : null; });
      for (const [name, kind] of (st === 'to_the_pass' ? [['the_thing', 'straw'], ['second', 'straw'], ['third', 'straw'], ['fourth', 'straw'], ['fifth', 'straw']] : [['the_thing', s2.own[0] && s2.own[0].at], ['a_straw_man', 'straw']])) { if (!kind) { r[name] = 'none there'; continue; } const h0 = await hits(); if (!h0) { r[name] = 'the round is over'; break; } await E(() => { window.__arrow = null; }); const q = await shootOne(`marks_${goal}_${name}`, true, 0, kind); await page.waitForFunction(() => window.__arrow, null, { timeout: 60000 * SLOW }).catch(() => {}); await frames(3); r[name] = { landed: await E(() => window.__arrow), before: h0, after: await hits(), no: q.no, state: await state() }; await shot(`marks_${goal}_${name}_after`, 'the counter'); }
      r.blows = await E(() => window.__blows.slice(0, 12)); r.at_last = await state(); step('hour marks end: ' + JSON.stringify(r));
      check(`hour marks: ${mission}: nobody strikes him in a scene, nor before he has shot`, !r.blows.some((b) => b.scene) && !r.at_last.lost, { at_first: r.at_first, at_last: r.at_last, blows: r.blows });
      if (st === 'to_the_pass') {
        // the third fire: the riders' goal begins.  Are Strike and Block there at once?  Then 20 s of his own clock like a person: Block at the gold sign, else Strike at the nearest
        const clock = () => E(() => { const g = window.__preview.game._game, o = g.runner.tracker.active.find((x) => x.def.id === 'drums_now'); return { s: o ? Math.round(o.elapsed * 10) / 10 : null, hp: Math.round(g.sys.heroHp), down: g.sys.down ?? null, lost: g.failInfo ? g.failInfo.reason : null, riders_m: g.sys.foes().map((f) => { const h = g.heroF0(); return Math.round(Math.hypot(f.pos.x - h.x, f.pos.z - h.z)); }), open: g.runner.tracker.active.map((x) => x.def.id + ':' + x.state) }; });
        const has = async () => ({ strike: !!(await P.btn('attack')), block: !!(await P.btn('second')), draw: !!(await P.centre('.g-tbtn.draw')) }); await E(() => { window.__preview.game._game.timeScale = 0.05; });          // (the picture and the looking take seconds here: his clock nearly stands)
        const first = { ...(await has()), ...(await clock()) };
        await shot('marks_torches_up_end', 'the third one lit: drums and riders'); check('hour marks: the thumb lights three of three with five arrows, and only then the drums and the riders begin', ['torches_up:done', 'drums_now:active', 'stragglers:active'].every((x) => first.open.includes(x)) && r.at_first.open.includes('drums_now:waiting') && r.at_first.open.includes('stragglers:waiting'), { at_first: r.at_first, first });
        const F = await fightLike('marks', 45, fps0, process.env.HOUR_EAT === '1'); F.buttons = first; F.riders_m = first.riders_m; step('hour marks fight: ' + JSON.stringify(F));
        check('hour marks: with the last beacon the bow buttons go, Strike and Block are there', first.strike && first.block && !first.draw, first); check('hour marks: the first blow falls 5 s or later after the last fire', (await E(() => window.__blows.length ? window.__blows[0].at_s : 99)) >= 5, { riders_m: first.riders_m, blows: await E(() => window.__blows.slice(0, 3)) }); check('hour marks: he lives after 45 s of Block and Strike' + (process.env.HOUR_EAT === '1' ? ' and the food button' : '') + ', or all six riders are down', !F.end.lost && F.end.hp > 0, F);
        // he falls, the real Retry button: the riders are off again, his own beside him
        if (!F.end.lost) await E(() => window.__preview.game._game.sys.hurtHero(500)); await E(() => { window.__moved = []; }); const again = '[data-action="retry"]'; await page.waitForSelector(again, { timeout: 60000 * SLOW }).catch(() => {}); await awake(page, again).catch(() => {}); { const b = await P.centre(again); if (b) await tapAt(b); }
        await page.waitForFunction(() => !window.__preview.game._game.failInfo, null, { timeout: 60000 * SLOW }).catch(() => {}); for (let k = 0, quiet = 0; k < 80 && quiet < 3; k++) { const q = await G(); if (!q.conversation && !q.cine) { quiet++; await frames(5); continue; } quiet = 0; await talksOn(); await frames(4); }
        await page.waitForFunction(() => !!window.__preview.game._game.arch, null, { timeout: 120000 * SLOW }).catch(() => {}); await frames(4); const back = { ...(await clock()), people: await people(), moved: await E(() => window.__moved) }; await shot('marks_after_retry', 'after Retry'); step('hour marks retry: ' + JSON.stringify(back));
        check('hour marks: after Retry the riders wait off again, his own stay by him', back.open.includes('torches_up:active') && back.people.some((q) => q[0] === 'trigartas') && back.people.filter((q) => /^trigartas/.test(q[0])).every((q) => q[1] >= 15) && back.people.some((q) => q[0] === 'dhenuka' && q[1] < 6), back); out.push(r); continue; }
      const c = r.the_thing || {}; check(`hour marks: ${mission} "${r.see.words}": an arrow at the thing the words name counts`, !!c.after && !!c.before && c.after[0] > c.before[0], r); out.push(r);
    } return out;
  });

  // the archery contest from its scene to the bird, the point on the middle of the targets: what does he see first in every round, who stands in his line, are
  // his hits counted?  Then one arrow at a small wooden bird in a tree far behind the range.  Only what the screen says: he goes closer, and from so many metres
  // points at its middle (then twice more from farther).  (HOUR_ONLY=bird: not of the first hour, only when asked for)
  await does('bird', async () => {
    const out = []; for (const [near, beside, first] of (process.env.HOUR_BIRD === 'miss' ? [[10, 1]] : [[9, 0, process.env.HOUR_BIRD !== 'only'], [10, 1]])) {          // (the second one is a miss on purpose: where does Retry lead?)
      await begin('side_act_archery_contest', first ? null : 'bird', first ? null : 'loc_school_range'); const r = { goes_to_m: near, aimed_beside_m: beside };
      if (first) for (const [st, id] of [['still', 'round1'], ['swing', 'round2'], ['gust', 'gust_round']]) {
        for (let k = 0; k < 60 && (await G()).stage !== st; k++) { await talksOn(); await frames(4); }
        await page.waitForFunction((i) => { const g = window.__preview.game._game; return !!g.arch && g.arch.objectiveId === i && !(g.sys && g.sys.dark) && !!document.querySelector('.g-tbtn.draw'); }, id, { timeout: 120000 * SLOW }).catch(() => {}); await shot(`contest_${st}_at_once`, 'the round begins');
        await page.waitForFunction(() => { const a = window.__preview.game._game.arch; return a && a.look === null; }, null, { polling: 100, timeout: 20000 * SLOW }).catch(() => {}); await frames(3);
        const see = await E(() => { const g = window.__preview.game._game, h = g.sceneOf(g.heroF0()), all = g.arrowTargets(); return { fakes: [...g.props.values()].filter((x) => /straw/.test(x.model || '')).length, straw: all.filter((t) => t.kind === 'straw').map((t) => { const dx = t.centre.x - h.x, dz = t.centre.z - h.z, d = Math.hypot(dx, dz), y = Math.atan2(dx, dz) - g.state.camYaw;
          const by = {}; for (const n of all) if (n.kind === 'npc') { const nx = n.centre.x - h.x, nz = n.centre.z - h.z, l = (nx * dx + nz * dz) / d, o = Math.abs(nx * dz - nz * dx) / d; if (l > 0.3 && l < d && o < 1) by[n.id] = [Math.round(l * 10) / 10, Math.round(o * 100) / 100]; } return { d: Math.round(d * 10) / 10, off_deg: Math.round(Math.atan2(Math.sin(y), Math.cos(y)) * 57.3), by }; }) }; });
        await shot(`contest_${st}_first_look`, 'before he touches anything'); const L = [];
        const n = () => E((i) => { const g = window.__preview.game._game, o = g.runner.tracker.active.find((x) => x.def.id === i); return { left: g.arch && g.arch.left, hits: g.arch ? g.arch.hits : null, lost: g.failInfo && g.failInfo.failId, open: !!o && o.state === 'active' }; }, id);
        for (let k = 0; k < 5 && (await n()).open && (await n()).left > 0; k++) { const q = await shootOne(k === 0 ? `contest_${st}_drawn` : '', true); await page.waitForFunction(() => { const a = window.__preview.game._game.arch; return !a || !a.inFlight; }, null, { timeout: 30000 * SLOW }).catch(() => {}); await frames(2); L.push({ m: q.e && q.e.d, off: q.e && [q.e.yaw, q.e.pitch], ...(await n()) }); }
        step(`hour contest ${st}: ` + JSON.stringify({ see, L })); const hits = st === 'gust' ? await E(() => Number(window.__preview.game._game.runner.ctx?.counters.get('gust_hits')) || 0) : Math.max(0, ...L.map((q) => q.hits || 0)), kshema = await E(() => { const g = window.__preview.game._game, h = g.heroF0(); return [...g.npcs.values()].filter((n) => /kshema|armoury|archer/.test(n.npcId || '') && !n.gone).map((n) => [n.npcId, Math.round(Math.hypot(n.pos.x - h.x, n.pos.z - h.z))]); }); step(`hour contest ${st}: the people, m from him: ` + JSON.stringify(kshema)); check(`hour contest ${st}: who speaks stands near enough to be heard`, kshema.every(([, m]) => m < 24), kshema);
        check(`hour contest ${st}: only the three real targets, 10 to 20 m off, before his eyes, nobody in the line`, see.fakes === 0 && see.straw.length === 3 && see.straw.every((q) => q.d > 10 && q.d < 20 && Math.abs(q.off_deg) < 35 && !Object.values(q.by).some((v) => v[1] < 0.5)), see);
        check(`hour contest ${st}: at least three of his arrows at the middle count as hits (${st === 'gust' ? 'in the gust one' : 'of five'})`, hits >= (st === 'gust' ? 1 : 3), hits);
      }
      if (first) for (let k = 0; k < 60 && (await G()).stage !== 'bird'; k++) { await talksOn(); await frames(4); }
      for (let k = 0; k < 40 && !(await G()).choice; k++) { await tapAt({ x: vp.width * 0.5, y: vp.height * 0.4 }); await frames(3); } await awake(page).catch(() => {}); const c = await P.centre('#game-ui .g-choices.on .g-choice'); if (c) await tapAt(c); await frames(6);
      await page.waitForFunction(() => !!window.__preview.game._game.arch && !!document.querySelector('.g-tbtn.draw'), null, { timeout: 120000 * SLOW }).catch(() => {});
      const bird = () => { const g = window.__preview.game._game, t = g.arrowTargets().find((x) => x.id === 'bird'), h = g.sceneOf(g.heroF0()); if (!t) return null; return { d: Math.hypot(t.centre.x - h.x, t.centre.z - h.z), bearing: Math.atan2(t.centre.x - h.x, t.centre.z - h.z), camYaw: g.state.camYaw, up: Math.round((t.centre.y - h.y) * 10) / 10 }; };
      const b0 = await E(bird); r.first = b0 && Math.round(b0.d); r.up = b0 && b0.up; r.words = await E(() => document.querySelector('#game-ui .g-objective')?.textContent || ''); r.mark = !!(await E(mark)); r.on_screen = await E(() => { const g = window.__preview.game._game, W = innerWidth, H = innerHeight; g.camera.updateMatrixWorld(); return g.arrowTargets().filter((t) => t.kind === 'bird').map((t) => { const v = t.centre.clone().project(g.camera), x = Math.round((v.x + 1) * W / 2), y = Math.round((1 - v.y) * H / 2), e = document.elementsFromPoint(x, y).filter((q) => q.tagName !== 'CANVAS' && q.closest('#game-ui') && q.id !== 'game-ui'); return { id: t.id, x, y, px_wide: Math.round(2 * t.radius / t.centre.distanceTo(g.camera.position) * H / 2 / Math.tan(g.camera.fov * Math.PI / 360)), under: e.map((q) => q.className).slice(0, 2) }; }); }); await shot(`bird_first_${near}`, 'what the screen says and shows');
      for (let k = 0; k < 80; k++) { const b = await E(bird), m = await E(mark); if (!b || b.d <= near + 1) break; const far = b.d - near; await walkTo(P, m && b.d > 25 ? mark : bird, far > 20 ? 12 : far > 8 ? 3 : 1, near, far > 20 ? 58 : far > 8 ? 40 : 18); }          // (short pushes at the end: with few pictures a second he ran under the tree) const b1 = await E(bird); r.stands_at = b1 && Math.round(b1.d * 10) / 10;
      r.eye = await E(() => { const g = window.__preview.game._game, H = g.arrowTargets().find((t) => t.id === 'bird_head'), B = g.arrowTargets().find((t) => t.id === 'bird'); return H && B ? { head_over_body_cm: Math.round((H.centre.y - B.centre.y) * 100) } : null; });
      const flew = () => E(() => { const g = window.__preview.game._game; window.__arrow = null; if (!g.__land) { g.__land = g.arrowLanded.bind(g); g.arrowLanded = (a, t) => { window.__arrow = t ? t.id : 'nothing'; return g.__land(a, t); }; } }); await flew();
      r.shot = await shootOne(`bird_drawn_${near}`, true, beside, 'bird'); await page.waitForFunction(() => window.__arrow, null, { timeout: 60000 * SLOW }).catch(() => {}); await frames(4);
      Object.assign(r, await E(() => { const g = window.__preview.game._game, c = g.runner.ctx; return { arrow: window.__arrow, eye_flag: g.flags.get('act.archery.bird_eye') || null, score: c ? c.counters.get('score') : null, stage: c && c.stageId, lost: g.failInfo ? { id: g.failInfo.failId, card: [...document.querySelectorAll('#game-ui .g-fail, #game-ui [class*=fail]')].map((e) => e.textContent.trim()).sort((a, b) => b.length - a.length)[0] || '' } : null }; })); await shot(`bird_after_${near}`, 'after the one arrow');
      if (r.lost || r.stage === 'bird') { await page.waitForFunction(() => !!window.__preview.game._game.failInfo, null, { timeout: 30000 * SLOW }).catch(() => {}); await frames(6); await shot(`bird_lost_${near}`, 'the card after a miss'); r.card = await E(() => { const g = window.__preview.game._game; return g.failInfo && { ...g.failInfo, text: document.querySelector('#game-ui')?.innerText.slice(0, 400) }; }); await awake(page).catch(() => {}); const again = await P.centre('#game-ui [data-action="retry"]'); r.retry_tapped = !!again; if (again) await tapAt(again); for (let k = 0; k < 20 && await E(() => !!window.__preview.game._game.failInfo && window.__preview.game._game.runner.state === 'failed'); k++) await frames(3); r.again_at = (await G()).stage; r.bird_there = !!(await E(bird));
        await page.waitForFunction(() => { const g = window.__preview.game._game; return !!g.arch && !(g.sys && g.sys.dark) && !g.arch.look; }, null, { polling: 100, timeout: 60000 * SLOW }).catch(() => {}); await frames(4); await shot(`bird_after_retry_${near}`, 'what he sees after Retry'); }
      out.push(r); step('hour bird: ' + JSON.stringify(r));
    }
    if (process.env.HOUR_BIRD !== 'miss') check('hour bird: he sees it from the shooting line, and one arrow at its head hits', out[0] && /^bird/.test(out[0].arrow || '') && out[0].stage !== 'bird' && !out[0].lost, out); check('hour bird: whoever misses tries the bird again, not round one', out.filter((q) => q.lost || q.card).every((q) => q.again_at === 'bird'), out.map((q) => [q.goes_to_m, q.arrow, q.again_at])); return out;
  });

  await does('fists', async () => {          // no. 6
    check('hour fists: the bullies stand up', (await begin('ch01_school_of_arms', 'the_shove', 'loc_school_range')) === 'the_shove'); await shot('fists_begin', 'the two bullies');
    const foes = () => E(() => { const g = window.__preview.game._game, me = g.heroF0(); return { hp: Math.round(g.sys.heroHp), foes: g.sys.foes().map((f) => ({ d: Math.hypot(f.pos.x - me.x, f.pos.z - me.z), st: f.fair && f.fair.phase === 'wind' ? 'windup' : f.fair ? f.fair.phase : f.tac && f.tac.state, open: !!(f.tac && f.tac.openUntil > performance.now() / 1000) })).sort((a, b) => a.d - b.d) }; });
    const near = () => { const g = window.__preview.game._game, me = g.heroF0(), f = g.sys.foes().sort((a, b) => Math.hypot(a.pos.x - me.x, a.pos.z - me.z) - Math.hypot(b.pos.x - me.x, b.pos.z - me.z))[0]; return f ? { d: Math.hypot(f.pos.x - me.x, f.pos.z - me.z), bearing: Math.atan2(f.pos.x - me.x, f.pos.z - me.z), camYaw: g.state.camYaw } : null; };
    const r = { blocks: 0, strikes: 0, signs: 0, held: 0 }, t0 = Date.now(); let pic = false;
    // (this computer draws a few pictures a second: the fight is slowed by as much, or a sign of half a second falls between two of them)
    { const f0 = await E(() => window.__preview.frames), a = Date.now(); await sleep(2000); const fps = (await E(() => window.__preview.frames) - f0) / ((Date.now() - a) / 1000); r.slowed = Math.round(Math.max(0.15, Math.min(1, fps / 15)) * 100) / 100; await E((k) => { window.__preview.game._game.timeScale = k; }, r.slowed); }
    while (await open('beat_bullies') && Date.now() - t0 < 600000 * SLOW) {
      const f = await foes(); if (!f.foes.length) { await frames(2); continue; }
      if (f.foes.some((x) => x.st === 'windup' && x.d < 3.5)) { r.signs++; const b = await P.btn('second'); if (b) { await T('touchStart', b.x, b.y); await frames(1); if (await E(() => window.__preview.hero.state().blocking ?? window.__preview.game._game.c.heroControls.melee.blocking)) r.held++;
        if (!pic) { pic = true; await shot('fists_block', 'the gold sign, Block held'); } await page.waitForFunction(() => !window.__preview.game._game.sys.foes().some((x) => (x.fair ? x.fair.phase === 'wind' : x.tac && ['windup', 'strike'].includes(x.tac.state))), null, { timeout: 8000 * SLOW, polling: 50 }).catch(() => {}); await T('touchEnd'); r.blocks++; } continue; }
      if (f.foes[0].d > 2) { await walkTo(P, near, 8, 1.8); continue; } await tapBtn('attack', 0, 3000); r.strikes++;
    }
    await E(() => { window.__preview.game._game.timeScale = 1; }); r.s = Math.round((Date.now() - t0) / 1000); r.hp = (await foes()).hp; r.lesson = await E(() => { const q = window.__preview.game._game.c.heroControls.fair; return q ? { stopped: q.stopped, downs: q.downs } : null; }); r.melee = await E(() => window.__preview.game._game.c.heroControls.melee.log.slice(-12)); await shot('fists_end', 'after the fight');
    check('hour fists: both bullies down by Block and Strike', !(await open('beat_bullies')) && !(await E(() => !!window.__preview.game._game.failInfo)), r); check('hour fists: Block is up when it is held at the gold sign', r.signs === 0 || r.held > 0, r); check('hour fists: the gold sign came, he blocked it and the man was open', r.signs > 0 && r.blocks > 0, r); return r;
  });

  await does('cart', async () => {          // no. 9
    check('hour cart: the drive begins', (await begin('ch01_iron_for_the_smith', 'to_river')) === 'to_river'); await shot('cart_begin', 'by the ox cart');
    const on = () => E(() => { const g = window.__preview.game._game, h = window.__preview.hero.state().mount; return !!(h.driving || g.sys.vehicle || g.runner.ctx.playerVehicle); });
    let w = await ctxWord(P); for (let k = 0; k < 25 && !(await on()); k++) { if (w) await tapBtn('context', 0, 3000); if (!(await on())) await walkTo(P, mark, 6, 1.2); w = await ctxWord(P); }
    check('hour cart: he sits on it by the round button', await on(), { word: w }); for (let k = 0; k < 3; k++) await tapBtn('faster', 0, 3000);
    const m0 = await E(mark), r = await goByHand('drive_cart', 'cart', 420); await shot('cart_end', 'the cart where the thumb has brought it');
    check('hour cart: the thumb brings it nearer to the river, never stuck for long', r.done || (r.near < (m0 ? m0.d : 0) * 0.6), { from: m0 && Math.round(m0.d), ...r }); return r;
  });

  await does('river', async () => {          // no. 11
    check('hour river: the four arrows', (await begin('ch01_teacher_in_the_river', 'one_arrow', 'loc_hastina_steps')) === 'one_arrow');
    await page.waitForFunction(() => !!window.__preview.game._game.arch && !!document.querySelector('.g-tbtn.draw'), null, { timeout: 120000 * SLOW }).catch(() => {}); const t0 = await E(() => performance.now());          // (30 s to shoot: one picture only, it costs seconds here)
    const s = await shootOne('river_drawn'); for (let k = 0; k < 3 && (await G()).stage === 'one_arrow'; k++) { await frames(4); if (await E(() => !!window.__preview.game._game.arch)) await shootOne(); }          // (four arrows, two of them must hit)
    s.seconds = Math.round((await E(() => performance.now()) - t0) / 100) / 10; await page.waitForFunction(() => window.__preview.game.state().stage !== 'one_arrow', null, { timeout: 120000 * SLOW }).catch(() => {});
    const flags = await E(() => ['ch01r.hit_croc', 'ch01r.missed_croc'].filter((f) => window.__preview.game._game.flags.get(f))); check('hour river: the arrow is shot by the thumb and the story knows it', flags.length === 1, { s, flags });
    // the two men in the current, each with the thumb on the ring (1.15 m/s, who does not know better) and with it past the ring (1.9): one touch that
    // stays down, a second to turn round when he has the man, all by the game's own clock.  HOUR_SWIMS=3: so many tries of each
    const swims = []; let pic = 0, wet = 0, bad = null;
    const look = () => { const g = window.__preview.game._game, B = [...g.hud.blips].find(([k]) => k === 'obj:' + g.hud.objId), q = g.c.heroControls.moves, me = g.heroF0(), p = B && B[1] && B[1].pos ? g.kmToF0(B[1].pos) : null, T = [...((g.runner.ctx && g.runner.ctx.timers) || new Map()).values()].find((t) => t.running);
      const o = g.runner.tracker.active.find((x) => x.def.type === 'escort'), t = o && [...g.npcs.values()].find((x) => x.escort === o.def.id);
      return { stage: g.runner.ctx && g.runner.ctx.stageId, fail: g.failInfo ? g.failInfo.failId || 'lost' : null, left: T ? Math.round(T.left * 10) / 10 : null, warned: !!document.querySelector('.g-timers .low'), has: !!t && !t.fetch, d: p ? Math.hypot(p.x - me.x, p.z - me.z) : null, a: p ? Math.atan2(p.x - me.x, p.z - me.z) - g.state.camYaw : 0, deep: q.depthUnder(), swim: q.swim, scene: !!g.cine }; };
    const swimOut = async (stage, push, how = 'begin') => {
      // (the second man is made in the stage before: entered by itself, second_bather has nobody in the river.  So: panic, and on from there, as a player comes to it)
      if (how === 'begin') await begin('ch01_teacher_in_the_river', stage, 'loc_hastina_steps'); else { for (let k = 0; k < 60 && (await G()).stage !== stage; k++) await frames(2); await talksOn(); } const c = { x: vp.width * 0.16, y: vp.height * 0.72 }; let i = await E(look), had = false; if (how === 'idle') { const m = i.d; for (const t0 = Date.now(); !i.fail && i.stage === stage && Date.now() - t0 < 600000 * SLOW;) { await sleep(1000); i = await E(look); } step(`hour river: he does nothing (the man ${Math.round(m)} m out): ` + (i.fail || i.stage)); }
      const r = { stage, how, thumb: push > 70 ? 'past the ring' : 'on the ring', out: Math.round(i.d), clock: i.left }, t0 = Date.now(); await T('touchStart', c.x, c.y);
      while (i.stage === stage && !i.fail && Date.now() - t0 < 300000 * SLOW) {
        if (i.has && !had) {
          had = true; r.reached_with = i.left; r.back = Math.round(i.d); await T('touchEnd'); const at = i.left; for (let k = 0; k < 60 && i.left > at - 1 && !i.fail; k++) { await frames(1); i = await E(look); }
          if (!pic++) await shot('river_swim', 'he has the man, in the deep water'); await T('touchStart', c.x, c.y);
        }
        if (i.d !== null) await T('touchMove', c.x - Math.sin(i.a) * push, c.y - Math.cos(i.a) * push); await frames(1); const n = await E(look);
        if (n.swim) wet++; if ((n.deep > 1.3 && !n.swim) || (n.deep > 1.15 && n.scene)) bad = n; if (n.warned && r.warned === undefined) r.warned = n.left; if (n.stage === stage && n.left !== null) r.left = n.left; i = n;
      }
      await T('touchEnd'); r.lost = i.fail; r.saved = !i.fail && i.stage !== stage; r.wall_s = Math.round((Date.now() - t0) / 1000);
      if (i.fail) {
        const again = '[data-action="retry"]'; await page.waitForSelector(again, { timeout: 60000 * SLOW }).catch(() => {}); await awake(page, again).catch(() => {}); await shot(`river_lost_${swims.length}`, 'the river took him'); const b = await P.centre(again); if (b) await tapAt(b);
        await page.waitForFunction(() => !window.__preview.game._game.failInfo, null, { timeout: 60000 * SLOW }).catch(() => {}); await frames(4); const q = await E(look); r.again = { stage: q.stage, clock: q.left, m_to_the_man: q.d && Math.round(q.d) };
      }
      swims.push(r); step('hour river: ' + JSON.stringify(r)); return r;
    };
    for (let k = 0; k < Number(process.env.HOUR_SWIMS || 1); k++) for (const push of [58, 80]) {
      const a = await swimOut('panic', push); if (!a.saved) continue; if (push > 70 && !k) await swimOut('second_bather', push, 'idle');          // (once he lets the second man go: Retry by the thumb, and again)
      const b = await swimOut('second_bather', push, 'on'); if (b.lost) await swimOut('second_bather', push, 'on'); }
    check('hour river: both men pulled to the steps by the thumb, swimming fast', swims.filter((r) => r.thumb === 'past the ring' && r.how !== 'idle').every((r) => r.saved) && swims.some((r) => r.stage === 'second_bather' && r.saved && r.out > 40) && wet > 0, swims); check('hour river: after Retry the second man is out in the river again', swims.filter((r) => r.again).every((r) => r.again.m_to_the_man > 40), swims.map((r) => r.again));
    check('hour river: he never stands on deep water, and no scene is held in it', !bad && wet > 0, bad || { pictures_swimming: wet }); return { s, flags, swims };
  });

  await does('away', async () => {          // no. 12
    check('hour away: in the middle of the mission', (await begin('ch01_raising_the_arena', 'measure')) === 'measure'); await E((l) => window.__preview.ui.profiles.setSetting('language', l), HOUR_LANG);          // (as in his settings; the page's own ?lang= is not kept)
    await P.stick(0, -1, 10);
    const now = () => E(() => { const g = window.__preview.game._game, p = g.f0ToKm(g.heroF0()); return { m: g.runner.ctx && g.runner.ctx.def.id, stage: g.runner.ctx && g.runner.ctx.stageId, goal: document.querySelector('#game-ui .g-objective')?.textContent.trim() || '', hour: Math.round(g.hub.clock.hour * 100) / 100, x: p.x, y: p.y, hero: g.hub.world.heroId, lang: g.hud.lang }; });
    const a = await now(); await shot('away_before', 'before the game is put away'); await E(() => window.__rathayugaSuspend());
    await page.goto(`http://127.0.0.1:${port}/?title=1&events=0`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { timeout: 400000 * SLOW }); await page.waitForSelector('[data-ui="title_continue"]', { timeout: 120000 * SLOW }); await shot('away_title', 'opened again: Continue', { still: true });
    await P.tapSel('[data-ui="title_continue"]'); await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 240000 * SLOW }); await sleep(1500); await frames(6); await talksOn(); const b = await now(); await shot('away_after', 'after Continue');
    const d = Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 1000); check('hour away: Continue brings back the same mission, stage, hero, language and hour', a.m === b.m && a.stage === b.stage && a.hero === b.hero && a.lang === b.lang && Math.abs(a.hour - b.hour) < 0.5, { a, b, d }); return { a, b, d };
  });

  for (const s of report.shots.filter((x) => /hour_/.test(x.file))) check(`hour: nothing cut, off the screen or over each other: ${path.basename(s.file)}`, !(s.audit.cut || []).length && !(s.audit.off || []).length && !(s.audit.overlap || []).length, { cut: s.audit.cut, off: s.audit.off, overlap: s.audit.overlap });
  check('hour: no page errors', P.errors.length === 0, P.errors.slice(0, 6)); await P.ctx.close();
}

try {
  if (PARTS.includes('hour')) await partHour();
  if (PARTS.includes('first')) await partFirst();
  if (PARTS.includes('small')) await partSmall();
  if (PARTS.includes('later')) await partLater();
} catch (e) {
  failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e);
} finally {
  report.passed = !failed; report.passes = passes; report.fails = report.checks.filter((c) => !c.ok).length; report.seconds = Math.round((Date.now() - T0) / 1000);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  await browser.close(); server.close();
}
console.log(`${failed ? 'REALPLAY: FAILED' : 'REALPLAY: ALL PASSED'} (${passes} passed, ${report.checks.filter((c) => !c.ok).length} failed, ${report.seconds} s)`);
process.exit(failed ? 1 : 0);
