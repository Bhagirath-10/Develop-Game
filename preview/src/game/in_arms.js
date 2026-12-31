// What he is to bring somewhere is seen on him.  72 of the 96 deliver goals had him walk there with empty hands: the arrows for
// Karna, the water for the king, the fodder for the horses were only a line on the screen.  Here he has it in his arms, as with the
// jars that are loaded by hand (loads.js), and nothing else changes: he runs and rides as before, no button is new.
//   - in his arms while he walks and runs; beside his feet while a scene plays or he works with his hands; tied on his back while he
//     fights, swims, climbs or creeps; before him in the saddle and on the floor of the chariot.
//   - brought to a place it lies there for a while; given to a person it is gone.
// Who is carried over the shoulder is bearing.js; the bows of the first day and the standard are game.js onItems.
// One mesh of a few hundred triangles, one draw (no shadow of its own on the phone).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHAPES, part, plainMat } from './prop_plain.js';
import { RQ } from '../render/quality.js';

const P = (d, k) => (d && d.params ? d.params[k] : undefined);
const JUTE = 0x8a7350, STICK = 0x9b7a4a, IRON = 0x5c5a58, CLAY = 0x6e412c, DARK = 0x4a321e, WOOD = 0x6b4a2c, PALE = 0xb58f5e;
const cyl = (r, h, n = 6, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, h, n, 1, open);
const lathe = (pts, n = 14) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const Q = Math.PI / 2;
// places of n round sticks in a bundle: rings round the middle one
const packed = (n, d) => Array.from({ length: n }, (_, i) => (i ? [Math.sin(i * 2.4) * d * Math.sqrt(i), Math.cos(i * 2.4) * d * Math.sqrt(i)] : [0, 0]));
const ties = (Z, xs, r) => { for (const x of xs) part(Z, new THREE.TorusGeometry(r, 0.014, 5, 14), JUTE, x, r * 0.98, 0, 0, Q); };

