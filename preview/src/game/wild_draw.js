// How the wild animals are drawn (wild.js): a whole herd of one kind is one instanced mesh a step of detail, each animal
// in its own pose.  The model's clips are read once into tables of bone matrices (SkinHerd.bake, in slices between
// frames); every frame each animal in view gets one row of a small float picture (its bones, blended from two clips),
// and the vertex shader bends its copy by that row.  So nine cows cost one to three draws, not eighteen, there are no
// 30-bone skeletons in the scene, and an animal's pose costs the main thread a few microseconds.
//   near   the model's LOD0, for the one or two nearest;  mid  its LOD1;  far  a light version made here from LOD1
//          (about 600 triangles, no hair cards) that also fades in and out by a fine grid of dots
//   Blobs  the soft patch under each body, one draw for all;  Birds  every small bird, one draw for all (made here:
//          a body, a neck, a tail and two jointed wings, folded on the ground and beating in the air)
// Nothing is made while they run; dispose() gives everything back (the model itself belongs to life.js).
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

const ONCE = /^(trumpet|howl|takeoff)$/;
const FAR_TRIS = 620;

// ---------------------------------------------------------------- the shader: a skinned instance reads its bones from a row
const VERT_HEAD = `#include <common>
attribute vec4 skinIndex; attribute vec4 skinWeight; attribute vec4 aWild; uniform highp sampler2D wildBones; varying vec2 vWild;
mat4 wildBone( float i ) { int x = int( i + 0.5 ) * 3, y = int( aWild.x + 0.5 );
  return transpose( mat4( texelFetch( wildBones, ivec2( x, y ), 0 ), texelFetch( wildBones, ivec2( x + 1, y ), 0 ), texelFetch( wildBones, ivec2( x + 2, y ), 0 ), vec4( 0.0, 0.0, 0.0, 1.0 ) ) ); }`;
const SKIN = `mat4 wildM = skinWeight.x * wildBone( skinIndex.x ) + skinWeight.y * wildBone( skinIndex.y ) + skinWeight.z * wildBone( skinIndex.z ) + skinWeight.w * wildBone( skinIndex.w ); vWild = aWild.yz;`;
const FADE = `if ( vWild.x < 0.995 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) >= vWild.x ) discard;`;
function wildSkin(mat, tex, fade, key) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.wildBones = { value: tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_HEAD)
      .replace('#include <skinbase_vertex>', '').replace('#include <skinnormal_vertex>', '')
      .replace('#include <beginnormal_vertex>', `${SKIN}\n#include <beginnormal_vertex>\nobjectNormal = mat3( wildM ) * objectNormal;`)
      .replace('#include <skinning_vertex>', `${key === 'depth' ? SKIN : ''}\ntransformed = ( wildM * vec4( transformed, 1.0 ) ).xyz;`);
    if (key === 'depth') sh.vertexShader = sh.vertexShader.replace(`${SKIN}\n#include <beginnormal_vertex>\nobjectNormal = mat3( wildM ) * objectNormal;`, '#include <beginnormal_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWild;')
      .replace('#include <map_fragment>', `${fade ? FADE : ''}\n#include <map_fragment>\n${key === 'depth' ? '' : 'diffuseColor.rgb *= vWild.y;'}`);
  };
  mat.customProgramCacheKey = () => `wild-${key}${fade ? '-fade' : ''}`;
  return mat;
}

// ---------------------------------------------------------------- one kind of animal
export class SkinHerd {
  // cap: most drawn at once
  constructor(id, { cap = 16, shadows = false } = {}) {
    this.id = id; this.src = null; this.info = {}; this.cap = cap; this.shadows = shadows;
    this.group = new THREE.Group(); this.group.name = 'wild_' + id;
    this.clips = {}; this.bones = 0; this.ready = false; this.sets = [[], [], []]; this.counts = [0, 0, 0]; this.free = []; this.gone = false; this.bakeMs = 0; this.tris = [0, 0, 0];
    for (let i = cap - 1; i >= 0; i--) this.free.push(i);
  }
  // the clips' names and speeds, before anything is made (the herd's gaits)
  static info(src, info) { const out = {}; for (const c of src.animations) out[c.name] = { speed: (info && info[c.name] && info[c.name].speed) || 0, loop: info && info[c.name] ? info[c.name].loop !== false : !ONCE.test(c.name), seconds: c.duration }; return out; }

