// The words of the mission's small games (systems.js drawMinigame): a short title for each, the round, the help line,
// in English and Hindi.  No build words ("preview minigame") and no raw ids ("recite message") on screen.
export const MG_WORDS = {
  en: {
    recite_message: 'Say it back', wheel_fitting: 'Fit the wheel', lift_heavy: 'Lift the wheel out', tracking: 'Read the tracks', wrestling: 'Wrestle', archery: 'Shoot',
    dice: 'Throw the dice', chariot_race: 'Drive', forge: 'Strike the iron', other: 'Get it right',
    learn: 'Listen well', learned: 'I know it',
    round: 'Round {n} / {of}',
    race_go: 'Go! Follow the marks', race_hurry: 'Hurry! Follow the gold mark', race_go_laps: 'Go! {n} laps', race_lap: 'Lap {n} / {of}', race_breaks: '{who}: the strap breaks! His car stops.',
  },
  hi: {
    recite_message: 'दोहराएँ', wheel_fitting: 'पहिया बिठाएँ', lift_heavy: 'पहिया निकालें', tracking: 'पदचिह्न पढ़ें', wrestling: 'कुश्ती', archery: 'निशाना लगाएँ',
    dice: 'पासा फेंकें', chariot_race: 'रथ हाँकें', forge: 'लोहा पीटें', other: 'ठीक से करें',
    learn: 'ध्यान से सुनें', learned: 'याद है',
    round: 'दौर {n} / {of}',
    race_go: 'चलो! निशानों के पीछे', race_hurry: 'जल्दी! सुनहरे निशान की ओर', race_go_laps: 'चलो! {n} चक्कर', race_lap: 'चक्कर {n} / {of}', race_breaks: '{who}: पट्टा टूटा! उसका रथ रुक गया।',
  },
};
export function mgw(lang, k, o) {
  const L = MG_WORDS[lang === 'hi' ? 'hi' : 'en']; let s = L[k] ?? MG_WORDS.en[k] ?? L.other;
  if (o) for (const [a, b] of Object.entries(o)) s = s.replace('{' + a + '}', b);
  return s;
}

