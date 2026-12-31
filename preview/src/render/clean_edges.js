// Hair, beards and blouses are cut out of the body's own surface, triangle by triangle (pipeline/lib_scene.py hair_shells, wardrobe.py): their edge ran in
// steps of 1 to 3 cm, black triangles on the forehead and beside the ears, a sleeve torn like paper.  Once, when a body is read in, before its simple body
// and its marks are made, that edge is drawn anew as one soft line (the middle of the old one over some centimetres of its own length), the corners
// behind it follow, and all of them stay as high over the skin as they were.  No triangle, no draw and no byte more.
//   cleanEdges(root)     hair: its open edge; a blouse: its rim
//   packEdges, edgesOf, putEdges     the same in a worker
//   smoothLine(...)      one line, for the check (test_face_steps.mjs)
import * as THREE from 'three';

const HAIR = /^hair_\d+_(shell|cap)|^hair_?cap/i, TIGHT = /^(choli|kavacha|blouse)/i, SKIN = /^human\.body/i;
// (brow, far: the span and the most over the forehead: the temples were cut out in two deep notches there)
// span: how far along the line a point looks to both sides; back: how far behind the line the corners still follow it; most: how far a corner goes at the most
const HOW = { hair: { span: 0.045, back: 0.06, most: 0.026, least: 0.12, brow: 0.09, far: 0.036 }, beard: { span: 0.022, back: 0.022, most: 0.01, least: 0.05 }, cloth: { span: 0.05, back: 0.045, most: 0.02, least: 0.12 } };

