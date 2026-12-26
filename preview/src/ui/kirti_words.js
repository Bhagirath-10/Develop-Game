// Words of Kirti, the compendium (kirti_ui.js, game/kirti.js; doc 18 MS6), in English and Hindi: the page, the ten
// groups with one line each, and every entry of the groups that list things (one short line of lore each).
// Plain data, no imports: make_data.mjs reads PEOPLE to note who is in each mission (ui_data.json `cast`).
// Text rules (wave 2): short words, a line of at most about 12 words.  Lore keeps to the epic; the four people marked
// [OURS] in game/characters/roster.json are the game's own.
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.

export const KW = {
  en: {
    kirti: 'Kirti', sub: 'Your fame in the land', of: '{a} of {b}', toast: 'Kirti {n}%', open: 'Open', back: 'All',
    not_yet: 'Not found yet', not_met: 'Not met yet', not_done: 'Not done yet', heard: 'Heard, not done', none: 'Nothing here yet',
    g_story: 'Story', g_side: 'Side jobs', g_tales: 'Side tales', g_stones: 'Star stones', g_wild: 'Animals and high places',
    g_horses: 'Mounts ridden', g_weapons: 'Weapons', g_people: 'People met', g_rumours: 'Rumours followed', g_gold: 'Gold medals', g_strange: 'Strange things',
    l_story: 'The great tale, chapter by chapter.', l_side: 'Work for the people of the land.', l_tales: 'Old stories told by the suta Kirtiman.',
    l_stones: 'Twenty-seven stars, the wives of the Moon.', l_wild: 'Follow the animals. Climb up high.', l_horses: 'Every mount you have ridden.',
    l_weapons: 'The arms you have owned.', l_people: 'The great ones you have met.', l_rumours: 'Talk of the town, followed up.', l_gold: 'Missions won with every medal.',
    l_strange: 'Things seen, never explained.',
  },
  hi: {
    kirti: 'कीर्ति', sub: 'देश में तुम्हारा यश', of: '{b} में से {a}', toast: 'कीर्ति {n}%', open: 'खोलो', back: 'सब',
    not_yet: 'अभी नहीं मिला', not_met: 'अभी नहीं मिले', not_done: 'अभी नहीं किया', heard: 'सुनी, अभी नहीं की', none: 'अभी कुछ नहीं',
    g_story: 'कहानी', g_side: 'अन्य काम', g_tales: 'कथाएँ', g_stones: 'नक्षत्र-शिलाएँ', g_wild: 'पशु और ऊँचे स्थान',
    g_horses: 'सवारियाँ', g_weapons: 'शस्त्र', g_people: 'जिनसे मिले', g_rumours: 'अफ़वाहें', g_gold: 'स्वर्ण पदक', g_strange: 'अजीब बातें',
    l_story: 'महाकथा, अध्याय दर अध्याय।', l_side: 'देश के लोगों के लिए काम।', l_tales: 'सूत कीर्तिमान की पुरानी कथाएँ।',
    l_stones: 'सत्ताईस नक्षत्र, चंद्र की पत्नियाँ।', l_wild: 'पशुओं के पीछे चलो। ऊँचे चढ़ो।', l_horses: 'हर सवारी, जिस पर तुम चढ़े।',
    l_weapons: 'जो शस्त्र तुम्हारे पास रहे।', l_people: 'जिन महान लोगों से तुम मिले।', l_rumours: 'नगर की बातें, जिनका पीछा किया।', l_gold: 'हर पदक के साथ जीते मिशन।',
    l_strange: 'जो देखा, पर कभी समझ न आया।',
  },
};
export function kw(lang, k, o) {
  let s = (KW[lang] && KW[lang][k]) ?? KW.en[k] ?? k;
  if (o) s = s.replace(/\{(\w+)\}/g, (m, x) => (o[x] != null ? o[x] : m));
  return s;
}

