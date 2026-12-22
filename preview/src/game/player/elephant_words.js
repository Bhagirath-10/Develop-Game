// Words and voices of the ridden elephant (elephant.js), in English and Hindi, 12 words a line at most.  They are merged
// into the hero's words (words.js W) and the people's names (text.js NAMES), and the voices into the list of sound recipes
// (audio/recipes.js), so the shared files stay as they are.  PREVIEW TRANSLATION: not yet checked by a translator.
// The voices are made in code like every other sound of the page: a trumpet, the low rumble of a calm elephant, a snort,
// and a step that is felt more than heard.
import { W } from './words.js';
import { NAMES } from '../text.js';
import { RECIPES } from '../../audio/recipes.js';
import { rng, N, sr, between, filt, white, brown, tone, voice, formants, smooth, bell, norm, tail, ad } from '../../audio/synth.js';

const EW = {
  en: {
    ride_elephant: 'Climb on', ele_trumpet: 'Call', ele_calm: 'Calm', ele_charge: 'Charge', ele_sweep: 'Swing',
    ele_g2: 'Fast walk', ele_g3: 'Charge!', ele_afraid: 'Afraid', ele_bolts: 'Runs wild', ele_refuses: 'Will not go', ele_wind: 'He warns',
    ele_hello: 'Sit behind his ears. Never strike him.', ele_hint: 'Heavy and slow to turn. A charge tires him.',
    ele_warn: 'He is afraid. Calm him!', ele_bolt: 'He runs wild! Hold on!', ele_settled: 'He is calm again.', ele_spent: 'He has stopped. Give him rest.',
    ele_tired: 'He is tired. Let him walk.', ele_no: 'He is afraid. He will not hurry.', ele_fire: 'He will not go near fire.', ele_refuse: 'He will not go. Do not press him.',
    ele_room: 'No elephants here: you play with others now.', ele_noroom: 'No room to climb down here.', ele_stay: 'Wait: he must stand still first.',
    ele_deep: 'Too deep for him.', ele_steep: 'Too steep for him.', ele_story: 'The keeper takes him. Your story goes on.',
    ele_blip: 'Elephant',
    s_ele_lend: ['Take him for a walk. Bring him back.', 'He likes you. Climb on.'], s_ele_back: ['Good boy. You brought him back.', 'He is well. Thank you.'],
    s_ele_angry: ['You trampled people! Leave him alone.', 'Never again! He is no weapon.'], s_ele_fetch: ['Wait there. I will come for him.'],
    why_trampled_a_person: 'your elephant trampled a person', why_a_frightened_elephant_hurt_a_person: 'your frightened elephant hurt a person', why_knocked_a_person_down: 'your elephant knocked a person aside',
  },
  hi: {
    ride_elephant: 'चढ़ें', ele_trumpet: 'चिंघाड़', ele_calm: 'शांत करें', ele_charge: 'धावा', ele_sweep: 'सूँड़ मारें',
    ele_g2: 'तेज़ चाल', ele_g3: 'धावा!', ele_afraid: 'डरा हुआ', ele_bolts: 'बेकाबू', ele_refuses: 'नहीं चलेगा', ele_wind: 'चेताता है',
    ele_hello: 'कानों के पीछे बैठो। इसे कभी मत मारना।', ele_hint: 'भारी है, धीरे मुड़ता है। धावा थकाता है।',
    ele_warn: 'यह डर गया है। शांत करें!', ele_bolt: 'यह बेकाबू है! कसकर पकड़ें!', ele_settled: 'यह फिर शांत है।', ele_spent: 'यह रुक गया। इसे आराम दें।',
    ele_tired: 'यह थका है। धीरे चलने दें।', ele_no: 'यह डरा है। जल्दी नहीं करेगा।', ele_fire: 'यह आग के पास नहीं जाएगा।', ele_refuse: 'यह नहीं चलेगा। इसे मत दबाइए।',
    ele_room: 'यहाँ हाथी नहीं: आप औरों के साथ खेल रहे हैं।', ele_noroom: 'यहाँ उतरने की जगह नहीं।', ele_stay: 'रुकिए: पहले यह खड़ा हो जाए।',
    ele_deep: 'पानी इसके लिए गहरा है।', ele_steep: 'चढ़ाई इसके लिए खड़ी है।', ele_story: 'महावत इसे ले जाता है। कथा आगे बढ़ती है।',
    ele_blip: 'हाथी',
    s_ele_lend: ['इसे घुमा लाओ। फिर लौटा देना।', 'यह तुम्हें चाहता है। चढ़ो।'], s_ele_back: ['शाबाश। तुम इसे लौटा लाए।', 'यह ठीक है। धन्यवाद।'],
    s_ele_angry: ['तुमने लोगों को कुचला! इसे छोड़ दो।', 'फिर कभी नहीं! यह हथियार नहीं।'], s_ele_fetch: ['वहीं रुको। मैं इसे लेने आता हूँ।'],
    why_trampled_a_person: 'आपके हाथी ने किसी को कुचला', why_a_frightened_elephant_hurt_a_person: 'डरे हाथी ने किसी को चोट दी', why_knocked_a_person_down: 'हाथी ने किसी को धक्का दिया',
  },
};
for (const l of Object.keys(EW)) if (W[l]) Object.assign(W[l], EW[l]);
if (!NAMES.npc_o_mahavata) NAMES.npc_o_mahavata = { en: 'Elephant-keeper', hi: 'महावत' };
export const ELE_WORDS = EW;

