// The camera of a scene and the cows, bullocks and horses of the streets (src/game/scene_shot.js): it does not look through
// one if another side is free; do they stand on every side, it takes the picture it would take without them (never none,
// never one behind a wall); a beast that walks in later does not move the picture.
// And where a person of the story was set down no beast stands within 3 m (src/game/talk_room.js): it goes while
// the player is far or as a scene begins, never before his eyes.
//   node preview/test_scene_beasts.mjs        (no browser)
import * as THREE from 'three';
import { TalkRoom } from './src/game/talk_room.js';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
import { beastsDrawn, smallBeast } from './src/render/beasts_drawn.js';
import { sceneShot, shotCamera, shotFault, carBack, cartReady, hiddenOf } from './src/game/scene_shot.js';

let bad = 0; const check = (what, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${x !== undefined ? ' ' + JSON.stringify(x) : ''}`); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// two people 1.8 m apart, the hero listens; wall: from this side (sign of x) nothing is seen; roof: nothing from above it
function world(beasts, wall = 0, roof = 99) {
  const camera = new THREE.PerspectiveCamera(55, 800 / 360, 0.1, 500), who = { npcId: 'npc_x', loaded: true, pos: V(0, 0, 0), yaw: 0, obj: new THREE.Object3D() };
  const live = new Map(beasts.map(([x, z, yaw, id = 'cow'], i) => { const o = new THREE.Object3D(); o.position.set(x, 0, z); o.rotation.y = yaw; return ['b' + i, { id, o }]; }));
  const g = { npcs: new Map([['n', who]]), props: new Map(), c: { hero: { obj: new THREE.Object3D() } }, sys: {}, state: { yaw: Math.PI }, camera, def: { dialogue: [] }, heroF0: () => V(0, 0, 1.8), world: { heightAt: () => 0, animals: { live } },
    face: (x) => (x === 'hero' ? V(0, 1.6, 1.8) : V(0, 1.55, 0)), lineOfSight: (a, b) => a.y < roof && b.y < roof && (!wall || (Math.sign(a.x) !== wall && Math.sign(b.x) !== wall)) };
  const w = { speaker: who, listener: 'hero', e: null }; g.shot = () => sceneShot(g, w); return { g, w, who, live };
}
const at = (m) => { const s = sceneShot(m.g, m.w); return s.pos.toArray().map((v) => +v.toFixed(3)); }, same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
const ring = (n, r) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.sin(a) * r, Math.cos(a) * r, a + Math.PI / 2]; });

const none = world([]), p0 = at(none); check('no beast: a picture without a fault', none.w.fault === null, p0);
// (the cow stands across the line of that very picture)
const d = V(p0[0], 0, p0[2]), across = [d.x * 0.45, d.z * 0.45, Math.atan2(d.x, d.z) + Math.PI / 2];
{ const m = world([across]), old = shotFault(m.g, (() => { const c = m.g.camera.clone(); c.position.set(...p0); c.lookAt(0, 1.47, 0); c.updateMatrixWorld(true); return c; })(), m.who, 'hero'); check('that picture would show the cow', /cow covers/.test(old || ''), old);
  const p = at(m); check('one cow before the face: another side, the face is free', m.w.fault === null && !same(p, p0) && !shotFault(m.g, shotCamera(m.g), m.who, 'hero'), p); }
// (over the backs of cows the higher picture still sees the face; horses need the highest one, and under a low roof they close every side)
for (const id of ['cow', 'bullock', 'horse']) { const m = world(ring(16, 0.62).map((b) => [...b, id])), p = at(m); check(`a ${id} on every side: from higher up, over their backs`, p[1] > p0[1] + 0.3 && m.w.fault === null && !shotFault(m.g, shotCamera(m.g), m.who, 'hero'), p); }
const horses = ring(16, 0.62).map((b) => [...b, 'horse']);
{ const m = world(horses, 0, 2.2), p = at(m); check('a horse on every side under a low roof: no side is free', /horse covers/.test(shotFault(m.g, shotCamera(m.g), m.who, 'hero') || '')); check('a horse on every side: the picture it would take without them', same(p, p0) && m.w.fault === null, p); }
for (const wall of [1, -1]) { const q = world([], wall), pq = at(q), m = world(horses, wall, 2.2), p = at(m); check(`a wall on side ${wall} and a horse on every side: as without horses, and not on the wall's side`, same(p, pq) && Math.sign(p[0]) !== wall && m.w.fault === null, p); }
{ const m = world([]), a = at(m); const o = new THREE.Object3D(); o.position.set(across[0], 0, across[1]); o.rotation.y = across[2]; m.live.set('late', { id: 'cow', o }); const t = performance.now(); while (performance.now() - t < 900); check('a cow that walks in later: the picture stands still', same(at(m), a) && m.g.shotPlans === 1, m.g.shotPlans); }
// the beasts of the mission: the third of a chariot's four horses, the pair before another man's chariot, an elephant
const inMission = (n) => { const m = world([]); n = { pos: V(across[0], 0, across[1]), yaw: across[2], obj: new THREE.Object3D(), ...n }; m.g.npcs.set('beast', n); return m; };
const four = { animalObj: {}, animalId: 'horse', animal: { m: [-2.4, -1.2, 0, 1.2].map((x) => ({ at: V(x + 4, 0, 0) })) } }; four.animal.m[2].at.x = 0;
const pair = { mountObj: {}, role: { mount: 'chariot' }, pos: V(across[0] - 2.45 * Math.sin(across[2]), 0, across[1] - 2.45 * Math.cos(across[2])) };
for (const [name, n] of [['one horse of a team of four', four], ['the horses before a chariot', pair], ['an elephant', { animalObj: {}, animalId: 'elephant' }]]) {
  const was = world([]); at(was); was.g.npcs.set('beast', inMission(n).g.npcs.get('beast')); const m = inMission(n), p = at(m);
  check(`${name} of the mission before the face: seen, another side is taken`, /beast of/.test(shotFault(was.g, shotCamera(was.g), was.who, 'hero') || '') && m.w.fault === null && !same(p, p0), [shotFault(was.g, shotCamera(was.g), was.who, 'hero'), m.w.fault]); }
// the hero's own team, his own horse (Karna spoke from behind the horses of the car the player had come on)
// (their necks: 3.6 m before the axle, higher than their backs; Karna spoke behind one after the Kalinga day)
{ const mount = { driving: true, chariot: { pos: V(across[0] - 3.6 * Math.sin(across[2]), 0, across[1] - 3.6 * Math.cos(across[2])), yaw: across[2] } }, was = world([]); at(was); was.g.c.heroControls = { mount }; const m = world([]); m.g.c.heroControls = { mount }; const p = at(m), f = shotFault(was.g, shotCamera(was.g), was.who, 'hero');
  check('the neck of a horse of his own car before the face: seen, another side is taken', /beast of the hero/.test(f || '') && m.w.fault === null && !same(p, p0), [f, m.w.fault]); }
// he drove up until the horses' noses touched the speaker: the car steps back with him on it, not through a wall behind it; one who stands away from the noses moves nothing
{ const go = (x, z, wallAt = -99, driving = true) => { const m = world([]), car = { pos: V(x, 0, z), yaw: 0, speed: 1 }, g = m.g; g.state = { pos: car.pos.clone() }; Object.assign(g, { sceneOf: (p) => p.clone(), onGround: (p) => p, free: (p) => (p.z < wallAt ? V(p.x, 0, wallAt) : p.clone()) }); g.c.heroControls = { mount: { driving, chariot: car } };
    g.cine = {}; const d = carBack(g, m.who); if (!!d !== (g.cine.stay === m.who)) return ['he walks after the car']; return [+d.toFixed(2), +(-car.pos.z).toFixed(2), +(-g.state.pos.z).toFixed(2)]; };
  const near = go(0, -3.8), wall = go(0, -3.8, -5.2), shut = go(0, -3.8, -3.8), far = go(0, -6), beside = go(2, -3), foot = go(0, -3.8, -99, false);
  check('horses in the face of the speaker: the car steps back with the hero, only as far as there is room', near[0] === 1.2 && near[1] === 5 && near[2] === 5 && wall[0] > 0.3 && wall[1] + 0.9 <= 5.2 && shut[0] === 0 && far[0] === 0 && beside[0] === 0 && foot[1] === 5 && foot[2] === 3.8, { near, wall, shut, far, beside, foot }); }
for (const [name, mount] of [['the horses of his own car', { driving: true, chariot: { pos: pair.pos, yaw: across[2] } }], ['his own horse beside him', { riding: false, horse: { pos: V(across[0], 0, across[1]), yaw: across[2] } }]]) {
  const was = world([]); at(was); was.g.c.heroControls = { mount }; const m = world([]); m.g.c.heroControls = { mount }; const p = at(m), f = shotFault(was.g, shotCamera(was.g), was.who, 'hero');
  check(`${name} before the face: seen, another side is taken`, /beast of the hero/.test(f || '') && m.w.fault === null && !same(p, p0), [f, m.w.fault]); }
// a line that shows a beast (its "view": the white horse, of which Vyasa speaks): not from behind the men and the riders who
// stand between, nor past a head that fills the picture; a wall is looked up where the scene is, not where the land's zero is
{ const { build } = await import('esbuild'), fs = await import('node:fs'), out = new URL('./zz_big.mjs', import.meta.url).pathname; await build({ entryPoints: [new URL('./src/game/big_scenes.js', import.meta.url).pathname], outfile: out, bundle: true, format: 'esm', platform: 'node', external: ['three'], loader: { '.json': 'json' }, logLevel: 'error' });
  const { viewShot, lit } = await import(out); fs.rmSync(out); const { viewFault } = await import('./src/game/scene_shot.js');
  const man = (id, x, z) => ({ npcId: id, loaded: true, pos: V(x, 0, z), yaw: Math.PI, obj: new THREE.Object3D() }), off = V(1000, 0, -500);
  // one on his car in the light of the morning: never against the sun; from before him, or from his side; at night and at high noon as ever
  { const L = [0.8, -0.8, 1.15, -1.15, 0.45, -0.45, 1.5, -1.5, 0.1], bad = []; for (let i = 0; i < 24; i++) { const f = i * Math.PI / 12, a = lit(L, f, V(0.8, 0.5, 0.3))[0], k = (0.8 * Math.sin(f + a) + 0.3 * Math.cos(f + a)) / Math.hypot(0.8, 0.3); if (k < -0.45 || Math.abs(a) > 1.6) bad.push([i, a, +k.toFixed(2)]); }
    check('one on his car: not against the low sun', !bad.length && lit(L, 1, V(0.8, 0.5, 0.3)).length === 11, bad); check('by night and at high noon the side is chosen as before', lit(L, 1, V(0.8, -0.3, 0.3)) === L && lit(L, 1, V(0.1, 0.99, 0)) === L && lit(L, 1, null) === L); }
  const make = (people, wall) => { const white = { npcId: 'npc_horse_ashvamedha', localId: 'horse', loaded: true, animalObj: {}, animalId: 'horse', pos: V(0, 0, 0), yaw: 0, obj: new THREE.Object3D() }; const m = world([]), g = m.g; g.npcs = new Map([['w', white], ...people.map((n, i) => ['p' + i, n])]);
    Object.assign(g, { sceneOf: (v) => v.clone().add(off), heroF0: () => V(0, 0, 7), npcByMission: (id) => (id === 'horse' ? white : null), ground: () => 0, def: { dialogue: [{ id: 'c', lines: [{ speaker: 'npc_vyasa', view: 'horse' }] }] }, face: (x) => (x === 'hero' ? V(0, 1.6, 7) : x.pos.clone().add(V(0, x.mountObj ? 2.4 : 1.6, 0))).add(off), lineOfSight: (a, b) => a.x > 500 && b.x > 500 && !(wall && a.z - off.z > 1) });
    const w = { e: { conversation: 'c', index: 0 } }, s = viewShot(g, w); return { g, white, p: s.pos, fault: viewFault(g, s.pos, white, true) }; };
  const free = make([]); check('the white horse alone: from the player\'s side', !free.fault && free.p.z - off.z > 3, free.p.clone().sub(off).toArray().map((v) => +v.toFixed(2)));
  const rider = { ...man('npc_s_cavalry', 1.4, 3.4), mountObj: {}, role: { mount: 'horse' } }, men = [man('npc_arjuna', 0.1, 1.6), rider, { ...rider, pos: V(-1.5, 0, 3.4) }, man('npc_vyasa', 0.9, 1.2)];
  const was = make([]).p, m = make(men); check('men and riders before it: that picture would be covered, another side is free', !!viewFault(m.g, was, m.white) && !m.fault, [viewFault(m.g, was, m.white), m.fault, m.p.clone().sub(off).toArray().map((v) => +v.toFixed(2))]);
  const h = make([], true); check('a wall on the player\'s side: from another', h.p.z - off.z <= 1.01, h.p.clone().sub(off).toArray().map((v) => +v.toFixed(2)));
  const all = make(Array.from({ length: 40 }, (_, i) => man('npc_x' + i, Math.sin(i * Math.PI / 20) * 2, Math.cos(i * Math.PI / 20) * 2))); check('people all round it: from higher up, or as before; never none', all.p && Number.isFinite(all.p.x), all.p.clone().sub(off).toArray().map((v) => +v.toFixed(2))); }
// the lens never stands in a beast, nor does one or a cart fill the picture before him who speaks (Arjuna answered the old king from
// inside his elephant's head; the beam of a cart lay across the picture before Ekalavya)
{ const L = V(p0[0], 0, p0[2]); let wrong = [], old = 0;
  for (const kind of ['elephant_war', 'elephant', 'horse', 'bullock']) for (const rider of [false, true]) for (let i = 0; i < 12; i++) for (const ahead of kind[0] === 'e' ? [1.5, 0, -1] : [0.6, 0]) {
    const yaw = i * Math.PI / 6, big = rider ? { mountObj: {}, role: { mount: kind.split('_')[0] } } : { animalObj: {}, animalId: kind }, n = { npcId: 'npc_k', yaw, pos: V(L.x - Math.sin(yaw) * ahead, 0, L.z - Math.cos(yaw) * ahead), obj: new THREE.Object3D(), loaded: false, ...big };
    const was = world([]); at(was); was.g.npcs.set('k', n); if (/stands in the beast/.test(shotFault(was.g, shotCamera(was.g), was.who, 'hero') || '')) old++; const m = world([]); m.g.npcs.set('k', n); at(m); const f = shotFault(m.g, shotCamera(m.g), m.who, 'hero'); if (/stands in/.test(f || '')) wrong.push([kind, rider, i, ahead, f]); }
  check('a beast stands where the lens would be: the lens is never in it', !wrong.length && old > 200, [old, wrong.slice(0, 3)]);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(3, 0.12, 0.12)); beam.position.set(L.x * 0.55, 1.2, L.z * 0.55); beam.rotation.y = Math.atan2(L.x, L.z); beam.updateMatrixWorld(true);
  const was = world([]); at(was); was.g.props.set('c', { model: 'ox_cart_heavy', obj: beam }); const f = shotFault(was.g, shotCamera(was.g), was.who, 'hero', true), m = world([]); m.g.props.set('c', { model: 'ox_cart_heavy', obj: beam }); at(m);
  check('the beam of a cart across the picture: seen, another side is taken', /a cart stands before/.test(f || '') && m.w.fault === null && !shotFault(m.g, shotCamera(m.g), m.who, 'hero', true), [f, shotFault(m.g, shotCamera(m.g), m.who, 'hero', true)]); }
