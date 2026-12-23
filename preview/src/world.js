// World tiles: ground, the static town mesh, trees and place markers, put at their world position.
//
// Coordinates (docs/design/14-engine-plan.md B3):
//   world      x_km east, y_km north
//   tile-local pos[0] east, pos[1] north in metres from the tile's south-west corner; rot = radians counter-clockwise
//   here       three.js x = east, y = up, z = -north (the same as glTF), relative to the floating origin O (whole km)
import * as THREE from 'three';
import { gltfLoader } from './gltf.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { staticMaterial, groundMaterial } from './materials.js';
import { NearProps, NearAnimals } from './life.js';
import { SchoolDressing } from './school.js';
import { addGroundDetail, setGroundOrigin } from './render/terrain.js';
import { RQ } from './render/quality.js';
import { buildBvh, positions } from './render/bvh.js';
import { sightCut } from './render/sightcut.js';
import { content } from './ui/content.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { timed, span } from './render/perf.js';
import { SHORT, bigFace } from './render/pieces.js';
import { openPalace } from './render/doorways.js';
import { Landmarks, marksOf, markAt, markBox, markable, markNear } from './render/landmarks.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const gltf = gltfLoader();
const loadGLB = (url) => new Promise((ok, fail) => gltf.load(url, ok, undefined, fail));

// ---------------------------------------------------------------- trees
// The 7 tree models of pipeline/real.py tree_lib() (+ bush), as height and crown radius in metres at scale 1
// (measured from pipeline/tree/*.json.gz).  The preview draws each as a trunk and a few leaf clumps.
const TREE_MODELS = [
  { h: 13.8, r: 7.7, kind: 'neem' }, { h: 12.5, r: 7.2, kind: 'fig' }, { h: 10.4, r: 5.0, kind: 'neem' }, { h: 9.9, r: 4.8, kind: 'fig' },
  { h: 12.5, r: 6.3, kind: 'neem' }, { h: 10.8, r: 5.3, kind: 'neem' }, { h: 7.3, r: 3.7, kind: 'neem' }, { h: 3.2, r: 2.4, kind: 'bush' },
];

function rand(seed) {             // small fixed random numbers so every tree model looks the same each time
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// low: the phone's far trees, about a ninth of the triangles (3 coarser clumps, a 5-sided trunk without caps), a bit
// bigger clumps so the crown keeps its size
function treeGeometries(model, seed, low = false) {
  const R = rand(seed);
  const { h, r } = model;
  const trunkH = h * 0.55;
  const trunk = new THREE.CylinderGeometry(r * 0.045, r * 0.075, trunkH, low ? 5 : 7, 1, low);
  trunk.translate(0, trunkH / 2, 0);
  const clumps = [];
  const n = low ? (model.kind === 'bush' ? 2 : 3) : model.kind === 'bush' ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = R() * r * (low ? 0.4 : 0.55);
    const cr = r * (0.42 + R() * 0.25) * (low ? 1.25 : 1);
    const sy = 0.62 + R() * 0.2;
    const y = model.kind === 'bush' ? h * 0.45 : h - cr * 0.8 - R() * h * 0.18;
    const c = new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d);
    // a lumpy ball: the corners jittered (shared corners move together, so there are no cracks); normals point out
    // from the middle of the clump, so it is lit softly like a mass of leaves, not like cut stone
    const g = mergeVertices(new THREE.IcosahedronGeometry(cr, low ? 0 : 1).deleteAttribute('normal').deleteAttribute('uv'));
    const p = g.attributes.position, nrm = new Float32Array(p.count * 3), v = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k); const n = v.clone().normalize();
      v.multiplyScalar(1 + (R() - 0.5) * 0.5); v.y *= sy;
      p.setXYZ(k, v.x + c.x, v.y + c.y, v.z + c.z);
      nrm[k * 3] = n.x; nrm[k * 3 + 1] = n.y * 0.8 + 0.2; nrm[k * 3 + 2] = n.z;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    clumps.push(g.toNonIndexed());
  }
  const leaves = mergeGeometries(clumps);
  if (!low) return { trunk, leaves };
  // the phone: trunk and crown in one mesh (one draw a model, not two), the trunk's corners marked by `bark`
  const tr = trunk.toNonIndexed(); tr.deleteAttribute('uv');
  tr.setAttribute('bark', new THREE.BufferAttribute(new Float32Array(tr.attributes.position.count).fill(1), 1));
  leaves.setAttribute('bark', new THREE.BufferAttribute(new Float32Array(leaves.attributes.position.count), 1));
  return { trunk: null, leaves: mergeGeometries([leaves, tr]) };
}

