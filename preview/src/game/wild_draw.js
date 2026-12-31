// How the wild animals are drawn (wild.js): a whole herd of one kind is one instanced mesh a step of detail, each animal
// in its own pose.  The model's clips are read once into tables of bone matrices (SkinHerd.bake, in slices between
// frames); every frame each animal in view gets one row of a small float picture (its bones, blended from two clips),
// and the vertex shader bends its copy by that row.  So nine cows cost one to three draws, not eighteen, there are no
// 30-bone skeletons in the scene, and an animal's pose costs the main thread a few microseconds.
//   near   the model's LOD0, for the one or two nearest;  mid  its LOD1
//   Far    all the others, of every kind, in ONE draw: a light version of each kind made here from its LOD1 (about 600
//          triangles, coloured from its own picture) lies in one table, and the shader reads its corners from there; it
//          also fades in and out by a fine grid of dots
//   Bones  the poses of all animals, one table and one upload a frame
//   Blobs  the soft patch under each body, one draw for all;  Birds  every small bird, one draw for all (made here:
//          a body, a neck, a tail and two jointed wings, folded on the ground and beating in the air)
// Nothing is made while they run; dispose() gives everything back (the model itself belongs to life.js).
import { lookAt } from '../render/pictures.js';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

const ONCE = /^(trumpet|howl|takeoff)$/;
const FAR_TRIS = 500, FAR_HAIR = 50;          // (the hair: mane, tail, tail feathers; seen from both sides)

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

