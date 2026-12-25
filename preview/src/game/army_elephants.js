// The war elephants of an army (army.js) with the real model (assets/animals/elephant_war.glb, else elephant.glb; the
// game's animal build, life.js / acting_animals.js on the full page): the ranks are the model's light version
// (<name>_LOD1, else the full one) merged into ONE geometry with one material and drawn as the army's elephant
// InstancedMesh, so the draw count does not change; the nearest one within 60 m of the hero is the
// full model with a mahout and a standard, walking when their block walks.  Until a model is there (an older page,
// the phone pack before its download) the box elephant of army_look.js stays.  Draws: ranks +0, the near one +1 or +2 (its model's parts and one for mahout and standard, at most 2).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { gltfLoader } from '../gltf.js';
import { trackHorse } from '../render/crowd.js';
import { RQ } from '../render/quality.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NEAR = 60;
let SOURCE = null;          // Promise of { scene, clips } or null

function loadModel(g) {
  if (SOURCE) return SOURCE;
  const A = g.world && g.world.animals, base = (g.c && g.c.base) || 'assets/';
  // the game's animal list first (life.js need: the war elephant, else the working one), else the file itself
  const fromList = async (id) => { try { const s = A && A.need ? await A.need(id, false) : null; return s && s.g ? { scene: s.g.scene, animations: s.g.animations || [] } : null; } catch { return null; } };
  const file = (f) => new Promise((ok) => gltfLoader().load(base + 'animals/' + f, (x) => ok(x), undefined, () => ok(null)));
  SOURCE = (async () => (await fromList('elephant_war')) || (await fromList('elephant_work')) || (await file('elephant_war.glb')) || (await file('elephant.glb')))();
  return SOURCE;
}
// the light version as one static geometry facing +z, feet at y 0, about 3 m at the shoulder; aPart for the legs and
// the trunk (the army's shader swings them), aCloth 0, colour white (the texture gives the colour)
function rankGeometry(scene) {
  scene.updateMatrixWorld(true);
  const all = []; scene.traverse((o) => { if (o.isMesh) all.push(o); });
  let parts = all.filter((o) => /_LOD1(_\d+)?$/.test(o.name)); if (!parts.length) parts = all.filter((o) => !/_LOD[2-9]/.test(o.name));
  if (!parts.length) return null;
  const geos = parts.map((o) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', o.geometry.attributes.position.clone());
    if (o.geometry.attributes.normal) g.setAttribute('normal', o.geometry.attributes.normal.clone());
    if (o.geometry.attributes.uv) g.setAttribute('uv', o.geometry.attributes.uv.clone());
    if (o.geometry.index) g.setIndex(o.geometry.index.clone());
    return (g.index ? g.toNonIndexed() : g).applyMatrix4(o.matrixWorld);
  });
  const keep = ['position', 'normal', 'uv'].filter((k) => geos.every((g) => g.attributes[k]));
  for (const g of geos) for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
  const geo = mergeGeometries(geos); if (!geo) return null;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  geo.computeBoundingBox(); let b = geo.boundingBox;
  const sz = b.getSize(V());
  if (sz.x > sz.z * 1.15) { geo.rotateY(-Math.PI / 2); geo.computeBoundingBox(); b = geo.boundingBox; b.getSize(sz); }      // its length along +z
  const k = 3.0 / Math.max(0.1, sz.y * 0.82);
  geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.scale(k, k, k); geo.computeBoundingBox(); b = geo.boundingBox; b.getSize(sz);
  const n = geo.attributes.position.count, P = geo.attributes.position;
  const part = new Float32Array(n), cloth = new Float32Array(n), col = new Float32Array(n * 3).fill(1);
  for (let i = 0; i < n; i++) {
    const y = P.getY(i), z = P.getZ(i), x = P.getX(i);
    if (y < sz.y * 0.38) part[i] = (x < 0) === (z > 0) ? 1 : 2;                       // legs in diagonal pairs
    else if (z > b.max.z - sz.z * 0.14 && y < sz.y * 0.75) part[i] = 3;             // the trunk
  }
  geo.setAttribute('aPart', new THREE.BufferAttribute(part, 1)); geo.setAttribute('aCloth', new THREE.BufferAttribute(cloth, 1)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = parts[0].material; const map = (Array.isArray(mat) ? mat[0] : mat).map || null;
  return { geo, map, hip: sz.y * 0.42 };
}

