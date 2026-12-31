// Every sound of the page is made here in code: noise, oscillators, plucked strings and filters written into plain
// Float32Arrays (no sound files, nothing fetched).  audio.js turns them into AudioBuffers once, on first use or in
// small jobs after the first key press, and plays them many times.  Each recipe is seeded, so a sound is the same on
// every run; variants (i = 0, 1, 2 ...) differ a little so steps and calls do not repeat exactly.
export const SR = 32000;                 // sample rate of most made buffers (the context plays them at its own rate)
let sr = SR;                             // the rate a recipe is being made at (RECIPES[name].rate: lower for dull sounds, cheaper)
export function withRate(rate, fn) { const old = sr; sr = rate; try { return fn(); } finally { sr = old; } }
const TAU = Math.PI * 2;
const N = (s) => Math.max(1, Math.round(s * sr));

// small seeded random numbers (mulberry32)
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const between = (r, a, b) => a + (b - a) * r();

// a sine table (faster than Math.sin in the long additive loops)
const TS = 4096, TAB = new Float32Array(TS + 1);
for (let i = 0; i <= TS; i++) TAB[i] = Math.sin((i / TS) * TAU);
const sinc = (ph) => { const x = (ph - Math.floor(ph)) * TS, i = x | 0; return TAB[i] + (TAB[i + 1] - TAB[i]) * (x - i); };   // ph in cycles

// ---------------------------------------------------------------- filters
// RBJ biquad: 'lp' low pass, 'hp' high pass, 'bp' band pass (0 dB at the centre)
export class Biquad {
  constructor(type, f, q = 0.707) { this.z1 = 0; this.z2 = 0; this.type = type; this.set(f, q); }
  set(f, q = this.q) {
    this.q = q;
    const w = TAU * Math.min(Math.max(f, 10), sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    let b0, b1, b2;
    if (this.type === 'lp') { b1 = (1 - c) / a0; b0 = b2 = b1 / 2; }
    else if (this.type === 'hp') { b1 = -(1 + c) / a0; b0 = b2 = (1 + c) / 2 / a0; }
    else { b0 = al / a0; b1 = 0; b2 = -al / a0; }
    this.b0 = b0; this.b1 = b1; this.b2 = b2; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0;
    return this;
  }
  x(v) { const y = this.b0 * v + this.z1; this.z1 = this.b1 * v - this.a1 * y + this.z2; this.z2 = this.b2 * v - this.a2 * y; return y; }
  run(a, from = 0, to = a.length) { for (let i = from; i < to; i++) a[i] = this.x(a[i]); return a; }
}
const filt = (a, type, f, q) => new Biquad(type, f, q).run(a);
// a band of resonances (wood, skin, metal) excited by the signal a: the sum of band passes
function resonate(a, modes, out = new Float32Array(a.length)) {
  for (const [f, q, g] of modes) { const b = new Biquad('bp', f, q); for (let i = 0; i < a.length; i++) out[i] += g * b.x(a[i]); }
  return out;
}

// ---------------------------------------------------------------- sources
function white(n, r) { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = r() * 2 - 1; return a; }
function pink(n, r) {          // Paul Kellet's economy pink noise
  const a = new Float32Array(n); let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) { const w = r() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; a[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
  return a;
}
function brown(n, r) { const a = new Float32Array(n); let y = 0; for (let i = 0; i < n; i++) { y = 0.996 * y + (r() * 2 - 1) * 0.06; a[i] = y; } return a; }
// sparse clicks (grit, straw, crackle): `rate` per second inside [t0, t1], each a single sample of random size
function grains(a, r, t0, t1, rate, amp = 1, shape = null) {
  const i0 = N(t0), i1 = Math.min(a.length, N(t1)); const p = rate / sr;
  for (let i = i0; i < i1; i++) if (r() < p) { const u = (i - i0) / Math.max(1, i1 - i0); a[i] += (r() * 2 - 1) * amp * (shape ? shape(u) : 1); }
  return a;
}

// envelope helpers (u: 0..1 over the sound, t: seconds)
const decay = (t, tau) => Math.exp(-t / tau);
const ad = (t, att, tau) => (t < att ? t / att : Math.exp(-(t - att) / tau));
const smooth = (u) => u * u * (3 - 2 * u);
const bell = (u) => Math.sin(Math.PI * Math.min(1, Math.max(0, u)));

// add a tone with a pitch curve f(u) and loudness g(u) (u 0..1), harmonics h = [1, h2, h3 ...], into a from t0 seconds
function tone(a, t0, dur, f, g, h = [1], jitter = 0, r = null) {
  const i0 = N(t0), n = Math.min(N(dur), a.length - i0); let ph = 0, jit = 0;
  for (let k = 0; k < n; k++) {
    const u = k / n; if (jitter && r && (k & 63) === 0) jit = (r() * 2 - 1) * jitter;
    ph += (f(u) * (1 + jit)) / sr;
    let s = 0; for (let j = 0; j < h.length; j++) if (h[j]) s += h[j] * sinc(ph * (j + 1));
    a[i0 + k] += s * g(u);
  }
  return a;
}
// a buzzy voice (glottis, syrinx): harmonics 1..H with 1/k^tilt, pitch f(u), loudness g(u), small jitter in pitch
function voice(dur, f, g, { H = 16, tilt = 1, jitter = 0.01, shimmer = 0, r }) {
  const a = new Float32Array(N(dur)); const n = a.length; let ph = 0, jit = 0, sh = 1;
  const amps = []; for (let k = 1; k <= H; k++) amps.push(1 / k ** tilt);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if ((i & 31) === 0) { jit = jit * 0.6 + (r() * 2 - 1) * jitter * 0.4; if (shimmer) sh = 1 - shimmer * r(); }
    const fi = f(u) * (1 + jit); ph += fi / sr;
    let s = 0; const top = Math.min(H, Math.floor(sr * 0.45 / Math.max(fi, 1)));
    for (let k = 0; k < top; k++) s += amps[k] * sinc(ph * (k + 1));
    a[i] = s * g(u) * sh;
  }
  return a;
}
// band passes that move with time: formants [[f(u), q, gain] ...], updated every 64 samples
function formants(a, list) {
  const out = new Float32Array(a.length);
  for (const [fu, q, gain] of list) {
    const b = new Biquad('bp', fu(0), q);
    for (let i = 0; i < a.length; i++) { if ((i & 63) === 0) b.set(fu(i / a.length), q); out[i] += gain * b.x(a[i]); }
  }
  return out;
}
// Karplus-Strong plucked string: freq, seconds, decay per period (0.99 .. 0.9995), brightness of the pluck 0..1
function pluck(a, t0, freq, dur, { fb = 0.996, bright = 0.6, gain = 1, r }) {
  const L = Math.max(2, Math.round(sr / freq)); const line = new Float32Array(L);
  let lp = 0; for (let i = 0; i < L; i++) { lp += (r() * 2 - 1 - lp) * (0.15 + 0.85 * bright); line[i] = lp; }
  const i0 = N(t0), n = Math.min(N(dur), a.length - i0); let p = 0, prev = 0;
  for (let k = 0; k < n; k++) {
    const cur = line[p]; const y = fb * 0.5 * (cur + prev); prev = cur; line[p] = y; p = (p + 1) % L;
    a[i0 + k] += cur * gain * (k < 32 ? k / 32 : 1);
  }
  return a;
}
// struck metal or wood: inharmonic modes [[ratio, amp, tau s] ...] on f, plus a short click
function strike(a, t0, f, modes, gain = 1, r = null, click = 0.3) {
  const i0 = N(t0);
  for (const [ratio, amp, tau] of modes) {
    const fr = f * ratio; if (fr > sr * 0.45) continue;
    const n = Math.min(N(tau * 6), a.length - i0), ph0 = r ? r() : 0;
    for (let k = 0; k < n; k++) { const t = k / sr; a[i0 + k] += gain * amp * Math.exp(-t / tau) * sinc(ph0 + fr * t) * (k < 24 ? k / 24 : 1); }
  }
  if (click && r) for (let k = 0; k < N(0.004) && i0 + k < a.length; k++) a[i0 + k] += gain * click * (r() * 2 - 1) * (1 - k / N(0.004));
  return a;
}

// ---------------------------------------------------------------- finishing
function norm(a, peak = 0.9) { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i])); if (m > 0) { const k = peak / m; for (let i = 0; i < a.length; i++) a[i] *= k; } return a; }
// fade the last ms (no click when a sound is cut by its length)
function tail(a, ms = 12) { const n = Math.min(a.length, N(ms / 1000)); for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; return a; }
// a seamless loop of length L from a sound of length L + X: the extra end is crossfaded into the start
function loop(a, L) {
  const X = a.length - L, out = a.slice(0, L);
  for (let i = 0; i < X; i++) { const w = i / X; out[i] = a[L + i] * Math.cos(w * Math.PI / 2) + a[i] * Math.sin(w * Math.PI / 2); }
  return out;
}
// a slow movement that repeats exactly over the loop (whole cycles): 0..1
function periodic(L, r, cycles = [1, 2, 3, 5], depth = 1) {
  const ph = cycles.map(() => r()), amp = cycles.map((c) => (0.5 + r()) / c ** 0.6); const s = amp.reduce((x, y) => x + y, 0);
  const out = new Float32Array(L);
  for (let i = 0; i < L; i++) { let v = 0; for (let j = 0; j < cycles.length; j++) v += amp[j] * Math.sin(TAU * (cycles[j] * i / L + ph[j])); out[i] = 0.5 + 0.5 * depth * v / s; }
  return out;
}
// add a one-shot into a loop of length L, wrapping its end round to the start (so the loop stays seamless)
function addWrapped(loopA, src, at) { const L = loopA.length; for (let i = 0; i < src.length; i++) loopA[(at + i) % L] += src[i]; }

