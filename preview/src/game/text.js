// Words on the preview's mission screens, in English and Hindi, and Hindi for the text of
// ch01_school_of_arms that its file has only in English (looked up by the same "key" the engine's
// Localization table uses).  PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.

import { MISSION_A_NAMES } from './names_missions_a.js';      // the people of the chapter 1-6 fights (wave 8)
import { MISSION_B_NAMES } from './names_missions_b.js';      // the people of the chapter 7-12 fights (wave 8)

export const UI = {
  en: {
    mission_passed: 'Mission passed', mission_failed: 'Mission failed', retry: 'Retry', skip: 'Skip', quit: 'Quit',
    cont: 'Continue', chapter: 'Chapter', start_prompt: 'to start', press: 'Press', talk: 'Talk', place: 'Place',
    pick: 'Pick up', medals: 'Medals', rewards: 'Rewards', nishka: 'Nishka', xp: 'XP', skill_xp: 'Skills', standing: 'Respect',
    items: 'Items', time: 'Time', checkpoint: 'Checkpoint', carrying: 'Carrying',
    arrows: 'Arrows', hits: 'Hits', aim_help: 'Right mouse: aim · Left: shoot', aim_pad: 'LT: aim · RT: shoot', next_line_pad: 'A: next',
    aim_touch: 'Hold Draw, let go', next_line: 'Enter: next · Space: skip', next_line_touch: 'Tap: next', tap: 'TAP', too_far: '(Too far. Go closer.)',
    seen: 'Seen!', noticing: 'sees you', drop: 'G: drop', you: 'You', lang: 'हिं', target: 'Target',
    m: 'm', km: 'km', lost_items: 'Dropped', hit: 'Hit!', miss: 'Miss', wrong_target: 'Wrong target', checkpoint_saved: 'Checkpoint',
    start: 'Start', no_run: 'Walk while carrying', school: 'School of arms',
    // the story campaign (campaign.js)
    dharma: 'Dharma', remembered_q: 'This choice is remembered', remembered: 'Remembered',
    travel: 'Go there', travel_sure: 'Tap again to go there', travelled: 'You reached', next: 'Next', next_go: 'Go to', next_story: 'New mission',
    band_cruel: 'Cruel', band_crooked: 'Crooked', band_ordinary: 'Ordinary', band_upright: 'Upright', band_righteous: 'Righteous',
    band_into: 'You are now', standing_word: 'respect', respect: 'Respect', walked_past: 'Walked past', time_passes: 'Time passes',
    event_blue: 'Someone nearby needs help', event_red: 'Trouble nearby', event_white: 'Someone nearby calls you',
    event_where: 'blue mark', event_where_red: 'red mark',
    kind_job: 'Work', kind_activity: 'Pastime', kind_wanderer: 'Wanderer', kind_random_event: 'Chance meeting', side_open: 'Side work open',
  },
  hi: {
    mission_passed: 'मिशन पूरा', mission_failed: 'मिशन विफल', retry: 'फिर से', skip: 'छोड़ें', quit: 'बाहर',
    cont: 'आगे', chapter: 'अध्याय', start_prompt: 'शुरू करें', press: 'दबाएँ', talk: 'बात', place: 'रखें',
    pick: 'उठाएँ', medals: 'पदक', rewards: 'पुरस्कार', nishka: 'निष्क', xp: 'अनुभव', skill_xp: 'कौशल', standing: 'सम्मान',
    items: 'वस्तुएँ', time: 'समय', checkpoint: 'पड़ाव', carrying: 'उठाए हुए',
    arrows: 'बाण', hits: 'निशाने', aim_help: 'दायाँ माउस: निशाना · बायाँ: खींचें, छोड़ें', aim_pad: 'LT: निशाना · RT: खींचें, छोड़ें', next_line_pad: 'A: आगे',
    aim_touch: 'खींचें दबाएँ, छोड़ें', next_line: 'Enter: आगे · Space: छोड़ें', next_line_touch: 'छुएँ: आगे', tap: 'छुएँ', too_far: '(बहुत दूर। पास जाएँ।)',
    seen: 'देख लिया!', noticing: 'देख रहा है', drop: 'G: गिराएँ', you: 'आप', lang: 'EN', target: 'लक्ष्य',
    m: 'मी', km: 'किमी', lost_items: 'गिर गया', hit: 'लगा!', miss: 'चूका', wrong_target: 'ग़लत लक्ष्य', checkpoint_saved: 'पड़ाव',
    start: 'शुरू', no_run: 'बोझ के साथ चलिए', school: 'शस्त्र-विद्यालय',
    dharma: 'धर्म', remembered_q: 'यह चुनाव याद रहेगा', remembered: 'याद रहेगा',
    travel: 'वहाँ चलें', travel_sure: 'जाने को फिर दबाएँ', travelled: 'आप पहुँचे', next: 'आगे', next_go: 'जाएँ', next_story: 'नया मिशन',
    band_cruel: 'क्रूर', band_crooked: 'कुटिल', band_ordinary: 'साधारण', band_upright: 'सज्जन', band_righteous: 'धर्मात्मा',
    band_into: 'अब आप', standing_word: 'सम्मान', respect: 'सम्मान', walked_past: 'अनदेखा किया', time_passes: 'समय बीता',
    event_blue: 'पास में किसी को सहायता चाहिए', event_red: 'पास में झगड़ा', event_white: 'पास में कोई बुलाता है',
    event_where: 'नीला चिह्न', event_where_red: 'लाल चिह्न',
    kind_job: 'काम', kind_activity: 'खेल', kind_wanderer: 'राही', kind_random_event: 'अचानक भेंट', side_open: 'अन्य काम खुला',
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
  npc_x_kaurava_retainer: { en: 'Kaurava servant', hi: 'कौरव सेवक' },
  p_sainik: { en: 'Sainik', hi: 'सैनिक' },
  townsfolk: { en: 'Townsfolk', hi: 'नगरवासी' },
  narrator: { en: '', hi: '' },
};

export const ITEMS = {
  item_bow_bundle: { en: 'Bows', hi: 'धनुष' },
  item_wooden_bird: { en: 'Wooden bird', hi: 'लकड़ी का पक्षी' },
  item_practice_bow: { en: 'Practice bow', hi: 'अभ्यास-धनुष' },
  item_reed_arrows_5: { en: 'Reed arrows', hi: 'सरकंडे के बाण' },
};

export const HI = {
  'm.ch01_school_of_arms.title': 'शस्त्र-विद्यालय',
  'm.ch01_school_of_arms.summary': 'नया शस्त्रागार-सेवक धनुष ढोता है, लक्ष्य छिपाता है और घोड़ा पाता है।',
  'm.ch01.o.watch_intro': 'शस्त्रागार-अध्यक्ष की सुनिए',
  'hint.carry': 'बोझ के साथ चलिए',
  'm.ch01.o.deliver_bows': 'धनुष अभ्यास के मैदान तक ले जाइए',
  'm.ch01.f.dropped': 'आपने धनुष खो दिए।',
  'm.ch01.o.place_bird': 'लकड़ी की चिड़िया छिपकर पेड़ पर टाँगिए',
  'm.ch01.f.seen': 'राजकुमारों ने आपको देख लिया।',
  'm.ch01.o.watch_test': 'परीक्षा देखिए',
  'hint.collect': 'हर बाण ढूँढिए',
  'm.ch01.o.pick_arrows': 'बाण उठाइए (12)',
  'm.ch01.f.slow': 'देर हो गई। राजकुमार फिर बाण चलाने लगे।',
  'm.ch01.o.shoot': 'घास के निशानों पर तीर चलाइए (3 / 5)',
  'm.ch01.f.arrows': 'बाण समाप्त।',
  'm.ch01.o.report': 'शस्त्रागार-अध्यक्ष से बात कीजिए',
  'm.ch01.o.retainer': 'सेवक को उत्तर दीजिए',
  'm.f.hurt_teacher': 'आपने विद्यालय पर हाथ उठाया।',
  'm.f.left_school': 'आप विद्यालय छोड़ गए।',
  'm.w.go_back_school': 'विद्यालय लौटिए',
  'm.f.dead': 'आपकी मृत्यु हुई।',
  'd.ch01.intro.1': 'तुम नए लड़के हो? अच्छा। धनुष मैदान तक ले जाओ।',
  'd.ch01.intro.2': 'धनुष मैदान तक ले जाओ। डोरियाँ सूखी रखना।',
  'd.ch01.intro.3': 'जी, स्वामी।',
  'd.ch01.intro.4': 'मेरे साथ चलो। राजकुमारों के पास आँखें नीची रखना।',
  'd.ch01.walk.1': 'द्रोण यहाँ निर्धन आए थे। अब भीष्म स्वयं उन्हें वेतन देते हैं।',
  'd.ch01.walk.2': 'लंबा, शांत युवक अर्जुन है। गुरु उसे सबसे अधिक चाहते हैं।',
  'd.ch01.walk.3': 'बड़ा वाला भीम है। भूख लगे तो उसे खिला देना।',
  'd.ch01.secret.1': 'लड़के। लकड़ी का यह पक्षी उस ऊँची डाल पर रख दो।',
  'd.ch01.secret.2': 'राजकुमार न देखें। पहले से दिखी परीक्षा, परीक्षा नहीं।',
  'd.ch01.test.1': 'पक्षी पर निशाना साधो। मेरे कहने तक रुको। युधिष्ठिर, क्या दिखता है?',
  'd.ch01.test.2': 'पेड़, गुरुदेव। आप, मेरे भाई, और पक्षी।',
  'd.ch01.test.3': 'हट जाओ। तुम इसे नहीं भेद पाओगे।',
  'd.ch01.test.4': 'बाकी भी वैसा ही कहते हैं। सब हटा दिए जाते हैं।',
  'd.ch01.test.5': 'अर्जुन। तुम्हें क्या दिखता है?',
  'd.ch01.test.6': 'केवल पक्षी। न पेड़, न आप।',
  'd.ch01.test.7': 'पक्षी के बारे में बताओ।',
  'd.ch01.test.8': 'मुझे केवल उसका सिर दिखता है।',
  'd.ch01.test.9': 'चलाओ।',
  'd.ch01.test.10': 'पक्षी का सिर गिरता है। गुरु शिष्य को गले लगाते हैं।',
  'd.ch01.kripa.1': 'तुमने भेद अच्छा रखा। पाँच बाण तुम्हारे हुए।',
  'd.ch01.kripa.2': 'पैर फैलाओ। कान तक खींचो। साँस छोड़ो, बाण छोड़ो।',
  'd.ch01.ret.1': 'द्रोण अर्जुन से क्या कहते हैं? बताओ, एक निष्क मिलेगा।',
  'd.ch01.ret.refuse': 'मैं धनुष ढोता हूँ, बातें नहीं।',
  'd.ch01.ret.sell': 'पहले सोना दिखाओ।',
  'd.ch01.ret.r1': 'तो धनुष ढोते रहो। हम तुम्हारा चेहरा याद रखेंगे।',
  'd.ch01.ret.s1': 'अच्छा। और बातों का और सोना।',
  'm.ch01.medal.fast': '90 सेकंड में सारे बाण',
  'm.ch01.medal.hits': 'पाँचों बाण निशाने पर',
  'm.ch01.medal.unseen': 'पक्षी छिपकर रखिए',
};

// the organisations of standing (doc 02 B5), for the feed and the "Your path" page
export const ORGS = {
  kuru: { en: 'Kuru court', hi: 'कुरु सभा' }, pandava: { en: 'House of Pandu', hi: 'पांडु का घर' }, panchala: { en: 'Panchala', hi: 'पांचाल' },
  vrishni: { en: 'Vrishni league', hi: 'वृष्णि संघ' }, magadha: { en: 'Magadha', hi: 'मगध' }, gandhara: { en: 'Gandhara', hi: 'गांधार' },
  matsya: { en: 'Matsya', hi: 'मत्स्य' }, trigarta: { en: 'Trigarta', hi: 'त्रिगर्त' }, forest: { en: 'Forest folk', hi: 'वनवासी' },
  city: { en: 'The city', hi: 'नगर' }, anga: { en: 'Anga', hi: 'अंग' }, chedi: { en: 'Chedi', hi: 'चेदि' },
};

export const SKILLS = { dhanus: { en: 'Archery', hi: 'धनुर्विद्या' }, gudha: { en: 'Stealth', hi: 'छिपना' }, bala: { en: 'Strength', hi: 'बल' } };
Object.assign(NAMES, MISSION_A_NAMES, MISSION_B_NAMES);
