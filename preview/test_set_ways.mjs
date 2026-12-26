// The walls of the story's own places (scene_places.js: a store's yard, a hall, a camp) and the ways: does the way of the
// people, of the radar's gold line and of a cut road go round them and in where they are open?  Without a browser, on the
// towns' real tiles (nine on GitHub, four here), with the game's own places, planner and wall tests.
// The fault it was made for: the way to the jars of the royal store led through the yard's mud wall (ch04); the walk grid
// was made before the yard stood there, and he was set down behind its closed side.
//   node test_set_ways.mjs       TILES=<assets/tiles>       SET_ONLY=loc_royal,...       PROVE=0  without the second part
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.json') ? [path.join(d, e.name)] : [])).sort();
Math.random = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
const only = process.env.SET_ONLY ? process.env.SET_ONLY.split(',') : null;
// who goes to which place, and what is fetched there
const used = new Map(), fetched = new Map();
for (const f of files(path.join(GAME, 'missions'))) { const d = JSON.parse(fs.readFileSync(f, 'utf8')), id = path.basename(f, '.json'); for (const st of d.stages || []) for (const o of st.objectives || []) if (o.location) { if (!used.has(o.location)) used.set(o.location, new Set()); used.get(o.location).add(id); if (o.type === 'collect') fetched.set(o.location, `${id}/${o.id}`); } }

