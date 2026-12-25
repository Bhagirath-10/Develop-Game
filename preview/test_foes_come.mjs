// A goal that lasts a time (defend, survive) and has attackers: is the first of them at the guarded thing or at the player within 20 s?
// The files put them 100 m to 1.2 km off, and a foe who does not see the player stands: "Hold the foot line (3 charges)" was
// 105 s of nothing.  Without a browser, on the towns' real tiles and the big land, with the game's own game/foes_come.js:
// every such stage of every mission is set up as its file says, the player at the goal, the attackers in their places.
//   where they come from: 60 to 90 m off by the way they walk, on dry open ground, out of the player's sight where there is such a place
//   the charges (params.waves): so many, one after the other, never two at once, all inside the goal's time
//   attackers a goal only names (params.attackers: the wolves at the herd had no task and stood there) attack as well
//   who waits for his time, and who belongs to a defeat goal, is not moved
// PROVE=0 without the second part (the same without the line: the stages must be red).   ONLY=ch08_...  one mission, printed
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), ONLY = process.env.ONLY || '';
const files = fs.readdirSync(path.join(GAME, 'missions')).filter((f) => f.endsWith('.json')).sort(), SIGHT = 28, WAIT = 10;          // (tactics.js: he sees the player at 28 m on Normal; the nearest is told of him after 10 s)
const TIMED = /^(defend|survive)$/;
// his pace when he was not sent: tactics.js KINDS, circle and approach
const OWN = 3.2;

const M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT);
if (!tiles) { console.log("skipped: the town's real tiles are not at hand"); process.exit(0); }
const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y }));
const fn = new M.LandFn(spec), group = new T.Group(), towns = new M.LandTowns({ world: w, group, fn, spec, phone: true }), roads = new M.LandRoads({ world: w, group, fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) });
const land = w.land = { towns, roads, spec, fn, treeAt: (p, pad) => towns.bump(p, pad), wallAhead: (p, d, l) => towns.wallAhead(p, d, l), heightAt: (p) => { const k = w.toWorldKm(p); return fn.height(k.x, k.y); }, ready: async () => {} }; roads.buildGraph();
const spots = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }])), near = M.main.near({ world: w, land }), flat = (v) => V(v.x, 0, v.z), d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const camera = new T.PerspectiveCamera(60, 16 / 9, 0.1, 2000);
const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), locCache: new Map(), moved: new Map(), locs: new Map(read('world/locations.json').locations.map((l) => [l.id, l])), hub: { log() {}, clock: { hour: 10 }, missions: {} }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles },
  state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: () => null, camera }, camera, progress: { chapter: 1 }, flags: { get: () => null }, rawLocation: (id) => spots.get(id) || null }); g.ground = (v) => w.heightAt(v, false);
const s = Object.create(M.MissionWorld.prototype); let ctx = null; Object.assign(s, { g, cuts: [], dark: null, passengers: () => [], gaps: { places: {}, systems: {}, characters: {} } }); s.passengerOf = () => false; Object.defineProperty(s, 'ctx', { get: () => ctx }); g.sys = s; s.ways = new M.Ways(g); g.places = new M.ScenePlaces(g); g.places.walls = () => {};
const long = (a, b) => { const c = s.ways.whole(s.ways.km(a), s.ways.km(b), false); if (!c) return Infinity; let L = 0, q = s.ways.km(a); for (const p of c) { L += Math.hypot(p.x - q.x, p.y - q.y) * 1000; q = p; } return L; };