// the things: they lie across his arms (along x), the lowest point at 0
export const THINGS = {
  // two dozen arrows, tied twice: iron heads to his left, grey and white feathers to his right
  arrows(Z) {
    packed(24, 0.021).forEach(([y, z], i) => {
      const x = 0.025 * Math.sin(i * 5), at = [y + 0.105, z]; part(Z, cyl(0.0075, 0.86, 4, 0.0075, true), i % 3 ? STICK : 0x86663a, x, at[0], at[1], 0, 0, Q); part(Z, new THREE.ConeGeometry(0.015, 0.075, 4), IRON, x + 0.465, at[0], at[1], 0, 0, -Q);
      for (const a of [0.3, 1.87]) part(Z, new THREE.BoxGeometry(0.15, 0.045, 0.004), i % 4 ? 0xe9e2d0 : 0x6f6a62, x - 0.35, at[0], at[1], a + i);
    });
    ties(Z, [-0.16, 0.2], 0.108);
  },
  // a round water jar of fired clay, a dark band on its shoulder, water to its neck
  jar(Z, c = CLAY, k = 1) {
    const s = (g) => g.scale(k, k, k); part(Z, s(lathe([[0, 0], [0.1, 0.005], [0.175, 0.09], [0.2, 0.175], [0.17, 0.26], [0.095, 0.315], [0.08, 0.35], [0.12, 0.385], [0.105, 0.388], [0.07, 0.35]])), c);
    part(Z, s(cyl(0.074, 0.006, 12)), 0x3f5a60, 0, 0.352 * k); for (const [r, y] of [[0.199, 0.2], [0.173, 0.262]]) part(Z, s(new THREE.TorusGeometry(r, 0.006, 4, 18)), 0xe0d2b0, 0, y * k, 0, Q);
  },
  brass(Z) { THINGS.jar(Z, 0xb8862f, 0.8); },
  pot(Z) { THINGS.jar(Z, CLAY, 0.52); },
  oil(Z) { THINGS.jar(Z, 0x6b4028, 0.66); },
  // folded cloths in a knotted cloth: a full bundle, the four corners tied on top
  cloth(Z, c = 0xc2b08a, b = 0x8f7a52) {
    const g = new THREE.SphereGeometry(1, 20, 10), p = g.attributes.position;          // (its folds run up to the knot)
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), up = Math.max(0, y), k = (1 + 0.075 * up * Math.sin(a * 7)) * (1 - 0.28 * up * up); p.setXYZ(i, x * 0.27 * k, 0.12 + y * (y > 0 ? 0.13 + 0.05 * up * up : 0.12), z * 0.19 * k); }
    g.computeVertexNormals(); part(Z, g, c); part(Z, new THREE.SphereGeometry(0.043, 8, 6), b, 0, 0.3);
    for (let i = 0; i < 4; i++) { const a = i * Q + 0.5, e = new THREE.ConeGeometry(0.05, 0.19, 5); e.scale(1, 1, 0.45); e.rotateX(Math.PI - 0.5 + 0.15 * (i % 2)); e.translate(0, 0.02, 0.095); e.rotateY(a); part(Z, e, i % 2 ? c : b, 0, 0.31); }
  },
  nets(Z) { THINGS.cloth(Z, 0x7a6540, 0x4e3f26); },
  // cut grass or straw: long stalks, their ends loose, tied twice
  fodder(Z, C = [0x6f6c38, 0x8a8248, 0x9c8a50, 0x5d6234]) {
    part(Z, cyl(0.125, 0.7, 9), C[0], 0, 0.14, 0, 0, 0, Q);
    for (let i = 0; i < 44; i++) { const a = i * 2.4, r = 0.125 * (i % 4 ? 1 : 0.5), t = new THREE.ConeGeometry(0.02, 1.0 + 0.2 * Math.sin(i * 7), 3, 1, true); part(Z, t, C[i % 4], 0.07 * Math.sin(i * 3), 0.14 + Math.sin(a) * r, Math.cos(a) * r, 0, 0.12 * Math.sin(i * 11), (i % 2 ? Q : -Q) + 0.12 * Math.cos(i * 5)); }
    ties(Z, [-0.17, 0.17], 0.143);
  },
  grass(Z) { THINGS.fodder(Z, [0x9a8a4c, 0xb8a662, 0x8a7a40, 0xc4b474]); },
  // split wood: nine sticks of different length, their cut ends pale
  wood(Z, C = [WOOD, 0x7d5a38, 0x5a3f26]) {
    packed(9, 0.052).forEach(([y, z], i) => { const l = 0.82 + 0.12 * Math.sin(i * 4), r = 0.033 + 0.01 * (i % 3) / 2, x = 0.03 * Math.sin(i * 6); part(Z, cyl(r, l, 6, r * 0.9), C[i % 3], x, y + 0.17, z, 0, 0, Q + 0.03 * Math.sin(i * 3)); for (const s of [-1, 1]) part(Z, cyl(r * 0.86, 0.008, 6), PALE, x + s * l * 0.502, y + 0.17, z, 0, 0, Q); });
    ties(Z, [-0.2, 0.22], 0.17);
  },
  bars(Z) { packed(8, 0.034).forEach(([y, z], i) => part(Z, new THREE.BoxGeometry(0.6 + 0.03 * Math.sin(i * 4), 0.045, 0.045), i % 2 ? IRON : 0x47464a, 0.02 * Math.sin(i * 6), y + 0.12, z, i * 0.4)); ties(Z, [-0.15, 0.15], 0.12); },
  // a flat basket, heaped
  flowers(Z) { THINGS.basket(Z, [0xd98a1e, 0xe6b32e, 0xb8321e, 0xefe6d0]); },
  food(Z) { THINGS.basket(Z, [0xc9a24a, 0x9a4a2a, 0x7d8a3c, 0xd8c08c]); },
  basket(Z, C) {
    part(Z, lathe([[0, 0.005], [0.17, 0], [0.26, 0.13], [0.275, 0.135], [0.25, 0.12], [0, 0.09]], 16), 0xa07c48); part(Z, new THREE.TorusGeometry(0.265, 0.014, 4, 20), 0x7d5e34, 0, 0.133, 0, Q);
    for (let i = 0; i < 34; i++) { const r = 0.041 * Math.sqrt(i), a = i * 2.4; part(Z, new THREE.IcosahedronGeometry(0.042, 0), C[i % C.length], Math.sin(a) * r, 0.2 - r * 0.33, Math.cos(a) * r, i, i * 2); }
  },
  rolls(Z) { for (const [z, y, c] of [[-0.08, 0.075, 0x6e2a20], [0.08, 0.075, 0x33425c], [0, 0.21, 0x8f6a30]]) { part(Z, cyl(0.076, 0.95, 12), c, 0, y, z, 0, 0, Q); for (const s of [-1, 1]) part(Z, cyl(0.078, 0.05, 12), 0xcdbf9c, s * 0.38, y, z, 0, 0, Q); } },
  lamps(Z) { part(Z, new THREE.BoxGeometry(0.62, 0.03, 0.36), WOOD, 0, 0.015); for (let i = 0; i < 8; i++) { const x = (i % 4 - 1.5) * 0.145, z = (i > 3 ? 1 : -1) * 0.085; part(Z, lathe([[0, 0], [0.035, 0.005], [0.062, 0.04], [0.052, 0.04], [0, 0.02]], 8), CLAY, x, 0.03, z); } },
  lamp(Z) { for (const a of [-1, 1]) for (const b of [-1, 1]) part(Z, cyl(0.012, 0.3, 5), DARK, a * 0.085, 0.15, b * 0.085); for (const y of [0.012, 0.3]) part(Z, new THREE.BoxGeometry(0.22, 0.024, 0.22), WOOD, 0, y); part(Z, new THREE.BoxGeometry(0.15, 0.26, 0.15), 0xc98a3a, 0, 0.15); part(Z, new THREE.TorusGeometry(0.06, 0.009, 4, 12), IRON, 0, 0.36); },
  // the wheel of a chariot on its edge, held by the rim
  wheel(Z) { SHAPES.wheel(Z, 0, 0); for (const g of Z) g.rotateX(0.18).scale(0.82, 0.82, 0.82).translate(0, 0.045, -0.04); },
  tools(Z) { for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.045, y = 0.05 + (i % 2) * 0.045, s = i % 2 ? 1 : -1; part(Z, cyl(0.017, 1.15, 6), i % 2 ? WOOD : 0x7d5a38, 0, y, z, 0, 0, Q); part(Z, new THREE.BoxGeometry(0.21, 0.02, 0.15), IRON, s * 0.6, y, z, 0.2 * s); } ties(Z, [-0.18, 0.18], 0.075); },
  spade(Z) { part(Z, cyl(0.018, 0.75, 6), WOOD, -0.1, 0.05, 0, 0, 0, Q); part(Z, new THREE.BoxGeometry(0.2, 0.02, 0.16), IRON, 0.32, 0.05, 0, 0.2); part(Z, new THREE.ConeGeometry(0.02, 0.1, 4), PALE, -0.52, 0.05, 0, 0, 0, Q); },
  chest(Z) { SHAPES.chest(Z, 0, 0); for (const g of Z) g.scale(0.62, 0.62, 0.62); },
  lute(Z) { SHAPES.lute(Z, 0, 0); for (const g of Z) g.rotateY(Q).translate(-0.18, 0, 0); },
  sack(Z) { const g = new THREE.SphereGeometry(0.2, 12, 8); g.scale(1.7, 0.78, 0.95); part(Z, g, JUTE, 0, 0.152); part(Z, new THREE.ConeGeometry(0.1, 0.17, 8), 0x9a8058, 0.38, 0.17, 0, 0, 0, Q); part(Z, new THREE.TorusGeometry(0.055, 0.014, 5, 10), DARK, 0.325, 0.165, 0, 0, Q); },
  pouch(Z) { const g = new THREE.SphereGeometry(0.095, 10, 7); g.scale(1.1, 0.85, 1); part(Z, g, 0x7d5636, 0, 0.08); part(Z, new THREE.ConeGeometry(0.05, 0.08, 7), 0x7d5636, 0, 0.175, 0, Math.PI); part(Z, new THREE.TorusGeometry(0.032, 0.009, 4, 10), JUTE, 0, 0.15, 0, Q); },
  rope(Z) { for (let i = 0; i < 4; i++) { const t = new THREE.TorusGeometry(0.19 - 0.012 * i, 0.03, 6, 18); t.scale(1.25, 0.9, 1); part(Z, t, i % 2 ? JUTE : 0xa08558, 0, 0.035 + i * 0.048, 0, Q); } },
  spear(Z) { part(Z, cyl(0.016, 1.7, 6), 0x9b8452, 0, 0.03, 0, 0, 0, Q); const h = new THREE.ConeGeometry(0.036, 0.2, 4); h.scale(1, 1, 0.4); part(Z, h, IRON, 0.94, 0.03, 0, 0, 0, -Q); },
  conch(Z) { const g = new THREE.SphereGeometry(0.085, 10, 7); g.scale(1.35, 0.95, 1); part(Z, g, 0xeadfc6, 0, 0.082); part(Z, new THREE.ConeGeometry(0.065, 0.14, 8), 0xeadfc6, 0.15, 0.085, 0, 0, 0, -Q); part(Z, new THREE.TorusGeometry(0.045, 0.012, 4, 10), 0xc98f7a, -0.05, 0.1, 0.06); },
};

