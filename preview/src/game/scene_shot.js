// Where the camera of a scene stands while somebody speaks.  One rule for all missions: the FACE of the speaker is in the
// picture; it is not covered by the hero, his shield, the crowd, a thing or a wall, and it is not turned away.
// Over the listener's shoulder when that shows it (right, left, higher); else in front of the speaker alone (he is far
// away, the hero sits on a cart, a crowd stands between).  shotFault() says what is wrong with a picture: the camera
// chooses with it, and the play tests (preview/face_check.mjs) measure with it.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const FAR = 6.5;          // a face further from the camera than this (m) is not to be read on a phone
const mount = (g) => (g.c.heroControls && g.c.heroControls.mount) || {};
export const heroSits = (g) => !!(g.sys.vehicle || mount(g).riding || mount(g).driving);
const yawOf = (g, x) => (x === 'hero' ? g.state.yaw : x.yaw);

// what somebody carries or wears stiffly (a spear, a bundle of bows, a shield), not his skinned body
function carried(o) { const out = []; if (o) o.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh && m.visible) out.push(m); }); return out; }

// does somebody's head or trunk lie on the line from the camera to a face?  He is a post of the width of a head above
// the shoulders and of a trunk below; the nearer he stands to the face, the more room the face itself needs
function covers(at, cam, f, seated, wide = 0) {
  const dx = f.x - cam.x, dz = f.z - cam.z, l2 = dx * dx + dz * dz || 1e-4, t = ((at.x - cam.x) * dx + (at.z - cam.z) * dz) / l2;
  if (t < 0.02 || t > 0.97) return false;
  const off = Math.hypot(cam.x + dx * t - at.x, cam.z + dz * t - at.z), y = cam.y + (f.y - cam.y) * t;
  if (y > at.y + 0.17 + 0.05 * t || y < at.y - (seated ? 1.1 : 1.75)) return false;
  return off < (y > at.y - 0.2 ? 0.12 : 0.27) + wide + 0.08 * t;
}
// null: the face of `who` is well seen by this camera (a THREE camera, in place); else the reason, in words
// `nice`: also when a second head looks out behind his (the camera then takes another side, if there is one)
export function shotFault(g, cam, who, listener, nice) {
  const name = who === 'hero' ? 'the hero' : who.npcId || who.id;
  if (who !== 'hero' && !who.loaded) return `${name} has no body yet`;
  const f = g.face(who), c = cam.position, p = f.clone().project(cam);
  if (p.z > 1 || Math.abs(p.x) > 0.8 || p.y > 0.72 || p.y < -0.42) return `the face of ${name} is out of the picture (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`;
  if (f.distanceTo(c) > FAR) return `${name} is ${f.distanceTo(c).toFixed(0)} m away`;
  if (Math.abs(wrap(Math.atan2(c.x - f.x, c.z - f.z) - yawOf(g, who))) > 1.75) return `${name} has turned away`;
  // (the hero has a shield and a bow on his back, the listener stands sideways to the picture)
  if (who !== 'hero' && covers(g.face('hero'), c, f, heroSits(g), listener === 'hero' ? 0 : 0.18)) return `the hero covers ${name}`;
  for (const n of g.npcs.values()) if (n !== who && !n.gone && n.loaded && n.pos && covers(g.face(n), c, f, false, n === listener ? 0 : 0.06)) return `${n.npcId || n.id} covers ${name}`;
  const ray = new THREE.Raycaster(), d = f.clone().sub(c), len = d.length(); ray.set(c, d.divideScalar(len)); ray.camera = cam; ray.near = 0; ray.far = Math.max(0.1, len - 0.35);
  for (const q of g.props.values()) if (q.obj && ray.intersectObject(q.obj, true).some((h) => !h.object.isSprite)) return `${q.model} covers ${name}`;
  const obj = (x) => (x === 'hero' ? g.c.hero.obj : x && x.obj), near = [...new Set([who, listener])].filter(Boolean);
  for (const x of near) if (ray.intersectObjects(carried(obj(x)), false).length) return `what ${x === 'hero' ? 'the hero' : x.npcId || x.id} carries covers ${name}`;
  const ground = g.world.heightAt(c, false); if (ground !== null && ground !== undefined && c.y < ground + 0.15) return 'the camera is in the ground';
  if (!g.lineOfSight(c, f) || !g.lineOfSight(f, c)) return `a wall covers ${name}`;
  if (nice) for (const n of ['hero', ...g.npcs.values()]) {
    if (n === who || (n !== 'hero' && (n.gone || !n.loaded || !n.pos))) continue;
    const h = g.face(n); if (h.distanceTo(c) < f.distanceTo(c) || h.distanceTo(f) > 7) continue;
    h.project(cam); if (Math.abs(h.x - p.x) < 0.1 && Math.abs(h.y - p.y) < 0.3) return `${n === 'hero' ? 'the hero' : n.npcId || n.id} looks out behind ${name}`;
  }
  return null;
}
// the pictures to choose from, the best first
function* ways(g, speaker, listener, told) {
  if (told) { for (const r of [3.2, 2.4]) for (const a of [0.6, -0.6, 1.05, -1.05, 0.2, 1.5, -1.5]) yield { a, r }; return; }
  const S = g.face(speaker), L = listener && g.face(listener);
  if (L && flat(S).distanceTo(flat(L)) < 5 && !(listener === 'hero' && heroSits(g))) for (const [side, up] of [[1, 0], [-1, 0], [1, 0.35], [-1, 0.35]]) yield { side, up };
  for (const a of [0.45, -0.45, 0.85, -0.85, 0, 1.25, -1.25]) for (const r of [1.9, 1.3]) yield { a, r };
}
function place(g, way, speaker, listener, told) {
  const S = g.face(speaker), high = told ? 0.35 + Math.max(0, Math.min(0.9, g.face('hero').y - S.y)) : 0.04;        // the teller's picture: from a little above, on one who lies there most of all
  if (way.a !== undefined) {
    const y = way.yaw + way.a;
    return { pos: S.clone().add(V(Math.sin(y) * way.r, high, Math.cos(y) * way.r)), look: S.clone().add(V(0, -0.1, 0)), over: S };
  }
  const L = g.face(listener), d = flat(S.clone().sub(L)).normalize(), right = V(-d.z, 0, d.x);
  const low = Math.max(0, Math.min(1, (L.y - S.y - 0.3) / 0.5));      // he sits at the listener's feet: further out and higher, past the shoulder and the shield
  return { pos: L.clone().addScaledVector(d, -0.95 - 0.15 * low).addScaledVector(right, way.side * (0.55 + 0.3 * low)).add(V(0, 0.12 + 0.25 * low + way.up, 0)), look: S.clone().add(V(0, -0.08, 0)), over: L };        // over: from whom the camera is drawn in when a wall comes between (game.js camClear)
}
const see = (cam, sh) => { cam.position.copy(sh.pos); cam.lookAt(sh.look); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); return cam; };
let eye = null;
// the picture for a line (w: speaker, listener); chosen once for a line, so it stands still, and once more a moment later
// when people had still to come or to turn
export function sceneShot(g, w) {
  const speaker = w.speaker || w.told, { listener } = w, now = performance.now();
  if (!w.way || (w.fault && !w.again && now - w.since > 700)) {
    eye = eye || g.camera.clone(); eye.projectionMatrix.copy(g.camera.projectionMatrix); eye.projectionMatrixInverse.copy(g.camera.projectionMatrixInverse);
    w.again = !!w.way; w.since = now; g.shotPlans = (g.shotPlans || 0) + 1; let first = null, plain = null;
    for (const way of ways(g, speaker, listener, !w.speaker)) {
      way.yaw = yawOf(g, speaker); see(eye, place(g, way, speaker, listener, !w.speaker)); const fault = shotFault(g, eye, speaker, listener);
      if (!first) first = { way, fault }; if (fault) continue;
      if (!plain) plain = { way, fault }; if (!shotFault(g, eye, speaker, listener, true)) { plain = { way, fault }; break; }
    }
    first = plain || first;
    if (!w.way || !first.fault) { w.way = first.way; w.fault = first.fault; }
  }
  return place(g, w.way, speaker, listener, !w.speaker);
}
// the picture of a line as a camera, for the tests
export function shotCamera(g) { const sh = g.shot(); return sh && see(g.camera.clone(), sh); }

