// The roads into the built towns, on the real tiles: what stands on them?  (Nine tiles on GitHub's page, four here.)
// TOWN_PARTS=look    TOWN_AT=7.515_9.604,7.37_9.632 : what is built round each point (kind, size, metres from it), a map of
//                    the ground a metre a sign (# wall, o trunk or thing, . free, ~ no ground), and with the page two
//                    pictures: from above and from the driver's seat (out/town_roads).  Prints only what it finds.
//                    TOWN_VIEW=south: a third one, from 20 m south of it to the north.
//   node test_town_roads.mjs      (after: npm run build)
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs'; import { serve } from './serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/town_roads'), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8')); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.TOWN_PARTS || 'look').split(','); if (!PARTS.includes('look')) process.env.TOWN_AT = '';
const PTS = (process.env.TOWN_AT ?? '7.515_9.604,7.37_9.632').split(',').filter(Boolean).map((p) => p.split('_').map(Number)), id = (x, y) => `t_${String(Math.floor(x)).padStart(2, '0')}_${String(Math.floor(y)).padStart(2, '0')}`;
if (PTS.length) { const M = await code(null), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, [...new Set(PTS.map(([x, y]) => id(x, y)))]); if (!tiles) { console.log('FAIL the tiles are not on this page'); process.exit(1); }
const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); const near = M.main.near({ world: w, land: null });
const round = (v) => Math.round(v * 10) / 10;
function kinds(e, x, y, r) {
  const out = []; for (const [k, l] of Object.entries(e.place)) if (Array.isArray(l) && k !== 'dressSolids') for (const b of l) { const p = b && (b.pos || (Array.isArray(b) && typeof b[0] === 'number' ? b : null)); if (!p) continue; const d = Math.hypot(p[0] - x, p[1] - y); if (d < r) out.push([d, `${k}: ${b.id || b.kind || b.type || ''} ${round(d)} m off, east ${round(p[0] - x)} north ${round(p[1] - y)}, size ${JSON.stringify(b.size || b.size_m || b.dims || b.w || '')}, yaw ${b.yaw_deg ?? b.yaw ?? ''}`]); }
  return out.sort((a, b) => a[0] - b[0]).map((q) => q[1]);
}
function sign(X, Y) { const e = w.tileAt(X, Y); if (!e) return ' '; const p = w.toLocal(X, Y, 0), g = near.floorAt(V(p.x, 0, p.z), 30), gy = w.heightAt(V(p.x, 0, p.z), false); if (gy === null) return '~'; p.y = gy; void g;
  if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => near.wallAhead(p, V(a, 0, b), 0.25))) return '#'; const lx = (X - e.tile.x) * 1000, ly = (Y - e.tile.y) * 1000; for (const t of e.place.trees || []) if (Math.hypot(t.pos[0] - lx, t.pos[1] - ly) < 0.3 + 0.25 * (t.size || 1)) return 'o'; const hit = M.solidAt ? M.solidAt(w, p, 0.1) : null; return hit ? 'o' : '.'; }
