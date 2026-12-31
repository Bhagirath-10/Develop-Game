// The phone's picture is sharp (the owner's words on the first APK, 30 Dec 2026: "everything is blurred").
//   rules     (no browser) how many points are drawn across on phones of every kind, what a slow phone gives up first and last, that it does
//             not jump up and down, and that a phone held up by its processor does not lose its sharpness for nothing
//   page      the game as a phone of 2400 x 1079 real points at 2.625 (914.29 x 411 CSS points): the size of the picture in every mode of the Settings, anti-aliased edges, slanted
//             reading of the pictures, the size of the map's and the radar's canvas, the words of the Settings; the picture itself is measured: drawn as before it has far less fine
//             detail; the ground before the hero's feet and the shield on his back are measured on their own: as they were (a point of the picture 3 to 5 points of
//             the screen wide, a colour at each corner of the shield) they fail (out/sharp/*.png to look at)
//   node preview/test_sharp.mjs      Env: SHARP_ONLY=rules|page
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { knownParts } from './part_names.mjs'; knownParts('SHARP_ONLY', ['rules', 'page'], true);
import { WIDTHS, widthsFor, drawSize, leastNow, DynamicRes, StepWatch, MAX_STEP, SMOOTH_FPS, phoneTier } from './src/render/quality.js';
globalThis.window ||= undefined;
const { Thermal } = await import('./src/render/thermal.js');
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'sharp'); fs.mkdirSync(OUT, { recursive: true });
const ONLY = process.env.SHARP_ONLY || '', part = (p) => !ONLY || ONLY.split(',').includes(p);
let bad = 0; const check = (t, ok, x) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${t}${x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 500)}`); if (!ok) bad++; };

if (part('rules')) {
  // screens: CSS width of the long side, real points to a CSS point
  const SCREENS = { 'FHD+ (Pixel 7)': [915, 2.625], 'FHD+ (dpr 3)': [800, 3], 'HD+ (cheap)': [800, 2], 'QHD+': [891, 3.5], 'FHD 16:9': [640, 3] };
  const px = (o, s) => { const d = drawSize(widthsFor(o), ...SCREENS[s]), r = (k) => Math.round(d.full * d[k]); return { full: Math.round(d.full), first: r('first'), soft: r('soft'), floor: r('floor') }; }, P7 = 'FHD+ (Pixel 7)';
  for (const s of Object.keys(SCREENS)) { const own = Math.round(SCREENS[s][0] * SCREENS[s][1]), a = px({}, s); check(`${s}, a good phone in Auto: the screen's own points from the start (2400 of a finer screen), never under 1440`, a.full >= Math.min(own, 2400) && a.full <= own && a.first === a.full && a.floor >= Math.min(own, 1440), a); }
  { const d = drawSize(widthsFor({}), ...SCREENS[P7]); check('on the full step nothing is taken from the sharpness: the shadow, the far things and the grass go first; then the width, to 1920; the rest on the lightest step', leastNow(d, 0) === 1 && Math.round(leastNow(d, 1) * d.full) === 1920 && Math.round(leastNow(d, 2) * d.full) === 1440, [0, 1, 2].map((k) => Math.round(leastNow(d, k) * d.full))); }
  { const a = px({ mode: 'high' }, P7), q = px({ mode: 'high' }, 'QHD+'); check('Clear picture on a good phone: every point, of a 3120 screen too, never under 1920', a.full === 2402 && q.full === 3119 && a.floor >= 1920, { a, q }); }
  { const h = [0, 1, 2].map((start) => px({ start, mode: 'high' }, P7)), n = [0, 1, 2].map((start) => px({ start }, P7)), b = [0, 1, 2].map((start) => px({ start, mode: 'balanced' }, P7)); check('Clear picture is never less sharp than Auto, Smooth play never sharper, on every kind of phone', h.every((x, i) => x.first >= n[i].first && x.floor >= n[i].floor && b[i].first <= n[i].first && b[i].floor <= n[i].floor && x.floor > b[i].floor), { h, n, b }); }
  { const a = px({ start: 1 }, P7); check('a weak phone (step 1): begins at 1680, may go up to the screen\'s own, never under 1440', a.first === 1680 && a.full === 2402 && a.floor === 1440, a); }
  { const a = px({ start: 2 }, P7); check('one of the weakest (step 2): smooth first, 1280 at the start, 1600 at most', a.first === 1280 && a.full === 1600 && a.floor === 1120, a); }
  { const now = [0, 1, 2].map((start) => [px({ start }, P7).first, px({ start }, P7).floor]), was = [[1120, 806], [1120, 672], [860, 516]]; check('every kind of phone draws at least 1.45 times as many points across as in the first APK, and 1.75 at the lowest', now.every((w, i) => w[0] >= was[i][0] * 1.45 && w[1] >= was[i][1] * 1.75), now); }
  { const h = widthsFor({ hot: true }), n = widthsFor({}), b = widthsFor({ battery: true, hot: true }); check('really hot: smaller than Auto; battery mode the same, hot or not', h.full < n.full && h.floor < n.floor && Object.values(b).join() === Object.values(WIDTHS.battery[0]).join(), { h, n, b }); }
  for (const W of Object.values(WIDTHS)) for (const w of W) if (!(w.full >= w.first && w.first >= w.soft && w.soft >= w.floor)) check('full >= first >= soft >= floor', false, w);

  // A phone in play for `mins` minutes: one million points cost `mp` ms on its GPU at step 0, the rest of the GPU's work `gpu` ms, the processor `cpu` ms (both less on the lighter steps);
  // it draws on the beats of a 60 Hz screen.  Wired as main.js has it.
  const play = ({ cpu = 8, gpu = 3, mp = 8, start = 0, mode = 'auto', mins = 10, screen = P7, load = () => 1, noise = 0.06 }) => {
    const base = mode === 'high' ? 0 : mode === 'balanced' ? Math.max(1, start) : start; let now = 0, step = base, cap = mode === 'balanced' ? SMOOTH_FPS : 30, seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
    const th = new Thermal({ floor: step, maxStep: MAX_STEP, now }), res = new DynamicRes(), watch = new StepWatch(), log = [], widths = [], d = drawSize(widthsFor({ mode, start }), ...SCREENS[screen]);
    const fit = () => res.setMin(leastNow(d, step, mode)); fit(); res.forget(d.first); let slow = 0, n = 0, late = 0, lateT = 0, softAt = null;
    const setStep = (s, why) => { if (s === step) return; step = s; log.push([Math.round(now / 1000), 'step', s, why]); fit(); watch.reset(); res.reset(); };
    while (now < mins * 60000) {
      const w = d.full * res.scale, mpx = (w * w * 412) / 915 / 1e6, k = load(now / 1000) * (1 + noise * rnd()), ms = Math.max(cpu * [1, 0.8, 0.65][step] * k, (gpu + mp * mpx) * [1, 0.72, 0.6][step] * k), beats = Math.max(60 / cap, Math.ceil(ms / 16.667 - 0.02)), dt = (beats * 16.667) / 1000;
      now += dt * 1000; if (now > 120000) { n++; if (beats > 60 / cap) slow++; } if (now > mins * 30000) { late++; lateT += dt; } widths.push(w); if (res.scale < 1 && softAt === null) softAt = Math.round(now / 1000);
      th.soft = res.scale < Math.min(1, res.first); if (th.update(now)) setStep(th.level, 'thermal');
      if (res.update(dt, 1 / cap)) log.push([Math.round(now / 1000), 'width', Math.round(d.full * res.scale)]);
      if (step < MAX_STEP || cap > 30) if (watch.update(dt, res.low(), 1 / cap)) { if (cap > 30) { cap = 30; res.forget(); fit(); watch.reset(); log.push([Math.round(now / 1000), 'cap', 30]); } else { th.slowDown(step, ''); setStep(th.level, 'slow'); } }
    }
    const half = widths.slice(widths.length >> 1), cut = now / 2000, own = Math.round(SCREENS[screen][0] * SCREENS[screen][1]);
    return { width: Math.round(half[half.length - 1]), least: Math.round(Math.min(...widths)), step, cap, fps: +(late / lateT).toFixed(1), slow: +(slow / n).toFixed(2), sharp: +(widths.filter((w) => w >= own - 2).length / widths.length).toFixed(2), softAt, moves: log.length, late: log.filter((l) => l[0] > cut).length, log };
  };
  const show = (r) => { const o = { ...r }; delete o.log; return o; };
  { const r = play({ mp: 7 }); check('a good phone: the screen\'s own points all the time, nothing changes, 30 a second', r.least === 2402 && r.moves === 0 && r.step === 0 && r.fps > 29.5, show(r)); }
  { const r = play({ mp: 14, gpu: 5 }); check('a middle phone: the shadow and the far things go, the picture stays at the screen\'s own points, 30 a second', r.least === 2402 && r.step === 1 && r.slow < 0.1, { ...show(r), log: r.log.slice(0, 6) }); }
  { const r = play({ mp: 24, gpu: 4 }), first = r.log.find((l) => l[1] === 'step'), low = r.log.find((l) => l[1] === 'width'); check('one too slow for that too: other things go first, then a little of the width, never under 1440; in the end it keeps up', !!first && !!low && low[0] > first[0] && r.least >= 1440 && r.slow < 0.1, { ...show(r), log: r.log.slice(0, 8) }); }
  { const r = play({ mp: 60, gpu: 10 }); check('one far too slow for a phone taken for a good one: the lightest step, and still not under 1440', r.step === MAX_STEP && r.least >= 1439, show(r)); }
  { const r = play({ start: 1, mp: 20, gpu: 8, mins: 20 }); check('a weak phone: smooth from the start at 1680, then as sharp as it can bear', r.least >= 1678 && r.width > 1700 && r.step === 1 && r.slow < 0.1, { ...show(r), log: r.log.slice(0, 8) }); }
  { const r = play({ start: 1, mp: 32, gpu: 10 }); check('a weaker one: it gives up a little, keeps up in the end', r.least >= 1440 && r.slow < 0.12, { ...show(r), log: r.log.slice(0, 8) }); }
  { const r = play({ start: 2, mp: 40, gpu: 12, mins: 20 }); check('one of the weakest: 30 a second from the first minute', r.slow < 0.1 && r.least >= 1278, { ...show(r), log: r.log.slice(0, 8) }); }
  { const r = play({ cpu: 60, mp: 5 }); check('held up by its processor: the sharpness is not given up for nothing (it was, down to 806)', r.width >= 2400 && r.step === MAX_STEP, show(r)); }
  for (const start of [0, 1]) for (const mp of [10, 11.5, 14, 16, 17.5, 18.5, 20, 22, 26, 30]) { const r = play({ start, mp, gpu: 3, mins: 20 }); check(`on the edge (${mp} ms a million points, started at step ${start}): no going up and down: at most 10 small changes in the second ten minutes, and it keeps up`, r.late <= 10 && r.least >= 1440 && r.slow < 0.15, { ...show(r), log: r.log.slice(-4) }); }
  for (const mp of [9, 12]) { const busy = (t) => (t % 240 < 60 ? 1.5 : 1), r = play({ mp, load: busy, mins: 20 }); check(`a crowded square for a minute in every four (${mp}): the picture as sharp as ever or nearly, at most 40 changes in 20 minutes`, r.least >= 1900 && r.moves <= 40, { ...show(r), log: r.log.slice(0, 12) }); }
  { const r = play({ mode: 'balanced', start: 0, mp: 5, cpu: 7 }); check('Smooth play on a good phone: 60 frames a second, 1920 across', r.cap === 60 && r.slow < 0.1 && r.width >= 1918, show(r)); }
  { const r = play({ mode: 'balanced', start: 0, mp: 14, gpu: 4 }); check('Smooth play on a middle one: 60 a second with a softer picture', r.cap === 60 && r.slow < 0.15 && r.width < 1900 && r.least >= 1278, show(r)); }
  { const r = play({ mode: 'balanced', start: 0, mp: 36, cpu: 12 }); check('Smooth play on a slower one: after a while a steady 30, and sharper again', r.cap === 30 && r.slow < 0.1 && r.width >= 1440, show(r)); }
  { const T = phoneTier(0); check('no soft picture by an effect: the phone has no bloom, no depth of field and no chain of images', !T.bloom && !T.dof && !T.smaa && !T.ao, T.name); }
}
if (!part('page')) { console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0); }

