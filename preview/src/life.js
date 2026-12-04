// Street life near the walker: village props (pipeline/props.py) placed by pipeline/life_plan.py into each tile's
// placements (place.life). Only props within `far` metres are drawn, as instanced copies of each prop model:
// the full model (<id>_LOD0) within `lod0` metres, the light one (<id>_LOD1) beyond. Rebuilt with the near trees
// (every 8 m of movement). Animals in place.life are left out here until their models are final.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const gltf = new GLTFLoader();
const loadGLB = (url) => new Promise((ok, fail) => gltf.load(url, ok, undefined, fail));
const CAP = 400;                    // most copies of one prop model per LOD drawn at once

export class NearProps {
  // manifest.life.props = { dir, catalogue: [{ id, ... }] }; opts: { shadows, far, lod0 }
  constructor(manifest, base, opts = {}) {
    this.group = new THREE.Group(); this.group.name = 'near_props';
    this.far = opts.far ?? 120; this.lod0 = opts.lod0 ?? 35; this.shadows = !!opts.shadows;
    this.models = new Map();          // id -> { lod: [[{ im, local }], [{ im, local }]] }
    this.ready = false; this.shown = 0; this.blockers = [];
    const lib = manifest.life && manifest.life.props;
    if (!lib) { this.loading = Promise.resolve(); return; }
    this.loading = Promise.all(lib.catalogue.map((p) => loadGLB(base + lib.dir + p.id + '.glb').then((g) => this.add(p.id, g)).catch(() => null)))
      .then(() => { this.ready = true; });
  }

  add(id, g) {
    g.scene.updateMatrixWorld(true);
    const lod = [0, 1].map((n) => {
      const node = g.scene.getObjectByName(`${id}_LOD${n}`); const parts = [];
      if (!node) return parts;
      node.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 4;
        const im = new THREE.InstancedMesh(o.geometry, m, CAP);
        im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = this.shadows && n === 0;
        im.name = `${id}_LOD${n}`; this.group.add(im); parts.push({ im, local: o.matrixWorld.clone() });
      });
      return parts;
    });
    if (!lod[1].length) lod[1] = lod[0];
    this.models.set(id, { lod });
  }

  // world: the World (tiles, each with group and place); centre: walker position (three.js, relative to the origin)
  update(world, centre) {
    if (!this.ready) return;
    const counts = new Map(); const pm = new THREE.Matrix4(), wm = new THREE.Matrix4(), q = new THREE.Quaternion();
    const p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    const far2 = this.far * this.far, near2 = this.lod0 * this.lod0; let shown = 0;
    for (const e of world.tiles.values()) {
      const life = e.place.life || []; const ox = e.group.position.x, oz = e.group.position.z;
      for (const t of life) {
        if (t.type !== 'prop') continue;
        const dx = ox + t.pos[0] - centre.x, dz = oz - t.pos[1] - centre.z, d2 = dx * dx + dz * dz;
        if (d2 > far2) continue;
        const md = this.models.get(t.id); if (!md) continue;
        const n = d2 < near2 || md.lod[1] === md.lod[0] ? 0 : 1; const key = t.id + n; const c = counts.get(key) || 0;
        if (c >= CAP) continue;
        p.set(t.pos[0], t.z ?? 0, -t.pos[1]); q.setFromAxisAngle(up, t.rot || 0);
        pm.copy(e.group.matrixWorld).multiply(wm.compose(p, q, one));
        for (const { im, local } of md.lod[n]) im.setMatrixAt(c, wm.multiplyMatrices(pm, local));
        counts.set(key, c + 1); shown++;
      }
    }
    for (const [id, md] of this.models) md.lod.forEach((parts, n) => {
      if (n === 1 && parts === md.lod[0]) return;              // no LOD1: LOD0 serves every distance
      for (const { im } of parts) { im.count = counts.get(id + n) || 0; im.instanceMatrix.needsUpdate = true; if (im.count) im.computeBoundingSphere(); }
    });
    this.blockers = [];               // the close props (full models) the follow camera keeps out of
    for (const md of this.models.values()) for (const { im } of md.lod[0]) if (im.count) this.blockers.push(im);
    this.shown = shown;
  }
}
