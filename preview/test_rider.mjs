// People on a horse (src/game/player/riding.js): long clothes lie over the thighs and the horse's flanks, not through
// the horse, and the rider sits on its back.  A small page of its own (no town), about a minute: each rider on the horse
// standing, walking, trotting, galloping and in a jump; measured with the garment as it was made (before) and laid for
// riding (after), and photographed from both sides, the front and the back at 800 x 360.
//   SITE_DIR=<a site with assets> node test_rider.mjs        RIDERS=p_vasanti,p_bhanu (which), Q=phone|low|high, SHOTS=0
// Writes preview/out/rider/report.json and the pictures; exits with 1 on a failed check.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'rider');
fs.mkdirSync(OUT, { recursive: true });
const RIDERS = (process.env.RIDERS || 'p_vasanti,p_bhanu,p_sainik,o_bahu,yudhishthira').split(',');
const Q = process.env.Q || 'phone', SHOTS = process.env.SHOTS !== '0';
const R = { riders: {}, checks: [], errors: [] }; let failed = false;
const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };

const js = await build({ entryPoints: [path.join(HERE, 'test_rider_page.js')], bundle: true, format: 'esm', write: false, loader: { '.txt': 'text' }, logLevel: 'error',
  plugins: [{ name: 'workers', setup(b) { b.onResolve({ filter: /\.gen\.txt$/ }, (a) => (fs.existsSync(path.resolve(a.resolveDir, a.path)) ? null : { path: a.path, namespace: 'gen' })); b.onLoad({ filter: /.*/, namespace: 'gen' }, () => ({ contents: '', loader: 'text' })); } }] });
const server = await serve(0), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 800, height: 360 } })).newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => { R.errors.push(String(e)); console.log('PAGE ERROR', String(e)); });
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('console:', m.text()); else if (process.env.LOG) console.log(m.text()); });
  await page.route('**/rider.html*', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="rider.js"></script>' }));
  await page.route('**/rider.js', (r) => r.fulfill({ contentType: 'text/javascript', body: js.outputFiles[0].text }));
  await page.goto(`http://127.0.0.1:${port}/rider.html?q=${Q}&meshworkers=0`); await page.waitForFunction(() => window.lab);
  const E = (fn, a) => page.evaluate(fn, a);
  for (const id of RIDERS) {
    const r = R.riders[id] = await E((i) => window.lab.load(i), id); console.log(id, JSON.stringify(r));
    r.slices = await E(() => window.lab.slices()); check(`${id}: laid in slices within 100 frames when he is not the hero`, r.slices.frames < 100, r.slices);
    for (const after of [false, true]) for (const gait of ['stand', 'walk', 'trot', 'gallop', 'jump']) {
      const m = await E(([a, g]) => window.lab.measure(a, g), [after, gait]);
      (r[after ? 'after' : 'before'] || (r[after ? 'after' : 'before'] = {}))[gait] = m; console.log(' ', after ? 'after ' : 'before', gait.padEnd(6), JSON.stringify(m));
    }
    for (const [gait, m] of Object.entries(r.after)) {
      check(`${id} ${gait}: under 2 in 100 of the cloth in the horse, none deeper than 3 cm`, m.cloth_in_pct < 2 && m.deepest_cm < 3, { before: [r.before[gait].cloth_in_pct, r.before[gait].deepest_cm], after: [m.cloth_in_pct, m.deepest_cm] });
      check(`${id} ${gait}: the hem ends above the belly`, m.hem_over_belly_cm > 10, { before: r.before[gait].hem_over_belly_cm, after: m.hem_over_belly_cm });
      check(`${id} ${gait}: he sits on the back (within 6 cm)`, m.seat_cm.every((x) => Math.abs(x) < 6), { before: r.before[gait].seat_cm, after: m.seat_cm });
      check(`${id} ${gait}: his thighs are covered`, m.bare_thigh_pct < 12, { before: r.before[gait].bare_thigh_pct, after: m.bare_thigh_pct });
    }
    r.off = await E(() => window.lab.onAndOff());
    check(`${id}: covered on the way up, and off the horse his clothes are as they were made`, r.off.laid > 0 && r.off.back && r.off.shared && r.off.bareGoing.every((x) => x < 12), r.off);
    r.cost = await E(() => window.lab.cost()); check(`${id}: no draw call and no triangle more`, r.cost.after.calls <= r.cost.before.calls && r.cost.after.triangles <= r.cost.before.triangles, r.cost);
    // the light bodies of the phone and the coarse one he has some metres off; and an archer's clip, which stands side-on
    for (const far of [false, true]) {
      if (await E((f) => window.lab.far(f), far) === null && far) continue; const m = await E(() => window.lab.measure(true, 'gallop')), t = await E(() => window.lab.tears()), off = await E(() => (window.lab.measure(true, 'stand'), window.lab.standOff())), who = `${id} ${far ? 'far off' : 'near'}`;
      check(`${who}: his cloth is one sheet with one hem, no tears`, t <= 2, t);
      check(`${who}: his thighs are covered, no cloth in the horse`, m.bare_thigh_pct < 12 && m.cloth_in_pct < 2 && m.deepest_cm < 3, m);
      if (process.env.LOG) console.log('off', who, JSON.stringify(off), JSON.stringify(await E(() => window.lab.standOff(8))));
      if (SHOTS) for (const v of ['left', 'back', 'croup', 'rump']) { await E((v) => window.lab.show(true, v), v); await page.screenshot({ path: path.join(OUT, `${id}_${far ? 'far' : 'near'}_${v}.jpg`), type: 'jpeg', quality: 88 }); }
    }
    await E(() => window.lab.far(false)); await E(() => window.lab.clip('bow_hold')); const bow = await E(() => window.lab.measure(true, 'stand'));
    check(`${id} aiming a bow: his hips stay astride, his cloth lies as before`, bow.bare_thigh_pct < 12 && bow.cloth_in_pct < 2, bow); await E(() => window.lab.clip(null));
    if (SHOTS) for (const after of process.env.AFTER ? [true] : [false, true]) for (const view of (process.env.VIEWS || 'left,right,front,back').split(',')) {
      await E(([a, v, g]) => window.lab.show(a, v, g), [after, view, process.env.GAIT || 'stand']);
      await page.screenshot({ path: path.join(OUT, `${id}_${after ? 'after' : 'before'}_${view}.jpg`), type: 'jpeg', quality: 88 });
    }
  }
  check('no page errors', !R.errors.length, R.errors);
} finally { fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(R, null, 1)); await browser.close(); server.close(); }
console.log(failed || R.errors.length ? 'FAILED' : 'PASSED'); process.exit(failed || R.errors.length ? 1 : 0);