  // everything made, a few milliseconds at a time (pause(): a frame's break).  src: { scene, animations } of the model;
  // info: the manifest's clips { name: { speed, loop } }
  async build(src, info, pause) {
    this.src = src; this.info = info || {};
    const parts = [[], []]; let skel = null;
    this.src.scene.updateMatrixWorld(true);
    this.src.scene.traverse((o) => { if (!o.isSkinnedMesh) return; const n = this.lodOf(o); if (n > 1) return; parts[n].push(o); if (!skel) skel = o.skeleton; });
    if (!skel || !parts[0].length) throw new Error('no skinned mesh: ' + this.id);
    this.bones = skel.bones.length;
    this.data = new Float32Array(this.bones * 3 * 4 * this.cap);
    this.tex = new THREE.DataTexture(this.data, this.bones * 3, this.cap, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    await this.bake(pause); if (this.gone) return;
    this.addSet(0, parts[0].map((o) => ({ geo: o.geometry, mat: o.material })), false);
    const mid = parts[1].length ? parts[1] : parts[0];
    this.addSet(1, mid.map((o) => ({ geo: o.geometry, mat: o.material })), false);
    await pause();
    const skin = mid.reduce((a, b) => (tris(b.geometry) > tris(a.geometry) ? b : a));
    const index = await lighter(skin.geometry, FAR_TRIS); if (this.gone) return;
    this.addSet(2, [{ geo: skin.geometry, mat: skin.material, index }], true);
    this.ready = true;
  }
  lodOf(o) { for (let p = o; p; p = p.parent) { const m = /_LOD(\d)/.exec(p.name || ''); if (m) return Number(m[1]); } return 0; }
  async bake(pause) {
    const root = cloneSkinned(this.src.scene); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1);
    let sk = null; root.traverse((o) => { if (!sk && o.isSkinnedMesh) sk = o.skeleton; });
    const mixer = new THREE.AnimationMixer(root), M = new THREE.Matrix4(), I = SkinHerd.info(this.src, this.info); let t0 = performance.now();
    for (const clip of this.src.animations) {
      const s = I[clip.name], fps = s.speed > 0 ? 30 : 12, n = Math.max(2, Math.round(clip.duration * fps)), F = new Float32Array(n * this.bones * 12);
      mixer.stopAllAction(); mixer.clipAction(clip).reset().play();
      for (let f = 0; f < n; f++) {
        mixer.setTime(s.loop ? (f / n) * clip.duration : (f / (n - 1)) * clip.duration * 0.999); root.updateMatrixWorld(true);
        for (let b = 0, o = f * this.bones * 12; b < this.bones; b++, o += 12) {
          const e = M.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]).elements;
          F[o] = e[0]; F[o + 1] = e[4]; F[o + 2] = e[8]; F[o + 3] = e[12]; F[o + 4] = e[1]; F[o + 5] = e[5]; F[o + 6] = e[9]; F[o + 7] = e[13]; F[o + 8] = e[2]; F[o + 9] = e[6]; F[o + 10] = e[10]; F[o + 11] = e[14];
        }
        if (performance.now() - t0 > 3) { this.bakeMs += performance.now() - t0; await pause(); if (this.gone) return; t0 = performance.now(); }
      }
      this.clips[clip.name] = { F, n, dur: clip.duration, loop: s.loop, speed: s.speed };
      mixer.uncacheClip(clip);
    }
    this.bakeMs += performance.now() - t0; mixer.stopAllAction(); mixer.uncacheRoot(root);
  }
  addSet(k, parts, fade) {
    const inst = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); inst.setUsage(THREE.DynamicDrawUsage); let matrix = null;
    for (const p of parts) {
      const g = new THREE.BufferGeometry();       // the model's own corners (shared, not copied), our row and brightness
      for (const [name, a] of Object.entries(p.geo.attributes)) g.setAttribute(name, a);
      g.setIndex(p.index || p.geo.index); g.setAttribute('aWild', inst);
      const mat = wildSkin(p.mat.clone(), this.tex, fade, 'skin');
      const im = new THREE.InstancedMesh(g, mat, this.cap); im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = this.shadows && k < 2; im.name = `wild_${this.id}_${k}`;
      if (matrix) im.instanceMatrix = matrix; else { matrix = im.instanceMatrix; matrix.setUsage(THREE.DynamicDrawUsage); }
      if (im.castShadow) im.customDepthMaterial = wildSkin(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: p.mat.alphaTest, map: p.mat.alphaTest ? p.mat.map : null }), this.tex, false, 'depth');
      this.group.add(im); this.sets[k].push({ im, inst, matrix }); this.tris[k] += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
  }
  // ---- a frame: begin(), put() for each animal in view, end()
  begin() { this.counts[0] = this.counts[1] = this.counts[2] = 0; this.posed = false; }
  put(k, row, matrix, fade, tone) {
    const s = this.sets[k][0], i = this.counts[k]; if (!s || i >= this.cap) return;
    matrix.toArray(s.matrix.array, i * 16); const a = s.inst.array; a[i * 4] = row; a[i * 4 + 1] = fade; a[i * 4 + 2] = tone; this.counts[k]++;
  }
  end() {
    for (let k = 0; k < 3; k++) {
      const n = this.counts[k]; for (const s of this.sets[k]) { s.im.count = n; s.im.visible = n > 0; }
      if (n && this.sets[k][0]) { this.sets[k][0].matrix.needsUpdate = true; this.sets[k][0].inst.needsUpdate = true; }
    }
    if (this.posed) this.tex.needsUpdate = true;
  }
  // the bones of one animal: clip a at ta seconds, over it clip b at tb by w (0: only a)
  pose(row, a, ta, b, tb, w) {
    const A = this.clips[a]; if (!A) return; const n = this.bones * 12, D = this.data, o = row * n;
    let f = (ta / A.dur) * (A.loop ? A.n : A.n - 1), i = Math.floor(f), u = f - i; const a0 = (A.loop ? i % A.n : Math.min(i, A.n - 1)) * n, a1 = (A.loop ? (i + 1) % A.n : Math.min(i + 1, A.n - 1)) * n, F = A.F;
    const B = w > 0.001 && b !== a ? this.clips[b] : null;
    if (!B) { for (let k = 0; k < n; k++) { const x = F[a0 + k]; D[o + k] = x + (F[a1 + k] - x) * u; } } else {
      f = (tb / B.dur) * (B.loop ? B.n : B.n - 1); i = Math.floor(f); const v = f - i, b0 = (B.loop ? i % B.n : Math.min(i, B.n - 1)) * n, b1 = (B.loop ? (i + 1) % B.n : Math.min(i + 1, B.n - 1)) * n, H = B.F;
      for (let k = 0; k < n; k++) { const x = F[a0 + k], y = H[b0 + k], p = x + (F[a1 + k] - x) * u; D[o + k] = p + (y + (H[b1 + k] - y) * v - p) * w; }
    }
    this.posed = true;
  }
  row() { return this.free.length ? this.free.pop() : -1; }
  back(row) { if (row >= 0) this.free.push(row); }
  // all: nobody else uses the model (not an animal of the streets): its own corners and pictures leave the graphics memory too
  // (they go up again by themselves when a herd of the kind comes back)
  dispose(all = false) {
    this.gone = true; this.ready = false; this.group.removeFromParent(); if (!this.src) return;
    if (all) this.src.scene.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); for (const v of Object.values(o.material)) if (v && v.isTexture) v.dispose(); });
    const model = new Set(); this.src.scene.traverse((o) => { if (o.isMesh) { for (const a of Object.values(o.geometry.attributes)) model.add(a); if (o.geometry.index) model.add(o.geometry.index); } });
    for (const set of this.sets) for (const { im } of set) {
      const g = im.geometry;          // the shared corners stay with the model: only ours go
      for (const [name, a] of Object.entries(g.attributes)) if (model.has(a) && !all) g.deleteAttribute(name);
      if (g.index && model.has(g.index) && !all) g.setIndex(null);
      g.dispose(); im.material.dispose(); if (im.customDepthMaterial) im.customDepthMaterial.dispose(); im.dispose();
    }
    this.sets = [[], [], []]; if (this.tex) this.tex.dispose(); this.tex = this.data = null; this.clips = {};
  }
}
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
async function lighter(geo, want) {
  if (!geo.index || tris(geo) <= want * 1.2) return null;
  try { await MeshoptSimplifier.ready; } catch { return null; }
  const p = geo.attributes.position, F = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { F[i * 3] = p.getX(i); F[i * 3 + 1] = p.getY(i); F[i * 3 + 2] = p.getZ(i); }
  try {
    const idx = new Uint32Array(geo.index.array); let [out] = MeshoptSimplifier.simplify(idx, F, 3, want * 3, 0.06, []);
    if (out.length > want * 3 * 1.8 && MeshoptSimplifier.simplifySloppy) [out] = MeshoptSimplifier.simplifySloppy(idx, F, 3, null, want * 3, 0.08);
    if (!out || out.length < 300) return null;
    return new THREE.BufferAttribute(p.count > 65535 ? out : new Uint16Array(out), 1);
  } catch { return null; }
}

