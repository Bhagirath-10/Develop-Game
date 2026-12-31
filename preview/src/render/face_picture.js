// The face of the simple body.  From some metres on a person is one mesh in the mean colours of his parts (people.js farBody): his brows, lips, moustache,
// the edge of his hair were left out, a doll's face.  Here the whole head is painted once, when the body is read in, on a picture laid round it like a
// sleeve: his skin, the eyes, brows, lashes, beard and hair as the near body has them, each over the other as they lie.  It is the lower half of the one
// small picture the simple body has already (256 x 128 points of it), so no draw and no download is added.
//   facePicture(o)   o: { skin, eyes, over: [meshes, from the skin outwards], mean: the skin's mean colour, look: picture -> what can be drawn, gain(mesh) -> how bright }
//                    -> steps; at the end null or { data (RGBA, how far each point is from the mean times k, a quarter is that itself), k, w, h, at(x, y, z) -> [u, v] or null, top, low, eye, cx, cz, big }
import * as THREE from 'three';

// (size: 256 x 126 points of the simple body's picture; on the lightest step three quarters of it, there its memory is what it was without a face)
export const SIZES = { full: { w: 256, h: 126 }, low: { w: 192, h: 94 } }, OVER = 2;
const TO = new Float32Array(256).map((_, i) => { const x = i / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
const BACK = new Uint8ClampedArray(4097).map((_, i) => { const x = i / 4096; return 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055); });
// round the head: 0 to 1, the face in the middle and with the most room (u = 0.5 straight ahead)
const round = (x, z) => { const a = Math.atan2(x, z) / Math.PI, t = Math.abs(a); return 0.5 + 0.5 * Math.sign(a) * (1.6 * t - 0.6 * t * t); };

// a piece of a picture, no larger than it is needed, as numbers
function read(look, map, uv, tris, most) {
  const seen = look(map); if (!seen) return null; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const v of tris) { const x = uv.getX(v), y = map.flipY ? 1 - uv.getY(v) : uv.getY(v); a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }
  if (!(b > a) || !(d > c)) return null; if (b - a > 1 || a < 0 || b > 1) { a = 0; b = 1; } if (d - c > 1 || c < 0 || d > 1) { c = 0; d = 1; }
  const W = seen.width || seen.naturalWidth, H = seen.height || seen.naturalHeight, w = Math.max(4, Math.min(most, Math.ceil((b - a) * W))), h = Math.max(4, Math.min(most, Math.ceil((d - c) * H))), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  try { const g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(seen, a * W, c * H, (b - a) * W, (d - c) * H, 0, 0, w, h); const D = g.getImageData(0, 0, w, h).data; cv.width = cv.height = 0; return { D, w, h, a, c, ku: w / (b - a), kv: h / (d - c), whole: b - a >= 1 || d - c >= 1, flip: map.flipY }; } catch { return null; }
}
export function* facePicture({ size: FACE = SIZES.full, skin, eyes, over, mean, look, gain }) {
  const W = FACE.w * OVER, H = FACE.h * OVER, M = skin.bindMatrix, v = new THREE.Vector3(), bones = skin.skeleton.bones.map((b) => /spine\.?00[56]|head|face|jaw|(^|-)ear|eye/i.test((b.userData && b.userData.name) || b.name));
  const places = (o) => { const p = o.geometry.attributes.position, X = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(X, i * 3); return X; };
  // the head's measures: its top, the eyes, the axis it is laid round
  const X = places(skin), si = skin.geometry.attributes.skinIndex, sw = skin.geometry.attributes.skinWeight; let top = -1e9, z0 = 1e9, z1 = -1e9, cx = 0, n = 0, eye = 0, m = 0;
  for (let i = 0; i < X.length / 3; i++) { let k = 0; for (let e = 1; e < 4; e++) if (sw.getComponent(i, e) > sw.getComponent(i, k)) k = e; if (bones[si.getComponent(i, k)]) top = Math.max(top, X[i * 3 + 1]); } if (top < 0) return null; yield;
  if (eyes) { const E = places(eyes); for (let i = 1; i < E.length; i += 3) { eye += E[i]; m++; } eye /= m; } else eye = top - 0.125;
  for (let i = 0; i < X.length; i += 3) if (Math.abs(X[i + 1] - eye) < 0.03 && Math.abs(X[i]) < 0.12) { z0 = Math.min(z0, X[i + 2]); z1 = Math.max(z1, X[i + 2]); cx += X[i]; n++; } if (!n) return null; cx /= n;
  const big = Math.max(0.06, top - eye), cz = (z0 + z1) / 2 - 0.12 * big, high = top + 0.12 * big, low = eye - 1.5 * big, far = 1.25 * big;
  const at = (x, y, z) => { if (y < low || y > high + big || Math.hypot(x - cx, z - cz) > far + 0.4 * big) return null; return [round(x - cx, z - cz), Math.min(1, (high - y) / (high - low))]; };
  const strand = new Float32Array(W); { let r = 7; for (let i = 0; i < W; i++) { r = (r * 16807) % 2147483647; strand[i] = (r / 2147483647) * 0.5; } }          // (the hair begins strand by strand)
  const C = new Float32Array(W * H * 3).fill(-1), Z = new Float32Array(W * H).fill(-1); yield;
  // one mesh laid on: solid (the skin, the eyes: what is farthest out wins) or over what is there, as thick as its picture says
  const lay = function* (o, solid) {
    const g = o.geometry, P = o === skin ? X : places(o), I = g.index.array, uv = g.attributes.uv, mt = o.material, G = gain(o), al = !solid && g.attributes.color && g.attributes.color.itemSize === 4 ? g.attributes.color : null, cap = !solid && /_cap/i.test(mt.name || '') && !/plain/i.test(mt.name), tris = [], w = far * (solid ? 1 : 1.35), loose = !solid && /_cards/i.test(mt.name || '') && !/beard|moustache|brow|lash/i.test(o.name);          // (loose: a braid or a lock that hangs before the cheek is not painted on it)
    for (let t = 0; t < I.length; t += 3) { let ok = true; for (let k = 0; k < 3 && ok; k++) { const i = I[t + k] * 3; if (P[i + 1] < low - 0.02 || P[i + 1] > high + 0.6 * big || Math.hypot(P[i] - cx, P[i + 2] - cz) > w || (loose && P[i + 1] < eye - 0.1 * big && Math.abs(Math.atan2(P[i] - cx, P[i + 2] - cz)) < 1.75)) ok = false; } if (ok) tris.push(I[t], I[t + 1], I[t + 2]); }
    if (!tris.length) return; yield; const T = mt.map && uv ? read(look, mt.map, uv, tris, solid ? 384 : 192) : null; if (mt.map && !T && !solid) return; yield; let work = 0; const seen = [];
    for (let t = 0; t < tris.length; t += 3) {
      const q = [0, 1, 2].map((k) => { const i = tris[t + k]; if (seen[i]) return seen[i]; const x = P[i * 3] - cx, z = P[i * 3 + 2] - cz; return seen[i] = { u: round(x, z) * W, y: ((high - P[i * 3 + 1]) / (high - low)) * H, r: Math.hypot(x, z), a: uv ? uv.getX(i) : 0, b: uv ? (T && T.flip ? 1 - uv.getY(i) : uv.getY(i)) : 0, k: al ? al.getW(i) : 1 }; });
      if (Math.max(q[0].u, q[1].u, q[2].u) - Math.min(q[0].u, q[1].u, q[2].u) > W / 2) for (let k = 0; k < 3; k++) if (q[k].u < W / 2) q[k] = { ...q[k], u: q[k].u + W };
      const [A, B, D] = q, area = (B.u - A.u) * (D.y - A.y) - (D.u - A.u) * (B.y - A.y); if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.floor(Math.min(A.u, B.u, D.u)), x1 = Math.ceil(Math.max(A.u, B.u, D.u)), y0 = Math.max(0, Math.floor(Math.min(A.y, B.y, D.y))), y1 = Math.min(H - 1, Math.ceil(Math.max(A.y, B.y, D.y))); work += (x1 - x0 + 1) * (y1 - y0 + 1) + 12; if (work > 25000) { work = 0; yield; }
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, b = ((px - A.u) * (D.y - A.y) - (D.u - A.u) * (py - A.y)) / area, c = ((B.u - A.u) * (py - A.y) - (px - A.u) * (B.y - A.y)) / area, a = 1 - b - c; if (a < -1e-3 || b < -1e-3 || c < -1e-3) continue;
        const i = y * W + (x % W), r = a * A.r + b * B.r + c * D.r; if (solid ? r <= Z[i] : r < Z[i] - 0.004) continue; let R = G[0], N = G[1], L = G[2], f = al ? a * A.k + b * B.k + c * D.k : 1;
        if (T) { let s = (a * A.a + b * B.a + c * D.a - T.a), w2 = (a * A.b + b * B.b + c * D.b - T.c); if (T.whole) { s -= Math.floor(s); w2 -= Math.floor(w2); } const e = (Math.min(T.h - 1, Math.max(0, Math.floor(w2 * T.kv))) * T.w + Math.min(T.w - 1, Math.max(0, Math.floor(s * T.ku)))) * 4; R *= TO[T.D[e]]; N *= TO[T.D[e + 1]]; L *= TO[T.D[e + 2]]; f *= T.D[e + 3] / 255; }
        if (solid) { C[i * 3] = R; C[i * 3 + 1] = N; C[i * 3 + 2] = L; Z[i] = r; continue; } if (C[i * 3] < 0) continue; f = cap ? Math.min(1, Math.max(0, (al ? a * A.k + b * B.k + c * D.k : 1) * 2 - 1.05 + strand[x % W])) : mt.transparent ? Math.min(1, f * 1.4) : Math.min(1, Math.max(0, (f - 0.3) / 0.35)); if (f <= 0) continue;
        C[i * 3] += (R - C[i * 3]) * f; C[i * 3 + 1] += (N - C[i * 3 + 1]) * f; C[i * 3 + 2] += (L - C[i * 3 + 2]) * f;
      }
    }
  };
  yield* lay(skin, true); if (eyes) yield* lay(eyes, true); for (const o of over) yield* lay(o, false); yield;
  // made small; what no triangle covered is the mean, and at the neck it runs out into the mean.  k: white hair on dark skin is ten times the mean, more
  // than the picture holds: then all of it is told from a lighter one (the corners' colour is the mean times k)
  const n2 = FACE.w * FACE.h, D = new Float32Array(n2 * 3), data = new Uint8ClampedArray(n2 * 4), mc = [mean.r, mean.g, mean.b].map((c) => Math.max(0.004, c)), hist = new Uint32Array(64);
  for (let y = 0; y < FACE.h; y++) for (let x = 0; x < FACE.w; x++) { const s = [0, 0, 0]; let q = 0; for (let b = 0; b < OVER; b++) for (let a = 0; a < OVER; a++) { const i = ((y * OVER + b) * W + x * OVER + a) * 3; if (C[i] < 0) continue; q++; s[0] += C[i]; s[1] += C[i + 1]; s[2] += C[i + 2]; } const o = (y * FACE.w + x) * 3, f = Math.min(1, (FACE.h - 1 - y) / 14); let m = 0; for (let e = 0; e < 3; e++) { D[o + e] = 1 + (q ? s[e] / q / mc[e] - 1 : 0) * f; m = Math.max(m, D[o + e]); } hist[Math.min(63, Math.floor(m * 2))]++; }
  let most = 63, sum = 0; while (most > 0 && (sum += hist[most]) < n2 * 0.01) most--; const k = Math.max(1, (most + 1) / 2 / 3.9); yield;
  for (let i = 0; i < n2; i++) { for (let e = 0; e < 3; e++) data[i * 4 + e] = BACK[Math.min(4096, Math.round((D[i * 3 + e] / k) * 1024))]; data[i * 4 + 3] = 255; }
  return { data, k, w: FACE.w, h: FACE.h, at, top, low, high, eye, cx, cz, big };
}