// a line the teller speaks (nobody in the scene says it): the picture shows the one it is about, not the hero's back: who
// spoke last, else who speaks next, else who stands nearest; nobody near: the walking camera stays
export function toldOf(g, lines, index, ent) {
  const here = (x) => x && x !== 'hero' && x.loaded && !x.gone && flat(g.heroF0().sub(x.pos)).length() < 9;
  for (let i = index - 1; i >= 0; i--) { const x = ent(lines[i].speaker); if (here(x)) return x; }
  for (let i = index + 1; i < lines.length; i++) { const x = ent(lines[i].speaker); if (here(x)) return x; }
  let best = null, bd = 9;
  for (const n of g.npcs.values()) if (here(n) && !n.retired) { const d = flat(g.heroF0().sub(n.pos)).length(); if (d < bd) { bd = d; best = n; } }
  return best;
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

// before the first words: the two who talk do not stand in each other (a player may walk right into a man, and a mission
// may put both on one spot); the hero takes the step, unless he sits on a cart or a horse
export function stepApart(g, n) {
  if (g.staged || heroSits(g) || !n || n === 'hero' || !n.pos) return;
  const h = g.heroF0(), away = flat(h.clone().sub(n.pos)), d = away.length(); if (d > 1.15 || Math.abs(h.y - n.pos.y) > 1.2) return;
  if (d < 0.1) away.set(-Math.sin(g.state.yaw), 0, -Math.cos(g.state.yaw)); away.normalize();
  for (const a of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) {
    const to = g.onGround(n.pos.clone().add(V(away.x * Math.cos(a) + away.z * Math.sin(a), 0, away.z * Math.cos(a) - away.x * Math.sin(a)).multiplyScalar(1.45)));
    const free = g.onGround(g.free(to.clone(), 1, 0.35)); if (flat(free).distanceTo(flat(to)) > 0.1 || Math.abs(to.y - n.pos.y) > 0.8) continue;
    g.state.pos.copy(g.sceneOf(to)); g.state.vy = 0; g.state.speed = 0; return;
  }
}
