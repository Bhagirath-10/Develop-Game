// Hindi for the people who have no name of their own in the word tables (hud.name falls back to the roster id:
// npc_s_old_chamberlain -> "Old chamberlain").  In Hindi the same id is read word by word: the epic's people by
// their names, the rest by what they are ("बूढ़ा कंचुकी", "मुख्य नाविक").  A word missing here leaves the English
// name (never a raw id).  PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
const PEOPLE = {
  abhimanyu: 'अभिमन्यु', adhiratha: 'अधिरथ', alambusha: 'अलंबुष', arjuna: 'अर्जुन', ashvatthama: 'अश्वत्थामा', babhruvahana: 'बभ्रुवाहन',
  baka: 'बक', balarama: 'बलराम', bhagadatta: 'भगदत्त', bhanumati: 'भानुमती', bhima: 'भीम', bhishma: 'भीष्म', chitrangada: 'चित्रांगदा',
  chitrasena: 'चित्रसेन', daruka: 'दारुक', dhaumya: 'धौम्य', dhrishtadyumna: 'धृष्टद्युम्न', dhrishtaketu: 'धृष्टकेतु', dhritarashtra: 'धृतराष्ट्र',
  draupadi: 'द्रौपदी', drona: 'द्रोण', drupada: 'द्रुपद', duhshala: 'दुःशला', duhshasana: 'दुःशासन', duryodhana: 'दुर्योधन', ekalavya: 'एकलव्य',
  gandhari: 'गांधारी', ghatotkacha: 'घटोत्कच', iravan: 'इरावान', jarasandha: 'जरासंध', jayadratha: 'जयद्रथ', jimuta: 'जीमूत', karna: 'कर्ण',
  khanaka: 'खनक', kichaka: 'कीचक', kirmira: 'किर्मीर', kripa: 'कृप', kripi: 'कृपी', krishna: 'कृष्ण', kritavarma: 'कृतवर्मा', kunti: 'कुंती',
  maya: 'मय', nakula: 'नकुल', parikshit: 'परीक्षित', purochana: 'पुरोचन', radha: 'राधा', rukmini: 'रुक्मिणी', sahadeva: 'सहदेव',
  sanjaya: 'संजय', satyajit: 'सत्यजित', satyaki: 'सात्यकि', shakuni: 'शकुनि', shalya: 'शल्य', shatanika: 'शतानीक', shikhandi: 'शिखंडी',
  shishupala: 'शिशुपाल', shveta: 'श्वेत', subhadra: 'सुभद्रा', sudeshna: 'सुदेष्णा', susharma: 'सुशर्मा', uluka: 'उलूक', ulupi: 'उलूपी',
  uttara: 'उत्तर', uttaraa: 'उत्तरा', vidura: 'विदुर', vikarna: 'विकर्ण', virata: 'विराट', vrishasena: 'वृषसेन', vyasa: 'व्यास',
  yudhishthira: 'युधिष्ठिर', yuyutsu: 'युयुत्सु', ashu: 'आशु', ashvajit: 'अश्वजित', bahu: 'बाहु', bhadra: 'भद्र', dirghabahu: 'दीर्घबाहु',
  dridha: 'दृढ़', dyuman: 'द्युमान', gauri: 'गौरी', kanaka: 'कनक', krita: 'कृत', kshema: 'क्षेम', nila: 'नीला', sharada: 'शारदा', shona: 'शोणा',
  sudatta: 'सुदत्त', suketu: 'सुकेतु', sumukha: 'सुमुख', vishvaka: 'विश्वक', bhanu: 'भानु', sainik: 'सैनिक', vasanti: 'वसंती',
  dhatreyika: 'धात्रेयिका', dhruvaka: 'ध्रुवक', kotikasya: 'कोटिकास्य', kumbhaka: 'कुम्भक', nagadatta: 'नागदत्त', pratikamin: 'प्रातिकामी',
  pushkala: 'पुष्कला', sumitra: 'सुमित्रा', vrishaketu: 'वृषकेतु', bhadrasena: 'भद्रसेन', suvarna: 'सुवर्ण', kalaka: 'कालक', nanda: 'नंद',
  vatsa: 'वत्स', tvashta: 'त्वष्टा', supratika: 'सुप्रतीक', dhenuka: 'धेनुक', dhanaka: 'धनक', danda: 'दंड', shrutayu: 'श्रुतायु',
  ghosha: 'घोष', gaja: 'गज', vasudeva: 'वसुदेव', narayani: 'नारायणी',
};
// places and peoples (an adjective before the word: "panchala archer" -> "पांचाल धनुर्धर")
const PLACES = {
  abhira: 'आभीर', chedi: 'चेदि', gandhara: 'गांधार', girivraja: 'गिरिव्रज', kalinga: 'कलिंग', kamboja: 'कम्बोज', kosala: 'कोसल', kuru: 'कुरु',
  madra: 'मद्र', magadha: 'मगध', matsya: 'मत्स्य', nishada: 'निषाद', panchala: 'पांचाल', pandava: 'पांडव', kaurava: 'कौरव', pragjyotisha: 'प्राग्ज्योतिष',
  sindhu: 'सिंधु', trigarta: 'त्रिगर्त', varanavata: 'वारणावत', vrikasthala: 'वृकस्थल', ekachakra: 'एकचक्रा', indra: 'इंद्र', ashvamedha: 'अश्वमेध',
  naga: 'नाग', rakshasa: 'राक्षस', gandharva: 'गंधर्व', samshaptaka: 'संशप्तक', narayani_: 'नारायणी',
};
const WORDS = {
  // who they are
  archer: 'धनुर्धर', ascetic: 'तपस्वी', attendant: 'सेवक', attendants: 'सेवक', bandit: 'डाकू', bard: 'चारण', bather: 'स्नान करने वाला', boatman: 'नाविक',
  boy: 'लड़का', brahmin: 'ब्राह्मण', brawler: 'झगड़ालू', brother: 'भाई', buyer: 'ख़रीदार', captain: 'नायक', captive: 'बंदी', carpenter: 'बढ़ई',
  carrier: 'वाहक', carter: 'गाड़ीवान', cavalry: 'घुड़सवार', chamberlain: 'कंचुकी', charioteer: 'सारथी', cheat: 'ठग', chief: 'मुखिया', child: 'बच्चा',
  clansman: 'कुटुम्बी', collector: 'संग्राहक', cook: 'रसोइया', courier: 'दूत', cowherd: 'ग्वाला', crew: 'दल', cutpurse: 'गँठकटा', dasyu: 'दस्यु',
  deserter: 'भगोड़ा', doorkeeper: 'द्वारपाल', driver: 'चालक', drinker: 'पियक्कड़', drummer: 'ढोलवाला', elder: 'वृद्ध', farmer: 'किसान',
  ferryhand: 'मल्लाह', ferryman: 'मल्लाह', fisher: 'मछुआरा', firesetter: 'आग लगाने वाला', follower: 'अनुचर', friend: 'मित्र', gambler: 'जुआरी',
  gatekeeper: 'द्वारपाल', girl: 'लड़की', goldsmith: 'सुनार', gopa: 'गोप', gopala: 'गोपाल', grandson: 'पोता', groom: 'साईस', guard: 'पहरेदार',
  headman: 'मुखिया', herald: 'घोषक', herdsman: 'चरवाहा', hothead: 'उग्र युवक', hunter: 'शिकारी', jailer: 'कारापाल', jeerer: 'ठिठोलिया',
  keeper: 'रखवाला', king: 'राजा', kinsman: 'संबंधी', lady: 'महिला', leader: 'अगुवा', lookout: 'चौकीदार', looter: 'लुटेरा', lord: 'स्वामी',
  mahout: 'महावत', malla: 'मल्ल', master: 'अध्यक्ष', mender: 'मरम्मत वाला', mendicant: 'भिक्षु', merchant: 'व्यापारी', milk: 'दूध',
  minister: 'मंत्री', mother: 'माता', mourners: 'शोक करने वाले', navika: 'नाविक', neighbours: 'पड़ोसी', padati: 'पैदल सैनिक', physician: 'वैद्य',
  pilgrim: 'तीर्थयात्री', player: 'खिलाड़ी', porter: 'भारवाहक', potter: 'कुम्हार', potters: 'कुम्हार', priest: 'पुरोहित', prince: 'राजकुमार',
  prisoner: 'बंदी', queen: 'रानी', queens: 'रानी की', rathin: 'रथी', retainer: 'अनुचर', rider: 'सवार', robber: 'लुटेरा', runner: 'धावक',
  sarathi: 'सारथी', searcher: 'खोजी', seller: 'विक्रेता', servant: 'सेवक', shepherd: 'गड़रिया', snatcher: 'छीनने वाला', soldier: 'सैनिक',
  son: 'पुत्र', spearman: 'भालाधारी', spy: 'गुप्तचर', stablemaster: 'अश्वशाला-अध्यक्ष', steward: 'प्रबंधक', storekeeper: 'भंडारी',
  stranger: 'परदेसी', stretcher: 'घायल ढोने वाले', student: 'विद्यार्थी', surgeon: 'शल्य-वैद्य', suta: 'सूत', takshan: 'बढ़ई', thief: 'चोर',
  townsfolk: 'नगरवासी', townsman: 'नगरवासी', townswoman: 'नगरवासिनी', trader: 'व्यापारी', treasurer: 'कोषाध्यक्ष', vaidya: 'वैद्य',
  vassal: 'सामंत', villager: 'ग्रामीण', washer: 'धोबी', watcher: 'निगरानी वाला', watchman: 'पहरेदार', weaver: 'जुलाहा', wheelwright: 'पहिया-मिस्त्री',
  widow: 'विधवा', wife: 'पत्नी', winner: 'विजेता', woman: 'स्त्री', wrestler: 'पहलवान', youth: 'युवक', bearer: 'वाहक', blower: 'वादक',
  ashvapala: 'अश्वपाल', minister_: 'मंत्री', counter: 'गिनती करने वाला', cart: 'गाड़ी', camp: 'शिविर', relay: 'चौकी', station: 'पड़ाव',
  // what they are like
  old: 'बूढ़ा', young: 'युवा', head: 'मुख्य', angry: 'क्रोधित', curious: 'जिज्ञासु', drunk: 'नशे में', fleeing: 'भागता', hired: 'भाड़े का',
  hungry: 'भूखा', lost: 'खोया', mourning: 'शोकाकुल', pinned: 'दबा', singing: 'गाता', unknown: 'अनजान', wounded: 'घायल', enemy: 'शत्रु',
  rear: 'पिछला', city: 'नगर', west: 'पश्चिमी', gate: 'द्वार', palace: 'महल', hall: 'सभा', field: 'रण', road: 'मार्ग', ford: 'घाट', ferry: 'घाट',
  ghat: 'घाट', lake: 'झील', kiln: 'भट्ठा', market: 'हाट', stable: 'अश्वशाला', store: 'भंडार', pyre: 'चिता', shmashana: 'श्मशान', well: 'कुएँ की',
  arena: 'रंगभूमि', armoury: 'शस्त्रागार', balcony: 'छज्जे का', fire: 'अग्नि', war: 'युद्ध', work: 'काम का', riding: 'सवारी का', hunting: 'शिकारी',
  // things in their names
  dice: 'पासे', lac: 'लाख', iron: 'लोहा', gold: 'सोना', cloth: 'कपड़ा', flower: 'फूल', garland: 'माला', fodder: 'चारा', pot: 'घड़ा', lute: 'वीणा',
  barley: 'जौ', water: 'पानी', tax: 'कर', tribute: 'भेंट', gift: 'भेंट', conch: 'शंख', arrow: 'बाण', reed: 'सरकंडे', sura: 'सुरा', cattle: 'पशु',
  herd: 'झुंड', horse: 'घोड़ा', pony: 'टट्टू', mare: 'घोड़ी', bay: 'कुम्मैत', ox: 'बैल', draught: 'जुताई का', elephant: 'हाथी', dog: 'कुत्ता',
  village: 'गाँव का', bear: 'भालू', sloth: 'रीछ', leopard: 'तेंदुआ', wolf: 'भेड़िया', jackal: 'सियार', cobra: 'नाग', crow: 'कौआ', vulture: 'गिद्ध',
  bull: 'साँड', cow: 'गाय', donkey: 'गधा', chital: 'चीतल', gharial: 'घड़ियाल', mugger: 'मगर', dharma: 'धर्म', clan: 'कुल', pin: 'खूँटा',
  goshtha: 'गोशाला', merchants: 'व्यापारी की', karmara: 'लोहार', chariot: 'रथ का', hill: 'पहाड़ी', kitava: 'जुआरी की', atithi: 'अतिथि', bathing: 'नहाती', of: '', w: '', ip: '', k: '', p: '', dd: '', x: '',
};
const ALL = { ...WORDS, ...PLACES, ...PEOPLE };
const cache = new Map();
// the Hindi name of a roster id with no entry of its own, or null (a word not known)
export function nameHi(id) {
  if (!id) return null;
  if (cache.has(id)) return cache.get(id);
  const parts = String(id).replace(/^(?:npc_|p_)([a-z]_)?/, '').split('_').filter(Boolean);
  const out = [];
  let ok = parts.length > 0;
  for (const w of parts) { const t = ALL[w]; if (t === undefined) { ok = false; break; } if (t) out.push(t); }
  const r = ok && out.length ? out.join(' ') : null;
  cache.set(id, r);
  return r;
}