const TREE_GEOS = TREE_MODELS.map((m, i) => treeGeometries(m, 77 + i * 31));
let TREE_GEOS_LOW = null;
const treeGeos = () => (RQ.light ? (TREE_GEOS_LOW || (TREE_GEOS_LOW = TREE_MODELS.map((m, i) => treeGeometries(m, 77 + i * 31, true)))) : TREE_GEOS);
const TRUNK_MAT = new THREE.MeshStandardMaterial({ color: 0x6a5240, roughness: 0.95 });          // (bark brown in the shade too, not black)
const LEAF_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
// the far leaf clumps get a pattern of lighter leaf sprays and dark gaps (a small picture laid on at a slant),
// and are darker underneath, so from afar they read as foliage
function leafPattern() {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'); g.fillStyle = '#262626'; g.fillRect(0, 0, S, S);
  let s = 3; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 110; i++) {
    const v = Math.round(70 + R() * 185), x = R() * S, y = R() * S, r = 6 + R() * 12;
    g.fillStyle = `rgb(${v},${v},${v})`;
    for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * 0.6, R() * 3, 0, Math.PI * 2); g.fill(); }
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  return t;
}
const LEAF_TEX = typeof document !== 'undefined' ? leafPattern() : null;
LEAF_MAT.onBeforeCompile = (sh) => {
  sh.uniforms.leafTex = { value: LEAF_TEX };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeafP;\nvarying vec3 vLeafN;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeafP = position; vLeafN = normal;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D leafTex;\nvarying vec3 vLeafP;\nvarying vec3 vLeafN;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 ln = normalize(vLeafN);
      float lt = texture2D(leafTex, vec2(vLeafP.x + vLeafP.z * 0.6, vLeafP.y - vLeafP.z * 0.5) * 0.2).r;
      // sprays lit, the gaps between them dark, the underside in the crown's own shade, the top a little yellower
      // (the shade under a crown lit from the sky round it and the ground below: green, not black)
      diffuseColor.rgb *= (0.55 + 0.85 * lt) * (0.74 + 0.26 * smoothstep(-0.6, 0.7, ln.y));
      diffuseColor.rgb *= mix(vec3(1.0), vec3(1.08, 1.04, 0.86), smoothstep(0.3, 0.9, ln.y) * lt);`)
    // a ragged edge: toward the outline of each clump (the surface seen edge-on) the darker gaps of the pattern are cut
    // away, so the crown is not a smooth ball against the sky
    .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      // (the pattern read again larger, sprays and gaps of one to three metres, so the cut still shows from a hundred
      // metres, where the fine pattern is averaged away)
      { float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        float lc = texture2D(leafTex, vec2(vLeafP.x + vLeafP.z * 0.6, vLeafP.y - vLeafP.z * 0.5) * 0.06 + 0.37).r;
        if (LEAF_CUT mix(lt, lc, 0.65) < rim * 1.35 - 0.32) discard; }`);
  sh.fragmentShader = sh.fragmentShader.replace('LEAF_CUT', '');
};
LEAF_MAT.customProgramCacheKey = () => 'far-leaves';
// the phone's one-draw trees: the leaf material, and the trunk's colour where `bark` is 1
const TREE_MAT_PHONE = LEAF_MAT.clone();
TREE_MAT_PHONE.onBeforeCompile = (sh) => {
  LEAF_MAT.onBeforeCompile(sh);
  sh.fragmentShader = sh.fragmentShader.replace('if ( mix(', 'if (vBark < 0.5 && mix(');
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float bark;\nvarying float vBark;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBark = bark;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBark;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.085, 0.055), vBark);');
};
TREE_MAT_PHONE.customProgramCacheKey = () => 'far-trees-phone';
// dusty dry-season greens: olive, some yellower or browner crowns among them, never a clean bright green
const LEAF_COLOURS = { neem: [0x3e5222, 0x4a5a26, 0x34461c, 0x56582a], fig: [0x31471e, 0x3c5224, 0x48582a], bush: [0x5a5a2c, 0x4c5226, 0x625a30] };

// Far trees of one tile: one instanced trunk + leaf-clump mesh per model.  Trees near the walker are left out here
// and drawn by NearTrees with the real models; on the phone tier so are the trees past its view distance (the
// instances drawn are packed to the front, so the left-out ones cost nothing).
function makeTrees(trees, castShadow) {
  const group = new THREE.Group(); group.name = 'trees';
  const byModel = TREE_MODELS.map(() => []);
  trees.forEach((t, i) => { t.index = i; byModel[Math.min(t.model ?? 0, TREE_MODELS.length - 1)].push(t); });
  group.userData.parts = []; group.userData.near = null; group.userData.cut = null;
  const geos = treeGeos();
  // the phone: all the tile's trees in one draw, each left out while it is not in view
  if (trees.length && geos.every((g) => !g.trunk)) {
    const used = byModel.map((l, mi) => (l.length ? geos[mi].leaves : null)), corners = used.reduce((n, g) => n + (g ? g.attributes.position.count : 0), 0);
    const one = new THREE.BatchedMesh(trees.length, corners, 0, TREE_MAT_PHONE); one.name = 'far_trees'; one.sortObjects = false; one.frustumCulled = false;
    one.castShadow = castShadow; one.receiveShadow = true; one.userData.cast0 = castShadow; group.add(one);
    byModel.forEach((list, mi) => {
      if (!list.length) return;
      const id = one.addGeometry(used[mi]), shades = LEAF_COLOURS[TREE_MODELS[mi].kind], at = [];
      list.forEach((t, i) => {
        const k = one.addInstance(id); at.push(k); one.setMatrixAt(k, treeMatrix(t, _m4));
        _col.setHex(shades[i % shades.length]); _col.multiplyScalar(0.85 + ((i * 37) % 10) / 30); one.setColorAt(k, _col);
      });
      group.userData.parts.push({ list, one, at });
    });
    setFarTrees(group, null);
    return group;
  }
  byModel.forEach((list, mi) => {
    if (!list.length) return;
    const g = geos[mi];
    const trunk = g.trunk ? new THREE.InstancedMesh(g.trunk, TRUNK_MAT, list.length) : null;
    const leaves = new THREE.InstancedMesh(g.leaves, g.trunk ? LEAF_MAT : TREE_MAT_PHONE, list.length);
    for (const m of trunk ? [trunk, leaves] : [leaves]) { m.castShadow = castShadow; m.receiveShadow = true; m.userData.cast0 = castShadow; group.add(m); }
    group.userData.parts.push({ list, trunk, leaves, shades: LEAF_COLOURS[TREE_MODELS[mi].kind] });
  });
  setFarTrees(group, null);
  return group;
}

