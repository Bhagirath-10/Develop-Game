// The big things a mission puts on the ground (spawn_prop) that must look big: the house of lac, new, burning and in
// ashes, a wood on fire, a long line of fire.  prop_plain.js asks here first.
//   bigProp(model) -> THREE.Group or null
// Fire: one draw call for all flames, sparks, smoke and the light on the ground (instanced cards that turn to the
// camera; the vertex shader moves them, nothing is worked out on the processor).  A house on fire is 3 draw calls and
// about 3,000 triangles, a line of fire 70 m long 2 draw calls and 1,700.  Our own shapes, no files.
import { smallBeast } from './acting_rules.js';
import { burns } from '../render/burning.js';
import * as THREE from 'three';
import { bedView } from './arrow_bed.js';
import { acts } from '../render/crowd.js';
import { PH } from '../render/phone.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { open as openTo, viewFault, beastFills, liesThere } from './scene_shot.js';
import { crowdFigure } from './onlookers.js';
import { owlRoost } from './owl_tree.js';
import { walkAway, awayShot, lastWords } from './walk_away.js';          // they go away in a file (ch18)

const rnd = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

// ---------------------------------------------------------------- fire
let puff = null;
function puffTexture() {           // a soft uneven ball
  if (puff) return puff;
  const N = 64, a = new Uint8Array(N * N * 4), h = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N * 2 - 1, y = (j + 0.5) / N * 2 - 1, r = Math.hypot(x, y); const f = 0.6 * n(i / 9, j / 9) + 0.4 * n(i / 4 + 7, j / 4 + 3);
    const v = Math.max(0, Math.min(1, (1 - r) * 1.7 - (1 - f) * 0.75 * Math.min(1, r * 1.6))); const k = (j * N + i) * 4; a[k] = a[k + 1] = a[k + 2] = 255; a[k + 3] = Math.round(255 * v * v * (3 - 2 * v));
  }
  puff = new THREE.DataTexture(a, N, N); puff.magFilter = puff.minFilter = THREE.LinearFilter; puff.needsUpdate = true; return puff;
}
const VERT = `
attribute vec3 at; attribute vec4 how; attribute vec3 more;   // how: phase, seconds, size, kind; more: rise, sway, turn
uniform float t; varying vec2 u, m; varying float life, kind, seed;
void main() {
  kind = how.w; seed = how.x; life = fract(t / how.y + how.x); u = m = uv; vec3 p = at; float s = how.z;
  if (kind > 2.5) {                                            // the light on the ground, lying flat
    s *= 0.93 + 0.07 * sin(t * 9.0 + how.x * 40.0) * sin(t * 5.3); life = 0.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p + vec3(position.x * s, 0.0, -position.y * s), 1.0); return;
  }
  float w = kind < 0.5 ? 1.0 - 0.75 * life : kind < 1.5 ? 0.6 + 1.5 * life : 1.0;
  if (kind > 0.5 && kind < 1.5) m = uv * 0.55 + vec2(0.2 + 0.25 * fract(how.x * 7.3), 0.2 + 0.25 * fract(how.x * 3.1));      // (each puff another torn part of the picture)
  p.y += more.x * (kind < 0.5 ? life : sqrt(life) * 0.6 + life * 0.4);
  float a = how.x * 31.0 + t * (kind < 0.5 ? 2.3 : 0.35);
  p.x += sin(a) * more.y * life; p.z += cos(a * 0.8 + 1.0) * more.y * life;
  if (kind > 0.5 && kind < 1.5) p.x += more.x * 0.35 * life * life;      // the wind takes the smoke
  float r = more.z + t * (kind < 0.5 ? 0.0 : 0.15) * (how.x - 0.5); vec2 q = position.xy * s * w; q.y *= kind < 0.5 ? 1.7 : 1.0;
  q = vec2(q.x * cos(r) - q.y * sin(r), q.x * sin(r) + q.y * cos(r));
  if (kind < 0.5) p.y += s * w * 0.95;                        // a flame stands on the ground, it is not cut by it
  vec4 v = modelViewMatrix * vec4(p, 1.0); v.xy += q; gl_Position = projectionMatrix * v;
}`;
const FRAG = `
precision mediump float; uniform sampler2D map; uniform float power, cover; varying vec2 u, m; varying float life, kind, seed;
void main() {
  float a = texture2D(map, m).a;
  if (kind > 2.5) { float r = length(u * 2.0 - 1.0); float g = max(0.0, 1.0 - r); gl_FragColor = vec4(vec3(0.42, 0.14, 0.03) * g * g * power, 0.0); }
  else if (kind > 1.5) { float r = length(u * 2.0 - 1.0); gl_FragColor = vec4(vec3(1.0, 0.55, 0.15) * max(0.0, 1.0 - r) * (1.0 - life) * 1.6 * power, 0.0); }
  else if (kind > 0.5) {          // smoke: thin veils without an edge, each a torn part of the picture; they lie over each other and make one cloud, darkest over the fire
    vec2 q = u * 2.0 - 1.0; float soft = max(0.0, 1.0 - dot(q, q)); soft *= soft * (0.35 + 0.65 * a);
    float k = soft * smoothstep(0.0, 0.18, life) * (1.0 - life) * 0.6 * min(1.0, power + 0.4); vec3 c = mix(vec3(0.3, 0.13, 0.06), mix(vec3(0.07, 0.064, 0.062), vec3(0.2, 0.185, 0.17), life), smoothstep(0.0, 0.25, life)); gl_FragColor = vec4(c * k, k); }
  else { float k = a * smoothstep(0.0, 0.1, life) * (1.0 - life * life) * power; vec3 c = mix(vec3(1.0, 0.58, 0.16), vec3(0.86, 0.15, 0.02), smoothstep(0.0, 0.6, life + (1.0 - a) * 0.4)); gl_FragColor = vec4(c * k * 0.9, k * cover); }
}`;
// how much a flame hides of what is behind it: before a bright haze by day nearly all (it was pale cream there), by night as ever
export const coverOf = (haze) => 0.55 + 0.4 * Math.min(1, Math.max(0, (Math.max(haze.x, haze.y, haze.z) - 0.2) / 0.2));
// spots: [x, y, z, half width, half depth, height of the flames, share]; o: { flames, smoke, sparks, rise (m of smoke), glow: [[x, z, m]], power }
export function makeFire(spots, o = {}) {
  const R = rnd(o.seed || 7), at = [], how = [], more = []; const sum = spots.reduce((s, q) => s + (q[6] || 1), 0);
  const pick = () => { let k = R() * sum; for (const q of spots) { k -= q[6] || 1; if (k <= 0) return q; } return spots[0]; };
  const put = (q, y, s) => { at.push(q[0] + (R() * 2 - 1) * q[3], q[1] + y, q[2] + (R() * 2 - 1) * q[4]); how.push(...s); };
  for (const [x, z, m] of o.glow || []) { at.push(x, 0.12, z); how.push(R(), 1, m, 3); more.push(0, 0, 0); }
  for (let i = 0; i < Math.round((o.smoke ?? 20) * 0.8); i++) { const q = pick(), h = q[5];          // (a fifth fewer than when they were small balls: as many dots drawn)
    put(q, h * 0.7, [R(), 7 + R() * 4, 2.2 + h * (0.5 + R() * 0.4), 1]); more.push(o.rise ?? 16, 2.5, R() * 6.3); }
  if (o.pillar) for (let i = 0, n = Math.round(o.pillar[0] * 0.8); i < n; i++) { const q = pick(); put(q, q[5] * 0.8, [(i + R()) / n, 17 + R() * 3, 9 + R() * 5, 1]); more.push(o.pillar[1], 5, R() * 6.3); }
  for (let i = 0; i < (o.flames ?? 70); i++) { const q = pick(), h = q[5] * (0.6 + R() * 0.6); put(q, 0, [R(), 0.7 + R() * 0.7, 0.5 + h * 0.32, 0]); more.push(h, 0.25 + h * 0.06, (R() - 0.5) * 0.7); }
  for (let i = 0; i < (o.sparks ?? 24); i++) { const q = pick(); put(q, q[5] * 0.5, [R(), 2 + R() * 2.5, 0.07 + R() * 0.06, 2]); more.push(q[5] * 2.2, 1.6, 0); }
  const g = new THREE.InstancedBufferGeometry(), c = new THREE.PlaneGeometry(2, 2); g.index = c.index; g.attributes.position = c.attributes.position; g.attributes.uv = c.attributes.uv;
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 3)); g.setAttribute('how', new THREE.InstancedBufferAttribute(new Float32Array(how), 4)); g.setAttribute('more', new THREE.InstancedBufferAttribute(new Float32Array(more), 3)); g.instanceCount = at.length / 3;
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { t: { value: 0 }, map: { value: puffTexture() }, power: { value: o.power ?? 1 }, cover: { value: 0.55 } }, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, name: 'big_fire' });
  const f = new THREE.Mesh(g, m); f.name = 'big_fire'; f.frustumCulled = false; f.renderOrder = 5; f.onBeforeRender = () => { m.uniforms.t.value = (performance.now() / 1000) % 5000; m.uniforms.cover.value = coverOf(PH.haze0); }; return f;
}

