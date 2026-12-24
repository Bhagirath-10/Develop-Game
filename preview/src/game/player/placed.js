// The hero put somewhere by the game (game.js placeHero): a journey, Retry at a checkpoint, let go by the watch.
// What holds him must come too, else it takes him back on the next frame: the horse or the chariot under him
// (mount.js drive() puts him where they are: "Travel" from the saddle and Retry on a chariot left him where he was),
// a seat or a prayer (acts.js holds him on its spot), a vault or a dodge under way (moves.js runs it to its own end).
// pos: the scene point he now stands on; yaw: the way he faces, or undefined.
export function placed(h, pos, yaw) {
  if (!h) return false;
  const b = h.acts && h.acts.busy;          // (not acts.stop(): getting up puts him back beside the seat)
  if (b) { h.acts.busy = null; const r = b.a && b.a.ref; if (r) { r.heldDown = false; if (b.a.kind === 'walker') r.busy = false; } }      // a man he held goes free
  const mv = h.moves; if (mv) { mv.action = null; mv.dashState = null; mv.air = false; mv.vy = 0; }
  const m = h.mount; const x = m && (m.riding ? m.horse : m.driving ? m.chariot : null);
  if (!x) return false;
  x.pos.copy(pos); if (yaw !== undefined) x.yaw = yaw;
  x.speed = 0; m.gait = 0; m.transit = null; if (m.beforeDoor(x)) { h.state.pos.copy(x.pos); h.state.yaw = h.state.camYaw = x.yaw; }          // (into a room: he sits on it before the door)
  return true;
}
