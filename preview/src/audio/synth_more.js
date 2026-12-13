// More sounds made in code (no files), with the tools of synth.js: the drums, strings and bells of the period for the
// score (music.js: the mridanga and the dhol, the dundubhi war drum, the vina, the temple bell, a small gold chime),
// the people's voices (voices.js: the watch's shout, screams, a trader's call, a gasp, a near crowd), and the horse's
// unshod hooves on each ground and the chariot's wheels (hooves.js).  Seeded, so a sound is the same on every run.
import { SA, rng, sr, N, TAU, between, filt, resonate, white, brown, grains, decay, ad, smooth, bell, tone, voice, formants, pluck, strike, norm, tail, loop, periodic, addWrapped, murmurLoop } from './synth.js';

// ---------------------------------------------------------------- the mridanga (a barrel drum: a bass head and a tuned treble head)
function mridanga(stroke) {
  const r = rng(1101 + stroke.length * 7 + stroke.charCodeAt(0)), a = new Float32Array(N(0.55)), f = SA * 2;
  const bass = (g) => {      // the left head: a round low boom that does not bend (no wrist as on later drums)
    tone(a, 0, 0.5, (u) => 86 * (1 - 0.06 * u), (u) => g * decay(u * 0.5, 0.13), [1, 0.35, 0.12]);
    const s = white(N(0.025), r); filt(s, 'lp', 260, 0.8); for (let k = 0; k < s.length; k++) a[k] += s[k] * g * decay(k / sr, 0.006) * 2.2;
  };
  const ring = (g) => strike(a, 0, f, [[1, 1, 0.22], [2, 0.55, 0.16], [3, 0.3, 0.1], [4.02, 0.15, 0.06]], g, r, 0.2);
  const slap = (g) => { const s = white(N(0.05), r); filt(s, 'bp', 1500, 1.1); for (let k = 0; k < s.length; k++) a[k] += s[k] * g * decay(k / sr, 0.01) * 1.6; strike(a, 0, f, [[1, 0.35, 0.035], [2, 0.25, 0.025]], g * 0.6, r, 0); };
  if (stroke === 'tha') bass(1);
  else if (stroke === 'ta') slap(1);
  else if (stroke === 'nam') ring(1);
  else if (stroke === 'dhin') { ring(0.8); bass(0.85); }
  filt(a, 'lp', 5500, 0.7);
  return tail(norm(a, 0.8), 60);
}
// ---------------------------------------------------------------- the dhol: a big two-headed drum beaten with a bent stick and a thin one
function dhol(stroke, i) {
  const r = rng(1121 + i * 13 + stroke.length), a = new Float32Array(N(stroke === 'dagga' ? 0.6 : 0.25));
  if (stroke === 'dagga') {
    const f0 = between(r, 62, 70);
    tone(a, 0, 0.55, (u) => f0 * (1.25 - 0.25 * smooth(Math.min(1, u * 4))), (u) => decay(u * 0.55, 0.16), [1, 0.4, 0.15]);
    const s = white(N(0.04), r); filt(s, 'lp', 400, 0.8); for (let k = 0; k < s.length; k++) a[k] += s[k] * decay(k / sr, 0.008) * 2.5;
  } else {
    const s = white(N(0.06), r); filt(s, 'hp', 1800, 0.8); for (let k = 0; k < s.length; k++) a[k] += s[k] * decay(k / sr, 0.006) * 1.4;
    strike(a, 0, between(r, 560, 640), [[1, 1, 0.05], [1.6, 0.5, 0.035], [2.3, 0.3, 0.02]], 0.7, r, 0.3);
  }
  filt(a, 'lp', 7000, 0.7);
  return tail(norm(a, 0.85), 40);
}
// ---------------------------------------------------------------- the dundubhi: the great war drum (felt as much as heard)
function dundubhi(i) {
  const r = rng(1141 + i), a = new Float32Array(N(1.6)), f0 = between(r, 46, 52);
  tone(a, 0, 1.55, (u) => f0 * (1.12 - 0.12 * smooth(Math.min(1, u * 3))), (u) => decay(u * 1.55, 0.42), [1, 0.5, 0.18, 0.08]);
  const rb = brown(a.length, r); filt(rb, 'lp', 160, 0.7); for (let k = 0; k < a.length; k++) a[k] += rb[k] * 2.2 * ad(k / sr, 0.01, 0.3);
  const s = white(N(0.05), r); filt(s, 'lp', 600, 0.8); for (let k = 0; k < s.length; k++) a[k] += s[k] * decay(k / sr, 0.01) * 1.5;
  return tail(norm(a, 0.9), 120);
}
// ---------------------------------------------------------------- the vina: a plucked string with a buzzing bridge (played at any pitch by rate)
function vina(i) {
  const r = rng(1161 + i), a = new Float32Array(N(2.4));
  pluck(a, 0, SA * 2, 2.4, { fb: 0.9975, bright: 0.55, gain: 1, r });
  pluck(a, 0.004, SA * 2 * 1.002, 2.2, { fb: 0.997, bright: 0.4, gain: 0.35, r });
  const max = norm(a.slice(), 1); for (let k = 0; k < a.length; k++) a[k] = a[k] * 0.7 + Math.tanh(max[k] * 3) * 0.18 * decay(k / sr, 0.5);   // the bridge's buzz
  filt(a, 'lp', 4200, 0.7);
  return tail(norm(a, 0.75), 200);
}
// ---------------------------------------------------------------- the temple bell (ghanta), and a small gold chime (two little bells)
function ghanta(i) {
  const r = rng(1181 + i), a = new Float32Array(N(3.2)), f = 880;
  strike(a, 0, f, [[1, 1, 1.6], [2.0, 0.5, 1.0], [2.76, 0.4, 0.7], [4.07, 0.22, 0.4], [5.4, 0.15, 0.28], [8.9, 0.08, 0.15]], 1, r, 0.25);
  for (let k = 0; k < a.length; k++) a[k] *= 1 + 0.12 * Math.sin(TAU * 3.1 * k / sr) * Math.min(1, k / sr * 2);     // the beat of the two nearly equal modes
  return tail(norm(a, 0.6), 200);
}
function goldChime(i) {
  const r = rng(1191 + i), a = new Float32Array(N(1.2));
  const m = [[1, 1, 0.45], [2.32, 0.5, 0.22], [4.25, 0.3, 0.12], [6.63, 0.15, 0.08]];
  strike(a, 0, 2349, m, 0.8, r, 0.05); strike(a, 0.075, 3136, m, 1, r, 0.05); strike(a, 0.16, 3520, m, 0.5, r, 0.03);
  filt(a, 'lp', 9000, 0.7);
  return tail(norm(a, 0.55), 120);
}