// ---------------------------------------------------------------- the soft patches under the bodies
export class Blobs {
  constructor(cap) {
    const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    r.addColorStop(0, 'rgba(0,0,0,0.8)'); r.addColorStop(0.4, 'rgba(0,0,0,0.5)'); r.addColorStop(0.75, 'rgba(0,0,0,0.13)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S);
    this.tex = new THREE.CanvasTexture(cv); this.cap = cap; this.n = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, opacity: 0.6, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; this.mesh.renderOrder = 1; this.mesh.name = 'wild_blobs';
  }
  begin() { this.n = 0; }
  put(m) { if (this.n < this.cap) m.toArray(this.mesh.instanceMatrix.array, this.n++ * 16); }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) this.mesh.instanceMatrix.needsUpdate = true; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose(); this.mesh.dispose(); }
}

// ---------------------------------------------------------------- small birds: one shape for all of them, 1 m from breast to
// tail root (the instance's scale makes the size); part: x wing (how far out along the span, signed), y neck, z leg, w tone
// (0 body, 1 wing tip and tail, 2 beak and legs)
function birdGeometry() {
  const P = [], N = [], A = [];
  const tri = (a, b, c, pa, pb, pc, round = null) => {
    if (round) { for (const [q, p, n] of [[a, pa, round[0]], [b, pb, round[1]], [c, pc, round[2]]]) { P.push(...q); N.push(...n); A.push(...p); } return; }
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const [q, p] of [[a, pa], [b, pb], [c, pc]]) { P.push(...q); N.push(nx, ny, nz); A.push(...p); }
  };
  // lofted rings: [z, y, radius x, radius y, part], round in the light
  const loft = (rings, sides) => {
    const ring = (r) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2; return [Math.cos(a) * r[2], r[1] + Math.sin(a) * r[3], r[0]]; }), out = Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2; return [Math.cos(a), Math.sin(a), 0]; });
    for (let k = 0; k < rings.length - 1; k++) { const a = ring(rings[k]), b = ring(rings[k + 1]), pa = rings[k][4], pb = rings[k + 1][4]; for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; tri(a[i], a[j], b[i], pa, pa, pb, [out[i], out[j], out[i]]); tri(a[j], b[j], b[i], pa, pb, pb, [out[j], out[j], out[i]]); } }
  };
  const o = [0, 0, 0, 0], tip = [0, 0, 0, 1], bk = [0, 1, 0, 2];
  loft([[-0.52, 0.03, 0.01, 0.01, o], [-0.34, 0.01, 0.12, 0.1, o], [-0.05, -0.02, 0.2, 0.19, o], [0.22, 0, 0.18, 0.18, o], [0.4, 0.07, 0.1, 0.11, o]], 6);
  loft([[0.26, 0.05, 0.13, 0.14, o], [0.38, 0.1, 0.085, 0.095, [0, 0.3, 0, 0]], [0.46, 0.15, 0.07, 0.08, [0, 0.65, 0, 0]], [0.53, 0.2, 0.095, 0.095, [0, 1, 0, 0]], [0.67, 0.19, 0.055, 0.055, [0, 1, 0, 0]]], 5);
  loft([[0.65, 0.195, 0.035, 0.035, bk], [0.88, 0.17, 0.004, 0.004, bk]], 4);
  tri([-0.09, 0.02, -0.38], [0.09, 0.02, -0.38], [0.15, 0.015, -0.9], o, o, tip); tri([-0.09, 0.02, -0.38], [0.15, 0.015, -0.9], [-0.15, 0.015, -0.9], o, tip, tip);
  for (const s of [-1, 1]) {          // the wing: arm, hand, the long feathers
    const w = (x, z, t = 0) => [[s * x, 0.08, z], [s * x, 0, 0, t]];
    const q = (a, b, c, d) => { tri(a[0], b[0], c[0], a[1], b[1], c[1]); tri(a[0], c[0], d[0], a[1], c[1], d[1]); };
    q(w(0.1, 0.26), w(0.62, 0.32), w(0.62, -0.14, 0.7), w(0.1, -0.2)); q(w(0.62, 0.32), w(1.08, 0.2, 0.6), w(1.05, -0.14, 1), w(0.62, -0.14, 0.7)); q(w(1.08, 0.2, 0.6), w(1.42, 0, 1), w(1.36, -0.12, 1), w(1.05, -0.14, 1));
    // the leg: two crossed blades, thick enough for a phone's picture, and a foot
    const g = [0, 0, 1, 2], t = [0, 0, 0.12, 2], x = s * 0.08, w1 = 0.034; for (const [ax, az] of [[w1, 0], [0, w1]]) { const a = [x - ax, -0.12, -az], b = [x + ax, -0.12, az], c = [x + ax * 0.7, -1.12, az * 0.7], d = [x - ax * 0.7, -1.12, -az * 0.7]; tri(a, b, c, t, t, g); tri(a, c, d, t, g, g); }
    tri([x, -1.12, -0.06], [x + 0.08, -1.12, 0.17], [x - 0.08, -1.12, 0.17], g, g, g);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(A, 4)); return g;
}
export class Birds {
  constructor(cap) {
    this.cap = cap; this.n = 0;
    const g = birdGeometry(); this.pose = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.tip = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    for (const a of [this.pose, this.tip]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPose', this.pose); g.setAttribute('aTip', this.tip);
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      // aPose: the wings' beat (rad), folded 0..1, the neck's and the legs' length; aTip: the colour of the wing tips, the beak's warmth
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 part; attribute vec4 aPose; attribute vec4 aTip; varying vec4 vBird; varying float vWarm;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif ( abs( part.x ) > 0.0 ) objectNormal = normalize( vec3( -sign( part.x ) * sin( aPose.x ) * ( 1.0 - aPose.y ) + sign( part.x ) * aPose.y * 0.8, 1.0 - aPose.y * 0.35, 0.0 ) );')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vBird = vec4( aTip.rgb, part.w ); vWarm = aTip.w;
          if ( abs( part.x ) > 0.0 ) {
            float s = abs( position.x ), sg = sign( position.x ), in_ = min( s, 0.62 ), out_ = max( s - 0.62, 0.0 ), a2 = aPose.x * 1.25 - 0.22 - 0.18 * abs( aPose.x );
            vec3 up = vec3( sg * ( in_ * cos( aPose.x ) + out_ * cos( a2 ) ), position.y + in_ * sin( aPose.x ) + out_ * sin( a2 ), position.z );
            float wide = clamp( ( position.z + 0.2 ) / 0.52, 0.0, 1.0 ); vec3 shut = vec3( sg * mix( 0.215, 0.1, wide ) * ( 1.0 - 0.6 * smoothstep( 0.75, 1.42, s ) ), mix( -0.05, 0.185, wide ) * ( 1.0 - 0.4 * smoothstep( 0.8, 1.42, s ) ), 0.26 - s * 0.66 );
            transformed = mix( up, shut, aPose.y );
          }
          transformed += part.y * aPose.z * mix( vec3( 0.0, 0.05, 0.05 ), vec3( 0.0, 1.0, 0.05 ), aPose.y ); transformed.z -= sin( part.y * 3.1416 ) * 0.16 * max( aPose.z, 0.0 ) * aPose.y;          // (a neck held up bends back in the middle)
          if ( part.z > 0.0 ) transformed.y = mix( -0.1, -0.12 - aPose.w, aPose.y * part.z );
          transformed.y += ( 0.12 + aPose.w ) * aPose.y;`);
      // (feathers are lit the same from both sides: the wings turn over when they fold)
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );').replace('#include <common>', '#include <common>\nvarying vec4 vBird; varying float vWarm;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix( diffuseColor.rgb, vBird.rgb, smoothstep( 0.15, 0.95, vBird.w ) ); if ( vBird.w > 1.5 ) diffuseColor.rgb = mix( vec3( 0.05, 0.045, 0.04 ), vec3( 0.75, 0.42, 0.06 ), vWarm );');
    };
    mat.customProgramCacheKey = () => 'wild-birds';
    this.mesh = new THREE.InstancedMesh(g, mat, cap); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.setColorAt(0, new THREE.Color()); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; this.mesh.name = 'wild_birds'; this.tris = g.attributes.position.count / 3;
  }
  begin() { this.n = 0; }
  put(m, look, beat, shut, neck, leg) {
    if (this.n >= this.cap) return; const i = this.n++; m.toArray(this.mesh.instanceMatrix.array, i * 16);
    const c = this.mesh.instanceColor.array, p = this.pose.array, t = this.tip.array; c[i * 3] = look.body[0]; c[i * 3 + 1] = look.body[1]; c[i * 3 + 2] = look.body[2];
    p[i * 4] = beat; p[i * 4 + 1] = shut; p[i * 4 + 2] = neck; p[i * 4 + 3] = leg; t[i * 4] = look.tip[0]; t[i * 4 + 1] = look.tip[1]; t[i * 4 + 2] = look.tip[2]; t[i * 4 + 3] = look.warm;
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; this.pose.needsUpdate = true; this.tip.needsUpdate = true; } }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}
