// The camera of a scene never stands in a face (src/game/scene_shot.js cameraAt): walls close by on each side in turn, on
// several sides, a low roof, one who lies on the ground; it stays 1.2 m from the one it shows and sees him.
//   node preview/test_scene_near.mjs        (no browser)
import * as THREE from 'three';
import { camClear, openSky } from './src/game/camclear.js';
import { sceneShot, cameraAt } from './src/game/scene_shot.js';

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
// (a pit of a room, no side free: he is seen from above, over the walls)
{ const q = look(world([0, 1, 2, 3].map((i) => turn(i * Math.PI / 2, 0.6)), { lies: true, hero: V(4, 1.6, 0) })); check('walls on all four sides, he lies between: from above', fine(q) && q.c.y > 1, show(q)); }
{ const q = look(world([...[0, 1, 2, 3].map((i) => turn(i * Math.PI / 2, 0.6)), box(0, 1.1, 0, 3, 0.1, 3)], { lies: true, hero: V(4, 1.6, 0) })); check('shut in, a roof over him too: not in his face', q.near >= 1.19, show(q)); }
// the fault as it was: drawn in from his face to 0.3 m
{ const m = world([turn(0.6, 0.4)], { lies: true, hero: V(4, 1.6, 0) }), sh = sceneShot(m.g, m.w); m.w.way = { a: 0.6, r: 3.2, yaw: 0 }; m.w.fault = null; const s2 = { ...sh, pos: V(Math.sin(0.6) * 3.2, 0.9, Math.cos(0.6) * 3.2), over: m.S.clone() }, old = camClear(m.g, s2.over, s2.pos.clone()).distanceTo(m.S), now = cameraAt(m.g, s2, m.w).distanceTo(m.S); check('a wall 0.4 m from a dead man: the old way ended in his face, this one does not', old < 0.9 && now >= 1.19, { old: +old.toFixed(2), now: +now.toFixed(2) }); }
{ const m = world([]), sh = sceneShot(m.g, m.w); check('nothing near: the picture is the one chosen', cameraAt(m.g, sh, m.w).distanceTo(sh.pos) < 1e-6 && m.w.fault === null); }
{ const m = world([turn(0.6, 0.4)], { lies: true }), a = look(m).c.clone(); check('it stands still from frame to frame', look(m).c.distanceTo(a) < 1e-6); }
// a mission begins with a sweep of the camera from above: not onto one who stands under a roof (it fell through the thatch)
{
  const at = (walls, room = false) => { const m = world(walls); m.g.f0ToKm = (v) => ({ x: v.x / 1000, y: -v.z / 1000 }); m.g.heroF0 = () => V(0, 0, 0); m.g.places = { under: () => room }; return openSky(m.g); };
  check('the opening from above: in the open, yes, also beside a wall', at([]) && at([turn(0.6, 1)]));
  check('the opening from above: in a room of ours, no; under a ceiling 5 m high, no', !at([], true) && !at([box(0, 5, 0, 20, 0.2, 20)]));
}
console.log(bad ? `FAILED ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
