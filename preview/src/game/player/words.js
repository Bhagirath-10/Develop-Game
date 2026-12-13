// Words of the hero's controls (doc 11 C12): the touch buttons, the wheels, the satchel, the talk menu, the people's
// answers and the Controls page, in English and Hindi.  PREVIEW TRANSLATION: made for the review page, not yet
// checked by a translator.
export const W = {
  en: {
    why_struck_a_person: 'you struck a person', why_namaskara: 'a namaskara to an elder', why_alms: 'alms given', why_offered_help: 'help offered', why_intimidated: 'you threatened someone',
    // touch buttons and prompts
    attack: 'Strike', heavy: 'Hold: heavy', block: 'Block', kick: 'Kick', dodge: 'Roll', target: 'Target', jump: 'Jump', crouch: 'Sneak', stand: 'Stand',
    draw: 'Draw', aim: 'Aim', dhyana: 'Dhyana', throw: 'Throw', drop: 'Drop', faster: 'Faster', slower: 'Slower', lean: 'Lean',
    weapon: 'Weapon', satchel: 'Satchel', whistle: 'Whistle', sprint: 'Sprint',
    talk: 'Talk', mount: 'Mount', dismount: 'Dismount', board: 'Take the reins', leave_chariot: 'Step down', pick_up: 'Pick up', vault: 'Vault', climb: 'Climb',
    interact: 'Interact',
    // weapons
    fists: 'Fists', sword: 'Copper sword', mace: 'Mace (gada)', spear: 'Spear (shakti)', bow: 'Bow', shield: 'Shield', shield_on: 'Shield on the arm', shield_off: 'Shield on the back',
    on_horse: 'on the horse', call_horse_first: 'Call your horse to change the long weapon', holstered: 'Weapon put away', drawn: 'in hand',
    no_weapons_water: 'No weapons in the water', wheel_title: 'Weapons', wheel_help: 'Let go on a weapon to take it',
    // satchel
    satchel_title: 'Satchel', quick: 'Quick use', use: 'Use', set_quick: 'Set quick slot', empty_bag: 'The satchel is empty', ate: 'Eaten', drank: 'Drunk',
    full_health: 'You are not hurt', prana: 'Prana', bala: 'Bala', dhyana_bar: 'Dhyana',
    // carrying
    carrying_stone: 'A stone in hand', carrying_pot: 'A clay pot in hand', stone: 'stone', pot: 'clay pot', noise: 'A noise there',
    // mount
    horse_coming: 'Your horse is coming', horse_far: 'Your horse cannot hear you here', chariot_coming: 'A stable hand brings your chariot', chariot_here: 'The chariot waits',
    gait_stop: 'Standing', gait_walk: 'Walk', gait_trot: 'Trot', gait_canter: 'Canter', gait_gallop: 'Gallop', horse_tired: 'Your horse is tired',
    // fights
    locked: 'Locked on', parry: 'Parried!', counter: 'Counter!', blocked: 'Blocked', guard_broken: 'Guard broken', out_of_breath: 'Out of breath',
    yields: 'yields the bout', you_yield: 'You yield the bout', spar_start: 'A practice bout: fists only, no killing', spar_won: 'You won the bout',
    hero_down: 'You fall, and get up again', dhyana_empty: 'Dhyana is spent', marked: 'marked', lock_protected: 'Not a foe',
    // the talk menu
    m_talk: 'Talk', m_greet: 'Namaskara (greet)', m_directions: 'Ask the way', m_news: 'Ask for news', m_alms: 'Give alms', m_intimidate: 'Intimidate',
    m_help: 'Offer help', m_spar: 'Ask for a practice bout', m_leave: 'Leave', m_blessing: 'Ask for a blessing',
    dharma: 'Dharma', standing: 'standing', nothing_to_give: 'You have nothing to give',
    // replies
    r_greet: ['Namaskara. May you be well.', 'Svasti! Good day to you.', 'Namaskara, young warrior.'],
    r_greet_cold: ['Hm.', 'Go your way.'],
    r_dir: 'The {place} is {dist} metres to the {dir}.', r_dir_there: 'What you seek is {dist} metres to the {dir}.', r_dir_none: 'Walk on the road; you will find it.',
    r_news: ['They say Drona tests the princes at the bird on the tree.', 'The river is high; the ferry men ask double.', 'The Kaurava princes and the sons of Pandu quarrel at every meal.', 'A horse trader from Sindhu came to the city gate.', 'The harvest is in; there will be a feast at the next full moon.'],
    r_news_none: 'I have heard nothing worth telling.',
    r_alms: ['May the gods keep you.', 'You are kind. Blessings on your house.', 'Dhanyavada, son.'],
    r_alms_again: 'You have given already today. Keep it for another.',
    r_intimidate: ['Peace! I want no trouble.', 'Why do you threaten me?', 'Go away, or I call the watch!'],
    r_help: ['There is nothing to carry today, but thank you.', 'Help? You may bring water from the well for the old ones.', 'Your offer is kind.'],
    r_spar_yes: 'A bout? Gladly. Fists only.', r_spar_no: 'I do not fight.', r_blessing: 'May you win the right and lose the wrong.',
    r_talk: ['The sun is hot today.', 'Have you eaten?', 'The teachers are hard on the boys of the school.'],
    // directions
    north: 'north', south: 'south', east: 'east', west: 'west', 'north-east': 'north-east', 'north-west': 'north-west', 'south-east': 'south-east', 'south-west': 'south-west',
    // Controls page
    controls: 'Controls', c_action: 'Action', c_keys: 'Keyboard and mouse', c_pad: 'Gamepad', c_touch: 'Touch',
    c_foot: 'On foot', c_melee: 'Melee weapon in hand', c_bow: 'Bow in hand', c_horse: 'On a horse', c_chariot: 'Driving a chariot', c_global: 'Anywhere', c_talk: 'With a person', c_water: 'In the water',
    c_note: 'The same button does different things in different places (doc 11 C12): F mounts on foot, kicks with a weapon drawn, gets off a horse. Touch buttons change with what you do; their size and opacity are in Settings.',
  },
  hi: {
    why_struck_a_person: 'आपने किसी को मारा', why_namaskara: 'बड़ों को नमस्कार', why_alms: 'भिक्षा दी', why_offered_help: 'सहायता की', why_intimidated: 'आपने किसी को धमकाया',
    attack: 'वार', heavy: 'दबाए रखें: भारी वार', block: 'रोकें', kick: 'लात', dodge: 'लुढ़कें', target: 'निशाना', jump: 'कूदें', crouch: 'दबे पाँव', stand: 'खड़े हों',
    draw: 'खींचें', aim: 'साधें', dhyana: 'ध्यान', throw: 'फेंकें', drop: 'गिराएँ', faster: 'तेज़', slower: 'धीमे', lean: 'झुकें',
    weapon: 'शस्त्र', satchel: 'झोला', whistle: 'सीटी', sprint: 'दौड़',
    talk: 'बात', mount: 'सवार हों', dismount: 'उतरें', board: 'रास थामें', leave_chariot: 'उतरें', pick_up: 'उठाएँ', vault: 'लाँघें', climb: 'चढ़ें',
    interact: 'मिलें',
    fists: 'मुक्के', sword: 'ताँबे की तलवार', mace: 'गदा', spear: 'शक्ति (भाला)', bow: 'धनुष', shield: 'ढाल', shield_on: 'ढाल बाँह पर', shield_off: 'ढाल पीठ पर',
    on_horse: 'घोड़े पर', call_horse_first: 'लंबा शस्त्र बदलने के लिए घोड़ा बुलाएँ', holstered: 'शस्त्र रख दिया', drawn: 'हाथ में',
    no_weapons_water: 'पानी में शस्त्र नहीं', wheel_title: 'शस्त्र', wheel_help: 'जिस शस्त्र पर छोड़ें, वही हाथ में',
    satchel_title: 'झोला', quick: 'तुरंत', use: 'काम में लें', set_quick: 'तुरंत-खाने में रखें', empty_bag: 'झोला खाली है', ate: 'खाया', drank: 'पिया',
    full_health: 'आपको चोट नहीं है', prana: 'प्राण', bala: 'बल', dhyana_bar: 'ध्यान',
    carrying_stone: 'हाथ में पत्थर', carrying_pot: 'हाथ में मिट्टी का घड़ा', stone: 'पत्थर', pot: 'मिट्टी का घड़ा', noise: 'वहाँ आवाज़ हुई',
    horse_coming: 'आपका घोड़ा आ रहा है', horse_far: 'यहाँ आपका घोड़ा नहीं सुन सकता', chariot_coming: 'साईस आपका रथ ला रहा है', chariot_here: 'रथ तैयार है',
    gait_stop: 'खड़ा', gait_walk: 'चाल', gait_trot: 'दुलकी', gait_canter: 'कदम', gait_gallop: 'सरपट', horse_tired: 'घोड़ा थक गया है',
    locked: 'निशाना बँधा', parry: 'वार काटा!', counter: 'पलटवार!', blocked: 'रोका', guard_broken: 'रक्षा टूटी', out_of_breath: 'साँस फूल गई',
    yields: 'हार मानता है', you_yield: 'आपने हार मानी', spar_start: 'अभ्यास का द्वंद्व: केवल मुक्के, कोई हत्या नहीं', spar_won: 'आप द्वंद्व जीते',
    hero_down: 'आप गिरे, और फिर उठे', dhyana_empty: 'ध्यान समाप्त', marked: 'चिह्नित', lock_protected: 'शत्रु नहीं',
    m_talk: 'बात करें', m_greet: 'नमस्कार', m_directions: 'रास्ता पूछें', m_news: 'समाचार पूछें', m_alms: 'दान दें', m_intimidate: 'धमकाएँ',
    m_help: 'सहायता का प्रस्ताव', m_spar: 'अभ्यास-द्वंद्व माँगें', m_leave: 'जाएँ', m_blessing: 'आशीर्वाद माँगें',
    dharma: 'धर्म', standing: 'मान', nothing_to_give: 'देने को कुछ नहीं है',
    r_greet: ['नमस्कार। आप कुशल रहें।', 'स्वस्ति! शुभ दिन।', 'नमस्कार, युवा योद्धा।'],
    r_greet_cold: ['हूँ।', 'अपनी राह जाओ।'],
    r_dir: '{place} यहाँ से {dist} मीटर {dir} में है।', r_dir_there: 'जो आप ढूँढ रहे हैं, वह यहाँ से {dist} मीटर {dir} में है।', r_dir_none: 'सड़क पर चलते रहो, मिल जाएगा।',
    r_news: ['कहते हैं द्रोण पेड़ पर बैठी चिड़िया से राजकुमारों की परीक्षा लेते हैं।', 'नदी चढ़ी है; मल्लाह दुगना माँगते हैं।', 'कौरव राजकुमार और पाण्डु-पुत्र हर भोजन पर झगड़ते हैं।', 'सिन्धु से एक घोड़ों का व्यापारी नगर-द्वार पर आया है।', 'फ़सल कट गई; अगली पूर्णिमा पर भोज होगा।'],
    r_news_none: 'बताने लायक कुछ नहीं सुना।',
    r_alms: ['देवता आपकी रक्षा करें।', 'आप दयालु हैं। आपके घर पर कृपा हो।', 'धन्यवाद, पुत्र।'],
    r_alms_again: 'आज आप दे चुके। किसी और के लिए रखिए।',
    r_intimidate: ['शान्ति! मुझे झगड़ा नहीं चाहिए।', 'मुझे क्यों धमकाते हो?', 'चले जाओ, नहीं तो पहरेदार बुलाता हूँ!'],
    r_help: ['आज ढोने को कुछ नहीं, पर धन्यवाद।', 'सहायता? बूढ़ों के लिए कुएँ से पानी ले आओ।', 'आपका प्रस्ताव भला है।'],
    r_spar_yes: 'द्वंद्व? ख़ुशी से। केवल मुक्के।', r_spar_no: 'मैं लड़ता नहीं।', r_blessing: 'धर्म की जय हो, अधर्म का नाश।',
    r_talk: ['आज धूप तेज़ है।', 'भोजन किया?', 'गुरु विद्यालय के लड़कों पर कठोर हैं।'],
    north: 'उत्तर', south: 'दक्षिण', east: 'पूर्व', west: 'पश्चिम', 'north-east': 'उत्तर-पूर्व', 'north-west': 'उत्तर-पश्चिम', 'south-east': 'दक्षिण-पूर्व', 'south-west': 'दक्षिण-पश्चिम',
    controls: 'नियंत्रण', c_action: 'काम', c_keys: 'कुंजीपटल और माउस', c_pad: 'गेमपैड', c_touch: 'स्पर्श',
    c_foot: 'पैदल', c_melee: 'हाथ में हथियार', c_bow: 'हाथ में धनुष', c_horse: 'घोड़े पर', c_chariot: 'रथ चलाते हुए', c_global: 'कहीं भी', c_talk: 'किसी व्यक्ति के साथ', c_water: 'पानी में',
    c_note: 'एक ही बटन अलग जगह अलग काम करता है (doc 11 C12): पैदल F सवार करता है, हथियार हाथ में हो तो लात, घोड़े पर उतारता है। स्पर्श-बटन आपके काम के साथ बदलते हैं; उनका आकार और पारदर्शिता सेटिंग्स में है।',
  },
};

