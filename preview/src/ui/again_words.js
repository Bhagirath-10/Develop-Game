// The words of the page of endings and of the second road (endings_page.js, again.js; docs/design/28-endings.md 5.2, 5.3), English and Hindi.
// HINTS: what stands on a dark picture: something of the last picture, never its name.
import { S } from './strings.js';
export const AGW = {
  en: {
    endings: 'Endings', found_n: 'You found {n} of {all} endings.', later: 'Dark pictures with a lock come later.', two_more: 'Two more are hidden. Nobody speaks of them.',
    of_sainik: 'The soldier', of_bhanu: 'Bhanu', of_vasanti: 'Vasanti', locked: 'Not found yet', closed: 'This road is not built yet. It will open later.',
    how: 'How it came to this', found_on: 'Found on {d}', again_from: 'See it again: back to chapter\u00a0{n}', no_deeds: 'You found this ending.',
    turned: 'The road turned in chapter {n}.', turned_1: 'This road begins at the very start.', go: 'Go back to chapter {n}', go_1: 'Begin again from chapter 1', go_sub: 'Your story stays safe.',
    still: 'This road is still open. Play on.', open_now: 'This road is open to you now.', play_now: 'Play it now', also: 'Also open to you: {t}',
    go_q: 'Go back to chapter {n}? Your story is kept safe. You can return to it at any time.', go_q1: 'Begin again from chapter 1? Your story is kept safe. You can return to it at any time.', eve_q: 'Go back to the last evening? Your story is kept safe. You can return to it at any time.',
    ends_q: 'The second road you are on now ends.', ended_q: 'The second road you began before ends.',
    second: 'Second road', second_on: 'You are on the second road. Your own story waits.', home: 'Return to my story', home_q: 'Return to your story? The second road is saved too.',
    on_again: 'Go on: second road', kept: 'My story, kept', no_room: 'No room for a second road. Your story is as it was.', no_save: 'The save of that chapter could not be read. Your story is as it was.',
    all_endings: 'All endings', last_time: 'last time', as_before: 'As last time: go past', as_before_q: 'Go past “{m}”? It ends as it did in your story.', as_before_ok: 'As last time: {m}', wish: 'You look for:',
  },
  hi: {
    endings: 'अंत', found_n: 'आपने {all} में से {n} अंत पाए।', later: 'ताले वाले चित्र बाद में खुलेंगे।', two_more: 'दो और छिपे हैं। उनकी बात कोई नहीं करता।',
    of_sainik: 'सैनिक', of_bhanu: 'भानु', of_vasanti: 'वसंती', locked: 'अभी नहीं मिला', closed: 'यह राह अभी बनी नहीं है। बाद में खुलेगी।',
    how: 'यहाँ तक कैसे पहुँचे', found_on: '{d} को मिला', again_from: 'फिर देखें: अध्याय {n} पर लौटें', no_deeds: 'यह अंत आपने पाया।',
    turned: 'राह अध्याय {n} में मुड़ी थी।', turned_1: 'यह राह बिलकुल आरंभ से चलती है।', go: 'अध्याय {n} पर लौटें', go_1: 'अध्याय 1 से फिर शुरू करें', go_sub: 'आपकी कथा सुरक्षित रहेगी।',
    still: 'यह राह अभी खुली है। खेलते रहें।', open_now: 'यह राह अभी आपके लिए खुली है।', play_now: 'अभी खेलें', also: 'आपके लिए यह भी खुला है: {t}',
    go_q: 'अध्याय {n} पर लौटें? आपकी कथा सुरक्षित रहेगी। जब चाहें, उसमें लौट सकते हैं।', go_q1: 'अध्याय 1 से फिर शुरू करें? आपकी कथा सुरक्षित रहेगी। जब चाहें, उसमें लौट सकते हैं।', eve_q: 'अंतिम साँझ पर लौटें? आपकी कथा सुरक्षित रहेगी। जब चाहें, उसमें लौट सकते हैं।',
    ends_q: 'अभी की दूसरी राह समाप्त होगी।', ended_q: 'पहले शुरू की हुई दूसरी राह समाप्त होगी।',
    second: 'दूसरी राह', second_on: 'आप दूसरी राह पर हैं। आपकी अपनी कथा प्रतीक्षा में है।', home: 'अपनी कथा में लौटें', home_q: 'अपनी कथा में लौटें? दूसरी राह भी सहेजी जाएगी।',
    on_again: 'दूसरी राह पर चलें', kept: 'मेरी कथा, सहेजी हुई', no_room: 'दूसरी राह के लिए जगह नहीं है। आपकी कथा वैसी ही है।', no_save: 'उस अध्याय का सेव पढ़ा नहीं गया। आपकी कथा वैसी ही है।',
    last_time: 'पिछली बार', as_before: 'पिछली बार जैसा: आगे बढ़ें', as_before_q: '“{m}” छोड़कर आगे बढ़ें? यह वैसे ही समाप्त होगा जैसे आपकी कथा में हुआ था।', as_before_ok: 'पिछली बार जैसा: {m}', wish: 'आपकी खोज:',
    all_endings: 'सारे अंत',
  },
};
export const HINTS = {
  dharma: { en: 'Children wait at a gate.', hi: 'बच्चे एक फाटक पर खड़े हैं।' },
  kuru: { en: 'One lamp in the rain.', hi: 'बारिश में एक दीया।' },
  soldier: { en: 'A wheel begins to turn.', hi: 'एक चाक घूमने लगता है।' },
  widows: { en: 'One green strip in a black field.', hi: 'काले खेत में एक हरी पट्टी।' },
  ferry: { en: 'A great feast, and an empty seat.', hi: 'बड़ी दावत, और एक खाली जगह।' },
  shadow: { en: 'A small fire, far from every house.', hi: 'हर घर से दूर, एक छोटी आग।' },
  dogroad: { en: 'Somebody waits at a well.', hi: 'कोई कुएँ पर राह देखता है।' },
  lamps: { en: 'A river full of lights.', hi: 'दीयों से भरी एक नदी।' },
  song: { en: 'Somebody else begins the song.', hi: 'गीत कोई और शुरू करता है।' },
  golden: { en: 'He forgot the second line.', hi: 'दूसरी पंक्ति वह भूल गया।' },
  race: { en: 'Two old men, one chariot.', hi: 'दो बूढ़े, एक रथ।' },
  keys: { en: 'Lamps go out, door by door.', hi: 'द्वार-द्वार दीये बुझते हैं।' },
  names: { en: 'A hand of red clay on a white wall.', hi: 'सफ़ेद दीवार पर लाल मिट्टी का एक हाथ।' },
  seller: { en: 'A girl washes a cup, and listens.', hi: 'एक लड़की प्याला धोती है, और सुनती है।' },
};
export const agw = (lang, k, vars) => { let t = (AGW[lang] && AGW[lang][k]) || AGW.en[k] || k; for (const [a, b] of Object.entries(vars || {})) t = t.split(`{${a}}`).join(String(b)); return t; };
for (const l of ['en', 'hi']) if (S[l] && S[l].endings === undefined) S[l].endings = AGW[l].endings;          // (the head of the panel, ui.js t())
