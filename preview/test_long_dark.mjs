// The dark ends after 3.5 s at the latest when files are still to come, after 5 s on a cut road and 8 s where a scene begins
// (game/systems.js LATE_S, ROAD_S, SCENE_S), whatever is not in the world yet, and he
// never stands in a wall that comes in on top of him: the ground is asked of the piece's own plan (game/coming_ground.js).
// Every cut road that ends in the towns' real tiles, and every scene he is brought to there (params.start_at), with the game's own cutRoad, updateCut and WalledIn; no browser.
//   to come   the piece's files are still in the download; it comes in 20 s later
//   slow      the files are there, the phone still builds the piece; 20 s later
//   late      the piece comes in as the dark ends (4.7 s; a scene 7.7 s)
//   quick     the piece is there after a second: he stands where he stood before there was any limit
// The fault it was made for: 8.6 s of black on the first road of ch01_iron_for_the_smith, while the packs came in.
//   node test_long_dark.mjs       TILES=<assets/tiles>       ONLY=ch01_,...       LIST=1
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, tilesAt, BUILT } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), only = process.env.ONLY && process.env.ONLY.split(',');
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
let clock = 0; const real = performance.now.bind(performance);
const LONG = (how, scene) => (how === 'to come' ? 3.65 : scene ? 8.15 : 5.15);          // (the limit and the last picture's step)

