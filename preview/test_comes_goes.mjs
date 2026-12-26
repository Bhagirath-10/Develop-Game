// Somebody who comes and goes (params.comes_and_goes) is a fair hindrance: in the time he is gone a player gets from the last spot out
// of his sight to the goal with a third of that time to spare, and the man does what the words on the screen say: he comes straight to
// the place, looks round and goes again, and never past the spot where the player waits.
// The fault it was made for: the servant of the old king's vow was sent to a spot behind the palace; his way back led round the
// walls, took 40 s and more instead of 18, and past the player, who waited for him to have come ("servants" 861 s, seen twice).
// The rounds are walked here with the game's own code (dangers.js, ways.js) on the built tiles at hand, the big land and the rooms.
//   node test_comes_goes.mjs        ONLY=<mission>,...      TILES=<assets/tiles>      LIST=1
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), ONLY = (process.env.ONLY || '').split(',').filter(Boolean), DT = 0.1;
const WALK = 1.35, RUN = 3.6, COMES = 1.7, WORK_S = 1;          // m/s; seconds to take a thing up or set it down
let bad = 0; const fail = (t) => { bad++; console.log('FAIL ' + t); };
const M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT); if (!tiles) { if (process.env.NO_TOWNS) process.exit(0); console.log('FAIL no tiles at hand (TILES=<assets/tiles>)'); process.exit(1); }
const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y }));
const fn = new M.LandFn(spec), group = new T.Group(), towns = new M.LandTowns({ world: w, group, fn, spec, phone: true }), roads = new M.LandRoads({ world: w, group, fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) });
const land = w.land = { wallAhead: (...a) => towns.wallAhead(...a), towns, roads, spec, fn, treeAt: () => null, heightAt: (p) => { const k = w.toWorldKm(p); return fn.height(k.x, k.y); }, ready: async () => {} }; roads.buildGraph();
const near = M.main.near({ world: w, land }), spot = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }]));
const solid = (g) => (p, pad) => { const k = w.toWorldKm(p), e = w.tileAt(k.x, k.y); if (!e) return g.places && g.places.bump(p, pad); const x = p.x - e.group.position.x, y = -(p.z - e.group.position.z); return (e.place.dressSolids || []).some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < (s.r + pad) ** 2); };
function game() {
  const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), slots: new Map(), moved: new Map(), locCache: new Map(), locs: new Map(read('world/locations.json').locations.map((l) => [l.id, l])), manifest: { tiles: w.m.tiles }, bus: { emit() {}, on() {} }, flags: { get: () => null }, progress: { chapter: 9 }, def: null, trail: [],
    state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, camera: new T.PerspectiveCamera(60, 16 / 9, 0.1, 500), hud: { lang: 'en', toast() {} }, hub: { log() {}, clock: { hour: 11 }, world: { playerPosition: () => w.toWorldKm(g.state.pos) } } });
  g.root.position.set((8 - w.origin.x) * 1000, 0, -(9 - w.origin.y) * 1000);
  g.c = { camera: g.camera, freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: solid(g) }; g.ground = (v) => w.heightAt(v, false); g.rawLocation = (id) => spot.get(id) || null; g.location = (id) => spot.get(id);
  const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, gaps: {}, cuts: [], passengers: () => [], isFoe: () => false, heroHp: 100, rawPlace: (id) => spot.get(id) || null }); s.passengerOf = () => false; s.isProp = () => false; Object.defineProperty(s, 'ctx', { value: { resolveLocation: (id) => spot.get(id) || null }, configurable: true }); g.sys = s; s.ways = new M.Ways(g); g.places = new M.ScenePlaces(g); return g;
}
const f1 = (x) => Math.round(x * 10) / 10, len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const rows = []; let n = 0;
for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) {
  const m = read('missions/' + f); if (ONLY.length && !ONLY.includes(m.id)) continue; let from = null;
  for (const st of m.stages || []) for (const o of st.objectives || []) {
    const p = o.params || {}, r = p.comes_and_goes, G = o.location || (String(o.target).startsWith('loc_') ? o.target : null), things = o.type === 'collect' && (st.on_enter || []).find((a) => a.id === o.target && a.location), start = p.start_at || from; if (o.location) from = o.location; if (!r) continue; n++;
    const at = `${m.id}/${st.id}/${o.id}`, g = game(), W = g.sys.ways, D = new M.Dangers(g.sys); D.say = () => {}; g.sys.dangers = D; const postId = r.at || G, P0 = g.onGround(g.kmToF0(spot.get(postId))), sight = p.sight_m || 45;
    // the goal: the place; the thing to be taken; what is carried is carried to the place carry_to
    const goalId = p.carry_to || G || (things && things.location) || postId, goal = g.onGround(g.kmToF0(spot.get(goalId))), R = o.type === 'collect' ? 1.5 : (o.radius_m || 3);
    // the room at the place, as the page has it when he comes near
    g.state.pos.copy(P0); g.places.t = 0; g.places.real = 0; for (let i = 0; i < 3; i++) { g.places.at = null; g.places.tick(1); } for (let i = 0; i < 40; i++) towns.update(spot.get(postId));
    const S0 = start && spot.get(start) ? g.onGround(g.kmToF0(spot.get(start))) : P0.clone().add(V(0, 0, 60)); g.state.pos.copy(S0);
    const who = { id: 'who', npcId: 'npc_t', localId: r.who, rig: {}, loaded: true, obj: { position: V(), rotation: {} }, pos: P0.clone(), yaw: 0, speed: 0 }; g.npcs.set('who', who); g.sys.entities = () => [who]; D.begin(o); const X = D.rounds.get(o.id); if (!X) { fail(`${at}: nobody goes on a round`); continue; }
    // the player's way to the goal, and the last spot of it out of the man's sight.  Where he comes from: the place he was at before; when
    // that is in sight of the man, he has gone out of it to the nearest side from where a way leads in, not where the man goes
    const route = (A) => { const q = W.whole(g.f0ToKm(A), g.f0ToKm(goal), true); if (!q || !q.length) return null; const pts = [A, ...q.map((k) => g.onGround(g.kmToF0(k)))], fine = []; for (let i = 0; i + 1 < pts.length; i++) { const c = Math.max(1, Math.ceil(len(pts[i], pts[i + 1]) / 0.5)); for (let k = 0; k < c; k++) fine.push(pts[i].clone().lerp(pts[i + 1], k / c)); } fine.push(pts[pts.length - 1]); return fine; };
    const cut = (fine) => { let e = fine.findIndex((q) => len(q, goal) <= R); if (e < 0) e = fine.length - 1; const inS = (q) => len(q, P0) < sight; if (!inS(fine[e])) { let k = e; while (k > 0 && !inS(fine[k])) k--; if (k > 0) e = Math.min(e, k + 1); }          // (a place beyond the man: he only has to get past)
      let h = e; while (h > 0 && (h === e || inS(fine[h]))) h--; let way = 0; for (let i = h; i < e; i++) way += len(fine[i], fine[i + 1]); return { leg: fine.slice(h, e + 1), way }; };
    let best = null; if (len(S0, P0) > sight) { const q = route(S0); if (q) best = cut(q); }
    if (!best) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, A = g.onGround(P0.clone().add(V(Math.sin(a) * (sight + 2), 0, Math.cos(a) * (sight + 2)))); if (W.walls.at(g.f0ToKm(A).x, g.f0ToKm(A).y, 0.5) || len(A, X.away) < sight) continue; const q = route(A); if (!q) continue; const c = cut(q); if (!best || c.way < best.way) best = c; }
    if (!best) { fail(`${at}: no way for the player to the goal`); continue; }
    const { leg, way } = best, wait = leg[0], v = p.tow ? WALK * 1.45 : p.walk_only || p.walk_pace ? WALK : RUN, back = o.type === 'collect' || o.type === 'wait', need = way / v + (o.type === 'collect' ? WORK_S : 0), gone = X.gone;
    // from whichever side the player comes: his way out and in is straight, or hardly longer
    if (X.dir) { const off = []; for (let k = 0; k < 8; k++) { const q = D.wayOut(X.post, V(Math.sin(k * Math.PI / 4), 0, Math.cos(k * Math.PI / 4)), X.m), l = len(q, X.post); if (W.clear(X.post, q, 0.3)) continue; const w2 = W.whole(g.f0ToKm(q), g.f0ToKm(X.post), false); let c = 0, a = g.f0ToKm(q); for (const b of w2 || []) { c += Math.hypot(b.x - a.x, b.y - a.y) * 1000; a = b; } if (!w2 || c > l * 1.3 + 3) off.push([k, f1(l), w2 && f1(c)]); } if (off.length) fail(`${at}: with the player on some side his way is no straight one ${JSON.stringify(off)}`); }
    // three rounds of his
    g.state.pos.copy(wait); const straight = len(X.away, X.post), walks = []; who.pos.copy(X.away); let t = 0, was = X.state, t0 = 0, by = 1e9, stuck = null, near2 = 1e9; while (walks.length < 5 && t < 400) { t += DT; W.tick(DT); D.round(who, DT); if (X.state === 'in' || X.state === 'out') by = Math.min(by, len(who.pos, wait));
      // told that he comes, the player goes back out of the ring the way he came, a second later: does the man see him still?
      if (back && !walks.length && X.state === 'in') { let left = Math.max(0, t - t0 - 1) * v, i = leg.length - 1; while (i > 0 && left > 0) { left -= len(leg[i], leg[i - 1]); i--; } if (i > 0) near2 = Math.min(near2, len(who.pos, leg[i]) - sight); }
      if (X.state !== was) { if (was === 'in' || was === 'out') walks.push(t - t0); was = X.state; t0 = t; } } if (walks.length < 5) stuck = was;
    const longest = Math.max(0, ...walks), may = straight / COMES * 1.3 + 2; rows.push([at, `in sight ${f1(way)} m`, `needs ${f1(need)} s of ${gone}`, `he walks ${f1(straight)} m in ${f1(longest)} s`, `past the player ${f1(by)} m`, back && near2 < 1e8 ? `going out he is ${f1(near2)} m beyond his sight` : '']);
    if (need * 1.5 > gone) fail(`${at}: ${f1(way)} m in his sight need ${f1(need)} s at ${v} m/s, and he is gone for ${gone} s`);
    if (back && near2 < 0) fail(`${at}: told that he comes, the player does not get out of his sight (${f1(-near2)} m too near)`);
    if (stuck) fail(`${at}: he never gets there (${stuck}), ${f1(len(who.pos, X.post))} m from the place`); else if (longest > may) fail(`${at}: he needs ${f1(longest)} s for the ${f1(straight)} m of his way`);
    if (by < 7 && len(wait, P0) > 8) fail(`${at}: his way leads ${f1(by)} m past the spot where the player waits`);
  }
}
if (process.env.LIST || bad) for (const r of rows) console.log('  ' + r.join(' | '));
if (!ONLY.length && n < 20) fail(`only ${n} rounds found`);
console.log(bad ? `FAILED: ${bad}` : `PASSED: ${n} rounds`); process.exit(bad ? 1 : 0);
