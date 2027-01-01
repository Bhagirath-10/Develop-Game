// Automatic check of the land round the built tiles (src/land) and the GTA-style map (src/ui/map.js, mapland.js):
//  1. the land is made from the map data: rivers, roads, the named places, fords and ferries, 64 x 64 km;
//  2. its ground: rivers below the water, the Himavat high, the plain low; it meets the built tiles' edges without
//     a step; the hero walks off a tile onto it (no "edge of the built world"), his feet on the ground he sees;
//  3. a capital with no built tile (Indraprastha) stands there: walls, gate, houses; its wall stops him, its gate lets
//     him in; a river is deep (blocked or swimming), a ford shallow; a ferry takes him across; forests have trees;
//  4. the GPS follows the roads to a far way mark; the pause map shows Bharata zoomed out, the heartland, a town at
//     street level, the fog over the land not seen, names in English and Hindi, the land's legend; a found town's
//     card rides him there;
//  5. what it costs: the land's own draws and triangles, the frame's draw calls (the performance readout);
//  6. doc 21 package P7: a long ride twice round the land does not grow the memory (far tiles let go, the track
//     kept short), a goal no road reaches is a dashed line, a resting worn stick does not move him, a body that fails
//     to load is replaced by another built body (no grey dummy), turns are the same at 30 and 120 frames a second.
// Desktop (1280 x 720, ?q=low) and a phone held sideways (Pixel 7 landscape).  Pictures: aerial, street, the map.
//   node preview/test_world.mjs     (after: npm run build)     Env: WORLD_ONLY=desktop|phone, WORLD_PARTS=data,ground,edges,town,water,map,perf
// Writes preview/out/world/report.json and the pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'world');
fs.mkdirSync(OUT, { recursive: true });
const SLOW = process.env.CI ? 3 : 1;
const PARTS = (process.env.WORLD_PARTS || 'data,ground,edges,town,water,map,perf,p7').split(',');
import { turnK } from './src/game/player/turn.js';
import { knownParts } from './part_names.mjs'; knownParts('WORLD_PARTS', ['data', 'ground', 'edges', 'town', 'water', 'map', 'perf', 'p7']); knownParts('WORLD_ONLY', ['desktop', 'phone'], true);
const report = { started: new Date().toISOString(), runs: {} };
let failed = false, passes = 0;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(name, opts, query) {
  const R = { checks: [], errors: [], console: [], shots: [], perf: {} };
  report.runs[name] = R;
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; else passes++; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(300000 * SLOW);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  await page.goto(`http://127.0.0.1:${port}/${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 600000 * SLOW });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded with the land', loadErr.length === 0 && (await E(() => !!window.__preview.land)), loadErr);
  if (!(await E(() => !!window.__preview.land))) { await ctx.close(); return; }
  R.perf.loadS = Math.round((Date.now() - t0) / 1000);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 * SLOW }); };
  // (while a menu or the map is open the world stands still and draws no frames: wait on the clock then)
  const playing = () => E(() => window.__preview.ui.mode() === 'play');
  const tick = async (k) => { if (await playing()) await frames(k); else await page.waitForTimeout(400 * k); };
  const until = async (what, fn, ms = 60000, arg) => { const end = Date.now() + ms * SLOW; for (;;) { let v = null; try { v = await E(fn, arg); } catch { v = null; } if (v) return v; if (Date.now() > end) return null; await tick(1); } };
  const shot = async (file, note) => { await tick(2); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); };
  const L = (fn, a) => E(([f, x]) => (0, eval)(f)(window.__preview.land, x), [fn.toString(), a]);
  // put the hero at a km point, facing deg, the ground round it made
  const go = async (x, y, deg = 0) => {
    await E(([x, y, d]) => { const P = window.__preview; P.placeKm(x, y, null, d); }, [x, y, deg]);
    await E(([x, y]) => window.__preview.land.ready(x, y), [x, y]);
    await frames(4);
  };
  // hold a key for some frames (the hero walks the way he faces with W)
  const hold = async (key, n) => { await page.keyboard.down(key); try { await frames(n); } finally { await page.keyboard.up(key); } };
  // walk with W held until done(state) or max frames, reading the state WHILE the key is down (what stops him is then
  // still in state.blocked); returns the last state and every stop seen
  const walkWhile = async (done, max = 600) => {
    const stops = {}; let s = await E(() => window.__preview.state()), last = s, still = 0;
    await page.keyboard.down('KeyW');
    try {
      for (let n = 0; n < max; n += 3) {
        await frames(3); s = await E(() => window.__preview.state());
        if (s.blocked) stops[s.blocked] = (stops[s.blocked] || 0) + 1;
        const moved = Math.hypot(s.x_km - last.x_km, s.y_km - last.y_km) * 1000; still = moved < 0.05 ? still + 1 : 0; last = s;
        if (done(s) || still >= 12) break;
      }
    } finally { await page.keyboard.up('KeyW'); }
    return { s, stops, stuck: still >= 12 };
  };
  await E(() => { const P = window.__preview; P.setView('follow'); });
  await frames(3);
  const home = await E(() => { const s = window.__preview.state(); return { x: s.x_km, y: s.y_km }; });

  // ---------------------------------------------------------------- 1. the plan
  if (PARTS.includes('data')) {
    step('data');
    const sp = await L((land) => land.spec());
    R.spec = sp;
    check('the land is 64 x 64 km round the 16 km heartland', sp.domain.x1 - sp.domain.x0 >= 48 && sp.domain.y1 - sp.domain.y0 >= 48, sp.domain);
    check('rivers, roads and places come from the map data', sp.rivers >= 10 && sp.roads >= 18 && sp.named >= 55, sp);
    check('roads cross rivers at fords and ferries', sp.fords >= 5 && sp.ferries >= 4, { fords: sp.fords, ferries: sp.ferries });
    const h = await L((land) => ({ ganga: land.height(11.03, 6.0), yamuna: land.height(6.2, 5.6), plain: land.height(7.6, 6.4), himavat: land.height(9.0, 33.0), foot: land.height(7.0, 15.2), indra: land.height(5.5, 6.9), indraH: land.place('indraprastha').h }));
    R.heights = h;
    check('the Ganga and the Yamuna are deep water', h.ganga < -1 && h.yamuna < -0.5, h);
    check('the plain lies at the built tiles\' level', h.plain > 2 && h.plain < 8, h);
    check('the Himavat rises far to the north, the foothills nearer', h.himavat > 800 && h.foot > 10, h);
    check('Indraprastha is levelled where it stands', Math.abs(h.indra - h.indraH) < 0.8, h);
  }

  // ---------------------------------------------------------------- 2. the ground meets the tiles; he walks onto it
  if (PARTS.includes('ground')) {
    step('ground');
    const seam = await E(() => {
      const P = window.__preview;
      const st = P.state(); const out = [];
      for (const id of st.tiles) {
        const [tx, ty] = id.slice(2).split('_').map(Number);
        for (const [x, y, dx, dy] of [[tx + 0.3, ty, 0, -1], [tx + 0.7, ty + 1, 0, 1], [tx, ty + 0.4, -1, 0], [tx + 1, ty + 0.6, 1, 0]]) {
          const ix = x - dx * 0.0015, iy = y - dy * 0.0015, ox = x + dx * 0.0015, oy = y + dy * 0.0015;
          if (st.tiles.some((t) => { const [a, b] = t.slice(2).split('_').map(Number); return ox >= a && ox < a + 1 && oy >= b && oy < b + 1; })) continue;
          const hi = P.heightAtKm(ix, iy), ho = P.heightAtKm(ox, oy);
          if (hi !== null && ho !== null) out.push({ id, x: +x.toFixed(2), y: +y.toFixed(2), d: +(ho - hi).toFixed(2) });
        }
      }
      return out;
    });
    R.seam = seam;
    const worst = seam.reduce((m, s) => Math.max(m, Math.abs(s.d)), 0);
    check('the land meets the built tiles\' edges (3 m apart, the step under 0.8 m)', seam.length >= 4 && worst < 0.8, { n: seam.length, worst, seam: seam.slice(0, 8) });
    // walk west off the west edge of the built tiles (the westmost loaded tile, in the middle of its west edge)
    // (and past any built tile that is not loaded yet: the phone holds fewer, he walked onto t_07_08, which came in under him, and the land there is rightly not drawn)
    const edge = await E(() => { const P = window.__preview, t = P.state().tiles.map((id) => id.slice(2).split('_').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0], built = P.game._game.world.m.tiles; while (built.some((q) => q.x === t[0] - 1 && q.y === t[1])) t[0]--; return { x: t[0], y: t[1] + 0.5 }; });
    // (a line with no tree trunk on it: in w9c/w9d a tile's tree stood on y + 0.5 km 4.5 m from the edge, and he
    // walked into it; a player steps round it, the test walks a clear line)
    // (the tile he will walk on must be in before its trees can be seen: the phone had not loaded it yet)
    await go(edge.x + 0.02, edge.y, 270); await until('the tile at the edge', ([x, y]) => window.__preview.state().tiles.some((id) => { const [a, b] = id.slice(2).split('_').map(Number); return a === x && b === Math.floor(y); }), 120000, [edge.x, edge.y]); await frames(6);
    edge.y = await E(([ex, ey]) => {
      const h = window.__preview.hero._h, w = h.world;
      for (const dy of [0, 0.01, -0.01, 0.02, -0.02, 0.035, -0.035, 0.05, -0.05]) {
        let clear = true;
        for (let x = ex + 0.025; x > ex - 0.015 && clear; x -= 0.0004) { const p = w.toLocal(x, ey + dy); if (h.bumpInto(p) || h.treeAt(p, 0.6)) clear = false; }
        if (clear) return ey + dy;
      }
      return ey;
    }, [edge.x, edge.y]);
    await go(edge.x + 0.02, edge.y, 270);
    await E(() => window.__preview.face(270));
    const wk = await walkWhile((q) => q.x_km < edge.x - 0.01);
    const s = wk.s;
    check('the hero walks off the built tile onto the land', s.x_km < edge.x - 0.005, { edge: edge.x, y: edge.y, x: s.x_km, stops: wk.stops, stuck: wk.stuck });
    check('his feet are on the ground there', s.ground !== null && Math.abs(s.y - s.ground) < 0.35, { y: s.y, ground: s.ground });
    const t = await L((land) => land.terrain());
    check('the chunks round him are in, the far land too', t.shown >= (name === 'phone' ? 1 : 3) && t.farTris > 1000, t);
    await shot('walk_off_tile', 'walked west off the Hastinapura tile onto the land');
    // the aerial view over the land and the tiles
    await go(7.8, 8.6, 45); await E(() => window.__preview.setView('aerial')); await frames(6);
    await shot('aerial_hastinapura', 'aerial: the land meeting the Hastinapura tiles');
    await E(() => window.__preview.setView('follow'));
    // the foothills and the snow to the north
    await go(8.6, 14.6, 0); await frames(4);
    await shot('north_himavat', 'from the hill village, looking north to the Himavat');
  }

  // ---------------------------------------------------------------- 3. a town with no built tile; rivers; ferries; trees
  if (PARTS.includes('edges')) {
    step('edges');
    // what stops a step from p along dir (the game's own tests: moves.js stepMove for the feet, mount.js drive for the
    // horse and the chariot, with their half widths): null or why
    const SWEEP = `(function (lines, mode) {
      const P = window.__preview, h = P.hero._h, w = h.world;
      const half = mode === 'foot' ? 0 : mode === 'horse' ? 0.45 : 0.95, out = [];
      const stepWhy = (p, dir, len) => {
        const next = p.clone().addScaledVector(dir, len);
        for (const o of half ? [-half, 0, half] : [0]) {
          const q = p.clone(); q.x += dir.z * o; q.z -= dir.x * o;
          if (h.wallAhead(q, dir, len + (half ? 0.3 : 0))) return 'wall';
        }
        if (h.bumpInto(next)) return 'bump';
        const fy = h.floorAt(next, p.y + (half ? 0.5 : 0));
        if (fy === null) return 'no ground';
        if (half && h.moves.waterDepth(next) > 0.9) return 'deep';
        if (fy - p.y > (half ? 0.9 : 0.75)) return 'step';
        return null;
      };
      for (const L of lines) {
        const a = w.toLocal(L.ax, L.ay), b = w.toLocal(L.bx, L.by), dir = b.clone().sub(a).setY(0); const len = dir.length(); dir.normalize();
        const p = a.clone(); p.y = h.floorAt(p, (w.heightAt(p, false) ?? 0) + 0.5) ?? w.heightAt(p, false) ?? 0;
        let why = null, at = 0;
        for (let t = 0; t < len; t += 0.5) { why = stepWhy(p, dir, 0.5); if (why) { at = t; break; } p.addScaledVector(dir, 0.5); p.y = h.floorAt(p, p.y + 0.5) ?? p.y; }
        out.push({ ...L, why, at: why ? Math.round(at * 10) / 10 : null });
      }
      return out;
    })`;
    const sweep = (lines, mode) => E(([f, l, m]) => (0, eval)(f)(l, m), [SWEEP, lines, mode]);
    const tiles = await E(() => window.__preview.state().tiles.map((id) => id.slice(2).split('_').map(Number)));
    const sides = [];
    for (const [tx, ty] of tiles) {
      for (let k = 0.1; k < 0.95; k += 0.1) {
        sides.push({ id: `${tx}_${ty} W`, ax: tx + 0.015, ay: ty + k, bx: tx - 0.015, by: ty + k, edge: 15 });
        sides.push({ id: `${tx}_${ty} E`, ax: tx + 0.985, ay: ty + k, bx: tx + 1.015, by: ty + k, edge: 15 });
        sides.push({ id: `${tx}_${ty} S`, ax: tx + k, ay: ty + 0.015, bx: tx + k, by: ty - 0.015, edge: 15 });
        sides.push({ id: `${tx}_${ty} N`, ax: tx + k, ay: ty + 0.985, bx: tx + k, by: ty + 1.015, edge: 15 });
      }
    }
    const both = sides.concat(sides.map((l) => ({ ...l, id: l.id + ' in', ax: l.bx, ay: l.by, bx: l.ax, by: l.ay })));
    const R0 = { tiles: tiles.length, lines: both.length };
    for (const mode of ['foot', 'horse', 'chariot']) {
      // the lines near each tile are tested with the hero there (the tiles' colliders and the land's chunks in)
      const res = [];
      for (const [tx, ty] of tiles) {
        await go(tx + 0.5, ty + 0.5, 0);
        res.push(...await sweep(both.filter((l) => l.id.startsWith(`${tx}_${ty} `)), mode));
      }
      // stopped right at the seam (within 6 m of it) by what is not there on either side: the fault this looks for
      const seam = res.filter((r) => r.why && Math.abs(r.at - r.edge) < 6 && r.why !== 'deep');
      const why = {}; for (const r of res) if (r.why) why[r.why] = (why[r.why] || 0) + 1;
      R0[mode] = { stopped: res.filter((r) => r.why).length, seam: seam.length, why, seamAt: seam.slice(0, 8).map((r) => `${r.id} ${r.why} @${r.at}`) };
      check(`${mode}: every side of every built tile can be crossed both ways (nothing at the seam)`, seam.length === 0 && !why['no ground'], R0[mode]);
    }
    R.edges = R0;
    // the gates of the land's walled towns, both ways, on foot and in the chariot
    const towns = await L((land) => land.walledTowns());
    const gates = [], walls = [];
    for (const t of towns) {
      await go(t.x, t.y - t.S - 0.06, 0);
      await until('town made ' + t.id, (id) => window.__preview.land.towns().places.includes(id), 60000, t.id);
      const lines = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy], i) => ({ id: `${t.id} ${'SENW'[i]}`, ax: t.x + dx * (t.S + 0.04), ay: t.y + dy * (t.S + 0.04), bx: t.x + dx * (t.S - 0.04), by: t.y + dy * (t.S - 0.04), edge: 40 }));
      const all = lines.concat(lines.map((l) => ({ ...l, id: l.id + ' out', ax: l.bx, ay: l.by, bx: l.ax, by: l.ay })));
      const found = []; for (const mode of ['foot', 'chariot']) for (const r of await sweep(all, mode)) found.push({ ...r, mode });
      // a gate that seems shut from the south gate is looked at again from where a player stands: at the west gate of a great town, 470 m off, a phone has only the coarse far ground
      for (const [i, l] of lines.entries()) if (found.some((r) => r.why && r.why !== 'deep' && r.id.startsWith(l.id))) {
        await go(l.ax, l.ay, [0, 270, 180, 90][i]); await until('town made ' + t.id, (id) => window.__preview.land.towns().places.includes(id), 60000, t.id); await frames(10);
        for (const mode of ['foot', 'chariot']) for (const r of await sweep(all.filter((x) => x.id.startsWith(l.id)), mode)) { const k = found.findIndex((q) => q.id === r.id && q.mode === mode); console.log(`  ${r.id} ${mode}: far ${found[k].why || 'open'}, near ${r.why || 'open'}`); found[k] = { ...r, mode }; }
        await go(t.x, t.y - t.S - 0.06, 0); await until('town made ' + t.id, (id) => window.__preview.land.towns().places.includes(id), 60000, t.id);
      }
      gates.push(...found);
      // (and the sweep sees a wall: 45 m east of the south gate he is stopped)
      const [w] = await sweep([{ id: t.id + ' wall', ax: t.x + 0.045, ay: t.y - t.S - 0.03, bx: t.x + 0.045, by: t.y - t.S + 0.03, edge: 30 }], 'foot');
      walls.push(w);
    }
    // (a small town's moat can stop him first, its inner bank a step up: w9i Upaplavya on the phone; stopped either way)
    check('the sweep sees the town walls (beside each south gate he is stopped)', walls.length && walls.every((w) => w.why === 'wall' || w.why === 'step'), walls.map((w) => `${w.id} ${w.why} @${w.at}`));
    const shut = gates.filter((g) => g.why && g.why !== 'deep');
    check('every gate of every walled town on the land lets him through, on foot and in the chariot, both ways', towns.length >= 5 && shut.length === 0, { towns: towns.map((t) => t.id), gates: gates.length, shut: shut.slice(0, 10).map((g) => `${g.id} ${g.mode} ${g.why} @${g.at}`) });
  }

  if (PARTS.includes('town')) {
    step('town');
    const ip = await L((land) => land.place('indraprastha'));
    // in front of the south gate, looking north
    await go(ip.x, ip.y - ip.wallS - 0.035, 0);
    const tw = await until('town made', () => { const t = window.__preview.land.towns(); return t.places.includes('indraprastha') ? t : null; }, 60000);
    check('Indraprastha stands where it should (walls, towers, houses)', tw && tw.pieces > 500, tw);
    await shot('indraprastha_gate', 'street level: the south gate of Indraprastha, the moat, the walls');
    await E(() => window.__preview.setView('aerial')); await frames(6);
    await shot('indraprastha_aerial', 'aerial: Indraprastha, its streets and houses');
    await E(() => window.__preview.setView('follow'));
    // through the gate (north): he gets in
    await go(ip.x, ip.y - ip.wallS - 0.02, 0); await E(() => window.__preview.face(0));
    const wg = await walkWhile((q) => q.y_km > ip.y - ip.wallS + 0.012);
    let s = wg.s;
    check('the gate lets him in', s.y_km > ip.y - ip.wallS + 0.006, { y: s.y_km, wall: ip.y - ip.wallS, stops: wg.stops, stuck: wg.stuck });
    // a wall away from the gate stops him (on the strip between the moat and the wall, walking north at it)
    await go(ip.x + 0.12, ip.y - ip.wallS - 0.0068, 0); await E(() => window.__preview.face(0));
    const y0 = (await E(() => window.__preview.state())).y_km;
    await hold('KeyW', 50);
    s = await E(() => window.__preview.state());
    check('the town wall stops him', s.y_km < ip.y - ip.wallS - 0.002, { y0, y: s.y_km, wall: ip.y - ip.wallS, blocked: s.blocked });
    // trees in a forest (Hidimba's forest, east of the Ganga)
    await go(11.3, 7.4, 90);
    const fl = await until('trees', () => { const f = window.__preview.land.flora(); return f.near + f.far > 50 ? f : null; }, 60000);
    check('the forest has trees round him', fl && fl.near > 10, fl);
    await shot('forest', 'in Hidimba\'s forest');
  }
  if (PARTS.includes('water')) {
    step('water');
    const fe = await L((land) => land.ferries().filter((f) => f.landings && f.landings.length === 2 && f.x > 0 && f.x < 16 && f.y > 0 && f.y < 16));
    check('the ferries have a landing on each bank', fe.length >= 2, fe.length);
    const f = fe.find((q) => q.river === 'Yamuna') || fe[0];
    if (f) {
      const a = f.landings[0], b = f.landings[1];
      const deep = await L((land, p) => land.heightKm(p.x, p.y), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      check('the river between the landings is too deep to wade', deep < 0.65 - 1.1, { deep });
      // the landing, facing the water: walk down and the ferryman takes him over
      const deg = (Math.atan2(a.nx, a.ny) * 180) / Math.PI;
      await go(a.x - a.nx * 0.004, a.y - a.ny * 0.004, deg); await E((d) => window.__preview.face(d), deg);
      for (let i = 0; i < 6; i++) { await hold('KeyW', 20); const bz = await L((land) => land.explore().busy); if (bz) break; }
      await page.waitForTimeout(4500);
      await frames(4);
      const s = await E(() => window.__preview.state());
      const da = Math.hypot(s.x_km - a.x, s.y_km - a.y), db = Math.hypot(s.x_km - b.x, s.y_km - b.y);
      check('the ferry takes him to the other bank', db < da && db < 0.08, { da, db, river: f.river });
      await shot('ferry_far_bank', 'across the river by the ferry');
    }
    // at the capital the built tile has a shore of its own: the ferryman waits there, with his boat, not 40 m inland
    {
      const near = (land) => land.ferries().filter((q) => q.landings && q.landings.length === 2).sort((p, q) => Math.hypot(p.x - 10, p.y - 9.15) - Math.hypot(q.x - 10, q.y - 9.15))[0];
      const f0 = await L(near), w0 = f0.landings.findIndex((l) => l.x < 10);
      await go(f0.landings[w0].x, f0.landings[w0].y, 90); await page.waitForTimeout(3500); await frames(10);
      const f1 = await L(near), a = f1.shore[w0], b = f1.landings[1 - w0];
      check('the capital: the ferry lands where the water is', a.moved && Math.hypot(a.x - f0.landings[w0].x, a.y - f0.landings[w0].y) < 0.12, { shore: a, landing: f0.landings[w0] });
      const deg = (Math.atan2(a.nx, a.ny) * 180) / Math.PI;
      await go(a.x - a.nx * 0.012, a.y - a.ny * 0.012, deg); await E((d) => window.__preview.face(d), deg); await frames(20);
      await shot('ferry_capital', 'the ferry of the capital: a boat at the shore');
      for (let i = 0; i < 8; i++) { await hold('KeyW', 20); if (await L((land) => land.explore().busy)) break; }
      await page.waitForTimeout(4500); await frames(4);
      const s = await E(() => window.__preview.state());
      check('the capital: the ferry takes him over', Math.hypot(s.x_km - b.x, s.y_km - b.y) < 0.12, { at: [s.x_km, s.y_km], b });
    }
    const fd = await L((land) => land.fords().filter((q) => q.x > 0 && q.x < 16 && q.y > 0 && q.y < 16).slice(0, 3).map((q) => ({ ...q, h: land.height(q.x, q.y) })));
    check('a ford is shallow enough to wade', fd.length && fd.every((q) => q.h > 0.65 - 1.0), fd);
  }

  // ---------------------------------------------------------------- 4. the GPS on the roads; the pause map
  if (PARTS.includes('map')) {
    step('map');
    // Indraprastha found (its card offers the ride), then back home
    const ip0 = await L((land) => land.place('indraprastha'));
    await go(ip0.x, ip0.y - ip0.wallS - 0.035, 0); await frames(6);
    await go(home.x, home.y, 0);
    const kam = await L((land) => land.place('kampilya'));
    await E((t) => window.__preview.radar.setWaypoint(t), { x: kam.x, y: kam.y - kam.wallS - 0.03 });
    const rs = await until('route', () => { const r = window.__preview.radar.state(); return r.route && r.route.length > 10 && !r.planning ? r : null; }, 60000);
    check('the GPS line to Kampilya follows the roads (many bends, no shorter than straight)', rs && rs.routeOk && rs.routeM >= rs.straightM - 5, rs && { n: rs.route.length, routeM: Math.round(rs.routeM), straightM: Math.round(rs.straightM) });
    // (a ride by card starts at a gate: docs/design/27-better-map.md, 9.3)
    const hp0 = await L((land) => land.place('hastinapura')); await go(hp0.x, hp0.y - hp0.wallS - 0.05, 0); await frames(6);
    // the map: open it, wait for the painting
    await page.keyboard.press('KeyM');
    await until('map open', () => !!document.querySelector('.map-canvas'), 30000);
    const painted = await until('map painted', () => window.__preview.land.mapPainted(), 120000);
    check('the land\'s relief is painted for the map', !!painted);
    const pix = (box) => E((b) => {
      const cv = document.querySelector('.map-canvas'); const r = cv.width / cv.clientWidth; const d = cv.getContext('2d').getImageData(Math.round(b[0] * r), Math.round(b[1] * r), Math.round(b[2] * r), Math.round(b[3] * r)).data;
      let n = 0, s1 = 0, s2 = 0, blue = 0, dark = 0, gold = 0, light = 0;
      for (let i = 0; i < d.length; i += 16) { const R = d[i], G = d[i + 1], B = d[i + 2]; n++; const m = (R + G + B) / 3; s1 += m; s2 += m * m; if (B > R + 12 && B > 90) blue++; if (m < 60) dark++; if (Math.abs(R - 255) < 20 && Math.abs(G - 191) < 20 && Math.abs(B - 46) < 30) gold++; if (R > 220 && G > 205 && B > 150) light++; }
      const mean = s1 / n; return { n, mean: Math.round(mean), sd: Math.round(Math.sqrt(Math.max(0, s2 / n - mean * mean))), blue, dark, gold, light };
    }, box);
    const vw = await E(() => ({ w: document.querySelector('.map-canvas').clientWidth, h: document.querySelector('.map-canvas').clientHeight }));
    await page.waitForTimeout(1200);
    const gold0 = await pix([0, 0, vw.w, vw.h]);
    check('the pause map draws the gold GPS line (as it opens)', gold0.gold > 60, gold0);
    await shot('map_open', 'the pause map as it opens: the GPS line to Kampilya');
    // Bharata, zoomed right out
    await L((land, h) => land.mapView(17, -28, h / 150), vw.h); await tick(2);
    const bh = await pix([0, 0, vw.w, vw.h]);
    check('zoomed out: all Bharata, the sea round the south (blue)', bh.blue > bh.n * 0.15 && bh.sd > 15, bh);
    await shot('map_bharata', 'the map zoomed out: Bharata, the Kuru land in it, the far realms');
    // the heartland
    await L((land) => land.mapView(8.5, 8.5, 48)); await tick(2);
    const hl = await pix([0, 0, vw.w, vw.h]);
    check('the heartland: painted relief, rivers, roads, names (varied, not flat)', hl.sd > 18 && hl.blue > 40, hl);
    await shot('map_heartland', 'the heartland: relief, rivers, king\'s roads, names in English and Hindi, fog over the unseen');
    // the fog: a place never seen (the far south-east corner of the heartland) is light unpainted cloth, the start is painted (docs/design/27-better-map.md, 9.1)
    await L((land) => land.mapView(15.3, 0.7, 400)); await tick(2);
    const fog = await pix([vw.w / 2 - 40, vw.h / 2 - 40, 80, 80]);
    await L((land, h) => land.mapView(h.x, h.y, 400), home); await tick(2);
    const seen = await pix([vw.w / 2 - 40, vw.h / 2 - 40, 80, 80]);
    check('land not seen is light unpainted cloth, seen land is painted', fog.mean > 165 && fog.sd < 18 && (Math.abs(seen.mean - fog.mean) > 6 || seen.sd > fog.sd + 6), { fog: [fog.mean, fog.sd], seen: [seen.mean, seen.sd] });
    // a town at street level (Indraprastha was visited: no fog there)
    const ip = await L((land) => land.place('indraprastha'));
    await L((land, p) => land.mapView(p.x, p.y - 0.1, 3200), ip); await tick(2);
    const st = await pix([0, 0, vw.w, vw.h]);
    check('street level: the town\'s houses and walls are drawn', st.sd > 14, st);          // (17 to 19 with the lighter paper of small phones, about 6 without a house)
    await shot('map_street', 'the map at street level: Indraprastha\'s walls, gate and houses');
    // the legend has the land's items
    const leg = await E(() => document.querySelectorAll('[data-ui=legend_land]').length);
    check('the legend shows the land (towns, camps, roads, rivers, fords, fog)', leg >= 6, leg);
    // a found town's card: ride there (from Hastinapura)
    await L((land) => land.mapView(7.5, 8.0, 160)); await tick(1);
    const card = await L((land, p) => land.mapTap(p.x, p.y), ip);
    check('a tap on a found town opens its card (names, ride)', !!card && /Indraprastha/.test(card), card);
    const ride = await E(() => { const b = document.querySelector('[data-ui=map_ride]'); return b ? { disabled: b.disabled } : null; });
    if (ride && !ride.disabled) {
      // (one tap asks, the second goes: a tap on the map took him across the land)
      const asked = await E(() => { const b = document.querySelector('[data-ui=map_ride]'); b.click(); return { here: b.isConnected, text: b.textContent }; }); check('a ride from the map asks once before it goes', asked.here && /again/i.test(asked.text), asked);
      await E(() => document.querySelector('[data-ui=map_ride]').click());
      await page.waitForTimeout(4000); await tick(4);
      const s = await E(() => window.__preview.state());
      check('the ride takes him to the town\'s gate', Math.hypot(s.x_km - ip.x, s.y_km - (ip.y - ip.wallS - 0.05)) < 0.05, { x: s.x_km, y: s.y_km });
    } else check('the ride button is there and allowed (he is at a gate of Hastinapura)', false, { ride, card });
    await E(() => { if (window.__preview.ui.mode() !== 'play') window.__preview.ui.skipToPlay(); }); await tick(2);
  }

  // ---------------------------------------------------------------- 5. what it costs
  if (PARTS.includes('perf')) {
    step('perf');
    for (const [where, x, y, deg] of [['plain', 7.3, 6.4, 0], ['town', 5.5, 6.55, 0], ['start', home.x, home.y, 0]]) {
      await go(x, y, deg); await frames(8);
      const q = await E(() => { const Q = window.__preview.quality(); return { calls: Q.calls, triangles: Q.triangles, fps: Math.round(Q.fps), js: Q.js, tier: Q.tier, step: Q.stepName }; });
      const d = await L((land) => land.draws());
      R.perf[where] = { ...q, land: d };
      console.log(`  perf ${where}: ${JSON.stringify(R.perf[where])}`);
    }
    const t = await L((land) => land.terrain());
    R.perf.terrain = t;
    const phone = name === 'phone';
    check('the land\'s own draws stay few (phone 40, desktop 90)', ['plain', 'town', 'start'].every((k) => R.perf[k].land.draws <= (phone ? 40 : 90)), ['plain', 'town', 'start'].map((k) => R.perf[k].land.draws));
    check('chunks are made in little time (ms a chunk)', t.avgMs < 2500 * SLOW, t);
  }
  // ---------------------------------------------------------------- 6. doc 21 P7
  if (PARTS.includes('p7')) {
    step('p7');
    // O2: twice round the land (far tiles are let go after a few seconds in this test: ?dropms=4000)
    const round = async (k) => {
      for (const [x, y] of [[5.5, 6.35], [13.0, 2.4], [7.0, 1.6], [13.8, 8.25], [home.x, home.y]]) { await go(x, y, 0); await page.waitForTimeout(5000); await frames(6); }
      // (measured at home once the land has nothing left to make: the last 60 frames' median, the calls and triangles)
      await until('the land idle', () => { const t = window.__preview.land.terrain(); return t.busy === 0; }, 60000);
      await frames(70);
      return E(() => { const Q = window.__preview.quality(); return { ...Q.memory, frameMs: Q.frameMed ?? Q.frameMs, frameMean: Q.frameMs, calls: Q.calls, tris: Q.triangles }; });
    };
    const m1 = await round(1), m2 = await round(2);
    R.perf.longRide = { m1, m2, terrain: await L((land) => land.terrain()) };
    console.log(`  long ride: ${JSON.stringify(R.perf.longRide)}`);
    check('O2: far tiles are let go on a long ride', m2.dropped > 0, { dropped: m2.dropped, tiles: m2.tiles });
    // (the JS heap is reported, not checked: a browser collects its garbage when it likes)
    check('O2: the second round does not grow the memory on the GPU (geometries, textures within 10%)', m2.geometries <= m1.geometries * 1.1 + 20 && m2.textures <= m1.textures * 1.1 + 4, { m1, m2 });
    // (the frame's median time at the same place once the land is idle; the calls and triangles are told: the people
    // and the built tiles round home differ from one round to the next, w9f desktop 449 then 747 calls at the same
    // frame time; the time is weighed by the triangles drawn (more people round home, more to draw: w9g phone 777k
    // then 875k), and a software renderer on a shared machine varies, so it is given 35 % more)
    check('O2: the frame time does not grow on the second round', !m1.frameMs || m2.frameMs <= m1.frameMs * Math.max(1, m2.tris / m1.tris) * 1.35 + 30, { m1: { ms: m1.frameMs, mean: m1.frameMean, calls: m1.calls, tris: m1.tris }, m2: { ms: m2.frameMs, mean: m2.frameMean, calls: m2.calls, tris: m2.tris } });
    check('O2: the track of his steps stays short', (await E(() => window.__preview.game && window.__preview.game._game ? window.__preview.game._game.trail.length : 0)) <= 360);
    // N2: a goal inside a closed building: no solid line through the walls (dashed, "no road")
    await go(home.x, home.y, 0);
    await until('home tiles back', () => { const P = window.__preview, k = P.state(); return k.tiles.some((id) => { const [x, y] = id.slice(2).split('_').map(Number); return k.x_km >= x && k.x_km < x + 1 && k.y_km >= y && k.y_km < y + 1; }); }, 180000);
    await frames(10);
    const inside = await E(() => { const P = window.__preview, r = P.radar, me = P.state(); for (let d = 0.05; d < 0.4; d += 0.01) for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, b = { x: me.x_km + Math.sin(a) * d, y: me.y_km + Math.cos(a) * d }; if (r.pointInside(b)) return b; } return null; });
    if (inside) {
      await E(() => window.__preview.radar.setWaypoint(null)); await frames(3);
      await E((t) => window.__preview.radar.setWaypoint(t), inside);
      // (the route to this goal: its target is the new way mark, planned through)
      // (the game plans 5 ms a picture; at three seconds a picture, GitHub's desktop, 240 pictures were not enough: the plan gets 40 ms of work a turn here.
      // A found way may end up to 25 m from the goal, the radar's own rule)
      const rs = await E(([t, T]) => new Promise((ok) => { const t0 = performance.now(); const f = () => { window.__preview.radar.planNow(40); const r = window.__preview.radar.state(); if (r.route && !r.planning && r.target && Math.hypot(r.target.x - t.x, r.target.y - t.y) < 1e-6 && Math.hypot(r.route[r.route.length - 1].x - t.x, r.route[r.route.length - 1].y - t.y) < 0.026) ok(r); else if (performance.now() - t0 > T) ok(null); else setTimeout(f, 200); }; f(); }), [inside, 240000 * SLOW]);
      const legs = rs ? await E((rt) => { const r = window.__preview.radar; let n = 0; for (let i = 1; i < rt.length; i++) if (r.segmentHits(rt[i - 1], rt[i])) n++; return n; }, rs.route) : -1;
      check('N2: a goal no way reaches: the line is dashed (no solid line through a wall)', rs && (!rs.routeOk || legs === 0), { routeOk: rs && rs.routeOk, legs, n: rs && rs.route.length });
      await E(() => window.__preview.radar.setWaypoint(null));
    } else check('N2: a goal inside a building found', false);
    // the arena of the display of arms and the Indra pole ground: no house stands on them (doc: the second account's find)
    const open = await E(() => { const P = window.__preview, r = P.radar, out = {}; for (const [id, x, y] of [['arena', 9.35, 9.15], ['indra_pole', 8.6, 9.8]]) { let n = 0, k = 0; for (let a = 0; a < 6.28; a += 0.4) for (const d of [0, 0.012, 0.025]) { k++; if (r.pointInside({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d })) n++; } out[id] = { inside: n, of: k, loaded: P.state().tiles.some((t) => { const [tx, ty] = t.slice(2).split('_').map(Number); return x >= tx && x < tx + 1 && y >= ty && y < ty + 1; }) }; } return out; });
    check('the arena and the Indra pole ground are open (no roof over them within 25 m)', Object.values(open).every((o) => !o.loaded || o.inside === 0), open);
    // P2: a worn stick resting at 0.3 does not move him
    await E(() => { const fake = { index: 0, id: 'worn pad', connected: true, axes: [0.3, 0.3, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; window.__wornPad = fake; navigator.getGamepads = () => [fake]; });
    await frames(20);
    const sp = await E(() => window.__preview.state().speed);
    check('P2: a resting worn stick (0.3) does not move him', sp < 0.15, { speed: sp });
    // pushed well over (the controller in use), he walks; a key pressed after: the controller lets go
    await E(() => { window.__wornPad.axes = [0, -1, 0, 0]; }); await frames(20);
    const sp2 = await E(() => window.__preview.state().speed);
    await E(() => { window.__wornPad.axes = [0, -0.3, 0, 0]; }); await page.keyboard.press('KeyQ'); await frames(20);
    const sp3 = await E(() => window.__preview.state().speed);
    check('P2: the stick pushed moves him; at rest after a key, he stands', sp2 > 0.5 && sp3 < 0.15, { pushed: sp2, after: sp3 });
    await E(() => { navigator.getGamepads = () => []; });
    // I3: a body that fails to load: another built body, no dummy
    const body = await E(async () => {
      const g = window.__preview.game && window.__preview.game._game; if (!g) return null;
      const orig = g.c.loadCharacter; let first = null;
      g.c.loadCharacter = (url, col) => { if (!first) first = url; return url === first ? Promise.reject(new Error('test: no model')) : orig(url, col); };
      const id = g.spawnNpc({ npcId: 'test_body', model: 'master', entityId: 'test_body' });
      const n = g.npcs.get(id); const t0 = performance.now();
      while (!n.loaded && performance.now() - t0 < 300000) await new Promise((r) => setTimeout(r, 300));
      g.c.loadCharacter = orig;
      const out = { loaded: !!n.loaded, rig: !!n.rig, dummy: !!n.noBody, char: n.charId, s: Math.round((performance.now() - t0) / 1000) };
      g.despawnNpc(id); return out;
    });
    check('I3: a body that will not load is another built body, never a grey dummy', body && body.loaded && body.rig && !body.dummy, body);
    // H2: the same turn in one second at 30 and at 120 frames a second
    const turn = (fps) => { let d = 1; for (let i = 0; i < fps; i++) d -= d * turnK(1 / fps); return d; };
    check('H2: a person turning to him: the same after 1 s at 30 and 120 frames a second (within 5 degrees)', Math.abs(turn(30) - turn(120)) * 57.3 < 5, { at30: turn(30), at120: turn(120) });
  }
  check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
  await ctx.close();
}

try {
  const only = process.env.WORLD_ONLY;
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } }, '?q=low&dropms=4000');
  if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] }, '?dropms=4000');
} catch (e) { failed = true; console.error(e); report.fatal = String(e && e.stack || e); }
report.passes = passes; report.failed = failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(`${failed ? 'FAILED' : 'PASSED'}: ${passes} checks passed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
