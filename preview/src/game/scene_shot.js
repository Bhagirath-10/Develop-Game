// Where the camera of a scene stands while somebody speaks.  One rule for all missions: the FACE of the speaker is in the
// picture; it is not covered by the hero, his shield, the crowd, a thing or a wall, and it is not turned away.
// Over the listener's shoulder when that shows it (right, left, higher); else in front of the speaker alone (he is far
// away, the hero sits on a cart, a crowd stands between).  The first line is such a wide picture, so one sees who stands
// where; of the next lines two are close (a longer lens, the head about a fifth of the picture's height: it is read on a
// phone), then one is wide again.  A line may say it itself: "shot": "wide" | "close" | "low" (from the knee up, the sun
// behind him: somebody comes who changes everything).  shotFault() says what is wrong with a picture: the camera
// chooses with it, and the play tests (preview/face_check.mjs) measure with it.
import * as THREE from 'three';
import { camClear } from './camclear.js';
import { WATER_Y } from './player/moves.js';
import { burning } from '../render/burning.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const FAR = 6.5;          // a face further from the camera than this (m) is not to be read on a phone
const mount = (g) => (g.c.heroControls && g.c.heroControls.mount) || {};
export const heroSits = (g) => !!(g.sys.vehicle || mount(g).riding || mount(g).driving);
const LENS = 36, CLOSE_M = 2.0, LOW_LENS = 42, LOW_M = 2.35;     // degrees of the picture's height at 800x360, metres from the face
export const HEAD_M = 0.24, HEAD_PART = 1 / 6;       // the height of a head; what a close picture shows of it at least
const HEAD_FAR = 0.08;          // ... and one over the shoulder
// the picture angle of a shot (a phone held upright sees wider: main.js cam.baseFov; never the wider picture of one who ran a moment ago)
export const lensOf = (g, sh) => { const base = g.camera.aspect < 1 ? 68 : 55; return sh && sh.fov ? sh.fov * base / 55 : base; };
// how much of the picture's height the head of `who` takes
export const headPart = (g, cam, who) => HEAD_M / (2 * faceOf(g, who).distanceTo(cam.position) * Math.tan(cam.fov * Math.PI / 360));
const BEAST = { cow: 1.62, bullock: 1.62, horse: 1.75 };          // how high a beast stands with its hump (m)
const yawOf = (g, x) => (x === 'hero' ? g.state.yaw : x.yaw);
// he lies on his back (acting.js: his feet the way he is turned, his head behind him): there is no front to stand before
export const liesThere = (x) => !!(x && x !== 'hero' && x.rig && x.rig.root && x.rig.root.rotation.x < -1.2);

// what somebody carries or wears stiffly (a spear, a bundle of bows, a shield), not his skinned body
// while the picture of one line is chosen nobody moves: who stands near and what they carry is looked up once for all its places
let memo = null;
const once = (key, make) => { if (!memo) return make(); if (!memo.has(key)) memo.set(key, make()); return memo.get(key); };
let faces = null;
function faceOf(g, x) { if (!faces) return g.face(x); let f = faces.get(x); if (!f) faces.set(x, f = g.face(x)); return f.clone(); }
function carried(o) { return once(o, () => carriedBy(o)); }
function carriedBy(o) { const out = []; if (o) o.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh && m.visible) out.push(m); }); return out; }

// how far somebody stands from the line between the camera and a face: a spear in his hand may cross it (a guard's spear
// stood before Yudhishthira's face, and the guard was neither the speaker nor the listener)
const besides = (a, c, f) => { const dx = f.x - c.x, dz = f.z - c.z, t = Math.min(1, Math.max(0, ((a.x - c.x) * dx + (a.z - c.z) * dz) / (dx * dx + dz * dz || 1e-4))); return Math.hypot(c.x + dx * t - a.x, c.z + dz * t - a.z); };
const longOne = (o) => { const G = o.geometry; if (!G) return false; if (!G.boundingSphere) G.computeBoundingSphere(); return G.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > 0.55; };
// does somebody's head or trunk lie on the line from the camera to a face?  He is a post of the width of a head above
// the shoulders and of a trunk below; the nearer he stands to the face, the more room the face itself needs
function covers(at, cam, f, seated, wide = 0) {
  const dx = f.x - cam.x, dz = f.z - cam.z, l2 = dx * dx + dz * dz || 1e-4, t = ((at.x - cam.x) * dx + (at.z - cam.z) * dz) / l2;
  if (t < 0.02 || t > 0.97) return false;
  const off = Math.hypot(cam.x + dx * t - at.x, cam.z + dz * t - at.z), y = cam.y + (f.y - cam.y) * t;
  if (y > at.y + 0.17 + 0.05 * t || y < at.y - (seated ? 1.1 : 1.75)) return false;
  return off < (y > at.y - 0.2 ? 0.12 : 0.27) + wide + 0.08 * t;
}
// how much of him who speaks is behind the others, the listener too: of 12 points of his face and 12 of his breast, [face, breast].
// A body is a post, and his arms are what they are just now (a healer's arm across the face of the one he binds)
const ARMS = ['L', 'R'], HIDES = [2, 8];
const bodiesBy = (g) => once('bodies by', () => ['hero', ...g.npcs.values()].filter((n) => n === 'hero' || (!n.gone && n.loaded && n.pos && !n.animalObj)).map((n) => { const rig = n === 'hero' ? g.c.hero.rig : n.rig, B = rig && rig.bones, arms = [];
  if (B) for (const k of ARMS) { const e = B['DEF-forearm.' + k], h = B['DEF-hand.' + k]; if (e && h) { const E = e.getWorldPosition(V()), H = h.getWorldPosition(V()); arms.push(E, E.clone().lerp(H, 0.35), E.clone().lerp(H, 0.7), H, E.clone().lerp(H, 1.35)); } }
  return { n, h: faceOf(g, n), low: !liesThere(n) ? 1.6 : 0.2, arms }; }));