// ================================================================ the recipes
// ---------------------------------------------------------------- footsteps (barefoot: the hero and the people wear no shoes)
// kinds: grass, dirt (trodden earth), packed (roads, yards), sand, stone (platforms, steps, brick), water (shallows), wood
function step(kind, i) {
  const r = rng(101 + i * 17 + kind.charCodeAt(0) * 3 + kind.length);
  const a = new Float32Array(N(0.34));
  const heel = new Float32Array(a.length), toeAt = between(r, 0.055, 0.085);
  // heel: a low soft thump of the body's weight landing, then the ball of the foot a moment later
  const thump = { grass: 0.8, dirt: 1, packed: 1, sand: 0.75, stone: 0.9, water: 0.5, wood: 0.9 }[kind];
  const lpF = { grass: 240, dirt: 300, packed: 360, sand: 220, stone: 420, water: 300, wood: 380 }[kind];
  const n0 = white(a.length, r);
  for (let k = 0; k < a.length; k++) {
    const t = k / sr;
    heel[k] = n0[k] * (ad(t, 0.004, 0.028) + 0.55 * (t > toeAt ? ad(t - toeAt, 0.003, 0.022) : 0));
  }
  filt(heel, 'lp', lpF, 0.9); filt(heel, 'lp', lpF * 1.3, 0.7);
  for (let k = 0; k < a.length; k++) a[k] += heel[k] * 3.2 * thump;
  const tf = between(r, 62, 80);
  tone(a, 0, 0.09, (u) => tf * (1 - 0.3 * u), (u) => 0.35 * thump * decay(u * 0.09, 0.022));
  // skin on a hard floor: a short pat
  const pat = { grass: 0.05, dirt: 0.25, packed: 0.45, sand: 0.08, stone: 0.8, water: 0, wood: 0.55 }[kind];
  if (pat) {
    const p = white(N(0.03), r); for (let k = 0; k < p.length; k++) p[k] *= decay(k / sr, 0.004);
    filt(p, 'bp', between(r, 1300, 2200), 0.9);
    for (let k = 0; k < p.length; k++) { a[k] += p[k] * pat * 1.6; const j = k + N(toeAt); if (j < a.length) a[j] += p[k] * pat * 0.8; }
  }
  // grit under the sole
  const grit = { grass: 0.15, dirt: 0.9, packed: 0.55, sand: 0.7, stone: 0.35, water: 0, wood: 0 }[kind];
  if (grit) {
    const g = new Float32Array(a.length);
    grains(g, r, 0.004, kind === 'sand' ? 0.16 : 0.11, kind === 'sand' ? 2200 : 1400, 1, (u) => 1 - u);
    filt(g, 'bp', kind === 'sand' ? 1800 : between(r, 2600, 3600), 0.8);
    for (let k = 0; k < a.length; k++) a[k] += g[k] * grit * 1.4;
  }
  // grass and leaves brushed by the foot
  if (kind === 'grass') {
    const s = white(a.length, r); const flutter = white(a.length, r); filt(flutter, 'lp', 90, 0.7);
    for (let k = 0; k < a.length; k++) { const t = k / sr; s[k] *= ad(t, 0.03, 0.06) * (0.4 + 2.5 * Math.abs(flutter[k])); }
    filt(s, 'hp', 2600, 0.7); filt(s, 'lp', 7000, 0.7);
    for (let k = 0; k < a.length; k++) a[k] += s[k] * 0.35;
  }
  // a hollow board
  if (kind === 'wood') { const x = new Float32Array(a.length); x[0] = 1; x[N(toeAt)] = 0.5; resonate(x, [[185, 12, 0.7], [410, 14, 0.5], [770, 16, 0.3]], a); }
  // water: a splash and a few bubbles
  if (kind === 'water') {
    const s = white(a.length, r);
    for (let k = 0; k < a.length; k++) { const t = k / sr; s[k] *= ad(t, 0.012, 0.07) * (0.6 + 0.4 * r()); }
    filt(s, 'bp', between(r, 900, 1500), 0.6);
    for (let k = 0; k < a.length; k++) a[k] += s[k] * 1.6;
    for (let b = 0; b < 4; b++) { const f0 = between(r, 500, 1300), t0 = between(r, 0.03, 0.18); tone(a, t0, 0.05, (u) => f0 * (1 + 1.5 * u), (u) => 0.12 * decay(u * 0.05, 0.012)); }
  }
  return tail(norm(a, 0.9));
}

