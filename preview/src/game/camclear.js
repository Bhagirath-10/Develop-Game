// The mission's own cameras kept out of walls and the ground (game.js cameraUpdate): the bow's aim camera 1.9 m behind
// the hero and a cutscene line's camera behind the listener's shoulder were put there unchecked, so with a wall or a
// bank at his back the picture was the inside of the wall.  The follow camera has its own rays (main.js updateCamera).
import * as THREE from 'three';

const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
const _d = new THREE.Vector3();
const GAP = 0.25;                 // kept off a wall (m)

// `to` moved in toward `from` (scene points, `from` a place in the open: a head) until nothing solid is between them, and
// up over the ground; near: never closer to `from` than this.  Returns `to`.
export function camClear(g, from, to, near = 0.3) {
  _d.copy(to).sub(from); const len = _d.length();
  if (len > 1e-3) {
    _d.divideScalar(len); ray.set(from, _d); ray.far = len + GAP;
    const hit = ray.intersectObjects(g.solidsAt(from), false)[0];
    if (hit) to.copy(from).addScaledVector(_d, Math.max(Math.min(near, len), hit.distance - GAP));
  }
  const gy = g.world.heightAt(to, false); if (gy !== null && gy !== undefined && to.y < gy + 0.3) to.y = gy + 0.3;
  return to;
}
