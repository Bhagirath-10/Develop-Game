// A fight on foot while the hero drives a chariot: when a defeat objective starts (not a mounted
// one, and no drive_chariot in the same stage) he steps down first, as a player would.  On a phone
// the chariot's buttons have no Strike, so a player there was stuck in the jeering lane of ch02 (test_missions_a).
// A goal marked from_chariot too: nobody can strike, draw or roll on a chariot, and in chapter 12 he stood on it while twelve
// riders charged him (dead after 29 s).
// A stage that drives and fights at once (chapter 13's night drive: three riders wait at the relay) keeps him on the chariot
// until he is there (driven), and then he steps down: three riders charged a man who could not lift an arm, dead after 23 s.
// Men or beasts who are only chased away (scare_only) too: the looters at the fallen king struck a man on his chariot (ch17).
export function stepDownForFight(g, def, stage, driven = false) {
  const p = (def && def.params) || {};
  if (p.mounted || p.vehicle || p.by_chariot || p.on_cart) return false;
  if (!driven && stage && (stage.objectives || []).some((o) => o.type === 'drive_chariot' || o.type === 'race')) return false;
  const m = g.c && g.c.heroControls && g.c.heroControls.mount;
  if (!m || !m.driving) return false;
  return m.leaveChariot();
}
// A goal that only lasts (defend, survive: "The followers stone the usher.  Hold them off", ch10; "Riders shadow the chariot.  Keep
// them off", ch12) while men of the stage attack him: he steps down too.  Not where the goal itself goes on wheels: a
// passenger, arrows handed from the car, a warrior who is driven or followed.
const ONWHEELS = ['passenger', 'by_chariot', 'from_chariot', 'vehicle', 'driver', 'mounted'];
export function holdsOnFoot(def, stage) {
  if (!def || !stage || !/^(defend|survive)$/.test(def.type) || (stage.objectives || []).some((o) => o.type === 'drive_chariot' || o.type === 'race' || ONWHEELS.some((k) => (o.params || {})[k]))) return false;
  return (stage.on_enter || []).some((a) => a.task === 'fight_player');
}
