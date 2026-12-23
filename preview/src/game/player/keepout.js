// Nobody stands inside the hero's horse or chariot: the mission's people (a master walking with him, the watch
// closing in) and the walker's people are pushed out of the mount's body each frame, a capsule along its length
// (the horse 0.42 m to each side, the chariot and its team 0.92 m, and a person's 0.3 m).  Cheap: a few people within
// a few metres; the passengers of a mission's chariot and fallen bodies are left where they are.
import * as THREE from 'three';

const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Vector3();
// along the body (metres behind / ahead of its origin) and the radius a person keeps from that line
export const BODY = { horse: [-0.9, 1.25, 0.72], chariot: [-0.9, 3.5, 1.2] };

function pushOut(h, x, body, skip) {
  const [back, front, r] = body;
  _f.set(Math.sin(x.yaw), 0, Math.cos(x.yaw));
  let moved = 0;
  for (const a of h.actorsNear(x.pos, front + r + 0.5)) {
    if (a.down || a.gone || (skip && skip(a))) continue;
    a.pos(_p);
    // the nearest point of the body's line to him, on the ground plane
    const t = THREE.MathUtils.clamp((_p.x - x.pos.x) * _f.x + (_p.z - x.pos.z) * _f.z, back, front);
    _a.copy(x.pos).addScaledVector(_f, t);
    let dx = _p.x - _a.x, dz = _p.z - _a.z; const d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d < 1e-3) { dx = _f.z; dz = -_f.x; } else { dx /= d; dz /= d; }        // right on the line: out to the side
    _q.set(_a.x + dx * r, _p.y, _a.z + dz * r);
    if (h.wallAhead && h.wallAhead(_p, _q.clone().sub(_p).setY(0).normalize(), r - d + 0.1)) continue;   // not through a wall
    const gy = h.world && h.world.heightAt(_q, false); if (gy !== null && gy !== undefined && Math.abs(gy - _p.y) < 0.6) _q.y = gy;
    a.setPos(_q); moved++;
  }
  return moved;
}

// every frame (mount.update): the horse (waiting, coming or ridden) and the chariot
export function keepOut(h, m) {
  let n = 0;
  if (m.horse) n += pushOut(h, m.horse, BODY.horse);
  if (m.chariot) { const g = h.game; n += pushOut(h, m.chariot, BODY.chariot, g && g.sys && g.sys.passengerOf ? (a) => a.kind === 'mission' && g.sys.passengerOf(a.ref) : null); }
  return n;
}

// A man right in front of the horse's nose held it for good: the player pushed and nothing moved.  Whoever stands there
// steps to the side he is nearer to, or to the other one if a wall is there.  True: somebody is making way.
export function makeWay(h, x, fwd, ahead, dt) {
  let any = false;
  for (const a of h.actorsNear(ahead, 0.9)) {
    if (a.down || a.gone) continue;
    a.pos(_p); const dx = _p.x - x.pos.x, dz = _p.z - x.pos.z, side = dx * fwd.z - dz * fwd.x >= 0 ? 1 : -1;
    for (const s of [side, -side]) {
      _f.set(fwd.z * s, 0, -fwd.x * s); if (h.wallAhead && h.wallAhead(_p, _f, 0.6)) continue;
      _q.copy(_p).addScaledVector(_f, 1.3 * dt); const gy = h.world && h.world.heightAt(_q, false); if (gy !== null && gy !== undefined && Math.abs(gy - _p.y) < 0.6) _q.y = gy;
      a.setPos(_q); any = true; break;
    }
  }
  return any;
}
