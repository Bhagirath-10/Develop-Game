// The look of a whole army (army.js): foot soldiers, chariots, horsemen, elephants and standards drawn as a few
// InstancedMeshes (one draw call each, no shadows), animated in the vertex shader so the phone does no per-figure work.
//
// Every figure is a handful of boxes (about 100 triangles a soldier).  Per vertex: its colour, aCloth (1: the side's
// colour of the instance, 0: its own colour) and aPart (0 body, 1 left leg, 2 right leg, 3 weapon arm / trunk, 4 flag).
// Per instance (army.js fills them): the instance matrix (its place in the formation, facing the enemy), aA = (phase,
// side 0 own / 1 foe, rank 0 front .. 1 back, seed) and aB = (fallen 0/1, drawn by the near men, in the water, -).  Shared uniforms (U): the time, the
// offset of each side's block (the whole army walks, charges and falls back by one vector a side), each side's mode
// (0 still, 1 walk, 2 run, 3 fight, 4 cheer, 5 flee) and turn (1: facing back), and up to 12 bubbles (x, y, z, r): no
// living figure is drawn inside one (the hero and the real fighters near him stand there; army.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const BUBBLES = 12;
export const MODE = { still: 0, walk: 1, run: 2, fight: 3, cheer: 4, flee: 5 };

// the shared uniforms of every army material
export function armyUniforms() {
  const bub = []; for (let i = 0; i < BUBBLES; i++) bub.push(new THREE.Vector4(0, -999, 0, 0));
  return {
    uTime: { value: 0 }, uOff0: { value: new THREE.Vector3() }, uOff1: { value: new THREE.Vector3() },
    uMode0: { value: 0 }, uMode1: { value: 0 }, uTurn0: { value: 0 }, uTurn1: { value: 0 },
    uHideAlive: { value: 0 }, uBub: { value: bub }, uEyeM: { value: 10 }, uFootM: { value: 0 }, uGrain: { value: 2.5 },
    uEyeP: { value: new THREE.Vector3() }, uSee0: { value: new THREE.Vector3() }, uSee1: { value: new THREE.Vector3() },
    uPart: { value: 0 }, uWay: { value: new THREE.Vector2(0, 1) },          // (1: the men part round every bubble, along the way uWay, and nobody vanishes: karna_day.js)
  };
}
// Who of the ranks is too near to the eye to be drawn, every frame after the camera stands (army.js eye()). In play: from where the
// camera is, with a grain at the edge while it moves; when it has stood for a second each one goes whole to one side. In a scene: once at
// the start of each shot, whole or not at all, and it holds until the picture is cut. p: the camera in the root's metres
export function eyeStep(U, S, p, scene, off0, off1, dt, look = null, near = 10) {
  if (S.p && !(dt > 0)) return;
  const gone = S.p ? S.p.distanceTo(p) : 1e9, cut = !S.scene || gone > 1.5 || S.a.distanceTo(off0) > 3 || S.b.distanceTo(off1) > 3 || !!(look && S.d && S.d.dot(look) < 0.96);      // (another shot; the lines set down elsewhere)
  U.uEyeM.value = scene ? 14 : near; U.uFootM.value = scene ? 9 : 0;      // (in a scene no plain small man of the ranks right before the camera either: the whole ones stand there, army.js pickNear)
  if (!scene || cut) { U.uEyeP.value.copy(p); U.uSee0.value.copy(off0); U.uSee1.value.copy(off1); }
  S.still = gone < 0.3 * dt ? (S.still || 0) + dt : 0;
  U.uGrain.value = scene ? 0 : Math.min(2.5, Math.max(0, U.uGrain.value + (S.still > 1 ? -5 : 5) * dt));
  const turn = scene ? cut : S.scene; if (look) S.d = (S.d || new THREE.Vector3()).copy(look); S.scene = scene; S.p = (S.p || new THREE.Vector3()).copy(p); S.a = (S.a || new THREE.Vector3()).copy(off0); S.b = (S.b || new THREE.Vector3()).copy(off1);
  return !!turn;          // (another picture: who is whole is chosen anew before it is drawn)
}