// "Say it back" in Hindi: the words of the messages one by one (the data keeps them in English, a|b|c; the answer is
// still checked on the English word, only what is shown changes).  A word not here is shown as it is.
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
const RECITE_HI = {
  chamberlain: 'कंचुकी', asks: 'माँगते', head_boatman: 'मुख्य-नाविक', twenty: 'बीस', ten: 'दस', boats: 'नावें', at: 'पर', eastern_steps: 'पूर्वी-घाट',
  before: 'पहले', dawn: 'भोर', "king's_herds": 'राजा-के-झुंड', cross: 'पार', ready: 'तैयार', but: 'पर', river: 'नदी', high: 'चढ़ी', send: 'भेजो',
  herds: 'झुंड', second: 'दूसरा', watch: 'पहर', the: '', bhagadugha: 'भागदुघ', comes: 'आता', full: 'पूरा', moon: 'चाँद', to: 'को', count: 'गिनने',
  "king's": 'राजा का', share: 'भाग', drive: 'हाँको', yamuna: 'यमुना', ford: 'घाट', will: 'होंगे', be: 'रहें', wells: 'कुएँ', are: 'हैं', low: 'कम',
  salt: 'नमक', gandhara: 'गांधार', man: 'आदमी', pays: 'देता', dice: 'पासा', keeper: 'रखवाला', his: 'उसका', watcher: 'जासूस', went: 'गया',
  house: 'घर', of: 'का', shakuni: 'शकुनि', drupada: 'द्रुपद', sends: 'भेजते', greeting: 'नमस्कार', ganga: 'गंगा', fords: 'घाट', kampilya: 'काम्पिल्य',
  closed: 'बंद', by: 'से', flood: 'बाढ़', until: 'तक', new: 'नया', taken: 'पकड़ा', alive: 'जीवित', teachers_fee: 'गुरु-दक्षिणा', paid: 'चुकी',
  land: 'भूमि', north: 'उत्तर', is: 'है', drona_s: 'द्रोण की', princes: 'राजकुमार', home: 'घर', in: 'में', days: 'दिन', sons: 'पुत्र',
  dhritarashtra: 'धृतराष्ट्र', broke: 'तोड़ा', gate: 'द्वार', three: 'तीन', jailers: 'कारापाल', first: 'पहला', keys: 'चाबियाँ', with: 'साथ',
  old: 'बूढ़ा', one: 'एक', who: 'जो', sleeps: 'सोता', after: 'बाद', drums: 'नगाड़े', twelve: 'बारह', carts: 'गाड़ियाँ', barley: 'जौ', four: 'चार',
  ghee: 'घी', and: 'और', oil: 'तेल', two: 'दो', hides: 'खालें', arrows: 'बाण', every: 'हर', cart: 'गाड़ी', counted: 'गिनी', going: 'जाते',
  coming: 'आते', lac: 'लाख', resin: 'राल', hemp: 'सन',
  third: 'तीसरा', fire: 'आग', brahmin: 'ब्राह्मण', arjuna: 'अर्जुन', five: 'पाँच', live: 'रहते', their: 'उनकी', mother: 'माँ', said: 'बोली', it: 'यह',
  among: 'आपस में', you: 'तुम', all: 'सब', has: '', them: 'उन्हें',
  // whole phrases (in a|b|c with _ for the spaces)
  'drupada sends greeting': 'द्रुपद नमस्कार भेजते हैं',
  'the ganga fords': 'गंगा के घाट',
  'at kampilya': 'काम्पिल्य में',
  'are closed by flood': 'बाढ़ से बंद हैं',
  'until the new moon': 'अमावस्या तक',
  'first watch': 'पहला पहर',
  'four at the gate': 'द्वार पर चार',
  'second watch': 'दूसरा पहर',
  'only two': 'केवल दो',
  'third watch': 'तीसरा पहर',
  'sleeps by the fire': 'आग के पास सोता है',
  'the bhagadugha comes': 'भागदुघ आएगा',
  'at the full moon': 'पूर्णिमा को',
  'to count': 'गिनने',
  "the king's share": 'राजा का भाग',
  'drive the herds': 'झुंड हाँको',
  'to the yamuna ford': 'यमुना के घाट तक',
  'the herds': 'झुंड',
  'will be at the ford': 'घाट पर होंगे',
  'the wells are low': 'कुओं में पानी कम है',
  'send salt': 'नमक भेजो',
  'the gandhara man': 'गांधार का आदमी',
  'pays the dice keeper': 'पासे वाले को धन देता है',
  'his watcher': 'उसका जासूस',
  'went to the house': 'घर गया',
  'of shakuni': 'शकुनि के',
  'drupada is taken alive': 'द्रुपद जीवित पकड़े गए',
  "the teacher's fee is paid": 'गुरु-दक्षिणा चुक गई',
  'the land north of ganga': 'गंगा के उत्तर की भूमि',
  "is drona's": 'द्रोण की है',
  'the princes come home': 'राजकुमार घर आएँगे',
  'in ten days': 'दस दिन में',
  'broke the gate': 'द्वार तोड़ा',
  'drupada is taken': 'द्रुपद पकड़े गए',
  'the chamberlain asks': 'कंचुकी माँगते हैं',
  'twenty boats': 'बीस नावें',
  'ten boats': 'दस नावें',
  'at the eastern steps': 'पूर्वी घाट पर',
  'before dawn': 'भोर से पहले',
  "the king's herds cross": 'राजा के झुंड पार जाएँगे',
  'the boats are ready': 'नावें तैयार हैं',
  'but the river is high': 'पर नदी चढ़ी है',
  'send the herds': 'झुंड भेजो',
  'at the second watch': 'दूसरे पहर में',
  'the brahmin is arjuna': 'वह ब्राह्मण अर्जुन है',
  'the five live': 'पाँचों जीवित हैं',
  'their mother said': 'उनकी माँ ने कहा',
  'share it among you all': 'सब आपस में बाँट लो',
  'has taken them in': 'ने उन्हें अपनाया',
  'twelve carts of barley': 'बारह गाड़ी जौ',
  'four of ghee and oil': 'चार घी और तेल की',
  'two of hides': 'दो खालों की',
  'one of arrows': 'एक बाणों की',
  'every cart counted': 'हर गाड़ी गिनी जाए',
  'going and coming': 'जाते और आते',
  'three jailers': 'तीन कारापाल',
  'at first watch': 'पहले पहर में',
  'the keys': 'चाबियाँ',
  'are with the old one': 'बूढ़े के पास हैं',
  'who sleeps': 'जो सो जाता है',
  'after the drums': 'नगाड़ों के बाद',
  'four of ghee': 'चार घी की',
  'drive the herds home': 'झुंड घर हाँको',
  'before the full moon': 'पूर्णिमा से पहले',
  'in the clay of the walls': 'दीवारों की मिट्टी में',
  'at varanavata': 'वारणावत में',
  'purochana builds it': 'पुरोचन बनाता है',
  'before the festival': 'उत्सव से पहले',
  'shantanu': 'शांतनु',
  'bhishma': 'भीष्म',
  'vichitravirya': 'विचित्रवीर्य',
  'pandu': 'पांडु',
  'the sons of pandu': 'पांडु के पुत्र',
  'will throw the dice': 'पासा फेंकेगा',
  'for the prince': 'राजकुमार के लिए',
  'the king has agreed': 'राजा मान गए',
  'a new hall': 'नई सभा',
  'a thousand pillars': 'हज़ार खंभे',
  'yudhishthira': 'युधिष्ठिर',
  'is to be invited': 'बुलाए जाएँगे',
  'when thirteen years': 'जब तेरह वर्ष',
  'are over': 'पूरे होंगे',
  'in the sacrifice': 'यज्ञ में',
  'of battle': 'युद्ध के',
  'will pour': 'डालेंगे',
  'the sons of dhritarashtra': 'धृतराष्ट्र के पुत्रों को',
  'into the fire': 'अग्नि में',
  'indraprastha': 'इंद्रप्रस्थ',
  'or five villages': 'या पाँच गाँव',
  'avisthala': 'अविस्थल',
  'vrikasthala': 'वृकस्थल',
  'makandi': 'माकंदी',
  'varanavata': 'वारणावत',
  'and one more': 'और एक गाँव',
  'hold the wing': 'पक्ष सँभालो',
  'against bhima': 'भीम के सामने',
  'the grandsire': 'पितामह',
  'will come': 'आएँगे',
  'by noon': 'दोपहर तक',
  'the_basket_on_the_river': 'नदी पर टोकरी',
  'the_arena_and_anga': 'रंगभूमि और अंग',
  'the_armour_given_away': 'दान किया कवच',
  'the_promise_to_the_mother': 'माँ को दिया वचन',
  'the_wheel_in_the_earth': 'धरती में धँसा पहिया',
  'the_king_is_the_shelter': 'राजा आश्रय है',
  'protect_the_weak': 'निर्बल की रक्षा करो',
  'dharma_is_subtle': 'धर्म सूक्ष्म है',
  'anger_is_the_enemy': 'क्रोध शत्रु है',
  'giving': 'दान',
  'five chests of pragjyotisha, sealed with the old king\'s sign': 'प्राग्ज्योतिष की पाँच पेटियाँ, बूढ़े राजा की मुहर के साथ',
  'ten jars of ghee from the abhiras of the sarasvati, given, not taken': 'सरस्वती के आभीरों के दस घड़े घी, दिए हुए, छीने नहीं',
  'eight hill ponies from prasthala': 'प्रस्थल के आठ पहाड़ी टट्टू',
  'one covered cart of pearls from the pandya country': 'पांड्य देश से मोतियों की एक ढकी गाड़ी',
  'one long': 'एक लंबा',
  'two short': 'दो छोटे',
  'three short': 'तीन छोटे',
  'four chariots': 'चार रथ',
  'the west gate': 'पश्चिमी द्वार',
  'at first light': 'भोर होते ही',
  'duhshasana leads': 'दुःशासन आगे',
  'karna drives with him': 'कर्ण साथ',
  'to kamyaka': 'काम्यक की ओर',
  'south of the cart': 'गाड़ी के दक्षिण में',
  'water from the earth': 'धरती से पानी',
  'horses spent': 'घोड़े थके हैं',
  'keshava': 'केशव',
  'wheel': 'चक्र',
  'alone': 'अकेला',
  'arjuna away': 'अर्जुन दूर',
  'sindhu king': 'सिंधुराज',
  'door': 'द्वार',
  'six': 'छह',
  'shalya': 'शल्य',
  'carts of arrows': 'बाणों की गाड़ियाँ',
  'kill arjuna or die': 'अर्जुन को मारो या मरो',
  'tell_them_i_was_not_afraid': 'कहना, मैं डरी नहीं',
  'tell_yudhishthira_to_be_kind_to_the_suta_people': 'युधिष्ठिर सूतों पर दया रखें',
  'tell_bhima_to_eat_less_and_laugh_more': 'भीम कम खाएँ, अधिक हँसें',
  'tell_them_karna_too': 'उन्हें कर्ण के बारे में भी बताना',
};
export function reciteWord(lang, w) {
  const s = String(w);
  if (lang === 'hi') {
    const k = s.toLowerCase(), t = RECITE_HI[k] ?? RECITE_HI[k.replace(/ /g, '_')] ?? RECITE_HI[k.replace(/_/g, ' ')]; if (t) return t; if (t === '') return '—';
    if (/ /.test(s)) return s.split(' ').map((x) => reciteWord('hi', x)).filter((x) => x !== '—').join(' ') || '—';       // (two words of a long message on one button)
  }
  return s.replace(/drona_s\b/, 'Drona’s').replace(/_/g, ' ').replace(/\bi\b/g, 'I').replace(NAMES, (x) => x[0].toUpperCase() + x.slice(1));
}
const NAMES = /\b(?:anga|arjuna|bhima|dhritarashtra|drona|drupada|ganga|gandhara|kampilya|karna|shakuni|yamuna|yudhishthira)\b/g;       // (the files keep them in small letters)
// the words of a message as he says them back: no commas or full stops on the buttons, in Hindi without 'the', and a
// long message (more than MOST words) two words at a time: before, it was cut after twelve words in the middle of what it says
const MOST = 12;
export function reciteList(words, lang) {
  let w = words.map((x) => String(x).replace(/[.,;:!?।]+$/, '')).filter(Boolean);
  if (lang === 'hi') { const w2 = w.filter((x) => reciteWord('hi', x) !== '—'); if (w2.length >= 3) w = w2; }
  while (w.length > MOST) { const o = []; for (let i = 0; i < w.length; i += 2) o.push(w.slice(i, i + 2).join(' ')); w = o; }
  return w;
}

