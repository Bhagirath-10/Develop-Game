// The face of the simple body.  From some metres on a person is one mesh in the mean colours of his parts (people.js farBody): his brows, lips, moustache,
// the edge of his hair were left out, a doll's face.  Here the whole head is painted once, when the body is read in, on a picture laid round it like a
// sleeve: his skin, the eyes, brows, lashes, beard and hair as the near body has them, each over the other as they lie.  It is the lower half of the one
// small picture the simple body has already (256 x 128 points of it), so no draw and no download is added.
//   facePicture(o)   o: { skin, eyes, over: [meshes, from the skin outwards], mean: the skin's mean colour, look: picture -> what can be drawn, gain(mesh) -> how bright }
//   packFace, paintFace, placed     the same in a worker (people_work.js faceAway)
//                    -> steps; at the end null or { data (RGBA, how far each point is from the mean times k, a quarter is that itself), k, w, h, at(x, y, z) -> [u, v] or null, top, low, eye, cx, cz, big }

// (size: 256 x 126 points of the simple body's picture; on the lightest step three quarters of it, there its memory is what it was without a face)
export const SIZES = { full: { w: 256, h: 126 }, low: { w: 192, h: 94 } };
const TO = new Float32Array(256).map((_, i) => { const x = i / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
const BACK = new Uint8ClampedArray(4097).map((_, i) => { const x = i / 4096; return 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055); });
// round the head: 0 to 1, the face in the middle and with the most room (u = 0.5 straight ahead)
const round = (x, z) => { const a = Math.atan2(x, z) / Math.PI, t = Math.abs(a); return 0.5 + 0.5 * Math.sign(a) * (1.6 * t - 0.6 * t * t); };

// a piece of a picture, no larger than it is needed, as numbers
function read(look, map, { a, b, c, d, w, h }) {
  const seen = look(map); if (!seen) return null; const W = seen.width || seen.naturalWidth, H = seen.height || seen.naturalHeight, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  try { const g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(seen, a * W, c * H, (b - a) * W, (d - c) * H, 0, 0, w, h); const D = g.getImageData(0, 0, w, h).data; cv.width = cv.height = 0; return D; } catch { return null; }
}
// which piece of its picture these triangles have
function boxOf(uv, pic, tris, most) {
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const v of tris) { const x = uv[v * 2], y = pic.flip ? 1 - uv[v * 2 + 1] : uv[v * 2 + 1]; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }
  if (!(b > a) || !(d > c)) return null; if (b - a > 1 || a < 0 || b > 1) { a = 0; b = 1; } if (d - c > 1 || c < 0 || d > 1) { c = 0; d = 1; }
  return { a, b, c, d, w: Math.max(4, Math.min(most, Math.ceil((b - a) * pic.w))), h: Math.max(4, Math.min(most, Math.ceil((d - c) * pic.h))) };
}
// a mesh's numbers as they are read, but straight from the array (by getComponent it took the page many times as long)
const PART = new Map([[Int8Array, 127], [Uint8Array, 255], [Uint8ClampedArray, 255], [Int16Array, 32767], [Uint16Array, 65535]]);
export function flat(a, size) {
  const n = a.count, A = new Float32Array(n * size), S = a.isInterleavedBufferAttribute ? a.data.array : a.array, step = a.isInterleavedBufferAttribute ? a.data.stride : a.itemSize, from = a.isInterleavedBufferAttribute ? a.offset : 0, k = a.normalized && PART.has(S.constructor) ? 1 / PART.get(S.constructor) : 1;
  if (k === 1 && step === size && !from) { A.set(S.subarray(0, n * size)); return A; } for (let i = 0, p = from, q = 0; i < n; i++, p += step) for (let e = 0; e < size; e++) A[q++] = k === 1 ? S[p + e] : Math.max(-1, S[p + e] * k); return A;
}
// what the painting has to know of his head, as plain rows of numbers: for the worker (src/workers/marks.worker.js), or for paintFace here
export function packFace({ size: FACE = SIZES.full, skin, eyes, over, mean, look, gain }) {
  const send = [], own = (A) => { send.push(A.buffer); return A; }, maps = [];
  const part = (o, solid) => {
    const G = o.geometry.attributes, mt = o.material, uv = G.uv, seen = mt.map && uv ? look(mt.map) : null; maps.push(mt.map || null);
    return { position: own(flat(G.position, 3)), index: own(o.geometry.index.array.slice(0, o.geometry.index.count)), uv: uv ? own(flat(uv, 2)) : null, alpha: !solid && G.color && G.color.itemSize === 4 ? own(flat(G.color, 4).filter((_, i) => i % 4 === 3)) : null, gain: [...gain(o)], map: !!mt.map,
      pic: seen ? { w: seen.width || seen.naturalWidth, h: seen.height || seen.naturalHeight, flip: mt.map.flipY } : null, solid, cap: !solid && /_cap/i.test(mt.name || '') && !/plain/i.test(mt.name), loose: !solid && /_cards/i.test(mt.name || '') && !/beard|moustache|brow|lash/i.test(o.name), thinner: !!mt.transparent };          // (loose: a braid or a lock that hangs before the cheek is not painted on it)
  };
  const parts = [part(skin, true), ...(eyes ? [part(eyes, true)] : []), ...over.map((o) => part(o, false))];
  const data = { FACE, parts, eyes: !!eyes, bind: skin.bindMatrix.elements.slice(), bone: own(flat(skin.geometry.attributes.skinIndex, 4)), weight: own(flat(skin.geometry.attributes.skinWeight, 4)), bones: skin.skeleton.bones.map((b) => /spine\.?00[56]|head|face|jaw|(^|-)ear|eye/i.test((b.userData && b.userData.name) || b.name)), mean: [mean.r, mean.g, mean.b] };
  return { data, send, piece: (k, b) => (b ? read(look, maps[k], b) : null) };
}
// where on the picture a place of his head is
export function placed(o) {
  if (!o) return null; const { cx, cz, low, high, big } = o, far = 1.25 * big;
  o.at = (x, y, z) => { if (y < low || y > high + big || Math.hypot(x - cx, z - cz) > far + 0.4 * big) return null; return [round(x - cx, z - cz), Math.min(1, (high - y) / (high - low))]; }; return o;
}
// on the page, in small steps
export function* facePicture(o) { const p = packFace(o), it = paintFace(p.data); yield; let r = it.next(); while (!r.done) { let seen; if (r.value) { seen = []; for (const [k, b] of r.value.entries()) { seen.push(p.piece(k, b)); yield; } } else yield; r = it.next(seen); } return placed(r.value); }
// It asks once for pieces of the pictures: yield [box or null of each part], and is given their points
export function* paintFace({ FACE, parts, eyes, bind, bone, weight, bones, mean }) {
  const W = FACE.w, H = FACE.h, M = bind;
  const places = (A) => { const X = new Float32Array(A.length); for (let i = 0; i < A.length; i += 3) { const x = A[i], y = A[i + 1], z = A[i + 2], w = 1 / (M[3] * x + M[7] * y + M[11] * z + M[15]); X[i] = (M[0] * x + M[4] * y + M[8] * z + M[12]) * w; X[i + 1] = (M[1] * x + M[5] * y + M[9] * z + M[13]) * w; X[i + 2] = (M[2] * x + M[6] * y + M[10] * z + M[14]) * w; } return X; };
  // the head's measures: its top, the eyes, the axis it is laid round
  const X = places(parts[0].position); let top = -1e9, z0 = 1e9, z1 = -1e9, cx = 0, n = 0, eye = 0, m = 0;
  for (let i = 0; i < X.length / 3; i++) { let k = 0; for (let e = 1; e < 4; e++) if (weight[i * 4 + e] > weight[i * 4 + k]) k = e; if (bones[bone[i * 4 + k]]) top = Math.max(top, X[i * 3 + 1]); } if (top < 0) return null; yield;
  if (eyes) { const E = places(parts[1].position); for (let i = 1; i < E.length; i += 3) { eye += E[i]; m++; } eye /= m; } else eye = top - 0.125;
  for (let i = 0; i < X.length; i += 3) if (Math.abs(X[i + 1] - eye) < 0.03 && Math.abs(X[i]) < 0.12) { z0 = Math.min(z0, X[i + 2]); z1 = Math.max(z1, X[i + 2]); cx += X[i]; n++; } if (!n) return null; cx /= n;
  const big = Math.max(0.06, top - eye), cz = (z0 + z1) / 2 - 0.12 * big, high = top + 0.12 * big, low = eye - 1.5 * big, far = 1.25 * big;
  const strand = new Float32Array(W); { let r = 7; for (let i = 0; i < W; i++) { r = (r * 16807) % 2147483647; strand[i] = (r / 2147483647) * 0.5; } }          // (the hair begins strand by strand)
  const C = new Float32Array(W * H * 3).fill(-1), Z = new Float32Array(W * H).fill(-1); yield;
  // which triangles of each part belong to the head, and which piece of its picture they have
  const work0 = [], want = [];
  for (const o of parts) {
    const P = o === parts[0] ? X : places(o.position), I = o.index, w = far * (o.solid ? 1 : 1.35), n5 = P.length / 3, on = new Uint8Array(n5), tris = [];
    for (let i = 0; i < n5; i++) { const x = P[i * 3] - cx, y = P[i * 3 + 1], z = P[i * 3 + 2] - cz; on[i] = y < low - 0.02 || y > high + 0.6 * big || Math.hypot(x, z) > w || (o.loose && y < eye - 0.1 * big && Math.abs(Math.atan2(x, z)) < 1.75) ? 0 : 1; }
    for (let t = 0; t < I.length; t += 3) if (on[I[t]] && on[I[t + 1]] && on[I[t + 2]]) tris.push(I[t], I[t + 1], I[t + 2]);
    work0.push({ P, tris }); want.push(tris.length && o.pic ? boxOf(o.uv, o.pic, tris, (o.solid ? 384 : 192) / (W < 256 ? 1.5 : 1)) : null); yield;
  }
  const seen = yield want;
  // one mesh laid on: solid (the skin, the eyes: what is farthest out wins) or over what is there, as thick as its picture says
  const lay = function* (o, { P, tris }, box, D0) {
    const { solid, cap, thinner, alpha: al, uv, gain: G } = o, T = box && D0 ? { D: D0, w: box.w, h: box.h, a: box.a, c: box.c, ku: box.w / (box.b - box.a), kv: box.h / (box.d - box.c), whole: box.b - box.a >= 1 || box.d - box.c >= 1, flip: o.pic.flip } : null;
    if (!tris.length || (o.map && !T && !solid)) return; let work = 0;
    // (each corner's place on the picture, reckoned once, in flat rows)
    const N5 = P.length / 3, V = new Float32Array(N5 * 6), known = new Uint8Array(N5), fw = T ? T.w : 0; for (const i of tris) { if (known[i]) continue; known[i] = 1; const x = P[i * 3] - cx, z = P[i * 3 + 2] - cz, k = i * 6; V[k] = round(x, z) * W; V[k + 1] = ((high - P[i * 3 + 1]) / (high - low)) * H; V[k + 2] = Math.hypot(x, z); V[k + 3] = uv ? uv[i * 2] : 0; V[k + 4] = uv ? (T && T.flip ? 1 - uv[i * 2 + 1] : uv[i * 2 + 1]) : 0; V[k + 5] = al ? al[i] : 1; }
    const G0 = G[0], G1 = G[1], G2 = G[2]; yield;
    for (let t = 0; t < tris.length; t += 3) {
      const A = tris[t] * 6, B = tris[t + 1] * 6, D = tris[t + 2] * 6; let au = V[A], bu = V[B], du = V[D]; const ay = V[A + 1], by = V[B + 1], dy = V[D + 1];
      if (Math.max(au, bu, du) - Math.min(au, bu, du) > W / 2) { if (au < W / 2) au += W; if (bu < W / 2) bu += W; if (du < W / 2) du += W; }
      const area = (bu - au) * (dy - ay) - (du - au) * (by - ay); if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.floor(Math.min(au, bu, du)), x1 = Math.ceil(Math.max(au, bu, du)), y0 = Math.max(0, Math.floor(Math.min(ay, by, dy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, dy))); work += (x1 - x0 + 1) * (y1 - y0 + 1) + 12; if (work > 25000) { work = 0; yield; }
      // (b and c: how much of the second and the third corner is in a point; from one point to the next they change by the same)
      const bx = (dy - ay) / area, cx2 = -(by - ay) / area;
      for (let y = y0; y <= y1; y++) { const py = y + 0.5 - ay; let b = ((x0 - 0.5 - au) * (dy - ay) - (du - au) * py) / area, c = ((bu - au) * py - (x0 - 0.5 - au) * (by - ay)) / area; for (let x = x0; x <= x1; x++) {
        b += bx; c += cx2; const a = 1 - b - c; if (a < -1e-3 || b < -1e-3 || c < -1e-3) continue;
        const i = y * W + (x % W), r = a * V[A + 2] + b * V[B + 2] + c * V[D + 2]; if (solid ? r <= Z[i] : r < Z[i] - 0.004 || C[i * 3] < 0) continue; const own = al ? a * V[A + 5] + b * V[B + 5] + c * V[D + 5] : 1; let R = G0, N = G1, L = G2, f = own;
        if (T) { let s = a * V[A + 3] + b * V[B + 3] + c * V[D + 3] - T.a, w2 = a * V[A + 4] + b * V[B + 4] + c * V[D + 4] - T.c; if (T.whole) { s -= Math.floor(s); w2 -= Math.floor(w2); } const e = (Math.min(T.h - 1, Math.max(0, Math.floor(w2 * T.kv))) * fw + Math.min(fw - 1, Math.max(0, Math.floor(s * T.ku)))) * 4; f *= T.D[e + 3] / 255; if (!solid && !cap && f < 0.01) continue; R *= TO[T.D[e]]; N *= TO[T.D[e + 1]]; L *= TO[T.D[e + 2]]; }
        if (solid) { C[i * 3] = R; C[i * 3 + 1] = N; C[i * 3 + 2] = L; Z[i] = r; continue; } f = cap ? Math.min(1, Math.max(0, own * 2 - 1.05 + strand[x % W])) : thinner ? Math.min(1, f * 1.4) : Math.min(1, Math.max(0, (f - 0.3) / 0.35)); if (f <= 0) continue;
        C[i * 3] += (R - C[i * 3]) * f; C[i * 3 + 1] += (N - C[i * 3 + 1]) * f; C[i * 3 + 2] += (L - C[i * 3 + 2]) * f;
      } }
    }
  };
  for (let k = 0; k < parts.length; k++) yield* lay(parts[k], work0[k], want[k], seen[k]); yield;
  // made small; what no triangle covered is the mean, and at the neck it runs out into the mean.  k: white hair on dark skin is ten times the mean, more
  // than the picture holds: then all of it is told from a lighter one (the corners' colour is the mean times k)
  const n2 = FACE.w * FACE.h, D = new Float32Array(n2 * 3), data = new Uint8ClampedArray(n2 * 4), mc = mean.map((c) => Math.max(0.004, c)), hist = new Uint32Array(64);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 3, f = Math.min(1, (H - 1 - y) / 14), q = C[o] >= 0; let m = 0; for (let e = 0; e < 3; e++) { D[o + e] = 1 + (q ? C[o + e] / mc[e] - 1 : 0) * f; m = Math.max(m, D[o + e]); } hist[Math.min(63, Math.floor(m * 2))]++; }
  let most = 63, sum = 0; while (most > 0 && (sum += hist[most]) < n2 * 0.01) most--; const k = Math.max(1, (most + 1) / 2 / 3.9); yield;
  for (let i = 0; i < n2; i++) { for (let e = 0; e < 3; e++) data[i * 4 + e] = BACK[Math.min(4096, Math.round((D[i * 3 + e] / k) * 1024))]; data[i * 4 + 3] = 255; }
  return { data, k, w: FACE.w, h: FACE.h, top, low, high, eye, cx, cz, big };
}
