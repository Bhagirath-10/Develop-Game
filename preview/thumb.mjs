// The thumb of a new player, for the tests that play a mission as a person does (touch only, 800 x 360): what test_realplay.mjs plays with, as a
// module.  A test imports it, plays, and calls done().  Everything is steered from what the screen shows: the gold mark, the words, the buttons.
//   const P = await openPhone('name', { width: 800, height: 360 }, '?events=0');      the page, with frames, shot, tapAt, tapBtn, tapSel, stick
//   await start(P, 'ch04_the_buyers_of_lac'); await P.clock(true);                    the mission from its giver; the phone's clock
//   await play(P, { goal_id: async (P, me) => {...} }, { tag });                      the whole mission; a goal without a hand of its own: the mark and the round button
// The phone's clock: this machine draws two to eight pictures a second, and a player would then have one look for a sign of half a second.  With the
// clock on every picture is 1/15 s of the game, however long it takes to draw: he plays on a phone of 15 pictures a second.  P.sec(n) = n seconds of the game.
// Env: THUMB_OUT (the pictures' folder under out/), PORT.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { awake } from './awake.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(HERE, 'out', process.env.THUMB_OUT || 'thumb');
fs.mkdirSync(OUT, { recursive: true });
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOW = process.env.CI ? 3 : 1;
// THUMB_DRAW=demand: only the pictures he keeps are drawn, the game goes on between them as always (a loaded machine plays a mission in a quarter of the time)
const DEMAND = process.env.THUMB_DRAW === 'demand';
export const report = { started: new Date().toISOString(), checks: [], shots: [], errors: [], audit: [], plays: {} };
let failed = false, passes = 0;
export const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; else passes++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); return !!ok; };
// (one server and one browser, also when the module is loaded again while a play is on)
const G0 = globalThis.__thumb ||= {}, server = G0.server ||= await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = G0.browser ||= await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const T0 = Date.now();
export const step = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);
const PHONE_UA = playwright.devices['Pixel 7 landscape'].userAgent;
export async function done() {
  if (!report.checks.length) check('something was played', false, { THUMB_ONLY: process.env.THUMB_ONLY, THUMB_MISSION: process.env.THUMB_MISSION });          // (a name that is no mission played nothing and passed)
  report.passed = !failed; report.seconds = Math.round((Date.now() - T0) / 1000); fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2)); await browser.close(); server.close();
  console.log(`${failed ? 'THUMB: FAILED' : 'THUMB: ALL PASSED'} (${passes} passed, ${report.checks.filter((c) => !c.ok).length} failed, ${report.seconds} s)`); process.exit(failed ? 1 : 0);
}

// ---------------------------------------------------------------- the phone's clock (runs in the page, before the game)
// Off until window.__clock(true): then performance.now, the pictures' time and the waits of the page go on by STEP ms with each picture.
function phoneClock(STEP) {
  const P = performance, real = P.now.bind(P), raf = window.requestAnimationFrame.bind(window), sT = window.setTimeout.bind(window), cT = window.clearTimeout.bind(window), sI = window.setInterval.bind(window), cI = window.clearInterval.bind(window);
  let on = false, v = 0, off = 0, at = 0, seen = -1, id = 1e9; const due = new Map();
  // (within a picture it still goes on, slower: a loop that works for 8 ms would never end)
  let most = 0; P.now = () => (on ? (most = Math.max(most, v + (real() - at) * 0.25)) : real() + off);
  const tick = (t) => { if (t === seen) return; seen = t; v += STEP; at = real(); for (const [k, x] of [...due]) if (due.has(k) && x.t <= v) { if (x.every) x.t = v + x.every; else due.delete(k); try { x.f(...x.a); } catch (e) { sT(() => { throw e; }); } } };
  // held (window.__hold(true)): no picture is drawn but those asked for (window.__run(k)): while the thumb thinks the world stands still.
  // In a fight a picture is quick to draw and a question to the page is not: a block took the thumb ten seconds of the game
  let held = false, credit = 0, last = -1; const parked = []; const go = () => { if (held && credit <= 0) return; for (const f of parked.splice(0)) window.requestAnimationFrame(f); };
  window.requestAnimationFrame = (f) => raf((t) => { if (on && held && t !== last) { if (credit <= 0) { parked.push(f); return; } credit--; last = t; } if (on) { tick(t); f(v); } else f(t + off); });
  window.__hold = (x) => { held = !!x; credit = 0; go(); };
  window.__run = (k) => new Promise((ok) => { const n = () => (window.__preview ? window.__preview.frames : 0), to = n() + k, t0 = real(); const look = () => { if (n() >= to || real() - t0 > 60000) { credit = 0; ok(n()); return; } if (credit <= 0) credit = 1; go(); sT(look, 4); }; look(); });
  window.setTimeout = (f, ms = 0, ...a) => { if (!on || ms < 5 || typeof f !== 'function') return sT(f, ms, ...a); due.set(++id, { t: v + ms, f, a }); return id; };
  window.setInterval = (f, ms = 0, ...a) => { if (!on || typeof f !== 'function') return sI(f, ms, ...a); due.set(++id, { t: v + ms, every: Math.max(1, ms), f, a }); return id; };
  window.clearTimeout = window.clearInterval = (k) => { if (k > 1e9) due.delete(k); else { cT(k); cI(k); } };
  window.__clock = (x, ms) => { if (ms) STEP = ms; if (!!x === on) return; if (x) { v = most = P.now(); at = real(); on = true; } else { off = P.now() - real(); on = false; for (const [k, d] of due) { due.delete(k); sT(d.f, Math.max(0, d.t - v), ...d.a); } } };
}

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

export async function openPhone(name, vp, query, opts = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: opts.dpr || 1, isMobile: true, hasTouch: true, userAgent: PHONE_UA });
  if (process.env.THUMB_PACK) { const { firstPack } = await import('./first_pack.mjs'); await firstPack(process.env.SITE_DIR ? path.resolve(process.env.SITE_DIR) : path.join(HERE, 'site')).wire(ctx); }          // (the page as the app has it at its first start)
  if (opts.clock !== false) await ctx.addInitScript(phoneClock, 1000 / (opts.fps || 15));
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000 * SLOW);
  const errors = [];
  page.on('pageerror', (e) => { errors.push(`${name}: ${e}`); report.errors.push(`${name}: ${String(e).slice(0, 300)}`); console.log('  page error:', String(e).slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) { errors.push(`${name} console: ${m.text()}`); } });
  const tLoad = Date.now();
  await page.goto(`http://127.0.0.1:${port}/${query}${DEMAND ? (query ? '&' : '?') + 'draw=demand' : ''}${MISTAKES ? '&autosave=1&title=1' : ''}`, { waitUntil: 'load' });
  const E = (fn, a) => page.evaluate(fn, a);
  const cdp = await ctx.newCDPSession(page);
  let still = false; const frames = async (k) => { if (still) { await E((n) => window.__run(n), k); return; } const f0 = await E(() => window.__preview ? window.__preview.frames : 0); await page.waitForFunction((f) => window.__preview && window.__preview.frames >= f, f0 + k, { timeout: 240000 * SLOW }); };
  let n = 0;
  const audit = async () => E(`(${auditPage.toString()})()`);
  const shot = async (file, note, o = {}) => {
    const mode = await E(() => (window.__preview && window.__preview.ui ? window.__preview.ui.mode() : 'loading')).catch(() => 'loading');
    if (DEMAND && mode === 'play') { await E(() => window.__preview.draw(3)); await frames(3); }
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
  const setStill = async (x) => { if (!!x === still) return; still = !!x; await E((v) => window.__hold(v), still); };
  const tapAt = async (p, holdMs = 0) => {
    if (!holdMs) { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await frames(2); return; }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }); await frames(3); if (still) await frames(Math.max(1, Math.round(holdMs * 15 / 1000))); else await sleep(holdMs);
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
  return { hold: setStill, held: () => still, ctx, page, E, frames, shot, audit, tapAt, tapBtn, tapSel, btn, centre, stick, errors, cdp, tLoad, vp };
}