// Trees whose foot is inside something built: three of the school's shade trees stood in the city wall (a crown hung on the wall
// without a trunk), the palace garden's stood 1.8 m deep in its terrace.  On a flat top not much higher the tree is lifted onto it,
// else it is taken out (far away, as land.js does).  Returns [lifted, taken out].
export function freeRoots(trees, bvh) {
  const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0)), n = [0, 0];
  for (const t of trees) {
    if (t.pos[0] < -9999) continue;
    ray.origin.set(t.pos[0], t.z + 60, -t.pos[1]);
    const hit = bvh.raycastFirst(ray, THREE.DoubleSide); if (!hit) continue;
    const up = hit.point.y - t.z, flat = Math.abs(hit.face.normal.y) > 0.95; if (up < 1.2) continue;                  // (0.7: the round stone seats laid about a tree)
    if (up < 2.1 && flat) { t.z = hit.point.y; n[0]++; } else { t.pos = [-99999, -99999]; n[1]++; }
  }
  return n;
}

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function treeMatrix(t, out) {
  const k = 0.62 * t.size;                          // the same scale tile_build.py gives real.put_tree()
  _p.set(t.pos[0], t.z - 0.1, -t.pos[1]); _q.setFromAxisAngle(_up, t.rot || 0); _s.set(k, k, k);
  return out.compose(_p, _q, _s);
}
// near: a Set of tree indices of this tile drawn as real models (left out here), or null (the last one given is kept);
// cut: { x, z, r } a circle in the tile's own metres (three.js x, z) outside which no far tree is drawn, or null
const _col = new THREE.Color();
function setFarTrees(group, near, cut) {
  const U = group.userData;
  if (near !== undefined) U.near = near;
  if (cut !== undefined) U.cut = cut;
  const nr = U.near, c = U.cut, r2 = c ? c.r * c.r : 0;
  for (const { list, trunk, leaves, shades, one, at } of U.parts) {
    let n = 0;
    if (one) {
      // (a tree the open country took away stands far outside the tile: land.js)
      list.forEach((t, i) => one.setVisibleAt(at[i], t.pos[0] > -9999 && !(nr && nr.has(t.index)) && !(c && (t.pos[0] - c.x) ** 2 + (-t.pos[1] - c.z) ** 2 > r2)));
      continue;
    }
    list.forEach((t, i) => {
      if (nr && nr.has(t.index)) return;
      if (c && (t.pos[0] - c.x) ** 2 + (-t.pos[1] - c.z) ** 2 > r2) return;
      const m = treeMatrix(t, _m4); if (trunk) trunk.setMatrixAt(n, m); leaves.setMatrixAt(n, m);
      _col.setHex(shades[i % shades.length]); _col.multiplyScalar(0.85 + ((i * 37) % 10) / 30); leaves.setColorAt(n, _col);
      n++;
    });
    for (const im of trunk ? [trunk, leaves] : [leaves]) {
      im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true;
      if (n) im.computeBoundingSphere();
    }
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  }
}

// A geometry with fewer triangles (meshoptimizer's simplifier: it only drops corners, so the texture coordinates and
// normals of the ones kept stay right): keep about `keep` of them, moving the surface by at most `err` of the model's size.
async function lighter(geo, keep, err) {
  const t0 = performance.now();
  try { await MeshoptSimplifier.ready; } catch { return geo; }
  if (!geo.index || geo.index.count < 3000) return geo;
  const pos = geo.attributes.position, F = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { F[i * 3] = pos.getX(i); F[i * 3 + 1] = pos.getY(i); F[i * 3 + 2] = pos.getZ(i); }
  const idx = new Uint32Array(geo.index.array);
  let lod = null;
  try { [lod] = MeshoptSimplifier.simplify(idx, F, 3, Math.floor((idx.length * keep) / 3) * 3, err, []); } catch { return geo; }
  if (!lod || lod.length < 3 || lod.length > idx.length * 0.9) return geo;
  const g = geo.clone();
  g.setIndex(new THREE.BufferAttribute(pos.count > 65535 ? lod : new Uint16Array(lod), 1));
  span('tree_lod', performance.now() - t0);
  return g;
}

// Leaf cards thinned out: about `keep` of the cards (each a small picture of a leaf spray on two triangles), each kept one
// made 1 / sqrt(keep) larger about its middle, so the crown keeps its size, cover and shade with fewer, larger sprays.
function thinCards(geo, keep) {
  const t0 = performance.now();
  if (!geo.index) return geo;
  const idx = geo.index.array, pos = geo.attributes.position, n = pos.count;
  const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
  const find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]); par[find(idx[t + 1])] = a; par[find(idx[t + 2])] = a; }
  const k = 1 / Math.sqrt(keep), kept = new Uint8Array(n), out = [];
  let card = 0; const chosen = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const r = find(idx[t]);
    let on = chosen.get(r);
    if (on === undefined) { on = ((card++ * 0.6180339887) % 1) < keep; chosen.set(r, on); }
    if (on) { out.push(idx[t], idx[t + 1], idx[t + 2]); kept[idx[t]] = kept[idx[t + 1]] = kept[idx[t + 2]] = 1; }
  }
  if (card < 50) return geo;
  // the middle of each kept card, then its corners pushed out from it
  const sum = new Map();
  for (let i = 0; i < n; i++) if (kept[i]) { const r = find(i); const c = sum.get(r) || [0, 0, 0, 0]; c[0] += pos.getX(i); c[1] += pos.getY(i); c[2] += pos.getZ(i); c[3]++; sum.set(r, c); }
  const P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (kept[i]) { const c = sum.get(find(i)); const cx = c[0] / c[3], cy = c[1] / c[3], cz = c[2] / c[3]; x = cx + (x - cx) * k; y = cy + (y - cy) * k; z = cz + (z - cz) * k; }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
  }
  const g = geo.clone();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  span('tree_lod', performance.now() - t0);
  return g;
}

