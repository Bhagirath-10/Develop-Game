// Words of the hero's controls (doc 11 C12): the touch buttons, the wheels, the satchel, the talk menu, the people's
// answers and the Controls page, in English and Hindi.  PREVIEW TRANSLATION: made for the review page, not yet
// checked by a translator.
export const W = {
  en: {
    why_struck_a_person: 'you struck a person', why_namaskara: 'a namaskara', why_alms: 'alms given', why_offered_help: 'help offered', why_intimidated: 'you threatened someone',
    // touch buttons and prompts (one word)
    attack: 'Strike', heavy: 'Hold: heavy', block: 'Block', kick: 'Kick', dodge: 'Roll', target: 'Target', jump: 'Jump', crouch: 'Sneak', stand: 'Stand',
    draw: 'Draw', aim: 'Aim', dhyana: 'Focus', throw: 'Throw', drop: 'Drop', put_down: 'Put down', faster: 'Faster', slower: 'Slower', lean: 'Lean',
    weapon: 'Weapon', satchel: 'Bag', whistle: 'Whistle', sprint: 'Run', c_patra: 'Patra (letters)', c_view: 'First person',
    talk: 'Talk', mount: 'Mount', dismount: 'Get off', board: 'Drive', leave_chariot: 'Get off', pick_up: 'Pick up', vault: 'Vault', climb: 'Climb',
    interact: 'Use',
    // weapons
    fists: 'Fists', sword: 'Sword', mace: 'Mace', spear: 'Spear', bow: 'Bow', shield: 'Shield', shield_on: 'Shield up', shield_off: 'Shield away',
    on_horse: 'on horse', call_horse_first: 'Call your horse first', holstered: 'Put away', no_arrows: 'No arrows left', drawn: 'in hand',
    draw_hint_touch: 'Tap the fist: draw your sword', draw_hint_kb: 'Press R: draw your sword', draw_hint_pad: 'D-pad left: draw your sword',
    fair_down: 'You are down. Get up.', fair_block: 'Block first, then strike', fair_fists: 'Fists only',
    no_weapons_water: 'No weapons in water', wheel_title: 'Weapons', wheel_help: 'Let go to pick',
    // satchel
    satchel_title: 'Bag', quick: 'Quick', use: 'Use', set_quick: 'Set quick', empty_bag: 'Bag is empty', ate: 'Eaten', drank: 'Drunk',
    full_health: 'Not hurt', prana: 'Health', bala: 'Stamina', dhyana_bar: 'Focus',
    // carrying
    carrying_stone: 'Stone in hand', carrying_pot: 'Pot in hand', stone: 'stone', pot: 'pot', noise: 'A noise',
    // mount
    horse_coming: 'Your horse is coming', horse_far: 'Horse too far', horse_shore: 'Call your horse from the bank', chariot_shore: 'Call your chariot from the bank', too_deep: 'Too deep to go on', chariot_coming: 'Your chariot is coming', chariot_here: 'Chariot ready',
    gait_stop: 'Halt', gait_walk: 'Walk', gait_trot: 'Trot', gait_canter: 'Canter', gait_gallop: 'Gallop', horse_tired: 'Horse is tired', get_off_talk: 'Get off to talk', get_off_in: 'Get off to go in',
    // fights
    locked: 'Locked on', parry: 'Parry!', counter: 'Counter!', blocked: 'Blocked', guard_broken: 'Guard broken', out_of_breath: 'Out of breath', spared_revered: 'You do not strike {name}.',
    yields: 'gives up', you_yield: 'You give up', spar_start: 'Practice bout: fists only', spar_won: 'You won',
    hero_down: 'Down! Get up', dhyana_empty: 'No focus left', marked: 'marked', lock_protected: 'Not a foe',
    // the talk menu (short rows)
    m_talk: 'Talk', m_greet: 'Greet', m_directions: 'Ask the way', m_news: 'Ask news', m_alms: 'Give alms', m_intimidate: 'Threaten',
    m_help: 'Offer help', m_spar: 'Spar', m_leave: 'Leave', m_blessing: 'Ask blessing',
    dharma: 'Dharma', standing: 'respect', nothing_to_give: 'Nothing to give',
    // replies (short lines)
    r_greet: ['Namaskara. Be well.', 'Svasti! Good day.', 'Namaskara, young one.'],
    r_greet_cold: ['Hm.', 'Go your way.'],
    r_dir: 'The {place}: {dist} paces {dir}.', r_dir_there: 'That way: {dist} paces {dir}.', r_dir_none: 'Follow the road.',
    r_news: ['Drona tests the princes with a bird.', 'The river is high. Ferries cost double.', 'The princes fight at every meal.', 'A horse trader came from Sindhu.', 'A feast comes at the full moon.'],
    r_news_none: 'No news today.',
    r_alms: ['May the gods keep you.', 'Bless your house.', 'Thank you, son.'],
    r_alms_again: 'You gave already today.',
    r_intimidate: ['Peace! No trouble.', 'Why threaten me?', 'Go, or I call the watch!'],
    r_help: ['Nothing to carry today. Thanks.', 'Bring water for the old ones.', 'That is kind.'],
    r_spar_yes: 'A bout? Gladly. Fists only.', r_spar_no: 'I do not fight.', r_blessing: 'May you win the right fight.',
    r_talk: ['Hot sun today.', 'Have you eaten?', 'The teachers are hard on the boys.'],
    // directions
    north: 'north', south: 'south', east: 'east', west: 'west', 'north-east': 'north-east', 'north-west': 'north-west', 'south-east': 'south-east', 'south-west': 'south-west',
    // Controls page
    controls: 'Controls', c_action: 'Action', c_keys: 'Keyboard', c_pad: 'Gamepad', c_touch: 'Touch',
    c_foot: 'On foot', c_melee: 'Melee', c_bow: 'Bow', c_horse: 'Horse', c_chariot: 'Chariot', c_global: 'Anywhere', c_talk: 'Talking', c_water: 'Water',
    c_note: 'Buttons change with what you do. Set their size in Settings.',
  },
  hi: {
    why_struck_a_person: 'किसी को मारा', why_namaskara: 'नमस्कार', why_alms: 'दान दिया', why_offered_help: 'सहायता की', why_intimidated: 'किसी को धमकाया',
    attack: 'वार', heavy: 'दबाएँ: भारी', block: 'रोकें', kick: 'लात', dodge: 'लुढ़कें', target: 'लक्ष्य', jump: 'कूदें', crouch: 'चुपके', stand: 'खड़े',
    draw: 'खींचें', aim: 'साधें', dhyana: 'ध्यान', throw: 'फेंकें', drop: 'गिराएँ', put_down: 'नीचे रखें', faster: 'तेज़', slower: 'धीमे', lean: 'झुकें',
    weapon: 'शस्त्र', satchel: 'झोला', whistle: 'सीटी', sprint: 'दौड़', c_patra: 'पत्र (चिट्ठियाँ)', c_view: 'अपनी आँखों से',
    talk: 'बात', mount: 'चढ़ें', dismount: 'उतरें', board: 'हाँकें', leave_chariot: 'उतरें', pick_up: 'उठाएँ', vault: 'लाँघें', climb: 'चढ़ें',
    interact: 'प्रयोग',
    fists: 'मुक्के', sword: 'तलवार', mace: 'गदा', spear: 'भाला', bow: 'धनुष', shield: 'ढाल', shield_on: 'ढाल हाथ में', shield_off: 'ढाल पीठ पर',
    on_horse: 'घोड़े पर', call_horse_first: 'पहले घोड़ा बुलाएँ', holstered: 'रख दिया', no_arrows: 'बाण नहीं बचे', drawn: 'हाथ में',
    draw_hint_touch: 'मुट्ठी छुएँ: तलवार निकालें', draw_hint_kb: 'R दबाएँ: तलवार निकालें', draw_hint_pad: 'D-pad बायाँ: तलवार निकालें',
    fair_down: 'आप गिर गए। उठिए।', fair_block: 'पहले रोकें, फिर वार करें', fair_fists: 'केवल मुक्के',
    no_weapons_water: 'पानी में शस्त्र नहीं', wheel_title: 'शस्त्र', wheel_help: 'छोड़कर चुनें',
    satchel_title: 'झोला', quick: 'झटपट', use: 'लें', set_quick: 'झटपट में रखें', empty_bag: 'झोला खाली', ate: 'खाया', drank: 'पिया',
    full_health: 'चोट नहीं', prana: 'प्राण', bala: 'बल', dhyana_bar: 'ध्यान',
    carrying_stone: 'हाथ में पत्थर', carrying_pot: 'हाथ में घड़ा', stone: 'पत्थर', pot: 'घड़ा', noise: 'आवाज़',
    horse_coming: 'घोड़ा आ रहा है', horse_far: 'घोड़ा बहुत दूर', horse_shore: 'किनारे से घोड़ा बुलाएँ', chariot_shore: 'किनारे से रथ बुलाएँ', too_deep: 'आगे पानी गहरा है', chariot_coming: 'रथ आ रहा है', chariot_here: 'रथ तैयार',
    gait_stop: 'रुका', gait_walk: 'कदम', gait_trot: 'दुलकी', gait_canter: 'मंद दौड़', gait_gallop: 'सरपट', horse_tired: 'घोड़ा थका', get_off_talk: 'बात करने के लिए उतरें', get_off_in: 'भीतर जाने के लिए उतरें',
    locked: 'लक्ष्य बँधा', parry: 'वार काटा!', counter: 'पलटवार!', blocked: 'रोका', guard_broken: 'रक्षा टूटी', spared_revered: 'आप {name} पर हाथ नहीं उठाते।', out_of_breath: 'साँस फूली',
    yields: 'हार मानता है', you_yield: 'आपने हार मानी', spar_start: 'अभ्यास: केवल मुक्के', spar_won: 'आप जीते',
    hero_down: 'गिरे! उठिए', dhyana_empty: 'ध्यान समाप्त', marked: 'चिह्नित', lock_protected: 'शत्रु नहीं',
    m_talk: 'बात', m_greet: 'नमस्कार', m_directions: 'रास्ता पूछें', m_news: 'समाचार', m_alms: 'दान दें', m_intimidate: 'धमकाएँ',
    m_help: 'सहायता करें', m_spar: 'अभ्यास', m_leave: 'जाएँ', m_blessing: 'आशीर्वाद',
    dharma: 'धर्म', standing: 'सम्मान', nothing_to_give: 'देने को कुछ नहीं',
    r_greet: ['नमस्कार। कुशल रहो।', 'स्वस्ति! शुभ दिन।', 'नमस्कार, युवक।'],
    r_greet_cold: ['हूँ।', 'अपनी राह जाओ।'],
    r_dir: '{place}: {dist} कदम {dir}।', r_dir_there: 'उधर: {dist} कदम {dir}।', r_dir_none: 'सड़क पर चलते रहो।',
    r_news: ['द्रोण पक्षी से राजकुमारों की परीक्षा लेते हैं।', 'नदी चढ़ी है। नाव का भाड़ा दुगना।', 'राजकुमार हर भोजन पर झगड़ते हैं।', 'सिंधु से घोड़ों का व्यापारी आया है।', 'पूर्णिमा पर भोज होगा।'],
    r_news_none: 'आज कोई समाचार नहीं।',
    r_alms: ['देवता रक्षा करें।', 'तुम्हारे घर का भला हो।', 'जीते रहो, पुत्र।'],
    r_alms_again: 'आज दे चुके हो।',
    r_intimidate: ['शांति! झगड़ा नहीं।', 'मुझे क्यों धमकाते हो?', 'जाओ, नहीं तो पहरेदार बुलाऊँगा!'],
    r_help: ['आज ढोने को कुछ नहीं। भला हो तुम्हारा।', 'बूढ़ों के लिए पानी ले आओ।', 'तुम दयालु हो।'],
    r_spar_yes: 'द्वंद्व? अवश्य। केवल मुक्के।', r_spar_no: 'मैं लड़ता नहीं।', r_blessing: 'सही लड़ाई जीतो।',
    r_talk: ['आज धूप तेज़ है।', 'भोजन किया?', 'गुरु लड़कों पर कठोर हैं।'],
    north: 'उत्तर', south: 'दक्षिण', east: 'पूर्व', west: 'पश्चिम', 'north-east': 'उत्तर-पूर्व', 'north-west': 'उत्तर-पश्चिम', 'south-east': 'दक्षिण-पूर्व', 'south-west': 'दक्षिण-पश्चिम',
    controls: 'नियंत्रण', c_action: 'काम', c_keys: 'कुंजीपटल', c_pad: 'गेमपैड', c_touch: 'स्पर्श',
    c_foot: 'पैदल', c_melee: 'पास की लड़ाई', c_bow: 'धनुष', c_horse: 'घोड़ा', c_chariot: 'रथ', c_global: 'कहीं भी', c_talk: 'बातचीत', c_water: 'पानी',
    c_note: 'बटन आपके काम के साथ बदलते हैं। आकार सेटिंग्स में।',
  },
};

