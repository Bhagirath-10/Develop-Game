// Small deterministic noise for the land (src/land): the same numbers on every device, in the page and in the land
// worker (no three.js here).  Coordinates are plain numbers (km or metres, the caller's scale).
export function hash2(ix, iy, seed = 0) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// value noise 0..1, smooth: a fixed table of 1024 values read through a permutation (much cheaper than hashing
// every corner); `seed` picks another stretch of the table
const NT = 1024, VAL = new Float32Array(NT), PERM = new Uint16Array(NT * 2);
{ let s = 1234567; const R = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
  for (let i = 0; i < NT; i++) { VAL[i] = R(); PERM[i] = i; }
  for (let i = NT - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = PERM[i]; PERM[i] = PERM[j]; PERM[j] = t; }
  for (let i = 0; i < NT; i++) PERM[NT + i] = PERM[i]; }
export function vnoise(x, y, seed = 0) {
  const fx0 = Math.floor(x), fy0 = Math.floor(y), fx = x - fx0, fy = y - fy0;
  const ix = (fx0 + seed * 101) & 1023, iy = (fy0 + seed * 59) & 1023, ix1 = (ix + 1) & 1023;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const py = PERM[iy], py1 = PERM[(iy + 1) & 1023];
  const a = VAL[PERM[ix + py]], b = VAL[PERM[ix1 + py]], c = VAL[PERM[ix + py1]], d = VAL[PERM[ix1 + py1]];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// fractal sum 0..1 (octaves of half the size and half the weight)
export function fbm(x, y, oct = 4, seed = 0) {
  let s = 0, a = 1, w = 0;
  for (let o = 0; o < oct; o++) { s += a * vnoise(x, y, seed + o * 31); w += a; a *= 0.5; const nx = (x * 0.8 - y * 0.6) * 2.03 + 17.1; y = (x * 0.6 + y * 0.8) * 2.03 - 9.7; x = nx; }
  return s / w;
}
// ridged fractal 0..1: sharp crests (hills and mountain ranges)
export function ridged(x, y, oct = 4, seed = 0) {
  let s = 0, a = 1, w = 0, prev = 1;
  for (let o = 0; o < oct; o++) {
    let n = 1 - Math.abs(vnoise(x, y, seed + o * 57) * 2 - 1); n *= n;
    s += a * n * prev; w += a; prev = Math.min(1, n * 1.6); a *= 0.5; const nx = (x * 0.8 - y * 0.6) * 2.1 + 5.3; y = (x * 0.6 + y * 0.8) * 2.1 + 11.9; x = nx;
  }
  return s / w;
}
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
