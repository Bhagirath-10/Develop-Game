// What skin, cloth and leather are made of from near: one picture for all people, made here in code (nothing to download); people_look.js reads it.
// 512 x 512 points (1.4 MB on the graphics card); a weak phone (step 1) 256 (0.35 MB), one of the weakest (step 2) 128 (0.09 MB): the same points for a pore and for a
// thread, only that the picture is over sooner and begins again (people_look.js LOOK.z).
//   r, g  how steep the skin is there, across and along (128: flat): a net of fine lines, the pores where they meet
//   b     how light: the lines and the pores a little darker (128: as it is).  Leather has the same grain, larger
//   a     a weave: one thread over, one under, each of its own thickness and lightness, as spun by hand (128: as it is)
const CELL_PX = 14, THREAD_PX = 8;          // points between two lines of the skin; points a thread is wide
export function skinData(N = 512, seed = 1931) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, d = new Uint8Array(N * N * 4), H = new Float32Array(N * N), M = N - 1, c = (v) => (v < 0 ? 0 : v > 255 ? 255 : v), S = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // the net: each point's nearest and second nearest of a loose grid of middles; where the two are equally far runs a line
  const G = Math.round(N / CELL_PX), q = N / G, X = new Float32Array(G * G), Y = new Float32Array(G * G), T = new Float32Array(G * G); for (let i = 0; i < G * G; i++) { X[i] = rnd(); Y[i] = rnd(); T[i] = rnd(); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / q, v = y / q, i = u | 0, j = v | 0; let a = 9, b = 9, k = 0;
    for (let n = -1; n < 2; n++) for (let m = -1; m < 2; m++) { const o = ((j + n + G) % G) * G + ((i + m + G) % G), e = i + m + X[o] - u, f = j + n + Y[o] - v, r = e * e + f * f; if (r < a) { b = a; a = r; k = o; } else if (r < b) b = r; }
    const line = 1 - S(0, 0.26, Math.sqrt(b) - Math.sqrt(a)); H[y * N + x] = 0.16 * (T[k] - 0.5) - (0.35 + 0.65 * T[(k + 7) % (G * G)]) * line * 0.8;
  }
  // pores: small round pits, every second or third of the net's middles has none
  for (let n = 0; n < G * G * 0.8; n++) { const x = rnd() * N | 0, y = rnd() * N | 0, r = 1.3 + 1.7 * rnd(), R = 5, deep = 0.5 + 0.7 * rnd(); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const e = (i * i + j * j) / (r * r); if (e < 5) H[((y + j) & M) * N + ((x + i) & M)] -= deep * Math.exp(-e); } }
  let mean = 0; for (let i = 0; i < N * N; i++) { H[i] += 0.12 * (rnd() - 0.5); mean += H[i]; } mean /= N * N;
  // the weave: warp along v, weft along u
  const W = N / THREAD_PX, own = (n) => Array.from({ length: n }, () => rnd()), bands = (r) => r.map((x, i) => 0.7 * x + 0.3 * r[i & ~1]), A = bands(own(W)), B = bands(own(W)), wob = own(W * 8), at = (k, t) => { const f = t * 8, i = f | 0, r = f - i, o = (k * 11) % W; return wob[(o * 8 + i) % wob.length] * (1 - r) + wob[(o * 8 + ((i + 1) % 8)) % wob.length] * r; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (x / THREAD_PX) | 0, j = (y / THREAD_PX) | 0, u = (x + 0.5) / THREAD_PX - i - 0.5, v = (y + 0.5) / THREAD_PX - j - 0.5, over = (i + j) & 1;
    const p = over ? u : v, l = over ? v : u, thick = 0.36 + 0.16 * (over ? at(i, y / N) : at(j + 3, x / N)), round = Math.max(0, 1 - (p / thick) ** 2), h = Math.sqrt(round) * (0.62 + 0.38 * Math.cos(l * 2.9)), slub = 0.32 * (A[i] - 0.5) * (0.6 + 0.8 * at(i, y / N)) + 0.32 * (B[j] - 0.5) * (0.6 + 0.8 * at(j + 3, x / N));          // (slub: thicker and lighter threads run through as fine streaks, seen from further than a single thread)
    const k = y * N + x, o = k * 4, e = y * N, sx = H[e + ((x + 1) & M)] - H[e + ((x - 1) & M)], sy = H[((y + 1) & M) * N + x] - H[((y - 1) & M) * N + x];
    d[o] = c(128 + 150 * sx); d[o + 1] = c(128 + 150 * sy); d[o + 2] = c(128 + 80 * (H[k] - mean)); d[o + 3] = c(255 * (0.13 + 0.55 * h + slub));
  }
  // (as light as it is dark: cloth keeps its colour far off)
  let w = 0; for (let k = 3; k < d.length; k += 4) w += d[k]; w = 128 - w / (N * N); for (let k = 3; k < d.length; k += 4) d[k] = c(d[k] + w); return d;
}