// what a goal's thing is drawn as: the first line that fits its name ([pattern, the thing]; null: a cart, a horse, bodies: not in two arms)
const NAMES = [
  [/bow_bundle|kuru_standard|wooden_bird|horse_string|mace_litter|litters|nishka/, null],
  [/arrowhead|linchpin/, 'pouch'], [/arrow_bundle/, 'arrows'], [/iron_bars/, 'bars'], [/broken_spade/, 'spade'], [/spade/, 'tools'], [/spear/, 'spear'], [/wheel/, 'wheel'],
  [/kamandalu/, 'brass'], [/paste|salve/, 'pot'], [/oil|ghee|sura/, 'oil'], [/water|jar|(^|_)pot/, 'jar'],
  [/nets/, 'nets'], [/garland|flower|sesame/, 'flowers'], [/food|fruit/, 'food'], [/rice|grain/, 'sack'], [/carpet/, 'rolls'], [/shuttered/, 'lamp'], [/lamps/, 'lamps'],
  [/kusha|mats|reed/, 'grass'], [/fodder/, 'fodder'], [/fuel|wood|stakes/, 'wood'],
  [/chest/, 'chest'], [/lute/, 'lute'], [/rope|cord/, 'rope'], [/conch/, 'conch'], [/cloth|wrap|bundle|things|garb/, 'cloth'],
];
export const thingOf = (name) => { for (const [re, t] of NAMES) if (re.test(name || '')) return t; return null; };
// the thing of a goal by name, or null: who is carried is bearing.js, who is only brought along needs nothing
export function broughtBy(d) {
  if (d && d.type === 'follow' && typeof P(d, 'item') === 'string') return P(d, 'item');          // (what he carries behind somebody: Drona's water pot, one end of the cord)
  if (!d || d.type !== 'deliver' || P(d, 'carry')) return null;
  const own = [P(d, 'collect_item'), P(d, 'item'), ...(Array.isArray(P(d, 'items')) ? P(d, 'items') : [])].find((x) => typeof x === 'string');
  return own || (/^(item|obj)_/.test(d.target || '') ? d.target : null);
}

