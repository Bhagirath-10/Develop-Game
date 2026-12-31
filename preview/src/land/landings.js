// The two banks of a ferry (land.js, towns.js draws a boat at each, explore.js takes him over).  No three.js: test_roads_dry.mjs asks too.
import { segDist } from './spec.js';
// { river (its name), at: [{ x, y, nx, ny (towards the water) }] }: straight out from the river's middle to dry ground each way; and where the ferry's own
// road comes to the water further along the bank than 40 m, there (one rode down to the river and the boat lay 170 m away)
export function landingsOf(spec, fn, f) {
  let best = null; const leg = (x, y) => { let b = null; for (const r of spec.rivers) for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], c = r.pts[i + 1], [d, t] = segDist(x, y, a[0], a[1], c[0], c[1]); if (!b || d < b.d) b = { d, r, x: a[0] + (c[0] - a[0]) * t, y: a[1] + (c[1] - a[1]) * t, tx: c[0] - a[0], ty: c[1] - a[1] }; } return b; };
  best = leg(f.x, f.y); if (!best || best.d > 0.6) return null;
  const l = Math.hypot(best.tx, best.ty) || 1, nx = -best.ty / l, ny = best.tx / l, at = [];
  for (const sgn of [1, -1]) for (let k = 1; k < 180; k++) {
    const x = best.x + nx * sgn * k * 0.008, y = best.y + ny * sgn * k * 0.008;
    if (fn.height(x, y) > 1.6) { at.push({ x, y, nx: -nx * sgn, ny: -ny * sgn }); break; }
  }
  const road = f.road && spec.roads.find((r) => r.id === f.road);
  if (road && at.length === 2) {
    let bi = 0, bt = 0, bd = 9; for (let i = 0; i + 1 < road.pts.length; i++) { const [d, t] = segDist(f.x, f.y, ...road.pts[i].slice(0, 2), ...road.pts[i + 1].slice(0, 2)); if (d < bd) { bd = d; bi = i; bt = t; } }
    for (const dir of [1, -1]) {
      let i = bi, t = bt, left = 1.4, hit = null; while (left > 0 && i >= 0 && i + 1 < road.pts.length) { const a = road.pts[i], b = road.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9; t += dir * 0.006 / L; left -= 0.006; if (t > 1 || t < 0) { i += dir; t = dir > 0 ? 0 : 1; continue; } const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; if (fn.height(x, y) > 1.6) { hit = [x, y]; break; } }
      if (!hit || bd > 0.05) continue; const side = at.reduce((p, q) => (Math.hypot(p.x - hit[0], p.y - hit[1]) < Math.hypot(q.x - hit[0], q.y - hit[1]) ? p : q)); if (Math.hypot(side.x - hit[0], side.y - hit[1]) < 0.04) continue;
      const b = leg(...hit), m = Math.hypot(b.tx, b.ty) || 1, s = Math.sign((b.x - hit[0]) * -b.ty + (b.y - hit[1]) * b.tx) || 1; Object.assign(side, { x: hit[0], y: hit[1], nx: -b.ty / m * s, ny: b.tx / m * s });
    }
  }
  return { river: best.r.name, at };
}