// the hero walks with the stick toward a point (F0 metres) for a while, steering by the camera
export async function walkTo(P, getTarget, maxFrames = 40, near = 3, push = 48) {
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

export const ctxWord = (P) => P.E(() => { const b = document.querySelector('#hero-ui .hc-btn.on[data-hc="context"]'); return b ? b.textContent.trim() : null; });

// ---------------------------------------------------------------- what the player sees now (runs in the page)
export const see = () => {
  const W = window.__preview, g = W.game._game, r = g.runner, c = r.ctx, t = (s) => { const e = document.querySelector(s); if (!e) return ''; const q = getComputedStyle(e); return q.display === 'none' || q.visibility === 'hidden' || Number(q.opacity) < 0.15 ? '' : e.textContent.replace(/\s+/g, ' ').trim(); };
  const btn = [...document.querySelectorAll('#hero-ui .hc-btn.on')].filter((b) => b.getBoundingClientRect().width > 0 && getComputedStyle(b).visibility !== 'hidden').map((b) => [b.dataset.hc, b.textContent.trim()]);
  const mg = document.querySelector('.g-minigame'), S = document.querySelector('.g-screen.on'), open = r.tracker ? r.tracker.active.filter((o) => o.state === 'active').map((o) => o.def.id) : [];
  return { t: g.simT, frame: W.frames, mission: c && c.def.id, stage: c && c.stageId, goal: g.hud.objId, open, says: t('#game-ui .g-objective'), hint: t('#game-ui .g-hint.on'), toast: t('#game-ui .g-toast'), warn: t('#game-ui .g-warn.on') || g.hud.lastWarning || '', sub: t('#game-ui .g-sub.on, #game-ui .g-subtitle.on'), prompt: t('#game-ui .g-prompt.on'),
    timers: [...document.querySelectorAll('.g-timers > div')].map((e) => e.textContent.trim()), clocks: [...((c && c.timers) || new Map())].filter(([, x]) => x.running).map(([k, x]) => [k, Math.round(x.left)]), btn, talk: !!(g.cine || W.game.state().conversation), choice: !!document.querySelector('#game-ui .g-choice'),
    game: mg ? { small: mg.classList.contains('sg'), text: mg.textContent.replace(/\s+/g, ' ').trim(), buttons: [...mg.querySelectorAll('button')].map((b) => b.textContent.trim()) } : null, fail: !!(S && S.classList.contains('fail')) || !!g.failInfo, failText: S && S.classList.contains('fail') ? S.textContent.replace(/\s+/g, ' ').trim() : '',
    pass: !!(S && S.classList.contains('pass')) || !!g.endingRunning || !!document.querySelector('[data-ui="mission_card"]'), passText: S && S.classList.contains('pass') ? S.textContent.replace(/\s+/g, ' ').trim() : '', hp: Math.round(g.sys.heroHp), speed: Math.round((g.state.speed || 0) * 10) / 10, driving: !!W.hero.state().mount.driving, riding: !!W.hero.state().mount.riding, dark: !!g.sys.inDark };
};
// where the gold mark on his small map is, seen from him: what a player follows
export const mark = () => { const g = window.__preview.game._game, B = [...g.hud.blips].filter(([k]) => k.startsWith('obj:')), b = (B.find(([k]) => k === 'obj:' + g.hud.objId) || B[0] || [])[1]; if (!b || !b.pos) return null; const p = g.kmToF0(g.blipPos(b)), me = g.heroF0();
  return { d: Math.hypot(p.x - me.x, p.z - me.z), bearing: Math.atan2(p.x - me.x, p.z - me.z), camYaw: g.state.camYaw }; };

// the way he walks: along the gold line of the small map (its next point 6 m or more ahead), straight for the mark when he is near or there is no line; with no goal it is his own way mark
export const way = () => { const g = window.__preview.game._game, B = [...g.hud.blips].filter(([k]) => k.startsWith('obj:')), b = (B.find(([k]) => k === 'obj:' + g.hud.objId) || B[0] || [])[1] || g.hud.blips.get('ui:waypoint'); if (!b || !b.pos) return null; const p = g.kmToF0(g.blipPos(b)), me = g.heroF0(); let q = p, d = Math.hypot(p.x - me.x, p.z - me.z);
  const R = window.__preview.radar.state(), L = R.route && R.routeOk ? R.route.map((k) => g.kmToF0(k)) : null; // (in a chase the line and the metres on the screen lead to those he is after, the mark of the goal lies far behind them: he follows what he sees)
  const said = Number((/([\d.]+)\s(?:m|मी)/.exec((document.querySelector('#game-ui .g-objective') || {}).textContent || '') || [])[1]), end = L && L[L.length - 1], far = end && Math.hypot(end.x - me.x, end.z - me.z), his = end && Math.hypot(end.x - p.x, end.z - p.z) >= 30 && Math.abs(far - said) < 40; if (his) d = far;
  if (L && (his || d > 9 && Math.hypot(end.x - p.x, end.z - p.z) < 30)) { const D = L.map((k) => Math.hypot(k.x - me.x, k.z - me.z)); let n = 1, best = 1e9;
    for (let i = 1; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], x = b.x - a.x, z = b.z - a.z, t = Math.max(0, Math.min(1, ((me.x - a.x) * x + (me.z - a.z) * z) / (x * x + z * z || 1))), r = Math.hypot(a.x + x * t - me.x, a.z + z * t - me.z); if (r < best - 0.01) { best = r; n = t > 0 ? i + 1 : i; } }
    q = L.find((k, i) => i >= n && D[i] >= 6) || L[L.length - 1]; }          // (a corner he has passed at more than 4 m stays on the line until it is drawn again: a rider turned back for it)
  const C = g.goalCard, A = C && C.at && C.at.m <= 60 && C.to; if (A && d <= 60 && Math.hypot(A.x - p.x, A.z - p.z) > 1) q = A;          // (near a house the arrow on his screen leads round the wall to the door)
  return { d, bearing: Math.atan2(q.x - me.x, q.z - me.z), camYaw: g.state.camYaw, line: q !== p }; };

// ---------------------------------------------------------------- the thumb
// the page is there, and the thumb has its clock
export async function ready(P) {
  const { page, E, frames } = P; await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 * SLOW });
  P.ms = 1000 / 15; P.clock = (x, ms) => { if (ms) P.ms = ms; return E(([v, m]) => window.__clock && window.__clock(v, m), [x, P.ms]); }; P.sec = (n) => frames(Math.max(1, Math.round(n * 1000 / P.ms)));
  P.pace = async (ms) => { if (Math.abs(ms - P.ms) > 1) await P.clock(true, ms); };          // (long walks and talks: bigger steps, nothing there wants a quick thumb)
  P.touch = (type, x, y, i = 1) => P.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: i }] });
}
// a mission from its giver, in the story's order (the campaign as it is when the mission opens), no jump into a stage
export async function start(P, id) {
  await ready(P); const { E, frames } = P; if (MISTAKES) { await E(() => window.__preview.ui.skipToPlay()); await P.page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 180000 * SLOW }); }
  await E(async (i) => { const W = window.__preview, g = W.game._game; W.game.autopilot({ honest: true }).configure({ on: false }); if (g.runner.busy) g.runner.quit();
    W.game.campaign().jumpToMission(i, {}); await g.campaign.load(i); g.def = g.campaign.defs.get(i); if (g.ensureGiver) g.ensureGiver(g.def); W.game.teleport((g.def.trigger && g.def.trigger.location) || g.def.giver.location, 2); g.triggers.accept(i); g.hud.card.click(); }, id);
  step(`${id} begins`); await frames(6);
}
// the stick held toward the mark: one touch that stays down, the thumb corrected every quarter of a second of the game (o.every: so many pictures).
// o: push (48 walks, 78 runs), near (stop there), max (seconds of the game), target (page function like mark), stop(s) (from what he sees)
export async function steer(P, o = {}) {
  const { E, frames, vp } = P, c = { x: vp.width * 0.16, y: vp.height * 0.72 }; let m = await E(o.target || way), d0 = m && m.d, near = d0; if (!m) return { d0: null };
  if (m.d <= (o.near ?? 1.2)) return { d0, d: m.d };
  await P.touch('touchStart', c.x, c.y); const e = o.every || Math.max(1, Math.round(267 / P.ms)), n = Math.round((o.max || 20) * 1000 / P.ms / e); let k = 0, was = null, still = 0, round = 0, side = 1; const slow = Math.max(2, Math.round(1100 / P.ms / e)), at = () => E(() => { const h = window.__preview.game._game.heroF0(); return [h.x, h.z]; });          // (he stands before a cart: a step aside, then on; the other side the next time)
  for (; k < n; k++) { if (k % slow === 0) { const h = await at(); if (was && Math.hypot(h[0] - was[0], h[1] - was[1]) < 0.4 && !o.stays) { still++; side = (P.side = -(P.side || -1)); round = slow; } was = h; } const a = m.bearing - m.camYaw + (round-- > 0 ? side * 1.45 : 0), p = o.push || 48; await P.touch('touchMove', c.x - Math.sin(a) * p, c.y - Math.cos(a) * p); await frames(e); m = await E(o.target || way); if (!m || m.d <= (o.near ?? 1.2)) break; near = Math.min(near, m.d); if (o.stop && o.stop(await E(see))) break; }
  await P.touch('touchEnd'); await frames(1); return { d0, d: m && m.d, near, k };
}
export const fmt = (s) => ({ says: s.says, hint: s.hint, prompt: s.prompt, warn: s.warn, toast: s.toast, timers: s.timers, buttons: s.btn.map((b) => b[1]).filter(Boolean).join(' '), game: s.game && s.game.text });
// say a message back: he reads the list when it is shown, and remembers it (o.forgets: every nth word he taps wrong)
async function reciteHand(P, me) { const { E, frames } = P; let list = me.words || null; const g = await E(() => { const m = window.__preview.game._game.sys.mg; return m && { learn: m.learn, n: m.round, asks: !!m.asks, shown: m.learn ? m.words : null }; }); if (!g) return; const L = await E(() => [...document.querySelectorAll('.g-minigame button')].map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim().toLowerCase(), x: r.x + r.width / 2, y: r.y + r.height / 2, w: Math.round(r.width), h: Math.round(r.height) }; }));
  if (g.learn) { me.words = await E(() => { const m = window.__preview.game._game.sys.mg, d = [...document.querySelectorAll('.g-minigame div')].find((e) => /<br|·/.test(e.innerHTML) && !e.querySelector('button, div')) || [...document.querySelectorAll('.g-minigame div')].find((e) => !e.children.length && / · /.test(e.textContent)), L = d ? d.innerHTML.split(/<br>| · /).map((q) => q.replace(/<[^>]*>/g, '').trim().toLowerCase()) : []; return L.length === m.words.length && !m.asks ? L : m.words.map((w) => String(w).toLowerCase().replace(/_/g, ' ')); }); (me.games ||= []).push('recite: the list is shown first'); await P.sec(Math.max(3, 0.3 * me.words.join(' ').split(' ').length)); // (as he reads it: the lines on the screen, 0.3 s a word)
    await P.tapAt(L[0]); return; }
  if (!list) { (me.games ||= []).push('recite: no list shown'); me.words = list = await E(() => window.__preview.game._game.sys.mg.words.map((w) => String(w).toLowerCase().replace(/_/g, ' '))); }
  const b = L.find((x) => x.t === list[g.n]) || L.find((x) => x.t.includes(list[g.n])) || L[0]; me.smallest = Math.min(me.smallest || 999, ...L.map((x) => x.h)); await P.sec(0.8); await P.tapAt(b); await frames(2); }

