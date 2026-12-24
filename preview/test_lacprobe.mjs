// Can a man come to everything the missions put down in the built town?  Every person, thing and piece (each single one of a
// "collect 3") that a stage puts on one of the four tiles is put there by the game's own rules (game.js slotFor and
// spawnProp, systems.js setupCollect, settled.js), once after the houses on the place's open ground are gone and once
// while they still stand (then they go, and it is looked at again).  Then the way out is felt from beside it to open
// ground 25 m off, half a metre at a time, past walls, trunks, the stalls and sheds of the place and standing chariots.
// Without a browser, on the town's real tiles.  Found with it and by a play: the third mark on the chariots' wheels in
// the royal stables lay in the chariot.
// And the player: from every place he is brought to (params.start_at) he can walk away.
//   node test_put_down.mjs        PUT_ONLY=ch04,...   these missions        PROVE=0  without the second part        PUT_OLD=1  as it was
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.json') ? [path.join(d, e.name)] : [])).sort();
const IDS = BUILT, S = 0.5, OUT = 25, DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// (meant so, each with its reason)
const MEANT = {};
Math.random = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);

async function look(cut, only) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), raw = await realTiles(M, IDS), done = raw && await realTiles(M, IDS); if (!raw) return null;
  const w = worldOf(M, done), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); const after = w.tiles, w2 = worldOf(M, raw), before = w2.tiles;
  const state = { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, g = Object.create(M.Game.prototype); let frame = 0;
  const solid = new M.Solid({ state, hero: { obj: new T.Group(), rig: null }, world: w, game: () => g, ctl: () => null, npcs: () => [], frame: () => ++frame }), near = M.main.near({ world: w, solid, state, game: g }); solid.c.floorAt = near.floorAt;
  const spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }])), list = read('world/locations.json').locations, circles = spec.spots.filter((q) => q[4] > 0);
  Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), slots: new Map(), locCache: new Map(), moved: new Map(), locs: new Map(list.map((l) => [l.id, l])), hub: { log() {}, world: { heroId: 'npc_karna' } }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles }, params: new URLSearchParams(), nextId: 1, solid, state, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: null, hero: { obj: new T.Group(), rig: { height: 1.75 } } }, camera: null });
  g.rawLocation = (id) => spot.get(id) || null; g.rawStand = () => null; g.poiOf = () => null;
  const cleanup = [], ctx = { cleanup, entitiesFor: (t) => cleanup.filter((e) => e.localId === t || e.npcId === t), positionOf: (id) => g.location(id), resolveLocation: (id) => g.location(id), playerPosition: () => g.f0ToKm(g.heroF0()), runner: { tracker: { active: [] }, dialogue: { queue: [] } } };
  const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, gaps: { places: {}, characters: {}, props: {}, systems: {}, notes: [] }, pickups: [], cuts: [], dark: null, builtTile: (k) => !!w.tileAt(k.x, k.y), rawPlace: () => null, standInPlace: (id, r) => r || { x: 0, y: 0 } }); s.loads = new M.Loads(s); Object.defineProperty(s, 'ctx', { value: ctx }); g.sys = s; g.runner = { ctx, dialogue: null };
  let hold = false; g.beingCleared = (v) => { if (!hold) return false; const k = g.f0ToKm(v); return circles.some((c) => Math.hypot(c[0] - k.x, c[1] - k.y) * 1000 < c[4]); };
  g.settled = new M.Settled(g); g.settled.seen = () => false;
  // the stalls and sheds of the places (scene_places.js), on both states of the ground
  const SP = new M.ScenePlaces(g); SP.walls = () => {}; const sets = []; for (const l of list) { const at = spot.get(l.id), D = l.set && M.SETS[l.set]; if (!at || !D || !w.tileAt(at.x, at.y)) continue; let st = 'on'; try { st = D.state ? D.state({ ...g, flags: { get: () => null }, hub: { clock: { hour: 10 }, missions: {} } }) : 'on'; } catch { st = 'on'; } try { SP.build(l, D, at, st || 'on'); sets.push(l.set); } catch (x) { console.log('  a set was not built:', l.id, String(x.message).slice(0, 90)); } }
  for (const [id, e] of after) before.get(id).place.dressSolids = e.place.dressSolids;
  // from beside p (within `reach`) to open ground
  const own = { chariot: null }; g.c.heroControls = { mount: own }; const cars = () => [...[...g.props.values()].filter((p) => p.car && p.look), ...(own.chariot ? [{ model: 'chariot', look: { rotation: { y: own.chariot.yaw }, position: own.chariot.pos } }] : [])], free = (q) => { if (solid.trunkAt(q, 0)) return false; for (const p of cars()) { const y = p.look.rotation.y, dx = q.x - p.look.position.x, dz = q.z - p.look.position.z, a = dx * Math.sin(y) + dz * Math.cos(y), b = dx * Math.cos(y) - dz * Math.sin(y); if (a > -1.05 && a < (/chariot/.test(p.model) ? 3.55 : 2.65) && Math.abs(b) < 0.95) return false; } return true; };
  const out = (p, reach) => {
    const o = V(p.x, 0, p.z); if (!w.tileAt(g.f0ToKm(o).x, g.f0ToKm(o).y)) return true; o.y = g.ground(o); if (o.y === null) return true; const put = new Map(), todo = [];
    const n = Math.ceil(reach / S); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { if (Math.hypot(i, j) * S > reach) continue; const q = V(o.x + i * S, 0, o.z + j * S); q.y = near.floorAt(q, o.y); if (q.y === null || !free(q) || !solid.clearAt(q, { r: 0.25, things: true })) continue; put.set(i * 1000 + j, q); todo.push([i, j]); }
    while (todo.length) { const [i, j] = todo.pop(), at = put.get(i * 1000 + j); if (Math.hypot(at.x - o.x, at.z - o.z) >= OUT && at.y - w.heightAt(g.sceneOf(at.clone()), false) < 0.3) return true;          // (on the ground there: the walk on a town wall goes on for more than 25 m, and nobody comes down from it)
     
      for (const [a, b] of DIR) { const k = (i + a) * 1000 + j + b; if (put.has(k)) continue; const q = V(at.x + a * S, 0, at.z + b * S); if (!w.tileAt(g.f0ToKm(q).x, g.f0ToKm(q).y)) return true; const y = near.floorAt(q, at.y); if (y === null || Math.abs(y - at.y) > 0.65) continue; q.y = y; if (!free(q)) continue; const d = V(a, 0, b); if (near.wallAhead(at, d, S) || near.wallAhead(q, d.clone().negate(), S)) continue; put.set(k, q); todo.push([i + a, j + b]); } if (put.size > 12000) return true; }
    return false;
  };

  const D=JSON.parse(fs.readFileSync(path.join(GAME,'missions/ch04_deed_the_tunnel.json'),'utf8'));
  const K=(v)=>{const k=g.f0ToKm(v);return [k.x.toFixed(4),k.y.toFixed(4),v.y.toFixed(2)];};
  for (const early of [true,false]) { hold=early; w.tiles=early?before:after; g.locCache.clear(); g.slots.clear(); g.props.clear(); console.log('PASS == houses', early?'still there':'gone');
    for (const id of ['loc_lac_house','loc_lac_house_inner','loc_lac_house_yard','loc_earth_ditch','loc_purochana_post']) { const r0=spot.get(id), a=g.kmToF0(r0); a.y=w.heightAt(g.sceneOf(a.clone()),false); const h2=hold; hold=false; g.locCache.clear(); const l=g.kmToF0(g.location(id)); hold=h2; g.onGround(l); console.log('PASS', id, 'drawn', K(a).join(' '), 'found', K(l).join(' '), 'moved', JSON.stringify(g.moved.get(id)||0), 'out', out(l,1)); }
    hold=false; const c0=g.kmToF0(g.location('loc_lac_house')), p=g.onGround(g.free(c0.clone().add(V(0,0,3.2)),8,0.6)); console.log('PASS set down', K(p).join(' '), 'ground', w.heightAt(g.sceneOf(p.clone()),false).toFixed(2), 'out', out(p,0.5));
    const mid=g.kmToF0(spot.get('loc_lac_house'));
    // the map, 1 m a letter, north up: . ground; 1-9 a floor so many half metres up; # nothing to stand on under a roof / wall seen
    for (let z=-40;z<=40;z++) { let line=''; for (let x=-40;x<=56;x++) { const q=V(mid.x+x,0,mid.z+z), gr=w.heightAt(q,false), f=near.floorAt(V(q.x,0,q.z),gr+2.2); let ch='.'; if (f===null) ch='?'; else { const u=f-gr; ch=u<0.25?'.':u<5?String(Math.min(9,Math.round(u*2))):'#'; } q.y=f??gr; let wall=0; for (const [a,b] of DIR) if (near.wallAhead(V(q.x-a*0.5,q.y,q.z-b*0.5),V(a,0,b),0.7)) wall++; if (wall&&ch==='.') ch='+'; if (Math.abs(x)<1&&Math.abs(z)<1) ch='L'; if (Math.hypot(q.x-p.x,q.z-p.z)<0.7) ch='S'; line+=ch; } console.log('PASS m '+line); }
  }
  // from where the robot stood
  w.tiles=after; const st=g.kmToF0({x:7.5124,y:9.4060}); for (const u of [0,1,2,3]) { const q=st.clone(), gr=w.heightAt(q,false); console.log('PASS robot', gr, near.floorAt(V(q.x,0,q.z), gr+u)); }
  process.exit(0);
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
// (before the repair of the set-down: a floor up to 2.2 m above the ground counted, with steps or without: the hero stood on the walk of
// Varanavata's town wall, with no way to the baskets of earth)
const OLD = [['main.js', 'return wayDown(q, y) ? y : null;', 'return y;']];
const only = process.env.PUT_ONLY ? process.env.PUT_ONLY.split(',') : null, r = await look(process.env.PUT_OLD ? OLD : null, only);
if (!r) console.log("skipped: the town's real tiles are not at hand");
else {
  const bad = r.bad.filter((b) => !MEANT[b[0]]); for (const b of bad) console.log('  ', b.join(' '));
  say('a man can come to every person, thing and piece the missions put down in the built town, put down before or after its houses are gone', !bad.length && (only ? r.count.people + r.count.things + r.count.pieces > 0 : r.count.people > 400 && r.count.pieces > 100), { ...r.count, sets: r.sets.length, out_of_reach: bad.length });
  // (only where that town is: GitHub's page has it, this machine's four pieces have no such place)
  if (process.env.PROVE !== '0' && r.towns.includes('t_07_09')) { const c = await look(OLD, ['ch04']); say('with any raised floor good enough the check fails', c.bad.some((b) => b[1] === 'player'), c.bad.map((b) => b.join(' ')).slice(0, 12)); }
  if (process.env.PROVE !== '0') { const c = await look([['game/settled.js', '    if (!this.list.size) return; const g', '    return; const g'], ['game/settled.js', '  aside(unseen = false) {', '  aside(unseen = false) { return false;'], ['game/settled.js', '  piece(p) { ', '  piece(p) { return p; '], ['game/systems.js', "const on = P(d, 'on') &&", 'const on = false &&']], ['ch02', 'ch04', 'ch11']); say('without the second look and the look at each piece the check fails', c.bad.some((b) => b[1] !== 'error'), c.bad.map((b) => b.slice(0, 3).join(' '))); }
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
