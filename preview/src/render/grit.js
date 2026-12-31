// What the earth and a wall are made of from near: one picture of 512 x 512 points over 1.1 m (a point every 2 mm, as fine as the phone's screen shows the
// ground 2.5 m from the eye), made here in code: nothing to download, 1.4 MB on the graphics card.  The photos of the ground have a point every 12 mm: under the hero each
// was 3 to 5 points of the screen wide, a smear.  phone.js (grain) lays this over them.  A weak phone (step 1) has it at half the size: 0.35 MB, a point every 4 mm; one of the
// weakest (step 2) none at all.
//   r  how light: sand, crumbs, small stones and the dark line at their foot, bits of straw (128: as it is)
//   g, b  how steep it is there, across and along (128: flat), for the light of the sun and the moon
//   a  the fine grit of a wall, without stones (128: as it is)
import * as THREE from 'three';

export const GRIT_M = 1.1;          // metres the picture is wide
export function gritData(N = 512, seed = 4711) {
  const Q = N / 512; let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const H = new Float32Array(N * N), L = new Float32Array(N * N), W = new Float32Array(N * N), M = N - 1;
  // soft unevenness, tiling: value noise of n cells
  const noise = (out, n, amp) => {
    const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd() - 0.5; const k = n / N;
    for (let y = 0; y < N; y++) {
      const fy = y * k, j = fy | 0, v = fy - j, sv = v * v * (3 - 2 * v), a = j * n, b = ((j + 1) % n) * n;
      for (let x = 0; x < N; x++) { const fx = x * k, i = fx | 0, u = fx - i, su = u * u * (3 - 2 * u), i1 = (i + 1) % n, p = g[a + i] + (g[a + i1] - g[a + i]) * su, q = g[b + i] + (g[b + i1] - g[b + i]) * su; out[y * N + x] += amp * (p + (q - p) * sv); }
    }
  };
  noise(H, 23, 3.2 * Q); noise(H, 64, 2.2 * Q); noise(H, N < 512 ? 99 : 140, 1.1 * Q); noise(L, 9, 0.1); noise(L, 51, 0.16); noise(L, N < 512 ? 128 : 170, 0.22);
  noise(W, 24, 0.22); noise(W, 128, 0.44); if (N > 256) noise(W, 256, 0.5);
  for (let i = 0; i < N * N; i++) { const r = rnd() - 0.5; L[i] += r * 0.16; H[i] += r * 0.5 * Q; }
  // a stone: a flattened, uneven dome (heights in points of the picture), its own colour, the shade at its foot
  const stone = (cx, cy, r, high, tone) => {
    const R = Math.ceil(r * 1.5), ca = Math.cos(cx), sa = Math.sin(cx), sq = 0.65 + 0.35 * rnd(), w1 = rnd() * 6.28, bump = 0.1 + 0.16 * rnd();
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const p = (x * ca + y * sa) / r, q = (y * ca - x * sa) / (r * sq), d = Math.sqrt(p * p + q * q) * (1 + bump * Math.cos(3 * Math.atan2(q, p) + w1)); if (d > 1.45) continue;
      const i = ((cy + y) & M) * N + ((cx + x) & M);
      if (d < 1) { const h = high * Math.sqrt(1 - d * d); if (h > 0.15 * high) H[i] = Math.max(H[i], H[i] * 0.3 + h); L[i] = L[i] * 0.5 + tone * (1 - 0.35 * d * d * d); } else L[i] -= 0.85 * (1.45 - d) * Math.min(1, r / Q / 5);
    }
  };
  for (let k = 0; k < 1700; k++) stone(rnd() * N | 0, rnd() * N | 0, Math.max(0.8, Q * (1.5 + 2.4 * rnd() * rnd())), 1.7 * Q, rnd() < 0.5 ? 0.25 + 0.35 * rnd() : -0.2 - 0.3 * rnd());          // crumbs of 6 to 16 mm
  for (let k = 0; k < 190; k++) { const r = Q * (4 + 7.5 * rnd() * rnd() * rnd()); stone(rnd() * N | 0, rnd() * N | 0, r, r * 0.6, rnd() < 0.6 ? 0.22 + 0.38 * rnd() : -0.12 - 0.25 * rnd()); }          // small stones of 2 to 5 cm
  // bits of dry straw and grass, 2 to 6 cm long and 2 mm wide
  for (let k = 0; k < 130; k++) { let x = rnd() * N, y = rnd() * N, a = rnd() * 6.28; const n = Q * (9 + 20 * rnd()), t = rnd() < 0.7 ? 0.45 + 0.3 * rnd() : -0.45, bend = ((rnd() - 0.5) * 0.06) / Q; for (let q = 0; q < n; q++) { const i = ((y | 0) & M) * N + ((x | 0) & M); L[i] = t; H[i] += 1.2 * Q; const j = (((y + 1) | 0) & M) * N + ((x | 0) & M); L[j] = Math.min(L[j], L[j] - 0.25); x += Math.cos(a); y += Math.sin(a); a += bend; } }
  const d = new Uint8Array(N * N * 4), c = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  let ml = 0; for (let i = 0; i < N * N; i++) ml += L[i]; ml /= N * N;          // (lighter and darker by the same: the ground keeps its colour far off)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, q = i * 4, sx = H[y * N + ((x + 1) & M)] - H[y * N + ((x - 1) & M)], sy = H[((y + 1) & M) * N + x] - H[((y - 1) & M) * N + x];
    d[q] = c(128 + 127 * (L[i] - ml)); d[q + 1] = c(128 + 32 * sx); d[q + 2] = c(128 + 32 * sy); d[q + 3] = c(128 + 127 * W[i]);
  }
  return d;
}
let tex = null;
export function gritPicture(aniso = 4, N = 512) {
  if (tex) return tex;
  tex = new THREE.DataTexture(gritData(N), N, N, THREE.RGBAFormat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = aniso; tex.name = 'grit'; tex.needsUpdate = true; tex.clone = () => tex;
  return tex;
}