// where the player is when a stage begins: the place of its goals, what is guarded, the place he came from
function places(d) {
  const at = new Map(); let last = spots.get((d.trigger || {}).location || (d.giver || {}).location); const lies = new Map();
  for (const st of d.stages) {
    for (const e of st.on_enter || []) if (/^spawn_/.test(e.do) && spots.get(e.location)) { lies.set(e.id, spots.get(e.location)); lies.set('obj_' + e.id, spots.get(e.location)); if (e.npc) lies.set(e.npc, spots.get(e.location)); }
    const O = (st.objectives || []).filter((o) => !o.optional), timed = O.filter((o) => TIMED.test(o.type)), by = O.map((o) => (o.params || {}).start_at).find((x) => spots.get(x)), way = O.find((o) => !TIMED.test(o.type) && spots.get(o.location));
    let hero = spots.get(by) || timed.map((o) => spots.get(o.location) || lies.get(o.target)).find(Boolean) || last; const m = way && Number((way.params || {}).cut_to_m);
    if (way && !timed.some((o) => spots.get(o.location)) && last) { hero = spots.get(by) || last; const to = spots.get(way.location); if (m > 0 && Math.hypot(to.x - hero.x, to.y - hero.y) * 1000 > m) { const p = s.ways.before(g.kmToF0(to), g.kmToF0(hero), m); if (p) hero = s.ways.km(p); } }
    at.set(st.id, hero); last = O.map((o) => spots.get(o.location)).filter(Boolean).pop() || hero || last;
  }
  return at;
}
function stage(d, st, at, line) {
  g.npcs.clear(); g.def = d; g.progress = { chapter: d.chapter || 1 }; const hero = g.onGround(g.free(g.onGround(g.kmToF0(at)), 4, 0.6)); g.state.pos.copy(g.sceneOf(hero)); g.root.updateMatrixWorld(true);
  const cleanup = []; let n = 0; const fights = new Set();
  // (what was put down in the stages before and is guarded now stands beside him)
  for (const o of st.objectives) if (TIMED.test(o.type) && o.target && !o.target.startsWith('loc_')) { const id = o.target.replace(/^obj_/, ''), e = 'e' + n++; cleanup.push({ kind: 'npc', entityId: e, localId: id, npcId: o.target.startsWith('npc_') ? o.target : null, model: '' }); g.npcs.set(e, { id: e, localId: id, npcId: null, pos: hero.clone().add(V(3, 0, 2)), obj: new T.Object3D(), kept: true }); }
  ctx = Object.create(M.MissionCtx.prototype); Object.assign(ctx, { def: d, cleanup, locCache: new Map(), stageId: st.id, conversation: () => null }); Object.defineProperty(ctx, 'stage', { value: st }); ctx.resolveLocation = (id) => spots.get(id) || null;
  const act = (a) => { if (a.do === 'spawn_npc' && spots.get(a.location)) { const e = 'e' + n++; cleanup.push({ kind: 'npc', entityId: e, localId: a.id, npcId: a.npc, model: a.model }); g.npcs.set(e, { id: e, localId: a.id, npcId: a.npc, model: a.model, pos: g.onGround(g.kmToF0(spots.get(a.location))), obj: new T.Object3D(), task: a.task || null, yaw: 0 }); if (a.task) fights.add(e); } if (a.do === 'set_npc_task') for (const e of ctx.entitiesFor(a.id)) if (g.npcs.get(e.entityId)) g.npcs.get(e.entityId).task = a.task; };
  for (const a of st.on_enter || []) act(a);
  const active = st.objectives.filter((o) => !(o.after)).map((def) => ({ def, state: 'active' })); ctx.runner = { tracker: { active }, dialogue: { queue: [], current: null } }; g.runner = { state: 'stage', ctx };
  for (const o of active) if (o.def.type === 'defeat') for (const x of s.defeatEntities(o.def)) x.hostileFor = o.def.id;
  const F = new M.FoesCome(s); if (line) for (const o of active) if (TIMED.test(o.def.type)) F.hire(o.def);
  const named = new Set(active.flatMap((o) => (TIMED.test(o.def.type) && typeof (o.def.params || {}).attackers === 'string' ? s.entities(o.def.params.attackers) : []))), foes = [...g.npcs.values()].filter((x) => (x.task === 'fight_player' || named.has(x)) && !x.kept), timed = active.map((o) => o.def).filter((o) => TIMED.test(o.type) && !o.optional);
  const own = foes.filter((x) => named.has(x) || timed.some((o) => F.owns(o, x))), was = new Map(foes.map((x) => [x, x.pos.clone()])); if (!own.length) return null;
  const from = Math.min(...own.map((x) => d2(x.pos, hero))); if (line) F.update(1);
  // the camera looks the way he faces: where he was sent from is asked by the game itself (Ways.seen)
  const time = (x) => { if (x.task !== 'fight_player') return Infinity; const L = d2(x.pos, hero); if (x.comes) return long(x.pos, hero) / x.comes.v; return (L <= SIGHT ? 0 : L <= 150 ? WAIT : Infinity) + Math.max(0, L - 2) / OWN; };
  const first = Math.min(...own.map(time)), sent = own.filter((x) => d2(x.pos, was.get(x)) > 5), ahead = F.ahead(hero);
  return { at: `${d.id}/${st.id}`, ...(named.size ? { named: named.size } : {}), foes: own.length, stood: Math.round(from), first: Math.round(first * 10) / 10, sent: sent.map((x) => ({ who: x.localId, m: Math.round(d2(x.pos, hero)), way: Math.round(long(x.pos, hero)), wet: s.ways.inWater(x.pos), seen: s.ways.seen(x.pos) && s.ways.clear(hero, x.pos, 0.1, true), big: !!(x.comes && x.comes.big) })), ahead: !!ahead, moved: foes.filter((x) => !own.includes(x) && d2(x.pos, was.get(x)) > 1).map((x) => x.localId), hero, F, own, timed };
}
// the charges, by the clock: she runs, strikes at once, goes back, comes again.  The same code as in the game, her steps made here
function charges(r) {
  const x = r.own.find((y) => y.charges); if (!x) return null; const d = r.timed.find((o) => Number((o.params || {}).waves) > 1), S = d.time_limit_s || (d.params || {}).seconds, tacs = { init: (n) => (n.tac = { state: 'idle', t: 0 }), release() {} }; g.c.heroControls = { tactics: tacs, moves: {} };
  s.step = (n, goal, dt, v, stop) => { const to = flat(goal).sub(flat(n.pos)), L = to.length(); if (L > stop) n.pos.addScaledVector(to.normalize(), Math.min(L - stop, v * dt)); }; const at = [], o = g.runner.ctx.runner.tracker.active.find((a) => a.def === d); let fight = false, held = null; if (o) o.met = () => { o.ruleMet = true; };
  for (let t = 0; t < S && held === null; t += 0.1) { if (o && o.ruleMet) held = Math.round(t); if (r.F.walk(x, r.hero, 0.1)) { fight = false; continue; } const L = d2(x.pos, r.hero); if (!fight) { fight = true; at.push(Math.round(t)); } if (L > 2) s.step(x, r.hero, 0.1, 4.2, 1.5); else x.tac.state = 'recover'; }
  delete s.step; g.c.heroControls = null; return { asked: Number(d.params.waves), S, at, held };
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
function all(line) {
  const out = []; for (const f of files) { if (ONLY && !f.startsWith(ONLY)) continue; const d = read('missions/' + f); let at = null; for (const st of d.stages) if ((st.objectives || []).some((o) => TIMED.test(o.type) && !o.optional)) { at = at || places(d); if (!at.get(st.id)) continue; const r = stage(d, st, at.get(st.id), line); if (r) { if (line) r.charges = charges(r); delete r.F; delete r.own; delete r.hero; delete r.timed; out.push(r); } } }
  return out;
}
const now = all(true), late = now.filter((r) => !(r.first <= 20)), sent = now.flatMap((r) => r.sent.map((x) => ({ at: r.at, ahead: r.ahead, ...x })));
for (const r of now) if (ONLY || r.sent.length || r.named || late.includes(r)) console.log('  ', JSON.stringify(r));
say('a goal that lasts and has attackers: the first is there within 20 s', !late.length && (ONLY || now.length > 25), { stages: now.length, sent: sent.length, late: late.map((r) => r.at) });
const wrong = sent.filter((x) => x.wet || x.m < 45 || x.m > 125 || !(x.way < 130)); say('who is sent comes from 60 to 90 m, over dry ground, by a way that is there', !wrong.length, wrong);
const open = sent.filter((x) => x.seen && !x.big && !x.ahead); say('nobody appears before the player\'s eyes on foot', !open.length, open);
say('who belongs to a defeat goal of the stage stays where that goal has him', !now.some((r) => r.moved.length), now.filter((r) => r.moved.length).map((r) => [r.at, r.moved]));
const ch = now.filter((r) => r.charges); say('the charges come one after the other, all of them, inside the time, and with the last one turned the line is held', ch.every((r) => r.charges.at.length === r.charges.asked && r.charges.at.every((t, i, a) => !i || t - a[i - 1] >= 12) && r.charges.held > r.charges.at.at(-1) && r.charges.held < r.charges.at.at(-1) + 25) && (ONLY || ch.length > 0), ch.map((r) => [r.at, r.charges]));
// a Retry, a saved game: the stage begins anew with new men, he may stand elsewhere: they are sent once, and to him
{ const twice = [], gone = []; for (const r of now.filter((x) => x.sent.length)) { const [id, sid] = r.at.split('/'), d = read(`missions/${id}.json`), st = d.stages.find((x) => x.id === sid), at = places(d).get(sid), one = stage(d, st, at, true), F = one.F, was = one.own.map((x) => x.pos.clone()); for (let i = 0; i < 40; i++) F.update(1); if (one.own.some((x, i) => d2(x.pos, was[i]) > 0.01) || F.log.length !== one.sent.length) twice.push(r.at);
    const km = { x: at.x + 0.03, y: at.y + 0.012 }, two = stage(d, st, km, true); if (!two || !(two.first <= 20) || two.sent.length !== one.sent.length) gone.push([r.at, two && two.first]); }
  say('nobody is sent twice', !twice.length, twice); say('after a Retry from another spot they come again, to where he stands', !gone.length, gone); }
if (process.env.PROVE !== '0') { const old = all(false).filter((r) => !(r.first <= 20)); say('PROOF: without the line these stood where the file has them', old.length >= (ONLY ? 0 : 8), old.map((r) => `${r.at} ${r.stood} m`)); }
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
