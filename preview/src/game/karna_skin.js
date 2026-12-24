// The chest of Karna without his armour.  The skin under a tight garment is taken out when a body is made (wardrobe.py
// hide_under), so without the armour there was a hole.  The armour is a copy of that skin, pushed out by about a
// centimetre: it is pushed back by what it stands off at the edge of the hole, and gets the colours of the skin there.
import * as THREE from 'three';

const V = () => new THREE.Vector3(), cell = (x, y, z, s) => `${Math.floor(x / s)},${Math.floor(y / s)},${Math.floor(z / s)}`;
// points in boxes of s metres: those within s of a place
function boxes(list, s) {
  const at = new Map(); for (const q of list) { const k = cell(q.p.x, q.p.y, q.p.z, s); (at.get(k) || at.set(k, []).get(k)).push(q); }
  return (p) => { const out = [], a = Math.floor(p.x / s), b = Math.floor(p.y / s), c = Math.floor(p.z / s); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) for (const q of at.get(`${a + i},${b + j},${c + k}`) || []) if (q.p.distanceTo(p) <= s) out.push(q); return out; };
}
// the points of the body, those of one place as one (a seam of the picture is no edge), and which of them lie on an open edge
function skinOf(body) {
  const g = body.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index.array, one = new Map(), of = new Int32Array(P.count), pts = [];
  for (const i of new Set(I)) { const p = V().fromBufferAttribute(P, i), k = `${Math.round(p.x * 5000)},${Math.round(p.y * 5000)},${Math.round(p.z * 5000)}`; let q = one.get(k); if (q === undefined) { one.set(k, (q = pts.length)); pts.push({ p, n: V(), i, open: false, in: V() }); } pts[q].n.add(V().fromBufferAttribute(N, i)); of[i] = q; }
  const edges = new Map(); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = of[I[t + e]], b = of[I[t + (e + 1) % 3]]; if (a === b) continue; const k = a < b ? a * 1e6 + b : b * 1e6 + a; edges.set(k, (edges.get(k) || 0) + 1); }
  for (const [k, n] of edges) if (n === 1) { pts[Math.floor(k / 1e6)].open = pts[k % 1e6].open = true; }
  // (on which side of an edge the skin is)
  const m = V(); for (let t = 0; t < I.length; t += 3) { const T = [0, 1, 2].map((e) => pts[of[I[t + e]]]); if (!T.some((q) => q.open)) continue; m.copy(T[0].p).add(T[1].p).add(T[2].p).divideScalar(3); for (const q of T) if (q.open) q.in.add(m).sub(q.p); }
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

// shell: the armour's mesh; body: the skin's; outside(mesh, index) -> index without the inner layer (people.js noLining);
// gain: what paint() gives a skin picture (people.js).  -> what was found, for the tests
export function shellToSkin(shell, body, outside, gain = 1.8) {
  const g = shell.geometry; if (outside) g.setIndex(new THREE.BufferAttribute(new Uint32Array(outside(shell, new Uint32Array(g.index.array))), 1));
  const P = g.attributes.position, N = g.attributes.normal, skin = skinOf(body), pts = []; for (const i of new Set(g.index.array)) pts.push({ p: V().fromBufferAttribute(P, i), n: V().fromBufferAttribute(N, i).normalize(), i });
  // the edge of the hole: open points of the skin with the shell over them, and how far it stands off there
  const over = boxes(pts, 0.03), edge = [];
  for (const q of skin) if (q.open) { const d = over(q.p).filter((s) => s.n.dot(q.n) > 0.5).map((s) => { const v = s.p.clone().sub(q.p), h = v.dot(q.n); return [h, Math.sqrt(Math.max(0, v.lengthSq() - h * h))]; }).filter(([h, r]) => h > -0.002 && r < 0.015).map((x) => x[0]).sort((a, b) => a - b); if (d.length) { q.off = d[Math.floor(d.length / 2)]; edge.push(q); } }
  if (edge.length < 12) return { edge: edge.length };
  colours(body, edge); const all = edge.reduce((s, q) => s.map((v, z) => v + q.c[z] / edge.length), [0, 0, 0]);
  const near = boxes(skin.filter((q) => !q.open), 0.014), far = boxes(edge, 0.05), pos = new Float32Array(P.count * 3), col = new Float32Array(P.count * 3), nor = new Float32Array(P.count * 3), o1 = [0], o3 = [0, 0, 0];
  for (let i = 0; i < P.count; i++) for (let z = 0; z < 3; z++) { pos[i * 3 + z] = P.getComponent(i, z); nor[i * 3 + z] = N.getComponent(i, z); }
  const step = Math.max(1, Math.floor(edge.length / 160)), few = edge.filter((_, i) => i % step === 0);
  for (const s of pts) {
    const by = far(s.p), list = by.length > 5 ? by : few; mean(s.p, list, (q) => [q.off], o1); let d = o1[0];
    const flat = s.p.clone().addScaledVector(s.n, -d); let e = null, at = 1; for (const q of by) { const l = q.p.distanceTo(flat); if (l < at) { at = l; e = q; } }
    const under = e ? flat.clone().sub(e.p).dot(e.in) > 0.0005 : near(flat).some((q) => q.n.dot(s.n) > 0.3);
    if (under) d += Math.min(0.004, 0.0008 + at * 0.12);          // (where his own skin is, that one is seen)
    // at the edge the light falls on it as on the skin beside it
    const k = Math.max(0, 1 - at / 0.03), n = s.n.clone(); if (k > 0) { const m = V(); for (const q of by) m.addScaledVector(q.n, 1 / (q.p.distanceToSquared(s.p) + 1e-6)); n.lerp(m.normalize(), k).normalize(); }
    s.p.addScaledVector(s.n, -d).toArray(pos, s.i * 3); n.toArray(nor, s.i * 3); mean(s.p, list, (q) => q.c, o3); for (let z = 0; z < 3; z++) col[s.i * 3 + z] = o3[z] / Math.max(1e-4, all[z]);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.boundingBox = g.boundingSphere = null;
  for (const k of ['uv', 'uv1', 'tangent']) g.deleteAttribute(k);
  const m = body.material.clone(); m.map = m.normalMap = m.roughnessMap = m.aoMap = null; m.name = 'Human.body_chest'; m.vertexColors = true; m.side = THREE.FrontSide; m.color.setRGB(...all.map((v) => v * gain), THREE.LinearSRGBColorSpace); shell.material = m; shell.name = 'chest_skin';
  const offs = edge.map((q) => q.off * 1000).sort((a, b) => a - b); return { edge: edge.length, points: pts.length, off_mm: [offs[0], offs[offs.length >> 1], offs[offs.length - 1]].map((v) => +v.toFixed(1)), colour: all.map((v) => +v.toFixed(3)) };
}
