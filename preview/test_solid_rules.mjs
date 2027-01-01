// The rules of solid bodies (src/game/solid.js, solid_bodies.js, solid_probe.js) run in node on a small flat world
// with walls, a trunk and a cart: no browser, about two seconds.  test_solid.mjs runs it as its part "rules".
// The detector is proved first (planted overlaps, each measured), then the separation step is run on the scenes
// where bodies met, and the detector must find nothing.        Run: node test_solid_rules.mjs
import * as THREE from 'three';
import { mkdirSync, rmSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { notPlayedOut } from './played_out.mjs';

globalThis.navigator ??= { webdriver: true }; globalThis.matchMedia ??= () => ({ matches: false }); globalThis.innerWidth ??= 1280; globalThis.innerHeight ??= 720;
globalThis.performance ??= { now: () => Date.now() };
let pass = 0, fail = 0;
const check = (what, ok, info) => { if (ok) { pass++; console.log('PASS ' + what); } else { fail++; console.log('FAIL ' + what + (info === undefined ? '' : ' ' + JSON.stringify(info))); } };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
mkdirSync('out/solid', { recursive: true });
const file = `out/solid/code_${process.pid}.mjs`;
buildSync({ stdin: { contents: `export { Solid } from './src/game/solid.js'; export { SolidProbe } from './src/game/solid_probe.js'; export { ScenePlaces } from './src/game/scene_places.js'; export { segDist, EXEMPT } from './src/game/solid_bodies.js'; export { declutter } from './src/ui/label_declutter.js'; export { Tactics } from './src/game/player/tactics.js'; export { burns } from './src/render/burning.js';`, resolveDir: '.', loader: 'js' },
  bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], external: ['three', 'three/*'], loader: { '.txt': 'text' }, outfile: file, logLevel: 'error' });
let mod; try { mod = await import('./' + file); } finally { rmSync(file, { force: true }); }
const { Solid, SolidProbe, ScenePlaces, segDist, EXEMPT, declutter, Tactics, burns } = mod;

// ---- the world: one tile (x 0..1000, z 0..-1000), flat ground at 0; walls are boxes (a house 6 x 6 m at 100,-100;
// a long wall along x at z = -120; a lane 2.4 m wide between two walls at x = 140; a yard 2.2 x 4.4 m at x = 200, walls all round; two houses built into each other at x = 230 to 237); a trunk; a cart
const boxes = [[100, -100, 6, 6], [100, -120, 30, 0.5], [140, -100, 0.5, 20], [142.9, -100, 0.5, 20], [198.65, -100, 0.5, 5.4], [201.35, -100, 0.5, 5.4], [200, -97.55, 3.2, 0.5], [200, -102.45, 3.2, 0.5], [230, -100, 6, 6], [234, -100.5, 6, 5]];
const geo = mergeGeometries(boxes.map(([x, z, w, d]) => new THREE.BoxGeometry(w, 3, d).translate(x, 1.5, z)));
function world() {
  const collider = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()); collider.updateMatrixWorld(true);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000).rotateX(-Math.PI / 2).translate(500, 0, -500), new THREE.MeshBasicMaterial()); ground.updateMatrixWorld(true);
  const e = { tile: { x: 0, y: 0, id: 't' }, group: { position: V() }, collider, ground, place: { trees: [{ pos: [60, 60], size: 1, model: 0 }], life: [{ type: 'prop', id: 'cart_solid', pos: [80, 80], rot: 0 }], dressSolids: [{ x: 90, y: 60, r: 0.35 }] } };
  const ray = new THREE.Raycaster();
  const w = { tiles: new Map([['t', e]]), animals: null, props: null, toWorldKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }), tileAt: (x, y) => (x >= 0 && x < 1 && y >= 0 && y < 1 ? e : null),
    heightAt: (p, solids) => { const km = w.toWorldKm(p); if (!w.tileAt(km.x, km.y)) return null; ray.set(V(p.x, 400, p.z), V(0, -1, 0)); ray.far = 500; const h = ray.intersectObjects(solids ? [ground, collider] : [ground], false)[0]; return h ? h.point.y : null; } };
  return w;
}
// a game of people: mission people (frame = scene), walkers, the hero
function scene() {
  const w = world(); const state = { pos: V(50, 0, -50), yaw: 0, camYaw: 0, speed: 0, view: 'follow' };
  const g = { npcs: new Map(), props: new Map(), root: { position: V() }, cine: false, sys: { isFoe: (n) => !n.down && n.task === 'fight_player', passengerOf: () => false, vehicle: null }, runner: null,
    onGround: (v) => { v.y = 0; return v; }, sceneOf: (v) => v.clone() };
  const walkers = []; let frame = 0;
  const obj = (p, yaw = 0) => { const o = new THREE.Group(); o.position.copy(p); o.rotation.y = yaw; const root = new THREE.Group(); root.add(o); root.updateMatrixWorld(true); return o; };
  const c = { state, hero: { obj: obj(state.pos), rig: { height: 1.75 } }, world: w, camera: { position: V(50, 2, -45) }, game: () => g, ctl: () => null, npcs: () => walkers,
    floorAt: (p) => w.heightAt(p, false), frame: () => frame };
  const S = { c, g, w, state, walkers, solid: new Solid(c), probe: new SolidProbe(c) };
  let k = 0;
  S.npc = (p, o = {}) => { const n = { id: 'n' + (++k), npcId: o.name || 'npc_x', pos: p.clone(), yaw: o.yaw || 0, obj: obj(p, o.yaw || 0), rig: null, height: 1.75, loaded: true, task: o.task || null }; g.npcs.set(n.id, n); return n; };
  S.walker = (p) => { const n = { c: { id: 'w' + (++k), short: 'walker' }, obj: obj(p), rig: null }; walkers.push(n); return n; };
  S.drop = (n) => { n.down = true; n.task = null; n.obj.rotation.z = Math.PI / 2; };           // as systems.js damage() drops a body
  // one frame: what the game does each step (the body follows the record), then the separation
  S.step = (dt = 1 / 30, on = true) => { frame++; for (const n of g.npcs.values()) { n.obj.position.copy(n.pos); n.obj.rotation.y = n.yaw; } if (on) S.solid.step(dt); };
  S.run = (secs, each, on = true) => { for (let t = 0; t < secs; t += 1 / 30) { if (each) each(1 / 30); S.step(1 / 30, on); } };
  S.faults = (kinds = /./) => S.probe.now().faults.filter((f) => kinds.test(f.type));
  S.cm = (type) => Math.max(0, ...S.faults().filter((f) => f.type === type).map((f) => f.cm));
  return S;
}
const BODY = /^(person|fallen|mount)\//;
const near = (v, want, tol) => Math.abs(v - want) <= tol;

// ================================================================ 1. the detector, on planted overlaps
{
  check('segments: two crossing lines 0.3 m apart measure 0.3', near(segDist(V(0, 0, 0), V(2, 0, 0), V(1, 0.3, -1), V(1, 0.3, 1)), 0.3, 1e-6));
  let S = scene(); const a = S.npc(V(60, 0, -40));
  check('detector: the hero and a man 3 m apart in the open: nothing', S.faults().length === 0, S.faults());
  a.pos.set(50.38, 0, -50); S.step(0, false); check('detector: two people 10 cm in each other: 10 cm', near(S.cm('person/person'), 10, 0.5), S.cm('person/person'));
  a.pos.set(50.58, 0, -50); S.step(0, false); check('detector: two people 10 cm apart: nothing', S.faults().length === 0, S.faults());
  // the house's south face is at z = -97: a man 12 cm in it, inside it, 12 cm off it
  S.state.pos.set(100, 0, -90);
  a.pos.set(100, 0, -97 + 0.24 - 0.12); S.step(0, false); check('detector: a man 12 cm in a wall: 12 cm', near(S.cm('person/wall'), 12, 1), S.cm('person/wall'));
  a.pos.set(100, 0, -98); S.step(0, false); check('detector: a man inside a wall: his radius and more', S.cm('person/wall') >= 24, S.cm('person/wall'));
  a.pos.set(100, 0, -97 + 0.36); S.step(0, false); check('detector: a man 12 cm off a wall: nothing', S.faults().length === 0, S.faults());
  // a trunk of radius 0.225 at (60, -60); the cart at (80, -80)
  S.state.pos.set(60, 0, -50); a.pos.set(60 + 0.225 + 0.24 - 0.1, 0, -60); S.step(0, false); check('detector: a man 10 cm in a trunk: 10 cm', near(S.cm('person/tree'), 10, 0.5), S.cm('person/tree'));
  a.pos.set(60 + 0.225 + 0.24 + 0.1, 0, -60); S.step(0, false); check('detector: a man 10 cm off a trunk: nothing', S.faults().length === 0, S.faults());
  // fallen the game's way: a quarter turn about his feet; yaw 0: the head lies to -x.  Feet 0.5 m east of the lane's
  // west wall (its east face at x = 140.25): he lies through it
  S.state.pos.set(146, 0, -100); a.pos.set(140.75, 0, -100); a.yaw = 0; S.drop(a); S.step(0, false);
  check('detector: a fallen man with his head through a wall: 40 cm or more', S.cm('fallen/wall') >= 40, S.faults());
  check('detector: a body dropped the game\'s way lies half in the ground (15 cm or more)', S.cm('fallen/under ground') >= 15, S.cm('fallen/under ground'));
  a.pos.set(60, 0, -40); S.step(0, false); S.state.pos.set(59.2, 0, -40); check('detector: the hero standing on a fallen man: 15 cm or more', S.cm('person/fallen') >= 15, S.cm('person/fallen'));
  S.state.pos.set(59.2, 0, -41.5); check('detector: the hero 1.5 m beside him: nothing between them', S.cm('person/fallen') === 0);
  // feet over and under the ground (a walker: nothing puts him back)
  S = scene(); const w = S.walker(V(60, 0.3, -40)); check('detector: feet 30 cm over the ground', near(S.cm('feet over ground'), 30, 0.5), S.faults());
  w.obj.position.y = -0.2; check('detector: feet 20 cm under the ground', near(S.cm('feet under ground'), 20, 0.5), S.faults());
  // a hall of the story with a level floor 1 m over the land (scene_places.js lift), and a house's floor that belongs to the tile next door: who stands on them stands on the ground,
  // who hangs over them or stands on the land under them does not
  { const live = new Map([['hall', { group: { position: V(200, 1, -200) }, floor: { x: 0, z: 0, w: 10, d: 10, level: true, c: 1, s: 0, steps: [] } }]]), lift = ScenePlaces.prototype.lift, R = scene(), q = R.walker(V(200, 1.012, -200)); R.state.pos.set(190, 0, -200); R.g.places = { live, lift: (v, y) => lift.call({ live }, v, y) };
    const say = () => [R.cm('feet over ground'), R.cm('feet under ground')].map(Math.round).join(); const on = say(); q.obj.position.y = 1.312; const over = say(); q.obj.position.y = 0; const under = say(); check('detector: on a hall\'s own floor 1 m over the land he stands; 30 cm over it he hangs; on the land under it he is in it', on === '0,0' && over === '30,0' && under === '0,101', { on, over, under });
    const T = scene(), z = (T.state.pos.set(985, 0, -300), T.walker(V(998, 0.5, -300))), next = new THREE.Mesh(new THREE.BoxGeometry(12, 0.5, 12).translate(1001, 0.25, -300), new THREE.MeshBasicMaterial()); next.updateMatrixWorld(true); T.w.tiles.set('u', { tile: { x: 1, y: 0, id: 'u' }, group: { position: V(1000, 0, 0) }, collider: next, place: {} });
    const a = Math.round(T.cm('feet over ground')); z.obj.position.y = 0.8; const b = Math.round(T.cm('feet over ground')); check('detector: a floor that belongs to the tile next door is a floor; 30 cm over it he hangs', a === 0 && b === 30, { a, b }); }
  // the camera: in the wall, before it, in a head
  w.obj.position.y = 0;
  check('detector: the camera in a wall is found', S.probe.cameraFaults(V(100, 1.5, -98), []).some((f) => f.type === 'camera/wall'));
  check('detector: the camera before the wall: nothing', S.probe.cameraFaults(V(100, 1.5, -94), []).length === 0);
  S.state.pos.set(62, 0, -40); S.probe.now(); check('detector: the camera in a man\'s head is found, 60 cm beside it not', S.probe.cameraFaults(V(60, 1.65, -40), S.probe.bodies).some((f) => f.type === 'camera/head') && !S.probe.cameraFaults(V(60.6, 1.65, -40), S.probe.bodies).length);
  check('the list of deliberate contact names riding, passengers, the takedown and the swing into the saddle', ['riding', 'passenger', 'takedown', 'mounting', 'rider'].every((k) => EXEMPT[k]));
}

