// Fewer kinds of material for the people and the animals: every kind (every set of features) is a shader program of its
// own, about 0.3 s at the first picture on a slow machine.  A glTF material with KHR_materials_specular comes as
// three.js's physical one; at these sizes its picture is the standard one's.  A see-through two-sided part (brows,
// lashes, the eyes' cornea) is drawn in one pass, not twice with a program each for its back and its front.
import * as THREE from 'three';
import { cutout } from './quality.js';

const made = new WeakMap();
export function plain(m) {
  if (!m) return m;
  if (m.isMeshPhysicalMaterial) {
    let c = made.get(m);
    if (!c) { c = new THREE.MeshStandardMaterial().copy(m); made.set(m, c); }
    m = c;
  }
  if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
  return cutout(m);
}
export function plainAll(root) {
  root.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(plain) : plain(o.material); });
  return root;
}