const fade = (a, b) => (u) => smooth(Math.min(1, u / a)) * (u > b ? smooth((1 - u) / (1 - b)) : 1);
function trumpet(i) {           // a rough brass scream that climbs, breaks and falls into a rumble
  const r = rng(5101 + i), d = between(r, 1.7, 2.1), f0 = between(r, 300, 345);
  const v = voice(d, (u) => f0 * (0.66 + 0.7 * smooth(Math.min(1, u * 4)) - 0.55 * Math.max(0, u - 0.7)) * (1 + 0.045 * Math.sin(u * d * 57)), fade(0.07, 0.7), { H: 26, tilt: 0.55, jitter: 0.06, shimmer: 0.35, r });
  const nz = white(v.length, r); for (let k = 0; k < v.length; k++) v[k] += nz[k] * 0.32 * Math.abs(v[k]);
  const o = formants(v, [[(u) => 720 + 520 * bell(u), 2.5, 1], [() => 1900, 3, 0.7], [() => 3100, 4, 0.35]]), out = new Float32Array(N(d + 0.8)); out.set(o);
  tone(out, d * 0.5, 1.1, (u) => 36 + 8 * (1 - u), fade(0.2, 0.4), [1, 0.7, 0.5, 0.3], 0.06, r);
  filt(out, 'lp', 5200, 0.7); return tail(norm(out, 0.88), 90);
}
function rumble(i) {            // the low purr of an elephant at ease: more in the chest than in the ear
  const r = rng(5131 + i), d = between(r, 1.6, 2.2), out = new Float32Array(N(d + 0.1)), f = between(r, 27, 33);
  tone(out, 0.02, d, (u) => f * (1 + 0.12 * bell(u)) * (1 + 0.02 * Math.sin(u * 40)), fade(0.2, 0.5), [1, 0.9, 0.8, 0.55, 0.4, 0.25, 0.15], 0.05, r);
  const b = brown(out.length, r); for (let k = 0; k < out.length; k++) out[k] += b[k] * 0.1 * Math.abs(out[k]);
  filt(out, 'lp', 420, 0.7); return tail(norm(out, 0.7), 120);
}
function snort(i) {             // air through a long trunk, twice
  const r = rng(5161 + i), out = new Float32Array(N(0.95));
  for (const [t0, d, g] of [[0.01, 0.32, 1], [0.42, 0.4, 0.8]]) { const n = white(N(d), r), at = N(t0); for (let k = 0; k < n.length; k++) { const u = k / n.length, fl = 0.6 + 0.4 * Math.sin(k / sr * 2 * Math.PI * 38); out[at + k] += n[k] * g * fl * smooth(Math.min(1, u * 8)) * (1 - u) ** 1.4; } }
  filt(out, 'bp', 480, 0.7); filt(out, 'lp', 1700, 0.7); return tail(norm(out, 0.75), 60);
}
function step(i) {              // a cushioned foot with tonnes on it: a soft low thump, dust, no click
  const r = rng(5191 + i), out = new Float32Array(N(0.5)), f = between(r, 44, 56);
  tone(out, 0.004, 0.32, (u) => f * (1.25 - 0.45 * u), (u) => ad(u * 0.32, 0.012, 0.085), [1, 0.4, 0.12], 0, r);
  const n = white(N(0.24), r); for (let k = 0; k < n.length; k++) out[k] += n[k] * 0.2 * ad(k / sr, 0.018, 0.055);
  filt(out, 'lp', between(r, 620, 860), 0.7); return tail(norm(out, 0.85), 60);
}
const mono = (f) => (i) => [f(i)];
export function installSounds() {
  for (const [k, n, f] of [['ele_trumpet', 2, trumpet], ['ele_rumble', 2, rumble], ['ele_snort', 2, snort], ['ele_step', 4, step]]) if (!RECIPES[k]) RECIPES[k] = { n, make: mono(f), rate: 16000 };
}
