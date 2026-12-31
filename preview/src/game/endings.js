// The four endings, decided by the whole game and the last choice (doc 18 CE1; GTA VI systems + finale, RDR2 honour
// variants).  The ending itself is the last mission's rule (ch18_the_caravan_from_dwaraka outcomes, kept in ui_data
// endings): the last words (flag ending.walk: school, home, road), the Dharma band and two bonds (standing with the sons
// of Pandu and with the Kuru court), over the side of ch10 and the night of ch17.  Inside each ending the cards vary
// (RDR2-style): the first card follows the last walk, a card says who came to his door (the bonds), a card says what
// the ending cost (each costs something, none saves everyone), and the last morning shows a bird by the Dharma band
// (a swan, a crow, a vulture) and what the singer sang by the town's mood (echoes.js repute).
//   bonds(g)            { pandava: { v, need, tier }, kuru: {...} }  (tier: close at the rule's number, warm at half)
//   variant(g, id)      { id, walk, bond, bird, song, key }
//   variantCards(g, id, cards)  the ending's cards with the variants put in (story.js endingCards)
// The ten later endings (docs/design/28-endings.md part 4) have fewer cards: their own, the old friend beside him as that friend's ending
// left him (`beside`), what it cost, and the last words of game/world/endings.json; the last words stand over the ending's own picture.
//   becauseExtra(g, id) "Because you…" lines for the last walk and the bonds (echoes.js because)
import { bandOf } from './campaign.js';
import { ENDW } from './endings_words.js';

const DEFAULT_NEED = { pandava: 50, kuru: 60 };
// the bond numbers of the rule (the standing_at_least of the outcomes), so the cards and the rule never disagree
export function bondNeed(g) {
  const need = { ...DEFAULT_NEED }; const seen = {};
  const walk = (c) => { if (!c || typeof c !== 'object') return; if (c.type === 'standing_at_least' && c.org in need && !seen[c.org]) { need[c.org] = c.value; seen[c.org] = true; } (c.of || []).forEach(walk); };
  for (const e of (g.campaign && g.campaign.data.endings) || []) walk(e.when);
  return need;
}
export function bonds(g) {
  const need = bondNeed(g); const st = (g.progress && g.progress.standing) || {}; const out = {};
  for (const k of ['pandava', 'kuru']) { const v = st[k] || 0; out[k] = { v, need: need[k], tier: v >= need[k] ? 'close' : v >= need[k] / 2 ? 'warm' : 'cold' }; }
  return out;
}
const lang = (g) => (g.hud && g.hud.lang === 'hi' ? 'hi' : 'en');
const W = (g) => ENDW[lang(g)];
const both = (k, f) => ({ en: f(ENDW.en)[k], hi: f(ENDW.hi)[k] });
// the road each ending takes on its own (its first card as written); another last walk changes that card
const OWN_WALK = { dharma: 'school', kuru: 'school', soldier: 'home', shadow: 'road' };

export function variant(g, id) {
  const walk = g.flags.get('ending.walk') || null;
  const b = bonds(g); const p = b.pandava.tier === 'close', k = b.kuru.tier === 'close';
  const bond = p && k ? 'both' : p ? 'pandava' : k ? 'kuru' : 'none';
  const band = bandOf(g.progress.dharma || 0).id;
  const bird = band === 'righteous' || band === 'upright' ? 'swan' : band === 'ordinary' ? 'crow' : 'vulture';
  const tone = g.echoes ? g.echoes.repute().tone : 'plain';
  const song = id === 'shadow' ? null : tone;
  const open = walk && walk !== OWN_WALK[id] && ENDW.en.open[`${id}_${walk}`] ? `${id}_${walk}` : null;
  return { id, walk, open, bond, bird, song, key: [id, walk || '-', bond, bird, song || '-'].join('/') };
}

