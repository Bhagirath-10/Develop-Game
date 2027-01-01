// The sounds of two last missions (package E13), made in code like the others: the five keys of the women's house, each with its own
// ring (the player learns them), a bolt that falls, a door that is shaken, three tunes hummed by a man, and all voices on one note.
import { rng, sr, N, white, filt, tone, decay, smooth, norm, tail, between } from './synth.js';

// 0 lotus: two small bells · 1 fish: quick, like rain · 2 moon: one deep note · 3 sun: bright, like a bronze bowl · 4 leaf: dry, like old leaves
function key(i) {
  const r = rng(1801 + i * 13), a = new Float32Array(N(1.5)), bell = (t, f, g, d, h = [1, 0.5, 0.35, 0.2]) => tone(a, t, Math.min(1.45 - t, d * 5), (u) => f, (u) => g * decay(u * Math.min(1.45 - t, d * 5), d), h);
  if (i === 0) { bell(0.02, 2093, 0.7, 0.12); bell(0.34, 2637, 0.7, 0.14); }
  if (i === 1) for (let k = 0; k < 11; k++) bell(0.02 + k * 0.065 + between(r, 0, 0.02), between(r, 2900, 4300), between(r, 0.25, 0.55), 0.03, [1, 0.3]);
  if (i === 2) bell(0.02, 392, 0.95, 0.3, [1, 0.6, 0.1, 0.25, 0.08]);
  if (i === 3) { bell(0.02, 1175, 0.8, 0.28, [1, 0.2, 0.55, 0.1, 0.4]); bell(0.02, 1181, 0.5, 0.28, [1, 0.2, 0.5]); }
  if (i === 4) for (let k = 0; k < 9; k++) { const s = white(N(0.05), r), t = 0.02 + k * 0.085 + between(r, 0, 0.03), g = between(r, 0.5, 1); filt(s, 'bp', between(r, 2600, 5200), 0.8); for (let q = 0, o = N(t); q < s.length; q++) a[o + q] += s[q] * g * decay(q / sr, 0.014); }
  return tail(norm(a, 0.7), 120);
}
function bolt(i) { const r = rng(1841 + i), a = new Float32Array(N(0.55)); for (const [t, f, g] of [[0.01, 420, 0.6], [0.14, 190, 1]]) { const s = white(N(0.12), r); filt(s, 'bp', f * 2.2, 1.2); for (let k = 0, o = N(t); k < s.length; k++) a[o + k] += s[k] * g * decay(k / sr, 0.02); tone(a, t, 0.25, () => f, (u) => g * 0.7 * decay(u * 0.25, 0.05), [1, 0.4, 0.2]); } return tail(norm(a, 0.8), 60); }
function shake(i) { const r = rng(1861 + i * 7), a = new Float32Array(N(0.9)); for (let t = 0.01; t < 0.7; t += between(r, 0.07, 0.13)) { const s = white(N(0.07), r), g = between(r, 0.5, 1); filt(s, 'bp', between(r, 500, 1100), 1.4); for (let k = 0, o = N(t); k < s.length && o + k < a.length; k++) a[o + k] += s[k] * g * decay(k / sr, 0.018); } return tail(norm(a, 0.75), 80); }
// a man who hums five notes with a shut mouth.  0: the tune of Madhavi's man (it goes up and comes home) · 1: falls · 2: stays on two notes
export const TUNES = [[0, 2, 4, 7, 4], [7, 5, 4, 2, 0], [0, 5, 0, 5, 0]];
function hum(i) {
  const a = new Float32Array(N(3.1)), base = [147, 131, 165][i]; TUNES[i].forEach((n, k) => { const d = k === 4 ? 0.95 : 0.5, f = base * 2 ** (n / 12); tone(a, 0.02 + k * 0.5, d, (u) => f * (1 + 0.006 * Math.sin(u * d * 33)), (u) => smooth(Math.min(1, u * 7)) * smooth(Math.min(1, (1 - u) * 4)), [1, 0.5, 0.22, 0.1, 0.05]); });
  filt(a, 'lp', 900, 0.7); return tail(norm(a, 0.6), 150);
}
// hundreds of voices on one note, far away: swells and goes
function choir() {
  const r = rng(1907), L = 7, a = new Float32Array(N(L)); for (let p = 0; p < 16; p++) { const f = 138.59 * [0.5, 1, 1, 2, 1, 1.5][p % 6] * (1 + between(r, -0.006, 0.006)), w = between(r, 3, 5), ph = between(r, 0, 6), g = [0.9, 1, 1, 0.45, 1, 0.3][p % 6]; tone(a, 0, L - 0.01, (u) => f * (1 + 0.004 * Math.sin(u * L * w + ph)), (u) => g * smooth(Math.min(1, u * 2.6)) * smooth(Math.min(1, (1 - u) * 2.2)), [1, 0.45, 0.3, 0.12, 0.05]); }
  filt(a, 'lp', 1100, 0.6); return tail(norm(a, 0.6), 300);
}
const mono = (f) => (i) => [f(i)], R = (n, f) => ({ n, make: mono(f), rate: 24000, big: true, lazy: true });
export const E13_RECIPES = { house_key: R(5, key), house_bolt: R(2, bolt), house_shake: R(2, shake), river_hum: R(3, hum), river_voices: R(1, choir) };