// ---------------------------------------------------------------- the house
function part(P, geo, colour, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const s = 0.93 + 0.07 * ((Math.floor(i / 6) * 7) % 5) / 4; a.set([c.r * s, c.g * s, c.b * s], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); P.push(g);
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function hip(w, d, h, top) {         // a hipped roof with a ridge `top` long, open below
  const a = [[-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d], [-top, h, 0], [top, h, 0]], f = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [2, 1, 5], [0, 3, 4]], p = []; for (const t of f) for (const i of t) p.push(...a[i]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); return g;
}
const done = (P, mat) => { const m = new THREE.Mesh(mergeGeometries(P, false), mat); m.castShadow = m.receiveShadow = true; for (const g of P) g.dispose(); return m; };
// The house of lac: a long hall of 20 x 12 m with a porch on painted posts.  It stands north of its place (loc_lac_house,
// the yard before the porch); its door is at 6 m east, where the inner room begins (loc_lac_house_inner).
//   mode: new | burning | ashes
const CX = 4, CZ = -11.2, HW = 10, HD = 6, DOOR = 6;
function lacHouse(mode) {
  const g = new THREE.Group(), P = [], S = [], old = mode !== 'new', ash = mode === 'ashes'; const wall = ash ? 0x1c1714 : old ? 0x3a2114 : 0xb5502c, beam = old ? 0x120d0a : 0x5a2d17, gold = old ? 0x2a1a10 : 0xd9a441, roof = old ? 0x17100c : 0x8a5a2b;
  const R = rnd(31), high = 3.6, front = CZ + HD, back = CZ - HD, bit = (x, z, w, d) => { const h = ash ? 0.25 + R() * 0.9 : high; part(S, box(w, h + 1, d), wall, x, h / 2 - 0.5, z); };
  part(P, box(HW * 2 + 1, 0.3, HD * 2 + 4), old ? 0x241d18 : 0x9a7a52, CX, -0.09, CZ + 1.4);          // the floor of beaten earth, 6 cm high
  // the walls, in pieces: in the ashes each stands at its own height; the door is open
  for (let x = CX - HW; x < CX + HW - 0.1; x += 2) { bit(x + 1, back, 2, 0.35); if (Math.abs(x + 1 - DOOR) > 1.6) bit(x + 1, front, 2, 0.35); }
  for (let z = back; z < front - 0.1; z += 2) { bit(CX - HW, z + 1, 0.35, 2); bit(CX + HW, z + 1, 0.35, 2); }
  for (let i = 0; i < 9; i++) {              // the porch: posts with a gold ring, the lintel over them
    const x = CX - HW + i * 2.5, h = ash ? 0.4 + R() * 1.6 : 3.1; part(P, new THREE.CylinderGeometry(0.15, 0.19, h + 0.5, 8), beam, x, h / 2 - 0.25, front + 2.4, ash ? (R() - 0.5) * 0.3 : 0, 0, ash ? (R() - 0.5) * 0.3 : 0);
    if (!ash) for (const y of [0.5, 2.7]) part(P, new THREE.CylinderGeometry(0.21, 0.21, 0.14, 8), gold, x, y, front + 2.4);
  }
  if (!ash) {
    part(P, box(HW * 2 + 1, 0.28, 0.3), beam, CX, 3.2, front + 2.4); part(P, box(HW * 2 + 0.6, 0.3, 0.45), gold, CX, high + 0.05, front);
    for (const s of [-1, 1]) part(P, box(0.22, 2.9, 0.5), gold, DOOR + s * 1.75, 1.45, front); part(P, box(3.8, 0.3, 0.55), gold, DOOR, 2.95, front);
    for (const x of [-4, -1, 11.5]) { part(P, box(1.1, 1.1, 0.42), beam, x, 1.9, front); part(P, box(1.3, 0.12, 0.5), gold, x, 2.52, front); }          // the windows
  } else for (let i = 0; i < 16; i++) part(P, box(0.22, 0.2, 2 + R() * 3.5), beam, CX + (R() * 2 - 1) * 8.5, 0.15 + R() * 0.5, CZ + (R() * 2 - 1) * 5, (R() - 0.5) * 0.5, R() * 3.1, 0);
  if (mode === 'new') { part(P, hip(HW + 1.2, HD + 1.2, 3.4, 6), roof, CX, high, CZ); part(P, box(HW * 2 + 1.6, 0.14, 3.4), roof, CX, 3.55, front + 1.4, 0.16); part(P, box(12.4, 0.22, 0.4), gold, CX, high + 3.4, CZ); for (const s of [-1, 1]) part(P, new THREE.ConeGeometry(0.22, 0.9, 8), gold, CX + s * 6, high + 3.9, CZ); }
  if (mode === 'burning') {                  // the roof is gone: black rafters against the flames
    for (let i = 0; i <= 8; i++) { const x = CX - HW + i * 2.5; for (const s of [-1, 1]) if ((i * 5 + s) % 7) part(P, box(0.2, 0.22, 7.2), beam, x, high + 1.6, CZ + s * 3, s * 0.52); }
    part(P, box(13, 0.26, 0.26), beam, CX - 1.5, high + 3.3, CZ, 0, 0, 0.05);
  }
  const lac = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: old ? 0.95 : 0.22, metalness: 0, name: 'lac_wall' }), wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide, name: 'lac_wood' });
  g.add(done(S, lac), done(P, wood));                 // the walls shine: lac, ghee and resin
  // boxes nobody sees, for the camera alone (scene_places.js walls): it stays on the player's side of walls and roof
  if (!ash) { const none = new THREE.MeshBasicMaterial({ visible: false }), W = (w, h, d, x, y, z) => { const m = new THREE.Mesh(box(w, h, d), none); m.position.set(x, y, z); m.visible = false; g.add(m); (g.userData.walls = g.userData.walls || []).push(m); };
    W(HW * 2, high, 0.35, CX, high / 2, back); W(0.35, high, HD * 2, CX - HW, high / 2, CZ); W(0.35, high, HD * 2, CX + HW, high / 2, CZ); W(DOOR - 1.6 - CX + HW, high, 0.35, (DOOR - 1.6 + CX - HW) / 2, high / 2, front); W(CX + HW - DOOR - 1.6, high, 0.35, (CX + HW + DOOR + 1.6) / 2, high / 2, front); W(HW * 2 + 2, 0.5, HD * 2 + 5, CX, high + 0.1, CZ + 1.6); }
  if (mode === 'burning') g.add(makeFire([[CX, 0.3, CZ, 9, 5, 5.5, 5], [CX, high, CZ, 10, 5.5, 5, 6], [CX, high, front, 10, 0.4, 2.6, 3], [CX, 2.9, front + 2.4, 10, 0.3, 1.8, 2], [CX - HW, 1, CZ, 0.3, 5, 3, 1], [CX + HW, 1, CZ, 0.3, 5, 3, 1]],
    { flames: 190, smoke: 34, sparks: 60, rise: 34, glow: [[CX, front + 6, 26], [CX, CZ, 30]] }));
  if (ash) g.add(makeFire([[CX - 7.4, 0.1, CZ + 3, 1.6, 1, 0.5, 1], [CX - 3, 0.1, CZ - 5, 2, 0.5, 0.5, 1], [CX + 2.6, 0.1, CZ - 5, 1.6, 0.5, 0.5, 1], [CX + 9, 0.1, CZ + 2.4, 0.6, 2, 0.5, 1], [CX - 1.6, 0.1, CZ + 4.6, 1.2, 0.5, 0.5, 1]], { flames: 16,          // (along the walls: nobody walks through embers there)
    smoke: 16, sparks: 14, rise: 14, power: 0.55, glow: [[CX - 3, CZ, 4], [CX + 5, CZ - 2, 3]] }));
  return g;
}

