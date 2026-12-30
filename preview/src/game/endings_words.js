// Words of the ending variants (src/game/endings.js, doc 18 CE1), English and Hindi.  Short lines: a card is two short
// sentences.  Period notes: Parikshit, the boy king of both lines, died of the bite of the naga Takshaka (Adi Parva,
// Astika); the five sons of Pandu and Draupadi fell one by one on the walk north (Mahaprasthanika Parva); a crow at the
// wall waiting for rice is the old sign of the ancestors (the pinda offering); the hamsa is the bird of the wise.
export const ENDW = {
  en: {
    bond_pandava: 'Sons of Pandu', bond_kuru: 'Kuru court', bonds: 'Bonds',
    tier_close: 'close', tier_warm: 'warm', tier_cold: 'cold',
    because: {
      walk_school: 'Because at the last you walked to the old school.',
      walk_home: 'Because at the last you walked home to the wheel.',
      walk_road: 'Because at the last you walked out after them.',
      bond_pandava: 'Because the sons of Pandu called you friend.',
      bond_kuru: 'Because the Kuru court trusted you.',
      bond_none: 'Because no one at court would speak for you.',
    },
    who: { palace: 'The palace', pandava: 'The sons of Pandu', parikshit: 'Parikshit', cost: 'What it cost', morning: 'The last morning' },
    // the first card when the last walk is not the ending's own road
    open: {
      dharma_road: 'He walked after them a little way. Then he turned back, to teach at the old school.',
      kuru_road: 'He walked out of the gate. By dusk he was back, at the boy king\'s door.',
      soldier_school: 'The school had its masters. He went home to his mother\'s wheel.',
      soldier_road: 'He walked after them till the road ran out. Then he went home.',
      shadow_school: 'The boys would not train under him. He did not stay in the city.',
      shadow_home: 'He went home. Gauri knew his face, not his eyes. He did not stay.',
    },
    bond: {
      both: 'The boy king came to his door. When the five fell in the mountains, he lit five lamps.',
      pandava: 'When word came that the five had fallen in the mountains, he lit five lamps.',
      kuru: 'The boy king came to his door, to hear of his grandfathers.',
      none: 'No one from the palace came. Bhanu and Vasanti did, every winter.',
    },
    cost: {
      dharma: 'He never went home. His mother\'s wheel stood still.',
      kuru: 'Years later a snake came for the king. No spear at a door stops a snake.',
      soldier: 'He never held a spear again. Nor a title.',
      shadow: 'He was free of every king, and of every friend.',
    },
    bird: { swan: 'A white swan rose from the river.', crow: 'A crow sat on the wall, waiting for rice.', vulture: 'A vulture turned over the empty field.' },
    song: { loved: 'Ruru sang of the man who stopped to help.', feared: 'Ruru sang of a hard man. Children hid.', mocked: 'Ruru sang a funny song of him. He laughed too.', plain: 'Ruru sang of the war. He was one line in it.' },
  },
  hi: {
    bond_pandava: 'पाण्डुपुत्र', bond_kuru: 'कुरु-सभा', bonds: 'नाते',
    tier_close: 'गहरा', tier_warm: 'अच्छा', tier_cold: 'ठंडा',
    because: {
      walk_school: 'क्योंकि अंत में तुम पुराने विद्यालय की ओर चले।',
      walk_home: 'क्योंकि अंत में तुम घर, चाक की ओर चले।',
      walk_road: 'क्योंकि अंत में तुम उनके पीछे फाटक से बाहर चले।',
      bond_pandava: 'क्योंकि पाण्डुपुत्र तुम्हें मित्र कहते थे।',
      bond_kuru: 'क्योंकि कुरु-सभा तुम पर भरोसा करती थी।',
      bond_none: 'क्योंकि सभा में कोई तुम्हारे पक्ष में नहीं बोलता था।',
    },
    who: { palace: 'महल', pandava: 'पाण्डुपुत्र', parikshit: 'परीक्षित', cost: 'इसका मूल्य', morning: 'अंतिम सुबह' },
    open: {
      dharma_road: 'वह थोड़ी दूर उनके पीछे चला। फिर लौटा, पुराने विद्यालय में सिखाने।',
      kuru_road: 'वह फाटक से बाहर गया। साँझ तक लौट आया, बालक राजा के द्वार पर।',
      soldier_school: 'विद्यालय में आचार्य थे। वह माँ के चाक पर घर लौटा।',
      soldier_road: 'वह उनके पीछे चला, जहाँ तक मार्ग था। फिर घर लौटा।',
      shadow_school: 'बालक उससे सीखना नहीं चाहते थे। वह नगर में नहीं रुका।',
      shadow_home: 'वह घर गया। गौरी ने उसका चेहरा पहचाना, आँखें नहीं। वह नहीं रुका।',
    },
    bond: {
      both: 'बालक राजा उसके द्वार आया। जब पाँचों पर्वतों में गिरे, उसने पाँच दीप जलाए।',
      pandava: 'जब समाचार आया कि पाँचों पर्वतों में गिर गए, उसने पाँच दीप जलाए।',
      kuru: 'बालक राजा अपने पितामहों की कथा सुनने उसके द्वार आया।',
      none: 'महल से कोई नहीं आया। भानु और वसंती आए, हर जाड़े।',
    },
    cost: {
      dharma: 'वह कभी घर नहीं लौटा। माँ का चाक थम गया।',
      kuru: 'बरसों बाद एक नाग राजा के लिए आया। द्वार का भाला नाग को नहीं रोकता।',
      soldier: 'उसने फिर कभी भाला नहीं उठाया। न कोई उपाधि पाई।',
      shadow: 'वह हर राजा से मुक्त था, और हर मित्र से भी।',
    },
    bird: { swan: 'नदी से एक श्वेत हंस उड़ा।', crow: 'दीवार पर एक कौआ चावल की राह देखता बैठा।', vulture: 'खाली मैदान पर एक गिद्ध मँडराया।' },
    song: { loved: 'रुरु ने उस मनुष्य का गीत गाया जो सहायता को रुकता था।', feared: 'रुरु ने एक कठोर मनुष्य का गीत गाया। बच्चे छिप गए।', mocked: 'रुरु ने उस पर हँसी का गीत गाया। वह भी हँसा।', plain: 'रुरु ने युद्ध का गीत गाया। उसमें वह एक पंक्ति था।' },
  },
};
