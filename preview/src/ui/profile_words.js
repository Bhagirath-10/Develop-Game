// Words of the player profiles, the Journey screen and the "Mission complete" card (profile_ui.js, journey.js), in
// English and Hindi.  Short and plain: a button is one word, a label one or two.  PREVIEW TRANSLATION: made for the
// review page, not yet checked by a translator.  {n} / {name} are filled in by the code.
export const PW = {
  en: {
    who: 'Who is playing?', name: 'Name', player_n: 'Player {n}', crest: 'Crest', play: 'Play',
    players: 'Players', new_player: 'New player', edit: 'Edit', save: 'Save', delete: 'Delete', cancel: 'Cancel',
    delete_q: 'Delete {name}? All saves go.', playing: 'Playing', full: 'Six players max',
    journey: 'Journey', chronicle: 'Chronicle', story: 'Story', medals: 'Medals', time: 'Time', dharma: 'Dharma', purse: 'Purse',
    side: 'Side jobs', best: 'Records', next: 'Next', chapter: 'Chapter', now: 'Now', done: 'Done', locked: 'Locked',
    no_progress: 'No progress yet', story_done: 'Story complete', go_on: 'Go on with',
    mission_complete: 'Mission complete', job_done: 'Job done', new_map: 'New on your map:', cont: 'Continue', chapter_done: 'Chapter done',
    nishka: 'Nishka', xp: 'XP', item: 'Item', items: 'Items',
    r_archery: 'Archery', r_race: 'Horse race', r_malla: 'Wrestling', r_courier: 'Courier runs', r_bounty: 'Bounties',
    wins: 'wins',
    band_cruel: 'Cruel', band_crooked: 'Crooked', band_ordinary: 'Ordinary', band_upright: 'Upright', band_righteous: 'Righteous',
    c_sun: 'Sun', c_lotus: 'Lotus', c_bow: 'Bow', c_wheel: 'Wheel', c_conch: 'Conch', c_mace: 'Mace',
    h: 'h', min: 'min',
  },
  hi: {
    who: 'कौन खेल रहा है?', name: 'नाम', player_n: 'खिलाड़ी {n}', crest: 'चिह्न', play: 'खेलें',
    players: 'खिलाड़ी', new_player: 'नया खिलाड़ी', edit: 'बदलें', save: 'सहेजें', delete: 'हटाएँ', cancel: 'रहने दें',
    delete_q: '{name} को हटाएँ? सारे सहेजे खेल मिट जाएँगे।', playing: 'अभी', full: 'छह खिलाड़ी तक',
    journey: 'यात्रा', chronicle: 'इतिहास', story: 'कहानी', medals: 'पदक', time: 'समय', dharma: 'धर्म', purse: 'धन',
    side: 'अन्य काम', best: 'रिकॉर्ड', next: 'आगे', chapter: 'अध्याय', now: 'अभी', done: 'पूरा', locked: 'बंद',
    no_progress: 'अभी कुछ नहीं', story_done: 'कहानी पूरी', go_on: 'जारी रखें',
    mission_complete: 'मिशन पूरा', job_done: 'काम पूरा', new_map: 'नक्शे पर नया:', cont: 'आगे', chapter_done: 'अध्याय पूरा',
    nishka: 'निष्क', xp: 'अनुभव', item: 'वस्तु', items: 'वस्तुएँ',
    r_archery: 'धनुर्विद्या', r_race: 'घुड़दौड़', r_malla: 'मल्लयुद्ध', r_courier: 'संदेश', r_bounty: 'पुरस्कार',
    wins: 'जीत',
    band_cruel: 'क्रूर', band_crooked: 'कुटिल', band_ordinary: 'साधारण', band_upright: 'सज्जन', band_righteous: 'धर्मात्मा',
    c_sun: 'सूर्य', c_lotus: 'कमल', c_bow: 'धनुष', c_wheel: 'चक्र', c_conch: 'शंख', c_mace: 'गदा',
    h: 'घं', min: 'मि',
  },
};
export const pw = (lang, k, vars) => {
  let s = (PW[lang] && PW[lang][k]) || PW.en[k] || k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace('{' + a + '}', b);
  return s;
};

// the crests a player picks (simple line marks of the period: sun, lotus, bow, wheel, conch, mace), drawn in currentColor
const G = {
  sun: '<circle r="4.6"/>' + Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return `<line x1="${(c * 7).toFixed(2)}" y1="${(s * 7).toFixed(2)}" x2="${(c * 10).toFixed(2)}" y2="${(s * 10).toFixed(2)}"/>`; }).join(''),
  lotus: '<path d="M0 7 C-3 3 -3 -3 0 -8 C3 -3 3 3 0 7Z"/><path d="M0 7 C-6 6 -9 1 -9 -3 C-5 -2 -2 2 0 7Z"/><path d="M0 7 C6 6 9 1 9 -3 C5 -2 2 2 0 7Z"/><line x1="-8" y1="9" x2="8" y2="9"/>',
  bow: '<path d="M-5 -10 Q7 0 -5 10"/><line x1="-5" y1="-10" x2="-5" y2="10"/><line x1="-9" y1="0" x2="9" y2="0"/><path d="M6 -2.5 L9 0 L6 2.5"/>',
  wheel: '<circle r="9"/><circle r="2.2"/>' + Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return `<line x1="${(c * 2.2).toFixed(2)}" y1="${(s * 2.2).toFixed(2)}" x2="${(c * 9).toFixed(2)}" y2="${(s * 9).toFixed(2)}"/>`; }).join(''),
  conch: '<path d="M-7 6 C-10 -2 -4 -9 3 -8 C9 -7 9 0 4 3 C1 5 -2 3 -1 0 C0 -2 3 -2 3 0"/><path d="M-7 6 L8 9 L4 3"/>',
  mace: '<circle cx="0" cy="-5" r="4.6"/><line x1="0" y1="-0.4" x2="0" y2="10"/><line x1="-2.6" y1="10" x2="2.6" y2="10"/><line x1="-4.6" y1="-5" x2="4.6" y2="-5"/>',
};
export const CREST_IDS = Object.keys(G);
export function crestSvg(id, cls = '') {
  return `<svg class="pf-crest ${cls}" viewBox="-12 -12 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${G[id] || G.sun}</g></svg>`;
}
