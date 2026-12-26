// Words of src/game/memory.js (doc 18 CE2, CE3, CU1), English and Hindi.  {who} a name, {place} a place of the town
// ("river steps"), {n} a number.  Short: a note is one line, a reason a few words.
export const MW = {
  en: {
    remember: '{who} will remember this.', remembered: '{who} remembers',
    price_bad: '+{n}% — they saw you at the {place}', price_bad_far: '+{n}% — they heard what you did',
    price_good_helped: '−{n}% — you helped at the {place}', price_good_alms: '−{n}% — you gave alms at the {place}', price_good_far: '−{n}% — they heard you helped',
    keeper_bad: ['Dearer for you. I saw you at the {place}.', 'For you, more. The {place} talks of you.'],
    keeper_good: ['For you, less. You helped at the {place}.', 'You are the one from the {place}. A better price.'],
    greet_bad: ['I saw you at the {place}. Keep your distance.', 'You. From the {place}. What do you want?'],
    greet_good: ['Welcome, friend! You helped at the {place}.', 'You gave at the {place}. Be welcome here.'],
    refuse_at: ['Not you. Not after the {place}.', 'I saw you at the {place}. Go away.'],
    refused: 'Refused · {why}', why_strike: 'you struck them', why_down: 'you beat them', why_theft: 'you robbed them', why_threat: 'you threatened them', why_wrong: 'you wronged them',
    rumour_note: { hermit_river: 'a hermit\'s secret?', ferry_gold: 'gold under the landing?', kamboja_mare: 'a wild mare?', cow_short: 'a short count?', healer_root: 'a healing root?', suta_song: 'a lost song?', burning_lights: 'lights at night?', default: 'something hidden?' },
    rumour_seen: 'Found it: {place}', rumour_faded: 'The rumour went cold.',
    the: 'the {place}',
  },
  hi: {
    remember: '{who} को यह याद रहेगा।', remembered: '{who} को याद है',
    price_bad: '+{n}% — उन्होंने तुम्हें {place} पर देखा', price_bad_far: '+{n}% — उन्होंने सुना तुमने क्या किया',
    price_good_helped: '−{n}% — तुमने {place} पर सहायता की', price_good_alms: '−{n}% — तुमने {place} पर दान दिया', price_good_far: '−{n}% — उन्होंने तुम्हारी भलाई सुनी',
    keeper_bad: ['तुम्हारे लिए दाम अधिक। मैंने तुम्हें {place} पर देखा था।', 'तुम्हारे लिए ज़्यादा। {place} पर तुम्हारी बात होती है।'],
    keeper_good: ['तुम्हारे लिए कम। तुमने {place} पर सहायता की।', 'तुम वही हो, {place} वाले। अच्छा दाम।'],
    greet_bad: ['मैंने तुम्हें {place} पर देखा। दूर रहो।', 'तुम। {place} वाले। क्या चाहिए?'],
    greet_good: ['स्वागत है, मित्र! तुमने {place} पर सहायता की।', 'तुमने {place} पर दान दिया। स्वागत है।'],
    refuse_at: ['तुमसे नहीं। {place} के बाद नहीं।', 'मैंने तुम्हें {place} पर देखा। चले जाओ।'],
    refused: 'मना किया · {why}', why_strike: 'तुमने उसे मारा', why_down: 'तुमने उसे पीटा', why_theft: 'तुमने उसे लूटा', why_threat: 'तुमने उसे धमकाया', why_wrong: 'तुमने उसके साथ अन्याय किया',
    rumour_note: { hermit_river: 'तपस्वी का रहस्य?', ferry_gold: 'घाट के नीचे सोना?', kamboja_mare: 'जंगली घोड़ी?', cow_short: 'कम गिनती?', healer_root: 'चमत्कारी जड़?', suta_song: 'खोया गीत?', burning_lights: 'रात में दीप?', default: 'कुछ छिपा है?' },
    rumour_seen: 'मिल गया: {place}', rumour_faded: 'अफ़वाह ठंडी पड़ गई।',
    the: '{place}',
  },
};