// a string of horses that is a thing of the mission (Sumukha spoke behind a horse's neck in the royal stables), beside the line to him
{ const L = d.clone().normalize(), o = new THREE.Object3D(); o.position.set(p0[0] - L.x * 1.05 + L.z * 0.75, 0, p0[2] - L.z * 1.05 - L.x * 0.75); o.rotation.y = across[2]; const herd = () => ({ model: 'horse_string_x6', obj: new THREE.Object3D(), look: { userData: { herd: [{ o, kind: 'horse' }] } } });
  const was = world([]); at(was); was.g.props.set('s', herd()); const f = shotFault(was.g, shotCamera(was.g), was.who, 'hero', true), m = world([]); m.g.props.set('s', herd()); at(m); const f2 = shotFault(m.g, shotCamera(m.g), m.who, 'hero', true);
  check('a string of horses before the lens: seen, another side is taken', /string/.test(f || '') && !f2 && m.w.fault === null, [f, f2]); }
// (and the two bullocks in the yoke of a cart of the mission, which are drawn by teams.js and no beast of their own)
{ const L = d.clone().normalize(), yoked = (m) => { const q = { id: 'c', model: 'ox_cart', obj: new THREE.Object3D() }; m.g.sys.teams = { list: new Map([[q, { units: [{ room: true, at: V(d.x * 0.45 + L.z * 0.56, 0, d.z * 0.45 - L.x * 0.56), yaw: across[2], ox: [-0.56, 0.56].map((x) => new THREE.Matrix4().makeTranslation(x, 0, 0)) }] }]]) }; return m; };
  const was = world([]); at(was); yoked(was); const f = shotFault(was.g, shotCamera(was.g), was.who, 'hero', true), m = yoked(world([])); at(m); const f2 = shotFault(m.g, shotCamera(m.g), m.who, 'hero', true); check('the bullocks of a cart before the speaker: seen, and another picture is taken', /cart|bullock/.test(f || '') && !f2, [f, f2]); }