// ---------------------------------------------------------------- the bow and arrows
function bowDraw(i) {           // bamboo and horn creaking under the pull, the string stretching
  const r = rng(201 + i), a = new Float32Array(N(0.95)), x = new Float32Array(a.length);
  let t = 0.03;
  while (t < 0.85) { const u = t / 0.85; x[N(t)] += (0.3 + 0.7 * r()) * (0.4 + 0.6 * u); t += 1 / (16 + 48 * u + 10 * r()); }
  resonate(x, [[between(r, 380, 460), 9, 1], [between(r, 980, 1150), 11, 0.7], [between(r, 2100, 2500), 8, 0.35], [180, 5, 0.4]], a);
  const s = white(a.length, r); filt(s, 'bp', 3200, 1.2);
  for (let k = 0; k < a.length; k++) { const u = k / a.length; a[k] += s[k] * 0.05 * smooth(u); a[k] *= u > 0.9 ? (1 - u) / 0.1 : 1; }
  return norm(a, 0.8);
}
function bowRelease(i) {        // the string slaps the bracer, the limbs snap back, a short twang
  const r = rng(211 + i), a = new Float32Array(N(0.7));
  pluck(a, 0, between(r, 88, 100), 0.6, { fb: 0.982, bright: 0.9, gain: 0.9, r });
  tone(a, 0, 0.12, (u) => 72 - 20 * u, (u) => 0.8 * decay(u * 0.12, 0.03));
  const s = white(N(0.03), r); for (let k = 0; k < s.length; k++) s[k] *= decay(k / sr, 0.005); filt(s, 'bp', 1500, 0.8);
  for (let k = 0; k < s.length; k++) a[k] += s[k] * 1.5;
  filt(a, 'lp', 5000, 0.7);
  return tail(norm(a, 0.9));
}
function whoosh(i) {            // the arrow cuts the air (the feathers flutter)
  const r = rng(221 + i), a = white(N(0.5), r), b = new Biquad('bp', 1400, 1.4);
  for (let k = 0; k < a.length; k++) {
    const u = k / a.length; if ((k & 31) === 0) b.set(1500 - 850 * u, 1.4);
    a[k] = b.x(a[k]) * ad(u * 0.5, 0.03, 0.14) * (1 + 0.25 * Math.sin(TAU * 38 * k / sr));
  }
  return tail(norm(a, 0.7));
}
function thrum(a, t0, f, gain, tau, r) {   // a stuck shaft quivering
  tone(a, t0, tau * 5, (u) => f * (1 - 0.05 * u), (u) => gain * decay(u * tau * 5, tau) * (0.6 + 0.4 * Math.sin(TAU * u * tau * 5 * 22)), [1, 0.3], 0, r);
}
function hit(kind, i) {
  const r = rng(231 + i + kind.length * 11), a = new Float32Array(N(0.7));
  const thud = white(N(0.08), r); for (let k = 0; k < thud.length; k++) thud[k] *= ad(k / sr, 0.002, 0.018);
  filt(thud, 'lp', kind === 'body' ? 220 : kind === 'straw' ? 320 : 260, 1);
  for (let k = 0; k < thud.length; k++) a[k] += thud[k] * 4;
  if (kind === 'straw') {
    grains(a, r, 0.002, 0.12, 2600, 0.8, (u) => 1 - u);
    thrum(a, 0.01, between(r, 110, 140), 0.1, 0.08, r);
  } else if (kind === 'wood') {
    const x = new Float32Array(a.length); x[0] = 1; x[3] = -0.6;
    resonate(x, [[between(r, 320, 360), 18, 1], [between(r, 780, 840), 20, 0.7], [1520, 16, 0.4], [2650, 14, 0.25]], a);
    thrum(a, 0.005, between(r, 130, 160), 0.25, 0.1, r);
  } else if (kind === 'ground') {
    grains(a, r, 0.003, 0.09, 1600, 0.5, (u) => 1 - u);
    thrum(a, 0.01, between(r, 100, 130), 0.06, 0.06, r);
  } else if (kind === 'body') {
    const c = white(N(0.05), r); filt(c, 'bp', 700, 1); for (let k = 0; k < c.length; k++) a[k] += c[k] * decay(k / sr, 0.01) * 0.5;
  }
  filt(a, 'lp', 6500, 0.7);
  return tail(norm(a, 0.9));
}

// ---------------------------------------------------------------- the menus and the mission (stingers)
function uiSound(name) {
  const r = rng(301 + name.length * 13 + name.charCodeAt(0));
  if (name === 'move' || name === 'tick') {          // a soft wooden tick
    const a = new Float32Array(N(0.09)); const f = name === 'move' ? 940 : 1180;
    strike(a, 0, f, [[1, 1, 0.018], [3.9, 0.35, 0.008], [2.7, 0.2, 0.01]], 1, r, 0.15);
    filt(a, 'lp', 4000, 0.7); return tail(norm(a, 0.5));
  }
  if (name === 'confirm' || name === 'back') {       // two soft plucks of a string, up (choose) or down (back)
    const a = new Float32Array(N(0.9)); const [f1, f2] = name === 'confirm' ? [277.2, 415.3] : [415.3, 277.2];
    pluck(a, 0, f1 * 2, 0.8, { fb: 0.994, bright: 0.45, gain: 0.7, r }); pluck(a, 0.075, f2 * 2, 0.8, { fb: 0.994, bright: 0.45, gain: 0.9, r });
    filt(a, 'lp', 3500, 0.7); return tail(norm(a, name === 'confirm' ? 0.55 : 0.45), 80);
  }
  if (name === 'pause' || name === 'resume') {       // a low pluck (the tanpura's Sa)
    const a = new Float32Array(N(1.4)); pluck(a, 0, name === 'pause' ? 138.6 : 207.6, 1.4, { fb: 0.997, bright: 0.3, gain: 1, r });
    filt(a, 'lp', 1800, 0.7); return tail(norm(a, 0.45), 200);
  }
  if (name === 'objective' || name === 'pickup') {   // manjira: two small cymbals touched together
    const a = new Float32Array(N(name === 'pickup' ? 0.5 : 1.6)); const g = name === 'pickup' ? 0.4 : 1;
    const m = [[1, 1, 0.5], [1.42, 0.6, 0.35], [2.13, 0.5, 0.25], [2.76, 0.35, 0.18], [3.67, 0.25, 0.1]];
    strike(a, 0, name === 'pickup' ? 2600 : 2100, m, g, r, 0.2); if (name === 'objective') strike(a, 0.018, 2135, m, 0.7, r, 0.1);
    return tail(norm(a, name === 'pickup' ? 0.3 : 0.5), 100);
  }
  if (name === 'start') {                            // the conch (shankha) sounded for the start of a deed
    const a = new Float32Array(N(2.8));
    const v = voice(2.5, (u) => 340 * (0.96 + 0.05 * smooth(Math.min(1, u * 3))) * (1 - 0.03 * Math.max(0, u - 0.8)), (u) => smooth(Math.min(1, u * 4)) * (u > 0.75 ? (1 - u) / 0.25 : 1), { H: 14, tilt: 0.9, jitter: 0.004, r });
    const b = white(v.length, r); filt(b, 'bp', 1200, 0.8); for (let k = 0; k < v.length; k++) v[k] += b[k] * 0.15 * (k / v.length < 0.2 ? 1 : 0.4);
    const f = formants(v, [[() => 700, 4, 1], [() => 1250, 5, 0.8], [() => 2600, 6, 0.25]]);
    for (let k = 0; k < f.length; k++) a[k] += f[k];
    pluck(a, 0, 138.6, 2.7, { fb: 0.998, bright: 0.3, gain: 0.25, r });
    return tail(norm(a, 0.7), 150);
  }
  if (name === 'passed') {                           // a rising run on a plucked string, then a temple bell
    const a = new Float32Array(N(3.6));
    [277.2, 311.1, 349.2, 415.3, 466.2, 554.4].forEach((f, k) => pluck(a, k * 0.11, f, 2.2, { fb: 0.996, bright: 0.55, gain: 0.6 + k * 0.06, r }));
    strike(a, 0.7, 554.4, [[1, 1, 1.4], [2.0, 0.5, 0.9], [2.98, 0.35, 0.6], [4.2, 0.2, 0.4], [5.4, 0.12, 0.3]], 0.9, r, 0.2);
    tone(a, 0.7, 0.8, (u) => 95 + 30 * smooth(Math.min(1, u * 4)), (u) => 0.5 * decay(u * 0.8, 0.25));
    filt(a, 'lp', 6000, 0.7); return tail(norm(a, 0.7), 200);
  }
  if (name === 'failed') {                           // a slow fall on low strings, a dull drum
    const a = new Float32Array(N(3.2));
    [415.3, 369.9, 329.6, 277.2].forEach((f, k) => pluck(a, k * 0.24, f / 2, 2.4, { fb: 0.995, bright: 0.35, gain: 0.8, r }));
    tone(a, 0.95, 1.2, (u) => 110 - 35 * u, (u) => 0.7 * decay(u * 1.2, 0.35));
    filt(a, 'lp', 2600, 0.7); return tail(norm(a, 0.65), 200);
  }
  return new Float32Array(N(0.05));
}

