// Words of the curiosities (curio.js, doc 18 CU4 / CU5 / CU8): the 27 star stones (the nakshatras), the animals that
// lead to secrets, the high places, the Moon's stone, in English and Hindi.  Short simple words (wave-2 text rules).
// The context button's words are added to the hero's table W at load, so words.js needs no new lines.
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
import { W } from './player/words.js';

// the 27 nakshatras (lunar mansions), in their order from Ashvini; three nines (doc 18 CU4: rewards at 9 / 18 / 27)
export const NAK = [
  ['Ashvini', 'अश्विनी'], ['Bharani', 'भरणी'], ['Krittika', 'कृत्तिका'], ['Rohini', 'रोहिणी'], ['Mrigashira', 'मृगशिरा'],
  ['Ardra', 'आर्द्रा'], ['Punarvasu', 'पुनर्वसु'], ['Pushya', 'पुष्य'], ['Ashlesha', 'आश्लेषा'],
  ['Magha', 'मघा'], ['Purva Phalguni', 'पूर्व फाल्गुनी'], ['Uttara Phalguni', 'उत्तर फाल्गुनी'], ['Hasta', 'हस्त'], ['Chitra', 'चित्रा'],
  ['Swati', 'स्वाति'], ['Vishakha', 'विशाखा'], ['Anuradha', 'अनुराधा'], ['Jyeshtha', 'ज्येष्ठा'],
  ['Mula', 'मूल'], ['Purva Ashadha', 'पूर्वाषाढ़ा'], ['Uttara Ashadha', 'उत्तराषाढ़ा'], ['Shravana', 'श्रवण'], ['Dhanishtha', 'धनिष्ठा'],
  ['Shatabhisha', 'शतभिषा'], ['Purva Bhadrapada', 'पूर्व भाद्रपद'], ['Uttara Bhadrapada', 'उत्तर भाद्रपद'], ['Revati', 'रेवती'],
];

