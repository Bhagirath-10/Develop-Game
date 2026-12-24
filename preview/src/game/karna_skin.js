// The chest of Karna without his armour.  The skin under a tight garment is taken out when a body is made (wardrobe.py
// hide_under), so without the armour there was a hole.  The armour is a copy of that skin, pushed out by about a
// centimetre: it is pushed back by what it stands off at the edge of the hole, and gets the colours of the skin there.
import * as THREE from 'three';
import { breathe } from '../render/perf.js';

const V = () => new THREE.Vector3(), cell = (a, b, c) => ((a + 8192) * 16384 + b + 8192) * 16384 + c + 8192, at5 = (P, i) => cell(Math.round(P.getX(i) * 2500), Math.round(P.getY(i) * 2500), Math.round(P.getZ(i) * 2500));
// points in boxes of s metres: those within s of a place, and how far (squared)
function boxes(list, s) {
  const at = new Map(), f = (v) => Math.floor(v / s); for (const q of list) { const k = cell(f(q.p.x), f(q.p.y), f(q.p.z)), l = at.get(k); if (l) l.push(q); else at.set(k, [q]); }
  return (p, each) => { const a = f(p.x), b = f(p.y), c = f(p.z), m = s * s; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const l = at.get(cell(a + i, b + j, c + k)); if (l) for (const q of l) { const x = q.p.x - p.x, y = q.p.y - p.y, z = q.p.z - p.z, d = x * x + y * y + z * z; if (d <= m) each(q, d); } } };
}
const list = (near, p) => { const out = []; near(p, (q) => out.push(q)); return out; };
// the points of the body, those of one place as one (a seam of the picture is no edge), and which of them lie on an open edge
async function skinOf(body, rest) {
  const g = body.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index.array, one = new Map(), of = new Int32Array(P.count), pts = [];
  for (const i of new Set(I)) { await rest(); const p = V().fromBufferAttribute(P, i), k = at5(P, i); let q = one.get(k); if (q === undefined) { one.set(k, (q = pts.length)); pts.push({ p, n: V(), i, open: false, in: V() }); } pts[q].n.add(V().fromBufferAttribute(N, i)); of[i] = q; }
  const edges = new Map(); for (let t = 0; t < I.length; t += 3) { await rest(); for (let e = 0; e < 3; e++) { const a = of[I[t + e]], b = of[I[t + (e + 1) % 3]]; if (a === b) continue; const k = a < b ? a * 1e6 + b : b * 1e6 + a; edges.set(k, (edges.get(k) || 0) + 1); } }
  for (const [k, n] of edges) if (n === 1) { pts[Math.floor(k / 1e6)].open = pts[k % 1e6].open = true; }
  // (on which side of an edge the skin is)
  const m = V(); for (let t = 0; t < I.length; t += 3) { await rest(); const T = [0, 1, 2].map((e) => pts[of[I[t + e]]]); if (!T.some((q) => q.open)) continue; m.copy(T[0].p).add(T[1].p).add(T[2].p).divideScalar(3); for (const q of T) if (q.open) q.in.add(m).sub(q.p); }
  for (const q of pts) { q.n.normalize(); q.in.normalize(); } return pts;
}
// the colour of the skin at these points: its picture times the shade kept in the corners
function colours(body, pts) {
  const m = body.material, U = body.geometry.attributes.uv, C = body.geometry.attributes.color, img = m.map && m.map.image; let D = null, w = 0, h = 0;
  try { w = Math.min(1024, img.width); h = Math.min(1024, img.height); const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); D = x.getImageData(0, 0, w, h).data; } catch { D = null; }
  const c = new THREE.Color();
  for (const q of pts) {
    if (D && U) { const x = Math.min(w - 1, Math.max(0, Math.floor((U.getX(q.i) % 1) * w))), y = Math.min(h - 1, Math.max(0, Math.floor((U.getY(q.i) % 1) * h))), k = (y * w + x) * 4; c.setRGB(D[k] / 255, D[k + 1] / 255, D[k + 2] / 255, THREE.SRGBColorSpace); } else c.setRGB(0.12, 0.05, 0.025);
    q.c = [c.r, c.g, c.b].map((v, z) => v * (C ? C.getComponent(q.i, z) : 1));
  }
}
// weighted by nearness: f(point, sum) over all edge points
const mean = (p, list, get, out) => { let s = 0; out.fill(0); for (const q of list) { const w = 1 / (q.p.distanceToSquared(p) ** 2 + 1e-9), v = get(q); s += w; for (let z = 0; z < out.length; z++) out[z] += w * v[z]; } for (let z = 0; z < out.length; z++) out[z] /= s; return out; };
// the triangles of the skin in boxes of s metres: how far along a line (at most m metres) his own skin is met from outside
async function under(body, box, rest, s = 0.02) {
  const g = body.geometry, P = g.attributes.position, I = g.index.array, at = new Map(), A = V(), B = V(), C = V(), n = V();
  for (let t = 0; t < I.length; t += 3) {
    await rest(); A.fromBufferAttribute(P, I[t]); B.fromBufferAttribute(P, I[t + 1]); C.fromBufferAttribute(P, I[t + 2]); const lo = A.clone().min(B).min(C), hi = A.clone().max(B).max(C); if (lo.x > box.max.x || hi.x < box.min.x || lo.y > box.max.y || hi.y < box.min.y || lo.z > box.max.z || hi.z < box.min.z) continue;
    n.copy(B).sub(A).cross(C.clone().sub(A)).normalize(); const T = { a: A.clone(), u: B.clone().sub(A), v: C.clone().sub(A), n: n.clone(), seen: -1 };
    for (let x = Math.floor(lo.x / s); x <= Math.floor(hi.x / s); x++) for (let y = Math.floor(lo.y / s); y <= Math.floor(hi.y / s); y++) for (let z = Math.floor(lo.z / s); z <= Math.floor(hi.z / s); z++) { const k = cell(x, y, z); (at.get(k) || at.set(k, []).get(k)).push(T); }
  }
  let turn = 0; const q = V(), h = V(), w = V(), e = V();
  return (from, dir, m) => {                 // dir points out of the body; -> metres below `from` (less than 0: above it), or null
    let best = null; turn++;
    for (let k = -0.03; k <= m + s / 2; k += s / 2) { q.copy(from).addScaledVector(dir, -k); for (const T of at.get(cell(Math.floor(q.x / s), Math.floor(q.y / s), Math.floor(q.z / s))) || []) {
      if (T.seen === turn) continue; T.seen = turn; const f = T.n.dot(dir); if (f < 0.3) continue;
      const d = w.copy(from).sub(T.a).dot(T.n) / f; if (d < -0.025 || d > m || (best !== null && Math.abs(d) >= Math.abs(best))) continue;
      h.copy(from).addScaledVector(dir, -d).sub(T.a); const uu = T.u.dot(T.u), uv = T.u.dot(T.v), vv = T.v.dot(T.v), hu = h.dot(T.u), hv = h.dot(T.v), D = uu * vv - uv * uv, a = (hu * vv - hv * uv) / D, b = (hv * uu - hu * uv) / D; if (a >= -0.01 && b >= -0.01 && a + b <= 1.01) best = d; } }
    return best;
  };
}

