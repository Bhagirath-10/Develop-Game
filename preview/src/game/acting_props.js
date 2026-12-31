// The things in a mission person's hands and before him (acting.js): a bow, a spear, a staff, a torch, a broom, a
// smith's hammer and anvil, a water pot on the head, a drum, a conch, a scroll, a basket of greens, a small fire of the
// household rite.  Small made meshes like the hero's weapons (weapons.js): vertex colours, one shared material, the
// geometry made once and shared by every copy; no new asset files.  Built along +y from the grip (the hand holds the
// origin); things on the ground stand on y = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeWeaponMesh } from './player/weapons.js';
import { RQ } from '../render/quality.js';
import { burns } from '../render/burning.js';
import { makeFlame } from '../render/flame.js';

const col = (hex) => new THREE.Color(hex);
function paint(g, c) {
  const n = g.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const prep = (g) => { const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'color'].includes(k)) x.deleteAttribute(k); return x; };
const part = (g, c, m) => { if (m) g.applyMatrix4(m); return paint(prep(g), col(c)); };
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
const tube = (pts, r, c) => paint(prep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, r, 5, false)), col(c));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const WOOD = 0x5a3b22, DARK = 0x2e1c10, BAMBOO = 0x9b8452, CLAY = 0x8c4a2a, IRON = 0x55524e, STRAW = 0xb59a5a, GREEN = 0x4d7a2a, WHITE = 0xe8e2d2, RED = 0x8a2a1a, HIDE = 0x8a6a45;
let MAT = null;
const mat = () => (MAT || (MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1, name: 'acting_props' })));

