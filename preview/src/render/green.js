// The plants of the open land (src/land): grass in tufts and patches (short where herds graze, tall and dry, green by the
// water), flowers, low bushes, thorn scrub and tussocks in the desert, munja, kasa and rushes along the rivers, lotus on
// still water, leaves under the forest, stones.  Only plants of north India, painted here by code (green_paint.js); no
// outside pictures.  The built tiles keep their own plants (groundlife.js); ours reach a little way into them, thinner
// and thinner, so the seam does not show.
//
//   where     green_place.js: a cell of the ground (8 m for the small things, 25 m for bushes and rocks) is filled from a
//             seed made of its place, so the same place always has the same plants, whichever way he comes
//   when      a few cells a frame, the nearest first, inside a time limit (BUDGET); each plant has its own distance at
//             which it has sunk into the ground, so the land gets thinner bit by bit and shows no ring
//   drawn     at most four draws: tufts, bushes, things lying flat, stones.  Only the cells in the picture (and a little
//             round it) are handed to the GPU, again when he has turned or moved some way, not every frame
//   moving    the town grass's wind and gust; blades bend away from his feet, his horse and his chariot and rise again
//             behind him; tall ones sink between the camera and him and round a mission's marker
//
// Used by one import and one call a frame in main.js.  ?green=0: without.  Nothing in src/land knows of it.
import * as THREE from 'three';
import { greenTexture } from './green_paint.js';
import { GreenPlace, F_IN } from './green_place.js';

// how much, by the tier (quality.js): r: reach of the grass (m), n: tufts tried in an 8 m cell, big: reach of bushes and
// rocks (m), m: how many of them tried in a 25 m cell, flat: how many lying things, ms: our time a frame while filling
const LEVELS = {
  phone: { r: 68, n: 140, big: 160, m: 25, flat: 22, stone: 6, ms: 0.9 },
  low1: { r: 46, n: 120, big: 115, m: 21, flat: 14, stone: 4, ms: 0.7 },        // balanced, weak phones
  battery: { r: 38, n: 100, big: 95, m: 18, flat: 8, stone: 3, ms: 0.6 },
  lite: { r: 0, n: 0, big: 80, m: 14, flat: 0, stone: 0, ms: 0.5 },               // 3 GB phones: no grass (as in the towns)
  low: { r: 64, n: 160, big: 150, m: 27, flat: 20, stone: 6, ms: 1.5 },
  medium: { r: 96, n: 250, big: 230, m: 36, flat: 30, stone: 8, ms: 1.6 },
  high: { r: 120, n: 330, big: 300, m: 42, flat: 34, stone: 9, ms: 1.8 },
};
export function levelOf(T) {
  if (T.phone) return T.battery && !(T.grass && T.grass.off) ? 'battery' : T.step === 2 || (T.grass && T.grass.off) ? 'lite' : T.step === 1 ? 'low1' : 'phone';
  return T.battery ? 'low1' : LEVELS[T.name] ? T.name : 'low';
}
export const TUFT = 0, BUSH = 1, FLAT = 2, STONE = 3;
const NAMES = ['tuft', 'bush', 'flat', 'stone'];

