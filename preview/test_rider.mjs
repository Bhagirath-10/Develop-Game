// People on a horse (src/game/player/riding.js): long clothes lie over the thighs and the horse's flanks, not through
// the horse, and the rider sits on its back.  A small page of its own (no town), about a minute: each rider on the horse
// standing, walking, trotting, galloping and in a jump; measured with the garment as it was made (before) and laid for
// riding (after), and photographed from both sides, the front and the back at 800 x 360.
//   SITE_DIR=<a site with assets> node test_rider.mjs        RIDERS=p_vasanti,p_bhanu (which), Q=phone|high, SHOTS=0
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
    for (const after of [false, true]) for (const gait of ['stand', 'walk', 'trot', 'gallop', 'jump']) {
      const m = await E(([a, g]) => window.lab.measure(a, g), [after, gait]);
      (r[after ? 'after' : 'before'] || (r[after ? 'after' : 'before'] = {}))[gait] = m; console.log(' ', after ? 'after ' : 'before', gait.padEnd(6), JSON.stringify(m));
    }
    if (SHOTS) for (const after of process.env.AFTER ? [true] : [false, true]) for (const view of (process.env.VIEWS || 'left,right,front,back').split(',')) {
      await E(([a, v, g]) => window.lab.show(a, v, g), [after, view, process.env.GAIT || 'stand']);
      await page.screenshot({ path: path.join(OUT, `${id}_${after ? 'after' : 'before'}_${view}.jpg`), type: 'jpeg', quality: 88 });
    }
  }
} finally { fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(R, null, 1)); await browser.close(); server.close(); }
console.log(failed || R.errors.length ? 'FAILED' : 'PASSED'); process.exit(failed || R.errors.length ? 1 : 0);