export class ArmyElephants {
  constructor(army) { this.army = army; this.g = army.g; this.near = []; this.model = null; this.wanted = false; }
  // called when the army's meshes are made: once the model is in, the box elephant mesh is given the real one
  async want() {
    if (this.wanted) return; this.wanted = true;
    const s = await loadModel(this.g).catch(() => null);
    if (!s || !s.scene) { SOURCE = null; this.wanted = false; return; }          // (a bad line: the army asks again, army.js askAgain)
    const r = rankGeometry(s.scene); if (!r) return;
    let full = 0; s.scene.traverse((c) => { if (c.isMesh && !/_LOD[1-9]/.test(c.name)) full++; });
    this.model = { scene: s.scene, clips: s.animations || [], full, ...r };
    this.apply();
  }
  apply() {
    const a = this.army, m = a.meshes && a.meshes.elephant; if (!m || !this.model || m.userData.real) return;
    const geo = this.model.geo.clone();
    geo.setAttribute('aA', m.geometry.attributes.aA); geo.setAttribute('aB', m.geometry.attributes.aB);
    const old = m.geometry; m.geometry = geo; old.dispose();
    if (this.model.map) { m.material.map = this.model.map; m.material.needsUpdate = true; }
    m.material.onBeforeCompile = ((ob) => (sh) => { ob(sh); sh.uniforms.uHip.value = this.model.hip; sh.uniforms.uNear.value = 0; })(m.material.onBeforeCompile);
    m.material.customProgramCacheKey = () => 'army_elephant_real';
    m.userData.real = true;
    // the model's light version may be heavy: the ranks keep within a triangle budget (fewer beasts, not a slower phone)
    const tris = geo.attributes.position.count / 3, cap = RQ.phone ? 15000 : 90000;
    if (tris * m.count > cap) m.count = Math.max(2, Math.floor(cap / tris));
  }
  clear() { for (const n of this.near) this.g.root.remove(n.o); this.near = []; }
  // the nearest of the ranks within 60 m as the full model, with a mahout and a standard; returns their places (the army hides
  // the instances there with its bubbles)
  tick(dt) {
    const a = this.army, m = a.meshes && a.meshes.elephant;
    // (a model of more than two parts would cost more than +2 draws: then the ranks only; the army keeps to 10 draws
    // with its near men, army_men.js)
    if (!m || !this.model || !m.visible || this.model.full > 2) { if (this.near.length) this.clear(); return []; }
    const max = 1, hero = this.g.heroF0(), arr = m.instanceMatrix.array, A = m.geometry.attributes.aA.array, B = m.geometry.attributes.aB.array;
    const best = [];
    for (let i = 0; i < m.count; i++) {
      if (B[i * 4] > 0.5 || B[i * 4 + 2] > 0.5) continue;
      const off = a.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off;
      const x = arr[i * 16 + 12] + off.x, z = arr[i * 16 + 14] + off.z, d = Math.hypot(x - hero.x, z - hero.z);
      if (d < NEAR) best.push([d, i, x, arr[i * 16 + 13], z]);
    }
    best.sort((p, q) => p[0] - q[0]); const pick = best.slice(0, max);
    // keep the ones still wanted, make new ones
    this.near = this.near.filter((n) => { const keep = pick.some((p) => p[1] === n.i); if (!keep) this.g.root.remove(n.o); return keep; });
    for (const p of pick) {
      let n = this.near.find((q) => q.i === p[1]);
      if (!n) n = this.make(p[1], A[p[1] * 4 + 1] > 0.5 ? 1 : 0);
      n.o.position.set(p[2], p[3], p[4]);
      const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().fromArray(arr, p[1] * 16), 'YXZ');
      n.o.rotation.y = e.y + (a.sides[n.side].turn ? Math.PI : 0);
      if (n.mixer) { const walking = a.sides[n.side].mode === 1 || a.sides[n.side].mode === 2 || a.sides[n.side].mode === 5; n.mixer.timeScale = walking ? 1 : 0.25; n.mixer.update(dt); }
    }
    return this.near.map((n) => n.o.position);
  }
  make(i, side) {
    const g = this.g, src = this.model.scene;
    const o = cloneSkinned(src);
    o.traverse((c) => { if (c.isMesh) { c.visible = !/_LOD[1-9]/.test(c.name); c.castShadow = false; c.frustumCulled = false; } });
    if (RQ.phone) trackHorse(o, 20, 5);      // (whole within 20 m of the camera; it was that at 60 m and behind it too)
    // the same size as the ranks: 3 m at the shoulder
    const b = new THREE.Box3().setFromObject(o); const sz = b.getSize(V()); const k = 3.0 / Math.max(0.1, sz.y * 0.82); o.scale.setScalar(k);
    const holder = new THREE.Group(); holder.add(o); holder.name = 'army_elephant_near';
    if (sz.x > sz.z * 1.15) o.rotation.y = -Math.PI / 2;
    // the mahout on the neck and the side's standard on the howdah (two small boxes: one draw each)
    const tint = this.army.colourOf(side);
    const gear = mergeGeometries([new THREE.BoxGeometry(0.34, 0.7, 0.3).translate(0, 3.35, 0.9), new THREE.BoxGeometry(0.06, 3.4, 0.06).translate(0, 4.4, -0.5),
      new THREE.BoxGeometry(0.03, 0.7, 1.1).translate(0, 5.6, -1.1)].map((x) => x.toNonIndexed()));
    let parts = 0; o.traverse((c) => { if (c.isMesh && c.visible) parts++; });
    if (parts < 2) holder.add(new THREE.Mesh(gear, new THREE.MeshLambertMaterial({ color: tint })));          // one draw for all three (only when the model leaves room in its +2)
    let mixer = null; const walk = this.model.clips.find((c) => /walk/i.test(c.name)) || this.model.clips[0];
    if (walk) { mixer = new THREE.AnimationMixer(o); mixer.clipAction(walk).play(); }
    g.root.add(holder);
    const n = { i, side, o: holder, mixer }; this.near.push(n); return n;
  }
}