// (a healer with his arm across the face of the one he binds; and people all round him: the place from which the most of him is seen)
{ const m = world([]); at(m); const bone = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); o.updateMatrixWorld(true); return o; }, c = V(0, 1.55, -2.2), f = m.g.face(m.who), man = (x, z, arm) => ({ npcId: 'npc_h', loaded: true, pos: V(x, 0, z), yaw: 0, obj: new THREE.Object3D(), rig: { root: new THREE.Object3D(), bones: arm ? { 'DEF-forearm.L': bone(-0.28, 1.56, -0.35), 'DEF-hand.L': bone(0.02, 1.56, -0.35) } : {} } });
  const face0 = m.g.face; m.g.face = (x) => (x.npcId === 'npc_h' ? V(x.pos.x, 1.6, x.pos.z) : face0(x)); const h = (n) => { m.g.npcs.set('h', n); return hiddenOf(m.g, c, f, m.who); }, beside = h(man(-0.6, -0.35)), arm = h(man(-0.6, -0.35, true)), before = h(man(0, -0.9));
  check('one beside him hides nothing, his arm hides the face, one before him face and breast', beside.join() === '0,0' && arm[0] >= 3 && before[0] >= 8 && before[1] >= 8, [beside, arm, before]);
  const w = world([]), f0 = w.g.face; w.g.face = (x) => (/^npc_h/.test(x.npcId || '') ? V(x.pos.x, 1.6, x.pos.z) : f0(x)); for (let i = 0; i < 9; i++) if (i !== 3) w.g.npcs.set('h' + i, { ...man(Math.sin(i * 0.698) * 0.8, Math.cos(i * 0.698) * 0.8), npcId: 'npc_h' + i }); at(w); const seen = hiddenOf(w.g, shotCamera(w.g).position, f0(w.who), w.who); check('people all round him: his face is seen all the same', seen[0] <= 3, seen); }
