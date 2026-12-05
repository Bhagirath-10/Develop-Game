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
const treeGeos = () => (RQ.phone ? (TREE_GEOS_LOW || (TREE_GEOS_LOW = TREE_MODELS.map((m, i) => treeGeometries(m, 77 + i * 31, true)))) : TREE_GEOS);
const TRUNK_MAT = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.95 });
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
      {
        vec3 ln = normalize(vLeafN);
        float t = texture2D(leafTex, vec2(vLeafP.x + vLeafP.z * 0.6, vLeafP.y - vLeafP.z * 0.5) * 0.2).r;
        diffuseColor.rgb *= (0.4 + 1.0 * t) * (0.55 + 0.45 * smoothstep(-0.6, 0.7, ln.y));
      }`);
};
LEAF_MAT.customProgramCacheKey = () => 'far-leaves';
// the phone's one-draw trees: the leaf material, and the trunk's colour where `bark` is 1
const TREE_MAT_PHONE = LEAF_MAT.clone();
TREE_MAT_PHONE.onBeforeCompile = (sh) => {
  LEAF_MAT.onBeforeCompile(sh);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float bark;\nvarying float vBark;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBark = bark;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBark;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.042, 0.023, 0.011), vBark);');
};
TREE_MAT_PHONE.customProgramCacheKey = () => 'far-trees-phone';
const LEAF_COLOURS = { neem: [0x3d5a1e, 0x4b6a24, 0x334f1a], fig: [0x2f4f1c, 0x3b5c22, 0x45642a], bush: [0x55602a, 0x4a5a25] };

// Far trees of one tile: one instanced trunk + leaf-clump mesh per model.  Trees near the walker are left out here
// and drawn by NearTrees with the real models; on the phone tier so are the trees past its view distance (the
// instances drawn are packed to the front, so the left-out ones cost nothing).
function makeTrees(trees, castShadow) {
  const group = new THREE.Group(); group.name = 'trees';
  const byModel = TREE_MODELS.map(() => []);
  trees.forEach((t, i) => { t.index = i; byModel[Math.min(t.model ?? 0, TREE_MODELS.length - 1)].push(t); });
  group.userData.parts = []; group.userData.near = null; group.userData.cut = null;
  const geos = treeGeos();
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
  for (const { list, trunk, leaves, shades } of U.parts) {
    let n = 0;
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
    this.loading = loadGLB(base + manifest.trees.glb).then((g) => {
      const parts = {};
      g.scene.traverse((o) => { if (o.isMesh) parts[o.userData.name || o.name] = o; });
      for (let k = 0; k < TREE_MODELS.length; k++) {
        const row = [];
        for (const part of ['trunk', 'leaves']) {
          const src = parts[`tree${k}_${part}`]; if (!src) continue;
          const im = new THREE.InstancedMesh(src.geometry, mats[src.material.name] || mats.leaf_neem, NEAR_MAX);
          im.count = 0; im.castShadow = castShadow; im.receiveShadow = true; im.frustumCulled = false;
          im.onBeforeShadow = shadowCountOn; im.onAfterShadow = shadowCountOff;
          this.group.add(im); row.push(im);
        }
        this.meshes.push(row);
      }
      this.ready = true;
    });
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
    lists.forEach((list, k) => {
      list.sort((a, b) => a.d2 - b.d2);
      let nShadow = 0;
      list.forEach((it, n) => { if (it.d2 < SHADOW_NEAR * SHADOW_NEAR) nShadow = n + 1; for (const im of this.meshes[k]) { im.setMatrixAt(n, it.m); im.setColorAt(n, col.setScalar(it.shade)); } });
      for (const im of this.meshes[k]) {
        im.count = list.length; im.visible = list.length > 0; im.userData.nShadow = RQ.phone ? nShadow : list.length;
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
const PIECE = 250, PIECE_SHORT = 100, PIECE_MIN = 30000;
// materials of fine detail (the beams, posts and rails of the timber houses: about half the town's triangles; pots,
// gold work, goods, cloth, the clay cows) drawn only this near on the phone tier; from farther the walls and roofs read
// the same through the haze
const SHORT = { timber: 160, pot: 160, gold: 160, goods: 140, cloth: 140, cow: 140 };
function chunkMesh(mesh, group, cell = PIECE) {
  const g = mesh.geometry, pos = g.attributes.position, idx = g.index;
  const n = idx ? idx.count : pos.count; if (n < 3) return [];
  group.updateMatrixWorld(true);
  const toTile = new THREE.Matrix4().copy(group.matrixWorld).invert().multiply(mesh.matrixWorld);
  const v = new THREE.Vector3(), buckets = new Map();
  for (let t = 0; t < n; t += 3) {
    let cx = 0, cz = 0;
    for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(toTile); cx += v.x; cz += v.z; }
    const key = Math.floor(cx / 3 / cell) + ',' + Math.floor(-cz / 3 / cell);
    let b = buckets.get(key); if (!b) buckets.set(key, (b = []));
    b.push(t);
  }
  if (buckets.size < 2) return [];
  const out = [];
  for (const list of buckets.values()) {
    const Ix = pos.count > 65535 ? Uint32Array : Uint16Array, ia = new Ix(list.length * 3);
    const box = new THREE.Box3(), tb = new THREE.Box3();
    list.forEach((t, j) => { for (let k = 0; k < 3; k++) { const i = idx ? idx.getX(t + k) : t + k; ia[j * 3 + k] = i; box.expandByPoint(v.fromBufferAttribute(pos, i)); tb.expandByPoint(v.applyMatrix4(toTile)); } });
    const cg = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) cg.setAttribute(name, a);
    cg.setIndex(new THREE.BufferAttribute(ia, 1));
    cg.boundingBox = box; cg.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const c = new THREE.Mesh(cg, mesh.material);
    c.name = mesh.name + '_piece'; c.userData.chunk = true;
    c.position.copy(mesh.position); c.quaternion.copy(mesh.quaternion); c.scale.copy(mesh.scale);
    c.renderOrder = mesh.renderOrder; c.castShadow = mesh.castShadow; c.receiveShadow = mesh.receiveShadow;
    c.userData.cast0 = mesh.castShadow; c.userData.box = [tb.min.x, tb.max.x, tb.min.z, tb.max.z];      // in the tile's metres
    c.userData.near = SHORT[mesh.material.name] || Infinity;
    mesh.parent.add(c); out.push(c);
  }
  mesh.visible = false; mesh.userData.chunked = true;
  return out;
}

// ---------------------------------------------------------------- one tile
export async function loadTile(tile, base, opts) {
  const group = new THREE.Group(); group.name = tile.id;
  group.userData.tile = tile;
  const [ter, st, place, groundBuf] = await Promise.all([
    loadGLB(base + tile.terrain), loadGLB(base + (tile.static_pbr || tile.static)),
    fetch(base + tile.placements).then((r) => r.json()),
    fetch(base + tile.ground).then((r) => r.arrayBuffer()),
  ]);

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
    terrain.geometry.computeBoundsTree();
    terrain.name = 'ground'; terrain.userData.isGround = true;
    ter.scene.name = 'ground_layers';
    group.add(ter.scene);
    return finishTile(group, terrain, st, place, opts);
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
  geo.computeBoundsTree();
  const ground = new THREE.Mesh(geo, groundMaterial());
  ground.name = 'ground'; ground.receiveShadow = true; ground.userData.isGround = true;
  group.add(ground);
  return finishTile(group, ground, st, place, opts);
}

const FLAT_PBR = new Set(['road', 'yard', 'crop', 'street', 'sand']);
function finishTile(group, ground, st, place, opts) {
  const tile = group.userData.tile;
  // Static town mesh: walls, gates, palace, houses, huts, roads, river strip, fields.
  // PBR tiles (manifest static_pbr): GLTFLoader already made MeshStandardMaterial with map, normalMap, roughnessMap,
  // aoMap and vertex colours (COLOR_0 = colour variation x baked corner shading); flat shading where the mesh has no normals.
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
  // a dressed place (the school of arms, src/school.js): adds trees and props to the placements, so before the trees
  const dressed = opts.dress ? opts.dress.dress(tile, place, ground, group, opts) : null;

  // One merged copy of the solid parts, only for walking (stand on platforms and walls, bump into houses).
  let collider = null;
  if (solids.length) {
    st.scene.updateMatrixWorld(true);
    const parts = solids.map((o) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', o.geometry.attributes.position.clone()); g.setIndex(o.geometry.index);
      return g.applyMatrix4(o.matrixWorld);
    });
    const cg = mergeGeometries(parts);
    cg.computeBoundsTree();
    collider = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ visible: false }));
    collider.name = 'collider'; collider.visible = false;
    group.add(collider);
  }

  const trees = makeTrees(place.trees || [], opts.shadows);
  group.add(trees);
  // the phone: the ground layers and the town's big meshes in pieces (see chunkMesh)
  const pieces = [];
  if (RQ.phone) {
    const big = [];
    group.traverse((o) => {
      if (!o.isMesh || o === collider || o.userData.chunk) return;
      // only the very big ones (the town's timber and thatch): a piece is a draw of its own, and the ground layers and
      // the smaller materials cost less as one draw than as the pieces in view
      const tris = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      if (isStatic(o, st.scene) && (tris > PIECE_MIN || (tris > 500 && SHORT[o.material.name]))) big.push(o);
      // a ground layer seen from above only: one pass (a two-sided see-through material is otherwise drawn twice)
      if (o.material.transparent && o.material.side === THREE.DoubleSide && (o.userData.isGround || !isStatic(o, st.scene))) o.material.forceSinglePass = true;
    });
    for (const o of big) pieces.push(...chunkMesh(o, group, SHORT[o.material.name] ? PIECE_SHORT : PIECE));
  }
  return { group, ground, collider, place, trees, dressed, pieces };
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

  async load(ids, opts, progress) {
    let done = 0;
    await this.dress.ready; opts = { ...opts, dress: this.dress };
    if (!this.near) { this.near = new NearTrees(this.m, this.base, opts.shadows, opts.nearTrees); this.root.add(this.near.group); }
    if (!this.props) { this.props = new NearProps(this.m, this.base, { shadows: opts.shadows, far: opts.nearProps, lod0: opts.propsLod0 }); this.root.add(this.props.group); }
    if (!this.animals) { this.animals = new NearAnimals(this.m, this.base, { shadows: opts.shadows, max: opts.nearAnimals }); this.root.add(this.animals.group); }
    await Promise.all(ids.map(async (id) => {
      const tile = this.m.tiles.find((t) => t.id === id);
      const e = await loadTile(tile, this.base, opts);
      e.tile = tile; this.tiles.set(id, e); this.placeTile(e); this.root.add(e.group);
      if (this.phoneTier !== undefined) this.castersOf(e);
      this.cullAt = null;
      progress && progress(++done / ids.length);
    }));
    if (this.near.loading) await this.near.loading;
    if (this.props.loading) await this.props.loading;
    if (this.animals.loading) await this.animals.loading;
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
    for (const e of this.tiles.values()) {
      const lx = cam.x - e.group.position.x, lz = cam.z - e.group.position.z;      // the camera in the tile's metres
      e.group.visible = far === Infinity || d2(lx, lz, [0, 1000, -1000, 0]) < F2;
      if (!e.group.visible) continue;
      for (const c of e.pieces || []) { const f = far === Infinity ? far : Math.min(far, c.userData.near); c.visible = f === Infinity || d2(lx, lz, c.userData.box) < f * f; }
      const U = e.trees.userData;
      if (far === Infinity) { if (U.cut) setFarTrees(e.trees, undefined, null); }
      else if (!U.cut || U.cut.r !== far || (U.cut.x - lx) ** 2 + (U.cut.z - lz) ** 2 > 40 * 40) setFarTrees(e.trees, undefined, { x: lx, z: lz, r: far });
    }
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
    if (!e) return null;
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
