// Who has a question for the hero comes to him with it.  The Kaurava servant of the first day asked it from the place where he had been
// set down, 21 m behind the player: a voice from nowhere, and three answers to tap.  Now he walks up first and then he speaks (mission.js
// DialoguePlayer.startNext).  For every question of every mission; who sits, fights, rides or was sent somewhere stays where he is.
const FROM_M = 8, TO_M = 60, NEAR_M = 3.4, STOP_M = 2.2, MOST_S = 14;          // from so far off; how near is near; where he stops; and no longer than this
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), FREE = new Set([undefined, null, 'idle', 'stand_guard', 'walk_to']);

export const free = (n) => !!n && !n.gone && !n.down && !n.dead && !n.borne && !n.lead && !n.escort && !n.rideOn && !n.mountObj && !n.vehicle && !n.drives && !n.seat && !n.asHero && FREE.has(n.task);
// one look a tick: true while he is on his way
export function comesUp(g, n, now = g.simT) {
  const U = n && n.comesUp; if (!n) return false;
  const hero = g.heroF0(), d = flat(n.pos, hero);
  if (!U) { if (!free(n) || (n.task === 'walk_to' && n.taskArgs && n.taskArgs.location) || (g.acting && g.acting.performs && g.acting.performs.has(n.id)) || d < FROM_M || d > TO_M) return false; n.comesUp = { at: now, task: n.task || null, args: n.taskArgs, d }; }
  const C = n.comesUp, over = d <= NEAR_M || now - C.at > MOST_S || n.down || n.dead || n.gone || (n.task !== 'walk_to' && now - C.at > 0.5 && d > NEAR_M && C.sent && n.task !== null);
  if (over) { n.comesUp = null; n.task = C.task === 'walk_to' ? null : C.task; n.taskArgs = C.args; n.home = n.pos.clone(); n.path = null; n.way = null; return false; }
  // (the hero may walk on: the goal is where he is now, set anew when he has moved)
  if (!C.sent || flat(C.sent, hero) > 1.5 || n.task !== 'walk_to') { const k = g.f0ToKm(hero); C.sent = hero.clone(); n.faceTarget = null; n.task = 'walk_to'; n.taskArgs = { x_km: k.x, y_km: k.y, near: STOP_M, run: d > 6 }; }
  return true;
}