// the title says what he does: many small games are played like "Fit the wheel" but are something else (mission/objective)
export const MG_TITLES = {
  'ch07_the_old_singer/sing_line': ['Sing the line of kings', 'राजाओं का वंश गाएँ'],
  'ch08_the_treasure_home/recite_tally': ['Tell the queen', 'रानी को बताएँ'],
  'ch09_the_tribute_count/tally': ['Count the heap', 'ढेर गिनें'],
  'ch12_prep_drums_and_torches/signals': ['Teach the signals', 'संकेत सिखाएँ'],
  'ch17_deed_night_raid/blow': ['Blow the conch', 'शंख बजाएँ'],
  'ch17_water_for_karna/sing': ['Sing of Karna', 'कर्ण को गाएँ'],
  'ch02_the_dice_hall/watch_hands': ['Watch his hands', 'उसके हाथ देखें'],
  'ch02_the_dice_hall/one_throw': ['One throw with Shakuni', 'शकुनि के साथ एक दाँव'],
  'ch02_prep_a_seat_at_the_table/learn_hands': ['Follow the nut', 'गुठली पर नज़र रखें'],
  'ch05_karna_at_the_bow/check_pins': ['Check the pins', 'कीलें जाँचें'],
  'ch06_race_of_the_new_city/check_wheels': ['Find the loose pin', 'ढीली कील खोजें'],
  'ch09_the_crystal_floor/fix_yoke': ['Fit the yoke pin', 'जुए की कील लगाएँ'],
  'ch11_the_cattle_expedition/cut_horse': ['Cut the straps', 'पट्टे काटें'],
  'ch11_the_gandharva_grove/wriggle': ['Free your hands', 'हाथ छुड़ाएँ'],
  'ch11_the_womens_carts/free_wheel': ['Lift the wheel out', 'पहिया निकालें'],
  'ch12_the_northern_raid/hold_horses': ['Hold the horses', 'घोड़े सँभालें'],
  'ch12_the_spies_return/fix_axle': ['Fit the axle pin', 'धुरी की कील लगाएँ'],
  'ch13_prep_check_fords/sound': ['Measure the water', 'गहराई नापें'],
  'ch17_the_owl_and_the_crows/yoke_again': ['Wrap the wheels', 'पहियों पर कपड़ा लपेटें'],
  'ch17_water_for_karna/search': ['Search the field', 'मैदान में खोजें'],
  'side_act_chariot_race/check': ['Check the pins', 'कीलें जाँचें'],
  'side_act_raivataka_road_race/wheel': ['Lift the wheel', 'पहिया उठाएँ'],
  'side_job_suta_driver/harness': ['Yoke the horses', 'घोड़े जोतें'],
  'side_job_suta_driver/refit': ['Fit the pin', 'कील लगाएँ'],
  'side_job_water_after_sunset/listen': ['Listen', 'सुनें'],
  'side_job_water_after_sunset/lift': ['Lift the axle', 'धुरी उठाएँ'],
  'side_job_wheels_before_dawn/pin': ['Drive the pins in', 'कीलें ठोकें'],
  'side_job_wheels_before_dawn/rub': ['Oil the axle', 'धुरी में तेल डालें'],
  'side_re_deer_on_the_field/strap': ['Loosen the straps', 'पट्टे खोलें'],
  'side_re_loose_horse/calm': ['Calm the mare', 'घोड़ी को शांत करें'],
  'side_re_runaway_bull/horns': ['Hold the horns', 'सींग पकड़ें'],
  'side_re_stuck_wheel/heave': ['Lift the wheel', 'पहिया उठाएँ'],
  'side_w_fire_from_the_hearth/blow': ['Blow on the embers', 'अंगारों पर फूँकें'],
  'side_w_last_deer/sink': ['Lay a false trail', 'झूठे निशान बनाएँ'],
  'side_w_physician/hold': ['Hold the leg still', 'टाँग स्थिर पकड़ें'],
  'side_w_two_bowls/prints': ['Find his footprints', 'उसके पैर के निशान खोजें'],
};
export const mgTitle = (lang, kind, mission, objective) => { const t = MG_TITLES[mission + '/' + objective]; return t ? t[lang === 'hi' ? 1 : 0] : mgw(lang, kind); };

