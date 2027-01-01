// World tiles: ground, the static town mesh, trees and place markers, put at their world position.
//
// Coordinates (docs/design/14-engine-plan.md B3):
//   world      x_km east, y_km north
//   tile-local pos[0] east, pos[1] north in metres from the tile's south-west corner; rot = radians counter-clockwise
//   here       three.js x = east, y = up, z = -north (the same as glTF), relative to the floating origin O (whole km)
import { PictureLoader } from './render/pictures.js';
import * as THREE from 'three';
import { dressTown, dressWalls } from './game/town_districts.js';
import { gltfLoader, lineLost } from './gltf.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { staticMaterial, groundMaterial } from './materials.js';
import { NearProps, NearAnimals } from './life.js';
import { lanesFreed } from './land/street_lanes.js';
import { SchoolDressing } from './school.js';
import { addGroundDetail, setGroundOrigin } from './render/terrain.js';
import { grain } from './render/phone.js';
import { RQ, cutout } from './render/quality.js';
import { buildBvh, positions } from './render/bvh.js';
import { sightCut } from './render/sightcut.js';
import { leafLight } from './render/feel_look.js';
import { seenOnly } from './render/in_view.js';
import { roadEdge } from './render/roadedge.js';
import { softShore } from './render/waterside.js';
import { sameBed } from './land/edge_colour.js';
import { townTree, treeBatch, withRoots } from './render/crowns.js';
import { content } from './ui/content.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { timed, span, gaps } from './render/perf.js';
import { SHORT, bigFace, drawPieces, inPlace } from './render/pieces.js';
import { joinTown } from './render/town_one.js';
import { palaceSteps } from './render/doorways.js';
import { Landmarks, marksOf, markAt, markBox, markable, markNear } from './render/landmarks.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const gltf = gltfLoader();
const loadGLB = (url) => new Promise((ok, fail) => gltf.load(url, ok, undefined, fail));

// ---------------------------------------------------------------- trees
// The 7 tree models of pipeline/real.py tree_lib() (+ bush), as height and crown radius in metres at scale 1
// (measured from pipeline/tree/*.json.gz).  Past the nearest trees each is a trunk and a crown of leaf sprays (render/crowns.js).
const TREE_MODELS = [
  { h: 13.8, r: 7.7, kind: 'neem' }, { h: 12.5, r: 7.2, kind: 'fig' }, { h: 10.4, r: 5.0, kind: 'neem' }, { h: 9.9, r: 4.8, kind: 'fig' },
  { h: 12.5, r: 6.3, kind: 'neem' }, { h: 10.8, r: 5.3, kind: 'neem' }, { h: 7.3, r: 3.7, kind: 'neem' }, { h: 3.2, r: 2.4, kind: 'bush' },
];

const TRUNK_MAT = new THREE.MeshStandardMaterial({ color: 0x6a5240, roughness: 0.95 });          // (bark brown in the shade too, not black)
// dusty dry-season greens: olive, some yellower or browner crowns among them, never a clean bright green
const LEAF_COLOURS = { neem: [0x3e5222, 0x4a5a26, 0x34461c, 0x56582a], fig: [0x31471e, 0x3c5224, 0x48582a], bush: [0x5a5a2c, 0x4c5226, 0x625a30] };

