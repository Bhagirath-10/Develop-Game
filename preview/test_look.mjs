// The look, before and after: the same camera shots on the desktop (high tier, 1280 x 720) and the phone tier (a Pixel 7
// held sideways), drawn from one or two copies of the page, saved side by side in out/look/.
//   node test_look.mjs                                  (this page only: out/look/<tier>_<shot>.png)
//   LOOK_BEFORE=<site folder> node test_look.mjs        (also that copy: out/look/<tier>_<shot>_ab.png, before | after)
//   LOOK_TAG=before LOOK_SITE=<site folder> node test_look.mjs   (that copy's pictures named _before, for a later run to pair with)
// Env: LOOK_TIERS=high,phone0 (which tiers; phone0 / phone1: the phone tier at that step, phone: the step the GPU gets), LOOK_SHOTS=start,field,huts (which shots), LOOK_TIME=afternoon|morning|noon|evening|night
// (each shot's time of day is its own unless this is set).  The HUD is hidden in the pictures (only the world counts).
//      LOOK_AT=name/x/y/deg/time[/scan|/air],...  (spots of your own instead of the shots; air: from 120 m up; scan: turns a full round there and takes the heaviest
//      look; each line also has the textures, geometries, script memory and the seconds until the ground, houses and trees were there)
// Fails (exit 1) on a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'look');
fs.mkdirSync(OUT, { recursive: true });
const TIERS = (process.env.LOOK_TIERS || 'high,phone0').split(',');
// x_km, y_km, compass direction the camera looks, time of day, camera pitch, distance behind the hero
const SHOTS = {
  start: { x: 8.68, y: 9.28, deg: 0, time: 'afternoon' },
  field: { x: 8.66, y: 9.24, deg: 200, time: 'evening' },
  huts: { x: 8.70, y: 9.30, deg: 60, time: 'morning' },
};
for (const a of (process.env.LOOK_AT || '').split(',').filter(Boolean)) { const [n, x, y, deg, time, scan] = a.split('/'); SHOTS[n] = { x: +x, y: +y, deg: +deg, time: time || 'afternoon', scan: scan === 'scan', air: scan === 'air', own: true }; }
if (process.env.LOOK_AT) for (const n of Object.keys(SHOTS)) if (!SHOTS[n].own) delete SHOTS[n];
const NAMES = (process.env.LOOK_SHOTS || Object.keys(SHOTS).join(',')).split(',');
let failed = false;
const check = (what, ok, detail) => { if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`); };

// one server per copy of the page (serve.mjs reads SITE_DIR when it starts)
function server(dir) {
  return new Promise((ok, no) => {
    const env = { ...process.env }; if (dir) env.SITE_DIR = dir; else delete env.SITE_DIR;
    const port = 20000 + Math.floor(Math.random() * 20000);
    const q = spawn(process.execPath, [path.join(HERE, 'serve.mjs'), String(port)], { env, stdio: ['ignore', 'pipe', 'inherit'] });
    q.stdout.once('data', () => ok({ port, stop: () => q.kill() }));
    q.on('error', no);
  });
}

const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sites = [[process.env.LOOK_TAG || 'after', process.env.LOOK_SITE || null]];
if (process.env.LOOK_BEFORE) sites.unshift(['before', process.env.LOOK_BEFORE]);
const files = {};
for (const [tag, dir] of sites) {
  const srv = await server(dir);
  for (const tier of TIERS) {
    const phone = tier.startsWith('phone'), q = phone ? 'phone' + (tier.length > 5 ? '&step=' + tier.slice(5) : '') : tier;
    const ctx = phone ? await browser.newContext({ ...playwright.devices['Pixel 7 landscape'] }) : await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage(); page.setDefaultTimeout(900000);
    const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    const t0 = Date.now();
    await page.goto(`http://127.0.0.1:${srv.port}/?q=${q}&title=0&mission=0&events=0&townlife=0&dynres=0`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 900000, polling: 500 });
    await page.waitForFunction(() => !window.__preview.streaming, null, { timeout: 900000, polling: 500 });
    await page.addStyleTag({ content: 'body > *:not(#view) { display: none !important; }' });
    console.log(`${tag} ${tier}: in play after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    for (const name of NAMES) {
      const s = SHOTS[name];
      await page.evaluate(({ s, time }) => {
        const P = window.__preview, i = ['afternoon', 'morning', 'noon', 'evening', 'night'].indexOf(time);
        if (i >= 0) P.setTime(i);
        P.placeKm(s.x, s.y, null, s.deg); P.setView(s.air ? 'aerial' : 'follow');
      }, { s, time: process.env.LOOK_TIME || s.time });
      // the tiles and the near trees round the new place, then the camera settled
      const t1 = Date.now(); let load = null;
      if (s.own) {        // (the ground, built or of the land, and the pieces of the map round it; the towns come one in a quarter of a second; then he is put there once more, on the floor that came)
        await page.evaluate(({ x, y }) => window.__preview.land && window.__preview.land.ready(x, y), s); await page.waitForTimeout(500);
        await page.waitForFunction(() => !window.__preview.streaming, null, { timeout: 300000, polling: 500 }).catch(() => console.log(`  ${name}: the ground was not there after 300 s`));
        load = ((Date.now() - t1) / 1000).toFixed(0); await page.waitForTimeout(8000); await page.evaluate((s) => window.__preview.placeKm(s.x, s.y, null, s.deg), s);
      }
      for (let k = 0; k < 3; k++) { const d0 = await page.evaluate(() => window.__preview.drawn); await page.waitForFunction((d) => window.__preview.drawn >= d + 6, d0); }
      const f = path.join(OUT, `${tier}_${name}_${tag}.png`);
      await page.screenshot({ path: f });
      (files[`${tier}_${name}`] ||= {})[tag] = f;
      const num = () => page.evaluate(() => { const x = window.__preview.quality(), m = x.memory; return { calls: x.calls, tris: x.triangles, tex: m.textures, geo: m.geometries, heap: m.heapMB, tiles: m.tiles, js: x.js }; });
      let q = await num(); if (s.scan) for (let a = 45; a < 360; a += 45) { await page.evaluate(({ s, a }) => { const P = window.__preview; P.placeKm(s.x, s.y, null, s.deg + a); }, { s, a }); const d0 = await page.evaluate(() => window.__preview.drawn); await page.waitForFunction((d) => window.__preview.drawn >= d + 4, d0); const w = await num(); if (w.tris > q.tris) q = { ...w, calls: Math.max(w.calls, q.calls) }; }
      console.log(`  ${name}: draws ${q.calls} triangles ${q.tris} -> ${path.relative(HERE, f)}${s.own ? ` | textures ${q.tex} geometries ${q.geo} script ${q.heap} MB, pieces ${q.tiles}, js ${q.js} ms, there after ${load} s` : ''}`);
    }
    check(`${tag} ${tier} without page errors`, !errs.length, errs.slice(0, 3));
    await ctx.close();
  }
  srv.stop();
}
await browser.close();

// before | after, side by side, when both pictures are there (from this run or an earlier one with LOOK_TAG=before)
{
  const sharp = require('sharp');
  for (const k of Object.keys(files)) {
    const v = { before: path.join(OUT, `${k}_before.png`), after: path.join(OUT, `${k}_after.png`) };
    if (!fs.existsSync(v.before) || !fs.existsSync(v.after)) continue;
    const a = await sharp(v.before).metadata();
    const w = Math.min(a.width, 1280), h = Math.round(a.height * w / a.width);
    const [A, B] = await Promise.all([v.before, v.after].map((f) => sharp(f).resize(w, h).toBuffer()));
    await sharp({ create: { width: w * 2 + 8, height: h, channels: 3, background: '#000' } })
      .composite([{ input: A, left: 0, top: 0 }, { input: B, left: w + 8, top: 0 }]).png().toFile(path.join(OUT, `${k}_ab.png`));
    console.log(`side by side: out/look/${k}_ab.png`);
  }
}
console.log(failed ? 'FAILED' : 'OK');
process.exit(failed ? 1 : 0);
