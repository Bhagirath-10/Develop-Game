// Load time and frame times of the phone tier, measured the way a phone would see them (the title shown, the rest
// streamed in behind it), in headless Chromium with software WebGL (SwiftShader), as a Pixel 7 held sideways.
//   node preview/test_speed.mjs              (after: npm run build; SITE_DIR=<phone pack of mobile_pack.mjs> for the APK's page)
// Prints the boot marks (window.__preview.perf.marks), the long tasks of the main thread (PerformanceObserver, each
// with the step it fell in), the shaders, textures, draws and triangles, and the frame times of 30 s of walking.
// Fails (exit 1) on a page error, or when the time to the title or the worst long task got worse than the stored
// baseline (test_speed_baseline.json, by more than SPEED_SLACK, default 25 %).
// Env: SPEED_Q=phone (tier), WALK_S=30 (seconds of walking), SPEED_UPDATE=1 (write the baseline from this run),
// SPEED_SHOT=high (also a desktop picture at that tier, 1280 x 720, to compare the look: out/speed/desktop_<q>.png),
// SPEED_TAG=<name> (a suffix for the report and pictures, e.g. before / after), SPEED_STEP=0|1|2 (the phone tier's step
// from the start: 2 = the lite step of a 3 GB phone), SPEED_MODE=battery|balanced|high (the Graphics setting in play),
// SPEED_MISSION=<mission>/<stage> (that stage on the screen, an army of the war for one, instead of free roam: the draws and triangles of a
// frame have to keep within the phone's 90 and 450k, 10 % over allowed for the moment it is measured in).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'speed');
fs.mkdirSync(OUT, { recursive: true });
const BASE_FILE = path.join(HERE, 'test_speed_baseline.json');
const Q = process.env.SPEED_Q || 'phone';
const WALK_S = Number(process.env.WALK_S || 30);
const SLACK = Number(process.env.SPEED_SLACK || 0.25);
const TAG = process.env.SPEED_TAG ? '_' + process.env.SPEED_TAG : '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const check = (what, ok, detail) => { if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`); };

const server = await serve(0);
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

// every long task with its start, so the worst can be put to the step it fell in; the frames drawn, with their times
const INIT = () => {
  window.__speed = { long: [], drawn: [] };
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__speed.long.push([Math.round(e.startTime), Math.round(e.duration)]); })
      .observe({ type: 'longtask', buffered: true });
  } catch { /* none */ }
  let n = -1;
  const tick = (t) => { const p = window.__preview; if (p && p.drawn !== n) { n = p.drawn; if (window.__speed.rec) window.__speed.drawn.push(t); } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};