// ================================================================ 1b. a chariot comes to stand on a fallen man (ch12: 15 s under it)
for (const [tag, dx] of [['across his legs', -0.5], ['across his chest', -1.1]]) {
  const S = scene(); S.state.pos.set(40, 0, -40); const n = S.npc(V(60, 0, -40), { yaw: 0.4 }); S.drop(n); S.run(0.5);
  const look = new THREE.Group(); look.position.set(60 + dx, 0, -41.5); S.g.props.set('car', { id: 'car', model: 'chariot', look, obj: new THREE.Group(), pos: V(60 + dx, 0, -41.5) });
  S.step(0, false); const at = S.cm('person/mount'), x0 = n._lie.x, z0 = n._lie.z; S.run(3); const after = S.faults(BODY), moved = Math.hypot(n._lie.x - x0, n._lie.z - z0);
  check(`a chariot that came to stand on a fallen man (${tag}): ${at} cm, and he slides out beside it`, at > 20 && !after.length && moved < 3, { at, after, moved });
}

// ================================================================ 2. the owner's picture: two grooms by a wall
for (const on of [false, true]) {
  const S = scene(); const tag = on ? 'grooms' : 'grooms, the separation off (as it was)';
  // the long wall's south face is at z = -119.75.  The hero 0.6 m before it; one groom on his very spot; the other
  // 0.9 m on, 0.4 m from the wall, looking along it so that he falls into it
  S.state.pos.set(100, 0, -119.15); const g1 = S.npc(V(100, 0, -119.15), { task: 'fight_player', name: 'npc_s_ashvapala' }); const g2 = S.npc(V(100.9, 0, -119.35), { task: 'fight_player', name: 'npc_s_ashvapala', yaw: -Math.PI / 2 });
  S.run(0.2, null, on); S.drop(g2);
  let worst = 0; S.run(3, () => { worst = Math.max(worst, ...S.faults(BODY).map((f) => f.cm), 0); }, on);
  const f = S.faults(/^(person|fallen)/);
  if (!on) { check(`${tag}: the detector sees the hero in the groom and the fallen man in the wall`, f.some((x) => x.type === 'person/person' && x.cm > 40) && f.some((x) => x.type === 'fallen/wall'), f); continue; }
  check(`${tag}: after 3 s nobody is in a body, the wall or the ground`, f.length === 0, f);
  check(`${tag}: the groom who fights stands a blow's distance off (0.9 m or more)`, Math.hypot(g1.pos.x - S.state.pos.x, g1.pos.z - S.state.pos.z) >= 0.9, Math.hypot(g1.pos.x - S.state.pos.x, g1.pos.z - S.state.pos.z));
  check(`${tag}: nobody was pushed through the wall (all still south of it)`, g1.pos.z > -119.75 + 0.24 && S.state.pos.z > -119.75 + 0.24 && g2.pos.z > -119.75, [g1.pos.z, S.state.pos.z, g2.pos.z]);
  const yaw0 = g2.yaw; S.state.pos.set(98, 0, -117); S.run(1); check(`${tag}: the fallen man lies still (he does not turn to face the hero)`, Math.abs(g2.yaw - yaw0) < 1e-6);
  // the hero walks at him: he is eased round the body, not through it
  // (from 1.5 m beside his middle, square on to the way he lies: solid.js lie keeps the plan in _lie)
  const L = g2._lie, hx = -Math.cos(L.yaw), hz = Math.sin(L.yaw), mx = L.x + hx * 0.85, mz = L.z + hz * 0.85; let sx = -hz, sz = hx; if (mz + sz * 1.5 < -119.75 + 0.5) { sx = -sx; sz = -sz; }          // (the side away from the wall)
  S.state.pos.set(mx + sx * 1.5, 0, mz + sz * 1.5); let deep = 0;
  S.run(2, (dt) => { S.state.pos.x -= sx * 1.4 * dt; S.state.pos.z -= sz * 1.4 * dt; deep = Math.max(deep, S.cm('person/fallen')); });
  check(`${tag}: walking at the fallen man the hero is never more than 5 cm in him`, deep <= 5, deep);
  g2.down = false; g2.obj.rotation.z = 0; S.run(0.2); check(`${tag}: he gets up: upright, his feet on the ground`, g2.obj.rotation.z === 0 && Math.abs(g2.pos.y) < 1e-6 && !g2._lie, [g2.obj.rotation.z, g2.pos.y]);
}

// ================================================================ 3. a brawl: six foes, the hero's back to a wall; a narrow lane
for (const lane of [false, true]) {
  const S = scene(); const name = lane ? 'brawl in a 2.4 m lane' : 'brawl, back to a wall';
  const hero = lane ? V(141.45, 0, -100) : V(100, 0, -96.4); S.state.pos.copy(hero);
  const foes = []; for (let i = 0; i < 6; i++) foes.push(S.npc(lane ? V(141.45, 0, -100 + (i < 3 ? 1 : -1) * (2.5 + (i % 3) * 0.9)) : V(100 + (i - 2.5) * 0.9, 0, -94 + (i % 2) * 0.9), { task: 'fight_player' }));
  // the foes' own rule (systems.js): run at him, stop at 1.6 m; every half second he knocks the nearest one back 0.7 m
  // (melee.js knock: away from him, untested for people); every 3 s one goes down
  let worst = 0, sum = 0, t = 0, hits = 0; const seen = {};
  S.run(12, (dt) => {
    t += dt;
    for (const n of foes) { if (n.down) continue; const dx = S.state.pos.x - n.pos.x, dz = S.state.pos.z - n.pos.z, d = Math.hypot(dx, dz); if (d > 1.6) { const s = Math.min(d - 1.6, 4 * dt); n.pos.x += dx / d * s; n.pos.z += dz / d * s; } n.yaw = Math.atan2(dx, dz); }
    if (t > 0.5) { t = 0; hits++; const up = foes.filter((n) => !n.down).sort((a, b) => a.pos.distanceTo(S.state.pos) - b.pos.distanceTo(S.state.pos))[0]; if (up) { const d = up.pos.clone().sub(S.state.pos).setY(0).normalize(); up.pos.addScaledVector(d, 0.7); if (hits % 6 === 0) S.drop(up); } }
  });
  S.run(1, () => { for (const f of S.faults(BODY)) { worst = Math.max(worst, f.cm); sum++; seen[f.type] = Math.max(seen[f.type] || 0, f.cm); } });
  check(`${name}: men went down`, foes.filter((n) => n.down).length >= 3);
  check(`${name}: after it nobody is in a body or a wall`, sum === 0, seen);
  const inWall = foes.filter((n) => boxes.some(([x, z, w, d]) => Math.abs(n.pos.x - x) < w / 2 && Math.abs(n.pos.z - z) < d / 2));
  check(`${name}: nobody ended inside a wall`, inWall.length === 0 && S.faults(/wall/).length === 0, S.faults(/wall/));
  const gaps = foes.filter((n) => !n.down).map((n) => Math.hypot(n.pos.x - S.state.pos.x, n.pos.z - S.state.pos.z));
  check(`${name}: the fighters stand at a blow's distance from the hero (0.9 m or more)`, gaps.every((d) => d >= 0.9), gaps.map((d) => +d.toFixed(2)));
  check(`${name}: no fallen body lies in the ground`, S.faults(/ground/).length === 0, S.faults(/ground/));
}