// ---------------------------------------------------------------- shapes (1 m wide and high, standing on 0)
function build(quads) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const q of quads) { const b = pos.length / 3; for (const v of q) { pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); uv.push(v[6], v[7]); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
// three upright pictures that cross off the middle (no star seen from above)
function tuftShape() {
  const Q = [];
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI + 0.2, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, ox = -s * 0.24, oz = c * 0.24; Q.push([[-c + ox, 0, -s + oz, 0, 1, 0, 0, 0], [c + ox, 0, s + oz, 0, 1, 0, 1, 0], [c + ox, 1, s + oz, 0, 1, 0, 1, 1], [-c + ox, 1, -s + oz, 0, 1, 0, 0, 1]]); }
  return build(Q);
}
// a bush: leafy pictures leaning out from its middle at many slants, lit as a round thing
function bushShape() {
  const Q = [];
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + 0.4, up = k < 4 ? 0 : 0.26, out = k < 4 ? 0.17 : 0.08, w = k < 4 ? 0.36 : 0.33, h = k < 4 ? 0.7 : 0.72, lean = k < 4 ? 0.3 : 0.14;
    const cx = Math.cos(a) * out, cz = Math.sin(a) * out, t = a + Math.PI / 2 + (k % 2 ? 0.5 : -0.4), c = Math.cos(t) * w, s = Math.sin(t) * w, lx = Math.cos(a) * lean, lz = Math.sin(a) * lean;
    const V = (sx, y) => { const x = cx + sx * c + lx * y, z = cz + sx * s + lz * y, py = up + y * h, l = Math.hypot(x * 1.5, py + 0.1, z * 1.5) || 1; return [x, py, z, (x * 1.5) / l, (py + 0.35) / l, (z * 1.5) / l, sx < 0 ? 0 : 1, y]; };
    Q.push([V(-1, 0), V(1, 0), V(1, 1), V(-1, 1)]);
  }
  return build(Q);
}
function flatShape() { return build([[[-0.5, 0, 0.5, 0, 1, 0, 0, 0], [0.5, 0, 0.5, 0, 1, 0, 1, 0], [0.5, 0, -0.5, 0, 1, 0, 1, 1], [-0.5, 0, -0.5, 0, 1, 0, 0, 1]]]); }
function stoneShape() {
  const s = new THREE.IcosahedronGeometry(0.5, 0), p = s.attributes.position;
  // the same corner moves the same way in each of its faces
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.2 * Math.sin(x * 9 + y * 5 + z * 7); p.setXYZ(i, x * k, y * k * 0.72 + 0.12, z * k * 0.86); }
  s.computeVertexNormals(); const g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, s.attributes[k]);
  return g;
}