// the people of the story (roster priority 1, not the heroes): [roster id, name en, name hi, lore en, lore hi]
export const PEOPLE = [
  ['bhishma', 'Bhishma', 'भीष्म', 'Grandsire of the Kurus. He vowed never to rule.', 'कुरुओं के पितामह। कभी राज न करने का व्रत लिया।'],
  ['dhritarashtra', 'Dhritarashtra', 'धृतराष्ट्र', 'The blind king of Hastinapura.', 'हस्तिनापुर के नेत्रहीन राजा।'],
  ['gandhari', 'Gandhari', 'गांधारी', 'The queen who bound her own eyes.', 'रानी, जिसने अपनी आँखें बाँध लीं।'],
  ['vidura', 'Vidura', 'विदुर', 'The wise minister. He speaks plain truth.', 'बुद्धिमान मंत्री। सीधा सच बोलते हैं।'],
  ['kunti', 'Kunti', 'कुंती', 'Mother of the Pandavas. Strong in every loss.', 'पांडवों की माता। हर दुख में दृढ़।'],
  ['kripa', 'Kripa', 'कृप', 'The first teacher of arms to the princes.', 'राजकुमारों के पहले शस्त्र-गुरु।'],
  ['drona', 'Drona', 'द्रोण', 'The great teacher. Arjuna is his best pupil.', 'महान गुरु। अर्जुन उनका श्रेष्ठ शिष्य।'],
  ['ashvatthama', 'Ashvatthama', 'अश्वत्थामा', 'Drona\'s son, born with a jewel on his brow.', 'द्रोण का पुत्र, माथे पर मणि लिए जन्मा।'],
  ['purochana', 'Purochana', 'पुरोचन', 'He built the house of lac.', 'उसने लाक्षागृह बनाया।'],
  ['duryodhana', 'Duryodhana', 'दुर्योधन', 'Eldest of the Kauravas. Proud, and true to friends.', 'सबसे बड़ा कौरव। अभिमानी, पर मित्रों का सच्चा।'],
  ['duhshasana', 'Duhshasana', 'दुःशासन', 'Duryodhana\'s brother, quick to anger.', 'दुर्योधन का भाई, जल्दी क्रोध करने वाला।'],
  ['karna', 'Karna', 'कर्ण', 'Raised by a charioteer, born to the bow.', 'सारथी के घर पले, धनुष के लिए जन्मे।'],
  ['adhiratha', 'Adhiratha', 'अधिरथ', 'The charioteer who raised Karna.', 'वह सारथी, जिसने कर्ण को पाला।'],
  ['shakuni', 'Shakuni', 'शकुनि', 'King of Gandhara, master of the dice.', 'गांधार के राजा, पासों के सिद्ध खिलाड़ी।'],
  ['yudhishthira', 'Yudhishthira', 'युधिष्ठिर', 'Eldest of the Pandavas. He does not lie.', 'सबसे बड़े पांडव। झूठ नहीं बोलते।'],
  ['bhima', 'Bhima', 'भीम', 'Strongest of the Pandavas. Good food makes him happy.', 'पांडवों में सबसे बलवान। भोजन के बड़े प्रेमी।'],
  ['arjuna', 'Arjuna', 'अर्जुन', 'The archer who does not miss.', 'वह धनुर्धर, जिसका निशाना नहीं चूकता।'],
  ['nakula', 'Nakula', 'नकुल', 'A Pandava twin, best with horses.', 'जुड़वाँ पांडवों में एक, अश्वों के सबसे बड़े ज्ञाता।'],
  ['sahadeva', 'Sahadeva', 'सहदेव', 'A Pandava twin, the wisest of the five.', 'जुड़वाँ पांडवों में एक, पाँचों में सबसे ज्ञानी।'],
  ['draupadi', 'Draupadi', 'द्रौपदी', 'Princess of Panchala, born from the fire.', 'पांचाल की राजकुमारी, अग्नि से जन्मी।'],
  ['drupada', 'Drupada', 'द्रुपद', 'King of Panchala, once Drona\'s friend.', 'पांचाल के राजा, कभी द्रोण के मित्र।'],
  ['dhrishtadyumna', 'Dhrishtadyumna', 'धृष्टद्युम्न', 'Draupadi\'s brother, born from the same fire.', 'द्रौपदी का भाई, उसी अग्नि से जन्मा।'],
  ['krishna', 'Krishna', 'कृष्ण', 'Prince of the Yadavas, friend of Arjuna.', 'यादवों के राजकुमार, अर्जुन के सखा।'],
  ['ekalavya', 'Ekalavya', 'एकलव्य', 'A Nishada prince. No teacher but clay.', 'निषाद राजकुमार। गुरु मिले तो केवल मिट्टी के।'],
  ['o_armoury_master', 'Shanku', 'शंकु', 'Keeper of the armoury at the school.', 'विद्यालय के शस्त्रागार के रक्षक।'],
  ['o_arena_master', 'Vegavat', 'वेगवत', 'Master of the arena. He pays in gold.', 'रंगभूमि का स्वामी। पुरस्कार में सोना देता है।'],
  ['o_bhadra', 'Bhadra', 'भद्र', 'Captain of the levy, your first commander.', 'सेना-दल का नायक, तुम्हारा पहला सेनापति।'],
];