export const CW = {
  en: {
    // the context button (one word)
    take_stone: 'Take', climb_up: 'Climb', climb_down: 'Go down', open_cache: 'Open', read_stone: 'Read',
    // star stones
    stone_got: '{name} · {n}/27', stone_hint: 'Star stones glint at dusk',
    group_name: ['The first nine stars', 'The middle nine stars', 'The last nine stars'],
    group_done: '{group}: all found', group_gift: ['The Ashvins heal. Honey and salve.', 'Calm, like the night sky.', 'Gold for the long road.'],
    all_done: 'All 27 stars. Where does the Moon rest?',
    // high places
    view_top: 'You see far from here', view_marks: '{n} new marks on the map', view_none: 'Nothing new in sight',
    view_name: { v_west_gate: 'West gate wall', v_ne_tower: 'River tower', v_sw_tower: 'Herders tower', v_varana_gate: 'Varanavata wall' },
    // circles on the map (three words)
    note_stone: 'a star stone?', note_crow: 'a white crow?', note_dog: 'a stray dog?', note_kingfisher: 'a kingfisher?', note_secret: "the Moon's stone?",
    // the animals
    seen_crow: 'A white crow watches you', seen_dog: 'A stray dog wags at you', seen_kingfisher: 'A kingfisher calls',
    follow: 'Follow it', lost_bird: 'It flew away', lost_dog: 'It ran off', cache_here: 'Something is hidden here',
    gift_crow: 'Old gold, left with the dead.', gift_dog: 'The dog eats. Dharma keeps such friends.', gift_kingfisher: "A boatman's lost bowl.",
    // the Moon's stone (Adi Parva, Shalya Parva: the 27 stars, Daksha's daughters, wed to the Moon)
    secret_lore: [
      'Twenty-seven stars. One Moon.',
      'The stars were Daksha\'s daughters, the Moon\'s wives.',
      'He loved Rohini most. Daksha cursed him to fade.',
      'He bathed at Prabhasa. Now he fades and grows again.',
      'The Kurus are the Moon\'s children. This is his stone.',
    ],
    secret_found: "The Moon's stone",
    // the Chronicle (medals_ui.js)
    curio: 'Secrets', c_stones: 'Star stones', c_animals: 'Animals followed', c_views: 'High places', c_secret: "Moon's stone", c_yes: 'Found', c_no: '—',
  },
  hi: {
    take_stone: 'उठाएँ', climb_up: 'चढ़ें', climb_down: 'उतरें', open_cache: 'खोलें', read_stone: 'पढ़ें',
    stone_got: '{name} · {n}/27', stone_hint: 'नक्षत्र-शिला साँझ को चमकती है',
    group_name: ['पहले नौ नक्षत्र', 'बीच के नौ नक्षत्र', 'अंतिम नौ नक्षत्र'],
    group_done: '{group}: सब मिले', group_gift: ['अश्विनीकुमार वैद्य हैं। मधु और लेप।', 'रात के आकाश-सी शांति।', 'लंबी राह के लिए सोना।'],
    all_done: 'सत्ताईस नक्षत्र। चंद्र कहाँ विश्राम करता है?',
    view_top: 'यहाँ से दूर तक दिखता है', view_marks: 'नक़्शे पर {n} नए चिह्न', view_none: 'कुछ नया नहीं दिखा',
    view_name: { v_west_gate: 'पश्चिम द्वार की दीवार', v_ne_tower: 'नदी का बुर्ज', v_sw_tower: 'ग्वालों का बुर्ज', v_varana_gate: 'वारणावत की दीवार' },
    note_stone: 'नक्षत्र-शिला?', note_crow: 'सफ़ेद कौआ?', note_dog: 'आवारा कुत्ता?', note_kingfisher: 'किलकिला?', note_secret: 'चंद्र-शिला?',
    seen_crow: 'एक सफ़ेद कौआ देख रहा है', seen_dog: 'एक आवारा कुत्ता पूँछ हिलाता है', seen_kingfisher: 'एक किलकिला पुकारता है',
    follow: 'पीछे चलें', lost_bird: 'वह उड़ गया', lost_dog: 'वह भाग गया', cache_here: 'यहाँ कुछ छिपा है',
    gift_crow: 'पुराना सोना, मृतकों के पास छूटा।', gift_dog: 'कुत्ता खाता है। धर्म ऐसे मित्रों को नहीं भूलता।', gift_kingfisher: 'नाविक का खोया कटोरा।',
    secret_lore: [
      'सत्ताईस नक्षत्र। एक चंद्र।',
      'नक्षत्र दक्ष की पुत्रियाँ थीं, चंद्र की पत्नियाँ।',
      'चंद्र को रोहिणी सबसे प्रिय थी। दक्ष ने क्षय का शाप दिया।',
      'प्रभास में स्नान किया। अब वह घटता और बढ़ता है।',
      'कुरु चंद्र की संतान हैं। यह उसकी शिला है।',
    ],
    secret_found: 'चंद्र-शिला',
    curio: 'रहस्य', c_stones: 'नक्षत्र-शिलाएँ', c_animals: 'पशु के पीछे', c_views: 'ऊँचे स्थान', c_secret: 'चंद्र-शिला', c_yes: 'मिली', c_no: '—',
  },
};

// a word in the language (English if missing); o fills {keys}
export function cw(lang, k, o) {
  const L = CW[lang] || CW.en; let s = L[k] ?? CW.en[k] ?? k;
  if (o && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (m, x) => (o[x] != null ? o[x] : m));
  return s;
}
export function nakName(i, lang) { const n = NAK[i]; return n ? (lang === 'hi' ? n[1] : n[0]) : '?'; }

// the context button's words into the hero's table (controls.js reads them through hero.w)
let done = false;
export function installCurioWords() {
  if (done) return; done = true;
  for (const lang of ['en', 'hi']) {
    if (!W[lang]) continue;
    for (const k of ['take_stone', 'climb_up', 'climb_down', 'open_cache', 'read_stone']) if (W[lang][k] == null) W[lang][k] = CW[lang][k];
  }
}
