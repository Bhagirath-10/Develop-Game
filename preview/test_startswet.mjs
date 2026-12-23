// The faded edges of the built tiles' roads (src/render/roadedge.js) on the real page: the west gate, the north gate, the
// fork before it, the road from the side and where two tiles meet; each picture without and with them, draws, triangles.
//   node preview/test_roadedge.mjs      (after: npm run build)     EDGE_Q=phone|low|high
// Writes preview/out/roadedge/ (roadedge_low/, roadedge_high/)report.json and the pictures; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'startswet' + (process.env.EDGE_Q && process.env.EDGE_Q !== 'phone' ? '_' + process.env.EDGE_Q : '')); fs.mkdirSync(OUT, { recursive: true });
const Q = process.env.EDGE_Q || 'phone', SLOW = process.env.CI ? 3 : 1;
const report = { started: new Date().toISOString(), tier: Q, checks: [], errors: [], numbers: {} }; let failed = 0;
const check = (what, ok, d) => { report.checks.push({ what, ok: !!ok, d }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 500) : ''}`); };
const info = (what, d) => { report.numbers[what] = d; console.log(`INFO ${what} ${JSON.stringify(d).slice(0, 900)}`); };
const server = await serve(Number(process.env.PORT || 0)), base = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: Q === 'phone', deviceScaleFactor: 1, serviceWorkers: 'block' });
const page = await ctx.newPage(); page.setDefaultTimeout(240000 * SLOW);
page.on('pageerror', (e) => { report.errors.push(String((e && e.stack) || e)); console.log('PAGE ERROR ' + e); });
page.on('console', (m) => { if (/GL_|shader|WebGLProgram/i.test(m.text()) && m.type() !== 'log' && !/Performance/.test(m.text())) { report.errors.push(m.text()); console.log('PAGE ERROR ' + m.text().slice(0, 1500)); } });
const open = async (mission) => { await page.goto(`${base}/?q=${Q}&title=0&mission=${mission}&events=0&dynres=0&step=${process.env.EDGE_STEP || 0}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 }); };
const E = (fn, a) => page.evaluate(fn, a);
const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
const hour = (h) => E((x) => window.__preview.game._game.setHour(x), h);
const look = (deg, pitch) => E(([d, p]) => { const s = window.__preview.game._game.state; s.camYaw = s.yaw = Math.PI - (d * Math.PI) / 180; s.camPitch = p; }, [deg, pitch]);
const go = async (x, y, deg, pitch = -0.16) => {
  for (let i = 0; i < 2; i++) { await E(([a, b]) => window.__preview.teleportKm(a, b), [x, y]); await E(([a, b, dg]) => { const v = window.__preview, g = v.game && v.game._game; if (g && g.kmToF0) g.placeHero(g.onGround(g.kmToF0({ x: a, y: b })), Math.PI - (dg * Math.PI) / 180); }, [x, y, deg]); await look(deg, pitch); await frames(2); await E(([a, b]) => window.__preview.land.ready(a, b), [x, y]); }
  await frames(12); await page.waitForTimeout(600); await frames(2);
};
const least = () => E(async () => { const v = window.__preview; let f = v.frames, n = 0, calls = 1e9, tris = 1e9; const t0 = performance.now(); while (n < 6) { await new Promise((r) => requestAnimationFrame(r)); if (v.frames === f) continue; f = v.frames; n++; const q = v.quality(); calls = Math.min(calls, q.calls); tris = Math.min(tris, q.triangles); } return { calls, tris, ms: Math.round((performance.now() - t0) / 6) }; });
const shot = (name) => page.screenshot({ path: path.join(OUT, name + '.png'), timeout: 300000 });




// two scene starts beside the Hindon: the place itself, and the free spot that lay in the river (3.1 m east, 10.6 m toward the
// water) without and with dryStart
for (const [name, id, m] of [['tow_start', 'loc_hindon_tow_start', 'ch04_prep_hide_the_boat'], ['river_watch', 'loc_hindon_river_watch', 'ch04_deed_the_tunnel']]) {
  await open(m); await frames(6);
  const at = () => E(() => { const g = window.__preview.game._game, h = g.heroF0(), km = g.f0ToKm(h); return { over: +((g.ground(h) ?? 9) - 0.65).toFixed(2), km: [+km.x.toFixed(4), +km.y.toFixed(4)] }; });
  const km = await E((i) => { const g = window.__preview.game._game, a = g.sys.ctx.resolveLocation(i); return [a.x, a.y]; }, id); info(name + ' place', km);
  for (const kind of ['place', 'before', 'after']) {
    await go(km[0], km[1], 200, -0.3);
    const r = await E(([i, k]) => { const g = window.__preview.game._game, free = g.free; let n = 0; const p = g.kmToF0(g.sys.ctx.resolveLocation(i)), bad = p.clone(); bad.x += 3.1; bad.z += 10.6; if (k !== 'place') g.free = function (...a) { return n++ ? free.apply(this, a) : bad.clone(); }; try { if (k === 'before') g.placeHero(g.onGround(bad), Math.PI); else g.sys.startAt(i, -1); } finally { g.free = free; } const h = g.heroF0(); return { moved: +Math.hypot(h.x - (k === 'place' ? p.x : bad.x), h.z - (k === 'place' ? p.z : bad.z)).toFixed(2), asked: n }; }, [id, kind]);
    const s0 = await at(); await look(180, -0.35); await frames(14); info(`${name} ${kind}`, { ...r, s0, now: await at() }); await shot(`${name}_${kind}`); if (kind !== 'before') check(`${name} ${kind}: on dry ground`, s0.over >= 0.45, s0);
  }
}
check('no page errors', !report.errors.length, report.errors); await browser.close(); server.close(); console.log(failed ? 'FAILED' : 'PASSED'); process.exit(failed ? 1 : 0);
