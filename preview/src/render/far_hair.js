// Hair that is made of strands (a woman's hair, a hermit's knot, a long beard, a braid) on the simple body, which has no strands: the cap on his head is
// drawn out to where the strands lie, and what hangs below the head is one sheet round the neck where strands are.
import * as THREE from 'three';

const TAU = Math.PI * 2, A = 20, B = 12, _v = new THREE.Vector3();
// -> put(corner): moves a corner of the hair's cap out to the strands over it.  face: face_picture.js; strands: the meshes; under: how far it stays below them (a veil lies close over them)
export function hairOver(face, strands, M, under) {
  if (!strands.length) return null; const cy = face.eye + 0.1 * face.big, R = Array.from({ length: A * B }, () => []), inv = M.clone().invert(), n = new THREE.Vector3();
  const cell = (x, y, z) => { const r = Math.hypot(x, y, z) || 1; return [r, ((Math.atan2(x, z) / TAU + 1) % 1) * A, (Math.asin(y / r) / Math.PI + 0.5) * B]; };
  for (const o of strands) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) { _v.fromBufferAttribute(p, i).applyMatrix4(M); if (_v.y < face.eye - 0.5 * face.big) continue; const [r, a, b] = cell(_v.x - face.cx, _v.y - cy, _v.z - face.cz); if (r < 2.6 * face.big) R[Math.min(B - 1, Math.floor(b)) * A + (Math.floor(a) % A)].push(r); } }
  const S = R.map((l) => (l.length < 6 ? 0 : l.sort((a, b) => a - b)[Math.floor(l.length * 0.82)] - under));
  return (q) => {
    q.applyMatrix4(M); const x = q.x - face.cx, y = q.y - cy, z = q.z - face.cz, [r, a, b] = cell(x, y, z), fa = a - 0.5, fb = b - 0.5, a0 = Math.floor(fa), b0 = Math.floor(fb); let s = 0, w = 0;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = S[Math.min(B - 1, Math.max(0, b0 + j)) * A + ((a0 + i + A) % A)], k = (i ? fa - a0 : 1 - fa + a0) * (j ? fb - b0 : 1 - fb + b0); if (!v) { s += r * k; w += k; continue; } s += Math.max(r, v) * k; w += k; }
    const to = Math.min(s / w, r * 1.9), k = to / r; n.set(face.cx + x * k, cy + y * k, face.cz + z * k); q.copy(n).applyMatrix4(inv);
  };
}
// the sheet: { P, N, SI, SW, I, shade } or null
export function hanging(face, o, rough) {
  if (/braid|plait/i.test(o.name)) return rope(face, o, rough);
  const g = o.geometry, p = g.attributes.position, M = o.bindMatrix, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, top = face.eye - 0.8 * face.big, pts = []; let low = 1e9;
  for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).applyMatrix4(M); if (_v.y > top) continue; const x = _v.x - face.cx, z = _v.z - face.cz; pts.push([Math.atan2(x, z), _v.y, Math.hypot(x, z), i]); if (_v.y < low) low = _v.y; }
  if (pts.length < 60 || top - low < 0.05) return null;
  const nu = rough ? 16 : 24, nv = Math.max(2, Math.min(rough ? 6 : 10, Math.round((top - low) / 0.045))), G = Array.from({ length: nu * nv }, () => []);
  for (const q of pts) G[Math.min(nv - 1, Math.floor(((top - q[1]) / (top - low)) * nv)) * nu + (Math.floor((q[0] / TAU + 0.5) * nu) % nu)].push(q);
  const row = Array.from({ length: nv }, (_, j) => { let m = 0; for (let i = 0; i < nu; i++) m = Math.max(m, G[j * nu + i].length); return m; }), C = G.map((l, k) => { if (l.length < Math.max(5, row[Math.floor(k / nu)] * 0.3)) return null; const r = l.map((q) => q[2]).sort((a, b) => a - b); const part = (e, k) => { const s = l.map((q) => q[e]).sort((a, b) => a - b); return s[Math.floor((s.length - 1) * k)]; }; return { r: r[Math.floor(r.length * 0.75)], in: r[Math.floor(r.length * 0.3)] - 0.004, a0: part(0, 0.16), a1: part(0, 0.84), y0: part(1, 0.1), y1: part(1, 0.98), l }; });
  const P = [], N = [], SI = [], SW = [], I = [], shade = [], at = new Map(), inv = M.clone().invert(), nm = new THREE.Matrix3().getNormalMatrix(inv);
  const has = (i, j) => (j < 0 || j >= nv ? null : C[j * nu + ((i + nu) % nu)]);
  const corner = (i, j) => {          // the corner before column i, above row j
    const k = ((i + nu) % nu) + j * nu; let c = at.get(k); if (c !== undefined) return c; const l = [has(i - 1, j - 1), has(i, j - 1), has(i - 1, j), has(i, j)], on = l.filter(Boolean); let r = 0; for (const x of on) r += (j ? x.r : x.in) / on.length;          // (it comes out from under the chin)
    let a = (i / nu - 0.5) * TAU, y = top - (j / nv) * (top - low); const left = l[0] || l[2], right = l[1] || l[3];
    if (!left && right) a = Math.max(a, Math.min(...[l[1], l[3]].filter(Boolean).map((x) => x.a0))); if (left && !right) a = Math.min(a, Math.max(...[l[0], l[2]].filter(Boolean).map((x) => x.a1)));
    if (!l[2] && !l[3]) y = Math.max(y, Math.min(...on.map((x) => x.y0))); if (!l[0] && !l[1]) y = Math.min(y, Math.max(...on.map((x) => x.y1)));
    let best = null, d = 1e9; for (const x of on) for (const q of x.l) { const e = (q[0] - a) ** 2 * 0.02 + (q[1] - y) ** 2 + (q[2] - r) ** 2 * 0.3; if (e < d) { d = e; best = q; } }
    c = P.length / 3; at.set(k, c); _v.set(face.cx + Math.sin(a) * r, y, face.cz + Math.cos(a) * r).applyMatrix4(inv); P.push(_v.x, _v.y, _v.z); _v.set(Math.sin(a), 0.25, Math.cos(a)).applyMatrix3(nm).normalize(); N.push(_v.x, _v.y, _v.z); for (let e = 0; e < 4; e++) { SI.push(si.getComponent(best[3], e)); SW.push(sw.getComponent(best[3], e)); } shade.push(i % 2 ? 0.7 : 0.95); return c;
  };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (C[j * nu + i]) { const a = corner(i, j), b = corner(i + 1, j), c = corner(i, j + 1), d = corner(i + 1, j + 1); I.push(a, c, b, b, c, d); }
  return I.length ? { P, N, SI, SW, I, shade } : null;
}
// a braid: a rope through the middles of its strands, from where it leaves the head to its end
function rope(face, o, rough) {
  const g = o.geometry, p = g.attributes.position, M = o.bindMatrix, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, X = [], top = face.eye - 0.1 * face.big, start = face.eye - 1.1 * face.big; let low = 1e9;
  for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).applyMatrix4(M); if (_v.y > top) continue; X.push([_v.x, _v.y, _v.z, i]); low = Math.min(low, _v.y); } if (X.length < 60 || start - low < 0.08) return null;
  const nv = rough ? 9 : 12, wide = rough ? 0.065 : 0.045, step = (start - low) / nv, mid = (y0, y1, by) => { let l = X.filter((q) => q[1] <= y0 && q[1] >= y1 && (!by || Math.hypot(q[0] - by.x, q[2] - by.z) < wide)); if (l.length < 8) return null; const m = (e) => { const s = l.map((q) => q[e]).sort((a, b) => a - b); return s[s.length >> 1]; }, x = m(0), z = m(2), r = l.map((q) => Math.hypot(q[0] - x, q[2] - z)).sort((a, b) => a - b)[Math.floor(l.length * 0.7)]; let best = l[0], d = 9; for (const q of l) { const e = Math.hypot(q[0] - x, q[2] - z); if (e < d) { d = e; best = q; } } return { x, y: (y0 + y1) / 2, z, r: Math.min(0.026, Math.max(0.01, r)), i: best[3] }; };
  const K = []; for (let j = 0; j < nv; j++) { const k = mid(start - j * step, start - (j + 1) * step, K[K.length - 1]) || (K.length ? null : mid(start - j * step, start - (j + 1) * step)); if (k) K.push(k); } if (K.length < 3) return null; for (let y = start; y < top; y += step) { const k = mid(y + step, y, K[0]); if (!k) break; K.unshift(k); }
  const n = rough ? 4 : 5, P = [], N = [], SI = [], SW = [], I = [], shade = [], inv = M.clone().invert(), nm = new THREE.Matrix3().getNormalMatrix(inv); const end = K[K.length - 1]; K.push({ ...end, y: low, r: 0.004 });
  K.forEach((k, j) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; _v.set(k.x + Math.sin(a) * k.r, k.y, k.z + Math.cos(a) * k.r).applyMatrix4(inv); P.push(_v.x, _v.y, _v.z); _v.set(Math.sin(a), 0, Math.cos(a)).applyMatrix3(nm).normalize(); N.push(_v.x, _v.y, _v.z); for (let e = 0; e < 4; e++) { SI.push(si.getComponent(k.i, e)); SW.push(sw.getComponent(k.i, e)); } shade.push((i + j) % 2 ? 0.7 : 1.3); if (j) { const b = j * n + i, c = j * n + ((i + 1) % n); I.push(b - n, b, c - n, c - n, b, c); } } });
  return { P, N, SI, SW, I, shade };
}
