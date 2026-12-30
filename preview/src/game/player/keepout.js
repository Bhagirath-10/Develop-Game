// Nobody stands inside the hero's horse or chariot: the mission's people (a master walking with him, the watch
// closing in) and the walker's people are pushed out of the mount's body each frame, a capsule along its length
// (the horse 0.42 m to each side, the chariot and its team 0.92 m, and a person's 0.3 m).  Cheap: a few people within
// a few metres; the passengers of a mission's chariot and fallen bodies are left where they are.
import * as THREE from 'three';

const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Vector3();
// along the body (metres behind / ahead of its origin) and the radius a person keeps from that line
export const BODY = { horse: [-1.0, 1.25, 0.76], chariot: [-0.9, 3.5, 1.2] };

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

// every frame (mount.update, and again when the people have made their step, game.js: a man who fights from behind stood in
// the horse's rump for as long as a slow phone's picture lasted): the horse (waiting, coming or ridden) and the chariot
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

// In time, as in a street: whoever of the town stands or walks in the way of a horse or chariot that comes fast steps
// quickly to the side he is nearer to (never into a wall), from as far off as it covers in a second.  The mission's own
// people stand for the story and do not jump: before them the team is reined in (standsAhead).
export function clearWay(h, x, fwd, nose, half, dt) {
  if (!(x.speed > 2)) return 0;
  const reach = Math.min(10, x.speed * 1.0 + 1); let n = 0;
  _a.copy(nose).addScaledVector(fwd, reach * 0.5);
  for (const a of h.actorsNear(_a, reach * 0.5 + 1.5)) {
    if (a.down || a.gone || a.kind === 'mission') continue;
    a.pos(_p); const dx = _p.x - nose.x, dz = _p.z - nose.z; const along = dx * fwd.x + dz * fwd.z; if (along < 0 || along > reach) continue;
    const lat = dx * fwd.z - dz * fwd.x, room = half + 0.3 + 0.35; if (Math.abs(lat) >= room) continue;
    const side = lat >= 0 ? 1 : -1;
    for (const s of [side, -side]) {
      _f.set(fwd.z * s, 0, -fwd.x * s); if (h.wallAhead && h.wallAhead(_p, _f, 0.7)) { if (s === side && Math.abs(lat) >= half + 0.25) break; continue; }          // (with his back to the wall and out of its way already, he stays: a guard of a town's gate stepped across, right before the team)
      // (the nearer the team, the quicker: a step at first, a leap at the last moment)
      _q.copy(_p).addScaledVector(_f, Math.min(room - lat * s, (along < 3 ? 4.5 : 2.6) * dt)); const gy = h.world && h.world.heightAt(_q, false); if (gy !== null && gy !== undefined && Math.abs(gy - _p.y) < 0.6) _q.y = gy;
      a.setPos(_q); n++; break;
    }
  }
  return n;
}
// one of the mission's own people standing within `dist` before the nose of a team that comes fast (not a foe, not one
// who rides or walks with him): the name of what holds it, else null
export function standsAhead(h, x, fwd, nose, half, dist = 1.5) {
  if (!(x.speed > 1.5)) return null;
  const g = h.game;
  for (const a of h.actorsNear(nose, dist + 0.6)) {
    if (a.down || a.gone || a.kind !== 'mission') continue; const r = a.ref || {};
    if (r.task === 'fight_player' || r.task === 'flee' || r.escort || r.task === 'follow_player' || (g && g.sys && g.sys.passengerOf && g.sys.passengerOf(r))) continue;
    a.pos(_p); const dx = _p.x - nose.x, dz = _p.z - nose.z; const along = dx * fwd.x + dz * fwd.z; if (along < -0.2 || along > dist) continue;
    if (Math.abs(dx * fwd.z - dz * fwd.x) < half + 0.3) return 'person';
  }
  return null;
}
