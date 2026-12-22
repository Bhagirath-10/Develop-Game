// Words and voices of the wild animals (wild.js).  English and Hindi, 12 words a line at most.  The reasons for a loss of
// Dharma go into the hero's table (player/words.js), where hero.js addDharma looks for them.
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
// The voices are made in code like every other sound of the page (audio/synth.js): a jackal's howl, an elephant's
// trumpet, a chital's alarm call, parakeets, wings.  They are added to the list of recipes when wild.js is attached.
import { W } from './player/words.js';
import { RECIPES } from '../audio/recipes.js';
import { rng, N, sr, between, filt, white, tone, voice, formants, smooth, bell, norm, tail, ad } from '../audio/synth.js';

export const WILD_WORDS = {
  en: { warn: 'The elephant warns you. Step back slowly.', charge: 'It charges! Run!', wild_kill: 'You killed a peaceful animal', wild_cow: 'You killed a cow' },
  hi: { warn: 'हाथी चेतावनी दे रहा है। धीरे पीछे हटो।', charge: 'हाथी झपटा! भागो!', wild_kill: 'तुमने शांत पशु को मारा', wild_cow: 'तुमने गाय को मारा' },
};
const WHY = {
  en: { why_wild_kill: 'you killed a peaceful animal', why_wild_cow: 'you killed a cow' },
  hi: { why_wild_kill: 'शांत पशु को मारा', why_wild_cow: 'गाय को मारा' },
};
export const ww = (lang, k) => (WILD_WORDS[lang] || WILD_WORDS.en)[k] ?? WILD_WORDS.en[k] ?? k;