// three men go down one after the other in a narrow yard: there is room for them beside each other, and nobody comes to lie in another or in a wall
{
  let seed = 7, deep = 0, wall = 0, n = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < 30; r++) {
    const S = scene(); S.state.pos.set(203, 0, -106); const l = [0, 1, 2].map(() => S.npc(V(199.4 + rnd() * 1.2, 0, -101.6 + rnd() * 3.2), { yaw: rnd() * 6.28 }));
    for (const m of l) { S.drop(m); S.run(0.4); } const f = S.faults(); deep = Math.max(deep, 0, ...f.filter((x) => x.type === 'fallen/fallen').map((x) => x.cm)); if (f.some((x) => x.type === 'fallen/fallen')) n++; wall = Math.max(wall, 0, ...f.filter((x) => /^fallen.(wall|under)/.test(x.type)).map((x) => x.cm));
  }
  check('three men fallen in a narrow yard: none lies in another (30 falls by chance)', deep === 0, { deep, times: n }); check('three men fallen in a narrow yard: none lies in a wall or in the ground', wall === 0, wall);
}

// a man falls beside a pillar of a dressed place (r 0.35 at 90, -60): he lies beside it, not across its foot (ch02_crowd_guard: 13 cm for half a minute)
{
  let deep = 0, n = 0; for (let a = 0; a < 12; a++) for (const r of [0.6, 1, 1.5]) for (const yaw of [0, 1.1, 2.3, 4]) { const S = scene(); S.state.pos.set(95, 0, -66); const m = S.npc(V(90 + Math.sin(a * Math.PI / 6) * r, 0, -60 + Math.cos(a * Math.PI / 6) * r), { yaw }); S.drop(m); S.run(0.2); const c = S.cm('fallen/prop'); if (c) n++; deep = Math.max(deep, c); }
  check('a man fallen beside a pillar lies clear of it, 144 times', deep === 0, { deep, times: n });
}
// one who fights is knocked 20 cm into a wall: he is out of the most of it in the next picture or two (brawl_lane: 30 cm in a trough for 0.4 s)
for (const [what, x, z, nx, nz] of [['a wall', 100, -96.96, 0, 1]]) {
  const S = scene(); S.state.pos.set(x + 4 * nx + 1, 0, z + 4 * nz + 1); const n = S.npc(V(x + nx * 0.6, 0, z + nz * 0.6), { task: 'fight_player' }); S.run(0.3); n.pos.set(x, 0, z); S.step(0, false); const at = Math.max(S.cm('person/wall'), S.cm('person/prop')); let t = 0; S.run(1, () => { if (Math.max(S.cm('person/wall'), S.cm('person/prop')) > 7) t += 1 / 30; }); check(`a man who fights, knocked ${at} cm into ${what}, is out of the most of it in two pictures`, at > 12 && t <= 0.07, { at, s: +t.toFixed(2) });
}
// a trough stands along a wall, a hand's breadth off it: one who fights is knocked into it from the wall's side
{
  const S = scene(), e = S.w.tiles.get('t'); e.place.life = [...e.place.life, { type: 'prop', id: 'fodder_trough', pos: [100, 96.45], rot: 0 }]; S.w.props = { models: new Map([['fodder_trough', { lod: [[{ im: { geometry: new THREE.BoxGeometry(2, 0.8, 0.6).translate(0, 0.4, 0) }, local: new THREE.Matrix4() }]] }]]) };
  S.state.pos.set(100, 0, -94); const n = S.npc(V(100, 0, -95.6), { task: 'fight_player' }); S.run(0.3); n.pos.set(100, 0, -96.6); S.step(0, false); const at = S.cm('person/prop'); let t = 0; S.run(1, () => { if (S.faults(/person\/(prop|wall)/).some((f) => f.cm > 5)) t += 1 / 30; });
  check(`a man who fights, knocked ${at} cm into a trough that stands by a wall, is out of it in two pictures`, at > 12 && t <= 0.07, { at, s: +t.toFixed(2) });
}
// one in flight runs on into a trough (his rule goes straight on): held at its side, not in it
for (const task of ['fight_player', 'flee']) {
  let deep = 0; for (const [vx, vz] of [[0, 1], [0.5, 0.87], [-0.8, 0.6]]) { const S = scene(), e = S.w.tiles.get('t'); e.place.life = [...e.place.life, { type: 'prop', id: 'fodder_trough', pos: [120, 80], rot: 0 }]; S.w.props = { models: new Map([['fodder_trough', { lod: [[{ im: { geometry: new THREE.BoxGeometry(2, 0.8, 0.6).translate(0, 0.4, 0) }, local: new THREE.Matrix4() }]] }]]) };
    S.state.pos.set(120, 0, -86); const n = S.npc(V(120 - vx, 0, -81.2), { task }); n.speed = 4; S.run(0.2); for (let i = 0; i < 30; i++) { n.pos.x += vx * 4 / 30; n.pos.z += vz * 4 / 30; S.step(1 / 30, true); if (i > 3) deep = Math.max(deep, S.cm('person/prop')); } }
  check(`one who runs on into a trough (${task}) is held at its side`, deep <= 3, deep);
}
// a trough along a thin wall, the others of the fight before it: he comes out on his own side, not beyond the wall
{
  let over = 0, late = 0, n0 = 0; for (const x of [99.4, 100, 100.6]) for (const z of [-119.6, -119.5, -119.4]) {
    const S = scene(), e = S.w.tiles.get('t'); e.place.life = [...e.place.life, { type: 'prop', id: 'fodder_trough', pos: [100, 119.4], rot: 0 }]; S.w.props = { models: new Map([['fodder_trough', { lod: [[{ im: { geometry: new THREE.BoxGeometry(2, 0.8, 0.6).translate(0, 0.4, 0) }, local: new THREE.Matrix4() }]] }]]) };
    S.state.pos.set(100, 0, -114); for (let i = 0; i < 12; i++) S.npc(V(97.8 + (i % 6) * 0.9, 0, -118.5 + (i > 5 ? 0.9 : 0)), { task: 'fight_player' });
    const n = S.npc(V(100, 0, -116), { task: 'fight_player' }); S.run(0.3); n.pos.set(x, 0, z); let t = 0; S.run(1, () => { if (S.cm('person/prop') > 7) t += 1 / 30; }); n0++; if (n.pos.z < -119.7) over++; if (t > 0.2) late++;
  }
  check(`knocked into a trough along a thin wall with twelve others before it, ${n0} times: out of it in a fifth of a second, never beyond the wall`, !over && !late, { over, late });
}
// two houses built into each other: a man pressed in beside the other one's wall is inside, and is brought out (follow, 31 Dec: 28 cm in a wall for a second)
{
  const at = [[230.9, -100], [230.95, -98.4], [233.1, -99.5], [228, -98], [232, -98.9]], out = [[226.6, -100], [232, -95.6], [100, -94], [141.45, -100], [200, -100]], S = scene(), so = S.solid;
  check('inside two houses built into each other he is seen to be inside, at five places; before them, in a lane, in a yard he is not', at.every(([x, z]) => so.inSolid(V(x, 0, z))) && !out.some(([x, z]) => so.inSolid(V(x, 0, z))), { at: at.map(([x, z]) => so.inSolid(V(x, 0, z))), out: out.map(([x, z]) => so.inSolid(V(x, 0, z))) });
  S.state.pos.set(230, 0, -92); const n = S.npc(V(230.9, 0, -96), { task: 'follow_player' }); S.run(0.2); n.pos.set(230.9, 0, -97.3); let secs = 0; S.solid.last.set(n, { x: 230.9, z: -97.3 }); S.run(2, () => { if (S.faults(/person\/wall/).length) secs += 1 / 30; });
  check('and one who was pressed in there is out of the wall within a fifth of a second', secs <= 0.2, +secs.toFixed(2));
}

// ================================================================ 4. the placement rule
{
  const S = scene(); const so = S.solid;
  const put = (what, p, hero) => { if (hero) S.state.pos.copy(hero); const n = S.npc(p); S.run(0.3); const f = S.faults(BODY); check(`place: a man put ${what} ends on a free spot, within 2 m`, f.length === 0 && n.pos.distanceTo(p) < 2, [f, +n.pos.distanceTo(p).toFixed(2)]); S.g.npcs.clear(); };
  put('on the hero', V(50, 0, -50));
  put('in a wall', V(100, 0, -97.3), V(90, 0, -90));
  put('5 cm before a wall', V(100, 0, -96.95));
  put('in a trunk', V(60.1, 0, -60), V(64, 0, -56));
  put('in a cart', V(80, 0, -80), V(84, 0, -76));
  S.npc(V(70, 0, -40)); put('on another man', V(70, 0, -40), V(74, 0, -40));
  const m = S.npc(V(52, 0, -30)); S.run(0.2); S.state.pos.set(52, 0, -30); S.run(0.3); check('place: the hero put onto a man: the two end apart', S.faults(BODY).length === 0, S.faults(BODY)); void m;
  check('place: clearAt says no in a wall, at a wall, in a trunk, on a man; yes in the open', !so.clearAt(V(100, 0, -98)) && !so.clearAt(V(100, 0, -96.9)) && !so.clearAt(V(60.2, 0, -60)) && !so.clearAt(V(52.2, 0, -30.9 + 0.9)) && so.clearAt(V(30, 0, -30)));
  let bad = 0; for (let i = 0; i < 400; i++) { const p = V(95 + (i % 20) * 0.5, 0, -105 + Math.floor(i / 20) * 0.5); const q = so.safeSpot(p, { maxR: 6 }); if (!so.clearAt(q)) bad++; }
  check('place: 400 spots asked round the house: every answer is free', bad === 0, bad);
  // people beyond the step's reach (42 m) while one near is placed: the far ones are not mistaken for the near (the
  // game threw "reading 'r'" every frame: the placing asked a wider list while the step walked its own)
  { const S3 = scene(); for (let i = 0; i < 5; i++) S3.walker(V(50 + 46 + i * 2, 0, -50)); S3.npc(V(50.1, 0, -50)); S3.npc(V(50.2, 0, -50.1));
    let err = null; try { S3.run(0.5); } catch (e) { err = String(e); }
    check('place: people far off and people put on the hero in one step: no error, all free', !err && S3.faults(BODY).length === 0, [err, S3.faults(BODY)]); }
  // a cutscene's end: two it left on one spot are parted (not during it: its places are its director's)
  const S2 = scene(); S2.g.cine = true; const a = S2.npc(V(50, 0, -50)); S2.run(0.5);
  const still = a.pos.distanceTo(S2.state.pos) < 0.56; S2.g.cine = false; S2.run(0.5);
  check('place: a cutscene that leaves a man on the hero: parted when it ends, the hero not moved during it', S2.faults(BODY).length === 0 && Math.abs(S2.state.pos.x - 50) < 0.6, [still, S2.faults(BODY)]);
}