// ---------------------------------------------------------------- voices: shouts and cries (no words: a buzzing glottis through moving vowels)
const VOW = { a: [800, 1250, 2600], e: [500, 1900, 2550], i: [320, 2300, 3000], o: [520, 900, 2500], u: [340, 850, 2400], ae: [650, 1700, 2500] };
// a run of syllables: [{ d seconds, f(u) pitch, v0 vowel, v1 vowel (glide), h breath at the start 0..1, gap after, loud }]
function speak(syl, { tilt = 0.85, jitter = 0.02, shimmer = 0.08, H = 26, breath = 0.12, r }) {
  let total = 0.05; for (const s of syl) total += s.d + (s.gap || 0);
  const out = new Float32Array(N(total + 0.15)); let t = 0.02;
  for (const s of syl) {
    const v = voice(s.d, s.f, (u) => (s.loud ?? 1) * smooth(Math.min(1, u * 7)) * (u > 0.7 ? (1 - u) / 0.3 : 1), { H, tilt, jitter, shimmer, r });
    const nz = white(v.length, r); for (let k = 0; k < v.length; k++) { const u = k / v.length; v[k] += nz[k] * (breath + (s.h || 0) * Math.max(0, 1 - u * 6)) * (0.4 + Math.abs(v[k])); }
    const A = VOW[s.v0], B = VOW[s.v1 || s.v0], g = (j) => (u) => A[j] + (B[j] - A[j]) * smooth(Math.min(1, u * 1.6));
    const fo = formants(v, [[g(0), 5, 1], [g(1), 7, 0.75], [g(2), 9, 0.35]]);
    const i0 = N(t); for (let k = 0; k < fo.length && i0 + k < out.length; k++) out[i0 + k] += fo[k];
    t += s.d + (s.gap || 0);
  }
  filt(out, 'hp', 120, 0.7); filt(out, 'lp', 6000, 0.7);
  return tail(norm(out, 0.85), 40);
}
function halt(i) {              // the watch: "Ru-KO!" (stop!), "TISH-tha!" (stand!), a long "HAAA!"
  const r = rng(1201 + i), f0 = between(r, 165, 205);
  if (i % 3 === 0) return speak([{ d: 0.11, f: () => f0, v0: 'u', loud: 0.7 }, { d: 0.42, f: (u) => f0 * (1.25 + 0.15 * bell(u * 1.5) - 0.3 * Math.max(0, u - 0.6)), v0: 'o', h: 0.3 }], { r, tilt: 0.75 });
  if (i % 3 === 1) return speak([{ d: 0.16, f: () => f0 * 1.2, v0: 'i', h: 0.25, gap: 0.05 }, { d: 0.38, f: (u) => f0 * (1.15 - 0.25 * u), v0: 'a', h: 0.5 }], { r, tilt: 0.75 });
  return speak([{ d: 0.6, f: (u) => f0 * (1.1 + 0.25 * bell(Math.min(1, u * 1.3)) - 0.2 * u), v0: 'a', v1: 'ae', h: 0.9 }], { r, tilt: 0.7, jitter: 0.03 });
}
function scream(i) {            // a fleeing woman's or man's scream: high, shaking, rough
  const r = rng(1221 + i), woman = i % 2 === 0, f0 = woman ? between(r, 620, 760) : between(r, 330, 420), d = between(r, 0.7, 1.05), vib = between(r, 5, 8);
  return speak([{ d, f: (u) => f0 * (1 + 0.35 * smooth(Math.min(1, u * 4)) - 0.25 * Math.max(0, u - 0.6)) * (1 + 0.03 * Math.sin(TAU * vib * u * d)), v0: 'a', v1: r() < 0.5 ? 'e' : 'ae', h: 0.4 }],
    { r, tilt: 0.6, jitter: 0.045, shimmer: 0.3, breath: 0.22, H: woman ? 14 : 20 });
}
function trader(i) {            // a trader's sing-song call: "AA-o! Le-lo, le-lo!" (come! buy, buy!)
  const r = rng(1241 + i), f0 = between(r, 150, 190), k = i % 2 ? 1.12 : 1;
  return speak([
    { d: 0.32, f: (u) => f0 * k * (1 + 0.15 * smooth(u)), v0: 'a', h: 0.2 },
    { d: 0.5, f: (u) => f0 * k * (1.15 - 0.2 * smooth(u)), v0: 'o', gap: 0.18 },
    { d: 0.14, f: () => f0 * k * 1.1, v0: 'e', loud: 0.8 }, { d: 0.3, f: (u) => f0 * k * (1.2 - 0.1 * u), v0: 'o', gap: 0.06 },
    { d: 0.14, f: () => f0 * k * 1.05, v0: 'e', loud: 0.75 }, { d: 0.42, f: (u) => f0 * k * (1.12 - 0.15 * u), v0: 'o' },
  ], { r, tilt: 1.05, jitter: 0.015, breath: 0.06 });
}
function gasp() {               // a few people at once: "Oh!" (a weapon drawn among them)
  const r = rng(1261), out = new Float32Array(N(0.9));
  for (let p = 0; p < 4; p++) {
    const f0 = p % 2 ? between(r, 230, 290) : between(r, 120, 160), at = N(between(r, 0, 0.12));
    const v = speak([{ d: between(r, 0.3, 0.5), f: (u) => f0 * (1.15 - 0.3 * u), v0: 'o', v1: 'u', h: 0.6 }], { r, tilt: 1, breath: 0.2 });
    for (let k = 0; k < v.length && at + k < out.length; k++) out[at + k] += v[k] * between(r, 0.5, 1);
  }
  filt(out, 'lp', 3500, 0.7);
  return tail(norm(out, 0.7), 60);
}

