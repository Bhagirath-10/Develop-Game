// Nobody stands in a camp fire.  People walk to a place of the mission, and the next stage lays its fire on that very point (the night at the
// banyan, ch11: Bhima and Sahadeva stood in the flames all through the scene).  Whoever is on his way into a fire, or stands idle in one as it is
// laid, goes to a free spot of the ring round it, the nearest to him; the player sees him walk there, unseen he stands there at once.  Who sits or
// lies there, rides, is carried, guards or follows is left as he is, and so are beasts, an altar, a pyre, a burning house.
import * as THREE from 'three';
import { inPicture } from './comings.js';
import { rings, nearest } from './second_ring.js';
const FIRE = /^camp_?fire(?!.*(_x\d|column|three))/, IN = 1.6, APART = 1.2, LEFT = /lying|dead|asleep|wounded|crowd|group|horse|mare|_x\d/;
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const free = (n) => !(n.gone || n.down || n.dead || n.borne || n.laid || n.rideOn || n.mountObj || n.animalObj || n.escort || n.lead || n.folk || n.racePace != null || LEFT.test(n.model || ''));

// the fire that burns at p, or null
export function fireAt(g, p) { for (const f of g.fires || []) { if (!g.props.has(f.id)) g.fires.delete(f); else if (d2(f.pos, p) < IN) return f; } return null; }
// a free spot of the ring round the fire, the nearest to n; null: there is no room
export function spotRound(g, fire, n) {
  const from = g.onGround(fire.pos.clone()), ways = g.sys && g.sys.ways;
  for (const ring of rings()) {
    const L = ring.map(([r, a]) => { const v = from.clone(); v.x += Math.sin(a) * r; v.z += Math.cos(a) * r; return v; }).sort((a, b) => d2(a, n.pos) - d2(b, n.pos));
    for (const want of L) {
      if (nearest(g, want, true, n) < APART) continue; const q = g.onGround(g.spot(want.clone(), 1, 0.4));
      if (d2(q, want) > 1 || d2(q, from) < IN || Math.abs(q.y - from.y) > 0.6 || nearest(g, q, true, n) < APART || (ways && !ways.clear(from, q, 0.25))) continue; return q;
    }
  }
  return null;
}
// he stands by his fire: it, else null (game.js: where he looks when nothing else draws his eye)
export function byFire(g, n) { const f = n.byFire; if (!f) return null; if (!g.props.has(f.id) || d2(f.pos, n.pos) > 5) { n.byFire = null; return null; } return f.pos; }
function sendTo(g, n, q) { const k = g.f0ToKm(q); n.taskArgs = { ...(n.task === 'walk_to' && n.taskArgs), x_km: k.x, y_km: k.y, near: 0.3 }; n.task = 'walk_to'; n.way = null; n.path = null; }
// a mission lays a prop (game.js spawnProp)
export function laid(g, p) {
  if (!p.localId || !FIRE.test(p.model || '')) return; (g.fires || (g.fires = new Set())).add(p);
  for (const n of g.npcs.values()) {
    if (!n.localId || !free(n) || (n.task && n.task !== 'idle') || d2(n.pos, p.pos) >= IN) continue; const q = spotRound(g, p, n); if (!q) continue; n.byFire = p;
    if (n.obj && inPicture(g.c.camera, g.sceneOf(n.pos), 1, 80)) sendTo(g, n, q); else { g.sys.moveThing(n, q); n.yaw = Math.atan2(p.pos.x - q.x, p.pos.z - q.z); n.obj.rotation.y = n.yaw; }
  }
}
// n is on his way to goal (systems.js task): goal, or his spot beside the fire that burns there
export function besideFire(g, n, goal) {
  if (!g.fires || !g.fires.size || !n.localId || !free(n)) return goal; const f = fireAt(g, goal); if (!f) return goal;
  if (n.noRoomAt === f.id) return goal; const q = spotRound(g, f, n); if (!q) { n.noRoomAt = f.id; return goal; } n.byFire = f; sendTo(g, n, q); return q;
}