// a box with its part and colour; cloth: tinted by the instance colour (the side), 0..1 how much
function box(w, h, d, x, y, z, rgb, part = 0, cloth = 0, rx = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z); g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3), pa = new Float32Array(n), cl = new Float32Array(n);
  for (let i = 0; i < n; i++) { col[i * 3] = rgb[0]; col[i * 3 + 1] = rgb[1]; col[i * 3 + 2] = rgb[2]; pa[i] = part; cl[i] = cloth; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPart', new THREE.BufferAttribute(pa, 1)); g.setAttribute('aCloth', new THREE.BufferAttribute(cl, 1));
  return g.toNonIndexed();
}
function cyl(r, len, x, y, z, rgb, seg = 8) {
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1); g.rotateZ(Math.PI / 2); g.translate(x, y, z); g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3).map((_, i) => rgb[i % 3]);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('aCloth', new THREE.BufferAttribute(new Float32Array(n), 1));
  return g.toNonIndexed();
}
// (what he wears is what the real foot soldier wears who takes his place near by, army_men.js: a coat and a turban in the side's colour, his dhoti, the lance in the
// right hand.  SKIN and DHOTI only stand for the real body's own colours: dressAs puts those in when it is loaded)
const SKIN = [0.27, 0.12, 0.066], DHOTI = [0.5, 0.42, 0.28], COAT = [0.78, 0.78, 0.78], WOOD = [0.36, 0.25, 0.15], BRONZE = [0.62, 0.46, 0.22], HIDE = [0.48, 0.35, 0.2], WHITE = [1, 1, 1], HORSE = [0.15, 0.062, 0.032], GREY = [0.36, 0.34, 0.33];