// how long a picture may take: a yard with 30 things, three carts and a car with its pair on every side of him, no free place.  No ray goes
// through a horse's skin (each moves all its triangles first: 35 s for one line beside a car), and the choice stays under 50 ms
{ const { computeBoundsTree, acceleratedRaycast } = await import('three-mesh-bvh'); THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree; THREE.Mesh.prototype.raycast = acceleratedRaycast;
  let skins = 0; const skin = () => { const o = new THREE.SkinnedMesh(new THREE.SphereGeometry(0.6, 80, 60), new THREE.MeshBasicMaterial()); o.raycast = () => { skins++; }; return o; };
  const yard = () => { const m = world([]); for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 1.2 + (i % 5) * 0.8, o = new THREE.Group(), look = new THREE.Group(); look.position.set(Math.sin(a) * r, 0.4, Math.cos(a) * r); look.add(new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 24, 90))); o.add(look); let model = 'jar';
      if (i < 4) { model = i < 3 ? 'ox_cart' : 'chariot_two_horse'; const h = skin(); h.position.set(0, 0, 2); look.add(h); look.userData.car = { horses: [{ o: h }] }; look.scale.setScalar(1.6); } o.updateMatrixWorld(true); m.g.props.set('p' + i, { id: 'p' + i, model, car: i < 4, obj: o, look }); cartReady(m.g.props.get('p' + i)); } return m; };
  at(yard()); const T = []; for (let k = 0; k < 9; k++) { const m = yard(), t = performance.now(); at(m); T.push(performance.now() - t); } T.sort((a, b) => a - b);
  check('a yard full of things and cars: no ray through a skin, the picture is chosen in less than 50 ms', skins === 0 && T[4] < 50, [skins, T.map((x) => +x.toFixed(1))]); }
{ const m = world([[...across, 'goat']]); check('a goat hides nobody', same(at(m), p0)); }
// the street's beasts round a person of the story who stands at (0, 0), the player `away` metres from him
const street = (away, cine) => { const hero = V(0, 0, away), live = new Map([[2, 0], [2.9, 0], [5, 0]].map(([x, z], i) => { const o = new THREE.Object3D(); o.position.set(x + 100, 0, z); return ['c' + i, { id: 'cow', o }]; }));
  const g = { cine, npcs: new Map([['n', { id: 'n', home: V(0, 0, 0) }]]), heroF0: () => hero, sceneOf: (v) => v.clone().add(V(100, 0, 0)), world: { nearAt: V(), animals: { live } } }, P = new TalkRoom(g); return { g, P, hero, gone: () => { P.tick(g.world.animals); return [...live.values()].map((a) => (P.has(a.o.position.x, a.o.position.z) ? 1 : 0)).join(''); } }; };
{ const s = street(100); check('the player far: the beasts within 3 m of him go, the one 5 m off stays', s.gone() === '110' && s.g.world.nearAt === null, s.gone()); s.hero.set(0, 0, 5); check('they stay away when he comes near', s.gone() === '110'); s.g.npcs.clear(); check('the person gone home: they may stand there again', s.gone() === '000'); }
{ const s = street(5); check('the player near, no scene: nothing goes before his eyes', s.gone() === '000' && s.g.world.nearAt !== null); s.hero.set(0, 0, 80); check('nor from 80 m, where beasts are drawn', s.gone() === '000'); s.hero.set(0, 0, 5); s.g.cine = {}; check('a scene begins there: they go', s.gone() === '110' && s.g.world.nearAt === null); }
// the streets draw only the nearest few: one that is drawn and seen is not taken away for a nearer one
{ const N = (key, id, m) => ({ key, t: { id }, d2: m * m }), near = [N('a', 'goat', 10), N('b', 'dog', 14), N('c', 'cow', 20), N('d', 'cow', 38), N('e', 'chicken', 54)], ids = (m) => [...m.keys()].join('');
  const live = new Set(['b', 'c', 'd', 'e']), all = () => true, none = () => false;
  check('a cow 38 m off in the picture stays though a nearer goat comes; the hen of 54 m, too small to be seen, goes', ids(beastsDrawn(near, live, 3, all)) === 'abcd' && smallBeast('chicken', 54) && !smallBeast('chicken', 40), ids(beastsDrawn(near, live, 3, all)));
  check('outside the picture they go: the nearest three', ids(beastsDrawn(near, live, 3, none)) === 'abc');
  const many = [N('n', 'cow', 5), N('o', 'cow', 6), N('p', 'cow', 7), ...['q', 'r', 's'].map((k, i) => N(k, 'cow', 20 + i))], old = new Set(['q', 'r', 's']), got = ids(beastsDrawn(many, old, 3, all));
  check('never many more than the few: the farthest new ones wait', got === 'nqrs', got); }

