// Words of the guidance setting (guidance.js) and the world's guides (src/game/guide.js): the Settings row, the wind's
// hint, the clues' parts, in English and Hindi.  Short and plain.  PREVIEW TRANSLATION: made for the review page, not
// yet checked by a translator.  The Settings words are merged into the menus' words (strings.js S).
import { S } from './strings.js';

export const GW = {
  en: {
    s_guidance: 'Guide', gd_path: 'Path', gd_wind: 'Wind', gd_clues: 'Clues',
    gd_note: 'Path: gold line. Wind: gusts. Clues: spoken hints.',
    hint_touch: 'Swipe up for the wind', hint_key: 'Press Y for the wind', still: 'The wind is still',
    dirs: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'],
    close: 'Close by, to the {d}', far: 'Far off to the {d}', near: 'To the {d}, not far',
    of: '{D} of {a}', past: 'past {b}', across: 'across {b}', through: 'through {b}',
    banyan: 'the banyan',
    kinds: { ford: 'the ford', river: 'the river', gate: 'the gate', temple_grove: 'the shrine', palace: 'the palace', stable: 'the stables', arena: 'the arena',
      hall: 'the hall', shop: 'the stalls', field: 'the fields', camp: 'the camp', forest: 'the woods', house: 'the houses' },
  },
  hi: {
    s_guidance: 'राह', gd_path: 'मार्ग', gd_wind: 'वायु', gd_clues: 'संकेत',
    gd_note: 'मार्ग: सुनहरी रेखा। वायु: झोंका। संकेत: बोले सुराग।',
    hint_touch: 'हवा के लिए ऊपर सरकाएँ', hint_key: 'हवा के लिए Y दबाएँ', still: 'हवा थमी है',
    dirs: ['उत्तर', 'उत्तर-पूर्व', 'पूर्व', 'दक्षिण-पूर्व', 'दक्षिण', 'दक्षिण-पश्चिम', 'पश्चिम', 'उत्तर-पश्चिम'],
    close: 'पास ही, {d} की ओर', far: 'दूर, {d} की ओर', near: '{d} की ओर, पास ही',
    of: '{a} के {d} में', past: '{b} से आगे', across: '{b} के पार', through: '{b} से होकर',
    banyan: 'बरगद',
    kinds: { ford: 'घाट', river: 'नदी', gate: 'द्वार', temple_grove: 'देवस्थान', palace: 'महल', stable: 'अश्वशाला', arena: 'रंगभूमि',
      hall: 'सभा-भवन', shop: 'हाट', field: 'खेत', camp: 'डेरा', forest: 'वन', house: 'घर' },
  },
};
for (const l of ['en', 'hi']) if (S[l]) for (const k of ['s_guidance', 'gd_path', 'gd_wind', 'gd_clues', 'gd_note']) if (S[l][k] === undefined) S[l][k] = GW[l][k];
export const gw = (lang, k) => (GW[lang] && GW[lang][k]) ?? GW.en[k] ?? k;
