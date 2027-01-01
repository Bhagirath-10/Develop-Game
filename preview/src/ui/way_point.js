// the point `ahead` metres on along a line (frame 0) from its part nearest to him
export function wayPoint(me, pts, ahead) {
  let best = null; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], x = b.x - a.x, z = b.z - a.z, l2 = x * x + z * z, t = l2 ? Math.max(0, Math.min(1, ((me.x - a.x) * x + (me.z - a.z) * z) / l2)) : 0, d = Math.hypot(a.x + x * t - me.x, a.z + z * t - me.z); if (!best || d < best.d) best = { d, i, t }; }
  if (!best || best.d > 40) return null; let left = ahead, p = { x: pts[best.i].x + (pts[best.i + 1].x - pts[best.i].x) * best.t, z: pts[best.i].z + (pts[best.i + 1].z - pts[best.i].z) * best.t };
  for (let i = best.i + 1; i < pts.length; i++) { const q = pts[i], l = Math.hypot(q.x - p.x, q.z - p.z); if (l >= left) { const k = left / l; return { x: p.x + (q.x - p.x) * k, y: me.y, z: p.z + (q.z - p.z) * k }; } left -= l; p = q; } return { x: p.x, y: me.y, z: p.z };
}
