// An accident in a story fight is not an attack (the joined game puts the acting cast, townsfolk, companions and
// animals near the fights).  125 mission files fail the mission when the player hurts one of their people (hurt_school,
// hurt_lords, hurt_friend ... npc_hurt_by_player) or count a struck townsman as a crime.  Inside a fight of the story
// (an open defeat objective with a foe still up) a blow or an arrow meant for a foe that lands on someone else is an
// accident: he flinches, the hero says "Careful!", and nothing else happens.  The same person struck again within
// ACCIDENT_S seconds, or anyone struck while no fight is on, is meant: the mission's rule and the watch apply as before.
// Hooks: game.js arrow hits (onHit), melee.js strikeInnocent.
const ACCIDENT_S = 20;
const WORDS = { en: 'Careful!', hi: 'सावधान!' };

// a fight of the story is on now: an open defeat objective with someone still to bring down
export function storyFightOn(g) {
  const s = g && g.sys; if (!s || !g.runner || g.runner.state !== 'stage') return false;
  try { return s.activeDefeat().some((o) => s.defeatEntities(o.def).some((e) => !e.down && !e.dead && !e.gone)); } catch { return false; }
}
// true: this hit on a person who is not a foe is an accident (and is noted); false: it counts
export function accidental(g, id, foe = false) {
  if (foe || !storyFightOn(g)) return false;
  const now = performance.now() / 1000; const A = (g._accidents ||= new Map());
  const last = A.get(id);
  if (last != null && now - last < ACCIDENT_S) return false;            // twice in a short while: meant
  A.set(id, now);
  if (g.hud && (!g._carefulT || now - g._carefulT > 6)) { g._carefulT = now; g.hud.toast(WORDS[g.hud.lang] || WORDS.en, 1.5); }
  (g.accidentLog ||= []).push({ id, at: Math.round(now) }); if (g.accidentLog.length > 30) g.accidentLog.shift();
  return true;
}