const report = { tier: Q, at: new Date().toISOString() };
{
  const dev = playwright.devices['Pixel 7 landscape'];
  const ctx = await browser.newContext({ ...dev });
  const page = await ctx.newPage();
  page.setDefaultTimeout(600000);
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.addInitScript(INIT);
  const E = (fn, a) => page.evaluate(fn, a);
  const t0 = Date.now();
  // ?title=1: the title as on the phone (a test driver goes straight into play otherwise); ?stream=1: the rest after it
  await page.goto(`http://127.0.0.1:${port}/?q=${Q}&title=1&stream=1${process.env.SPEED_MISSION ? '&mission=' + process.env.SPEED_MISSION.split('/')[0] : ''}${process.env.SPEED_STEP ? '&step=' + process.env.SPEED_STEP : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 900000, polling: 500 });
  const wall = Date.now() - t0;
  const r = await E(() => {
    const P = window.__preview, q = P.quality();
    return { errors: P.errors.slice(), marks: { ...P.perf.marks }, spans: JSON.parse(JSON.stringify(P.perf.spans)), long: window.__speed.long.slice(),
      programs: P.three.renderer.info.programs.length, textures: P.three.renderer.info.memory.textures, geometries: P.three.renderer.info.memory.geometries,
      tier: q.tier, step: q.stepName, gpu: q.gpu, parallel: !!P.three.renderer.getContext().getExtension('KHR_parallel_shader_compile'), warmer: P.warmer || null, buffer: q.buffer, precompileMs: q.precompileMs, ui: P.ui.mode(),
      list: P.three.renderer.info.programs.map((p) => ({ name: p.name, used: p.usedTimes, key: p.cacheKey })) };
  });
  const marks = r.marks;
  const names = Object.keys(marks).sort((a, b) => marks[a] - marks[b]);
  const stepOf = (t) => { let s = 'boot'; for (const n of names) if (marks[n] <= t) s = n; return s; };
  const long = r.long.map(([s, d]) => ({ start: s, ms: d, after: stepOf(s) })).sort((a, b) => b.ms - a.ms);
  report.load = { wall_ms: wall, marks, spans: r.spans, programs: r.programs, textures: r.textures, geometries: r.geometries, step: r.step, gpu: r.gpu,
    precompileMs: r.precompileMs, programList: r.list, long: { n: long.length, total: long.reduce((a, c) => a + c.ms, 0), max: long.length ? long[0].ms : 0, worst: long.slice(0, 8) } };
  console.log(`tier ${r.tier} ${r.step || ''} · ${r.gpu} · KHR_parallel_shader_compile ${r.parallel}${r.warmer ? ' · warm-up ' + JSON.stringify(r.warmer) : ''}`);
  console.log('marks (s): ' + names.map((n) => `${n} ${(marks[n] / 1000).toFixed(1)}`).join(' · '));
  console.log('spans (ms): ' + Object.entries(r.spans).map(([k, v]) => `${k} ${Math.round(v.ms)}/${v.n}`).join(' · '));
  console.log(`long tasks ${long.length}, total ${report.load.long.total} ms, worst: ` + long.slice(0, 8).map((l) => `${l.ms} ms (after ${l.after} at ${(l.start / 1000).toFixed(1)} s)`).join(', '));
  console.log(`shaders ${r.programs} · textures ${r.textures} · geometries ${r.geometries} · precompile ${r.precompileMs} ms`);
  check('page loaded without errors', !r.errors.length && !errs.length, r.errors.concat(errs).slice(0, 4));
  check('title came before everything was in', marks.title !== undefined && marks.title <= (marks.all ?? Infinity), { title: marks.title, all: marks.all });

  // into play: free roam at the start, the hero walks for WALK_S seconds (W held, the camera turned now and then)
  await E(() => window.__preview.ui.skipToPlay());
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play');
  if (process.env.SPEED_MODE) { report.mode = await E((m) => window.__preview.qualityMode(m), process.env.SPEED_MODE); console.log('Graphics: ' + report.mode); }
  if (process.env.SPEED_MISSION) { const [m, st] = process.env.SPEED_MISSION.split('/'); const at = await E(async ([m, st]) => { const G = window.__preview.game, g = G._game; for (let i = 0; i < 60 && !g.runner.ctx; i++) { await G.army().start(m); await new Promise((ok) => setTimeout(ok, 1000)); } if (!g.runner.ctx) return `not started: the runner is "${g.runner.state}", the mission is ${g.runner.missions[m] ? 'known' : 'not loaded'}, campaign ${g.campaignMode}, on the screen ${window.__preview.ui.mode()}`; const S = g.runner.ctx.def.stages, o = S.slice(0, S.findIndex((x) => x.id === st) + 1).reverse().flatMap((x) => x.objectives).find((x) => x.location); if (o) G.teleport(o.location);          // (a stage with no place of its own, a scene: he stands where the one before it ended.  the_dart of the night of torches was measured in the hero's home town)
     G.army().jump(st); await new Promise((ok) => setTimeout(ok, 20000)); return g.runner.ctx && g.runner.ctx.stageId; }, [m, st]); check(`${m}: its stage ${st} is on`, at === st, at); }
  const d0 = await E(() => window.__preview.drawn);
  await page.waitForFunction((d) => window.__preview.drawn >= d + 5, d0);
  // what one frame draws: draws and triangles by kind of object (the top of the list), for tuning
  const brk = await E(async () => {
    const P = window.__preview, r = P.three.renderer, orig = r.renderBufferDirect, rows = new Map();
    const kind = (o) => { let n = ''; for (let p = o; p && !n; p = p.parent) if (p.name && !/^(Scene|world)$/.test(p.name)) n = p.name; return (o.isInstancedMesh ? 'inst ' : o.isSkinnedMesh ? 'skin ' : '') + (n || o.type).replace(/[_-]?\d+$/, '').slice(0, 28); };
    r.renderBufferDirect = function (cam, scene, geo, mat, obj, group) {
      const k = kind(obj) + ' | ' + (mat.name || mat.type).slice(0, 20) + (cam.isOrthographicCamera ? ' (shadow)' : '');
      const n = geo.index ? geo.index.count : geo.attributes.position ? geo.attributes.position.count : 0;
      const range = group ? group.count : geo.drawRange.count;
      let tris = Math.min(n, range === Infinity ? n : range) / 3 * (obj.isInstancedMesh ? obj.count : 1);
      if (obj.isBatchedMesh) { tris = 0; for (let i = 0; i < obj._multiDrawCount; i++) tris += obj._multiDrawCounts[i] / 3; }      // a town's piece: only its squares in view are drawn
      const row = rows.get(k) || { draws: 0, tris: 0 }; row.draws++; row.tris += tris; rows.set(k, row);
      return orig.apply(this, arguments);
    };
    const d = P.drawn; await new Promise((ok) => { const w = () => (P.drawn > d ? ok() : requestAnimationFrame(w)); w(); });
    r.renderBufferDirect = orig;
    return [...rows.entries()].map(([k, v]) => ({ k, draws: v.draws, tris: Math.round(v.tris) })).sort((a, b) => b.draws - a.draws);
  });
  report.frame = brk;
  if (process.env.SPEED_MISSION) console.log('  (this frame is taken before the walk; ' + JSON.stringify(await E(() => { const g = window.__preview.game._game, s = window.__preview.state(); return { at: [+s.x_km.toFixed(3), +s.y_km.toFixed(3)], road_to_be_cut: g.sys.cuts.length, dark: !!g.sys.inDark, still_loading: window.__preview.streaming }; })) + ')');
  console.log('one frame: ' + brk.reduce((a, c) => a + c.draws, 0) + ' draws, ' + brk.reduce((a, c) => a + c.tris, 0) + ' triangles; by draws: ' + brk.slice(0, 14).map((r) => `${r.k} ${r.draws}/${Math.round(r.tris / 1000)}k`).join(' · '));
  console.log('  by triangles: ' + brk.slice().sort((a, b) => b.tris - a.tris).slice(0, 8).map((r) => `${r.k} ${r.draws}/${Math.round(r.tris / 1000)}k`).join(' · '));
  await page.mouse.move(430, 180);
  await E(() => { window.__speed.rec = true; window.__speed.drawn = []; window.__speed.long0 = window.__speed.long.length; window.__speed.js = []; });
  const posA = await E(() => window.__preview.state());
  await page.keyboard.down('KeyW');
  const wEnd = Date.now() + WALK_S * 1000;
  let turn = 0;
  const stats = [];
  while (Date.now() < wEnd) {
    await sleep(2500);
    if (++turn % 3 === 0) await E(() => window.__preview.look(140, 0));
    stats.push(await E(() => { const q = window.__preview.quality(), g = window.__preview.game && window.__preview.game._game, R = g && g.army && g.army.riders ? g.army.riders.api() : {}; return { calls: q.calls, tris: q.triangles, js: q.js, riders: Object.values(R).reduce((a, x) => a + x.now, 0), foes: g && g.sys ? g.sys.foes().length : 0 }; }));
  }
  await page.keyboard.up('KeyW');
  const w = await E(() => {
    const S = window.__speed; S.rec = false;
    const t = S.drawn; const dts = []; for (let i = 1; i < t.length; i++) dts.push(t[i] - t[i - 1]);
    const q = window.__preview.quality();
    return { dts, long: S.long.slice(S.long0), programs: window.__preview.three.renderer.info.programs.length, textures: window.__preview.three.renderer.info.memory.textures, buffer: q.buffer, pos: window.__preview.state() };
  });
  const dts = w.dts.slice().sort((a, b) => a - b);
  const pct = (p) => (dts.length ? Math.round(dts[Math.min(dts.length - 1, Math.floor(p * dts.length))]) : null);
  const avg = dts.length ? dts.reduce((a, c) => a + c, 0) / dts.length : null;
  const mean = (k) => Math.round(stats.reduce((a, c) => a + (c[k] || 0), 0) / Math.max(1, stats.length));
  if (process.env.SPEED_MISSION) { const top = (k) => Math.max(...stats.map((x) => x[k] || 0)); check('the stage keeps to the phone (99 draws, 495k triangles at most)', top('calls') <= 99 && top('tris') <= 495000, { draws: top('calls'), triangles: top('tris'), near_riders: top('riders'), foes: top('foes'), each: stats.map((x) => `${Math.round(x.tris / 1000)}k/${x.riders}/${x.foes}`).join(' '), army: await E(() => window.__preview.game.army().meshes) }); }
  report.walk = { seconds: WALK_S, frames: dts.length, fps: avg ? +(1000 / avg).toFixed(2) : 0, frame_ms: { avg: avg && Math.round(avg), p50: pct(0.5), p90: pct(0.9), p99: pct(0.99), max: dts.length ? Math.round(dts[dts.length - 1]) : null },
    long: { n: w.long.length, max: w.long.reduce((a, c) => Math.max(a, c[1]), 0) }, draws: mean('calls'), triangles: mean('tris'), js_ms: +(stats.reduce((a, c) => a + (c.js || 0), 0) / Math.max(1, stats.length)).toFixed(1),
    programs: w.programs, textures: w.textures, buffer: w.buffer, moved_m: Math.round(Math.hypot((w.pos.x_km - posA.x_km) * 1000, (w.pos.y_km - posA.y_km) * 1000)) };
  console.log(`walk ${WALK_S} s: ${report.walk.frames} frames, ${report.walk.fps} FPS, frame ms avg ${report.walk.frame_ms.avg} p50 ${report.walk.frame_ms.p50} p90 ${report.walk.frame_ms.p90} p99 ${report.walk.frame_ms.p99} max ${report.walk.frame_ms.max}`);
  console.log(`  draws ${report.walk.draws} · triangles ${report.walk.triangles} · JS ${report.walk.js_ms} ms/frame · shaders ${w.programs} · textures ${w.textures} · draw ${w.buffer.join('x')} · long tasks ${report.walk.long.n} (worst ${report.walk.long.max} ms) · walked ${report.walk.moved_m} m`);
  if (!process.env.SPEED_MISSION) check('the hero walked', report.walk.moved_m > (process.env.CI ? 1 : 5), report.walk.moved_m);   // a runner draws about one frame a second
  await page.screenshot({ path: path.join(OUT, `phone_walk${TAG}.png`) });
  // SPEED_PROBE=1: what each kind of thing costs a frame (the frame time with it hidden, standing still)
  if (process.env.SPEED_PROBE === '1') {
    const probe = await E(async () => {
      const P = window.__preview, sc = P.three.scene;
      const frames = async (n) => { const t = []; let d = P.drawn; while (t.length < n) { await new Promise((ok) => requestAnimationFrame(ok)); if (P.drawn !== d) { d = P.drawn; t.push(performance.now()); } } let s = 0; for (let i = 1; i < t.length; i++) s += t[i] - t[i - 1]; return s / (t.length - 1); };
      const groups = {
        ground: (o) => o.name === 'ground_layers' || o.name === 'ground',
        town: (o) => o.name === 'static', far_trees: (o) => o.name === 'trees', near_trees: (o) => o.name === 'near_trees',
        props: (o) => o.name === 'near_props', animals: (o) => o.name === 'near_animals', grass: (o) => o.name === 'ground_life',
        dressing: (o) => /^dress_/.test(o.name), sky: (o) => o.name === 'sky' || o.name === 'clouds',
        people: (o) => o.isSkinnedMesh || o.name === 'contact_shadow',
      };
      const out = { base: Math.round(await frames(8)) };
      for (const [k, f] of Object.entries(groups)) {
        const hid = []; sc.traverse((o) => { if (o.visible && f(o)) hid.push(o); });
        for (const o of hid) o.visible = false;
        out[k] = Math.round(await frames(6));
        for (const o of hid) o.visible = true;
      }
      return out;
    });
    report.probe = probe;
    console.log('frame ms with each hidden (base ' + probe.base + '): ' + Object.entries(probe).filter(([k]) => k !== 'base').map(([k, v]) => `${k} -${probe.base - v}`).join(' · '));
  }
  check('no page error while walking', !errs.length, errs.slice(0, 4));
  await ctx.close();
}

// the desktop look, to compare before and after (straight into play at the start, no people moving the picture much)
if (process.env.SPEED_SHOT) {
  const q = process.env.SPEED_SHOT;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage(); page.setDefaultTimeout(600000);
  const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/?q=${q}&title=0&mission=0&events=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 900000, polling: 500 });
  await page.evaluate(() => { window.__preview.face(0); window.__preview.setView('follow'); });
  const d0 = await page.evaluate(() => window.__preview.drawn);
  await page.waitForFunction((d) => window.__preview.drawn >= d + 4, d0);
  const f = path.join(OUT, `desktop_${q}${TAG}.png`);
  await page.screenshot({ path: f });
  const qq = await page.evaluate(() => { const x = window.__preview.quality(); return { calls: x.calls, triangles: x.triangles, programs: window.__preview.three.renderer.info.programs.length }; });
  report.desktop = { tier: q, ...qq, file: path.relative(HERE, f) };
  console.log(`desktop ${q}: draws ${qq.calls} · triangles ${qq.triangles} · shaders ${qq.programs} · ${report.desktop.file}`);
  check(`desktop ${q} without page errors`, !errs.length, errs.slice(0, 4));
  await ctx.close();
}
await browser.close(); server.close();

// against the baseline: the time to the title and the worst long task
const cur = { title_ms: report.load.marks.title, worst_long_ms: report.load.long.max, all_ms: report.load.marks.all, walk_fps: report.walk.fps };
report.summary = cur;
if (process.env.CI && !process.env.SPEED_STRICT) {
  // a GitHub runner is several times slower than the machine the baseline was measured on: report, don't compare
  console.log('CI: the numbers are reported, not compared with the baseline', JSON.stringify(cur));
} else if (process.env.SPEED_UPDATE === '1') {
  fs.writeFileSync(BASE_FILE, JSON.stringify({ tier: Q, note: 'node test_speed.mjs (SwiftShader, Pixel 7 landscape); SPEED_UPDATE=1 rewrites it', ...cur }, null, 1) + '\n');
  console.log('baseline written', cur);
} else if (fs.existsSync(BASE_FILE)) {
  const b = JSON.parse(fs.readFileSync(BASE_FILE, 'utf8'));
  check(`time to the title not worse than the baseline (${b.title_ms} ms + ${SLACK * 100} %)`, cur.title_ms <= b.title_ms * (1 + SLACK), { now: cur.title_ms, base: b.title_ms });
  check(`worst long task not worse than the baseline (${b.worst_long_ms} ms + ${SLACK * 100} %)`, cur.worst_long_ms <= b.worst_long_ms * (1 + SLACK) + 100, { now: cur.worst_long_ms, base: b.worst_long_ms });
} else console.log('no baseline yet (SPEED_UPDATE=1 writes one)');
fs.writeFileSync(path.join(OUT, `report${TAG}.json`), JSON.stringify(report, null, 1));
console.log(failed ? 'FAILED' : 'OK', JSON.stringify(cur));
process.exit(failed ? 1 : 0);
