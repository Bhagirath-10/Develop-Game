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

// A wall close behind the camera's way (he is pressed against a wall at his side, or stands with his back to one): the
// camera was pushed up to his head and he was not drawn, an empty lane was the picture.  Under NEAR_M of room it comes
// round to the side where there is room, at most 80 degrees, no further than it must, and back when the way is open.
// room(back): how far the camera can go that way; back (level turn) is changed; returns the room it has.
const NEAR_M = 1.5, ENOUGH_M = 1.9, UP = new THREE.Vector3(0, 1, 0);
export class WallSwing {
  constructor() { this.a = 0; }
  update(room, back, dist, dt) {
    const straight = room(back); let to = 0;
    if (straight < Math.min(NEAR_M, dist)) {
      let best = straight; const enough = Math.min(ENOUGH_M, dist), first = this.a < 0 ? -1 : 1;
      scan: for (const k of [0.2, 0.4, 0.6, 0.85, 1.1, 1.4]) for (const s of [first, -first]) {
        const r = room(_d.copy(back).applyAxisAngle(UP, k * s)); if (r > best + 0.2) { best = r; to = k * s; if (r >= enough) break scan; }
      }
    }
    this.a += (to - this.a) * Math.min(1, dt * 7); if (!to && Math.abs(this.a) < 0.01) this.a = 0;
    if (!this.a) return straight;
    back.applyAxisAngle(UP, this.a); return room(back);
  }
}

// Close under an eave the dark underside of the roof was the upper third of the picture (beside the arena's houses it
// looked like a hole in the sky): the camera sinks until there is ROOF_M of air over it, at most to his chest's height.
// up(): how far it is up to a roof, or Infinity; low: the lowest it may go (m under where it is); returns the metres down.
const ROOF_M = 0.95;
export class EaveDrop {
  constructor() { this.y = 0; }
  update(up, low, dt) {
    const to = Math.max(0, Math.min(ROOF_M - up, low)); this.y += (to - this.y) * Math.min(1, dt * 6);
    if (this.y < 0.005 && !to) this.y = 0; return this.y;
  }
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
