// The words of the three heroes: their names, who each one is (the first time he or she is played), the hero wheel, the
// reasons why one cannot be played now, their own weapons.  English and Hindi, short (12 words a line at most).
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
import { NAMES } from './text.js';
import { W, ITEM } from './player/words.js';
import { HW } from './player/heat_words.js';
import { ICON } from '../ui/controls.js';

export const HERO_NAMES = {
  p_sainik: { en: 'Sainik', hi: 'सैनिक' },
  p_bhanu: { en: 'Bhanu', hi: 'भानु' },
  p_vasanti: { en: 'Vasanti', hi: 'वसंती' },          // (as the mission files write her, 90 times of 105)
};
const T = {
  en: {
    title: 'Who do you play?', help_touch: 'Tap a hero', help_kb: 'Let go to choose', help_pad: 'Stick, then A',
    play: 'Play', you: 'Now', missions: 'missions', mission: 'mission',
    not_met: 'Not met yet', busy_story: 'Busy in the story', busy_job: 'Finish the work first', danger: 'Not in danger', get_off: 'Get off first', not_now: 'Not now',
    not_here: 'Not here', not_in_room: 'Not in a room', is_you: 'You play this one', loading: 'On the way…', close: 'Close', button: 'Heroes', only: 'The story waits for',
    // the first time each is played: who is this
    who_p_sainik: "You are the Sainik, a potter's son who became a soldier.",
    who_p_bhanu: 'You are Bhanu of Anga, a charioteer who grew up beside Karna.',
    who_p_vasanti: 'You are Vasanti, a maid of the queens, and Vidura\'s secret eyes.',
    how_p_sainik: 'Bow, sword and shield: he is the best in a fight.',
    how_p_bhanu: 'Horses and chariots obey him. Focus slows time in the saddle.',
    how_p_vasanti: 'Few notice her. Come from behind and take a man down.',
    at_stables: 'At the royal stables', at_lane: "In the charioteers' lane", at_gate: 'At the palace gate', at_steps: 'On the river steps', at_lodging: 'At the lodging', at_left: 'Where you left off', here: 'Here',
    k_heroes: 'Hero wheel (hold)', focus: 'Focus',
  },
  hi: {
    title: 'किसे खेलेंगे?', help_touch: 'एक नायक छुएँ', help_kb: 'छोड़कर चुनें', help_pad: 'स्टिक, फिर A',
    play: 'खेलें', you: 'अभी', missions: 'अभियान', mission: 'अभियान',
    not_met: 'अभी मिले नहीं', busy_story: 'कथा में व्यस्त', busy_job: 'पहले काम पूरा करें', danger: 'संकट में नहीं', get_off: 'पहले उतरें', not_now: 'अभी नहीं',
    not_here: 'यहाँ नहीं', not_in_room: 'साझा कक्ष में नहीं', is_you: 'यही आप हैं', loading: 'पहुँच रहे हैं…', close: 'बंद करें', button: 'नायक', only: 'कथा इनकी राह देखती है:',
    who_p_sainik: 'आप सैनिक हैं: कुम्हार का बेटा, जो योद्धा बना।',
    who_p_bhanu: 'आप अंग के भानु हैं: सारथी, कर्ण के साथ पले।',
    who_p_vasanti: 'आप वसंती हैं: रानियों की सैरंध्री, विदुर की गुप्त आँख।',
    how_p_sainik: 'धनुष, तलवार और ढाल: लड़ाई में सबसे आगे।',
    how_p_bhanu: 'घोड़े और रथ उनकी सुनते हैं। ध्यान से समय धीमा।',
    how_p_vasanti: 'उन पर कम नज़र जाती है। पीछे से आकर गिराएँ।',
    at_stables: 'राजकीय अश्वशाला में', at_lane: 'सूतों के मोहल्ले में', at_gate: 'राजद्वार पर', at_steps: 'नदी के घाट पर', at_lodging: 'डेरे पर', at_left: 'जहाँ छोड़ा था', here: 'यहीं',
    k_heroes: 'नायक चक्र (दबाए रखें)', focus: 'ध्यान',
  },
};
export const heroWord = (lang, k) => (T[lang] || T.en)[k] ?? T.en[k] ?? k;
export const heroName = (id, lang) => { const n = HERO_NAMES[id]; return n ? n[lang] || n.en : id; };
export const HERO_WORDS = T;          // the test: every key in both languages, no line over 12 words

export const PLACE_WORD = { loc_royal_stables: 'at_stables', loc_suta_quarter: 'at_lane', loc_hastinapura_palace_gate: 'at_gate', loc_hastina_steps: 'at_steps', loc_sainik_lodging: 'at_lodging' };

// into the game's own tables: the speaker's name of a line, the names of the small weapons, their signs on the buttons
for (const [id, n] of Object.entries(HERO_NAMES)) { NAMES[id] = n; NAMES['npc_' + id] = n; }
Object.assign(W.en, { goad: 'Goad', dagger: 'Dagger' }); Object.assign(W.hi, { goad: 'अंकुश', dagger: 'कटार' });
Object.assign(HW.en, { d_w_dagger: 'a dagger', d_w_goad: 'a goad' }); Object.assign(HW.hi, { d_w_dagger: 'कटार', d_w_goad: 'अंकुश' });
if (!ITEM.item_dagger) ITEM.item_dagger = { en: 'Dagger', hi: 'कटार' };
if (!ITEM.item_goad) ITEM.item_goad = { en: 'Goad', hi: 'अंकुश' };
Object.assign(ICON, { dagger: '<path d="M17 5l2 2-7 8-3-3zM8 13l3 3M9 15l-4 4"/>', goad: '<path d="M4 20L17 7M17 7l3-3M15 9c3 0 5 1 5 4"/>',
  heroes: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M3 19c0-4 2-6 5-6s5 2 5 6M13 14c4-2 8 0 8 5"/>' });
