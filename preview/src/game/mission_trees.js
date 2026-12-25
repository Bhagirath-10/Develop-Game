// The trees a stage is about: the neem whose leaves he picks, the bilva with its fruit.  They stood as two green balls on a pole
// beside the real trees of the forest.  They are those same trees now (world.js NearTrees, already loaded for what stands near the
// hero: no new file, no new texture), five to seven metres high, with a trunk nobody walks through; and the low branches somebody
// has cut lie as leaves on a stick.  Until the near trees are loaded the plain shape stands in (prop_plain.js).
import * as THREE from 'three';

// [the tree model (world.js TREE_MODELS), its size, metres east, metres south, its turn]
const TREES = [[/^bilva_tree/, [[6, 0.76, 0, 0, 0.6]]], [/^neem_tree_group/, [[2, 0.62, 0, 0, 0.4], [6, 0.82, 4.6, 1.8, 2.1], [6, 0.9, -3.4, 3.4, 4]]], [/^neem_tree/, [[2, 0.64, 0, 0, 0.4]]]];
const TRUNK_R = 0.42, WAIT_MS = 1000, TRIES = 180;          // (his own half width is in it)
export const treesOf = (model) => { const r = TREES.find(([re]) => re.test(model)); return r ? r[1] : null; };

export function realTrees(g, p) {
  const list = treesOf(p.model); if (!list || !p.look) return; p.look.userData.trunks = list.map(([, s, x, z]) => [x, z, TRUNK_R * Math.max(0.8, s)]);
  let n = 0; const put = () => {
    const N = g.world.near; if (!g.props.has(p.id)) return; if (!N || !N.ready) { if (n++ < TRIES) setTimeout(put, WAIT_MS); return; }
    const plain = [...p.look.children], y0 = p.look.position.y;
    for (const k of new Set(list.map((t) => t[0]))) for (const im of N.meshes[k] || []) {
      const mine = list.filter((t) => t[0] === k), m = new THREE.InstancedMesh(im.geometry, im.material, mine.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 3).fill(0.95), 3);
      mine.forEach(([, s, x, z, turn], i) => { const v = new THREE.Vector3(p.look.position.x + x, y0, p.look.position.z + z), h = x || z ? g.ground(v) : y0; m.setMatrixAt(i, M.compose(new THREE.Vector3(x, (h ?? y0) - y0 - 0.05, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(s, s, s))); });
      m.name = 'mission_tree'; m.castShadow = im.castShadow; m.receiveShadow = true; m.computeBoundingSphere(); p.look.add(m);
    }
    if (p.look.children.length > plain.length) for (const o of plain) { p.look.remove(o); o.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); }
  }; put();
}
// is v (the mission's frame) in the trunk of one of them
export function trunkHit(g, v, pad = 0) {
  for (const p of g.props.values()) { const T = p.look && !p.gone && p.look.userData.trunks; if (!T) continue; const o = p.look.position; for (const [x, z, r] of T) if ((o.x + x - v.x) ** 2 + (o.z + z - v.z) ** 2 < (r + pad) ** 2) return 'tree'; }
  return null;
}
// asked wherever a trunk of the land is asked for: who walks, who is set down, where a car stands
export function guardTrunks(g) { const own = g.c.treeAt; if (!own || own.withMission) return; const f = (p, pad = 0) => own(p, pad) || trunkHit(g, { x: p.x - g.root.position.x, z: p.z - g.root.position.z }, pad); f.withMission = true; g.c.treeAt = f; }