// ---------------------------------------------------------------- birds (one-shots placed in the trees round the listener)
function koel(i) {              // the Asian koel: ku-OO, ku-OO ... each call a little higher and quicker
  const r = rng(401 + i), calls = 4 + Math.floor(r() * 3), a = new Float32Array(N(6.5));
  let t = 0.05; const base = between(r, 560, 640);
  for (let c = 0; c < calls && t < 5.6; c++) {
    const f = base * (1 + 0.05 * c);
    tone(a, t, 0.11, (u) => f * (0.94 + 0.1 * u), (u) => bell(u) * 0.55, [1, 0.08, 0.03]);
    tone(a, t + 0.16, 0.36, (u) => f * (1.22 + 0.22 * smooth(u)), (u) => smooth(Math.min(1, u * 3)) * (u > 0.7 ? (1 - u) / 0.3 : 1), [1, 0.1, 0.03]);
    t += 0.16 + 0.36 + between(r, 0.32, 0.5) * (1 - c * 0.08);
  }
  return finishBird(a, r);
}
function mynah(i) {             // a myna's medley: whistles, gurgles, clicks and harsh chatters
  const r = rng(411 + i), a = new Float32Array(N(3)); let t = 0.04;
  const els = 6 + Math.floor(r() * 7);
  for (let e = 0; e < els && t < 2.7; e++) {
    const kind = r();
    if (kind < 0.35) { const f1 = between(r, 1300, 3400), f2 = between(r, 1300, 3600), d = between(r, 0.07, 0.2); tone(a, t, d, (u) => f1 + (f2 - f1) * smooth(u), (u) => bell(u) * 0.6, [1, 0.2]); t += d; }
    else if (kind < 0.55) { const f = between(r, 1100, 2000), d = between(r, 0.12, 0.25), rate = between(r, 35, 70); tone(a, t, d, (u) => f + 450 * Math.sin(TAU * rate * u * d), (u) => bell(u) * 0.5, [1, 0.3, 0.1]); t += d; }
    else if (kind < 0.8) { const d = between(r, 0.05, 0.09), n = white(N(d), r); filt(n, 'bp', between(r, 2200, 3400), 2.5); const vf = between(r, 280, 420), v = voice(d, () => vf, (u) => bell(u), { H: 10, r }); const i0 = N(t); for (let k = 0; k < n.length && i0 + k < a.length; k++) a[i0 + k] += (n[k] * 1.2 + v[k] * 0.25) * bell(k / n.length); t += d; }
    else { const i0 = N(t); for (let k = 0; k < N(0.008) && i0 + k < a.length; k++) a[i0 + k] += (r() * 2 - 1) * (1 - k / N(0.008)) * 0.7; t += 0.01; }
    t += between(r, 0.03, 0.16);
  }
  filt(a, 'hp', 700, 0.7);
  return finishBird(a, r);
}
function crow(i) {              // the house crow: two to four harsh, nasal kaa calls, each a little lower
  const r = rng(421 + i), n = 2 + Math.floor(r() * 3), a = new Float32Array(N(2.4)); let t = 0.02; const f0 = between(r, 480, 560);
  for (let c = 0; c < n && t < 1.9; c++) {
    const d = between(r, 0.26, 0.38), f = f0 * (1 - 0.04 * c);
    const v = voice(d, (u) => f * (1.05 - 0.12 * u), (u) => smooth(Math.min(1, u * 8)) * (u > 0.75 ? (1 - u) / 0.25 : 1), { H: 18, tilt: 0.7, jitter: 0.035, shimmer: 0.35, r });
    const nz = white(v.length, r); for (let k = 0; k < v.length; k++) v[k] += nz[k] * 0.3 * Math.abs(v[k]);
    const fo = formants(v, [[() => 1300, 3, 1], [() => 2250, 4, 0.6], [() => 750, 2.5, 0.5]]);
    const i0 = N(t); for (let k = 0; k < fo.length && i0 + k < a.length; k++) a[i0 + k] += fo[k];
    t += d + between(r, 0.22, 0.45);
  }
  return finishBird(a, r);
}
function sparrow(i) {           // small birds: quick cheeps and chirrups
  const r = rng(431 + i), a = new Float32Array(N(1.6)); let t = 0.02; const n = 3 + Math.floor(r() * 6); const top = between(r, 3800, 5200);
  for (let c = 0; c < n && t < 1.4; c++) {
    const d = between(r, 0.035, 0.07), f1 = top * between(r, 0.9, 1.05), f2 = f1 * between(r, 0.6, 0.8);
    tone(a, t, d, (u) => f1 + (f2 - f1) * u, (u) => bell(u) * 0.7, [1, 0.15]);
    if (r() < 0.3) tone(a, t + d, d * 0.8, (u) => f2 + (f1 - f2) * u, (u) => bell(u) * 0.5, [1, 0.1]);
    t += d * 2 + between(r, 0.04, 0.2);
  }
  return finishBird(a, r);
}
function peafowl(i) {           // the peacock's loud may-awe, two or three times
  const r = rng(441 + i), a = new Float32Array(N(2.6)); let t = 0.02; const n = 2 + Math.floor(r() * 2);
  for (let c = 0; c < n; c++) {
    const d = between(r, 0.45, 0.6);
    const v = voice(d, (u) => 620 + 380 * bell(u * 0.8), (u) => smooth(Math.min(1, u * 6)) * (u > 0.8 ? (1 - u) / 0.2 : 1), { H: 14, tilt: 0.8, jitter: 0.01, r });
    const fo = formants(v, [[(u) => 1100 + 500 * u, 4, 1], [() => 2500, 5, 0.5]]);
    const i0 = N(t); for (let k = 0; k < fo.length && i0 + k < a.length; k++) a[i0 + k] += fo[k];
    t += d + between(r, 0.15, 0.3);
  }
  return finishBird(a, r);
}
function owl(i) {               // a soft hoo-hoo in the evening (a hawk owl)
  const r = rng(451 + i), a = new Float32Array(N(1.6)); const f = between(r, 380, 440);
  tone(a, 0.02, 0.34, (u) => f * (1 + 0.06 * bell(u) - 0.04 * u), (u) => smooth(Math.min(1, u * 4)) * (u > 0.6 ? (1 - u) / 0.4 : 1), [1, 0.06]);
  tone(a, 0.55, 0.42, (u) => f * 0.93 * (1 + 0.05 * bell(u) - 0.08 * u), (u) => smooth(Math.min(1, u * 4)) * (u > 0.6 ? (1 - u) / 0.4 : 1), [1, 0.05]);
  const b = white(a.length, r); filt(b, 'bp', f, 3); for (let k = 0; k < a.length; k++) a[k] += b[k] * 0.3 * Math.abs(a[k]);
  filt(a, 'lp', 1400, 0.7);
  return tail(norm(a, 0.6), 50);
}
function finishBird(a, r) { filt(a, 'lp', 7500, 0.7); return tail(norm(a, 0.6), 30); }