// any shape with its part, colour and cloth share (non-indexed, no uv)
function prim(g, rgb, part = 0, cloth = 0) {
  g.deleteAttribute('uv'); const n = g.attributes.position.count;
  const col = new Float32Array(n * 3), pa = new Float32Array(n).fill(part), cl = new Float32Array(n).fill(cloth);
  for (let i = 0; i < n; i++) { col[i * 3] = rgb[0]; col[i * 3 + 1] = rgb[1]; col[i * 3 + 2] = rgb[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPart', new THREE.BufferAttribute(pa, 1)); g.setAttribute('aCloth', new THREE.BufferAttribute(cl, 1));
  return g.index ? g.toNonIndexed() : g;
}
export function dressAs(geo, look) {
  const C = geo.attributes.color, was = geo.userData.own || (geo.userData.own = new Float32Array(C.array)); if (!look) return;
  for (let i = 0; i < C.count; i++) for (const [k, to] of [[SKIN, look.skin], [DHOTI, look.dhoti]]) if (to && Math.abs(was[i * 3] - k[0]) + Math.abs(was[i * 3 + 1] - k[1]) + Math.abs(was[i * 3 + 2] - k[2]) < 1e-4) C.setXYZ(i, ...to);
  C.needsUpdate = true;
}
const tube = (rTop, rBot, h, seg, x, y, z) => new THREE.CylinderGeometry(rTop, rBot, h, seg, 1).translate(x, y, z);
// a foot soldier facing +z (about 180 triangles): round limbs tapering to the ankle, a wrapped dhoti and a quilted coat
// in the side's colour, a round hide shield like the hero's, a bronze cap, a long bamboo spear
export function soldierGeometry(light = false) {
  // (light, the phone: fewer sides, no ends on the limbs and the spear: about 140 triangles; the near ranks are the
  // real body, army_men.js, so this one is only ever seen from 25 m and more)
  if (light) return mergeGeometries([
    prim(new THREE.CylinderGeometry(0.075, 0.05, 0.82, 4, 1, true).translate(-0.1, 0.41, 0), DHOTI, 1), prim(new THREE.CylinderGeometry(0.075, 0.05, 0.82, 4, 1, true).translate(0.1, 0.41, 0), DHOTI, 2),
    prim(tube(0.17, 0.2, 0.34, 5, 0, 0.86, 0), DHOTI, 0, 0), prim(tube(0.19, 0.16, 0.5, 5, 0, 1.25, 0), COAT, 0, 1),
    prim(new THREE.IcosahedronGeometry(0.115, 0).translate(0, 1.63, 0.01), SKIN), prim(new THREE.ConeGeometry(0.13, 0.16, 5).translate(0, 1.76, 0), WHITE, 0, 1),
    prim(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 7).rotateX(Math.PI / 2).translate(0.24, 1.12, 0.26), HIDE, 5),
    prim(new THREE.CylinderGeometry(0.045, 0.04, 0.5, 3, 1, true).translate(-0.24, 1.2, 0.08), SKIN, 3), prim(new THREE.CylinderGeometry(0.018, 0.018, 2.3, 3, 1, true).translate(-0.27, 1.35, 0.22), WOOD, 3), prim(new THREE.ConeGeometry(0.035, 0.2, 3).translate(-0.27, 2.6, 0.22), BRONZE, 3),
  ]);
  return mergeGeometries([
    prim(tube(0.075, 0.05, 0.82, 5, -0.1, 0.41, 0), DHOTI, 1), prim(tube(0.075, 0.05, 0.82, 5, 0.1, 0.41, 0), DHOTI, 2),
    prim(tube(0.17, 0.2, 0.34, 6, 0, 0.86, 0), DHOTI, 0, 0), prim(tube(0.19, 0.16, 0.5, 6, 0, 1.25, 0), COAT, 0, 1),
    prim(new THREE.IcosahedronGeometry(0.115, 0).translate(0, 1.63, 0.01), SKIN), prim(new THREE.ConeGeometry(0.13, 0.16, 6).translate(0, 1.76, 0), WHITE, 0, 1),
    prim(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 8).rotateX(Math.PI / 2).translate(0.24, 1.12, 0.26), HIDE, 5),
    prim(tube(0.045, 0.04, 0.5, 4, -0.24, 1.2, 0.08), SKIN, 3), prim(tube(0.018, 0.018, 2.3, 3, -0.27, 1.35, 0.22), WOOD, 3), prim(new THREE.ConeGeometry(0.035, 0.2, 3).translate(-0.27, 2.6, 0.22), BRONZE, 3),
  ]);
}
// a horse facing +z (legs 1 front pair / 2 back pair), used by the chariot and the horseman: a rounded barrel, a neck that tapers
// to the jaw, a mane, tapering legs, a tail.  (Near the hero army_riders.js
// draws real ones; these are seen from some 28 m on, and nearer only until those are made: light, but no plain boxes, ch15.)
const MANE = [0.03, 0.022, 0.016];      // (HORSE and MANE: the mean of the real horse's pictures, so that he keeps his colour where army_riders.js takes over)
const limb = (rTop, rBot, h, seg, x, y, z, rx = 0) => new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, true).rotateX(rx).translate(x, y, z);
function horse(x, z) {
  const legs = []; for (const [dx, dz, part] of [[-0.13, 0.5, 1], [0.13, 0.5, 2], [-0.13, -0.5, 2], [0.13, -0.5, 1]]) legs.push(prim(limb(0.095, 0.045, 1.0, 3, x + dx, 0.5, z + dz), HORSE, part));
  return [prim(new THREE.SphereGeometry(0.27, 5, 2).scale(0.92, 1.05, 1).translate(x, 1.2, z + 0.42), HORSE), prim(new THREE.SphereGeometry(0.29, 5, 2).scale(0.95, 1.05, 1).translate(x, 1.22, z - 0.42), HORSE), prim(limb(0.265, 0.27, 0.86, 5, x, 1.2, z, Math.PI / 2), HORSE),
    prim(limb(0.11, 0.2, 0.72, 4, x, 1.62, z + 0.74, 0.62), HORSE), prim(new THREE.BoxGeometry(0.05, 0.66, 0.12).rotateX(0.62).translate(x, 1.72, z + 0.62), MANE), prim(new THREE.CylinderGeometry(0.115, 0.065, 0.5, 4, 1, true).rotateX(-0.95).translate(x, 1.8, z + 1.1), HORSE),
    prim(new THREE.ConeGeometry(0.035, 0.13, 3).translate(x - 0.06, 2.0, z + 0.93), HORSE), prim(new THREE.ConeGeometry(0.035, 0.13, 3).translate(x + 0.06, 2.0, z + 0.93), HORSE), prim(limb(0.05, 0.02, 0.75, 3, x, 1.02, z - 0.76, 0.2), MANE), ...legs];
}
// a man from the hips up (in a car, on a saddle), his coat in the side's colour: chest, hips, head with a cap, an arm to the front
const upper = (x, y, z, arm = 1) => [prim(new THREE.CylinderGeometry(0.19, 0.15, 0.46, 5, 1, true).translate(x, y + 0.36, z), COAT, 0, 1), prim(limb(0.16, 0.2, 0.22, 5, x, y + 0.06, z), DHOTI), prim(new THREE.IcosahedronGeometry(0.115, 0).translate(x, y + 0.75, z), SKIN), prim(new THREE.ConeGeometry(0.13, 0.15, 5).translate(x, y + 0.88, z), WHITE, 0, 1),      // (his turban in the side's colour, as the near ones wear it)
 
  prim(limb(0.05, 0.04, 0.46, 3, x - 0.2, y + 0.42, z + 0.16, -1.0), SKIN, 0), ...(arm ? [prim(limb(0.05, 0.04, 0.46, 3, x + 0.2, y + 0.42, z + 0.16, -1.0), SKIN, 0)] : [])];
