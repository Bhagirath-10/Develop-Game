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
    trade: 'Trade', m_shop: 'Trade', steal: 'Hold: steal', stealing: 'Stealing…', looking_away: 'looking away', watching: 'Seen',
    buy: 'Buy', sell: 'Sell', haggle: 'Haggle', close: 'Close', shop_help: 'W S: choose · Enter: buy/sell · H: haggle · Esc: close',
    shop_help_touch: 'Tap a row, then tap again', shop_help_pad: 'D-pad: choose · A: buy/sell · X: haggle · B: close',
    you_have: 'you have', owned: 'You have one', locked_ch: 'from chapter {n}', nothing_to_sell: 'Nothing to sell', worth_nothing: 'not wanted',
    deal: 'deal', dearer: 'dearer today', fed: 'Your horse eats', horse_first: 'Your horse is not here',
    bought: 'Bought', sold: 'Sold', stole: 'Stolen', tied_to_horse: 'on your horse', no_trader: 'No one at the stall',
    stall_food: 'Food stall', stall_healer: 'Healer', stall_smith: 'Smith', stall_horse: 'Horse trader', market: 'Market', shop_blip: 'Market',
    e_prana: 'health', e_bala: 'stamina', e_dhyana: 'focus', e_horse: 'horse', e_damage: 'damage', e_block: 'blocks more', e_arrows: '20 arrows',
    why_theft: 'you stole',
    // the keepers' lines
    l_hello_food: ['Come, look! Hot rice.', 'Cakes, curd, flour. What will you have?'],
    l_hello_healer: ['Hurt? I have pastes.', 'Sit, warrior. What hurts?'],
    l_hello_smith: ['Good copper, sharp edges.', 'A blade? Look here.'],
    l_hello_horse: ['Fodder for your horse.', 'A fed horse runs far.'],
    l_bought: ['A fair trade.', 'Use it well.', 'Done.'], l_sold: ['I will take it.', 'Here. Weigh the gold.'],
    l_poor: 'Not enough gold.', l_full: 'Your bag is full.', l_have: 'You have one already.',
    l_last_blade: 'Keep one blade, warrior.', l_locked: 'I have none yet.',
    l_haggle_win: ['Hm… a little less, for you.', 'You bargain well. Fine.'], l_haggle_fail: ['An insult! The price goes up.', 'No. Now it costs more.'],
    l_haggle_done: 'My last word today.', l_thief: ['Thief! Stop, thief!', 'Put that back! Thief!'], l_who_took: 'Hey! Who took my goods?',
    l_banned: 'Away, thief! No sale today.', l_wanted: 'The guards want you. Go!', l_closed: 'Closed. Come at sunrise.',
    l_bye: 'Come again.',
  },
  hi: {
    nishka: 'निष्क', krishnala: 'कृष्णल', purse: 'थैली',
    trade: 'व्यापार', m_shop: 'व्यापार', steal: 'दबाएँ: चोरी', stealing: 'चुरा रहे हैं…', looking_away: 'उधर देख रहा है', watching: 'दिख रहे हैं',
    buy: 'ख़रीदें', sell: 'बेचें', haggle: 'मोलभाव', close: 'बंद', shop_help: 'W S: चुनें · Enter: ख़रीदें/बेचें · H: मोलभाव · Esc: बंद',
    shop_help_touch: 'पंक्ति छुएँ, फिर दोबारा छुएँ', shop_help_pad: 'डी-पैड: चुनें · A: ख़रीदें/बेचें · X: मोलभाव · B: बंद',
    you_have: 'आपके पास', owned: 'आपके पास है', locked_ch: 'अध्याय {n} से', nothing_to_sell: 'बेचने को कुछ नहीं', worth_nothing: 'नहीं चाहिए',
    deal: 'सौदा', dearer: 'आज महँगा', fed: 'घोड़ा खा रहा है', horse_first: 'घोड़ा यहाँ नहीं',
    bought: 'ख़रीदा', sold: 'बेचा', stole: 'चुराया', tied_to_horse: 'घोड़े पर', no_trader: 'दुकान पर कोई नहीं',
    stall_food: 'भोजन की दुकान', stall_healer: 'वैद्य', stall_smith: 'लोहार', stall_horse: 'घोड़ों का व्यापारी', market: 'बाज़ार', shop_blip: 'बाज़ार',
    e_prana: 'प्राण', e_bala: 'बल', e_dhyana: 'ध्यान', e_horse: 'घोड़ा', e_damage: 'वार', e_block: 'अधिक रोके', e_arrows: '20 बाण',
    why_theft: 'चोरी की',
    l_hello_food: ['आइए! गरम भात।', 'अपूप, दही, सत्तू। क्या लेंगे?'],
    l_hello_healer: ['चोट लगी? लेप है।', 'बैठिए, वीर। कहाँ दर्द है?'],
    l_hello_smith: ['अच्छा ताँबा, तेज़ धार।', 'शस्त्र? इधर देखिए।'],
    l_hello_horse: ['घोड़े के लिए चारा।', 'भरपेट घोड़ा दूर दौड़ता है।'],
    l_bought: ['उचित सौदा।', 'काम आए।', 'हो गया।'], l_sold: ['ले लूँगा।', 'लीजिए। सोना तौलिए।'],
    l_poor: 'सोना कम है।', l_full: 'झोला भरा है।', l_have: 'यह आपके पास है।',
    l_last_blade: 'एक धार रखिए, वीर।', l_locked: 'अभी नहीं है।',
    l_haggle_win: ['हम्म… आपके लिए थोड़ा कम।', 'अच्छा मोल किया। ठीक है।'], l_haggle_fail: ['अपमान! दाम बढ़ गया।', 'नहीं। अब और महँगा।'],
    l_haggle_done: 'आज यही अंतिम दाम।', l_thief: ['चोर! रुको, चोर!', 'वापस रखो! चोर!'], l_who_took: 'अरे! मेरा माल किसने लिया?',
    l_banned: 'हट, चोर! आज कुछ नहीं बिकेगा।', l_wanted: 'प्रहरी आपको खोज रहे हैं। जाइए!', l_closed: 'बंद है। सूर्योदय पर आइए।',
    l_bye: 'फिर आइए।',
  },
};

// the names of the things the stalls sell (the satchel's own are in words.js ITEM)
const ITEM_NEW = {
  item_sword_copper: { en: 'Copper sword', hi: 'ताँबे की तलवार' }, item_sword_iron: { en: 'Iron sword', hi: 'लोहे की तलवार' },
  item_spear: { en: 'Spear', hi: 'भाला' }, item_mace: { en: 'Mace', hi: 'गदा' },
  item_shield_hide: { en: 'Hide shield', hi: 'चमड़े की ढाल' }, item_shield_studded: { en: 'Studded shield', hi: 'जड़ाऊ ढाल' },
  item_arrow_reed: { en: 'Reed arrows (20)', hi: 'सरकंडे के बाण (20)' },
  item_fodder_green: { en: 'Green fodder', hi: 'हरा चारा' }, item_barley_measure: { en: 'Barley', hi: 'जौ' }, item_barley_ball: { en: 'Barley ball', hi: 'जौ के लड्डू' },
};
// the keepers (roster ambient types of doc 03, shown by built characters as stand-ins)
const NAMES_NEW = {
  npc_a_cook: { en: 'Food seller', hi: 'भोजन-विक्रेता' }, npc_a_physician: { en: 'Healer', hi: 'वैद्य' },
  npc_s_karmara: { en: 'Smith', hi: 'लोहार' }, npc_a_horse_trader: { en: 'Horse trader', hi: 'अश्व-व्यापारी' },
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
