// Two sounds of the last missions (package E12), made in code like the others (synth_more.js): one drop of water into a basin, and a hall that claps.
import { rng, sr, N, white, filt, tone, decay, smooth, norm, tail, between } from './synth.js';

// a drop: a short knock on the water, then the round tone that rises out of it, and a second, smaller one
function drop(i) {
  const r = rng(1701 + i * 17), a = new Float32Array(N(0.7)), f = between(r, 820, 1040);
  tone(a, 0.01, 0.22, (u) => f * (0.72 + 0.62 * smooth(Math.min(1, u * 1.6))), (u) => 0.9 * decay(u * 0.22, 0.05), [1, 0.18, 0.05]); tone(a, 0.15, 0.2, (u) => f * 1.5 * (0.8 + 0.4 * u), (u) => 0.28 * decay(u * 0.2, 0.05), [1, 0.1]);
  const s = white(N(0.02), r); filt(s, 'bp', 2400, 0.9); for (let k = 0; k < s.length; k++) a[k] += s[k] * 0.4 * decay(k / sr, 0.004);
  return tail(norm(a, 0.6), 200);
}
// twenty people clap, each in his own time; louder first, then it thins out
function claps(i) {
  const r = rng(1723 + i * 31), a = new Float32Array(N(2.3));
  for (let p = 0; p < 20; p++) { const beat = between(r, 0.19, 0.29), f = between(r, 900, 1900), g0 = between(r, 0.35, 1), stop = between(r, 1.1, 2.05); for (let t = between(r, 0, 0.3); t < stop; t += beat * between(r, 0.9, 1.1)) { const s = white(N(0.03), r); filt(s, 'bp', f, 1.3); const o = N(t), g = g0 * (1 - 0.55 * t / 2.1); for (let k = 0; k < s.length && o + k < a.length; k++) a[o + k] += s[k] * g * decay(k / sr, 0.007); } }
  return tail(norm(a, 0.55), 250);
}
const mono = (f) => (i) => [f(i)];
export const E12_RECIPES = { drop: { n: 2, make: mono(drop), rate: 24000, big: true, lazy: true }, claps: { n: 2, make: mono(claps), rate: 24000, big: true, lazy: true } };
