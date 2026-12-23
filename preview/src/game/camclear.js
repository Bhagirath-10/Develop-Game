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
// His back in a corner, no room to any side: it goes up instead, close over his shoulder, and looks down past him.
// room(back): how far the camera can go that way; back is changed; returns the room it has.
const NEAR_M = 1.5, ENOUGH_M = 1.9, LOW_M = 1.2, UP = new THREE.Vector3(0, 1, 0), ROUND = [0, 0.4, 0.85, 1.4], STEEP = [0.75, 1.0, 1.25];
const steep = (b, e) => { const l = Math.hypot(b.x, b.z) || 1e-6, c = Math.cos(e) / l; return b.set(b.x * c, Math.sin(e), b.z * c); };
export class WallSwing {
  constructor() { this.a = 0; this.e = 0; }
  update(room, back, dist, dt) {
    const straight = room(back), near = Math.min(NEAR_M, dist), low = Math.asin(THREE.MathUtils.clamp(back.y, -1, 1)); let to = 0, up = 0;
    if (straight < Math.min(NEAR_M, dist)) {
      let best = straight; const enough = Math.min(ENOUGH_M, dist), first = this.a < 0 ? -1 : 1;
      scan: for (const k of [0.2, 0.4, 0.6, 0.85, 1.1, 1.4]) for (const s of [first, -first]) {
        const r = room(_d.copy(back).applyAxisAngle(UP, k * s)); if (r > best + 0.2) { best = r; to = k * s; if (r >= enough) break scan; }
      }
      if (best < near) high: for (const e of STEEP) if (e > low + 0.1) for (const k of ROUND) for (const s of k ? [first, -first] : [1]) {
        const r = room(steep(_d.copy(back).applyAxisAngle(UP, k * s), e)); if (r > best + 0.2) { best = r; to = k * s; up = e - low; if (r >= near) break high; }
      }
      // (a corner under a low roof: from a little before his side)
      if (best < LOW_M) for (const k of [1.7, 2.0]) for (const s of [first, -first]) for (const e of [low, STEEP[0]]) { const r = room(steep(_d.copy(back).applyAxisAngle(UP, k * s), Math.max(e, low))); if (r > best + 0.2) { best = r; to = k * s; up = Math.max(0, e - low); } }
    }
    const f = Math.min(1, dt * 7); this.a += (to - this.a) * f; this.e += (up - this.e) * f; if (!to && Math.abs(this.a) < 0.01) this.a = 0; if (!up && this.e < 0.01) this.e = 0;
    if (!this.a && !this.e) return straight;
    if (this.a) back.applyAxisAngle(UP, this.a); if (this.e) steep(back, Math.min(1.35, low + this.e)); return room(back);
  }
}

// The tiles' walls with both faces to ask: a ray that slips in under a wall's foot (the palace's wall stands over the
// edge of its platform) met only the back of the outer face, and the camera stood outside, the wall before him
const BOTH = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), twins = new WeakMap();
export function twoFaced(list) { return list.map((c) => { let m = twins.get(c); if (!m || m.geometry !== c.geometry) { m = new THREE.Mesh(c.geometry, BOTH); m.matrixAutoUpdate = false; twins.set(c, m); } m.matrixWorld = c.matrixWorld; return m; }); }

// The last look before the picture: from `from` (his head) to the camera nothing solid may stand.  What stands there
// pulls the camera in before it.  cast(from, dir, far): the distance of the first thing, or null; true: it was moved
export function keepSide(cast, from, cam) {
  _d.copy(cam).sub(from); const len = _d.length(); if (len < 0.05) return false; _d.divideScalar(len);
  const hit = cast(from, _d, len + 0.1); if (hit === null || hit > len + 0.1) return false; cam.copy(from).addScaledVector(_d, Math.max(0.12, hit - 0.15)); return true;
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