// Hindi words of the satchel items and places (the mission HUD has its own table of quest items)
export const ITEM = {
  item_meal_odana: { en: 'Meal of odana', hi: 'ओदन का भोजन' }, item_apupa: { en: 'Apupa cake', hi: 'अपूप' }, item_saktu: { en: 'Barley groats', hi: 'सत्तू' },
  item_milk: { en: 'Cup of milk', hi: 'दूध का प्याला' }, item_curd: { en: 'Pot of curd', hi: 'दही' }, item_honey: { en: 'Honeycomb', hi: 'मधु का छत्ता' },
  item_fruit_jujube: { en: 'Jujube fruit', hi: 'बेर' }, item_water_skin: { en: 'Water bag', hi: 'पानी की मशक' }, item_herb_paste: { en: 'Herb paste', hi: 'जड़ी-बूटी का लेप' },
  item_bandage: { en: 'Cloth bandage', hi: 'कपड़े की पट्टी' }, item_calm_draught: { en: 'Calming draught', hi: 'शान्ति का काढ़ा' },
};
export const PLACE = { school_of_arms: { en: 'school of arms', hi: 'शस्त्र-विद्यालय' }, raja_nivesana: { en: 'royal palace', hi: 'राजमहल' }, sabha_hall: { en: 'assembly hall', hi: 'सभा-भवन' },
  arena: { en: 'arena', hi: 'रंगभूमि' }, hastina_steps: { en: 'bathing steps of the Ganga', hi: 'गंगा के घाट' }, hastina_ferry: { en: 'ferry', hi: 'नाव-घाट' },
  indra_pole_ground: { en: 'ground of the Indra pole', hi: 'इन्द्र-ध्वज का मैदान' }, great_banyan_kuru: { en: 'great banyan', hi: 'विशाल वटवृक्ष' }, arena_road: { en: 'arena road', hi: 'रंगभूमि का मार्ग' },
  hastina_shmashana: { en: 'cremation ground', hi: 'श्मशान' } };

