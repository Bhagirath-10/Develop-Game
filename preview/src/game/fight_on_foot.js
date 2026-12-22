// A fight on foot while the hero drives a chariot: when a defeat objective starts (its foes walk: no from_chariot,
// mounted or scare_only, and no drive_chariot in the same stage) he steps down first, as a player would.  On a phone
// the chariot's buttons have no Strike, so a player there was stuck in the jeering lane of ch02 (test_missions_a).
export function stepDownForFight(g, def, stage) {
  const p = (def && def.params) || {};
  if (p.from_chariot || p.mounted || p.scare_only || p.vehicle || p.by_chariot) return false;
  if (stage && (stage.objectives || []).some((o) => o.type === 'drive_chariot' || o.type === 'race')) return false;
  const m = g.c && g.c.heroControls && g.c.heroControls.mount;
  if (!m || !m.driving) return false;
  return m.leaveChariot();
}