// Real tree models (pipeline/tree, exported by build_assets.py) for the trees near the walker.
const NEAR_MAX = 120;               // most real trees of one model drawn at once
const SHADOW_NEAR = 34;             // the phone tier: the near trees drawn into the sun shadow map (m)
function shadowCountOn() { this.userData.drawCount = this.count; this.count = Math.min(this.count, this.userData.nShadow ?? this.count); }
function shadowCountOff() { if (this.userData.drawCount !== undefined) this.count = this.userData.drawCount; }
class NearTrees {
  constructor(manifest, base, castShadow, near = 110) {
    this.near = near;                 // metres around the walker drawn with the real models
    this.group = new THREE.Group(); this.group.name = 'near_trees';
    this.ready = false; this.meshes = []; this.castShadow = castShadow;
    if (!manifest.trees) return;
    const tl = new THREE.TextureLoader();
    const tex = (f, rep) => { const t = tl.load(base + 'trees/' + f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
    const mats = {
      leaf_neem: new THREE.MeshStandardMaterial({ map: tex('leaf_neem.png'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.6, color: new THREE.Color(0.75 * 0.85, 0.95 * 0.85, 0.6 * 0.85) }),
      leaf_fig: new THREE.MeshStandardMaterial({ map: tex('leaf_fig.png'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.6, color: new THREE.Color(0.62 * 0.75, 0.85 * 0.75, 0.5 * 0.75) }),
      bark_oak: new THREE.MeshStandardMaterial({ map: tex('bark_oak.jpg', [1, 4]), roughness: 0.9, color: new THREE.Color(0.8, 0.72, 0.62) }),
      bark_willow: new THREE.MeshStandardMaterial({ map: tex('bark_willow.jpg', [1, 4]), roughness: 0.9, color: new THREE.Color(0.7, 0.62, 0.52) }),
    };
    for (const m of Object.values(mats)) sightCut(m);          // the follow camera sees through a crown it is in (render/sightcut.js)
    // (the tree models still to come in the phone app's download: the far trees stand in until they are in)
    const url = base + manifest.trees.glb, here = content.has(url);
    const loading = loadGLB(url).then(async (g) => {
      const parts = {};
      g.scene.traverse((o) => { if (o.isMesh) parts[o.userData.name || o.name] = o; });
      for (let k = 0; k < TREE_MODELS.length; k++) {
        const row = [];
        for (const part of ['trunk', 'leaves']) {
          const src = parts[`tree${k}_${part}`]; if (!src) continue;
          // the phone: the trunk and its branches with about a quarter of their triangles (3k-12k each; the bark at a
          // phone's size shows no difference), and half the leaf cards, larger (a phone's low step: less again)
          let geo = src.geometry;
          if (RQ.light) geo = part === 'trunk' ? await lighter(geo, RQ.low ? 0.18 : 0.25, 0.006) : thinCards(geo, RQ.low ? 0.4 : 0.5);
          const im = new THREE.InstancedMesh(geo, mats[src.material.name] || mats.leaf_neem, NEAR_MAX);
          im.count = 0; im.castShadow = castShadow; im.receiveShadow = true; im.frustumCulled = false;
          // the colours from the start, so the shader made before the first update is the one it draws with
          im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NEAR_MAX * 3).fill(1), 3);
          im.onBeforeShadow = shadowCountOn; im.onAfterShadow = shadowCountOff;
          this.group.add(im); row.push(im);
        }
        this.meshes.push(row);
      }
      this.ready = true;
      if (!here && this.onLate) this.onLate();
    });
    this.loading = here ? loading : (loading.catch(() => {}), Promise.resolve());
  }
  // world: the World; centre: walker position (three.js, relative to the origin)
  // The trees nearest come first in each model's list: on the phone tier only those within SHADOW_NEAR metres are
  // drawn into its small sun shadow map round the hero (the others' shadows would fall outside it).
  update(world, centre) {
    if (!this.ready) return;
    const tm = new THREE.Matrix4(), col = new THREE.Color();
    const lists = this.meshes.map(() => []);
    for (const e of world.tiles.values()) {
      const near = new Set(); const ox = e.group.position.x, oz = e.group.position.z;
      const trees = e.place.trees || [];
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i]; const dx = ox + t.pos[0] - centre.x, dz = oz - t.pos[1] - centre.z, d2 = dx * dx + dz * dz;
        if (d2 > this.near * this.near) continue;
        const k = Math.min(t.model ?? 0, TREE_MODELS.length - 1); if (lists[k].length >= NEAR_MAX) continue;
        near.add(i);
        lists[k].push({ d2, m: e.group.matrixWorld.clone().multiply(treeMatrix(t, tm)), shade: 0.8 + ((i * 7) % 9) / 22 });   // each tree a little lighter or darker
      }
      setFarTrees(e.trees, near);
    }
    // the land's trees near him (src/land/flora.js): the same real models, so no ball-shaped tree stands close
    if (world.land) for (const t of world.land.flora.realList) {
      const dx = t.m.elements[12] - centre.x, dz = t.m.elements[14] - centre.z;
      const k = Math.min(t.model, TREE_MODELS.length - 1); if (lists[k].length >= NEAR_MAX) continue;
      lists[k].push({ d2: dx * dx + dz * dz, m: t.m, shade: t.shade });
    }
    lists.forEach((list, k) => {
      list.sort((a, b) => a.d2 - b.d2);
      let nShadow = 0;
      list.forEach((it, n) => { if (it.d2 < SHADOW_NEAR * SHADOW_NEAR) nShadow = n + 1; for (const im of this.meshes[k]) { im.setMatrixAt(n, it.m); im.setColorAt(n, col.setScalar(it.shade)); } });
      for (const im of this.meshes[k]) {
        im.count = list.length; im.visible = list.length > 0; im.userData.nShadow = RQ.light ? nShadow : list.length;
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      }
    });
  }
}

