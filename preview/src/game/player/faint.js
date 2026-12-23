// Beaten outside a mission (robbers on the road, an ambush, a bounty): he falls, and gets up again with a little
// strength.  Before, his prana stayed at nothing for good: it only grows from above 0 and a blow at 0 does nothing
// (systems.js), so he walked on as one nobody could hurt, his bar empty.  In a mission the fail card and Retry do it.
export const FAINT = { secs: 1.5, prana: 30, grace: 2.5 };
// every logic step (systems.js update); sys: the MissionWorld
export function faint(sys, dt) {
  const g = sys.g;
  if (sys.heroHp > 0 || g.runner.busy || g.passResult || g.endingRunning) { sys.downT = 0; return; }
  const h = g.c.heroControls;
  if (!sys.downT) { if (h) { h.say('hero_down', 2.5); h.melee.flinch = Math.max(h.melee.flinch, FAINT.secs); } }
  sys.downT = (sys.downT || 0) + dt;
  if (sys.downT < FAINT.secs) return;
  sys.downT = 0; sys.heroHp = FAINT.prana;
  for (const n of sys.foes()) if (n.task === 'fight_player') n.hitT = Math.max(n.hitT ?? 0, FAINT.grace);      // a moment to get away
}
