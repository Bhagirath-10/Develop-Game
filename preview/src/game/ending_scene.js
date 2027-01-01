// What the fourteen endings show (ui/story.js cards; docs/design/28-endings.md part 4).  The camera stands at the height of a man near the thing
// each ending names, with a few people there, and goes slowly nearer; what stands and moves there: ending_sets.js.  No two are alike in place,
// light and people:
//   dharma   dawn, the gate of the school: a boy's first good arrow     kuru     night and rain, one lamp: an old guard gets a cloak
//   soldier  the morning after the flood, a wheel, one crooked pot      widows   a burnt field at sunrise, a green strip, women who cut it
//   ferry    a feast nobody sits at, a mongoose in the spilled rice     shadow   from high above, moonlight, one small fire that goes out
//   dogroad  snow, a well, a stranger who is given water                lamps    three friends on the steps, a river full of lights
//   song     people in the river at sunrise, somebody else sings        golden   the empty hall, a golden seat, one lamp
//   race     two old men on one slow chariot                            keys     a long passage whose lamps go out one after the other
//   names    a white wall full of names, a girl's hand                  seller   through a screen: a girl washes a cup and listens
// The first four end with "The last morning", always in the light of the morning: a low wall by the road to the north, on which the sons of
// Pandu went, and a crow on it.  The people and the places are there already; nothing new is loaded.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { crowShape, wingShape } from './owl_tree.js';
import { part, plainMat } from './prop_plain.js';
import { greyFace } from '../people.js';
import { skinWith } from '../render/people_look.js';
import { setSight } from '../render/sightcut.js';
import { plainClothes } from './townsfolk.js';
import { ACTS } from './acting_acts.js';
import { setFloors } from '../render/groundlife.js';
import { loadDevanagari } from './hud.js';
import { Bench, SETS_END } from './ending_sets.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rad = Math.PI / 180, wait = (ms) => new Promise((r) => setTimeout(r, ms));
// at: a place and metres east / north of it; room: [x, z] in the place's own axes instead (a room, its door on +z: `look` is then a turn from
// "toward the back wall"); shore: the picture looks over the nearest deep water, its middle so many metres before it; look: the way the camera
// looks (0 north, 90 east); cam: [metres back, to the right, up] at the first and at the last; aim: the height looked at, or [up, right, on] at
// both; hour, moon: the light; clear: [half width, half depth] without grass; people: [id, npc, model, act, metres to the right, metres on,
// the way he looks: 0 to the camera, 90 to the right of the picture ..., 1: his simple body on a phone (five whole ones were 132 draws),
// { lift: he sits so high, old: his hair is grey, bare: no weapon, no gold }]; floor: they are on a floor of the set, so high over the middle; wade: at most to the knee
// in the river
const HE = ['npc_x_end_sainik', 'p_sainik'], BHANU = ['npc_x_end_bhanu', 'p_bhanu'], VASANTI = ['npc_x_end_vasanti', 'p_vasanti'], OLD = { old: 1 };          // (by another id: whom the player plays stands nowhere else, heroes.js doubles)
const P = (name, char, model, act, right, on, turn, simple, more) => [name, ['npc_x_end_' + name, char], model, act, right, on, turn, simple, more];
export const SCENES = {
  dharma: { at: ['loc_ll_gate', 0, -1.4], look: 0, hour: 6.9, cam: [[5.4, -1.2, 2.0], [4.2, 0.2, 1.75]], aim: [[0.75, 0, 1], [0.8, 0, 1]], people: [
    ['master', HE, 'sainik_old_master', 'teach', 1.15, 0.75, -75, 0, OLD], P('boy1', 'o_w_nishada_boy', 'boy_student', 'end_ten', -0.15, 0.95, 14), P('boy2', 'b_prince_boy', 'boy_student_2', 'attend', -0.75, 2.2, 15, 1),
    P('boy3', 'b_boy_small', 'boy_student_3', 'attend', -1.45, 3.1, 20, 1), P('boy4', 'town_cowherd_gopu', 'boy_student_4', 'laugh', -2.15, 4.0, 25, 1), P('girl', 'b_girl', 'child_girl', 'attend', -2.9, 4.9, 30, 1)] },
  kuru: { at: ['loc_hastinapura_palace_gate', 0.6, -1.8], look: 0, hour: 21.5, moon: false, cam: [[5.2, -1.4, 1.9], [3.6, 0.1, 1.7]], aim: 0.6, people: [
    ['guard', HE, 'sainik_old_guard', 'spear_guard', -0.62, 1.4, 25, 0, OLD], P('guard2', 'b_padati_1', 'end_young_guard', 'give', 0.5, 1.42, -90)] },
  soldier: { at: ['loc_wc_yard', -0.4, 6.6], look: 172, hour: 8, clear: [7, 7], cam: [[4.6, 1.3, 2.2], [3.2, 0.2, 1.75]], aim: 0.3, home: true, people: [
    ['potter', HE, 'sainik_old_potter', 'end_mould', -0.7, 0.12, 82, 0, OLD], ['gauri', 'npc_o_gauri', 'end_mother', 'end_mould', 0.7, 0.16, -80, 0, OLD], P('child1', 'b_girl', 'child_girl', 'laugh', -1.75, 1.2, 50, 1), P('child2', 'b_boy_small', 'child_boy', 'sit', 0.12, 1.4, 0, 1), P('child3', 'town_cowherd_gopu', 'child_boy_2', 'sit', 1.75, 1.0, -50, 1)] },
  widows: { at: ['loc_furrows', 0, 0], look: 88, hour: 6.35, clear: [19, 19], cam: [[5.6, 2.2, 2.0], [4.4, 0.6, 1.7]], aim: [[0.6, 0.2, 1], [0.6, 0.2, 1]], people: [
    ['man', HE, 'sainik_old', 'end_doze', 1.7, 0.98, -12, 0, OLD], P('w1', 'b_village_woman', 'end_woman', 'tend', -0.45, 0.75, -125, 1), P('w2', 'o_w_cowherd_widow', 'end_woman_2', 'tend', -0.75, 2.6, 175, 1), P('w3', 'town_sweeper_kamla', 'end_woman_3', 'carry', 0.55, 3.4, -35, 1), P('w4', 'b_old_woman', 'end_woman_4', 'attend', -3.1, 1.6, 65, 1)] },
  ferry: { at: ['loc_shakuni_house', 0, 0], room: [0, 1.1], look: 0, hour: 21.5, cam: [[2.9, -0.5, 1.65], [2.45, 0.1, 1.4]], aim: [[0.0, 0.2, 0.3], [0.05, 0.2, 0.2]], people: [['man', HE, 'end_rich_man', 'end_doze', 1.45, 1.0, -22, 0, { old: 1, bare: 1 }]] },
  shadow: { at: ['loc_kurukshetra_middle', 0, 0], look: 25, hour: 23, moon: true, clear: [14, 14], cam: [[6.2, 1.3, 3.4], [9, -1, 7]], aim: [[-0.3, -0.5, 0.3], [-0.8, -0.8, 0.3]], people: [['man', HE, 'sainik_old', 'sit', -0.98, 0.15, 95, 0, OLD]] },
  dogroad: { at: ['loc_gangadvara_forest', 0, 0], look: 0, hour: 12, clear: [26, 26], cam: [[5.4, -1.5, 2.0], [3.9, 0.2, 1.7]], aim: [[0.4, 0, 0], [0.5, 0, 0]], people: [
    ['man', HE, 'sainik_old', 'give', 0.45, 0.9, -90, 0, { old: 1, bare: 1 }], P('pilgrim', 'b_brahmin', 'end_pilgrim', 'receive', -0.68, 0.9, 90), P('pilgrim2', 'b_old_woman', 'end_pilgrim_2', 'attend', -1.55, 2.3, 35, 1), P('dog', 'b_townsman_1', 'dog', 'idle', 1.5, 0.3, -30)] },
  lamps: { at: ['loc_hastina_steps', 0, 0], shore: 1.6, floor: 0.14, look: 90, hour: 21.6, moon: false, cam: [[3.5, 0.7, 1.75], [4.8, 0.1, 3.3]], aim: [[-0.1, 0.1, 1.0], [-1.0, 0, 3]], people: [
    ['man', HE, 'sainik_old', 'end_read', -0.42, -0.1, 115, 0, { old: 1, bare: 1 }], ['bhanu', BHANU, 'end_old_man', 'sit', 0.95, 0, -120, 0, OLD], ['vasanti', VASANTI, 'end_old_woman', 'tend', -1.35, 0.3, 150, 0, OLD], P('nila', 'o_nila', 'end_woman', 'attend', 2.1, 0.4, -150, 0)] },
  song: { at: ['loc_karna_prayer_place', 0, 0], shore: 0.5, wade: 0.34, look: 90, hour: 6.05, cam: [[5.0, 2.5, 1.95], [3.6, 0.9, 1.75]], aim: [[0.25, 0.6, 1], [0.35, 0.3, 1.5]], people: [
    ['bhanu', BHANU, 'end_old_man', 'end_seat', 1.25, -0.5, 150, 0, { lift: 0.36, old: 1 }], P('singer', 'o_w_singing_suta', 'end_singer', 'proclaim', -0.35, 1.4, 75), P('son', 'b_noble_young', 'end_young_man', 'pray', 1.05, 2.0, -140), P('c1', 'b_townswoman_1', 'end_c1', 'pray', -1.5, 2.2, 175, 1), P('c2', 'b_townsman_2', 'end_c2', 'pray', 0.2, 3.0, 180, 1), P('c3', 'b_townsman_old', 'end_c3', 'pray', -2.4, 2.9, 172, 1), P('c4', 'b_village_woman', 'end_c4', 'pray', 2.2, 2.9, -175, 1), P('c5', 'b_gopa', 'end_c5', 'pray', -0.95, 3.5, 178, 1)] },
  golden: { at: ['loc_sabha_hall', 0, 0], room: [0, -2.6], look: 0, hour: 21.5, cam: [[5.0, 1.5, 2.0], [3.6, 0.3, 1.65]], aim: [[0.5, 0.3, 0.5], [0.7, 0.15, 0.5]], people: [['bhanu', BHANU, 'end_old_man', 'end_strum', 0.35, 0.42, -8, 0, { lift: 0.54, old: 1 }]] },
  race: { at: ['loc_arena_road', 0, 0], look: -86, hour: 17.4, drive: { deg: 180, from: 70, speed: 1.5, team: 2.2 }, cam: [[6.6, 0.4, 2.0], [5.4, -0.4, 1.9]], aim: [[0.75, -0.9, 0], [0.85, -0.8, 0]], people: [
    ['bhanu', BHANU, 'end_old_charioteer', 'drive', 0, 0, null, 0, OLD], P('ashu', 'o_ashu', 'end_old_driver_chariot_aboard', 'end_scold', 0, 0, null, 0, OLD)] },
  keys: { at: ['loc_sabha_hall', 0, 0], room: [-4.5, 0], look: 90, hour: 22, moon: false, cam: [[4.4, 0.5, 1.75], [2.9, 0.05, 1.45]], aim: [[1.0, 0, 1], [0.98, 0.05, 1]], people: [['vasanti', VASANTI, 'end_old_woman', 'attend', 0.3, 0.45, 8, 0, OLD], P('girl', 'b_girl', 'child_girl', 'end_lamp', -0.42, 0.42, 22)] },
  names: { at: ['loc_vidura_house', 0, 0], room: [-3.15, 5.7], look: 0, hour: 11.5, cam: [[4.8, 1.6, 1.95], [3.3, 0.2, 1.5]], aim: [[0.75, 0.1, 0.5], [0.85, 0, 0.6]], people: [
    P('girl', 'b_girl', 'child_girl', 'end_hand', -0.05, 0.6, 180), ['vasanti', VASANTI, 'end_old_woman', 'end_write', 0.98, 0.42, -168, 0, OLD], P('w1', 'b_widow', 'end_woman', 'attend', -1.75, 0.25, 140, 1), P('child2', 'b_boy_small', 'child_boy', 'sit', 2.45, -0.1, -35, 1)] },
  seller: { at: ['loc_maids_hall', 0, 0], room: [0.2, -0.3], look: 0, hour: 16, cam: [[4.15, 0.6, 1.5], [3.85, 0.15, 1.4]], aim: [[0.35, 0, 1], [0.42, -0.1, 1]], people: [['vasanti', VASANTI, 'end_old_woman', 'end_seat', -0.95, -2.35, 160, 0, { lift: 0.42, old: 1 }], P('girl', 'b_girl', 'child_girl', 'end_washes', -0.12, -0.1, 4)] },
};
// what these few do and nobody else does (local: acting_rules.js ACT_IDS are the missions' own)
const arms = (u, f) => ({ armR: [...u, ...f, 1], armL: [-u[0], u[1], u[2], -f[0], f[1], f[2], 1] }), right = (u, f, w = 1) => ({ armR: [...u, ...f, w] });
Object.assign(ACTS, {
  end_seat: { ...ACTS.sit, head: 0.12 },
  end_doze: { ...ACTS.sit, head: 0.6, pose: { spine: [0, 0.16, 0] } },
  end_read: { ...ACTS.sit, pose: ACTS.read_scroll.pose, props: ACTS.read_scroll.props, orient: ACTS.read_scroll.orient, head: 0.3 },
  end_mould: { ...ACTS.sit, head: 0.3, pose: { keys: [[0, { ...arms([0.12, -0.72, 0.68], [-0.22, -0.02, 0.98]), spine: [0, 0.16, 0] }], [0.5, { ...arms([0.16, -0.66, 0.72], [-0.24, 0.1, 0.97]), spine: [0, 0.2, 0] }], [1, { ...arms([0.12, -0.72, 0.68], [-0.22, -0.02, 0.98]), spine: [0, 0.16, 0] }]], period: 3 } },
  end_strum: { ...ACTS.sit, head: 0.42, pose: { keys: [[0, { armR: [0.3, -0.85, 0.35, -0.75, 0.1, 0.65, 1], armL: [-0.5, -0.6, 0.55, 0.15, 0.55, 0.8, 1] }], [0.5, { armR: [0.3, -0.85, 0.35, -0.75, -0.12, 0.65, 1], armL: [-0.5, -0.6, 0.55, 0.15, 0.5, 0.85, 1] }], [1, { armR: [0.3, -0.85, 0.35, -0.75, 0.1, 0.65, 1], armL: [-0.5, -0.6, 0.55, 0.15, 0.55, 0.8, 1] }]], period: 2.6 } },
  end_lamp: { pose: arms([0.15, -0.75, 0.6], [-0.3, 0.05, 0.95]), head: 0.05 },
  end_hand: { pose: right([0.05, 0.02, 1], [0.02, 0.12, 1]) },
  end_write: { pose: { keys: [[0, right([0.25, 0.1, 0.95], [0.05, 0.35, 0.95])], [0.5, right([0.05, 0.05, 1], [-0.15, 0.25, 0.95])], [1, right([0.25, 0.1, 0.95], [0.05, 0.35, 0.95])]], period: 2.8 } },
  end_washes: { ...ACTS.tend, head: 0.42, pose: { keys: [[0, ACTS.tend.pose], [0.5, { ...ACTS.tend.pose, ...arms([0.35, -0.6, 0.7], [-0.3, -0.7, 0.65]) }], [1, ACTS.tend.pose]], period: 1.5 } },
  end_ten: { pose: arms([0.42, 0.12, 0.72], [0.12, 0.96, 0.18]), head: -0.1 },
  end_scold: { ...ACTS.point, pose: { keys: [[0, right([0.2, -0.05, 1], [-0.1, 0.25, 0.95])], [0.5, right([0.3, 0.25, 0.9], [-0.05, 0.75, 0.65])], [1, right([0.2, -0.05, 1], [-0.1, 0.25, 0.95])]], period: 1.7 } },
});
// (the bird of the card: a crow on the wall that waits for rice; a white swan that rises from the river, a vulture that turns over the field)
const MORNINGS = new Set(['dharma', 'kuru', 'soldier', 'shadow']);
export const MORNING = { at: ['loc_hastinapura_west_gate', -62, 40], look: 84, cam: [[3.1, 0.7, 1.42], [2.7, 0.25, 1.36]], aim: 1.08, wall: [9, 1.05, 0.36], crow: -0.35 };
// from the picture's own axes to the mission's frame: right, on, for a camera that looks toward `deg`; pure, for the test
export function axes(deg) { const b = deg * rad; return { on: V(Math.sin(b), 0, -Math.cos(b)), right: V(Math.cos(b), 0, Math.sin(b)) }; }
export const spot = (o, A, right, on) => o.clone().addScaledVector(A.right, right).addScaledVector(A.on, on);
export const yawOf = (A, turn) => { const d = A.on.clone().negate().applyAxisAngle(V(0, 1, 0), turn * rad); return Math.atan2(d.x, d.z); };          // 0: to the camera; 90: to the right of the picture
const tint = (geo, color) => { const n = geo.attributes.position.count, c = new Float32Array(n * 3), k = new THREE.Color(color); for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3); geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; };
const join = (P) => { const g = mergeGeometries(P, false); for (const q of P) q.dispose(); return g; };
// a low wall of mud: a rounded top, one end broken down, some stones at its foot
function mudWall(w, h, d) {
  const P = []; for (const [x0, x1, y] of [[-w / 2, w / 2 - 1.5, h], [w / 2 - 1.5, w / 2 - 0.8, h - 0.24], [w / 2 - 0.8, w / 2, h - 0.6]]) { const s = x1 - x0, x = (x0 + x1) / 2; part(P, new THREE.BoxGeometry(s, y + 0.5, d), 0xb08a62, x, (y - 0.1 - 0.6) / 2, 0); part(P, new THREE.CylinderGeometry(d * 0.54, d * 0.54, s, 10, 1, false).rotateZ(Math.PI / 2).scale(1, 0.5, 1), 0xba956c, x, y - 0.1, 0); }
  for (const [x, z, r] of [[w / 2 - 0.2, 0.5, 0.16], [w / 2 + 0.25, 0.1, 0.12], [w / 2 - 0.7, -0.45, 0.13], [-1.2, -0.3, 0.14], [0.9, -0.32, 0.1]]) part(P, new THREE.IcosahedronGeometry(r, 0), 0x9c7852, x, r * 0.5, z); return join(P);
}
function flyerBody(white) { const P = [], c = white ? 0xf4f1e8 : 0x4a3a2c; part(P, new THREE.IcosahedronGeometry(0.16, 1).scale(0.8, 0.75, 1.9), c, 0, 0, 0); part(P, new THREE.CylinderGeometry(0.035, 0.05, white ? 0.5 : 0.18, 6).rotateX(Math.PI / 2 - 0.12), white ? c : 0xc9a58a, 0, 0.03, white ? 0.48 : 0.34); part(P, new THREE.IcosahedronGeometry(0.055, 0), white ? c : 0xc9a58a, 0, 0.06, white ? 0.74 : 0.45); part(P, new THREE.ConeGeometry(0.022, 0.09, 4).rotateX(Math.PI / 2), white ? 0xd08a30 : 0x3a3a40, 0, 0.06, white ? 0.82 : 0.53); part(P, new THREE.BoxGeometry(0.16, 0.02, 0.24), c, 0, 0, -0.36); return join(P); }
// the hair of an old one, grey (his body is the one of his young days); the same picture, made light, or a plain colour
const HAIR = /^hair_\d+_(shell|cap|cards)|^hair_cap|^(brow|eyebrow|beard|moustache)/i;
function greyed(c, m) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey; c.onBeforeCompile = function (sh, R) { if (was) was.call(m, sh, R); const at = ['#include <roughnessmap_fragment>', '#include <normal_fragment_begin>', '#include <lights_phong_fragment>'].find((x) => sh.fragmentShader.includes(x)); if (at) sh.fragmentShader = sh.fragmentShader.replace(at, `diffuseColor.rgb = vec3(0.27, 0.262, 0.25) + 0.9 * vec3(dot(diffuseColor.rgb, vec3(0.333)));\n${at}`); };
  c.customProgramCacheKey = () => (key ? key.call(m) : '') + '|grey';
}
export function greyHair(rig, own) {
  rig.root.traverse((o) => { if (!o.isMesh || o.name === 'far_body' || o.userData.grey) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m && /^human\.body/i.test(m.name || '')) o.geometry = skinWith(o.geometry, 'end', null, 10);          // (the short hairs at its edge are the skin's)
    if (!m || !HAIR.test(String(m.name || '').replace(/_glb/g, ''))) return;
    const c = m.clone(); greyed(c, m); if (!m.map && c.color) c.color.setRGB(0.3, 0.29, 0.28);          // (no hair is lighter than its own colour, render/people_look.js: a woman's plain cap stayed black)
    o.material = c; o.userData.grey = true; own.push(c); });
  // (and of his simple body, which is drawn from some metres on: its own colours, not those of all who have this body)
  const F = rig.far && rig.far.mesh, runs = F && !F.userData.grey && F.geometry.userData.runs; if (!runs) return; F.userData.grey = true; const g = new THREE.BufferGeometry(); g.userData = F.geometry.userData; g.setIndex(F.geometry.index); for (const [k, a] of Object.entries(F.geometry.attributes)) g.setAttribute(k, a); g.boundingSphere = F.geometry.boundingSphere;
  const a = F.geometry.attributes.color, c = new THREE.BufferAttribute(new Float32Array(a.count * 3), 3); for (let i = 0; i < a.count; i++) c.setXYZ(i, a.getX(i), a.getY(i), a.getZ(i)); const m = greyFace(F), u = m && F.geometry.attributes.uv.clone(); if (m) own.push(m); for (const r of runs) if (HAIR.test(r.mat)) for (let i = r.v0; i < r.v1; i++) { c.setXYZ(i, 0.36, 0.35, 0.34); if (u && r.head) u.setXY(i, 0, 0); } if (u) g.setAttribute('uv', u); g.setAttribute('color', c); F.geometry = g;
}
export class EndingScene {
  constructor(g, camera, looks) { this.g = g; this.camera = camera; this.looks = looks; this.ids = []; this.things = []; this.t = 0; this.part = 0; this.shots = []; this.own = []; this.spots = new Map(); this.k = 0; this.ease = 0; this.look = 0; this.away = new Set(); }
  // true when it stands; while the picture is black, `most` ms at most
  async set(id, most = 9000) {
    const S = SCENES[id], g = this.g; if (!S) return false; this.id = id; this.gone = false; this.from = { km: g.hub.world.playerPosition(), yaw: g.state.yaw, hour: g.hour };
    if (S.hour !== undefined) { this.lit = true; g.setHour(S.hour); g.setMoon(S.moon !== false); }
    const o = await this.go(S, most); if (!o) { this.back(); return false; }
    this.build(id, S);
    for (const [name, npc, model, act, right, on, turn, , more] of S.people) {
      const eid = 'end_' + name, [id, char] = [].concat(npc), n = this.put(eid, id, model, char); if (!n) continue; this.spots.set(eid, { n, right, on, turn, lift: (more && more.lift) || 0, more }); this.stand(S, this.spots.get(eid)); this.does(eid, act);
    }
    const t0 = performance.now(); while (performance.now() - t0 < most && this.ids.some((i) => { const n = g.npcs.get(i); return n && !n.loaded; })) await wait(120);
    const here = this.ids.map((i) => g.npcs.get(i)).filter((n) => n && n.rig); if (S.home) for (const n of here) plainClothes(n.rig, true); for (const [name, , , , , , , far] of S.people) { const n = far && g.npcs.get('end_' + name); if (n && n.rig) n.rig.plain = true; }          // (no bow, no spear, no gold at the wheel)
    for (const q of this.spots.values()) if (q.more && q.more.bare && q.n.rig) plainClothes(q.n.rig, true);
    this.moves = 0; if (this.was) this.was.push(...this.heights().slice(this.was.length)); this.settle(S);
    this.shots = [S]; return true;
  }
  // each on his spot of the ground as it is now
  stand(S, q) {
    const g = this.g, n = q.n, p = g.onGround(spot(this.o, this.A, q.right, q.on)); if (S.floor) p.y = this.o.y + S.floor; if (S.wade && q.on > 0.8) p.y = Math.max(Math.min(p.y, 0.65 - S.wade * Math.min(1, (q.on - 0.4) / 1.4)), 0.65 - S.wade * 1.25);          // (the bed is a few centimetres under the water for metres: they stood on the river)
    g.placeNpc(n, p); n.home = p.clone(); q.p = p; q.yaw = n.yaw = q.turn === null ? Math.PI - S.drive.deg * rad : yawOf(this.A, q.turn);
    n.obj.rotation.y = n.yaw; n.faceTarget = p.clone().add(V(Math.sin(n.yaw) * 8, 0, Math.cos(n.yaw) * 8));
  }
  // The land comes in twice, first coarse, then fine (up to a metre higher or lower, and a river's edge some metres away), a room's floor after its
  // town: while the picture is still black, and later when it must, the set and the people are put on the ground as it is.  Also: whoever else of the
  // game stands in the picture is not drawn (the two others of the three wait near him), and the old ones are grey as soon as their bodies are in.
  settle(S) {
    const g = this.g; for (const q of this.spots.values()) if (q.more && q.more.old && q.n.rig) greyHair(q.n.rig, this.own);
    for (const n of g.npcs.values()) if (!this.ids.includes(n.id) && n.obj.visible && n.pos.distanceTo(this.o) < 24) { n.obj.visible = false; this.away.add(n); }
    if (S.drive || this.part || this.moves > 5) return; const now = this.heights(); if (!this.was || !now.some((h, i) => Math.abs(h - this.was[i]) > 0.05)) return;
    this.moves++; this.setFree(); if (S.shore !== undefined && this.sea) { const f = this.shore(this.sea, S.shore); if (f) { this.look = f.look; this.A = axes(f.look); this.o = f.o; } } g.onGround(this.o); this.build(this.id, S); for (const q of this.spots.values()) this.stand(S, q);
  }
  heights() { const g = this.g, o = this.o, h = (x, y) => { const p = spot(o, this.A, x, y); g.floorNew(p); return g.ground(p) ?? 0; }; return [h(0, 0), h(-3, 0), h(3, 0), h(0, 2), h(0, 4), h(0, -2), ...[...this.spots.values()].map((q) => h(q.right, q.on))]; }
  setFree() { if (this.set_) { this.set_.free(); this.set_ = null; } this.live = null; }
  does(eid, act) { const g = this.g; if (/^end_/.test(act)) { g.acting.performs.set(eid, { act, target: null, loop: true, left: Infinity, t: 0 }); const n = g.npcs.get(eid); if (n && n.act) n.act.t = 0; } else g.acting.perform(eid, act, {}); }
  // what stands there (ending_sets.js), and no grass where the ground is burnt, white or mud
  build(id, S) {
    const g = this.g, make = SETS_END[id]; this.was = this.heights(); if (!make) return; loadDevanagari(); const lives = (f) => g.flags && g.flags.get(f) != null && g.flags.get(f) !== false;
    this.names = ['npc.o_kshema.alive_after_war', 'npc.o_kshema.fate'].some(lives) ? [] : ['क्षेम'];          // (for the wall of names: the friend who did not come home in this game, first)
    const group = new THREE.Group(); group.name = 'ending_set'; group.position.copy(this.o); group.rotation.y = -(S.drive ? S.drive.deg + 180 : this.look) * rad; g.root.add(group); this.smokeY = 0.3;
    if (S.clear && !this.cut) { const km = g.f0ToKm(this.o), a = -this.look * rad; this.cut = true; setFloors(g.world, [...((g.places && g.places.yards) || []), { at: km, c: Math.cos(a), s: Math.sin(a), w: S.clear[0], d: S.clear[1], x: 0, step: 0, out: S.clear[1] }]); }
    const B = new Bench(this, group); this.set_ = B; try { this.live = make(B) || null; } catch (e) { console.warn('ending set', id, e); B.body(); }
  }
  // how deep the river is there (metres to the right and on; below 0: dry)
  deep(right, on) { const g = this.g, h = g.world.heightAt(g.sceneOf(spot(this.o, this.A, right, on)), false); return h === null ? 9 : 0.65 - h; }
  // the cards: `i` of `n` is shown (ui.js); the first four have one more, in another place
  step(i, n) { const m = MORNINGS.has(this.id) ? n - 2 : n - 1; this.k = m > 0 ? Math.min(1, i / m) : 1; }
  put(eid, npc, model, char) { try { this.g.hub.npcs.spawn({ entityId: eid, npcId: npc, localId: eid, model, char, location: null }); } catch { return null; } const n = this.g.npcs.get(eid); if (n) this.ids.push(eid); return n; }
  // he himself stands behind the camera, so that the land, the town and the places are there; the middle of the picture (mission's frame)
  async go(S, most) {
    const g = this.g, raw = g.rawLocation(S.at[0], 0) ?? g.sys.rawPlace(S.at[0]); if (!raw) return null; const km = { x: raw.x + S.at[1] / 1000, y: raw.y + S.at[2] / 1000 };
    let look = S.look; if (S.room) { const l = g.locs.get(S.at[0]), t = (l && l.set_turn) || 0; look = S.look - t; const a = t * rad, [x, z] = S.room; km.x += (x * Math.cos(a) + z * Math.sin(a)) / 1000; km.y -= (z * Math.cos(a) - x * Math.sin(a)) / 1000; } if (S.drive) { const d = S.drive.deg * rad; km.x -= Math.sin(d) * S.drive.from / 1000; km.y -= Math.cos(d) * S.drive.from / 1000; }
    let A = axes(look); const back = Array.isArray(S.cam[0]) ? S.cam[0][0] : 5, at = () => g.kmToF0(km), stand = () => g.placeHero(g.onGround(spot(at(), A, 3, -(back + 6))), yawOf(A, 180));
    this.A = A; this.look = look; const t0 = performance.now(); stand();
    while (!this.gone && performance.now() - t0 < most && g.sys.builtTile(km) && !g.world.tileAt(km.x, km.y)) await wait(120);
    { const T = g.world.land && g.world.land.terrain; while (!this.gone && performance.now() - t0 < Math.min(most, 7000) && T && !g.world.tileAt(km.x, km.y) && !g.places.fine(km)) await wait(120); }          // (its fine form)
    await wait(350); if (this.gone) return null; if (g.places.ensure) g.places.ensure(km, 60);
    if (S.shore !== undefined) { this.sea = at(); const f = this.shore(this.sea, S.shore); if (f) { this.A = A = axes(f.look); this.look = look = f.look; const k = g.f0ToKm(f.o); km.x = k.x; km.y = k.y; } }
    stand(); this.o = g.onGround(at()); return this.o;
  }
  // the nearest wide water from p: the way to it, and the spot `before` metres before its edge
  shore(p, before) {
    const g = this.g, wet = (q) => { const h = g.world.heightAt(g.sceneOf(q), false); return h !== null && h < 0.65 - 0.02; }; let best = null;
    for (let a = 0; a < 360; a += 10) { const A = axes(a); for (let d = 1; d < 70; d += 0.5) { if (best && d >= best.d) break; if (!wet(spot(p, A, 0, d))) continue; let n = 0; for (let j = 2; j <= 26; j += 3) if (wet(spot(p, A, 0, d + j))) n++; if (n > 7) { best = { d, a }; } break; } }
    if (!best) return null; const A = axes(best.a), e = spot(p, A, 0, best.d);          // (straight over the river: the way in which both sides are as far)
    let look = best.a, most = -1; for (let t = -40; t <= 40; t += 10) { const B = axes(best.a + t); let n = 0; for (const x of [-14, -7, 0, 7, 14]) for (const d of [4, 9, 15, 22]) if (wet(spot(e, B, x, d))) n++; if (n > most || (n === most && Math.abs(t) < Math.abs(look - best.a))) { most = n; look = best.a + t; } }
    const L = axes(look); let q = e.clone(); for (let i = 0; i < 30 && wet(q); i++) q = spot(q, L, 0, -0.2); return { look, o: spot(q, L, 0, -before) };
  }
  // the last card: the wall, the crow, the morning
  async morning(bird = 'crow') {
    if (this.dawn) return; this.dawn = true; const M = MORNING, g = this.g; this.strike(); if (this.lit) g.setHour(6.8); if (!await this.go(M, 4000)) return;
    const yaw = Math.atan2(this.A.on.x, this.A.on.z), add = (geo, p, ry) => { const m = new THREE.Mesh(geo, plainMat); m.position.copy(p); m.rotation.y = ry; g.root.add(m); this.things.push(m); return m; };
    add(mudWall(...M.wall), this.o, yaw);
    if (bird === 'crow') { const p = spot(this.o, this.A, M.crow, 0); p.y += M.wall[1] + 0.02; this.crow = add(crowShape(), p, yaw + 1.9); this.crow.scale.setScalar(1.25); this.crowYaw = this.crow.rotation.y; }
    else { const F = this.flyer = new THREE.Group(), white = bird === 'swan'; F.add(new THREE.Mesh(flyerBody(white), plainMat)); for (const s of [-1, 1]) { const w = new THREE.Mesh(tint(wingShape(s), white ? 0xf4f1e8 : 0x4a3a2c), plainMat); w.userData.s = s; F.add(w); } F.userData.white = white; if (white) for (const m of F.children) { const q = m.geometry.attributes.color.array; for (let i = 0; i < q.length; i++) q[i] *= 2.6; } F.scale.setScalar(white ? 1.5 : 2);          // (against the low sun a white bird was brown: lighter than white)
      g.root.add(F); this.things.push(...F.children); }
    this.shots.push(M); this.part = 1; this.t = 0; this.ease = 0;
  }
  // the swan goes up over the wall and away; the vulture turns in the sky, its wings still
  fly() {
    const F = this.flyer, t = this.t, A = this.A, w = F.userData.white, a = t * 0.32, p = w ? spot(this.o, A, -5 + t * 0.75, 9 + t * 0.4) : spot(this.o, A, 1 + Math.cos(a) * 5, 17 + Math.sin(a) * 5); p.y = this.o.y + (w ? 1.1 + Math.min(6, t * 0.3) : 5);
    const q = w ? A.right.clone().multiplyScalar(1.5).addScaledVector(A.on, 0.5) : A.right.clone().multiplyScalar(-Math.sin(a)).addScaledVector(A.on, Math.cos(a)); F.position.copy(p); F.rotation.set(w ? -0.2 : 0, Math.atan2(q.x, q.z), w ? 0 : 0.75, 'YXZ'); const f = w ? Math.sin(t * 7) * 0.55 : 0.16; for (const c of F.children) if (c.userData.s) c.rotation.z = c.userData.s * f;
  }
  update(dt) {
    const S = this.shots[this.part]; if (!S || !this.o) return false; this.t += dt; const g = this.g, e = Math.min(1, this.t / 45), here = this.part === 0;
    // (nearer with the time, and with the cards when he reads fast)
    this.ease += (Math.max(e * (2 - e), here ? this.k * 0.85 : 0) - this.ease) * Math.min(1, dt * 0.7); const k = this.ease, [a, b] = S.cam, up = this.camera.aspect < 1, tall = up && !S.room ? 1.3 : 1, he = here && S.people && S.people[0][4], pan = up && Math.abs(he) > 0.6 ? he * 0.8 : 0, m = (i) => (a[i] + (b[i] - a[i]) * k) * (i ? 1 : tall) + (i === 1 ? pan : 0);          // (held upright: some steps back and toward him, or half of the people are cut off)
    if (here && S.drive) this.drive(S, dt);
    if (here) for (const q of this.spots.values()) { const n = q.n; if (n.gone || S.drive) continue; n.pos.copy(q.p); n.obj.position.copy(q.p); n.speed = 0; n.path = null; n.yaw = q.yaw; n.obj.rotation.y = q.yaw; if (q.lift && n.act) { if (!n.mountObj) { n.mountObj = new THREE.Group(); n.obj.add(n.mountObj); } n.act.lift = q.lift; } }          // (each on his spot: nobody is pushed off a seat or out of the water)
    this.since2 = (this.since2 || 0) + dt; if (this.since2 > 0.7) { this.since2 = 0; this.settle(S); }
    if (here && this.live) this.live(this.t, dt, this.k);
    const am = (i) => (Array.isArray(S.aim) ? S.aim[0][i] + (S.aim[1][i] - S.aim[0][i]) * k : i ? 0 : S.aim), cam = spot(this.o, this.A, m(1), -m(0)), gr = g.ground(cam), look = spot(this.o, this.A, am(1) + pan, am(2)); cam.y = Math.max(this.o.y + m(2), (gr ?? -99) + 1); look.y = this.o.y + am(0);
    this.camera.position.copy(g.sceneOf(cam)); this.camera.lookAt(g.sceneOf(look)); setSight(this.camera, null);          // (the line to the hero's head of the play before: whoever stood on it was not drawn, crowd.js inLine)
    if (this.looks) this.looks.overview = false;
    if (this.flyer) this.fly();
    if (this.crow) { const s = Math.floor(this.t / 1.7); this.crow.rotation.y = this.crowYaw + [0, 0.5, 0.1, -0.6, -0.2][s % 5]; }          // (it turns, as a crow does, in one go)
    return true;
  }
  // the chariot goes on its road, the picture with it, the player's own man behind the camera so that the land is there
  drive(S, dt) {
    const g = this.g, D = S.drive, d = D.deg * rad, v = V(Math.sin(d), 0, -Math.cos(d)); this.way = (this.way || 0) + (this.way > D.from * 1.7 ? 0 : D.speed * dt); const car = this.spots.get('end_bhanu'), n = car && car.n; if (!this.o0) this.o0 = this.o.clone();
    this.o = g.onGround(this.o0.clone().addScaledVector(v, this.way)); if (this.set_) this.set_.group.position.copy(this.o);
    if (n && !n.gone) { n.pos.copy(this.o); n.obj.position.copy(this.o); n.yaw = Math.atan2(v.x, v.z); n.obj.rotation.y = n.yaw; n.racePace = this.way > D.from * 1.7 ? 0 : D.team; n.speed = n.racePace; }
    { const q = this.spots.get('end_ashu'); if (q && q.n.rig && q.n.rideOn) q.n.rig.root.rotation.y = 0.75; }          // (he scolds him, not the road)
    this.since = (this.since || 0) + dt; if (this.since > 6) { this.since = 0; g.placeHero(g.onGround(spot(this.o, this.A, 3, -(S.cam[0][0] + 6))), yawOf(this.A, 180)); }
  }
  // the set of the picture goes, with its flames and their light
  strike() { this.setFree(); if (this.cut) { this.cut = false; setFloors(this.g.world, (this.g.places && this.g.places.yards) || []); } }
  // for test_last_pictures.mjs: who is there, what he does, where he is in the picture (0..1) and whether he stands in a wall
  state() {
    const g = this.g, o = this.o, A = this.A; if (!o) return null; const c = this.camera, see = (p) => { const q = g.sceneOf(p).clone().project(c); return [+((q.x + 1) / 2).toFixed(2), +((1 - q.y) / 2).toFixed(2), q.z < 1]; };
    return { id: this.id, part: this.part, k: this.k, look: Math.round(this.look), ground: +o.y.toFixed(2), hour: g.hour, lamps: this.lampsNow ?? null, set: !!this.set_, flames: this.set_ ? this.set_.flames.filter((f) => f.parent && f.visible).length : 0, camera: [c.position.x, c.position.y, c.position.z].map((x) => +x.toFixed(2)),
      people: this.ids.map((id) => g.npcs.get(id)).filter(Boolean).map((n) => { const q = this.spots.get(n.id) || {}, d = n.pos.clone().sub(o), sat = n.act && ACTS[n.act.id] && ACTS[n.act.id].ground, top = n.obj.position.clone().add(V(0, (n.act && n.act.lift && !sat ? n.act.lift : q.lift || 0) + (sat ? 0.8 : 1.6), 0));
        return { id: n.id, char: n.charId, own: !n.standIn, drawn: !!(n.loaded && n.rig && n.obj.visible && (n.animalObj || n.rig.root.visible)), act: n.act ? n.act.id : null, sat: sat || null, at: [+d.dot(A.right).toFixed(2), +d.dot(A.on).toFixed(2)], y: +(n.pos.y - o.y).toFixed(2), deep: +(0.65 - n.pos.y).toFixed(2), head: see(top), feet: see(n.obj.position.clone()), wall: !!(g.solid && g.solid.on && !g.solid.clearAt(g.sceneOf(n.pos), { r: 0.12, self: n, people: false })) }; }) };
  }
  // everybody goes, and he stands where the story left him
  back() {
    this.gone = true; this.strike(); for (const n of this.away) if (!n.gone) n.obj.visible = true; this.away.clear(); this.was = null; for (const m of this.own) m.dispose(); this.own = []; this.spots.clear();
    for (const i of this.ids) { this.g.acting.stop(i); try { this.g.hub.npcs.despawn(i); } catch { /* gone already */ } } this.ids = [];
    for (const m of this.things) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); } this.things = []; this.shots = []; if (this.flyer) { this.g.root.remove(this.flyer); this.flyer = null; } this.crow = null;
    if (this.lit) { this.lit = false; this.g.setMoon(true); if (this.from && this.from.hour !== undefined) this.g.setHour(this.from.hour); }
    if (this.from) { this.g.placeHero(this.g.onGround(this.g.kmToF0(this.from.km)), this.from.yaw); this.from = null; }
  }
}