async function look(cut = null, hows = [['to come', 20], ['slow', 20], ['late', 4.7], ['quick', 1]]) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT); if (!tiles) return null; const dir = tilesAt();
  const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); const all = new Map(w.tiles); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y, id: e.tile.id, placements: `${e.tile.id}/${e.tile.id}_placements.json` }));
  const fn = new M.LandFn(spec), group = new T.Group(), towns = new M.LandTowns({ world: w, group, fn, spec, phone: true }), roads = new M.LandRoads({ world: w, group, fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) });
  const land = w.land = { towns, roads, spec, fn, treeAt: (p, pad) => towns.bump(p, pad), wallAhead: (p, d, l) => towns.wallAhead(p, d, l), heightAt: (p) => { const k = w.toWorldKm(p); return fn.height(k.x, k.y); }, ready: () => ({ catch: () => ({ then: (f) => f() }) }) }; roads.buildGraph();
  const spot = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }])), near = M.main.near({ world: w, land }), mount = { driving: false, riding: false, chariot: { pos: V(), yaw: 0 }, horse: { pos: V(), yaw: 0, state: 'ridden' } };
  const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), locCache: new Map(), moved: new Map(), locs: new Map(read('world/locations.json').locations.map((l) => [l.id, l])), hub: { log() {}, clock: { hour: 10 }, missions: {} }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles },
    state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: () => null, heroControls: { mount } }, camera: null, progress: { chapter: 1 }, flags: { get: () => null }, rawLocation: (id) => spot.get(id) || null });
  g.placeHero = (at, yaw) => { g.state.pos.copy(at); g.state.yaw = yaw; };
  let said = null; const talk = { queue: [], current: null, cur: null, line: 0, speakerTooFar: () => false, showPage: () => { said = said + ', said ' + (s.dark ? 'in the dark' : 'in the light'); } };          // (the scene's first words)
  const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, cuts: [], passengers: () => [], passengerOf: () => false, rawPlace: () => null, standInPlace: (id, raw) => raw }); Object.defineProperty(s, 'ctx', { value: { entitiesFor: () => [], resolveLocation: (id) => g.location(id), cleanup: [], runner: { dialogue: talk, tracker: { active: [] } } } });
  g.sys = s; g.hud.showSubtitle = (x) => { if (x === null) said = 'taken off'; }; s.ways = new M.Ways(g); g.places = new M.ScenePlaces(g); g.places.walls = () => {}; const planner = s.ways.planner.tiles, run = (it) => { let o; do o = it.next(); while (!o.done); return o.value; };
  const plan = new Map(), then = (v) => ({ then: (f) => { f(v); return { catch() {} }; } });          // (read at once: the clock here is the test's own)
  const go = (r, how, at) => {          // at: the second the piece comes in
    if (r.scene && how === 'late') at += 3; said = null; talk.cur = r.scene ? { conv: { lines: [{}, {}] } } : null; talk.line = 0;
    clock = 0; s.dark = s.coming = null; s.cuts = []; s.darkFor = []; g.npcs = new Map(); g.locCache.clear(); for (const id of [...g.places.live.keys()]) g.places.drop(id); mount.driving = mount.riding = false;
    const { from, to } = r, late = [...all].filter(([, e]) => Math.floor(to.x) === e.tile.x && Math.floor(to.y) === e.tile.y || Math.hypot(e.tile.x + 0.5 - from.x, e.tile.y + 0.5 - from.y) >= 0.75).map(([id]) => id); s.toCome = (k) => how === 'to come' && !!s.builtTile(k) && !w.tileAt(k.x, k.y); M.content.tileReady = () => how !== 'to come';
    const body = M.setDown.bodyOn(g, r.d); mount.driving = body === 'team'; mount.riding = body === 'horse'; w.tiles = new Map(all); g.placeHero(g.onGround(g.kmToF0(from)), 0); if (!r.scene && !s.far({ d: r.d, goal: g.onGround(g.kmToF0(to)), m: r.m })) return null; w.tiles = new Map([...all].filter(([id]) => !late.includes(id))); g.placeHero(g.onGround(g.kmToF0(from)), 0);
    const W = g.walledIn = new M.WalledIn(g); if (r.scene) s.startAt(r.place, 0); else s.cutRoad({ d: r.d, id: r.place, goal: g.onGround(g.kmToF0(to)), m: r.m, t: 9, from: g.heroF0() });
    let dark = null, inWall = null, y = null; const tick = (dt) => { clock += dt * 1000; if (clock / 1000 >= at && w.tiles.size !== all.size) w.tiles = new Map(all); s.updateCut(dt); W.update(); };
    if (!s.coming && M.ComingGround) { s.coming = new M.ComingGround(g); s.coming.read = (u) => { const f = path.join(dir, u.replace(/^assets\//, '')); if (!plan.has(f)) plan.set(f, JSON.parse(fs.readFileSync(f))); return then(plan.get(f)); }; }
    for (let t = 0; t < 12 && s.dark; t += 0.1) tick(0.1); dark = clock / 1000; const lit = g.heroF0(), k = g.f0ToKm(lit), here = !!w.tileAt(k.x, k.y);
    // what comes in now: does he stand in it?
    const now = w.tiles; w.tiles = new Map(all); g.floors = null; const p = lit.clone(); inWall = body !== 'boat' && !M.setDown.roomFor(g, p, g.state.yaw, 'foot', 9); w.tiles = now; g.floors = null;
    for (let t = clock / 1000; t < at + 3; t += 0.1) tick(0.1); for (let i = 0; i < 40; i++) tick(0.1);
    const h = g.heroF0(), q = g.f0ToKm(h); y = g.ground(h) - h.y; const e = w.tileAt(q.x, q.y); let out = true; if (e && body !== 'boat') { const N = planner.nav.grid(e); while (planner.nav.make(N, e)); out = !!(run(planner.exit(q)) || run(planner.exit(q, null, 0.5))); }
    // and the way he still has to go, with the walls that came: none, or how many metres
    const goal = to, c = body === 'boat' ? null : (body !== 'foot' && s.ways.whole(q, goal, false)) || s.ways.whole(q, goal, true); let way = c ? 0 : null; if (c) { let a = q; for (const r of c) { way += Math.hypot(r.x - a.x, r.y - a.y) * 1000; a = r; } way = Math.round(way); }
    return { scene: !!r.scene, said, dark: +dark.toFixed(1), m: r.m, way: r.scene ? 0 : way, wayless: !r.scene && body !== 'boat' && way === null, body, here, inWall, out, under: +y.toFixed(2), moved: Math.round(Math.hypot(lit.x - h.x, lit.z - h.z)), at: [+k.x.toFixed(4), +k.y.toFixed(4)] };
  };
  const list = [], seen = new Set();
  for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) {
    const id = f.slice(0, -5); if (only && !only.some((o) => id.startsWith(o))) continue; const d = read('missions/' + f); let at = spot.get((d.trigger && d.trigger.location) || (d.giver && d.giver.location)) || null;
    for (const st of d.stages || []) for (const o of st.objectives || []) {
      const p = o.params || {}, begin = p.start_at && spot.get(p.start_at); if (begin && [...all.values()].some((e) => Math.floor(begin.x) === e.tile.x && Math.floor(begin.y) === e.tile.y) && !seen.has(p.start_at)) { seen.add(p.start_at); const goal = spot.get(o.location) || begin; list.push({ name: `${id}/${o.id} begins at ${p.start_at}`, scene: true, d: { type: 'go_to', id: o.id, params: {} }, place: p.start_at, to: begin, from: { x: begin.x - 0.4, y: begin.y - 3 }, goal, m: 0 }); }
      const place = o.location || (/^loc_/.test(o.target || '') ? o.target : null), to = spot.get(place), from = spot.get(p.start_at) || at, m = Number(p.cut_to_m) || 0; if (to) at = to; if (!to || !from || !(m > 0) || ![...all.values()].some((e) => Math.floor(to.x) === e.tile.x && Math.floor(to.y) === e.tile.y)) continue;
      const key = [from.x, from.y, to.x, to.y, m].join(); if (seen.has(key)) continue; seen.add(key); list.push({ name: `${id}/${o.id}`, d: { type: o.type, id: o.id, target: o.target, params: p }, place, to, from, m });
    }
  }
  performance.now = () => clock; const res = {}; try { for (const [how, at] of hows) res[how] = list.map((r) => { const o = go(r, how, at); return o && { name: r.name, ...o }; }).filter(Boolean); } finally { performance.now = real; }
  return res;
}
const now = await look(); if (!now) { console.log('SKIPPED: no tiles'); process.exit(0); }
const n = now.slow.length, names = (l, f) => l.filter(f).map((r) => `${r.name} ${r.dark}s ${r.at}${r.moved ? ' moved ' + r.moved : ''}`);
if (process.env.LIST) for (const [how, l] of Object.entries(now)) for (const r of l) console.log(how, JSON.stringify(r));
for (const how of ['to come', 'slow', 'late']) {
  const l = now[how], long = (s) => Math.max(0, ...l.filter((r) => r.scene === s).map((r) => r.dark)), shut = names(l, (r) => r.inWall);
  say(`${how}: the picture is light again in time`, l.length === n && n > (only ? 0 : 20) && long(false) <= LONG(how) && long(true) <= LONG(how, true), { roads: l.filter((r) => !r.scene).length, longest: long(false), scenes: l.filter((r) => r.scene).length, longest_scene: long(true) });
  say(`${how}: the first words of a scene are said in the light`, l.every((r) => !r.scene || r.said === 'taken off, said in the light'), names(l, (r) => r.scene && r.said !== 'taken off, said in the light'));
  say(`${how}: what comes in then does not come in on top of him`, !shut.length, shut);
  say(`${how}: and once it is in he stands on its ground and can go`, l.every((r) => r.out && r.under < 0.15), { set_aside_then: names(l, (r) => r.moved > 1), wrong: names(l, (r) => !r.out || r.under >= 0.15) });
  say(`${how}: there is a way from there to his goal`, l.every((r) => !r.wayless), { none: names(l, (r) => r.wayless), long_way_round: l.filter((r) => r.way > r.m * 1.6 && r.way > r.m + 80).map((r) => `${r.name} ${r.m} -> ${r.way} m`) });
}
const LONGER = [['game/systems.js', 'const LATE_S = 3.5, ROAD_S = 5, SCENE_S = 8, SPOT_S = 0.4, PLAN_S = 2.2;', 'const LATE_S = 8, ROAD_S = 8, SCENE_S = 8, SPOT_S = -99, PLAN_S = -99;']], was = await look(LONGER, [['slow', 20], ['quick', 1]]);
say('a piece that is there after a second: nothing is different', now.quick.length === was.quick.length && now.quick.every((r, i) => JSON.stringify(r) === JSON.stringify(was.quick[i])), names(now.quick, (r, i) => JSON.stringify(r) !== JSON.stringify(was.quick[now.quick.indexOf(r)])));
const old = { longest: Math.max(...was.slow.map((r) => r.dark)), in_walls: was.slow.filter((r) => r.inWall).length }; say('without the limit and the plan it was black for 8 s, and some stood in the walls that came', old.longest > 7.5 && (old.in_walls > 0 || !!only), old);
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
