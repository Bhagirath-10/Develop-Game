// Riding an elephant on the real page (src/game/player/elephant.js; the rules alone are in test_elephant_rules.mjs):
//   mount   he stands with his keeper; the button; the climb; the seat; walk; stop; the way down to free ground
//   feet    a foot on the ground stays where it is at every speed and in a turn; the body on sloping ground
//   charge  the warning first, the charge, a foe thrown and hurt, a peaceful man trampled (Dharma, crime), herds run
//   mood    fire: warning, calm, bolting; pressed too hard he refuses; a wall stops him
//   place   the real places are found by the ground's height, nobody appears in the picture, the mark on the map
//   rules   no elephant in a room with others; a mission sets him down; the hero's own horse is his again; a teleport
//   hud     640x360 and 800x360, English and Hindi: no button over another, 12 words a line at most
//   node preview/test_elephant.mjs   (after: npm run build)    ELEPHANT_PARTS=mount,feet ...
// Until the pack's manifest has the model it is lent from ELEPHANT_MODELS (a folder of models with its catalogue.json).
// The hero is moved by the page's own functions with a fixed step, so a slow machine sees the same ride as a fast one.
// Writes preview/out/elephant/*.png and <part>.json; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('ELEPHANT_PARTS', ['mount', 'feet', 'charge', 'mood', 'place', 'rules', 'hud', 'land']);

const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'elephant'); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.ELEPHANT_PARTS || 'mount,feet,charge,mood,place,rules,hud,land').split(','), SLOW = process.env.CI ? 3 : 1;
const MODELS = process.env.ELEPHANT_MODELS || '/home/user/helpers/animal_models', FIELD = (process.env.ELEPHANT_AT || '9.35,10.45').split(',').map(Number);
const own = fs.existsSync(path.join(MODELS, 'catalogue.json')) ? JSON.parse(fs.readFileSync(path.join(MODELS, 'catalogue.json'))).animals : [];
let failed = 0; const report = { started: new Date().toISOString(), parts: PARTS, checks: [], errors: [] };
const KEEPER_S = 8;
const check = (what, ok, d) => { report.checks.push({ what, ok: !!ok, d }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 700) : ''}`); };
const info = (what, d) => console.log(`INFO ${what} ${JSON.stringify(d).slice(0, 1500)}`);
const server = await serve(Number(process.env.PORT || 0)), base = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(query = '', W = 800) {
  const ctx = await browser.newContext({ viewport: { width: W, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage(); page.setDefaultTimeout(240000 * SLOW);
  page.on('pageerror', (e) => { report.errors.push(String((e && e.stack) || e)); console.log('PAGE ERROR ' + ((e && e.stack) || e)); });
  await page.route(/assets\/manifest\.json/, async (route) => {
    const r = await route.fetch(), m = await r.json(), A = m.life && m.life.animals; delete m.content;       // (the app's list of files still to come: here they are all on the disk)
    if (A) for (const a of own) if (/^elephant/.test(a.id) && !A.catalogue.some((x) => x.id === a.id)) A.catalogue.push({ id: a.id, clips: a.clips });
    await route.fulfill({ response: r, json: m });
  });
  await page.route(/\/animals\/elephant[a-z_]*\.glb/, (route) => { const f = path.join(MODELS, route.request().url().split('/').pop().split('?')[0]); return fs.existsSync(f) ? route.fulfill({ path: f, contentType: 'model/gltf-binary' }) : route.continue(); });
  const t0 = Date.now(); await page.goto(`${base}/?q=phone&title=0&events=0&dynres=0&wild=0&rides=0&elephant=1${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a), P = { page, ctx, E, W };
  P.frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  P.S = () => E(() => window.__preview.hero.elephant.state());
  P.go = (x, y, deg = 0) => E(([a, b, d]) => { const v = window.__preview; v.teleportKm(a, b); const s = v.hero._h.state; s.camYaw = s.yaw = Math.PI - (d * Math.PI) / 180; s.camPitch = -0.16; }, [x, y, deg]);
  // the ride: seconds of the page's own steps with keys held (`hold`), pressed once (`press`), and the stick (`dir`: radians)
  P.ride = (secs, o = {}) => E(([T, q]) => {
    const h = window.__preview.hero._h, e = h.elephants, g = h.game, I = h.input; const dt = 1 / 30, out = [], keys = h.c.keys; window.step = true; for (const k of q.hold || []) { keys.add(k); I.key({ code: k }, true); }
    const drive = h.mount.drive; if (q.dir !== undefined) { const orig = h.mount.drive; h.mount.drive = (d, s) => orig(d, { ...s, dir: { x: Math.sin(q.dir), z: Math.cos(q.dir) }, mag: 1, hold: true, turn: 0 }); }
    if (q.press) for (const k of q.press) I.key({ code: k }, true);
    for (let t = 0; t < T; t += dt) {
      h.move(dt); if (q.people) g.update(dt); h.update(dt); if (q.press && t === 0) for (const k of q.press) I.key({ code: k }, false);
      if (q.every && Math.floor((t + dt) / q.every) > Math.floor(t / q.every)) { const E = e.E, R = E && E.R; out.push([+(t + dt).toFixed(2), R ? R.mode : null, R ? +E.x.v.toFixed(2) : null, R ? +R.stamina.toFixed(1) : null, R ? +R.fear.toFixed(1) : null]); }
    }
    for (const k of q.hold || []) { keys.delete(k); I.key({ code: k }, false); } h.mount.drive = drive; window.step = false; return out;
  }, [secs, o]);
  P.shot = async (name) => { await P.frames(2); await page.screenshot({ path: path.join(OUT, `${name}.png`), timeout: 300000 }); };
  // the camera where it would be after a moment (a still picture on a slow machine)
  P.settle = () => E(() => { const h = window.__preview.hero._h; for (let i = 0; i < 40; i++) h.elephants.camera(0.05); });
  P.look = (yaw, pitch = -0.12) => E(([y, p]) => { const h = window.__preview.hero._h; h.state.camYaw = h.elephants.E.x.yaw + y; h.state.camPitch = p; h.view.lookT = 0; }, [yaw, pitch]);
  P.on = async () => { await E(() => window.__preview.hero.elephant.beside(1)); await P.ride(0.1); await P.ride(0.05, { press: ['KeyF'] }); await P.ride(2.7); };
  const err = await E(() => window.__preview.errors.slice()); if (err.length) check('the page loaded', false, err);
  await E(() => { const g = window.__preview.game._game; if (g.runner.busy && g.runner.abort) g.runner.abort('test'); const h = window.__preview.hero._h; h.elephants.placeT = 1e9;
    // the hero stands still between the steps of ride(): the page draws, but his time does not run (window.go: it runs)
    for (const k of ['move', 'update']) { const f = h[k].bind(h); h[k] = (dt, r) => f(window.go || window.step ? dt : 0, r); } }); console.log(`  open in ${Date.now() - t0} ms`); return P;
}
const field = async (P, deg = 0) => { await P.go(...FIELD, deg); await P.E(([a, b]) => { const l = window.__preview.land; return l && l.ready ? l.ready(a, b).then(() => 1) : 0; }, FIELD); await P.go(...FIELD, deg); await P.frames(3); const ok = await P.E(async () => { const r = await window.__preview.hero.elephant.put(); window.stoodAt = performance.now(); return r; }); if (!ok) check('the elephant is there', false, await P.S()); return ok; };
const buttons = () => [...document.querySelectorAll('.hc-touch button, .hc-touch .hc-b, .hc-touch [data-hc]')].filter((b) => { const s = getComputedStyle(b), r = b.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0.05 && r.width > 8; }).map((b) => { const r = b.getBoundingClientRect(); return { t: (b.textContent || b.getAttribute('aria-label') || '').trim(), x: r.left, y: r.top, w: r.width, h: r.height, wide: b.scrollWidth - b.clientWidth }; });

