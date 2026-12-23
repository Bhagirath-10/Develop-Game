// The words of the wandering suta (tales.js, doc 18 CU3) and the job post (jobpost.js, doc 18 MS8), English and Hindi.
// Text rules of the HUD (wave 2): a subtitle line has at most about 12 words, a button one word, a toast five.
// The tales keep to the epic (Mahabharata, Vana Parva: Nala, Savitri; Adi Parva: Shakuntala, the churning); the ring
// and the curse of Shakuntala are Kalidasa's and are left out.

export const TALES = [
  {
    id: 'nala', mission: 'side_tale_half_cloth', place: 'loc_lodging_lane_well',
    lines: [
      ['Hear of Nala, king of Nishadha, best of horsemen.', 'सुनो नल की कथा, निषध के राजा, अश्वों के सबसे बड़े ज्ञाता।'],
      ['A swan carried his name to Damayanti. She chose him over gods.', 'एक हंस उसका नाम दमयन्ती तक ले गया। उसने देवताओं को छोड़ उसे चुना।'],
      ['Then Kali got into his dice. Nala lost his kingdom.', 'फिर कलि उसके पासों में घुस गया। नल राज्य हार गया।'],
      ['In the forest he cut her one cloth in two, and left her sleeping.', 'वन में उसने उसका एकमात्र वस्त्र आधा काटा, और उसे सोती छोड़ गया।'],
      ['She sent a verse to every hall. A king\'s charioteer answered.', 'उसने हर सभा में एक पंक्ति भिजवाई। एक राजा के सारथी ने उत्तर दिया।'],
      ['Bahuka the charioteer was Nala. He won it all back.', 'सारथी बाहुक ही नल था। उसने सब वापस जीत लिया।'],
    ],
    seek: ['A woman at the lane well says that verse. Go to her.', 'गली के कुएँ पर एक स्त्री वही पंक्ति कहती है। उसके पास जाओ।'],
  },
  {
    id: 'savitri', mission: 'side_tale_banyan_vow', place: 'loc_pramana_banyan',
    lines: [
      ['Hear of Savitri, daughter of the king of Madra.', 'सुनो सावित्री की कथा, मद्र के राजा की बेटी।'],
      ['She chose Satyavan. He had one year to live, and she knew it.', 'उसने सत्यवान को चुना। उसके जीवन का एक वर्ष बचा था। वह जानती थी।'],
      ['On the last day she fasted, and went with him for wood.', 'अंतिम दिन उसने व्रत रखा, और लकड़ी लेने उसके साथ गई।'],
      ['His head ached. He lay in her lap, and Yama came.', 'उसका सिर दुखा। वह उसकी गोद में लेटा, और यम आए।'],
      ['She followed Death on foot, and would not turn back.', 'वह मृत्यु के पीछे-पीछे चली, और लौटी नहीं।'],
      ['Yama gave her boon after boon, and at last, her husband\'s life.', 'यम वर पर वर देते गए, और अंत में उसके पति का जीवन भी।'],
    ],
    seek: ['A wife waits at the great banyan on the Ganga. Go.', 'गंगा के बड़े वट के पास एक पत्नी बैठी है। जाओ।'],
  },
  {
    id: 'shakuntala', mission: 'side_tale_garland_witness', place: 'loc_sabha_hall_door',
    lines: [
      ['Hear of Shakuntala, raised by the sage Kanva.', 'सुनो शकुन्तला की कथा, जिसे ऋषि कण्व ने पाला।'],
      ['King Dushyanta came hunting. They married by the gandharva rite.', 'राजा दुष्यंत शिकार पर आए। दोनों ने गांधर्व विवाह किया।'],
      ['No priest, no witness. He went home and never sent for her.', 'न पुरोहित, न साक्षी। राजा लौट गए, और फिर बुलाया नहीं।'],
      ['Years later she came to his court with their son.', 'बरसों बाद वह अपने बेटे के साथ उसकी सभा में आई।'],
      ['The king said before them all: I do not know you.', 'राजा ने सबके सामने कहा: मैं तुम्हें नहीं जानता।'],
      ['A voice from the sky said: he is your son. Take him.', 'आकाश से वाणी हुई: यह तुम्हारा पुत्र है। इसे अपनाओ।'],
      ['That boy was Bharata. Our Kuru kings come from him.', 'वह बालक भरत था। हमारे कुरु राजा उसी से हैं।'],
    ],
    seek: ['A woman stands at the sabha door with no witness. Help her.', 'सभा के द्वार पर एक स्त्री खड़ी है, बिना साक्षी के। उसकी सहायता करो।'],
  },
  {
    id: 'churning', mission: 'side_tale_churning_rope', place: 'loc_hastina_steps',
    lines: [
      ['Hear how the gods and the asuras churned the ocean.', 'सुनो कैसे देवों और असुरों ने समुद्र मथा।'],
      ['Mount Mandara was the rod. Vasuki the serpent was the rope.', 'मन्दर पर्वत मथानी बना। वासुकि नाग रस्सी बना।'],
      ['A great tortoise held the mountain on his back.', 'एक बड़े कछुए ने पर्वत को पीठ पर थामा।'],
      ['Poison rose first. Shiva held it in his throat.', 'पहले विष निकला। शिव ने उसे कंठ में रोक लिया।'],
      ['Then the amrita. Vishnu, as Mohini, gave it to the gods only.', 'फिर अमृत। मोहिनी बने विष्णु ने वह केवल देवों को दिया।'],
      ['Both sides pulled. One side drank. Think on that.', 'दोनों ने मथा। एक ने पिया। इस पर सोचना।'],
    ],
    seek: ['The priest at the river steps needs a rope tonight.', 'घाट पर पुरोहित को आज रात रस्सी चाहिए।'],
  },
];