// ================================================================ 5. walking: through a crowd, into a corner, into a wall
{
  const S = scene(); const crowd = []; for (let i = 0; i < 12; i++) crowd.push(S.walker(V(70 + (i % 4) * 0.5, 0, -30 - Math.floor(i / 4) * 0.5)));
  S.run(1.5); check('crowd: twelve people put 0.5 m apart part to stand free', S.faults(BODY).length === 0, S.faults(BODY).length);
  // a man walks into the corner the house and another man make: he is not pushed into either
  const b = S.npc(V(96.5, 0, -96.6)); const a = S.npc(V(94, 0, -96.6)); let worst = 0;
  S.run(3, (dt) => { a.pos.x += 1.4 * dt; worst = Math.max(worst, ...S.faults(BODY).map((f) => f.cm), 0); });
  check('a man walked at another by a wall: never more than 5 cm in him, neither in the wall', worst <= 5 && S.faults(/wall/).length === 0, [worst, S.faults()]);
  void b;
  // a man pressed 15 cm into a wall is eased out; the hero walking along a wall keeps his shoulder out of it
  const p = S.npc(V(110, 0, -96.9)); S.g.npcs.delete(a.id); S.g.npcs.delete(b.id); S.run(2);
  check('a man pressed into a wall is eased out of it', S.faults(/wall/).length === 0, S.faults(/wall/)); void p;
  // a man walked into the body of the house by a rule that goes straight on (2 m inside): he is put out of it
  { const S4 = scene(); S4.state.pos.set(100, 0, -92); const m = S4.npc(V(104, 0, -92)); S4.run(0.3); let t = 0; S4.run(1.5, (dt) => { if ((t += dt) < 0.6) { m.pos.x = 100; m.pos.z = -92 - 5 * t * 2; } }); S4.run(2.5);
    check('a man walked into the body of a house is put out of it', S4.faults(/wall/).length === 0 && !(Math.abs(m.pos.x - 100) < 3 && Math.abs(m.pos.z + 100) < 3), [S4.faults(/wall/), m.pos.x, m.pos.z]); }
  S.state.pos.set(90, 0, -119.3); let deep = 0; S.run(3, (dt) => { S.state.pos.x += 1.4 * dt; S.state.pos.z -= 0.3 * dt; deep = Math.max(deep, S.cm('person/wall')); });
  check('the hero walking along a wall, leaning into it: his shoulder never 5 cm in it', deep <= 5, deep);
}

// ================================================================ 5b. a companion out of the camera's line to the hero
{
  const S = scene(); S.c.camera.position.set(50, 2, -45.8); const n = S.npc(V(50.05, 0, -48)); n.task = 'follow_player';          // 2 m behind the hero, on the line
  const seen = S.probe.cameraFaults(S.c.camera.position).some((f) => f.type === 'camera/person in the way');
  S.run(1.5);
  const after = S.probe.cameraFaults(S.c.camera.position).filter((f) => f.type === 'camera/person in the way');
  check('camera: a companion on the line from the camera to the hero is found by the detector, and steps out of it', seen && after.length === 0 && Math.abs(n.pos.x - 50) >= 0.5, [seen, after, n.pos.x]);
  const w = S.npc(V(50, 0, -47)); S.run(1); check('camera: a man who is no companion is left where he stands', Math.abs(w.pos.x - 50) < 0.05, w.pos.x);
}

// ================================================================ 6. names: none on top of another
{
  const mk = (text, x, y, dist) => ({ textContent: text, style: { left: x + 'px', top: y + 'px', display: 'block', marginTop: '' }, classList: { contains: () => false }, _dist: dist });
  const els = [mk('Ashvapala 1', 500, 300, 5), mk('Ashvapala 2', 520, 304, 6), mk('Vegavat', 505, 296, 9), mk('far man', 900, 300, 4)];
  declutter({ children: els });
  const box = (e) => ({ x: parseFloat(e.style.left), y: parseFloat(e.style.top) + (parseFloat(e.style.marginTop) || 0), w: e.textContent.length * 7 + 16 });
  const shown = els.filter((e) => e.style.display !== 'none').map(box); let over = 0;
  for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) if (Math.abs(shown[i].x - shown[j].x) < (shown[i].w + shown[j].w) / 2 && Math.abs(shown[i].y - shown[j].y) < 20) over++;
  check('names: three names on one place are parted (the nearest keeps its place), a far one is left alone', over === 0 && shown.length === 4 && !els[0].style.marginTop && !els[3].style.marginTop, els.map((e) => [e.textContent, e.style.marginTop, e.style.display]));
}

// ================================================================ the step out of the line of fire (accident.js clearLine)
// an alley along +z, 2 m wide (walls at x = -1 and x = +1); the hero aims down it; two people beside the right wall
{
  const { clearLine } = await import('./src/game/accident.js');
  const mk = (x, z) => ({ pos: new THREE.Vector3(x, 0, z) });
  const a = mk(0.55, 5), b = mk(0.6, 6.2), c = mk(-0.1, 9);                 // a, b: on the line's right, the wall 0.4 m behind them; c: free on his left
  const all = [a, b, c];
  const g = { aiming: true, runner: { state: 'stage' }, npcs: new Map(all.map((n, i) => [i, n])), heroF0: () => new THREE.Vector3(0, 0, 0), c: { heroControls: { state: { yaw: 0, camYaw: 0 } } },
    sys: { isFoe: () => false, activeDefeat: () => [{ def: {} }], defeatEntities: () => [{}] }, placeNpc: (n, to) => n.pos.copy(to),
    // a body (0.3 m) may not come within the walls, nor within 0.6 m of another
    stepClear: (n, dir, step) => { const q = n.pos.clone().addScaledVector(dir, step); if (Math.abs(q.x) > 1 - 0.3) return false; return all.every((m) => m === n || m.pos.distanceTo(q) >= 0.6); } };
  for (let i = 0; i < 40; i++) clearLine(g, 0.25);
  const inWall = all.filter((n) => Math.abs(n.pos.x) > 0.7 + 1e-6).length, apart = a.pos.distanceTo(b.pos) >= 0.6 - 1e-6;
  check('line of fire: in an alley nobody steps into the wall or into the other (he stays, or takes the free side)', inWall === 0 && apart, all.map((n) => [+n.pos.x.toFixed(2), +n.pos.z.toFixed(2)]));
  check('line of fire: one with room on his side still steps out of the line', Math.abs(c.pos.x) > 0.5, +c.pos.x.toFixed(2));
}

