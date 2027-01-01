// What the hero carries and holds (doc 08 C5.2, C5.6, C5.7; doc 10 C4): fists, the copper sword at the waist, one long
// thing on the back (the bow with its quiver, or the spear, or the mace), the hide shield; the horse carries the other
// long weapons.  The weapon wheel shows what he carries now (and what the horse carries when it stands close).  The
// weapons are small made meshes (one draw each, one shared material: colours at the corners, over them one picture made in code, render/gear_picture.js):
// no new asset files.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { holdMesh } from '../../render/held.js';
import { RQ } from '../../render/quality.js';
import { CELL, FACE_M, PLAIN_L, gearPicture, into } from '../../render/gear_picture.js';
import { MOVES } from './body.js';

// doc 08 C5.2 (light / heavy damage, reach m, seconds a light strike, bala light / heavy), C5.7; the foes' health is doc
// 08 C14.1's (tactics.js: a bandit 70, four cuts of the sword).  PREVIEW: the fists strike 12 / 24, not 4 / 10: bare
// fists against a man of 70-100 took 20 to 30 blows (a play-tester's 32 blows downed no one); now six or seven
export const WEAPONS = {
  fists: { id: 'fists', kind: 'melee', dmg: [12, 24], reach: 0.95, speed: 0.45, bala: [4, 10], lethal: false, moves: ['jabR', 'jabL', 'hook'], heavy: 'hook', guard: 'guardFists', ready: 'readyFists', oneHand: false },
  sword: { id: 'sword', item: 'item_sword_copper', slot: 'waist', kind: 'melee', dmg: [20, 34], reach: 1.25, speed: 0.55, bala: [8, 18], lethal: true, moves: ['cut', 'cut', 'thrust'], heavy: 'chop', guard: 'guardBlade', ready: 'readyBlade', oneHand: true },
  mace: { id: 'mace', item: 'item_mace', slot: 'back', kind: 'melee', dmg: [30, 55], reach: 1.4, speed: 0.9, bala: [12, 26], lethal: true, moves: ['cut', 'chop'], heavy: 'smash', guard: 'guardStaff', ready: 'readyStaff', breaksBlock: true, oneHand: false },
  spear: { id: 'spear', item: 'item_spear', slot: 'back', kind: 'melee', dmg: [26, 38], reach: 2.4, speed: 0.7, bala: [9, 20], lethal: true, moves: ['thrust', 'thrust'], heavy: 'sweep', guard: 'guardStaff', ready: 'readyStaff', oneHand: true },
  bow: { id: 'bow', item: 'item_practice_bow', slot: 'back', kind: 'bow' },
  // the small ones of Bhanu and Vasanti (heroes_rules.js KIT; the numbers of items.json)
  dagger: { id: 'dagger', item: 'item_dagger', slot: 'belt', kind: 'melee', dmg: [14, 24], reach: 0.9, speed: 0.4, bala: [5, 12], lethal: true, moves: ['stab', 'cut', 'stab'], heavy: 'chop', guard: 'guardBlade', ready: 'readyBlade', oneHand: true },
  goad: { id: 'goad', item: 'item_goad', slot: 'belt', kind: 'melee', dmg: [6, 12], reach: 1.5, speed: 0.5, bala: [5, 10], lethal: false, moves: ['cut', 'cut'], heavy: 'chop', guard: 'guardBlade', ready: 'readyBlade', oneHand: true },
};
// a short thrust with one hand (the spear's takes both)
MOVES.stab = [[0, MOVES.readyBlade], [0.32, { armR: [0.4, -0.45, -0.5, 0.05, 0.1, 1, 1], blade: [0, 0.15, 1, 1], spine: [-0.3, 0, 0] }],
  [0.58, { armR: [0.05, -0.1, 1, 0, 0, 1, 1], blade: [0, 0.05, 1, 1], spine: [0.35, 0.12, 0] }], [1, MOVES.readyBlade]];
export const POOR = /^(farmer|townsman|merchant)$/;          // clothes in which nobody carries a shield
export const WHEEL_ORDER = ['fists', 'sword', 'dagger', 'goad', 'bow', 'spear', 'mace', 'shield'];
const LONG = ['bow', 'spear', 'mace'];

// ---- meshes (built along +y from the grip; the hand holds the origin)
const col = (hex) => new THREE.Color(hex);
function paint(g, c) {
  const n = g.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const prep = (g) => { const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) x.deleteAttribute(k); return x; };