// Far trees of one tile.  Trees near the walker are left out here and drawn by NearTrees with the real models; on the
// phone tier so are the trees past its view distance.
const SHAPES = new Map(), townShape = (k) => { const id = k + (RQ.light ? 'far' : ''); if (!SHAPES.has(id)) SHAPES.set(id, townTree(k, RQ.light)); return SHAPES.get(id); };
function makeTrees(trees, castShadow) {
  const group = new THREE.Group(); group.name = 'trees';
  const byModel = TREE_MODELS.map(() => []);
  trees.forEach((t, i) => { t.index = i; byModel[Math.min(t.model ?? 0, TREE_MODELS.length - 1)].push(t); });
  group.userData.parts = []; group.userData.near = null; group.userData.cut = null;
  if (!trees.length) return group;
  // all the tile's trees in one draw, each left out while it is not in view (render/crowns.js)
  const used = [], ids = byModel.map((l, mi) => (l.length ? used.push(townShape(mi)) - 1 : -1)), one = treeBatch(trees.length, used, 'far_trees');
  one.castShadow = castShadow; one.receiveShadow = true; one.userData.cast0 = castShadow; group.add(one);
  byModel.forEach((list, mi) => {
    if (!list.length) return;
    const id = one.userData.ids[ids[mi]], shades = LEAF_COLOURS[TREE_MODELS[mi].kind], at = [];
    list.forEach((t, i) => {
      const k = one.addInstance(id); at.push(k); one.setMatrixAt(k, treeMatrix(t, _m4));
      _col.setHex(shades[i % shades.length]); _col.multiplyScalar(0.85 + ((i * 37) % 10) / 30); one.setColorAt(k, _col);
    });
    group.userData.parts.push({ list, one, at });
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
  for (const { list, one, at } of U.parts) {
    // (a tree the open country took away stands far outside the tile: land.js)
    list.forEach((t, i) => one.setVisibleAt(at[i], t.pos[0] > -9999 && !(nr && nr.has(t.index)) && !(c && (t.pos[0] - c.x) ** 2 + (-t.pos[1] - c.z) ** 2 > r2)));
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
export class NearTrees {
  constructor(manifest, base, castShadow, near = 110) {
    this.near = near;                 // metres around the walker drawn with the real models
    this.group = new THREE.Group(); this.group.name = 'near_trees';
    this.ready = false; this.meshes = []; this.castShadow = castShadow;
    if (!manifest.trees) return;
    const tl = new PictureLoader();
    const tex = (f, rep) => { const t = tl.load(base + 'trees/' + f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
    // (their green is the green of the shapes farther out, render/crowns.js; the low alpha test keeps a crown full at 40 m)
    const mats = {
      leaf_neem: cutout(new THREE.MeshStandardMaterial({ map: tex('leaf_neem.png'), alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.6, color: new THREE.Color(0.66, 0.77, 0.36) })),
      leaf_fig: cutout(new THREE.MeshStandardMaterial({ map: tex('leaf_fig.png'), alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.6, color: new THREE.Color(0.5, 0.62, 0.28) })),
      bark_oak: new THREE.MeshStandardMaterial({ map: tex('bark_oak.jpg', [1, 4]), roughness: 0.9, color: new THREE.Color(0.8, 0.72, 0.62) }),
      bark_willow: new THREE.MeshStandardMaterial({ map: tex('bark_willow.jpg', [1, 4]), roughness: 0.9, color: new THREE.Color(0.7, 0.62, 0.52) }),
    };
    leafLight(mats.leaf_neem); leafLight(mats.leaf_fig);
    for (const [k, m] of Object.entries(mats)) sightCut(m, /^leaf/.test(k) ? 'true' : 'false');          // the follow camera sees through a crown it is in (render/sightcut.js)
    // (the tree models still to come in the phone app's download: the far trees stand in until they are in)
    const url = base + manifest.trees.glb, here = content.has(url);
    const get = (n) => loadGLB(url).then(async (g) => {
      const parts = {}, gap = gaps();
      g.scene.traverse((o) => { if (o.isMesh) parts[o.userData.name || o.name] = o; });
      for (let k = 0; k < TREE_MODELS.length; k++) {
        const row = [];
        for (const part of ['trunk', 'leaves']) {
          const src = parts[`tree${k}_${part}`]; if (!src) continue; await gap();
          // the phone: the trunk and its branches with about a quarter of their triangles (3k-12k each; the bark at a
          // phone's size shows no difference), and half the leaf cards, larger (a phone's low step: less again)
          let geo = src.geometry;
          if (RQ.light) geo = part === 'trunk' ? await lighter(geo, RQ.low ? 0.18 : 0.25, 0.006) : thinCards(geo, RQ.low ? 0.4 : 0.5);
          if (k === 1 && part === 'trunk') geo = withRoots(geo);
          const im = new THREE.InstancedMesh(geo, mats[src.material.name] || mats.leaf_neem, NEAR_MAX);
          im.count = 0; im.castShadow = castShadow; im.receiveShadow = true; im.frustumCulled = false;
          // the colours from the start, so the shader made before the first update is the one it draws with
          im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NEAR_MAX * 3).fill(1), 3);
          im.onBeforeShadow = shadowCountOn; im.onAfterShadow = shadowCountOff;
          this.group.add(im); row.push(im);
          if (!geo.boundingSphere) geo.computeBoundingSphere(); const bs = geo.boundingSphere;
          if (RQ.phone) seenOnly(im, 1.6 * (bs.radius + bs.center.length()), { first: () => (im.castShadow ? im.userData.nShadow || 0 : 0) });      // (1.6: the largest of them)
        }
        this.meshes.push(row);
      }
      this.ready = true;
      if ((!here || n) && this.onLate) this.onLate();
    }, (e) => { if (!lineLost(e) || n >= 10) throw e; setTimeout(() => get(n + 1).catch(() => {}), 30000); });      // (lost with the line: the far trees stand in and it is asked for again; the whole start failed with it)
    const loading = get(0);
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
const PIECE = 62.5, PIECE_SHORT = 31.25, PIECE_MIN = 1500;        // metres; meshes under PIECE_MIN triangles stay whole
const KEEP_LIST = [], REST = 12288;        // (a look at the clock every so many corners: a town's walls were one task of 60 ms)
const still = (m) => m.elements.every((v, i) => v === (i % 5 ? 0 : 1));
// The walls' corners and triangles in one list, and the box round them: only places and triangles, copied as they are, a part at a time (three.js's
// mergeGeometries does all in one go, and its boxes are measured corner by corner: 150 ms of one picture as he came into a town).
export async function oneList(parts, pause = () => null) {
  let nv = 0, ni = 0; for (const g of parts) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; let v = 0, k = 0;
  for (const g of parts) {
    const a = g.attributes.position.array, i = g.index && g.index.array, m = i ? i.length : a.length / 3; P.set(a, v * 3); for (let q = 0; q < m; q++) I[k + q] = (i ? i[q] : q) + v;
    for (let q = 0; q < a.length; q += 3) for (let x = 0; x < 3; x++) { const w = a[q + x]; if (w < lo[x]) lo[x] = w; if (w > hi[x]) hi[x] = w; }
    v += a.length / 3; k += m; await pause();
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(P, 3)); geometry.setIndex(new THREE.BufferAttribute(I, 1));
  return { geometry, box: new THREE.Box3(new THREE.Vector3(...lo), new THREE.Vector3(...hi)) };
}
// how far a piece reaches, for BatchedMesh: six numbers in one row for the whole mesh; its box and the ball round it are made when somebody asks (a ray against the drawn walls does; drawPieces and cull
// go by the numbers).  10 000 pieces kept 40 000 small objects for it.
class Bound {
  constructor(row, i) { this.row = row; this.i = i * 6; }
  get boxInitialized() { return true; } get sphereInitialized() { return true; } get top() { return this.row[this.i + 4]; }
  get box() { const R = this.row, i = this.i; return new THREE.Box3(new THREE.Vector3(R[i], R[i + 1], R[i + 2]), new THREE.Vector3(R[i + 3], R[i + 4], R[i + 5])); }
  get sphere() { return this.box.getBoundingSphere(new THREE.Sphere()); }
}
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
    if (i && i % REST === 0 && performance.now() - t0 > 3) await brk();
    TX[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; TY[i] = e[1] * x + e[5] * y + e[9] * z + e[13]; TZ[i] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
  await brk();
  const buckets = new Map(), short = SHORT[mesh.material.name];
  for (let t = 0; t < n; t += 3) {
    if (t && t % REST === 0 && performance.now() - t0 > 3) await brk();
    const a = ia0 ? ia0[t] : t, b = ia0 ? ia0[t + 1] : t + 1, c = ia0 ? ia0[t + 2] : t + 2;
    // (a large face of a fine-detail material, a roof of timber: in a piece that is drawn as far as the walls are; those
    // of a landmark, the palace or a gate: in one that gives way to its plain shell, render/landmarks.js)
    const big = !short || bigFace(TX, TY, TZ, a, b, c), mark = marks.length && big ? markAt(marks, (TX[a] + TX[b] + TX[c]) / 3, (TZ[a] + TZ[b] + TZ[c]) / 3) : -1;
    const key = mark >= 0 ? 'mark ' + mark : (short && big ? 'big ' : '') + Math.floor((TX[a] + TX[b] + TX[c]) / 3 / cell) + ',' + Math.floor(-(TZ[a] + TZ[b] + TZ[c]) / 3 / cell);
    let list = buckets.get(key); if (!list) buckets.set(key, (list = []));
    list.push(t);
  }
  // (neighbours lie next to each other in the list: those in view are few stretches of it, render/pieces.js)
  const spread = (v) => { let r = 0; v &= 1023; for (let i = 0; i < 10; i++) r |= (v >> i & 1) << (i * 2); return r; }, place = (key) => { if (key.startsWith('mark')) return 3e9; const [x, y] = key.replace('big ', '').split(',').map(Number); return (key.startsWith('big') ? 1.5e9 : 0) + spread(x) + 2 * spread(y); };
  const ia = new (nv > 65535 ? Uint32Array : Uint16Array)(n), boxes = [], ranges = [], bounds = [], row = new Float32Array(buckets.size * 6); let at = 0;
  for (const [key, list] of [...buckets].sort((a, b) => place(a[0]) - place(b[0]))) {
    if (performance.now() - t0 > 3) await brk();
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    let tx0 = Infinity, tx1 = -Infinity, tz0 = Infinity, tz1 = -Infinity;
    const start = at;
    for (const t of list) for (let k = 0; k < 3; k++) {
      const i = ia0 ? ia0[t + k] : t + k; ia[at++] = i;
      const x = L[i * 3], y = L[i * 3 + 1], z = L[i * 3 + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
      if (TX[i] < tx0) tx0 = TX[i]; if (TX[i] > tx1) tx1 = TX[i]; if (TZ[i] < tz0) tz0 = TZ[i]; if (TZ[i] > tz1) tz1 = TZ[i];
    }
    row[ranges.length * 6] = x0; row[ranges.length * 6 + 1] = y0; row[ranges.length * 6 + 2] = z0; row[ranges.length * 6 + 3] = x1; row[ranges.length * 6 + 4] = y1; row[ranges.length * 6 + 5] = z1;
    bounds.push(new Bound(row, ranges.length)); ranges.push({ start, count: at - start });
    // (in the tile's metres; how near it is drawn; part of a landmark)
    if (key.startsWith('mark')) boxes.push([...markBox(marks[+key.slice(5)]), Infinity, true]); else boxes.push([tx0, tx1, tz0, tz1, (!key.startsWith('big') && short) || Infinity, false]);
  }
  // The pieces as ranges of one triangle list over the mesh's own corners.  BatchedMesh.addGeometry would copy every
  // corner; its own lists are filled instead (three.js r169; test_speed checks that the town is drawn in few draws).
  const c = new THREE.BatchedMesh(ranges.length, 0, 0, mesh.material);
  for (const [name, a] of Object.entries(g.attributes)) c.geometry.setAttribute(name, a);
  c.geometry.setIndex(new THREE.BufferAttribute(ia, 1));
  c._geometryInitialized = true; c._geometryCount = ranges.length; c._drawRanges.push(...ranges); c._bounds.push(...bounds);
  inPlace(c, ranges.length);
  c.sortObjects = false; c.frustumCulled = false; c.raycast = () => {};      // (rays go to the whole mesh and the collider)
  c.onBeforeRender = drawPieces(c);
  c.name = mesh.name + '_piece'; c.userData.chunk = true;
  c.position.copy(mesh.position); c.quaternion.copy(mesh.quaternion); c.scale.copy(mesh.scale);
  c.renderOrder = mesh.renderOrder; c.castShadow = mesh.castShadow; c.receiveShadow = mesh.receiveShadow;
  // (the ground's pieces say so: land.js clearTile takes the houses off a story place's open ground, and took the earth
  // with them, so that the water and the sky were seen through it; test_ground.mjs)
  c.userData.isGround = mesh.userData.isGround || undefined;
  c.userData.layer = !c.userData.isGround && inLayers(mesh);          // (of the ground: grass, sand, paths)
  c.userData.cast0 = mesh.castShadow; c.userData.boxes = boxes;
  mesh.parent.add(c);
  span('tile_pieces', performance.now() - t0);
  mesh.visible = false; mesh.userData.chunked = true;
  // (the whole one is not drawn: it has its pieces' list, the same triangles; not the ground, whose tree of boxes goes by its own order)
  if (RQ.phone && idx && !mesh.userData.isGround && !g.boundsTree && marks !== KEEP_LIST) g.setIndex(c.geometry.index);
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
  for (const g = lanesFreed(place); !g.next().done;) await pause();          // (the market out of the side streets' mouths, set by set between frames; nobody has the tile's things before that is done)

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
      addGroundDetail(m.material, { layer: i === 0 ? 'base' : /grass/.test(m.material.name) ? 'grass' : /ground_town/.test(m.material.name) ? 'town' : 'over', retile: i === 0 });
      for (const t of [m.material.map, m.material.normalMap, m.material.roughnessMap]) if (t) t.anisotropy = RQ.aniso;
      grain(m.material);
      if (i > 0) { m.renderOrder = i - 20; m.material.depthWrite = false; }          // (blended before the waters, land/terrain.js: what lies under the water has it before itself)
    });
    sameBed(layers);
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

const NO_WALL = new THREE.BufferAttribute(new Uint32Array(0), 1);
const FLAT_GROUND = /^(road|street|river|water|moat|yard|crop|sand)/;
const FLAT_PBR = new Set(['road', 'yard', 'crop', 'street', 'sand']);
const WATERS = new Set(['river', 'water', 'moat']);
async function finishTile(group, ground, st, place, opts, groundBvh) {
  const pause = opts.pause || (() => null);
  const tile = group.userData.tile;
  // Static town mesh: walls, gates, palace, houses, huts, roads, river strip, fields.
  // PBR tiles (manifest static_pbr): GLTFLoader already made MeshStandardMaterial with map, normalMap, roughnessMap,
  // aoMap and vertex colours (COLOR_0 = colour variation x baked corner shading); flat shading where the mesh has no normals.
  { const s = palaceSteps(place, st.scene); while (!timed('tile_doors', () => s.next()).done) await pause(); }      // the palace's steps and the doors of its hall
  { const s = dressTown(tile, place, st.scene, ground); while (!timed('tile_town', () => s.next()).done) await pause(); }      // Hastinapura's districts (game/town_districts.js): what hangs and stands in its streets, in the town's own surfaces
  const solids = [];
  st.scene.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material.name || 'mud';
    if (tile.static_pbr && !['river', 'water', 'moat'].includes(name)) {
      const m = o.material;
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = RQ.aniso;
      grain(m, { earth: FLAT_PBR.has(name) });
      if (FLAT_PBR.has(name)) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }
    } else o.material = staticMaterial(name);
    if (WATERS.has(name)) softShore(o, (dx, dy) => !!opts.builtAt && opts.builtAt(tile.x + dx, tile.y + dy));
    if (!o.material.flatShading && !o.geometry.attributes.normal) o.geometry.computeVertexNormals();   // water is smooth
    o.castShadow = !['road', 'yard', 'crop', 'river', 'water', 'moat'].includes(o.material.name) && opts.shadows;
    o.receiveShadow = true;
    if (!['river', 'water', 'moat', 'road', 'yard', 'crop'].includes(o.material.name)) solids.push(o);
  });
  st.scene.name = 'static';
  group.add(st.scene);
  await pause();
  // a dressed place (the school of arms, src/school.js): adds trees and props to the placements, so before the trees
  let dressed = null; if (opts.dress) { const s = opts.dress.dressSteps(tile, place, ground, group, opts); let r; while (!(r = timed('tile_dress', () => s.next())).done) await pause(); dressed = r.value; }
  await pause();

  // One merged copy of the solid parts, only for walking (stand on platforms and walls, bump into houses).
  let collider = null, colliderBvh = null;
  if (solids.length) {
    st.scene.updateMatrixWorld(true);
    const parts = [];
    for (const o of solids) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions(o.geometry), 3)); g.setIndex(o.userData.dress ? NO_WALL : o.geometry.index);          // (the districts' things have walls of their own, dressWalls)
      if (!still(o.matrixWorld)) g.applyMatrix4(o.matrixWorld); parts.push(g); await pause();
    }
    // (its box now, a part at a time: near_walls.js asked for it as he set foot there, an eighth of a second for a town)
    const { geometry: cg, box } = await oneList(parts, pause); cg.boundingBox = box;
    colliderBvh = buildBvh(cg);
    collider = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ visible: false }));
    collider.name = 'collider'; collider.visible = false;
    // (whose corners these are: the drawn meshes', in their order; land/open_ground.js takes a house off both by them)
    let at = 0; collider.userData.meshes = solids.map((o) => { const a = o.geometry.attributes.position, m = { at, of: a, flat: FLAT_GROUND.test(o.material.name) }; at += a.count; return m; });
    // (a phone: the drawn meshes read their corners out of the collider's list, which has the same ones: once, not twice, 25 MB in two towns)
    if (RQ.phone) for (const [k, o] of solids.entries()) {
      const a = o.geometry.attributes.position, m = collider.userData.meshes[k]; if (a.isInterleavedBufferAttribute || a.itemSize !== 3 || !(a.array instanceof Float32Array) || a.version || !o.matrixWorld.elements.every((v, i) => v === (i % 5 ? 0 : 1))) continue;
      a.array = cg.attributes.position.array.subarray(m.at * 3, (m.at + a.count) * 3);
    }
    group.add(collider);
  }

  // (now, before the meshes are cut in pieces: that puts their triangles in another order, and on a phone the walls of the districts were made of the wrong ones)
  const own = dressWalls(st.scene, group, buildBvh, collider);
  { let H = null; for (const o of st.scene.children) if (o.isMesh && WALLS.has(o.material.name)) { if (!H) { H = timed('tile_feet', () => groundGrid(ground, tile)); await pause(); } timed('tile_feet', () => dirtyFeet(o, ground, group, tile, H)); await pause(); } }
  // the roads' edges faded into the ground (before the road's mesh is cut in pieces)
  const edges = [];
  for (const o of st.scene.children.slice()) if (o.isMesh && o.material.name === 'road') { const f = await roadEdge(o, ground, group, { step: tile.grid_m || 10, long: RQ.light ? 2.5 : 1.2, pause }); if (f) { group.add(f); edges.push(f); } }
  // the phone and the low tier: the ground layers and the town's big meshes in pieces (see chunkMesh)
  const pieces = [], marks = RQ.light ? marksOf(place) : [];
  if (RQ.light) {
    const big = [];
    group.traverse((o) => {
      if (!o.isMesh || o === collider || o.userData.chunk) return;
      const tris = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      // the town (every material, so they share one shader) and the ground with its layers; the water stays whole
      if (isStatic(o, st.scene) ? !WATERS.has(o.material.name) : tris > PIECE_MIN && (o.userData.isGround || inLayers(o))) { big.push(o); if (tile.static_pbr) sameShader(o.material); }
      // a ground layer or the water, seen from above only: one pass (a two-sided see-through material is otherwise
      // drawn twice, with two shaders)
      if (o.material.transparent && o.material.side === THREE.DoubleSide && (o.userData.isGround || !isStatic(o, st.scene) || WATERS.has(o.material.name))) o.material.forceSinglePass = true;
    });
    for (const o of big) {
      pieces.push(...await chunkMesh(o, group, SHORT[o.material.name] ? PIECE_SHORT : PIECE, pause, !isStatic(o, st.scene) ? KEEP_LIST : markable(o.material.name) && !o.userData.dress ? marks : [])); await pause();
    }
    // a phone: the walls, the roofs and all that stands with them are one draw, not ten
    if (tile.static_pbr) { const low = pieces.filter((c) => FLAT_PBR.has(c.material.name)); await joinTown(pieces.filter((c) => !low.includes(c)), pause); await joinTown(low, pause); }          // (and the roads, yards and fields another)
  }
  await groundBvh; await colliderBvh; await own.ready;
  if (collider) timed('tile_roots', () => freeRoots(place.trees || [], collider.geometry.boundsTree));
  const trees = makeTrees(place.trees || [], opts.shadows);
  group.add(trees); if (RQ.phone) markOnCard(st.scene);
  return { group, ground, collider, place, trees, dressed, pieces, marks, edges, town: st.scene, walls2: own.walls, covers: own.covers };
}
// The foot of a house's wall takes the colour of the street: dust and splashed mud, less and less up to the wall's next corner (in the corners' own
// colours: no picture, no shader).
const WALLS = new Set(['mud', 'lime', 'ochre', 'brick']);
// (the ground's heights, once for all the walls of a tile, straight out of its list: asked for corner by corner, for each kind of wall anew, it took 50 ms of one picture)
export function groundGrid(ground, tile) {
  const n = tile.grid_n, s = tile.grid_m, G = positions(ground.geometry), H = new Float32Array((n || 0) * (n || 0)).fill(NaN);
  for (let k = 0; k < G.length; k += 3) { const i = Math.round(G[k] / s), j = Math.round(-G[k + 2] / s); if (i >= 0 && j >= 0 && i < n && j < n) H[j * n + i] = G[k + 1]; } return H;
}
export function dirtyFeet(o, ground, group, tile, H = groundGrid(ground, tile)) {
  const c = o.geometry.attributes.color, p = o.geometry.attributes.position, n = tile.grid_n, s = tile.grid_m; if (!c || !n) return 0;
  group.updateMatrixWorld(true); o.updateMatrixWorld(true); const e = new THREE.Matrix4().copy(group.matrixWorld).invert().multiply(o.matrixWorld).elements; let many = 0;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k), fx = (e[0] * x + e[4] * y + e[8] * z + e[12]) / s, fz = -(e[2] * x + e[6] * y + e[10] * z + e[14]) / s, i = Math.floor(fx), j = Math.floor(fz); if (i < 0 || j < 0 || i > n - 2 || j > n - 2) continue;
    const u = fx - i, v = fz - j, h = (H[j * n + i] * (1 - u) + H[j * n + i + 1] * u) * (1 - v) + (H[(j + 1) * n + i] * (1 - u) + H[(j + 1) * n + i + 1] * u) * v, up = e[1] * x + e[5] * y + e[9] * z + e[13] - h; if (!(up < 0.55)) continue;
    const q = 0.5 + 0.5 * Math.sin(fx * s * 0.9 + 1.7 * Math.sin(fz * s * 0.6)); c.setXYZ(k, c.getX(k) * (0.7 + 0.12 * q), c.getY(k) * (0.62 + 0.12 * q), c.getZ(k) * (0.52 + 0.12 * q)); many++;
  }
  c.needsUpdate = true; return many;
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
// (the layers of a tile are the parts of one mesh: they lie in a group of their own under 'ground_layers'.  Only that group's direct children were asked for, so the layers were never cut in pieces, and all of
// every tile's grass, sand and paths was drawn in every picture, behind the camera too; test_ground_pieces.mjs)
const inLayers = (o) => { for (let p = o.parent; p; p = p.parent) if (p.name === 'ground_layers') return true; return false; };
const isStatic = (o, root) => { for (let p = o; p; p = p.parent) if (p === root) return true; return false; };