export function hiddenOf(g, c, f, who) {
  const side = V(f.z - c.z, 0, c.x - f.x).normalize(), len = Math.hypot(f.x - c.x, f.z - c.z), out = [0, 0], q = V(), near = bodiesBy(g).filter((o) => o.n !== who && Math.hypot(o.h.x - c.x, o.h.z - c.z) < len + 1.2 && besides(o.h, c, f) < 1.3); if (!near.length) return out;
  for (const [part, from, to, wide] of [[0, -0.1, 0.12, 0.08], [1, -0.5, -0.2, 0.16]]) for (const u of [-1, 0, 1]) for (let j = 0; j < 4; j++) {
    q.copy(f).addScaledVector(side, u * wide); q.y += from + (to - from) * j / 3; const dx = q.x - c.x, dy = q.y - c.y, dz = q.z - c.z, l2 = dx * dx + dz * dz, on = (p) => ((p.x - c.x) * dx + (p.z - c.z) * dz) / l2;
    if (near.some((o) => { const t = on(o.h), y = c.y + dy * t; if (t > 0.02 && t < 0.95 && y < o.h.y + 0.15 && y > o.h.y - o.low && Math.hypot(c.x + dx * t - o.h.x, c.z + dz * t - o.h.z) < (y > o.h.y - 0.18 ? 0.1 : 0.19)) return true;
      return o.arms.some((a) => { const k = on(a); return k > 0.02 && k < 0.97 && Math.hypot(c.x + dx * k - a.x, c.y + dy * k - a.y, c.z + dz * k - a.z) < 0.065; }); })) out[part]++; }
  return out;
}
// a cow, a bullock or a horse of the streets (life.js) between the camera and a face: its trunk is three posts in a row
// (the physician spoke from behind a cow).  Its name, or null
function beastBefore(g, c, f) {
  const herd = g.world.animals && g.world.animals.live; if (!herd) return null;
  for (const { o, id } of herd.values()) { const h = BEAST[id]; if (h && o.visible && o.position.distanceTo(f) < FAR + 2) for (const k of [-0.8, 0, 0.8]) if (covers({ x: o.position.x + Math.sin(o.rotation.y) * k, y: o.position.y + h - 0.17, z: o.position.z + Math.cos(o.rotation.y) * k }, c, f, false, 0.12)) return id; }
  return null;
}
// an elephant, a horse or a bullock of the mission (he rides it, or it stands there itself) between the camera and a face:
// a big thing is no post of a man's width (Suketu spoke from behind an elephant's trunk).  [half its length, its height, its width]
const BIG = { elephant: [1.7, 3, 0.75], horse: [0.9, 1.7, 0.16], bullock: [0.8, 1.6, 0.16], cow: [0.8, 1.6, 0.16] };
const bigOf = (n) => BIG[n.animalObj ? n.animalId : n.mountObj && n.role ? n.role.mount : ''];
// (a herd or a team of four has each its own trunk; before a chariot stand its two horses, from 1.35 m before its axle to
// 3.7 m: mount.js CHARIOT.horseZ and the horse's own length.  They were looked for 0.9 m too far back, their necks not at all)
const PAIR_X = 0.52, PAIR_Z = 2.45, TEAM = [[-PAIR_X, PAIR_Z, 0], [PAIR_X, PAIR_Z, 0]], ONE = [[0, 0, 0]];
// the posts of a beast: along its trunk; a horse's neck and head stand higher, before them.  [part of half its length, more height]
const TRUNK = [[-1, 0], [-0.5, 0], [0, 0], [0.5, 0], [1, 0]], NECK = [...TRUNK, [0.8, 0.33], [1.2, 0.33]], postsOf = (b) => (b === BIG.horse ? NECK : TRUNK), AT_LENS = 0.7;
// (`lens`: also a beast that stands right at the camera, wherever it is in the picture)
const inWay = (p, c, f, wide, lens) => covers(p, c, f, false, wide) || (lens && c.y < p.y + 0.3 && Math.hypot(p.x - c.x, p.z - c.z) < AT_LENS + wide && (p.x - c.x) * (f.x - c.x) + (p.z - c.z) * (f.z - c.z) > 0);
function bigBefore(g, c, f, who, skip, lens) {
  for (const n of g.npcs.values()) {
    if (n === skip || n.gone || !n.pos || (n === who && !n.animalObj) || (n.obj && n.obj.visible === false)) continue;
    const car = n.animalObj ? n.animalId === 'chariot' : n.mountObj && n.role && n.role.mount === 'chariot', b = car ? BIG.horse : bigOf(n); if (!b) continue;
    const o = g.sceneOf ? g.sceneOf(n.pos) : n.pos; if (Math.hypot(o.x - f.x, o.z - f.z) > FAR + 9) continue;
    const yaw = n.yaw || 0, herd = n.animalObj && n.animal && n.animal.m && n.animal.m.length ? n.animal.m.filter((m) => !m.left && m.at).map((m) => [m.at.x, m.at.z, m.o ? m.o.rotation.y : 0]) : car ? TEAM : ONE;
    for (const [lx, lz, turn] of herd) { const x = o.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z = o.z - lx * Math.sin(yaw) + lz * Math.cos(yaw), y = yaw + turn;
      for (const [k, up] of car ? NECK : TRUNK) if (inWay({ x: x + Math.sin(y) * k * b[0], y: o.y + b[1] + up - 0.17, z: z + Math.cos(y) * k * b[0] }, c, f, b[2], lens && car)) return n; }       // (a rider's horse by its trunk only: with the neck the camera went above everybody, and the hats hid the faces)
  }
  // the hero's own team and his own horse, also those that wait beside him (Karna spoke from behind the horses of the car the
  // player had come on)
  const M = g.c.heroControls && g.c.heroControls.mount; if (!M || skip === 'hero') return null;
  for (const [x, b, team, on] of [[M.chariot, BIG.horse, TEAM, M.driving], [M.horse, M.horse && M.horse.elephant ? BIG.elephant : BIG.horse, ONE, M.riding]]) {
    if (!x || !x.pos || (on && who === 'hero') || Math.hypot(x.pos.x - f.x, x.pos.z - f.z) > FAR + 9) continue; const dx = Math.sin(x.yaw || 0), dz = Math.cos(x.yaw || 0);
    for (const [side, z] of team) for (const [k, up] of postsOf(b)) if (inWay({ x: x.pos.x + dx * (z + k * b[0]) + dz * side, y: x.pos.y + b[1] + up - 0.17, z: x.pos.z + dz * (z + k * b[0]) - dx * side }, c, f, b[2], lens)) return { npcId: 'the hero' };
  }
  return null;
}
// the bodies themselves, as boxes in the beast's own frame [from z, to z, half its width, from y, to y], measured on the models: an
// elephant's head and trunk reach 2.7 m before its middle (Arjuna answered the old king from inside his elephant's head)
const CAR = [-0.8, 0.5, 0.95, 0, 1.25], NAG = [[-1.1, 0.65, 0.25, 0, 1.6], [0.5, 1.3, 0.12, 1, 2.03]], OX = [[-1, 1.3, 0.31, 0, 1.65]];
const BODY = { elephant: [[-1.5, 1.25, 0.83, 0, 3], [1.25, 1.75, 0.5, 1.4, 2.95], [1.75, 2.7, 0.3, 0.1, 2.45]], horse: NAG, bullock: OX, cow: OX, fire: [[-0.4, 0.4, 0.4, 0, 1.9]] }, LENS_IN = 0.2, FILLS = 0.1;       // (FILLS: so much of the picture, no more, may a beast before him cover)
// every beast and car near a face: { x, y, z, yaw, B: its boxes, id, own: the speaker sits on it, big: an elephant }
function bodiesNear(g, f, who, streets) { return once(streets ? 'all beasts' : 'beasts', () => bodiesOf(g, f, who, streets)); }
const topOf = (o) => { while (o.parent) o = o.parent; return o; };
function bodiesOf(g, f, who, streets) {
  const out = [], add = (x, y, z, yaw, kind, id, own, thing) => { if (BODY[kind] && Math.hypot(x - f.x, z - f.z) < FAR + 9) out.push({ x, y, z, yaw, B: BODY[kind], id, own, big: thing || kind === 'elephant' }); };
  const team = (x, y, z, yaw, id, own) => { if (Math.hypot(x - f.x, z - f.z) > FAR + 9) return; const s = Math.sin(yaw), k = Math.cos(yaw); out.push({ x, y, z, yaw, B: [CAR], id, own }); for (const [lx, lz] of TEAM) add(x + lx * k + lz * s, y, z - lx * s + lz * k, yaw, 'horse', id, own); };
  for (const n of g.npcs.values()) {
    if (n.gone || !n.pos || n.rideOn || (n.obj && n.obj.visible === false)) continue; const kind = n.animalObj ? n.animalId : n.mountObj && n.role ? n.role.mount : ''; if (!kind) continue;
    const o = g.sceneOf ? g.sceneOf(n.pos) : n.pos, yaw = n.yaw || 0, id = n.npcId || n.id, own = n === who; if (kind === 'chariot') { team(o.x, o.y, o.z, yaw, id, own); continue; }
    const k = /^elephant/.test(kind) ? 'elephant' : kind, m = n.animalObj && n.animal && n.animal.m && n.animal.m.length ? n.animal.m.filter((q) => !q.left && q.at) : null;
    if (!m) add(o.x, o.y, o.z, yaw, k, id, own); else for (const q of m) add(o.x + q.at.x * Math.cos(yaw) + q.at.z * Math.sin(yaw), o.y, o.z - q.at.x * Math.sin(yaw) + q.at.z * Math.cos(yaw), yaw + (q.o ? q.o.rotation.y : 0), k, id, own);
  }
  const M = mount(g), H = M.horse, on = who === 'hero'; if (M.chariot && M.chariot.pos) team(M.chariot.pos.x, M.chariot.pos.y, M.chariot.pos.z, M.chariot.yaw || 0, 'the hero', on && !!M.driving); if (H && H.pos) add(H.pos.x, H.pos.y, H.pos.z, H.yaw || 0, H.elephant ? 'elephant' : 'horse', 'the hero', on && !!M.riding);
  // (and the beasts that stand there as a thing of the mission: a string of six horses, a goat)
  for (const q of g.props ? g.props.values() : []) { const H = !q.gone && q.look && q.obj && q.obj.visible !== false && q.look.userData.herd; if (H) for (const b of H) { const o = b.o.getWorldPosition(V()), z = b.o.getWorldDirection(V()); add(o.x, o.y, o.z, Math.atan2(z.x, z.z), b.kind, `a string (${q.id || q.model})`, false, true); } }
  for (const q of g.props ? g.props.values() : []) if (isCart(q)) { let car = null; q.obj.traverse((m) => { car = car || (m.userData.car && m.userData.car.horses && m.userData.car.horses.length ? m : null); }); if (!car) continue;
    for (const h of car.userData.car.horses) { const o = h.o.getWorldPosition(V()), z = h.o.getWorldDirection(V()); add(o.x, o.y, o.z, Math.atan2(z.x, z.z), 'horse', `a car (${q.id || q.model})`, false, true); } }
  // (and the bullocks in the yoke of the mission's carts: teams.js)
  const teams = g.sys && g.sys.teams && g.sys.teams.list; if (teams) for (const [q, T] of teams) { if (q.gone || q.driven || !q.obj || q.obj.visible === false) continue; for (const U of T.units) { if (!U.room || !U.ox || !U.ox.length) continue; const o = g.sceneOf ? g.sceneOf(U.at) : U.at, si = Math.sin(U.yaw), k = Math.cos(U.yaw);
    for (const m of U.ox) { const at = m.o ? m.o.position : { x: m.elements[12], z: m.elements[14] }; add(o.x + at.x * k + at.z * si, o.y, o.z - at.x * si + at.z * k, U.yaw, 'bullock', `a cart (${q.localId || q.id})`, false, true); } } }
  // (and a camp fire: the lens stood in its flames, and the whole picture of the exiles under the banyan was pale)
  for (const { o, kind } of g.root ? burning(topOf(g.root)) : []) if (kind === 'fire') { const p = o.getWorldPosition(V()); add(p.x, p.y - 0.35, p.z, 0, 'fire', 'a fire', false, true); }
  const herd = streets && g.world.animals && g.world.animals.live; if (herd) for (const { o, id } of herd.values()) if (BEAST[id] && o.visible) add(o.position.x, o.position.y, o.position.z, o.rotation.y, id, `the street (${id})`, false);
  return out;
}
// how far along the ray (from c, to c + d) one of its boxes begins, each `pad` wider: 0 = c stands in it; null: it is not met
function meets(a, c, d, pad) {
  const s = Math.sin(a.yaw), k = Math.cos(a.yaw), X = c.x - a.x, Z = c.z - a.z, o = [X * k - Z * s, c.y - a.y, X * s + Z * k], v = [d.x * k - d.z * s, d.y, d.x * s + d.z * k]; let best = null;
  for (const [z0, z1, w, y0, y1] of a.B) {
    let t0 = 0, t1 = 1; const lo = [-w, y0, z0], hi = [w, y1, z1];
    for (let i = 0; i < 3 && t0 <= t1; i++) { if (Math.abs(v[i]) < 1e-9) { if (o[i] < lo[i] - pad || o[i] > hi[i] + pad) t1 = -1; continue; } const p = (lo[i] - pad - o[i]) / v[i], q = (hi[i] + pad - o[i]) / v[i]; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
    if (t0 <= t1 && (best === null || t0 < best)) best = t0;
  }
  return best;
}
let coverN = 0;
const CARTS_AT = 40;        // so many places are looked at for one with nothing before him
// the wood of the carts and cars that stand there, each mesh with a tree of its triangles (without: 280 ms a line); their teams are
// bodies (bodiesNear): a ray through the skin of a horse moves every one of its triangles first (35 s for one line beside a car)
const isCart = (q) => q.obj && !q.gone && q.obj.visible !== false && (q.car || CARTS.test(q.model || ''));
const wood = (m) => m.isMesh && !m.isSkinnedMesh && m.geometry.attributes.position;
const woodOf = (g, key, which) => once(key, () => { const out = []; for (const q of g.props.values()) if (which(q)) q.obj.traverse((m) => { if (wood(m) && m.visible) out.push(m); }); return out; });
// (a cart gets its trees as it is stood there, not in the picture a line begins with: game.js spawnProp)
export function cartReady(q) { if (isCart(q)) q.obj.traverse((m) => { const G = wood(m) && m.geometry; if (G && !G.boundsTree && G.computeBoundsTree && G.attributes.position.count > 200) G.computeBoundsTree({ indirect: true }); }); }
const cartMeshes = (g) => woodOf(g, 'carts', isCart), thingMeshes = (g) => woodOf(g, 'things', (q) => q.obj);
const GRID = [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75], ray0 = new THREE.Raycaster(), CARTS = /cart|chariot|wagon|_car(_|$)/;
const rayAt = (cam, x, y, far) => { const e = V(x, y, 0.5).unproject(cam).sub(cam.position); return e.multiplyScalar(far / e.length()); };
// the beast in which the lens stands; or the one that fills the picture before him (`nice`), or null
function bodyFault(g, cam, who, f, name, nice, streets) {
  const c = cam.position, all = bodiesNear(g, f, who, streets), d = f.clone().sub(c), len = d.length();
  if (nice !== 'only') for (const a of all) if (meets(a, c, V(0, 0, 0), LENS_IN) !== null) return `the camera stands in the beast of ${a.id}`;
  if (nice !== 'only') for (const a of all) if (a.big && !a.own) { const t = meets(a, c, d, 0.08); if (t !== null && t * len < len - 0.35) return `the beast of ${a.id} covers ${name}`; }
  if (!nice) return null;
  const others = all.filter((a) => !a.own); if (others.length) { let n = 0, id; for (const x of GRID) for (const y of GRID) { const r = rayAt(cam, x, y, len * 0.85), a = others.find((b) => meets(b, c, r, 0) !== null); if (a) { n++; id = a.id; } } if (n > FILLS * GRID.length ** 2) { coverN = n; return `the beast of ${id} fills the picture before ${name}`; } }
  return null;
}
// a cart or a car of the mission between: right before his chest, or a beam, a wheel, a hood in the picture before him: how much of
// it (of 24 points; before his chest counts for 8)
function cartBefore(g, cam, f) {
  const c = cam.position, L = cartMeshes(g); if (!L.length) return 0;
  const far = f.distanceTo(c), hit = (d, m) => { ray0.set(c, d.clone().normalize()); ray0.camera = cam; ray0.near = 0; ray0.far = m; ray0.firstHitOnly = true; return ray0.intersectObjects(L, false).length > 0; };
  let n = hit(f.clone().add(V(0, -0.4, 0)).sub(c), far - 0.35) ? 8 : 0;
  for (const y of [-0.6, -0.35, -0.1, 0.3]) for (const x of [-0.8, -0.5, -0.17, 0.17, 0.5, 0.8]) if (hit(rayAt(cam, x, y, 1), far * 0.8)) n++;
  return n;
}
// whose head is too near to the camera at c (1.2 m for the one it looks at; past the others' shoulders it may look), or null
const NEAR_FACE = 1.2, NEAR_HEAD = 0.9, CUT_M = 8, CROWN = 0.2, BAR = 0.82;
function headAt(g, c, who) { for (const x of ['hero', ...g.npcs.values()]) if ((x === 'hero' || (!x.gone && x.loaded && x.pos)) && faceOf(g, x).distanceTo(c) < (x === who ? NEAR_FACE : NEAR_HEAD) - 0.01) return x; return null; }
// the picture of a line that shows a person or a beast from some metres off (big_scenes.js viewShot), the camera at c: what is
// wrong with it, or null.  `nice`: also when somebody stands large in front beside him (Vyasa spoke of the white horse: it
// stood behind Arjuna, and a rider's head filled a third of the picture)
export function viewFault(g, c, n, nice) {
  const o = g.sceneOf(n.pos), h = n.animalObj ? (BIG[n.animalId] || BIG.horse)[1] : 0, seen = n.animalObj ? [V(o.x + Math.sin(n.yaw || 0) * h * 0.55, o.y + h, o.z + Math.cos(n.yaw || 0) * h * 0.55), V(o.x, o.y + h * 0.65, o.z)] : [faceOf(g, n)];
  const at = headAt(g, c, n); if (at) return 'the camera stands in a face';
  for (const x of ['hero', ...g.npcs.values()]) {
    if (x === n || (x !== 'hero' && (x.gone || !x.loaded || !x.pos))) continue; const p = faceOf(g, x);
    if (seen.some((f) => covers(p, c, f, x === 'hero' && heroSits(g), 0.12))) return `${x === 'hero' ? 'the hero' : x.npcId || x.id} covers it`;
    // (nearer than half the way and less than 40 degrees beside the line; a rider stands a metre higher and has no head there as near as the beast itself)
    if (nice) { const f = seen[0], a = p.clone().sub(c), b = f.clone().sub(c), d = Math.hypot(a.x, a.z); if (d < Math.hypot(b.x, b.z) * (x !== 'hero' && (x.mountObj || x.horse) ? 0.9 : 0.55) && Math.abs(wrap(Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z))) < 0.7) return `${x === 'hero' ? 'the hero' : x.npcId || x.id} stands before it`; }
  }
  for (const f of seen) { const x = bigBefore(g, c, f, null, n); if (x) return `the beast of ${x.npcId || x.id} covers it`; const y = beastBefore(g, c, f); if (y) return `a ${y} covers it`; }
  return null;
}
// is he to be seen by the player's own camera at all: his head or his breast in the picture, and no wall, house, hill, thing of the
// mission or beast before both (another person before him is no matter: he is seen beside him with the next step)
export function seenFrom(g, cam, who) {
  const f = g.face(who), c = cam.position; cam.updateMatrixWorld(true);
  return [f, f.clone().add(V(0, -0.45, 0))].some((q) => {
    const p = q.clone().project(cam); if (p.z > 1 || Math.abs(p.x) > 0.96 || Math.abs(p.y) > 0.94) return false;
    if (!g.lineOfSight(c, q) || bigBefore(g, c, q, who)) return false;
    const L = thingMeshes(g); if (!L.length) return true; const d = q.clone().sub(c), len = d.length(); ray0.set(c, d.divideScalar(len)); ray0.camera = cam; ray0.near = 0; ray0.far = Math.max(0.1, len - 0.35); ray0.firstHitOnly = true; return !ray0.intersectObjects(L, false).length;
  });
}
// everybody in the picture is in it up to the crown, or not at all.  One sits and speaks, the lens is as low as he; another stands
// beside him (f: the face of him who speaks), and only an arm and a hip are to be seen, or a man up to his eyes, his head above
// the picture or under the dark bar over it; the listener as well
function cutOff(g, cam, f, n) { return cutAt(cam, faceOf(g, n)); }
const SHOULDERS = 0.32;
function cutAt(cam, h) {
  const c = cam.position; if (Math.hypot(h.x - c.x, h.z - c.z) > CUT_M) return false; const b = h.clone().setY(Math.min(h.y - 0.35, c.y)).project(cam), x = b.x;
  if (b.z >= 1) return false; const side = SHOULDERS * cam.projectionMatrix.elements[0] / Math.max(0.2, -b.unproject(cam).applyMatrix4(cam.matrixWorldInverse).z);       // (his arm and his cloth are at the edge before his middle is)
  return Math.abs(x) < 1 + side && h.clone().setY(h.y + CROWN).project(cam).y > BAR;
}
// is there no side from which he is not cut off, he goes some steps back (as the line begins, in the cut): beside and behind
// him who speaks, seen from the lens, to the nearest place where he is whole, or out of the picture.  The hero as well; not the
// listener, and nobody who sits, lies or rides on a cart or a car.  A rider goes back with his horse, further (his head is a metre
// above the others: a horseman a step from Kshema sat there without a head, chapter 8), an elephant as well when it stands before
// him who speaks, the one who listens too, if he rides (its tusks lay across Arjuna's face)
const RIDE_M = { horse: [4.2, 5.2, 6.4, 7.8, 9.4], elephant: [5.6, 6.8, 8] }, RIDE_A = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 2.8, -2.8];
const ridesOf = (n) => (n === 'hero' || !n.mountObj || n.rideOn || !n.role ? '' : n.horse ? 'horse' : n.elephant ? 'elephant' : '');
function rideBack(g, cam, who, listener, n, f, kind, fault) {
  const h0 = faceOf(g, n), before = !!fault && `${fault} `.includes(`the beast of ${n.npcId || n.id} `), o = who === 'hero' ? g.heroF0() : who.pos; if (!before && !cutOff(g, cam, f, n) && (n === listener || !covers(h0, cam.position, f, true, 0.06))) return false;
  const up = h0.sub(g.sceneOf(n.pos)), d = n.pos.clone().sub(o), a0 = Math.atan2(d.x, d.z);
  for (const r of RIDE_M[kind]) for (const a of RIDE_A) {
    const y = a0 + a, to = g.onGround(o.clone().add(V(Math.sin(y) * r, 0, Math.cos(y) * r))), h = g.sceneOf(to).add(up); if (cutAt(cam, h) || covers(h, cam.position, f, true, 0.3) || g.sceneOf(to).distanceTo(cam.position) < 2.6) continue;
    if (Math.abs(to.y - o.y) > 1 || (to.y < WATER_Y - 0.1 && to.y < o.y - 0.05) || ['hero', ...g.npcs.values()].some((m) => m !== n && (m === 'hero' || (!m.gone && m.pos)) && flat(m === 'hero' ? g.heroF0() : m.pos).distanceTo(flat(to)) < (kind === 'horse' ? 1.7 : 3.2))) continue;
    if (flat(g.free(to.clone(), 1, kind === 'horse' ? 0.9 : 1.3)).distanceTo(flat(to)) > 0.1) continue;
    g.placeNpc(n, to); n.home = to.clone(); n.yaw = wrap(y + Math.PI); if (n.obj && n.obj.rotation) n.obj.rotation.y = n.yaw; return true;          // (he looks at him who speaks)
  }
  return false;
}
const BACK_M = [2.7, 3.4, 4.4, 5.6], BACK_A = [0.8, 1.2, 0.45, 1.6, 2.1];
function stepsBack(g, cam, who, listener, fault = null) {
  if (g.staged || !g.placeNpc) return false; const f = faceOf(g, who), o = who === 'hero' ? g.heroF0() : who.pos, C = g.sceneOf(o).sub(cam.position), a0 = Math.atan2(C.x, C.z); let went = false;
  for (const n of ['hero', ...g.npcs.values()]) {
    const kind = ridesOf(n); if (kind && n !== who && !n.gone && n.loaded && n.pos) { if (rideBack(g, cam, who, listener, n, f, kind, fault)) went = true; continue; } if (fault || who === 'hero') continue;          // (when the player himself speaks only the riders go: four of them sat round him without heads as he rode for Krishna's escort)
    if (n === who || n === listener || (n === 'hero' ? heroSits(g) : n.gone || !n.loaded || !n.pos || n.animalObj || n.mountObj || n.rideOn || n.arrowBed || liesThere(n)) || !cutOff(g, cam, f, n)) continue;
    const at = n === 'hero' ? g.heroF0() : n.pos, up = faceOf(g, n).sub(g.sceneOf(at)), d = g.sceneOf(at).sub(cam.position), s = Math.sign(wrap(Math.atan2(d.x, d.z) - a0)) || 1;
    way: for (const r of BACK_M) for (const a of BACK_A) for (const k of [a, -a]) {
      const y = a0 + s * k, to = g.onGround(o.clone().add(V(Math.sin(y) * r, 0, Math.cos(y) * r))), h = g.sceneOf(to).add(up); if (cutAt(cam, h) || covers(h, cam.position, f, false, 0.12)) continue;
      if (Math.abs(to.y - o.y) > 0.6 || (to.y < WATER_Y - 0.1 && to.y < o.y - 0.05) || ['hero', ...g.npcs.values()].some((m) => m !== n && (m === 'hero' || (!m.gone && m.pos)) && flat(m === 'hero' ? g.heroF0() : m.pos).distanceTo(flat(to)) < 0.8)) continue;
      if (flat(g.free(to.clone(), 1, 0.35)).distanceTo(flat(to)) > 0.1) continue;          // (last: it asks the walls, 8 ms)
      if (n === 'hero') { g.state.pos.copy(g.sceneOf(to)); g.state.vy = 0; g.state.speed = 0; } else { g.placeNpc(n, to); n.home = to.clone(); } went = true; break way;
    }
  }
  return went;
}
// null: the face of `who` is well seen by this camera (a THREE camera, in place); else the reason, in words
// `nice`: also when a second head looks out behind his (the camera then takes another side, if there is one)
// `beasts`: false leaves the beasts of the streets out of it
export function shotFault(g, cam, who, listener, nice, beasts = true) {
  const name = who === 'hero' ? 'the hero' : who.npcId || who.id;
  if (who !== 'hero' && !who.loaded) return `${name} has no body yet`;
  const f = faceOf(g, who), c = cam.position, p = f.clone().project(cam);
  const hard = nice !== 'only';       // ('only': this place has been looked at without `nice` just now)
  if (hard) {
    if (p.z > 1 || Math.abs(p.x) > 0.8 || p.y > 0.72 || p.y < -0.42) return `the face of ${name} is out of the picture (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`;
    if (f.distanceTo(c) > FAR) return `${name} is ${f.distanceTo(c).toFixed(0)} m away`;
    if (!liesThere(who) && Math.abs(wrap(Math.atan2(c.x - f.x, c.z - f.z) - yawOf(g, who))) > 1.75) return `${name} has turned away`;
    const at = headAt(g, c, who); if (at) return `the camera stands in the face of ${at === 'hero' ? 'the hero' : at.npcId || at.id}`;
    // (the hero has a shield and a bow on his back, the listener stands sideways to the picture)
    if (who !== 'hero' && covers(faceOf(g, 'hero'), c, f, heroSits(g), listener === 'hero' ? 0 : 0.18)) return `the hero covers ${name}`;
    for (const n of g.npcs.values()) if (n !== who && !n.gone && n.loaded && n.pos && covers(faceOf(g, n), c, f, false, n === listener ? 0 : 0.06)) return `${n.npcId || n.id} covers ${name}`;
  }
  const body = bodyFault(g, cam, who, f, name, nice, beasts); if (body) return body;
  const big = bigBefore(g, c, f, who, null, nice); if (big) return `the beast of ${big.npcId || big.id} covers ${name}`;
  if (hard && beasts) { const b = beastBefore(g, c, f); if (b) return `a ${b} covers ${name}`; }
  const ray = new THREE.Raycaster(), d = f.clone().sub(c), len = d.length(); ray.set(c, d.divideScalar(len)); ray.camera = cam; ray.near = 0; ray.far = Math.max(0.1, len - 0.35);
  if (hard) { ray.firstHitOnly = true; const T = ray.intersectObjects(thingMeshes(g), false); ray.firstHitOnly = false; if (T.length) { let o = T[0].object; const q = [...g.props.values()].find((x) => { for (let m = o; m; m = m.parent) if (m === x.obj) return true; return false; }); return `${q ? q.model : 'a thing'} covers ${name}`; } }
  const obj = (x) => (x === 'hero' ? g.c.hero.obj : x && x.obj), near = [...new Set([who, listener, ...[...g.npcs.values()].filter((n) => !n.gone && n.loaded && n.pos && n.obj && besides(faceOf(g, n), c, f) < 1.1)])].filter(Boolean);
  // (a long thing, a spear or a bow in his own hand, also close before his face; there a crown or an earring is no fault)
  const held = (x) => { const l = carried(obj(x)); if (!l.length) return false; ray.far = Math.max(0.1, len - 0.1); return ray.intersectObjects(l, false).some((h) => h.distance < len - 0.35 || longOne(h.object)); };
  if (hard) for (const x of near) if (held(x)) return `what ${x === 'hero' ? 'the hero' : x.npcId || x.id} carries covers ${name}`;
  if (nice && (coverN = cartBefore(g, cam, f)) > 1) return `a cart stands before ${name}`;
  const ground = hard ? g.world.heightAt(c, false) : null; if (ground !== null && ground !== undefined && c.y < ground + 0.15) return 'the camera is in the ground';
  if (hard && (!g.lineOfSight(c, f) || !g.lineOfSight(f, c))) return `a wall covers ${name}`;
  // (a spear held before the face: thin, so also a little to the left and right of the line)
  if (nice) for (const x of near) { const parts = carried(obj(x)); if (parts.length) for (const s of [-0.07, 0.07, -0.14, 0.14]) { const q = d.clone().multiplyScalar(len).add(V(-d.z, 0, d.x).multiplyScalar(s)); ray.set(c, q.normalize()); if (held(x)) return `what ${x === 'hero' ? 'the hero' : x.npcId || x.id} carries stands before the face of ${name}`; } }
  // (half his face or more of his breast behind somebody, or behind an arm)
  if (nice) { const [a, b] = hiddenOf(g, c, f, who); if (a >= HIDES[0] || b >= HIDES[1]) return `somebody hides ${name}`; }
  let cut = null; if (nice) coverN = 0;          // (all who are cut off are counted, the near ones more: where nothing better is found, the fewest and the farthest)
  if (nice) for (const n of ['hero', ...g.npcs.values()]) {
    if (n === who || (n !== 'hero' && (n.gone || !n.loaded || !n.pos))) continue;
    const h = faceOf(g, n), nearer = h.distanceTo(c) < f.distanceTo(c); if (h.distanceTo(f) > 7) continue;
    if (cutOff(g, cam, f, n)) { coverN += 30 / Math.max(1, h.distanceTo(c)); cut = cut || n; continue; }
    h.project(cam);
    // (a third one stands in the picture before him: backs in a row, and he small behind them)
    if (nearer) { if (n !== listener && h.z < 1 && Math.abs(h.x) < 0.7 && h.y > -0.8) return `${n === 'hero' ? 'the hero' : n.npcId || n.id} stands before ${name}`; continue; }
    if (Math.abs(h.x - p.x) < 0.1 && Math.abs(h.y - p.y) < 0.3) return `${n === 'hero' ? 'the hero' : n.npcId || n.id} looks out behind ${name}`;
  }
  if (cut) return `${cut === 'hero' ? 'the hero' : cut.npcId || cut.id} stands cut off before ${name}`;
  return null;
}
const SHOULDER_M = 3.2;          // further from the listener than this he is small behind his shoulder: then from before him
function* before(tight) { for (const a of [0.45, -0.45, 0.85, -0.85, 0, 1.25, -1.25]) for (const r of [1.9, 1.3]) yield { a, r, tight }; }          // (tight: a line that wants a close picture and has no room for it, between two tents: his face as large all the same, by the lens)
// the pictures to choose from, the best first
function* ways(g, speaker, listener, told, kind) {
  // who lies there (a dying king, Bhishma on the arrows): low beside his head, never along his legs, where one saw his cloth and a hand
  if (liesThere(speaker)) for (const [d, rise] of told ? [[2.4, 0.9], [1.6, 0.9]] : kind ? [[1.3, 0.55], [1.1, 0.95], [1.2, 1.4]] : [[1.9, 0.75], [1.3, 0.55], [1.1, 0.95], [1.2, 1.4]]) for (const a of [1.75, -1.75, 2.2, -2.2, 1.3, -1.3, 2.8, -2.8]) yield { a, r: d, rise, lies: true, close: !!kind };
  if (told) { for (const r of [3.2, 2.4]) for (const a of [0.6, -0.6, 1.05, -1.05, 0.2, 1.5, -1.5]) yield { a, r }; return; }
  if (kind === 'low') {
    // from the side where the sun stands behind him, as near to it as his face is still seen
    const s = g.c.looks && g.c.looks.sunDir, back = s ? wrap(Math.atan2(-s.x, -s.z) - yawOf(g, speaker)) : 0, a0 = Math.max(-0.8, Math.min(0.8, back));
    for (const d of [0, 0.25, -0.25, 0.5, -0.5]) yield { a: a0 + d, r: LOW_M, low: true };
  }
  // from the side, both in the picture: he who speaks turned to it, the other beside him
  if (kind === 'two' && listener) for (const side of [1, -1]) for (const up of [-0.12, 0.25]) yield { two: side, up };
  if (kind) for (const a of [0.42, -0.42, 0.75, -0.75, 0.1, 1.1, -1.1]) yield { a, r: CLOSE_M, close: true };
  const S = faceOf(g, speaker), L = listener && faceOf(g, listener);
  const far = L ? flat(S).distanceTo(flat(L)) : 9, over = L && far < 5 && Math.abs(S.y - L.y) < 1.4 && !(listener === 'hero' && heroSits(g));
  const first = far > SHOULDER_M || !!kind;
  if (over && first) yield* before(!!kind);
  if (over) for (const [side, up] of [[1, 0], [-1, 0], [1, 0.35], [-1, 0.35]]) yield { side, up };
  if (!over || !first) yield* before(!!kind);
  for (const a of [0.45, -0.45, 0, 1.1, -1.1]) yield { a, r: 1.7, rise: 0.8 };        // (people stand close round him on every side: over their heads)
  for (const [r, rise] of [[1.25, 0.3], [1.25, 0.75], [1.9, 1.5]]) for (const a of [0.2, -0.2, 0.65, -0.65, 1, -1, 1.4, -1.4]) yield { a, r, rise };        // (eleven at one gate: between them, or from high up)
}
function place(g, way, speaker, listener, told) {
  const S = faceOf(g, speaker), high = told ? 0.35 + Math.max(0, Math.min(0.9, faceOf(g, 'hero').y - S.y)) : 0.04;        // the teller's picture: from a little above, on one who lies there most of all
  if (way.two) {
    const L = faceOf(g, listener), m = S.clone().add(L).multiplyScalar(0.5), d = flat(L.clone().sub(S)), r = Math.max(2.1, d.length() * 1.7), out = V(-d.z, 0, d.x).normalize(), f = Math.sin(way.yaw) * out.x + Math.cos(way.yaw) * out.z;
    out.multiplyScalar((f < 0 ? -1 : 1) * way.two); m.lerp(S, 0.2);
    return { pos: m.clone().addScaledVector(out, r).addScaledVector(d.normalize(), 0.35).add(V(0, way.up, 0)), look: m.add(V(0, -0.32, 0)), fov: 42, over: S };
  }
  if (way.a !== undefined) {
    const y = way.yaw + way.a;
    if (way.low) return { pos: S.clone().add(V(Math.sin(y) * way.r, -1.1, Math.cos(y) * way.r)), look: S.clone().add(V(0, -0.3, 0)), fov: LOW_LENS, over: S };
    if (way.lies) return { pos: S.clone().add(V(Math.sin(y) * way.r, way.rise, Math.cos(y) * way.r)), look: S.clone().add(V(Math.sin(way.yaw) * 0.18, -0.02, Math.cos(way.yaw) * 0.18)), fov: way.close ? 42 : 0, over: S };
    if (way.close) return { pos: S.clone().add(V(Math.sin(y) * way.r, 0.03, Math.cos(y) * way.r)), look: S.clone().add(V(0, -0.13, 0)), fov: LENS, over: S };
    return { pos: S.clone().add(V(Math.sin(y) * way.r, high + (way.rise || 0), Math.cos(y) * way.r)), look: S.clone().add(V(0, -0.1, 0)), fov: way.tight ? 360 / Math.PI * Math.atan(Math.tan(LENS * Math.PI / 360) * CLOSE_M / way.r) : 0, over: S };
  }
  const L = faceOf(g, listener), d = flat(S.clone().sub(L)).normalize(), right = V(-d.z, 0, d.x);
  const low = Math.max(0, Math.min(1, (L.y - S.y - 0.3) / 0.5));      // he sits at the listener's feet: further out and higher, past the shoulder and the shield
  // (stands the speaker far back, in a big hall: a longer lens from the same place, he was small behind the shoulder)
  const pos = L.clone().addScaledVector(d, -0.95 - 0.15 * low).addScaledVector(right, way.side * (0.55 + 0.3 * low)).add(V(0, 0.12 + 0.25 * low + way.up, 0)), fov = Math.max(38, 360 / Math.PI * Math.atan(HEAD_M / (2 * S.distanceTo(pos) * HEAD_FAR)));
  return { pos, look: S.clone().add(V(0, -0.08, 0)), fov: fov < 55 ? fov : 0, over: L };        // over: from whom the camera is drawn in when a wall comes between (game.js camClear)
}
const lineOf = (g, w) => { const conv = w.e && g.def.dialogue.find((d) => d.id === w.e.conversation); return (conv && conv.lines[w.e.index]) || null; };
// this line shows a thing, a place or a hand, not the face of the one who speaks
export const showsThing = (g, w) => { const l = lineOf(g, w); return !!(l && (l.view || l.hand || (g.staged && w.e.key === 'd.ch01.test.9'))); };       // (Drona's "Shoot.": the bird in the tree is shown, game.js shot(); he stands behind the camera)
// a hand and what is in it, from close by (the line's "hand": his left, acts fist and palm), slowly closer
export function handShot(g, w) {
  const l = lineOf(g, w), n = l && l.hand && g.npcByMission(l.hand), b = n && n.rig && n.rig.bones && n.rig.bones['DEF-hand.L']; if (!b) return null;
  const p = b.getWorldPosition(V()), f = V(Math.sin(n.yaw), 0, Math.cos(n.yaw)); p.addScaledVector(f, 0.07); w.t0 = w.t0 || performance.now(); const k = Math.min(1, (performance.now() - w.t0) / 4000);
  w.handAt = w.handAt && w.handAt.distanceTo(p) < 0.4 ? w.handAt.lerp(p, 0.15) : p.clone();
  const from = (a, up) => w.handAt.clone().add(V(Math.sin(n.yaw + a) * 0.72, up, Math.cos(n.yaw + a) * 0.72).multiplyScalar(1.12 - 0.22 * k)), look = w.handAt.clone().add(V(0, 0.03, 0));
  // from the side where nobody sits between, nor in the camera: across the arm of the one who sits next to him first
  if (!w.hand) {
    let by = null; for (const x of g.npcs.values()) if (x !== n && !x.gone && x.loaded && x.pos && x.pos.distanceTo(n.pos) < 1.8 && (!by || x.pos.distanceTo(n.pos) < by.pos.distanceTo(n.pos))) by = x;
    const b = by && wrap(Math.atan2(by.pos.x - p.x, by.pos.z - p.z) - n.yaw), beside = by ? [Math.PI / 2, -Math.PI / 2, 2, -2].map((q) => wrap(b + q)).sort((q, r) => Math.abs(q) - Math.abs(r)).map((a) => [a, 0.72]) : [];
    w.hand = [...beside, ...[0.75, 0.3, 1.2, -0.1, -0.5, -0.9, 1.6].flatMap((a) => [[a, 0.52], [a, 0.8]])].find(([a, up]) => { const c = from(a, up); return ['hero', ...g.npcs.values()].every((x) => x === n || (x !== 'hero' && (x.gone || !x.loaded || !x.pos)) || clearOf(faceOf(g, x), c, look)) && open(g, c, look, 0.12); }) || [0.2, 1.05];
  }
  return { pos: from(...w.hand), look, fov: 34 };
}
// the trunk of somebody (his face given) is neither at the camera nor between it and what it looks at
function clearOf(f, c, at) { if (f.y < Math.min(c.y, at.y) - 0.1) return true; for (let i = 0; i < 5; i++) { const q = c.clone().lerp(at, i / 5); if (Math.hypot(q.x - f.x, q.z - f.z) < 0.42 - 0.03 * i) return false; } return true; }
// nothing stands between, also not a pillar a little beside the line (half: how far beside, in metres)
export function open(g, c, at, half) { const d = flat(at.clone().sub(c)).normalize(), side = V(-d.z, 0, d.x); return [0, -half, half].every((s) => g.lineOfSight(c.clone().addScaledVector(side, s * 0.4), at.clone().addScaledVector(side, s))); }
// a wide, a close, a low picture or one from the side for this line
function kindOf(g, w) {
  const line = lineOf(g, w); if (!line) return null;
  return line.shot ? (line.shot === 'wide' ? null : line.shot) : w.e.index % 3 ? 'close' : null;
}
const see = (g, cam, sh) => { cam.fov = lensOf(g, sh); cam.updateProjectionMatrix(); cam.position.copy(sh.pos); cam.lookAt(sh.look); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); return cam; };
let eye = null;
const beastNear = (g, who) => { const L = g.world.animals && g.world.animals.live, f = L && L.size && faceOf(g, who); return !!f && [...L.values()].some((a) => BEAST[a.id] && a.o.position.distanceTo(f) < FAR + 2); };
// (is no side good, then not the one where the lens stands in a head or in a beast)
const WORST = /^the camera stands in/;
// the best way to show a line: { way, fault }
// (no place without a fault: the one from which the most of him is seen)
const hides = (g, cam, who) => { const [a, b] = hiddenOf(g, cam.position, faceOf(g, who), who); return a * 1.5 + b * 0.5; };
function choose(g, w, speaker, listener, beasts) { memo = new Map(); faces = new Map(); try { return best(g, w, speaker, listener, beasts); } finally { memo = faces = null; } }
function best(g, w, speaker, listener, beasts) {
  let first = null, plain = null, kind, tried = 0;
  const kindAsked = w.speaker ? kindOf(g, w) : null; let cut = false;
  for (const way of ways(g, speaker, listener, !w.speaker, kindAsked)) {
    if (plain && plain.way.lies && !way.lies) break;
    const k = way.low ? 'low' : way.two ? 'two' : way.close ? 'close' : ''; if (plain && k !== kind && !(plain.ill > 4)) break; kind = k;       // (a close picture with a head behind his comes before a wide one without)
    way.yaw = yawOf(g, speaker); see(g, eye, place(g, way, speaker, listener, !w.speaker)); const fault = shotFault(g, eye, speaker, listener, false, beasts);
    if (!first || (fault && WORST.test(first.fault) && !WORST.test(fault))) first = { way, fault }; if (fault) continue;
    const less = shotFault(g, eye, speaker, listener, 'only', beasts), ill = !less ? 0 : /^a cart stands|fills the picture|stands cut off/.test(less) ? coverN : 1 + hides(g, eye, speaker);
    cut = cut || /stands cut off/.test(less || '');
    if (!less) { plain = { way, fault, good: true }; break; } if (++tried > CARTS_AT) break; if (!plain || plain.ill > ill) plain = { way, fault, ill };       // (carts, riders on every side: where the least of them is seen)
  }
  // (not for one who lies there: the grandsire's last words were spoken by his cloth and his soles)
  // (somebody is cut off beside him in every one of them, the player up on his car behind a king who sits: the close picture, if it is free of him)
  if (cut && plain && !plain.good && w.speaker && !kindAsked && !liesThere(speaker)) for (const a of [0.42, -0.42, 0.75, -0.75, 0.1, 1.1, -1.1, 1.4, -1.4]) { const way = { a, r: CLOSE_M, close: true, yaw: yawOf(g, speaker) }; see(g, eye, place(g, way, speaker, listener, false)); if (!shotFault(g, eye, speaker, listener, true, beasts)) return { way, fault: null }; }
  return plain || first;
}
// the picture for a line (w: speaker, listener); chosen once for a line, so it stands still; is none good, it is asked again
// a few times (his body had still to come, people had still to turn or to step aside)
const AGAIN_MS = 700, TRIES = 7, LOOKS = 5;
export function sceneShot(g, w) {
  const speaker = w.speaker || w.told, { listener } = w, now = performance.now();
  if (!w.way || (w.fault && w.again < TRIES && now - w.since > AGAIN_MS)) {
    eye = eye || g.camera.clone(); eye.aspect = g.camera.aspect;
    w.again = w.way ? (w.again || 0) + 1 : 0; w.since = now; g.shotPlans = (g.shotPlans || 0) + 1;
    // the beasts of the streets are asked too, once, as the picture is chosen (they walk on: it does not jump); do they stand
    // on every side, then the picture is the one it would be without them
    let first = choose(g, w, speaker, listener, true); w.beasts = true; if (first.fault && beastNear(g, speaker)) { first = choose(g, w, speaker, listener, false); w.beasts = false; }
    const rides = (x) => !!x && [...g.npcs.values()].some((n) => ridesOf(n) && (`${x} `.includes(`the beast of ${n.npcId || n.id} `) || x.startsWith(`${n.npcId || n.id} covers`)));          // (no side is good for a rider's sake: he goes)
    for (let i = 0, k = [...g.npcs.values()].some(ridesOf) ? 4 : 2; i < k && (!first.fault || rides(first.fault)) && !w.way && w.speaker; i++) { see(g, eye, place(g, first.way, speaker, listener, false)); if (!stepsBack(g, eye, speaker, listener, first.fault)) break; const next = choose(g, w, speaker, listener, w.beasts); if (!next.fault || first.fault) first = next; }
    if (!w.way || !first.fault) { w.way = first.way; w.fault = first.fault; }
    const ms = performance.now() - now; if (!g.shotWorst || ms > g.shotWorst.ms) g.shotWorst = { ms: Math.round(ms * 10) / 10, line: w.e ? `${w.e.conversation} ${w.e.index}` : '' };          // (the longest choice so far: the checks read it)
  }
  const p = place(g, w.way, speaker, listener, !w.speaker);
  // (he turned round to the other after the picture was chosen, or another stepped before him: his back spoke, or a skirt.
  // A good picture is looked at again a few times, and chosen anew when it is one no more)
  if (!w.fault && w.speaker && now - (w.seenAt ?? w.since) > AGAIN_MS && (w.looks || 0) < LOOKS) { w.looks = (w.looks || 0) + 1; w.seenAt = now; eye = eye || g.camera.clone(); eye.aspect = g.camera.aspect; see(g, eye, p); w.fault = shotFault(g, eye, speaker, listener, false, w.beasts !== false); }
  return p;
}
// how much more light the floor throws into the faces: more in a room (looked up once for a scene)
// how far the one the scene's camera looks at has the sun behind him: 0 (it stands behind the camera, or high) to 1
export function sunBehind(g) { const s = g.c.looks && g.c.looks.sunDir, c = g.camera; if (!s || !c || s.y < 0) return 0; const e = c.matrixWorld.elements, x = -e[8], z = -e[10], l = Math.hypot(x, z) || 1; return Math.max(0, Math.min(1, ((x * s.x + z * s.z) / l - 0.1) / 0.6)); }
const ROOM_FILL = 3.6;
export function roomFill(g) { const c = g.cine, who = c.who && (c.who.speaker || c.who.told); if (c.fill === undefined && who) c.fill = g.places && g.places.under && g.places.under(g.f0ToKm(who === 'hero' ? g.heroF0() : who.pos)) ? ROOM_FILL : 1; return c.fill || 1; }
// where the camera of a line stands in the end: drawn in when a wall comes between (camclear.js), but never into a face.
// (A dead man lay close under something: the camera was drawn in to 0.3 m and showed his teeth from within.)  With less room
// than that it takes the nearest other side of him, higher if it must, and keeps it while it is good
export function cameraAt(g, sh, w) {
  if (!sh.over) return sh.pos; const who = w.speaker || w.told, S = faceOf(g, who), far = sh.pos.clone(), p = camClear(g, sh.over, sh.pos.clone()), bad = (c) => headAt(g, c, who) || S.distanceTo(c) < NEAR_FACE - 0.01;
  if (!bad(p) && !w.fault) { w.aside = null; return p; }
  const d = far.clone().sub(S), a0 = Math.atan2(d.x, d.z), from = ([a, e, r]) => camClear(g, S, S.clone().add(V(Math.sin(a0 + a) * Math.cos(e), Math.sin(e), Math.cos(a0 + a) * Math.cos(e)).multiplyScalar(r))), good = (c) => !bad(c) && g.lineOfSight(S, c) && g.lineOfSight(c, S);
  if (!bad(p) && good(p)) { w.aside = null; return p; }
  if (w.aside && !w.aside.none) { const c = from(w.aside); if (good(c)) return c; w.aside = null; }
  if (!w.aside) for (const r of [1.9, 1.3]) for (const e of [0.05, 0.5, 0.95, 1.35]) for (const a of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.7, -2.7]) { const c = from([a, e, r]); if (good(c)) { w.aside = [a, e, r]; return c; } }
  // (shut in on every side: from outside, the wall's back is not drawn; asked once)
  w.aside = { none: true }; return !bad(p) ? p : bad(far) ? S.clone().addScaledVector(d.normalize(), 1.9) : far;
}
// the picture of a line as a camera, for the tests
export function shotCamera(g) { const sh = g.shot(); return sh && see(g, g.camera.clone(), sh); }

