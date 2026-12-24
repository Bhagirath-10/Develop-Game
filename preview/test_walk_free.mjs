// Wherever he is set down he can walk away: no spot between or in the houses, walls and sets of the missions' places holds him
// fast.  Without a browser: the game's own step (player/moves.js) on the big land's towns, the built tiles at hand and the story's sets.
// The fault it was made for: in the Naga village he stood 29 cm from a hut's wall, nearer than a body may come, and every step
// was refused, also the one straight off the wall (ch06_warn_the_naga_village, "Speak to the village elder", 900 s).
// Asked round every place a mission names: a grid of 1 m, 14 m to each side, and at each house and wall there the spots 1 to 29 cm
// before its faces and in its middle.  He must come 3 m away from where he stood, straight or round the corners.
//   node test_walk_free.mjs       WALK_ONLY=loc_naga_village,...       PROVE=0  without the second part (the repair taken out: it must fail)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), ONLY = process.env.WALK_ONLY ? process.env.WALK_ONLY.split(',') : null;
let bad = 0; const check = (t, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${t} ${JSON.stringify(x)}`); };
const named = new Set(); for (const f of fs.readdirSync(path.join(GAME, 'missions'))) for (const m of fs.readFileSync(path.join(GAME, 'missions', f), 'utf8').matchAll(/"(loc_[a-z0-9_]+)"/g)) named.add(m[1]);

async function look(cut, only) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT); if (!tiles) return null;
  const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y }));
  const fn = new M.LandFn(spec), group = new T.Group(), towns = new M.LandTowns({ world: w, group, fn, spec, phone: true }), roads = new M.LandRoads({ world: w, group, fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) });
  const land = w.land = { towns, roads, spec, fn, treeAt: (p, pad) => towns.bump(p, pad), wallAhead: (p, d, l) => towns.wallAhead(p, d, l), heightAt: (p) => { const k = w.toWorldKm(p); return fn.height(k.x, k.y); }, ready: async () => {} }; roads.buildGraph();
  const near = M.main.near({ world: w, land }), spot = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }]));
  const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), locCache: new Map(), moved: new Map(), locs: new Map(read('world/locations.json').locations.map((l) => [l.id, l])), hub: { log() {}, clock: { hour: 10 }, missions: {} }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles }, state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead }, camera: null, progress: { chapter: 1 }, flags: { get: () => null } });
  g.sys = { builtTile: (k) => w.m.tiles.find((t) => t.x === Math.floor(k.x) && t.y === Math.floor(k.y)), rawPlace: () => null }; g.rawLocation = (id) => spot.get(id) || null; g.places = new M.ScenePlaces(g); g.places.walls = () => {};
  g.root.position.set((8 - w.origin.x) * 1000, 0, -(9 - w.origin.y) * 1000);
  // the posts and trunks: main.js bumpInto and game.js bump, without the people
  const treeAt = (p, pad = 0) => { const k = w.toWorldKm(p), e = w.tileAt(k.x, k.y); if (!e) return land.treeAt(p, pad); const x = p.x - e.group.position.x, y = e.group.position.z - p.z; if ((e.place.trees || []).some((t) => (t.pos[0] - x) ** 2 + (t.pos[1] - y) ** 2 < (0.3 + 0.25 * t.size + pad) ** 2)) return 'tree'; return (e.place.dressSolids || []).some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < (s.r + pad) ** 2) ? 'solid' : null; };
  const bump = (p, from) => g.bumpSet(p, from) || (from ? M.bumpSolid(w, treeAt, p, from) : treeAt(p));
  const state = { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, mv = new M.Moves({ state, world: w, game: g, wallAhead: near.wallAhead, bumpInto: bump, solidStep: bump, treeAt, floorAt: near.floorAt }); mv.fenceAhead = () => null; mv.waterDepth = () => 0;
  // held: he pushes the stick, each way in turn, 300 m of steps at most; the game itself must have let him out by then (game/player/closed_in.js)
  const freed = (p) => { state.pos.copy(p); mv.closedIn.at = mv.closedIn.job = null; for (let i = 0; i < 1000; i++) { const a = (i >> 3) * 5 * Math.PI / 8; mv.stepMove(V(Math.sin(a), 0, Math.cos(a)), 0.3, false); if (Math.hypot(state.pos.x - p.x, state.pos.z - p.z) >= 3 || mv.closedIn.freed) break; } const ok = mv.closedIn.leaves(state.pos) && !bump(state.pos, null); mv.closedIn.freed = 0; return ok; };
  const out = { places: 0, spots: 0, shut: [], held: [], tries: 0, rooms: 0, moved: [], through: [] };
  for (const [id, l] of spot) {
    if (!named.has(id) || (only && !only.includes(id))) continue; out.places++; for (const s of [...g.places.live.keys()]) g.places.drop(s); g.places.ensure(l, 60); if (g.places.plans) g.places.plans(); for (let i = 0; i < 40; i++) towns.update(l);
    const c = w.toLocal(l.x, l.y), pts = []; for (let x = -14; x <= 14; x++) for (let z = -14; z <= 14; z++) pts.push([c.x + x, c.z + z]);
    if (!w.tileAt(l.x, l.y)) for (const pl of towns.places.values()) { const q = w.toLocal(pl.s.x, pl.s.y); for (const b of pl.lay.solids) { if (b.ring || Math.hypot(q.x + b.x - c.x, q.z - b.y - c.z) > 40) continue; const co = Math.cos(b.rot), si = Math.sin(b.rot), at = (x, y) => pts.push([q.x + b.x + x * co - y * si, q.z - (b.y + x * si + y * co)]);
      at(0, 0); for (const f of [0.01, 0.15, 0.27, 0.29]) for (const s of [-1, 1]) for (const t of [-0.9, 0, 0.9]) { at(s * (b.hw + f), t * b.hd); at(t * b.hw, s * (b.hd + f)); } } }
    // and nobody walks into a house by it: from before each face, straight and slanting at it, 40 steps of 5 cm to 25 cm
    if (!w.tileAt(l.x, l.y)) { const B = []; for (const pl of towns.places.values()) { const q = w.toLocal(pl.s.x, pl.s.y); for (const b of pl.lay.solids) if (!b.ring && Math.hypot(q.x + b.x - c.x, q.z - b.y - c.z) < 40) B.push({ b, x: q.x + b.x, z: q.z - b.y, co: Math.cos(b.rot), si: Math.sin(b.rot) }); }
      const inside = (p, e) => { const dx = p.x - e.x, dy = -(p.z - e.z); return Math.abs(dx * e.co + dy * e.si) < e.b.hw - 0.02 && Math.abs(-dx * e.si + dy * e.co) < e.b.hd - 0.02; };
      for (const e of B) for (const [f, sx, sy] of [[0.01, 1, 0], [0.2, -1, 0], [0.31, 0, 1], [0.05, 0, -1], [1, 1, 0], [1, 0, -1]]) for (const t of [-0.8, 0.1, 0.9]) for (const slant of [0, 0.6, -1.1]) for (const len of [0.05, 0.25]) {
        const lx = sx ? sx * (e.b.hw + f) : t * e.b.hw, ly = sy ? sy * (e.b.hd + f) : t * e.b.hd, p = V(e.x + lx * e.co - ly * e.si, 0, e.z - (lx * e.si + ly * e.co)); if (B.some((o) => inside(p, o))) continue; p.y = w.heightAt(p, false) ?? 0;
        const a = Math.atan2(-sy, -sx) + slant, dx = Math.cos(a) * e.co - Math.sin(a) * e.si, dy = Math.cos(a) * e.si + Math.sin(a) * e.co; state.pos.copy(p); mv.closedIn.at = null; out.tries++;
        for (let i = 0; i < 40; i++) { mv.stepOne(V(dx, 0, -dy), len, false); if (B.some((o) => inside(state.pos, o))) { const k = w.toWorldKm(p); out.through.push([id, +k.x.toFixed(4), +k.y.toFixed(4), f, len]); break; } } } }
    for (const [x, z] of pts) { const p = V(x, 0, z), y = w.heightAt(p, false); if (y === null || y === undefined) continue; p.y = y; out.spots++; const inRoom = g.places.indoors(p.clone().sub(g.root.position)); if (inRoom) out.rooms++; if (mv.closedIn.leaves(p)) continue;
      const k = w.toWorldKm(p), e = [id, +k.x.toFixed(4), +k.y.toFixed(4), w.tileAt(k.x, k.y) ? 'tile' : 'land']; out.shut.push(e); if (!freed(p)) out.held.push(e); else if (inRoom !== g.places.indoors(state.pos.clone().sub(g.root.position)) || Math.hypot(state.pos.x - p.x, state.pos.z - p.z) > 4.6) out.moved.push(e); }
  }
  return out;
}
const by = (l) => { const n = {}; for (const [id, , , t] of l) n[`${id} (${t})`] = (n[`${id} (${t})`] || 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 12); };
const r = await look(null, ONLY); if (!r) { console.log('FAIL no tiles at hand (TILES=<assets/tiles>)'); process.exit(1); }
check('no spot round the missions\' places holds him', r.places > (ONLY ? 0 : 300) && r.spots > 500 && !r.held.length, { places: r.places, spots: r.spots, held: r.held.length, by: by(r.held), first: r.held.slice(0, 3) });
check('hardly a spot is shut in on all sides, and out of those he is put at once', r.shut.length < r.spots / 2000, { shut: r.shut.length, by: by(r.shut) });
check('a cell or a small room is no trap, and nobody is put out of a room, into one, or further than 4 m', (ONLY || r.rooms > 1000) && !r.shut.some(([id]) => /^loc_prison|captive/.test(id)) && !r.moved.length, { indoors: r.rooms, moved: r.moved });
const wraps = ['game/city_life.js', 'game/wild.js'].map((f) => fs.readFileSync(path.join(HERE, 'src', f), 'utf8').match(/bumpInto = \((\w+(?:, \w+)*)\) => (\w+)\(([^)]*)\)/)); check('who hangs himself before the step says where it comes from (the city did not: then no step out of a post is free)', wraps.every((m) => m && m[1] === 'p, from' && m[3] === 'p, from'), wraps.map((m) => m && m[0]));
check('and nobody walks into a house by it', r.tries > (ONLY ? 0 : 10000) && !r.through.length, { tries: r.tries, through: r.through.length, first: r.through.slice(0, 4) });
if (process.env.PROVE !== '0') {
  const none = ['game/player/closed_in.js', 'this.pushed += len; if (this.pushed < this.next) return;', 'return;'];
  const a = await look([['land/towns.js', 'if (ox > 0 && oy > 0) {', 'if (false) {'], none], ['loc_naga_village']); check('without the repair of the walls he is held at the huts of the Naga village', a.held.length > 20, { held: a.held.length });
  const b = await look([none], ['loc_virata_sabha', 'loc_doab_relay']); check('without the way out of what is shut he stays in the gaps', b.held.length > 3, { held: b.held.length });
}
console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