const require = createRequire(import.meta.url), playwright = require('playwright'), sharp = require('sharp'); const { serve } = await import('./serve.mjs');
const server = await serve(0), browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-device-scale-factor=2.625', '--window-size=914,411', '--hide-scrollbars'] });
// (the browser's own scale, not the driver's: only so does it say how many points the canvas really covers; and 2400 / 2.625 is 914.29, not a whole number, as on real phones)
const ctx = await browser.newContext({ viewport: null, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
const page = await ctx.newPage(), errs = []; page.setDefaultTimeout(900000); page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=0&aa=1&hd=1&title=0&mission=0&events=0&townlife=0`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { polling: 500 });
await page.waitForFunction(() => !window.__preview.streaming, null, { polling: 500 });
const E = (f, a) => page.evaluate(f, a), drawn = async (k) => { const d = await E(() => window.__preview.drawn); await page.waitForFunction((x) => window.__preview.drawn >= x, d + k); };
await E(() => { const P = window.__preview; P.ui.skipToPlay(); P.setTime(1); P.placeKm(8.68, 9.28, null, 0); P.setView('follow'); }); await drawn(6);
const q = () => E(() => { const x = window.__preview.quality(); return { buffer: x.buffer, mode: x.mode, step: x.step, cap: x.cap, wide: x.wide }; });
// the points of the screen under the canvas, as the browser says
const own_ = () => E(() => new Promise((ok) => { const o = new ResizeObserver((l) => { const b = l[0].devicePixelContentBoxSize; o.disconnect(); ok(b ? [b[0].inlineSize, b[0].blockSize] : null); }); o.observe(document.getElementById('view'), { box: 'device-pixel-content-box' }); }));
{ const a = await q(); const own = await own_(); check('every point of the screen has its own: the picture is as large as the canvas is in points of the screen, to the last one (1920 of 2402 until now, 1116 in the first APK)', own && a.buffer.join() === own.join() && own[0] === 2400, { drawn: a.buffer, screen: own }); }
const look = () => E(() => {
  const P = window.__preview, { scene, renderer } = P.three, gl = renderer.getContext(), cut = [], ground = [], goods = []; let shaft = 0;
  scene.traverse((o) => { for (const m of o.material ? [o.material].flat() : []) { if (m.alphaTest > 0 && !m.transparent && m.isMeshStandardMaterial) cut.push([m.name || o.name, m.alphaToCoverage]); if (/^terrain_/.test(m.name) && m.map) ground.push(m.map.anisotropy); else if (m.map && m.map.isTexture && o.isSkinnedMesh && !/far/.test(m.name)) goods.push(m.map.anisotropy); } if (/shaft|bloom/i.test(o.name)) shaft++; });
  return { samples: gl.getParameter(gl.SAMPLES), max: renderer.capabilities.getMaxAnisotropy(), cut: cut.length, blocky: cut.filter((c) => !c[1]).map((c) => c[0]), ground: Math.min(...ground), people: Math.min(...goods), composer: !!P.three.look.composer };
});
{ const a = await look(); check('edges: 4 samples a point, and leaves, grass and hair use them (they were a staircase)', a.samples >= 4 && a.cut >= 3 && !a.blocky.length, { samples: a.samples, cut: a.cut, blocky: a.blocky.slice(0, 5) });
  check('the ground and the clothes are read slantwise (8; the first APK: 2 and 1), and no chain of effects softens the picture', a.ground >= Math.min(8, a.max) && a.people >= Math.min(8, a.max) && !a.composer, { ground: a.ground, people: a.people, max: a.max }); }
// how much fine detail there is: the mean difference of neighbours on the screen, in the far half of the ground and the houses
const fine = async (file) => { const { data, info } = await sharp(file).extract({ left: 0, top: 170, width: 2390, height: 330 }).greyscale().raw().toBuffer({ resolveWithObject: true }); let s = 0; const W = info.width; for (let y = 0; y < info.height; y++) for (let x = 0; x < W - 2; x++) s += Math.abs(data[y * W + x] * 2 - data[y * W + x + 1] - data[y * W + x + 2]); return s / (W * info.height); };
await page.addStyleTag({ content: '.sharp-off > *:not(#view) { display: none !important; }' }); await E(() => document.body.classList.add('sharp-off'));
const shot = async (n) => { await drawn(3); const f = path.join(OUT, n + '.png'); await page.screenshot({ path: f }); return f; };
{ const now = await fine(await shot('world_now')), was = await (async () => { await E(() => { const L = window.__preview.three.look, w = L.widths; L.widths = { full: 1120, soft: 806, floor: 806 }; L.resize(); window.__w = w; }); const v = await fine(await shot('world_as_in_first_apk')); await E(() => { const L = window.__preview.three.look; L.widths = window.__w; L.resize(); }); return v; })();
  check('there is far more fine detail on the screen than at the first APK\'s size', now > was * 1.2, { now: +now.toFixed(2), was: +was.toFixed(2) }); }
// near the eye: the mean difference of a point and its two neighbours, in hundredths of how light it is there
const near = async (file, left, top, width, height) => { const { data } = await sharp(file).extract({ left, top, width, height }).greyscale().raw().toBuffer({ resolveWithObject: true }); let s = 0, m = 0; for (let y = 0; y < height - 1; y++) for (let x = 0; x < width - 1; x++) { const v = data[y * width + x]; m += v; s += Math.abs(v * 2 - data[y * width + x + 1] - data[(y + 1) * width + x]); } return +((100 * s) / m).toFixed(2); };
{ await E(() => window.__preview.face(0)); await drawn(6); const f = await shot('near'), at = await E(() => { const P = window.__preview, w = P.hero._h.weapons.attached.shield, c = P.three.camera, V = P.hero._h.state.pos.constructor, p = new V().setFromMatrixPosition(w.mesh.matrixWorld), q = p.clone(); q.y += 0.2; p.project(c); q.project(c); return { x: (p.x * 0.5 + 0.5) * innerWidth * devicePixelRatio, y: (-p.y * 0.5 + 0.5) * innerHeight * devicePixelRatio, r: Math.abs(q.y - p.y) * 0.5 * innerHeight * devicePixelRatio }; });
  const r = Math.round(at.r), sh = await near(f, Math.round(at.x - r), Math.round(at.y - r), 2 * r, 2 * r), g = await near(f, 1250, 620, 500, 300);
  check('the ground before the hero is not smeared (as it was: 4.6)', g >= 7.5, { g }); check('the shield on his back is no brown blur (as it was: 10.8)', sh >= 16, { sh, at }); }
await E(() => document.body.classList.remove('sharp-off'));
for (const [m, w, cap] of [['high', 2400, 30], ['balanced', 1920, 60], ['battery', 1440, 30], ['auto', 2400, 30]]) { await E((x) => window.__preview.qualityMode(x), m); const a = await q(); check(`Settings, ${m}: ${w} points across, ${cap} frames a second at most`, Math.abs(a.buffer[0] - w) <= 2 && a.cap === cap && a.mode === m, a); }
{ const a = await E(() => { const c = document.getElementById('minimap'), r = c.getBoundingClientRect(); return { px: c.width, css: Math.round(r.width) }; }); check('the radar has a point for every point of the screen', a.px >= a.css * 2.625 - 2, a); }
await E(() => window.__preview.ui.pause('map')); await page.waitForFunction(() => window.__preview.ui.screen() === 'map'); await page.waitForTimeout(3000);
{ const a = await E(() => { const c = [...document.querySelectorAll('canvas')].filter((x) => x.clientWidth > 400 && x.id !== 'view' && x.isConnected).pop(); return c && { px: c.width, css: c.clientWidth }; }); check('the map has a point for every point of the screen (it had 2 for 2.6)', a && Math.abs(a.px - a.css * 2.625) <= 2, a); await page.screenshot({ path: path.join(OUT, 'map.png') }); }
await E(() => window.__preview.ui.resume()); await E(() => window.__preview.ui.pause('settings')); await page.waitForSelector('[data-ui="set_quality"]');
{ const seen = [], notes = []; for (let k = 0; k < 5; k++) { const a = await E(() => { const r = document.querySelector('[data-ui="set_quality"]'); return [r.querySelector('.set-ctl b').textContent, document.querySelector('.set-note').textContent]; }); seen.push(a[0]); notes.push(a[1]); await E(() => document.querySelector('[data-ui="set_quality"] .arr[data-d="1"]').click()); await page.waitForTimeout(400); if (!k) await page.screenshot({ path: path.join(OUT, 'settings.png') }); }
  check('Settings > Graphics in the player\'s words: Auto, Clear picture, Smooth play, Save battery', seen.join('|') === 'Auto|Clear picture|Smooth play|Save battery|Auto', seen);
  check('and what each does, with the size drawn now', /Full HD/.test(notes[1]) && /2400 × 1079/.test(notes[1]) && /1920 × 86/.test(notes[2]) && /14(39|40) × 64/.test(notes[3]), notes); }
await E(() => window.__preview.ui.resume());
{ await E(() => window.__preview.thermal.sim({ heat: 0.95 })); await page.waitForFunction(() => window.__preview.quality().warm && window.__preview.quality().step === 2); const a = await q(); check('a really hot phone: 24 frames a second, the lightest step, a smaller picture (1680)', a.cap === 24 && a.step === 2 && a.buffer[0] <= 1681 && a.buffer[0] >= 1280, a); await E(() => window.__preview.thermal.sim({ heat: 0.1 })); }
check('no page error', !errs.length && !(await E(() => window.__preview.errors.length)), errs.slice(0, 3));
await browser.close(); server.close(); console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
