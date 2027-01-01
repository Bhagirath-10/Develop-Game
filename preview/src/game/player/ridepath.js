// The way of a horse or a chariot (mount.js drive, come): what a good horse does by itself and a driver expects.
//  - it steps back out of a corner (a tap on Slower at a halt, the stick pulled back, a turn that has no room)
//  - along a wall it runs on beside it, the wheels keep off it; round a tree trunk, a well or a cart it swerves a little
//  - a called horse comes out of what he does not see, never through a house
// Rays only against the walls within a body's length (main.js wallAhead); trunks and props are looked up in a grid.
import * as THREE from 'three';
import { solidAt, solidsRound, turnBlocked } from './mountcollide.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _p = V(), _d = V(), _s = V();
const dirOf = (yaw, o = _d) => o.set(Math.sin(yaw), 0, Math.cos(yaw));
export const HALF = { horse: 0.42, chariot: 0.95 }, TAIL = { horse: 1.0, chariot: 1.15 };
const BACK_MPS = 0.8;                    // stepping back

// how many of the body's lines meet a wall within `len`, the body turned to `yaw`: its middle, and a chariot's two horses
function wallIn(h, x, yaw, len, isHorse) {
  const f = dirOf(yaw); let n = h.wallAhead(x.pos, f, len - 0.3) ? 1 : 0; if (isHorse) return n;
  for (const s of [-0.75, 0.75]) if (h.wallAhead(_p.copy(x.pos).addScaledVector(_s.set(f.z, 0, -f.x), s), f, len - 0.3)) n++;
  return n;
}
// would this turn put the nose, or a horse of the team, (deeper) into a wall?
export const noseIn = (h, x, turn, len, isHorse) => { const n = wallIn(h, x, x.yaw + turn, len - 0.12, isHorse); return n > 0 && n > wallIn(h, x, x.yaw, len - 0.12, isHorse); };
// room to turn right round where it stands: 1 to its left, -1 to its right, 0 neither; first: the side he pulls to
export function roundFree(h, x, isHorse, len, first = 1, into = () => false) {
  for (const s of first < 0 ? [-1, 1] : [1, -1]) { let ok = true; for (let k = 0.4; k < 2.9 && ok; k += 0.4) ok = !into(x.yaw + s * k) && !noseIn(h, x, s * k, len, isHorse) && !turnBlocked(h, x, x.yaw, x.yaw + s * k, isHorse, len); if (ok) return s; }
  return 0;
}
// does the step from a to b go (deeper) into a trunk, a well or a cart?  Out of its ring, or along it, it is free: a horse
// whose way led close by a cart stood in the ring for good
// the river before him is too deep to go on: 0.9 m for a horse and a chariot.  The bullock cart with its load keeps to the shallows, where the
// gold line leads it too (ways.js: to the knee), but comes out of deeper water as it likes (with the iron and Kshema on it it went 35 m out)
export const CART_DEEP = 0.55;
export function tooDeep(h, ahead, nose, isHorse) { const d = h.moves.waterDepth(ahead); return d > 0.9 || (!isHorse && !!(h.game && h.game.sys && h.game.sys.ox) && d > CART_DEEP && d > h.moves.waterDepth(nose) - 0.001); }
export function deeperIn(h, a, b, pad) {
  const kind = solidAt(h.world, b, pad); if (!kind) return false;
  if (!solidAt(h.world, a, pad)) return true;
  const c = solidsRound(h.world, b); if (!c) return true; const ax = c.lx + a.x - b.x, ay = c.ly - (a.z - b.z);
  for (const s of c.list) { const r = s.r + pad, d = (s.x - c.lx) ** 2 + (s.y - c.ly) ** 2; if (d < r * r && d < (s.x - ax) ** 2 + (s.y - ay) ** 2 - 1e-6) return true; }
  return false;
}
// one step back of m metres, if nothing is behind it
export function backFree(h, x, isHorse, m) {
  const f = dirOf(x.yaw, V()), b = f.clone().negate(), tail = isHorse ? TAIL.horse : TAIL.chariot, end = x.pos.clone().addScaledVector(b, tail + m);
  if (h.wallAhead(x.pos, b, tail + m - 0.1) || h.bumpInto(end) || h.moves.waterDepth(end) > 0.9) return false;
  if (solidAt(h.world, end, 0.3) && !solidAt(h.world, x.pos.clone().addScaledVector(b, tail), 0.3)) return false;
  const y = h.floorAt(end, x.pos.y + 0.5); return y !== null && Math.abs(y - x.pos.y) < 0.8;
}
export function stepBack(h, x, dt, isHorse) { const m = BACK_MPS * dt; if (!backFree(h, x, isHorse, m)) return false; x.pos.addScaledVector(dirOf(x.yaw), -m); return true; }
// Where a chariot has to stand so that neither its horses nor its wheels are among `people` (a scene of the story: he drove
// into the ring of those who talk, and a horse's neck hid the one who spoke): the nearest free place behind it, beside it or
// before it, as [metres, x, z]; free(x, z, metres) says whether it can stand there.  null: it is in nobody's way, or there is none
export const TALK = { front: 3.3, back: -0.8, off: 1.6, max: 12 };          // the length of car and team; metres to keep from its middle line; no further off
export function talkRoom(pos, yaw, people, free = () => true) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const near = (dx, dz) => people.some((p) => { const x = p.x - pos.x - dx, z = p.z - pos.z - dz, k = Math.max(TALK.back, Math.min(TALK.front, x * fx + z * fz)); return Math.hypot(x - fx * k, z - fz * k) < TALK.off; });
  if (!near(0, 0)) return null;
  for (let b = 0.5; b <= TALK.max; b += 0.5) for (const [x, z] of [[-fx, -fz], [fz, -fx], [-fz, fx], [fx, fz]]) if (!near(x * b, z * b) && free(x, z, b)) return [b, x, z];
  return null;
}
// a wall beside it: the body is eased off it (not into the wall on the other side)
export function offWalls(h, x, dt, isHorse, len) {
  const f = dirOf(x.yaw, V()), W = isHorse ? HALF.horse : HALF.chariot, side = (s) => _s.set(f.z * s, 0, -f.x * s); let push = 0;
  for (const along of isHorse ? [0] : [0, 2.2]) for (const s of [1, -1]) { _p.copy(x.pos).addScaledVector(f, along); if (h.wallAhead(_p, side(s), W - 0.3)) push -= s; }
  if (!push) return 0; const s = Math.sign(push), m = Math.min(1.1 * dt, 0.1);
  if (h.wallAhead(x.pos, side(s), W - 0.3 + m)) return 0;
  const near = wallIn(h, x, x.yaw, len - 0.12, isHorse); x.pos.addScaledVector(side(s), m);
  if (wallIn(h, x, x.yaw, len - 0.12, isHorse) > near) { x.pos.addScaledVector(side(s), -m); return 0; }        // (standing aslant: not with the nose into the other wall)
  return s;
}
// a wall ahead (its normal n) met at a slant: the way along it, or null (straight at it, or a corner)
export function alongWall(h, x, fwd, n, len) {
  const k = fwd.x * n.x + fwd.z * n.z, l = Math.hypot(n.x, n.z); if (l < 0.5 || Math.abs(k / l) > 0.72) return null;
  const t = V(fwd.x - (n.x * k) / (l * l), 0, fwd.z - (n.z * k) / (l * l)); if (t.lengthSq() < 1e-4) return null; t.normalize();
  if (h.wallAhead(x.pos, t, len) || h.bumpInto(x.pos.clone().addScaledVector(t, len + 0.4))) return null;
  return t;
}
// another horse, a cart, a chariot, an elephant or a cow at the scene point p (game/solid.js lists the bodies each frame):
// it was ridden through.  A dog or a goat gets out of the way; a rival's car in a race is pushed off, not stopped at
export function mountAt(h, x, p, pad, race = true) {
  const S = h.game && h.game.solid; if (!S || !S.on) return null;
  for (const b of S.bodies) {
    const sh = b.shape; if (!sh || b.ref === x || b.hiddenBody || b.ridden || sh.r < 0.28 || (!race && b.id.startsWith('car:'))) continue;
    const dx = p.x - b.pos.x, dz = p.z - b.pos.z; if (dx * dx + dz * dz > 36 || Math.abs(p.y - b.pos.y) > 2) continue;
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), t = Math.max(sh.back, Math.min(sh.front, dx * fx + dz * fz)), r = sh.r + pad;
    if ((dx - fx * t) ** 2 + (dz - fz * t) ** 2 < r * r) return b.kind;
  }
  return null;
}
// a trunk, a well, a cart in its way: how far to turn in this frame to pass beside it (0: the way is free)
export function swerve(h, x, dt, isHorse, len, v) {
  if (v < 0.5) return 0; const w = h.world, pad = isHorse ? 0.62 : 1.15, far = len + Math.max(1.4, v * 0.85);
  const hit = (yaw) => { dirOf(yaw); for (let d = len; d <= far; d += 0.7) if (solidAt(w, _p.copy(x.pos).addScaledVector(_d, d), pad) || mountAt(h, x, _p, pad - 0.2)) return true; return false; };
  if (!hit(x.yaw)) { x.swerve = 0; return 0; }
  const first = x.swerve || 1;
  for (const a of [0.12, 0.25, 0.4, 0.6, 0.85]) for (const s of [first, -first]) {
    if (hit(x.yaw + s * a) || h.wallAhead(x.pos, dirOf(x.yaw + s * a), len + 0.8)) continue;
    x.swerve = s; return s * Math.min(a, (0.9 + v * 0.11) * dt);
  }
  return 0;
}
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
