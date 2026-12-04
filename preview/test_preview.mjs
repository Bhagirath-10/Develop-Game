// Automatic check of the review preview (preview/site) in a headless browser.
//   node preview/test_preview.mjs            (after: python3 preview/build_assets.py && npm run build)
// Starts a small static server, opens the page in Chromium (Playwright), waits for the world to load, takes
// screenshots, walks the hero forward for 3 s and checks he moved and stayed on the ground.
// The page runs at the quality tier PREVIEW_Q (default high: shadows, ambient occlusion, bloom, grass ...), so the
// screenshots show the full look even with software WebGL; the waits count rendered frames, not seconds.
// Writes preview/out/report.json and preview/out/*.png.  Exits with 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
fs.mkdirSync(OUT, { recursive: true });
const QUALITY = process.env.PREVIEW_Q || 'high';
const report = { started: new Date().toISOString(), quality: QUALITY, checks: [], errors: [], console: [], screenshots: [], steps: [] };
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(180000);         // software WebGL: one frame can take seconds, more on a busy machine
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') report.console.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('requestfailed', (r) => report.errors.push(`request failed: ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) report.errors.push(`HTTP ${r.status()}: ${r.url()}`); });

  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/?q=${QUALITY}`, { waitUntil: 'load' });
  const gl = await page.evaluate(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); return g ? g.getParameter(g.VERSION) + ' / ' + (g.getExtension('WEBGL_debug_renderer_info') ? g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) : '') : null; });
  check('webgl available', gl, gl);
  report.webgl = gl;
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 240000 });
  report.load_seconds = (Date.now() - t0) / 1000;
  const loadErr = await page.evaluate(() => window.__preview.errors.slice());
  check('page loaded without errors', loadErr.length === 0, loadErr);
  if (loadErr.length) throw new Error('load failed');
  await page.waitForFunction(() => window.__preview.frames > 5, null, { timeout: 60000 });

  const shot = async (name, note) => { const f = path.join(OUT, name); await page.screenshot({ path: f, timeout: 420000 }); report.screenshots.push({ file: path.relative(HERE, f), note }); report.steps.push({ t: Math.round((Date.now() - t0) / 1000), shot: name }); console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${name}`); };
  const frames = async (n) => { const f0 = await page.evaluate(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + n, { timeout: 240000 }); };
  report.render = await page.evaluate(() => window.__preview.quality());
  check(`quality tier ${QUALITY} in use`, report.render.tier === QUALITY, report.render);

  // 1. overview from above, and a low flight over the start like the tile renders
  await page.evaluate(() => window.__preview.setView('aerial'));
  await frames(3); await sleep(300);
  await shot('aerial.png', 'low flight over the start, from the south-west');
  await page.evaluate(() => window.__preview.setView('overview'));
  await frames(3); await sleep(500);
  await shot('overview.png', 'both tiles from above, looking north');

  // 2. third person behind the hero
  await page.evaluate(() => window.__preview.setView('follow'));
  await frames(4);
  await shot('hero.png', 'third person, behind the hero at the start');
  const s0 = await page.evaluate(() => window.__preview.state());
  report.start = s0;
  check('hero stands on the ground or a floor at the start', Math.abs(s0.y - s0.floor) < 0.1 && s0.y >= s0.ground - 0.05, { y: s0.y, floor: s0.floor, ground: s0.ground });
  check('people placed', s0.npcs.length >= 2, s0.npcs.map((n) => n.name));
  for (const n of s0.npcs) check(`${n.name} stands on the ground`, n.ground !== null && Math.abs(n.y - n.ground) < 0.15, { y: n.y, ground: n.ground });

  // 3. close-up of a person
  await page.evaluate(() => window.__preview.setView('npc', 0));
  await frames(3);
  await shot('npc.png', `close-up of ${s0.npcs[0] && s0.npcs[0].name}`);
  if (s0.npcs[1]) { await page.evaluate(() => window.__preview.setView('npc', 1)); await frames(3); await shot('npc2.png', `close-up of ${s0.npcs[1].name}`); }

  // 4. walk forward for 3 s (and at least 10 frames: with software WebGL a frame of the high tier takes seconds)
  await page.evaluate(() => window.__preview.setView('follow'));
  await frames(2);
  const fA = await page.evaluate(() => window.__preview.frames); const tA = Date.now();
  await page.keyboard.down('KeyW');
  await frames(3);
  await shot('walking.png', 'mid-walk, third person');
  await page.evaluate(() => window.__preview.setView('side'));
  await frames(2);
  await shot('walk_side.png', 'mid-walk, seen from the side (legs and arms swing)');
  await page.evaluate(() => window.__preview.setView('follow'));
  await page.waitForFunction(([f, t]) => window.__preview.frames >= f && Date.now() >= t, [fA + 10, tA + 3000], { timeout: 240000 });
  await page.keyboard.up('KeyW');
  const fB = await page.evaluate(() => window.__preview.frames); const tB = Date.now();
  await frames(3);
  const s1 = await page.evaluate(() => window.__preview.state());
  report.after_walk = s1;
  report.fps = Math.round(((fB - fA) / ((tB - tA) / 1000)) * 10) / 10;
  const moved = Math.hypot((s1.x_km - s0.x_km) * 1000, (s1.y_km - s0.y_km) * 1000);
  report.walked_m = Math.round(moved * 100) / 100;
  check('hero moved forward while W was held', moved > 1.0, { metres: report.walked_m, fps: report.fps, blocked: s1.blocked });
  check('hero still on the ground after walking', Math.abs(s1.y - s1.floor) < 0.1 && s1.y >= s1.ground - 0.05, { y: s1.y, floor: s1.floor, ground: s1.ground });
  await shot('after_walk.png', 'after 3 s of walking');
  // sound: the W key was the first gesture, so the audio context runs; the walk played footsteps on the ground kind
  const a1 = await page.evaluate(() => window.__preview.audio.state());
  report.audio_walk = { context: a1.context, step: a1.step, counts: a1.counts, bed: a1.bed, cpu_ms_per_frame: a1.cpu_ms_per_frame };
  check('sound: the audio context runs after the first key press', a1.context === 'running', a1.context);
  check('sound: footsteps played while walking', (a1.counts.step_hero || 0) >= 2 && !!a1.step, report.audio_walk);

  // 5. the moods of the time of day (T): morning gold, evening orange; then back to the afternoon
  for (const [i, name, note] of [[1, 'morning.png', 'morning: low gold sun from the east, dust in the air'], [3, 'evening.png', 'evening: low orange sun from the west, long shadows']]) {
    await page.evaluate((k) => window.__preview.setTime(k), i);
    await frames(3);
    await shot(name, note);
  }
  await page.evaluate(() => window.__preview.setTime(0));

  // 6. run across the tile border (fast travel) and check the ground on both sides meets
  const seam = await page.evaluate(() => {
    const out = [];
    for (let y = 9.05; y < 10; y += 0.1) out.push({ y, west: window.__preview.heightAtKm(8.9995, y), east: window.__preview.heightAtKm(9.0005, y) });
    return out;
  });
  const worst = Math.max(...seam.map((s) => (s.west === null || s.east === null ? 99 : Math.abs(s.west - s.east))));
  check('tiles t_08_09 and t_09_09 meet (ground height step at x = 9 km)', worst < 0.05, { worst_m: Math.round(worst * 1000) / 1000 });
  await page.evaluate(() => { window.__preview.teleportKm(8.985, 9.17); window.__preview.face(90); window.__preview.setView('follow'); });
  await frames(4);
  await shot('seam.png', 'standing at the border of the two tiles, looking east');
  const s2 = await page.evaluate(() => window.__preview.state());
  report.seam = s2;

  // 7. a market street of Hastinapura: village props (pipeline/props.py) placed by life_plan.py are drawn near the walker
  await page.evaluate(() => { window.__preview.teleportKm(8.981, 9.335); window.__preview.face(0); window.__preview.setView('follow'); });
  await frames(6);
  const s3 = await page.evaluate(() => window.__preview.state());
  report.street = { props: s3.props, propModels: s3.propModels, animals: s3.animals, animalModels: s3.animalModels, x_km: s3.x_km, y_km: s3.y_km };
  if (s3.propModels) check('street life: village props drawn round the walker in a market street', s3.props > 20, report.street);
  else console.log('skip  street life (no props in the manifest: build pipeline/props.py, then build_assets.py)');
  if (s3.animalModels) check('street life: village animals (cattle, goats, dogs, hens) near the walker, playing their clips', s3.animals > 0, report.street);
  const a3 = await page.evaluate(() => window.__preview.audio.state());
  report.audio_street = { bed: a3.bed, beds: a3.beds, voices: a3.voices, counts: a3.counts };
  check('sound: an ambience bed for the place and hour (a town murmur in the market street)', /^town:/.test(a3.bed || '') && a3.beds.town > 0.3, report.audio_street);
  check('sound: voices stay within the limit', a3.voices <= a3.maxVoices, { voices: a3.voices, max: a3.maxVoices });
  await shot('street.png', 'a market street of Hastinapura: stalls, pots, carts, sacks and animals near the walker');

  report.console_errors = report.console.filter((l) => l.startsWith('error'));
  check('no console errors', report.console_errors.length === 0 && report.errors.length === 0, [...report.console_errors, ...report.errors].slice(0, 10));
  report.renderer = s1.renderer;
  report.render = await page.evaluate(() => window.__preview.quality());
} catch (e) {
  report.errors.push(String(e && e.stack || e));
  check('test ran to the end', false, String(e));
} finally {
  failed = report.checks.some((c) => !c.ok);
  report.ok = !failed;
  report.finished = new Date().toISOString();
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  await browser.close();
  server.close();
  console.log(failed ? 'PREVIEW TEST FAILED' : 'PREVIEW TEST OK', '->', path.join(OUT, 'report.json'));
  process.exit(failed ? 1 : 0);
}
