// Who flees on wheels drives round the trunks as a car must (systems.js headStart: a chase by chariot or on horseback).  He
// drove straight at his goal, close by three banyans, and the player who came after him in his track stood before each of
// them.  His pace: a share of the player's own gallop, not a number of its own.  Check: test_drive_chase.mjs.
import { CHARIOT_SPEED } from './player/mount.js';

const ROOM = 3.4, TOP = CHARIOT_SPEED[4];          // (metres from a trunk's bark to the middle of his way: half a car and a bend of the one behind)
// t: seconds since he fled.  A gallop comes nearer at once, a canter only when his horses are tired
export const fleePace = (t) => TOP * (0.76 - 0.22 * Math.min(1, t / 20));
// the corners of a way from a to b ({x, z}) that keeps ROOM from every trunk [x, z, r]; b itself is the last
export function roundTrunks(a, b, trunks, room = ROOM) {
  const way = []; let p = { x: a.x, z: a.z };
  const first = (p, q) => {          // the first trunk too near to the line p -> q
    const L = Math.hypot(q.x - p.x, q.z - p.z); if (L < 1) return null; const ux = (q.x - p.x) / L, uz = (q.z - p.z) / L; let best = null;
    for (const [x, z, r] of trunks) { const t = (x - p.x) * ux + (z - p.z) * uz, s = (x - p.x) * uz - (z - p.z) * ux; if (t > 0.5 && t < L && Math.abs(s) < room + r - 0.05 && (!best || t < best.t)) best = { t, s, x, z, r, ux, uz }; }
    return best;
  };
  const near = (q) => trunks.reduce((m, [x, z, r]) => Math.min(m, Math.hypot(x - q.x, z - q.z) - r), 99);
  for (let k = 0; k < 40; k++) {
    const T = first(p, b); if (!T) break; const at = (side, m) => ({ x: T.x + T.uz * side * m, z: T.z - T.ux * side * m }), side = T.s > 0 ? -1 : 1; let q = null;
    for (const m of [room + T.r + 0.3, room + T.r + 3, room + T.r + 7]) { for (const s of [side, -side]) { const c = at(s, m); if (near(c) >= room && !first(p, c)) { q = c; break; } } if (q) break; }
    way.push(p = q || at(side, room + T.r + 0.3));
  }
  way.push({ x: b.x, z: b.z }); return way;
}