const part = (g, c, m, cell) => { if (m) g.applyMatrix4(m); return paint(into(prep(g), cell || MADE_OF[c] || 'LEATHER'), col(c).multiplyScalar(1 / PLAIN_L)); };
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
let MAT = null;
function material() {
  if (!MAT) MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.25, map: gearPicture(), name: 'hero_weapons' });
  return MAT;
}
// (the phone tier: no sun shadow of these small things, each would be one more draw in the shadow map)
function mesh(parts, name) { const m = new THREE.Mesh(mergeGeometries(parts, false), material()); m.name = name; m.castShadow = !RQ.phone; m.frustumCulled = false; return holdMesh(m); }

const COPPER = 0xa0643a, WOOD = 0x5a3b22, GRIP = 0x2e1c10, IRON = 0x55524e, HIDE = 0x8a6a45, CANE = 0x9c7d4d, BAMBOO = 0x9b8452;
const MADE_OF = { [COPPER]: 'METAL', [IRON]: 'METAL', [WOOD]: 'WOOD', [BAMBOO]: 'WOOD', [CANE]: 'WOOD', [GRIP]: 'LEATHER' };
// one side of a round hide.  The front is the picture's: hair, painted rings, studs, lacing; the back is bare leather.  It was a colour at each corner of a net of 26 by 8: a brown blur,
// with the rim of a 20-sided nut.  (The light falls on it as on a hide that bulges a little)
function hide(z, back) {
  const g = prep(new THREE.CircleGeometry(0.32, 40)), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, [u, v, w, h] = CELL.FACE;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), n = new THREE.Vector3(x * 1.1, y * 1.1, 1).normalize(); N.setXYZ(i, n.x, n.y, n.z);
    if (!back) U.setXY(i, u + w * (0.5 + x / (2 * FACE_M)), v + h * (0.5 + y / (2 * FACE_M)));
  }
  if (back) { into(g, 'LEATHER'); g.rotateY(Math.PI); }
  return paint(g, back ? new THREE.Color(0.11, 0.07, 0.04) : new THREE.Color(1, 1, 1)).translate(0, 0, z);
}
// the hoop: a cane wound round with strips, 8 mm each
function hoop() {
  const g = prep(new THREE.TorusGeometry(0.32, 0.015, 6, 40)), U = g.attributes.uv;
  for (let i = 0; i < U.count; i += 6) { let lo = 1; for (let j = i; j < i + 6; j++) lo = Math.min(lo, U.getX(j)); for (let j = i; j < i + 6; j++) U.setXY(j, U.getY(j), (U.getX(j) - lo) * 40 * 0.4); }
  return paint(into(g, 'CANE'), col(CANE).multiplyScalar(1 / PLAIN_L)).translate(0, 0, 0.008);
}
export function makeWeaponMesh(id) {
  if (id === 'sword') {
    // a straight copper sword (doc 08 C5.2, item_sword_copper): leather grip, a small guard, a leaf blade with a point
    const blade = new THREE.CylinderGeometry(0.004, 0.024, 0.62, 4, 1); blade.scale(1, 1, 0.25);
    return mesh([part(new THREE.CylinderGeometry(0.016, 0.018, 0.13, 6), GRIP, M(0, 0, 0)), part(new THREE.SphereGeometry(0.024, 6, 4), COPPER, M(0, -0.075, 0)),
      part(new THREE.BoxGeometry(0.11, 0.022, 0.035), COPPER, M(0, 0.075, 0)), part(blade, COPPER, M(0, 0.39, 0, 0, Math.PI / 4))], 'weapon_sword');
  }
  if (id === 'mace') {
    // gada: a wooden shaft with an iron-banded round head
    return mesh([part(new THREE.CylinderGeometry(0.02, 0.024, 0.95, 7), WOOD, M(0, 0.3, 0)), part(new THREE.SphereGeometry(0.11, 10, 8), IRON, M(0, 0.82, 0)),
      part(new THREE.TorusGeometry(0.11, 0.012, 4, 12), COPPER, M(0, 0.82, 0, Math.PI / 2)), part(new THREE.ConeGeometry(0.03, 0.06, 6), IRON, M(0, 0.95, 0)),
      part(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 7), COPPER, M(0, -0.18, 0))], 'weapon_mace');
  }
  if (id === 'spear') {
    // shakti: a long bamboo shaft and an iron leaf head
    const head = new THREE.CylinderGeometry(0.002, 0.03, 0.24, 4, 1); head.scale(1, 1, 0.3);
    return mesh([part(new THREE.CylinderGeometry(0.016, 0.018, 2.2, 6), BAMBOO, M(0, 0.55, 0)), part(head, IRON, M(0, 1.77, 0, 0, Math.PI / 4)),
      part(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 6), IRON, M(0, 1.64, 0)), part(new THREE.ConeGeometry(0.02, 0.06, 6), IRON, M(0, -0.58, 0, Math.PI))], 'weapon_spear');
  }
  if (id === 'shield') {
    // hide stretched on a cane hoop, a wooden boss; held on the forearm, the face along +z
    return mesh([hide(0.0125), hide(-0.0125, true), part(new THREE.CylinderGeometry(0.32, 0.32, 0.025, 24, 1, true), GRIP, M(0, 0, 0, Math.PI / 2)), hoop(),
      part(new THREE.SphereGeometry(0.06, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), WOOD, M(0, 0, 0.01, Math.PI / 2))], 'weapon_shield');
  }
  if (id === 'scabbard') {
    return mesh([part(new THREE.CylinderGeometry(0.02, 0.03, 0.66, 6), 0x3a2414, M(0, -0.33, 0)), part(new THREE.CylinderGeometry(0.016, 0.018, 0.13, 6), GRIP, M(0, 0.07, 0)),
      part(new THREE.BoxGeometry(0.1, 0.02, 0.03), COPPER, M(0, 0.005, 0))], 'weapon_scabbard');
  }
  if (id === 'scabbard_empty') return mesh([part(new THREE.CylinderGeometry(0.02, 0.03, 0.66, 6), 0x3a2414, M(0, -0.33, 0)), part(new THREE.TorusGeometry(0.03, 0.008, 3, 8), COPPER, M(0, 0, 0, Math.PI / 2))], 'weapon_scabbard');
  if (id === 'dagger') {
    const blade = new THREE.CylinderGeometry(0.003, 0.02, 0.24, 4, 1); blade.scale(1, 1, 0.25);
    return mesh([part(new THREE.CylinderGeometry(0.013, 0.015, 0.11, 6), GRIP, M(0, 0, 0)), part(new THREE.SphereGeometry(0.018, 6, 4), COPPER, M(0, -0.06, 0)),
      part(new THREE.BoxGeometry(0.06, 0.014, 0.024), COPPER, M(0, 0.06, 0)), part(blade, IRON, M(0, 0.185, 0, 0, Math.PI / 4))], 'weapon_dagger');
  }
  if (id === 'goad') {
    // the driver's goad: a cane stick with an iron point and a small hook, the whip's thong wound round it
    return mesh([part(new THREE.CylinderGeometry(0.009, 0.013, 0.95, 6), CANE, M(0, 0.32, 0)), part(new THREE.ConeGeometry(0.012, 0.07, 6), IRON, M(0, 0.83, 0)),
      part(new THREE.TorusGeometry(0.03, 0.006, 4, 8, Math.PI * 1.2), IRON, M(0.03, 0.77, 0, 0, 0, -0.6)), part(new THREE.TorusGeometry(0.017, 0.006, 4, 8), GRIP, M(0, 0.1, 0, Math.PI / 2)),
      part(new THREE.TorusGeometry(0.017, 0.006, 4, 8), GRIP, M(0, 0.13, 0, Math.PI / 2)), part(new THREE.CylinderGeometry(0.015, 0.016, 0.14, 6), GRIP, M(0, 0, 0))], 'weapon_goad');
  }
  if (id === 'stone') return mesh([part(new THREE.DodecahedronGeometry(0.06, 0), 0x6e675c)], 'stone');
  if (id === 'pot') return mesh([part(new THREE.SphereGeometry(0.13, 10, 7), 0x8c4a2a, M(0, 0.12, 0, 0, 0, 0)), part(new THREE.CylinderGeometry(0.06, 0.08, 0.06, 10), 0x7a3e22, M(0, 0.26, 0))], 'pot');
  return null;
}