// the 27 star stones (curio.js; names in curio_words.js NAK): the star's god or sign, in one line [en, hi]
export const STAR_LORE = [
  ['The horse-head star of the healer twins.', 'वैद्य जुड़वाँ अश्विनीकुमारों का नक्षत्र।'],
  ['The star of Yama, lord of death.', 'मृत्यु के स्वामी यम का नक्षत्र।'],
  ['Agni\'s star: the six who nursed Skanda.', 'अग्नि का नक्षत्र: स्कंद को पालने वाली छह।'],
  ['The Moon\'s dearest wife.', 'चंद्र की सबसे प्रिय पत्नी।'],
  ['The deer\'s head, star of Soma.', 'मृग का सिर, सोम का नक्षत्र।'],
  ['Rudra\'s star of storms and tears.', 'आँधी और आँसुओं का, रुद्र का नक्षत्र।'],
  ['Aditi\'s star: what is lost comes back.', 'अदिति का नक्षत्र: खोया लौट आता है।'],
  ['Brihaspati\'s star. It feeds and keeps.', 'बृहस्पति का नक्षत्र। पोषण करता है।'],
  ['The coiled star of the serpents.', 'नागों का कुंडली वाला नक्षत्र।'],
  ['The star of the forefathers.', 'पितरों का नक्षत्र।'],
  ['Bhaga\'s star of joy and rest.', 'आनंद और विश्राम का, भग का नक्षत्र।'],
  ['Aryaman\'s star of friends and vows.', 'मित्रता और वचन का, अर्यमा का नक्षत्र।'],
  ['The hand star of Savitr, the sun.', 'सूर्य सविता का हस्त नक्षत्र।'],
  ['The bright star of the divine maker.', 'दिव्य शिल्पी का उज्ज्वल नक्षत्र।'],
  ['Vayu\'s star, the free wind.', 'वायु का नक्षत्र, मुक्त पवन।'],
  ['The forked star of Indra and Agni.', 'इंद्र और अग्नि का दो-शाखा नक्षत्र।'],
  ['Mitra\'s star of friendship.', 'मित्रता का, मित्र देव का नक्षत्र।'],
  ['The eldest star, Indra\'s own.', 'सबसे ज्येष्ठ नक्षत्र, इंद्र का।'],
  ['The root star. Things end and start.', 'मूल नक्षत्र। अंत और आरंभ।'],
  ['The star of the waters.', 'जल का नक्षत्र।'],
  ['The star of all the gods.', 'सब देवों का नक्षत्र।'],
  ['The star of listening, Vishnu\'s.', 'सुनने का नक्षत्र, विष्णु का।'],
  ['The drum star of the Vasus. Bhishma was a Vasu.', 'वसुओं का ढोल नक्षत्र। भीष्म एक वसु थे।'],
  ['Varuna\'s star of a hundred healers.', 'सौ वैद्यों का, वरुण का नक्षत्र।'],
  ['The star of the one-footed goat.', 'एक पैर वाले अज का नक्षत्र।'],
  ['The star of the serpent of the deep.', 'गहरे जल के नाग का नक्षत्र।'],
  ['Pushan\'s star, guard of roads and herds.', 'राहों और पशुओं के रक्षक पूषा का नक्षत्र।'],
];

// the animals that lead and the high places (curio_spots.js ANIMALS, CLIMBS with a view): [id, en, hi, lore en, lore hi]
export const WILD = [
  ['dog', 'Stray dog', 'आवारा कुत्ता', 'Yudhishthira would not enter heaven without his dog.', 'युधिष्ठिर कुत्ते के बिना स्वर्ग नहीं गए।'],
  ['crow', 'White crow', 'सफ़ेद कौआ', 'Crows carry food to the forefathers.', 'कौए पितरों तक भोजन ले जाते हैं।'],
  ['kingfisher', 'Kingfisher', 'किलकिला', 'A flash of blue over the Ganga.', 'गंगा के ऊपर नीली चमक।'],
  ['v_west_gate', 'West gate wall', 'पश्चिम द्वार की दीवार', 'The road to the west begins below.', 'पश्चिम की राह नीचे से शुरू होती है।'],
  ['v_ne_tower', 'River tower', 'नदी का बुर्ज', 'The Ganga shines under the tower.', 'बुर्ज के नीचे गंगा चमकती है।'],
  ['v_sw_tower', 'Herders tower', 'ग्वालों का बुर्ज', 'Herds graze as far as you can see.', 'जहाँ तक दिखे, पशु चरते हैं।'],
  ['v_varana_gate', 'Varanavata wall', 'वारणावत की दीवार', 'The town of the house of lac.', 'लाक्षागृह वाला नगर।'],
];

