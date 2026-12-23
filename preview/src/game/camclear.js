// The mission's own cameras kept out of walls and the ground (game.js cameraUpdate): the bow's aim camera 1.9 m behind
// the hero and a cutscene line's camera behind the listener's shoulder were put there unchecked, so with a wall or a
// bank at his back the picture was the inside of the wall.  The follow camera has its own rays (main.js updateCamera).
import * as THREE from 'three';

const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
const _d = new THREE.Vector3();
const GAP = 0.25;                 // kept off a wall (m)
const WATER_Y = 0.65;             // the river's surface (tile_build.py, main.js)

// the lowest a camera may be over ground height gy: clear of the ground, and of the water where the ground is under it
export const camFloor = (gy, pad = 0.3) => (gy === null || gy === undefined ? -Infinity : gy < WATER_Y - 0.05 ? Math.max(gy + pad, WATER_Y + 0.2) : gy + pad);

// `to` moved in toward `from` (scene points, `from` a place in the open: a head) until nothing solid is between them, and
// up over the ground; near: never closer to `from` than this.  Returns `to`.
export function camClear(g, from, to, near = 0.3) {
  _d.copy(to).sub(from); const len = _d.length();
  if (len > 1e-3) {
    _d.divideScalar(len); ray.set(from, _d); ray.far = len + GAP;
    const hit = ray.intersectObjects(g.solidsAt(from), false)[0];
    if (hit) to.copy(from).addScaledVector(_d, Math.max(Math.min(near, len), hit.distance - GAP));
  }
  to.y = Math.max(to.y, camFloor(g.world.heightAt(to, false)));
  return to;
}

// In a narrow place the camera is pushed up to his head and his back filled the picture: under 0.85 m he is not drawn,
// from 1 m he is again.  Asked once a frame after every camera (main.js); the view through his own eyes hides him itself.
export class NearHide {
  constructor() { this.on = false; }
  update(obj, head, camera, off = false) {
    if (off) { if (this.on) { this.on = false; obj.visible = true; } return false; }
    const d = head.distanceTo(camera.position), was = this.on; this.on = d < (was ? 1.0 : 0.85);
    if (this.on) obj.visible = false; else if (was) obj.visible = true;
    return this.on;
  }
}