// ================================================================ walls with two faces: crossing, a thin thing, a parked cart
{
  const S = scene(), sol = S.solid;
  check('a step across a wall is seen from either side', sol.crossWall(139, -100, 141, -100, 0.9) && sol.crossWall(141, -100, 139, -100, 0.9));
  check('a step inside the lane crosses nothing', !sol.crossWall(141, -100, 142, -100, 0.9));
  // (pushed by another at a wall 0.45 m before him: never into it; in the open the whole way)
  { const n = S.npc(V(140.7, 0, -100)); S.step(); const B = { pos: n.pos.clone(), ref: n, kind: 'mission', state: 'stand', yaw: 0, obj: n.obj }, put = sol.put; sol.put = (b, x, z) => { b.pos.x = x; b.pos.z = z; };
    sol.ease(B, -0.4, 0); const x1 = B.pos.x; B.pos.set(141.4, 0, -100); const went = sol.ease(B, 0.1, 0); sol.put = put; S.g.npcs.clear();
    check('a man pushed at a wall is not pushed into it; with room he goes the whole way', x1 >= 140.25 + 0.2 && went && Math.abs(B.pos.x - 141.5) < 1e-6, [x1, went, B.pos.x]); }
  const p = V(140.05, 0, -100); const was = sol.outOfThin(p);
  check('a man whose middle is inside a wall 0.5 m thick comes out through its nearer face', was && Math.abs(p.x - 140) >= 0.5, { was, x: p.x });
  const q = V(141.4, 0, -100); check('a man in the lane between two walls is not "inside" anything', !sol.outOfThin(q) && q.x === 141.4, q.x);
  // doc 21 S5: a cart left standing with its pole through the long wall (z = -120), facing it
  const x = { pos: V(100, 0, -118.5), yaw: Math.PI }; const B = { id: 'ride:1', state: 'mount', pos: x.pos.clone(), yaw: x.yaw, shape: { back: -0.8, front: 2.4, r: 0.7, mid: 0.8 }, ref: x };
  const moved = sol.parkClear(B);
  check('a cart parked with its pole through a wall is backed until the pole is clear (doc 21 S5)', moved && x.pos.z - 2.6 > -119.75 && !sol.crossWall(x.pos.x, x.pos.z, x.pos.x, x.pos.z - 2.6, 0.6), { moved, z: x.pos.z });
  const y = { pos: V(100, 0, -112), yaw: Math.PI }; check('a cart that stands clear is left alone', !sol.parkClear({ id: 'ride:2', state: 'mount', pos: y.pos.clone(), yaw: y.yaw, shape: B.shape, ref: y }) && y.pos.z === -112);
}
// ================================================================ the last short touches (the body test of 30 December)
{ // one of the story walks past a post of a dressed place (Daruka and Satyaki at the west gate, 21 cm in it), straight at it, or stands by it
  const past = (on, dt) => { let deep = 0, stuck = 0; for (const off of [-0.5, -0.35, -0.2, 0, 0.2, 0.35, 0.5]) { const S = scene(); S.state.pos.set(95, 0, -65); if (!on) S.solid.offPosts = () => false; const n = S.npc(V(90 + off, 0, -63), { task: 'walk_to' }); n.speed = 1.4; let z = -63; for (let t = 0; t < 4.3; t += dt) { n.pos.z += 1.4 * dt; z += 1.4 * dt; S.step(dt); deep = Math.max(deep, S.cm('person/prop')); } if (n.pos.z < z - 0.3) stuck++; } return { deep: Math.round(deep), stuck }; };
  const now = past(true, 1 / 30), slow = past(true, 0.1), was = past(false, 1 / 30); check('a man of the story walks past a post: his shoulder goes round it, and he is not held (without the rule: in it)', now.deep <= 10 && slow.deep <= 14 && !now.stuck && !slow.stuck && was.deep > 20, { now, slow, was });
  { const S = scene(); S.state.pos.set(95, 0, -65); const n = S.npc(V(90.3, 0, -60)); S.run(1); check('he stands at it: beside it within a second', S.cm('person/prop') <= 2 && n.pos.distanceTo(V(90.3, 0, -60)) < 0.4, { cm: S.cm('person/prop'), at: n.pos.x }); }
  { const S = scene(); S.w.tileAt(0.09, 0.06).place.dressSolids = [{ x: 90, y: 60, r: 0.3 }, { x: 90.85, y: 60, r: 0.3 }]; S.state.pos.set(95, 0, -65); const n = S.npc(V(90.2, 0, -63), { task: 'walk_to' }); n.speed = 1.4; S.run(4, (dt) => { n.pos.z += 1.4 * dt; }); check('a narrow way between two posts holds nobody', n.pos.z > -57.8, n.pos); }
}
{ // a man falls onto the place of one who stands there, and their limbs are in each other (Karna in the ford chief's son, 38 cm for 0.2 s)
  const one = ([dt, limb]) => { const S = scene(); S.state.pos.set(56, 0, -36); const f = S.npc(V(60, 0, -40)); S.drop(f); S.run(0.5); const L = f._lie, k = S.npc(V(L.x - Math.cos(L.yaw) * 0.9, 0, L.z + Math.sin(L.yaw) * 0.9), { task: 'follow_player' }); S.solid.last.set(k, { x: k.pos.x, z: k.pos.z }); S.solid.drawnOver = () => { S.solid.lowIs = 1; return limb; }; const a = S.cm('person/fallen'); S.step(dt); return { before: Math.round(a), after: Math.round(S.cm('person/fallen')) }; };
  const r = [[1 / 60, 0.4], [1 / 30, 0], [1 / 60, 0.6], [0.1, 0.6]].map(one); check('who stands where a man falls is off him in the same picture (at most 10 cm left)', r.every((x) => x.before > 25 && x.after <= 10), r);
}
{ // a beam that stands out of a wall at the height of his head: he walks along it (14 cm in it for three pictures)
  const walk = (dt) => { const S = scene(), e = S.w.tileAt(0.1, 0.1); e.collider = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(30, 0.12, 0.5).translate(100, 1.55, -140)]), new THREE.MeshBasicMaterial()); e.collider.updateMatrixWorld(true); let bad = 0, most = 0; S.state.pos.set(92, 0, -139.2); S.state.speed = 3; S.run(0.2); for (let t = 0; t < 3; t += dt) { S.state.pos.x += 2.4 * dt; S.state.pos.z -= 1.4 * dt; S.step(dt); const cm = S.cm('person/wall'); most = Math.max(most, cm); if (cm > 6) bad++; } return { bad, most: Math.round(most) }; };
  const r = [1 / 60, 1 / 30, 1 / 20].map(walk); check('the hero walks into a beam that stands out of a wall at one height: never in it for a picture', r.every((x) => !x.bad), r);
}
// ================================================================ the hero's chariot driven at a man who fights him (ch12: a slinger 20 cm in it for 0.3 s)
{ // he stands where he cannot give way straight: before a trunk, before a wall, before the next man; the driver does not stop
  const bad = {}, n = {}; let beside = 0, far = 0;
  const drive = (kind, S, from, dir, foe, v, dt) => { const ch = { pos: from.clone(), yaw: Math.atan2(dir.x, dir.z), C: { g: new THREE.Group() } }, h = { mount: { driving: true, riding: false, chariot: ch }, acts: {}, moves: {}, rides: { list: [] } }; S.c.ctl = () => h; let run = 0, most = 0, was = foe.pos.clone();
    for (let t = 0; t < 24 / v; t += dt) { ch.pos.addScaledVector(dir, v * dt); S.state.pos.copy(ch.pos); S.step(dt); run = S.cm('person/mount') > 8 ? run + dt : 0; most = Math.max(most, run); far = Math.max(far, foe.pos.distanceTo(was) - v * dt); was = foe.pos.clone(); }
    n[kind] = (n[kind] || 0) + 1; if (most > 0.12) bad[kind] = (bad[kind] || 0) + 1; beside += S.solid.counts.beside || 0; if (S.faults(/person\/(wall|tree)/).some((f) => f.cm > 8)) bad[kind + ', left in it'] = 1; };
  for (const dt of [1 / 30, 0.1, 0.25]) for (const v of [3, 6, 9]) for (const off of [-0.5, -0.3, 0, 0.3]) {
    for (const gap of [0.75, 1.05]) for (const dz of [-0.45, 0.45]) { const S = scene(); drive('trunk', S, V(60 - gap, 0, -72), V(0, 0, 1), S.npc(V(60 + off, 0, -60 + dz), { task: 'fight_player' }), v, dt); }
    { const S = scene(); drive('wall', S, V(88, 0, -118.6 + off), V(1, 0, 0), S.npc(V(100, 0, -119.35), { task: 'fight_player' }), v, dt); }
    { const S = scene(), foe = S.npc(V(60 + off, 0, -40), { task: 'fight_player' }); S.npc(V(60.8 + off, 0, -40), { task: 'fight_player' }); drive('next man', S, V(60, 0, -52), V(0, 0, 1), foe, v, dt); } }
  // the car stands and turns as fast as a player can turn a standing team (player/mount.js: 0.8 m/s on a round of 3.5 m, half as much again): whoever is in its circle is moved first, the fallen too (he slides 1.5 m a
  // second: only when the nose goes on over his middle, after a turn of 90 degrees and more, he is in it for 0.3 s, on his way to the other side)
  const inTurn = {}; let tn = 0;
  for (const dt of [1 / 30, 0.1]) for (const way of [1, -1]) for (const who of ['stands', 'lies']) for (const a of [0.45, 0.8, 1.2]) for (const r of [1.5, 2.2, 3, 3.6]) { tn++;
    const S = scene(), ch = { pos: V(60, 0, -60), yaw: 0, C: { g: new THREE.Group() } }, h = { mount: { driving: true, riding: false, chariot: ch }, acts: {}, moves: {}, rides: { list: [] } }; S.c.ctl = () => h; S.state.pos.copy(ch.pos);
    const foe = S.npc(V(60 + way * Math.sin(a) * r, 0, -60 + Math.cos(a) * r), { task: 'fight_player', yaw: a * 2 }); if (who === 'lies') S.drop(foe); for (let t = 0; t < 2; t += dt) S.step(dt); let run = 0, most = 0;
    for (let t = 0; t < 6; t += dt) { ch.yaw += way * (0.8 / 3.5) * 1.5 * dt; S.step(dt); run = S.faults(/person\/mount/).some((f) => f.cm > 8) ? run + dt : 0; most = Math.max(most, run); } if (most > (who === 'lies' ? 0.35 : 0.12)) inTurn[`${who} ${r} m off, ${a}, ${way}, ${dt.toFixed(2)}`] = +most.toFixed(2); }
  check(`a standing chariot turns: whoever stands or lies within its circle is out of its way, ${tn} times`, !Object.keys(inTurn).length, inTurn);
  // and one that turns while it drives off (ch03_karnas_charge: he turned from a well at 1 to 2 m/s, 0.5 rad/s, and ploughed the fallen archer before him for 4 s)
  const plough = {}; let pn = 0;
  for (const dt of [1 / 30, 0.1]) for (const way of [1, -1]) for (const v of [0.3, 1.3, 2.5]) for (const a of [0.6, 1, 1.4]) for (const r of [1.8, 2.6, 3.4]) { pn++;
    const S = scene(), ch = { pos: V(60, 0, -60), yaw: 0, C: { g: new THREE.Group() } }, h = { mount: { driving: true, riding: false, chariot: ch }, acts: {}, moves: {}, rides: { list: [] } }; S.c.ctl = () => h; S.state.pos.copy(ch.pos);
    const m = S.npc(V(60 + way * Math.sin(a) * r, 0, -60 + Math.cos(a) * r), { yaw: a * 2 }); S.drop(m); for (let t = 0; t < 2; t += dt) S.step(dt); let run = 0, most = 0;
    for (let t = 0; t < 3; t += dt) { ch.yaw += way * 0.5 * dt; ch.pos.x += Math.sin(ch.yaw) * v * dt; ch.pos.z += Math.cos(ch.yaw) * v * dt; S.state.pos.copy(ch.pos); S.step(dt); run = S.faults(/person\/mount/).some((f) => f.cm > 5) ? run + dt : 0; most = Math.max(most, run); } if (most > 0.21) plough[`${r} m off, ${a}, ${v} m/s, ${way}, ${dt.toFixed(2)}`] = +most.toFixed(2); }
  check(`a chariot turns as it drives off over a fallen man: he is out from under it within 0.2 s, ${pn} times`, !Object.keys(plough).length, plough);
  check('the chariot drives at a man who fights him and cannot step back (a trunk, a wall, the next man): he is beside it, not in it', n.trunk + n.wall + n['next man'] === 216 && !Object.keys(bad).length && beside > 0 && far < 3, { n, bad, beside, moved_at_once: +far.toFixed(1) });
}