// Hindi words of the satchel items and places (the mission HUD has its own table of quest items)
export const ITEM = {
  item_meal_odana: { en: 'Rice meal', hi: 'भात' }, item_apupa: { en: 'Sweet cake', hi: 'अपूप' }, item_saktu: { en: 'Barley flour', hi: 'सत्तू' },
  item_milk: { en: 'Milk', hi: 'दूध' }, item_curd: { en: 'Curd', hi: 'दही' }, item_honey: { en: 'Honeycomb', hi: 'मधु का छत्ता' },
  item_fruit_jujube: { en: 'Jujube', hi: 'बेर' }, item_water_skin: { en: 'Water bag', hi: 'जल की थैली' }, item_herb_paste: { en: 'Herb paste', hi: 'लेप' },
  item_bandage: { en: 'Bandage', hi: 'पट्टी' }, item_calm_draught: { en: 'Calming drink', hi: 'शांति का काढ़ा' },
};
export const PLACE = { school_of_arms: { en: 'school of arms', hi: 'शस्त्र-विद्यालय' }, raja_nivesana: { en: 'royal palace', hi: 'राजमहल' }, sabha_hall: { en: 'assembly hall', hi: 'सभा-भवन' },
  arena: { en: 'arena', hi: 'रंगभूमि' }, hastina_steps: { en: 'river steps', hi: 'गंगा के घाट' }, hastina_ferry: { en: 'ferry', hi: 'नाव-घाट' },
  indra_pole_ground: { en: 'festival ground', hi: 'इंद्र-ध्वज का मैदान' }, great_banyan_kuru: { en: 'great banyan', hi: 'विशाल वटवृक्ष' }, arena_road: { en: 'arena road', hi: 'रंगभूमि का मार्ग' },
  hastina_shmashana: { en: 'cremation ground', hi: 'श्मशान' }, lac_house: { en: 'house of lac', hi: 'लाक्षागृह' }, tunnel_mouth: { en: 'tunnel mouth', hi: 'सुरंग का मुहाना' },
  pashupati_festival: { en: 'festival ground', hi: 'उत्सव का मैदान' }, hindon_ford: { en: 'Hindon ford', hi: 'हिंडन का घाट' }, govardhana: { en: 'Govardhana hill', hi: 'गोवर्धन पर्वत' } };

