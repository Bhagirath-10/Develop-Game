// World tiles: ground, the static town mesh, trees and place markers, put at their world position.
//
// Coordinates (docs/design/14-engine-plan.md B3):
//   world      x_km east, y_km north
//   tile-local pos[0] east, pos[1] north in metres from the tile's south-west corner; rot = radians counter-clockwise
//   here       three.js x = east, y = up, z = -north (the same as glTF), relative to the floating origin O (whole km)
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { staticMaterial, groundMaterial } from './materials.js';
import { NearProps, NearAnimals } from './life.js';
import { SchoolDressing } from './school.js';
import { addGroundDetail, setGroundOrigin } from './render/terrain.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const gltf = new GLTFLoader();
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

function treeGeometries(model, seed) {
  const R = rand(seed);
  const { h, r } = model;
  const trunkH = h * 0.55;
  const trunk = new THREE.CylinderGeometry(r * 0.045, r * 0.075, trunkH, 7, 1);
  trunk.translate(0, trunkH / 2, 0);
  const clumps = [];
  const n = model.kind === 'bush' ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = R() * r * 0.55;
    const cr = r * (0.42 + R() * 0.25);
    const sy = 0.62 + R() * 0.2;
    const y = model.kind === 'bush' ? h * 0.45 : h - cr * 0.8 - R() * h * 0.18;
    const c = new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d);
    // a lumpy ball: the corners jittered (shared corners move together, so there are no cracks); normals point out
    // from the middle of the clump, so it is lit softly like a mass of leaves, not like cut stone
    const g = mergeVertices(new THREE.IcosahedronGeometry(cr, 1).deleteAttribute('normal').deleteAttribute('uv'));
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
  return { trunk, leaves };
}

const TREE_GEOS = TREE_MODELS.map((m, i) => treeGeometries(m, 77 + i * 31));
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
const LEAF_COLOURS = { neem: [0x3d5a1e, 0x4b6a24, 0x334f1a], fig: [0x2f4f1c, 0x3b5c22, 0x45642a], bush: [0x55602a, 0x4a5a25] };

// Far trees of one tile: one instanced trunk + leaf-clump mesh per model.  Trees near the walker are hidden here
// (scale 0) and drawn by NearTrees with the real models.
function makeTrees(trees, castShadow) {
  const group = new THREE.Group(); group.name = 'trees';
  const byModel = TREE_MODELS.map(() => []);
  trees.forEach((t, i) => { t.index = i; byModel[Math.min(t.model ?? 0, TREE_MODELS.length - 1)].push(t); });
  const col = new THREE.Color();
  group.userData.parts = [];
  byModel.forEach((list, mi) => {
    if (!list.length) return;
    const g = TREE_GEOS[mi];
    const trunk = new THREE.InstancedMesh(g.trunk, TRUNK_MAT, list.length);
    const leaves = new THREE.InstancedMesh(g.leaves, LEAF_MAT, list.length);
    const shades = LEAF_COLOURS[TREE_MODELS[mi].kind];
    list.forEach((t, i) => { col.setHex(shades[i % shades.length]); col.multiplyScalar(0.85 + ((i * 37) % 10) / 30); leaves.setColorAt(i, col); });
    trunk.castShadow = leaves.castShadow = castShadow; trunk.receiveShadow = leaves.receiveShadow = true;
    group.add(trunk, leaves);
    group.userData.parts.push({ list, trunk, leaves });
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
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
// near: a Set of tree indices of this tile drawn as real models (hidden here), or null
function setFarTrees(group, near) {
  for (const { list, trunk, leaves } of group.userData.parts) {
    list.forEach((t, i) => { const m = near && near.has(t.index) ? ZERO : treeMatrix(t, _m4); trunk.setMatrixAt(i, m); leaves.setMatrixAt(i, m); });
    trunk.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true;
    trunk.computeBoundingSphere(); leaves.computeBoundingSphere();
  }
}

// Real tree models (pipeline/tree, exported by build_assets.py) for the trees near the walker.
const NEAR_MAX = 120;               // most real trees of one model drawn at once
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
          this.group.add(im); row.push(im);
        }
        this.meshes.push(row);
      }
      this.ready = true;
    });
  }
  // world: the World; centre: walker position (three.js, relative to the origin)
  update(world, centre) {
    if (!this.ready) return;
    const counts = this.meshes.map(() => 0); const tm = new THREE.Matrix4(), wm = new THREE.Matrix4(), col = new THREE.Color();
    for (const e of world.tiles.values()) {
      const near = new Set(); const ox = e.group.position.x, oz = e.group.position.z;
      const trees = e.place.trees || [];
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i]; const dx = ox + t.pos[0] - centre.x, dz = oz - t.pos[1] - centre.z;
        if (dx * dx + dz * dz > this.near * this.near) continue;
        const k = Math.min(t.model ?? 0, TREE_MODELS.length - 1); if (counts[k] >= NEAR_MAX) continue;
        near.add(i);
        wm.copy(e.group.matrixWorld).multiply(treeMatrix(t, tm));
        col.setScalar(0.8 + ((i * 7) % 9) / 22);            // each tree a little lighter or darker
        for (const im of this.meshes[k]) { im.setMatrixAt(counts[k], wm); im.setColorAt(counts[k], col); }
        counts[k]++;
      }
      setFarTrees(e.trees, near);
    }
    this.meshes.forEach((row, k) => row.forEach((im) => { im.count = counts[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }));
  }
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
      for (const t of [m.material.map, m.material.normalMap, m.material.roughnessMap]) if (t) t.anisotropy = 8;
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
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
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
  return { group, ground, collider, place, trees, dressed };
}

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
    entry.group.updateMatrixWorld(true);
    setGroundOrigin(this.origin.x, this.origin.y);
  }

  async load(ids, opts, progress) {
    let done = 0;
    await this.dress.ready; opts = { ...opts, dress: this.dress };
    if (!this.near) { this.near = new NearTrees(this.m, this.base, opts.shadows, opts.nearTrees); this.root.add(this.near.group); }
    if (!this.props) { this.props = new NearProps(this.m, this.base, { shadows: opts.shadows, far: opts.nearProps }); this.root.add(this.props.group); }
    if (!this.animals) { this.animals = new NearAnimals(this.m, this.base, { shadows: opts.shadows, max: opts.nearAnimals }); this.root.add(this.animals.group); }
    await Promise.all(ids.map(async (id) => {
      const tile = this.m.tiles.find((t) => t.id === id);
      const e = await loadTile(tile, this.base, opts);
      e.tile = tile; this.tiles.set(id, e); this.placeTile(e); this.root.add(e.group);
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
    this.nearAt = null;          // the real trees are placed again on the next update
    return d;
  }
}