// a wood on fire: a line of flames `long` metres along x, black trunks burning in it
// how: low: bushes and grass burn, 2 to 5 m high, and a flame here and there up in a trunk (beside a way); high: flames of 10 m and over them a pillar
// of dark smoke 110 m high, leaning with the wind: seen from half a kilometre over the trees
function fireFront(long, how = '') {
  const low = how === 'low', high = how === 'high', tall = low ? 4 : high ? 10 : 7;
  const g = new THREE.Group(), P = [], R = rnd(long * 13 + 5), n = Math.round(long / 4), spots = [], feet = [];
  for (let i = 0; i < n; i++) {
    const first = P.length;
    const x = (i / (n - 1) - 0.5) * long, z = (R() - 0.5) * 7, h = 5 + R() * 5; part(P, new THREE.CylinderGeometry(0.07, 0.24, h + 1, 6), 0x140e0a, x, h / 2 - 0.5, z, (R() - 0.5) * 0.12, 0, (R() - 0.5) * 0.12);
    for (let b = 0; b < 3; b++) { const a = R() * 6.3, y = h * (0.5 + R() * 0.4), l = 1 + R() * 1.6; part(P, new THREE.CylinderGeometry(0.02, 0.07, l, 4), 0x140e0a, x + Math.sin(a) * l * 0.4, y + l * 0.25, z + Math.cos(a) * l * 0.4, Math.cos(a) * 0.95, 0, -Math.sin(a) * 0.95); }
    spots.push([x, 0, z, 2.6, 1.6, tall * (0.55 + R() * 0.6), 1]); if (low && i % 3 === 1) spots.push([x, h * 0.45, z, 0.3, 0.3, 2.2, 0.45]);
    for (const q of P.slice(first)) for (let k = q.attributes.position.count; k > 0; k--) feet.push(x, z);
  }
  g.add(done(P, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, name: 'burnt_wood' })));
  const fire = makeFire(spots, { flames: Math.round(long * 3.2), smoke: Math.round(long * 0.55), sparks: long, rise: 26, seed: long, pillar: high ? [Math.round(18 + long * 0.35), 110] : null, glow: spots.filter((_, i) => i % 4 === 1).map((q) => [q[0], q[2] + 3, 17]) });
  fire.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, high ? 55 : 12, 0), long / 2 + (high ? 95 : 45)); fire.frustumCulled = true;          // (not drawn while it is behind him: a mission may have several)
  g.add(fire); g.userData.feet = feet; g.userData.long = long; return g;
}
// A line of fire lies on the land: each flame and each tree stands as high as the ground under it (on a hill half of the line hung in
// the air and half was in the earth).  up(x, z): the height there, over the line's own place
export function layFire(o, up) {
  const long = o.userData.long; if (!long) return; const n = Math.max(2, Math.ceil(long / 5)), rows = [-5, 5].map((z) => Array.from({ length: n + 1 }, (_, i) => up((i / n - 0.5) * long, z)));
  const at = (x, z) => { const k = Math.min(n - 1e-6, Math.max(0, (x / long + 0.5) * n)), i = Math.floor(k), s = k - i, v = Math.min(1, Math.max(0, (z + 5) / 10)), r = rows.map((q) => q[i] * (1 - s) + q[i + 1] * s); return r[0] * (1 - v) + r[1] * v; };
  for (const m of o.children) {
    const fire = m.name === 'big_fire', a = m.geometry.attributes[fire ? 'at' : 'position'], feet = o.userData.feet, was = m.userData.flat || (m.userData.flat = a.array.slice());
    for (let i = 0; i < a.count; i++) a.array[i * 3 + 1] = was[i * 3 + 1] + (fire ? at(was[i * 3], was[i * 3 + 2]) : at(feet[i * 2], feet[i * 2 + 1]));
    a.needsUpdate = true; if (!fire) m.geometry.computeBoundingSphere();
  }
}