// ---------------------------------------------------------------- animals
function moo(i, kind) {         // cows, calves and bullocks: a nasal mm opening into a long low oo
  const r = rng(501 + i + kind.length * 7);
  const f0 = { cow: between(r, 115, 140), calf: between(r, 210, 250), bullock: between(r, 92, 108) }[kind];
  const d = { cow: between(r, 1.3, 1.9), calf: between(r, 0.7, 1.0), bullock: between(r, 0.9, 1.4) }[kind];
  const v = voice(d, (u) => f0 * (1 + 0.28 * bell(Math.min(1, u * 1.3)) - 0.1 * u), (u) => smooth(Math.min(1, u * 5)) * (u > 0.7 ? (1 - u) / 0.3 : 1), { H: 30, tilt: 1.1, jitter: 0.02, shimmer: 0.1, r });
  const open = (u) => smooth(Math.min(1, u * 2.5));
  const fo = formants(v, [[(u) => 280 + 420 * open(u), 3, 1], [(u) => 850 + 350 * open(u), 4, 0.5], [() => 2400, 4, 0.12]]);
  const lp = new Biquad('lp', 400, 0.7); for (let k = 0; k < fo.length; k++) fo[k] += lp.x(v[k]) * 0.6 * (1 - open(k / fo.length));
  filt(fo, 'lp', 3200, 0.7);
  return tail(norm(fo, 0.8), 60);
}
function bleat(i) {             // a goat: meh-eh-eh with a fast quaver
  const r = rng(521 + i), d = between(r, 0.6, 1.0), rate = between(r, 7, 10), f0 = between(r, 300, 380);
  const v = voice(d, (u) => f0 * (1 + 0.06 * Math.sin(TAU * rate * u * d)) * (1.05 - 0.1 * u), (u) => smooth(Math.min(1, u * 8)) * (0.6 + 0.4 * Math.sin(TAU * rate * u * d)) * (u > 0.75 ? (1 - u) / 0.25 : 1), { H: 20, tilt: 0.9, jitter: 0.02, r });
  const fo = formants(v, [[() => 800, 4, 1], [() => 1900, 5, 0.6], [() => 2700, 6, 0.25]]);
  return tail(norm(fo, 0.8), 40);
}
function bark(i) {              // a village dog: one to three barks
  const r = rng(531 + i), n = 1 + Math.floor(r() * 3), a = new Float32Array(N(1.4)); let t = 0.01; const f0 = between(r, 420, 560);
  for (let c = 0; c < n; c++) {
    const d = between(r, 0.12, 0.18);
    const v = voice(d, (u) => f0 * (1.1 - 0.35 * u), (u) => ad(u * d, 0.006, 0.06), { H: 16, tilt: 0.8, jitter: 0.05, shimmer: 0.3, r });
    const nz = white(v.length, r); for (let k = 0; k < v.length; k++) v[k] += nz[k] * 0.5 * ad(k / sr, 0.004, 0.04);
    const fo = formants(v, [[() => 950, 3, 1], [() => 1800, 4, 0.5], [() => 500, 3, 0.4]]);
    const i0 = N(t); for (let k = 0; k < fo.length && i0 + k < a.length; k++) a[i0 + k] += fo[k];
    t += d + between(r, 0.18, 0.4);
  }
  return tail(norm(a, 0.8), 40);
}
function cluck(i) {             // hens: buk buk buk ... and now and then a long ba-gawk
  const r = rng(541 + i), a = new Float32Array(N(1.8)); let t = 0.01; const n = 3 + Math.floor(r() * 5); const f0 = between(r, 360, 440);
  for (let c = 0; c < n && t < 1.5; c++) {
    const long = c === n - 1 && r() < 0.4, d = long ? 0.28 : between(r, 0.05, 0.08);
    const v = voice(d, (u) => (long ? f0 * 1.6 * (1 + 0.2 * bell(u)) : f0 * (1 - 0.1 * u)), (u) => ad(u * d, 0.004, long ? 0.12 : 0.03), { H: 14, tilt: 0.9, jitter: 0.03, r });
    const fo = formants(v, [[() => 1500, 4, 1], [() => 800, 3, 0.5], [() => 2800, 5, 0.3]]);
    const i0 = N(t); for (let k = 0; k < fo.length && i0 + k < a.length; k++) a[i0 + k] += fo[k];
    t += d + between(r, 0.1, 0.32);
  }
  return tail(norm(a, 0.7), 30);
}
function rooster(i) {           // the cock's crow at morning
  const r = rng(551 + i), a = new Float32Array(N(1.9)); let t = 0.02; const f0 = between(r, 560, 640);
  for (const [d, k, fall] of [[0.12, 1.0, 0], [0.13, 1.15, 0], [0.22, 1.3, 0.05], [0.65, 1.25, 0.35]]) {
    const v = voice(d, (u) => f0 * k * (1 - fall * u), (u) => smooth(Math.min(1, u * 6)) * (u > 0.8 ? (1 - u) / 0.2 : 1), { H: 14, tilt: 0.7, jitter: 0.03, shimmer: 0.25, r });
    const fo = formants(v, [[() => 1400, 3, 1], [() => 2600, 4, 0.6]]);
    const i0 = N(t); for (let q = 0; q < fo.length && i0 + q < a.length; q++) a[i0 + q] += fo[q];
    t += d + 0.03;
  }
  return tail(norm(a, 0.8), 40);
}
function snort(i) {             // a horse blowing through its nose
  const r = rng(561 + i), a = white(N(0.6), r), fl = between(r, 22, 30);
  for (let k = 0; k < a.length; k++) { const t = k / sr; a[k] *= ad(t, 0.04, 0.16) * (0.5 + 0.5 * Math.abs(Math.sin(Math.PI * fl * t))); }
  filt(a, 'bp', 700, 0.7); filt(a, 'lp', 1800, 0.7);
  return tail(norm(a, 0.7), 40);
}
function cattleBell(i) {        // a brass bell on the neck of a bullock or cow
  const r = rng(571 + i), a = new Float32Array(N(1.6)); const f = [620, 735, 860, 980][i % 4];
  strike(a, 0, f, [[1, 1, 0.55], [2.01, 0.55, 0.32], [2.76, 0.4, 0.22], [4.07, 0.22, 0.15], [5.4, 0.12, 0.1]], 1, r, 0.15);
  if (r() < 0.6) strike(a, between(r, 0.12, 0.25), f, [[1, 0.5, 0.45], [2.01, 0.3, 0.3], [2.76, 0.2, 0.2]], 0.6, r, 0.1);
  return tail(norm(a, 0.6), 80);
}

