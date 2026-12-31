// "How it came to this" (docs/design/28-endings.md 5.1, 7 E14): three or four of the player's own deeds that led to an ending, for the
// second card of the ending (story.js) and the page of endings (ending_notes.js).  The heaviest answers of the threads the ending asks
// for (threads.js reasonsFor), each in one line: deed_lines.js, a line of game/ui/how_it_went.json, or his own words.
//   endingDeeds(g, id, W)     [{ ch, mission, en, hi }] in the order of the story; W: how_it_went.json
//   deedsCard(deeds)          the card, or null when there is nothing to tell (a game that began at the end)
import { reasonsFor, HEROES } from '../game/threads.js';
import { ENDW } from '../game/endings_words.js';
import { DEED_LINES } from './deed_lines.js';

// whose ending it is, and what is looked for: a thread and the way it went
export const WANT = {
  dharma: ['p_sainik', [['mercy', 1], ['word', 1]]], kuru: ['p_sainik', [['banner', 1], ['word', 1]]], soldier: ['p_sainik', [['home', 1], ['mercy', 1]]],
  widows: ['p_sainik', [['home', 1], ['gold', -1], ['mercy', 1]]], ferry: ['p_sainik', [['gold', 1], ['word', -1], ['home', -1]]], shadow: ['p_sainik', [['mercy', -1], ['word', -1]]],
  dogroad: ['p_sainik', [['mercy', 1], ['word', 1], ['gold', -1]]], lamps: ['p_sainik', [['three', 1], ['nila', 1], ['kshema', 1]]],
  song: ['p_bhanu', [['word', 1], ['mercy', 1]]], golden: ['p_bhanu', [['word', -1], ['gold', 1], ['banner', 1]]], race: ['p_bhanu', [['ashu', 1], ['home', 1], ['mercy', 1]]],
  keys: ['p_vasanti', [['word', 1], ['mercy', 1]]], names: ['p_vasanti', [['mercy', 1], ['home', 1]]], seller: ['p_vasanti', [['gold', 1], ['word', -1]]],
};
const MOST = 4, FEW = 3;
const quote = (t) => String(t || '').replace(/[“”"<>]/g, '').trim();

export function endingDeeds(g, id, W = {}) {
  const cam = g && g.campaign, w = WANT[id], T = cam && cam.threads && cam.threads.T, st = cam && cam.st.threads; if (!w || !T || !st) return [];
  const [hero, want] = w, said = new Map(); for (const c of cam.st.choices || []) said.set(`${c.mission}/${c.conv}/${c.choice}`, c.text);
  const out = [], seen = new Set();
  const line = (r) => {
    const k = `${r.mission}/${r.conv}/${r.answer}`, m = cam.meta(r.mission), v = DEED_LINES[k], t = Array.isArray(v) ? { en: v[0], hi: v[1] } : v && W[r.mission] && W[r.mission][v]; if (!m) return null;
    const ch = m.chapter || 1; if (t && t.en && t.hi) return { ch, mission: r.mission, en: t.en, hi: t.hi };
    const s = said.get(k); if (!s || !s.en || quote(s.en).length > 110) return null;
    return { ch, mission: r.mission, en: `You said: “${quote(s.en)}”`, hi: `आपने कहा: “${quote(s.hi || s.en)}”` };
  };
  // one of each mission, no line twice (the two sides of one mission have the same)
  const take = (list, upTo, least) => { for (const r of list) { if (out.length >= upTo) return; if (r.points < least || seen.has(r.mission)) continue; const x = line(r); if (!x || seen.has(x.en)) continue; seen.add(r.mission); seen.add(x.en); out.push(x); } };
  const own = reasonsFor(T, st.a, hero, want); take(own, MOST, 2);
  // too few of his own: the lighter ones, then what the other two did in the same spirit
  if (out.length < FEW) take(own, FEW, 1); if (out.length < FEW) for (const h of HEROES) if (h !== hero) take(reasonsFor(T, st.a, h, want), FEW, 2);
  const order = new Map((cam.order || []).map((m, i) => [m.id, i])); return out.sort((a, b) => a.ch - b.ch || (order.get(a.mission) ?? 0) - (order.get(b.mission) ?? 0));
}
// (three on the card, a phone held wide has no room for more; the page of endings has them all)
export function deedsCard(deeds) {
  if (deeds.length < 2) return null; const L = deeds.slice(-FEW);
  return { who: { en: ENDW.en.who.how, hi: ENDW.hi.who.how }, list: L, en: L.map((d) => d.en).join(' '), hi: L.map((d) => d.hi).join(' '), variant: 'how' };
}