// a scene that shows nobody's face (Sanjaya tells of the armies): the walking camera stays behind the hero.  Is a trunk before
// it, or does it hang in a crown (a banyan filled the left third), it goes round to the side with the freest view, the least turn
export function freeBack(g) {
  // (the walking camera's true place: on a car or a horse it is further back and higher, main.js)
  const S = g.state, H = g.sceneOf(g.heroF0()).add(V(0, 1.55 + (S.camLift || 0), 0)), d = (S.camDist || 4.2) * (S.camFar || 1), e = S.camPitch ?? -0.25, air = airOf(g, H);
  const cost = (a) => { const y = S.camYaw + a, f = V(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)), c = H.clone().addScaledVector(f, -d); return (g.lineOfSight(H, c) ? 0 : 3) + air(c, f); };
  const now = cost(0); if (now < 0.2) return 0; let best = 0, least = now;
  for (const a of [0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 2.8, -2.8]) { const n = cost(a) + Math.abs(a) * 0.15; if (n < least - 0.1) { least = n; best = a; } }
  S.camYaw += best; return best;
}
// how much of trunks and leaves a picture from c the way f has close before it (near H): 0 = none
export function airOf(g, H, far = 2) {
  const F = g.world.land && g.world.land.flora, trunk = (p) => !!((F && F.treeAt && F.treeAt(p, 0.15)) || (g.solid && g.solid.trunkAt && g.solid.trunkAt(p, 0)));
  const near = new Set(); if (F && F.crowns) for (let i = -far; i <= far; i++) for (let j = -far; j <= far; j++) for (const c of F.crowns.get((Math.floor(H.x / 8) + i) * 4096 + Math.floor(H.z / 8) + j) || []) near.add(c);
  const leaves = (p) => { for (const c of near) if (Math.hypot(p.x - c.x, p.z - c.z) < c.rh && p.y > c.y - c.rv * 1.25 && p.y < c.y + c.rv) return true; return false; };       // (the drawn leaves hang lower than the crown's ellipsoid, a banyan's by more than a metre)
  return (c, f, len = 0) => { const side = V(f.z, 0, -f.x).normalize(); let n = leaves(c) ? 2 : 0;
    for (let t = 5.5; t < len - 1.5; t += 1.5) for (const k of [-0.2, 0, 0.2]) { const p = c.clone().addScaledVector(f, t).addScaledVector(side, k * t); if (leaves(p) || trunk(p)) n += 0.4; }          // (a wide picture: all the way to what it shows)
    for (const t of [0.4, 0.8, 1.3, 2, 3, 4.5]) for (const k of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) { const p = c.clone().addScaledVector(f, t).addScaledVector(side, k * t * 1.1); if (trunk(p)) n += 0.6 / Math.max(0.6, t); for (const up of [0, 0.35]) if (leaves(p.clone().add(V(0, up * t, 0)))) n += 0.12 / Math.max(0.6, t); } return n; };
}
// does the lens at c (scene) stand in a beast or a car
// a picture of one who stands on a car (big_scenes.js viewShot): a beast before him, or its back over a third of the picture
export function beastFills(g, c, look) { eye = eye || g.camera.clone(); eye.aspect = g.camera.aspect; see(g, eye, { pos: c, look }); return !!bodyFault(g, eye, null, look, '', true, true); }
export const inBeast = (g, c) => bodiesNear(g, c, null, true).some((a) => meets(a, c, V(0, 0, 0), LENS_IN) !== null);

