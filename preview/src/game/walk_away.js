// They walk away, one behind the other (a line's "file": { who, from, to }; ch18, the last road): the sons of Pandu and Draupadi out of
// Hastinapura, a dog after them.  The storyteller's words stood over the same people with folded arms.  Now the camera stands
// still behind them and a little above, and they go; whoever stands in the way is a step aside.  They go on after the line, to
// the place "to".  Does one of them speak after it (Bhima, passing the old man), he is beside the player for that line and
// goes after the others when the scene is over.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z);
export const PACE = 1.05, GAP = 1.9, BACK = 5, BESIDE = 6, UP = 3.4;
// where each stands when they set out: the first in front, the last at `from`; pure, for the test
export function places(from, to, n) { const d = flat(to).sub(flat(from)).normalize(); return Array.from({ length: n }, (_, i) => from.clone().addScaledVector(d, (n - 1 - i) * GAP)); }
// how far beside their way one has to step who stands in it (0: he does not); pure
export function aside(p, from, to, wide = 1.5) {
  const d = flat(to).sub(flat(from)), len = d.length(); d.divideScalar(len); const q = flat(p).sub(flat(from)), t = q.dot(d), s = q.x * d.z - q.z * d.x;
  return t < -BACK - 2 || t > len || Math.abs(s) >= wide ? 0 : (s < 0 ? -1 : 1) * (wide + 0.7) - s;
}
export function walkAway(g, line) {
  const F = line && line.file; if (!F) return speaksAgain(g, line);
  const at = (id) => { const km = g.location(id); return km && g.onGround(g.kmToF0(km)); }, from = at(F.from), to = at(F.to), who = F.who.map((id) => g.npcByMission(id)).filter((n) => n && !n.gone && n.pos); if (!from || !to || !who.length) return;
  const W = g.walking = { who, from, to, dir: flat(to).sub(flat(from)).normalize(), t: performance.now() }, yaw = Math.atan2(W.dir.x, W.dir.z), side = V(W.dir.z, 0, -W.dir.x);
  // the others make room, the player too
  for (const n of g.npcs.values()) { const a = !who.includes(n) && !n.gone && n.pos && !n.mountObj ? aside(n.pos, from, to) : 0; if (a) g.placeNpc(n, g.onGround(n.pos.clone().addScaledVector(side, a))); }
  const h = g.heroF0(), a = aside(h, from, to); if (a) g.placeHero(g.onGround(h.clone().addScaledVector(side, a)));
  places(from, to, who.length).forEach((p, i) => { const n = who[i]; g.placeNpc(n, g.onGround(p)); n.yaw = yaw; if (n.obj) n.obj.rotation.y = yaw; n.path = null; n.faceTarget = null; n.lookUntil = 0; n.leftPost = null; n.lent = null;
    if (n.animalObj) n.racePace = PACE; else n.ai = (x, hero, dt) => goOn(g, W, x, dt); });
  W.beasts = who.filter((n) => n.animalObj);
}
function step(g, W, n, dt) { n.pos.addScaledVector(W.dir, PACE * dt); g.onGround(n.pos); n.yaw = Math.atan2(W.dir.x, W.dir.z); }
const there = (W, n) => flat(W.to).sub(flat(n.pos)).dot(W.dir) < 0.5;
function goOn(g, W, n, dt) {
  if (g.walking !== W) { n.ai = null; return false; }
  // (the dog has no thoughts of his own here: the last of them takes it along)
  if (n === W.who.filter((x) => !x.animalObj).at(-1)) for (const b of W.beasts) if (!b.gone) { if (there(W, b)) b.racePace = 0; else step(g, W, b, dt); }
  if (W.stays === n) { if (g.cine) { n.speed = 0; return true; } W.stays = null; }
  n.faceTarget = null; if (there(W, n)) { n.speed = 0; return true; } step(g, W, n, dt); n.speed = PACE; return true;
}
function speaksAgain(g, line) {
  const W = g.walking, n = W && line && W.who.find((x) => x.npcId === line.speaker && !x.gone); if (!n) return; W.stays = n;
  const h = g.heroF0(), p = g.onGround(g.free(h.clone().addScaledVector(W.dir, 1.2).addScaledVector(V(W.dir.z, 0, -W.dir.x), 1.1), 3, 0.5)); g.placeNpc(n, p); n.yaw = Math.atan2(h.x - p.x, h.z - p.z); n.faceTarget = h;
}
// the picture of the line: from behind them, a little above and some steps beside the road (straight behind, the last one hid all the
// others), on the side where the light is; it stands still
export function awayShot(g) {
  const W = g.walking; if (!W) return null; const s = g.c && g.c.looks && g.c.looks.sunDir, side = V(W.dir.z, 0, -W.dir.x); if (s && side.dot(s) < 0) side.negate();
  const cam = g.onGround(W.from.clone().addScaledVector(W.dir, -BACK).addScaledVector(side, BESIDE)); cam.y += UP;
  const look = g.onGround(W.from.clone().addScaledVector(W.dir, 11)); look.y += 0.9; return { pos: g.sceneOf(cam), look: g.sceneOf(look) };
}