// In the hand: the socket bones of the character (socket_hand_R, socket_back) carry the weapons.  The grip turn of each
// weapon in the hand socket, tuned on the built rig (the blade forward and up from the fist).
// The socket's +x is the thumb side of the fist, +y runs along the fingers: a weapon held in the fist points along
// +x (up from the fist when the arm hangs); at the moment of a strike the wrist turns it toward +y (out along the arm).
const THUMB = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2));
const ALONG = new THREE.Quaternion();
const HAND = { sword: [0, 0, -Math.PI / 2], mace: [0, 0, -Math.PI / 2], spear: [0, 0, -Math.PI / 2], dagger: [0, 0, -Math.PI / 2], goad: [0, 0, -Math.PI / 2], stone: [0, 0, 0], pot: [0, 0, 0] };

// What hangs on the body goes with it: a frame in the hero's object that stands still while he stands upright and moves as
// the bone moves from there.  So a place given for a standing man is right when he sits, kneels, bows, rolls or lies.
// (It hung at a standing man's height: he sat down and his shield stayed in the air over his head.)
const HANGS = { back: ['DEF-spine.002', 'DEF-spine.003', 'DEF-spine.001'], waist: ['DEF-spine', 'DEF-spine.001'] };
const SHIELD_R = 0.34;                    // m: the shield's half height
const _rest = new THREE.Matrix4(), _obj = new THREE.Matrix4();
// The bow on the back (it is part of the body: the bone prop_bow, which the clips of the bow take to the hand).  The body's maker
// hung it with its belly straight out behind, 20 cm, and the shield hung in the middle of it: the bow went through the shield.
// It lies flat now, outside the quiver and inside the shield: the grip's place (m, on the standing body of the Sainik), and how it is
// turned: along +y to the upper tip, over the left shoulder, along -z to the string, and x out of the back.
const BOW_AT = [-0.158, 1.3, -0.216], BOW_TURN = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.407, 0.914, 0).normalize(), new THREE.Vector3(-0.914, 0.407, 0).normalize()));
const BACK_Z = { shield: -0.246, long: -0.218 };          // (the shield outside the bow; a spear or a mace there in the bow's place)
const _bow = new THREE.Matrix4(), _put = new THREE.Matrix4(), _bp = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bs = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
function restInverse(rig, bone) {         // of the bone, in the standing body (riding.js restOf)
  let m = null; rig.root.traverse((o) => { if (m || !o.isSkinnedMesh) return; const i = o.skeleton.bones.indexOf(bone); if (i >= 0) m = o.skeleton.boneInverses[i]; }); return m;
}

