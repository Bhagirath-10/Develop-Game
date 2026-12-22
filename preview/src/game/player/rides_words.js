// Words of other people's mounts (rides.js): the context button, the owners' shouts, the toasts, in English and
// Hindi.  They are merged into the hero's words (words.js W) and the people's names (text.js NAMES) when rides.js
// loads, so the shared word files stay as they are.  PREVIEW TRANSLATION: not yet checked by a translator.
import { W } from './words.js';
import { NAMES } from '../text.js';

const RW = {
  en: {
    take_horse: 'Take horse', take_cart: 'Take cart',
    ride_pack: 'Pack horse: slow', ride_war: 'War horse: fast', ride_cart: 'Ox cart: slow',
    ride_left: 'The owner will fetch it', ride_back: 'Your horse waits',
    why_stole_a_horse: 'you stole a horse', why_stole_a_cart: 'you stole a cart',
    s_horse: ['Thief! My horse!', 'Stop! Horse thief!', 'Bring back my horse!'],
    s_cart: ['My cart! Thief!', 'Stop him! My cart!'],
    s_way: ['Out of the way!', 'Mind the road!'],
    s_found: ['There you are. Come.', 'My horse! Thank the gods.'],
    s_found_cart: ['My oxen! Home we go.'],
  },
  hi: {
    take_horse: 'घोड़ा लें', take_cart: 'गाड़ी लें',
    ride_pack: 'बोझ वाला घोड़ा: धीमा', ride_war: 'युद्ध का घोड़ा: तेज़', ride_cart: 'बैलगाड़ी: धीमी',
    ride_left: 'स्वामी इसे ले जाएगा', ride_back: 'आपका घोड़ा राह देखता है',
    why_stole_a_horse: 'घोड़ा चुराया', why_stole_a_cart: 'गाड़ी चुराई',
    s_horse: ['चोर! मेरा घोड़ा!', 'रुको! घोड़ा-चोर!', 'मेरा घोड़ा लौटाओ!'],
    s_cart: ['मेरी गाड़ी! चोर!', 'रोको उसे! मेरी गाड़ी!'],
    s_way: ['रास्ते से हटो!', 'सड़क देखो!'],
    s_found: ['मिल गए। चलो।', 'मेरा घोड़ा! देवों की कृपा।'],
    s_found_cart: ['मेरे बैल! घर चलें।'],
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
