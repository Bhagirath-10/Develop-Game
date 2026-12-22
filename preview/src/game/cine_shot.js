// The camera of a cutscene line, chosen once per line (the picture review, doc 20 #10, #21, #5): the one who speaks
// in the picture, nothing in front of his face, the camera never in a wall.
//   near (up to 7 m): over the listener's shoulder at the speaker, a little back and to the side (not on his neck);
//     the right shoulder, else the left, else higher and further back, else a side shot of the two
//   far: a side shot of the two, from where both are seen
// A place is good when the walls let the camera see the speaker's face and the listener's head from it and nothing
// the two carry (a spear, a bundle of bows, a shield) stands between the camera and the speaker's face.  Only the
// carried things are tested, not the bodies (cheap: a few rays once per line).  The plan (side, distances) is kept for
// the line and laid on the people where they stand each frame.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _ray = new THREE.Raycaster();
// candidates: [kind, side (+1 right of the listener's view), back m, up m, out m]
const NEAR = [['over', 1, 1.45, 0.2, 0.72], ['over', -1, 1.45, 0.2, 0.72], ['over', 1, 2.3, 0.65, 0.95], ['over', -1, 2.3, 0.65, 0.95], ['two', 1], ['two', -1]];
const FAR = [['two', 1], ['two', -1], ['over', 1, 2.6, 0.9, 1.1], ['over', -1, 2.6, 0.9, 1.1]];

function place(p, S, L) {
  const d = V(S.x - L.x, 0, S.z - L.z); const dist = Math.max(0.3, d.length()); d.divideScalar(dist);
  const right = V(-d.z, 0, d.x);
  if (p[0] === 'over') {
    return { pos: L.clone().addScaledVector(d, -p[2]).addScaledVector(right, p[4] * p[1]).add(V(0, p[3], 0)), look: S.clone().add(V(0, -0.1, 0)) };
  }
  const mid = S.clone().add(L).multiplyScalar(0.5);
  const off = Math.min(9, dist * 0.55 + 2.2);
  return { pos: mid.clone().addScaledVector(right, off * p[1]).addScaledVector(d, -0.6).add(V(0, 0.55, 0)), look: mid.add(V(0, -0.15, 0)) };
}
// the carried things (not the skinned bodies) of a person's object
function carried(obj) { const out = []; if (obj) obj.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.visible) out.push(o); }); return out; }
function clearTo(g, from, to, things) {
  if (!g.lineOfSight(from, to)) return false;
  if (!things.length) return true;
  const d = to.clone().sub(from); const len = d.length(); if (len < 0.4) return true;
  _ray.set(from, d.divideScalar(len)); _ray.near = 0.05; _ray.far = len - 0.3;
  return _ray.intersectObjects(things, false).length === 0;
}
export function planShot(g, S, L, sObj, lObj) {
  const dist = Math.hypot(S.x - L.x, S.z - L.z);
  const things = carried(sObj).concat(carried(lObj));
  const list = dist > 7 ? FAR : NEAR;
  for (const p of list) {
    const sh = place(p, S, L);
    const top = g.world.heightAt(sh.pos, true);
    if (top != null && top > sh.pos.y - 0.3) continue;                    // under a roof or in a wall
    if (!g.lineOfSight(L, sh.pos)) continue;                              // a wall between the listener and the camera
    if (!clearTo(g, sh.pos, S, things)) continue;
    if (p[0] === 'two' && !clearTo(g, sh.pos, L, [])) continue;
    return p;
  }
  return list[0];
}
// the shot for the line now (game.js shot(): the plan is kept on g.cine for the line)
export function lineShot(g, S, L, sObj, lObj, key) {
  const c = g.cine; if (!c) return null;
  if (c.planKey !== key) { c.planKey = key; c.plan = planShot(g, S, L, sObj, lObj); g.shotPlans = (g.shotPlans || 0) + 1; }
  return place(c.plan, S, L);
}

// the one a line names when the mission's own lookup found nobody (a person sent home or kept for a later scene still
// stands there): any person of the mission with that id, not gone; else the nearest other person within 12 m of the
// hero (the line is spoken by someone near; the camera frames the two rather than the hero alone: doc 20 #10)
export function findPerson(g, id, hero) {
  if (!id || id === 'narrator' || id === 'hero') return null;
  let best = null, bd = 12;
  for (const n of g.npcs.values()) {
    if (n.gone || !n.pos) continue;
    if (n.npcId === id || n.localId === id) return n;
    if (hero) { const d = Math.hypot(n.pos.x - hero.x, n.pos.z - hero.z); if (d < bd && !(g.sys && g.sys.isFoe(n))) { bd = d; best = n; } }
  }
  return best;
}