// ================================================================ a horse or chariot ridden at people (keepout.js)
{
  const { clearWay, standsAhead } = await import('./src/game/player/keepout.js');
  const mk = (kind, x, z, ref = {}) => { const p = new THREE.Vector3(x, 0, z); return { kind, ref, p, pos: (v) => v.copy(p), setPos: (q) => p.copy(q) }; };
  const fwd = new THREE.Vector3(0, 0, 1), nose = new THREE.Vector3(0, 0, 0);
  const run = (list, speed, wall) => { const h = { actorsNear: () => list, wallAhead: wall || null, world: null, game: null }; const x = { speed, pos: nose.clone() }; let n = 0; for (let i = 0; i < 60; i++) n += clearWay(h, x, fwd, nose, 0.92, 1 / 60); return { n, h, x }; };
  const t = mk('walker', 0.2, 5); run([t], 7);
  check('a chariot comes fast: a townsman 5 m ahead in its way is out of it within a second', Math.abs(t.p.x) >= 0.92 + 0.3, t.p.x);
  const far = mk('walker', 3, 5); run([far], 7); check('one who stands beside its way is left where he is', far.p.x === 3, far.p.x);
  const slow = mk('walker', 0.2, 2); run([slow], 1.2); check('a team at a walk moves nobody ahead of time', slow.p.x === 0.2, slow.p.x);
  const w = mk('walker', 0.2, 4); run([w], 7, (p, d) => d.x > 0); check('a wall on his nearer side: he steps to the other', w.p.x <= -(0.92 + 0.3), w.p.x);
  const g = mk('walker', 1.25, 4); run([g], 7, (p, d) => d.x > 0); check('a guard with his back to the gate\'s wall, clear of the team, does not step across before it', g.p.x === 1.25, g.p.x);
  const m = mk('mission', 0.2, 4); run([m], 7); check('one of the mission\'s own people does not jump aside', m.p.x === 0.2, m.p.x);
  const h = { actorsNear: () => [mk('mission', 0.1, 1.2)], game: null };
  check('the team is reined in 1.5 m before a mission\'s own person', standsAhead(h, { speed: 6, pos: nose }, fwd, nose, 0.92) === 'person');
  check('at a walk it is not held (it can always go on, he steps aside at its nose)', standsAhead(h, { speed: 1, pos: nose }, fwd, nose, 0.92) === null);
  check('a foe is not spared', standsAhead({ actorsNear: () => [mk('mission', 0.1, 1.2, { task: 'fight_player' })], game: null }, { speed: 6, pos: nose }, fwd, nose, 0.92) === null);
  check('one beside the way does not hold it', standsAhead({ actorsNear: () => [mk('mission', 2, 1.2)], game: null }, { speed: 6, pos: nose }, fwd, nose, 0.92) === null);
}
// ---- a tile whose houses are taken away for a place of the story (land/land.js clearTile gives its collider a new geometry):
// nobody is set back out of a house that is gone (ch02: the lost child stood still at the arena gate until the time was up)
{
  const S = scene(), n = S.npc(V(100, 0, -94)), e = S.w.tileAt(0.1, 0.1), in0 = S.solid.inSolid(V(100, 0, -100)); S.step();
  e.collider.geometry = mergeGeometries(boxes.slice(1).map(([x, z, w, d]) => new THREE.BoxGeometry(w, 3, d).translate(x, 1.5, z)));
  let back = 0; for (let i = 0; i < 240; i++) { const z = n.pos.z; n.pos.z -= 1.35 / 30; S.step(); if (n.pos.z > z) back++; }
  check('the houses are gone: he walks over the open ground where one stood', in0 && !S.solid.inSolid(V(100, 0, -100)) && n.pos.z < -103 && back === 0, { was_in: in0, z: +n.pos.z.toFixed(2), back });
}
// ================================================================ who ran away is no fallen man
// A man who gets away from the hero counts as beaten (tactics.js fled, systems.js flee: down and fled).  He was laid flat for it, 16 to 40 m
// off, in the middle of his run (run wg_solid of 24 December: three men at one moment, 14 s after they had turned to run).
{
  const S = scene(), n = S.npc(V(50, 0, -70), { task: 'fight_player' }); S.run(0.3);
  const g = { ...S.g, npcs: S.g.npcs, sys: { standsFor: () => 1 }, bus: { emit() {} } }, T = Object.create(Tactics.prototype); T.h = { game: g }; T.log = []; T.counts = { fled: 0 }; T.release = () => {};
  n.tac = { state: 'flee', t: 0 }; T.fled(n); S.run(1, (dt) => { if (n.task === 'flee') n.pos.z -= 4 * dt; });
  check('who got away counts as beaten and goes on running (tactics.js)', n.down && n.fled && n.task === 'flee' && !!n.flight, { down: n.down, fled: n.fled, task: n.task });
  check('he is not laid on the ground', !n._lie && Math.abs(n.obj.rotation.z) < 0.01 && n.pos.z < -73, { lie: !!n._lie, turned: n.obj.rotation.z, z: n.pos.z });
  check('and the detector takes him for a man on his feet', S.solid.bodies.find((b) => b.ref === n)?.state === 'stand');
  n.dead = true; S.drop(n); S.run(0.3); check('struck dead on the way he lies', !!n._lie);
}