// ---------------------------------------------------------------- things people use (near props)
function fireLoop() {           // a cooking fire: hiss and crackle (4 s, seamless)
  const r = rng(601), L = N(4), a = pink(L + N(0.3), r); filt(a, 'lp', 700, 0.7);
  const fl = periodic(L + N(0.3), r, [3, 5, 8], 0.8); for (let k = 0; k < a.length; k++) a[k] *= 0.25 * fl[k];
  const out = loop(a, L);
  for (let c = 0; c < 70; c++) {
    const pop = r() < 0.15, d = pop ? 0.02 : 0.004, s = white(N(d), r); for (let k = 0; k < s.length; k++) s[k] *= decay(k / sr, d / 4);
    filt(s, 'hp', pop ? 800 : 2000, 0.7); for (let k = 0; k < s.length; k++) s[k] *= (pop ? 2.5 : 1) * between(r, 0.3, 1);
    addWrapped(out, s, Math.floor(r() * L));
  }
  return norm(out, 0.6);
}
function wellSound(i) {         // the pulley creaks, the bucket splashes far down
  const r = rng(611 + i), a = new Float32Array(N(2.2)), x = new Float32Array(a.length);
  let t = 0.05; while (t < 1.1) { x[N(t)] = between(r, 0.4, 1); t += 1 / between(r, 9, 14); }
  resonate(x, [[between(r, 620, 700), 14, 1], [1450, 12, 0.5], [260, 6, 0.4]], a);
  for (let k = 0; k < a.length; k++) a[k] *= 0.5;
  const s = white(N(0.7), r); for (let k = 0; k < s.length; k++) s[k] *= ad(k / sr, 0.01, 0.12); filt(s, 'bp', 900, 0.6);
  const i0 = N(1.3); for (let k = 0; k < s.length && i0 + k < a.length; k++) a[i0 + k] += s[k] * 1.5;
  return tail(norm(a, 0.6), 60);
}
function grind(i) {             // a quern: stone turning on stone
  const r = rng(621 + i), a = brown(N(2.6), r); filt(a, 'lp', 380, 0.7);
  const g = new Float32Array(a.length); grains(g, r, 0, 2.6, 900, 0.4); filt(g, 'bp', 2200, 0.8);
  for (let k = 0; k < a.length; k++) { const t = k / sr; a[k] = (a[k] * 3 + g[k]) * (0.55 + 0.45 * Math.sin(TAU * 1.1 * t)) * smooth(Math.min(1, t * 3, (2.6 - t) * 3)); }
  return tail(norm(a, 0.6), 60);
}
function anvil(i) {            // a smith at his anvil: a blow, two light ones, and again
  const r = rng(811 + i), a = new Float32Array(N(2.6)), f = between(r, 1500, 1900); let t = 0.03;
  for (let c = 0; c < 6; c++) { const hard = c % 3 === 0; strike(a, t, f * between(r, 0.985, 1.015), [[1, 1, 0.16], [1.48, 0.55, 0.1], [2.31, 0.35, 0.06], [0.24, 0.5, 0.03]], hard ? 1 : 0.4, r, 0.35); t += hard ? 0.44 : 0.3; }
  return tail(norm(a, 0.8));
}
function pestle(i) {            // grain pounded in a wooden mortar
  const r = rng(631 + i), a = new Float32Array(N(2.4));
  for (let c = 0; c < 4; c++) {
    const t0 = 0.05 + c * between(r, 0.5, 0.6), x = new Float32Array(N(0.2)); x[0] = 1;
    const y = resonate(x, [[between(r, 160, 190), 6, 1], [420, 8, 0.4]]);
    const i0 = N(t0); for (let k = 0; k < y.length && i0 + k < a.length; k++) a[i0 + k] += y[k];
    grains(a, r, t0, t0 + 0.06, 1200, 0.05);
  }
  return tail(norm(a, 0.6), 60);
}
function winnow(i) {            // grain tossed on a winnowing tray: shh ... shh, and the chaff
  const r = rng(641 + i), a = white(N(2.2), r); filt(a, 'bp', 2800, 0.7);
  for (let k = 0; k < a.length; k++) { const t = k / sr, ph = (t * 1.6) % 1; a[k] *= (ph < 0.35 ? bell(ph / 0.35) : 0) * 0.6; }
  grains(a, r, 0, 2.2, 600, 0.3);
  return tail(norm(a, 0.5), 60);
}
function cart(i) {              // a wooden cart wheel squeaking on its axle
  const r = rng(651 + i), a = new Float32Array(N(2.4)), x = new Float32Array(a.length);
  let t = 0.05; while (t < 2.3) { const u = t / 2.3; x[N(t)] = between(r, 0.3, 1) * bell(u); t += 1 / (5 + 3 * Math.sin(TAU * t * 0.9) + 2 * r()); }
  resonate(x, [[between(r, 520, 620), 18, 1], [1250, 14, 0.5]], a);
  const rb = brown(a.length, r); filt(rb, 'lp', 220, 0.7); for (let k = 0; k < a.length; k++) a[k] += rb[k] * 0.6 * bell(k / a.length);
  return tail(norm(a, 0.6), 60);
}

