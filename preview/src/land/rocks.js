// The rocks of the hills (plan 27, 5.2; package M5): round boulders, broken blocks, tall stacks and slabs of cliff, on the hills of forms.js and here and there in
// the rocky lands (Matsya, the Siwalik).  Where each lies: rock_places.js, worked out in the land worker.
// All are one draw (a list of pieces in one multi-draw, as the land's trees): four shapes, each in three finenesses; how many depends on how far one sees (quality.js).  They
// are solid: the land's own test (land.js treeAt) asks bump().
import * as THREE from 'three';
import { hash2, vnoise, smooth } from './noise.js';
import { SQ, BIG, unpackRocks } from './rock_places.js';
import { GROUND_U } from '../render/terrain.js';
import { photoTexture } from '../materials.js';

const TINT = { rock: [0.28, 0.215, 0.155], grey: [0.25, 0.23, 0.205], granite: [0.42, 0.325, 0.235], mossy: [0.2, 0.19, 0.13] };

// ---------------------------------------------------------------- the shapes
// a ball of `fine` splits, bent to the shape: every point's half size is about 1; a little darker toward the ground
function rockShape(k, fine) {
  const g = new THREE.IcosahedronGeometry(1, fine), P = g.attributes.position, n = P.count, C = new Float32Array(n * 3), sd = k * 17.3, v = new THREE.Vector3();
  const N3 = (x, y, z, s) => (vnoise(x * s + sd, y * s + z * s * 0.7 + 9, 220) + vnoise(z * s - sd, y * s - x * s * 0.6 + 4, 221)) - 1;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i).normalize(); const { x, y, z } = v; let r = 1 + 0.24 * N3(x, y, z, 1.3) + 0.1 * N3(x, y, z, 3.1);
    if (k === 1 || k === 3) { const p = k === 3 ? 7 : 4.5, b = Math.pow(Math.pow(Math.abs(x), p) + Math.pow(Math.abs(y), p) + Math.pow(Math.abs(z), p), -1 / p); r = b * (0.86 + 0.16 * N3(x, y, z, 1.7) + 0.1 * N3(x, y, z, 4.3)); }          // (a block, its corners broken)
    v.multiplyScalar(r);
    if (k === 3) { const j = Math.floor((v.x + 3) * 2.2); v.z += (hash2(j, 3, 222) - 0.5) * 0.5 * (0.4 + Math.max(0, v.y)); v.y *= 1 + (hash2(j, 5, 223) - 0.5) * 0.42; }          // (cracks from top to bottom, each pillar of another height)
    if (k === 2) { const w = 1 - 0.3 * Math.max(0, v.y) - 0.16 * Math.abs(Math.sin(v.y * 4.2 + 0.6)); v.x = v.x * w + 0.16 * v.y; v.z *= w; }          // (one stone on another)
    P.setXYZ(i, v.x, v.y, v.z); const up = 0.5 + 0.5 * y, l = (0.5 + 0.55 * smooth(-0.55, 0.5, v.y)) * (0.9 + 0.16 * up); C[i * 3] = l; C[i * 3 + 1] = l; C[i * 3 + 2] = l;
  }
  // the faces: soft on the round ones, flat where the stone broke
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals();
  if (k === 0 || k === 2) { const Q = g.attributes.normal, m = new Map(), key = (i) => Math.round(P.getX(i) * 500) + ',' + Math.round(P.getY(i) * 500) + ',' + Math.round(P.getZ(i) * 500); for (let i = 0; i < n; i++) { const a = key(i), t = m.get(a) || [0, 0, 0]; t[0] += Q.getX(i); t[1] += Q.getY(i); t[2] += Q.getZ(i); m.set(a, t); } for (let i = 0; i < n; i++) { const t = m.get(key(i)), l = Math.hypot(...t) || 1, s = 0.75; v.set(t[0] / l * s + Q.getX(i) * (1 - s), t[1] / l * s + Q.getY(i) * (1 - s), t[2] / l * s + Q.getZ(i) * (1 - s)).normalize(); Q.setXYZ(i, v.x, v.y, v.z); } }
  g.setIndex(Array.from({ length: n }, (_, i) => i)); return g;
}
// the stone's look: its own colour, the sand photo laid on from three sides as grain, lichen and dark streaks where the water runs, dust where it meets the ground
function rockMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }); m.name = 'land_rocks'; m.defines.FAR_KEEP = 1;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rockPhoto = { value: photoTexture('sand') }; sh.uniforms.uNoise = GROUND_U.uNoise; sh.uniforms.uOrigin = GROUND_U.uOrigin;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRockP;\nvarying vec3 vRockN;\nuniform vec2 uOrigin;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_BATCHING
      { vec4 rp = modelMatrix * batchingMatrix * vec4(transformed, 1.0); vRockP = vec3(rp.x + uOrigin.x, rp.y, -rp.z + uOrigin.y); vec3 rn = mat3(batchingMatrix) * objectNormal; vRockN = vec3(rn.x, rn.y, -rn.z); }
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rockPhoto;\nuniform sampler2D uNoise;\nvarying vec3 vRockP;\nvarying vec3 vRockN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 rn = abs(normalize(vRockN)), p = mod(vRockP, 2048.0); vec2 side = rn.x > rn.z ? p.yz : p.yx, uvR = rn.y > 0.72 ? p.xz : side;
        float g1 = texture2D(rockPhoto, uvR / 3.1).r, g2 = texture2D(rockPhoto, uvR.yx / 0.83 + 0.3).r, fd = length(vViewPosition);
        vec4 a = texture2D(uNoise, p.xz / 23.0), b = texture2D(uNoise, vec2(dot(p.xz, vec2(0.6, 0.8)) / 9.0, p.y / 31.0));
        diffuseColor.rgb *= mix(0.62, 1.42, g1) * mix(1.0, mix(0.6, 1.4, g2), 1.0 - smoothstep(8.0, 40.0, fd));
        float up = smoothstep(0.35, 0.85, normalize(vRockN).y), run = smoothstep(0.56, 0.72, b.g) * (1.0 - up);
        diffuseColor.rgb *= 1.0 - 0.42 * run; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.3, 0.98, 0.66), smoothstep(0.5, 0.75, a.r) * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.18, 0.13) * (0.6 + g1), smoothstep(0.6, 0.74, a.g * 0.6 + b.b * 0.4) * 0.55);
      }`);
  };
  m.customProgramCacheKey = () => 'land-rocks'; return m;
}

// ---------------------------------------------------------------- those round the hero
const MOST = [230, 130, 70], FINEST = [14, 8, 4], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _t = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
class Rocks {
  constructor(o2) {
    Object.assign(this, { world: o2.world, land: o2.land, fn: o2.fn, worker: o2.worker, phone: !!o2.phone }); this.squares = new Map(); this.at = null; this.used = 0; this.list = []; this.counts = { rocks: 0, tris: 0, squares: 0, ms: 0 };
    const geos = []; for (let k = 0; k < 4; k++) for (const f of [3, 1, 0]) geos.push(rockShape(k, f)); let v = 0; for (const g of geos) v += g.attributes.position.count;
    const n = this.phone ? MOST[0] : 700, B = (this.mesh = new THREE.BatchedMesh(n, v, v, rockMaterial())); this.most = n; B.name = 'land_rocks'; B.sortObjects = false; B.frustumCulled = false; B.castShadow = !!o2.shadows; B.receiveShadow = true;
    this.tris = geos.map((g) => g.attributes.position.count / 3); this.ids = geos.map((g) => B.addGeometry(g)); for (let i = 0; i < n; i++) { B.addInstance(this.ids[0]); B.setVisibleAt(i, false); } B.setColorAt(0, _c.setScalar(1)); o2.group.add(B); geos.forEach((g) => g.dispose());
  }
  // the squares not known yet: asked of the land worker, the nearest first, a dozen at a time
  ask(near) {
    if (this.asking) return; const at = []; for (const q of near) if (!this.squares.has(q[0] * 4096 + q[1])) { at.push([q[0], q[1]]); if (at.length >= 12) break; } if (!at.length) return;
    this.asking = true; this.worker.run({ type: 'far', what: 'rocks', at }).then((r) => { if (r.far) unpackRocks(r.far).forEach((l, i) => this.squares.set(at[i][0] * 4096 + at[i][1], l)); while (this.squares.size > 320) this.squares.delete(this.squares.keys().next().value); this.at = null; }).finally(() => { this.asking = false; });
  }
  update(f) {
    const G = this.land && this.land.terrain, O = this.world.origin, km = f.km, far = Math.min(f.viewDist || 1200, 1200), key = O.x + ',' + O.y + ',' + far + ',' + this.world.tiles.size + ',' + (G ? G.stats.built : 0); if (key !== this.key) { this.key = key; this.at = null; }
    if (this.at && Math.hypot(this.at.x - km.x, this.at.y - km.y) < 0.012) return; const t0 = performance.now();
    const R = far / 1000, near = [], L = []; for (let Y = Math.floor((km.y - R) * SQ); Y <= (km.y + R) * SQ; Y++) for (let X = Math.floor((km.x - R) * SQ); X <= (km.x + R) * SQ; X++) { const d = Math.hypot((X + 0.5) / SQ - km.x, (Y + 0.5) / SQ - km.y); if (d < R + 0.09 && !this.world.tileAt((X + 0.5) / SQ, (Y + 0.5) / SQ)) near.push([X, Y, d]); }
    near.sort((a, b) => a[2] - b[2]); this.ask(near); for (const [X, Y] of near) for (const r of this.squares.get(X * 4096 + Y) || []) { const d = Math.hypot(r.x - km.x, r.y - km.y) * 1000; if (d < far && r.sy / Math.max(12, d) > 0.0075) L.push([r.sy / Math.max(12, d), d, r]); }
    this.at = { x: km.x, y: km.y }; const step = far <= 260 ? 2 : far <= 350 ? 1 : 0, cap = this.phone ? MOST[step] : this.most; L.sort((a, b) => b[0] - a[0]); if (L.length > cap) L.length = cap;
    const B = this.mesh; let tris = 0; L.forEach(([a, d, r], i) => {
      const id = r.k * 3 + (i < FINEST[step] && d < 60 ? 0 : a > 0.02 ? 1 : 2); _p.set((r.x - O.x) * 1000, r.h + (G && r.sy > 0.8 ? G.drawnHeightKm(r.x, r.y) - (r.g ?? (r.g = this.fn.height(r.x, r.y))) : 0), -(r.y - O.y) * 1000); _e.set((r.n - 0.5) * (r.k === 3 ? 0.2 : 0.7), r.yaw, (r.n * 7 % 1 - 0.5) * (r.k === 3 ? 0.14 : 0.6), 'YXZ'); _q.setFromEuler(_e); _s.set(r.sx, r.sy, r.sz);
      // (on a slope a rock lies with the slope and deeper in it: laid level it stood out of the hill like a shelf.  Asked once for each rock)
      if (r.sy > 0.8) { if (!r.up) { const E = 0.005, gx = (this.fn.height(r.x + E, r.y) - this.fn.height(r.x - E, r.y)) / 10, gy = (this.fn.height(r.x, r.y + E) - this.fn.height(r.x, r.y - E)) / 10; r.steep = Math.min(1, Math.hypot(gx, gy)); r.up = new THREE.Vector3(-gx * (r.k === 3 ? 0.45 : 0.8), 1, gy * (r.k === 3 ? 0.45 : 0.8)).normalize(); } if (r.steep > 0.12) { _q.premultiply(_t.setFromUnitVectors(UP, r.up)); if (r.k !== 3) _p.y -= r.sy * Math.min(0.32, 0.5 * r.steep); } }
      B.setGeometryIdAt(i, this.ids[id]); B.setMatrixAt(i, _m.compose(_p, _q, _s)); B.setVisibleAt(i, true); const t = TINT[r.t], l = 0.82 + 0.4 * r.n, w = r.k === 3 ? 1 : 0; B.setColorAt(i, _c.setRGB(t[0] * l * (1 + 0.16 * w), t[1] * l, t[2] * l * (1 - 0.16 * w))); tris += this.tris[id]; });
    for (let i = L.length; i < this.used; i++) B.setVisibleAt(i, false); this.used = L.length; B.visible = L.length > 0; Object.assign(this.counts, { rocks: L.length, tris, squares: this.squares.size, ms: Math.max(this.counts.ms, performance.now() - t0) });
  }
  // is there a rock at a scene point (widened by pad m)?  'solid' or null
  bump(p, pad = 0) {
    const O = this.world.origin, x = O.x + p.x / 1000, y = O.y - p.z / 1000, m = BIG + pad / 1000;
    for (let Y = Math.floor((y - m) * SQ); Y <= Math.floor((y + m) * SQ); Y++) for (let X = Math.floor((x - m) * SQ); X <= Math.floor((x + m) * SQ); X++) for (const r of this.squares.get(X * 4096 + Y) || []) {
      const dx = (x - r.x) * 1000, dz = -(y - r.y) * 1000; if (Math.abs(dx) > 14 || Math.abs(dz) > 14 || p.y > r.h + r.sy * 0.72 || p.y < r.h - r.sy - 2) continue;
      const c = Math.cos(r.yaw), s = Math.sin(r.yaw), u = (dx * c - dz * s) / (r.sx * 0.9 + pad), v = (dx * s + dz * c) / (r.sz * 0.9 + pad); if (u * u + v * v < 1) return 'solid';
    }
    return null;
  }
  testApi() { return { ...this.counts, most: this.most }; }
}
// make(o) (land/parts.js)
export function make(o2) { return new Rocks(o2); }
