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
  if (g.cine && g.cine.conv === LAST) return friends(g);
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
  if (g.cine && g.cine.conv === LAST) return friendsShot(g);
  const W = g.walking; if (!W) return null; const s = g.c && g.c.looks && g.c.looks.sunDir, side = V(W.dir.z, 0, -W.dir.x); if (s && side.dot(s) < 0) side.negate();
  const cam = g.onGround(W.from.clone().addScaledVector(W.dir, -BACK).addScaledVector(side, BESIDE)); cam.y += UP;
  const look = g.onGround(W.from.clone().addScaledVector(W.dir, 11)); look.y += 0.9; return { pos: g.sceneOf(cam), look: g.sceneOf(look) };
}

// ---------------------------------------------------------------- the last words of the story (c_three)
// "That is the last of them, then."  The three friends stand side by side, the old soldier in the middle: they have turned back from the
// road, the light of the low sun on their faces, and behind them those who have gone grow small.  It was said in ordinary play, over the
// sticks and the map, Vasanti eight metres behind him.  The great choice comes after it (game.js bigChoice).
export const LAST = 'c_three';
const WITH = [['p_bhanu', 1], ['p_vasanti', -1]], SHOULDER = 0.95, FAR = 45;
// the way they look: along the road when the light is before them there, else back from it; a little beside the sun, so that a face has a
// lit and a darker side and those on the road are beside the three, not behind them; pure, for the test
export const BESIDE_SUN = 0.45;
export function lookOut(road, sun) {
  const d = flat(road).normalize(), s = sun ? flat(sun) : null; if (!s || s.length() < 1e-3) return d; s.normalize(); if (s.dot(d) < -0.2) d.negate(); else d.add(s).normalize();
  const turn = Math.atan2(d.x, d.z) - Math.atan2(s.x, s.z), t = Math.atan2(Math.sin(turn), Math.cos(turn)); return Math.abs(t) >= BESIDE_SUN ? d : s.applyAxisAngle(V(0, 1, 0), (t < 0 ? -1 : 1) * BESIDE_SUN);
}
// where the three stand: beside each other across `dir`, those at the sides half a step forward, so that they stand round him; pure
export const abreast = (at, dir) => WITH.map(([, k]) => at.clone().addScaledVector(V(dir.z, 0, -dir.x), k * SHOULDER).addScaledVector(dir, 0.28));
function friends(g) {
  const T = g.friends; if (T && T.cine === g.cine) return stand(g, T);
  // (the scene before was skipped before they went: they are on their way now)
  const c = (g.def.dialogue || []).find((d) => d.lines.some((l) => l.file)), line = c && c.lines.find((l) => l.file);
  if (line && !g.walking) { const cine = g.cine; g.cine = null; walkAway(g, line); g.cine = cine; for (const n of g.walking ? g.walking.who : []) g.placeNpc(n, g.onGround(n.pos.clone().addScaledVector(g.walking.dir, FAR))); }
  const W = g.walking, h = g.heroF0(), sun = g.c && g.c.looks && g.c.looks.sunDir, dir = lookOut(W ? W.from.clone().addScaledVector(W.dir, FAR).sub(h) : V(Math.sin(g.state.yaw), 0, Math.cos(g.state.yaw)), sun);
  const who = WITH.map(([id]) => [...g.npcs.values()].find((n) => !n.gone && !n.retired && n.npcId === 'npc_' + id) || g.npcByMission(id)), own = new Set(who), busy = (p, r) => [...g.npcs.values()].some((n) => !own.has(n) && !n.gone && n.pos && n.pos.distanceTo(p) < r);
  let at = null; for (const k of [5, 7, 3.5, 9, -5, -7, -9, -12, 2, 0]) { const p = g.onGround(h.clone().addScaledVector(dir, k)); if (![0, 1.8, 3.6].some((q) => busy(p.clone().addScaledVector(dir, q), 1.9))) { at = p; break; } }
  g.friends = { cine: g.cine, who, dir, at: g.onGround(g.free(at || h, 3, 0.6)), t: performance.now() }; stand(g, g.friends, true);
}
function stand(g, T, first) {
  const yaw = Math.atan2(T.dir.x, T.dir.z), P = abreast(T.at, T.dir); if (first) g.placeHero(T.at, yaw); g.state.yaw = yaw;
  T.who.forEach((n, i) => { if (!n || n.gone) return; if (first) { g.placeNpc(n, g.onGround(P[i])); n.home = n.pos.clone(); n.path = null; n.speed = 0; } n.lookUntil = 0; n.yaw = yaw + WITH[i][1] * -0.3; if (n.obj) n.obj.rotation.y = n.yaw; n.faceTarget = n.pos.clone().add(V(Math.sin(n.yaw) * 6, 0, Math.cos(n.yaw) * 6)); });
}
export function friendsShot(g) {
  const T = g.friends; if (!T || T.cine !== g.cine) return null; const k = Math.min(1, (performance.now() - T.t) / 16000), cam = T.at.clone().addScaledVector(T.dir, 3.9 - 0.7 * k); cam.y += 1.62;
  // (while he chooses, their faces are over the answers)
  if (g.bigChoice) T.low = Math.min(1, (T.low || 0) + 0.02); const look = T.at.clone(); look.y += 1.28 - 0.62 * (T.low || 0); return { pos: g.sceneOf(cam), look: g.sceneOf(look) };
}
