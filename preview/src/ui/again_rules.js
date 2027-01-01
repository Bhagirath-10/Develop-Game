// "The road turned in chapter 8" (docs/design/28-endings.md 5.2, 5.3): from which chapter an ending can still be reached with what this
// player did before it.  Pure: the page of endings and again.js ask it, preview/test_again.mjs plays it without a browser.
//   stateOf(D, save)                what a save knows: { answers, deeds, flags, passed, dharma, pandava, kuru, chapter, complete }
//   canStill(D, id, state)          can he still come to this ending from there, whatever he does from now on?
//   turnedAt(D, id, saveOf)         the latest chapter whose save still leads there (saveOf(n) -> the save of chapter n, or null); 1: from the start
//   feeds(D, id, mission)           does this mission weigh for that ending?  (what does not may be passed over "as last time")
// D: ui_data.json.  For each choice still to come the answer that serves the door best is taken; Fame can be earned, or left alone.
// While a door's last mission is not built (`on` false) the first four endings follow the old rule of the last mission
// (ch18_the_caravan_from_dwaraka): the night of chapter 17, the Dharma, the side, the last walk.
import { valuesOf, reckon, HEROES, FRIENDS } from '../game/threads.js';
import { openDoors } from '../game/doors.js';

const NIGHT = 'ch17_deed_night_raid', LAST = 'ch18_the_caravan_from_dwaraka', SIDE = 'ch10_the_road_to_exile';
const FIRST4 = ['dharma', 'kuru', 'soldier', 'shadow'];
const obj = (v) => (v && typeof v === 'object' ? v : {});
export const doorOf = (D, id) => ((D.doors && D.doors.doors) || []).find((d) => d.id === id) || null;

export function stateOf(D, save) {
  const b = obj(save && save.body), w = obj(b.world), flags = obj(w.flags), c = obj(b.campaign), t = obj(c.threads), S = obj(obj(b.heroes).p_sainik);
  const passed = new Set((obj(b.missions).passed || []).map((m) => m.id));
  const answers = t.v === 1 ? obj(t.a) : reckon(D.threads || {}, (id) => passed.has(id), (k) => flags[k], c.choices || []);
  return { answers, deeds: obj(t.d), flags, passed, dharma: Number(S.dharma) || 0, pandava: Number(obj(S.standing).pandava) || 0, kuru: Number(obj(S.standing).kuru) || 0, chapter: w.chapter || 1, complete: !!flags['game.complete'], active: obj(b.missions).active ? b.missions.active.id : null };
}
export const START = { answers: {}, deeds: {}, flags: {}, passed: new Set(), dharma: 0, pandava: 0, kuru: 0, chapter: 1, complete: false };

const linesOf = (d) => { const out = []; const go = (x) => (Array.isArray(x) ? out.push(x) : (x.all || x.any).forEach(go)); (d.all || []).forEach(go); (d.any || []).forEach(go); return out; };
const sideOf = (m) => { for (const r of (m.availability && m.availability.requires) || []) if (r.type === 'flag' && r.flag === 'dharma.side') return r.equals; return null; };
// what he should look for, one list of weights for each way in ("any"), and a few stronger or weaker mixes of it
function wishes(d) {
  const ways = d.any && d.any.length ? d.any : [null], out = [];
  for (const way of ways) for (const mix of [[1, 1], [2, 1], [1, 2], [3, 1]]) {
    const w = {}; let i = 0;
    const look = (x, k) => { if (!Array.isArray(x)) { (x.all || x.any).forEach((y) => look(y, k)); return; } const f = k * mix[i++ % 2]; for (const t of x[0].split('+')) w[t] = (w[t] || 0) + f * (x[1][0] === '>' ? 1 : -1); };
    (d.all || []).forEach((x) => look(x, 1)); if (way) look(way, 0.7);
    if (!d.dark) { w.mercy = (w.mercy || 0) + 0.3; w.word = (w.word || 0) + 0.3; w.gold = (w.gold || 0) - 0.3; }          // (round the dark doors, which shut the others)
    out.push(w);
  }
  return out;
}

