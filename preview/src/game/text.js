// Words on the preview's mission screens, in English and Hindi, and Hindi for the text of
// ch01_school_of_arms that its file has only in English (looked up by the same "key" the engine's
// Localization table uses).  PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.

export const UI = {
  en: {
    mission_passed: 'Mission passed', mission_failed: 'Mission failed', retry: 'Retry from checkpoint', skip: 'Skip this part', quit: 'Quit',
    cont: 'Continue', chapter: 'Chapter', start_prompt: 'to start', press: 'Press', talk: 'Greet (Namaskara)', place: 'Place',
    pick: 'Pick up', medals: 'Medals', rewards: 'Rewards', nishka: 'nishka', xp: 'XP', skill_xp: 'skill XP', standing: 'standing',
    items: 'items', unlocked: 'Unlocked', outcome: 'Outcome', time: 'Time', checkpoint: 'Checkpoint', carrying: 'Carrying',
    arrows: 'Arrows', hits: 'Hits', aim_help: 'Right mouse or Q: aim · hold left mouse: draw · release: shoot',
    aim_touch: 'AIM, then hold DRAW and let go', next_line: 'Enter: next line · Space: skip', next_line_touch: 'Tap here: next line', tap: 'TAP', too_far: '(too far to hear: go closer)',
    seen: 'Seen!', noticing: 'noticing you', drop: 'G drop', you: 'you', lang: 'हिं', target: 'target',
    m: 'm', lost_items: 'Dropped', hit: 'Hit!', miss: 'Miss', wrong_target: 'Not your target', checkpoint_saved: 'Checkpoint',
    start: 'Start', no_run: 'Too heavy to run', school: 'Hastinapura · school of arms',
  },
  hi: {
    mission_passed: 'मिशन पूरा', mission_failed: 'मिशन विफल', retry: 'चेकपॉइंट से फिर', skip: 'यह भाग छोड़ें', quit: 'छोड़ दें',
    cont: 'आगे', chapter: 'अध्याय', start_prompt: 'शुरू करने के लिए', press: 'दबाएँ', talk: 'नमस्कार करें', place: 'रखें',
    pick: 'उठाएँ', medals: 'पदक', rewards: 'पुरस्कार', nishka: 'निष्क', xp: 'अनुभव', skill_xp: 'कौशल अनुभव', standing: 'प्रतिष्ठा',
    items: 'वस्तुएँ', unlocked: 'खुला', outcome: 'परिणाम', time: 'समय', checkpoint: 'चेकपॉइंट', carrying: 'उठाए हुए',
    arrows: 'बाण', hits: 'निशाने', aim_help: 'दायाँ माउस या Q: निशाना · बायाँ माउस दबाए रखें: खींचें · छोड़ें: चलाएँ',
    aim_touch: 'निशाना, फिर खींचें दबाए रखें और छोड़ें', next_line: 'Enter: अगली पंक्ति · Space: छोड़ें', next_line_touch: 'यहाँ टैप करें: अगली पंक्ति', tap: 'टैप', too_far: '(सुनाई नहीं देता: पास जाएँ)',
    seen: 'देख लिया!', noticing: 'देख रहा है', drop: 'G गिराएँ', you: 'आप', lang: 'EN', target: 'लक्ष्य',
    m: 'मी', lost_items: 'गिरा दिया', hit: 'लगा!', miss: 'चूका', wrong_target: 'यह आपका लक्ष्य नहीं', checkpoint_saved: 'चेकपॉइंट',
    start: 'शुरू', no_run: 'बोझ भारी है: दौड़ नहीं सकते', school: 'हस्तिनापुर · शस्त्र-विद्यालय',
  },
};