// Drupada's device on the field of the svayamvara: a dais with the great bow on its stand, a mast of 11 m, a wheel with
// one opening that turns before the target, garlands and a ring of banners.  It stands north of its place, where the
// people are.  mode: turning | hit (the target lies on the ground, the five arrows in it).  3 draw calls, about 25,700 triangles with
// the people in the stands.  copy: the one the archers practise on: a plain frame, its wheel open in the middle, the mark behind it
// over the thing's own place (userData.mark: how high); no bow, no banners, no people: 2 draw calls, about 1,300 triangles.
function deviceCopy() {
  const g = new THREE.Group(), P = [], W = [], wood = 0x5a3418, gold = 0xd9a441, red = 0x9c2b1e, H = 9.35, R = 1.3, IN = 0.74;
  for (const s of [-1, 1]) { part(P, new THREE.CylinderGeometry(0.1, 0.17, 11.5, 8), wood, s * 2.1, 5.6, 0.5); for (const k of [-1, 1]) part(P, new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6), wood, s * 2.1, 1.4, 0.5 + k * 0.75, k * -0.5); part(P, new THREE.CylinderGeometry(0.21, 0.21, 0.2, 8), gold, s * 2.1, 10.6, 0.5); }
  part(P, box(4.9, 0.24, 0.3), wood, 0, 11.1, 0.5); part(P, box(4.6, 0.18, 0.2), wood, 0, 5.2, 0.5); part(P, box(0.07, 1.3, 0.07), wood, 0, 10.4, 0);
  part(P, new THREE.CylinderGeometry(0.62, 0.62, 0.1, 20), gold, 0, H, 0, Math.PI / 2); part(P, new THREE.CylinderGeometry(0.34, 0.34, 0.13, 16), red, 0, H, 0, Math.PI / 2);
  part(W, new THREE.RingGeometry(IN, R, 30), 0x7a3b1c, 0, 0, 0); for (const r of [IN, R]) part(W, new THREE.TorusGeometry(r, 0.06, 6, 32), gold, 0, 0, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; part(W, box(R - IN, 0.12, 0.05), i % 2 ? gold : red, Math.cos(a) * (R + IN) / 2, Math.sin(a) * (R + IN) / 2, 0.02, 0, 0, a); }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, name: 'device' }), wheel = done(W, mat); wheel.position.set(0, H - 0.22, 0.7); wheel.onBeforeRender = () => { wheel.rotation.z = performance.now() / 1000 * 0.7; };          // (a little lower: from the ground the mark is seen through its middle)
  g.add(done(P, mat), wheel); g.userData.mark = H; return g;
}
function device(mode) {
  if (mode === 'copy') return deviceCopy();
  const g = new THREE.Group(), P = [], W = [], wood = 0x5a3418, gold = 0xd9a441, red = 0x9c2b1e, Z = -9, hit = mode === 'hit';
  part(P, new THREE.CylinderGeometry(4.6, 5, 0.7, 28), 0xb9a182, 0, 0.1, Z); part(P, new THREE.CylinderGeometry(4.2, 4.2, 0.08, 28), red, 0, 0.48, Z); part(P, new THREE.TorusGeometry(4.6, 0.09, 5, 40), gold, 0, 0.46, Z, Math.PI / 2);
  for (const s of [-1, 1]) part(P, new THREE.CylinderGeometry(0.1, 0.17, 11.5, 8), wood, s * 2.1, 5.6, Z - 2.2);
  part(P, box(4.9, 0.24, 0.3), wood, 0, 11.1, Z - 2.2); part(P, box(4.6, 0.18, 0.2), wood, 0, 5.2, Z - 2.2);
  for (const y of [1.6, 5.2, 10.6]) for (const s of [-1, 1]) part(P, new THREE.CylinderGeometry(0.21, 0.21, 0.2, 8), gold, s * 2.1, y, Z - 2.2);
  for (let i = 0; i <= 12; i++) { const k = i / 12 * 2 - 1; part(P, new THREE.IcosahedronGeometry(0.17, 0), i % 2 ? 0xe8a020 : 0xf2efe2, k * 2.1, 10.6 - (1 - k * k) * 0.75, Z - 2); }            // the garland
  const disc = (x, y, z, rx) => { part(P, new THREE.CylinderGeometry(0.62, 0.62, 0.1, 20), gold, x, y, z, rx); part(P, new THREE.CylinderGeometry(0.34, 0.34, 0.13, 16), red, x, y, z, rx); };
  if (!hit) { disc(0, 9.35, Z - 2.7, Math.PI / 2); part(P, box(0.07, 1.3, 0.07), wood, 0, 10.4, Z - 2.7); }
  else { disc(2.6, 0.62, Z + 2.2, 0.12); for (let i = 0; i < 5; i++) part(P, new THREE.CylinderGeometry(0.02, 0.02, 1, 4), 0xe9dcc0, 2.6 + Math.sin(i * 1.3) * 0.2, 1.05, Z + 2.2 + Math.cos(i * 1.3) * 0.2, (i - 2) * 0.07, 0, (i % 3 - 1) * 0.1); }
  const bow = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-1.5, 0, 0), new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(1.5, 0, 0));          // the bow no king could string
  part(P, new THREE.TubeGeometry(bow, 14, 0.065, 6), 0x2e2a2c, 0, 1.15, Z + 1.2); for (const s of [-1, 1]) { part(P, box(0.12, 0.75, 0.5), gold, s * 0.95, 0.85, Z + 1.2); part(P, new THREE.IcosahedronGeometry(0.1, 0), gold, s * 1.5, 1.15, Z + 1.2); }
  for (let i = 0; i < 10; i++) {              // the banners stand behind it only: none before the eyes of him who comes from the south
    const a = (i / 9) * 2.7 + 1.79, r = 16, x = Math.sin(a) * r, z = Z / 2 + 2 + Math.cos(a) * r; part(P, new THREE.CylinderGeometry(0.05, 0.07, 6.6, 5), wood, x, 3, z); part(P, box(0.95, 2.5, 0.03), [red, 0xd98a1c, 0x2f5a8a, 0xe9dcc0][i % 4], x + Math.cos(a) * 0.5, 4.9, z - Math.sin(a) * 0.5, 0, a); part(P, new THREE.IcosahedronGeometry(0.11, 0), gold, x, 6.35, z);
  }
  const R = 1.25, turn = Math.PI * 0.36;      // the wheel: a painted disc with one opening, spokes, a gold rim
  part(W, new THREE.RingGeometry(0.28, R, 30, 1, Math.PI / 2 + turn / 2, Math.PI * 2 - turn), 0x7a3b1c, 0, 0, 0); part(W, new THREE.TorusGeometry(R, 0.08, 6, 32), gold, 0, 0, 0); part(W, new THREE.TorusGeometry(0.28, 0.07, 5, 14), gold, 0, 0, 0);
  for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + turn / 2 + i / 5 * (Math.PI * 2 - turn); part(W, box(R - 0.3, 0.07, 0.07), wood, Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0.02, 0, 0, a); }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, name: 'device' }), wheel = done(W, mat); wheel.position.set(0, 9.35, Z - 2); wheel.onBeforeRender = () => { wheel.rotation.z = performance.now() / 1000 * 0.7; };
  g.add(done(P, mat), wheel, crowd(hit)); return g;
}

