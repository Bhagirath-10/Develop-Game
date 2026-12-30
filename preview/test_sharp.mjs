// The phone's picture is sharp (the owner's words on the first APK, 30 Dec 2026: "everything is blurred").
//   rules     (no browser) how many points are drawn across on phones of every kind, what a slow phone gives up first and last, that it does
//             not jump up and down, and that a phone held up by its processor does not lose its sharpness for nothing
//   page      the game as a phone of 915 x 412 CSS points at 2.625 (2402 x 1081 real ones): the size of the picture in every mode of the Settings, anti-aliased edges, slanted
//             reading of the pictures, the size of the map's and the radar's canvas, the words of the Settings; the picture itself is measured: drawn as before it has far less fine
//             detail (out/sharp/*.png to look at)
//   node preview/test_sharp.mjs      Env: SHARP_ONLY=rules|page
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { knownParts } from './part_names.mjs'; knownParts('SHARP_ONLY', ['rules', 'page'], true);
import { WIDTHS, widthsFor, drawSize, DynamicRes, StepWatch, MAX_STEP, SMOOTH_FPS, phoneTier } from './src/render/quality.js';
globalThis.window ||= undefined;
const { Thermal } = await import('./src/render/thermal.js');
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'sharp'); fs.mkdirSync(OUT, { recursive: true });
const ONLY = process.env.SHARP_ONLY || '', part = (p) => !ONLY || ONLY.split(',').includes(p);
let bad = 0; const check = (t, ok, x) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${t}${x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 500)}`); if (!ok) bad++; };

if (part('rules')) {
  // screens: CSS width of the long side, real points to a CSS point
  const SCREENS = { 'FHD+ (Pixel 7)': [915, 2.625], 'FHD+ (dpr 3)': [800, 3], 'HD+ (cheap)': [800, 2], 'QHD+': [891, 3.5], 'FHD 16:9': [640, 3] };
  const px = (o, s) => { const d = drawSize(widthsFor(o), ...SCREENS[s]); return { full: Math.round(d.full), soft: Math.round(d.full * d.soft), floor: Math.round(d.full * d.floor) }; };
  for (const s of Object.keys(SCREENS)) { const own = Math.round(SCREENS[s][0] * SCREENS[s][1]), a = px({}, s); check(`${s}, Auto: full HD or the screen's own width, never under 1440`, a.full >= Math.min(own, 1920) && a.full <= own && a.floor >= Math.min(own, 1440) && a.soft >= Math.min(own, 1680), a); }
  { const a = px({ mode: 'high' }, 'FHD+ (Pixel 7)'); check('Clear picture on a good phone: every point of a 2400 screen, never under 1680', a.full === 2402 && a.floor >= 1680, a); }
  check('a weak phone (step 1): 1680, never under 1440', px({ start: 1 }, 'FHD+ (Pixel 7)').full === 1680 && px({ start: 1 }, 'FHD+ (Pixel 7)').floor === 1440, px({ start: 1 }, 'FHD+ (Pixel 7)'));
  { const now = [0, 1, 2].map((start) => [px({ start }, 'FHD+ (Pixel 7)').full, px({ start }, 'FHD+ (Pixel 7)').floor]), was = [[1120, 806], [1120, 672], [860, 516]]; check('every kind of phone draws at least 1.45 times as many points across as in the first APK, and twice at the lowest', now.every((w, i) => w[0] >= was[i][0] * 1.45 && w[1] >= was[i][1] * 1.75), now); }
  { const a = px({}, 'FHD+ (Pixel 7)').floor, low = Object.entries(WIDTHS).filter(([k]) => k !== 'software').flatMap(([k, W]) => W.map((w, i) => [k, i, w[2]])).filter(([, , f]) => f < 1440), may = (k, i) => i === 2 || k === 'balanced' || k === 'battery' || k === 'hot'; check('under 1440 only: the weakest GPUs, Smooth play, the battery mode and a really hot phone', a === 1440 && low.every(([k, i]) => may(k, i)), low); }
  { const h = widthsFor({ hot: true }), n = widthsFor({}), b = widthsFor({ battery: true, hot: true }); check('really hot: smaller than Auto; battery mode the same, hot or not', h[0] < n[0] && h[2] < n[2] && b.join() === WIDTHS.battery[0].join(), { h, n, b }); }
  for (const W of Object.values(WIDTHS)) for (const w of W) if (!(w[0] >= w[1] && w[1] >= w[2])) check('full >= soft >= floor', false, w);

  // A phone in play for `mins` minutes: one million points cost `mp` ms on its GPU at step 0, the rest of the GPU's work `gpu` ms, the processor `cpu` ms (both less on the lighter steps);
  // it draws on the beats of a 60 Hz screen.  Wired as main.js has it.
  const play = ({ cpu = 8, gpu = 3, mp = 8, start = 0, mode = 'auto', mins = 10, screen = 'FHD+ (Pixel 7)', load = () => 1, noise = 0.06 }) => {
    let now = 0, step = mode === 'high' ? 0 : start, cap = mode === 'balanced' ? SMOOTH_FPS : 30, seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
    const th = new Thermal({ floor: step, maxStep: MAX_STEP, now }), res = new DynamicRes(), watch = new StepWatch(), log = [], widths = [], d = drawSize(widthsFor({ mode, start }), ...SCREENS[screen]);
    const fit = () => res.setMin(step >= MAX_STEP || mode === 'balanced' ? d.floor : d.soft); fit(); let slow = 0, n = 0, worst = 1e9;
    const setStep = (s, why) => { if (s === step) return; step = s; log.push([Math.round(now / 1000), 'step', s, why]); fit(); watch.reset(); };
    while (now < mins * 60000) {
      const w = d.full * res.scale, mpx = (w * w * 412) / 915 / 1e6, k = load(now / 1000) * (1 + noise * rnd()), ms = Math.max(cpu * [1, 0.8, 0.65][step] * k, (gpu + mp * mpx) * [1, 0.72, 0.6][step] * k), beats = Math.max(60 / cap, Math.ceil(ms / 16.667 - 0.02)), dt = (beats * 16.667) / 1000;
      now += dt * 1000; if (now > 120000) { n++; if (beats > 60 / cap) slow++; } widths.push(w); worst = Math.min(worst, w);
      if (th.update(now)) setStep(th.level, 'thermal');
      if (res.update(dt, 1 / cap)) log.push([Math.round(now / 1000), 'width', Math.round(d.full * res.scale)]);
      if (step < MAX_STEP || cap > 30) if (watch.update(dt, res.low(), 1 / cap)) { if (cap > 30) { cap = 30; res.forget(); fit(); watch.reset(); log.push([Math.round(now / 1000), 'cap', 30]); } else { th.slowDown(step, ''); setStep(th.level, 'slow'); } }
    }
    const late = widths.slice(widths.length >> 1), cut = now / 2000;
    return { width: Math.round(late[late.length - 1]), least: Math.round(Math.min(...widths)), step, cap, slow: +(slow / n).toFixed(2), moves: log.length, late: log.filter((l) => l[0] > cut).length, log };
  };
  const show = (r) => ({ width: r.width, least: r.least, step: r.step, cap: r.cap, slow: r.slow, moves: r.moves, late: r.late });
  { const r = play({ mp: 7 }); check('a good phone: full HD all the time, nothing changes', r.least === 1920 && r.moves === 0 && r.step === 0, show(r)); }
  { const r = play({ mp: 24, gpu: 4 }), first = r.log.find((l) => l[1] === 'step'), low = r.log.find((l) => l[1] === 'width' && l[2] < 1680); check('a phone too slow for all of it: other things go first, the picture stays 1440 or more, in the end it keeps up', !!first && (!low || low[0] > first[0]) && r.least >= 1440 && r.slow < 0.1, { ...show(r), log: r.log.slice(0, 6) }); }
  { const r = play({ mp: 60, gpu: 10 }); check('one far too slow: the lightest step, and still not under 1440', r.step === MAX_STEP && r.least >= 1439, show(r)); }
  { const r = play({ cpu: 60, mp: 5 }); check('held up by its processor: the sharpness is not given up for nothing (it was, down to 806)', r.width >= 1900 && r.step === MAX_STEP, show(r)); }
  for (const mp of [16, 17.5, 18, 18.5, 19, 20, 22, 26, 30]) { const r = play({ mp, gpu: 3, mins: 20 }); check(`on the edge (${mp} ms a million points): no going up and down: at most 10 small changes in the second ten minutes`, r.late <= 10 && r.least >= 1440, { ...show(r), log: r.log.slice(-4) }); }
  { const busy = (t) => (t % 240 < 60 ? 1.5 : 1), r = play({ mp: 15, load: busy, mins: 20 }); check('a crowded square for a minute in every four: not under 1440, at most 40 changes in 20 minutes', r.least >= 1440 && r.moves <= 40, show(r)); }
  { const r = play({ mode: 'balanced', start: 0, mp: 5, cpu: 7 }); check('Smooth play on a good phone: 60 frames a second', r.cap === 60 && r.slow < 0.1, show(r)); }
  { const r = play({ mode: 'balanced', start: 0, mp: 22, cpu: 12 }); check('Smooth play on a slower one: after a while a steady 30, and back to its full size', r.cap === 30 && r.slow < 0.1 && r.width >= 1438, show(r)); }
  { const T = phoneTier(0); check('no soft picture by an effect: the phone has no bloom, no depth of field and no chain of images', !T.bloom && !T.dof && !T.smaa && !T.ao, T.name); }
}
if (!part('page')) { console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0); }