// a war chariot: an open car (floor, woven front and sides, a rail) on two spoked wheels, a pair of horses under the yoke, the driver, the
// warrior with his bow, the standard
// bare: the car, the pole, the bow and the standard alone (army_riders.js puts real horses and men to it)
export const HIP = 0.95;      // the height a horse's legs swing from
export const CREW = [[-0.24, 0.2], [0.24, -0.2]];      // where driver and warrior stand in the car (x, z), on its floor at 0.8, the small figures as tall as the real men (they grew by a head when he came near)
export function chariotGeometry(bare = false) {
  const wheel = (x) => [prim(new THREE.TorusGeometry(0.58, 0.055, bare ? 4 : 3, bare ? 14 : 8).rotateY(Math.PI / 2).translate(x, 0.62, 0), WOOD), ...(bare ? [prim(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 4).rotateZ(Math.PI / 2).translate(x, 0.62, 0), BRONZE)] : []), ...[0, 1, 2].map((k) => box(0.04, 1.12, 0.05, 0, 0, 0, WOOD, 0, 0, k * Math.PI / 3).translate(x, 0.62, 0))];
  return mergeGeometries([
    box(1.2, 0.08, 1.0, 0, 0.76, 0, WOOD), box(1.2, 0.5, 0.04, 0, 1.04, 0.48, HIDE), box(0.04, 0.5, 0.96, -0.58, 1.04, 0, HIDE), box(0.04, 0.5, 0.96, 0.58, 1.04, 0, HIDE), ...(bare ? [box(1.26, 0.06, 0.07, 0, 1.31, 0.48, BRONZE), box(0.07, 0.06, 1.0, -0.59, 1.31, 0, BRONZE), box(0.07, 0.06, 1.0, 0.59, 1.31, 0, BRONZE)] : []),      // (the rail and the hubs: only near by)
   
    ...wheel(-0.72), ...wheel(0.72), box(1.5, 0.07, 0.07, 0, 0.62, 0, WOOD), box(0.08, 0.08, 2.4, 0, 0.98, 1.6, WOOD, 0, 0, -0.16), box(1.15, 0.06, 0.06, 0, 1.45, 2.72, WOOD), ...(bare ? [] : [...horse(-0.36, 2.2), ...horse(0.36, 2.2),
    ...CREW.flatMap(([x, z], i) => [...upper(x, 1.62, z, 1 - i), prim(limb(0.13, 0.12, 0.72, 5, x, 1.2, z), DHOTI)])]), prim(new THREE.TorusGeometry(0.62, 0.016, 3, 6, 2.4).rotateZ(-1.2).rotateY(-Math.PI / 2).translate(0.42, 1.8, -0.1), WOOD, 3),
    box(0.05, 3.2, 0.05, -0.5, 2.4, -0.4, WOOD), box(0.03, 0.55, 0.8, -0.5, 3.7, -0.82, WHITE, 4, 1),
  ]);
}
// a saddle cloth over a back of height y, in the side's colour, bent round both flanks.  Laid on the horse itself (horse: its geometry): a plain half tube went
// into its body, and one patch on the rump was all that was seen of it
export function saddleGeometry(y, z, horse = null) {
  const g = new THREE.CylinderGeometry(0.285, 0.275, 0.62, 8, 2, true, -1.75, 3.5).rotateX(-Math.PI / 2).scale(1, 1.05, 1).translate(0, y - 0.275, z), P = g.attributes.position;
  if (horse) {
    const m = new THREE.Mesh(horse, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), mid = new THREE.Vector3(), out = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { mid.set(0, y - 0.3, P.getZ(i)); out.set(P.getX(i), P.getY(i) - mid.y, 0).normalize(); ray.set(mid.clone().addScaledVector(out, 1), out.clone().negate()); ray.far = 1; const hit = ray.intersectObject(m, false)[0]; if (hit) { mid.addScaledVector(out, 1 - hit.distance + 0.025); P.setXYZ(i, mid.x, mid.y, mid.z); } }
    m.material.dispose(); g.computeVertexNormals();
  }
  return mergeGeometries([prim(g, COAT, 0, 1)]);
}
// a horseman: a horse, a saddle cloth in the side's colour, a rider with a spear, his legs down its flanks
export function horsemanGeometry() {
  return mergeGeometries([...horse(0, 0), saddleGeometry(1.52, -0.1), ...upper(0, 1.52, -0.08), prim(limb(0.09, 0.05, 0.72, 3, -0.3, 1.2, 0.02, -0.25), SKIN), prim(limb(0.09, 0.05, 0.72, 3, 0.3, 1.2, 0.02, -0.25), SKIN),
    prim(limb(0.016, 0.016, 2.4, 3, -0.3, 2.3, 0.35, -0.06), WOOD, 3), prim(new THREE.ConeGeometry(0.035, 0.2, 3).rotateX(-0.06).translate(-0.3, 3.55, 0.27), BRONZE, 3)]);
}
// a war elephant: body, head, trunk (part 3), four legs, the howdah in the side's colour with a rider
export function elephantGeometry() {
  return mergeGeometries([
    box(1.5, 1.5, 2.5, 0, 2.05, 0, GREY), box(1.05, 1.05, 0.8, 0, 2.5, 1.55, GREY), box(0.3, 1.4, 0.3, 0, 1.55, 2.05, GREY, 3),
    box(0.45, 1.4, 0.45, -0.45, 0.7, 0.85, GREY, 1), box(0.45, 1.4, 0.45, 0.45, 0.7, 0.85, GREY, 2), box(0.45, 1.4, 0.45, -0.45, 0.7, -0.85, GREY, 2), box(0.45, 1.4, 0.45, 0.45, 0.7, -0.85, GREY, 1),
    box(1.3, 0.55, 1.2, 0, 3.05, -0.1, WHITE, 0, 1), box(0.3, 0.55, 0.25, 0, 3.6, 0.1, WHITE, 0, 1), box(0.18, 0.2, 0.18, 0, 4.0, 0.1, SKIN),
    box(0.12, 0.6, 0.12, 0.35, 2.35, 1.95, [0.9, 0.86, 0.75]), box(0.12, 0.6, 0.12, -0.35, 2.35, 1.95, [0.9, 0.86, 0.75]),
  ]);
}
// a standard: a tall pole with a long flag (part 4: it waves) in the side's colour and a bronze top
export function bannerGeometry() {
  return mergeGeometries([box(0.07, 5.2, 0.07, 0, 2.6, 0, WOOD), box(0.14, 0.3, 0.14, 0, 5.3, 0, BRONZE), box(0.03, 0.8, 1.3, 0, 4.6, -0.68, WHITE, 4, 1)]);
}