// Baka's lair: a heap of rock with a black cave mouth north of its place, dead trees round a trampled yard, skulls on poles, ribs
// and bones, a broken cart wheel, trees torn out by the root.  Our invention (the books only say: in the wood).  1 draw, 3,900 triangles.
function lair() {
  const g = new THREE.Group(), P = [], R = rnd(19), rock = [0x6d6257, 0x5b5148, 0x7a6d5e], bone = 0xe4dac0, wood = 0x3b2c20;
  const stone = (x, y, z, s) => { const o = new THREE.IcosahedronGeometry(s, 1), p = o.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.22 * Math.abs(Math.sin(p.getX(i) * 5.1 / s + p.getY(i) * 3.7 / s + p.getZ(i) * 4.3 / s + x)); p.setXYZ(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.85, p.getZ(i) * k); } o.computeVertexNormals(); part(P, o, rock[Math.floor(R() * 3)], x, y, z, 0, R() * 6); };
  for (const q of [[-4.6, 1.2, -11, 2.5], [4.7, 1.3, -11.2, 2.7], [-2.7, 3.6, -12.4, 2.3], [2.6, 3.8, -12.6, 2.4], [0, 4.9, -12.8, 2.3], [-7.6, 0.8, -10, 1.8], [8, 0.8, -9.6, 1.9], [0, 2.2, -15.5, 4], [-10.2, 0.4, -8, 1.1], [10.6, 0.4, -7.4, 1.2]]) stone(...q);
  part(P, new THREE.SphereGeometry(2.1, 14, 8).scale(1, 1.15, 0.5), 0x060504, 0, 1.2, -11.3);                                        // the cave's mouth
  const tree = (x, z, h, ry, rx, y = 0) => { const t = [[new THREE.CylinderGeometry(0.1, 0.27, h, 6), 0, h / 2, 0, 0, 0]]; for (let b = 0; b < 5; b++) { const a = R() * 6.3, l = h * (0.2 + R() * 0.18), at = h * (0.5 + b * 0.1); t.push([new THREE.CylinderGeometry(0.02, 0.075, l, 4).translate(0, l / 2, 0), 0, at, 0, a, 0.75 + R() * 0.4]); }
    for (let r = 0; y && r < 6; r++) t.push([new THREE.CylinderGeometry(0.02, 0.09, 1, 4).translate(0, 0.5, 0), 0, 0.05, 0, r * 1.05, 1.9]);
    const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)); for (const [o, a, b, c, yy, zz] of t) { o.applyMatrix4(new THREE.Matrix4().makeRotationZ(zz)).applyMatrix4(new THREE.Matrix4().makeRotationY(yy)).translate(a, b, c); o.applyMatrix4(M); part(P, o, wood, 0, 0, 0); } };
  for (const [x, z, h] of [[-9, -4, 7], [9.5, -3, 8], [-12, 2, 6.5], [12.5, 3, 7], [-7, -13, 8], [7.5, -14, 9], [-14, -7, 7.5], [15, -8, 8]]) tree(x, z, h, R() * 6, (R() - 0.5) * 0.16);
  tree(-5.2, -2.6, 5.5, 1.1, Math.PI / 2 - 0.06, 0.4); tree(6.2, -5, 5, -0.7, Math.PI / 2 - 0.08, 0.4);                              // torn out, roots and all
  const skull = (x, y, z) => { part(P, new THREE.IcosahedronGeometry(0.15, 1).scale(0.85, 1, 1.05), bone, x, y, z); for (const s of [-1, 1]) part(P, box(0.055, 0.055, 0.04), 0x0a0806, x + s * 0.05, y, z + 0.145); part(P, box(0.13, 0.08, 0.1), bone, x, y - 0.13, z + 0.07); };
  for (const [x, z, h] of [[-3.1, -8.3, 2.1], [3.2, -8.4, 2.3], [-5.4, -7, 1.8], [5.6, -7.2, 1.9]]) { part(P, new THREE.CylinderGeometry(0.035, 0.05, h, 5), wood, x, h / 2, z); skull(x, h + 0.08, z); }
  for (let i = 0; i < 6; i++) part(P, new THREE.TorusGeometry(0.42 - Math.abs(i - 2.5) * 0.04, 0.03, 4, 9, Math.PI), bone, 3.4 + i * 0.2, 0.02, -4.4, 0, Math.PI / 2 + 0.2);      // a buffalo's ribs
  for (let i = 0; i < 16; i++) { const x = (R() - 0.5) * 13, z = -8.5 + R() * 6; part(P, new THREE.CylinderGeometry(0.03, 0.03, 0.3 + R() * 0.3, 4), bone, x, 0.05, z, Math.PI / 2, 0, R() * 6); } skull(-1.9, 0.16, -6.9); skull(2, 0.16, -7.4);
  part(P, new THREE.TorusGeometry(0.75, 0.07, 5, 18), wood, -3.6, 0.5, -5.8, -1.1, 0.4); for (let i = 0; i < 4; i++) part(P, box(1.4, 0.06, 0.06).rotateZ(i * Math.PI / 4), wood, -3.6, 0.5, -5.8, -1.1, 0.4);
  g.add(done(P, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, name: 'lair' }))); return g;
}
// ---------------------------------------------------------------- the pyres (chapters 12 and 17)
// Logs laid crosswise in five layers, the lowest in the ground; on it one of the dead under his cloth, with a garland.
function pyre(P, x, z, dead, burnt) {
  const w = burnt ? [0x1b1410, 0x2a1c13] : [0x5a4027, 0x74532f], log = (r, l) => new THREE.CylinderGeometry(r, r, l, 6);
  for (let j = -1; j < 4; j++) for (let i = 0; i < 5; i++) { const o = (i - 2) * 0.34, y = 0.12 + j * 0.23, c = w[(i + j + 2) % 2]; if (j % 2) part(P, log(0.12, 1.75), c, x, y, z + o * 1.25, 0, 0, Math.PI / 2); else part(P, log(0.12, 2.5), c, x + o, y, z, Math.PI / 2); }
  if (!dead) return;
  part(P, new THREE.SphereGeometry(0.3, 8, 5).scale(0.95, 0.6, 3.1), burnt ? 0x6d5a48 : 0xe8dfcb, x, 1.04, z); part(P, new THREE.SphereGeometry(0.14, 7, 5), burnt ? 0x6d5a48 : 0xefe6d2, x, 1.12, z - 0.86); part(P, new THREE.TorusGeometry(0.24, 0.045, 4, 10), 0xd8871c, x, 1.17, z - 0.25, Math.PI / 2 - 0.1);
}
const ROWS = [[0, 0], [0, -8.5], [0, 8.5], [-8.5, -4], [-8, 5], [-9, 13], [-17, 0.5], [-16, 9.5], [-16.5, -8.5]];
// (many small tongues, wide below and narrow above: with a few big ones it was one round ball of light)
const flamesOf = (x, z, k = 1) => [[x, 0.8, z, 0.7, 1.05, 0.95 * k, 4], [x, 1.45 * k, z, 0.4, 0.6, 1.15 * k, 3], [x, 2.2 * k, z, 0.16, 0.25, 1.2 * k, 1.5], [x, 0.25, z, 1, 1.25, 0.5, 2]];
//   burning_pyre: one that burns; burning_pyre_smoky: its smoke lies over the ground beside it (east of it); pyre_with_dead: not lit yet
//   pyre_field: nine of them, the first at the place, the others west of it; pyre_field_burning: all nine burn
function pyres(model) {
  const g = new THREE.Group(), P = [], field = /^pyre_field/.test(model), hot = /burning/.test(model), at = field ? ROWS : [[0, 0]]; at.forEach(([x, z], i) => pyre(P, x, z, field ? i % 4 !== 3 : model === 'pyre_with_dead', hot));
  if (field && !hot) for (let i = 0; i < 14; i++) part(P, new THREE.CylinderGeometry(0.1, 0.11, 1.9, 6), i % 2 ? 0x6b4c2c : 0x54391f, -4.4 + (i % 5) * 0.23 + Math.floor(i / 5) * 0.1, 0.1 + Math.floor(i / 5) * 0.2, -4.5, Math.PI / 2);          // (wood that is still to be laid)
  g.add(done(P, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, name: 'pyres' })));
  if (hot) {
    g.userData.hotAt = at;          // (dangers.js: only so near is it too hot)
    g.add(makeFire(at.flatMap(([x, z], i) => flamesOf(x, z, 0.8 + (i * 5 % 4) * 0.13)), { flames: 45 + 24 * at.length, power: 0.7, smoke: 8 + 3 * at.length, sparks: 12 + 5 * at.length, rise: 17, seed: at.length, glow: at.map(([x, z]) => [x, z, 6.5]) }));
    for (const [x, z] of at.slice(0, 4)) { const o = new THREE.Object3D(); o.position.set(x, 1.4, z); g.add(burns(o, 'fire')); }
  }
  if (/smoky/.test(model)) g.add(makeFire([[4, 0.2, 0, 4.5, 4, 1.1, 1]], { flames: 0, smoke: 30, sparks: 0, rise: 3.2, seed: 3 }));
  return g;
}
// a young tree in a man's fist (line.acts hold: 'tree')
let torn = null;
function tornTree() {
  if (!torn) { const P = [], R = rnd(5); part(P, new THREE.CylinderGeometry(0.045, 0.085, 3, 6), 0x4a3524, 0, 0.7, 0); for (let i = 0; i < 7; i++) { const a = i * 0.9; part(P, new THREE.IcosahedronGeometry(0.3 + R() * 0.16, 0), i % 2 ? 0x4c6a2a : 0x3e5824, Math.sin(a) * 0.32, 1.75 + i * 0.13, Math.cos(a) * 0.32); part(P, new THREE.CylinderGeometry(0.01, 0.035, 0.45, 4), 0x4a3524, Math.sin(a) * 0.14, -0.9, Math.cos(a) * 0.14, Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7); } torn = done(P, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); }
  const o = torn.clone(); o.position.set(-0.34, 1.35, 0.42); o.rotation.set(0.5, 0, 0.35); return o;
}