export class Weapons {
  constructor(h) {
    this.h = h;
    // the preview's outfit of the Sainik (doc 08 C5.6): bow on the back, sword at the waist, shield; spear and mace on the horse
    this.back = 'bow'; this.waist = 'sword'; this.hasShield = true; this.horseCarries = ['spear', 'mace'];
    this.selected = 'sword'; this.drawn = false; this.shieldOn = false;
    this.own = []; this.hidden = false; this.size = 1;        // the small ones at the waist, kept out of sight, the body's height against the Sainik's (heroes.js)
    this.arrows = 24;
    this.meshes = {}; this.attached = {};
    this.wheel = null;          // { open, pick, at }
  }
  init() {
    const rig = this.h.hero.rig;
    this.hand = rig.bones.socket_hand_R || rig.bones['DEF-hand.R'];
    this.handL = rig.bones.socket_hand_L || rig.bones['DEF-hand.L'];
    this.backBone = rig.bones.socket_back || rig.bones['DEF-spine.003'];
    this.hips = rig.bones['DEF-spine'] || rig.root;
    this.bowMeshes = []; rig.root.traverse((o) => { if (o.isMesh && /^(bow|arrow)$/.test(o.name)) this.bowMeshes.push(o); });
    this.arrowMeshes = []; rig.root.traverse((o) => { if (o.isMesh && /^(arrow$|quiver_(arrow|fl))/.test(o.name)) this.arrowMeshes.push(o); });
    this.quiverMeshes = []; rig.root.traverse((o) => { if (o.isMesh && /^quiver(?!_(arrow|fl))/.test(o.name)) this.quiverMeshes.push(o); });
    this.refresh();
  }
  get current() { return this.drawn ? this.selected : 'fists'; }
  get def() { return WEAPONS[this.current] || WEAPONS.fists; }
  get melee() { return this.def.kind === 'melee'; }
  get bowReady() { return this.drawn && this.selected === 'bow'; }
  carried(id) { return id === 'fists' || (id === 'shield' ? this.hasShield : id === this.waist || id === this.back || this.own.includes(id)); }
  // the blade he draws by himself
  get main() { return this.waist === 'sword' ? 'sword' : this.own.includes('dagger') ? 'dagger' : this.own[0] || 'fists'; }
  onHorse(id) { return this.horseCarries.includes(id); }

