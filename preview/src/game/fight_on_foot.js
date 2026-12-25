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
  if (p.mounted || p.vehicle || p.by_chariot) return false;
  if (!driven && stage && (stage.objectives || []).some((o) => o.type === 'drive_chariot' || o.type === 'race')) return false;
  const m = g.c && g.c.heroControls && g.c.heroControls.mount;
  if (!m || !m.driving) return false;
  return m.leaveChariot();
}