// A street full of people: 144 of the figures of the stands (onlookers.js crowdFigure: legs under the cloth, a face, arms), standing in four rows in a
// ring of 14.5 to 18 m round the place and looking to its middle; before them stand real ones (folk_groups.js street_front).  One piece of 24 different people,
// laid down six times round the ring: 1 draw, 28,600 triangles.  Most throw up their arms; the vertex shader lets each jump and sway in his own time.
function streetCrowd() {
  const N = 24, TIMES = 6, R = rnd(77), P = [], N3 = [], C3 = [], PH = [], I = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  for (let k = 0; k < N; k++) {
    const row = k % 4, f = crowdFigure(k % 7 === 3 ? 'idle' : 'cheer', (k * 7) % 24, row === 0), a = (k + 0.5 + (R() - 0.5) * 0.6) / N * Math.PI * 2 / TIMES, r = 14.5 + row * 1.05 + R() * 0.4, s = 0.94 + R() * 0.12, l = 0.85 + R() * 0.25, ph = R(), b = P.length / 3;
    m.compose(v.set(Math.sin(a) * r, 0, Math.cos(a) * r), q.setFromAxisAngle(up, a + Math.PI + (R() - 0.5) * 0.5), new THREE.Vector3(s, s, s));
    for (let i = 0; i < f.p.length; i += 3) { v.set(f.p[i], f.p[i + 1], f.p[i + 2]).applyMatrix4(m); P.push(v.x, v.y, v.z); v.set(f.n[i], f.n[i + 1], f.n[i + 2]).applyQuaternion(q); N3.push(v.x, v.y, v.z); C3.push(f.c[i] * l, f.c[i + 1] * l, f.c[i + 2] * l); PH.push(ph); }
    for (const i of f.i) I.push(i + b);
  }
  const geo = new THREE.BufferGeometry(); for (const [n, x, k] of [['position', P, 3], ['normal', N3, 3], ['color', C3, 3], ['ph', PH, 1]]) geo.setAttribute(n, new THREE.Float32BufferAttribute(x, k)); geo.setIndex(I);
  const t = { value: 0 }, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, name: 'street_crowd' });          // (it takes the sky's light too: a plain one had only the sun, and whoever stood against it was black)
  mat.onBeforeCompile = (sh) => { sh.uniforms.uT = t; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ph; uniform float uT;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y += 0.09 * max(0.0, sin(uT * (4.0 + ph * 2.0) + ph * 20.0)) * step(0.35, ph); transformed.x += sin(uT * (0.6 + ph) + ph * 30.0) * 0.035 * transformed.y;`); };
  const o = new THREE.InstancedMesh(geo, mat, TIMES); for (let i = 0; i < TIMES; i++) o.setMatrixAt(i, m.makeRotationY(i / TIMES * Math.PI * 2));
  o.name = 'street_crowd'; o.frustumCulled = false; o.raycast = () => {}; o.onBeforeRender = () => { t.value = (performance.now() / 1000) % 5000; }; return o;
}
// The people in the stands of a contest field (land/towns.js, kind contest: four stands 50 m out, 46 m long, three rows):
// about 390 seated people, 1 draw call, 22,700 triangles; the vertex shader moves them.  glad: they all throw up their arms.
function crowd(glad) {
  const P = [], R = rnd(77), add = (geo, kind, arm, x, y, z, rx = 0, rz = 0) => { part(P, geo, 0xffffff, x, y, z, rx, 0, rz); const g = P[P.length - 1], n = g.attributes.position.count; g.setAttribute('bit', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? arm : kind)), 2)); };
  // a cloth from the waist (or folded legs), a trunk wide at the shoulders (bare or in a cloth), neck and head, hair or a turban, arms
  add(box(0.46, 0.17, 0.52), 1, 0, 0, 0.1, -0.2);
  add(new THREE.CylinderGeometry(0.21, 0.14, 0.46, 5, 1, true).scale(1, 1, 0.62), 3, 0, 0, 0.4, 0);
  add(new THREE.OctahedronGeometry(0.14, 0).scale(0.9, 1.12, 1), 0, 0, 0, 0.86, 0); add(new THREE.SphereGeometry(0.16, 5, 1, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1, 1, 1.08), 2, 0, 0, 0.9, 0.025, 0.22);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.04, 0.05, 0.5, 3, 1, true), 0, 1, s * 0.25, 0.38, -0.05, 0.35, s * 0.12);
  const geo = mergeGeometries(P, false), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = [], tint = [], cap = [], ph = [], c = new THREE.Color();
  const cloth = [0xe9dfca, 0xd9c49a, 0xb5532b, 0xd98a1c, 0x8f2d25, 0x35608c, 0x4f7a4a, 0xe3d6b4, 0x7a4a6a], caps = [0xe9dfca, 0xb03a26, 0xd99a2b, 0x1a1412, 0x1a1412, 0x1a1412];
  const look = () => { c.set(cloth[Math.floor(R() * cloth.length)]); tint.push(c.r, c.g, c.b); c.set(caps[Math.floor(R() * caps.length)]); cap.push(c.r, c.g, c.b); ph.push(R()); };
  for (let side = 0; side < 4; side++) for (let row = 0; row < 3; row++) for (let k = 0; k < 41; k++) {
    if (R() > 0.8) continue; const a = side * Math.PI / 2, x = (k - 20) * 1.08 + (R() - 0.5) * 0.4, z = 48.35 + row * 1.65 + (R() - 0.5) * 0.25, y = [0.91, 1.77, 2.6][row] - 0.02, s = 0.92 + R() * 0.2;
    q.setFromAxisAngle(up, a + (R() - 0.5) * 0.5); at.push(M.clone().compose(new THREE.Vector3(x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)), q, new THREE.Vector3(s, s, s)));
    look();
  }
  geo.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 3)); geo.setAttribute('cap', new THREE.InstancedBufferAttribute(new Float32Array(cap), 3)); geo.setAttribute('ph', new THREE.InstancedBufferAttribute(new Float32Array(ph), 1));
  const t = { value: 0 }, mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, name: 'stand_crowd' });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = t; sh.uniforms.uGlad = { value: glad ? 1 : 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 bit; attribute vec3 tint, cap; attribute float ph; uniform float uT, uGlad;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n{ vec3 skin = vec3(0.23, 0.115, 0.06) * (0.75 + 0.7 * ph); vColor.rgb *= bit.x > 2.5 ? (fract(ph * 7.0) < 0.55 ? skin : tint * 0.92) : bit.x > 1.5 ? cap : bit.x > 0.5 ? tint : skin; }')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { float w = sin(uT * 0.21 + ph * 6.283), up = max(uGlad, smoothstep(0.93, 0.99, w)), b = abs(sin(uT * (4.0 + ph * 2.0) + ph * 20.0));
        if (bit.y > 0.5) { transformed.y += up * (0.42 + 0.1 * b); transformed.x *= 1.0 + 0.5 * up * b; transformed.z += up * 0.1; }
        transformed.y += up * 0.12 * b; float k = sin(uT * (0.6 + ph) + ph * 30.0) * 0.05 * transformed.y; transformed.x += k; }`);
  };
  const m = new THREE.InstancedMesh(geo, mat, at.length); at.forEach((x, i) => m.setMatrixAt(i, x)); m.name = 'stand_crowd'; m.frustumCulled = false; m.raycast = () => {}; m.onBeforeRender = () => { t.value = (performance.now() / 1000) % 5000; }; for (const g of P) g.dispose(); return m;
}