// ================================================================ what is DRAWN: bows, hands, skirts, beasts' heads; and everybody is a body
// "One character goes into another": the street's people, the market's still ones and those who watch in a dressed place were in no list, and bodies were
// upright lines: a priest bowed through the hero's chest (30 December).  test_body_shapes.mjs measures the same in the real town.
{
  // a man of bones: at the places given (his own frame: x right, y up, z before him)
  const rigged = (o, at, hem) => {
    const root = new THREE.Group(), bones = {}; o.add(root); const B = { 'DEF-spine': [0, 0.95, 0], 'DEF-spine.004': [0, 1.45, 0], 'DEF-spine.006': [0, 1.55, 0], 'DEF-upper_arm.L': [0.18, 1.4, 0], 'DEF-upper_arm.R': [-0.18, 1.4, 0], 'DEF-forearm.L': [0.22, 1.12, 0], 'DEF-forearm.R': [-0.22, 1.12, 0], 'DEF-hand.L': [0.22, 0.88, 0], 'DEF-hand.R': [-0.22, 0.88, 0], 'DEF-shin.L': [0.1, 0.5, 0], 'DEF-shin.R': [-0.1, 0.5, 0], 'DEF-foot.L': [0.1, 0.08, 0], 'DEF-foot.R': [-0.1, 0.08, 0], ...at };
    for (const k in B) { const b = new THREE.Bone(); b.name = k; b.position.set(...B[k]); root.add(b); bones[k] = b; }
    if (hem) { const P = [], n = 120; for (let i = 0; i < n; i++) P.push(Math.sin(i) * hem, 0.4, Math.cos(i) * hem); const g = new THREE.BufferGeometry(), t = new THREE.Bone(), sk = ['DEF-spine', 'DEF-foot.L', 'DEF-foot.R'].map((k) => { const b = new THREE.Bone(); b.name = k; return b; }), inv = [[0, -0.95, 0], [-0.1, -0.08, 0], [0.1, -0.08, 0]].map((q) => new THREE.Matrix4().makeTranslation(...q)); t.name = 'DEF-thigh.L'; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4)); const m = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); root.add(t); root.add(...sk); m.bind(new THREE.Skeleton([t, ...sk], [new THREE.Matrix4(), ...inv]), new THREE.Matrix4()); root.add(m);
      // (and long hair with more corners than all her cloth)
      const hair = new THREE.BoxGeometry(0.2, 0.3, 0.1, 12, 12, 12).translate(0, 1.5, 0), hn = hair.attributes.position.count, hb = new THREE.Bone(); hb.name = 'DEF-hair'; root.add(hb); hair.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(hn * 4), 4)); hair.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(hn * 4).map((_, i) => (i % 4 ? 0 : 1)), 4)); const hm = new THREE.SkinnedMesh(hair, new THREE.MeshBasicMaterial()); hm.bind(new THREE.Skeleton([hb], [new THREE.Matrix4()])); root.add(hm); }
    let up = o; while (up.parent) up = up.parent; up.updateMatrixWorld(true); return { root, bones, height: 1.75, up };
  };
  const look = (S) => { for (const n of S.walkers) if (n.rig) n.rig.up.updateMatrixWorld(true); for (const n of S.g.npcs.values()) if (n.rig) n.rig.up.updateMatrixWorld(true); }, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const put = (n, o) => { n.rig = rigged(n.obj, o.at || {}, o.hem); if (o.sitting) n.sitting = true; return n; };
  { // on his knees, his head bowed 0.62 m before him: the hero 0.6 m before him stood in it
    const S = scene(), w = put(S.walker(V(60, 0, -40)), { sitting: true, at: { 'DEF-spine': [0, 0.35, 0], 'DEF-spine.004': [0, 0.62, 0.45], 'DEF-spine.006': [0, 0.66, 0.55] } }); w.obj.rotation.y = 0; look(S); S.state.pos.set(60, 0, -39.4); S.run(1.5, () => look(S));
    check('who kneels and bows: the hero before him is eased out of his head', flat(S.state.pos, w.obj.position) > 0.75 && flat(S.state.pos, w.obj.position) < 1.1 && w.obj.position.x === 60, { m: flat(S.state.pos, w.obj.position) }); }
  { // two in wide skirts, face to face; two in narrow cloths stay where they are
    for (const [hem, least, most] of [[0.32, 0.56, 0.75], [0.12, 0.54, 0.56]]) { const S = scene(), a = put(S.walker(V(60, 0, -40)), { hem }), b = put(S.walker(V(60, 0, -39.45)), { hem }); S.run(1.5, () => look(S)); const d = flat(a.obj.position, b.obj.position); check(`skirts ${hem} m wide to each side: two face to face stand ${least} to ${most} m apart`, d >= least && d <= most, d); } }
  { // who was not in the picture keeps the bones of where he was drawn last, while his own point moves on: his limbs are where he is
    for (const [z, least, most] of [[-39.45, 0.56, 0.75], [-39.1, 0.89, 0.91]]) { const S = scene(), a = put(S.walker(V(60, 0, -40)), { hem: 0.32 }), b = put(S.walker(V(63, 0, -36)), { hem: 0.32 }); look(S); b.obj.position.set(60, 0, z); S.run(1.5, () => { for (const n of [a, b]) { n.obj.updateWorldMatrix(true, false); n.rig.root.updateWorldMatrix(true, false); } }); const d = flat(a.obj.position, b.obj.position); check(`bones left where he was drawn last: put ${(z + 40).toFixed(2)} m before her they stand ${least} to ${most} m apart`, d >= least && d <= most, d); } }
  { // hands before him while he talks; but whose hands are to reach the other (acting.js) is let be
    const hands = { 'DEF-forearm.L': [0.18, 1.15, 0.22], 'DEF-hand.L': [0.08, 1.25, 0.5], 'DEF-forearm.R': [-0.18, 1.15, 0.22], 'DEF-hand.R': [-0.08, 1.25, 0.5] };
    for (const gives of [false, true]) { const S = scene(), a = S.npc(V(60, 0, -40)), b = S.npc(V(60, 0, -39.4)); put(a, { at: hands }); put(b, {}); if (gives) a.act = { id: 'give', pf: { target: 'n2' } }; S.run(1.5, () => look(S)); const d = flat(a.pos, b.pos); check(gives ? 'he gives him something: his hands may reach him' : 'he talks with his hands: they are not in the other\'s breast', gives ? d < 0.61 : d > 0.66 && d < 0.9, d); } }
  { // the smith's hammer reaches further than his hand: the hero is out of its swing and the smith stays at his anvil
    for (const tool of [0.42, 2.2]) { const S = scene(), w = put(S.walker(V(60, 0, -40)), { at: { 'DEF-forearm.R': [-0.1, 1.2, 0.2], 'DEF-hand.R': [0, 1.2, 0.35] } }), m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, tool).translate(0, 0, tool / 2 - 0.05), new THREE.MeshBasicMaterial()); w.rig.bones['DEF-hand.R'].add(m); w.busy = true; look(S); S.state.pos.set(60, 0, -39.3); S.run(1.5, () => look(S)); const d = flat(S.state.pos, w.obj.position);
      check(tool < 1 ? 'the smith at his work: the hero is out of the swing of his hammer, he stays at his anvil' : 'a guard\'s long spear keeps nobody off', w.obj.position.x === 60 && (tool < 1 ? d > 0.85 && d < 1.1 : d < 0.75), d); } }
  { // a pillar behind him: he is pushed up to it, not into it (ch17: Vidura, 17 cm in one for 40 s, put there by the hero's elbow)
    const S = scene(), n = S.npc(V(90, 0, -59)); S.state.pos.set(95, 0, -55); S.step(); let worst = 0, moved = 0; for (let i = 0; i < 40; i++) { const B = S.solid.bodies.find((b) => b.ref === n), z = n.pos.z; S.solid.ease(B, 0, -0.03); if (n.pos.z < z) moved++; S.step(0); worst = Math.max(worst, S.cm('person/prop')); }
    check('pushed towards a pillar he comes up to it, and is not pushed into it', worst <= 6 && moved > 2, { worst, moved, z: n.pos.z }); }
  { // the street's people, the market's, a led cow: a man of the story who walks into one is out of him again
    const S = scene(), n = S.npc(V(60, 0, -39)), w = { c: { id: 'city_1' }, role: 'stroll', obj: S.walker(V(60, 0, -40)).obj, tl: { mode: 'street', walking: false, path: [] } }; S.walkers.length = 0; const still = { x: 1 };
    S.g.city = { on: true, live: [w], beasts: [{ id: 'cow', pos: V(64, 0, -40), yaw: 0, a: { o: new THREE.Group() } }], folk: { bodies: (r, out) => out.push({ id: 'market:1', kind: 'still', name: 'a buyer', pos: V(68, 0, -40), yaw: 0, h: 1.7, r: 0.24, state: 'stand', obj: null, rig: null, ref: still, fixed: true }) } };
    S.step(); const seen = S.solid.bodies.map((b) => b.id); check('the street, the market and the led beasts are bodies', ['walker:city_1', 'led:0', 'market:1'].every((k) => seen.includes(k)), seen);
    const into = (x) => { const to = V(x, 0, -40), at = []; n.pos.set(x, 0, -39); S.run(0.2); for (let i = 0; i < 20; i++) { n.pos.z = Math.max(-39.95, n.pos.z - 0.1); S.step(); } S.run(1); return flat(n.pos, x === 60 ? w.obj.position : to); };
    const d = [60, 64, 68].map(into); check('a man of the story is out of one of the street, of a led cow, of a buyer', d[0] >= 0.53 && d[1] >= 0.6 && d[2] >= 0.53, d); }
  { // those who watch in a dressed place stand where they are drawn
    const g = { root: { position: V(10, 0, 0) } }, group = new THREE.Group(); group.position.set(50, 0, -50); group.rotation.y = Math.PI / 2; const out = []; if (ScenePlaces.prototype.bodies) ScenePlaces.prototype.bodies.call({ g, live: new Map([['a', { group, who: {}, T: { seats: [{ x: 0, y: 0, z: 2, yaw: 0, act: 'sit' }, { x: 40, y: 0, z: 0, yaw: 0, act: 'idle' }] } }]]) }, 16, V(60, 0, -50), out);
    const at = new THREE.Vector3(0, 0, 2).applyEuler(group.rotation).add(group.position).add(g.root.position); check('those who watch in a dressed place are bodies, just where they are drawn', out.length === 1 && out[0].pos.distanceTo(at) < 0.01 && out[0].state === 'sit' && out[0].fixed, out.map((b) => [b.id, b.pos])); }
  // cloth that lies on the ground round him: `ring` metres from his middle, on every side
  const spread = (n, ring) => { const P = [], c = 200; for (let i = 0; i < c; i++) P.push(Math.sin(i) * ring * (i % 3 ? 1 : 0.6), 0.1, Math.cos(i) * ring * (i % 3 ? 1 : 0.6)); const g = new THREE.BufferGeometry(), b = new THREE.Bone(); b.name = 'DEF-thigh.L'; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(c * 4), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(c * 4).map((_, i) => (i % 4 ? 0 : 1)), 4)); const m = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); n.rig.root.add(b); m.bind(new THREE.Skeleton([b], [new THREE.Matrix4()]), new THREE.Matrix4()); n.rig.root.add(m); n.rig.up.updateMatrixWorld(true); };
  const KNEELS = { 'DEF-spine': [0, 0.1, 0], 'DEF-spine.004': [0, 0.55, 0.02], 'DEF-spine.006': [0, 0.72, 0.05], 'DEF-upper_arm.L': [0.18, 0.5, 0], 'DEF-upper_arm.R': [-0.18, 0.5, 0], 'DEF-forearm.L': [0.2, 0.3, 0.1], 'DEF-forearm.R': [-0.2, 0.3, 0.1], 'DEF-hand.L': [0.05, 0.4, 0.2], 'DEF-hand.R': [-0.05, 0.4, 0.2], 'DEF-shin.L': [0.25, 0.15, 0.2], 'DEF-shin.R': [-0.25, 0.15, 0.2], 'DEF-foot.L': [0.1, 0.06, 0.25], 'DEF-foot.R': [-0.1, 0.06, 0.25] };
  { // who sits on the ground takes the room his cloth lies on: the hero's feet were on the priest's skirt (30 December)
    for (const [ring, least, most] of [[0.45, 0.62, 0.9], [0.2, 0.5, 0.62]]) for (const way of [0, 1, 2, 3]) {
      const S = scene(), w = put(S.walker(V(60, 0, -40)), { sitting: true, at: KNEELS }); spread(w, ring); const a = way * Math.PI / 2 + Math.PI, x = Math.sin(a), z = Math.cos(a), all = way === 1 || way === 3; S.c.hero.rig = rigged(S.c.hero.obj, {}, 0.13); S.c.hero.rig.height = 1.75; S.state.pos.set(60 + x * 0.55, 0, -40 + z * 0.55); S.state.yaw = a + Math.PI;
      const go = () => { S.c.hero.obj.position.copy(S.state.pos); S.c.hero.obj.rotation.y = S.state.yaw; S.c.hero.obj.updateMatrixWorld(true); look(S); }; go(); S.run(1.5, go); const d = flat(S.state.pos, w.obj.position);
      check(`his cloth lies ${ring} m round him: the hero ${['behind', 'left of', 'before', 'right of'][way]} him stands off it, and no further than he must`, d >= (ring < 0.3 && all ? 0.5 : least) && d <= (way === 2 || all ? 1 : most) && w.obj.position.x === 60, d); } }
  { // two women who were set face to face before the first picture of them: all their bones are in one point still, and nothing parted them
    const S = scene(), l = [V(60, 0, -40), V(60, 0, -39.45)].map((p) => put(S.walker(p), { hem: 0.32 })); S.run(0.1); l.forEach((n, i) => { n.obj.position.set(60, 0, -40 + i * 0.55); const B = n.rig; n.rig = { ...B }; B.up.traverse((o) => { o.matrix.identity(); o.matrixWorld.identity(); }); }); S.run(1.5); const d = flat(l[0].obj.position, l[1].obj.position); check('never drawn yet, two in wide skirts face to face are parted all the same', d >= 0.58 && d <= 0.75, d); }
  { // a man struck down who will rise again lies there and is no fallen one: another fighter does not stand on him (ch03, the night raid: 12 cm for 1.2 s)
    const S = scene(), low = { 'DEF-spine': [0, 0.15, 0], 'DEF-spine.004': [0, 0.16, -0.45], 'DEF-spine.006': [0, 0.16, -0.6], 'DEF-upper_arm.L': [0.2, 0.15, -0.4], 'DEF-upper_arm.R': [-0.2, 0.15, -0.4], 'DEF-forearm.L': [0.4, 0.1, -0.3], 'DEF-forearm.R': [-0.4, 0.1, -0.3], 'DEF-hand.L': [0.6, 0.08, -0.2], 'DEF-hand.R': [-0.6, 0.08, -0.2], 'DEF-shin.L': [0.12, 0.12, 0.45], 'DEF-shin.R': [-0.12, 0.12, 0.45], 'DEF-foot.L': [0.12, 0.08, 0.85], 'DEF-foot.R': [-0.12, 0.08, 0.85] };
    S.state.pos.set(70, 0, -40); const a = put(S.npc(V(60, 0, -40), { task: 'flee' }), { at: low }), b = put(S.npc(V(60.1, 0, -39.4), { task: 'follow_player' }), {}); S.g.sys.isFoe = (n) => n === a; spread(a, 0.3); S.run(1.5, () => look(S)); const d = flat(a.pos, b.pos), gone = Math.hypot(a.pos.x - 60, a.pos.z + 40);
    check('one who was struck down and is no dead man: the next one steps off him, he stays', d > 0.7 && gone < 0.02, { d, gone }); }
  { // the picture shows him where he was put: his body is set down before the step, and was drawn as deep in the other as he had just walked
    const S = scene(); S.npc(V(60, 0, -40)); S.state.pos.set(60, 0, -41.5); S.state.speed = 4.5; let off = 0, back = 0; S.run(1, (dt) => { S.state.pos.z += 4.5 * dt; S.c.hero.obj.position.copy(S.state.pos); const z = S.state.pos.z; S.step(); back = Math.max(back, z - S.state.pos.z); off = Math.max(off, S.c.hero.obj.position.distanceTo(S.state.pos)); });
    check('the hero runs into a man: he is drawn where the step has put him', back > 0.05 && off < 0.001, { back, off }); }
  { // a hand is longer than its bone, the wrist: the fingers of one who holds his hand out
    const S = scene(), n = put(S.walker(V(60, 0, -40)), { at: { 'DEF-hand.L': [0.1, 1.15, 0.36], 'DEF-hand.R': [-0.1, 1.15, 0.36], 'DEF-forearm.L': [0.2, 1.12, 0.1], 'DEF-forearm.R': [-0.2, 1.12, 0.1] } }), m = put(S.walker(V(60, 0, -38.6)), {}); for (const k of ['L', 'R']) n.rig.bones['DEF-hand.' + k].rotation.x = Math.PI / 2; n.rig.up.updateMatrixWorld(true); look(S); S.step(); for (let i = 0; i < 40; i++) { m.obj.position.z = Math.max(-39.5, m.obj.position.z - 0.03); look(S); S.step(); } S.run(2, () => look(S)); const d = flat(n.obj.position, m.obj.position);
    check('one holds his hands out: the other stands before the finger tips, not before the wrists', d >= 0.6 && d < 0.75, d); }
  { // a fire on the ground
    const fire = (S, x, z, y = 0.05, r = 0.28) => { let up = S.c.hero.obj; while (up.parent) up = up.parent; const o = new THREE.Object3D(); o.position.set(x, y, z); up.add(o); up.updateMatrixWorld(true); return burns(o, 'hearth', r); }, off = (S, p) => Math.hypot(p.x - 60, p.z + 40);
    { const S = scene(); fire(S, 60, -40); S.state.pos.set(60, 0, -39.9); S.run(1); check('the hero does not stand in a small fire', off(S, S.state.pos) >= 0.45 && off(S, S.state.pos) < 0.9, off(S, S.state.pos)); }
    { const S = scene(); fire(S, 60, -40); S.state.pos.set(60.02, 0, -41); let in_ = 0; S.run(2, (dt) => { S.state.pos.z += 2 * dt; if (off(S, S.state.pos) < 0.4) in_++; }); check('walking straight at it he comes round it to the other side', in_ <= 2 && S.state.pos.z > -39.3, { in_, z: S.state.pos.z }); }
    { const S = scene(); fire(S, 60, -40); S.c.ctl = () => ({ moves: { air: true } }); S.state.pos.set(60, 0, -39.9); S.run(0.5); const jump = off(S, S.state.pos); S.c.ctl = () => ({ acts: { busy: { kind: 'cook' } } }); S.run(0.5); check('who jumps over it, or works at it, is let be', jump < 0.12 && off(S, S.state.pos) < 0.12, { jump, works: off(S, S.state.pos) }); }
    { const S = scene(); fire(S, 60, -40, 1.1); S.state.pos.set(60, 0, -39.7); S.run(1); check('a fire that burns on a block or an altar over the ground pushes nobody', off(S, S.state.pos) < 0.32, off(S, S.state.pos)); }
    { const S = scene(); fire(S, 60, -40); S.state.pos.set(66, 0, -40); const n = S.npc(V(60.1, 0, -40)); S.run(1.5); const idle = off(S, n.pos); check('nor does one of the story stand in it', idle >= 0.45 && idle < 0.9, idle);
      let t = 0, at = 0; S.run(6, (dt) => { t += dt; const d = off(S, n.pos); if (d > 0.1) { n.pos.x -= (n.pos.x - 60) / d * Math.min(d, 1.4 * dt); n.pos.z -= (n.pos.z + 40) / d * Math.min(d, 1.4 * dt); } else if (!at) at = t; }); check('but one whose way ends on that very point arrives', at > 0 && at < 4, at); } }
  { // struck down in a lunge along a wall: his head is half a metre before him, and it is not in the wall
    let deep = 0, at = 0; for (const z of [-119.3, -119.15, -119]) for (const yaw of [Math.PI, 2.7, 3.5]) { const S = scene(); S.state.pos.set(104, 0, -115); const n = S.npc(V(100, 0, z), { yaw }); n.rig = rigged(n.obj, { 'DEF-spine.006': [0, 1.45, 0.47], 'DEF-spine.004': [0, 1.3, 0.35] }, 0.13); n.rig.height = 1.75; S.drop(n); S.step(1 / 30, true); deep = Math.max(deep, S.cm('fallen/wall')); at++; S.run(0.3); deep = Math.max(deep, S.cm('fallen/wall')); }
    check(`struck down in a lunge beside a wall: his head is not in it, from the first picture, ${at} times`, deep <= 5, deep); }
  { // the same at the corner of a house, which stands slantwise before his head
    let deep = 0, at = 0, n0 = 0, bad = null; for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) for (const yaw of [0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.6]) { const S = scene(); S.state.pos.set(109, 0, -92); const n = S.npc(V(102.6 + i * 0.4, 0, -97.4 + k * 0.4), { yaw }); if (S.solid.inSolid(n.pos)) continue; n.rig = rigged(n.obj, { 'DEF-spine.006': [0, 1.45, 0.47], 'DEF-spine.004': [0, 1.3, 0.35] }, 0.13); n.rig.height = 1.75; S.drop(n); S.run(0.2); let c = 0; S.run(0.4, () => { c = Math.max(c, S.cm('fallen/wall')); }); n0++; if (c > 7) at++; if (c > deep) { deep = c; bad = [i, k, yaw]; } }
    check(`struck down in a lunge at the corner of a house, ${n0} times: no part of him is in it a fifth of a second later`, at === 0, { times: at, deep, bad }); }
  { // the hero presses on into one who can not give way as fast as he comes: no hand stays in him
    const S = scene(), n = put(S.npc(V(60, 0, -40)), {}); S.c.hero.rig = rigged(S.c.hero.obj, { 'DEF-hand.L': [0.1, 1.05, 0.42], 'DEF-hand.R': [-0.1, 1.05, 0.42], 'DEF-forearm.L': [0.22, 1.12, 0.08], 'DEF-forearm.R': [-0.22, 1.12, 0.08] }, 0.13); S.c.hero.rig.height = 1.75; S.state.pos.set(60, 0, -41.2); S.state.yaw = 0; S.state.speed = 4.5; let worst = 0;
    const go = () => { S.c.hero.obj.position.copy(S.state.pos); S.c.hero.obj.updateMatrixWorld(true); look(S); }; go(); S.run(2, (dt) => { S.state.pos.z += 4.5 * dt; go(); });
    for (let i = 0; i < 40; i++) { S.state.pos.z += 4.5 / 30; go(); S.step(); worst = Math.max(worst, S.solid.testApi().drawn('hero', 'mission:' + n.id).over); } check('the hero runs on into a man: his hands are no more than 4 cm in him', worst <= 0.04, worst); }
  { // two frightened townsmen on their last step to one spot
    const S = scene(), l = [V(60.3, 0, -40), V(59.7, 0, -40.05)].map((p) => { const w = S.walker(p); w.tl = { mode: 'flee', walking: true, path: [V(60, 0, -40)] }; return w; }); let still = 0;
    S.run(2, (dt) => { for (const w of l) { const t = w.tl.path[0], o = w.obj.position; if (!t) continue; const dx = t.x - o.x, dz = t.z - o.z, d = Math.hypot(dx, dz); if (d < 0.2) { w.tl.path.shift(); w.tl.walking = false; continue; } o.x += dx / d * Math.min(d, 3 * dt); o.z += dz / d * Math.min(d, 3 * dt); } });
    for (const w of l) if (!w.tl.path.length) still++; check('two who run to one spot stand beside each other there, and both have come to rest', flat(l[0].obj.position, l[1].obj.position) >= 0.52 && still === 2, { m: flat(l[0].obj.position, l[1].obj.position), still }); }
}