// a line the teller speaks (nobody in the scene says it): the picture shows the one it is about, not the hero's back: who
// spoke last, else who speaks next, else who stands nearest; nobody near: the walking camera stays
export function toldOf(g, lines, index, ent) {
  const here = (x) => x && x !== 'hero' && x.loaded && !x.gone && flat(g.heroF0().sub(x.pos)).length() < 9;
  for (let i = index - 1; i >= 0; i--) { const x = ent(lines[i].speaker); if (here(x)) return x; }
  for (let i = index + 1; i < lines.length; i++) { const x = ent(lines[i].speaker); if (here(x)) return x; }
  let best = null, bd = 9;
  for (const n of g.npcs.values()) if (here(n) && !n.retired && !n.animalObj) { const d = flat(g.heroF0().sub(n.pos)).length(); if (d < bd) { bd = d; best = n; } }
  return best;
}

// whose picture it is: the one who speaks; while his body is still being read (a slow phone) the listener or who stands
// near, never the empty place, where a horse behind him seemed to speak
export function pictured(g, w) {
  if (!w || !w.speaker || w.speaker === 'hero' || w.speaker.loaded) return w;
  const l = w.listener; if (!w.till || !w.till.told) w.till = { speaker: null, listener: 'hero', e: w.e, told: l && l !== 'hero' && l.loaded && !l.gone && !l.animalObj ? l : toldOf(g, [], 0, () => null) };
  return w.till;
}