const fade = (a, b) => (u) => smooth(Math.min(1, u / a)) * (u > b ? smooth((1 - u) / (1 - b)) : 1);
function howl(i) {              // a long rising cry that breaks, answered by two shorter ones
  const r = rng(2101 + i), a = new Float32Array(N(3.4)), f0 = between(r, 520, 640);
  const cry = (t, d, f, g) => { const v = voice(d, (u) => f * (0.72 + 0.42 * smooth(Math.min(1, u * 2.4)) - 0.22 * Math.max(0, u - 0.6)) * (1 + 0.012 * Math.sin(u * d * 34)), fade(0.12, 0.65), { H: 9, tilt: 1.5, jitter: 0.012, shimmer: 0.06, r }); const o = formants(v, [[() => 820, 3, 1], [() => 1700, 5, 0.35]]); const at = N(t); for (let k = 0; k < o.length && at + k < a.length; k++) a[at + k] += o[k] * g; };
  cry(0.02, 1.7, f0, 1); cry(1.5, 0.75, f0 * 1.16, 0.6); cry(2.2, 0.9, f0 * 1.05, 0.5);
  filt(a, 'lp', 3000, 0.7); return tail(norm(a, 0.7), 80);
}
function trumpet(i) {           // a rough brass scream that rises, holds and falls into a rumble
  const r = rng(2131 + i), d = between(r, 1.3, 1.7), f0 = between(r, 290, 350);
  const v = voice(d, (u) => f0 * (0.7 + 0.62 * smooth(Math.min(1, u * 4.5)) - 0.5 * Math.max(0, u - 0.7)) * (1 + 0.05 * Math.sin(u * d * 60)), fade(0.08, 0.7), { H: 26, tilt: 0.55, jitter: 0.06, shimmer: 0.35, r });
  const nz = white(v.length, r); for (let k = 0; k < v.length; k++) v[k] += nz[k] * 0.3 * Math.abs(v[k]);
  const o = formants(v, [[(u) => 700 + 500 * bell(u), 2.5, 1], [() => 1900, 3, 0.7], [() => 3100, 4, 0.35]]), out = new Float32Array(N(d + 0.7)); out.set(o);
  tone(out, d * 0.55, 0.9, (u) => 34 + 8 * (1 - u), fade(0.2, 0.4), [1, 0.7, 0.5, 0.3], 0.06, r);
  filt(out, 'lp', 5200, 0.7); return tail(norm(out, 0.85), 90);
}
function alarm(i) {             // the chital's sharp whistle-bark, once or twice
  const r = rng(2161 + i), a = new Float32Array(N(0.95)), f = between(r, 1150, 1400);
  for (let c = 0; c < 1 + (i % 2); c++) { const at = 0.02 + c * 0.42; tone(a, at, 0.2, (u) => f * (0.8 + 0.5 * bell(Math.min(1, u * 1.5))), (u) => ad(u * 0.2, 0.012, 0.075), [1, 0.35, 0.18], 0.02, r); const b = white(N(0.05), r), k0 = N(at); for (let k = 0; k < b.length; k++) a[k0 + k] += b[k] * 0.25 * ad(k / sr, 0.002, 0.02); }
  filt(a, 'bp', f, 0.8); return tail(norm(a, 0.7), 40);
}
function parakeet(i) {          // a screech in flight: three or four quick ones
  const r = rng(2191 + i), a = new Float32Array(N(1.1)); let t = 0.02;
  for (let c = 0; c < 3 + (i % 2); c++) { const f = between(r, 2500, 3100), d = between(r, 0.08, 0.13); tone(a, t, d, (u) => f * (1.08 - 0.2 * u) * (1 + 0.05 * Math.sin(u * 40)), fade(0.15, 0.5), [1, 0.5, 0.25], 0.04, r); t += d + between(r, 0.06, 0.16); }
  filt(a, 'lp', 8000, 0.7); return tail(norm(a, 0.45), 40);
}
function wings(i) {             // a flock goes up: many soft beats that run together and thin out
  const r = rng(2221 + i), a = new Float32Array(N(1.6)); const n = white(a.length, r); filt(n, 'bp', 520, 0.8);
  for (let b = 0; b < 6; b++) { const t0 = r() * 0.25, hz = between(r, 9, 14); for (let k = N(t0); k < a.length; k++) { const t = k / sr - t0, p = (t * hz) % 1; a[k] += n[(k + b * 977) % n.length] * Math.max(0, 1 - p * 3.2) * Math.exp(-t * 1.9) * Math.min(1, t * 14); } }
  filt(a, 'lp', 2600, 0.7); return tail(norm(a, 0.6), 60);
}
function hooves(i) {            // a herd breaks into a run on soft ground: a rolling patter that goes away
  const r = rng(2251 + i), a = new Float32Array(N(2.2));
  for (let k = 0; k < 46; k++) { const t = r() ** 1.3 * 1.9, g = (1 - t / 2.1) * between(r, 0.4, 1); tone(a, t, 0.07, (u) => between(r, 70, 105) * (1 - 0.35 * u), (u) => g * ad(u * 0.07, 0.002, 0.018)); const s = white(N(0.03), r), at = N(t); for (let q = 0; q < s.length && at + q < a.length; q++) a[at + q] += s[q] * g * 0.22 * ad(q / sr, 0.001, 0.009); }
  filt(a, 'lp', 1700, 0.7); return tail(norm(a, 0.75), 120);
}

let done = false;
export function installWild() {
  if (done) return; done = true;
  for (const lang of ['en', 'hi']) if (W[lang]) for (const [k, v] of Object.entries(WHY[lang])) if (W[lang][k] == null) W[lang][k] = v;
  const mono = (f) => (i) => [f(i)];
  for (const [k, n, f] of [['wild_howl', 2, howl], ['wild_trumpet', 2, trumpet], ['wild_alarm', 3, alarm], ['wild_parakeet', 3, parakeet], ['wild_wings', 2, wings], ['wild_hooves', 2, hooves]]) if (!RECIPES[k]) RECIPES[k] = { n, make: mono(f), rate: /howl|trumpet|hooves|wings/.test(k) ? 16000 : undefined };
}