const require = createRequire(import.meta.url), playwright = require('playwright'), sharp = require('sharp'); const { serve } = await import('./serve.mjs');
const server = await serve(0), browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
const page = await ctx.newPage(), errs = []; page.setDefaultTimeout(900000); page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=0&aa=1&hd=1&title=0&mission=0&events=0&townlife=0`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { polling: 500 });
await page.waitForFunction(() => !window.__preview.streaming, null, { polling: 500 });
const E = (f, a) => page.evaluate(f, a), drawn = async (k) => { const d = await E(() => window.__preview.drawn); await page.waitForFunction((x) => window.__preview.drawn >= x, d + k); };
await E(() => { const P = window.__preview; P.ui.skipToPlay(); P.setTime(1); P.placeKm(8.68, 9.28, null, 0); P.setView('follow'); }); await drawn(6);
const q = () => E(() => { const x = window.__preview.quality(); return { buffer: x.buffer, mode: x.mode, step: x.step, cap: x.cap, wide: x.wide }; });
{ const a = await q(); check('the picture is drawn in full HD (1920 across; the first APK: 1116)', a.buffer[0] >= 1918 && a.buffer[0] <= 1922 && Math.abs(a.buffer[1] - 864) < 4, a.buffer); }
const look = () => E(() => {
  const P = window.__preview, { scene, renderer } = P.three, gl = renderer.getContext(), cut = [], ground = [], goods = []; let shaft = 0;
  scene.traverse((o) => { for (const m of o.material ? [o.material].flat() : []) { if (m.alphaTest > 0 && !m.transparent && m.isMeshStandardMaterial) cut.push([m.name || o.name, m.alphaToCoverage]); if (/^terrain_/.test(m.name) && m.map) ground.push(m.map.anisotropy); else if (m.map && m.map.isTexture && o.isSkinnedMesh && !/far/.test(m.name)) goods.push(m.map.anisotropy); } if (/shaft|bloom/i.test(o.name)) shaft++; });
  return { samples: gl.getParameter(gl.SAMPLES), max: renderer.capabilities.getMaxAnisotropy(), cut: cut.length, blocky: cut.filter((c) => !c[1]).map((c) => c[0]), ground: Math.min(...ground), people: Math.min(...goods), composer: !!P.three.look.composer };
});
{ const a = await look(); check('edges: 4 samples a point, and leaves, grass and hair use them (they were a staircase)', a.samples >= 4 && a.cut >= 3 && !a.blocky.length, { samples: a.samples, cut: a.cut, blocky: a.blocky.slice(0, 5) });
  check('the ground and the clothes are read slantwise (8; the first APK: 2 and 1), and no chain of effects softens the picture', a.ground >= Math.min(8, a.max) && a.people >= Math.min(8, a.max) && !a.composer, { ground: a.ground, people: a.people, max: a.max }); }
// everybody's hair is on the simple body for far away too (Champa's is 15 cm: "nothing under 16 cm" left her bald)
{ const a = await E(() => { const all = [], bald = []; window.__preview.three.scene.traverse((o) => { if (o.name !== 'far_body' || !o.parent || !o.geometry.userData.runs) return; let cap = false; o.parent.traverse((x) => { if (x.isSkinnedMesh && x !== o && x.skeleton === o.skeleton && /^hair_?cap/i.test((x.material && x.material.name) || '')) cap = true; }); if (!cap) return; all.push(1); if (!o.geometry.userData.runs.some((r) => /^hair_?cap/i.test(r.mat))) bald.push((o.parent.parent && o.parent.parent.name) || o.parent.name); }); return { with_a_cap: all.length, bald }; }); check('nobody is bald from far away who has hair from near', a.with_a_cap > 0 && !a.bald.length, a); }
// how much fine detail there is: the mean difference of neighbours on the screen, in the far half of the ground and the houses
const fine = async (file) => { const { data, info } = await sharp(file).extract({ left: 0, top: 170, width: 2402, height: 330 }).greyscale().raw().toBuffer({ resolveWithObject: true }); let s = 0; const W = info.width; for (let y = 0; y < info.height; y++) for (let x = 0; x < W - 2; x++) s += Math.abs(data[y * W + x] * 2 - data[y * W + x + 1] - data[y * W + x + 2]); return s / (W * info.height); };
await page.addStyleTag({ content: '.sharp-off > *:not(#view) { display: none !important; }' }); await E(() => document.body.classList.add('sharp-off'));
const shot = async (n) => { await drawn(3); const f = path.join(OUT, n + '.png'); await page.screenshot({ path: f }); return f; };
{ const now = await fine(await shot('world_now')), was = await (async () => { await E(() => { const L = window.__preview.three.look, w = L.widths; L.widths = [1120, 806, 806]; L.resize(); window.__w = w; }); const v = await fine(await shot('world_as_in_first_apk')); await E(() => { const L = window.__preview.three.look; L.widths = window.__w; L.resize(); }); return v; })();
  check('there is far more fine detail on the screen than at the first APK\'s size', now > was * 1.2, { now: +now.toFixed(2), was: +was.toFixed(2) }); }
await E(() => document.body.classList.remove('sharp-off'));
for (const [m, w, cap] of [['high', 2401, 30], ['balanced', 1440, 60], ['battery', 1280, 30], ['auto', 1920, 30]]) { await E((x) => window.__preview.qualityMode(x), m); const a = await q(); check(`Settings, ${m}: ${w} points across, ${cap} frames a second at most`, Math.abs(a.buffer[0] - w) <= 2 && a.cap === cap && a.mode === m, a); }
{ const a = await E(() => { const c = document.getElementById('minimap'), r = c.getBoundingClientRect(); return { px: c.width, css: Math.round(r.width) }; }); check('the radar has a point for every point of the screen', a.px >= a.css * 2.625 - 2, a); }
await E(() => window.__preview.ui.pause('map')); await page.waitForFunction(() => window.__preview.ui.screen() === 'map'); await page.waitForTimeout(3000);
{ const a = await E(() => { const c = [...document.querySelectorAll('canvas')].filter((x) => x.clientWidth > 400 && x.id !== 'view' && x.isConnected).pop(); return c && { px: c.width, css: c.clientWidth }; }); check('the map has a point for every point of the screen (it had 2 for 2.6)', a && Math.abs(a.px - a.css * 2.625) <= 2, a); await page.screenshot({ path: path.join(OUT, 'map.png') }); }
await E(() => window.__preview.ui.resume()); await E(() => window.__preview.ui.pause('settings')); await page.waitForSelector('[data-ui="set_quality"]');
{ const seen = [], notes = []; for (let k = 0; k < 5; k++) { const a = await E(() => { const r = document.querySelector('[data-ui="set_quality"]'); return [r.querySelector('.set-ctl b').textContent, document.querySelector('.set-note').textContent]; }); seen.push(a[0]); notes.push(a[1]); await E(() => document.querySelector('[data-ui="set_quality"] .arr[data-d="1"]').click()); await page.waitForTimeout(400); if (!k) await page.screenshot({ path: path.join(OUT, 'settings.png') }); }
  check('Settings > Graphics in the player\'s words: Auto, Clear picture, Smooth play, Save battery', seen.join('|') === 'Auto|Clear picture|Smooth play|Save battery|Auto', seen);
  check('and what each does, with the size drawn now', /Full HD/.test(notes[1]) && /2401 × 1081|2402 × 1081/.test(notes[1]) && /1440 × 6/.test(notes[2]) && /12(79|80) × 57/.test(notes[3]), notes); }
await E(() => window.__preview.ui.resume());
{ await E(() => window.__preview.thermal.sim({ heat: 0.95 })); await page.waitForFunction(() => window.__preview.quality().warm && window.__preview.quality().step === 2); const a = await q(); check('a really hot phone: 24 frames a second, the lightest step, 1280 across', a.cap === 24 && a.step === 2 && a.buffer[0] <= 1281 && a.buffer[0] >= 1080, a); await E(() => window.__preview.thermal.sim({ heat: 0.1 })); }
check('no page error', !errs.length && !(await E(() => window.__preview.errors.length)), errs.slice(0, 3));
await browser.close(); server.close(); console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