// Names of the speakers (roster ids of the mission).  Heroes show in their hero colour (game/ui/ui.json).
export const NAMES = {
  npc_o_armoury_master: { en: 'Armoury master', hi: 'शस्त्रागार-अध्यक्ष' },
  npc_drona: { en: 'Drona', hi: 'द्रोण' },
  npc_kripa: { en: 'Kripa', hi: 'कृप' },
  npc_arjuna: { en: 'Arjuna', hi: 'अर्जुन' },
  npc_yudhishthira: { en: 'Yudhishthira', hi: 'युधिष्ठिर' },
  npc_duryodhana: { en: 'Duryodhana', hi: 'दुर्योधन' },
  npc_bhima: { en: 'Bhima', hi: 'भीम' },
  npc_x_kaurava_retainer: { en: 'Kaurava retainer', hi: 'कौरव सेवक' },
  p_sainik: { en: 'The Sainik', hi: 'सैनिक' },
  narrator: { en: '', hi: '' },
};

export const ITEMS = {
  item_bow_bundle: { en: 'Bundle of practice bows', hi: 'अभ्यास-धनुषों का गट्ठर' },
  item_wooden_bird: { en: 'Wooden bird target', hi: 'लकड़ी का पक्षी' },
  item_practice_bow: { en: 'Practice bow', hi: 'अभ्यास-धनुष' },
  item_reed_arrows_5: { en: 'Reed arrows', hi: 'सरकंडे के बाण' },
};

