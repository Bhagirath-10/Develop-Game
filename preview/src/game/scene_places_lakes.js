// The banks of the story's lakes (land/spec.js LAKES): reeds along the water, lotus in the shallows.  All one painted mesh, nothing to run into.
// The way from the place to the water stays open, so that who stands there has the water before him.
import * as THREE from 'three';
import { part } from './prop_plain.js';
import { bank, reeds } from './scene_places_mid.js';
const PAD = 0x55713a, PAD2 = 0x6b8444, PINK = 0xd98aa2, PALE = 0xefd3d6, HEART = 0xd9b04a, PI = Math.PI, rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
function lotus(Q, x, z, i) {
  const y = Q.sea + 0.03; for (let k = 0; k < 4; k++) { const a = k * 1.7 + i, r = 0.45 + 0.5 * rnd(i * 7 + k), w = 0.26 + 0.16 * rnd(i * 5 + k); part(Q.P, new THREE.CircleGeometry(w, 8, 0.2, PI * 2 - 0.4).rotateX(-PI / 2), k % 2 ? PAD : PAD2, x + Math.cos(a) * r, y + 0.004 * k, z + Math.sin(a) * r, 0, a, 0); }
  if (i % 3 === 1) return; const h = 0.16 + 0.2 * rnd(i * 3); Q.stick(PAD, [x, y - 0.3, z], [x, y + h, z], 0.014, 0.012, 3); part(Q.P, new THREE.SphereGeometry(0.045, 6, 4), HEART, x, y + h + 0.05, z);
  for (const [n, up, long, c] of [[7, 0.5, 0.17, PINK], [5, 1.05, 0.14, PALE]]) for (let k = 0; k < n; k++) { const a = k / n * 2 * PI + up; Q.stick(c, [x, y + h, z], [x + Math.cos(a) * long * Math.cos(up), y + h + long * Math.sin(up) + 0.02, z + Math.sin(a) * long * Math.cos(up)], 0.045, 0.008, 4); }
}
// from the place's middle: the edge of the water for every 2 m left and right, as far as `wide`; free: half the open way to it
const shoreOf = (wide, free) => (T) => bank(T, (Q) => {
  const R = []; let n = 0; for (const k of [-1, 1]) { let last = 0; for (let a = free; a < wide; a += 1.7) {
    let z = null; for (let q = last - 9; q < last + 10; q += 0.5) if (Q.y(k * a, q) < Q.sea + 0.06) { z = q; break; } if (z === null) break; last = z; n++;
    if (Math.sin(a * 0.42 + k) > -0.35) R.push([k * a, z - 0.3], [k * (a + 0.8), z + 0.8], [k * (a + 0.2), z + 1.8]);          // (in beds with gaps, not a hedge)
    for (const d of [4.2, 7.4]) if (rnd(n * 3 + d) < 0.5 && Q.y(k * a, z + d) < Q.sea - 0.2) lotus(Q, k * a + rnd(n) * 1.4, z + d + rnd(n + 9) * 2, n);
  } }
  for (const [x, d] of [[-3.4, 8], [2.6, 9.6], [4.8, 6.4], [-6, 11]]) if (Q.y(x, d) < Q.sea - 0.2) lotus(Q, x, d, Math.round(x * 10) + 90);
  reeds(Q, R);
}, 60);
// a bed of reeds: broad blades standing close, each a thin wedge from the ground up, dry ones among the green; r: half its length, along the shore of its ring
const BEDS = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 2 * PI + 0.3, d = i % 2 ? 4.4 : 2.7; return [Math.sin(a) * d, Math.cos(a) * d, i % 2 ? 100 : 72, i % 2 ? 1.7 : 1.05]; }), BLADE = [0x6f7d3c, 0x7c8a45, 0x5f6d33, 0x8f8a4a, 0x6f7d3c, 0xa89a55];
function bed(T, x, z, n, r) {
  const l = Math.hypot(x, z), ux = z / l, uz = -x / l, P = BLADE.map(() => []); for (let i = 0; i < n; i++) {
    const s = (i / (n - 1) * 2 - 1) * r + 0.12 * (rnd(i) - 0.5), o = (rnd(i * 3 + x) - 0.5) * 0.9 * Math.sqrt(Math.max(0.05, 1 - (s / r) ** 2 * 0.8)), a = x + ux * s + uz * o, b = z + uz * s - ux * o, y = T.y(a, b) - 0.06, h = 1.25 + 0.75 * rnd(i * 5 + z), w = 0.045 + 0.035 * rnd(i * 7), t = rnd(i * 11) * PI, c = Math.cos(t) * w, d = Math.sin(t) * w, lx = (rnd(i * 13) - 0.5) * 0.5, lz = (rnd(i * 17) - 0.5) * 0.5, m = [a + lx * 0.4, y + h * 0.62, b + lz * 0.4], e = [a + lx, y + h, b + lz], A = [a - c, y, b - d], B = [a + c, y, b + d], M = [m[0] - c * 0.8, m[1], m[2] - d * 0.8], N = [m[0] + c * 0.8, m[1], m[2] + d * 0.8];
    P[i % BLADE.length].push(...A, ...B, ...N, ...A, ...N, ...M, ...M, ...N, ...e, ...B, ...A, ...N, ...N, ...A, ...M, ...N, ...M, ...e);          // (both sides: the paint shows one)
  }
  P.forEach((Q, k) => { if (!Q.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.computeVertexNormals(); part(T.P, g, BLADE[k], 0, 0, 0); });
}
export const SETS_LAKES = {
  story_lake: { see: 150, keep: 200, make: shoreOf(48, 7) },
  story_pool: { see: 90, keep: 130, make: shoreOf(24, 5) },
  // the west side of Dvaipayana, where one lies hidden: beds of reeds round the place, thick from the ground to a man's shoulders; the ways between them stay free
  lake_reeds: { see: 130, keep: 180, make(T) { shoreOf(34, 3)(T); for (const [x, z, n, r] of BEDS) bed(T, x, z, n, r); } },
};