export const TW = {
  en: {
    suta: 'Kirtiman the suta', listen: 'Listen', go_on: 'Next', suta_blip: 'Suta', new_tale: 'New side tale',
    hello: 'Sit, friend. A suta\'s tale costs nothing.', no_tale: 'No new tale today. Come back another year.',
    // the job post (MS8)
    post: 'Job post', read: 'Read', board: 'Work on the post', close: 'Close', more: 'More', none: 'No work open now.',
    about_min: 'About {n} min', marked: 'Marked: {t}', tokens: 'Tokens', token_got: '+1 token: {h}',
    nishka: 'nishka', xp: 'xp', k_job: 'Job', k_tale: 'Tale', k_side: 'Side work',
    h_kuru: 'Kuru court', h_suta: 'Sutas', h_nishada: 'Nishadas', h_temple: 'Temple',
  },
  hi: {
    suta: 'सूत कीर्तिमान', listen: 'सुनो', go_on: 'आगे', suta_blip: 'सूत', new_tale: 'नई कथा',
    hello: 'बैठो, मित्र। सूत की कथा का कोई मोल नहीं।', no_tale: 'आज कोई नई कथा नहीं। फिर कभी आना।',
    post: 'काम-स्तंभ', read: 'पढ़ो', board: 'स्तंभ पर काम', close: 'बंद करो', more: 'और', none: 'अभी कोई काम खुला नहीं।',
    about_min: 'लगभग {n} मिनट', marked: 'चिह्न: {t}', tokens: 'मुहरें', token_got: '+1 मुहर: {h}',
    nishka: 'निष्क', xp: 'अनुभव', k_job: 'काम', k_tale: 'कथा', k_side: 'अन्य काम',
    h_kuru: 'कुरु सभा', h_suta: 'सूत', h_nishada: 'निषाद', h_temple: 'मंदिर',
  },
};

// the names of the tales' people over their heads and in the subtitles (npc_x_ extras of the mission files)
export const TALE_NAMES = {
  npc_x_tale_suta: { en: 'Kirtiman', hi: 'कीर्तिमान' },
  npc_x_tale_madhavi_wife: { en: 'Madhavi', hi: 'माधवी' },
  npc_x_tale_vasuka_groom: { en: 'Vasuka', hi: 'वासुक' },
  npc_x_tale_dicer: { en: 'Dice player', hi: 'जुआरी' },
  npc_x_tale_revati_wife: { en: 'Revati', hi: 'रेवती' },
  npc_x_tale_dhruva_woodcutter: { en: 'Dhruva', hi: 'ध्रुव' },
  npc_x_tale_hermit: { en: 'Hermit', hi: 'तपस्वी' },
  npc_x_tale_malini_mother: { en: 'Malini', hi: 'मालिनी' },
  npc_x_tale_milk_woman: { en: 'Milk seller', hi: 'दूधवाली' },
  npc_x_tale_merchant_son: { en: 'Merchant\'s son', hi: 'व्यापारी का बेटा' },
  npc_x_tale_merchant: { en: 'Cloth merchant', hi: 'कपड़ा व्यापारी' },
  npc_x_tale_priest: { en: 'Temple priest', hi: 'मंदिर के पुरोहित' },
  npc_x_tale_boatman: { en: 'Boatmen\'s headman', hi: 'नाविकों का मुखिया' },
};
export const TALE_ITEMS = { item_rope: { en: 'Rope', hi: 'रस्सी' } };