const PROOF = ['loc_arena', 'loc_dice_hall', 'loc_royal_stables'];          // (places whose walls the way went through without the repair)
async function look(cut, only) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT); if (!tiles) return null;
  const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y }));
  const near = M.main.near({ world: w }), list = read('world/locations.json').locations, spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }]));
  // main.js treeAt: trunks and what stands in a place
  const treeAt = (p, pad = 0) => { const k = w.toWorldKm(p), e = w.tileAt(k.x, k.y); if (!e) return null; const x = (k.x - e.tile.x) * 1000, y = (k.y - e.tile.y) * 1000; if ((e.place.trees || []).some((t) => (t.pos[0] - x) ** 2 + (t.pos[1] - y) ** 2 < (0.3 + 0.25 * (t.size || 1) + pad) ** 2)) return 'tree'; return (e.place.dressSolids || []).some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < (s.r + pad) ** 2) ? 'solid' : null; };
  const g = Object.create(M.Game.prototype), noEl = { classList: { add() {}, remove() {} } };
  Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), locs: new Map(list.map((l) => [l.id, l])), locCache: new Map(), moved: new Map(), hub: { log() {}, clock: { hour: 10 }, missions: {} }, flags: { get: () => null }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles }, params: new URLSearchParams(), fadeEl: noEl, state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt }, camera: null });
  g.rawLocation = (id) => spot.get(id) || null; g.ground = (v) => w.heightAt(v, false);
  const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, cuts: [], dark: null, builtTile: (k) => !!w.tileAt(k.x, k.y), rawPlace: () => null }); g.sys = s; const W = s.ways = new M.Ways(g), N = W.planner.tiles.nav, felt = W.planner.tiles;
  const SP = g.places = new M.ScenePlaces(g); SP.walls = () => {}; if (SP.plans) { SP.list = list.filter((l) => M.SETS[l.set] && M.SETS[l.set].plan); g.progress = { chapter: 12 }; SP.plans(); delete g.progress; } SP.list = [];          // (the walls of the rooms are told by their plans, before they are built)
  const run = (it) => { let r; do r = it.next(); while (!r.done); return r.value; }, m = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000;
  // the first thing a man runs into on the straight legs of a way (a step to the side is allowed round one post): km, or null
  const meets = (P) => {
    let y = null, held = 0; for (let i = 1; i < P.length; i++) { const L = m(P[i - 1], P[i]), n = Math.max(1, Math.ceil(L / 0.25)), ux = (P[i].x - P[i - 1].x) * 1000 / (L || 1), uy = (P[i].y - P[i - 1].y) * 1000 / (L || 1);
      for (let k = 0; k <= n; k++) { const c = { x: P[i - 1].x + (P[i].x - P[i - 1].x) * k / n, y: P[i - 1].y + (P[i].y - P[i - 1].y) * k / n }, open = [0, 0.7, -0.7, 1.4, -1.4].some((o) => !treeAt(g.sceneOf(g.kmToF0({ x: c.x - uy * o / 1000, y: c.y + ux * o / 1000 })), 0.12)); held = open ? 0 : held + 1; if (held > 1) return c; } }
    return null;
  };
  const out = [], noWay = [], left = [], times = [], far0 = []; let ways = 0, sets = 0;
  for (const l of list) {
    const at = spot.get(l.id), S = l.set && M.SETS[l.set]; if (!at || !S || !w.tileAt(at.x, at.y) || (only && !only.some((o) => l.id.startsWith(o)))) continue;
    // a place far off the tile's middle: its grid is made without the place, as when a town comes in before he is near
    for (const e of w.tiles.values()) if (m(at, { x: e.tile.x + 0.5, y: e.tile.y + 0.5 }) < 900) { const gr = N.grid(e); while (!gr.done) { if (gr.job.next().done) { gr.done = true; gr.job = null; } } } N.fresh && N.fresh();
    const keep = new Map([...N.grids].map(([id, q]) => [id, [q.blk.slice(), q.over.size]]));
    let st = 'on'; try { st = S.state ? S.state(g) : 'on'; } catch { st = 'on'; } SP.build(l, S, at, st || 'on'); const L = SP.live.get(l.id); if (!L || !L.solids.length) { if (L) SP.drop(l.id); continue; } sets++;
    N.fresh && N.fresh(); { let ms = 1e9; for (let i = 0; i < 5; i++) { for (const q of N.grids.values()) q.sig = -1; const t0 = performance.now(); N.fresh && N.fresh(); ms = Math.min(ms, performance.now() - t0); } times.push(ms); if (process.env.SET_ALL) console.log('   ms', l.id, L.solids.length, ms.toFixed(2)); }          // (the best of five: the machine is shared)
    const goal = W.km(g.free(g.onGround(g.kmToF0(at)), 6, 0.6)); 
    // SET_MAP=<place,...>: a metre a sign.  # wall, o something of the place, - closed for the walk grid, + a man comes here from the middle, . open but he does not
    if (process.env.SET_MAP && !cut && process.env.SET_MAP.split(',').includes(l.id)) {
      const n = 90, H = 45, seen = new Uint8Array(n * n), c0 = W.f0(goal), q = [[H, H]], pt = (i, j) => W.km({ x: c0.x + i - H, z: c0.z - (j - H) }); seen[H * n + H] = 1;
      while (q.length) { const [i, j] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= n || v >= n || seen[v * n + u] || !felt.open(pt(i, j), pt(u, v))) continue; seen[v * n + u] = 1; q.push([u, v]); } }
      for (let j = n - 1; j >= 0; j--) { let t = ''; for (let i = 0; i < n; i++) { const k = pt(i, j), p = g.sceneOf(g.onGround(g.kmToF0(k))); t += seen[j * n + i] ? '+' : treeAt(p, 0) ? 'o' : [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => near.wallAhead(p, V(a, 0, b), 0.6)) ? '#' : N.blockedKm(k.x, k.y) ? '-' : '.'; } console.log(`   ${t}  ${pt(0, j).y.toFixed(3)}`); }
      console.log(`   ${l.id}: x from ${pt(0, 0).x.toFixed(3)}, a metre a sign`);
    }
    let none = 0, tried = 0; const miss = [];
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 4, far = k < 8 ? 0.07 : 0.025, q = g.free(g.onGround(g.kmToF0({ x: at.x + Math.sin(a) * far, y: at.y + Math.cos(a) * far })), 12, 0.8), from = W.km(q); if (!w.tileAt(from.x, from.y) || treeAt(g.sceneOf(q.clone()), 0.2) || run(felt.exit(from)) === null) continue; tried++; ways++;
      const r = run(felt.plan(from, goal)); if (!r || m(r[r.length - 1], goal) > 3) { none++; miss.push(from); if (process.env.SET_ALL) console.log('   none', l.id, JSON.stringify(from), JSON.stringify(goal), r ? `ends ${Math.round(m(r[r.length - 1], goal))} m short` : 'no plan', `felt from the goal: ${!!run(felt.exit(goal))}`); continue; } const hit = meets(r); if (hit) out.push([l.id, `from ${Math.round(a * 57.3) % 360} deg, ${far * 1000} m`, 'through a wall at', hit.x.toFixed(4), hit.y.toFixed(4)].join(' '));
    }
    SP.drop(l.id); N.fresh && N.fresh(); for (const [id, [blk, over]] of keep) { const q = N.grids.get(id); if (!q || q.over.size !== over || q.blk.some((v, i) => v !== blk[i])) left.push(`${l.id} on ${id}`); }
    // (from there no way leads to it without the place either: water, the town's own wall)
    const own = miss.filter((q) => { const r = run(felt.plan(q, goal)); return r && m(r[r.length - 1], goal) < 3; }).length; if (own < none) far0.push(`${l.id} ${none - own}`);
    if (tried && own === tried) noWay.push(`${l.id} (${l.set}) of ${[...(used.get(l.id) || ['nobody'])].slice(0, 4).join(', ')}`); else if (own) out.push(`${l.id} no way from ${own} of ${tried} sides`);
  }
  // the gold line of the radar to every goal of the missions in the towns, from 350 m in the north, east, south and west: is one
  // found, and with how much work (ms; a phone gives it 3 ms a picture)?
  const line = { n: 0, slow: [], none: [], river: [], most: 0 }; if (!cut && process.env.LINE !== '0') for (const l of list) {
    const at = spot.get(l.id), S = l.set && M.SETS[l.set]; if (!at || !used.has(l.id) || !w.tileAt(at.x, at.y) || (only && !only.some((o) => l.id.startsWith(o)))) continue;
    if (S) { let st = 'on'; try { st = S.state ? S.state(g) : 'on'; } catch { st = 'on'; } SP.build(l, S, at, st || 'on'); }
    // (the goal is where the game itself puts it: Game.location, open ground beside the designed spot)
    g.locCache.clear(); const to = g.location(l.id);
    for (const [dx, dy, name] of [[0, 0.35, 'north'], [0.35, 0, 'east'], [0, -0.35, 'south'], [-0.35, 0, 'west']]) {
      const q = g.free(g.onGround(g.kmToF0({ x: at.x + dx, y: at.y + dy })), 12, 0.8), a = W.km(q); if (!w.tileAt(a.x, a.y) || !w.tileAt(a.x, a.y - 0.04) || !w.tileAt(to.x, to.y - 0.004) || g.ground(q) < -0.45 || !run(felt.exit(a))) continue; line.n++;          // (a start within 40 m of a tile that is not on this page is not asked: the way out of its lane may lead over it)
      const t0 = performance.now(), r = run(felt.plan(a, { x: to.x, y: to.y })), ms = performance.now() - t0; line.most = Math.max(line.most, ms); const short = r ? m(r[r.length - 1], to) : null, say = `${l.id} from the ${name}, ${Math.round(ms)} ms${r ? '' : ', no way'}${r && short > 6 ? `, ends ${Math.round(short)} m short` : ''}${run(felt.exit(to)) ? '' : ', nobody comes out of the goal'}`;
      // (deep water lies between: no way on foot is the right answer there)
      let wet = false; for (let k = 0; k <= 60; k++) { const h = g.ground(g.kmToF0({ x: a.x + (to.x - a.x) * k / 60, y: a.y + (to.y - a.y) * k / 60 })); if (h !== null && h < -0.45) wet = true; }
      if ((!r || short > 6) && wet) line.river.push(say); else if (!r || short > 6) line.none.push(`${say} (${a.x.toFixed(4)},${a.y.toFixed(4)} to ${to.x.toFixed(4)},${to.y.toFixed(4)})`); else if (ms > 400) line.slow.push(say);
    }
    if (S && SP.live.has(l.id)) SP.drop(l.id);
  }
  // spots learned by running against them may never shut him in: a ring of them round the hero before a house's wall (where
  // the test's player stood for 390 s), and there is a way all the same
  // (looked for on any make of the town: a yard or a lane he can walk out of, where a ring of such spots closes the way)
  const Fe = M.Feet && new M.Feet({ g }); let shut = null; if (Fe) {
    const to = g.free(g.onGround(g.kmToF0({ x: 9.225, y: 9.6885 })), 6, 0.6), ring = (h) => { const S = []; for (let a = 0; a < 6.28; a += 0.25) S.push({ x: h.x + Math.cos(a) * 2, z: h.z + Math.sin(a) * 2, r: 0.7, till: 1e9 }); return S; }; let n = 0;
    for (let i = 0; i < 400 && !(shut && n >= 5); i++) {
      const c = { x: 9.1 + (i % 20) * 0.011, y: 9.62 + Math.floor(i / 20) * 0.0063 }; if (!w.tileAt(c.x, c.y)) continue; const h = g.onGround(g.kmToF0(c)); if (treeAt(g.sceneOf(h.clone()), 0.4)) continue;
      W.shun = []; if (!run(felt.plan(c, W.km(to)))) continue; W.shun = ring(h); if (run(felt.plan(c, W.km(to)))) { W.shun = []; continue; }
      n++; const r = Fe.route(h, to); if (!shut || !r.pts) shut = { at: [+c.x.toFixed(4), +c.y.toFixed(4)], way: r.pts ? Math.round(r.len) : null, why: r.why, left: W.shun.length }; W.shun = []; if (!r.pts) break;
    }
    if (shut) shut.spots = n;
  }
  return { line, far0, out, noWay, left, ways, sets, shut, ms: Math.max(0, ...times) };
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
const r = await look(null, only);
if (!r) console.log("skipped: the towns' real tiles are not at hand");
else {
  for (const o of r.out) console.log('  ', o); for (const o of r.noWay) console.log('   nobody can go in:', o); for (const o of r.left) console.log('   something is left:', o);
  if (only && !r.sets) { console.log(`FAIL no place matched SET_ONLY=${only}: this test knows only places with a set in the built towns (${BUILT.join(', ')}); the places on open land: test_set_ways_land.mjs`); process.exit(1); }
  say('the way to a place of the story goes round its walls and in where it is open, from all sides', !r.out.length && r.ways > (only ? 0 : 100), { sets: r.sets, ways: r.ways, wrong: r.out.length, no_way_without_it_either: r.far0 });
  say('no place of a mission is shut on all sides', !r.noWay.length, { shut: r.noWay.length });
  say('a place that goes takes its walls out of the walk grid again', !r.left.length, { left: r.left.length });
  say('its walls are marked in little time (ms, the longest)', r.ms < 4, { ms: Math.round(r.ms * 100) / 100 });
  if (process.env.LINE !== '0') { for (const o of r.line.none) console.log('   no line:', o); for (const o of r.line.river) console.log('   over the river:', o); for (const o of r.line.slow) console.log('   slow line:', o); say('a gold line is found to every goal in the towns', !r.line.none.length && r.line.n > (only ? 0 : 100), { lines: r.line.n, none: r.line.none.length, over_a_river: r.line.river.length, slow: r.line.slow.length, longest_ms: Math.round(r.line.most) }); }
  say('spots he once ran against never shut him in', !!(r.shut && r.shut.way), r.shut || 'no spot found to ask it at');
  if (process.env.PROVE !== '0') { const c = await look([['game/nav.js', "const S = e.place && e.place.dressSolids, sig = lastOf(S); if", "const S = null, sig = 0; if"], ['game/autopilot_walk.js', 'if (r.loose && W.shun.length)', 'if (false)']], only || PROOF); if (process.env.SET_ALL) for (const o of c.out) console.log('   (without)', o); say('without the repair the way goes through walls, and he is shut in', c.out.length > 0 && c.shut && !c.shut.way, { through: c.out.length, shut: c.shut }); }
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
