// Words of the HUD modes (hudmode.js), the touch layout editor (touch_editor.js) and their two Settings rows, in
// English and Hindi.  Short and plain: a button is one word, a label one or two.  PREVIEW TRANSLATION: made for the
// review page, not yet checked by a translator.  Merged into the menus' words (strings.js S) so Settings finds them.
import { S } from './strings.js';

export const HMW = {
  en: {
    s_hud_mode: 'HUD', hm_classic: 'Always on', hm_fade: 'Fade', hm_compass: 'Compass',
    hm_note_fade: 'Bars show only when they change', hm_note_classic: 'All bars stay on the screen', hm_note_compass: 'A strip with the directions, no round map',
    s_touch_layout: 'Touch layout', s_touch_edit: 'Edit', s_touch_note: 'Move and size the buttons',
    ed_title: 'Touch layout', ed_help: 'Drag a button. Tap it to size it.', ed_size: 'Size', ed_see: 'Opacity',
    ed_reset: 'Reset', ed_done: 'Done', ed_no: 'No room there',
    set_foot: 'On foot', set_fight: 'Fight', set_bow: 'Bow', set_sneak: 'Sneak', set_horse: 'Horse', set_chariot: 'Chariot',
    use: 'Use', n: 'N', e: 'E', s: 'S', w: 'W', sun: 'Sun',
  },
  hi: {
    s_hud_mode: 'पट्टियाँ', hm_classic: 'हमेशा', hm_fade: 'अपने-आप', hm_compass: 'दिशा',
    hm_note_fade: 'पट्टियाँ बदलने पर ही दिखेंगी', hm_note_classic: 'सब पट्टियाँ हमेशा दिखेंगी', hm_note_compass: 'गोल नक्शे की जगह दिशाओं की पट्टी',
    s_touch_layout: 'बटन जमाएँ', s_touch_edit: 'बदलें', s_touch_note: 'बटन सरकाएँ, छोटा-बड़ा करें',
    ed_title: 'बटन जमाएँ', ed_help: 'बटन खींचें। आकार के लिए छुएँ।', ed_size: 'आकार', ed_see: 'साफ़पन',
    ed_reset: 'पहले जैसा', ed_done: 'हो गया', ed_no: 'वहाँ जगह नहीं',
    set_foot: 'पैदल', set_fight: 'युद्ध', set_bow: 'धनुष', set_sneak: 'चुपके', set_horse: 'घोड़ा', set_chariot: 'रथ',
    use: 'करें', n: 'उ', e: 'पू', s: 'द', w: 'प', sun: 'सूर्य',
  },
};
for (const l of ['en', 'hi']) if (S[l]) for (const [k, v] of Object.entries(HMW[l])) if (S[l][k] === undefined) S[l][k] = v;
export const hmw = (lang, k) => (HMW[lang] && HMW[lang][k]) || HMW.en[k] || k;
