// the point `ahead` metres on along a line (frame 0) from its part nearest to him
export function wayPoint(me, pts, ahead) {
  let best = null; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], x = b.x - a.x, z = b.z - a.z, l2 = x * x + z * z, t = l2 ? Math.max(0, Math.min(1, ((me.x - a.x) * x + (me.z - a.z) * z) / l2)) : 0, d = Math.hypot(a.x + x * t - me.x, a.z + z * t - me.z); if (!best || d < best.d) best = { d, i, t }; }
  if (!best || best.d > 40) return null; let left = ahead, p = { x: pts[best.i].x + (pts[best.i + 1].x - pts[best.i].x) * best.t, z: pts[best.i].z + (pts[best.i + 1].z - pts[best.i].z) * best.t };
  for (let i = best.i + 1; i < pts.length; i++) { const q = pts[i], l = Math.hypot(q.x - p.x, q.z - p.z); if (l >= left) { const k = left / l; return { x: p.x + (q.x - p.x) * k, y: me.y, z: p.z + (q.z - p.z) * k }; } left -= l; p = q; } return { x: p.x, y: me.y, z: p.z };
}
// how far it still is along a line (km) from the part of it nearest to him: metres.  null when he is far off it, or it leads to another place
// (a race of 780 m round the block said "474 m", as the crow flies)
export function roadLeft(me, L, goal) {
  if (!L || L.length < 2) return null; const M = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000, z = L[L.length - 1]; if (goal && M(z, goal) > 30) return null;
  let best = null; for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], x = b.x - a.x, y = b.y - a.y, l2 = x * x + y * y, t = l2 ? Math.max(0, Math.min(1, ((me.x - a.x) * x + (me.y - a.y) * y) / l2)) : 0, d = M(me, { x: a.x + x * t, y: a.y + y * t }); if (!best || d < best.d) best = { d, i, t }; }
  if (best.d > 40) return null; let left = best.d + (goal ? M(z, goal) : 0); for (let i = best.i; i + 1 < L.length; i++) left += M(L[i], L[i + 1]) * (i === best.i ? 1 - best.t : 1); return left;
}
// does the line go round something that stands between him and the place (a wall: the door is on the other side)
export const roundAbout = (me, L, goal, crow) => (roadLeft(me, L, goal) ?? 0) > crow * 1.15 + 1.2;
// has he passed the bend a of the line (b the next one)?  Far off: come within 4 m of it.  Near the place, only when he stands on it or beyond it: the
// corner of Vidura's house fell off the line 4 m before it, and the rest ran through the wall
export const passed = (me, a, b, crow) => { const d = Math.hypot(a.x - me.x, a.y - me.y) * 1000; return d < 4 && (crow > 30 || d < 1.2 || (b.x - a.x) * (me.x - a.x) + (b.y - a.y) * (me.y - a.y) > 0); };
export const ON_THE_ROAD = /^(race|drive_chariot)$/;          // the goals whose metres are the road's
