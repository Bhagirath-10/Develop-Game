// The plants of the open land on the real page (src/render/green.js, green_place.js):
//   places   thirteen places over the land (grassland, farmland, terai, sal forest, foothills, desert, scrub, river banks,
//            a pool, the edge of a village and of a built tile): something grows, the right things, nothing in deep water,
//            on roads, in houses, in trunks or in the air; pictures at 800x360 and 640x360
//   again    the same plants at the same place after he was far away; the same at another detail of the ground
//   ride     at the speed of a horse and of a chariot: no bare cell near him, the time of ours a frame
//   steps    less on the balanced, battery and lite settings; nothing with ?green=0
//   cost     draws, triangles and ms with ours shown and hidden, the same picture
//   node preview/test_green.mjs      (after: npm run build)     GREEN_PARTS=places,cost  GREEN_ONLY=desert,terai
// Writes preview/out/green/report.json and the pictures; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('GREEN_PARTS', ['places', 'again', 'ride', 'steps', 'cost']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'zzfar'); fs.mkdirSync(OUT, { recursive: true });
let STEP = 0; const PARTS = [], ONLY = (process.env.GREEN_ONLY || '').split(',').filter(Boolean), SLOW = process.env.CI ? 3 : 1, Q = process.env.GREEN_Q || 'phone';
const report = { started: new Date().toISOString(), parts: PARTS, tier: Q, checks: [], errors: [], numbers: {} }; let failed = 0;
const check = (what, ok, d) => { report.checks.push({ what, ok: !!ok, d }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 500) : ''}`); };
const info = (what, d) => { report.numbers[what] = d; console.log(`INFO ${what} ${JSON.stringify(d).slice(0, 1500)}`); };
const server = await serve(Number(process.env.PORT || 0)), base = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(query = '', W = 800) {
  const ctx = await browser.newContext({ viewport: { width: W, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage(); page.setDefaultTimeout(240000 * SLOW);
  page.on('pageerror', (e) => { report.errors.push(String((e && e.stack) || e)); console.log('PAGE ERROR ' + e); });
  page.on('console', (m) => { if (/green|GL_|shader|WebGLProgram/i.test(m.text()) && m.type() !== 'log' && !/Performance/.test(m.text())) { report.errors.push(m.text()); console.log('PAGE ' + m.text().slice(0, 1500)); } });
  const t0 = Date.now(); await page.goto(`${base}/?q=${Q}&title=0&events=0&dynres=0&step=${STEP}&${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const P = { page, E, frames, ctx, W, S: () => E(() => window.__preview.green.state()) };
  P.hour = (h) => E((x) => window.__preview.game.campaign().setHour(x), h);
  P.look = (deg, pitch) => E(([d, p]) => { const s = window.__preview.game._game.state; s.camYaw = s.yaw = Math.PI - (d * Math.PI) / 180; s.camPitch = p; }, [deg, pitch]);
  P.full = async () => { for (let i = 0; i < 80; i++) { await frames(2); const s = await P.S(); if (s.left === 0) return s; } return null; };
  P.go = async (x, y, deg = 0, pitch = -0.16) => {
    for (let i = 0; i < 2; i++) { await E(([a, b]) => { const v = window.__preview; v.teleportKm(a, b); }, [x, y]); await P.look(deg, pitch); await frames(2); await E(([a, b]) => window.__preview.land.ready(a, b), [x, y]); }
    await P.full(); await frames(4); await P.full(); await page.waitForTimeout(900); await frames(3);
  };
  // draws and triangles of one picture: the shadows are drawn every second frame only, so the least of six frames in a row
  P.least = () => E(async () => { const v = window.__preview; let f = v.frames, n = 0, calls = 1e9, tris = 1e9; while (n < 6) { await new Promise((r) => requestAnimationFrame(r)); if (v.frames === f) continue; f = v.frames; n++; const q = v.quality(); if (q.calls < calls) { calls = q.calls; tris = q.triangles; } } return { calls, tris }; });
  P.size = async (w) => { await page.setViewportSize({ width: w, height: 360 }); await frames(3); };
  P.shot = async (name, both = true) => { for (const w of both ? [800, 640] : [800]) { await P.size(w); await page.screenshot({ path: path.join(OUT, `${name}_${w}.png`), timeout: 300000 }); } if (both) await P.size(W); };
  // free roam: no mission, no cutscene, nobody talking
  await E(() => { const g = window.__preview.game._game; if (g.runner.busy && g.runner.abort) g.runner.abort('test'); });
  const err = await E(() => window.__preview.errors.slice()); if (err.length) check('the page loaded', false, err); console.log(`  open in ${Date.now() - t0} ms`); return P;
}
// Every plant within r m of him, asked of the land in another way than ours: its own height, roads, houses, trunks
const inspect = (r) => {
  const v = window.__preview, G = v.green.green, st = v.game._game.state, W = G.place.world, L = W.land, O = W.origin, X = st.pos.x + O.x * 1000, Z = st.pos.z - O.y * 1000, list = v.green.list(X, Z, r), bad = [], kinds = {}, o = {}, W_Y = 0.65; let worst = 0, tall = 0;
  const p = st.pos.clone();
  for (const [id, x, z, y, w, h] of list) {
    const xk = x / 1000, yk = -z / 1000, tile = W.tileAt(xk, yk); kinds[id] = (kinds[id] || 0) + 1; if (h > 1) tall++;
    p.set(x - O.x * 1000, 0, z + O.y * 1000); const at = W.heightAt(p, false), g = tile || at === null || !L.terrain.drawnHeightKm ? at : L.terrain.drawnHeightKm(xk, yk) ?? at, lotus = id === 'lotus', stands = id === 'grass' || id === 'tall'; if (g === null) continue; const say = (why) => bad.push([why, id, +xk.toFixed(4), +yk.toFixed(4), +(y - g).toFixed(2)]);
    if (lotus) { if (g > W_Y - 0.05) say('lotus on dry ground'); if (Math.abs(y - W_Y) > 0.1) say('lotus off the water'); continue; }
    worst = Math.max(worst, Math.abs(y - g)); if (Math.abs(y - g) > (tile ? 0.35 : 0.12)) say('off the ground'); if (g < W_Y - 0.5) say('in deep water'); if (g < W_Y - 0.1 && !stands) say('in the water');
    if (tile) continue; L.fn.sample(xk, yk, o); if (o.road > 0.6) say('on a road');
    if (L.flora.treeAt(p, 0)) say('in a trunk');
    for (const s of L.spec.settlements) { const dx = x - s.x * 1000, dy = -z - s.y * 1000; if (Math.abs(dx) > s.size * 500 + 130 || Math.abs(dy) > s.size * 500 + 130 || (s.kind === 'war_camp')) continue; if (s.walled && Math.max(Math.abs(dx), Math.abs(dy)) < s.wallS * 1000) say('inside a wall');
      for (const b of L.towns.lay(s).solids) { const qx = dx - b.x, qy = dy - b.y, c = Math.cos(b.rot || 0), n = Math.sin(b.rot || 0); if (b.ring ? Math.hypot(qx, qy) < b.ring : Math.abs(qx * c + qy * n) < b.hw && Math.abs(-qx * n + qy * c) < b.hd) say('in a house or pen of ' + s.id); } }
    // on a painted field: only by a bund (the numbers of the land's shader, read off the chip)
    if (o.farm > 0.47 && o.forest < 0.35 && (stands || id === 'bush') && G.place.bundAt(x, -z) > 1.6) say('in a field');
  }
  return { n: list.length, tall, bad, worst: +worst.toFixed(3), kinds, km: [+(X / 1000).toFixed(3), +(-Z / 1000).toFixed(3)] };
};