// ---------------------------------------------------------------- the shader parts
// gA: x, y, z (scene), 24 bits: turn, the ground's slope east and south; gB: width, height, kind + 32 x fade (m), colour
const HEAD = /* glsl */ `
attribute vec4 gA;
attribute vec4 gB;
uniform float uTime;
uniform vec4 uGust;
uniform vec2 uGustO;
uniform vec4 uPush[4];
uniform vec4 uKeep;
uniform vec3 uHero;
varying vec3 vTint;
vec3 gPos; vec3 gNrm; float gKind;
void gPlace(vec3 p, vec3 n) {
  float pk = gA.w, yaw = mod(pk, 256.0) * 0.0245437; pk = floor(pk / 256.0);
  vec2 slope = vec2(mod(pk, 256.0), floor(pk / 256.0)) / 127.5 - 1.0;
  gKind = mod(gB.z, 32.0); float fade = floor(gB.z / 32.0), c = gB.w;
  vec3 tint = vec3(mod(c, 256.0), mod(floor(c / 256.0), 256.0), floor(c / 65536.0)) / 255.0; tint *= tint;
  float d = distance(gA.xz, cameraPosition.xz), cy = cos(yaw), sy = sin(yaw), W = gB.x, H = gB.y;
  float grow = 1.0 - smoothstep(fade * ${F_IN.toFixed(2)}, fade, d);
  W *= mix(1.0, 1.35, smoothstep(12.0, 60.0, d));
  p.xz = vec2(cy * p.x + sy * p.z, cy * p.z - sy * p.x); n.xz = vec2(cy * n.x + sy * n.z, cy * n.z - sy * n.x);
`;
const STAND = /* glsl */ `
  float tall = smoothstep(0.55, 1.0, H);
  // nothing in front of the lens; tall ones lower between the camera and him, and round the marker of a mission
  grow *= mix(smoothstep(0.35, 1.1, d), smoothstep(1.0, 3.2, d), tall);
  vec2 ch = uHero.xy - cameraPosition.xz; float st = clamp(dot(gA.xz - cameraPosition.xz, ch) / max(dot(ch, ch), 0.01), 0.0, 1.0);
  float sd = distance(gA.xz, cameraPosition.xz + ch * st);
  H *= 1.0 - tall * 0.72 * uHero.z * (1.0 - smoothstep(0.9, 2.4, sd));
  H *= 1.0 - tall * 0.75 * (1.0 - smoothstep(uKeep.z, uKeep.z + 5.0, distance(gA.xz, uKeep.xy))) * uKeep.w;
  float hh = p.y * H * grow;
  gPos = vec3(p.x * W * grow, hh, p.z * W * grow);
  gPos.y += dot(slope, gPos.xz) * (1.0 - 0.6 * p.y);
  // the wind, as on the town's grass
  float lift = pow(max(p.y, 0.0), 1.5), soft = SOFT * min(H, 1.1);
  float gst = 0.6 + 0.4 * sin(uTime * 0.35 + gA.x * 0.02);
  float w = sin(uTime * 1.9 + gA.x * 0.31 + gA.z * 0.23) + 0.45 * sin(uTime * 3.7 + gA.x * 0.83 - gA.z * 0.61);
  vec2 bend = vec2(w, 0.5 * w) * 0.085 * gst * soft;
  // away from his feet, the horse, the chariot
  vec2 push = vec2(0.0);
  for (int i = 0; i < 4; i++) { vec2 dv = gA.xz - uPush[i].xy; float l = length(dv); push += dv / max(l, 0.08) * uPush[i].w * (1.0 - smoothstep(uPush[i].z * 0.35, uPush[i].z, l)); }
  float pl = length(push); if (pl > 1.0) { push /= pl; pl = 1.0; }
  bend += push * H * 0.75 * mix(1.0, SOFT, 0.5);
  gPos.y *= 1.0 - 0.6 * pl * mix(0.45, 1.0, SOFT);
  gPos.xz += bend * lift * grow;
  if (uGust.z > 0.0) {
    vec2 rel = gA.xz - uGustO; float al = dot(rel, uGust.xy), lat = abs(rel.x * uGust.y - rel.y * uGust.x);
    float wv = exp(-pow((al - uGust.w) / 7.0, 2.0)) * (1.0 - smoothstep(10.0, 26.0, lat)) * step(-6.0, al);
    gPos.xz += uGust.xy * (uGust.z * wv * hh * 1.3); gPos.y -= uGust.z * wv * hh * 0.3;
  }
`;
const LIE = /* glsl */ `
  gPos = vec3(p.x * W, 0.0, p.z * W) * grow; gPos.y = dot(slope, gPos.xz) + LIFT;
`;
const ROCK = /* glsl */ `
  gPos = vec3(p.x * W, p.y * H, p.z * W) * grow; gPos.y += dot(slope, gPos.xz);
`;
const UV = /* glsl */ `
#ifdef USE_MAP
{
  // the picture's place on the sheet: eight tall ones above, two rows of eight below
  float k = gKind; vec2 q = clamp(uv, 0.012, 0.988);
  vMapUv = k < 8.0 ? vec2((k + q.x) / 8.0, 0.5 + q.y * 0.5) : vec2((mod(k, 8.0) + q.x) / 8.0, (k < 16.0 ? 0.25 : 0.0) + q.y * 0.25);
}
#endif
`;

const _q = new THREE.Vector3(), _f = new THREE.Vector3(), _m4 = new THREE.Matrix4();