// The Controls page and the doc 11 C12 bindings this preview has (action word, keyboard + mouse, gamepad, touch).
export const CONTROLS = [
  ['c_global', [
    ['weapon', 'R tap · Tab hold', 'D-pad left · hold', 'Weapon button · hold for the wheel'],
    ['satchel', '1-4 quick use · hold C: satchel', 'D-pad right · hold', 'Hold the Bag button'],
    ['whistle', 'H · hold H: chariot', 'D-pad up · hold', 'Whistle button · hold'],
    ['c_patra', 'U', 'View (⧉)', 'Three dots, then the leaf'],
    ['c_view', 'V', 'Hold View (⧉)', 'Three dots, then the eye'],
  ]],
  ['c_foot', [
    ['sprint', 'Shift', 'A', 'Stick to the edge'],
    ['jump', 'Space', 'X', 'Jump'],
    ['crouch', 'Ctrl or C (tap)', 'L3', 'Sneak'],
    ['interact', 'F or E', 'Y', 'Context button'],
    ['attack', 'Left mouse (fists)', 'RB', 'Strike'],
    ['pick_up', 'F / E · G drop · left mouse throw', 'Y · B drop · RT throw', 'Context · Throw'],
  ]],
  ['c_melee', [
    ['attack', 'Left mouse', 'RB', 'Strike'],
    ['heavy', 'Hold left mouse', 'RT', 'Hold Strike'],
    ['block', 'Right mouse', 'LB', 'Block'],
    ['dodge', 'Space', 'B', 'Swipe the right side · Roll'],
    ['target', 'Q / middle mouse', 'R3', 'Target (auto lock)'],
    ['kick', 'F', 'Y', 'Kick'],
  ]],
  ['c_bow', [
    ['aim', 'Hold right mouse', 'Hold LT', 'Hold Draw'],
    ['draw', 'Hold left mouse, let go to shoot', 'RT', 'Lift the Draw thumb'],
    ['dhyana', 'E while aiming', 'R3 while aiming', 'Dhyana · tap targets to mark'],
  ]],
  ['c_horse', [
    ['faster', 'W (tap: next gait)', 'A', 'Faster'],
    ['slower', 'S', 'B', 'Slower'],
    ['lean', 'A / D', 'Left stick', 'Stick'],
    ['dismount', 'F', 'Y', 'Context button'],
    ['draw', 'Right / left mouse', 'LT / RT', 'Draw'],
  ]],
  ['c_chariot', [
    ['faster', 'W', 'A', 'Faster'],
    ['slower', 'S', 'B', 'Slower'],
    ['leave_chariot', 'F', 'Y', 'Context button'],
  ]],
  ['c_water', [
    ['sprint', 'Shift (swims harder)', 'A', 'Stick to the edge'],
  ]],
  ['c_talk', [
    ['m_greet', 'G', 'A', 'Tap the row'],
    ['m_intimidate', 'Hold T', 'Hold A', 'Hold the row'],
    ['m_news', '1-4', 'D-pad + A', 'Tap the row'],
    ['m_leave', 'F / Esc', 'B', 'Leave'],
  ]],
];