const geo = new Map();
export function thingMesh(kind) {
  let g = geo.get(kind); if (!g) { const Z = []; Z.flames = []; THINGS[kind](Z); g = mergeGeometries(Z, false); for (const q of Z) q.dispose(); g.userData.kept = true; geo.set(kind, g); }
  const m = new THREE.Mesh(g, plainMat); m.name = 'in_arms_' + kind; m.castShadow = !RQ.phone; m.receiveShadow = true; m.raycast = () => {}; return m;
}

// where it is on him: [x, y, z, turned about x, y, z] in the hero's own frame (z is before him)
const BIG = new Set(['wheel', 'sack', 'chest', 'rolls', 'wood', 'fodder', 'grass']), SMALL = new Set(['pot', 'pouch', 'conch', 'oil', 'brass', 'lamp']);
const LONG = new Set(['arrows', 'spear', 'tools', 'spade', 'bars']), ARM_Y = 1.14, ROUND = { jar: 0.96, brass: 1.0, oil: 1.04, pot: 1.08, cloth: 1.05, nets: 1.05, wheel: 0.54, pouch: 1.1, conch: 1.1, lamp: 1.02 };          // (what is round he holds between his hands; the rest lies on his arms, ARM_Y)
export const PLACES = {
  arms: (k) => [0, ROUND[k] || ARM_Y, BIG.has(k) ? 0.33 : SMALL.has(k) ? 0.33 : 0.3, 0, 0, 0],
  feet: () => [-0.62, 0, 0.22, 0, 0.5, 0],
  back: (k) => (LONG.has(k) ? [-0.06, 1.12, -0.3, 0, 0, 0.95] : k === 'wheel' ? [0, 0.68, -0.32, 0, 0, 0] : [0, 1.0, -0.38, 0, 0, 0]),
  saddle: () => [0, 1.0, 0.5, 0, 0, 0],
  car: () => [0.36, 0.06, 0.3, 0, 0.9, 0],
};
// on his back it lies outside what hangs there (weapons.js): the shield with its boss, or the bow over the quiver (a sack stood half in the shield)
export const underIt = (w) => { const s = w && w.attached && w.attached.shield; return s && w.frames && s.bone === w.frames.back ? -0.33 : -0.235; };
// both arms before him, the elbows at his sides (bearing.js ARMS reaches further: a man is heavier)
export const HOLD = { armR: [0.2, -0.95, 0.22, -0.06, 0.06, 1, 1], armL: [-0.2, -0.95, 0.22, 0.06, 0.06, 1, 1], spine: [0, -0.04, 0] };
const LIES_S = 90, LIES_M = 70;          // a thing brought to a place lies there so long, and while he is so near