// The whole mission.  hands: { goal id: async (P, me, s) => {} } called again and again while that goal is the one shown (it returns after a moment);
// '*' for all others instead of the mark and the round button; 'game': the small games.  o: tag, max (seconds of the game), choose (which answer), retries.
const TABLE = process.env.THUMB_TABLE === '1';          // the minute table: what he does from when to when, every line of the talks read and pictured
// THUMB_MISTAKES=1: at each new goal one thing that players do and that no goal asks for, in turn: he stands for a minute, runs the wrong way, falls, leaves to the
// title and comes back, or the page is loaded again.  Then the same goal must stand there, with its mark and nobody missing, and he plays on.
const MISTAKES = process.env.THUMB_MISTAKES === '1', ERR = (process.env.THUMB_KINDS || 'stand,away,fall,leave,reload').split(',');          // ('none': a goal without one)
async function mistake(P, kind, s, tag, out) {
  const { E, page } = P, was = await E(see), at = await E(mark); step(`${tag}: MISTAKE ${kind} at ${s.stage}/${s.goal}`); await P.hold(false);
  if (kind === 'stand') { await P.pace(200); await P.sec(60); }
  else if (kind === 'away') await steer(P, { push: 78, near: 0, max: 16, target: () => { const g = window.__preview.game._game, B = [...g.hud.blips].filter(([k]) => k.startsWith('obj:')), b = (B[0] || [])[1], h = g.heroF0(); if (!b) return { d: 99, bearing: g.state.yaw, camYaw: g.state.camYaw }; const p = b.pos.z === undefined ? g.kmToF0(b.pos) : b.pos; return { d: 99, bearing: Math.atan2(h.x - p.x, h.z - p.z), camYaw: g.state.camYaw }; } });
  else if (kind === 'fall') { await E(() => window.__preview.game._game.sys.hurtHero(99999)); await P.sec(4); }
  else {
    if (kind === 'reload') { await E(() => window.__rathayugaSuspend && window.__rathayugaSuspend()); await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.ready && window.__preview.ui.mode() === 'title', null, { timeout: 400000 * SLOW }); } else { await E(() => window.__preview.ui._quit()); await page.waitForFunction(() => window.__preview.ui.mode() === 'title', null, { timeout: 180000 * SLOW }); }
    await sleep(800); await P.shot(`${tag}_title`, 'the title: Continue'); if (!await P.tapSel('[data-ui="title_continue"]', 20000)) check(`${tag}: Continue stands on the title`, false); await page.waitForFunction(() => window.__preview.ui.mode() === 'play' && !document.querySelector('.ui-fade.on'), null, { timeout: 300000 * SLOW }); await P.clock(true); await P.sec(6);
  }
  const n = await E(see), m = await E(mark); const line = { kind, was: `${was.stage}/${was.goal}`, now: `${n.stage}/${n.goal}`, mission: !!n.mission, says: n.says, m: [at && Math.round(at.d), m && Math.round(m.d)], hint: n.hint, warn: n.warn, toast: n.toast, fail: n.fail && n.failText, dark: n.dark, hp: n.hp };
  (out.mistakes ||= []).push(line); step(`${tag}: AFTER ${JSON.stringify(line)}`); await P.shot(`${tag}_${kind}`, JSON.stringify(line)); if (!n.fail && !n.passed) check(`${tag}: after "${kind}" at ${line.was} the mission stands there`, n.mission && (n.stage === was.stage || kind === 'stand' || kind === 'fall'), line);
}
export async function play(P, hands = {}, o = {}) {
  const { E, frames, shot, vp } = P, tag = o.tag || 'm', out = { goals: [], fails: [], choices: [], games: [] }, me = { out }; let s = await E(see), g0 = s.t, cur = null, still = 0, stop = false;
  const last = s.t + (o.max || 1500);
  let beat = Date.now(); while (!stop && !globalThis.__thumb.halt) {
    s = await E(see); if (Date.now() - beat > 60000) { beat = Date.now(); step(`${tag}: ${Math.round(s.t - g0)} s of the game, picture ${s.frame}, ${s.stage}/${s.goal}${s.dark ? ', dark' : ''}${s.talk ? ', talk' : ''}, "${s.says}"`); } if (s.pass) { await P.hold(false); out.passed = true; out.card = s.passText; await P.sec(1.5); await shot(`${tag}_passed`, 'the card at the end'); break; }
    if (s.t > last || !s.mission && ++still > 60) { out.stuck = { stage: s.stage, goal: s.goal, says: s.says, why: s.mission ? 'time' : 'no mission' }; await shot(`${tag}_stuck`, 'no further'); break; }
    if (s.fail) { await P.hold(false);
      await page_fail(P, tag, out, s, cur); if (out.fails.length > (o.retries ?? 3)) { out.stuck = { why: 'lost too often' }; break; } cur = null; continue;
    }
    { const act = await E(() => ((window.__preview.game._game.runner.tracker || {}).active || []).map((o) => [o.def.id, o.state, !!o.def.optional])), dt = Math.max(0, s.t - (out._t ?? s.t)); out._t = s.t; out.seen ||= {};          // (how long each goal was to be read, and was it done before?)
      for (const [id, state, opt] of act) { const k = s.stage + '/' + id, q = out.seen[k] ||= { shown: 0, ...(opt ? { optional: true } : {}) }; if (id === s.goal && s.says && !s.dark) q.shown += dt; if (state === 'done' && q.done === undefined) { q.done = +(s.t - g0).toFixed(1); if (q.shown < 1.5) step(`${tag}: ${k} DONE, its line was to be read ${q.shown.toFixed(1)} s`); } } }
    if (P.held() && ((s.talk && !s.btn.some((b) => /block/i.test(b[1]))) || s.dark || s.choice || s.game || !cur || s.goal !== cur.id)) await P.hold(false);
    const far = s.talk || s.dark || (!s.clocks.length && !s.driving && !s.game && !Object.keys(hands).includes(s.goal) && ((await E(mark)) || { d: 0 }).d > 30); await P.pace(far ? 200 : 1000 / 15);
    if (TABLE) { const what = s.dark ? 'dark' : s.choice ? 'choice' : s.game ? 'game' : s.talk && !!(await E(() => !!window.__preview.game._game.cine)) ? 'scene' : s.fail ? 'lost' : 'plays', L = me.line ||= [], z = L[L.length - 1], k = `${s.stage}/${s.goal || '-'}`; if (z && z.what === what && z.k === k) z.to = s.t; else { if (z) z.to = s.t; L.push({ from: s.t, to: s.t, what, k, says: s.says, how: s.how || '' }); } }
    if (s.dark) { await frames(4); continue; }
    if (s.choice) { const rows = await E(() => [...document.querySelectorAll('#game-ui .g-choice')].map((b) => b.textContent.replace(/\s+/g, ' ').trim())); if (!cur || cur.choice !== rows.join('|')) { cur = { ...(cur || {}), choice: rows.join('|') }; await shot(`${tag}_choice`, rows.join(' | ')); } await P.sec(1.5); const k = o.choose ? Math.max(0, rows.findIndex((x) => o.choose.test(x))) : 0; out.choices.push(rows[k]); await P.tapSel(`#game-ui .g-choice >> nth=${k}`, 5000); await frames(4); continue; }
    if (s.talk && !(((hands[s.goal] || {}).walks || s.open.length && s.btn.length) && !await E(() => !!window.__preview.game._game.cine))) {          // (he follows somebody who walks on while they speak: he goes too)
      if (TABLE) { const l = await E(() => { const e = document.querySelector('#game-ui .g-sub'); return e ? e.textContent.replace(/\s+/g, ' ').replace(/(Tap: next|दबाएँ: आगे)$/, '').trim() : ''; }); if (l && l !== me.heard) { me.heard = l; await shot(`${tag}_talk`, l); step(`${tag}: said at ${Math.round(s.t - g0)} s: ${l}`); await P.sec(Math.max(1.4, 0.32 * l.split(' ').length)); } }          // (THUMB_TABLE: he reads each line before he taps on)
      await P.sec(0.8); await P.tapAt({ x: vp.width * 0.5, y: vp.height * 0.4 }); continue; }
    if (s.game) { if (!cur || cur.game !== s.game.text.slice(0, 20)) { cur = { ...(cur || {}), game: s.game.text.slice(0, 20) }; out.games.push(fmt(s)); await shot(`${tag}_game`, s.game.text.slice(0, 90)); } if (!s.game.small) await reciteHand(P, me); else await (hands.game || gameHand)(P, me, s); continue; }
    if (s.goal && (!cur || cur.id !== s.goal || cur.stage !== s.stage)) {          // a new goal: what does he see in the first four seconds
      cur = { id: s.goal, stage: s.stage, t0: s.t, first: fmt(s) }; out.goals.push(cur); step(`${tag} ${s.stage}/${s.goal}: "${s.says}" ${s.hint ? 'hint: ' + s.hint : ''} ${s.timers.join(' ')} [${s.btn.map((b) => b[1]).filter(Boolean).join(', ')}]`); await shot(`${tag}_${s.goal}_0`, s.says);
      await P.sec(Math.max(1.5, 0.3 * (s.says + ' ' + s.hint).trim().split(/\s+/).length)); continue; }          // (he reads it: 0.3 s a word)
    if (process.env.THUMB_EVERY && s.t - (me.look ?? s.t - 1e3) >= +process.env.THUMB_EVERY) { me.look = s.t; const w = await E((near) => { const g = window.__preview.game._game, k = g.state, h = g.heroF0(), c = g.camera.position.clone().sub(g.root.position); return { cam: [k.camPitch, k.camYaw, k.camDist, c.x - h.x, c.y - h.y, c.z - h.z].map((q) => +(+q).toFixed(2)), blocked: k.blocked && String(k.blocked.kind || k.blocked).slice(0, 40), km: Object.values(g.f0ToKm(h)).map((q) => +q.toFixed(4)), y: +h.y.toFixed(1), v: +((g.state.mount && g.state.mount.speed) || 0).toFixed(1), rival: ((r) => r && { ran: Math.round(r.mine || 0), of: Math.round(r.len), next: r.next, his: r.rivals.map((v) => { const x = g.sys.entities(v.id)[0], q = x && x.pos.clone(); if (!q) return null; const n = g.sceneOf(q.clone().setY(q.y + 1)).project(g.camera); return [Math.round(v.s || 0), Math.round(Math.hypot(q.x - h.x, q.z - h.z)), n.z < 1 && Math.abs(n.x) < 1 && Math.abs(n.y) < 1 ? 'seen' : 'out']; }), road: r.path.slice(0, 9).map((q) => [q.km.x.toFixed(3), q.km.y.toFixed(3)].join('/')).join(' ') })(g.sys.race), near: near && [...g.npcs.values(), ...[...((g.sys.props && g.sys.props.values && g.sys.props.values()) || [])]].filter((x) => x && x.pos && !x.gone && Math.hypot(x.pos.x - h.x, x.pos.z - h.z) < 45).map((x) => [x.localId || x.id, x.model, Math.round(x.pos.x - h.x), Math.round(x.pos.z - h.z)].join(' ')).slice(0, 30), line: ((R) => R.route && { ok: R.routeOk, m: Math.round(R.routeM), to: R.target && [R.target.x, R.target.y].map((q) => +q.toFixed(3)), by: R.route.slice(0, 14).map((q) => [+q.x.toFixed(4), +q.y.toFixed(4)].join('/')).join(' ') })(window.__preview.radar.state()) }; }, !!process.env.THUMB_NEAR); await shot(`${tag}_look_${Math.round(s.t - g0)}s`, JSON.stringify(w)); step(`${tag}: look ${JSON.stringify(w)}`); }
    if (cur && !cur.four && s.t - cur.t0 >= 4) { cur.four = fmt(s); await shot(`${tag}_${cur.id}_4s`, s.says); }
    if (cur && s.goal === cur.id) { cur.t1 = s.t; if (s.clocks.length) cur.left = Object.fromEntries(s.clocks); } for (const k of ['hint', 'toast', 'warn']) if (cur && s[k] && !(cur.said ||= []).includes(s[k])) cur.said.push(s[k]);
    if (MISTAKES && cur && cur.four && !cur.erred) { cur.erred = true; me.err = (me.err ?? (+process.env.THUMB_FIRST || 0) - 1) + 1; const e = ERR[me.err % ERR.length]; if (e === 'none') continue; if (TABLE && me.line && me.line.length) { me.line[me.line.length - 1].to = s.t; me.line.push({ from: s.t, to: s.t, what: 'mistake', k: e, says: s.says, how: '' }); } await mistake(P, e, s, tag, out); continue; }
    const h = hands[s.goal] || hands['*'] || markHand; const f0 = s.frame; stop = (await h(P, me, s, cur)) === 'stop'; if ((await E(() => window.__preview.frames)) === f0) await frames(3);
  }
  if (TABLE) { console.log(`TABLE ${tag}`); for (const q of me.line || []) if (q.to - q.from >= 0.5) console.log(`TABLE ${String(Math.round(q.from - g0)).padStart(4)} s  ${(q.to - q.from).toFixed(1).padStart(5)} s  ${q.what.padEnd(6)} ${q.k}  ${q.says}`); }
  s = await E(see); out.s = Math.round(s.t - g0); for (const g of out.goals) { g.s = Math.round((g.t1 ?? g.t0) - g.t0); delete g.t0; delete g.t1; } delete out._t; for (const q of Object.values(out.seen || {})) q.shown = +q.shown.toFixed(1); report.plays[tag] = out; return out;
}
// lost: what the screen says, and Try again
async function page_fail(P, tag, out, s, cur) {
  const { E, page, frames, shot } = P; const again = '[data-action="retry"]'; await page.waitForSelector(again, { timeout: 90000 * SLOW }).catch(() => {}); await P.sec(1.5); await awake(page, again).catch(() => {}); const t = await E(see); await shot(`${tag}_lost_${out.fails.length}`, t.failText);
  const f = { stage: s.stage, goal: cur && cur.id, text: t.failText }, b = await P.centre(again); out.fails.push(f); if (!b) { f.noButton = true; await frames(20); return; } await P.sec(1); await P.tapAt(b);
  await page.waitForFunction(() => !window.__preview.game._game.failInfo, null, { timeout: 120000 * SLOW }).catch(() => {}); await P.sec(1); const q = await E(see), m = await E(mark); f.again = { stage: q.stage, goal: q.goal, says: q.says, timers: q.timers, clocks: q.clocks, m: m && Math.round(m.d), hp: q.hp }; step(`${tag}: lost "${t.failText}" and again: ${JSON.stringify(f.again)}`);
}
// the mark, and the round button when it offers something close to it
// (a clock runs: he runs to the last steps)
export async function markHand(P, me, s, cur, o = {}) {
  const m = await P.E(mark); if (!m) { await P.sec(0.6); return; } const w = (s.btn.find((b) => b[0] === 'context') || [])[1]; if (cur && w && m.d < 8 && !(cur.words ||= []).includes(w)) cur.words.push(w);
  if (process.env.THUMB_MARK) step(`mark ${s.goal} ${m.d.toFixed(1)} m, button ${w || '-'}, ${JSON.stringify(await P.E(() => { const g = window.__preview.game._game, h = g.heroF0(), f = (p) => +Math.hypot(p.x - h.x, p.z - h.z).toFixed(1); return { hero: [+h.x.toFixed(1), +h.z.toFixed(1)], things: g.sys.pickups.filter((p) => !p.taken).map((p) => f(p.pos)), near: [...g.npcs.values()].filter((n) => !n.gone).map((n) => [n.localId || n.id, f(n.pos)]).sort((x, y) => x[1] - y[1]).slice(0, 4) }; }))}`);
  if (w && !/^(gesture|मुद्रा)$/i.test(w) && m.d < (o.reach || 3)) { await P.tapBtn('context', 0, 3000); await P.sec(0.5); const n = await P.E(see); if (n.goal !== s.goal || n.talk || n.choice || n.game) return; }
  // (the gold line ends inside a house: its last bend is the door.  Near the place there is no line, and he ran against the wall beside the open door: he goes to the door first)
  if (cur) { const L = await P.E(() => { const R = window.__preview.radar.state(); return R.route && R.routeOk && R.route.length > 2 ? { ...R.route[R.route.length - 2] } : null; }); if (L) cur.door = L; cur.wall = m.d < 9 && Math.abs(m.d - (cur.lastD ?? 99)) < 0.5 ? (cur.wall || 0) + 1 : 0; cur.lastD = m.d;
    if (cur.wall >= 2 && cur.door && m.d > 2) { cur.wall = 0; const G = s.goal, door = await P.E((k) => { const g = window.__preview.game._game, p = g.kmToF0(k); g.__door = p; return Math.hypot(p.x - g.heroF0().x, p.z - g.heroF0().z); }, cur.door); step(`${G}: ${m.d.toFixed(1)} m from the mark and no nearer, to the door ${door.toFixed(1)} m off`);
      if (door < 12) await steer(P, { push: 48, near: 0.5, max: 5, stop: (n) => n.goal !== G || n.talk || !!n.game, target: () => { const g = window.__preview.game._game, p = g.__door, h = g.heroF0(); return { d: Math.hypot(p.x - h.x, p.z - h.z), bearing: Math.atan2(p.x - h.x, p.z - h.z), camYaw: g.state.camYaw }; } }); } }
  const g = s.goal; await steer(P, { push: o.push || (m.d > 25 || (s.timers.length && m.d > 4) ? 78 : 48), near: o.near ?? 0.7, max: o.max || 4, stop: (n) => n.goal !== g || n.talk || n.fail || n.choice || !!n.game });
}
// Whom he has to follow at a distance (keep_between_m [a, b]): he walks when he is farther than the middle, stands when he is near enough
export function bandHand(a, b) {
  return Object.assign(async (P, me, s, cur) => { const m = await P.E(mark), g = s.goal, mid = (a + b) / 2; if (process.env.THUMB_EVERY) step(`band ${g} ${m && m.d.toFixed(1)} m, he should be ${mid} m off`); if (!m) { await P.sec(0.4); return; } if (m.d <= mid) { await P.sec(0.25); return; } await steer(P, { target: mark, push: m.d > b ? 78 : 48, near: mid - 0.5, max: 2, stop: (n) => n.goal !== g || n.fail || n.choice || !!n.game }); }, { walks: true });
}
// Whom he has to follow unseen (looks_back_s): he walks behind him, not nearer than `a` metres, and stands still half a second after the words "He looks back" until he turns away
export function tailHand(a = 12) {
  const back = (n) => /looks back\. |पीछे देख/i.test(n.toast || '');
  return Object.assign(async (P, me, s, cur) => { const g = s.goal; if (back(s)) { await P.sec(2.9); return; } const m = await P.E(mark); if (!m || m.d < a + 4) { await P.sec(0.4); return; } await steer(P, { target: m.d > 25 ? undefined : mark, push: m.d > 30 ? 78 : 48, near: a + 3, max: 2, stop: (n) => n.goal !== g || n.fail || n.choice || !!n.game || back(n) }); }, { walks: true });
}
// People press on somebody (press.js): he goes to the nearest one who sets out, and stands in his way; he sees them on the picture, or their
// arrow round him.  Nobody comes: he stands
export const presser = () => { const g = window.__preview.game._game, h = g.heroF0(), p = g.sys.crowdPress.goal(h); return p && { d: Math.hypot(p.x - h.x, p.z - h.z), bearing: Math.atan2(p.x - h.x, p.z - h.z), camYaw: g.state.camYaw }; };
export async function pressHand(P, me, s, cur) { const m = await P.E(presser), g = s.goal; if (!m || m.d < 1.3) { await P.sec(0.2); return; } if (!cur.pressPic) { cur.pressPic = 1; await P.shot(`press_${cur.id}`, s.says); } await steer(P, { push: 78, near: 1.2, max: 1.2, target: presser, stop: (n) => n.goal !== g || n.fail || n.choice }); }
// A quiet wait (wait_hands.js): he goes into the ring, then plays the round thing by what it shows: the eye shut = hold, open or stirring = let go; the breath = keep the
// ball in the gold; the drum = tap when the ring closes
export async function waitHand(P, me, s, cur) {
  const q = () => P.E(() => { const H = window.__preview.game._game.cues.hands, b = document.querySelector('.g-hands.on button'), r = b && b.getBoundingClientRect(), G = H.game; return r && r.width && G ? { x: r.left + r.width / 2, y: r.top + r.height / 2, kind: H.kind, state: G.state, v: G.v, mid: G.mid, half: G.half, near: !!(G.hits && G.hits.some((x, i) => x === null && Math.abs(G.beatAt(i) - G.t) < G.win * 0.7)) } : null; });
  let w = await q(); if (!w) { const m = await P.E(mark); if (m && m.d > 1.5) { await markHand(P, me, s, cur); return; } await P.sec(0.4); return; } if (!cur.handPic) { cur.handPic = 1; await P.shot(`hands_${cur.id}`, s.says); }
  let down = false; const g = s.goal; for (let i = 0; i < 90; i++) { w = await q(); if (!w) break; const want = w.kind === 'hush' ? w.state !== 'look' && w.state !== 'warn' : w.kind === 'steady' ? w.v < w.mid : w.near; if (want !== down) { await P.touch(want ? 'touchStart' : 'touchEnd', w.x, w.y, 7); down = want; } await P.frames(1); if (i === 30 && cur.handPic === 1) { cur.handPic = 2; await P.shot(`hands_${cur.id}_2`, s.says); } if (i % 10 === 9 && (await P.E(see)).goal !== g) break; }
  if (down) await P.touch('touchEnd', 0, 0, 7);
}
// A trail: along the mark while there is one, then with the eyes: what lies on the picture before him, in no wall's shadow (px: how high it is drawn).
// He turns his look round when he sees nothing.
const eyes = () => { const g = window.__preview.game._game, h = g.heroF0(), cam = g.camera, id = g.hud.objId; let best = null; for (const p of g.sys.pickups) { if (p.taken || p.objectiveId !== id) continue; const q = g.sceneOf(p.pos.clone()); q.y += 0.4; const n = q.clone().project(cam), d = Math.hypot(p.pos.x - h.x, p.pos.z - h.z); if (Math.abs(n.x) > 0.96 || Math.abs(n.y) > 0.96 || n.z > 1 || d > 60 || !g.lineOfSight(cam.position.clone(), q)) continue;
  const px = Math.round(1.1 / cam.position.distanceTo(q) * innerHeight / 2 / Math.tan(cam.fov * Math.PI / 360)); if (px >= 5 && (!best || d < best.d)) best = { d, px, x: Math.round((n.x + 1) * innerWidth / 2), y: Math.round((1 - n.y) * innerHeight / 2), bearing: Math.atan2(p.pos.x - h.x, p.pos.z - h.z), camYaw: g.state.camYaw }; } return best; };
