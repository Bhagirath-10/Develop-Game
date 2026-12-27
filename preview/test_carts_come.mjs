// Who follows the player, or is brought by him, comes with him over a cut road into a town that is not loaded yet.  The road is cut, he is set
// at a first spot in the dark, the walls come in and he is set on the right road, some 100 m on (systems.js layAgain).  The women's covered
// carts had "caught up" with him at the first spot, before there were walls: into a yard shut in by houses.  There they stood for 15 minutes,
// 98 m behind him, and the mission waited for them.  Without a browser, on the town's real tiles.
//   node test_carts_come.mjs        SHOW=1  every try
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
let sd = 7; Math.random = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT);
if (!tiles) { console.log(process.env.NO_TOWNS ? 'the towns\' real tiles are not here: NOT ASKED' : 'FAILED: the towns\' real tiles are not here'); process.exit(process.env.NO_TOWNS ? 0 : 1); }
const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); const fn = new M.LandFn(spec); w.m.tiles = BUILT.map((i) => { const [x, y] = i.split('_').slice(1).map(Number); return { x, y }; });
const built = (k) => BUILT.includes(`t_${String(Math.floor(k.x)).padStart(2, '0')}_${String(Math.floor(k.y)).padStart(2, '0')}`), missing = (k) => built(k) && !w.tileAt(k.x, k.y);
// the ground as it is drawn: the finest grid, 64 squares a side
const grid = new Map(), node = (i, j) => { const k = i + ',' + j; let h = grid.get(k); if (h === undefined) grid.set(k, (h = fn.height(i / 64, j / 64))); return h; };
const drawn = (x, y) => { const fx = x * 64, fy = y * 64, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, a = node(i, j), b = node(i + 1, j), c = node(i, j + 1), d = node(i + 1, j + 1), g = u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v, e = Math.min(x - Math.floor(x), 1 - x + Math.floor(x), y - Math.floor(y), 1 - y + Math.floor(y)), t = Math.min(1, e / 0.02); return fn.height(x, y) * (1 - t) + g * t; };
const towns = new M.LandTowns({ world: w, group: new T.Group(), fn, spec, phone: true }), roads = new M.LandRoads({ world: w, group: new T.Group(), fn, spec, phone: true, heightKm: drawn }); w.land = { towns, roads, spec, fn, heightAt: (p) => { const k = w.toWorldKm(p); return drawn(k.x, k.y); }, treeAt: () => null }; if (roads.buildGraph) roads.buildGraph();
const near = M.main.near({ world: w }), list = read('world/locations.json').locations, spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }]));
const camera = new T.PerspectiveCamera(60, 16 / 9, 0.1, 500), g = Object.create(M.Game.prototype);
const treeAt = (p, pad = 0) => { const k = w.toWorldKm(p), e = w.tileAt(k.x, k.y); if (!e) return null; const x = (k.x - e.tile.x) * 1000, y = (k.y - e.tile.y) * 1000; if ((e.place.trees || []).some((t) => (t.pos[0] - x) ** 2 + (t.pos[1] - y) ** 2 < (0.3 + 0.25 * (t.size || 1) + pad) ** 2)) return 'tree'; return (e.place.dressSolids || []).some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < (q.r + pad) ** 2) ? 'solid' : null; };
Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), trail: [], locs: new Map(list.map((l) => [l.id, l])), locCache: new Map(), moved: new Map(), hub: { log() {}, clock: { hour: 10 }, missions: {} }, flags: { get: () => null }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles }, params: new URLSearchParams(), state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, c: { camera, freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt }, camera });
g.rawLocation = (id) => spot.get(id) || null; g.ground = (v) => w.heightAt(v, false); g.onGround = (v) => { const y = w.heightAt(g.sceneOf(v), false); if (y !== null && y !== undefined) v.y = y; return v; };
const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, gaps: {}, cuts: [], dark: null, builtTile: built, rawPlace: () => null, passengers: () => [], isFoe: () => false, heroHp: 100, vehicle: null, moveThing: (n, p) => n.pos.copy(p), isProp: (n) => !!n.prop }); g.sys = s; const W = s.ways = new M.Ways(g);
const SP = g.places = new M.ScenePlaces(g); SP.walls = () => {}; SP.list = list.filter((l) => M.SETS[l.set]); g.progress = { chapter: 12 }; SP.plans(); SP.list = [];
const m = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000, DEEP = 0.65 - 1.1, lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
let ok = 0, bad = 0; const check = (name, good, data) => { console.log(`${good ? 'ok  ' : 'FAIL'}  ${name}  ${JSON.stringify(data)}`); good ? ok++ : bad++; };
const at3 = (k) => g.onGround(g.kmToF0(k)), N = W.planner.tiles.nav, all = new Map(w.tiles), DT = 0.1; for (const e of all.values()) { const q = N.grid(e); while (N.make(q, e)); }
// a town that is not there yet: no ground, no walls
const town = (on) => { w.tiles.clear(); if (on) for (const [k, e] of all) w.tiles.set(k, e); };
// he sees 120 degrees before him, as far as 60 m
W.nearlySeen = W.seen = (p) => { const h = g.heroF0(), x = p.x - h.x, z = p.z - h.z, d = Math.hypot(x, z); return d < 60 && (x * Math.sin(g.state.yaw) + z * Math.cos(g.state.yaw)) > d * 0.5; };
g.heroF0 = () => g.state.pos.clone(); const hero = (k, yaw) => { g.state.pos.copy(at3(k)); g.state.yaw = yaw; g.trail = []; };
const who = (thing, k) => { const n = { id: 'n', npcId: 'npc_n', localId: 'n', escort: 'home', pos: at3(k), yaw: 0, speed: 0, obj: { position: V(), rotation: {} }, prop: thing, model: thing ? 'ox_cart_covered' : 'man', loaded: true, rig: thing ? undefined : {} }; g.npcs.clear(); g.props.clear(); (thing ? g.props : g.npcs).set('n', n); W.queue = []; W.job = null; s.headway = { spot: () => null, watch: () => false }; return n; };
const run = (n, secs, gap) => { let t = 0; for (; t < secs; t += DT) { W.tick(DT); const d = n.pos.distanceTo(g.heroF0()); if (d <= 14) return Math.round(t); W.follow(n, g.heroF0(), DT, gap, 4); } return null; };
// is there a way on foot, or for a cart, from there to him?
const shut = (n) => { const r = W.planNow(W.km(n.pos), W.km(g.heroF0()), false); return !r.ok || r.loose; };
const FIRST = { x: 8.9, y: 9.398 }, THEN = { x: 8.877, y: 9.4953 }, YARD = { x: 8.8935, y: 9.399 }, BACK = { x: 8.4, y: 14.5 };
const tries = (thing) => { const out = []; for (let i = 0; i < 24; i++) { town(false); hero(FIRST, i * Math.PI / 12); const n = who(thing, BACK); s.dark = { snap: true }; for (let t = 0; t < 4; t += DT) { W.tick(DT); W.follow(n, g.heroF0(), DT, thing ? 7.6 : 2.2, 4); } town(true); s.dark = null; hero(THEN, 0.4); n.way && (n.way.look = 0); const k = W.km(n.pos), t = run(n, 90, thing ? 7.6 : 2.2); out.push({ yaw: i, from: [+k.x.toFixed(4), +k.y.toFixed(4)], t, shut: shut(n) }); if (process.env.SHOW) console.log('   ', thing ? 'cart' : 'man', JSON.stringify(out[i])); } return out; };
for (const thing of [true, false]) { const r = tries(thing), name = thing ? 'a cart' : 'a man'; check(`over a cut road into a town that is not loaded yet: ${name} is with him within 20 s, wherever he looks`, r.every((q) => q.t !== null && q.t <= 20 && !q.shut), { tries: r.length, longest_s: Math.max(...r.map((q) => q.t ?? 999)), never: r.filter((q) => q.t === null).length, shut_in: r.filter((q) => q.shut).length }); }
// already in the yard, however he came there: soon beside him, and never on a spot with no way out
{ const r = []; for (const thing of [true, false]) for (let i = 0; i < 8; i++) { hero(THEN, i * 0.785); const n = who(thing, { x: YARD.x + (i % 4) * 0.0013, y: YARD.y + (i >> 2) * 0.001 }), was = shut(n), t = run(n, 90, thing ? 7.6 : 2.2); r.push({ was, t, shut: shut(n) }); } check('shut in by houses, 98 m behind him: beside him within 10 s', r.every((q) => q.was && q.t !== null && q.t <= 10 && !q.shut), { tries: r.length, longest_s: Math.max(...r.map((q) => q.t ?? 999)), shut_in: r.filter((q) => q.shut).length }); }
// one with a way walks it: he is not moved, though he is as far behind
{ hero(THEN, 0); const n = who(true, { x: 8.9047, y: 9.44 }), before = W.counts.rejoined; W.nearlySeen = W.seen = () => true; const t = run(n, 90, 7.6); check('a cart that has a way walks it', t !== null && W.counts.rejoined === before, { s: t, set: W.counts.rejoined - before }); }
console.log(bad ? `FAILED: ${bad} of ${ok + bad}` : `PASSED: all ${ok} checks`); process.exit(bad ? 1 : 0);