export class Green {
  // o: { scene, camera, state, tier() (looks.T), renderer, game(), ctl() }
  constructor(o) {
    Object.assign(this, { camera: o.camera, state: o.state, tier: o.tier, renderer: o.renderer, game: o.game, ctl: o.ctl });
    this.group = new THREE.Group(); this.group.name = 'green'; o.scene.add(this.group);
    this.u = { uTime: { value: 0 }, uGust: { value: new THREE.Vector4(1, 0, 0, 0) }, uGustO: { value: new THREE.Vector2() }, uKeep: { value: new THREE.Vector4(0, 0, 0, 0) }, uHero: { value: new THREE.Vector3() },
      uPush: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 0)) } };
    const map = greenTexture();
    this.mats = [this.material('tuft', map, STAND, { SOFT: '1.0' }), this.material('bush', map, STAND, { SOFT: '0.35' }), this.material('flat', map, LIE, { LIFT: '0.035' }), this.material('stone', null, ROCK, {})];
    this.shapes = [tuftShape(), bushShape(), flatShape(), stoneShape()];
    this.tris = [6, 14, 2, 20];
    this.meshes = this.shapes.map((g, k) => { const m = new THREE.Mesh(g, this.mats[k]); m.name = 'green_' + NAMES[k]; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; this.group.add(m); return m; });
    this.place = null; this.level = ''; this.t = 0; this.young = false; this.at = { x: NaN, z: NaN }; this.sig = ''; this.keepT = 0; this.trailT = 0;
    this.shown = [0, 0, 0, 0]; this.stats = { n: 0, ms: 0, max: 0, fill: 0, fillMax: 0, cells: 0, uploads: 0, up: 0 }; this.on = true;
    this.trail = new Float32Array(3 * 3); this.last = { x: NaN, z: NaN, fx: 0, fy: 0, fz: 0, ox: NaN, oy: NaN }; this.fr = new THREE.Frustum(); this.sph = new THREE.Sphere();
    this.size([64, 64, 64, 64]);
  }
  material(name, map, body, defs) {
    const m = new THREE.MeshStandardMaterial({ map, alphaTest: map ? 0.4 : 0, side: map ? THREE.DoubleSide : THREE.FrontSide, roughness: 0.95, metalness: 0, flatShading: !map });
    m.name = 'green_' + name; if (name === 'flat') { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }
    const D = Object.entries(defs).map(([k, v]) => `#define ${k} ${v}`).join('\n');
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${D}\n${HEAD}\n${body}\n  gNrm = normalize(n + vec3(-slope.x, ${name === 'bush' ? '0.7' : '0.0'}, -slope.y));\n  vTint = tint * ${name === 'tuft' ? 'mix(0.5, 1.12, p.y)' : name === 'bush' ? 'mix(0.55, 1.1, p.y)' : '1.0'};\n}`)
        .replace('#include <uv_vertex>', 'gPlace(position, normal);\n#include <uv_vertex>\n' + UV)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = gNrm;')
        .replace('#include <begin_vertex>', 'vec3 transformed = gA.xyz + gPos;');
      let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;').replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vTint;');
      if (map) {
        // thin blades keep their mass far off (the small steps of the picture blur them away), both sides lit as the ground
        f = f.replace('#include <alphatest_fragment>', `{ vec2 tx = vMapUv * vec2(1024.0, 512.0); vec2 dx = dFdx(tx), dy = dFdy(tx); float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))); diffuseColor.a *= 1.0 + lod * 0.34; }\n#include <alphatest_fragment>`)
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );')
          // leaves let some of the sun through: against the light they glow a little, they are not black
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += BRDF_Lambert( material.diffuseColor ) * directionalLights[ 0 ].color * ( ${name === 'flat' ? '0.0' : '0.3'} * ( 1.0 - saturate( dot( normal, directionalLights[ 0 ].direction ) ) ) );
#endif`);
      }
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'green-' + name;
    return m;
  }
  // room for so many of each on the GPU
  size(caps) {
    this.caps = caps; this.bufs = caps.map((n, k) => {
      const b = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 8), 8, 1); b.setUsage(THREE.DynamicDrawUsage); const g = this.shapes[k]; g.dispose();
      g.setAttribute('gA', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('gB', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = 0; return b;
    });
  }
  // a tier, a step or the battery saver: how much there is
  setLevel(name) {
    this.level = name; const L = (this.L = LEVELS[name]); if (!this.place) return;
    this.place.setLevel(L);
    const see = 0.5, a = Math.PI * L.r * L.r / 64, b = Math.PI * L.big * L.big / 625;
    this.size([Math.min(26000, Math.ceil(a * L.n * 0.42 * see + b * L.m * 0.5 * see) + 300), Math.ceil(b * L.m * 0.55 * see) + 60, Math.ceil(a * L.flat * 0.5 * see) + 60, Math.ceil(a * L.stone * 0.4 * see + b * L.m * 0.4 * see) + 60]);
    this.dirty = true;
  }
  show(on) { this.on = on; this.group.visible = on; }

  // under the loading screen: the fields' plots read off the chip, the ground round him filled
  prepare(world, pos) {
    if (!world.land || !this.on) return; this.setLevel(levelOf(this.tier())); this.place = new GreenPlace(world, this.renderer); this.setLevel(this.level);
    this.place.fill(pos.x + world.origin.x * 1000, pos.z - world.origin.y * 1000, 0, 400); for (const Y of this.place.layers) for (const c of Y.cells) c.born = -1;
  }

  // once a frame, after the land's own turn
  update(dt, world, ground) {
    const land = world.land; if (!land || !this.on) return;
    const t0 = performance.now(), want = levelOf(this.tier()), S = this.stats;
    if (!this.place) { this.place = new GreenPlace(world, this.renderer); this.level = ''; }
    if (want !== this.level) this.setLevel(want);
    const cam = this.camera.position, O = world.origin, u = this.u;
    this.t += dt; u.uTime.value = this.t;
    if (ground && ground.mats) { const g = ground.mats.grass.userData.uniforms; u.uTime.value = g.uTime.value; u.uGust.value.copy(g.uGust.value); u.uGustO.value.copy(g.uGustO.value); }
    this.hero(dt);
    // fill the ground round the camera (not from high up)
    const cx = cam.x + O.x * 1000, cz = cam.z - O.y * 1000, high = cam.y - this.state.pos.y > 60;
    const f0 = performance.now(); let made = 0; if (!high) {
      // (more after a long frame, and after a jump, while the ground right round him is still empty)
      made = this.place.fill(cx, cz, this.t, this.place.bare < 35 ? 3.2 : Math.min(3, this.L.ms * Math.max(1, dt * 30)));
    }
    const f1 = performance.now();
    if (made) { this.dirty = true; S.cells += made; }
    S.fill += f1 - f0; S.fillMax = Math.max(S.fillMax, f1 - f0);
    // hand over what is in the picture when he turned 6 degrees or moved 2 m, when cells came in and while they grow
    this.camera.getWorldDirection(_f); const l = this.last, moved = Math.hypot(cx - l.x, cz - l.z);
    if (this.dirty || this.young || O.x !== l.ox || O.y !== l.oy || !(moved < 2) || _f.x * l.fx + _f.y * l.fy + _f.z * l.fz < 0.9945) {
      l.x = cx; l.z = cz; l.fx = _f.x; l.fy = _f.y; l.fz = _f.z; l.ox = O.x; l.oy = O.y; this.dirty = false; const a = performance.now(); this.collect(cx, cz, O); S.up += performance.now() - a; S.uploads++;
    }
    const ms = performance.now() - t0; S.n++; S.ms += ms; if (ms > S.max) S.max = ms;
  }
  // what bends the grass: he (or his horse, his chariot) and three places he left a moment ago
  hero(dt) {
    const p = this.state.pos, u = this.u, P = u.uPush.value, T = this.trail, m = this.ctl && this.ctl() && this.ctl().mount, g = this.game && this.game();
    const r = m && m.driving ? 2.3 : m && m.riding ? 1.5 : 0.85, v = this.state.speed || 0, step = Math.max(0.12, Math.min(0.4, (r * 0.8) / Math.max(v, 0.5)));
    P[0].set(p.x, p.z, r, 1);
    if ((this.trailT -= dt) <= 0) { this.trailT = step; T.copyWithin(3, 0, 6); T[0] = p.x; T[1] = p.z; T[2] = r; }
    for (let i = 0; i < 3; i++) P[i + 1].set(T[i * 3], T[i * 3 + 1], T[i * 3 + 2] || 1, T[i * 3 + 2] ? Math.max(0, 1 - 0.27 * (i + (step - this.trailT) / step)) : 0);
    const eye = !!(g && g.cine); u.uHero.value.set(p.x, p.z, eye ? 0 : 1);
    if ((this.keepT -= dt) > 0) return; this.keepT = 0.4;
    // the nearest marker of a mission: tall plants sink round it
    let best = 1e9; u.uKeep.value.w = 0;
    if (g && g.markers) for (const k of g.markers.values()) { const x = k.position.x + g.root.position.x, z = k.position.z + g.root.position.z, d = (x - p.x) ** 2 + (z - p.z) ** 2; if (d < best && d < 200 * 200) { best = d; const a = k.userData.area; u.uKeep.value.set(x, z, Math.max(3, a ? a.children[0].scale.x : 3), 1); } }
  }
  // the floating origin moved: the trail with it
  shift(d) { for (let i = 0; i < 3; i++) { this.trail[i * 3] += d.x; this.trail[i * 3 + 1] += d.z; } }

  // the plants of the cells in the picture and a little round it, one after the other
  collect(cx, cz, O) {
    const cam = this.camera; cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(_m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const N = this.shown; N[0] = N[1] = N[2] = N[3] = 0; this.young = false; this.full = false;
    const ox = O.x * 1000, oz = -O.y * 1000;
    for (const Y of this.place.layers) {
      if (!Y.R) continue; const half = Y.size / 2;
      for (const c of Y.cells) {
        if (!c.ok || !c.total) continue;
        const x = c.i * Y.size + half, z = c.j * Y.size + half, d = Math.hypot(x - cx, z - cz), near = Math.max(0, d - half * 1.42); if (near > Y.R) continue;
        _q.set(x - ox, c.y, z - oz); this.sph.center.copy(_q); this.sph.radius = half * 1.42 + c.up + 2.2 + d * 0.12; if (!this.fr.intersectsSphere(this.sph)) continue;
        let g = 1; if (c.born >= 0) { const a = (this.t - c.born) / 0.7; if (a < 1) { g = a * a * (3 - 2 * a); this.young = true; } else c.born = -1; }
        const B = c.buf, dx = c.i * Y.size - ox, dz = c.j * Y.size - oz;
        for (let k = 0; k < 4; k++) {
          const n = c.n[k]; if (!n) continue; const out = this.bufs[k].array, cap = this.caps[k]; let o = N[k] * 8, q = c.off[k] * 8, m = N[k];
          for (let i = 0; i < n; i++, q += 8) {
            if (B[q + 6] < near * 32) { if (Y.sorted && k === 0) break; continue; }            // (sunk into the ground this far off; the rest of the list still sooner)
            if (m >= cap) { this.full = true; break; }
            out[o] = B[q] + dx; out[o + 1] = B[q + 1]; out[o + 2] = B[q + 2] + dz; out[o + 3] = B[q + 3]; out[o + 4] = B[q + 4] * g; out[o + 5] = B[q + 5] * g; out[o + 6] = B[q + 6]; out[o + 7] = B[q + 7]; o += 8; m++;
          }
          N[k] = m;
        }
      }
    }
    for (let k = 0; k < 4; k++) {
      const b = this.bufs[k], M = this.meshes[k]; this.shapes[k].instanceCount = N[k]; M.visible = N[k] > 0;
      if (N[k]) { b.clearUpdateRanges(); b.addUpdateRange(0, N[k] * 8); b.needsUpdate = true; }
    }
  }

  testApi() {
    return {
      green: this,
      state: () => { const S = this.stats; let tris = 0, draws = 0; this.shown.forEach((n, k) => { tris += n * this.tris[k]; if (n) draws++; });
        return { level: this.level, shown: Object.fromEntries(NAMES.map((n, k) => [n, this.shown[k]])), draws, tris, caps: this.caps, full: !!this.full, frames: S.n, ms: +(S.ms / Math.max(1, S.n)).toFixed(3), max: +S.max.toFixed(2), fill: +(S.fill / Math.max(1, S.n)).toFixed(3), fillMax: +S.fillMax.toFixed(2), collect: +(S.up / Math.max(1, S.uploads)).toFixed(3), uploads: S.uploads, cells: S.cells, cellMs: +(S.fill / Math.max(1, S.cells)).toFixed(3), left: this.place ? this.place.left(this.last.x, this.last.z) : -1, holes: this.place && this.place.layers[0].R ? this.place.holes(48) : 0, plots: this.place ? this.place.plots.why : '' }; },
      reset: () => { Object.assign(this.stats, { n: 0, ms: 0, max: 0, fill: 0, fillMax: 0, cells: 0, uploads: 0, up: 0 }); },
      show: (on) => this.show(on),
      // every plant within r m of a point (absolute metres): [draw, x, z, y, width, height, kind]
      list: (x, z, r) => this.place.list(x, z, r),
    };
  }
}
