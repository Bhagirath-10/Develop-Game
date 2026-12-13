// Words of the market (economy.js, ui/shop.js): the purse, the stalls and their keepers, buying, selling, haggling and
// theft, in English and Hindi.  They are added to the shared tables at load (the hero's words W, the item names ITEM,
// the people's names NAMES, the menus' words S), so the shared files need no new lines.  PREVIEW TRANSLATION: made for
// the review page, not yet checked by a translator.
import { W, ITEM } from './player/words.js';
import { NAMES } from './text.js';
import { S } from '../ui/strings.js';

export const EW = {
  en: {
    nishka: 'nishka', krishnala: 'krishnala', purse: 'Purse',
    trade: 'Trade', m_shop: 'Trade', steal: 'Hold: steal', stealing: 'Stealing…', looking_away: 'he looks away', watching: 'he is watching',
    buy: 'Buy', sell: 'Sell', haggle: 'Haggle', close: 'Close', shop_help: 'W S choose · Enter buy / sell · A D buy or sell · H haggle · Esc close',
    shop_help_touch: 'Tap a row, tap it again to buy or sell', shop_help_pad: 'D-pad choose · A buy / sell · LB RB buy or sell · X haggle · B close',
    you_have: 'you have', owned: 'You carry one', locked_ch: 'from chapter', nothing_to_sell: 'Nothing he would buy', worth_nothing: 'he wants none',
    deal: 'a deal', dearer: 'dearer today', fed: 'Your horse eats', horse_first: 'Your horse is not here',
    bought: 'Bought', sold: 'Sold', stole: 'Stolen', tied_to_horse: 'tied to your horse', no_trader: 'Nobody keeps this stall now',
    stall_food: 'Food stall', stall_healer: 'Healer', stall_smith: 'Smith', stall_horse: 'Horse trader', market: 'Market lane', shop_blip: 'Market',
    e_prana: 'prana', e_bala: 'bala', e_dhyana: 'dhyana', e_horse: 'horse', e_damage: 'damage', e_block: 'blocks more', e_arrows: '20 arrows',
    why_theft: 'you stole from a stall',
    // the keepers' lines
    l_hello_food: ['Come, look! Odana hot from the pot.', 'Cakes, groats, curd: what will you have?'],
    l_hello_healer: ['Hurt? I have pastes and draughts.', 'Sit, warrior. What ails you?'],
    l_hello_smith: ['Good copper, good bronze, good edges.', 'A blade for a warrior? Look here.'],
    l_hello_horse: ['Fodder and barley for your horse.', 'A fed horse runs far.'],
    l_bought: ['A fair trade.', 'May it serve you well.', 'Done.'], l_sold: ['I will take it.', 'Here, weigh the gold yourself.'],
    l_poor: 'Your purse is too light for that.', l_full: 'Your satchel cannot hold more of that.', l_have: 'You carry one already.',
    l_last_blade: 'Keep one blade, warrior. I will not leave you bare.', l_locked: 'I have none of that yet.',
    l_haggle_win: ['Hm… for you, a little less.', 'You bargain like a merchant. Very well.'], l_haggle_fail: ['You insult me! The price goes up.', 'No. And now it costs more.'],
    l_haggle_done: 'I gave you my last word today.', l_thief: ['Thief! Stop, thief!', 'Hey! Put that back! Thief!'], l_who_took: 'Hey! Who took my goods?',
    l_banned: 'Away with you, thief! I sell nothing to you today.', l_wanted: 'The king\'s men are after you. Go away!', l_closed: 'The stall is shut. Come back at sunrise.',
    l_bye: 'Come again.',
  },
  hi: {
    nishka: 'निष्क', krishnala: 'कृष्णल', purse: 'थैली',
    trade: 'व्यापार', m_shop: 'व्यापार', steal: 'दबाए रखें: चोरी', stealing: 'चुरा रहे हैं…', looking_away: 'वह दूसरी ओर देख रहा है', watching: 'वह देख रहा है',
    buy: 'ख़रीदें', sell: 'बेचें', haggle: 'मोलभाव', close: 'बंद करें', shop_help: 'W S चुनें · Enter ख़रीदें / बेचें · A D ख़रीद या बिक्री · H मोलभाव · Esc बंद',
    shop_help_touch: 'पंक्ति छुएँ, फिर से छुएँ तो ख़रीदें या बेचें', shop_help_pad: 'डी-पैड चुनें · A ख़रीदें / बेचें · LB RB ख़रीद या बिक्री · X मोलभाव · B बंद',
    you_have: 'आपके पास', owned: 'यह आपके पास है', locked_ch: 'अध्याय से', nothing_to_sell: 'वह कुछ नहीं ख़रीदेगा', worth_nothing: 'उसे नहीं चाहिए',
    deal: 'सौदा', dearer: 'आज महँगा', fed: 'आपका घोड़ा खा रहा है', horse_first: 'आपका घोड़ा यहाँ नहीं है',
    bought: 'ख़रीदा', sold: 'बेचा', stole: 'चुराया', tied_to_horse: 'घोड़े पर बँधा', no_trader: 'अभी इस दुकान पर कोई नहीं',
    stall_food: 'भोजन की दुकान', stall_healer: 'वैद्य', stall_smith: 'कर्मार (धातुकार)', stall_horse: 'अश्व-व्यापारी', market: 'बाज़ार की गली', shop_blip: 'बाज़ार',
    e_prana: 'प्राण', e_bala: 'बल', e_dhyana: 'ध्यान', e_horse: 'घोड़ा', e_damage: 'वार', e_block: 'अधिक रोकती है', e_arrows: '20 बाण',
    why_theft: 'आपने दुकान से चोरी की',
    l_hello_food: ['आइए, देखिए! हाँडी से गरम ओदन।', 'अपूप, सत्तू, दही: क्या लेंगे?'],
    l_hello_healer: ['चोट लगी है? मेरे पास लेप और काढ़े हैं।', 'बैठिए, वीर। क्या कष्ट है?'],
    l_hello_smith: ['अच्छा ताँबा, अच्छी धार।', 'योद्धा के लिए शस्त्र? इधर देखिए।'],
    l_hello_horse: ['आपके घोड़े के लिए चारा और जौ।', 'भरपेट घोड़ा दूर तक दौड़ता है।'],
    l_bought: ['उचित सौदा।', 'आपके काम आए।', 'हो गया।'], l_sold: ['मैं ले लूँगा।', 'लीजिए, सोना स्वयं तौल लीजिए।'],
    l_poor: 'आपकी थैली इसके लिए हल्की है।', l_full: 'आपके झोले में इसकी और जगह नहीं।', l_have: 'यह तो आपके पास है।',
    l_last_blade: 'एक धार अपने पास रखिए, वीर। मैं आपको निहत्था नहीं छोड़ूँगा।', l_locked: 'वह अभी मेरे पास नहीं है।',
    l_haggle_win: ['हम्म… आपके लिए थोड़ा कम।', 'आप व्यापारी जैसा मोल करते हैं। ठीक है।'], l_haggle_fail: ['आप मेरा अपमान करते हैं! दाम बढ़ गया।', 'नहीं। और अब यह महँगा है।'],
    l_haggle_done: 'आज मैंने अपनी अन्तिम बात कह दी।', l_thief: ['चोर! रुको, चोर!', 'अरे! वापस रखो! चोर!'], l_who_took: 'अरे! मेरा माल किसने लिया?',
    l_banned: 'चल हट, चोर! आज तुझे कुछ नहीं बेचूँगा।', l_wanted: 'राजा के सिपाही आपके पीछे हैं। जाइए!', l_closed: 'दुकान बंद है। सूर्योदय पर आइए।',
    l_bye: 'फिर आइए।',
  },
};