// id -> a function that makes the merged geometry (made once)
const MAKE = {
  // a long bow of cane, the grip at the origin, the limbs up and down (y), bent back (-z), the string at z = 0
  bow: () => {
    const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * 2 - 1; pts.push(V(0, t * 0.78, -0.14 * (1 - t * t))); }
    return mergeGeometries([tube(pts, 0.014, 0x6b4a26), part(new THREE.CylinderGeometry(0.003, 0.003, 1.54, 3), WHITE, M(0, 0, 0.0)), part(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), DARK, M(0, 0, -0.14))], false);
  },
  staff: () => mergeGeometries([part(new THREE.CylinderGeometry(0.016, 0.02, 1.7, 6), BAMBOO, M(0, 0.5, 0)), part(new THREE.SphereGeometry(0.025, 6, 4), DARK, M(0, 1.35, 0))], false),
  pole: () => mergeGeometries([part(new THREE.CylinderGeometry(0.02, 0.022, 3.0, 6), BAMBOO, M(0, 0.6, 0))], false),
  broom: () => {
    const parts = [part(new THREE.CylinderGeometry(0.012, 0.014, 0.9, 5), BAMBOO, M(0, 0.1, 0))];
    for (let i = 0; i < 7; i++) parts.push(part(new THREE.CylinderGeometry(0.004, 0.008, 0.42, 3), STRAW, M((i - 3) * 0.012, -0.52, 0, 0, 0, (i - 3) * 0.08)));
    return mergeGeometries(parts, false);
  },
  hammer: () => mergeGeometries([part(new THREE.CylinderGeometry(0.014, 0.016, 0.42, 6), WOOD, M(0, 0.12, 0)), part(new THREE.BoxGeometry(0.06, 0.06, 0.16), IRON, M(0, 0.33, 0.03))], false),
  torch: () => mergeGeometries([part(new THREE.CylinderGeometry(0.018, 0.022, 0.7, 6), WOOD, M(0, 0.15, 0)), part(new THREE.CylinderGeometry(0.04, 0.03, 0.12, 6), 0x3a2a1a, M(0, 0.52, 0))], false),
  scroll: () => mergeGeometries([part(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8), 0xc9b48a, M(0, 0, 0)), part(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 8), WOOD, M(0, 0.13, 0)), part(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 8), WOOD, M(0, -0.13, 0))], false),
  conch: () => mergeGeometries([part(new THREE.ConeGeometry(0.05, 0.2, 8), WHITE, M(0, 0.08, 0)), part(new THREE.SphereGeometry(0.055, 8, 6), WHITE, M(0, -0.02, 0))], false),
  cloth: () => mergeGeometries([part(new THREE.BoxGeometry(0.06, 0.5, 0.02), 0xd8cfb8, M(0, -0.2, 0))], false),
  bundle: () => mergeGeometries([part(new THREE.SphereGeometry(0.2, 8, 6).scale(1.2, 0.8, 0.9), 0xb8a47a, M(0, -0.05, 0)), part(new THREE.TorusGeometry(0.12, 0.012, 4, 10), DARK, M(0, 0.1, 0, Math.PI / 2))], false),
  // a water pot on the head: it stands on a ring of twisted cloth (indhoni), the ring's under side at the origin
  pot: () => mergeGeometries([part(new THREE.TorusGeometry(0.062, 0.02, 6, 14), 0xa8583a, M(0, 0.018, 0, Math.PI / 2)), part(new THREE.SphereGeometry(0.13, 12, 8), CLAY, M(0, 0.142, 0)),
    part(new THREE.CylinderGeometry(0.075, 0.058, 0.05, 12), 0x7a3e22, M(0, 0.285, 0))], false),
  // on the ground before him
  anvil: () => mergeGeometries([part(new THREE.BoxGeometry(0.3, 0.32, 0.22), IRON, M(0, 0.16, 0)), part(new THREE.BoxGeometry(0.38, 0.06, 0.14), IRON, M(0, 0.35, 0)),
    part(new THREE.BoxGeometry(0.22, 0.02, 0.03), 0xd06020, M(0, 0.39, 0)), part(new THREE.CylinderGeometry(0.18, 0.22, 0.12, 8), WOOD, M(0, 0.03, 0))], false),
  drum: () => mergeGeometries([part(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 12), 0x7a4a26, M(0, 0, 0, 0, 0, Math.PI / 2)), part(new THREE.CylinderGeometry(0.175, 0.175, 0.01, 12), HIDE, M(0.25, 0, 0, 0, 0, Math.PI / 2)),
    part(new THREE.CylinderGeometry(0.175, 0.175, 0.01, 12), HIDE, M(-0.25, 0, 0, 0, 0, Math.PI / 2))], false),
  basket: () => {
    const parts = [part(new THREE.CylinderGeometry(0.3, 0.22, 0.18, 12, 1, true), STRAW, M(0, 0.09, 0)), part(new THREE.CircleGeometry(0.22, 12), STRAW, M(0, 0.01, 0, -Math.PI / 2))];
    for (let i = 0; i < 6; i++) { const a = i * 1.05; parts.push(part(new THREE.SphereGeometry(0.07, 6, 4), i % 2 ? GREEN : 0xb06a20, M(Math.cos(a) * 0.12, 0.17, Math.sin(a) * 0.12))); }
    return mergeGeometries(parts, false);
  },
  pots: () => mergeGeometries([part(new THREE.SphereGeometry(0.16, 10, 7), CLAY, M(0, 0.15, 0)), part(new THREE.CylinderGeometry(0.07, 0.09, 0.06, 10), 0x7a3e22, M(0, 0.31, 0)),
    part(new THREE.CylinderGeometry(0.26, 0.24, 0.08, 12), 0x6a5040, M(0.42, 0.04, 0.05))], false),
  hearth: () => {
    const parts = [];
    for (let i = 0; i < 6; i++) { const a = i * 1.05; parts.push(part(new THREE.DodecahedronGeometry(0.07, 0), 0x6e675c, M(Math.cos(a) * 0.2, 0.04, Math.sin(a) * 0.2))); }
    for (let i = 0; i < 3; i++) parts.push(part(new THREE.CylinderGeometry(0.02, 0.025, 0.36, 5), WOOD, M(0, 0.06, 0, Math.PI / 2, i * 1.05, 0.25)));
    return mergeGeometries(parts, false);
  },
  nut: () => mergeGeometries([part(new THREE.SphereGeometry(0.017, 9, 7).scale(1, 0.8, 1.25), 0x4a2a14, M(0, 0, 0)), part(new THREE.ConeGeometry(0.005, 0.01, 5), DARK, M(0, 0, 0.022, Math.PI / 2))], false),      // a vibhitaka nut, the die of the old game
  bowl: () => mergeGeometries([part(new THREE.SphereGeometry(0.09, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0x7a5a3a, M(0, 0.09, 0))], false),
};
const WEAPON_IDS = new Set(['sword', 'spear', 'mace', 'shield']);
let wMat = null;          // (the weapons' own: it has their picture)
const geos = new Map();
function geoOf(id) {
  if (geos.has(id)) return geos.get(id);
  let g = null;
  if (WEAPON_IDS.has(id)) { const m = makeWeaponMesh(id); if (m) { g = m.geometry; wMat = m.material; } }
  else if (MAKE[id]) g = MAKE[id]();
  geos.set(id, g); return g;
}
export function makeProp(id) {
  const g = geoOf(id); if (!g) return null;
  const m = new THREE.Mesh(g, WEAPON_IDS.has(id) ? wMat : mat()); m.name = 'prop_' + id; m.castShadow = !RQ.phone; m.frustumCulled = false;
  if (id === 'torch' || id === 'hearth') {           // a flame, in a holder that others make flicker (acting.js, townsfolk.js, sabha_people.js)
    const f = new THREE.Group(); f.add(makeFlame(id === 'torch' ? 0.26 : 0.42));
    f.position.y = id === 'torch' ? 0.55 : 0.03; m.add(f); m.userData.flame = burns(f, id, id === 'hearth' ? 0.28 : 0);
  }
  return m;
}
export const PROP_IDS = [...WEAPON_IDS, ...Object.keys(MAKE)];