// What a "say it back" is made of, from the params of the mission file: { words (the right answers, one a round), asks
// (what is asked in each round, instead of the words said so far), opts (the answers of each round), learn (he hears it
// all once first: the player cannot know the order otherwise) }, or null: nothing to say in the file.
const HEAPS = { en: ['Bars of gold', 'Bales of cloth', 'Horses', 'Elephants', 'Strings of pearls', 'Shawls', 'Swords', 'Jars of ghee'],
  hi: ['सोने की छड़ें', 'कपड़े की गाँठें', 'घोड़े', 'हाथी', 'मोतियों की मालाएँ', 'शॉल', 'तलवारें', 'घी के घड़े'] };
const SIGNALS = { long: ['one long', 'Everyone still?', 'सब शांत?'], short_short: ['two short', 'Torches up?', 'मशालें ऊपर?'], short_short_short: ['three short', 'Drums?', 'ढोल?'] };
// He hears it all first (learn, the page "Listen well"), else he had to guess what nobody had said to him: the song of Karna is
// sung nowhere, and of the line of kings two of six are named.  Only where the file says show_words_s: 0 he says it from the talk
// he heard; but not these two (place: mission/objective), which ask it in another order than it was told, or from two talks.
const PAGE = new Set(['ch04_prep_guard_watches/say_it', 'ch05_word_of_the_bride/recite']);
export function reciteParts(p, lang, text, flag, num, place = '') {
  // (a sentence without "|" is said line by line, cut where its commas stand)
  const hi = lang === 'hi', split = (v) => (/\|/.test(v) ? String(v).split(/[|\s]+/) : /[,;]/.test(v) ? String(v).split(/[,;]\s*/) : String(v).split(/\s+/)).filter(Boolean);
  if (p.mode === 'tally') {        // heaps to count: 5 to 11 marks in uneven groups, three answers next to each other
    const words = [], asks = [], opts = [];
    for (let i = 0; i < (Number(p.items) || 8); i++) {
      const n = 5 + num(i) % 7, lo = n - (num(i + 50) % 3), g = 3 + num(i + 90) % 2; let marks = '';
      for (let k = 0; k < n; k++) marks += '●' + (k % g === g - 1 ? '  ' : ' ');
      words.push(String(n)); opts.push([lo, lo + 1, lo + 2].map(String)); asks.push(HEAPS[hi ? 'hi' : 'en'][i % 8] + ':  ' + marks.trim());
    }
    return { words, asks, opts };
  }
  if (Array.isArray(p.sequence) && p.sequence.every((x) => SIGNALS[x])) return { words: p.sequence.map((x) => SIGNALS[x][0]), asks: p.sequence.map((x) => SIGNALS[x][hi ? 2 : 1]), learn: p.show_words_s !== 0 };
  const list = p.verses || p.lines;
  if (Array.isArray(list) && list.length) return { words: reciteList(list, lang), learn: true };
  const f = flag, w = Array.isArray(p.words) ? p.words : text ? split(text) : Array.isArray(f) ? f : typeof f === 'string' && /[|\s]/.test(f) ? split(f) : [];
  return w.length ? { words: reciteList(w, lang), learn: p.show_words_s !== 0 || PAGE.has(place) } : null;
}
