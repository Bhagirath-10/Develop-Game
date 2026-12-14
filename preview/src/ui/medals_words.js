// Words of the medals, Replay, the "Next" card and the Chronicle (medals_ui.js, journey.js), in English and Hindi.
// Short and plain: a button is one word, a label one or two.  PREVIEW TRANSLATION: not yet checked by a translator.
// {n} is filled in by the code.
export const MW = {
  en: {
    copper: 'Copper', silver: 'Silver', gold: 'Gold', medal: 'Medal',
    replay: 'Replay', again: 'Again', back_story: 'Continue', replaying: 'Replay', story_same: 'Your story stays the same',
    new_medal: 'New', best: 'Best', best_time: 'Best time',
    next_q: 'What next?', k_story: 'Story', k_job: 'Side job', k_rumour: 'Rumour', k_explore: 'Explore', roam: 'Roam',
    about_min: 'About {n} min', marked: 'Marked on the map', ride_to: 'Ride to {n}',
    chronicle: 'Chronicle', missions: 'Missions', story: 'Story', side: 'Side jobs', medals: 'Medals', tries: 'Tries', fails: 'Fails',
    road: 'The road', on_foot: 'On foot', ridden: 'On horse', by_chariot: 'By chariot', km: 'km',
    foes: 'Foes', spared: 'Spared', slain: 'Slain', fled: 'Fled', records: 'Records', none_yet: 'None yet', time: 'Time',
    replays: 'Replays',
  },
  hi: {
    copper: 'ताम्र', silver: 'रजत', gold: 'स्वर्ण', medal: 'पदक',
    replay: 'फिर खेलें', again: 'फिर से', back_story: 'आगे', replaying: 'दोबारा', story_same: 'कहानी जैसी थी वैसी रहेगी',
    new_medal: 'नया', best: 'सबसे अच्छा', best_time: 'सबसे कम समय',
    next_q: 'अब क्या?', k_story: 'कहानी', k_job: 'काम', k_rumour: 'अफ़वाह', k_explore: 'घूमें', roam: 'घूमें',
    about_min: 'लगभग {n} मि', marked: 'नक़्शे पर चिह्न', ride_to: '{n} चलें',
    chronicle: 'इतिहास', missions: 'मिशन', story: 'कहानी', side: 'अन्य काम', medals: 'पदक', tries: 'प्रयास', fails: 'हार',
    road: 'यात्रा', on_foot: 'पैदल', ridden: 'घोड़े पर', by_chariot: 'रथ से', km: 'कि.मी.',
    foes: 'शत्रु', spared: 'छोड़े', slain: 'मारे', fled: 'भागे', records: 'रिकॉर्ड', none_yet: 'अभी कुछ नहीं', time: 'समय',
    replays: 'दोबारा खेले',
  },
};
export const mw = (lang, k, n) => {
  const s = (MW[lang] && MW[lang][k]) || MW.en[k] || k;
  return n != null ? s.replace('{n}', n) : s;
};
// the rumours of echoes_words.js in a few words (the card's line); a rumour not listed is cut from its own text
export const RUMOUR_SHORT = {
  hermit_river: { en: 'A hermit knows a secret', hi: 'एक तपस्वी रहस्य जानता है' },
  ferry_gold: { en: 'Gold under the landing?', hi: 'घाट के नीचे सोना?' },
  kamboja_mare: { en: 'A mare no one can ride', hi: 'एक घोड़ी, जिस पर कोई न चढ़े' },
  cow_short: { en: 'A cow goes missing each night', hi: 'हर रात एक गाय कम' },
  healer_root: { en: 'A root that stops bleeding', hi: 'रक्त रोकने वाली जड़' },
  suta_song: { en: 'A new song about you?', hi: 'तुम पर नया गीत?' },
  burning_lights: { en: 'Lights at the burning ground', hi: 'श्मशान में रोशनियाँ' },
};
// a medal's coin (a round metal disc with a rim and a lotus mark), coloured by the CSS class of its metal
export function coinSvg(tier, cls = '') {
  return `<svg class="md-coin ${tier} ${cls}" viewBox="-20 -20 40 40" aria-hidden="true"><circle r="18" class="c-rim"/><circle r="14.5" class="c-face"/>` +
    '<g class="c-mark" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M0 7 C-3 3 -3 -3 0 -8 C3 -3 3 3 0 7Z"/><path d="M0 7 C-6 6 -9 1 -9 -3 C-5 -2 -2 2 0 7Z"/><path d="M0 7 C6 6 9 1 9 -3 C5 -2 2 2 0 7Z"/></g></svg>';
}