for (const [x, y] of PTS) {
  const e = w.tileAt(x, y), lx = (x - e.tile.x) * 1000, ly = (y - e.tile.y) * 1000; console.log(`AT ${x} ${y} on ${e.tile.id}`); for (const l of kinds(e, lx, ly, 22).slice(0, 30)) console.log('   ' + l);
  for (const r of e.place.roads || []) { const L = r.points || r.line || r.path; if (!L) continue; let least = 1e9; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], ux = b[0] - a[0], uy = b[1] - a[1], t = Math.max(0, Math.min(1, ((lx - a[0]) * ux + (ly - a[1]) * uy) / (ux * ux + uy * uy || 1))); least = Math.min(least, Math.hypot(lx - a[0] - ux * t, ly - a[1] - uy * t)); } if (least < 40) console.log(`   road ${r.id || r.kind || ''}: its middle ${round(least)} m off, width ${r.width || r.width_m || '?'}`); }
  console.log(`   map 60 x 40 m, north up, X the point`); for (let j = 20; j >= -20; j--) { let s = ''; for (let i = -30; i <= 30; i++) s += i === 0 && j === 0 ? 'X' : sign(x + i / 1000, y + j / 1000); console.log('   ' + s + '  ' + (y + j / 1000).toFixed(3)); }
}
if (PTS.length > 1) { const x0 = Math.min(...PTS.map((p) => p[0])) - 0.09, x1 = Math.max(...PTS.map((p) => p[0])) + 0.03, y0 = Math.min(...PTS.map((p) => p[1])) - 0.05, y1 = Math.max(...PTS.map((p) => p[1])) + 0.02; console.log(`WHOLE ${x0.toFixed(3)} to ${x1.toFixed(3)} east, 2 m a sign`); for (let y = y1; y >= y0; y -= 0.002) { let s = ''; for (let x = x0; x <= x1; x += 0.002) s += sign(x, y); console.log('   ' + s + '  ' + y.toFixed(3)); } }
}
if (PTS.length && process.env.TOWN_PICS !== '0') {
  const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
  const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await b.newContext({ viewport: { width: 800, height: 360 } })).newPage(); page.setDefaultTimeout(400000); page.on('pageerror', (e) => console.log('page error', String(e).slice(0, 200)));
  await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&skipintro=1&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 300 });
  for (const [x, y] of PTS) for (const [name, from, up, look] of [['above', [0, -4], 45, [0, 0]], ['driver', [22, 0], 2.6, [-10, 0]], ...(process.env.TOWN_VIEW === 'south' ? [['south', [0, -20], 2.6, [0, 10]]] : [])]) {
    const n = await page.evaluate(async ([x, y, from, up, look]) => { const P = window.__preview, g = P.game._game, f = () => new Promise((r) => requestAnimationFrame(r)); g.placeHero(g.onGround(g.kmToF0({ x: x + from[0] / 1000, y: y + from[1] / 1000 })), -Math.PI / 2); for (let i = 0, t = performance.now(); i < 20 || (performance.now() - t < 25000 && (!g.world.tileAt(x, y) || i < 60)); i++) await f();
      const at = (a, b, h) => { const v = g.sceneOf(g.onGround(g.kmToF0({ x: x + a / 1000, y: y + b / 1000 }))); v.y += h; return v; }; g.camOverride = () => ({ pos: at(from[0], from[1], up), look: at(look[0], look[1], up < 10 ? 1.5 : 0) }); for (let i = 0; i < 12 || (g.clearingNear && g.clearingNear(g.heroF0()) && i < 200); i++) await f(); return !!g.world.tileAt(x, y); }, [x, y, from, up, look]);
    const file = `${name}_${x}_${y}.jpg`; await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 80 }); console.log(`picture ${file}, on a built tile: ${n}`);
  }
  await b.close(); s.close();
}
// TOWN_PARTS=open   TOWN_ROOM=28x22  TOWN_IN=9_9.4_9.35_9.95 : ground that wide and deep (east, north, metres) with no wall and no trunk on it,
// for a place of the story: put there no house has to be cut for it.  The middle of each, and how far the next street cell is open round it
if (PARTS.includes('open')) {
  const M = await code(null), tiles = await realTiles(M, BUILT); if (!tiles) process.exit(1); const w = worldOf(M, tiles), N = new M.Nav(w), C = 1000 / 320, [W, H] = (process.env.TOWN_ROOM || '28x22').split('x').map((v) => Math.ceil(v / C)), [x0, y0, x1, y1] = (process.env.TOWN_IN || '9_9.4_9.35_9.95').split('_').map(Number);
  for (const e of w.tiles.values()) { const g = N.grid(e); while (!g.done) if (g.job.next().done) { g.done = true; g.job = null; } }
  const cell = (v) => Math.floor(v * 1000 / C), tree = (x, y) => { const e = w.tileAt(x, y); return !e || (e.place.trees || []).some((t) => Math.hypot(t.pos[0] - (x - e.tile.x) * 1000, t.pos[1] - (y - e.tile.y) * 1000) < 2.2); }, found = [];
  for (let j = cell(y0); j < cell(y1); j++) for (let i = cell(x0); i < cell(x1); i++) {
    let ok = true, trees = 0; for (let b = 0; b < H && ok; b++) for (let a = 0; a < W && ok; a++) if (N.blockedGlobal(i + a, j + b)) ok = false; else if (tree((i + a + 0.5) * C / 1000, (j + b + 0.5) * C / 1000)) trees++;
    if (!ok || trees > 1) continue; const c = [(i + W / 2) * C / 1000, (j + H / 2) * C / 1000]; if (found.some((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) < 0.02)) continue; let round = 0; for (let k = 0; k < 24; k++) { const d = k * Math.PI / 12; if (!N.blockedGlobal(cell(c[0] + Math.sin(d) * 0.026), cell(c[1] + Math.cos(d) * 0.026))) round++; } found.push([...c, trees, round]);
  }
  for (const q of found) console.log(`   open ${q[0].toFixed(4)},${q[1].toFixed(4)} trees ${q[2]} open round it ${q[3]}/24`); console.log(`open grounds: ${found.length}`);
}
// TOWN_PARTS=line: the gold line of the radar, that a player with a cart follows, to every mark a team drives to in the
// built towns, from 350 m in the north, east, south and west: it never runs through a wall
let bad = 0;
if (PARTS.includes('line')) {
  const goals = new Map(), dir = path.join(HERE, '../game/missions'); for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) for (const st of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).stages || []) for (const o of st.objectives || []) { const p = o.params || {}; if (o.location && !p.rowing && !p.swim && (o.type === 'drive_chariot' || p.cart || p.vehicle || p.by_chariot || p.tow) && !/boat|raft|ferry/.test(`${p.vehicle || ''} ${o.target || ''}`)) goals.set(o.location, `${f.slice(0, -5)}/${o.id}`); }
  const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
  const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await b.newContext({ viewport: { width: 400, height: 200 } })).newPage(); page.setDefaultTimeout(400000);
  await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&skipintro=1&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 300 }); let n = 0, most = 0; const kinds = {}, works = [];
  for (const [loc, who] of goals) {
    const r = await page.evaluate(async (loc) => {
      const P = window.__preview, g = P.game._game, W = g.world, f = () => new Promise((q) => requestAnimationFrame(q)), l = { ...(g.rawLocation(loc, 0) || g.location(loc) || {}) }; if (l.x === undefined) return null; if (!W.m.tiles.some((t) => t.x === Math.floor(l.x) && t.y === Math.floor(l.y))) return null;
      const out = []; for (const [dx, dy, name] of [[0, 0.35, 'north'], [0.35, 0, 'east'], [0, -0.35, 'south'], [-0.35, 0, 'west']]) {
        const T = g.sys.ways.planner.tiles, run = (it) => { let o; do o = it.next(); while (!o.done); return o.value; }, put = (f) => g.placeHero(g.onGround(g.free(g.kmToF0({ x: l.x + dx * f, y: l.y + dy * f }), 12, 1)), 0); put(1); const t0 = performance.now(), in_ = () => { const e = W.tileAt(l.x, l.y); return e && e.collider; }; while (performance.now() - t0 < 20000 && (!in_() || g.sys.dark || g.clearingNear(g.heroF0(), 25))) await f(); if (!in_()) { out.push([name, 'the town did not come in']); continue; }
        // (a start in a yard that is closed on all sides: no player stands there; from a little nearer or farther)
        for (const f of [1, 0.93, 1.07, 0.86, 1.14, 0.8]) { put(f); const a = g.f0ToKm(g.heroF0()), e = W.tileAt(a.x, a.y); if (!e) break; const N = T.nav, q = N.grid(e); while (N.make(q, e)); if (run(T.exit(a)) || run(T.exit(a, null, 0.5))) break; } g.locCache.delete(loc); const L0 = g.location(loc); if (L0) { l.x = L0.x; l.y = L0.y; }          // (the mark is where the game puts it: open ground beside the designed spot)
        P.radar.setWaypoint(null); await f(); P.radar.setWaypoint({ x: l.x, y: l.y }); let st = {}; const t1 = performance.now();         // (the page here draws one to three pictures a second, with 3 ms of planning in each: the planner is given its time between them, and its work is what counts)
        for (let i = 0; performance.now() - t1 < 90000; i++) { await f(); st = P.radar.state(); if (st.route && !st.planning && i > 8) break; if (st.planning) P.radar.planNow(100); } st = P.radar.state(); const took = st.jobMs;          // (its work; the grids of the tiles are made ahead and not counted)
        let wet = false; for (let k = 0; k <= 60; k++) { const h = g.ground(g.kmToF0({ x: st.hero.x + (l.x - st.hero.x) * k / 60, y: st.hero.y + (l.y - st.hero.y) * k / 60 })); if (h !== null && h < -0.45) wet = true; }
        if (!st.route) { out.push([name, 'NO LINE', took + ' ms of work', st.planning ? 'still planning' : 'the planner stands still', JSON.stringify(st.nav)]); continue; }
        if (!st.routeOk) { out.push([name, wet ? 'over a river: no way on foot' : 'NO WAY FOUND', took + ' ms', `${st.hero.x.toFixed(4)},${st.hero.y.toFixed(4)} to ${l.x.toFixed(4)},${l.y.toFixed(4)}`]); continue; } const hits = []; let len = 0; const me = st.hero;
        for (let i = 1; i < st.route.length; i++) { const p = st.route[i - 1], q = st.route[i], L = Math.hypot(q.x - p.x, q.y - p.y) * 1000, m = Math.max(1, Math.ceil(L / 15)); len += L; for (let k = 0; k < m; k++) { const at = (u) => ({ x: p.x + (q.x - p.x) * u / m, y: p.y + (q.y - p.y) * u / m }), a = at(k), c = at(k + 1); if (Math.hypot(a.x - me.x, a.y - me.y) < 0.012 || Math.hypot(c.x - l.x, c.y - l.y) < 0.012) continue; if (P.radar.segmentHits(a, c)) hits.push([+a.x.toFixed(4), +a.y.toFixed(4)]); } }
        out.push([name, hits.length ? 'THROUGH A WALL' : 'free', Math.round(len) + ' m', took + ' ms', ...hits.slice(0, 3)]); }
      return out; }, loc);
    if (!r) continue; for (const q of r) { n++; const what = /^(NO|THR)/.test(q[1]) ? q[1] : q[1].startsWith('the town') ? 'NOT IN' : q[1]; kinds[what] = (kinds[what] || 0) + 1; { const ms = parseInt(q.find((v) => /^\d+ ms/.test(v))) || 0; most = Math.max(most, ms); works.push([`${loc} from the ${q[0]}`, ms]); } if (q[1] !== 'free') { if (!/river/.test(q[1])) bad++; console.log(`   ${loc} (${who}) from the ${q.map((v) => (Array.isArray(v) ? v.join('/') : v)).join(', ')}`); } }
  }
  works.sort((a, b) => b[1] - a[1]); for (const [who, ms] of works.slice(0, 3)) console.log(`   the longest: ${who}, ${ms} ms of work: ${Math.ceil(ms / 3)} pictures at 3 ms, ${(ms / 90).toFixed(1)} s at 30 a second`);
  if (!n) bad++; console.log(`${bad ? 'FAIL' : 'PASS'} a gold line is found from every side, and it runs through no wall ${JSON.stringify({ lines: n, bad, ...kinds, longest_ms: most })}`); await b.close(); s.close();
}
console.log('TOWN ROADS: ' + (bad ? 'FAILED' : 'done')); process.exit(bad ? 1 : 0);
