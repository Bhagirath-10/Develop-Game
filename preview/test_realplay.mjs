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
// Env: REALPLAY_PARTS=first,small (default both).  Pictures: preview/out/realplay/*.png, report.json there.
//   node preview/test_realplay.mjs            (after: npm run build)
// Exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'realplay');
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
  const roots = [...document.querySelectorAll('#game-ui, #hero-ui, .ui-layer, #labels, #loading, .pf-who')];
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
  const out = { cut: [], off: [], overlap: [], keys: [], long: [], n: boxes.length };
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
  // two pieces of text over each other (not one inside the other; only the leaves with words)
  const leaves = boxes.filter((b) => b.t && !boxes.some((c) => c !== b && b.e.contains(c.e) && c.t));
  for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) {
    const a = leaves[i], b = leaves[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    // words of one line that wraps (a speaker's name and his words): not two texts over each other
    if (a.e.parentElement === b.e.parentElement && (getComputedStyle(a.e).display === 'inline' || getComputedStyle(b.e).display === 'inline')) continue;
    const A = a.vis, B = b.vis; if (A.width < 2 || A.height < 2 || B.width < 2 || B.height < 2) continue;
    const ix = Math.min(A.right, B.right) - Math.max(A.left, B.left), iy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
    if (ix <= 3 || iy <= 3) continue;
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
async function walkTo(P, getTarget, maxFrames = 40) {
  const { E, cdp, frames, vp } = P;
  const st = { x: vp.width * 0.16, y: vp.height * 0.72, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [st] });
  let d0 = null, d = null;
  for (let i = 0; i < maxFrames; i++) {
    const s = await E(getTarget);
    if (!s) break; d = s.d; if (d0 === null) d0 = d; if (d < 3) break;
    // the target's bearing against the camera's yaw: the stick's x, y
    const a = s.bearing - s.camYaw; const sx = -Math.sin(a), sy = -Math.cos(a);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...st, x: st.x + sx * 48, y: st.y + sy * 48 }] });
    await frames(2);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(1);
  return { d0, d };
}

// ================================================================= first: a new player, from the first launch
async function partFirst() {
  const vp = { width: 800, height: 360 };
  const P = await openPhone('first', vp, '?who=1&title=1');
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
  a = await shot('ch01_bows', 'Take the bows to the range: objective, radar route, the buttons');
  check('first: the play HUD on an 800 x 360 phone has no text over other text', a.overlap.length === 0 && a.cut.length === 0, { overlap: a.overlap, cut: a.cut });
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
    check(`${name}: the context button says Mount and gets on the lent horse`, o.riding && /Mount|Ride|Take/i.test(word || ''), { word, o: { riding: o.riding, step: o.step } });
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
  a = await shot('pause', 'the pause menu', { still: true });
  check(`${name}: the pause button opens the pause menu, all of it on the screen`, (await E(() => window.__preview.ui.mode())) === 'pause' && a.off.length === 0 && a.cut.length === 0, { off: a.off, cut: a.cut });
  for (const [id, note] of [['map', 'the map'], ['journey', 'the Journey'], ['settings', 'the settings'], ['journal', 'the journal'], ['controls', 'the controls page']]) {
    const ok = await tapSel(`[data-ui="${id}"]`, 10000) || await tapSel(`[data-ui="tab_${id}"]`, 5000);
    await sleep(1500);
    a = await shot('pause_' + id, note, { still: true });
    check(`${name}: ${note} opens and fits (nothing cut or off the screen)`, ok && a.cut.length === 0 && a.off.length === 0, { ok, cut: a.cut, off: a.off, overlap: a.overlap.slice(0, 4) });
    if (id === 'controls') check(`${name}: the controls page on a phone shows the touch buttons, no key letters`, a.keys.length === 0, a.keys);
    if (id === 'map') {
      const words = await E(() => [...document.querySelectorAll('.mp-tool.word')].map((b) => b.textContent.trim()));
      check(`${name}: the map's buttons say what they do (Names, Legend), not "Aa"`, words.length >= 1 && !words.includes('Aa') && words.every((x) => /\p{L}{3,}/u.test(x)), words);
      const narrow = vp.width <= 640;
      if (narrow) {
        const t = await tapSel('[data-ui="map_legend"]', 5000); await sleep(600);
        const leg = await E(() => { const e = document.querySelector('.mp-side'); const r = e && e.getBoundingClientRect(); return e && getComputedStyle(e).display !== 'none' ? { w: Math.round(r.width), h: Math.round(r.height), items: e.querySelectorAll('.mp-item').length } : null; });
        a = await shot('pause_map_legend', 'the small phone\'s map legend, shown by its button', { still: true });
        check(`${name}: on a 640 px phone the map's Legend button shows the legend over the map, all of it on the screen`, t && leg && leg.items >= 3 && a.off.length === 0 && a.cut.length === 0, { leg, off: a.off, cut: a.cut });
        await tapSel('[data-ui="map_legend"]', 5000); await sleep(400);
        check(`${name}: a second tap hides the legend`, await E(() => getComputedStyle(document.querySelector('.mp-side')).display === 'none'));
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
  while (Date.now() < sEnd && !(hs.mode === 'sprint' && hs.bala < 95)) { await frames(1); hs = await H(); }
  await P.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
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

try {
  if (PARTS.includes('first')) await partFirst();
  if (PARTS.includes('small')) await partSmall();
} catch (e) {
  failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e);
} finally {
  report.passed = !failed; report.passes = passes; report.fails = report.checks.filter((c) => !c.ok).length; report.seconds = Math.round((Date.now() - T0) / 1000);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  await browser.close(); server.close();
}
console.log(`${failed ? 'REALPLAY: FAILED' : 'REALPLAY: ALL PASSED'} (${passes} passed, ${report.checks.filter((c) => !c.ok).length} failed, ${report.seconds} s)`);
process.exit(failed ? 1 : 0);