// the mounts (kirti.js notes the kind of each one ridden): [id, en, hi, lore en, lore hi]
export const MOUNTS = [
  ['own', 'Your horse', 'अपना घोड़ा', 'Your own horse. It comes when you whistle.', 'अपना घोड़ा। सीटी पर आता है।'],
  ['pack', 'Pack horse', 'बोझ वाला घोड़ा', 'Slow and soon tired, but it carries all.', 'धीमा है, जल्दी थकता है, पर सब ढोता है।'],
  ['war', 'War horse', 'युद्ध का घोड़ा', 'A Kuru war horse. Fast and bold.', 'कुरु युद्ध-अश्व। तेज़ और निडर।'],
  ['chariot', 'Chariot', 'रथ', 'The ratha, the seat of a great warrior.', 'रथ, महारथी का आसन।'],
  ['cart', 'Bullock cart', 'बैलगाड़ी', 'Slow oxen. The whole land rides on them.', 'धीमे बैल। पूरा देश इन्हीं पर चलता है।'],
];

// the weapons (economy.js CAT, the bow he always carries): [item id, en, hi, lore en, lore hi]
export const ARMS = [
  ['item_practice_bow', 'Bow', 'धनुष', 'Bamboo and sinew. A warrior\'s first arm.', 'बाँस और ताँत। योद्धा का पहला शस्त्र।'],
  ['item_sword_copper', 'Copper sword', 'ताँबे की तलवार', 'Soft metal, but a sharp edge.', 'नरम धातु, पर तेज़ धार।'],
  ['item_sword_iron', 'Iron sword', 'लोहे की तलवार', 'Rare dark metal. It keeps its edge.', 'दुर्लभ काली धातु। धार बनी रहती है।'],
  ['item_spear', 'Spear', 'भाला', 'Long reach. Keep the foe away.', 'लंबी पहुँच। शत्रु को दूर रखो।'],
  ['item_mace', 'Mace', 'गदा', 'Bhima\'s weapon. It breaks a guard.', 'भीम का शस्त्र। बचाव तोड़ देती है।'],
  ['item_shield_hide', 'Hide shield', 'चमड़े की ढाल', 'Light hide on a cane frame.', 'बेंत के ढाँचे पर हल्का चमड़ा।'],
  ['item_shield_studded', 'Studded shield', 'कीलदार ढाल', 'Metal studs turn a blade.', 'धातु की कीलें धार मोड़ देती हैं।'],
];

// the suta's tales (tales_words.js TALES, by id): [en, hi, lore en, lore hi]
export const TALE_LORE = {
  nala: ['Nala and Damayanti', 'नल और दमयन्ती', 'He lost his kingdom at dice and won it back.', 'जुए में राज्य हारा, फिर जीत लिया।'],
  savitri: ['Savitri', 'सावित्री', 'She followed Yama and won back her husband.', 'यम के पीछे चलीं, और पति को लौटा लाईं।'],
  shakuntala: ['Shakuntala', 'शकुन्तला', 'Mother of Bharata. The land of Bharat has his name.', 'उस भरत की माता, जिसके नाम पर यह देश भारत कहलाया।'],
  churning: ['The churning of the ocean', 'समुद्र-मंथन', 'Gods and asuras churned the sea for amrita.', 'देवों और असुरों ने अमृत के लिए सागर मथा।'],
};

// what each rumour (echoes_words.js RUMOURS) turned out to be, once followed [en, hi]
export const RUMOUR_LORE = {
  hermit_river: ['Drona waited to see who would act.', 'द्रोण देख रहे थे कि कौन आगे आता है।'],
  ferry_gold: ['Only a little gold, left by a flood.', 'बस थोड़ा सोना, बाढ़ का छोड़ा हुआ।'],
  kamboja_mare: ['Speak low. Walk at her shoulder.', 'धीरे बोलो। उसके कंधे के पास चलो।'],
  cow_short: ['She walks to the river, and comes back.', 'वह नदी तक जाती है, और लौट आती है।'],
  healer_root: ['A clean cloth and a calm hand.', 'साफ़ कपड़ा और शांत हाथ।'],
  suta_song: ['A song of a charioteer\'s son. Karna, or you?', 'एक सारथी के पुत्र का गीत। कर्ण, या तुम?'],
  burning_lights: ['Widows bring lamps for the sonless dead.', 'विधवाएँ निःसंतान मृतकों के लिए दीये लाती हैं।'],
};