// (acting_animals.js takes a worker's text with it: it is built first, as in test_scene_men.mjs)
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'beasts_')); await build({ entryPoints: [path.join(path.dirname(fileURLToPath(import.meta.url)), 'src/game/acting_animals.js')], outfile: path.join(dir, 'o.mjs'), bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], loader: { '.txt': 'text', '.wasm': 'binary' }, logLevel: 'error' });
const { Herd } = await import(pathToFileURL(path.join(dir, 'o.mjs'))); fs.rmSync(dir, { recursive: true, force: true });
// a beast the mission brings back as fallen lies on its side (the old king's elephant stood on beside his body), a living one stands
{ const tip = (model) => { const n = { model, pos: V(0, 0, 0), yaw: 0 }, g = { onGround: (v) => v, heroF0: () => V(0, 0, 9), camera: new THREE.PerspectiveCamera() }, H = new Herd(g, n, new THREE.Group(), { id: 'elephant_war', count: 1 }), act = { timeScale: 1, reset() { return this; }, play() { return this; }, getEffectiveWeight: () => 1, setEffectiveWeight() {} };
    H.m = [{ o: new THREE.Object3D(), i: 0, mixer: { update() {} }, acts: { idle: act }, src: { id: 'elephant_war', clips: {} }, lod: [[], []], at: V(0, 0, 0), y: 0, h: 3, w: 1.6, k: 1, turn: 0, rnd: 0.5, rest: 1, off: V(0, 0, 0), air: 0, tip: 0, acc: 0, wait: 0 }];
    for (let i = 0; i < 200; i++) H.update(0.05); return +H.m[0].o.rotation.z.toFixed(2); }, dead = tip('war_elephant_supratika_dead'), alive = tip('war_elephant_supratika');
  check('an elephant that comes back as dead lies on its side, a living one stands', dead > 1.4 && alive === 0, [dead, alive]); }