// ---------------------------------------------------------------- the poses: a row of bone matrices for each animal
const MAXB = 48;          // (the elephant has 42)
export class Bones {
  constructor(rows) {
    this.rows = rows; this.w = MAXB * 12; this.data = new Float32Array(this.w * rows); this.free = []; for (let i = rows - 1; i >= 0; i--) this.free.push(i); this.dirty = false;
    this.tex = new THREE.DataTexture(this.data, MAXB * 3, rows, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
  }
  row() { return this.free.length ? this.free.pop() : -1; }
  back(row) { if (row >= 0 && !this.free.includes(row)) this.free.push(row); }
  end() { if (this.dirty) { this.tex.needsUpdate = true; this.dirty = false; } }
  dispose() { this.tex.dispose(); }
}

// ---------------------------------------------------------------- every far animal in one draw
// the table: for each kind FROWS lines of FW texels, two texels a corner: [x, y, z, colour], [normal x, y, z, bones].  The
// colour is packed as r + 256 g + 65536 b (sRGB), the bones as first + 64 second + 4096 (the first one's share, 0..255)
const FW = 2048, FROWS = 3, FCORNERS = (FW / 2) * FROWS;
export class Far {
  constructor(kinds, cap, bones) {
    this.cap = cap; this.n = 0; this.most = 0; this.corners = new Array(kinds).fill(0); this.data = new Float32Array(FW * FROWS * kinds * 4);
    this.tex = new THREE.DataTexture(this.data, FW, FROWS * kinds, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(FCORNERS * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(FCORNERS * 3), 3, true));
    this.inst = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.inst.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aWild', this.inst);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0 }); mat.name = 'wild_far';
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.wildBones = { value: bones.tex }; sh.uniforms.wildFar = { value: this.tex };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aWild; uniform highp sampler2D wildBones; uniform highp sampler2D wildFar; varying vec2 vWild; varying vec3 vWildC;
mat4 wildBone( int i ) { int x = i * 3, y = int( aWild.x + 0.5 );
  return transpose( mat4( texelFetch( wildBones, ivec2( x, y ), 0 ), texelFetch( wildBones, ivec2( x + 1, y ), 0 ), texelFetch( wildBones, ivec2( x + 2, y ), 0 ), vec4( 0.0, 0.0, 0.0, 1.0 ) ) ); }`)
        .replace('#include <beginnormal_vertex>', `int wq = gl_VertexID * 2; ivec2 wat = ivec2( wq % ${FW}, int( aWild.w + 0.5 ) * ${FROWS} + wq / ${FW} );
vec4 w0 = texelFetch( wildFar, wat, 0 ), w1 = texelFetch( wildFar, wat + ivec2( 1, 0 ), 0 ); int wb = int( w1.w + 0.5 ), wc = int( w0.w + 0.5 ); float ww = float( wb >> 12 ) / 255.0;
mat4 wildM = wildBone( wb & 63 ) * ww + wildBone( ( wb >> 6 ) & 63 ) * ( 1.0 - ww ); vWild = aWild.yz; vWildC = pow( vec3( float( wc & 255 ), float( ( wc >> 8 ) & 255 ), float( ( wc >> 16 ) & 255 ) ) / 255.0, vec3( 2.2 ) );
vec3 objectNormal = mat3( wildM ) * w1.xyz;`)
        .replace('#include <begin_vertex>', 'vec3 transformed = ( wildM * vec4( w0.xyz, 1.0 ) ).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWild; varying vec3 vWildC;')
        .replace('#include <map_fragment>', `${FADE}\ndiffuseColor.rgb *= vWildC * vWild.y;`);
    };
    mat.customProgramCacheKey = () => 'wild-far';
    this.mesh = new THREE.InstancedMesh(g, mat, cap); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.count = 0; this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.name = 'wild_far';
  }
  // a kind's light version goes into its place in the table: made from the parts of its LOD1 ([{ geo, mat, want }])
  async add(slot, parts) {
    const D = this.data, o = slot * FROWS * FW * 4, c = new THREE.Color(); let n = 0; D.fill(0, o, o + FROWS * FW * 4);
    for (const { geo, mat, want, hair } of parts) {
      const out = await lighter(geo, want, hair && /feather/.test(mat.name || '')); if (!out) continue; let { idx } = out; const { pos, nrm, bone, uv } = out, px = pixels(mat), t = px && mat.map.matrix.elements;
      if (hair) { const two = new Uint32Array(idx.length * 2); two.set(idx); for (let q = 0; q < idx.length; q += 3) { two[idx.length + q] = idx[q]; two[idx.length + q + 1] = idx[q + 2]; two[idx.length + q + 2] = idx[q + 1]; } idx = two; }
      let card = null; for (let q = 0; q < idx.length && n < FCORNERS; q++, n++) {
        const i = idx[q], k = o + n * 8; let r = 128, g = 110, b = 90;
        if (px && hair) { if (q % 3 === 0) card = under(px, t, uv, idx, q); [r, g, b] = card; } else if (px) { const u0 = uv[i * 2], v0 = uv[i * 2 + 1], u = (((t[0] * u0 + t[3] * v0 + t[6]) % 1) + 1) % 1, v = (((t[1] * u0 + t[4] * v0 + t[7]) % 1) + 1) % 1, at = (Math.min(px.h - 1, Math.floor((px.flip ? 1 - v : v) * px.h)) * px.w + Math.min(px.w - 1, Math.floor(u * px.w))) * 4; if (px.d[at + 3] > 20) { r = px.d[at]; g = px.d[at + 1]; b = px.d[at + 2]; } else [r, g, b] = px.mean; } else if (mat.color) { c.copy(mat.color).convertLinearToSRGB(); r = Math.round(c.r * 255); g = Math.round(c.g * 255); b = Math.round(c.b * 255); }
        D[k] = pos[i * 3]; D[k + 1] = pos[i * 3 + 1]; D[k + 2] = pos[i * 3 + 2]; D[k + 3] = r + g * 256 + b * 65536; D[k + 4] = nrm[i * 3]; D[k + 5] = nrm[i * 3 + 1]; D[k + 6] = nrm[i * 3 + 2]; D[k + 7] = bone[i];
      }
    }
    this.corners[slot] = n; this.tex.needsUpdate = true; return n / 3;
  }
  begin() { this.n = 0; this.most = 0; }
  put(slot, row, matrix, fade, tone) {
    const c = this.corners[slot], i = this.n; if (!c || i >= this.cap) return; matrix.toArray(this.mesh.instanceMatrix.array, i * 16); const a = this.inst.array; a[i * 4] = row; a[i * 4 + 1] = fade; a[i * 4 + 2] = tone; a[i * 4 + 3] = slot; this.n++; if (c > this.most) this.most = c;
  }
  // (a kind with fewer corners than the largest in the picture has empty triangles at the end: its table is zero there)
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (!this.n) return; this.mesh.geometry.setDrawRange(0, this.most); this.mesh.instanceMatrix.needsUpdate = true; this.inst.needsUpdate = true; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); this.tex.dispose(); }
}
// the model's picture, small and soft (a far animal is a few dots high): { d, w, h }
function pixels(mat) {
  const im = lookAt(mat.map); if (!im) return null; if (mat.map.matrixAutoUpdate) mat.map.updateMatrix();
  try { const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, S, S); const d = g.getImageData(0, 0, S, S).data, mean = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 120) { n++; for (let c = 0; c < 3; c++) mean[c] += d[i + c]; } return { d, w: S, h: S, flip: mat.map.flipY, mean: mean.map((x) => Math.round(x / (n || 1))) }; } catch { return null; }
}

// the mean colour of the picture under a triangle of a hair card, what is cut away not counted
function under(px, t, uv, idx, q) {
  let x0 = 1, x1 = 0, y0 = 1, y1 = 0; const w = (x) => x - Math.floor(x);
  for (let c = 0; c < 3; c++) { const i = idx[q + c], a = uv[i * 2], b = uv[i * 2 + 1], u = w(t[0] * a + t[3] * b + t[6]), v0 = w(t[1] * a + t[4] * b + t[7]), v = px.flip ? 1 - v0 : v0; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
  let n = 0, r = 0, g = 0, b = 0; for (let y = Math.floor(y0 * px.h); y < Math.ceil(y1 * px.h); y++) for (let x = Math.floor(x0 * px.w); x < Math.ceil(x1 * px.w); x++) { const at = (y * px.w + x) * 4; if (px.d[at + 3] > 120) { r += px.d[at]; g += px.d[at + 1]; b += px.d[at + 2]; n++; } }
  return n ? [Math.round(r / n), Math.round(g / n), Math.round(b / n)] : px.mean;
}

// ---------------------------------------------------------------- one kind of animal
export class SkinHerd {
  // cap: most drawn at once; bones: the table of poses (Bones); far: the draw of the far ones (Far), slot: this kind's place in it
  constructor(id, { cap = 16, shadows = false, bones: table, far = null, slot = 0 } = {}) {
    this.table = table; this.far = far; this.slot = slot;
    this.id = id; this.src = null; this.info = {}; this.cap = cap; this.shadows = shadows;
    this.group = new THREE.Group(); this.group.name = 'wild_' + id;
    this.clips = {}; this.bones = 0; this.ready = false; this.sets = [[], []]; this.counts = [0, 0, 0]; this.gone = false; this.bakeMs = 0; this.tris = [0, 0, 0];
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
    this.bones = skel.bones.length; if (this.bones > MAXB) throw new Error(`${this.id}: ${this.bones} bones, the table has ${MAXB}`);
    await this.bake(pause); if (this.gone) return;
    this.addSet(0, parts[0].map((o) => ({ geo: o.geometry, mat: o.material })));
    const mid = parts[1].length ? parts[1] : parts[0];
    this.addSet(1, mid.map((o) => ({ geo: o.geometry, mat: o.material })));
    await pause();
    const skin = mid.reduce((a, b) => (tris(b.geometry) > tris(a.geometry) ? b : a));
    if (this.far) this.tris[2] = await this.far.add(this.slot, mid.map((o) => ({ geo: o.geometry, mat: o.material, want: o === skin ? FAR_TRIS : FAR_HAIR, hair: o !== skin })).sort((a, b) => b.want - a.want)); if (this.gone) return;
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
  addSet(k, parts) {
    const inst = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); inst.setUsage(THREE.DynamicDrawUsage); let matrix = null;
    for (const p of parts) {
      const g = new THREE.BufferGeometry();       // the model's own corners (shared, not copied), our row and brightness
      for (const [name, a] of Object.entries(p.geo.attributes)) g.setAttribute(name, a);
      g.setIndex(p.geo.index); g.setAttribute('aWild', inst);
      const mat = wildSkin(p.mat.clone(), this.table.tex, false, 'skin');
      const im = new THREE.InstancedMesh(g, mat, this.cap); im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = this.shadows; im.name = `wild_${this.id}_${k}`;
      if (matrix) im.instanceMatrix = matrix; else { matrix = im.instanceMatrix; matrix.setUsage(THREE.DynamicDrawUsage); }
      if (im.castShadow) im.customDepthMaterial = wildSkin(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: p.mat.alphaTest, map: p.mat.alphaTest ? p.mat.map : null }), this.table.tex, false, 'depth');
      this.group.add(im); this.sets[k].push({ im, inst, matrix }); this.tris[k] += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
  }
  // ---- a frame: begin(), put() for each animal in view, end()
  begin() { this.counts[0] = this.counts[1] = this.counts[2] = 0; }
  put(k, row, matrix, fade, tone) {
    if (k === 2) { this.counts[2]++; if (this.far) this.far.put(this.slot, row, matrix, fade, tone); return; }
    const s = this.sets[k][0], i = this.counts[k]; if (!s || i >= this.cap) return;
    matrix.toArray(s.matrix.array, i * 16); const a = s.inst.array; a[i * 4] = row; a[i * 4 + 1] = fade; a[i * 4 + 2] = tone; this.counts[k]++;
  }
  end() {
    for (let k = 0; k < 2; k++) {
      const n = this.counts[k]; for (const s of this.sets[k]) { s.im.count = n; s.im.visible = n > 0; }
      if (n && this.sets[k][0]) { this.sets[k][0].matrix.needsUpdate = true; this.sets[k][0].inst.needsUpdate = true; }
    }
  }
  // the bones of one animal: clip a at ta seconds, over it clip b at tb by w (0: only a)
  pose(row, a, ta, b, tb, w) {
    const A = this.clips[a]; if (!A) return; const n = this.bones * 12, D = this.table.data, o = row * this.table.w;
    let f = (ta / A.dur) * (A.loop ? A.n : A.n - 1), i = Math.floor(f), u = f - i; const a0 = (A.loop ? i % A.n : Math.min(i, A.n - 1)) * n, a1 = (A.loop ? (i + 1) % A.n : Math.min(i + 1, A.n - 1)) * n, F = A.F;
    const B = w > 0.001 && b !== a ? this.clips[b] : null;
    if (!B) { for (let k = 0; k < n; k++) { const x = F[a0 + k]; D[o + k] = x + (F[a1 + k] - x) * u; } } else {
      f = (tb / B.dur) * (B.loop ? B.n : B.n - 1); i = Math.floor(f); const v = f - i, b0 = (B.loop ? i % B.n : Math.min(i, B.n - 1)) * n, b1 = (B.loop ? (i + 1) % B.n : Math.min(i + 1, B.n - 1)) * n, H = B.F;
      for (let k = 0; k < n; k++) { const x = F[a0 + k], y = H[b0 + k], p = x + (F[a1 + k] - x) * u; D[o + k] = p + (y + (H[b1 + k] - y) * v - p) * w; }
    }
    this.table.dirty = true;
  }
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
    this.sets = [[], []]; this.clips = {};
  }
}
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
// a light version of a skin: the corners cut apart for the picture's seams are one again (so it can be simplified across
// them), then as few triangles as asked.  { idx, pos, nrm, uv, bone }: bone packs the two strongest (Far)
// cards: feathers, each a card of two triangles: every so many-th card whole
async function lighter(geo, want, cards = false) {
  try { await MeshoptSimplifier.ready; } catch { return null; }
  const p = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, S = geo.attributes.skinIndex, W = geo.attributes.skinWeight, map = new Map(), to = new Uint32Array(p.count), first = [];
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`; let v = map.get(k); if (v === undefined) { v = first.length; map.set(k, v); first.push(i); } to[i] = v; }
  const n = first.length, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), bone = new Float32Array(n);
  for (let i = 0; i < p.count; i++) { const v = to[i]; nrm[v * 3] += N.getX(i); nrm[v * 3 + 1] += N.getY(i); nrm[v * 3 + 2] += N.getZ(i); }
  for (let v = 0; v < n; v++) {
    const i = first[v], l = Math.hypot(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]) || 1; for (let c = 0; c < 3; c++) nrm[v * 3 + c] /= l; pos[v * 3] = p.getX(i); pos[v * 3 + 1] = p.getY(i); pos[v * 3 + 2] = p.getZ(i); if (U) { uv[v * 2] = U.getX(i); uv[v * 2 + 1] = U.getY(i); }
    let b0 = 0, w0 = -1, b1 = 0, w1 = -1; for (let c = 0; c < 4; c++) { const w = W.getComponent(i, c), b = S.getComponent(i, c); if (w > w0) { b1 = b0; w1 = w0; b0 = b; w0 = w; } else if (w > w1) { b1 = b; w1 = w; } } if (w1 <= 0) { b1 = b0; w1 = 0; }
    bone[v] = b0 + b1 * 64 + Math.round((w0 / Math.max(1e-6, w0 + w1)) * 255) * 4096;
  }
  const src = geo.index ? geo.index.array : null, m = src ? src.length : p.count, L = []; for (let q = 0; q + 2 < m; q += 3) { const a = to[src ? src[q] : q], b = to[src ? src[q + 1] : q + 1], c = to[src ? src[q + 2] : q + 2]; if (a !== b && b !== c && c !== a) L.push(a, b, c); }
  let idx = new Uint32Array(L);
  if (cards && idx.length > want * 3) { const n = Math.ceil(idx.length / (want * 3)), C = []; for (let q = 0; q + 5 < idx.length; q += 6 * n) for (let c = 0; c < 6; c++) C.push(idx[q + c]); idx = new Uint32Array(C); } else if (idx.length > want * 3) try { let [out] = MeshoptSimplifier.simplify(idx, pos, 3, want * 3, 0.08, []); if (out.length > want * 3 * 1.5 && MeshoptSimplifier.simplifySloppy) { const [o2] = MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, want * 3, 0.06); if (o2 && o2.length > want) out = o2; } if (out && out.length >= want * 1.2) idx = out; } catch { /* as it is */ }
  return { idx, pos, nrm, uv, bone };
}

// ---------------------------------------------------------------- the soft patches under the bodies
export class Blobs {
  constructor(cap) {
    const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    r.addColorStop(0, 'rgba(0,0,0,0.8)'); r.addColorStop(0.4, 'rgba(0,0,0,0.5)'); r.addColorStop(0.75, 'rgba(0,0,0,0.13)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S);
    this.tex = new THREE.CanvasTexture(cv); this.cap = cap; this.n = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, opacity: 0.6, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; this.mesh.renderOrder = -3; this.mesh.name = 'wild_blobs';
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