export const BIG = /^lac_house_(new|burning|ashes)$|^wood_on_fire(_\d+)?(_low|_high)?(_t\d+)?$|^drupada_device_(turning|hit|copy)$|^street_crowd$|^baka_lair$|^burning_pyre(_smoky)?$|^pyre_field(_burning)?$|^pyre_with_dead$|^owl_and_crows_roost$/;
// what is wide (a wood on fire, rows of pyres) follows the ground: up(x, z): how much higher it is there than at its place
export function layOn(look, model, up) {
  if (!/^wood_on_fire|^pyre_field/.test(model || '')) return;
  const c = Math.cos(look.rotation.y), n = Math.sin(look.rotation.y), upAt = up; up = (x, z) => upAt(x * c + z * n, z * c - x * n);          // (a line of fire turned with _t143)
  look.traverse((o) => { if (!o.isMesh) { if (o !== look) o.position.y += up(o.position.x, o.position.z); return; } const a = o.geometry.attributes.at || o.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) + up(a.getX(i), a.getZ(i))); a.needsUpdate = true; if (!o.geometry.attributes.at) { o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox(); } });
}
export function bigProp(model) {
  if (!BIG.test(model)) return null;
  if (model === 'owl_and_crows_roost') return owlRoost();
  if (model === 'baka_lair') { const g = lair(); g.name = 'big:' + model; g.userData.big = true; g.userData.mid = [0, 0, -1.5]; return g; }
  if (/pyre/.test(model)) { const g = pyres(model); g.name = 'big:' + model; g.userData.big = true; g.userData.mid = /field/.test(model) ? [-7, 0.4, 2] : [0, 0.6, 0]; return g; }
  if (model === 'street_crowd') { const g = new THREE.Group(); g.add(streetCrowd()); g.name = 'big:' + model; g.userData.big = true; return g; }
  const house = /^lac_house_(\w+)/.exec(model), dev = /^drupada_device_(\w+)/.exec(model), g = dev ? device(dev[1]) : house ? lacHouse(house[1]) : fireFront(Math.min(120, Number((/fire_(\d+)/.exec(model) || [])[1] || 60)), (/_(low|high)/.exec(model) || [])[1]);
  const turn = /^wood_on_fire.*_t(\d+)$/.exec(model); if (turn) g.rotation.y = Number(turn[1]) * Math.PI / 180;          // (_t90: the line runs north and south, _t143 north-west; without it east and west)
  g.name = 'big:' + model; g.userData.big = true; g.userData.mid = house ? [CX, 0, CZ] : dev && dev[1] !== 'copy' ? [0, 0, -9] : [0, 0, 0]; return g;
}
// how far such a thing keeps the cutscene's camera away (line.view of a mission file): [m back, m up, m up of the point looked at, from which side (x, z; else the hero's)]
export function viewOf(model) { return /^lac_house_burning/.test(model) ? [30, 4.5, 4.5] : /^lac_house/.test(model) ? [24, 4, 2.5] : /^wood_on_fire/.test(model) ? [26, 5, 5] : /_sunk_left/.test(model) ? [6.5, 1.9, 0.9, [-0.2, -1]] : /wheel_sunk/.test(model) ? [4.6, 1.5, 0.75] : model === 'owl_and_crows_roost' ? [5.8, -2.6, -0.6, [-0.64, 0.77]] : /under_banyan/.test(model) ? [8, 2.2, 0, [0.35, 1]] : /^pyre_field/.test(model) ? [21, 4, 1.4] : /pyre/.test(model) ? [8, 2.2, 1] : model === 'baka_lair' ? [11, 2.3, 2] : /^drupada_device/.test(model) ? [17, 2.2, 5.6] : [9, 2.6, 1.2]; }