// ---------------------------------------------------------------- hooves (unshod: no iron shoes in this age) and the chariot's wheels
function hoof(kind, i) {
  const r = rng(1301 + i * 11 + kind.charCodeAt(0) * 3), a = new Float32Array(N(0.26));
  const th = white(N(0.09), r); for (let k = 0; k < th.length; k++) th[k] *= ad(k / sr, 0.0015, kind === 'soft' ? 0.03 : 0.018);
  filt(th, 'lp', kind === 'soft' ? 200 : 300, 0.9); for (let k = 0; k < th.length; k++) a[k] += th[k] * 4;
  tone(a, 0, 0.08, (u) => between(r, 70, 90) * (1 - 0.3 * u), (u) => 0.4 * decay(u * 0.08, 0.018));
  if (kind !== 'soft') {        // the hoof wall on hard ground: a dull, hollow clop (horn, not metal)
    const x = new Float32Array(a.length); x[0] = 1; x[2] = -0.5;
    const f = kind === 'hard' ? between(r, 1050, 1350) : between(r, 650, 800);
    resonate(x, [[f, 9, kind === 'hard' ? 0.9 : 0.5], [f * 1.9, 8, 0.3], [f * 0.55, 6, 0.4]], a);
    grains(a, r, 0.002, 0.07, kind === 'hard' ? 900 : 1800, kind === 'hard' ? 0.15 : 0.35, (u) => 1 - u);
  } else {                       // grass and sand: a soft thud and the blades brushed
    const s = white(a.length, r); for (let k = 0; k < a.length; k++) s[k] *= ad(k / sr, 0.01, 0.05) * 0.25; filt(s, 'hp', 2000, 0.7); for (let k = 0; k < a.length; k++) a[k] += s[k];
  }
  filt(a, 'lp', 6000, 0.7);
  return tail(norm(a, 0.9));
}
function wheelLoop() {          // wooden wheels on a dirt road: a low rumble, the spokes' beat, grit and a creak now and then (2.4 s)
  const r = rng(1351), L = N(2.4), X = N(0.3), n = L + X;
  const lo = brown(n, r); filt(lo, 'lp', 170, 0.7);
  const beat = periodic(n, r, [6, 12], 0.7);
  const out = new Float32Array(n);
  for (let k = 0; k < n; k++) out[k] = lo[k] * 2.4 * (0.5 + 0.7 * beat[k]);
  const g = new Float32Array(n); grains(g, r, 0, n / sr, 700, 0.5); filt(g, 'bp', 2400, 0.8);
  for (let k = 0; k < n; k++) out[k] += g[k];
  const o = loop(out, L);
  for (let c = 0; c < 3; c++) {    // the axle and the car's joints creak
    const x = new Float32Array(N(0.25)); let t = 0; while (t < 0.2) { x[N(t)] = between(r, 0.2, 0.6); t += 1 / between(r, 40, 70); }
    const y = resonate(x, [[between(r, 480, 620), 16, 1], [1200, 12, 0.4]]); for (let k = 0; k < y.length; k++) y[k] *= 0.35;
    addWrapped(o, y, Math.floor(r() * L));
  }
  return norm(o, 0.7);
}