// ---------------------------------------------------------------- the phone's pieces
// A big mesh of a tile (the town's walls and roofs of one material) is one draw over the whole
// square km: never out of view, never far.  For the phone tier it is drawn as square pieces of `cell` metres instead
// (they share the mesh's vertex buffers, only the triangle list is their own), so the pieces behind the camera or past
// the view distance are not drawn.  The whole mesh stays (hidden) for the walking rays, the colliders and the grass mask.
// All pieces of a material are one draw (a BatchedMesh that shares the mesh's corners: WEBGL_multi_draw, in every
// Android browser of the last years; where it is missing three.js draws them one by one), so they can be small.
const PIECE = 125, PIECE_SHORT = 62.5, PIECE_MIN = 1500;        // metres; meshes under PIECE_MIN triangles stay whole
async function chunkMesh(mesh, group, cell = PIECE, pause = () => null, marks = []) {
  const g = mesh.geometry, pos = g.attributes.position, idx = g.index;
  const n = idx ? idx.count : pos.count; if (n < 3) return [];
  // (a copy: the collision tree made meanwhile puts the mesh's own list in another order, and that may fall in a pause below)
  const ia0 = idx ? idx.array.slice() : null;
  group.updateMatrixWorld(true);
  const toTile = new THREE.Matrix4().copy(group.matrixWorld).invert().multiply(mesh.matrixWorld);
  // every corner once: its place in the mesh's own space (the pieces' bounds) and in the tile's (which piece)
  let t0 = performance.now();
  const brk = async () => { span('tile_pieces', performance.now() - t0); await pause(); t0 = performance.now(); };
  const nv = pos.count, L = positions(g), TX = new Float32Array(nv), TY = new Float32Array(nv), TZ = new Float32Array(nv);
  const e = toTile.elements;
  for (let i = 0; i < nv; i++) {
    const x = L[i * 3], y = L[i * 3 + 1], z = L[i * 3 + 2];
    TX[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; TY[i] = e[1] * x + e[5] * y + e[9] * z + e[13]; TZ[i] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
  await brk();
  const buckets = new Map(), short = SHORT[mesh.material.name];
  for (let t = 0; t < n; t += 3) {
    const a = ia0 ? ia0[t] : t, b = ia0 ? ia0[t + 1] : t + 1, c = ia0 ? ia0[t + 2] : t + 2;
    // (a large face of a fine-detail material, a roof of timber: in a piece that is drawn as far as the walls are; those
    // of a landmark, the palace or a gate: in one that gives way to its plain shell, render/landmarks.js)
    const big = !short || bigFace(TX, TY, TZ, a, b, c), mark = marks.length && big ? markAt(marks, (TX[a] + TX[b] + TX[c]) / 3, (TZ[a] + TZ[b] + TZ[c]) / 3) : -1;
    const key = mark >= 0 ? 'mark ' + mark : (short && big ? 'big ' : '') + Math.floor((TX[a] + TX[b] + TX[c]) / 3 / cell) + ',' + Math.floor(-(TZ[a] + TZ[b] + TZ[c]) / 3 / cell);
    let list = buckets.get(key); if (!list) buckets.set(key, (list = []));
    list.push(t);
  }
  const ia = new (nv > 65535 ? Uint32Array : Uint16Array)(n), boxes = [], ranges = [], bounds = []; let at = 0;
  for (const [key, list] of buckets) {
    await brk();
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    let tx0 = Infinity, tx1 = -Infinity, tz0 = Infinity, tz1 = -Infinity;
    const start = at;
    for (const t of list) for (let k = 0; k < 3; k++) {
      const i = ia0 ? ia0[t + k] : t + k; ia[at++] = i;
      const x = L[i * 3], y = L[i * 3 + 1], z = L[i * 3 + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
      if (TX[i] < tx0) tx0 = TX[i]; if (TX[i] > tx1) tx1 = TX[i]; if (TZ[i] < tz0) tz0 = TZ[i]; if (TZ[i] > tz1) tz1 = TZ[i];
    }
    const box = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
    ranges.push({ start, count: at - start }); 
    // (in the tile's metres; how near it is drawn; part of a landmark)
    if (key.startsWith('mark')) boxes.push([...markBox(marks[+key.slice(5)]), Infinity, true]); else boxes.push([tx0, tx1, tz0, tz1, (!key.startsWith('big') && short) || Infinity, false]);
    bounds.push({ boxInitialized: true, box, sphereInitialized: true, sphere: box.getBoundingSphere(new THREE.Sphere()) });
  }
  // The pieces as ranges of one triangle list over the mesh's own corners.  BatchedMesh.addGeometry would copy every
  // corner; its own lists are filled instead (three.js r169; test_speed checks that the town is drawn in few draws).
  const c = new THREE.BatchedMesh(ranges.length, 0, 0, mesh.material);
  for (const [name, a] of Object.entries(g.attributes)) c.geometry.setAttribute(name, a);
  c.geometry.setIndex(new THREE.BufferAttribute(ia, 1));
  c._geometryInitialized = true; c._geometryCount = ranges.length; c._drawRanges.push(...ranges); c._bounds.push(...bounds);
  for (let i = 0; i < ranges.length; i++) c.addInstance(i);
  c.sortObjects = false; c.frustumCulled = false; c.raycast = () => {};      // (rays go to the whole mesh and the collider)
  c.name = mesh.name + '_piece'; c.userData.chunk = true;
  c.position.copy(mesh.position); c.quaternion.copy(mesh.quaternion); c.scale.copy(mesh.scale);
  c.renderOrder = mesh.renderOrder; c.castShadow = mesh.castShadow; c.receiveShadow = mesh.receiveShadow;
  // (the ground's pieces say so: land.js clearTile takes the houses off a story place's open ground, and took the earth
  // with them, so that the water and the sky were seen through it; test_ground.mjs)
  c.userData.isGround = mesh.userData.isGround || undefined;
  c.userData.cast0 = mesh.castShadow; c.userData.boxes = boxes;
  mesh.parent.add(c);
  span('tile_pieces', performance.now() - t0);
  mesh.visible = false; mesh.userData.chunked = true;
  return [c];
}

// ---------------------------------------------------------------- one tile
// opts.pause: an async break between the parts of the work (streaming after the title); the BVHs are made in a worker
// (src/render/bvh.js) while the rest is done, and the tile is ready when they are
export async function loadTile(tile, base, opts) {
  const pause = opts.pause || (() => null);
  const group = new THREE.Group(); group.name = tile.id;
  group.userData.tile = tile;
  const tf = performance.now();
  const [ter, st, place, groundBuf] = await Promise.all([
    loadGLB(base + tile.terrain), loadGLB(base + (tile.static_pbr || tile.static)),
    fetch(base + tile.placements).then((r) => r.json()),
    fetch(base + tile.ground).then((r) => r.arrayBuffer()),
  ]);
  span('tile_files', performance.now() - tf);

  // Ground: the exported mesh as built.  PBR tiles (manifest terrain_layers): keep the glTF materials, the first
  // primitive is the opaque base layer, the others are ground layers blended over it (COLOR_0 alpha = how much shows).
  let terrain = null;
  const layers = [];
  ter.scene.traverse((o) => { if (o.isMesh) { if (!terrain) terrain = o; layers.push(o); } });
  if (tile.terrain_layers && tile.terrain_layers.length && terrain.material.map) {
    layers.forEach((m, i) => {
      m.receiveShadow = true;
      // detail over the photo layers: patches of colour, paths (src/render/terrain.js); the base photo, under most of
      // the ground, is also read a second time so its repeat does not show
      addGroundDetail(m.material, { layer: i === 0 ? 'base' : /grass/.test(m.material.name) ? 'grass' : 'over', retile: i === 0 });
      for (const t of [m.material.map, m.material.normalMap, m.material.roughnessMap]) if (t) t.anisotropy = RQ.aniso;
      if (i > 0) { m.renderOrder = i; m.material.depthWrite = false; }
    });
    const bvh = buildBvh(terrain.geometry);
    terrain.name = 'ground'; terrain.userData.isGround = true;
    ter.scene.name = 'ground_layers';
    group.add(ter.scene);
    await pause();
    return finishTile(group, terrain, st, place, opts, bvh);
  }
  const geo = terrain.geometry;
  const n = tile.grid_n, step = tile.grid_m, rgb = new Uint8Array(groundBuf);
  const pos = geo.attributes.position, colours = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let k = 0; k < pos.count; k++) {
    const i = Math.min(n - 1, Math.max(0, Math.round(pos.getX(k) / step)));
    const j = Math.min(n - 1, Math.max(0, Math.round(-pos.getZ(k) / step)));
    const o = (j * n + i) * 3;
    c.setRGB(rgb[o] / 255, rgb[o + 1] / 255, rgb[o + 2] / 255, THREE.SRGBColorSpace);
    colours[k * 3] = c.r; colours[k * 3 + 1] = c.g; colours[k * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const bvh = buildBvh(geo);
  const ground = new THREE.Mesh(geo, groundMaterial());
  ground.name = 'ground'; ground.receiveShadow = true; ground.userData.isGround = true;
  group.add(ground);
  await pause();
  return finishTile(group, ground, st, place, opts, bvh);
}

const FLAT_PBR = new Set(['road', 'yard', 'crop', 'street', 'sand']);
const WATERS = new Set(['river', 'water', 'moat']);
async function finishTile(group, ground, st, place, opts, groundBvh) {
  const pause = opts.pause || (() => null);
  const tile = group.userData.tile;
  // Static town mesh: walls, gates, palace, houses, huts, roads, river strip, fields.
  // PBR tiles (manifest static_pbr): GLTFLoader already made MeshStandardMaterial with map, normalMap, roughnessMap,
  // aoMap and vertex colours (COLOR_0 = colour variation x baked corner shading); flat shading where the mesh has no normals.
  timed('tile_doors', () => openPalace(place, st.scene));      // the palace's steps and the doors of its hall
  const solids = [];
  st.scene.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material.name || 'mud';
    if (tile.static_pbr && !['river', 'water', 'moat'].includes(name)) {
      const m = o.material;
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = RQ.aniso;
      if (FLAT_PBR.has(name)) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }
    } else o.material = staticMaterial(name);
    if (!o.material.flatShading && !o.geometry.attributes.normal) o.geometry.computeVertexNormals();   // water is smooth
    o.castShadow = !['road', 'yard', 'crop', 'river', 'water', 'moat'].includes(o.material.name) && opts.shadows;
    o.receiveShadow = true;
    if (!['river', 'water', 'moat', 'road', 'yard', 'crop'].includes(o.material.name)) solids.push(o);
  });
  st.scene.name = 'static';
  group.add(st.scene);
  await pause();
  // a dressed place (the school of arms, src/school.js): adds trees and props to the placements, so before the trees
  const dressed = opts.dress ? timed('tile_dress', () => opts.dress.dress(tile, place, ground, group, opts)) : null;
  await pause();

  // One merged copy of the solid parts, only for walking (stand on platforms and walls, bump into houses).
  let collider = null, colliderBvh = null;
  if (solids.length) {
    st.scene.updateMatrixWorld(true);
    const parts = [];
    for (const o of solids) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions(o.geometry), 3)); g.setIndex(o.geometry.index);
      parts.push(g.applyMatrix4(o.matrixWorld)); await pause();
    }
    const cg = mergeGeometries(parts);
    colliderBvh = buildBvh(cg);
    collider = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ visible: false }));
    collider.name = 'collider'; collider.visible = false;
    group.add(collider);
  }

  // the phone and the low tier: the ground layers and the town's big meshes in pieces (see chunkMesh)
  const pieces = [], marks = RQ.light ? marksOf(place) : [];
  if (RQ.light) {
    const big = [];
    group.traverse((o) => {
      if (!o.isMesh || o === collider || o.userData.chunk) return;
      const tris = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      // the town (every material, so they share one shader) and the ground with its layers; the water stays whole
      if (isStatic(o, st.scene) ? !WATERS.has(o.material.name) : tris > PIECE_MIN && (o.userData.isGround || (o.parent && o.parent.name === 'ground_layers'))) { big.push(o); if (tile.static_pbr) sameShader(o.material); }
      // a ground layer or the water, seen from above only: one pass (a two-sided see-through material is otherwise
      // drawn twice, with two shaders)
      if (o.material.transparent && o.material.side === THREE.DoubleSide && (o.userData.isGround || !isStatic(o, st.scene) || WATERS.has(o.material.name))) o.material.forceSinglePass = true;
    });
    for (const o of big) {
      pieces.push(...await chunkMesh(o, group, SHORT[o.material.name] ? PIECE_SHORT : PIECE, pause, isStatic(o, st.scene) && markable(o.material.name) ? marks : [])); await pause();
    }
  }
  await groundBvh; await colliderBvh;
  if (collider) timed('tile_roots', () => freeRoots(place.trees || [], collider.geometry.boundsTree));
  const trees = makeTrees(place.trees || [], opts.shadows);
  group.add(trees);
  return { group, ground, collider, place, trees, dressed, pieces, marks, town: st.scene };
}
// A town material without a picture (cloth, gold, goods) gets plain ones, so the phone makes one shader for the whole
// town instead of one for each mix of pictures; it looks the same (white, flat, and 1 for the shine).
let PLAIN = null;
function sameShader(m) {
  if (!m.isMeshStandardMaterial || !m.flatShading || Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') || (m.map && m.normalMap && m.roughnessMap && m.metalnessMap && m.aoMap)) return;
  if (!PLAIN) {
    const one = (...c) => { const t = new THREE.DataTexture(new Uint8Array([...c, 255]), 1, 1); t.needsUpdate = true; return t; };
    PLAIN = { map: one(255, 255, 255), normalMap: one(128, 128, 255), orm: one(255, 255, 255) }; PLAIN.map.colorSpace = THREE.SRGBColorSpace;
  }
  m.map = m.map || PLAIN.map; m.normalMap = m.normalMap || PLAIN.normalMap;
  for (const k of ['roughnessMap', 'metalnessMap', 'aoMap']) m[k] = m[k] || PLAIN.orm;
}
const isStatic = (o, root) => { for (let p = o; p; p = p.parent) if (p === root) return true; return false; };

// ---------------------------------------------------------------- the whole loaded world
export class World {
  constructor(manifest, base) {
    this.m = manifest; this.base = base;
    this.root = new THREE.Group(); this.root.name = 'world';
    this.tiles = new Map();           // id -> { group, ground, collider, place, tile }
    this.origin = { x: 0, y: 0 };     // floating origin O in whole km
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this.dress = new SchoolDressing(manifest, base);
  }

  // three.js position of a world point (km, km, height m) relative to the origin
  toLocal(xKm, yKm, z = 0) { return new THREE.Vector3((xKm - this.origin.x) * 1000, z, -(yKm - this.origin.y) * 1000); }
  toWorldKm(v) { return { x: this.origin.x + v.x / 1000, y: this.origin.y - v.z / 1000 }; }

  placeTile(entry) {
    const t = entry.tile;
    entry.group.position.set((t.x - this.origin.x) * 1000, 0, -(t.y - this.origin.y) * 1000);
    // a tile never moves but here (the floating origin): its thousands of parts are not walked every frame
    entry.group.matrixWorldAutoUpdate = true; entry.group.updateMatrixWorld(true); entry.group.matrixWorldAutoUpdate = false;
    setGroundOrigin(this.origin.x, this.origin.y);
  }

  // ids: tiles to load (one already loaded or on its way is not loaded twice); opts.life === false: not the real trees,
  // props and animals round the walker (startLife / lifeLoading, streaming after the title)
  async load(ids, opts, progress) {
    let done = 0;
    await this.dress.ready; opts = { ...opts, dress: this.dress };
    if (opts.life !== false) this.startLife(opts);
    // a tile still to come in the phone app's download is not loaded (src/ui/content.js; the far land covers it)
    ids = ids.filter((id) => content.tileReady(this.m.tiles.find((t) => t.id === id), this.base));
    this.loadingTiles = this.loadingTiles || new Map();
    await Promise.all(ids.map(async (id) => {
      if (this.tiles.has(id)) { progress && progress(++done / ids.length); return; }
      let p = this.loadingTiles.get(id);
      if (!p) {
        const tile = this.m.tiles.find((t) => t.id === id);
        // opts.warm(group): its shaders and pictures made before it is put into the world (streaming, main.js)
        p = loadTile(tile, this.base, opts).then(async (e) => { if (opts.warm) await opts.warm(e.group); return e; }).then((e) => {
          e.tile = tile; this.tiles.set(id, e); this.placeTile(e); this.root.add(e.group);
          if (this.phoneTier !== undefined) this.castersOf(e);
          if (e.marks.length) (this.far || (this.far = new Landmarks(this.root))).add(tile, e.marks, e.town, e.group);
          this.cullAt = null;
        }).finally(() => this.loadingTiles.delete(id));
        this.loadingTiles.set(id, p);
      }
      await p;
      progress && progress(++done / ids.length);
    }));
    if (opts.life !== false) await this.lifeLoading();
  }
  // the real trees, props and animals round the walker: their models start loading
  startLife(opts) {
    if (!this.near) { this.near = new NearTrees(this.m, this.base, opts.shadows, opts.nearTrees); this.root.add(this.near.group); }
    if (!this.props) { this.props = new NearProps(this.m, this.base, { shadows: opts.shadows, far: opts.nearProps, lod0: opts.propsLod0 }); this.root.add(this.props.group); }
    if (!this.animals) { this.animals = new NearAnimals(this.m, this.base, { shadows: opts.shadows, max: opts.nearAnimals }); this.root.add(this.animals.group); }
    // a model that comes in later (the phone app's download): placed at the next update
    for (const x of [this.near, this.props, this.animals]) x.onLate = () => { this.nearAt = null; };
  }
  async lifeLoading() {
    for (const x of [this.near, this.props, this.animals]) if (x && x.loading) await x.loading;
  }

  // Swap far tree shapes for real tree models around the walker (every 8 m of movement).
  updateTrees(centre) {
    if (!this.near || !this.near.ready) return;
    if (this.nearAt && this.nearAt.distanceTo(centre) < 8) return;
    this.nearAt = centre.clone(); this.root.updateMatrixWorld(true);
    this.near.update(this, centre);
    if (this.props) this.props.update(this, centre);
    if (this.animals) this.animals.update(this, centre);
  }

  // The tier's view: `viewDist` metres from the camera (Infinity: everything), and on the phone tier only the hero, the
  // near trees, props and the dressed place throw sun shadows (the far trees and the town do not: their shadow would
  // fall outside the phone's small shadow map round the hero anyway, or cost a draw of the whole town).
  applyTier(T) {
    this.viewDist = T.viewDist || Infinity; this.phoneTier = !!T.phone; this.cullAt = null;
    for (const e of this.tiles.values()) this.castersOf(e);
  }
  castersOf(e) {
    const st = e.group.getObjectByName('static');
    const set = (o) => { if (o.isMesh && 'cast0' in o.userData) o.castShadow = o.userData.cast0 && !this.phoneTier; };
    e.trees.traverse(set);
    if (st) st.traverse((o) => { if (o.isMesh && !('cast0' in o.userData)) o.userData.cast0 = o.castShadow; set(o); });
  }
  // every frame (cheap: only when the camera moved 4 m): tiles, pieces and far trees past the view distance are hidden
  cull(cam) {
    const far = this.viewDist ?? Infinity;
    if (this.cullAt && this.cullAt.distanceToSquared(cam) < 16) return;
    this.cullAt = cam.clone();
    const d2 = (x, z, b) => { const dx = Math.max(b[0] - x, 0, x - b[1]), dz = Math.max(b[2] - z, 0, z - b[3]); return dx * dx + dz * dz; };
    const F2 = far * far;
    if (this.far) this.far.update(cam, far, (x, y) => this.toLocal(x, y), (id) => this.tiles.has(id));
    for (const e of this.tiles.values()) {
      const lx = cam.x - e.group.position.x, lz = cam.z - e.group.position.z;      // the camera in the tile's metres
      e.group.visible = far === Infinity || d2(lx, lz, [0, 1000, -1000, 0]) < F2;
      if (!e.group.visible) continue;
      for (const c of e.pieces || []) {
        const B = c.userData.boxes; let any = false;
        for (let i = 0; i < B.length; i++) { const f = far === Infinity ? far : B[i][5] ? markNear(far) : Math.min(far, B[i][4]), v = f === Infinity || d2(lx, lz, B[i]) < f * f; c.setVisibleAt(i, v); any = any || v; }
        c.visible = any;
      }
      const U = e.trees.userData;
      if (far === Infinity) { if (U.cut) setFarTrees(e.trees, undefined, null); }
      else if (!U.cut || U.cut.r !== far || (U.cut.x - lx) ** 2 + (U.cut.z - lz) ** 2 > 40 * 40) setFarTrees(e.trees, undefined, { x: lx, z: lz, r: far });
    }
  }

  // A tile far from the hero let go (doc 21 O2: a tile once loaded stayed for good, and the game grew slower the
  // longer one played): out of the scene, its own meshes, pictures and walking trees freed (the shared tree shapes,
  // the town materials of materials.js and the dressed place's models are kept for the next tile).  It loads again
  // when he comes back (main.js stream).
  unload(id) {
    const e = this.tiles.get(id); if (!e) return false;
    this.tiles.delete(id); this.root.remove(e.group);
    // (a geometry or material that is shared and still drawn elsewhere is only sent to the GPU again; the tree shapes
    // are kept: every tile draws them)
    const keep = new Set(); if (e.trees) e.trees.traverse((o) => keep.add(o));
    const mats = new Set();
    e.group.traverse((o) => {
      if (!o.isMesh || keep.has(o)) return;
      if (o.isBatchedMesh) o.dispose();
      if (o.geometry) { if (o.geometry.boundsTree) o.geometry.disposeBoundsTree(); o.geometry.dispose(); }
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && (m.map || m.normalMap || m.roughnessMap || m.aoMap)) mats.add(m);
    });
    for (const m of mats) { for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap', 'metalnessMap']) if (m[k] && !(PLAIN && Object.values(PLAIN).includes(m[k]))) m[k].dispose(); m.dispose(); }
    if (e.trees) for (const im of e.trees.children) if (im.isInstancedMesh || im.isBatchedMesh) im.dispose();
    e.groundLife = null;
    this.nearAt = null; this.cullAt = null;
    return true;
  }

  // walls and roofs of the dressed places the follow camera keeps out of
  dressBlockers() { const out = []; for (const e of this.tiles.values()) if (e.dressed) out.push(...e.dressed.blockers); return out; }

  // every frame: animals play their clips and walkers pace
  tickLife(dt) { if (this.animals) this.animals.tick(dt, this); }

  tileAt(xKm, yKm) {
    for (const e of this.tiles.values()) if (xKm >= e.tile.x && xKm < e.tile.x + 1 && yKm >= e.tile.y && yKm < e.tile.y + 1) return e;
    return null;
  }

  // Height of the ground (and, with solids = true, of platforms, walls and roofs) under a point, by a ray from above.
  heightAt(v, solids = false, fromY = 400) {
    const km = this.toWorldKm(v);
    const e = this.tileAt(km.x, km.y);
    if (!e) return this.land ? this.land.heightAt(v) : null;          // off the built tiles: the land (src/land)
    this.ray.set(new THREE.Vector3(v.x, fromY, v.z), new THREE.Vector3(0, -1, 0));
    this.ray.far = fromY + 100;
    const targets = solids && e.collider ? [e.ground, e.collider] : [e.ground];
    const hits = this.ray.intersectObjects(targets, false);
    return hits.length ? hits[0].point.y : null;
  }

  // Moves the floating origin by whole km so the point stays within 2 km of it (doc 14 B3).
  // Returns the shift in metres (three.js axes) so the caller can move the hero and camera by the same amount.
  recentre(v) {
    if (Math.abs(v.x) <= 2000 && Math.abs(v.z) <= 2000) return null;
    const km = this.toWorldKm(v);
    const nx = Math.floor(km.x), ny = Math.floor(km.y);
    const d = new THREE.Vector3(-(nx - this.origin.x) * 1000, 0, (ny - this.origin.y) * 1000);
    this.origin = { x: nx, y: ny };
    for (const e of this.tiles.values()) this.placeTile(e);
    this.nearAt = null; this.cullAt = null;          // the real trees are placed again on the next update
    return d;
  }
}
// the tree shapes and their materials, for the land's own trees round the built tiles (src/land/flora.js)
export { TREE_MODELS, treeGeometries, TRUNK_MAT, LEAF_MAT, TREE_MAT_PHONE, LEAF_COLOURS };