// ---------------------------------------------------------------- a cutscene's line that shows a thing, not a face
// line.view: the id of a prop, a person or a place; the camera stands back from it on the hero's side (view_m metres),
// and comes slowly closer.  line.acts: [{ id, act, target }]: what others do while the line is said.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
//   near: metres; he stands that close to the target from now on (two who wrestle).  side: with his left side to the target (held by the arm); id or target 'hero': the player.  hold: 'tree': a torn-out tree in his fist while the line is said.
export function lineActs(g, line) {
  if (g.tornTrees) { for (const o of g.tornTrees) if (o.parent) o.parent.remove(o); g.tornTrees = null; }
  walkAway(g, line);
  for (const a of (line && line.acts) || []) {
    if (a.id === 'hero') { const hc = g.c.heroControls; if (hc && hc.heroGesture) hc.heroGesture('act_' + a.act, a.seconds || 6); continue; }
    const n = g.npcByMission(a.id); if (!n) continue; const to = a.near && a.target && (a.target === 'hero' ? { pos: g.heroF0() } : g.npcByMission(a.target));
    if (to && to !== n) { const d = n.pos.clone().sub(to.pos).setY(0); if (d.length() < 0.1) d.set(1, 0, 0); g.sys.moveThing(n, g.onGround(to.pos.clone().addScaledVector(d.normalize(), a.near))); n.yaw = Math.atan2(-d.x, -d.z) - (a.side ? Math.PI / 2 : 0); n.faceTarget = a.side ? n.pos.clone().add(V(Math.sin(n.yaw) * 3, 0, Math.cos(n.yaw) * 3)) : n.faceTarget; if (n.obj) n.obj.rotation.y = n.yaw; if (a.target === 'hero') g.state.yaw = Math.atan2(d.x, d.z); }
    if (a.hold === 'tree' && n.obj) { const o = tornTree(); o.scale.setScalar(tallness(n.npcId)); o.position.multiplyScalar(tallness(n.npcId)); n.obj.add(o); (g.tornTrees = g.tornTrees || []).push(o); }
    if (a.run) { n.task = 'flee'; n.path = null; }          // run: true: away from the hero, from now on
    g.acting.perform(n.id, a.act, { target: a.target, seconds: a.seconds || 6 });
  }
  acts([...((line && line.acts) || []).map((a) => a.id), line && line.view].filter(Boolean).map((id) => (id === 'hero' ? g.c.hero : g.npcByMission(id))).filter(Boolean));          // (they are whole in the picture, render/crowd.js)
}
// "view" with the shot "two": he who speaks in front, turned half to us, and small behind him the one he speaks of ("Look. The
// bow is up."): from the side where nothing is before his face
function before(g, w, n) {
  if (!n || !n.pos) return null; const S = w.speaker;
  if (!w.view) {
    const out = S.pos.clone().sub(n.pos).setY(0).normalize(), a0 = Math.atan2(out.x, out.z), up = V(0, g.face(S).y - g.sceneOf(S.pos).y, 0); let first = null;
    for (const s of [1, -1]) for (const a of [0.24, 0.12, 0.4]) for (const m of [2.1, 2.7]) { if (w.view) break;
      const cam = S.pos.clone().add(V(Math.sin(a0 + s * a) * m, up.y + 0.55, Math.cos(a0 + s * a) * m)), look = S.pos.clone().add(up).add(V(Math.cos(a0) * s * 0.45, -0.12, -Math.sin(a0) * s * 0.45)), v = { cam, look, yaw: a0 - s * 0.75, t: performance.now() }; first = first || v;
      if (openTo(g, g.sceneOf(cam), g.sceneOf(look), 0.3) && !viewFault(g, g.sceneOf(cam), S, true)) w.view = v; }
    w.view = w.view || first; S.yaw = w.view.yaw; S.faceTarget = S.pos.clone().add(V(Math.sin(S.yaw) * 4, 0, Math.cos(S.yaw) * 4));
  }
  const k = 0.07 * Math.min(1, (performance.now() - w.view.t) / 7000); return { pos: g.sceneOf(w.view.cam.clone().lerp(w.view.look, k)), look: g.sceneOf(w.view.look) };
}
// the sides of the picture (angles from his front, the best first) with the sun taken into account: s points to it; pure, for the test.  At night and with the sun overhead as they are
export function lit(sides, front, s) {
  const h = s ? Math.hypot(s.x, s.z) : 0; if (!s || s.y < -0.05 || s.y > 0.97 || h < 1e-3) return sides; const all = [...sides, 1.9, -1.9];
  return all.map((a, i) => [a, i * 0.22 + 3 * Math.max(0, -0.15 - (s.x * Math.sin(front + a) + s.z * Math.cos(front + a)) / h)]).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
}
// one who rides or stands on a car: his face at its own height, from beside the team, not over the horses' backs
function aboardView(g, n, m) {
  const O = g.sceneOf(V()), F = g.face(n).sub(O), look = F.clone().add(V(0, -0.34, 0)), a0 = (n.yaw || 0) + n.rig.root.rotation.y; let first = null;
  // (first the side from which one looks past him to where the player stands: there is his line, the camp, the people; from the other the field is empty)
  const H = g.heroF0().sub(F), past = Math.sin(a0 + 0.8) * H.x + Math.cos(a0 + 0.8) * H.z > Math.sin(a0 - 0.8) * H.x + Math.cos(a0 - 0.8) * H.z ? -1 : 1;
  // (but not against the sun when another side has it beside or behind the lens: Arjuna and Krishna stood there dark, and the white horses were black)
  const s = g.c && g.c.looks && g.c.looks.sunDir;
  for (const far of [1, 0.8]) for (const high of [0.05, 0.7]) for (const a of lit([0.8, -0.8, 1.15, -1.15, 0.45, -0.45, 1.5, -1.5, 0.1].map((x) => x * past), a0, s)) {
    const cam = look.clone().add(V(Math.sin(a0 + a) * m * far, high, Math.cos(a0 + a) * m * far)), c = g.sceneOf(cam), v = { cam, look, t: performance.now() }; first = first || v;
    if (openTo(g, c, g.sceneOf(look), 0.45) && !viewFault(g, c, n, true) && !beastFills(g, c, g.sceneOf(look))) return v; }
  return first;
}
export function viewShot(g, w) {
  if (w.about) return null;          // the storyteller tells of a person: his face (scene_shot.js aboutOf)
  const conv = g.def.dialogue.find((d) => d.id === w.e.conversation), line = conv && conv.lines[w.e.index]; if (line && (line.file || lastWords(g, w.e.conversation))) return awayShot(g); if (!line || !line.view) return null;
  const told = line.speaker === 'narrator' && line.shot === 'two';          // (the storyteller's line with "two": the person of view and the beast beside him, both in one picture: the mare over her rider)
  if (line.shot === 'two' && !told && w.speaker && w.speaker !== 'hero') return before(g, w, g.npcByMission(line.view));
  if (w.view && w.view.of && w.view.of.gone) w.view = null;          // (another body lies there now: Bhishma came off his car onto the arrows)
  if (!w.view) {
    const n = g.npcByMission(line.view), p = n ? null : [...g.props.values()].find((x) => x.localId === line.view), km = n || p ? null : g.location(line.view); const at = n ? n.pos : p ? p.pos : km ? g.onGround(g.kmToF0(km)) : null; if (!at) return null;
    if (n && n.arrowBed) { w.view = { ...bedView(g, n), of: n, t: performance.now() }; return viewShot(g, w); }          // Bhishma on his arrows: the pillow, the spring
    if (n && n.rig && (n.rideOn || n.mountObj)) { w.view = aboardView(g, n, line.view_m || 3.6); w.view.of = n; return viewShot(g, w); }
    const mid = p && p.look && p.look.userData.mid; const c = at.clone(); if (mid) c.add(V(...mid)); const dog = n && n.animalObj && /_dog|dog_/.test(n.npcId || ''), low = dog || (!!n && smallBeast(n)), [back, up, look, side] = dog ? [2.6, 1.1, 0.5] : low ? [1.9, 0.75, 0.15] : n ? (liesThere(n) ? [4.2, 1.7, 0.4] : [4.2, 1.9, 1.1]) : viewOf(p ? p.model : ''); const m = line.view_m || back;
    const far = (x) => Math.hypot(x.pos.x - at.x, x.pos.z - at.z), o = told && n ? [...g.npcs.values()].filter((x) => x !== n && x.animalObj && !x.gone && x.pos && far(x) < 6).sort((x, y) => far(x) - far(y))[0] : null;
    const to = o && o.pos.clone().sub(at).setY(0); if (to) { c.addScaledVector(to, 0.5); c.y = at.y; }          // (from the side, with the player beyond them, not before them)
    const d = g.heroF0().sub(c).setY(0); if (to && to.length() > 0.5) { const past = d.x * to.z - d.z * to.x > 0 ? -1 : 1; d.set(to.z * past, 0, -to.x * past); } else if (dog) d.set(Math.sin(n.yaw + 0.8), 0, Math.cos(n.yaw + 0.8)); else if (side) d.set(side[0], 0, side[1]); else if (d.length() < 2 || mid) d.set(0.45, 0, 1); d.normalize(); const eye = c.clone().add(V(0, look, 0));
    const from = (a, high = 0) => { const cam = c.clone().add(d.clone().applyAxisAngle(V(0, 1, 0), a).multiplyScalar(m)); const gy = g.ground(cam); cam.y = Math.max(c.y + up * Math.max(0.6, m / back), (gy ?? c.y) + (dog ? 0.9 : low ? 0.35 : 1.5)) + high; return cam; };
    // a person or a beast: past the pillar of a hall, from where nobody stands between; round it on the hero's side first, then
    // from higher up; a person not from behind.  Is no side free, the first that is open, as before
    const near = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1], round = [...near, 1.6, -1.6, 2.2, -2.2, Math.PI], ways = n ? [[near, 0], [round, 0], [round, 1.1]].flatMap(([l, high]) => l.map((a) => [a, high])) : [];
    const front = (a) => { const v = d.clone().applyAxisAngle(V(0, 1, 0), a), y = Math.atan2(v.x, v.z) - (n.yaw || 0) - ((n.rig && n.rig.root.rotation.y) || 0); return n.animalObj || Math.abs(Math.atan2(Math.sin(y), Math.cos(y))) < 1.6; };
    const free = (nice) => ways.find(([a, high], i) => (i < near.length || front(a)) && openTo(g, g.sceneOf(from(a, high)), g.sceneOf(eye), 0.45) && !viewFault(g, g.sceneOf(from(a, high)), n, nice) && !(o && viewFault(g, g.sceneOf(from(a, high)), o, nice)));
    // a thing: from the hero's side (or its own); does somebody or a beast stand before it there, from the first side where nobody does
    const clear = ([a, high]) => { const C = g.sceneOf(from(a, high)), E = g.sceneOf(eye), L = E.clone().sub(C), len = L.length(); L.divideScalar(len); return openTo(g, C, E, 0.45) && !beastFills(g, C, E) && !['hero', ...g.npcs.values()].some((x) => { if (x !== 'hero' && (x.gone || !x.loaded || !x.pos)) return false;
      const q = (x === 'hero' ? g.sceneOf(g.heroF0()) : g.sceneOf(x.pos)).sub(C), t = q.x * L.x + q.z * L.z, away = Math.abs(q.x * L.z - q.z * L.x); return t > -0.4 && t < len * 0.9 && away < 0.5 + t * 0.2; }); };
    const turn = p && !side && [[near, 0], [[1.6, -1.6, 2.2, -2.2, Math.PI], 0], [[...near, 1.6, -1.6, 2.2, -2.2, Math.PI], 1.1]].flatMap(([l, high]) => l.map((a) => [a, high])).find(clear);
    const way = (n && (free(true) || free(false) || ways.slice(0, near.length).find(([a]) => openTo(g, g.sceneOf(from(a)), g.sceneOf(eye), 0.45)))) || turn || [0, 0];
    // (a place: the player does not stand before the camera with his shield, it goes round him)
    if (!n && !p) { const h = g.heroF0(), covers = (a) => { const e = from(a).sub(eye).setY(0), L = e.length(), q = h.clone().sub(eye).setY(0), t = q.dot(e) / L; return t > 0.5 && t < L + 1 && Math.abs(q.x * e.z - q.z * e.x) / L < Math.max(1.1, t * 0.2); };
      const a = [...round, 0.5, -0.5].sort((x, y) => Math.abs(x) - Math.abs(y)).find((x) => !covers(x) && openTo(g, g.sceneOf(from(x)), g.sceneOf(eye), 0.45)); if (a) way[0] = a; }
    w.view = { cam: from(...way), look: eye, of: n, t: performance.now() }; if (p && p.look && p.look.userData.seen) p.look.userData.seen(performance.now(), g.runner.dialogue.seconds({ lines: [line] }, g.runner.ctx));          // (what waits for the eyes: the owl)
  }
  const k = 1 - 0.1 * Math.min(1, (performance.now() - w.view.t) / 7000); const pos = g.sceneOf(w.view.look.clone().lerp(w.view.cam, k));
  if (line.shake) { const t = performance.now() / 1000, b = Math.max(0, Math.sin(t * 2.6)) ** 6 * 0.13; pos.y += Math.sin(t * 47) * b; pos.x += Math.sin(t * 39) * b; }      // line.shake: the earth shakes
  return { pos, look: g.sceneOf(w.view.look) };
}
// people of the epic who are bigger than others: Baka, the forest chief who eats a cart of rice
const TALL = { npc_baka: 1.42 };
export const tallness = (npcId) => TALL[npcId] || 1;
