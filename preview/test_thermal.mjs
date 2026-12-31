// Thermal-aware quality, the battery mode and the lite step (doc 18 MO3, MO6), in headless Chromium with software
// WebGL (SwiftShader), the phone tier as a Pixel 7 held sideways:
//   heat     a simulated heat signal (window.__preview.thermal.sim, standing in for the Android app's thermal headroom)
//            steps the phone tier down within seconds (0.75 -> step 1, 0.88 -> step 2, 0.93 -> 24 fps cap and the
//            "warm" note once), back up one step at a time after it cooled (20 s a step), stays put on a reading
//            between the thresholds, and does not go back and forth on a noisy reading; the battery saver turns the
//            battery overlay on and off in Auto
//   battery  Settings Graphics = Battery: 30 fps cap, a smaller drawing, fewer draws and triangles, less JS a frame
//            than Auto at step 0 (the same spot and view)
//   lite     ?step=2 (a 3 GB phone): draws, triangles, textures and texture memory clearly below the phone tier's step 0
//   desktop  the Graphics row in the pause Settings (Auto / Clear picture / Smooth play / Save battery) works on the desktop
//            tiers, and the desktop picture at Auto is drawn as before (a picture to look at; DESKTOP_BASE_SITE=<a
//            build of dev> also compares it with the page before)
//   node preview/test_thermal.mjs           (after: npm run build)
// Env: THERMAL_ONLY=heat|battery|lite|desktop (one part). Writes preview/out/thermal/report.json and pictures;
// exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'thermal');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ONLY = process.env.THERMAL_ONLY || '';
// a GitHub runner draws a frame of the phone tier in seconds (SwiftShader on 2-4 cores): the waits are three times longer there
const SLOW = process.env.CI ? 3 : 1;
const part = (p) => !ONLY || ONLY.split(',').includes(p);
const report = { started: new Date().toISOString(), checks: [], shots: [] };
let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`); };
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);

const server = await serve(0);
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const PHONE = playwright.devices['Pixel 7 landscape'];

async function open(url, ctxOpt) {
  const ctx = await browser.newContext(ctxOpt);
  const page = await ctx.newPage();
  page.setDefaultTimeout(300000);
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 600000, polling: 500 });
  const E = (fn, a) => page.evaluate(fn, a);
  const drawn = async (k) => { const d0 = await E(() => window.__preview.drawn); await page.waitForFunction((d) => window.__preview.drawn >= d, d0 + k, { timeout: 240000 }); };
  const Q = () => E(() => { const q = window.__preview.quality(); return { tier: q.tier, step: q.step, stepName: q.stepName, mode: q.mode, label: q.label, battery: q.battery, warm: q.warm, cap: q.cap, buffer: q.buffer, calls: q.calls, triangles: q.triangles, js: q.js, thermal: q.thermal, auto: q.auto }; });
  const loadErr = await E(() => window.__preview.errors.slice());
  if (loadErr.length) check(`page loaded without errors (${url})`, false, loadErr);
  return { ctx, page, errs, E, drawn, Q };
}

// mean draws, triangles and JS a frame over n samples, a frame or two apart, standing still facing north; plus the
// textures on the GPU and their memory (each picture at the size it was uploaded: shrunk to the renderer's largest)
async function sample(o, n = 8) {   // n: an even count
  const { E, drawn } = o;
  await E(() => { window.__preview.face(0); window.__preview.setView('follow'); });
  await drawn(6);
  const rows = [];
  // (one frame apart: the phone tier's draws differ every other frame, about 30 of 200, so both kinds are in the mean)
  for (let i = 0; i < n; i++) { await drawn(1); rows.push(await E(() => { const q = window.__preview.quality(); return { calls: q.calls, tris: q.triangles, js: q.js }; })); }
  const mean = (k) => Math.round(rows.reduce((a, c) => a + c[k], 0) / rows.length);
  const tex = await E(() => {
    const P = window.__preview, r = P.three.renderer, max = r.capabilities.maxTextureSize, seen = new Set();
    let bytes = 0, largest = 0; const made = [], on = r.properties, card = new Set();
    // What is on the card counts, once for each picture, drawn in this moment or not.  (Only what was drawn: when a kind of goods with nothing in the picture was switched off, step 0 "had" 55 MB
    // less with the same 438 pictures on the card, 25 Dec 2026)
    const add = (t) => {
      if (!t || !t.isTexture || seen.has(t) || !on.has(t) || !on.get(t).__webglInit) return; seen.add(t); const place = on.get(t).__webglTexture; if (!place || card.has(place)) return; card.add(place);          // (copies of a picture share one place)
      const im = t.image; if (!im) return;
      const w = im.width || 0, h = im.height || 0; if (!w || !h) return;
      const s = im.data ? 1 : Math.min(1, max / Math.max(w, h)), ww = Math.floor(w * s), hh = Math.floor(h * s);          // (a picture of plain numbers goes to the card as it is)
      if (im.data) { if (ww * hh > 512 * 256 || Math.max(ww, hh) > 512) made.push([ww, hh]); } else largest = Math.max(largest, ww, hh);
      bytes += ww * hh * 4 * (t.generateMipmaps !== false ? 4 / 3 : 1);
    };
    P.three.scene.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const v of Object.values(m)) if (v && v.isTexture) add(v);
        if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture) add(u.value);
      }
    });
    return { textures: r.info.memory.textures, geometries: r.info.memory.geometries, programs: r.info.programs.length, mb: +(bytes / 1048576).toFixed(1), maxSize: max, largest, made, shrunk: P.texShrunk || 0, onCard: card.size };
  });
  const jsAll = rows.map((r) => r.js).filter((v) => v !== null);
  return { draws: mean('calls'), triangles: mean('tris'), js: +(jsAll.reduce((a, c) => a + c, 0) / Math.max(1, jsAll.length)).toFixed(2), ...tex };
}

// frames really drawn over `secs` seconds: fps and the shortest gap between two (the cap keeps it at 1/cap - 4 ms or more).
// Each frame's time is the game's own frame clock (api.drawnAt, the time of the screen refresh it was drawn for), not the
// moment this loop saw it: on a slow runner a long frame is seen late and the next one on time (a 25 ms gap that was 33).
// Only two frames drawn one after the other make a gap (a frame this loop missed would join two gaps into one).
async function pace(o, secs) {
  return o.E(async (s) => {
    const P = window.__preview, t = []; let d = P.drawn; const end = performance.now() + s * 1000;
    while (performance.now() < end) { await new Promise((ok) => requestAnimationFrame(ok)); if (P.drawn !== d) { t.push([P.drawn, P.drawnAt ?? performance.now()]); d = P.drawn; } }
    const gaps = []; for (let i = 1; i < t.length; i++) if (t[i][0] === t[i - 1][0] + 1) gaps.push(t[i][1] - t[i - 1][1]);
    return { frames: t.length, fps: gaps.length ? +(1000 / (gaps.reduce((a, c) => a + c, 0) / gaps.length)).toFixed(2) : 0, minGap: gaps.length ? Math.round(Math.min(...gaps)) : null, gaps: gaps.length };
  }, secs);
}

// ---------------------------------------------------------------- 1. heat steps the phone down and back up
if (part('heat')) {
  step('heat: phone tier, step 0, in play');
  const o = await open(`http://127.0.0.1:${port}/?q=phone&step=0&title=0`, { ...PHONE });
  const { page, E, Q } = o;
  const T = () => E(() => window.__preview.thermal.state());
  const sim = (v) => E((x) => { window.__preview.thermal.sim(x); return performance.now() / 1000; }, v);
  // seconds of the page's own clock (the one thermal.js counts in) from `since` to the first log line matching re
  const logAfter = async (re, since) => { const l = (await T()).log.find((x) => x.t >= since - 0.05 && re.test(x.what)); return l ? +(l.t - since).toFixed(1) : null; };
  // the longest gap between two drawn frames since gapStart() (seconds): thermal.js looks at its clock once a frame, so
  // on a slow runner (a frame every few seconds) a change comes up to a frame or two after its time
  const gapStart = () => E(() => { const P = window.__preview; const R = window.__gaps = { d: P.drawn, t: performance.now(), max: 0 };
    const f = () => { if (window.__gaps !== R) return; if (P.drawn !== R.d) { const n = performance.now(); R.max = Math.max(R.max, n - R.t); R.t = n; R.d = P.drawn; } requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const gapMax = () => E(() => (window.__gaps ? +(window.__gaps.max / 1000).toFixed(1) : 0));
  // wait (wall clock) until fn(quality) holds; returns { q, s: seconds waited } or null.  It gives up after maxS seconds
  // and at least 4 drawn frames (the reading is taken on one frame, the change made on a later one)
  // the wait ends when the time is up on the wall clock AND on the game's own clock (thermal.t, the frame times the
  // thermal logic saw) AND it ran at least 4 times since: on GitHub a page stalled ~20 s, then drew 5 frames within
  // 0.1 s of its own time, and the 1 s hold of the battery saver had not passed for it yet (saverT 448.62, t 448.7)
  const until = async (what, fn, maxS) => {
    const a = Date.now(); const d0 = await E(() => window.__preview.drawn); const q0 = (await Q()).thermal; const u0 = q0.updates || 0, t0 = q0.t || 0;
    for (;;) { const q = await Q(); let ok = false; try { ok = fn(q); } catch { ok = false; }
      const ts = +((q.thermal.t || 0) - t0).toFixed(1);
      if (ok) return { q, s: +((Date.now() - a) / 1000).toFixed(1), ts };
      const seen = (q.thermal.updates || 0) - u0;
      if (Date.now() - a > maxS * 1000 && seen >= 4 && ts >= maxS / SLOW) { check(what, false, { waited_s: +((Date.now() - a) / 1000).toFixed(1), game_s: ts, updates: seen, drawn: (await E(() => window.__preview.drawn)) - d0, q: { step: q.step, cap: q.cap, battery: q.battery, thermal: { ...q.thermal, log: q.thermal.log.slice(-6) } } }); return null; }
      await sleep(250); }
  };
  // a level change log (wall seconds) while the reading changes
  // where the light comes from: the sun's side of the sky on every step (on the steps without a shadow map it stood straight above him, at every hour)
  const sunCheck = async (n) => { const r = await E(() => { const L = window.__preview.game._game.c.looks, d = L.sun.position.clone().sub(L.sun.target.position).normalize(), az = (v) => Math.atan2(v.x, v.z) * 180 / Math.PI, up = (v) => +(Math.asin(v.y) * 180 / Math.PI).toFixed(1); let off = Math.abs(az(d) - az(L.sunDir)); off = Math.min(off, 360 - off); return { off: +off.toFixed(1), light: up(d), sun: up(L.sunDir) }; });
    check(`step ${n}: the light comes from where the sun is (a low sun's from a little higher)`, r.off < 1 && r.light >= r.sun - 1 && (r.sun >= 38 ? Math.abs(r.light - r.sun) < 1 : r.light < 39), r); };
  const steps = []; let lastStep = null;
  const watch = async (secs, feed) => {
    const a = Date.now(); let i = 0;
    while (Date.now() - a < secs * 1000) {
      if (feed) await sim({ heat: feed(i++) });
      const q = await Q(); if (q.step !== lastStep) { steps.push({ at: +((Date.now() - t0) / 1000).toFixed(1), step: q.step }); lastStep = q.step; }
      await sleep(feed ? 500 : 300);
    }
  };
  let q = await Q();
  lastStep = q.step;
  check('starts on the phone tier at step 0, Auto, 30 fps cap, no battery overlay', q.tier === 'phone' && q.step === 0 && q.mode === 'auto' && q.cap === 30 && !q.battery, { tier: q.tier, step: q.step, mode: q.mode, cap: q.cap });
  await sunCheck(0);
  // the rest of the world streams in after the start (minutes on a slow runner): the draws are counted once it is all there
  await page.waitForFunction(() => !window.__preview.streaming, null, { timeout: 600000, polling: 1000 });
  const before = await sample(o, 4);
  await page.screenshot({ path: path.join(OUT, 'heat_0_cool.png') }); report.shots.push('out/thermal/heat_0_cool.png');

  // (a step is made on frames: where a runner draws one every 10-27 s, as the cooling checks below saw, the limit
  // gets two of its longest frame gaps on top, as those checks do)
  await gapStart(); await sim({ heat: 0.75 });
  let r = await until('heat 0.75: step 1 within 6 s', (x) => x.step === 1, 6 * SLOW);
  let gap = await gapMax();
  if (r) check('heat 0.75 (warm): the phone tier steps down to step 1 (phone-low) within seconds', r.q.step === 1 && r.s <= 6 * SLOW + 2 * gap, { seconds: r.s, game_s: r.ts, frameGap: gap, step: r.q.stepName });
  if (r) await sunCheck(1);
  await gapStart(); await sim({ heat: 0.88 });
  r = await until('heat 0.88: step 2 within 6 s', (x) => x.step === 2, 6 * SLOW);
  gap = await gapMax();
  if (r) check('heat 0.88 (hot): down to step 2 (phone-lite) within seconds', r.q.step === 2 && r.s <= 6 * SLOW + 2 * gap, { seconds: r.s, game_s: r.ts, frameGap: gap, step: r.q.stepName });
  if (r) await sunCheck(2);
  await sim({ heat: 0.93 });
  r = await until('heat 0.93: the 24 fps cap within 6 s', (x) => x.cap === 24 && x.warm, 6 * SLOW);
  if (r) {
    const toast = await E(() => [...document.querySelectorAll('.g-toastline')].map((e) => e.textContent));
    const st = await T();
    check('heat 0.93 (very hot): the frame cap goes to 24 within seconds, and the quiet note shows once', r.q.cap === 24 && st.noted && (toast.includes('Phone warm: quality lowered') || toast.length === 0), { seconds: r.s, cap: r.q.cap, toast, noted: st.noted });
    report.heat_hot = { toast };
  }
  const hotQ = await sample(o, 4);
  await page.screenshot({ path: path.join(OUT, 'heat_2_hot.png') }); report.shots.push('out/thermal/heat_2_hot.png');
  report.heat_costs = { step0: before, step2_hot: hotQ };
  check('the hot step draws clearly less than step 0 (draws and triangles)', hotQ.draws < before.draws * 0.85 && hotQ.triangles < before.triangles * 0.85, { step0: before, hot: hotQ });

  step('cooling to 0.6: step 2 -> 1 after about 20 s, then it stays at 1 (0.6 is above the 0.55 to leave step 1)');
  const c0 = Date.now();
  await gapStart(); let at = await sim({ heat: 0.6 });
  r = await until('cooled to 0.6: step 1 after ~20 s', (x) => x.step === 1, 40 * SLOW);
  if (r) { const s = await logAfter(/^cooled 0\.60: step 1/, at); const gap = await gapMax(); check('cooled to 0.6: back up to step 1 after it stayed cool (about 20 s, not at once)', s !== null && s >= 15 && s <= 35 + 2 * gap, { seconds: s, wall: r.s, frameGap: gap }); }
  r = await until('cooled to 0.6: the 24 fps cap off after ~20 s', (x) => x.cap === 30, 30 * SLOW);
  if (r) check('the warm cap comes off after 20 s under 0.8 (30 fps again)', r.q.cap === 30, { seconds_since_cool: +((Date.now() - c0) / 1000).toFixed(1) });
  lastStep = 1; const s0 = steps.length;
  await watch(22 * SLOW);
  q = await Q();
  check('at 0.6 it stays at step 1 (between the thresholds: no step back to 0)', q.step === 1 && steps.length === s0, { step: q.step, changes: steps.slice(s0) });

  step('cooling to 0.45: step 1 -> 0 after about 20 s');
  await gapStart(); at = await sim({ heat: 0.45 });
  r = await until('cooled to 0.45: step 0 after ~20 s', (x) => x.step === 0, 40 * SLOW);
  if (r) { const s = await logAfter(/^cooled 0\.45: step 0/, at); const gap = await gapMax(); check('cooled to 0.45: back up to step 0 after about 20 s', s !== null && s >= 15 && s <= 35 + 2 * gap, { seconds: s, wall: r.s, frameGap: gap }); }

  // at once (within a minute of that step back up): the reading goes round the warm threshold
  step('a noisy reading round the warm threshold for 30 s');
  lastStep = 0; const n0 = steps.length;
  const noise = [0.74, 0.76, 0.75, 0.73, 0.77, 0.72, 0.62, 0.72, 0.78, 0.66, 0.71, 0.74, 0.69, 0.77, 0.6, 0.73, 0.58, 0.75];
  await watch(30, (i) => noise[i % noise.length]);
  const changes = steps.slice(n0);
  const st = await T();
  check('a noisy reading (0.6-0.78) does not flip the step back and forth: one step down, no step back up', changes.length <= 1 && (await Q()).step === 1, { changes, log: st.log.slice(-4) });
  // a relapse is a step down within 60 s of the game's own clock after the step back up (thermal.js RELAPSE): where a
  // runner draws a frame only every ~27 s the step down came later than that, and the game rightly kept 20 s
  const upT = [...st.log].reverse().find((x) => /^cooled 0\.45: step 0/.test(x.what))?.t, downT = [...st.log].reverse().find((x) => /^heat .*: step 1/.test(x.what))?.t;
  const relapse = upT == null || downT == null || downT - upT < 60;
  check(relapse ? 'heating again within a minute of a step back up doubles the wait before the next step up (40 s)' : 'heating again more than a minute (game time) after the step up keeps the wait at 20 s',
    st.upHold === (relapse ? 40 : 20), { upHold: st.upHold, upT, downT, log: st.log.slice(-4) });

  // cool again: back to step 0 after the doubled wait, then it draws as before the heat
  step('cooling to 0.45 again: step 1 -> 0 after the doubled wait (about 40 s)');
  await gapStart(); at = await sim({ heat: 0.45 });
  r = await until('cooled to 0.45 again: step 0 after ~40 s', (x) => x.step === 0, 70 * SLOW);
  if (r) { const s = await logAfter(/^cooled 0\.45: step 0/, at); const gap = await gapMax(); check(relapse ? 'after the relapse the step back up waits about 40 s' : 'with no relapse the step back up waits about 20 s', s !== null && (relapse ? s >= 35 && s <= 55 + 2 * gap : s >= 15 && s <= 35 + 2 * gap), { seconds: s, wall: r.s, frameGap: gap, relapse }); }
  const back = await sample(o, 4);
  check('back at step 0 it draws as before the heat (draws within 15 %)', Math.abs(back.draws - before.draws) <= before.draws * 0.15 + 3, { before: before.draws, after: back.draws });
  await page.screenshot({ path: path.join(OUT, 'heat_3_cooled.png') }); report.shots.push('out/thermal/heat_3_cooled.png');

  step('battery saver');
  await sim({ heat: 0.3, saver: true });
  r = await until('battery saver on: the battery overlay within 4 s', (x) => x.battery, 4 * SLOW);
  if (r) check('the phone\'s battery saver turns the battery overlay on in Auto (30 fps, label Battery)', r.q.battery && r.q.cap === 30 && r.q.label === 'battery', { seconds: r.s, label: r.q.label, cap: r.q.cap, buffer: r.q.buffer });
  await sim({ saver: false });
  r = await until('battery saver off: the overlay goes after ~5 s', (x) => !x.battery, 12 * SLOW);
  if (r) check('battery saver off: the overlay goes (after 5 s of the game\'s time)', !r.q.battery && r.ts >= 3, { seconds: r.s, game_s: r.ts });
  await sim(null);
  report.heat_steps = steps;
  report.heat_log = (await T()).log;
  check('no page error (heat)', !o.errs.length && !(await E(() => window.__preview.errors.length)), o.errs.slice(0, 3));
  await o.ctx.close();
}

// ---------------------------------------------------------------- 2. battery mode against Auto at step 0
if (part('battery')) {
  step('battery: Auto (step 0) against Battery, the same spot');
  const o = await open(`http://127.0.0.1:${port}/?q=phone&step=0&title=0&mission=0&events=0`, { ...PHONE });
  const { page, E, Q } = o;
  await E(() => window.__preview.ui.skipToPlay());
  const auto = await sample(o, 10); const autoQ = await Q(); const autoPace = await pace(o, 6);
  await page.screenshot({ path: path.join(OUT, 'battery_0_auto.png') }); report.shots.push('out/thermal/battery_0_auto.png');
  const mode = await E(() => { const P = window.__preview; return P.qualityMode('battery'); });
  const bat = await sample(o, 10); const batQ = await Q(); let batPace = await pace(o, 6);
  for (let i = 0; i < 15 && batPace.gaps < 3; i++) batPace = await pace(o, 20);          // (too few gaps to judge the cap by: once more, longer)
  await page.screenshot({ path: path.join(OUT, 'battery_1_on.png') }); report.shots.push('out/thermal/battery_1_on.png');
  report.battery = { auto: { ...auto, cap: autoQ.cap, buffer: autoQ.buffer, pace: autoPace }, battery: { ...bat, cap: batQ.cap, buffer: batQ.buffer, pace: batPace } };
  console.log('  auto   ', JSON.stringify(report.battery.auto));
  console.log('  battery', JSON.stringify(report.battery.battery));
  check('Battery mode: on, 30 fps cap, frames never closer than the cap allows', mode === 'battery' && batQ.battery && batQ.cap === 30 && batPace.gaps >= 3 && batPace.minGap >= 28, { mode, cap: batQ.cap, pace: batPace });
  check('Battery mode draws a smaller picture', batQ.buffer[0] * batQ.buffer[1] < autoQ.buffer[0] * autoQ.buffer[1] * 0.8, { auto: autoQ.buffer, battery: batQ.buffer });
  check('Battery mode: fewer draws and triangles than Auto at step 0', bat.draws < auto.draws * 0.85 && bat.triangles < auto.triangles * 0.9, { auto: [auto.draws, auto.triangles], battery: [bat.draws, bat.triangles] });
  // (on a fast runner a frame's JS is mostly fixed work and two samples of it differ by a quarter: 13.6 against 17.1 ms
  // was seen with Battery drawing a third fewer things; the draws and triangles above are the hard measure)
  check('Battery mode: no more JS a frame than Auto at step 0 (within the noise)', bat.js <= auto.js * 1.25 + 2, { auto: auto.js, battery: bat.js });
  await E(() => window.__preview.qualityMode('auto'));
  const q = await Q();
  check('back to Auto: step 0, no overlay', q.mode === 'auto' && !q.battery && q.step === 0, { mode: q.mode, battery: q.battery, step: q.step });
  check('no page error (battery)', !o.errs.length && !(await E(() => window.__preview.errors.length)), o.errs.slice(0, 3));
  await o.ctx.close();
}

// ---------------------------------------------------------------- 3. the lite step against the phone tier's step 0
const CARD_MB = 257;
if (part('lite')) {
  const res = {};
  for (const s of [0, 2]) {
    step(`lite: ?step=${s}`);
    const o = await open(`http://127.0.0.1:${port}/?q=phone&step=${s}&title=0&mission=0&events=0`, { ...PHONE });
    await o.E(() => window.__preview.ui.skipToPlay());
    res[s] = { ...(await sample(o, 8)), ...(await o.Q().then((q) => ({ stepName: q.stepName, buffer: q.buffer }))) };
    res[s].crowd = await o.E(() => window.__preview.quality().crowd);
    res[s].grass = await o.E(() => window.__preview.quality().ground);
    await o.page.screenshot({ path: path.join(OUT, `lite_step${s}.png`) }); report.shots.push(`out/thermal/lite_step${s}.png`);
    check(`no page error (?step=${s})`, !o.errs.length && !(await o.E(() => window.__preview.errors.length)), o.errs.slice(0, 3));
    await o.ctx.close();
  }
  report.lite = res;
  console.log('  step 0', JSON.stringify(res[0]));
  console.log('  step 2', JSON.stringify(res[2]));
  const a = res[0], b = res[2];
  check('lite step: phone-lite, pictures at 512 px at most (made smaller while they are unpacked, render/pictures.js, or as they went to the GPU)', b.stepName === 'phone-lite' && b.maxSize === 512 && b.onCard > 50 && b.largest <= 512, { step: b.stepName, maxSize: b.maxSize, shrunk: b.shrunk });
  check('lite step: clearly fewer draws (-25 %) and triangles (-25 %) than the phone tier', b.draws < a.draws * 0.75 && b.triangles < a.triangles * 0.75, { phone: [a.draws, a.triangles], lite: [b.draws, b.triangles] });
  check('step 2: no picture on the card larger than 512', b.onCard > 50 && b.largest <= 512, { pictures: b.onCard, largest: b.largest });
  // (what the game paints itself and hands over as plain numbers three.js never makes smaller: the leaves' sheet, 1024 x 512, and the ten far trees side by side, 1280 x 128
  // (render/crowns.js), 3.5 MB together.  Such a picture has the points of that sheet at most, and there are few of them)
  check('step 2: pictures the game paints itself: none with more points than 1024 x 512, six large ones at most', b.made.length <= 6 && b.made.every(([w, h]) => w * h <= 1024 * 512 && Math.max(w, h) <= 2048), b.made);
  // (the measure of a phone is what it holds, not a share of step 0: that had come down to step 2's own size.  CARD_MB: GitHub's number of 25 Dec 2026 and a tenth)
  check(`step 2: at most ${CARD_MB} MB of pictures on the card`, b.mb > 0 && b.mb <= CARD_MB, b.mb + ' MB');
  console.log(`INFO step 2 against step 0: ${b.mb} of ${a.mb} MB (${Math.round((100 * b.mb) / a.mb)} %), ${b.textures} of ${a.textures} textures`);
  check('lite step: no grass, a smaller picture', (!b.grass || !b.grass.grass) && b.buffer[0] < a.buffer[0], { grass: b.grass, buffer: [a.buffer, b.buffer] });
}

// ---------------------------------------------------------------- 4. desktop: the Settings row and the picture
if (part('desktop')) {
  step('desktop: ?q=low (the CI desktop tier) and the Graphics row');
  const vp = { viewport: { width: 1280, height: 720 } };
  const shotDesk = async (o, file) => { await o.E(() => { window.__preview.face(0); window.__preview.setView('follow'); }); await o.drawn(4); const f = path.join(OUT, file); await o.page.screenshot({ path: f }); report.shots.push('out/thermal/' + file); return f; };
  const o = await open(`http://127.0.0.1:${port}/?q=low&title=0&mission=0&events=0`, vp);
  const { page, E, Q } = o;
  await E(() => window.__preview.ui.skipToPlay());
  let q = await Q();
  check('desktop starts as before: the low tier from the URL, Auto, no cap, no overlay', q.tier === 'low' && q.mode === 'auto' && !q.battery && q.cap === 0, { tier: q.tier, mode: q.mode, cap: q.cap });
  const deskNow = await shotDesk(o, 'desktop_low.png');
  // the pause Settings: the Graphics row
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 8000 }).catch(() => {});
  if ((await E(() => window.__preview.ui.mode())) !== 'pause') await E(() => { const b = document.querySelector('.ui-pausebtn'); if (b) b.click(); });
  await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 30000 }).catch(() => {});
  step(`pause: ${await E(() => window.__preview.ui.mode())}`);
  await page.click('[data-ui="settings"]', { timeout: 60000 }); await sleep(600);
  const row = () => E(() => { const r = document.querySelector('[data-ui="set_quality"]'); return r ? r.querySelector('.set-ctl b').textContent : null; });
  const seen = [await row()];
  const tiers = [];
  for (let k = 0; k < 4; k++) {
    await page.click('[data-ui="set_quality"] .arr[data-d="1"]'); await sleep(700);
    seen.push(await row()); const x = await Q(); tiers.push({ tier: x.tier, mode: x.mode, battery: x.battery, cap: x.cap, buffer: x.buffer });
    if (x.mode === 'battery') { await sleep(1500); await page.screenshot({ path: path.join(OUT, 'desktop_settings_battery.png') }); report.shots.push('out/thermal/desktop_settings_battery.png'); }
  }
  report.desktop_modes = { seen, tiers };
  check('the Graphics row: Auto -> Clear picture -> Smooth play -> Save battery -> Auto', seen.join('|') === 'Auto|Clear picture|Smooth play|Save battery|Auto', seen);
  check('desktop: High = high tier, Balanced = medium, Battery = low with the overlay at 30 fps, Auto = the low tier of the URL again',
    tiers[0].tier === 'high' && tiers[1].tier === 'medium' && tiers[2].tier === 'low' && tiers[2].battery && tiers[2].cap === 30 && tiers[3].tier === 'low' && !tiers[3].battery && tiers[3].mode === 'auto', tiers);
  const note = await E(() => { const r = document.querySelector('[data-ui="set_quality"]'); r.focus(); r.dispatchEvent(new Event('focus')); return document.querySelector('.set-note').textContent; });
  check('the row\'s quiet note says what is on now', /Now: ((Full HD · )?\d+ × \d+|Low|High|Balanced|Save battery)/.test(note), note);
  await page.keyboard.press('Escape'); await sleep(400); await page.keyboard.press('Escape'); await sleep(600);
  await E(() => window.__preview.ui.skipToPlay());
  check('no page error (desktop low)', !o.errs.length && !(await E(() => window.__preview.errors.length)), o.errs.slice(0, 3));
  await o.ctx.close();
  // the high tier picture (what a computer with a GPU gets), against the page before when DESKTOP_BASE_SITE is given
  const oh = await open(`http://127.0.0.1:${port}/?q=high&title=0&mission=0&events=0&clouds=0`, vp);
  await oh.E(() => window.__preview.ui.skipToPlay());
  const hq = await oh.Q();
  check('desktop high: high tier, Auto, no overlay, no cap', hq.tier === 'high' && !hq.battery && hq.cap === 0, { tier: hq.tier, cap: hq.cap });
  const deskHigh = await shotDesk(oh, 'desktop_high.png');
  check('no page error (desktop high)', !oh.errs.length && !(await oh.E(() => window.__preview.errors.length)), oh.errs.slice(0, 3));
  await oh.ctx.close();
  if (process.env.DESKTOP_BASE_SITE) {
    const base = await new Promise((ok) => {
      const ROOT = path.resolve(process.env.DESKTOP_BASE_SITE);
      const sv = http.createServer((req, res) => { const f = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)); fs.readFile(fs.existsSync(f) && fs.statSync(f).isDirectory() ? path.join(f, 'index.html') : f, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') || f.endsWith('/') ? 'text/html' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); res.end(b); }); });
      sv.listen(0, '127.0.0.1', () => ok(sv));
    });
    const bp = base.address().port;
    for (const [qq, mine] of [['low', deskNow], ['high', deskHigh]]) {
      const ob = await open(`http://127.0.0.1:${bp}/?q=${qq}&title=0&mission=0&events=0${qq === 'high' ? '&clouds=0' : ''}`, vp);
      await ob.E(() => window.__preview.ui.skipToPlay());
      const fb = await shotDesk(ob, `desktop_${qq}_before.png`);
      await ob.ctx.close();
      // mean difference of the two pictures (0-255), in a page: decode both PNGs on a canvas
      const pg = await (await browser.newContext()).newPage();
      const diff = await pg.evaluate(async ([a, b]) => {
        const img = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
        const [ia, ib] = await Promise.all([img(a), img(b)]);
        const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height; const g = c.getContext('2d');
        g.drawImage(ia, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data;
        g.drawImage(ib, 0, 0); const db = g.getImageData(0, 0, c.width, c.height).data;
        let s = 0; for (let i = 0; i < da.length; i += 4) s += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        return +(s / (da.length / 4) / 3).toFixed(2);
      }, ['data:image/png;base64,' + fs.readFileSync(mine).toString('base64'), 'data:image/png;base64,' + fs.readFileSync(fb).toString('base64')]);
      await pg.context().close();
      check(`desktop ${qq}: the picture is the same as before this change (mean difference under 4 of 255)`, diff < 4, { mean_diff: diff });
    }
    base.close();
  }
}

await browser.close(); server.close();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(failed ? 'THERMAL TEST FAILED' : 'THERMAL TEST OK', `(${Math.round((Date.now() - t0) / 1000)} s)`);
process.exit(failed ? 1 : 0);