// What only the graphics chip needs of a town's meshes (colours, places in the pictures, the directions of the faces) is let go when the chip has it: 16 MB in two
// towns.  Their corners and triangles stay, for the map, the grass and the houses that give way.
export function onCardOnly(root) {
  const go = function () { this.array = new this.array.constructor(0); }, seen = new Set();
  root.traverse((o) => { if (o.isMesh) for (const [k, a] of Object.entries(o.geometry.attributes)) if (k !== 'position' && !a.isInterleavedBufferAttribute && !seen.has(a)) { seen.add(a); if (a.onCard) go.call(a); else a.onUpload(go); } });
}
export function markOnCard(root) { root.traverse((o) => { if (o.isMesh) for (const a of Object.values(o.geometry.attributes)) if (!a.isInterleavedBufferAttribute) a.onUpload(function () { this.onCard = true; }); }); }

// ---------------------------------------------------------------- the whole loaded world
// a stretch of a road or a yard, flat on the ground, that lies so far off that it is not a quarter of a point of the picture high (a phone's 375 points a radian; high: the eye over it): two
// draws in every picture for the ten triangles of the yards half a kilometre away
const lineOnly = (d2, b, high) => 375 * Math.max(b[1] - b[0], b[3] - b[2]) * Math.max(1.7, high) < 0.25 * d2;
export class World {
  constructor(manifest, base) {
    this.m = manifest; this.base = base;
    this.root = new THREE.Group(); this.root.name = 'world';
    this.tiles = new Map();           // id -> { group, ground, collider, place, tile }
    this.origin = { x: 0, y: 0 };     // floating origin O in whole km
    this.leaving = [];                // called with each tile that is let go (unload), or that has new walls (land.js clearTile)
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
    await this.dress.ready; opts = { ...opts, dress: this.dress, builtAt: (x, y) => this.m.tiles.some((t) => t.x === x && t.y === y) };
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
        p = loadTile(tile, this.base, opts).then(async (e) => {
          // (the shells of its landmarks for later, from its colours, which a phone does not keep: before all else)
          if (e.marks.length) { const s = (this.far || (this.far = new Landmarks(this.root))).steps(tile, e.marks, e.town, e.group); while (!s.next().done) if (opts.pause) await opts.pause(); this.cullAt = null; }
          if (opts.warm) await opts.warm(e.group); return e; }).then((e) => {
          e.tile = tile; this.tiles.set(id, e); this.placeTile(e); this.root.add(e.group);
          if (this.phoneTier !== undefined) this.castersOf(e);
          if (RQ.phone) onCardOnly(e.town);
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
    if (!this.props) { this.props = new NearProps(this.m, this.base, { shadows: opts.shadows, far: opts.nearProps, lod0: opts.propsLod0, ends: opts.nearGoods }); this.root.add(this.props.group); }
    if (!this.animals) { this.animals = new NearAnimals(this.m, this.base, { shadows: opts.shadows, max: opts.nearAnimals }); this.root.add(this.animals.group); }
    // a model that comes in later (the phone app's download): placed at the next update
    for (const x of [this.near, this.props, this.animals]) x.onLate = () => { this.nearAt = null; };
  }
  async lifeLoading() {
    for (const x of [this.near, this.props, this.animals]) if (x && x.loading) await x.loading;
  }

  // the goods of the streets on a phone (life.js): laid out anew every 4 m, their ends lie near; whole in a scene and through a lens
  lookProps(camera, phone, centre, scene) {
    const p = this.props; if (!p || !p.ready || !phone || !p.ends) return;
    const whole = !!scene || camera.projectionMatrix.elements[5] > 3; if (p.whole !== whole || (p.at && p.at.distanceToSquared(centre) > 16)) { p.whole = whole; p.update(this, centre); }
    p.look(camera);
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
  // (wide: metres for the one wide picture of the opening instead of the tier's own.  From 150 m over the river nothing of the town
  // was within a phone's 520 m: the walls of Hastinapura stood in an open sea, the coarse far land lies under the water sheet there)
  cull(cam, wide = 0) {
    const far = wide || (this.viewDist ?? Infinity);
    if (this.cullAt && this.cullFar === far && this.cullAt.distanceToSquared(cam) < 16) return;
    this.cullAt = cam.clone(); this.cullFar = far;
    const d2 = (x, z, b) => { const dx = Math.max(b[0] - x, 0, x - b[1]), dz = Math.max(b[2] - z, 0, z - b[3]); return dx * dx + dz * dz; };
    const F2 = far * far;
    if (this.far) this.far.update(cam, far, (x, y) => this.toLocal(x, y), (id) => this.tiles.has(id));
    for (const e of this.tiles.values()) {
      const lx = cam.x - e.group.position.x, lz = cam.z - e.group.position.z;      // the camera in the tile's metres
      e.group.visible = far === Infinity || d2(lx, lz, [0, 1000, -1000, 0]) < F2;
      if (!e.group.visible) continue;
      for (const c of e.pieces || []) {
        // (the layers of the ground as far as the tile goes, as before they were cut: past the view they are the haze on the horizon, and without them a line of the sky behind showed there)
        const B = c.userData.boxes, low = RQ.phone && FLAT_PBR.has(c.material.name) && !c.userData.layer && !c.userData.isGround ? c._bounds : null; let any = false;
        for (let i = 0; i < B.length; i++) { const f = far === Infinity || c.userData.layer ? Infinity : B[i][5] ? markNear(far) : Math.min(far, B[i][4]), v = (f === Infinity || d2(lx, lz, B[i]) < f * f) && !(low && far !== Infinity && lineOnly(d2(lx, lz, B[i]), B[i], cam.y - e.group.position.y - c.position.y - low[i].top * c.scale.y)) && !(c.userData.hid && c.userData.hid[i]); c.setVisibleAt(i, v);          // (hid: behind other houses in this shot of a scene, render/town_hidden.js)
          any = any || v; }
        c.visible = any;
      }
      // the roads' faded edges: only where a road is near enough for them to be seen
      for (const f of e.edges || []) { const A = f.userData.at, R2 = far === Infinity ? 200 * 200 : 80 * 80; f.visible = false; for (let i = 0; i < A.length && !f.visible; i += 2) f.visible = (A[i] - lx) ** 2 + (A[i + 1] - lz) ** 2 < R2; const B = f.userData.bank; for (let i = 0; i < B.length && !f.visible; i += 2) f.visible = (B[i] - lx) ** 2 + (B[i + 1] - lz) ** 2 < 500 * 500; }
      // a dressed place (the school of arms): from 140 m on without its small things, from 90 m on it throws no shadow into the picture
      if (e.dressed) for (const m of e.dressed.root.children) { const b = m.userData.ground; if (!b) continue; const q = far === Infinity ? 0 : d2(lx, lz, b); m.visible = !m.userData.small || q < 140 * 140; m.castShadow = m.userData.shade && q < 90 * 90; }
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
    // (the pictures of the walls and the ground are the same ones in every town: those another tile still shows stay on the card.  They were let go and sent again, all at once in one frame)
    const shown = new Set(), KEYS = ['map', 'normalMap', 'roughnessMap', 'aoMap', 'metalnessMap'];
    for (const x of this.tiles.values()) x.group.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k of KEYS) if (m && m[k]) shown.add(m[k]); });
    const mats = new Set();
    e.group.traverse((o) => {
      if (!o.isMesh || keep.has(o)) return;
      if (o.isBatchedMesh) o.dispose();
      if (o.geometry) { if (o.geometry.boundsTree) o.geometry.disposeBoundsTree(); o.geometry.dispose(); }
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && (m.map || m.normalMap || m.roughnessMap || m.aoMap)) mats.add(m);
    });
    for (const m of mats) { for (const k of KEYS) if (m[k] && !shown.has(m[k]) && !(PLAIN && Object.values(PLAIN).includes(m[k]))) m[k].dispose(); m.dispose(); }
    if (e.trees) for (const im of e.trees.children) if (im.isInstancedMesh || im.isBatchedMesh) im.dispose();
    e.groundLife = null;
    // (whoever remembers a town keeps all of it: its corners, lists and trees of boxes, 25 MB each.  They let go here; test_memory.mjs)
    for (const f of this.leaving) f(e);
    this.nearAt = null; this.cullAt = null;
    return true;
  }

  // walls and roofs of the dressed places the follow camera keeps out of
  dressBlockers() { const out = []; for (const e of this.tiles.values()) { if (e.dressed) out.push(...e.dressed.blockers); if (e.covers) out.push(e.covers); } return out; }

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
export { TREE_MODELS, TRUNK_MAT, LEAF_COLOURS };
