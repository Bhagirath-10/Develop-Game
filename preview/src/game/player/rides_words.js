// Words of other people's mounts (rides.js): the context button, the owners' shouts, the toasts, in English and
// Hindi.  They are merged into the hero's words (words.js W) and the people's names (text.js NAMES) when rides.js
// loads, so the shared word files stay as they are.  PREVIEW TRANSLATION: not yet checked by a translator.
import { W } from './words.js';
import { NAMES } from '../text.js';

const RW = {
  en: {
    take_horse: 'Take the horse', take_cart: 'Take the cart',
    ride_pack: 'A pack horse: slow, but steady', ride_war: 'A war-trained horse: fast and strong', ride_cart: 'A bullock cart: slow, the oxen at a walk',
    ride_left: 'Its owner will come for it', ride_back: 'Your own horse waits where you left it',
    why_stole_a_horse: 'you took a horse that is not yours', why_stole_a_cart: 'you took a cart that is not yours',
    s_horse: ['Thief! That is my horse!', 'Stop! Horse thief!', 'Ho! Bring back my horse!'],
    s_cart: ['My cart! My oxen! Thief!', 'Stop him! He takes my cart!'],
    s_way: ['Out of the way!', 'Mind the road, friend.'],
    s_found: ['There you are. Come.', 'My horse! Gods be thanked.'],
    s_found_cart: ['My oxen! Come, home we go.'],
  },
  hi: {
    take_horse: 'घोड़ा ले लो', take_cart: 'गाड़ी ले लो',
    ride_pack: 'लद्दू घोड़ा: धीमा, पर स्थिर', ride_war: 'युद्ध का घोड़ा: तेज़ और बलवान', ride_cart: 'बैलगाड़ी: धीमी, बैल चाल से चलते हैं',
    ride_left: 'इसका स्वामी इसे लेने आएगा', ride_back: 'तुम्हारा अपना घोड़ा वहीं प्रतीक्षा करता है जहाँ छोड़ा था',
    why_stole_a_horse: 'तुमने पराया घोड़ा लिया', why_stole_a_cart: 'तुमने पराई गाड़ी ली',
    s_horse: ['चोर! वह मेरा घोड़ा है!', 'रुको! घोड़ा-चोर!', 'अरे! मेरा घोड़ा लौटाओ!'],
    s_cart: ['मेरी गाड़ी! मेरे बैल! चोर!', 'रोको उसे! वह मेरी गाड़ी ले जा रहा है!'],
    s_way: ['रास्ते से हटो!', 'मार्ग देखो, मित्र।'],
    s_found: ['मिल गए तुम। चलो।', 'मेरा घोड़ा! देवताओं का धन्यवाद।'],
    s_found_cart: ['मेरे बैल! चलो, घर चलें।'],
  },
};
for (const l of Object.keys(RW)) if (W[l]) Object.assign(W[l], RW[l]);

// the owners: a horse-keeper at a tie post, a rider of the Kuru host on the road, a carter
const RN = {
  npc_o_ashvapala: { en: 'Horse-keeper', hi: 'अश्वपाल' },
  npc_o_sadi: { en: 'Rider', hi: 'घुड़सवार' },
  npc_o_shakatika: { en: 'Carter', hi: 'गाड़ीवान' },
};
for (const k of Object.keys(RN)) if (!NAMES[k]) NAMES[k] = RN[k];