// ---------------------------------------------------------------- ambience beds (stereo loops)
function windLoop() {           // wind over open ground and through the grass, in slow gusts (8 s)
  const r = rng(701), L = N(8), X = N(0.5), n = L + X;
  const gust = periodic(n, r, [1, 2, 3, 5, 7], 1);
  const chans = [0, 1].map((ch) => {
    const lo = pink(n, r); filt(lo, 'lp', 380, 0.6); filt(lo, 'hp', 40, 0.7);
    const hi = white(n, r); filt(hi, 'bp', 3200, 0.5); filt(hi, 'lp', 7000, 0.7);
    const fl = white(n, r); filt(fl, 'lp', 14, 0.7);           // grass blades flutter
    const out = new Float32Array(n);
    for (let k = 0; k < n; k++) { const g = gust[(k + ch * N(0.15)) % n]; out[k] = lo[k] * (0.35 + 0.9 * g) + hi[k] * (0.03 + 0.12 * g * g) * (0.6 + 3 * Math.abs(fl[k])); }
    return loop(out, L);
  });
  return stereoNorm(chans, 0.7);
}
function leavesLoop() {         // leaves in the trees overhead: a softer shimmer that swells with the wind (7 s)
  const r = rng(711), L = N(7), X = N(0.5), n = L + X;
  const gust = periodic(n, r, [1, 2, 3, 4, 6], 1);
  const chans = [0, 1].map(() => {
    const s = white(n, r); filt(s, 'bp', 2400, 0.45); filt(s, 'hp', 900, 0.7);
    const fl = white(n, r); filt(fl, 'lp', 30, 0.7);
    for (let k = 0; k < n; k++) s[k] *= (0.15 + gust[k] * gust[k]) * (0.3 + 4 * Math.abs(fl[k]));
    return loop(s, L);
  });
  return stereoNorm(chans, 0.6);
}
function riverLoop() {          // a river: a low wash, its surface and many small bubbles and gurgles (6 s)
  const r = rng(721), L = N(6), X = N(0.5), n = L + X;
  const chans = [0, 1].map(() => {
    const lo = brown(n, r); filt(lo, 'lp', 260, 0.7);
    const mid = pink(n, r); filt(mid, 'bp', 1100, 0.6);
    const sw = periodic(n, r, [2, 3, 5], 0.6);
    const out = new Float32Array(n);
    for (let k = 0; k < n; k++) out[k] = lo[k] * 1.6 + mid[k] * (0.4 + 0.5 * sw[k]);
    const lp = loop(out, L);
    for (let b = 0; b < 420; b++) {          // bubbles: a short rising whistle each
      const d = between(r, 0.008, 0.04), f0 = between(r, 350, 1800), s = new Float32Array(N(d * 4));
      tone(s, 0, d * 4, (u) => f0 * (1 + 0.9 * u), (u) => decay(u * d * 4, d), [1]);
      for (let k = 0; k < s.length; k++) s[k] *= between(r, 0.02, 0.08) * (k < 8 ? k / 8 : 1);
      addWrapped(lp, s, Math.floor(r() * L));
    }
    return lp;
  });
  return stereoNorm(chans, 0.7);
}
function murmurLoop(voices = 12, seed = 731, len = 8, far = true) {   // a town far off: many people talking, a smith, a cart
  const r = rng(seed), L = N(len), X = N(0.5), n = L + X;
  const VOW = [[700, 1200], [450, 1900], [320, 2300], [480, 850], [350, 750], [600, 1700]];
  const chans = [new Float32Array(n), new Float32Array(n)];
  for (let v = 0; v < voices; v++) {
    const f0 = r() < 0.6 ? between(r, 100, 140) : between(r, 180, 240), pan = r(), gain = between(r, 0.4, 1);
    // syllables: a voice talks in phrases of a few syllables, then stops for a moment
    const src = new Float32Array(n); let t = r() * 0.5, ph = 0;
    const f1 = new Biquad('bp', 500, 4), f2 = new Biquad('bp', 1500, 5); let vow = VOW[0], sylEnd = 0, sylStart = 0, inPhrase = r() < 0.6, phraseEnd = t + between(r, 1, 3);
    for (let k = 0; k < n; k++) {
      const tt = k / sr;
      if (tt >= sylEnd) {
        if (tt >= phraseEnd) { inPhrase = !inPhrase; phraseEnd = tt + (inPhrase ? between(r, 0.8, 2.6) : between(r, 0.3, 1.4)); }
        vow = VOW[Math.floor(r() * VOW.length)]; sylStart = tt; sylEnd = tt + between(r, 0.12, 0.26);
        f1.set(vow[0] * between(r, 0.9, 1.1), 4); f2.set(vow[1] * between(r, 0.9, 1.1), 5);
      }
      const u = (tt - sylStart) / (sylEnd - sylStart), env = inPhrase ? bell(u) ** 0.7 : 0;
      ph += f0 * (1 + 0.12 * Math.sin(TAU * 0.7 * tt + v)) / sr;
      const saw = (ph % 1) * 2 - 1;
      src[k] = (f1.x(saw) + 0.5 * f2.x(saw)) * env;
    }
    for (let k = 0; k < n; k++) { chans[0][k] += src[k] * gain * (1 - pan * 0.7); chans[1][k] += src[k] * gain * (0.3 + pan * 0.7); }
  }
  const out = chans.map((c) => { filt(c, 'lp', far ? 1700 : 3200, 0.7); return loop(c, L); });
  if (far) {        // a smith's hammer on metal, a cart creaking somewhere, a far dog
    for (let k = 0; k < 6; k++) { const s = new Float32Array(N(0.6)); strike(s, 0, between(r, 1800, 2600), [[1, 1, 0.12], [1.48, 0.6, 0.08], [2.31, 0.4, 0.05]], 0.25, r, 0.1); const at = Math.floor(r() * L); addWrapped(out[0], s, at); addWrapped(out[1], s, at + 40); }
    const c = cart(3); for (let k = 0; k < c.length; k++) c[k] *= 0.12; filt(c, 'lp', 1500, 0.7); addWrapped(out[0], c, Math.floor(r() * L)); addWrapped(out[1], c, Math.floor(r() * L));
    const b = bark(7); for (let k = 0; k < b.length; k++) b[k] *= 0.1; filt(b, 'lp', 1200, 0.7); addWrapped(out[1], b, Math.floor(r() * L));
  }
  return stereoNorm(out, 0.7);
}
function insectLoop(kind) {     // crickets after sunset; cicadas in the midday heat (6 s, every pulse train fits the loop)
  const r = rng(kind === 'crickets' ? 741 : 751), L = N(6), chans = [new Float32Array(L), new Float32Array(L)];
  if (kind === 'crickets') {
    for (let c = 0; c < 9; c++) {
      const carrier = between(r, 4100, 5300), per = 6 / Math.round(6 / between(r, 0.35, 0.6)), pulses = 2 + Math.floor(r() * 3), gain = between(r, 0.15, 1) ** 1.5, pan = r(), off = r() * per;
      const pl = N(between(r, 0.012, 0.018)), gap = N(0.012);
      for (let s = off; s < 6; s += per) for (let p = 0; p < pulses; p++) {
        const at = N(s) + p * (pl + gap);
        for (let k = 0; k < pl; k++) { const v = Math.sin(TAU * carrier * (at + k) / sr) * bell(k / pl) * gain; const j = (at + k) % L; chans[0][j] += v * (1 - 0.6 * pan); chans[1][j] += v * (0.4 + 0.6 * pan); }
      }
    }
    for (let c = 0; c < 3; c++) {   // tree crickets: a soft steady trill
      const carrier = between(r, 2600, 3100), rate = Math.round(6 * between(r, 40, 60)) / 6, gain = between(r, 0.08, 0.15), pan = r();
      for (let k = 0; k < L; k++) { const t = k / sr, v = Math.sin(TAU * carrier * t) * Math.max(0, Math.sin(TAU * rate * t)) ** 2 * gain; chans[0][k] += v * (1 - 0.6 * pan); chans[1][k] += v * (0.4 + 0.6 * pan); }
    }
  } else {
    for (let c = 0; c < 4; c++) {
      const carrier = between(r, 5200, 6800), rate = Math.round(6 * between(r, 140, 220)) / 6, swell = Math.round(between(r, 1, 3)), gain = between(r, 0.3, 1), pan = r(), ph = r();
      for (let k = 0; k < L; k++) { const t = k / sr, sw = 0.5 + 0.5 * Math.sin(TAU * (swell * t / 6 + ph)); const v = Math.sin(TAU * carrier * t) * (0.5 + 0.5 * Math.sin(TAU * rate * t)) * sw * sw * gain; chans[0][k] += v * (1 - 0.6 * pan); chans[1][k] += v * (0.4 + 0.6 * pan); }
    }
  }
  return stereoNorm(chans, 0.6);
}
function stereoNorm(chans, peak) { let m = 0; for (const c of chans) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i])); for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= peak / (m || 1); return chans; }