// whom the storyteller tells of, when his line's view names a person (no view_m: then the camera stands back, viewShot): his face,
// as when he spoke himself.  From 4 m back on the player's side it was the back of the player's own head
export function aboutOf(g, line) {
  const n = line && line.speaker === 'narrator' && line.view && !line.view_m ? g.npcByMission(line.view) : null;
  return n && n.pos && n.loaded && !n.gone && !n.arrowBed ? n : null;
}

// the one a line names when the mission's own lookup found nobody (a person sent home or kept for a later scene still
// stands there): any person of the mission with that id, not gone; else the nearest other person within 12 m of the
// hero (the line is spoken by someone near; the camera frames the two rather than the hero alone: doc 20 #10)
// Sanjaya, who tells the blind king of the war, and the suta who sings of it afterwards: the voices of the story.  Does
// neither stand in the mission, nobody near speaks for him: his line is told, over the picture of those it tells of
export const tellerOf = (id) => id === 'npc_sanjaya' || id === 'npc_o_w_singing_suta';
export function findPerson(g, id, hero) {
  if (!id || id === 'narrator' || id === 'hero') return null;
  let best = null, bd = 12; if (tellerOf(id)) hero = null;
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
// the hero has driven up so close that his horses' noses touch the one who speaks: there is no side to see him from.  The car
// (with the hero, if he stands on it) is some steps further back as the scene begins, if the ground behind it is free
const NOSE = 1.3;
export function carBack(g, n) {
  const M = g.c.heroControls && g.c.heroControls.mount, x = M && M.chariot; if (g.staged || !x || !x.pos || !n || n === 'hero' || !n.pos) return 0;
  const f = V(Math.sin(x.yaw || 0), 0, Math.cos(x.yaw || 0)), o = g.sceneOf(n.pos).sub(x.pos), ahead = o.x * f.x + o.z * f.z, side = Math.abs(o.x * f.z - o.z * f.x), need = 3.7 + NOSE - ahead;
  if (Math.abs(o.y) > 1.2 || side > PAIR_X + 0.5 || ahead < 1.2 || need < 0.1) return 0;
  const base = x.pos.clone(), rel = (d) => g.onGround(n.pos.clone().sub(o).addScaledVector(f, -d));
  // (free of walls, trunks and people; his own team and he himself do not count: game/solid.js would find the car in its own way)
  const S = g.solid && g.solid.on ? g.solid : null, open = (a) => Math.abs(a.y - n.pos.y) < 1.2 && (S ? S.clearAt(g.sceneOf(a), { r: 0.9, self: x, people: false }) : flat(g.free(a.clone(), 1, 0.9)).distanceTo(flat(a)) < 0.1) && [...g.npcs.values()].every((m) => m === n || m.gone || !m.pos || flat(m.pos).distanceTo(flat(a)) > 1.1);
  for (const d of [need, need * 0.66, need * 0.33]) {
    const q = rel(d); if (![d * 0.5 + 0.9, d + 0.9].every((k) => open(rel(k)))) continue;
    x.pos.copy(g.sceneOf(q)); x.speed = 0; if (M.driving) { g.state.pos.add(x.pos).sub(base); g.state.speed = 0; } if (g.cine) g.cine.stay = n; return d;
  }
  return 0;
}
// two others on one spot as well: Kunti stood in Karna, who sat at his prayer.  The one who stands takes the step, not into
// the water, first to a place before the other
export function stepApartTwo(g, a, b) {
  if (g.staged || !a || !b || a === 'hero' || b === 'hero' || a === b || !a.pos || !b.pos || flat(a.pos).distanceTo(flat(b.pos)) > 0.85 || Math.abs(a.pos.y - b.pos.y) > 1.2) return;
  const still = (n) => !!(n.mountObj || n.arrowBed || n.rideOn || liesThere(n)), up = (n) => (still(n) ? -9 : faceOf(g, n).y - g.sceneOf(n.pos).y), n = up(a) > up(b) ? a : b, o = n === a ? b : a; if (still(n)) return;
  for (const k of [0.5, -0.5, 1, -1, 0, 1.6, -1.6, 2.4, -2.4]) {
    const y = (o.yaw || 0) + k, to = g.onGround(o.pos.clone().add(V(Math.sin(y) * 1.45, 0, Math.cos(y) * 1.45))), free = g.onGround(g.free(to.clone(), 1, 0.35)); if (flat(free).distanceTo(flat(to)) > 0.1 || Math.abs(to.y - o.pos.y) > 0.6 || (to.y < WATER_Y - 0.1 && to.y < o.pos.y - 0.05)) continue;
    g.placeNpc(n, to); n.home = to.clone(); return;
  }
}