  // ---- the wheel (doc 11 C12: hold the weapon button; time slows to 20%)
  wheelItems() {
    const horseNear = this.h.mount.horseNear(6);
    // the Sainik's wheel shows every place of his outfit, the others' what they have
    return WHEEL_ORDER.filter((id) => this.carried(id) || this.onHorse(id) || (!this.own.length && id !== 'dagger' && id !== 'goad')).map((id) => ({ id, carried: this.carried(id), onHorse: this.onHorse(id), can: this.carried(id) || (this.onHorse(id) && horseNear),
      current: id === 'shield' ? this.shieldOn : (this.drawn ? this.selected : 'fists') === id }));
  }
  choose(id) {
    if (this.h.moves.swim) { this.h.say('no_weapons_water'); return false; }
    if (id === 'shield') { if (!this.hasShield) return false; this.shieldOn = !this.shieldOn; if (this.shieldOn && this.selected === 'bow') this.selected = this.main; this.refresh(); this.h.say(this.shieldOn ? 'shield_on' : 'shield_off', 1.2); return true; }
    if (id === 'fists') { this.drawn = false; this.refresh(); return true; }
    if (!this.carried(id)) {
      if (!this.onHorse(id)) return false;
      if (!this.h.mount.horseNear(6)) { this.h.say('call_horse_first', 2); return false; }
      // take it from the horse: the long thing on the back goes onto the horse
      this.horseCarries = this.horseCarries.filter((x) => x !== id).concat(this.back || []);
      this.back = id;
    }
    this.selected = id; this.drawn = true;
    if (id === 'bow') this.shieldOn = false;               // no bow while the shield is on the arm (C5.7)
    if (WEAPONS[id] && WEAPONS[id].oneHand === false) this.shieldOn = false;
    this.refresh(); this.h.audioDraw(id);
    return true;
  }
  toggleDraw() {
    if (this.h.moves.swim) { this.h.say('no_weapons_water'); return; }
    this.drawn = !this.drawn; if (this.drawn && (this.selected === 'fists' || !this.carried(this.selected))) this.selected = this.main;
    if (this.selected === 'fists') this.drawn = false;
    this.refresh(); this.h.audioDraw(this.drawn ? this.selected : null);
    if (!this.drawn) this.h.say('holstered', 1);
  }
  // among farmers as a farmer (the mission's outfit, POOR): his shield, bow and sword are under his cloth until he draws.  "Go to Ekachakra, dressed as a
  // farmer", and he went there with a shield on his back
  dress(outfit) { const p = POOR.test(outfit || ''); if (p !== !!this.poor) { this.poor = p; this.refresh(); } if (p && !this.drawn) for (const L of [this.bowMeshes, this.quiverMeshes, this.arrowMeshes]) for (const m of L || []) m.visible = false; }          // (a talk with a picture of its own puts them back)
  holster() { if (this.drawn) { this.drawn = false; this.refresh(); } }