// ---------------------------------------------------------------- music: tanpura, tabla
// The tanpura: Pa, Sa, Sa and low Sa plucked over and over.  Each string an additive tone whose upper partials bloom
// a moment after the pluck and shimmer (the jawari bridge).  Two rounds (9.6 s) baked into one seamless loop.
export const SA = 138.59;            // Sa of the score (C#3)
function tanpuraString(out, t0, f, gain, r) {     // -> jobs, a few partials each (all the random numbers drawn now)
  const L = out.length, n = N(4.6), i0 = N(t0), parts = [];
  for (let k = 1; k <= 22; k++) {
    const fk = f * k * (1 + (r() - 0.5) * 0.0012); if (fk > sr * 0.42) break;
    parts.push({ fk, a: gain / k ** 0.75 * (k === 1 ? 0.7 : 1), pk: 0.03 + 0.012 * k + 0.05 * r(), tk: 2.8 / (1 + 0.05 * k), sh: 0.15 + 0.5 * r(), shr: between(r, 0.6, 2.2), ph0: r() });
  }
  const one = ({ fk, a, pk, tk, sh, shr, ph0 }) => {
    const fall = Math.exp(-1 / (tk * sr)); let e = 1;
    for (let j = 0; j < n; j++) {
      const t = j / sr;
      let env; if (t < pk) env = t / pk; else { env = e; e *= fall; }
      out[(i0 + j) % L] += a * env * (1 + sh * Math.sin(TAU * shr * t) * Math.min(1, t * 2)) * sinc(ph0 + fk * t);
    }
  };
  const jobs = [];
  for (let k = 0; k < parts.length; k += 6) { const some = parts.slice(k, k + 6); jobs.push(() => some.forEach(one)); }
  return jobs;
}
export function tanpuraJobs() {
  // the loop is filled in many small jobs (a few partials of one pluck each), so making it never holds the page up
  const r = rng(801), L = N(9.6), out = new Float32Array(L);
  const strings = [[SA * 1.5 / 2, 0.85], [SA, 1], [SA, 0.95], [SA / 2, 1.1]];
  const jobs = [];
  for (let round = 0; round < 2; round++) strings.forEach(([f, g], k) => jobs.push(...tanpuraString(out, round * 4.8 + k * 1.2 + (r() - 0.5) * 0.04, f, g * between(r, 0.9, 1.05), r)));
  jobs.push(() => { filt(out, 'lp', 5000, 0.7); norm(out, 0.7); return [out]; });
  return jobs;
}
// tabla strokes on the right drum (tuned to Sa) and the left drum (a low boom that the wrist bends upward)
function tabla(stroke) {
  const r = rng(901 + stroke.length * 5 + stroke.charCodeAt(0)), a = new Float32Array(N(1.0)), f = SA * 2;
  const right = (g, modes) => strike(a, 0, f, modes, g, r, 0.25);
  const left = (g, bend) => { tone(a, 0, 0.9, (u) => 92 * (1 + bend * smooth(Math.min(1, u * 5))), (u) => g * decay(u * 0.9, 0.22), [1, 0.25, 0.08]); const s = white(N(0.02), r); filt(s, 'lp', 300, 0.8); for (let k = 0; k < s.length; k++) a[k] += s[k] * g * decay(k / sr, 0.005) * 2; };
  if (stroke === 'na') right(1, [[1, 1, 0.35], [2, 0.6, 0.25], [3, 0.3, 0.15], [4, 0.15, 0.1], [5.1, 0.08, 0.06]]);
  else if (stroke === 'tin') right(0.9, [[1, 0.4, 0.3], [2, 0.8, 0.28], [3, 0.5, 0.2], [4, 0.2, 0.12]]);
  else if (stroke === 'ti') { const s = white(N(0.05), r); filt(s, 'bp', 2400, 1.2); for (let k = 0; k < s.length; k++) a[k] += s[k] * decay(k / sr, 0.008); strike(a, 0, f, [[1, 0.3, 0.04], [2, 0.3, 0.03]], 0.6, r, 0); }
  else if (stroke === 'ge') left(1, 0.25);
  else if (stroke === 'ka') { const s = white(N(0.06), r); filt(s, 'lp', 400, 0.9); for (let k = 0; k < s.length; k++) a[k] += s[k] * decay(k / sr, 0.012) * 3; }
  else if (stroke === 'dha') { right(0.9, [[1, 1, 0.35], [2, 0.6, 0.25], [3, 0.3, 0.15], [4, 0.15, 0.1]]); left(0.9, 0.2); }
  else if (stroke === 'dhi') { right(0.8, [[1, 0.4, 0.3], [2, 0.8, 0.28], [3, 0.5, 0.2]]); left(0.85, 0.2); }
  filt(a, 'lp', 6000, 0.7);
  return tail(norm(a, 0.8), 80);
}

// ---------------------------------------------------------------- the space: a generated impulse response
// An open courtyard / grove: early reflections, then a soft tail whose highs die sooner than its lows (1.3 s).
export function impulse(seconds = 1.3) {
  const r = rng(991), n = N(seconds);
  return [0, 1].map(() => {
    const lo = white(n, r), hi = white(n, r); filt(lo, 'lp', 900, 0.7); filt(hi, 'hp', 900, 0.7);
    const a = new Float32Array(n);
    for (let k = 0; k < n; k++) { const t = k / sr; a[k] = (t < 0.012 ? 0 : 1) * (lo[k] * 1.6 * Math.exp(-t / 0.32) + hi[k] * Math.exp(-t / 0.15)); }
    for (let e = 0; e < 8; e++) { const at = N(between(r, 0.012, 0.07)); a[at] += between(r, -0.6, 0.6); }
    return norm(a, 0.5);
  });
}

// ================================================================ the list audio.js reads: name -> { n variants, make(i) -> [channel arrays] }
const mono = (f) => (i) => [f(i)];
export const RECIPES = {
  ...Object.fromEntries(['grass', 'dirt', 'packed', 'sand', 'stone', 'water', 'wood'].map((k) => ['step_' + k, { n: 5, make: mono((i) => step(k, i)) }])),
  bow_draw: { n: 2, make: mono(bowDraw) }, bow_release: { n: 3, make: mono(bowRelease) }, arrow_whoosh: { n: 3, make: mono(whoosh) },
  ...Object.fromEntries(['straw', 'wood', 'ground', 'body'].map((k) => ['hit_' + k, { n: 3, make: mono((i) => hit(k, i)) }])),
  ...Object.fromEntries(['move', 'tick', 'confirm', 'back', 'pause', 'resume', 'objective', 'pickup', 'start', 'passed', 'failed'].map((k) => ['ui_' + k, { n: 1, make: mono(() => uiSound(k)) }])),
  koel: { n: 3, make: mono(koel), big: true }, mynah: { n: 4, make: mono(mynah) }, crow: { n: 3, make: mono(crow) }, sparrow: { n: 4, make: mono(sparrow) },
  peafowl: { n: 2, make: mono(peafowl) }, owl: { n: 2, make: mono(owl) },
  moo_cow: { n: 3, make: mono((i) => moo(i, 'cow')) }, moo_calf: { n: 2, make: mono((i) => moo(i, 'calf')) }, moo_bullock: { n: 2, make: mono((i) => moo(i, 'bullock')) },
  bleat: { n: 3, make: mono(bleat) }, bark: { n: 3, make: mono(bark) }, cluck: { n: 4, make: mono(cluck) }, rooster: { n: 1, make: mono(rooster) },
  snort: { n: 2, make: mono(snort) }, cattle_bell: { n: 4, make: mono(cattleBell) },
  fire: { n: 1, make: () => [fireLoop()], big: true }, well: { n: 2, make: mono(wellSound) }, grind: { n: 2, make: mono(grind) }, pestle: { n: 2, make: mono(pestle) }, anvil: { n: 2, make: mono(anvil) },
  winnow: { n: 2, make: mono(winnow) }, cart: { n: 2, make: mono(cart) },
  bed_wind: { n: 1, make: windLoop, big: true, rate: 16000 }, bed_leaves: { n: 1, make: leavesLoop, big: true }, bed_river: { n: 1, make: riverLoop, big: true, rate: 16000 },
  bed_town: { n: 1, make: () => murmurLoop(), big: true, rate: 16000 }, bed_crickets: { n: 1, make: () => insectLoop('crickets'), big: true }, bed_cicadas: { n: 1, make: () => insectLoop('cicadas'), big: true },
  chatter: { n: 1, make: () => murmurLoop(3, 761, 6, false), big: true, rate: 16000 },
  ...Object.fromEntries(['na', 'tin', 'ti', 'ge', 'ka', 'dha', 'dhi'].map((k) => ['tabla_' + k, { n: 1, make: mono(() => tabla(k)) }])),
  noise: { n: 1, make: () => [white(N(2), rng(999))] },
};

// the tools above, for the recipes of synth_more.js (music of the period, shouts and cries, hooves and wheels)
export { sr, N, TAU, between, filt, resonate, white, pink, brown, grains, decay, ad, smooth, bell, tone, voice, formants, pluck, strike, norm, tail, loop, periodic, addWrapped, stereoNorm, murmurLoop };