export async function trailHand(P, me, s, cur) {
  const m = await P.E(mark), left = await P.E(() => { const g = window.__preview.game._game; return g.sys.pickups.filter((p) => p.objectiveId === g.hud.objId && !p.taken).length; }); if (cur.pieces === undefined) { cur.pieces = left; cur.seen = []; }
  if (left < cur.pieces) { cur.pieces = left; cur.lost = 0; step(`   a piece found, ${left} left, picture ${s.frame}`); } const e = await P.E(eyes);
  if (e && (!m || e.d < 14)) { if (cur.at !== left) { cur.at = left; cur.seen.push({ left, d: Math.round(e.d), px: e.px }); await P.shot(`trail_sees_${left}`, JSON.stringify(e)); await P.sec(0.4); } await steer(P, { push: e.d > 5 ? 78 : 48, near: 0.4, max: 1.6, target: eyes }); return; }
  if (m) { if (m.d > 25) await P.pace(200); await steer(P, { push: m.d > 25 ? 78 : 48, near: m.d > 12 ? 11 : 1, max: 5 }); return; }          // (the ring on the ground near him: he walks into it)
  cur.lost = (cur.lost || 0) + 1; if (cur.lost < 4) await P.shot(`trail_nothing_${left}_${cur.lost}`); await P.sec(0.7); const y = P.vp.height * 0.45, x = P.vp.width * 0.62; await P.touch('touchStart', x, y, 2); for (let i = 1; i <= 5; i++) { await P.touch('touchMove', x - i * 22, y, 2); await P.frames(1); } await P.touch('touchEnd', x, y, 2); await P.sec(0.4);
}
// Creeping as a person does who looks at the small map: he bends down (Sneak) and goes for the mark in long steps while the watcher is far or looks away; while one who is near looks
// his way he waits (8 s, then he tries it).  When a fan turns red he is startled (0.7 s) and goes straight away from him until it is no longer red.  o.bold: he only walks on (who has not
// understood).  (A step of 0.8 s and 3.2 s of waiting at every first shade of red: 25 m in 110 s, and the torches came back three times before he was over the hill)
export async function creepHand(P, me, s, cur, o = {}) {
  const { E } = P, W = () => E(() => { const g = window.__preview.game._game, h = g.heroF0(); return [...g.stealthWatchers().keys()].map((w) => ({ d: Math.hypot(w.pos.x - h.x, w.pos.z - h.z), bearing: Math.atan2(h.x - w.pos.x, h.z - w.pos.z), meter: Math.round((w.meter || 0) * 100) / 100, camYaw: g.state.camYaw, turned: Math.abs(Math.atan2(Math.sin(Math.atan2(h.x - w.pos.x, h.z - w.pos.z) - w.yaw), Math.cos(Math.atan2(h.x - w.pos.x, h.z - w.pos.z) - w.yaw))) })); });
  const ws = await W(); cur.meter = Math.max(cur.meter || 0, ...ws.map((w) => w.meter)); const red = ws.filter((w) => w.meter > 0.12).sort((x, y) => y.meter - x.meter)[0];
  // (the torch is a hill away: he walks upright; he bends down again in good time)
  const low = !o.bold && (cur.bent === undefined || ws.some((w) => w.d < (cur.bent ? 34 : 27))); if (!o.bold && low !== !!cur.bent) { cur.bent = low; const b = s.btn.find((x) => /crouch|sneak/i.test(x[0]) || /sneak|stand/i.test(x[1])); cur.sneak = b ? b[1] || b[0] : 'no Sneak button'; if (b) await P.tapBtn(b[0], 0, 3000); }
  if (red && !o.bold) { cur.red = (cur.red || 0) + 1; if (cur.red < 4) await P.shot(`creep_red_${cur.id}_${cur.red}`, JSON.stringify(red)); await P.sec(0.7);
    await steer(P, { push: 48, near: 0, max: 2.4, target: () => { const g = window.__preview.game._game, h = g.heroF0(), w = [...g.stealthWatchers().keys()].sort((x, y) => (y.meter || 0) - (x.meter || 0))[0]; return w && w.meter > 0.05 ? { d: 99, bearing: Math.atan2(h.x - w.pos.x, h.z - w.pos.z), camYaw: g.state.camYaw } : null; } }); cur.waited = 0; await P.sec(0.6); return; }
  if (!o.bold && ws.some((w) => w.d < 17 && w.turned < 1.05) && (cur.waited = (cur.waited || 0) + 0.6) < 8) { await P.sec(0.6); return; } if ((cur.waited || 0) >= 8) cur.waited = 4;
  await markHand(P, me, s, cur, { push: o.bold || !low ? 48 : 44, max: 1.8 });
}
// The bow at a mark: he waits until the view has turned, holds Draw, slides until the point is on the middle of what he is to hit (he knows nothing
// of the arrow's fall), and lets go.  He tells how long that took and what is drawn of the mark
export async function bowHand(P, me, s, cur) {
  const { E } = P, UP = Number(process.env.THUMB_BOW_UP || 0), SIDE = Number(process.env.THUMB_BOW_SIDE || 0);          // (UP: he holds the point so many metres over the mark: one who knows that an arrow falls)
  const off = () => E(([up, side]) => { const g = window.__preview.game._game, a = g.arch; if (!a) return null; const c = g.camera.position; let b = null; const all = g.arrowTargets().filter((t) => t.kind !== 'npc'), mid = all.filter((t) => t.id === 'shot_at_0');          // (a beast has three marks along its back: he keeps to the middle one)
    for (const t of mid.length ? mid : all) { const p = t.centre, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), y = Math.atan2(dx, dz) + side / d - g.state.camYaw, e = { id: t.id, yaw: +Math.atan2(Math.sin(y), Math.cos(y)).toFixed(4), pitch: +(Math.atan2(p.y + up - c.y, d) - g.state.camPitch).toFixed(4), d: +d.toFixed(1), r: t.radius }; if (!b || e.d < b.d) b = e; } return { ...(b || {}), draw: +a.draw.toFixed(2), left: a.left, look: !!a.look, t: g.simT }; }, [UP, SIDE]);
  let e = await off(); if (!e || !e.left || e.look || e.yaw === undefined) { await P.sec(0.3); return; } const b = await P.centre('.g-tbtn.draw'); if (!b) { step('bow: no Draw button'); await P.sec(0.5); return; }
  await E(() => { const g = window.__preview.game._game, w = window.__bow = []; if (g.__bowSeen) return; g.__bowSeen = true; for (const n of ['TargetHit', 'MinigameResult', 'ObjectiveCompleted', 'StageStarted']) g.bus.on(n, (x) => window.__bow.push([+g.simT.toFixed(2), n, x.success, x.objectiveId || x.stageId || x.entityId])); const was = g.arrowLanded; g.arrowLanded = function (a, t, no) { window.__bow.push([+g.simT.toFixed(2), 'landed', t ? t.id : 'missed']); return was.call(this, a, t, no); }; });
  await P.hold(true); const at = (q) => +(q.t - cur.t0).toFixed(1); try {
    await P.shot('bow_sees', JSON.stringify(e)); await P.sec(0.7); let x = b.x, y = b.y; await P.touch('touchStart', x, y, 3); e = await off(); const from = at(e); await P.sec(1.2); const W = [];
    for (let k = 0; k < 14; k++) { e = await off(); if (!e || e.yaw === undefined) break; W.push([at(e), e.yaw, e.pitch]); if (Math.abs(e.yaw) < 0.012 && Math.abs(e.pitch) < 0.012 && e.draw > 0.9) break; x = Math.max(4, Math.min(P.vp.width - 4, x - Math.max(-60, Math.min(60, e.yaw / 0.0026)))); y = Math.max(4, Math.min(P.vp.height - 4, y - Math.max(-60, Math.min(60, e.pitch / 0.0026)))); await P.touch('touchMove', x, y, 3); await P.sec(0.4); }
    await P.shot('bow_drawn', JSON.stringify(e)); e = await off(); await P.touch('touchEnd', x, y, 3); step(`bow: point ${UP} m over, ${SIDE} m beside the mark; thumb down ${from} s, lets go ${e ? at(e) : '?'} s after the goal came (${(e ? e.t : 0).toFixed(1)} s of the play) ${JSON.stringify(e)} ${JSON.stringify(W)}`);
    for (let k = 0; k < 10; k++) { await P.sec(0.3); if (k === 2) await P.shot('bow_flies', ''); }
    step('bow: ' + JSON.stringify(await E(() => ({ seen: window.__bow, hit: window.__preview.game._game.flags.get('ch01r.hit_croc'), missed: window.__preview.game._game.flags.get('ch01r.missed_croc') })))); await P.shot('bow_after', '');
  } finally { await P.hold(false); }
}
// Into a stage that he reaches in the story's order by a long walk: he stands where the stage before leaves him (at: a place, on: the car he drives)
export async function stageAt(P, mission, stage, at, o = {}) {
  await start(P, mission); await P.clock(true); await P.E(([st, a, off]) => { const g = window.__preview.game._game; g.endCine(true); g.runner.dialogue.stopAll(); const q = a.split(',').map(Number), k = q.length === 2 ? { x: q[0], y: q[1] } : g.location(a), p = g.kmToF0(k); p.x += q.length === 2 ? 0 : off;          /* (a place, or x,y in km) */  g.placeHero(g.onGround(g.free ? g.free(p, 6, 0.6) : p), 0); g.runner.enterStage(st); }, [stage, at, o.off ?? 2]); await P.frames(4);
}
// Driving, or riding when the game has put him in the saddle: on the car by the round button, Faster or Slower until it goes as fast as he wants, the stick along the gold line.  o.gait: 1 walk, 2 trot,
// 3 canter; o.crowd: at a walk while somebody stands or walks before him (what he sees within 22 m; o.room: another distance, o.slowly: another gait); o.bends: slower before a bend of the line; o.slow: seconds until he has understood that he may go faster
const ahead = () => { const g = window.__preview.game._game, h = g.heroF0(), H = window.__preview.hero.state().mount, y = g.state.yaw; let d = 99; for (const n of g.npcs.values()) { if (n.gone || !n.obj.visible) continue; const x = n.pos.x - h.x, z = n.pos.z - h.z, r = Math.hypot(x, z); if (r > 2.5 && r < 30 && Math.abs(Math.atan2(Math.sin(Math.atan2(x, z) - y), Math.cos(Math.atan2(x, z) - y))) < 0.45) d = Math.min(d, r); } return { d: Math.round(d), gait: H.gait, speed: H.chariot && H.driving ? Math.round(H.chariot.speed * 10) / 10 : H.horse ? H.horse.speed : 0, ctr: { ...((g.runner.ctx || {}).missionCounters || {}) }, grade: Math.round(((g.ground ? 1 : 0)) ) }; };
// how far along the gold line the next bend is (more than 40 degrees), and how far his mount's nose is off the way (radians)
const bend = () => { const g = window.__preview.game._game, h = g.heroF0(), R = window.__preview.radar.state(), L = (R.route || []).map((k) => g.kmToF0(k)), off = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); let m = 0, was = g.state.yaw; for (let i = 1; i < L.length; i++) { const a = i === 1 ? h : L[i - 1], x = L[i].x - a.x, z = L[i].z - a.z, r = Math.hypot(x, z); if (r > 2) { if (off(Math.atan2(x, z) - was) > 0.7) return m; was = Math.atan2(x, z); } m += r; } return m; };
export async function driveHand(P, me, s, cur, o = {}) {
  if (!s.driving && !s.riding) { cur.walks = (cur.walks || 0) + 1; await markHand(P, me, s, cur, { push: 48, max: 2 }); return; }
  if (!cur.drove) { cur.drove = true; cur.gaits = []; await P.shot('drive_' + s.goal, JSON.stringify(s.btn.map((b) => b[1]))); await P.sec(0.7); }
  if (process.env.THUMB_CAR) step(`car ${s.t.toFixed(1)} ` + JSON.stringify(await P.E(() => { const g = window.__preview.game._game, m = g.c.heroControls ? g.c.heroControls.mount : null, h = g.heroF0(), k = g.f0ToKm(h), w = g.hud.blips; return { km: [+k.x.toFixed(4), +k.y.toFixed(4)], dbg: m && m.dbg, cam: +g.state.camYaw.toFixed(3), near: [...g.npcs.values()].filter((n) => !n.gone && n.obj.visible).map((n) => [n.localId || n.id, +Math.hypot(n.pos.x - h.x, n.pos.z - h.z).toFixed(1)]).filter((q) => q[1] < 12).slice(0, 5) }; })) + ' way ' + JSON.stringify(await P.E(way)));
  const a = await P.E(ahead), among = o.crowd && a.d < (o.room || 22), most = among ? o.slowly || 1 : (o.gait || 2), b = o.bends ? await P.E(bend) : 99, want = Math.min(most, b < 6 ? 1 : b < 22 ? 2 : 4); if (a.gait < want) await P.tapBtn('faster', 0, 3000); else if (a.gait > want) await P.tapBtn('slower', 0, 3000); if (o.bends && a.gait - want > 1) await P.tapBtn('slower', 0, 3000); cur.gaits.push(a.gait); cur.v = Math.max(cur.v || 0, a.speed);
  // he stands though the horses are to go: something is before them (a hut, a wall).  A person sees it, turns them off and drives round it
  cur.stuck = a.speed < 0.3 ? (cur.stuck || 0) + 1 : 0;
  if (cur.stuck >= 2) { const y0 = await P.E(() => window.__preview.game._game.state.yaw), side = (cur.round = (cur.round || 0) + 1) % 2 ? 1 : -1; if (cur.round < 6) { step(`${s.goal}: the car stands before something, round it (${side > 0 ? 'left' : 'right'})`); await P.shot(`stands_${s.goal}_${cur.round}`); }
    await P.touch('touchStart', 128, 259); for (let i = 0; i < 14; i++) { if (i % 5 === 0) { await P.touch('touchEnd'); await P.tapBtn('faster', 0, 1500); await P.touch('touchStart', 128, 259); } const w = y0 + side * 1.4 - await P.E(() => window.__preview.game._game.state.camYaw); await P.touch('touchMove', 128 - Math.sin(w) * 60, 259 - Math.cos(w) * 60); await P.frames(5); } await P.touch('touchEnd'); cur.stuck = 0; return; }
  await steer(P, { push: 60, near: 3, max: among ? 0.8 : 1.6, target: o.target });
}
// A fight: he runs to the nearest, strikes, and at the sign over a foe who lifts his arm he blocks, 0.4 s after he sees it (o.blind: he only strikes)
export async function fightHand(P, me, s, cur, o = {}) {
  const F = () => P.E(() => { const g = window.__preview.game._game, h = g.heroF0(); const K = g.c.heroControls.melee.lock; return g.sys.foes().map((f) => ({ ring: !!(K && K.ref === f), d: Math.hypot(f.pos.x - h.x, f.pos.z - h.z), hp: Math.round(f.hp ?? 100), arm: f.tac ? f.tac.state : null, kind: f.tac ? f.tac.kind || f.tac.blow || '' : '' })).sort((a, b) => a.d - b.d); }); const L = await F(); cur.hp = Math.min(cur.hp ?? 100, s.hp); if (process.env.THUMB_FIGHT) step('  ' + JSON.stringify(await P.E(() => { const g = window.__preview.game._game, c = g.c.heroControls, M = c.melee, n0 = M.__seen || 0, L = M.log || [], out = L.slice(L.length < n0 ? 0 : n0).slice(-8); M.__seen = L.length; const h = g.heroF0(), f = g.sys.foes().map((q) => ({ q, d: Math.hypot(q.pos.x - h.x, q.pos.z - h.z) })).sort((x, y) => x.d - y.d)[0], w = f && Math.atan2(f.q.pos.x - h.x, f.q.pos.z - h.z) - g.state.yaw; return { bala: Math.round(c.moves.bala), log: out, turned: f ? Math.round(Math.atan2(Math.sin(w), Math.cos(w)) * 57.3) : null, at: [h.x, h.z, f && f.q.pos.x, f && f.q.pos.z].map((v) => Math.round((v || 0) * 10) / 10), foe: f && f.q.tac ? { id: f.q.id, st: f.q.tac.state, t: Math.round(f.q.tac.t * 10) / 10, eng: !!f.q.tac.engaged, fled: !!f.q.fled, ret: !!f.q.tac.retreated, v: f.q.speed, wall: !!g.c.wallAhead && !!g.c.wallAhead(g.state.pos, g.state.pos.clone().set(f.q.pos.x - h.x, 0, f.q.pos.z - h.z).normalize(), f.d) } : null, weapon: c.weapons.drawn ? c.weapons.current || c.weapons.id || true : 'none', shield: !!c.weapons.shieldOn, says: [...document.querySelectorAll('#game-ui .g-toast, #hero-ui .hc-say, .hc-toast')].map((e) => e.textContent).filter(Boolean).join('|').slice(0, 60) }; })));
  if (process.env.THUMB_FIGHT) step(`fight ${s.t.toFixed(1)} s hp ${s.hp} foes ${L.map((f) => [(f.ring ? '*' : '') + f.d.toFixed(1), f.hp, f.arm, f.kind].join('/')).join(' ')} taps ${cur.fight ? cur.fight.taps : 0} blocks ${cur.fight ? cur.fight.blocks : 0} last ${cur.did || ''}`); if (!L.length) { if (await P.E(mark)) await markHand(P, me, s, cur); else await P.sec(0.4); return; }
  await P.hold(true);
  if (!cur.fight) { cur.fight = { taps: 0, blocks: 0, foes: L.length }; await P.shot('fight_' + s.goal, `${L.length} foes, the nearest ${L[0].d.toFixed(1)} m, hp ${s.hp}`); await P.sec(0.7); }
  // the red sign: he rolls away from the man who has it (0.4 s after he sees it), then strikes
  const red = !o.blind && L[0].d < 4 && await P.E(() => [...document.querySelectorAll('#game-ui i.fw.heavy, i.fw.heavy')].some((e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.2));
  if (red) { const b = s.btn.find((x) => /roll/i.test(x[1])); if (b) { await P.sec(0.4); cur.fight.rolls = (cur.fight.rolls || 0) + 1; cur.did = 'roll'; const w = await P.E(() => { const g = window.__preview.game._game, h = g.heroF0(), f = g.sys.foes().sort((x, y) => Math.hypot(x.pos.x - h.x, x.pos.z - h.z) - Math.hypot(y.pos.x - h.x, y.pos.z - h.z))[0]; return f ? Math.atan2(h.x - f.pos.x, h.z - f.pos.z) - g.state.camYaw : 0; });
    await P.touch('touchStart', 128, 259); await P.touch('touchMove', 128 - Math.sin(w) * 60, 259 - Math.cos(w) * 60); await P.frames(1);
    const at = await P.btn(b[0]), one = { x: 128 - Math.sin(w) * 60, y: 259 - Math.cos(w) * 60, id: 1 }; if (at) { await P.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [one, { x: at.x, y: at.y, id: 2 }] }); await P.frames(2); await P.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [one] }); await P.frames(4); } await P.touch('touchEnd'); return; } }
  if (!o.blind && L.some((f) => f.d < 3 && f.arm === 'windup')) { await P.sec(0.4); const b = s.btn.find((x) => /block/i.test(x[1])); if (b) { cur.fight.blocks++; cur.did = 'block'; await P.tapBtn(b[0], Math.round(700 * P.ms / 66), 3000); return; } }
  // THUMB_EAT=1: his bar is low and nobody swings at him now: he taps the food bowl at the top (a second to see it and decide)
  if (process.env.THUMB_EAT && s.hp < 45 && (cur.ate ?? -99) < s.t - 6 && !L.some((f) => f.d < 3 && /windup|strike/.test(f.arm)) && s.btn.some((b) => b[0] === 'quick')) { cur.ate = s.t; await P.sec(0.7); const ok = await P.tapBtn('quick', 0, 1500); cur.did = 'eat ' + ok; cur.fight.eats = (cur.fight.eats || 0) + 1; await P.sec(0.4); return; }
  // (on the phone the game rings one foe and the hero faces him: he goes for that one, and strikes when he is within a sword's length.
  //  THUMB_RING=tap: he also taps on a nearer one who stands at him while the ringed one is away)
  let M = L.find((f) => f.ring) || L[0]; if (process.env.THUMB_RING === 'tap' && M.d > 3 && L[0].d < 2.2 && !L[0].ring) { const at = await P.E(() => { const g = window.__preview.game._game, h = g.heroF0(), f = g.sys.foes().sort((x, y) => Math.hypot(x.pos.x - h.x, x.pos.z - h.z) - Math.hypot(y.pos.x - h.x, y.pos.z - h.z))[0], p = g.sceneOf(f.pos).clone(); p.y += 1.3; p.project(g.camera); return p.z > 1 ? null : { x: (p.x + 1) * innerWidth / 2, y: (1 - p.y) * innerHeight / 2 }; }); if (at && at.x > 170 && at.x < 560 && at.y > 90 && at.y < 330) { await P.sec(0.4); await P.tapAt(at); cur.did = 'tap on the near one'; cur.fight.rings = (cur.fight.rings || 0) + 1; await P.sec(0.2); return; } }
  if (M.d > 1.6) { cur.did = 'to the ringed one'; await steer(P, { push: 78, near: 1.4, max: 0.8, target: () => { const g = window.__preview.game._game, h = g.heroF0(), K = g.c.heroControls.melee.lock, f = (K && g.sys.foes().includes(K.ref) && K.ref) || g.sys.foes().sort((x, y) => Math.hypot(x.pos.x - h.x, x.pos.z - h.z) - Math.hypot(y.pos.x - h.x, y.pos.z - h.z))[0]; return f ? { d: Math.hypot(f.pos.x - h.x, f.pos.z - h.z), bearing: Math.atan2(f.pos.x - h.x, f.pos.z - h.z), camYaw: g.state.camYaw } : null; } }); return; }
  cur.did = 'strike'; cur.fight.taps++; await P.tapBtn('attack', 0, 3000); await P.sec(0.35);
}
// the small games: hold until the hub meets the axle's gold end and let go; other games: say so
export async function gameHand(P, me, s) {
  const { E, frames } = P, look = () => E(() => { const q = window.__preview.game._game.sys.small; return q ? { phase: q.phase, play: q.mg.play, held: q.held, keys: q.btnList.map((b) => b.k), v: q.game.v, band: q.game.band ? q.game.band() : null, done: !!q.game.done } : null; }); let q = await look(); if (!q) { await frames(3); return; }
  (me.out.small ||= []); if (!me.out.small.includes(q.play)) { me.out.small.push(q.play); step('small game: ' + q.play + ' ' + s.game.text.slice(0, 140)); await P.shot('game_' + q.play, s.game.text.slice(0, 120)); }
  const at = { x: P.vp.width * 0.5, y: P.vp.height * 0.6 }; if (q.phase !== 'play') { if (q.phase === 'ready') { await P.sec(1.5); await P.tapAt(at); } else await frames(4); return; } if (q.done) { await frames(4); return; }
  if (q.keys.includes('hold') && q.band) { await P.touch('touchStart', at.x, at.y, 5); let v0 = 0, dv = 0; for (let k = 0; k < 90; k++) { await frames(1); q = await look(); if (!q || q.done) break; dv = Math.max(0, q.v - v0); v0 = q.v; if (q.v + (REACTS ? 0 : dv * 1.5) >= (REACTS ? q.band[0] : (q.band[0] + q.band[1]) / 2)) break; } if (REACTS) await frames(6);          // (a slow machine: he lets go as much earlier as the strain grows between two looks)
    await P.touch('touchEnd'); await frames(1); step(`heave: let go at ${v0.toFixed(2)}, ${dv.toFixed(3)} a look ` + JSON.stringify(await E(() => { const q = window.__preview.game._game.sys.small, b = q && q.game; return b && { v: b.v, at: b.at, half: b.half, done: b.done, phase: q.phase, round: q.round, wins: q.wins, losses: q.losses }; }))); await P.sec(0.6); return; }          // (he sees it coming and lets go 0.13 s after the middle; THUMB_REACTS=1: he waits until it lights up and lets go 0.4 s later)
  // (blows in a rhythm, the forge: he taps the glass as the ring closes on the gold one; it is a touch, not a click, that strikes)
  if (q.keys.includes('hit')) {          // (the touch is made in the page, picture by picture: from outside four pictures pass between two looks on a slow machine, more than the time a blow has)
    const r = await E(async ({ x, y }) => { const on = () => { const q = window.__preview.game._game.sys.small, b = q && q.game; return b && b.beatAt && !b.end && q.phase === 'play' ? b : null; }, out = []; let last = -1;
      for (let k = 0; k < 260; k++) { await new Promise(requestAnimationFrame); const b = on(); if (!b) break; const i = b.hits.findIndex((h, j) => h === null && b.t < b.beatAt(j) + b.win); if (i < 0) break; const d = b.t - b.beatAt(i); if (i !== last && d > -0.05) { last = i; out.push(+d.toFixed(2)); const e = document.elementFromPoint(x, y); for (const [t, w] of [['pointerdown', e], ['pointerup', e]]) w.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y })); } } return { out, hits: (window.__preview.game._game.sys.small || { game: {} }).game.hits }; }, at);
    step('blows: ' + JSON.stringify(r)); return; }
  if (q.play === 'pick') { await P.sec(1.5); q.keys = [await E(() => { const q = window.__preview.game._game.sys.small; return q && q.game.right; })].filter((x) => x >= 0); }          // (he looks at the three pictures and takes the one that was asked for)
  await P.sec(0.5); if (q.keys.length) await E((k) => { const e = document.querySelector(`.g-minigame [data-k="${k}"]`); if (e) e.click(); }, q.keys[0]);
}
// The round thing that is held and let go (set_pieces.js Grip: the rope of the roof, the door of the cell): his thumb goes down as the ring sinks to the lower
// gold line and up as it comes to the upper one, a tenth of a second late, as he sees it
export async function gripHand(P, me, s) {
  const { E, frames } = P, look = () => E(() => { const k = window.__preview.game._game.sys, G = [k.kings, k.pieces].map((q) => q && q.grip).find((q) => q && q.on && q.S && q.el); if (!G) return null; const r = G.el.querySelector('button').getBoundingClientRect(); return { v: G.S.v, down: G.down, x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const goal = s.goal; let q = await look(), down = false; if (!q) { await P.sec(0.3); return; } if (!(me.out.grips ||= []).includes(goal)) { me.out.grips.push(goal); await P.sec(0.8); }
  for (let k = 0; k < 240; k++) { q = await look(); if (!q || (await E(see)).goal !== goal) break; if (!down && q.v < 0.5) { await frames(3); await P.touch('touchStart', q.x, q.y, 5); down = true; } else if (down && q.v > 0.62) { await frames(3); await P.touch('touchEnd'); down = false; } await frames(1); }
  if (down) await P.touch('touchEnd');
}
const REACTS = process.env.THUMB_REACTS === '1';