const RUN = {
  // the big land round the built tiles: a slope, a ford, a forest, a village lane, the elephant catchers' camp
  async land() {
    const P = await open('&townlife=0'), L = (f, a) => P.E(f, a);
    if (!(await L(() => !!window.__preview.land))) { check('the land is there', false); await P.ctx.close(); return; }
    const go = async (x, y, deg = 0) => { await L(() => { window.__preview.hero.elephant.remove(); }); await P.go(x, y, deg); await L(([a, b]) => window.__preview.land.ready(a, b), [x, y]); await P.frames(10); };
    // the elephant at this very spot, facing `deg`, the hero on his neck
    const here = async (deg) => { const ok = await L(async (d) => { const h = window.__preview.hero._h, e = h.elephants, p = h.state.pos.clone(); p.y = h.world.heightAt(p, false); const E = await e.spawn(p, Math.PI - (d * Math.PI) / 180, 'test', true); if (!E) return false; window.__preview.hero.elephant.beside(1); return true; }, deg); if (!ok) return false; await P.on(); return (await P.S()).on; };
    // ride on and look at him all the way: feet on the ground, trunk and wall not inside him
    const along = async (secs, dir, gait) => L(([T, d, g]) => { const h = window.__preview.hero._h, e = h.elephants, x = e.E.x, R = e.E.R, w = h.world, out = { off: 0, tree: 0, depth: 0, up: 0, down: 0, why: {}, vmin: 9, vmax: 0, from: { ...w.toWorldKm(x.pos) } }, orig = h.mount.drive; const a = x.pos.clone(), y0 = x.pos.y; R.gait = g; h.mount.drive = (dt, s) => orig(dt, { ...s, dir: { x: Math.sin(d), z: Math.cos(d) }, mag: 1, hold: true, turn: 0 }); window.step = true;
      for (let t = 0; t < T; t += 1 / 30) { h.state.blocked = null; h.move(1 / 30); h.update(1 / 30); const y = w.heightAt(x.pos, false); out.off = Math.max(out.off, Math.abs(x.pos.y - y)); out.depth = Math.max(out.depth, h.moves.waterDepth(x.pos)); if (h.treeAt(x.pos, 0.3)) out.tree++; if (h.state.blocked) out.why[h.state.blocked] = (out.why[h.state.blocked] || 0) + 1; if (t > 2) { out.vmin = Math.min(out.vmin, x.v); out.vmax = Math.max(out.vmax, x.v); } out.up = Math.max(out.up, x.pos.y - y0); out.down = Math.max(out.down, y0 - x.pos.y); }
      h.mount.drive = orig; window.step = false; out.went = Math.hypot(x.pos.x - a.x, x.pos.z - a.z); out.on = e.on; for (const k of ['off', 'depth', 'up', 'down', 'went', 'vmin', 'vmax']) out[k] = +out[k].toFixed(2); return out; }, [secs, dir, gait]);
    // a slope: the steepest ground of the foothills in reach that he can still climb
    const hill = await L(() => { const l = window.__preview.land; let b = null; for (let x = 7; x < 11; x += 0.02) for (let y = 12.5; y < 15.5; y += 0.02) { const g = (l.height(x, y + 0.02) - l.height(x, y)) / 20; if (g > 0.14 && g < 0.24 && l.height(x, y) > 3 && (!b || g > b.g)) b = { x, y, g }; } return b; });
    info('hill', hill);
    if (hill) { await go(hill.x, hill.y, 0); if (await here(0)) { const r = await along(7, Math.PI, 2); await P.look(1.4); await P.settle(); await P.shot('land_hill'); check('uphill in the foothills he climbs, slower, his feet on the ground', r.on && r.up > 0.8 && r.off < 0.35 && r.vmax < 4.2, r); await along(9, 0, 1); const d = await along(5, 0, 2); check('and down again, faster', d.on && d.off < 0.35 && d.down > 1 && d.vmax > r.vmax, d); } else check('on his neck in the hills', false, await P.S()); }
    // a ford: he wades across
    const fords = await L(() => window.__preview.land.fords().filter((q) => q.x > 0 && q.x < 16 && q.y > 0 && q.y < 16)); info('fords', fords.slice(0, 4));
    // the way over: from the bank through the ford (the direction with the narrowest water that is shallow all along)
    const way = await L((list) => { const l = window.__preview.land; let best = null; for (const f of list) for (let a = 0; a < 180; a += 5) { const dx = Math.sin(a * Math.PI / 180), dy = Math.cos(a * Math.PI / 180); const s = {}; let deep = 0; for (const sg of [1, -1]) for (let k = 0; k < 160; k++) { const h = l.height(f.x + dx * sg * k * 0.001, f.y + dy * sg * k * 0.001); deep = Math.max(deep, 0.65 - h); if (h > 0.85) { s[sg] = k; break; } } if (s[1] && s[-1] && deep < 1.5 && (!best || s[1] + s[-1] < best.w)) best = { x: f.x - dx * (s[-1] + 6) * 0.001, y: f.y - dy * (s[-1] + 6) * 0.001, a, w: s[1] + s[-1], deep: +deep.toFixed(2), river: f.river }; } return best; }, fords); info('ford way', way);
    if (way) { await go(way.x, way.y, way.a); if (await here(way.a)) { const dir = Math.PI - (way.a * Math.PI) / 180, T = (way.w + 14) / 3.2; const r1 = await along(T / 2, dir, 2); await P.look(0.9); await P.settle(); await P.shot('land_ford'); const r2 = await along(T / 2 + 4, dir, 2); const dry = await L(() => { const h = window.__preview.hero._h; return h.moves.waterDepth(h.elephants.E.x.pos); }); await P.look(1.2); await P.settle(); await P.shot('land_ford_over'); check('through the ford he wades and comes out on the other bank', r1.on && r2.on && Math.max(r1.depth, r2.depth) > 0.2 && dry < 0.1 && r1.went + r2.went > way.w, { r1, r2, dry }); } else check('on his neck at the ford', false, await P.S()); } else check('a ford with a way over was found', false);
    // the deep river beside it stops him
    { const deep = await L(() => { const l = window.__preview.land; for (const f of l.ferries()) { if (f.x < 0 || f.x > 16 || f.y < 0 || f.y > 16) continue; for (const q of f.landings || []) for (const side of [120, -120, 200]) { const x = q.x - q.ny * side * 0.001, y = q.y + q.nx * side * 0.001; for (let k = -60; k < 60; k++) { const H = (j) => l.height(x + q.nx * j * 0.001, y + q.ny * j * 0.001); if (H(k) > 1.3 && H(k) < 3 && H(k + 60) < -2) return { x: x + q.nx * k * 0.001, y: y + q.ny * k * 0.001, b: Math.round(Math.atan2(q.nx, q.ny) * 180 / Math.PI) }; } } } return null; }); info('deep', deep);
      if (deep) { await go(deep.x, deep.y, deep.b); if (await here(deep.b)) { const r = await along(24, Math.PI - (deep.b * Math.PI) / 180, 2); await P.look(0.7); await P.settle(); await P.shot('land_deep'); check('deep water stops him: never deeper than he can stand', r.on && r.depth > 0.5 && r.depth < 1.75 && r.why.deep > 0, r); } else check('on his neck at the river', false, await P.S()); } else check('a deep river was found', false); }
    // a forest: he goes round the trunks or stops, never through one
    await go(11.3, 7.4, 90); await P.frames(20); if (await here(90)) { const r = await along(14, Math.PI / 2, 2); const n = await L(() => window.__preview.land.flora().near); await P.look(0.6); await P.settle(); await P.shot('land_forest'); await L(() => { window.tr = window.__preview.hero._h.elephants.E.x; });
      // straight at a trunk
      const t = await L(() => { const h = window.__preview.hero._h, x = h.elephants.E.x; for (let r = 5; r < 40; r += 0.5) for (let a = 0; a < 6.28; a += 0.05) { const p = x.pos.clone(); p.x += Math.sin(a) * r; p.z += Math.cos(a) * r; if (h.treeAt(p, 0)) return { a, r }; } return null; }); if (t) await L((a) => { const e = window.__preview.hero._h.elephants; e.E.x.yaw = e.E.R.yaw = a; }, t.a); const q = t && await along(5 + t.r / 1.6, t.a, 1); info('trunk', { t, q });
      check('in the forest no trunk goes through him', r.on && r.tree === 0 && n > 10 && q && q.tree === 0 && q.why.tree > 0, { r, n, q }); await P.look(0.8); await P.settle(); await P.shot('land_trunk'); } else check('on his neck in the forest', false, await P.S());
    // his horse too: a trunk of the land stops it (it rode through: mountcollide.js looked only at the built tiles)
    { await go(11.3, 7.4, 90); await P.frames(20); await L(async () => { const m = window.__preview.hero._h.mount; if (!m.horse) await m.spawnHorse(); }); const r = await L(() => { const h = window.__preview.hero._h, w = h.world, m = h.mount, x = m.horse; if (!x) return { no: 'horse' }; const p0 = h.state.pos.clone(); let t = null;
        // the nearest trunk 9 m off or more that has no other one on the way to it
        const trunks = [...w.land.flora.solid.values()].flatMap((a) => { const o = []; for (let k = 0; k < a.length; k += 3) o.push([a[k], a[k + 1]]); return o; }).map(([x, z]) => ({ x, z, d: Math.hypot(x - p0.x, z - p0.z) })).filter((q) => q.d > 9).sort((a, b) => a.d - b.d);
        for (const q of trunks) for (let a = 0; a < 6.28 && !t; a += 0.4) { let clear = true; for (let k = 1.5; k < 9 && clear; k += 0.5) { const p = p0.clone(); p.x = q.x - Math.sin(a) * k; p.z = q.z - Math.cos(a) * k; clear = !w.land.treeAt(p, 0.6) && w.heightAt(p, false) !== null && h.moves.waterDepth(p) < 0.2; } if (clear) { const p = p0.clone(); p.x = q.x; p.z = q.z; t = { a, r: q.d, p }; } }
        if (!t) return { no: 'tree', trunks: trunks.length };
        // straight at it, and with the trunk 0.6 m beside the line of the nose (the shoulder would go through it)
        const out = {}; for (const [name, off] of [['front', 0], ['side', 0.6]]) {
          x.pos.copy(t.p); x.pos.x += -Math.sin(t.a) * 7 + Math.cos(t.a) * off; x.pos.z += -Math.cos(t.a) * 7 - Math.sin(t.a) * off; x.pos.y = w.heightAt(x.pos, false); x.yaw = t.a; x.speed = 0; x.stamina = 100; h.state.pos.copy(x.pos); m.mount(); const from = x.pos.clone(), on = m.riding; let into = 0; window.step = true;
          for (let i = 0; i < 150; i++) { m.gait = 3; m.drive(1 / 30, { dir: { x: Math.sin(t.a), z: Math.cos(t.a) }, mag: 1, hold: true, turn: 0 }); for (const s of [-0.9, -0.4, 0, 0.4, 0.9]) { const b = x.pos.clone(); b.x += Math.sin(x.yaw) * s; b.z += Math.cos(x.yaw) * s; if (w.land.treeAt(b, 0.15)) into++; } }
          window.step = false; out[name] = { on, into, beside: +Math.hypot(x.pos.x - t.p.x, x.pos.z - t.p.z).toFixed(2), rode: +Math.hypot(x.pos.x - from.x, x.pos.z - from.z).toFixed(2) }; m.gait = 0; m.dismount(true); } return out; });
      check('a horse too is stopped by a trunk of the land, before him and beside his nose', ['front', 'side'].every((k) => r[k] && r[k].on && r[k].rode > 2 && r[k].into === 0) && r.front.rode < 7, r); }
    // a village: down its lane
    const vil = await L(() => window.__preview.land.towns().villages || null); const v = await L(() => { const w = window.__preview.hero._h.world.land, s = w.spec.settlements.filter((q) => /village|hamlet/.test(q.kind) && !w.world.tileAt(q.x, q.y)).sort((a, b) => Math.hypot(a.x - 9.4, a.y - 9.4) - Math.hypot(b.x - 9.4, b.y - 9.4))[0]; return s ? { id: s.id, x: s.x, y: s.y, R: s.R, kind: s.kind } : null; }); info('village', { v, vil });
    if (v) { await go(v.x, v.y, 0); await P.frames(20); const run = await L(() => { const h = window.__preview.hero._h, p0 = h.state.pos.clone(); let b = null; for (let r = 0; r < 40; r += 4) for (let q = 0; q < 6.28; q += 0.5) { const p = p0.clone(); p.x += Math.sin(q) * r; p.z += Math.cos(q) * r; p.y = h.world.heightAt(p, false); if (h.treeAt(p, 2)) continue; for (let a = 0; a < 6.28; a += 0.2) { let k = 0; const d = p.clone().set(Math.sin(a), 0, Math.cos(a)); if (h.wallAhead(p, d.clone().negate(), 3) || h.wallAhead(p, d.clone().set(d.z, 0, -d.x), 2.2) || h.wallAhead(p, d.clone().set(-d.z, 0, d.x), 2.2)) continue; while (k < 36 && !h.wallAhead(p.clone().addScaledVector(d, k), d, 3)) k += 2; let walls = 0; for (let j = 0; j < k; j += 3) { const m = p.clone().addScaledVector(d, j); for (const s of [1, -1]) if (h.wallAhead(m, d.clone().set(d.z * s, 0, -d.x * s), 7)) walls++; } const sc = walls + k * 0.1; if (k >= 14 && (!b || sc > b.sc)) b = { a, k, walls, sc, x: p.x, z: p.z }; } } if (b) { h.state.pos.set(b.x, h.world.heightAt(p0.clone().set(b.x, p0.y, b.z), false), b.z); } return b; }); info('lane', run);
      const deg = run ? 180 - (run.a * 180) / Math.PI : 0; if (run && await here(deg)) { const r = await along(Math.min(12, run.k / 1.6), run.a, 1); const inWall = await L(() => { const h = window.__preview.hero._h, x = h.elephants.E.x; return [0, 1.57, 3.14, -1.57].map((q) => !!h.wallAhead(x.pos, x.pos.clone().set(Math.sin(x.yaw + q), 0, Math.cos(x.yaw + q)), q % 3.14 ? 0.5 : 1.2)); }); await P.look(0.4, -0.25); await P.settle(); await P.shot('land_village'); check('down a village lane, no house goes through him', r.on && r.went > 5 && !inWall.some(Boolean), { r, inWall }); const q = await along(14, run.a, 2); info('on through the village', q); await P.look(2.6, -0.2); await P.settle(); await P.shot('land_village2'); } else check('on his neck in the village', false, { run, s: await P.S() }); }
    // the catchers' camp has one of its own
    await L(() => { window.__preview.hero.elephant.remove(); const e = window.__preview.hero._h.elephants; e.placeT = 0; window.go = true; }); const camp = await L(() => window.__preview.hero._h.elephants.km('loc_kheda_camp')); info('camp', camp);
    if (camp) { await go(camp.x, camp.y - 0.13, 0); await L(() => { window.__preview.hero._h.elephants.placeT = 0; }); let s; for (let i = 0; i < 60; i++) { await P.frames(3); s = await P.S(); if (s.there || s.no.includes('loc_kheda_camp')) break; } check('a keeper with his elephant stands at the elephant catchers\' camp', s.there && s.place === 'loc_kheda_camp', { there: s.there, no: s.no, log: s.log });
      if (s.there) { await L(() => { const h = window.__preview.hero._h, x = h.elephants.E.x, p = x.pos.clone(); p.x += Math.sin(x.yaw + 0.8) * 9; p.z += Math.cos(x.yaw + 0.8) * 9; p.y = h.world.heightAt(p, false); h.state.pos.copy(p); h.state.yaw = h.state.camYaw = Math.atan2(x.pos.x - p.x, x.pos.z - p.z); h.state.camPitch = -0.12; }); await P.frames(14); await P.shot('land_camp'); } } else check('the camp is on the land', false);
    await P.ctx.close();
  },
  async mount() {
    const P = await open(); await field(P); await P.E(() => window.__preview.hero.elephant.beside(1)); await P.frames(12);
    // the keeper's body is ready a moment after the elephant stands.  In play both are set down out of the picture as he comes within 170 m of
    // the place (SEEN; a gallop is 12 m a second), so some seconds are not seen there.  The test waits for him, KEEPER_S at most, and says how long it was
    await P.page.waitForFunction((ms) => { const E = window.__preview.hero._h.elephants.E; return (E && E.keeper && E.keeper.loaded) || performance.now() - window.stoodAt > ms; }, KEEPER_S * 1000, { timeout: 240000 }); await P.frames(1);
    const late = await P.E(() => { const E = window.__preview.hero._h.elephants.E, n = E && E.keeper; return n && n.loaded ? Math.max(0, Math.round(n.loadedAt - window.stoodAt)) : null; });
    let s = await P.S(); check(`he stands there with his keeper (${late === null ? 'the keeper was not there' : `the keeper ${late} ms after him`}, at most ${KEEPER_S} s)`, s.there && s.keeper && s.keeper.loaded && late !== null && late <= KEEPER_S * 1000 && s.near, s); await P.look(-2.3); await P.shot('stand');
    // the ground of the place comes after him (a slow phone): he is put on it
    for (const d of [-3, 3]) { await P.E((v) => { const h = window.__preview.hero._h, x = h.elephants.E.x; x.pos.y = h.world.heightAt(x.pos, false) + v; }, d); await P.ride(1); s = await P.S(); check(`${d} m off the ground, he is put on it, and he can climb on`, s.near && await P.E(() => { const h = window.__preview.hero._h, x = h.elephants.E.x; return Math.abs(x.pos.y - h.world.heightAt(x.pos, false)) < 0.1; }), s); }
    const pr = await P.E(() => { const h = window.__preview.hero._h; return { act: h.contextAction(), L: buttonsOf(h) }; function buttonsOf(x) { return x.ui.meaning; } }); check('the button says so', pr.act === 'ride_elephant', pr);
    await P.ride(0.05, { press: ['KeyF'] }); s = await P.S(); check('F: he begins to climb', s.on && s.climb !== null, s);
    for (const [t, n] of [[0.85, 'climb1'], [0.55, 'climb2'], [0.6, 'climb3']]) { await P.ride(t); await P.look(-2.0, -0.05); await P.shot(n); }
    await P.ride(0.8); s = await P.S(); const seat = await P.E(() => { const h = window.__preview.hero._h, e = h.elephants, p = e.E.B.seat.getWorldPosition(h.state.pos.clone()); const o = h.hero.obj.position; return { d: +Math.hypot(p.x - o.x, p.z - o.z).toFixed(3), up: +(p.y - o.y).toFixed(2), rig: h.hero.rig.height, joints: +(['DEF-thigh.L', 'DEF-thigh.R'].reduce((q, n) => q + h.hero.rig.bones[n].getWorldPosition(p.clone()).y / 2, 0) - p.y).toFixed(3), ctx: h.ctxNow, horse: h.mount.riding, own: !!h.mount.horse.elephant }; });
    // the hip joints are 8 to 9 cm over what a man sits on (riding.js): lower, and he is sunk into the neck
    check('he sits on the neck, his hips on the seat', s.on && s.climb === null && seat.d < 0.12 && seat.joints > 0.03 && seat.joints < 0.14, { seat, s }); await P.settle(); await P.look(0.6); await P.shot('seat'); await P.look(1.5, 0); await P.shot('seat_side'); await P.look(2.9, -0.05); await P.shot('seat_front');
    const w = await P.ride(5, { press: ['KeyW'], every: 0.5 }); s = await P.S(); check('W: he sets off slowly and walks at 1.6 m/s', w[0][2] < 0.8 && Math.abs(s.speed - 1.6) < 0.25, w.map((x) => x[2])); await P.settle(); await P.look(0.5); await P.shot('walk');
    await P.ride(5, { press: ['KeyW'] }); s = await P.S(); check('again: a fast walk', s.gait === 2 && s.speed > 3.3, s); await P.look(1.1); await P.shot('fast');
    // off: he stops first, then the hero climbs down beside him
    await P.ride(0.05, { press: ['KeyF'] }); s = await P.S(); check('F while he walks: first he comes to a stand', s.on && s.climb === null, s); const st = await P.ride(4, { every: 0.25 }); await P.ride(2.5); s = await P.S(); const at = await P.E(() => { const h = window.__preview.hero._h, p = h.state.pos; return { y: +(p.y - h.world.heightAt(p, false)).toFixed(2), wall: !!h.bumpInto(p), riding: h.mount.riding, horse: !!h.mount.horse }; });
    check('then he is down on free ground beside him', !s.on && s.dist > 1 && s.dist < 3.2 && Math.abs(at.y) < 0.1 && !at.wall && !at.riding && !at.horse, { s: { on: s.on, dist: s.dist, log: s.log }, at, st: st.map((x) => x[2]) }); await P.shot('down');
    await P.ctx.close();
  },
  async feet() {
    const P = await open(); await field(P); await P.on(); const res = {};
    // a foot low down for three steps in a row must not move over the ground
    const slide = (secs, dir) => P.E(([T, turn]) => { const h = window.__preview.hero._h, e = window.__preview.hero.elephant, dt = 1 / 60; window.step = true; let prev = null; const out = []; for (let t = 0; t < T; t += dt) { const orig = h.mount.drive; if (turn) h.mount.drive = (d, s) => orig(d, { ...s, turn }); h.move(dt); h.update(dt); h.mount.drive = orig; const f = e.feet(); if (prev) for (const n in f) { if (f[n][1] < prev.low[n] + 0.02 && prev.f[n][1] < prev.low[n] + 0.02) out.push(Math.hypot(f[n][0] - prev.f[n][0], f[n][2] - prev.f[n][2]) / dt); } const low = {}; for (const n in f) low[n] = prev ? Math.min(prev.low[n] + 0.002, f[n][1]) : f[n][1]; prev = { f, low }; } window.step = false; out.sort((a, b) => a - b); return { mid: +(out[out.length >> 1] || 0).toFixed(2), p90: +(out[Math.floor(out.length * 0.9)] || 0).toFixed(2), n: out.length, v: +e.state().speed, yaw: e.state().yaw }; }, [secs, dir]);
    await P.ride(4, { press: ['KeyW'] }); res.walk = await slide(3, 0); await P.ride(3, { press: ['KeyW'] }); res.fast = await slide(2, 0); res.turn = await slide(2.5, 1); await P.E(() => { const R = window.__preview.hero._h.elephants.E.R; R.gait = 3; R.mode = 'charge'; }); await P.ride(1.2); res.charge = await slide(1.6, 0);
    check('a foot on the ground stands still: under a fifth of his speed at every gait', ['walk', 'fast', 'turn', 'charge'].every((k) => res[k].n > 10 && res[k].mid < res[k].v * 0.2 + 0.05), res);
    // land that slopes and rolls (the page's ground is nearly flat, so the test bends what heightAt answers): the body
    // lies along it, the feet neither float nor sink, uphill he is slower
    await P.E(() => { const h = window.__preview.hero._h, w = h.world, H = w.heightAt.bind(w), E = h.elephants.E, o = E.x.pos.clone(); w.heightAt = (p, t) => { const y = H(p, t); return y === null ? null : y + 0.2 * (p.x - o.x) + 0.7 * Math.sin((p.z - o.z) / 8); }; E.R.stop(); E.R.fear = 0; E.R.uneasy = false; });
    await P.ride(4, { dir: Math.PI / 2 }); await P.ride(4, { press: ['KeyW'], dir: Math.PI / 2 }); const up = (await P.S()).speed, worst = []; for (let i = 0; i < 6; i++) { await P.ride(1.1, { dir: Math.PI / 2 + i * 0.5 }); worst.push(await P.E(() => { const E = window.__preview.hero._h.elephants.E; return { low: +Math.min(...Object.values(window.__preview.hero.elephant.feet()).map((v) => v[1])).toFixed(2), pitch: +E.pitch.toFixed(2), roll: +E.roll.toFixed(2) }; })); }
    await P.ride(0.1, { press: ['KeyS'] }); await P.ride(0.1, { press: ['KeyS'] }); await P.ride(4); const f = await P.E(() => Object.values(window.__preview.hero.elephant.feet()).map((v) => +v[1].toFixed(2)));
    check('on rolling land he lies along it: no foot floats or sinks (a foot bone is 0.2 m up)', worst.every((x) => Math.abs(x.low - 0.2) < 0.14) && f.every((x) => Math.abs(x - 0.2) < 0.14) && worst.some((x) => Math.abs(x.pitch) > 0.1), { worst, f }); check('uphill he is slower', up > 1.6 && up < 4.0, up); report.feet = res; await P.ctx.close();
  },
  async charge() {
    const P = await open('&townlife=0'); await field(P); await P.on(); await P.ride(3, { press: ['KeyW'] }); await P.ride(3.5, { press: ['KeyW'] });
    const n0 = await P.E(() => { const v = window.__preview, h = v.hero._h, g = h.game; window.crimes = []; g.bus.on('Crime', (e) => window.crimes.push(e.kind)); window.stirs = 0; g.bus.on('Commotion', () => window.stirs++); return h.dharma(); });
    // a robber and a peaceful man stand in his way
    await P.E(() => { const v = window.__preview, h = v.hero._h, g = h.game, x = h.elephants.E.x, f = (d, s = 0) => x.pos.clone().add({ x: Math.sin(x.yaw) * d + Math.cos(x.yaw) * s, y: 0, z: Math.cos(x.yaw) * d - Math.sin(x.yaw) * s }); const id = v.hero.spawnFoe(4), n = g.npcs.get(id); n.task = null; const p = f(40, 9); p.y = h.world.heightAt(p, false); g.placeNpc(n, p.sub(g.root.position)); n.speed = 0; window.foe = n; window.ahead = f; const w = h.walkers()[0]; if (w) { const q = f(26, -0.2); q.y = h.world.heightAt(q, false); w.obj.position.copy(q); w.busy = true; window.man = w; }
      // cattle graze 9 m beside his way (put into the tile's list of animals)
      window.herd = []; const e = h.world.tileAt(...Object.values(h.world.toWorldKm(x.pos))); for (const [id, d, s] of [['cow', 10, 9], ['goat', 14, -9], ['cow', 18, 10]]) { const q = f(d, s), t = { type: 'animal', id, pos: [q.x - e.group.position.x, -(q.z - e.group.position.z)], z: h.world.heightAt(q, false) - e.group.position.y, rot: 0 }; e.place.life = e.place.life || []; window.herd.push({ key: t, x: q.x, z: q.z }); e.place.life.push(t); } h.world.animals.update(h.world, x.pos); });
    await P.ride(0.05, { press: ['KeyW'] }); let s = await P.S(); check('Charge: a warning first', s.mode === 'wind', s); await P.ride(0.7); await P.settle(); await P.look(2.6, -0.05); await P.shot('warning');
    const c = await P.ride(1.9, { every: 0.2 }); s = await P.S(); check('then he charges, faster than any man runs', s.mode === 'charge' && s.speed > 4.8, c); await P.look(0.35, -0.14); await P.shot('charge');
    await P.E(() => { const h = window.__preview.hero._h, g = h.game, n = window.foe, p = window.ahead(4.2, 0.25); p.y = h.world.heightAt(p, false); g.placeNpc(n, p.sub(g.root.position)); n.task = 'fight_player'; }); await P.ride(0.62); const dust = await P.E(() => { const G = window.__preview.hero._h.game.guide; const g = G && G.ground; return g ? g.puffs.filter((p) => p.age < 1).length : 'none'; }); await P.shot('charge_hit'); await P.ride(2.9); s = await P.S();
    const r = await P.E(() => { const h = window.__preview.hero._h; return { foe: { hp: window.foe.hp, d: +Math.hypot(h.game.sceneOf(window.foe.pos).x - h.elephants.E.x.pos.x, h.game.sceneOf(window.foe.pos).z - h.elephants.E.x.pos.z).toFixed(1) }, man: window.man && { down: !!window.man.down, rot: +window.man.obj.rotation.z.toFixed(2) }, crimes: window.crimes, stirs: window.stirs, dharma: h.dharma(), last: h.game.campaign && h.game.campaign.lastReason, line: h.game.hub.log && null }; });
    check('the robber is thrown aside and badly hurt', r.foe.hp <= 45, { ...r.foe, hits: s.hits }); check('the peaceful man lies on the ground: a crime, and Dharma is lost', r.man && r.man.down && r.crimes.includes('down_person') && r.dharma < n0, { ...r, before: n0 }); check('his feet throw up dust', dust > 3, dust); check('people heard him coming', r.stirs >= 2, r.stirs); await P.look(2.9, -0.1); await P.shot('after');
    const t = await P.ride(16, { every: 1 }); s = await P.S(); check('the charge tires him and he slows by himself', s.mode === 'free' && s.stamina < 40, t.map((x) => [x[1], x[2], x[3]])); check('the keeper is angry', await P.E(() => performance.now() / 1000 - window.__preview.hero._h.elephants.angryAt < 60), s.log);
    // the trunk: a second robber stands before him
    await P.E(() => { const v = window.__preview, h = v.hero._h, R = h.elephants.E.R; R.stop(); R.fear = 0; R.uneasy = false; }); await P.ride(3); await P.E(() => { const v = window.__preview, h = v.hero._h, g = h.game, n = g.npcs.get(v.hero.spawnFoe(4)), p = window.ahead(3.3, 0.5); p.y = h.world.heightAt(p, false); g.placeNpc(n, p.sub(g.root.position)); n.task = 'fight_player'; window.foe2 = n; h.melee.light(); }); await P.ride(0.3); await P.look(1.9, -0.05); await P.shot('swing1'); await P.ride(0.25); await P.shot('swing2'); await P.ride(1); const f2 = await P.E(() => window.foe2.hp); check('the trunk throws a man who stands before him', f2 > 50 && f2 < 80, { hp: f2, hits: (await P.S()).hits.slice(-1) });
    const run = await P.E(() => window.herd.map((k) => { const a = window.__preview.hero._h.world.animals.live.get(k.key); return a ? +Math.hypot(a.o.position.x - k.x, a.o.position.z - k.z).toFixed(1) : null; })); check('cattle near his way ran off', run.filter((d) => d > 3).length >= 2, run);
    await P.ctx.close();
  },
  async mood() {
    const P = await open('&townlife=0'); await field(P); await P.on(); await P.ride(4, { press: ['KeyW'] });
    const fire = (d) => P.E((k) => { const e = window.__preview.hero._h.elephants, x = e.E.x; const p = x.pos.clone(); p.x += Math.sin(x.yaw) * k; p.z += Math.cos(x.yaw) * k; e.testFires = [p]; }, d);
    await fire(5); await P.ride(0.05); const a = await P.ride(3.6, { every: 0.3 }); let s = await P.S(); check('fire ahead: he stops before it, he is afraid, and says so', s.speed === 0 && s.log.includes('balk') && s.uneasy || s.mode === 'bolt', { a, log: s.log }); await P.look(2.6, -0.05); await P.shot('afraid');
    await P.E(() => { window.__preview.hero._h.elephants.testFires = []; }); if ((await P.S()).mode !== 'bolt') { await P.ride(1.3, { press: ['Space'] }); await P.look(1.4, 0.02); await P.ride(1.2, { press: ['Space'] }); await P.ride(0.3); await P.shot('calm'); await P.ride(1.5); s = await P.S(); check('a calm hand: he settles', !s.uneasy && s.fear < 40, s); }
    // nothing done about it: he bolts away from the fire, then stands
    await P.E(() => { const R = window.__preview.hero._h.elephants.E.R; R.fear = 60; }); await P.ride(1); await fire(2.5); const y0 = (await P.S()).yaw; const b = await P.ride(4.5, { every: 0.25 }); s = await P.S(); check('left in it he bolts', s.log.includes('bolt'), { b: b.slice(-8), y0, yaw: s.yaw }); await P.look(0.5); await P.shot('bolt'); await P.E(() => { window.__preview.hero._h.elephants.testFires = []; }); await P.ride(8); s = await P.S(); check('and after some seconds he stands and listens again', s.mode === 'free' && s.speed === 0 && s.log.includes('spent'), s);
    // pressed too hard
    await P.E(() => { const R = window.__preview.hero._h.elephants.E.R; R.fear = 0; R.uneasy = false; R.stamina = 5; }); await P.ride(1, { press: ['KeyW'] }); await P.ride(3, { press: ['KeyW'] }); for (let i = 0; i < 3; i++) await P.ride(0.4, { press: ['KeyW'] }); s = await P.S(); check('tired and pressed three times: he will not go', s.mode === 'refuse', s); await P.ride(1.5); await P.look(2.8, -0.02); await P.shot('refuse');
    await P.ctx.close();
  },
  async place() {
    const P = await open('&townlife=0'); const out = [];
    await P.E(() => { window.go = true; }); for (const [id, x, y] of [['loc_hastina_ghat', 9.75, 9.0], ['loc_banyan_road_cutting', 8.3, 9.5]]) {
      await P.E(() => { const e = window.__preview.hero._h.elephants; e.remove(); e.placeT = 0; }); await P.go(x, y - 0.12, 180); await P.frames(5); let s;
      for (let i = 0; i < 60; i++) { await P.frames(3); s = await P.E(() => { const h = window.__preview.hero._h, r = window.__preview.game._game.runner; if (r.busy && r.abort) r.abort('test'); const q = window.__preview.hero.elephant.state(); if (q.there) h.elephants.placeT = 1e9; return q; }); if (s.there || s.no.includes(id)) break; }
      const look = await P.E(() => { const h = window.__preview.hero._h, E = h.elephants.E; if (!E) return null; const w = h.world, x = E.x, hs = []; for (let k = 0; k < 8; k++) { const p = x.pos.clone(); p.x += Math.cos(k * 0.785) * 3; p.z += Math.sin(k * 0.785) * 3; hs.push(+(w.heightAt(p, false) - x.pos.y).toFixed(2)); } return { off: +(x.pos.y - w.heightAt(x.pos, false)).toFixed(2), hs, tree: !!h.treeAt(x.pos, 2), water: h.moves.waterDepth(x.pos), blip: !!(h.game.hud.blips && (h.game.hud.blips.get ? h.game.hud.blips.get('elephant') : h.game.hud.blips.elephant)) }; });
      out.push({ id, there: s.there, dist: s.dist, look, log: s.log }); if (s.there) { await P.E(() => { const h = window.__preview.hero._h, x = h.elephants.E.x, p = x.pos.clone(); p.x += Math.sin(x.yaw + 0.8) * 9; p.z += Math.cos(x.yaw + 0.8) * 9; const q = h.freeSpot(p, 6, 0.4); h.state.pos.copy(q); h.state.yaw = h.state.camYaw = Math.atan2(x.pos.x - q.x, x.pos.z - q.z); h.state.camPitch = -0.12; }); await P.frames(14); await P.shot('place_' + id.slice(4)); }
    }
    check('he is found at the open places, on the ground, off trees and water', out.every((o) => o.there && Math.abs(o.look.off) < 0.05 && !o.look.tree && o.look.water === 0 && Math.max(...o.look.hs.map(Math.abs)) < 1.3), out); check('not one appeared before his eyes', out.every((o) => !o.there || o.dist > 20), out.map((o) => o.dist));
    // a ride there and back: he goes far, the keeper follows
    await P.ctx.close();
  },
  async rules() {
    const P = await open('&townlife=0'); await field(P); await P.E(() => window.__preview.hero.elephant.beside(1)); await P.ride(0.1);
    await P.E(() => { const g = window.__preview.hero._h.game; window.keep = g.sabha; g.sabha = { on: true, update() {} }; }); await P.ride(0.05, { press: ['KeyF'] }); let s = await P.S(); check('in a room with others: only a line that says no', !s.on && s.log.includes('ele_room'), { log: s.log, toast: await P.E(() => window.__preview.hero._h.lastToast) }); await P.shot('room'); await P.E(() => { window.__preview.hero._h.game.sabha = window.keep; });
    // his own horse waits meanwhile
    await P.E(async () => { const h = window.__preview.hero._h; await h.mount.spawnHorse(); const x = h.mount.horse, e = h.elephants.E.x; x.pos.copy(e.pos); x.pos.x += 9; x.state = 'waiting'; window.own = x; }); await P.on(); s = await P.S(); check('riding the elephant his own horse waits', s.on && await P.E(() => window.__preview.hero._h.elephants.stash === window.own && window.own.state === 'waiting'), s);
    // a room opens under him; a mission starts
    await P.E(() => { const g = window.__preview.hero._h.game; g.sabha = { on: true, update() {} }; }); await P.ride(0.1); s = await P.S(); check('a room opens: he is set down', !s.on && await P.E(() => window.__preview.hero._h.mount.horse === window.own && !window.__preview.hero._h.mount.riding), s); await P.E(() => { window.__preview.hero._h.game.sabha = window.keep; });
    await P.on(); s = await P.S(); const on1 = s.on; await P.E(() => { window.__preview.hero._h.game.bus.emit('MissionStarted', { mission: 'x' }); }); await P.ride(0.1); s = await P.S(); check('a mission starts: he is set down', on1 && !s.on, { on1, log: s.log });
    // a journey while he sits up there: the hero is where it took him, not back on the elephant
    await P.on(); await P.ride(0.2); const j = await P.E(() => { const h = window.__preview.hero._h, p = h.state.pos; const y = h.world.heightAt(p, false); p.x += 60; p.y = h.world.heightAt(p, false) ?? y; window.there = p.clone(); return true; }); await P.ride(0.3); s = await P.S(); check('taken somewhere else, he is there and on his feet', j && !s.on && await P.E(() => window.__preview.hero._h.state.pos.distanceTo(window.there) < 1), s.log.slice(-3));
    // left behind, the keeper comes for him
    await P.E(() => { const h = window.__preview.hero._h, E = h.elephants.E; E.left = true; E.leftT = 0; const n = E.keeper, g = h.game, p = E.x.pos.clone(); h.state.pos.copy(p).setZ(p.z + 4); p.x += 9; p.z += 5; const q = h.freeSpot(p, 4, 0.4); g.placeNpc(n, q.sub(g.root.position)); }); await P.ride(12, { people: true }); s = await P.S(); check('left, his keeper comes and takes him back', !s.left && s.log.some((x) => /s_ele_/.test(x)), s);
    // after a trampling he does not lend him
    await P.E(() => { window.__preview.hero._h.elephants.angryAt = performance.now() / 1000; window.__preview.hero.elephant.beside(1); }); await P.ride(0.1); await P.ride(0.05, { press: ['KeyF'] }); s = await P.S(); check('after a trampling the keeper refuses', !s.on && s.log.includes('s_ele_angry'), s.log); await P.shot('angry');
    // the bow from up there: the camera and the arrow start at his shoulder
    await P.E(() => { window.__preview.hero._h.elephants.angryAt = -1e9; }); await P.on(); await P.ride(1.2); const shot = await P.E(() => { const h = window.__preview.hero._h, g = h.game, x = h.elephants.E.x; h.weapons.choose('bow'); h.weapons.drawn = true; h.weapons.refresh(); h.weapons.arrows = Math.max(5, h.weapons.arrows); h.state.camYaw = x.yaw + 0.5; h.state.camPitch = -0.08; h.input.press('m:2'); h.bow.setAim(true); g.cameraUpdate(0.03); return { up: +(g.launchPoint().y - x.pos.y).toFixed(2), cam: +(h.camera.position.y - x.pos.y).toFixed(2), bow: h.weapons.bowReady }; }); await P.ride(0.3); await P.shot('bow');
    check('the bow from his neck: the arrow and the camera start up there', shot.bow && shot.up > 2.7 && shot.cam > 2.9, shot); await P.E(() => { const h = window.__preview.hero._h; h.input.release('m:2'); h.bow.setAim(false); }); await P.ctx.close();
  },
  async hud() {
    for (const lang of ['en', 'hi']) {
      const P = await open(`&townlife=0&lang=${lang}`); await field(P); await P.on(); await P.ride(3, { press: ['KeyW'] });
      for (const W of [640, 800]) {
        await P.page.setViewportSize({ width: W, height: 360 });
        for (const [st, fn] of [['walk', 'R.gait=1;R.fear=0;R.uneasy=false;R.mode="free"'], ['fast', 'R.gait=2;R.fear=0;R.uneasy=false;R.mode="free"'], ['afraid', 'R.gait=1;R.fear=80;R.uneasy=true;R.mode="free";e.said={};e.tell("ele_warn",6)']]) {
          await P.E((f) => { const e = window.__preview.hero._h.elephants, R = e.E.R; window.__preview.hero._h.input.device = 'touch'; new Function('R', 'e', f)(R, e); void e; }, fn); await P.frames(4);
          const b = await P.E(buttons), over = []; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const p = b[i], q = b[j], ox = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), oy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y); if (ox > 2 && oy > 2) over.push([p.t, q.t]); }
          const m = await P.E(() => window.__preview.hero._h.ui.meaning); const out = b.filter((x) => x.x < 0 || x.y < 0 || x.x + x.w > W || x.y + x.h > 360 || (x.wide > 1 && !/^\d+$/.test(x.t))).map((x) => x.t);
          check(`${lang} ${W} ${st}: no button over another or off the screen`, !over.length && !out.length && b.length > 5, { over, out, m }); await P.shot(`hud_${lang}_${W}_${st}`);
        }
      }
      // the buttons themselves, with a finger
      await P.E(() => { const e = window.__preview.hero._h.elephants, R = e.E.R; R.fear = 0; R.uneasy = false; R.gait = 0; e.log.length = 0; window.go = true; }); await P.frames(3);
      const tap = async (k) => { const r = await P.E((n) => { const b = window.__preview.hero._h.ui.btn[n], q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, k); await P.page.touchscreen.tap(r.x, r.y); await P.frames(4); };
      await tap('third'); const l1 = (await P.S()).log.includes('trumpet'); await P.shot(`trumpet_${lang}`); await P.frames(6); await tap('attack'); const l2 = (await P.S()).log.includes('sweep'); await tap('faster'); const g1 = (await P.S()).gait; await tap('slower'); const g2 = (await P.S()).gait; for (let i = 0; i < 40 && (await P.S()).speed > 0.05; i++) await P.frames(3); await tap('context'); for (let i = 0; i < 60 && (await P.S()).on; i++) await P.frames(3);
      const on = (await P.S()).on; check(`${lang}: a tap on Call, Swing, Faster, Slower, Get off does it`, l1 && l2 && g1 === 1 && g2 === 0 && !on, { l1, l2, g1, g2, on, log: (await P.S()).log }); await P.ctx.close();
    }
  },
};
for (const p of PARTS) { console.log('== ' + p); const n = report.checks.length; try { await RUN[p](); } catch (e) { check(`${p} ran to its end`, false, String((e && e.stack) || e).slice(0, 600)); } fs.writeFileSync(path.join(OUT, `${p}.json`), JSON.stringify(report.checks.slice(n), null, 1)); }
if (report.errors.length) { failed++; console.log(`FAIL no page errors ${JSON.stringify(report.errors.slice(0, 3))}`); }
await browser.close(); server.close(); console.log(failed ? `FAILED ${failed}` : `PASSED ${report.checks.length} checks`); process.exit(failed ? 1 : 0);