  // off the body that goes (heroes.js): nothing of the weapons hangs on its bones any more
  letGo() { for (const k of Object.keys(this.attached)) this.put(k, null); this.hand = null; }
  // the meshes where they belong now: in the hand, at the waist, on the back, the shield on the arm or the back
  get(id) { if (!this.meshes[id]) this.meshes[id] = makeWeaponMesh(id); return this.meshes[id]; }
  put(key, id, bone, pos, rot, scaleFix = true) {
    const cur = this.attached[key];
    if (cur && cur.id === id && cur.bone === bone) return;
    if (cur && cur.mesh.parent === cur.bone) cur.bone.remove(cur.mesh);        // (gone to the hand from the back or the belt: it stays there)
    this.attached[key] = null;
    if (!id || !bone) return;
    const m = this.get(id); if (!m) return;
    bone.add(m);
    m.position.set(...pos); m.rotation.set(...rot);
    if (scaleFix) { bone.updateWorldMatrix(true, false); const s = new THREE.Vector3(); bone.getWorldScale(s); m.scale.setScalar(1 / Math.max(1e-3, s.x)); } else m.scale.setScalar(1);
    this.attached[key] = { id, bone, mesh: m };
  }
  // the wrist: 0 = the weapon up from the fist, 1 = out along the arm (strikes, the spear's thrust)
  setTilt(k) {
    const a = this.attached.hand; if (!a || !WEAPONS[a.id]) return;
    a.mesh.quaternion.slerpQuaternions(THUMB, ALONG, Math.max(0, Math.min(1, k)));
  }
  // the shield on the forearm faces forward (and a little out), whatever the arm's bones do
  orientShield(obj, up) {
    const a = this.attached.shield; if (!a || a.bone !== this.handL) return;
    const q = obj.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(up ? -0.1 : 0.15, up ? -0.35 : 0.5, 0)));
    const pq = a.bone.getWorldQuaternion(new THREE.Quaternion());
    a.mesh.quaternion.copy(pq.invert().multiply(q));
  }
  frameOf(key) {
    const F = this.frames || (this.frames = {}); let g = F[key];
    if (!g) { g = F[key] = new THREE.Group(); g.name = 'hangs_' + key; g.matrixAutoUpdate = false; }
    if (g.parent !== this.h.hero.obj) this.h.hero.obj.add(g);
    return g;
  }
  // every frame, after the pose (hero.js)
  follow() {
    { const R = this.h.game && this.h.game.runner, c = R && R.busy && R.ctx, P = c && c.def && c.def.player; this.dress(P && P.start_as !== 'hero' ? P.outfit : null); }
    if ((this.arrows > 0) !== this.arrowsShown) this.showArrows();
    const obj = this.h.hero.obj, rig = this.h.hero.rig; if (!this.frames || !rig || !rig.bones) return;
    obj.updateWorldMatrix(true, false); _obj.copy(obj.matrixWorld).invert();
    for (const key in this.frames) {
      const g = this.frames[key]; if (!g.children.length && key !== 'back') continue;
      if (g.userData.rig !== rig) { g.userData.rig = rig; const b = g.userData.bone = HANGS[key].map((n) => rig.bones[n]).find(Boolean) || null; g.userData.inv = b && restInverse(rig, b); }
      const { bone, inv } = g.userData; if (!bone || !inv) { g.matrix.identity(); g.matrixWorldNeedsUpdate = true; continue; }
      bone.updateWorldMatrix(true, false); const s = rig.root.scale;
      _rest.makeScale(s.x, s.y, s.z).setPosition(0, -rig.footY, 0).invert();                       // the standing body in the hero's object
      g.matrix.copy(_obj).multiply(bone.matrixWorld).multiply(inv).multiply(_rest); g.matrixWorldNeedsUpdate = true;
      // he sits on the ground: the shield stands on it behind him, not half in it
      const a = this.attached.shield, e = g.matrix.elements;
      if (a && a.bone === g && e[5] > 0.8) { const p = a.mesh.position, y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]; if (y < SHIELD_R) e[13] += SHIELD_R - y; }
      if (key === 'back') this.layBow(g, rig);
    }
  }
  // The bow on the back lies flat under the shield (BOW_AT); as a clip takes it to the hand (it goes from its place there) it is the clip's.
  layBow(g, rig) {
    const b = rig.bones.prop_bow; if (!b || !b.parent) return; let u = b.userData.back;
    if (!u) { const m = restInverse(rig, b), n = restInverse(rig, b.parent); if (!m || !n) return; _bow.copy(n).multiply(_put.copy(m).invert()).decompose(_bp, _bq, _bs); u = b.userData.back = { p: _bp.clone(), q: _bq.clone(), was: _bp.clone(), wasQ: _bq.clone(), set: _bp.clone(), setQ: _bq.clone() }; }
    // (the mixer writes a bone only when its value is another than the last time: where it left ours, the clip's own is the one before)
    if (!(b.position.equals(u.set) && b.quaternion.equals(u.setQ))) { u.was.copy(b.position); u.wasQ.copy(b.quaternion); }
    const off = u.was.distanceTo(u.p), k = this.back !== 'bow' ? 0 : 1 - Math.min(1, Math.max(0, off - 0.04) / 0.2);
    b.position.copy(u.was); b.quaternion.copy(u.wasQ);
    if (k > 0) {
      const s = this.size, up = this.h.mount && this.h.mount.riding ? 0.15 : 0; b.parent.updateWorldMatrix(true, false);
      // (on a horse a little higher: its lower end was in the saddle cloth)
      _bow.copy(b.parent.matrixWorld).invert().multiply(this.h.hero.obj.matrixWorld).multiply(g.matrix).multiply(_put.compose(_bp.set(BOW_AT[0] * s, (BOW_AT[1] + up) * s, BOW_AT[2] * s), BOW_TURN, ONE)).decompose(_bp, _bq, _bs);
      b.position.lerp(_bp, k); b.quaternion.slerp(_bq, k);
    }
    u.set.copy(b.position); u.setQ.copy(b.quaternion); b.updateMatrixWorld(true);
  }
  // the arrows in the quiver: none when he has none left
  showArrows() { this.arrowsShown = this.arrows > 0; for (const m of this.arrowMeshes || []) m.visible = this.arrowsShown && !(this.poor && !this.drawn) && (m.name !== 'arrow' || this.back === 'bow'); }
  // how far the shield on the back is from the back (m), for the tests
  shieldOff() {
    const a = this.attached.shield, g = this.frames && this.frames.back, b = g && g.userData.bone; if (!a || a.bone !== g || !b) return null;
    a.mesh.updateWorldMatrix(true, false); const p = new THREE.Vector3().setFromMatrixPosition(a.mesh.matrixWorld); return +p.distanceTo(new THREE.Vector3().setFromMatrixPosition(b.matrixWorld)).toFixed(2);
  }
  handMesh() { const a = this.attached.hand; return a ? a.mesh : null; }
  refresh() {
    const h = this.h; if (!this.hand) return;
    const inHand = this.drawn && WEAPONS[this.selected] && WEAPONS[this.selected].kind === 'melee' ? this.selected : null;
    const carry = h.carry && h.carry.held ? h.carry.held.kind : null;
    const k = this.size, at = (x, y, z) => [x * k, y * k, z * k];
    this.put('hand', carry || inHand, this.hand, [0, 0, 0], HAND[carry || inHand] || [0, 0, 0]);
    // the waist: the scabbard on the left hip, the hilt in it unless the sword is drawn
    this.put('waist', this.waist === 'sword' ? (inHand === 'sword' ? 'scabbard_empty' : 'scabbard') : null, this.frameOf('waist'), at(0.17, 0.98, 0.02), [0.25, 0, -0.35], false);
    // the small ones: the dagger at the right hip, the goad through the sash at the back (a hidden dagger is not seen)
    for (const id of ['dagger', 'goad']) this.put('belt_' + id, this.own.includes(id) && inHand !== id && !(id === 'dagger' && this.hidden) ? id : null, this.frameOf('waist'), id === 'dagger' ? at(-0.16, 1.02, 0.05) : at(-0.2, 0.86, -0.15), id === 'dagger' ? [2.75, 0, 0.25] : [0.05, 0, -0.55], false);
    // the back: a spear or mace across the back (the bow is part of the character and shows only while it is carried)
    const backThing = this.back !== 'bow' && inHand !== this.back ? this.back : null;
    this.put('back', backThing, this.frameOf('back'), at(0.05, 1.25, BACK_Z.long), [0, 0, backThing === 'spear' ? 0.55 : 0.5], false);
    const poor = this.poor && !this.drawn; for (const k of ['back', 'waist']) if (this.frames && this.frames[k]) this.frames[k].visible = !poor;
    for (const m of this.bowMeshes) m.visible = this.back === 'bow' && !poor;
    for (const m of this.quiverMeshes || []) m.visible = !poor;
    this.showArrows();
    // the shield: on the left forearm when on, else on the back (doc 08 C5.7)
    const shieldArm = this.hasShield && this.shieldOn && this.drawn && this.selected !== 'bow';
    if (this.hasShield) this.put('shield', 'shield', shieldArm ? this.handL : this.frameOf('back'), shieldArm ? [0, 0.02, 0.04] : at(0.1, 1.05, BACK_Z.shield), shieldArm ? [0, 0, 0] : [0, Math.PI, 0], shieldArm);
    else this.put('shield', null);
    if (h.mount) h.mount.loadHorse && h.mount.loadHorse(this.horseCarries);
  }
}