// what is small enough for one hand (the wooden bird of the test) is held in it by its branch, upright, whatever his body does: it hung in
// the air before his belly, and while he crept there it was over his head.  In the left hand while the right has a weapon
const _w = new THREE.Vector3();
export function toHand(g) {
  const m = g.held, rig = g.c.hero.rig; if (!m || !m.userData.inHand || !rig || !rig.bones || !m.parent) return false;
  const W = g.c.heroControls && g.c.heroControls.weapons, s = W && W.drawn ? 'L' : 'R', b = rig.bones['socket_hand_' + s] || rig.bones['DEF-hand.' + s]; if (!b) return false;
  b.updateWorldMatrix(true, false); _w.setFromMatrixPosition(b.matrixWorld); m.parent.updateWorldMatrix(true, false); m.position.copy(m.parent.worldToLocal(_w)); return true;
}

export class InArms {
  constructor(sys) { this.sys = sys; this.g = sys.g; this.kind = null; this.of = null; this.mesh = null; this.at = null; this.left = []; this.backT = 0;
    this.g.bus.on('ObjectiveCompleted', (e) => this.brought(e.objectiveId)); }
  goals() { const r = this.g.runner; return (r && r.ctx && r.tracker && r.tracker.active) || []; }
  // has he the thing of this goal yet?
  has(o, name) {
    const d = o.def, inv = this.g.hub.inventory; if (name.startsWith('item_')) return inv.count(name) > 0;
    const all = this.goals(), got = all.find((x) => x.def.type === 'collect' && x.def.target === d.target);          // (he takes it in this very stage: from the first piece on)
    if (got) return got.state === 'done' || got.n > 0;
    const first = P(d, 'after') && all.find((x) => x.def.id === P(d, 'after')); return !first || first.state === 'done';
  }
  want() {
    for (const o of this.goals()) { if (o.state !== 'active' && o.state !== 'waiting') continue; const name = broughtBy(o.def), kind = name && thingOf(name); if (kind && this.has(o, name)) return { kind, id: o.def.id, def: o.def, name }; }
    return null;
  }
  // where he has it now
  where(dt) {
    const g = this.g, h = g.c.heroControls; if (!h || !h.moves) return 'arms';
    if (h.mount.driving || this.sys.vehicle) return 'car'; if (h.mount.riding || (h.elephants && h.elephants.on)) return 'saddle';
    const M = h.melee, fights = h.weapons.drawn || h.bow.aiming || g.arch || M.attack || M.blocking || M.dodge || h.moves.crouch || h.moves.swim || h.moves.action;
    this.backT = fights ? 0.8 : Math.max(0, this.backT - dt); if (this.backT > 0) return 'back';          // (not to and fro between two blows)
    if (g.cine || (h.acts && h.acts.busy) || h.gesture || h.debugPose || (h.carry && h.carry.held) || (h.bear && h.bear.on) || this.sys.loads.on || g.held || g.sys.heroHp <= 0) return 'feet';
    return 'arms';
  }
  drop() { if (this.mesh) this.mesh.removeFromParent(); this.mesh = null; this.kind = null; this.of = null; this.at = null; }
  update(dt) {
    const g = this.g, w = this.want(), obj = g.c.hero.obj; this.tidy(dt); toHand(g);
    if (!w) { if (this.kind) this.drop(); return; }
    if (this.kind !== w.kind) { this.drop(); this.kind = w.kind; this.mesh = thingMesh(w.kind); } this.of = w;
    const at = this.where(dt); if (this.mesh.parent !== obj) obj.add(this.mesh);          // (another hero took his place: heroes.js)
    const under = at === 'back' ? underIt(g.c.heroControls && g.c.heroControls.weapons) : 0;
    if (at !== this.at || under !== this.under) { this.at = at; this.under = under; const [x, y, z, a, b, c] = PLACES[at](w.kind), B = this.mesh.geometry; if (under && !B.boundingBox) B.computeBoundingBox(); this.mesh.position.set(x, y, under ? Math.min(z, under - B.boundingBox.max.z) : z); this.mesh.rotation.set(a, b, c); }
  }
  // his arms, for hero.js poseHero: before him under the thing (the jars of loads.js too)
  pose() { return (this.mesh && this.at === 'arms') || (this.sys.loads.on && !this.g.cine) ? HOLD : null; }
  // brought: at a place it is put down before him, a person has it now
  brought(id) {
    const w = this.of; if (!w || w.id !== id || !this.mesh) return; const g = this.g, d = w.def, person = P(d, 'deliver_to') || /^npc_/.test(d.target || ''), m = this.mesh; this.drop(); if (person || !d.location || d.type === 'follow') return;
    const hero = g.heroF0(), y = g.state.yaw, to = g.onGround(g.free(hero.clone().add(new THREE.Vector3(Math.sin(y) * 0.95, 0, Math.cos(y) * 0.95)), 2, 0.3)); m.position.copy(to); m.rotation.set(0, y, 0); m.visible = true; g.root.add(m); this.left.push({ m, t: LIES_S }); if (this.left.length > 3) this.left.shift().m.removeFromParent();
  }
  tidy(dt) { if (!this.left.length) return; const h = this.g.heroF0(); this.left = this.left.filter((l) => { l.t -= dt; const ok = l.t > 0 && Math.hypot(l.m.position.x - h.x, l.m.position.z - h.z) < LIES_M; if (!ok) l.m.removeFromParent(); return ok; }); }
  reset() { this.drop(); for (const l of this.left) l.m.removeFromParent(); this.left = []; this.backT = 0; }
  testApi() { return { kind: this.kind, at: this.at, goal: this.of && this.of.id, seen: !!(this.mesh && this.mesh.visible && this.mesh.parent), left: this.left.length }; }
}