// The material: Lambert (cheap, fogged), the colour of a cloth vertex from the instance; the vertex shader moves the
// legs, the weapon arm and the flag by the side's mode, adds the side's offset, lays the fallen down (army.js writes
// their matrices) and hides the living inside a bubble.  hip: the height the legs swing from.
// far: 1 for the far figures of the foot (an instance the near men draw, aB.y 1, is hidden here)
// eye: 1 for horsemen and chariots, far and near (army_riders.js): none is drawn nearer to the camera than U.uEyeM (army.js: 10 m in
// play, 14 m in a scene), and over the next 2.5 m it comes in as a grain while he walks (eyeStep); a part of it for the others
// (a standard material, not a Lambert one: only that one gets the light of the sky; without it the side away from the sun was black)
export function armyMaterial(U, hip = 0.8, near = 0, far = 0, eye = 0.1) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }); m.userData.near = near;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uHip: { value: hip }, uNear: { value: near }, uFar: { value: far }, uEye: { value: eye } });
    m.userData.shader = sh;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aPart; attribute float aCloth; attribute vec4 aA; attribute vec4 aB;
uniform float uTime; uniform vec3 uOff0; uniform vec3 uOff1; uniform float uMode0; uniform float uMode1; uniform float uTurn0; uniform float uTurn1;
uniform float uHideAlive; uniform vec4 uBub[${BUBBLES}]; uniform float uHip; uniform float uNear; uniform float uFar; uniform float uEye; uniform float uEyeM; uniform float uFootM; uniform float uGrain; uniform vec3 uEyeP; uniform vec3 uSee0; uniform vec3 uSee1; uniform float uPart; uniform vec2 uWay; varying float vIn;`)
      .replace('#include <color_vertex>', `vColor = vec3(1.0);