// The Controls page and the doc 11 C12 bindings this preview has (action word, keyboard + mouse, gamepad, touch).
export const CONTROLS = [
  ['c_global', [
    ['weapon', 'R tap · Tab hold', 'D-pad left · hold', 'Weapon button · hold for the wheel'],
    ['satchel', '1-4 quick use · hold C: satchel', 'D-pad right · hold', 'Satchel button · hold for the satchel'],
    ['whistle', 'H · hold H: chariot', 'D-pad up · hold', 'Whistle button · hold'],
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
  '1-4 quick use · hold C: satchel': '1-4 तुरंत · C दबाए रखें: झोला', 'D-pad right · hold': 'D-pad दायाँ · दबाए रखें', 'Satchel button · hold for the satchel': 'झोला बटन · झोले के लिए दबाए रखें',
  'H · hold H: chariot': 'H · H दबाए रखें: रथ', 'D-pad up · hold': 'D-pad ऊपर · दबाए रखें', 'Whistle button · hold': 'सीटी बटन · दबाए रखें',
  'Shift': 'Shift (दो बार दबाकर रखें: तेज़ दौड़)', 'Stick to the edge': 'स्टिक किनारे तक', 'Jump': 'कूदें बटन', 'Ctrl or C (tap)': 'Ctrl या C (एक बार)', 'Sneak': 'दबे पाँव बटन',
  'F or E': 'F या E', 'Context button': 'संदर्भ बटन', 'Left mouse (fists)': 'बायाँ माउस (मुक्का)', 'Strike': 'वार बटन',
  'F / E · G drop · left mouse throw': 'F / E · G गिराएँ · बायाँ माउस फेंकें', 'Y · B drop · RT throw': 'Y · B गिराएँ · RT फेंकें', 'Context · Throw': 'संदर्भ · फेंकें',
  'Left mouse': 'बायाँ माउस', 'Hold left mouse': 'बायाँ माउस दबाए रखें', 'Hold Strike': 'वार बटन दबाए रखें', 'Right mouse': 'दायाँ माउस', 'Block': 'रोकें बटन',
  'Swipe the right side · Roll': 'दाईं ओर सरकाएँ · लुढ़कें बटन', 'Q / middle mouse': 'Q / बीच का माउस बटन', 'Target (auto lock)': 'निशाना (अपने-आप बँधता है)',
  'Kick': 'लात बटन', 'Hold right mouse': 'दायाँ माउस दबाए रखें', 'Hold LT': 'LT दबाए रखें', 'Hold Draw': 'खींचें बटन दबाए रखें',
  'Hold left mouse, let go to shoot': 'बायाँ माउस दबाए रखें, छोड़कर चलाएँ', 'Lift the Draw thumb': 'खींचें बटन से अँगूठा उठाएँ', 'E while aiming': 'साधते समय E',
  'R3 while aiming': 'साधते समय R3', 'Dhyana · tap targets to mark': 'ध्यान · लक्ष्यों को छूकर चिह्नित करें', 'W (tap: next gait)': 'W (हर बार: अगली चाल)', 'Faster': 'तेज़ बटन',
  'Slower': 'धीमे बटन', 'Left stick': 'बायाँ स्टिक', 'Stick': 'स्टिक', 'Right / left mouse': 'दायाँ / बायाँ माउस', 'Draw': 'खींचें बटन',
  'Shift (swims harder)': 'Shift (तेज़ तैरें)', 'Tap the row': 'पंक्ति छुएँ', 'Hold the row': 'पंक्ति दबाए रखें', 'Hold T': 'T दबाए रखें', 'Hold A': 'A दबाए रखें', 'Leave': 'जाएँ',
};