const mono = (f) => (i) => [f(i)];
export const MORE_RECIPES = {
  ...Object.fromEntries(['tha', 'ta', 'nam', 'dhin'].map((k) => ['mrd_' + k, { n: 1, make: mono(() => mridanga(k)) }])),
  dhol_dagga: { n: 2, make: mono((i) => dhol('dagga', i)) }, dhol_tilli: { n: 2, make: mono((i) => dhol('tilli', i)) },
  dundubhi: { n: 1, make: mono(dundubhi), rate: 16000 }, vina: { n: 1, make: mono(vina) }, ghanta: { n: 1, make: mono(ghanta) }, chime_gold: { n: 1, make: mono(goldChime) },
  // the voices are long to make: never made on the spot during play (big), only in turn (silent until then)
  shout_halt: { n: 3, make: mono(halt), big: true }, scream: { n: 4, make: mono(scream), big: true }, call_trader: { n: 2, make: mono(trader), big: true }, gasp: { n: 1, make: mono(gasp), big: true },
  ...Object.fromEntries(['soft', 'dirt', 'hard'].map((k) => ['hoof_' + k, { n: 4, make: mono((i) => hoof(k, i)) }])),
  wheel_roll: { n: 1, make: () => [wheelLoop()], rate: 16000 },
  bed_crowd: { n: 1, make: () => murmurLoop(8, 771, 6, false), big: true, rate: 16000 },
};