// line: the places of a closed line one after the other [x, y, z, ...]; -> the same line without its steps
export function smoothLine(line, wide, closed = true) {
  const n = line.length / 3, out = new Float32Array(line.length), step = (a, b) => Math.hypot(line[a * 3] - line[b * 3], line[a * 3 + 1] - line[b * 3 + 1], line[a * 3 + 2] - line[b * 3 + 2]);
  for (let i = 0; i < n; i++) {
    const span = wide.call ? wide(line[i * 3], line[i * 3 + 1], line[i * 3 + 2]) : wide, s = [0, 0, 0]; let w = 0; const put = (j, d, half) => { const k = d / span, q = (1 - k * k) ** 2 * half; w += q; for (let e = 0; e < 3; e++) s[e] += line[j * 3 + e] * q; };
    let own = 0; const sides = [];
    for (const way of [1, -1]) { let d = 0, at = i; const l = []; for (let k = 1; k < n; k++) { const j = closed ? (((i + way * k) % n) + n) % n : i + way * k; if (j < 0 || j >= n) break; const g = step(at, j); d += g; if (d >= span) break; l.push([j, d, g]); at = j; } sides.push(l); }
    // (each place counts for the length of line it stands for; an open line's end stays where it is)
    if (!closed && (!sides[0].length || !sides[1].length) && (i === 0 || i === n - 1)) { for (let e = 0; e < 3; e++) out[i * 3 + e] = line[i * 3 + e]; continue; }
    for (const l of sides) for (let k = 0; k < l.length; k++) { const next = l[k + 1] ? l[k + 1][2] : l[k][2]; put(l[k][0], l[k][1], (l[k][2] + next) / 2); }
    for (const l of sides) own += l[0] ? l[0][2] / 2 : 0; put(i, 0, Math.max(own, 1e-5));
    for (let e = 0; e < 3; e++) out[i * 3 + e] = s[e] / w;
  }
  return out;
}
// the corners of a mesh, those at one place taken together; X in the space the skin has too
function welded(o) {
  const P = o.geometry.attributes.position, v = new THREE.Vector3(), id = new Uint32Array(P.count), X = [], at = new Map();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix); const k = `${Math.round(v.x * 5000)},${Math.round(v.y * 5000)},${Math.round(v.z * 5000)}`; let j = at.get(k); if (j === undefined) { at.set(k, (j = X.length / 3)); X.push(v.x, v.y, v.z); } id[i] = j; }
  return { id, X: new Float32Array(X), n: X.length / 3 };
}
// the lines of its open edge
function linesOf(o, W) {
  const I = o.geometry.index.array, E = new Map();
  for (let t = 0; t < I.length; t += 3) {
    const q = [W.id[I[t]], W.id[I[t + 1]], W.id[I[t + 2]]]; if (q[0] === q[1] || q[1] === q[2] || q[2] === q[0]) continue;
    for (let k = 0; k < 3; k++) { const u = q[k], w = q[(k + 1) % 3], key = u < w ? u * 1048576 + w : w * 1048576 + u; E.set(key, (E.get(key) || 0) + 1); }
  }
  const next = new Map(), join = (u, w) => { if (!next.has(u)) next.set(u, []); next.get(u).push(w); };
  for (const [key, l] of E) if (l === 1) { const u = Math.floor(key / 1048576), w = key % 1048576; join(u, w); join(w, u); }
  // one after the other; where more than two meet the line ends
  const seen = new Set(), out = [], two = (u) => next.get(u).length === 2;
  const walk = (from, to) => { const l = [from]; let p = from, u = to; for (;;) { l.push(u); if (!two(u)) return [l, false]; seen.add(u); const [x, y] = next.get(u), w = x === p ? y : x; if (w === from) return [l, true]; if (seen.has(w) && two(w)) return [l, false]; p = u; u = w; } };
  for (const u of next.keys()) if (!two(u)) for (const w of next.get(u)) if (!two(w) ? u < w : !seen.has(w)) out.push(walk(u, w));
  for (const u of next.keys()) if (two(u) && !seen.has(u)) { seen.add(u); out.push(walk(u, next.get(u)[0])); }
  return out;
}
// a garment has a thickness and no open edge: the corners of its rim, where the outside turns over into the lining, and to where each goes: into the middle of the
// rim's corners round it.  -> [[corner, x, y, z], ...]
const RIM = { bent: 0.2, some: 14, wide: 0.1 };
function rimOf(o, W, span) {
  const I = o.geometry.index.array, X = W.X, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), faces = Array.from({ length: W.n }, () => []), next = Array.from({ length: W.n }, () => new Set());
  for (let t = 0; t < I.length; t += 3) { const q = [W.id[I[t]], W.id[I[t + 1]], W.id[I[t + 2]]]; if (q[0] === q[1] || q[1] === q[2] || q[2] === q[0]) continue; a.fromArray(X, q[0] * 3); b.fromArray(X, q[1] * 3).sub(a); c.fromArray(X, q[2] * 3).sub(a); b.cross(c); if (b.lengthSq() < 1e-14) continue; const n = b.normalize().toArray(); for (let k = 0; k < 3; k++) { faces[q[k]].push(n); next[q[k]].add(q[(k + 1) % 3]); next[q[(k + 1) % 3]].add(q[k]); } }
  const rim = faces.map((l) => { for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[i][0] * l[j][0] + l[i][1] * l[j][1] + l[i][2] * l[j][2] < RIM.bent) return true; return false; }), seen = new Uint8Array(W.n), out = [];
  for (let u = 0; u < W.n; u++) {
    if (!rim[u] || seen[u]) continue; const l = [u]; seen[u] = 1; for (let k = 0; k < l.length; k++) for (const w of next[l[k]]) if (rim[w] && !seen[w]) { seen[w] = 1; l.push(w); }
    let wide = 0; for (const w of l) wide = Math.max(wide, Math.hypot(X[w * 3] - X[u * 3], X[w * 3 + 1] - X[u * 3 + 1], X[w * 3 + 2] - X[u * 3 + 2])); if (l.length < RIM.some || wide < RIM.wide) continue;
    // (twice: the first middle still leans to where the corners stand close)
    let P = new Float32Array(l.length * 3); l.forEach((w, i) => P.set(X.subarray(w * 3, w * 3 + 3), i * 3)); for (let turn = 0; turn < 2; turn++) { const Q = new Float32Array(P.length); for (let i = 0; i < l.length; i++) { let w = 0, x = 0, y = 0, z = 0; for (let j = 0; j < l.length; j++) { const d = ((P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2) / (span * span); if (d >= 1) continue; const k = (1 - d) ** 2; w += k; x += P[j * 3] * k; y += P[j * 3 + 1] * k; z += P[j * 3 + 2] * k; } Q[i * 3] = x / w; Q[i * 3 + 1] = y / w; Q[i * 3 + 2] = z / w; } P = Q; }
    l.forEach((w, i) => out.push([w, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]));
  }
  return out;
}
// how high a place is over the skin, and the skin there: the nearest point of its triangles (they are 1 to 4 cm wide: their corners alone say little)
const _t = new THREE.Triangle(), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _b = new THREE.Vector3();
export class Skin {
  // (all in flat rows of numbers: with a list for every triangle a body cost a tenth of a second here.  T: three corners, their three ups, its middle and how far it reaches from there)
  constructor(o, lo, hi) {
    this.cell = 0.02; const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, I = o.geometry.index.array, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(o.bindMatrix);
    const X = new Float32Array(P.count * 3), Y = new Float32Array(P.count * 3), inn = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix).toArray(X, i * 3); inn[i] = v.x > lo.x && v.y > lo.y && v.z > lo.z && v.x < hi.x && v.y < hi.y && v.z < hi.z ? 1 : 0; if (inn[i]) v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(Y, i * 3); }
    let n = 0; for (let t = 0; t < I.length; t += 3) if (inn[I[t]] && inn[I[t + 1]] && inn[I[t + 2]]) n++; const T = (this.T = new Float32Array(n * 22)), c = this.cell; n = 0;
    const L = [0, 0, 0], H = [0, 0, 0], where = [], what = []; this.o = [Math.floor(lo.x / c), Math.floor(lo.y / c), Math.floor(lo.z / c)]; const S = (this.s = [Math.floor(hi.x / c) - this.o[0] + 1, Math.floor(hi.y / c) - this.o[1] + 1, Math.floor(hi.z / c) - this.o[2] + 1]);
    for (let t = 0; t < I.length; t += 3) {
      const p = I[t] * 3, q = I[t + 1] * 3, r = I[t + 2] * 3; if (!(inn[I[t]] && inn[I[t + 1]] && inn[I[t + 2]])) continue; const k = n * 22; let far = 0;
      for (let e = 0; e < 3; e++) { T[k + e] = X[p + e]; T[k + 3 + e] = X[q + e]; T[k + 6 + e] = X[r + e]; T[k + 9 + e] = Y[p + e]; T[k + 12 + e] = Y[q + e]; T[k + 15 + e] = Y[r + e]; T[k + 18 + e] = (X[p + e] + X[q + e] + X[r + e]) / 3; L[e] = Math.floor(Math.min(X[p + e], X[q + e], X[r + e]) / c) - this.o[e]; H[e] = Math.floor(Math.max(X[p + e], X[q + e], X[r + e]) / c) - this.o[e]; }
      for (let e = 0; e < 9; e += 3) far = Math.max(far, Math.hypot(T[k + e] - T[k + 18], T[k + e + 1] - T[k + 19], T[k + e + 2] - T[k + 20])); T[k + 21] = far + 1e-6;
      for (let x = L[0]; x <= H[0]; x++) for (let y = L[1]; y <= H[1]; y++) for (let z = L[2]; z <= H[2]; z++) { where.push((x * S[1] + y) * S[2] + z); what.push(n); } n++;
    }
    // (which triangles lie in a cell: one row, and where each cell begins in it)
    const from = (this.from = new Int32Array(S[0] * S[1] * S[2] + 1)); for (const g of where) from[g + 1]++; for (let i = 1; i < from.length; i++) from[i] += from[i - 1]; const put = from.slice(); this.list = new Int32Array(what.length); for (let i = 0; i < what.length; i++) this.list[put[where[i]]++] = what[i];
    this.last = new Int32Array(n).fill(-1); this.ask = 0;
  }
  // -> its height; into out: the point of the skin, the skin's own up.  (its own cell first, then only those that begin nearer than what is found)
  at(x, y, z, out, way = null) {
    const { T, s, o, cell, from, list, last } = this, gx = x / cell - o[0], gy = y / cell - o[1], gz = z / cell - o[2], X = Math.floor(gx), Y = Math.floor(gy), Z = Math.floor(gz), ask = this.ask++; let d = 0.03 * 0.03, best = -1; _p.set(x, y, z);
    for (let turn = 0; turn < 27; turn++) {
      const w = turn === 0 ? 13 : turn <= 13 ? turn - 1 : turn, a = Math.floor(w / 9) - 1, b = (Math.floor(w / 3) % 3) - 1, e = (w % 3) - 1, cx = X + a, cy = Y + b, cz = Z + e; if (cx < 0 || cy < 0 || cz < 0 || cx >= s[0] || cy >= s[1] || cz >= s[2]) continue;
      const fx = a ? (a < 0 ? gx - X : X + 1 - gx) * cell : 0, fy = b ? (b < 0 ? gy - Y : Y + 1 - gy) * cell : 0, fz = e ? (e < 0 ? gz - Z : Z + 1 - gz) * cell : 0; if (fx * fx + fy * fy + fz * fz > d) continue; const g = (cx * s[1] + cy) * s[2] + cz;
      for (let i = from[g]; i < from[g + 1]; i++) {
        const n = list[i]; if (last[n] === ask) continue; last[n] = ask; const k = n * 22; if (way && T[k + 9] * way.x + T[k + 10] * way.y + T[k + 11] * way.z < 0.35) continue; const u = x - T[k + 18], v = y - T[k + 19], h = z - T[k + 20], far = Math.sqrt(d) + T[k + 21]; if (u * u + v * v + h * h > far * far) continue;
        _t.a.set(T[k], T[k + 1], T[k + 2]); _t.b.set(T[k + 3], T[k + 4], T[k + 5]); _t.c.set(T[k + 6], T[k + 7], T[k + 8]); _t.closestPointToPoint(_p, _q); const q = _q.distanceToSquared(_p); if (q < d) { d = q; best = k; out[0] = _q.x; out[1] = _q.y; out[2] = _q.z; }
      }
    }
    if (best < 0) return null; const k = best; _t.a.set(T[k], T[k + 1], T[k + 2]); _t.b.set(T[k + 3], T[k + 4], T[k + 5]); _t.c.set(T[k + 6], T[k + 7], T[k + 8]); if (!_t.getBarycoord(_q.set(out[0], out[1], out[2]), _b)) return null; for (let e = 0; e < 3; e++) out[3 + e] = _b.x * T[k + 9 + e] + _b.y * T[k + 12 + e] + _b.z * T[k + 15 + e];
    const l = Math.hypot(out[3], out[4], out[5]) || 1; for (let e = 3; e < 6; e++) out[e] /= l; return (x - out[0]) * out[3] + (y - out[1]) * out[4] + (z - out[2]) * out[5];
  }
}
function* clean(o, skin, how, ridge) {
  const W = welded(o), X = W.X, D = new Float32Array(X.length), moved = []; let any = false; yield;
  let z0 = 1e9, z1 = -1e9, y1 = -1e9; for (let i = 0; i < X.length; i += 3) { z0 = Math.min(z0, X[i + 2]); z1 = Math.max(z1, X[i + 2]); y1 = Math.max(y1, X[i + 1]); }
  const brow = (y, z) => (how.brow ? Math.min(1, Math.max(0, ((z - z0) / (z1 - z0) - 0.45) / 0.2)) * Math.min(1, Math.max(0, (y - y1 + 0.14) / 0.03)) : 0), span = how.brow ? (x, y, z) => how.span + (how.brow - how.span) * brow(y, z) : how.span;
  const go = (u, x, y, z) => { const d = Math.hypot(x, y, z), top = how.most + ((how.far || 0) - how.most) * (how.brow ? brow(X[u * 3 + 1], X[u * 3 + 2]) : 0), k = d > top ? top / d : 1; D[u * 3] = x * k; D[u * 3 + 1] = y * k; D[u * 3 + 2] = z * k; moved.push(u); any = true; };
  if (ridge) for (const [u, x, y, z] of rimOf(o, W, how.span)) go(u, x - X[u * 3], y - X[u * 3 + 1], z - X[u * 3 + 2]);
  else for (const [l, closed] of linesOf(o, W)) {
    let long = 0; for (let i = 1; i < l.length; i++) long += Math.hypot(X[l[i] * 3] - X[l[i - 1] * 3], X[l[i] * 3 + 1] - X[l[i - 1] * 3 + 1], X[l[i] * 3 + 2] - X[l[i - 1] * 3 + 2]); if (l.length < 6 || long < how.least) continue;
    const L = new Float32Array(l.length * 3); l.forEach((u, i) => L.set(X.subarray(u * 3, u * 3 + 3), i * 3)); const S = smoothLine(L, span, closed); l.forEach((u, i) => go(u, S[i * 3] - L[i * 3], S[i * 3 + 1] - L[i * 3 + 1], S[i * 3 + 2] - L[i * 3 + 2]));
  }
  if (!any) return 0; yield;
  // the corners behind the line follow it, the less the farther they are
  const on = new Uint8Array(W.n), line = Int32Array.from(moved, (u) => u * 3); for (const u of moved) on[u] = 1; const B = how.back, F = new Float32Array(D);
  for (let v = 0; v < W.n; v++) {
    if (on[v]) continue; if (v % 64 === 0) yield; let w = 0, x = 0, y = 0, z = 0, near = 1; const vx = X[v * 3], vy = X[v * 3 + 1], vz = X[v * 3 + 2]; for (let e = 0; e < line.length; e++) { const u = line[e], dx = vx - X[u], dy = vy - X[u + 1], dz = vz - X[u + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= B * B) continue; const d = Math.sqrt(d2) / B, k = (1 - d) ** 2 / (d + 0.05); w += k; x += D[u] * k; y += D[u + 1] * k; z += D[u + 2] * k; if (d < near) near = d; }
    if (!w) continue; const f = (1 - near) / w; F[v * 3] = x * f; F[v * 3 + 1] = y * f; F[v * 3 + 2] = z * f;
  }
  const a = [0, 0, 0, 0, 0, 0], b = [0, 0, 0, 0, 0, 0], P = o.geometry.attributes.position, inv = new THREE.Matrix4().copy(o.bindMatrix).invert(), q = new THREE.Vector3(), Y = new Float32Array(X), spikes = new Uint8Array(W.n);
  // (each shell of hair had two spikes, 2 cm high, over a temple and behind an ear: as high as its other corners)
  const high = ridge ? null : new Float32Array(W.n).fill(NaN); if (high) { for (let v = 0; v < W.n; v++) { if (v % 64 === 0) yield; const h = skin.at(X[v * 3], X[v * 3 + 1], X[v * 3 + 2], a); if (h !== null) high[v] = h; } const s = Array.from(high).filter((h) => h === h).sort((p, q) => p - q), most = Math.max(0.003, 1.6 * (s[Math.floor(s.length * 0.9)] || 0)), usual = s[s.length >> 1] || 0; for (let v = 0; v < W.n; v++) if (high[v] > most) { skin.at(X[v * 3], X[v * 3 + 1], X[v * 3 + 2], a); for (let e = 0; e < 3; e++) X[v * 3 + e] = a[e] + a[3 + e] * usual; high[v] = usual; Y[v * 3] = NaN; } }
  for (let v = 0; v < W.n; v++) {
    const i = v * 3; if (Y[i] !== Y[i]) { for (let e = 0; e < 3; e++) Y[i + e] = X[i + e]; spikes[v] = 1; } if (!F[i] && !F[i + 1] && !F[i + 2]) continue; if (v % 64 === 0) yield; Y[i] += F[i]; Y[i + 1] += F[i + 1]; Y[i + 2] += F[i + 2]; const h0 = high ? (high[v] === high[v] ? high[v] : null) : skin.at(X[i], X[i + 1], X[i + 2], a), h1 = h0 === null ? null : skin.at(Y[i], Y[i + 1], Y[i + 2], b);
    if (h1 !== null) for (let e = 0; e < 3; e++) Y[i + e] = b[e] + b[3 + e] * Math.max(0.0005, h0);
  }
  for (let i = 0; i < P.count; i++) { const v = W.id[i] * 3; if (!spikes[W.id[i]] && Y[v] === X[v] && Y[v + 1] === X[v + 1] && Y[v + 2] === X[v + 2]) continue; q.set(Y[v], Y[v + 1], Y[v + 2]).applyMatrix4(inv); P.setXYZ(i, q.x, q.y, q.z); }
  // toward its edge hair is thin: the cap had whole triangles of black there
  const C = o.geometry.attributes.color; if (!ridge && C && C.itemSize === 4) { const cap = /cap/i.test(o.name) && !/_shell/i.test(o.name), least = cap ? 0.45 : 0, long = 0.008; const thin = new Float32Array(W.n).fill(long); for (let v = 0; v < W.n; v++) { if (v % 128 === 0) yield; if (on[v]) { thin[v] = 0; continue; } const x = Y[v * 3], y = Y[v * 3 + 1], z = Y[v * 3 + 2]; let d = long * long; for (let e = 0; e < line.length; e++) { const u = line[e], q = (x - Y[u]) ** 2 + (y - Y[u + 1]) ** 2 + (z - Y[u + 2]) ** 2; if (q < d) d = q; } thin[v] = Math.sqrt(d); }
    for (let i = 0; i < P.count; i++) C.setW(i, Math.min(C.getW(i), least + (1 - least) * (thin[W.id[i]] / long))); C.needsUpdate = true; }
  P.needsUpdate = true; o.geometry.boundingBox = o.geometry.boundingSphere = null; return moved.length;
}
// the skin at a garment's new rim gives way: 5 mm under the cloth, 2 mm just outside it (the build did this for the old rim, preview/hide_skin.py)
const SINK = { deep: 0.005, out: 0.012 };
function* sink(body, cloth, lo, hi) {
  const C = new Skin(cloth, lo, hi), P = body.geometry.attributes.position, N = body.geometry.attributes.normal, v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(body.bindMatrix), inv = new THREE.Matrix4().copy(body.bindMatrix).invert(), out = [0, 0, 0, 0, 0, 0]; let k = 0; yield;
  for (let i = 0; i < P.count; i++) {
    if (i % 512 === 0) yield; v.fromBufferAttribute(P, i).applyMatrix4(body.bindMatrix); if (v.x < lo.x || v.y < lo.y || v.z < lo.z || v.x > hi.x || v.y > hi.y || v.z > hi.z) continue; n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); const h = C.at(v.x, v.y, v.z, out, n); if (h === null) continue;
    const side = Math.sqrt(Math.max(0, (v.x - out[0]) ** 2 + (v.y - out[1]) ** 2 + (v.z - out[2]) ** 2 - h * h)); if (side > SINK.out || h < -0.02) continue; const want = h + SINK.deep - (side / SINK.out) * 0.006; if (want <= 0) continue;
    v.addScaledVector(n, -Math.min(want, 0.014)).applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z); k++;
  }
  if (k) P.needsUpdate = true; return k;
}
// all of a body's pieces, in small steps
export function* cleanSteps(root) {
  const list = []; let body = null; root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isSkinnedMesh || Array.isArray(o.material) || !o.geometry.index) return; const m = o.material.name || ''; if (SKIN.test(m)) body = o; else if (TIGHT.test(m)) list.push([o, HOW.cloth, true]); else if (HAIR.test(m) && !/moustache/i.test(o.name)) list.push([o, /beard/i.test(o.name) ? HOW.beard : HOW.hair, false]); });
  if (!body || !list.length) return 0; const lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = lo.clone().negate(), v = new THREE.Vector3();
  for (const [o] of list) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix); lo.min(v); hi.max(v); } } lo.addScalar(-0.06); hi.addScalar(0.06); yield;
  const skin = new Skin(body, lo, hi); let n = 0; yield; for (const [o, how, ridge] of list) { const k = yield* clean(o, skin, how, ridge); n += k; yield; if (k && ridge) yield* sink(body, o, lo, hi); } return n;
}
// The same for a worker (src/workers/marks.worker.js): what it needs of the pieces as plain rows of numbers; back come the corners that moved and the hair's thickness.
// (It costs a body 20 to 80 ms: a weak phone's pictures waited for it while a street of people came in.)
const wanted = (o) => o.isSkinnedMesh && !Array.isArray(o.material) && o.geometry.index && [SKIN, TIGHT, HAIR].some((r) => r.test(o.material.name || ''));
const flat = (a, size) => { const n = a.count, A = new Float32Array(n * size), plain = !a.isInterleavedBufferAttribute && !a.normalized; if (plain && a.itemSize === size) { A.set(a.array.subarray(0, n * size)); return A; } for (let i = 0; i < n; i++) for (let e = 0; e < size; e++) A[i * size + e] = a.getComponent(i, e); return A; };
export function packEdges(root) {
  const parts = [], send = []; root.updateMatrixWorld(true); root.traverse((o) => { if (wanted(o)) parts.push(o); }); if (!parts.some((o) => !SKIN.test(o.material.name))) return null;
  const data = parts.map((o) => { const G = o.geometry.attributes, r = { name: o.name, mat: o.material.name, bind: o.bindMatrix.elements.slice(), position: flat(G.position, 3), normal: G.normal ? flat(G.normal, 3) : null, color: G.color && G.color.itemSize === 4 ? flat(G.color, 4) : null, index: o.geometry.index.array.slice(0, o.geometry.index.count) }; for (const k of ['position', 'normal', 'color', 'index']) if (r[k]) send.push(r[k].buffer); return r; });
  return { parts, data, send };
}
export function edgesOf(data) {
  const list = data.map((r) => ({ isSkinnedMesh: true, name: r.name, material: { name: r.mat }, bindMatrix: new THREE.Matrix4().fromArray(r.bind), geometry: { index: { array: r.index }, attributes: { position: new THREE.BufferAttribute(r.position, 3), normal: r.normal && new THREE.BufferAttribute(r.normal, 3), color: r.color && new THREE.BufferAttribute(r.color, 4) } } }));
  const was = data.map((r) => [r.position.slice(), r.color && r.color.slice()]); cleanEdges({ updateMatrixWorld() {}, traverse: (f) => list.forEach(f) });
  return data.map((r, k) => { const [P, C] = was[k], at = [], thin = []; for (let i = 0; i < P.length / 3; i++) { if (r.position[i * 3] !== P[i * 3] || r.position[i * 3 + 1] !== P[i * 3 + 1] || r.position[i * 3 + 2] !== P[i * 3 + 2]) at.push(i); if (C && r.color[i * 4 + 3] !== C[i * 4 + 3]) thin.push(i); } return { at: Uint32Array.from(at), to: Float32Array.from(at.flatMap((i) => [r.position[i * 3], r.position[i * 3 + 1], r.position[i * 3 + 2]])), thin: Uint32Array.from(thin), alpha: Float32Array.from(thin, (i) => r.color[i * 4 + 3]) }; });
}
export function putEdges(parts, got) {
  got.forEach(({ at, to, thin, alpha }, k) => { const g = parts[k].geometry, P = g.attributes.position, C = g.attributes.color; for (let i = 0; i < at.length; i++) P.setXYZ(at[i], to[i * 3], to[i * 3 + 1], to[i * 3 + 2]); for (let i = 0; i < thin.length; i++) C.setW(thin[i], alpha[i]); if (at.length) { P.needsUpdate = true; g.boundingBox = g.boundingSphere = null; } if (thin.length) C.needsUpdate = true; });
}
export function cleanEdges(root) { const g = cleanSteps(root); let r; do r = g.next(); while (!r.done); return r.value; }