// the binding phrases of the Controls page in Hindi (key and button names stay as printed on them)
export const BIND_HI = {
  'R tap · Tab hold': 'R दबाएँ · Tab दबाए रखें', 'D-pad left · hold': 'D-pad बायाँ · दबाए रखें', 'Weapon button · hold for the wheel': 'शस्त्र बटन · चक्र के लिए दबाए रखें',
  '1-4 quick use · hold C: satchel': '1-4 झटपट · C दबाए रखें: झोला', 'D-pad right · hold': 'D-pad दायाँ · दबाए रखें', 'Hold the Bag button': 'झोला बटन दबाए रखें',
  'H · hold H: chariot': 'H · H दबाए रखें: रथ', 'D-pad up · hold': 'D-pad ऊपर · दबाए रखें', 'Whistle button · hold': 'सीटी बटन · दबाए रखें', 'View (⧉)': 'View (⧉)', 'Three dots, then the leaf': 'तीन बिंदु, फिर पत्ता', 'Hold View (⧉)': 'View (⧉) दबाए रखें', 'Three dots, then the eye': 'तीन बिंदु, फिर आँख',
  'Shift': 'Shift (दो बार दबाकर रखें: तेज़ दौड़)', 'Stick to the edge': 'स्टिक किनारे तक', 'Jump': 'कूदें बटन', 'Ctrl or C (tap)': 'Ctrl या C (एक बार)', 'Sneak': 'चुपके बटन',
  'F or E': 'F या E', 'Context button': 'काम बटन', 'Left mouse (fists)': 'बायाँ माउस (मुक्का)', 'Strike': 'वार बटन',
  'F / E · G drop · left mouse throw': 'F / E · G गिराएँ · बायाँ माउस फेंकें', 'Y · B drop · RT throw': 'Y · B गिराएँ · RT फेंकें', 'Context · Throw': 'काम · फेंकें',
  'Left mouse': 'बायाँ माउस', 'Hold left mouse': 'बायाँ माउस दबाए रखें', 'Hold Strike': 'वार बटन दबाए रखें', 'Right mouse': 'दायाँ माउस', 'Block': 'रोकें बटन',
  'Swipe the right side · Roll': 'दाईं ओर सरकाएँ · लुढ़कें बटन', 'Q / middle mouse': 'Q / बीच का माउस बटन', 'Target (auto lock)': 'निशाना (अपने-आप बँधता है)',
  'Kick': 'लात बटन', 'Hold right mouse': 'दायाँ माउस दबाए रखें', 'Hold LT': 'LT दबाए रखें', 'Hold Draw': 'खींचें बटन दबाए रखें',
  'Hold left mouse, let go to shoot': 'बायाँ माउस दबाए रखें, छोड़कर चलाएँ', 'Lift the Draw thumb': 'खींचें बटन से अँगूठा उठाएँ', 'E while aiming': 'साधते समय E',
  'R3 while aiming': 'साधते समय R3', 'Dhyana · tap targets to mark': 'ध्यान · लक्ष्यों को छूकर चिह्नित करें', 'W (tap: next gait)': 'W (हर बार: अगली चाल)', 'Faster': 'तेज़ बटन',
  'Slower': 'धीमे बटन', 'Left stick': 'बायाँ स्टिक', 'Stick': 'स्टिक', 'Right / left mouse': 'दायाँ / बायाँ माउस', 'Draw': 'खींचें बटन',
  'Shift (swims harder)': 'Shift (तेज़ तैरें)', 'Tap the row': 'पंक्ति छुएँ', 'Hold the row': 'पंक्ति दबाए रखें', 'Hold T': 'T दबाए रखें', 'Hold A': 'A दबाए रखें', 'Leave': 'जाएँ',
};