// cards: the ending's own cards (strings.js ENDINGS, Kshema's card already picked); the bond card takes the place of the
// sons of Pandu's card (or comes after the third), then what it cost, then the last morning
const MORNINGS = new Set(['dharma', 'kuru', 'soldier', 'shadow']);          // the first four, whose last card is "The last morning"
const doorsOf = (g) => (g.campaign && g.campaign.data && g.campaign.data.doors) || { heroes: {}, doors: [] };
export const lastWords = (g, id) => (doorsOf(g).doors.find((d) => d.id === id) || {}).words || null;
const costCard = (id) => ({ who: both('cost', (x) => x.who), ...both(id, (x) => x.cost), variant: 'cost:' + id });
// Bhanu and Vasanti in an ending of the Sainik, once their own ends are told
function besideCard(g, id) {
  const H = doorsOf(g).heroes; if (id === 'lamps' || id === 'shadow' || !H.p_bhanu || (doorsOf(g).doors.find((d) => d.id === id) || {}).hero !== 'p_sainik') return null;
  const ends = [['bhanu', g.flags.get(H.p_bhanu.flag)], ['vasanti', g.flags.get(H.p_vasanti.flag)]].filter(([, e]) => ENDW.en.beside[e]); if (!ends.length) return null;
  const say = (L) => ends.map(([, e]) => ENDW[L].beside[e]).join(' '); return { who: both(ends.length > 1 ? 'friends' : ends[0][0], (x) => x.who), en: say('en'), hi: say('hi'), variant: 'beside:' + ends.map(([, e]) => e).join('+') };
}
export function variantCards(g, id, cards) {
  if (!g || !g.flags) return cards;
  const beside = besideCard(g, id);
  if (!MORNINGS.has(id)) { const w = lastWords(g, id); return [...cards, ...(beside ? [beside] : []), costCard(id), ...(w ? [{ who: both('last', (x) => x.who), en: w.en, hi: w.hi, variant: 'last:' + id }] : [])]; }
  const v = variant(g, id); const out = cards.slice();
  if (v.open) out[0] = { ...out[0], en: ENDW.en.open[v.open], hi: ENDW.hi.open[v.open], variant: 'open:' + v.open };
  const whoKey = v.bond === 'pandava' ? 'pandava' : v.bond === 'kuru' ? 'parikshit' : 'palace';
  const bondCard = { who: both(whoKey, (x) => x.who), ...both(v.bond, (x) => x.bond), variant: 'bond:' + v.bond };
  const at = out.findIndex((c) => c.who && c.who.en === 'The sons of Pandu');
  if (at >= 0) out[at] = bondCard; else out.splice(Math.min(3, out.length), 0, bondCard);
  if (beside) out.push(beside); out.push(costCard(id));
  const morning = (L) => [ENDW[L].bird[v.bird], v.song ? ENDW[L].song[v.song] : ''].filter(Boolean).join(' ');
  out.push({ who: both('morning', (x) => x.who), en: morning('en'), hi: morning('hi'), variant: `morning:${v.bird}/${v.song || '-'}` });
  return out;
}

// "Because you…": the last walk and the bonds that mattered for this ending
export function becauseExtra(g, id) {
  if (!MORNINGS.has(id)) return [];
  const w = W(g).because; const v = variant(g, id); const b = bonds(g); const out = [];
  if (v.walk && w['walk_' + v.walk]) out.push(w['walk_' + v.walk]);
  if (b.pandava.tier === 'close') out.push(w.bond_pandava);
  if (b.kuru.tier === 'close') out.push(w.bond_kuru);
  if (v.bond === 'none' && (id === 'shadow' || id === 'soldier')) out.push(w.bond_none);
  return out;
}
// "Your path": the two bonds in a row ("Sons of Pandu: warm · Kuru court: cold")
export function bondRow(g) {
  const w = W(g); const b = bonds(g);
  return { label: w.bonds, text: `${w.bond_pandava}: ${w['tier_' + b.pandava.tier]} · ${w.bond_kuru}: ${w['tier_' + b.kuru.tier]}` };
}
