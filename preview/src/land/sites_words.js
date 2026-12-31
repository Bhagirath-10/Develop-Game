// The words of the roadside scenes, English and Hindi (plan 27, package M7).  PREVIEW TRANSLATION, like the land's other words (words.js).
// SITE_DO: what one does at each scene and what comes of it: act (the word on the button), line (what is said or seen), and for some:
//   heal   he drinks or eats: his strength comes back        bow   he greets what stands there (once a day: a little Dharma)
//   gold   a small thank-you, once                          way   whoever sits there tells the way to the next place (line: {p} the place, {n} the km)
export const SITE_WORDS = {
  en: { drink: 'Drink', eat: 'Eat', bow: 'Bow', talk: 'Talk', help: 'Help', look: 'Look', read: 'Read the stone', off: 'Get off first', way: '{p}: {n} km down this road.', lands: '{a}. On the other side: {b}.' },
  hi: { drink: 'पानी पिएँ', eat: 'खाएँ', bow: 'प्रणाम करें', talk: 'बात करें', help: 'मदद करें', look: 'देखें', read: 'पत्थर पढ़ें', off: 'पहले उतरें', way: '{p}: इस मार्ग पर {n} किमी।', lands: '{a}। उस पार: {b}।' },
};
export const SITE_DO = {
  well: { act: 'drink', heal: 1, en: 'Cool water. You feel strong again.', hi: 'ठंडा पानी। बल लौट आया।' },
  chariot: { act: 'help', gold: 1, en: 'You lift. The wheel slides on. "Take this, friend."', hi: 'आपने रथ उठाया। पहिया चढ़ गया। "यह लो, मित्र।"' },
  shrine: { act: 'bow', bow: 1, en: 'The flowers are from this morning.', hi: 'फूल आज सुबह के हैं।' },
  caravan: { act: 'talk', way: 1, en: '"Twelve days on the road. The bullocks need rest."', hi: '"बारह दिन से मार्ग पर हैं। बैल थक गए हैं।"' },
  kiln: { act: 'talk', en: '"Three days it burns. Then we see which pots lived."', hi: '"तीन दिन आग। फिर देखेंगे कौन से घड़े बचे।"' },
  landing: { act: 'talk', way: 1, en: '"The boat comes when it comes."', hi: '"नाव आएगी, जब आएगी।"' },
  hermit: { act: 'bow', bow: 1, heal: 1, en: '"Sit, child. The forest has no hurry."', hi: '"बैठो, वत्स। वन को जल्दी नहीं।"' },
  pyre: { act: 'bow', bow: 1, en: 'You stand with them for a while.', hi: 'आप कुछ देर उनके साथ खड़े रहे।' },
  watch: { act: 'talk', way: 1, en: '"The road is quiet. Ride well."', hi: '"मार्ग शांत है। शुभ यात्रा।"' },
  harvest: { act: 'talk', en: '"Good rain, good barley. Half is still standing!"', hi: '"अच्छी वर्षा, अच्छे जौ। आधे अभी खड़े हैं!"' },
  bones: { act: 'look', en: 'Old spears. Nobody remembers who won.', hi: 'पुराने भाले। कौन जीता, किसी को याद नहीं।' },
  charcoal: { act: 'talk', en: '"If it burns bright, we have lost it. It must only smoke."', hi: '"लपट उठी तो सब गया। बस धुआँ चाहिए।"' },
  honey: { act: 'eat', heal: 1, en: 'Wild honey, warm from the tree.', hi: 'जंगली शहद, पेड़ से अभी उतरा।' },
  machan: { act: 'talk', en: '"Parrots by day, deer by night. I never sleep!"', hi: '"दिन में तोते, रात में हिरण। मैं सोता ही नहीं!"' },
  swing: { act: 'look', en: 'They laugh. Higher, higher!', hi: 'वे हँस रही हैं। और ऊँचा, और ऊँचा!' },
  threshing: { act: 'talk', en: '"Wait for the wind, then throw. The wind does the work."', hi: '"हवा आए, तब उछालो। काम हवा करती है।"' },
  mango: { act: 'eat', heal: 1, en: 'Sweet. You feel strong again.', hi: 'मीठा फल। बल लौट आया।' },
  fish: { act: 'talk', en: '"Dry fish goes far inland. Fresh fish goes nowhere."', hi: '"सूखी मछली दूर तक जाती है। ताज़ी कहीं नहीं।"' },
  dyers: { act: 'talk', en: '"Blue takes nine baths. Red takes patience."', hi: '"नीले को नौ डुबकी। लाल को धीरज।"' },
  yajna: { act: 'bow', bow: 1, en: 'Ghee falls. The fire answers.', hi: 'घी गिरा। अग्नि ने उत्तर दिया।' },
  mound: { act: 'bow', bow: 1, en: 'No name on the stone. The flowers are new.', hi: 'पत्थर पर नाम नहीं। फूल नए हैं।' },
  snake: { act: 'bow', bow: 1, en: 'It looks at you. Then it drinks.', hi: 'उसने आपको देखा। फिर दूध पिया।' },
  salt: { act: 'talk', way: 1, en: '"White as the moon, and I carried it from the sea."', hi: '"चाँद सा सफ़ेद, और सागर से ढोकर लाया हूँ।"' },
  wrestlers: { act: 'look', en: 'Strong arms, clean holds. A good pit.', hi: 'मज़बूत बाँहें, साफ़ दाँव। अच्छा अखाड़ा।' },
  elephant: { act: 'talk', en: '"He eats more than my village. He also listens better."', hi: '"मेरे गाँव से ज़्यादा खाता है। सुनता भी ज़्यादा है।"' },
  rest: { act: 'drink', heal: 1, way: 1, en: 'Shade and water for all who pass.', hi: 'हर राही के लिए छाया और जल।' },
  herd: { act: 'talk', en: 'He plays on. The cows know the tune.', hi: 'वह बजाता रहा। गायें यह धुन जानती हैं।' },
  cutters: { act: 'talk', en: '"This one will be a bridge. Or a hundred cups."', hi: '"इससे पुल बनेगा। या सौ प्याले।"' },
  soldiers: { act: 'talk', way: 1, en: '"I lost my shield. Tomorrow I lose the horse."', hi: '"ढाल हार गया। कल घोड़ा हारूँगा।"' },
  teller: { act: 'talk', en: '"...and then the fish swallowed the ring. Come back tomorrow!"', hi: '"...और मछली अँगूठी निगल गई। कल फिर आना!"' },
  carver: { act: 'talk', en: '"The pillar is in there. I only take away the rest."', hi: '"खंभा भीतर ही है। मैं बस बाकी हटाता हूँ।"' },
  goats: { act: 'talk', en: '"Count them! There were nine this morning."', hi: '"ज़रा गिनना! सुबह नौ थीं।"' },
  jackals: { act: 'look', en: 'An ox fell here. Nothing is wasted.', hi: 'यहाँ एक बैल गिरा। कुछ भी व्यर्थ नहीं जाता।' },
  border: { act: 'read' },
};
// the lands on the border stones (regions.json regions): short names
export const SITE_LANDS = {
  hastinapura: ['Hastinapura', 'हस्तिनापुर'], kuru_hunting_forest: ['Kuru hunting forest', 'कुरु आखेट वन'], nishada_forest: ['Nishada forest', 'निषाद वन'], hidimba_forest: ['Hidimba forest', 'हिडिंब वन'],
  varanavata: ['Varanavata', 'वारणावत'], khandava: ['Khandava', 'खांडव'], indraprastha: ['Indraprastha', 'इंद्रप्रस्थ'], kurujangala: ['Kurujangala', 'कुरुजांगल'], himavat_foothills: ['Foothills of Himavat', 'हिमवत की तराई'],
  gangadvara: ['Gangadvara', 'गंगाद्वार'], panchala_terai: ['Terai of Panchala', 'पांचाल तराई'], north_panchala: ['North Panchala', 'उत्तर पांचाल'], panchala_south: ['South Panchala', 'दक्षिण पांचाल'],
  charmanvati_ravines: ['Charmanvati ravines', 'चर्मण्वती के बीहड़'], doab_villages: ['Doab', 'दोआब'], surasena: ['Surasena', 'शूरसेन'], matsya: ['Matsya', 'मत्स्य'], matsya_hills: ['Hills of Matsya', 'मत्स्य की पहाड़ियाँ'],
  kamyaka: ['Kamyaka forest', 'काम्यक वन'], dvaita: ['Dvaita forest', 'द्वैत वन'], sarasvati_banks: ['Sarasvati banks', 'सरस्वती तट'], kurukshetra: ['Kurukshetra', 'कुरुक्षेत्र'], trigarta_hills: ['Trigarta', 'त्रिगर्त'],
  magadha: ['Magadha', 'मगध'], anarta: ['Anarta', 'आनर्त'], gandhara: ['Gandhara', 'गांधार'], none: ['Open land', 'खुली भूमि'],
};
export const sw = (lang, k, v = {}) => { let s = (SITE_WORDS[lang] || SITE_WORDS.en)[k] || SITE_WORDS.en[k]; for (const a in v) s = s.replace('{' + a + '}', v[a]); return s; };
export const landName = (id, lang) => (SITE_LANDS[id] || SITE_LANDS.none)[lang === 'hi' ? 1 : 0];
