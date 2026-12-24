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
    uHideAlive: { value: 0 }, uBub: { value: bub },
  };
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
const SKIN = [0.42, 0.27, 0.17], WOOD = [0.36, 0.25, 0.15], BRONZE = [0.62, 0.46, 0.22], HIDE = [0.48, 0.35, 0.2], WHITE = [1, 1, 1], HORSE = [0.4, 0.28, 0.18], GREY = [0.36, 0.34, 0.33];

// any shape with its part, colour and cloth share (non-indexed, no uv)
function prim(g, rgb, part = 0, cloth = 0) {
  g.deleteAttribute('uv'); const n = g.attributes.position.count;
  const col = new Float32Array(n * 3), pa = new Float32Array(n).fill(part), cl = new Float32Array(n).fill(cloth);
  for (let i = 0; i < n; i++) { col[i * 3] = rgb[0]; col[i * 3 + 1] = rgb[1]; col[i * 3 + 2] = rgb[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPart', new THREE.BufferAttribute(pa, 1)); g.setAttribute('aCloth', new THREE.BufferAttribute(cl, 1));
  return g.index ? g.toNonIndexed() : g;
}
const tube = (rTop, rBot, h, seg, x, y, z) => new THREE.CylinderGeometry(rTop, rBot, h, seg, 1).translate(x, y, z);
// a foot soldier facing +z (about 180 triangles): round limbs tapering to the ankle, a wrapped dhoti and a quilted coat
// in the side's colour, a round hide shield like the hero's, a bronze cap, a long bamboo spear
export function soldierGeometry(light = false) {
  // (light, the phone: fewer sides, no ends on the limbs and the spear: about 140 triangles; the near ranks are the
  // real body, army_men.js, so this one is only ever seen from 25 m and more)
  if (light) return mergeGeometries([
    prim(new THREE.CylinderGeometry(0.075, 0.05, 0.82, 4, 1, true).translate(-0.1, 0.41, 0), SKIN, 1), prim(new THREE.CylinderGeometry(0.075, 0.05, 0.82, 4, 1, true).translate(0.1, 0.41, 0), SKIN, 2),
    prim(tube(0.17, 0.2, 0.34, 5, 0, 0.86, 0), WHITE, 0, 1), prim(tube(0.19, 0.16, 0.5, 5, 0, 1.25, 0), [0.78, 0.78, 0.78], 0, 1),
    prim(new THREE.IcosahedronGeometry(0.115, 0).translate(0, 1.63, 0.01), SKIN), prim(new THREE.ConeGeometry(0.13, 0.16, 5).translate(0, 1.76, 0), BRONZE),
    prim(new THREE.CylinderGeometry(0.27, 0.27, 0.05, 6).rotateZ(Math.PI / 2).translate(-0.29, 1.18, 0.12), HIDE),
    prim(new THREE.CylinderGeometry(0.045, 0.04, 0.5, 3, 1, true).translate(0.24, 1.2, 0.08), SKIN, 3), prim(new THREE.CylinderGeometry(0.018, 0.018, 2.3, 3, 1, true).translate(0.27, 1.35, 0.22), WOOD, 3), prim(new THREE.ConeGeometry(0.035, 0.2, 3).translate(0.27, 2.6, 0.22), BRONZE, 3),
  ]);
  return mergeGeometries([
    prim(tube(0.075, 0.05, 0.82, 5, -0.1, 0.41, 0), SKIN, 1), prim(tube(0.075, 0.05, 0.82, 5, 0.1, 0.41, 0), SKIN, 2),
    prim(tube(0.17, 0.2, 0.34, 6, 0, 0.86, 0), WHITE, 0, 1), prim(tube(0.19, 0.16, 0.5, 6, 0, 1.25, 0), [0.78, 0.78, 0.78], 0, 1),
    prim(new THREE.IcosahedronGeometry(0.115, 0).translate(0, 1.63, 0.01), SKIN), prim(new THREE.ConeGeometry(0.13, 0.16, 6).translate(0, 1.76, 0), BRONZE),
    prim(new THREE.CylinderGeometry(0.27, 0.27, 0.05, 8).rotateZ(Math.PI / 2).translate(-0.29, 1.18, 0.12), HIDE),
    prim(tube(0.045, 0.04, 0.5, 4, 0.24, 1.2, 0.08), SKIN, 3), prim(tube(0.018, 0.018, 2.3, 3, 0.27, 1.35, 0.22), WOOD, 3), prim(new THREE.ConeGeometry(0.035, 0.2, 3).translate(0.27, 2.6, 0.22), BRONZE, 3),
  ]);
}
// a horse facing +z (legs 1 front pair / 2 back pair), used by the chariot and the horseman
function horse(x, z) {
  return [box(0.42, 0.5, 1.3, x, 1.15, z, HORSE), box(0.26, 0.55, 0.3, x, 1.55, z + 0.7, HORSE, 0, 0, -0.5), box(0.22, 0.24, 0.45, x, 1.78, z + 0.95, HORSE),
    box(0.34, 0.95, 0.16, x, 0.48, z + 0.5, HORSE, 1), box(0.34, 0.95, 0.16, x, 0.48, z - 0.5, HORSE, 2)];
}
// a war chariot: the car on two big wheels, a pair of horses, the driver, the warrior with his bow, the standard
export function chariotGeometry() {
  return mergeGeometries([
    box(1.25, 0.65, 1.0, 0, 1.0, 0, WOOD), box(1.3, 0.12, 1.05, 0, 1.36, 0, BRONZE),
    cyl(0.62, 0.08, -0.72, 0.62, 0, WOOD, 10), cyl(0.62, 0.08, 0.72, 0.62, 0, WOOD, 10), box(1.6, 0.08, 0.08, 0, 0.62, 0, WOOD),
    box(0.08, 0.08, 1.9, 0, 0.95, 1.3, WOOD), ...horse(-0.33, 2.2), ...horse(0.33, 2.2),
    box(0.3, 0.6, 0.25, 0, 1.65, 0.3, WHITE, 0, 1), box(0.17, 0.2, 0.18, 0, 2.05, 0.3, SKIN),
    box(0.34, 0.75, 0.26, 0.15, 1.75, -0.2, WHITE, 0, 1), box(0.2, 0.22, 0.2, 0.15, 2.25, -0.2, SKIN), box(0.04, 1.4, 0.04, 0.4, 1.9, -0.1, WOOD, 3),
    box(0.05, 3.2, 0.05, -0.5, 2.6, -0.4, WOOD), box(0.03, 0.55, 0.8, -0.5, 3.9, -0.82, WHITE, 4, 1),
  ]);
}
// a horseman: a horse and a rider with a spear
export function horsemanGeometry() {
  return mergeGeometries([...horse(0, 0), box(0.32, 0.55, 0.24, 0, 1.75, -0.1, WHITE, 0, 1), box(0.18, 0.22, 0.2, 0, 2.15, -0.1, SKIN), box(0.2, 0.08, 0.22, 0, 2.29, -0.1, BRONZE),
    box(0.14, 0.5, 0.14, -0.22, 1.35, -0.1, SKIN), box(0.14, 0.5, 0.14, 0.22, 1.35, -0.1, SKIN), box(0.035, 2.4, 0.035, 0.3, 2.0, 0.2, WOOD, 3, 0, 0.5)]);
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
export function armyMaterial(U, hip = 0.8, near = 0, far = 0) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.userData.near = near;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uHip: { value: hip }, uNear: { value: near }, uFar: { value: far } });
    m.userData.shader = sh;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aPart; attribute float aCloth; attribute vec4 aA; attribute vec4 aB;
uniform float uTime; uniform vec3 uOff0; uniform vec3 uOff1; uniform float uMode0; uniform float uMode1; uniform float uTurn0; uniform float uTurn1;
uniform float uHideAlive; uniform vec4 uBub[${BUBBLES}]; uniform float uHip; uniform float uNear; uniform float uFar;
vec2 rot2(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }`)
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
if (aPart > 0.5 && aPart < 2.5) { float a = aPart < 1.5 ? sw : -sw; vec2 yz = rot2(vec2(transformed.y - uHip, transformed.z), a); transformed.y = yz.x + uHip; transformed.z = yz.y; }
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
float hide = max(max(uHideAlive, step(0.5, aB.z)) * alive, uFar * step(0.5, aB.y));      // (aB.z: his place is in the water)
{ vec2 dh = io.xz - uBub[0].xz; if (uNear > 0.0 && dot(dh, dh) < uNear * uNear) hide = max(hide, alive); }      // (a stand-in shape is kept off the hero's shoulder)
for (int i = 0; i < ${BUBBLES}; i++) { vec4 b = uBub[i]; vec2 d = io.xz - b.xz; if (b.w > 0.0 && dot(d, d) < b.w * b.w) hide = max(hide, alive); }
{ vec2 d0 = io.xz - uBub[0].xz; if (alive < 0.5 && dot(d0, d0) < 6.25) hide = 1.0; }      // (no body of the ranks lies under the hero's feet)
ip.xyz = mix(ip.xyz, io - vec3(0.0, 80.0, 0.0), hide);
vec4 mvPosition = modelViewMatrix * ip;
gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'army' + hip + '_' + near + '_' + far;
  return m;
}
