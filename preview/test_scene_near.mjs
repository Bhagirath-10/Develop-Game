// The camera of a scene never stands in a face (src/game/scene_shot.js cameraAt): walls close by on each side in turn, on
// several sides, a low roof, one who lies on the ground; it stays 1.2 m from the one it shows and sees him.
//   node preview/test_scene_near.mjs        (no browser)
import * as THREE from 'three';
import { camClear, openSky, sweepFrom, sweepSide } from './src/game/camclear.js';
import { LandTowns } from './src/land/towns.js';
import { sceneShot, cameraAt, stepApartTwo, shotFault, pictured, headPart, freeBack } from './src/game/scene_shot.js';

let bad = 0; const check = (what, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${x !== undefined ? ' ' + JSON.stringify(x) : ''}`); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), box = (x, y, z, w, h, d, a = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); m.position.set(x, y, z); m.rotation.y = a; m.updateMatrixWorld(true); return m; };
// one speaks (or lies there and is spoken of); the hero 1.8 m before him, or far away
function world(walls, { lies = false, told = lies, hero = V(0, 1.6, 1.8) } = {}) {
  const camera = new THREE.PerspectiveCamera(55, 800 / 360, 0.1, 500), S = V(0, lies ? 0.25 : 1.55, 0), who = { npcId: 'npc_x', loaded: true, pos: V(0, 0, 0), yaw: 0, obj: new THREE.Object3D() };
  const g = { npcs: new Map([['n', who]]), props: new Map(), c: { hero: { obj: new THREE.Object3D() } }, sys: {}, state: { yaw: Math.PI }, camera, def: { dialogue: [] }, heroF0: () => V(hero.x, 0, hero.z), world: { heightAt: () => 0 }, face: (x) => (x === 'hero' ? hero.clone() : S.clone()), solidsAt: () => walls,
    lineOfSight: (a, b) => { const d = b.clone().sub(a), l = d.length(), r = new THREE.Raycaster(a, d.normalize(), 0, l - 0.3); return !r.intersectObjects(walls, false).length; } };
  return { g, S, w: told ? { told: who, e: null } : { speaker: who, listener: 'hero', e: null } };
}
const turn = (a, r) => box(Math.sin(a) * (r + 0.1), 1.5, Math.cos(a) * (r + 0.1), 3, 3, 0.2, a);
const look = (m) => { let c; for (let i = 0; i < 3; i++) c = cameraAt(m.g, sceneShot(m.g, m.w), m.w); const near = Math.min(c.distanceTo(m.S)), hero = c.distanceTo(m.g.face('hero')); return { c, near, hero, sees: m.g.lineOfSight(c, m.S) && m.g.lineOfSight(m.S, c) }; };
const fine = (r) => r.near >= 1.19 && r.hero >= 0.89 && r.sees, show = (r) => ({ near: +r.near.toFixed(2), hero: +r.hero.toFixed(2), sees: r.sees, up: +r.c.y.toFixed(2) });

for (const lies of [false, true]) { const name = lies ? 'one who lies there' : 'one who speaks';
  for (const r of [0.45, 0.8, 1.5]) { const wrong = []; for (let i = 0; i < 16; i++) { const q = look(world([turn(i * Math.PI / 8, r)], { lies })); if (!fine(q)) wrong.push([i, show(q)]); } check(`${name}, a wall ${r} m from him on each of 16 sides in turn`, !wrong.length, wrong.length ? wrong.slice(0, 3) : undefined); }
  { const wrong = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = look(world([turn(a, 0.6), turn(a + Math.PI / 2, 0.6)], { lies })); if (!fine(q)) wrong.push([i, show(q)]); } check(`${name}, in a corner, each way`, !wrong.length, wrong.length ? wrong.slice(0, 3) : undefined); }
  { const wrong = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = look(world([turn(a, 0.6), turn(a + Math.PI / 2, 0.6), turn(a - Math.PI / 2, 0.6)], { lies, hero: V(Math.sin(a + Math.PI) * 1.8, 1.6, Math.cos(a + Math.PI) * 1.8) })); if (!fine(q)) wrong.push([i, show(q)]); } check(`${name}, only one side open, each way`, !wrong.length, wrong.length ? wrong.slice(0, 3) : undefined); }
}
// nobody's face is shown (Sanjaya tells of the armies), the hero stands under a banyan: the camera goes round until no trunk is before it
{ const go = (trees, crowns = []) => { const m = world([]), g = m.g; g.state = { camYaw: 0, camDist: 4.2 }; g.sceneOf = (p) => p.clone(); g.world.land = { flora: { treeAt: (p, pad) => (trees.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r + pad) ? 'tree' : null), crowns: { get: () => crowns } } }; const a = freeBack(g); return [a, g.state.camYaw]; };
  const none = go([]), left = go([[0.9, -1.4, 0.4]]), ring = go(Array.from({ length: 40 }, (_, i) => [Math.sin(i * 0.157) * 3, 1.8 + Math.cos(i * 0.157) * 3, 0.4])), leaf = go([], [{ x: 0, y: 3, z: -2.4, rh: 1.5, rv: 1.5 }]);
  check('told, nobody shown: nothing in the way, it stays; a trunk or a crown before it, round to the free side; trees all round, no error', none[0] === 0 && left[0] !== 0 && left[0] === left[1] && Math.abs(left[0]) <= 1.6 && leaf[0] !== 0 && Number.isFinite(ring[0]), [none, left, leaf, ring]); }
// between two tents: no room for the close picture of the second and third line; his face is as large all the same
{ const parts = []; for (const r of [1.62, 1.7, 1.85]) for (const index of [0, 1, 2]) { const m = world([0, 1, 2, 3, 4, 5, 6, 7].map((i) => turn(i * Math.PI / 4, r))); m.g.def.dialogue = [{ id: 'c', lines: [{}, {}, {}] }]; m.w.e = { conversation: 'c', index };
    const sh = sceneShot(m.g, m.w), cam = m.g.camera.clone(); cam.position.copy(sh.pos); cam.lookAt(sh.look); cam.fov = sh.fov || 55; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); parts.push(+(headPart(m.g, cam, m.w.speaker) || 0).toFixed(3)); }
  check('shut in by tents: the lines that want a close picture have one', [1, 2, 4, 5, 7, 8].every((i) => parts[i] >= 1 / 6.2), parts); }
// (a pit of a room, no side free: he is seen from above, over the walls)
{ const q = look(world([0, 1, 2, 3].map((i) => turn(i * Math.PI / 2, 0.6)), { lies: true, hero: V(4, 1.6, 0) })); check('walls on all four sides, he lies between: from above', fine(q) && q.c.y > 1, show(q)); }
{ const q = look(world([...[0, 1, 2, 3].map((i) => turn(i * Math.PI / 2, 0.6)), box(0, 1.1, 0, 3, 0.1, 3)], { lies: true, hero: V(4, 1.6, 0) })); check('shut in, a roof over him too: not in his face', q.near >= 1.19, show(q)); }
// the fault as it was: drawn in from his face to 0.3 m
{ const m = world([turn(0.6, 0.4)], { lies: true, hero: V(4, 1.6, 0) }), sh = sceneShot(m.g, m.w); m.w.way = { a: 0.6, r: 3.2, yaw: 0 }; m.w.fault = null; const s2 = { ...sh, pos: V(Math.sin(0.6) * 3.2, 0.9, Math.cos(0.6) * 3.2), over: m.S.clone() }, old = camClear(m.g, s2.over, s2.pos.clone()).distanceTo(m.S), now = cameraAt(m.g, s2, m.w).distanceTo(m.S); check('a wall 0.4 m from a dead man: the old way ended in his face, this one does not', old < 0.9 && now >= 1.19, { old: +old.toFixed(2), now: +now.toFixed(2) }); }
{ const m = world([]), sh = sceneShot(m.g, m.w); check('nothing near: the picture is the one chosen', cameraAt(m.g, sh, m.w).distanceTo(sh.pos) < 1e-6 && m.w.fault === null); }
{ const m = world([turn(0.6, 0.4)], { lies: true }), a = look(m).c.clone(); check('it stands still from frame to frame', look(m).c.distanceTo(a) < 1e-6); }
// people close round him on every side (Bhadra behind a rider, Kshema behind a drummer): over their heads, his face is seen
{ const ring = (m, k) => { for (let i = 0; i < k; i++) { const at = V(Math.sin((i + 0.5) * 2 * Math.PI / k) * 0.85, 1.6, Math.cos((i + 0.5) * 2 * Math.PI / k) * 0.85), n = { npcId: 'npc_s_' + i, loaded: true, pos: V(at.x, 0, at.z), yaw: 0, obj: new THREE.Object3D() }; m.g.npcs.set('s' + i, n); m.at = m.at || new Map(); m.at.set(n, at); } const face = m.g.face; m.g.face = (x) => (m.at.has(x) ? m.at.get(x).clone() : face(x)); return m; };
  for (const [k, hero] of [[8, V(0, 1.6, 1.8)], [12, V(0, 1.6, 1.8)], [12, V(9, 1.6, 9)]]) { const m = ring(world([], { hero }), k), q = look(m); check(`${k} people close round him: over their heads`, m.w.fault === null && fine(q), { fault: m.w.fault, ...show(q) }); }
  const m = ring(world([]), 2), q = look(m); check('two beside him: the picture stays at the height of his face', m.w.fault === null && q.c.y < 2, { fault: m.w.fault, ...show(q) }); }
// his body comes late (3 s): the picture is asked again until his face is seen, and then stands still; he sits high on an
// elephant: not from the ground behind the listener
{ const m = world([]), who = m.w.speaker, was = performance.now; let t = 0; performance.now = () => t; who.loaded = false; const plan = () => sceneShot(m.g, m.w); plan(); for (t = 0; t < 3000; t += 50) plan(); const early = m.w.fault; who.loaded = true; for (; t < 5000; t += 50) plan(); const n = m.g.shotPlans, now = m.w.fault; for (; t < 20000; t += 50) plan(); check('a body that comes after 3 s: his picture is found', /no body/.test(early) && now === null && m.g.shotPlans === n, { early, now, plans: n });
  const k = world([]); k.w.speaker.loaded = false; k.w.way = null; for (t = 0; t < 60000; t += 50) sceneShot(k.g, k.w); performance.now = was; check('a body that never comes: asked a few times only', k.g.shotPlans === 8, k.g.shotPlans); }
{ const m = world([], { hero: V(0, 1.6, 3) }); m.S.y = 4.2; m.g.face = (x) => (x === 'hero' ? V(0, 1.6, 3) : m.S.clone()); const p = sceneShot(m.g, m.w).pos; check('he sits high up: the camera is at his height', m.w.fault === null && p.y > 3.8, { up: +p.y.toFixed(1), fault: m.w.fault }); }
// he turns round to the other after the picture was chosen: it is chosen anew, and from before him
{ const was = performance.now; let t = 0; performance.now = () => t; const m = world([]); sceneShot(m.g, m.w); const b = m.w.speaker.yaw || 0; m.w.speaker.yaw = b + Math.PI; for (t = 50; t < 1600; t += 50) sceneShot(m.g, m.w); performance.now = was; const q = look(m); check('he turns round since: the camera comes before him again', m.w.fault === null && fine(q), `${show(q)} ${m.w.fault}`); }
// another steps before him after the picture was chosen (Kunti stood before Karna, who sat): the camera takes another side
{ const was = performance.now; let t = 0; performance.now = () => t; const m = world([]); const p = sceneShot(m.g, m.w).pos.clone(), n = { id: 'late', npcId: 'late', loaded: true, pos: V(0, 0, 0), yaw: 0, obj: new THREE.Group() }, at = m.S.clone().lerp(p, 0.4), of = m.g.face; m.g.face = (x) => (x === n ? at.clone() : of(x)); m.g.npcs.set('late', n);
  for (t = 50; t < 3000; t += 50) sceneShot(m.g, m.w); performance.now = was; const q = sceneShot(m.g, m.w).pos; check('another steps before him: the camera takes another side', m.w.fault === null && q.distanceTo(p) > 0.5, `${q.distanceTo(p).toFixed(2)} ${m.w.fault}`); }
// who lies on his back and speaks: low beside his head (one saw his cloth and a hand); others stand round his feet
{ const wrong = []; for (let i = 0; i < 16; i++) for (const line of [null, { conversation: 'c', index: 1 }]) { const yaw = i * Math.PI / 8, m = world([], { hero: V(Math.sin(yaw) * 1.4, 1.6, Math.cos(yaw) * 1.4) }), who = m.w.speaker; m.S.y = 0.25; who.yaw = yaw; who.rig = { root: { rotation: { x: -Math.PI / 2 } } }; m.w.e = line; m.g.def.dialogue = [{ id: 'c', lines: [{ speaker: 'npc_x' }, { speaker: 'npc_x' }] }];
    const q = look(m), along = ((q.c.x - m.S.x) * Math.sin(yaw) + (q.c.z - m.S.z) * Math.cos(yaw)) / Math.hypot(q.c.x - m.S.x, q.c.z - m.S.z); if (m.w.fault || !fine(q) || along > 0.4 || q.c.y > 1.3) wrong.push([i, show(q), m.w.fault, +along.toFixed(2)]); } check('one who lies on his back and speaks: from beside his head, low, not along his legs', !wrong.length, wrong.length ? wrong.slice(0, 3) : undefined); }
// a mission begins with a sweep of the camera from above: not onto one who stands under a roof (it fell through the thatch)
{
  const at = (walls, room = false) => { const m = world(walls); m.g.f0ToKm = (v) => ({ x: v.x / 1000, y: -v.z / 1000 }); m.g.heroF0 = () => V(500, 0, 0); m.g.sceneOf = (p) => V(p.x - 500, p.y, p.z); m.g.places = { under: () => room }; return openSky(m.g); };
  check('the opening from above: in the open, yes, also beside a wall', at([]) && at([turn(0.6, 1)]));
  check('the opening from above: in a room of ours, no; under a ceiling 5 m high, no', !at([], true) && !at([box(0, 5, 0, 20, 0.2, 20)]));
}
// two on one spot: the one who stands steps before the one who sits, not into the river; a guard's spear before the face
{ const at = (deep, river = false) => { const m = world([]), one = (id, h) => ({ id, npcId: id, loaded: true, pos: V(0, 2, 0), yaw: 0, obj: new THREE.Group(), h }), sits = one('sits', 1), up = one('up', 1.6);
    Object.assign(m.g, { onGround: (p) => V(p.x, river && p.z > 0 ? 0 : 2, p.z), free: (p) => p.clone(), sceneOf: (p) => p.clone(), face: (n) => n.pos.clone().add(V(0, n.h, 0)), placeNpc: (n, p) => n.pos.copy(p) }); if (river) for (const n of [sits, up]) n.pos.y = 0.5; if (deep) up.pos.x = 1; stepApartTwo(m.g, up, sits); return { sits, up, d: Math.hypot(up.pos.x - sits.pos.x, up.pos.z - sits.pos.z) }; };
  const a = at(false), far = at(true); check('two on one spot: she who stands steps away, he who sits stays', a.d > 1.3 && a.sits.pos.x === 0 && a.sits.pos.z === 0 && a.up.pos.z > 0, a.d); check('two a metre apart: nobody moves', far.d === 1, far.d); }
{ const m = world([]), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.4), new THREE.MeshBasicMaterial()), n = { id: 'guard', npcId: 'guard', loaded: true, pos: V(0.6, 0, 1.2), yaw: 0, obj: new THREE.Group() }, of = m.g.face; n.obj.add(pole); pole.position.set(0, 1.2, 1); n.obj.updateMatrixWorld(true); m.g.face = (x) => (x === n ? V(0.6, 1.55, 1.2) : of(x));
  const c = new THREE.PerspectiveCamera(55, 800 / 360, 0.1, 500); c.position.set(0, 1.55, 3); c.lookAt(0, 1.55, 0); c.updateMatrixWorld(true); m.g.heroF0 = () => V(9, 0, 9); const h = m.g.face; m.g.face = (x) => (x === 'hero' ? V(9, 1.6, 9) : h(x));
  const free = shotFault(m.g, c, m.w.speaker, 'hero'); m.g.npcs.set('guard', n); check('the spear of a guard beside them stands before his face: seen', free === null && /guard carries/.test(shotFault(m.g, c, m.w.speaker, 'hero') || ''), [free, shotFault(m.g, c, m.w.speaker, 'hero')]); }
{ const m = world([]), beast = { id: 'horse', npcId: 'horse', loaded: true, animalObj: {}, pos: V(0.2, 0, 1), yaw: 0, obj: new THREE.Group() }, other = { id: 'other', npcId: 'other', loaded: true, pos: V(1, 0, 1), yaw: 0, obj: new THREE.Group() }; m.g.npcs.set('horse', beast); m.g.npcs.set('other', other); m.g.sceneOf = (p) => p.clone();
  m.w.speaker.loaded = false; const till = pictured(m.g, m.w); m.w.speaker.loaded = true; check('his body is not there yet: the picture shows the man beside him, not the horse; then him', till.told === other && pictured(m.g, m.w) === m.w, till.told && till.told.id); }
// the way of that sweep, from 13 m off down to the camera behind him: a wall there, then from the other side; walls on both, none
{ const cam = V(0, 2, 4), way = (walls) => { const m = world(walls); m.g.f0ToKm = (v) => v; m.g.heroF0 = () => V(500, 0, 0); m.g.sceneOf = (p) => V(p.x - 500, p.y, p.z); m.g.places = null; m.g.world.heightAt = () => null; return sweepSide(m.g, cam, 0); };
  const at = (side) => { const p = sweepFrom(cam, V(0, 1.5, 0), 0, side, null, V(0, 0, 0)); return box(p.x / 2, 5, p.z / 2, 3, 6, 3); }; const a = [way([]), way([at(1)]), way([at(-1)]), way([at(1), at(-1)])]; check('the sweep: its own side, the other when a house stands there, none between two', a.join() === '1,-1,1,0', a.join()); }
// the houses and awnings of the big land's places: a look down through a roof, up under one, over one, past one
{ const T = (b) => { const t = { world: { origin: { x: 0, y: 0 } }, places: new Map([[1, { s: { x: 0, y: 0, h: 0 }, lay: { R: 50, solids: [{ x: 0, y: 0, hw: 2, hd: 2, rot: 0.3, ...b }] } }]]) }; return (a, b, cloth = true) => { const d = b.clone().sub(a), l = d.length(); return LandTowns.prototype.rayDist.call(t, a, d.normalize(), l, cloth) < Infinity; }; };
  const house = T({ h: 3 }), stall = T({ h: 2.6, see: true, roof: 2.2 });
  const h = [house(V(0, 9, 4), V(0, 1, 0)), house(V(0, 9, 0.1), V(0, 1, 0)), house(V(0, 9, 4), V(0, 5, -4)), house(V(0, 9, 4), V(0, 1, 3)), house(V(-6, 1, 0), V(6, 1, 0))].map(Number).join('');
  const s = [stall(V(0, 9, 4), V(0, 1, 0)), stall(V(0, 1, 0), V(0, 9, 0)), stall(V(-6, 1, 0), V(6, 1, 0)), stall(V(0, 9, 4), V(0, 1, 0), false)].map(Number).join('');
  check('a look goes through no roof: from above into a house, over it, past it, through it', h === '11001', h); check('nor through an awning, down or up; between its posts it does, and the follow camera does', s === '1100', s); }
console.log(bad ? `FAILED ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