{ // what test_solid.mjs says of a mission the robot did not play to its end
  const good = { status: 'passed', stage: 'home' }, one = (m) => notPlayedOut({ a: good, b: m });
  check('missions played to their end are not named', notPlayedOut({ a: good, b: good }).length === 0);
  check('one that still ran when its time was over, one that failed, one that hung and one whose page broke are named with their stage', ['running', 'failed', 'softlock'].every((status) => one({ status, stage: 'the_ford', why: 'x' }).join() === `b/the_ford: ${status} (x)`) && one({ error: 'page closed' }).join() === 'b/before its first stage: page closed' && one({}).length === 1 && one(undefined).length === 1);
  check('a list without a mission is no pass', notPlayedOut({}).length === 1);
}

// ================================================================ in a boat (boat.js): the one behind him sits 0.55 m away; he is not pushed out, down on the river's bed
{ const ride = (aboard) => { const S = scene(), n = S.npc(V(50, 0.77, -50.55)); S.state.pos.y = 0.77; n.inBoat = aboard ? { task: null } : null; S.g.sys.boat = { aboard }; let low = 9, far = 0; for (let i = 0; i < 40; i++) { S.state.pos.set(50, 0.77, -50); n.pos.set(50, 0.77, -50.5); S.step(); low = Math.min(low, S.state.pos.y); far = Math.max(far, Math.hypot(S.state.pos.x - 50, S.state.pos.z + 50)); } return [low, far]; };
  const inn = ride(true), out = ride(false); check('in the boat he stays on its boards, with the one who sits behind him', inn[0] === 0.77 && inn[1] === 0, inn); check('(and the same two on the ground are set apart: the check can fail)', out[0] < 0.5 || out[1] > 0, out); }

console.log(`${fail ? 'FAILED' : 'OK'}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