// the names of the things the stalls sell (the satchel's own are in words.js ITEM)
const ITEM_NEW = {
  item_sword_copper: { en: 'Copper sword', hi: 'ताँबे की तलवार' }, item_sword_iron: { en: 'Iron sword', hi: 'लोहे की तलवार' },
  item_spear: { en: 'Spear (shakti)', hi: 'भाला (शक्ति)' }, item_mace: { en: 'Mace (gada)', hi: 'गदा' },
  item_shield_hide: { en: 'Hide shield', hi: 'चमड़े की ढाल' }, item_shield_studded: { en: 'Studded shield', hi: 'जड़ाऊ ढाल' },
  item_arrow_reed: { en: 'Reed arrows (20)', hi: 'सरकंडे के बाण (20)' },
  item_fodder_green: { en: 'Green fodder', hi: 'हरा चारा' }, item_barley_measure: { en: 'Barley measure', hi: 'जौ का माप' }, item_barley_ball: { en: 'Barley ball with ghee', hi: 'घी के जौ के लड्डू' },
};
// the keepers (roster ambient types of doc 03, shown by built characters as stand-ins)
const NAMES_NEW = {
  npc_a_cook: { en: 'Food seller', hi: 'भोजन-विक्रेता' }, npc_a_physician: { en: 'Healer (bhishaj)', hi: 'वैद्य (भिषज्)' },
  npc_s_karmara: { en: 'Smith (karmara)', hi: 'कर्मार' }, npc_a_horse_trader: { en: 'Horse trader', hi: 'अश्व-व्यापारी' },
};

let done = false;
export function installWords() {
  if (done) return; done = true;
  for (const l of ['en', 'hi']) {
    // the hero's words: only the keys the shared table does not have yet (the swords' names change with the blade carried)
    for (const [k, v] of Object.entries(EW[l])) if (W[l] && !(k in W[l])) W[l][k] = v;
    if (S[l]) for (const k of ['shop_blip', 'nishka', 'krishnala']) S[l][k] = S[l][k] || EW[l][k];
  }
  for (const [k, v] of Object.entries(ITEM_NEW)) if (!ITEM[k]) ITEM[k] = v;
  for (const [k, v] of Object.entries(NAMES_NEW)) if (!NAMES[k]) NAMES[k] = v;
}

// 1.5 -> "1 nishka 50 krishnala", 0.02 -> "2 krishnala" (gold by weight: 100 krishnala to the nishka, doc 10 B2)
export function fmtMoney(n, lang = 'en') {
  const L = EW[lang] || EW.en; const k = Math.round(Math.abs(n) * 100); const ni = Math.floor(k / 100), kr = k % 100;
  const parts = []; if (ni) parts.push(`${ni} ${L.nishka}`); if (kr || !ni) parts.push(`${kr} ${L.krishnala}`);
  return parts.join(' ');
}
export const ew = (lang, k) => { const L = EW[lang] || EW.en; return L[k] ?? EW.en[k] ?? k; };