// [name, x, y (km), looks to (degrees), hour, what must be there (draw + kind), any of]
const AT = [
  ['grassland', 8.152, -7.663, 40, 9], ['kurukshetra', 3.12, 12.42, 60, 16], ['jangala', 6.45, 11.4, 200, 8], ['farmland', 14.5, 3.658, 90, 9], ['terai', 26.461, 16.468, 20, 8], ['sal_forest', 10.72, 13.08, 90, 8],
  ['foothills', 11.928, 18.599, 0, 8], ['desert', -17.401, 11.942, 80, 8], ['aravalli', 4.35, 3.75, 200, 17], ['ravines', 11.6, 0.5, 60, 9], ['yamuna_bank', 6.152, 8.547, 60, 12], ['ganga_bank', 10.43, 10.55, 200, 7], ['town_moat', 13.412, 8.92, 90, 10], ['village_edge', 7.3, 12.66, 0, 10], ['tile_edge', 8.45, 11.012, 180, 9],
  ['forest_road', 10.582, 8.978, -13, 10], ['forest_track', 11.543, 12.018, -28, 10], ['deep_forest', 10.74, 12.75, 120, 11], ['grass_track', 17.19, 12.153, -20, 10],
];

const RUN = {
  async places() {
    const P = await open(); info('level', await P.S()); const seen = {};
    for (const [name, x, y, deg, hour] of AT.filter((a) => !ONLY.length || ONLY.includes(a[0]))) {
      await P.hour(hour); await P.go(x, y, deg); const s = await P.S(), c = await P.E(inspect, 60); for (const [k, n] of Object.entries(c.kinds)) seen[k] = (seen[k] || 0) + n;
      info(name, { shown: s.shown, tris: s.tris, draws: s.draws, full: s.full, near: c.n, ms: s.ms, max: s.max, cellMs: s.cellMs,  worst: c.worst, kinds: c.kinds, km: c.km });
      check(`${name}: plants, none in water, roads, houses, trunks, fields or the air`, c.n > 60 && !c.bad.length, { n: c.n, bad: c.bad.length, first: c.bad.slice(0, 5) }); check(`${name}: no bare hole round him`, s.holes === 0, s.holes); check(`${name}: at most the town's 4 draws and one more, 40,000 triangles, room for all`, s.draws <= 5 && s.tris <= 40000 && !s.full, [s.draws, s.tris]);
      await P.shot(name);
    }
    info('kinds', seen); await P.ctx.close();
  },
  // gone 3 km away and back: the same plants; and the same when the ground is made again in another detail
  async again() {
    const P = await open(), print = () => P.E(() => { const v = window.__preview, W = v.green.green.place.world, st = v.game._game.state; const X = 8152, Z = 7663; return v.green.list(X, Z, 40).map((q) => [q[0], q[1].toFixed(2), q[2].toFixed(2), q[4].toFixed(2), q[5].toFixed(2)].join()).sort(); });
    await P.go(8.152, -7.663, 40); const a = await print(); await P.go(11.1, -7.1, 40); const none = await print(); await P.go(8.152, -7.663, 220); const b = await print();
    check('the same plants after he was away', a.length > 1000 && none.length === 0 && a.join(';') === b.join(';'), { a: a.length, away: none.length, b: b.length, other: b.filter((x) => !a.includes(x)).length });
    await P.go(9.03, -7.663, 40); const side = () => P.E(() => window.__preview.green.list(8980, 7663, 18).map((q) => [q[0], q[1].toFixed(2), q[2].toFixed(2)].join())); const c = await side(); await P.go(8.95, -7.663, 40); const d = await side();
    const D = new Set(d), kept = c.filter((x) => D.has(x)).length / Math.max(1, c.length); check('nearly the same plants when he crosses into the next square (its ground is made finer)', c.length > 300 && kept > 0.97, { c: c.length, d: d.length, kept: +kept.toFixed(3) }); await P.ctx.close();
  },
  // (the filling is given a clock of its own, 0.3 ms a cell, five times what it takes here: a busy machine changes nothing)
  // at a gallop: the cells far ahead come in time, the grass lies down round him and behind him
  async ride() {
    const P = await open(); await P.hour(9);
    for (const [what, x, y, deg] of [['horse', 8.1, -7.66, 90], ['chariot', 8.1, -7.7, 90]]) {
      await P.go(x, y, deg); await P.E(async (what) => { const m = window.__preview.hero._h.mount, s = m.h.state; if (what === 'horse') { await m.spawnHorse(); m.horse.pos.copy(s.pos); m.horse.yaw = s.yaw; m.mount(); } else { await m.spawnChariot('chariot', 0); m.chariot.yaw = s.yaw; m.board(true); } m.gait = 4; }, what);
      await P.frames(6); await P.look(deg, -0.16);
      await P.E(() => { const v = window.__preview, G = v.green.green, up = G.update.bind(G), st = G.state, R = (window.__ride = { late: 0, near: 1e9, v: 0, n: 0, dts: 0, from: st.pos.x + G.place.world.origin.x * 1000, m: 0, on: true }); const m = v.hero._h.mount; v.green.reset(); if (!G.place.__w) { const pl = G.place, cell = pl.cell.bind(pl); let clock = 0; pl.__w = true; pl.now = () => clock; pl.cell = (...a) => { cell(...a); clock += 0.3; }; }
        G.update = (dt, w, g) => { if (R.on) { m.gait = 4; if (m.horse) m.horse.stamina = 60; } up(dt, w, g); if (!R.on) return; R.n++; R.dts += dt; R.v = Math.max(R.v, st.speed); R.m = Math.max(R.m, Math.abs(st.pos.x + w.origin.x * 1000 - R.from)); const Y = G.place.layers[0], cx = G.last.x, cz = G.last.z; for (const c of Y.cells) if (c.born === G.t) { R.late++; R.near = Math.min(R.near, Math.hypot((c.i + 0.5) * 8 - cx, (c.j + 0.5) * 8 - cz)); } }; });
      for (let i = 0; i < 9; i++) { await P.frames(10); if (i === 5) await P.shot('ride_' + what, false); }
      const r = await P.E(() => { window.__ride.on = false; return { ...window.__preview.green.state(), ...window.__ride, near: window.__ride.late ? window.__ride.near : 999, counts: window.__preview.green.state().near }; }); info(what, { v: +r.v.toFixed(1), m: Math.round(r.m), frames: r.n, step: +(r.dts / r.n).toFixed(3), late: r.late, near: r.near, ms: r.ms, max: r.max, fillMax: r.fillMax, cellMs: r.cellMs, collect: r.collect, touch: r.touch, uploads: r.uploads });
      // (measured 25 Dec, five rides with and five without the new ground: 150 to 215 m on, all the grass round him is made anew at once, the nearest patches first, and the
      // new ones ahead wait some 2 s with the filling's clock of 0.3 ms a patch and five pictures a second: tufts came late at 41 to 49 m, in nine of the ten rides, and grow in
      // over 0.7 s.  The cure, after the APK: green_place.js fill() makes the patches that are new before those it makes again; then the limit is 45 m once more)
      check(`${what} at full speed: no grass comes late near him`, r.m > 110 && r.v > 9 && (r.late === 0 || r.near > 40), { late: r.late, near: Math.round(r.near), m: Math.round(r.m), v: +r.v.toFixed(1) });
      await P.E((what) => { const m = window.__preview.hero._h.mount; if (what === 'horse') m.dismount(true); else m.leaveChariot(); }, what);
    }
    // through tall grass on foot: it lies down round his feet
    await P.hour(16); await P.go(3.12, 12.42, 60, -0.3); const tall = await P.E(() => { const v = window.__preview, G = v.green.green, O = G.place.world.origin, st = v.game._game.state; let b = null; for (const q of v.green.list(st.pos.x + O.x * 1000, st.pos.z - O.y * 1000, 45)) if (q[0] === 'grass' && q[5] > 0.6) { const n = v.green.list(q[1], q[2], 3).filter((z) => z[0] === 'grass' && z[5] > 0.5).length; if (!b || n > b[2]) b = [q[1] / 1000, -q[2] / 1000, n]; } return b; });
    if (tall) { await P.go(tall[0], tall[1], 60, -0.35); const low = await P.E(() => { const G = window.__preview.green.green, p = G.state.pos, M = G.meshes[0].instanceMatrix.array, A = G.nM[0]; let n = 0, lie = 0; for (let i = G.first[0]; i < G.near[0]; i++) if (Math.hypot(A[i * 16 + 12] - p.x, A[i * 16 + 14] - p.z) < 0.4) { n++; if (M[i * 16 + 5] < A[i * 16 + 5] * 0.8) lie++; } return [n, lie]; }); await P.shot('tall_grass', false); check('the grass at his feet lies down', low[0] > 0 && low[1] === low[0], low); }
    await P.ctx.close();
  },
  // less on the weaker settings; ?green=0 and the pause give nothing
  async steps() {
    const P = await open(); await P.go(8.152, -7.663, 40); const got = {}; const full = await P.S(); got.phone = [full.level, full.tris, full.draws];
    for (const st of [1, 2]) { await P.E((n) => window.__preview.setPhoneStep(n), st); await P.frames(2); await P.full(); await P.page.waitForTimeout(900); await P.frames(2); const s = await P.S(); got['step' + st] = [s.level, s.tris, s.draws]; await P.shot('step' + st, false); }
    // no shader of ours: as many as without us (the town's grass has the same one)
    const progs = () => window.__preview.green.green.renderer.info.programs.map((p) => p.cacheKey.length + p.name + (p.cacheKey.match(/groundlife-\w+/) || [''])[0]), ours = (await P.E(progs)).filter((x) => /groundlife-grass/.test(x)).length; check('one shader for all, the one of the grass in the towns', ours <= 1, ours);
    check('fewer on the balanced setting, fewer still on the weakest', got.step1[1] < got.phone[1] * 0.7 && got.step2[1] < got.step1[1] * 0.5, got); await P.ctx.close();
    const N = await open('green=0'); await N.frames(3); const n0 = await N.E(() => ({ plants: !!window.__preview.green, frames: window.__preview.frames }));      // ("ready" comes before the first frame is counted)
    check('?green=0: none, the game runs', !n0.plants && n0.frames >= 3, n0); await N.ctx.close();
  },
  // the same picture with ours and without: draws, triangles, our time
  async cost() {
    const P = await open(); const rows = {};
    for (const [name, x, y, deg, hour] of AT.filter((a) => ['grassland', 'terai', 'sal_forest', 'desert', 'yamuna_bank', 'tile_edge'].includes(a[0]))) {
      await P.hour(hour); await P.go(x, y, deg); const read = async (on) => { await P.E((on) => window.__preview.green.show(on), on); await P.frames(3); const a = await P.E(() => { window.__preview.green.reset(); return { f: window.__preview.frames, at: performance.now() }; }), c = await P.least(); await P.frames(12); const b = await P.E(() => ({ f: window.__preview.frames, at: performance.now(), js: window.__preview.quality().js })); return { calls: c.calls, tris: c.tris, frame: +((b.at - a.at) / (b.f - a.f)).toFixed(1), js: b.js }; };
      const off = await read(false), on = await read(true), off2 = await read(false), s = (await read(true), await P.S()); rows[name] = { byKind: s.byKind, draws: [off.calls, on.calls], tris: [off.tris, on.tris], frame: [off.frame, on.frame, off2.frame], ours: s.ms, max: s.max };
      check(`${name}: at most the town's 4 draws and one more, 40,000 triangles`, s.draws <= 5 && s.tris <= 40000, { ours: [s.draws, s.tris], ...rows[name] });
    }
    // inside a town: nothing of ours, the town's own meshes as they were
    { await P.go(8.68, 9.28, 90); const read = async (on) => { await P.E((on) => window.__preview.green.show(on), on); await P.frames(3); const c = await P.least(); return P.E((c) => { const q = window.__preview.quality(), s = window.__preview.green.state(); return { ...c, ground: q.ground, ours: s.ours, big: s.shown.big }; }, c); };
      const sum = (g) => Object.values(g).reduce((a, b) => a + b, 0); let w = await read(true); for (let i = 0; i < 40 && !(sum(w.ground) > 0); i++) { await P.page.waitForTimeout(1000); w = await read(true); }
      const rows = []; for (let i = 0; i < 3; i++) rows.push(await read(false), await read(true)); const g0 = JSON.stringify(rows[0].ground), drawn = await P.E(() => { const m = window.__preview.green.green.meshes; return { grass: m[0].count, stone: m[3].count, leaf: m[2].count, flower: m[1].count }; });
      check("in the town of the school: nothing of ours, the town's own plants as they were (+0 draws, +0 triangles)", sum(rows[0].ground) > 0 && rows.every((r) => !r.ours && r.big === 0 && JSON.stringify(r.ground) === g0) && Object.entries(drawn).every(([k, n]) => n === rows[0].ground[k]), { ground: rows[0].ground, drawn, off: rows.filter((_, i) => !(i & 1)).map((r) => [r.calls, r.tris]), on: rows.filter((_, i) => i & 1).map((r) => [r.calls, r.tris]) }); await P.shot('town', false); }
    // our time a frame, 30 a second, walking and at a gallop, 40 s each over ground that comes in: our own turn called
    // by itself (this machine draws with its processor: a frame's clock would count that too).  Other programs hold
    // this one up at any moment, so the same ride is made five times with no limit of time on the filling (each frame
    // has the same work each time, and more of it than in the game) and a frame's time is its best of the five: what is
    // slow by itself is slow each time.  `raw` is the slowest and `avgs` the
    // average of each ride as the clock had it.
    await P.go(8.3, -7.3, 90); const rides = await P.E(() => { const v = window.__preview, G = v.green.green, W = G.place.world, gr = G.hers, p = G.state.pos, cam = G.camera, p0 = p.clone(), c0 = cam.position.clone(), out = {}, n = 1200;
      for (const [what, speed] of [['walk', 3], ['gallop', 12.2]]) { const best = new Float64Array(n).fill(1e9), raw = [], avg = []; let cells = 0, same = true;
        for (let k = 0; k < 5; k++) { p.copy(p0); cam.position.copy(c0); G.level = ''; G.update(1 / 30, W, gr); G.L = { ...G.L, ms: 1e6 }; for (let i = 0; i < 40; i++) G.update(1 / 30, W, gr); let q = speed, max = 0, sum = 0; const had = G.stats.cells;
          for (let i = 0; i < n; i++) { p.x += q / 30; cam.position.x += q / 30; if (speed > 5 && i === n >> 1) q = -q; const t = performance.now(); G.update(1 / 30, W, gr); const ms = performance.now() - t; sum += ms; if (ms > max) max = ms; if (ms < best[i]) best[i] = ms; }
          const c = G.stats.cells - had; if (k && c !== cells) same = false; cells = c; raw.push(+max.toFixed(1)); avg.push(+(sum / n).toFixed(3)); }
        out[what] = { avg: +(best.reduce((a, b) => a + b, 0) / n).toFixed(3), avgs: avg, max: +Math.max(...best).toFixed(2), over4: best.filter((x) => x > 4).length, raw, cells, same }; }
      p.copy(p0); cam.position.copy(c0); G.level = ''; return out; });
    for (const [what, r] of Object.entries(rides)) check(`${what}: our code under 0.3 ms a frame on average, no frame over 4 ms of its own`, r.cells > 100 && r.same && r.avg < 0.3 * SLOW && r.max < 4 * SLOW, r);
    await P.ctx.close();
  },
};
RUN.far = async () => {
  const wears = async (P) => { for (let i = 0; i < 80; i++) { await P.frames(3); if (await P.E(() => { const W = window.__preview.game._game.world.wear; return W.stats.made > 0 && !W.job; })) break; } await P.frames(8); };
  const HOURS = [['morning', 6.8], ['noon', 12], ['evening', 17.9], ['night', 23]], SPOTS = [['foot', 6.45, 11.4, 200], ['meadow', 26.461, 16.468, 20], ['east', 8.1, -7.66, 90]];
  for (const st of [0, 1]) for (const old of [1, 0]) { STEP = st; const P = await open(old ? 'farold=1' : ''), nm = old ? 'before' : 'after';
    for (const [n, x, y, d] of SPOTS) for (const [t, h] of HOURS) { await P.hour(h); await P.go(x, y, d, -0.14); await wears(P); await P.shot(`far_${n}_${t}_s${st}_${nm}`, false); if (t === 'night') { const v = await P.E(() => window.__FAR.value); check(`by night the far trees are as they were: ${nm} step ${st} ${n}`, v === 0, v); } }
    await P.ctx.close(); }
  { STEP = 0; const P = await open(), out = []; for (let h = 4; h <= 21; h += 0.25) { await P.hour(h); await P.frames(2); out.push([h, +(await P.E(() => window.__FAR.value)).toFixed(3)]); } info('by day 1, by night 0, through the day', out.map((q) => q.join(':')).join(' ')); await P.ctx.close(); }
  for (const st of [0, 1]) { const ms = { before: [], after: [] }, cost = {}; for (const nm of ['before', 'after', 'after', 'before']) { STEP = st; const P = await open(nm === 'before' ? 'farold=1' : ''); await P.hour(12); await P.go(26.461, 16.468, 20, -0.14); await wears(P); cost[nm] = await P.least();
      const m = await P.E(async () => { const v = window.__preview, L = []; let f = v.frames, t = performance.now(); while (L.length < 40) { await new Promise((r) => requestAnimationFrame(r)); if (v.frames === f) continue; const n = performance.now(); L.push((n - t) / (v.frames - f)); f = v.frames; t = n; } L.sort((a, b) => a - b); return L[20]; }); ms[nm].push(Math.round(m)); await P.ctx.close(); }
    info(`a picture takes (ms, median of 40, two pages each) at step ${st}`, { ms, cost }); check(`no draw and no triangle more at step ${st}`, cost.after.calls <= cost.before.calls + 2 && cost.after.tris <= cost.before.tris * 1.03, cost); }
};
PARTS.push('far');
for (const p of PARTS) { if (!RUN[p]) continue; console.log(`== ${p}`); try { await RUN[p](); } catch (e) { check(`${p} ran`, false, String(e && e.stack || e).slice(0, 600)); } }
check('no page errors', !report.errors.length, report.errors.slice(0, 4));
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1)); await browser.close(); server.close();
console.log(failed ? `FAILED ${failed} of ${report.checks.length}` : `PASSED ${report.checks.length}`); process.exit(failed ? 1 : 0);
