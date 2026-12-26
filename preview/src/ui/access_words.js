// Words of the accessibility settings and the aim assist (access.js, Settings > Access and Controls), in English and
// Hindi.  Short and plain: a label one to three words, a note one short line.  PREVIEW TRANSLATION: made for the review
// page, not yet checked by a translator.  Merged into the menus' words (strings.js S) so Settings finds them.
import { S } from './strings.js';

export const AW = {
  en: {
    s_group_access: 'Access',
    s_big_text: 'Large text', s_big_note: 'Bigger words on the HUD and menus',
    s_calm: 'Less motion', s_calm_note: 'No sway, no flashes, no blinking',
    s_marks: 'Colour-safe marks', s_marks_note: 'Marks get shapes, not just colours',
    s_taps: 'Tap, not hold', s_taps_note: 'Tap to block or draw. Tap twice for heavy.',
    s_aim: 'Aim assist', s_aim_note: 'The bow pulls to a foe near the aim', a_low: 'Low', a_high: 'High',
    tap_again: 'Tap again',
    s_mountcam: 'Riding camera', s_mountcam_note: 'The view turns behind the horse by itself', mc_on: 'On', mc_slow: 'Slow',
  },
  hi: {
    s_group_access: 'सुविधा',
    s_big_text: 'बड़े अक्षर', s_big_note: 'पट्टियों और सूचियों में बड़े शब्द',
    s_calm: 'कम हलचल', s_calm_note: 'न झूलना, न चमक, न झपकना',
    s_marks: 'रंग-सुरक्षित चिह्न', s_marks_note: 'चिह्नों के आकार भी अलग',
    s_taps: 'दबाए रखने की जगह एक बार छुएँ', s_taps_note: 'रोकने या खींचने को छुएँ। भारी वार को दो बार।',
    s_aim: 'निशाना सहायता', s_aim_note: 'धनुष पास के शत्रु की ओर मुड़ता है', a_low: 'कम', a_high: 'ज़्यादा',
    tap_again: 'फिर छुएँ',
    s_mountcam: 'सवारी का कैमरा', s_mountcam_note: 'दृश्य अपने आप घोड़े के पीछे आता है', mc_on: 'चालू', mc_slow: 'धीमा',
  },
};
for (const l of ['en', 'hi']) if (S[l]) for (const [k, v] of Object.entries(AW[l])) if (S[l][k] === undefined) S[l][k] = v;
export const aw = (lang, k) => (AW[lang] && AW[lang][k]) || AW.en[k] || k;
