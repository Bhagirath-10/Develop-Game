// The sounds of the regions (land/region_look.js), made in code, no files: a cowherd's flute, a conch far off, a hunter's horn, frogs, doves, geese, gulls, a jackal's
// howl, an elephant, a wave that breaks, a smith's hammer, a dry trunk that cracks.  With the tools of synth.js; seeded, so each is the same on every run.
// lazy: not made at the start as the others are, but when he comes into a land that has it, and dropped when he has left (audio.js wantLand): some 1 MB at a time, not 8.
import { SA, rng, sr, N, TAU, between, filt, resonate, white, brown, decay, ad, smooth, bell, tone, voice, formants, strike, norm, tail } from './synth.js';

const hold = (u, a = 6, b = 0.2) => smooth(Math.min(1, u * a)) * (u > 1 - b ? (1 - u) / b : 1);
const put = (out, v, t, g = 1) => { const i0 = N(t); for (let k = 0; k < v.length && i0 + k < out.length; k++) out[i0 + k] += v[k] * g; };
// a bamboo flute: a short tune of five notes (Sa Re Ga Pa Dha), gliding, with breath
function flute(i) {
  const r = rng(1401 + i), S = SA * 4, P = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2], T = [[3, 0.5], [2, 0.35], [3, 0.35], [4, 0.9], [3, 0.4], [2, 0.4], [1, 0.4], [2, 1.1]], U = [[0, 0.6], [2, 0.4], [3, 0.8], [2, 0.3], [1, 0.3], [0, 1.2]], V = [[5, 0.9], [4, 0.35], [3, 0.35], [4, 0.5], [2, 0.5], [3, 1.3]];
  const tune = [T, U, V][i % 3], a = new Float32Array(N(6)); let t = 0.05, was = P[tune[0][0]];
  for (const [n, d] of tune) { const f0 = was * S, f1 = P[n] * S, vib = between(r, 4.8, 5.6); tone(a, t, d + 0.05, (u) => (f0 + (f1 - f0) * smooth(Math.min(1, u * d / 0.07))) * (1 + 0.006 * Math.sin(TAU * vib * u * d) * smooth(u)), (u) => 0.8 * hold(u, 10, 0.12), [1, 0.22, 0.07, 0.03]); t += d; was = P[n]; }
  const b = white(a.length, r); filt(b, 'bp', S * 1.5, 1.2); let e = 0; for (let k = 0; k < a.length; k++) { e += (Math.abs(a[k]) - e) * 0.002; a[k] += b[k] * e * 0.35; }
  filt(a, 'lp', 4200, 0.7); return tail(norm(a, 0.6), 120);
}
// a conch blown far off: it climbs into its note and holds it
function conch(i) {
  const r = rng(1421 + i), d = between(r, 2.6, 3.4), f = between(r, 285, 330), v = voice(d, (u) => f * (0.72 + 0.28 * smooth(Math.min(1, u * 7)) - 0.05 * Math.max(0, u - 0.85) / 0.15), (u) => hold(u, 5, 0.18), { H: 14, tilt: 1.15, jitter: 0.006, shimmer: 0.05, r });
  const a = formants(v, [[() => f * 2, 3, 1], [() => f * 3.1, 4, 0.5]]); filt(a, 'lp', 1900, 0.7); return tail(norm(a, 0.7), 200);
}
// a horn of the hills: two low notes
function horn(i) {
  const r = rng(1431 + i), a = new Float32Array(N(3)), f = between(r, 150, 170); let t = 0.03;
  for (const [k, d] of [[1, 0.7], [1.5, 1.7]]) { const v = voice(d, (u) => f * k * (0.93 + 0.07 * smooth(Math.min(1, u * 9))), (u) => hold(u, 8, 0.25), { H: 18, tilt: 0.95, jitter: 0.008, shimmer: 0.06, r }); put(a, formants(v, [[() => 520, 2.5, 1], [() => 1150, 4, 0.4]]), t); t += d + 0.06; }
  filt(a, 'lp', 1700, 0.7); return tail(norm(a, 0.7), 200);
}
// a few frogs at once: short croaks, each with its own voice and beat
function frogs(i) {
  const r = rng(1441 + i), a = new Float32Array(N(3.4));
  for (let q = 0; q < 5; q++) { const f = between(r, 240, 620), gap = between(r, 0.3, 0.55), g = between(r, 0.4, 1); for (let t = between(r, 0, 0.4); t < 3; t += gap * between(r, 0.92, 1.1)) { const d = between(r, 0.09, 0.15), v = voice(d, () => f * 0.24, (u) => bell(u), { H: 22, tilt: 0.5, jitter: 0.03, shimmer: 0.3, r }); put(a, formants(v, [[() => f * 2.1, 6, 1], [() => f * 4.4, 7, 0.5]]), t, g); } }
  filt(a, 'lp', 4500, 0.7); return tail(norm(a, 0.5), 60);
}
// a dove: coo-COO-coo, soft and low
function dove(i) {
  const r = rng(1451 + i), a = new Float32Array(N(3)), f = between(r, 430, 500); let t = 0.02;
  for (let q = 0; q < 2; q++) for (const [d, k, g] of [[0.2, 1, 0.6], [0.36, 1.14, 1], [0.22, 0.98, 0.7], [0.3, 0.94, 0.6]]) { tone(a, t, d, (u) => f * k * (1 + 0.05 * bell(u)), (u) => g * bell(u), [1, 0.1, 0.03]); t += d + 0.06 + (k < 0.95 ? 0.18 : 0); }
  filt(a, 'lp', 1500, 0.7); return tail(norm(a, 0.55), 40);
}
// wild geese on a lake: nasal honks, two birds
function geese(i) {
  const r = rng(1461 + i), a = new Float32Array(N(2.6)); let t = 0.02;
  for (let q = 0; q < 6 && t < 2.2; q++) { const f = q % 2 ? between(r, 420, 460) : between(r, 330, 370), d = between(r, 0.16, 0.26), v = voice(d, (u) => f * (0.86 + 0.22 * smooth(Math.min(1, u * 3))), (u) => hold(u, 9, 0.25), { H: 16, tilt: 0.7, jitter: 0.02, shimmer: 0.2, r }); put(a, formants(v, [[() => 1150, 4, 1], [() => 2100, 5, 0.6]]), t); t += d + between(r, 0.08, 0.3); }
  filt(a, 'lp', 4200, 0.7); return tail(norm(a, 0.55), 60);
}
// a gull: a falling cry, then a quick laugh
function gull(i) {
  const r = rng(1471 + i), a = new Float32Array(N(2.4)); let t = 0.02; const f0 = between(r, 900, 1050);
  for (const [d, k] of [[0.55, 1], [0.24, 0.92], [0.2, 0.9], [0.2, 0.88], [0.18, 0.86]].slice(0, i % 2 ? 3 : 5)) { const v = voice(d, (u) => f0 * k * (0.85 + 0.35 * bell(Math.min(1, u * 1.4)) - 0.15 * u), (u) => hold(u, 9, 0.3), { H: 9, tilt: 0.6, jitter: 0.015, shimmer: 0.12, r }); put(a, formants(v, [[() => 2100, 3, 1], [() => 3300, 5, 0.5]]), t); t += d + 0.07; }
  filt(a, 'lp', 6000, 0.7); return tail(norm(a, 0.5), 60);
}
// a jackal's howl, and a second one that answers
function jackal(i) {
  const r = rng(1481 + i), a = new Float32Array(N(3.6));
  for (let q = 0; q < 2; q++) { const f = between(r, 520, 680), d = between(r, 1.1, 1.5), v = voice(d, (u) => f * (0.75 + 0.55 * smooth(Math.min(1, u * 3)) - 0.3 * Math.max(0, u - 0.6)) * (1 + 0.02 * Math.sin(TAU * 6 * u * d)), (u) => hold(u, 6, 0.4), { H: 10, tilt: 0.9, jitter: 0.012, shimmer: 0.1, r }); put(a, formants(v, [[() => 1000, 3, 1], [() => 1900, 4, 0.4]]), 0.05 + q * 1.5, q ? 0.7 : 1); }
  filt(a, 'lp', 3200, 0.7); return tail(norm(a, 0.6), 150);
}
// an elephant far off in the wood
function elephant(i) {
  const r = rng(1491 + i), d = between(r, 1.2, 1.7), f = between(r, 300, 360), v = voice(d, (u) => f * (0.7 + 0.75 * smooth(Math.min(1, u * 3.5)) - 0.35 * Math.max(0, u - 0.7)), (u) => hold(u, 7, 0.35), { H: 20, tilt: 0.45, jitter: 0.03, shimmer: 0.25, r }), n = white(v.length, r); for (let k = 0; k < v.length; k++) v[k] += n[k] * 0.35 * Math.abs(v[k]);
  const a = formants(v, [[() => 900, 2.5, 1], [() => 1900, 4, 0.7]]); filt(a, 'lp', 3000, 0.7); return tail(norm(a, 0.65), 200);
}
// one wave of the sea: it comes, breaks and runs back over the sand
function wave(i) {
  const r = rng(1501 + i), n = N(6), lo = brown(n, r), hi = white(n, r), a = new Float32Array(n); filt(lo, 'lp', 420, 0.7); filt(hi, 'bp', 1500, 0.5); filt(hi, 'lp', 4500, 0.7);
  for (let k = 0; k < n; k++) { const t = k / sr, w = smooth(Math.min(1, t / 1.7)) * Math.exp(-Math.max(0, t - 1.7) / 1.1), s = smooth(Math.min(1, Math.max(0, t - 1.2) / 0.8)) * Math.exp(-Math.max(0, t - 2) / 1.3); a[k] = (lo[k] * 2.4 * w + hi[k] * 0.55 * s) * Math.min(1, (6 - t) * 2); }
  return tail(norm(a, 0.7), 200);
}
// a smith at work: heavy, light, light
function hammer(i) {
  const r = rng(1511 + i), a = new Float32Array(N(3)), f = between(r, 900, 1100); let t = 0.02;
  for (let q = 0; q < 6; q++) { const g = q % 3 ? 0.45 : 1; strike(a, t, f, [[1, 1, 0.12], [2.7, 0.7, 0.09], [5.2, 0.4, 0.05], [0.42, 0.6, 0.05]], g, r, 0.3); t += q % 3 === 2 ? 0.62 : 0.3; }
  filt(a, 'lp', 6000, 0.7); return tail(norm(a, 0.6), 80);
}
// burnt wood: a crack, some small ones, embers
function embers(i) {
  const r = rng(1521 + i), a = new Float32Array(N(2.6));
  for (let q = 0; q < 26; q++) { const big = q % 9 === 0, d = big ? 0.05 : between(r, 0.004, 0.012), s = white(N(d), r); for (let k = 0; k < s.length; k++) s[k] *= decay(k / sr, d / 4); filt(s, big ? 'lp' : 'hp', big ? 1400 : 1500, 0.7); put(a, s, between(r, 0, 2.3) * (big ? 0.5 : 1), big ? 1.6 : between(r, 0.2, 0.7)); }
  const h = brown(a.length, r); filt(h, 'bp', 500, 0.6); for (let k = 0; k < a.length; k++) a[k] += h[k] * 0.5 * ad(k / sr, 0.6, 1.2); return tail(norm(a, 0.55), 100);
}
// a wind in a bare gorge and its echo: a low hollow breath
function hollow(i) {
  const r = rng(1531 + i), a = white(N(4.2), r), f = between(r, 210, 280), x = new Float32Array(a.length); for (let k = 0; k < a.length; k++) { const u = k / a.length; x[k] = a[k] * bell(u) * 0.4; }
  const y = resonate(x, [[f, 22, 1], [f * 1.52, 24, 0.45], [f * 2.3, 20, 0.2]]); filt(y, 'lp', 1200, 0.7); return tail(norm(y, 0.6), 300);
}
// the border between two regions: a soft low string with a small bell over it
function border() {
  const r = rng(1541), a = new Float32Array(N(3.4)); for (const [k, g] of [[0.5, 0.8], [1, 1], [1.5, 0.5], [2, 0.4]]) tone(a, 0, 3.2, () => SA * k, (u) => g * smooth(Math.min(1, u * 5)) * (1 - u) * (1 - u), [1, 0.5, 0.3, 0.16, 0.08]);
  strike(a, 0.25, SA * 6, [[1, 1, 0.9], [2.01, 0.5, 0.6], [2.76, 0.35, 0.4]], 0.28, r, 0.05); strike(a, 0.62, SA * 8, [[1, 1, 0.9], [2.01, 0.4, 0.5]], 0.22, r, 0.05);
  filt(a, 'lp', 4200, 0.7); return tail(norm(a, 0.6), 300);
}
const mono = (f) => (i) => [f(i)];
export const LAND_RECIPES = {
  flute: { n: 3, make: mono(flute), rate: 16000, big: true, lazy: true }, conch_far: { n: 2, make: mono(conch), rate: 16000, big: true, lazy: true }, horn_far: { n: 2, make: mono(horn), rate: 16000, big: true, lazy: true }, frogs: { n: 2, make: mono(frogs), rate: 16000, big: true, lazy: true },
  dove: { n: 2, make: mono(dove), rate: 16000, big: true, lazy: true }, geese: { n: 2, make: mono(geese), rate: 16000, big: true, lazy: true }, gull: { n: 2, make: mono(gull), rate: 24000, big: true, lazy: true }, jackal: { n: 2, make: mono(jackal), rate: 16000, big: true, lazy: true }, elephant: { n: 2, make: mono(elephant), rate: 16000, big: true, lazy: true },
  wave: { n: 2, make: mono(wave), rate: 16000, big: true, lazy: true }, hammer: { n: 2, make: mono(hammer), rate: 16000, big: true, lazy: true }, embers: { n: 2, make: mono(embers), rate: 16000, big: true, lazy: true }, hollow: { n: 2, make: mono(hollow), rate: 16000, big: true, lazy: true }, border: { n: 1, make: mono(border), rate: 16000, big: true, lazy: true },
};
