// Walls between fighters (doc 21 P3: C1-C5): no blow, arrow, lock or glance goes through a wall.  The tile colliders
// are the walls (houses, compound walls, the gate); people and trees are not walls here.  All points are scene points.
import * as THREE from 'three';

const _d = new THREE.Vector3(), _o = new THREE.Vector3();
const ray = new THREE.Raycaster(); ray.firstHitOnly = true;

// a wall on the straight way from a to b (both at the feet: tested at knee and chest height, main.js wallAhead)?
export function wallBetween(wallAhead, a, b) {
  if (!wallAhead) return false;
  _d.set(b.x - a.x, 0, b.z - a.z); const len = _d.length(); if (len < 0.35) return false;
  return !!wallAhead(a, _d.divideScalar(len), Math.max(0, len - 0.35));
}
// a wall or the ground on the line from a to b (eyes, chests, an arrow's step): game.solidsAt's meshes
export function lineBlocked(g, a, b) {
  if (!g || !g.solidsAt) return false;
  _d.subVectors(b, a); const len = _d.length(); if (len < 1e-3) return false;
  ray.set(_o.copy(a), _d.divideScalar(len)); ray.far = len;
  return ray.intersectObjects(g.solidsAt(a), false).length > 0;
}
