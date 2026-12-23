// The way of a horse or a chariot (mount.js drive, come): what a good horse does by itself and a driver expects.
//  - a turn never puts the nose, or the team before a chariot, into a wall: the turn waits and the animal steps back
//    (a chariot that was turned against a house stood with its horses' heads in the wall and drove out behind the house)
//  - along a wall it runs on beside it, the wheels keep off it; round a tree trunk, a well or a cart it swerves a little
//  - he gets off where a man can stand: not behind the wall he rides along, not under the bridge he is on
//  - a called horse comes out of what he does not see, never through a house
// Rays only against the walls within a body's length (main.js wallAhead); trunks and props are looked up in a grid.
import * as THREE from 'three';
import { solidAt } from './mountcollide.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _p = V(), _d = V(), _s = V();
const dirOf = (yaw, o = _d) => o.set(Math.sin(yaw), 0, Math.cos(yaw));
export const HALF = { horse: 0.42, chariot: 0.95 }, TAIL = { horse: 1.0, chariot: 1.15 };
const BACK_MPS = 0.8;                    // stepping back

// is there a wall within `len` of the body turned to `yaw`? (its middle line; for a chariot the lines of its two horses too)
function wallIn(h, x, yaw, len, isHorse) {
  const f = dirOf(yaw); if (h.wallAhead(x.pos, f, len - 0.3)) return true; if (isHorse) return false;
  for (const s of [-0.75, 0.75]) if (h.wallAhead(_p.copy(x.pos).addScaledVector(_s.set(f.z, 0, -f.x), s), f, len - 0.3)) return true;
  return false;
}
// may it turn that far?  (one that touches the wall already may turn, and steps back)
export function turnWay(h, x, turn, len, isHorse) {
  if (Math.abs(turn) < 1e-5) return 'free';
  if (!wallIn(h, x, x.yaw + turn, len, isHorse)) return 'free';
  if (!wallIn(h, x, x.yaw, len, isHorse)) return 'wall';
  // (never deeper in; held in it before and behind he may turn as he can)
  return wallIn(h, x, x.yaw + turn, len - 0.12, isHorse) && !h.wallAhead(x.pos, dirOf(x.yaw + Math.PI, V()), (isHorse ? TAIL.horse : TAIL.chariot) - 0.1) ? 'wall' : 'touching';
}
// one step back, if nothing is behind it
export function stepBack(h, x, dt, isHorse) {
  const f = dirOf(x.yaw, V()), b = f.clone().negate(), tail = isHorse ? TAIL.horse : TAIL.chariot, m = BACK_MPS * dt, end = x.pos.clone().addScaledVector(b, tail + m);
  if (h.wallAhead(x.pos, b, tail + m - 0.1) || h.bumpInto(end) || h.moves.waterDepth(end) > 0.9) return false;
  if (solidAt(h.world, end, 0.3) && !solidAt(h.world, x.pos.clone().addScaledVector(b, tail), 0.3)) return false;
  const y = h.floorAt(end, x.pos.y + 0.5); if (y === null || Math.abs(y - x.pos.y) > 0.8) return false;
  x.pos.addScaledVector(b, m); return true;
}
// a wall beside it: the body is eased off it (not into the wall on the other side)
export function offWalls(h, x, dt, isHorse, len) {
  const f = dirOf(x.yaw, V()), W = isHorse ? HALF.horse : HALF.chariot, side = (s) => _s.set(f.z * s, 0, -f.x * s); let push = 0;
  for (const along of isHorse ? [0] : [0, 2.2]) for (const s of [1, -1]) { _p.copy(x.pos).addScaledVector(f, along); if (h.wallAhead(_p, side(s), W - 0.3)) push -= s; }
  if (!push) return 0; const s = Math.sign(push), m = Math.min(1.1 * dt, 0.1);
  if (h.wallAhead(x.pos, side(s), W - 0.3 + m)) return 0;
  const was = wallIn(h, x, x.yaw, len, isHorse); x.pos.addScaledVector(side(s), m);
  if (!was && wallIn(h, x, x.yaw, len, isHorse)) { x.pos.addScaledVector(side(s), -m); return 0; }        // (standing aslant: not with the nose into the other wall)
  return s;
}
// a wall ahead (its normal n) met at a slant: the way along it, or null (straight at it, or a corner)
export function alongWall(h, x, fwd, n, len) {
  const k = fwd.x * n.x + fwd.z * n.z, l = Math.hypot(n.x, n.z); if (l < 0.5 || Math.abs(k / l) > 0.72) return null;
  const t = V(fwd.x - (n.x * k) / (l * l), 0, fwd.z - (n.z * k) / (l * l)); if (t.lengthSq() < 1e-4) return null; t.normalize();
  if (h.wallAhead(x.pos, t, len) || h.bumpInto(x.pos.clone().addScaledVector(t, len + 0.4))) return null;
  return t;
}
// a trunk, a well, a cart in its way: how far to turn in this frame to pass beside it (0: the way is free)
export function swerve(h, x, dt, isHorse, len, v) {
  if (v < 1) return 0; const w = h.world, pad = isHorse ? 0.62 : 1.15, far = len + Math.max(1.4, v * 0.85);
  const hit = (yaw) => { dirOf(yaw); for (let d = len; d <= far; d += 0.7) if (solidAt(w, _p.copy(x.pos).addScaledVector(_d, d), pad)) return true; return false; };
  if (!hit(x.yaw)) { x.swerve = 0; return 0; }
  const first = x.swerve || 1;
  for (const a of [0.12, 0.25, 0.4, 0.6, 0.85]) for (const s of [first, -first]) {
    if (hit(x.yaw + s * a) || h.wallAhead(x.pos, dirOf(x.yaw + s * a), len + 0.8)) continue;
    x.swerve = s; return s * Math.min(a, (0.9 + v * 0.11) * dt);
  }
  return 0;
}
// where he puts his feet getting off: beside it (his left first), behind it, before it; on the floor it stands on
export function offSpot(h, x, spots) {
  const f = dirOf(x.yaw, V()), l = V(f.z, 0, -f.x);
  for (const [side, along] of spots) {
    const to = l.clone().multiplyScalar(side).addScaledVector(f, along), d = to.length(), p = x.pos.clone().add(to); to.normalize();
    if (h.wallAhead(x.pos, to, d) || h.bumpInto(p) || solidAt(h.world, p, 0.3)) continue;
    const y = h.floorAt(p, x.pos.y + 0.5); if (y === null || Math.abs(y - x.pos.y) > 0.7) continue;
    p.y = y; return p;
  }
  return null;
}
export const OFF_HORSE = [[1.1, 0], [-1.1, 0], [1.1, -0.7], [-1.1, -0.7], [0, -1.7], [1, 0.8], [-1, 0.8], [0, 1.9]], OFF_CAR = [[0, -1.2], [1.5, 0], [-1.5, 0], [1.4, -1], [-1.4, -1], [0, -1.9]];
// where a called animal comes from when a house is in its way: behind the camera, in sight of him (no wall between)
export function unseenSpot(h, room) {
  const s = h.state, b = Math.atan2(-Math.sin(s.camYaw), -Math.cos(s.camYaw));
  for (const d of [13, 9, 6.5]) for (const k of [0, 0.5, -0.5, 1, -1]) {
    const to = dirOf(b + k, V()); if (h.wallAhead(s.pos, to, d + 1)) continue;
    const p = s.pos.clone().addScaledVector(to, d), y = h.world.heightAt(p, false); if (y === null || Math.abs(y - s.pos.y) > 2.5) continue; p.y = y;
    if (h.bumpInto(p) || solidAt(h.world, p, room) || h.moves.waterDepth(p) > 0.9) continue;
    return p;
  }
  return null;
}