// shell: the armour's mesh; body: the skin's; outside(mesh, index) -> index without the inner layer (people.js noLining);
// gain: what paint() gives a skin picture (people.js).  -> what was found, for the tests: step_mm (how far the new skin
// stands off his own at the edge: the middle one, one of twenty, the worst), bump_mm (the highest point on it)
export async function shellToSkin(shell, body, outside, gain = 1.8) {
  const g = shell.geometry, t0 = performance.now(); let since = t0, work = 0, turn = 0; const rest = async () => { if (++turn % 16 || performance.now() - since < 8) return; work += performance.now() - since; since = await breathe(since, 8); };          // (in pieces of 8 ms: the game goes on)
  let I = new Uint32Array(g.index.array); if (outside) I = new Uint32Array(outside(shell, I));
  const P = g.attributes.position, N = g.attributes.normal, one = new Map(), of = new Int32Array(P.count).fill(-1), pts = [];          // (the points of one place as one)
  for (const i of new Set(I)) { await rest(); const p = V().fromBufferAttribute(P, i), k = at5(P, i); let q = one.get(k); if (q === undefined) { one.set(k, (q = pts.length)); pts.push({ p, f: V(), n: V(), at: [] }); } of[i] = q; pts[q].at.push(i); }
  // (scraps of the lining that were taken for the outside: whatever does not hang together with the armour)
  const up = pts.map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let t = 0; t < I.length; t += 3) { const q = top(of[I[t]]); up[top(of[I[t + 1]])] = q; up[top(of[I[t + 2]])] = q; }
  const size = new Map(); pts.forEach((_, i) => size.set(top(i), (size.get(top(i)) || 0) + 1)); const small = pts.length / 20; I = I.filter((_, k) => size.get(top(of[I[k - (k % 3)]])) >= small); const big = pts.filter((_, i) => size.get(top(i)) >= small);
  // which way is out: the mean of the faces round about, so that the rim (it looks to the side) and small folds do not count
  const a = V(), b = V(); for (let t = 0; t < I.length; t += 3) { const T = [0, 1, 2].map((e) => pts[of[I[t + e]]]); a.copy(T[1].p).sub(T[0].p); b.copy(T[2].p).sub(T[0].p); a.cross(b); for (const q of T) q.f.add(a); }
  const round = async (l, r, start, each, end) => { const by = boxes(l, r), k = -4 / (r * r); for (const s of l) { start(s); by(s.p, (q, d) => each(s, q, Math.exp(d * k))); end(s); await rest(); } };
  await round(big, 0.03, (s) => s.n.set(0, 0, 0), (s, q, w) => { s.n.x += q.f.x * w; s.n.y += q.f.y * w; s.n.z += q.f.z * w; }, (s) => { if (s.n.lengthSq() < 1e-20) s.n.fromBufferAttribute(N, s.at[0]); s.n.normalize(); });
  // small bumps and folds are laid flat
  const flat = async (r) => { let h = 0, m = 0, most = 0; await round(big, r, () => { h = m = 0; }, (s, q, w) => { const n = s.n; if (q.n.dot(n) > 0.5) { h += w * ((q.p.x - s.p.x) * n.x + (q.p.y - s.p.y) * n.y + (q.p.z - s.p.z) * n.z); m += w; } }, (s) => { s.h = m ? h / m : 0; }); for (const s of big) { s.p.addScaledVector(s.n, s.h); if (!s.on) most = Math.max(most, Math.abs(s.h)); } return most; };
  await flat(0.02); await flat(0.015);
  // the edge of the hole: open points of the skin with the shell over them, and how far it stands off there
  const skin = await skinOf(body, rest), over = boxes(big, 0.035), edge = [];
  const off = (q, l_) => { let best = null, l = 0.012; for (const s of l_) { if (s.n.dot(q.n) < 0.5) continue; const v = a.copy(s.p).sub(q.p), h = v.dot(q.n), r = Math.sqrt(Math.max(0, v.lengthSq() - h * h)); if (h > -0.004 && r < l) { l = r; best = h; } } return best; };
  for (const q of skin) if (q.open) { q.raw = off(q, list(over, q.p)); if (q.raw !== null) edge.push(q); }
  if (edge.length < 12) return { edge: edge.length };
  const next = boxes(edge, 0.04); for (const q of edge) { const d = list(next, q.p).map((e) => e.raw).sort((x, y) => x - y); q.off = d[d.length >> 1]; }          // (one wild number does not count)
  for (const q of edge) if (Math.abs(q.raw - q.off) < 0.004) q.off = q.raw;
  colours(body, edge); const all = edge.reduce((s, q) => s.map((v, z) => v + q.c[z] / edge.length), [0, 0, 0]);
  // back onto the body.  Where his own skin lies under it, it goes a little under that; what is wholly over his skin is left out
  const box = new THREE.Box3().setFromPoints(big.map((s) => s.p)).expandByScalar(0.05), down = await under(body, box, rest), far = boxes(edge, 0.05), step = Math.max(1, Math.floor(edge.length / 160)), few = edge.filter((_, i) => i % step === 0), o1 = [0], o3 = [0, 0, 0];
  for (const s of big) {
    await rest(); const by = list(far, s.p), those = by.length > 5 ? by : few, own = down(s.p, s.n, 0.04); mean(s.p, those, (q) => [q.off], o1); mean(s.p, those, (q) => q.c, o3); s.c = o3.slice(); s.on = own !== null;
    a.set(0, 0, 0); for (const q of by) a.add(q.n); s.in = by.length > 0 && a.dot(s.n) < 0;          // (a scrap of the lining: it looks into him)
    s.p.addScaledVector(s.n, -(s.on ? own : o1[0])); let l = 1; for (const q of by) l = Math.min(l, q.p.distanceTo(s.p)); s.l = l; if (s.on) s.p.addScaledVector(s.n, -0.0002 - Math.min(0.0013, l * 0.13));
    if (!s.on && l < 0.025) { let h = 0, m = 0; for (const q of by) { const w = 1 / (q.p.distanceToSquared(s.p) + 1e-6); h += w * a.copy(s.p).sub(q.p).dot(q.n); m += w; } s.p.addScaledVector(s.n, -(h / m) * (1 - l / 0.025)); }          // (flush at the seam)
    // at the edge the light falls on it as on the skin beside it
    s.m = s.n.clone(); const k = Math.max(0, 1 - l / 0.03); if (k > 0) { a.set(0, 0, 0); for (const q of by) a.addScaledVector(q.n, 1 / (q.p.distanceToSquared(s.p) + 1e-6)); s.m.lerp(a.normalize(), k).normalize(); }
  }
  const bump = await flat(0.012); for (const s of big) if (s.on || s.l < 0.012) s.p.addScaledVector(s.n, -s.h);          // (the seam stays where it is)
  const keep = []; for (let t = 0; t < I.length; t += 3) { const T = [0, 1, 2].map((e) => pts[of[I[t + e]]]); if (T[0] === T[1] || T[1] === T[2] || T[0] === T[2] || T.some((s) => s.in) || T.every((s) => s.on && s.l > 0.006)) continue; keep.push(I[t], I[t + 1], I[t + 2]); }
  const pos = new Float32Array(P.count * 3), col = new Float32Array(P.count * 3), nor = new Float32Array(P.count * 3);
  for (const s of big) for (const i of s.at) { s.p.toArray(pos, i * 3); s.m.toArray(nor, i * 3); for (let z = 0; z < 3; z++) col[i * 3 + z] = s.c[z] / Math.max(1e-4, all[z]); }
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.boundingBox = g.boundingSphere = null;
  for (const k of ['uv', 'uv1', 'tangent']) g.deleteAttribute(k);
  const m = body.material.clone(); m.map = m.normalMap = m.roughnessMap = m.aoMap = null; m.name = 'Human.body_chest'; m.vertexColors = true; m.side = THREE.FrontSide; m.color.setRGB(...all.map((v) => v * gain), THREE.LinearSRGBColorSpace); shell.material = m; shell.name = 'chest_skin';
  const left = new Set([...keep].map((i) => pts[of[i]])), now = boxes([...left], 0.035), steps = [], mm = (l, k) => +((l[Math.min(l.length - 1, Math.floor(l.length * k))] || 0) * 1000).toFixed(1); let gaps = 0;
  for (const q of edge) { const h = off(q, list(now, q.p)); if (h === null) gaps++; else steps.push(Math.abs(h)); } steps.sort((x, y) => x - y); const offs = edge.map((q) => q.off).sort((x, y) => x - y);

  return { edge: edge.length, gaps, points: left.size, off_mm: [mm(offs, 0), mm(offs, 0.5), mm(offs, 1)], step_mm: [mm(steps, 0.5), mm(steps, 0.95), mm(steps, 1)], bump_mm: +(bump * 1000).toFixed(1), colour: all.map((v) => +v.toFixed(3)), ms: Math.round(work + performance.now() - since) };
}