export function canStill(D, id, st) {
  const d = doorOf(D, id); if (!d) return false;
  if (d.on !== true && FIRST4.includes(id)) return oldRule(id, st);
  const over = st.flags[D.doors.heroes[d.hero].flag]; if (over) return false;          // this hero's end is played
  const T = D.threads || {}, said = st.flags['dharma.side'] || (st.passed.has(SIDE) ? 'pandava' : null);
  const exists = (x) => x.on === true || x.id === id;
  for (const side of said ? [said] : ['pandava', 'kaurava']) {
    const left = (D.missions || []).filter((m) => T[m.id] && !st.passed.has(m.id) && ['story', 'deed', 'prep'].includes(m.kind) && [null, side].includes(sideOf(m)));
    for (const w of wishes(d)) {
      const a = { ...st.answers };
      for (const m of left) for (const [c, e] of Object.entries(T[m.id])) {
        if (side === 'pandava' ? /^c_k_/.test(c) : /^c_p_/.test(c)) continue;
        let best = null, top = -1e9;
        for (const [x, p] of Object.entries(e.a)) { let s = 0; for (const [k, v] of Object.entries(p)) if (e.h === d.hero || FRIENDS.includes(k)) s += v * (w[k] || 0); else if (d.no_dark) s += v * ({ mercy: 1, word: 1, gold: -1 }[k] || 0); if (s > top) { top = s; best = x; } }
        a[m.id] = { ...(a[m.id] || {}), [c]: best };
      }
      const V = valuesOf(T, D.doors, a, st.deeds, 5);          // (Fame 5: earned on the way, and not too much for the one that wants none)
      if (openDoors(D.doors, V, {}, exists)[d.hero].offered.includes(id)) return true;
    }
  }
  return false;
}
// the rule of the four first endings, with what is still to come left open: some 9 Dharma a chapter can be won or lost
function oldRule(id, st) {
  if (st.passed.has(LAST) || st.complete) return false;
  const night = st.passed.has(NIGHT) || st.flags['ch17.night_choice'] != null ? st.flags['ch17.night_choice'] || 'stood_by' : null;
  const side = st.flags['dharma.side'] || null, more = Math.max(0, 18 - st.chapter) * 9 + (st.active === LAST ? 0 : 6), up = Math.min(100, st.dharma + more), down = Math.max(-100, st.dharma - more);
  const bonds = st.pandava >= 50 && st.kuru >= 60;
  if (id === 'shadow') return !night || night === 'blood' || down <= -21 || (down <= 20 && st.pandava < 50);
  if (night === 'blood' || up < -20) return false;
  if (id === 'soldier') return true;                                            // he walks home
  if (id === 'dharma') return up >= 21 && (!night || night === 'mercy' || bonds);
  return !side || side === 'kaurava' || st.kuru >= 60;                          // kuru
}

export function turnedAt(D, id, saveOf, from = 18) {
  for (let n = from; n > 1; n--) { const s = saveOf(n); if (s && s.body && canStill(D, id, stateOf(D, s))) return n; }
  return 1;
}

export function feeds(D, id, mission) {
  const d = doorOf(D, id), T = (D.threads || {})[mission]; if (!d) return true;
  if ([NIGHT, LAST, SIDE].includes(mission) || HEROES.some((h) => D.doors.heroes[h] && D.doors.heroes[h].after === mission)) return true;
  if ((D.doors.doors || []).some((x) => x.mission === mission)) return true;          // a last mission
  if (!T) return false;
  const names = new Set(); for (const l of linesOf(d)) for (const k of l[0].split('+')) names.add(k); for (const k of d.strength || []) names.add(k.replace('-', ''));
  return Object.values(T).some((e) => Object.values(e.a).some((p) => Object.keys(p).some((k) => names.has(k) && (e.h === d.hero || FRIENDS.includes(k)))) || (d.no_dark && Object.values(e.a).some((p) => ['mercy', 'word', 'gold'].some((k) => p[k]))));
}