export const HI = {
  'm.ch01_school_of_arms.title': 'शस्त्र-विद्यालय',
  'm.ch01_school_of_arms.summary': 'आप हस्तिनापुर में द्रोण के विद्यालय के नए शस्त्रागार-सेवक हैं। धनुष पहुँचाइए, गुरु की परीक्षा का लक्ष्य राजकुमारों से छिपकर लगाइए, चले हुए बाण बटोरिए और अपने पहले बाण चलाइए।',
  'm.ch01.o.watch_intro': 'शस्त्रागार-अध्यक्ष की बात सुनिए।',
  'hint.carry': 'भारी बोझ उठाकर आप दौड़ नहीं सकते। चलिए।',
  'm.ch01.o.deliver_bows': 'धनुष अभ्यास-मैदान तक ले जाइए।',
  'm.ch01.f.dropped': 'आपने राजकुमारों के धनुष खो दिए।',
  'm.ch01.o.place_bird': 'लकड़ी का पक्षी ऊँची डाल पर रखिए। राजकुमार आपको देख न पाएँ।',
  'm.ch01.f.seen': 'राजकुमारों ने लक्ष्य देख लिया। गुरु की परीक्षा बिगड़ गई।',
  'm.ch01.o.watch_test': 'परीक्षा देखिए।',
  'hint.collect': 'घास में चले हुए बाण चमक रहे हैं। लोहे की नोकें महँगी हैं: सब ढूँढिए।',
  'm.ch01.o.pick_arrows': 'अगले दौर से पहले चले हुए बाण (12) बटोरिए।',
  'm.ch01.f.slow': 'मैदान में बाण पड़े रहे और राजकुमार फिर से बाण चलाने लगे।',
  'm.ch01.o.shoot': 'घास के लक्ष्यों पर बाण मारिए। पाँच बाण, तीन निशाने चाहिए।',
  'm.ch01.f.arrows': 'बाण समाप्त। कृप आपको शस्त्रागार वापस भेजते हैं।',
  'm.ch01.o.report': 'शस्त्रागार-अध्यक्ष को सूचना दीजिए।',
  'm.ch01.o.retainer': 'एक सेवक जानना चाहता है कि गुरु ने क्या कहा।',
  'm.f.hurt_teacher': 'आपने विद्यालय पर हाथ उठाया। पहरेदार आपको बाहर फेंक देते हैं।',
  'm.f.left_school': 'आप काम के बीच विद्यालय छोड़कर चले गए।',
  'm.w.go_back_school': 'विद्यालय वापस जाइए।',
  'm.f.dead': 'आपकी मृत्यु हो गई।',
  'd.ch01.intro.1': 'तुम नए लड़के हो? अच्छा। गुरु सूर्योदय पर भोजन करते हैं और राजकुमार उसके बाद बाण चलाते हैं। हमारे पास समय नहीं है।',
  'd.ch01.intro.2': 'धनुष मैदान तक। डोरियाँ सूखी, सींग तेल लगे। गीली डोरी का दंड तुम्हें मिलेगा, मुझे नहीं।',
  'd.ch01.intro.3': 'जी, स्वामी।',
  'd.ch01.intro.4': 'और राजकुमारों के पास आँखें नीची रखना। वे राजाओं के पुत्र हैं। तुम किसी के पुत्र नहीं।',
  'd.ch01.walk.1': 'बूढ़े गुरु यहाँ निर्धन आए थे। अब स्वयं पितामह उन्हें वेतन देते हैं। इससे सीखो।',
  'd.ch01.walk.2': 'शांत चेहरे वाला लंबा युवक अर्जुन है। गुरु उसे सबसे अधिक चाहते हैं। किसी से मत कहना कि मैंने कहा।',
  'd.ch01.walk.3': 'बड़ा वाला भीम है। वह भोजन माँगे तो उसे भोजन दे देना।',
  'd.ch01.secret.1': 'लड़के। लकड़ी का यह पक्षी लो। इसे उस पेड़ की ऊँची डाल पर रख दो।',
  'd.ch01.secret.2': 'राजकुमार इसे ऊपर जाते न देखें। जो परीक्षा पहले से दिख जाए, वह परीक्षा नहीं।',
  'd.ch01.test.1': 'पेड़ पर बैठे पक्षी पर निशाना साधो। मेरे कहे बिना बाण मत छोड़ना। युधिष्ठिर, पहले तुम। तुम्हें क्या दिखता है?',
  'd.ch01.test.2': 'मुझे पेड़ दिखता है, गुरुदेव। आप दिखते हैं, मेरे भाई दिखते हैं, और पक्षी।',
  'd.ch01.test.3': 'हट जाओ। तुम इसे नहीं भेद पाओगे।',
  'd.ch01.test.4': 'एक-एक कर बाकी भी वैसा ही उत्तर देते हैं। एक-एक कर सब हटा दिए जाते हैं।',
  'd.ch01.test.5': 'अर्जुन। तुम्हें क्या दिखता है?',
  'd.ch01.test.6': 'केवल पक्षी। न पेड़, न आप।',
  'd.ch01.test.7': 'पक्षी का वर्णन करो।',
  'd.ch01.test.8': 'मुझे केवल उसका सिर दिखता है।',
  'd.ch01.test.9': 'चलाओ।',
  'd.ch01.test.10': 'लकड़ी के पक्षी का सिर घास में गिरता है। गुरु अपने शिष्य को गले लगा लेते हैं।',
  'd.ch01.kripa.1': 'सारे बाण मिल गए? तो तुमने अपने पाँच बाण कमा लिए। सरकंडे के, लोहे के बिना। टेढ़े उड़ें तो रोना मत।',
  'd.ch01.kripa.2': 'पैर फैलाओ। डोरी कान तक खींचो, छाती तक नहीं। साँस छोड़ो, फिर छोड़ दो।',
  'd.ch01.ret.1': 'तुम सारी सुबह गुरु के पास थे। मेरे राजकुमार जानना चाहते हैं कि वे पाण्डु-पुत्र के कान में क्या कहते हैं। अच्छी कहानी के लिए एक निष्क।',
  'd.ch01.ret.refuse': 'मैं धनुष ढोता हूँ। बातें नहीं ढोता।',
  'd.ch01.ret.sell': 'पहले सोना दिखाओ।',
  'd.ch01.ret.r1': 'तो अपने धनुष ढोते रहो, किसी के पुत्र नहीं। हम तुम्हारा चेहरा याद रखेंगे।',
  'd.ch01.ret.s1': 'अच्छा। और कहानियों के लिए और सोना मिलेगा। राजकुमार को खुले कानों वाले लड़के पसंद हैं।',
  'm.ch01.medal.fast': 'सारे बाण 90 सेकंड से कम में बटोरिए।',
  'm.ch01.medal.hits': 'पाँचों बाण घास के लक्ष्यों पर मारिए।',
  'm.ch01.medal.unseen': 'किसी राजकुमार के सिर घुमाए बिना पक्षी रखिए।',
};

export const SKILLS = { dhanus: { en: 'archery', hi: 'धनुर्विद्या' }, gudha: { en: 'stealth', hi: 'गूढ़ता' }, bala: { en: 'strength', hi: 'बल' } };