// a horseman of the mission a step from him who speaks sat there without a head (chapter 8, Kshema at the Abhira wells: his head is a metre
// above the others); he and his horse go some metres back as the line begins, and look at the one who speaks.  A king's elephant
// that stands over the other goes back too, the king the listener or not; who sits on a cart or a car stays
{ const run = (x, z, kind, listens) => { const m = world([]), g = m.g, up = kind === 'horse' ? 2.55 : 4.1, n = { id: 'r', npcId: 'npc_s_cavalry', loaded: true, pos: V(x, 0, z), yaw: 0, obj: new THREE.Object3D(), mountObj: {}, [kind]: {}, role: { mount: kind } }, at0 = n.pos.clone();
    g.npcs.set('r', n); const face = g.face; Object.assign(g, { sceneOf: (p) => p.clone(), onGround: (p) => p, free: (p) => p.clone(), placeNpc: (q, to) => { q.pos.copy(to); }, face: (q) => (q === n ? n.pos.clone().add(V(0, up, 0)) : face(q)) }); if (listens) m.w.listener = n; sceneShot(g, m.w); const cam = shotCamera(g);
    const h = g.face(n), c = cam.position, p = h.clone().project(cam), low = h.clone().setY(1.6).project(cam); cam.updateMatrixWorld(true); const cut = Math.hypot(h.x - c.x, h.z - c.z) < 8 && low.z < 1 && Math.abs(low.x) < 1 && h.clone().setY(up + 0.2).project(cam).y > 0.82;
    return { cut, fault: m.w.fault, went: +n.pos.distanceTo(at0).toFixed(1), away: +n.pos.length().toFixed(1), looks: Math.abs(Math.atan2(Math.sin(n.yaw - Math.atan2(-n.pos.x, -n.pos.z)), Math.cos(n.yaw - Math.atan2(-n.pos.x, -n.pos.z)))) < 0.1 }; };
  // (one alone is got round; with four about him there is no side without one of them)
  const troop = (r, a0, n, hero) => { const m = world([]), g = m.g, z0 = hero ? 1.8 : 0; if (hero) Object.assign(m.w, { speaker: 'hero', listener: m.who }); const R = Array.from({ length: n }, (_, i) => { const a = a0 + i * Math.PI * 2 / n; return { id: 'r' + i, npcId: 'npc_s_cavalry', localId: 'r' + i, loaded: true, pos: V(Math.sin(a) * r, 0, z0 + Math.cos(a) * r), yaw: a, obj: new THREE.Object3D(), mountObj: {}, horse: {}, role: { mount: 'horse' } }; }), was = R.map((q) => q.pos.clone()); R.forEach((q) => g.npcs.set(q.id, q));
    const face = g.face; Object.assign(g, { sceneOf: (p) => p.clone(), onGround: (p) => p, free: (p) => p.clone(), placeNpc: (q, to) => { q.pos.copy(to); }, face: (q) => (q.horse ? q.pos.clone().add(V(0, 2.55, 0)) : face(q)) }); sceneShot(g, m.w); const cam = shotCamera(g), c = cam.position; cam.updateMatrixWorld(true);
    const cut = R.filter((q) => { const h = g.face(q), low = h.clone().setY(1.6).project(cam); return Math.hypot(h.x - c.x, h.z - c.z) < 8 && low.z < 1 && Math.abs(low.x) < 1 && h.clone().setY(2.75).project(cam).y > 0.82; }).length;
    const near = Math.min(...R.map((a, i) => Math.min(...R.map((b, k) => (k > i ? a.pos.distanceTo(b.pos) : 99))))); return { r, a0: +a0.toFixed(1), n, hero: !!hero, cut, fault: m.w.fault, moved: R.filter((q, i) => q.pos.distanceTo(was[i]) > 0.1).length, near: +near.toFixed(1), far: +Math.max(...R.map((q) => q.pos.length())).toFixed(1) }; };
  const T = [3, 4, 5].flatMap((n) => (n < 5 ? [1.6, 2, 2.4] : [2, 2.4]).flatMap((r) => [0, 0.3, 0.6, 0.9].flatMap((a) => [troop(r, a, n), ...(n < 5 && r > 1.8 ? [troop(r, a, n, true)] : [])]))), wrong = T.filter((q) => q.cut || q.fault); check('horsemen close about him who speaks have their heads', !wrong.length && T.some((q) => q.moved), { of: T.length, moved: T.filter((q) => q.moved).length, wrong: wrong.length, first: wrong.slice(0, 4), closest: Math.min(...T.map((q) => q.near)), farthest: Math.max(...T.map((q) => q.far)) });
  const E = [2.2, 3].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => run(Math.sin(i * Math.PI / 4) * r, Math.cos(i * Math.PI / 4) * r, 'elephant', true))); check('a king on his elephant who listens: it does not stand over him who speaks', E.every((q) => !/beast of/.test(q.fault || '')) && E.some((q) => q.went), E.filter((q) => /beast of/.test(q.fault || '')).slice(0, 3)); }
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