#ifdef USE_COLOR
vColor = color;
#endif
#ifdef USE_INSTANCING_COLOR
vColor *= mix(vec3(1.0), instanceColor.rgb, aCloth);
#endif`)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
float side = aA.y; float alive = 1.0 - aB.x;
float mode = mix(uMode0, uMode1, side); float turn = mix(uTurn0, uTurn1, side);
float pace = mode < 0.5 ? 0.0 : mode < 1.5 ? 1.0 : mode < 2.5 ? 1.9 : mode > 4.5 ? 2.0 : 0.0;
float ph = aA.x; float t = uTime * (2.4 + 0.5 * aA.w) * max(pace, 0.7) + ph;
float sw = sin(t) * 0.5 * min(pace, 1.0) * alive;
if (aPart > 0.5 && aPart < 2.5) { float a = aPart < 1.5 ? sw : -sw; float dy = transformed.y - uHip; transformed.y = uHip + dy * cos(a); transformed.z += dy * sin(a); }      // (each leg swings at its own place: turned round the figure's middle, the legs of a chariot's horses, 2 m before it, flew over their backs)
float fight = (mode > 2.5 && mode < 3.5) ? alive : 0.0;
float front = 1.0 - smoothstep(0.15, 0.45, aA.z);
if (aPart > 2.5 && aPart < 3.5) {
  transformed.z += fight * max(0.0, sin(uTime * 4.5 + ph * 3.0)) * 0.45 * (0.4 + front);
  transformed.y += (mode > 3.5 && mode < 4.5 ? 0.35 + 0.15 * sin(uTime * 6.0 + ph) : 0.0) * alive;
}
if (aPart > 3.5) transformed.x += sin(uTime * 3.2 + transformed.z * 2.5 + ph) * 0.12 * (-transformed.z) * alive;
// the front ranks in a fight press in and give way; the cheer jumps
transformed.z += fight * front * sin(uTime * 1.3 + ph * 2.0) * 0.45;
transformed.x += fight * front * sin(uTime * 0.9 + ph * 5.0) * 0.3;
transformed.y += (mode > 3.5 && mode < 4.5 ? abs(sin(uTime * 5.0 + ph)) * 0.18 : abs(sin(t)) * 0.05 * min(pace, 1.0)) * alive;
if (turn > 0.5 && alive > 0.5) transformed.xz = -transformed.xz;
if (aPart > 4.5 && aA.w > 0.62) transformed = vec3(0.0);      // (a hide shield on two men of three)`)
      .replace('#include <project_vertex>', `vec3 off = mix(uOff0, uOff1, side) * alive;
vec4 ip = instanceMatrix * vec4(transformed, 1.0); ip.xyz += off;
vec3 io = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + off;
if (uPart > 0.5 && alive > 0.5 && uEye < 0.9) { vec2 cr = vec2(uWay.y, -uWay.x), pu = vec2(0.0);
for (int i = 0; i < ${BUBBLES}; i++) { vec4 b = uBub[i]; if (b.w <= 0.0) continue; vec2 d = io.xz + pu - b.xz; float al = abs(dot(d, uWay)), la = dot(d, cr), W = b.w * 1.4 + 3.2; if (abs(la) >= W) continue;
float k = 1.0 - smoothstep(b.w * 1.3, b.w * 1.3 + 7.0, al); pu += cr * clamp(la / 0.4, -1.0, 1.0) * (b.w + 0.2 + abs(la) * (W - b.w - 0.2) / W - abs(la)) * k; }
io.xz += pu; ip.xz += pu; }
float hide = max(max(uHideAlive, step(0.5, aB.z)) * alive, uFar * step(0.5, aB.y));      // (aB.z: his place is in the water)
{ vec2 dh = io.xz - uBub[0].xz; if (uNear > 0.0 && dot(dh, dh) < uNear * uNear) hide = max(hide, alive); }      // (a stand-in shape is kept off the hero's shoulder)
for (int i = 0; i < ${BUBBLES}; i++) { vec4 b = uBub[i]; vec2 d = io.xz - b.xz; if (b.w > 0.0 && dot(d, d) < b.w * b.w) hide = max(hide, alive); }
{ vec3 e = io - off + mix(uSee0, uSee1, side) * alive - uEyeP; float eM = max(uEye * uEyeM, uFar * uFootM); float m = length(e.xz) - eM - 1.25; vIn = abs(e.y) < 9.0 ? clamp(m / max(uGrain, 0.001) + 0.5, 0.0, 1.0) : 1.0; vec3 c = (modelMatrix * vec4(io, 1.0)).xyz - cameraPosition; if (vIn <= 0.0 || (abs(c.y) < 9.0 && length(c.xz) < eM * 0.4)) hide = 1.0; }      // (who marches up to the camera within a shot goes 5 m before it)
{ vec2 d0 = io.xz - uBub[0].xz; if (alive < 0.5 && dot(d0, d0) < 6.25) hide = 1.0; }      // (no body of the ranks lies under the hero's feet)
ip.xyz = mix(ip.xyz, io - vec3(0.0, 80.0, 0.0), hide);
vec4 mvPosition = modelViewMatrix * ip;
gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vIn;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vIn < 0.999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > vIn) discard;');
  };
  m.customProgramCacheKey = () => 'army' + hip + '_' + near + '_' + far;
  return m;
}
