// The mission's own cameras kept out of walls and the ground (game.js cameraUpdate): the bow's aim camera 1.9 m behind
// the hero and a cutscene line's camera behind the listener's shoulder were put there unchecked, so with a wall or a
// bank at his back the picture was the inside of the wall.  The follow camera has its own rays (main.js updateCamera).
import * as THREE from 'three';
import { WATER_Y } from './water_level.js';          // the river's surface, or a flood's

const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
const _d = new THREE.Vector3();
const GAP = 0.25;                 // kept off a wall (m)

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
// It glides there (never faster than TURN) and stays on its side: the other one only when his own has no room left, and
// straight behind him again only with ENOUGH_M of room (and his side is kept in mind for 2 s).  The search (up to 40 looks) runs every EVERY seconds.
const TURN = 4.5, EVERY = 0.15;
// near: with less room than this it looks for a side; enough: a side with so much is taken; low: less is no room; over: looks from
// high above are tried too.  On a chariot 1.5 m off his head is still inside the car, and the wall he stands at was the whole picture
export const ON_FOOT = { near: NEAR_M, enough: ENOUGH_M, low: LOW_M, steep: STEEP, turn: TURN, ease: 7 }, ON_CAR = { near: 3, enough: 3.8, low: 2.4, steep: [0.6, 0.85, 1.1, 1.3], turn: 9, ease: 16 };
const BACK = { most: 1.8, gain: 5 };          // the way back behind him is free again: it sets off gently and comes round no faster (rad/s); it swept back in one go, through the house's corner
export class WallSwing {
  constructor() { this.L = ON_FOOT; this.a = 0; this.e = 0; this.to = 0; this.up = 0; this.wait = 0; this.on = 0; this.off = 9; this.v = 9; }
  // the least turn to side s that has room enough, else the one with the most: { r, a }
  side(look, s, best, enough) { let a = 0; for (const k of [0.2, 0.4, 0.6, 0.85, 1.1, 1.4]) { const r = look(k * s, 0); if (r > best + 0.2) { best = r; a = k * s; if (r >= enough) break; } } return { r: best, a }; }
  find(room, back, low, straight, dist) {
    const L = this.L, near = Math.min(L.near, dist), enough = Math.min(L.enough, dist), held = this.off < 2 ? this.on : 0, first = held || (this.a < 0 ? -1 : 1), look = (a, e) => { const b = _d.copy(back).applyAxisAngle(UP, a); return room(e ? steep(b, e) : b); };
    let q = this.side(look, first, straight, enough), up = 0;
    if (!held || q.r < L.low) { const o = this.side(look, -first, straight, enough); if (held ? o.r > q.r + 0.5 : o.a && (!q.a || (o.r >= enough || q.r < enough) && (Math.abs(o.a) < Math.abs(q.a) || o.r > q.r + 0.2))) q = o; }
    let { r: best, a: to } = q;
    const from = held ? [Math.sign(to) || first] : [first, -first];
    if (best < near) high: for (const e of L.steep) if (e > low + 0.1) for (const k of ROUND) for (const s of k ? from : [1]) { const r = look(k * s, e); if (r > best + 0.2) { best = r; to = k * s; up = e - low; if (r >= near) break high; } }
    // (a corner under a low roof: from a little before his side)
    if (best < L.low) for (const k of [1.7, 2.0]) for (const s of [first, -first]) for (const e of [low, L.steep[0]]) { const r = look(k * s, Math.max(e, low)); if (r > best + 0.2) { best = r; to = k * s; up = Math.max(0, e - low); } }
    this.to = to; this.up = up; if (to) this.on = Math.sign(to);
  }
  // how far round it will have come in t seconds, from now (the look ahead: main.js)
  soon(t) { const w = this.to - this.a; return Math.sign(w) * Math.min(Math.abs(w), (this.to ? this.v : Math.min(BACK.most, this.v + BACK.gain * t / 2)) * t); }
  update(room, back, dist, dt, limits = ON_FOOT) {
    this.L = limits;
    const straight = room(back), low = Math.asin(THREE.MathUtils.clamp(back.y, -1, 1)); this.wait -= dt; this.off = this.to ? 0 : this.off + dt;
    if (straight < Math.min(this.to || this.up ? limits.enough : limits.near, dist)) { if (this.wait <= 0) { this.wait = EVERY; this.find(room, back, low, straight, dist); } } else { this.to = this.up = this.wait = 0; }
    const f = Math.min(1, dt * limits.ease); this.v = this.to ? limits.turn : Math.min(limits.turn, BACK.most, (this.v < limits.turn ? this.v : 0) + BACK.gain * dt); const t = dt * this.v; this.a += THREE.MathUtils.clamp((this.to - this.a) * f, -t, t); this.e += (this.up - this.e) * f; if (!this.to && Math.abs(this.a) < 0.01) this.a = 0; if (!this.up && this.e < 0.01) this.e = 0;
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

// Along a wall the camera glided a hand's breadth beside it, and the edge of the picture cut into the stone: one saw the
// wall's inside.  It keeps SIDE_M to both sides (the picture's corner reaches 0.22 m); between two walls the middle.
const SIDE_M = 0.32;
export function sideRoom(cast, cam, back) {
  const l = Math.hypot(back.x, back.z); if (l < 0.05) return 0; const x = back.z / l, z = -back.x / l, a = cast(cam, _d.set(x, 0, z), SIDE_M) ?? SIDE_M, b = cast(cam, _d.set(-x, 0, -z), SIDE_M) ?? SIDE_M, m = (a - b) / (a < SIDE_M && b < SIDE_M ? 2 : 1);
  cam.x += x * m; cam.z += z * m; return m;
}

// The point beside his head the lens looks from keeps HEAD_M to what stands at his shoulders, before and behind him: a wall is
// met only where he walks to, so in a door he stands with his arm at the post
const HEAD_M = 0.36, _h = new THREE.Vector3();
export function headRoom(cast, head, back) {
  const l = Math.hypot(back.x, back.z); if (l < 0.05) return head; const x = back.x / l, z = back.z / l;
  for (const [a, b] of [[z, -x], [x, z]]) { const p = cast(head, _h.set(a, 0, b), HEAD_M) ?? HEAD_M, q = cast(head, _h.set(-a, 0, -b), HEAD_M) ?? HEAD_M, m = p < HEAD_M && q < HEAD_M ? (p - q) / 2 : p - q; head.x += a * m; head.z += b * m; }
  return head;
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

// The eaves of the land's houses reach 1 to 2 m out over their walls, as low as 2.2 m: on its usual way up behind him the lens hung in the thatch.
// It looks from lower, in under the eave, and glides there and back; and where it cannot get under one (he rides, his head is as high as the
// eave) it comes nearer, also in a glide.  eaves(p, dir, dist): land/towns.js.  back is changed; near(d): d, or less before such a roof
const LOWER = 7, RISE = 2.5, LEAST = 0.9;
export class UnderEaves {
  constructor() { this.a = 0; this.m = 0; this.on = false; }
  update(eaves, head, back, dist, dt) {
    const e0 = Math.asin(THREE.MathUtils.clamp(back.y, -1, 1)), E = eaves(head, back, dist + 0.3), to = E.rise < Infinity ? Math.max(0, e0 - Math.atan(E.rise)) : 0, less = E.hit < Infinity ? Math.max(0, dist - Math.max(LEAST, E.hit - 0.1)) : 0;
    this.a += (to - this.a) * Math.min(1, dt * (to > this.a ? LOWER : RISE)); this.m += (less - this.m) * Math.min(1, dt * (less > this.m ? LOWER : RISE)); if (!to && this.a < 0.003) this.a = 0; if (!less && this.m < 0.01) this.m = 0;
    if (this.a) steep(back, e0 - this.a); this.on = !!(to || this.a);
  }
  near(d, dist) { return this.m ? Math.min(d, Math.max(LEAST, dist - this.m)) : d; }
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

// a mission begins with a sweep of the camera down onto the hero, from 13 m behind him and 7.5 m above (feel.js): not when
// he stands in a room of ours or under another ceiling (the camera looked at the thatch and fell through it)
const CEILING_M = 7;
export function openSky(g) {
  const h = g.heroF0(); if (g.places && g.places.under(g.f0ToKm(h))) return false;
  const a = g.sceneOf(h); a.y += 1.6; const b = a.clone(); b.y += CEILING_M; return g.lineOfSight(a, b);
}
// where that sweep begins: turned a little to one side of the camera behind him, high above whatever stands there; and the
// side (1 or -1) on which nothing lies between him and the camera all the way down, or 0: then there is no sweep
export function sweepFrom(cam, head, yaw, side, world, out) {
  let x = cam.x - head.x, z = cam.z - head.z; const l = Math.hypot(x, z); if (l < 0.01) { x = -Math.sin(yaw); z = -Math.cos(yaw); } else { x /= l; z /= l; }
  const c = Math.cos(0.6 * side), s = Math.sin(0.6 * side); out.set(head.x + (x * c + z * s) * 13, head.y + 7.5, head.z + (z * c - x * s) * 13);
  const top = world ? world.heightAt(out, true) : null; if (top !== null && top !== undefined && out.y < top + 2.5) out.y = top + 2.5; return out;
}
// (free: may the camera stand there? feel.js asks the tents, carts and stalls too, which are no walls)
export function sweepSide(g, cam, yaw, free = (a, b) => g.lineOfSight(a, b)) {
  if (!openSky(g)) return 0; const head = g.sceneOf(g.heroF0()); head.y += 1.5; const p = head.clone(), q = head.clone();
  for (const side of [1, -1]) { sweepFrom(cam, head, yaw, side, g.world, p); if ([0, 0.2, 0.4, 0.6, 0.8].every((k) => free(head, q.copy(p).lerp(cam, k)))) return side; }
  return 0;
}
