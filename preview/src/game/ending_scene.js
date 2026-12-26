// What the four endings show (ui/story.js cards; ch18).  The cards told of the master of arms, of the wheel, of the boy king and of the man
// at the gate over one slow flight high above the houses, and nobody was to be seen.  Now the camera stands at the height of a man
// near the thing each ending names, with a few people there, and goes slowly nearer; the last card, "The last morning", is always in
// the light of the morning: a low wall by the road to the north, on which the sons of Pandu went, and a crow on it.
//   dharma   the yard of the school of arms: the old soldier teaches four boys        soldier  the potter's yard: he sits at the wheel, his mother
//   kuru     the gate of the king's palace: the young king, Kripa and his guard                 by her pots, children sit round him
//   shadow   the west gate of Hastinapura in the evening, from outside: one man alone before it
// Everything is there already (people, places, the crow of owl_tree.js); nothing new is loaded.  Kshetra has no gate that still stands,
// so the last one is a gate of the city he does not go into (our choice, like the wall and the crow).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { crowShape, wingShape } from './owl_tree.js';
import { part, plainMat } from './prop_plain.js';
import { setSight } from '../render/sightcut.js';
import { plainClothes } from './townsfolk.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rad = Math.PI / 180, wait = (ms) => new Promise((r) => setTimeout(r, ms));
// at: a place and metres east / north of it; look: the way the camera looks (0 north, 90 east); cam: [metres back, to the right, up] at the
// first card and at the last but one; aim: the height looked at; people: [id, npc, model, act, metres to the right, metres on, the way he
// looks: 0 to the camera, 90 to the right of the picture ..., 1: his simple body on a phone (five whole ones were 132 draws)]
const HE = ['npc_x_end_sainik', 'p_sainik'];          // (by another id: whom the player plays stands nowhere else, heroes.js doubles)
export const SCENES = {
  dharma: { at: ['loc_school_yard', 0, 0], look: 20, cam: [[4.9, -1.2, 2.3], [3.5, 0.5, 1.95]], aim: 0.55, people: [
    ['master', HE, 'sainik_old_master', 'teach', 0.75, 1.5, -40, 1], ['boy1', 'npc_x_end_boy_a', 'boy_student', 'aim_bow', -1.4, 2, -105, 1], ['boy2', 'npc_x_end_boy_b', 'boy_student_2', 'listen', -2.3, 0.9, 100, 1],
    ['boy3', 'npc_x_end_boy_c', 'boy_student_3', 'hold_bow', -0.75, 0.3, 140, 1], ['boy4', 'npc_x_end_boy_d', 'boy_student_4', 'listen', 2.2, 0.7, -120, 1]] },
  kuru: { at: ['loc_hastinapura_palace_gate', 0, 0], look: 0, cam: [[5.6, 1.6, 2.3], [3.9, 0.5, 1.95]], aim: 0.82, people: [
    ['king', 'npc_parikshit', 'king_young', 'stately', 0.1, 1.5, 10], ['guard', HE, 'sainik_old_guard', 'spear_guard', 1.35, 1.3, -8], ['guard2', 'npc_x_end_guard', 'palace_guard', 'spear_guard', -2.6, 2.4, 0, 1], ['kripa', 'npc_kripa', 'acharya_old', 'listen', -1.2, 1.1, 35, 1]] },
  soldier: { at: ['loc_potter_house', -5.6, 4.2], look: -12, cam: [[5, 1.4, 2.4], [3.6, 0.3, 2]], aim: 0.05, home: true, people: [
    ['potter', HE, 'sainik_old_potter', 'cook', 1.05, 0.1, -70], ['gauri', 'npc_o_gauri', 'potter_woman_old', 'sit', 2.5, 1.2, -20], ['child1', 'npc_x_end_child_a', 'child_boy', 'sit', -1.4, -0.4, 125], ['child2', 'npc_x_end_child_b', 'child_girl', 'sit', -0.5, -1.2, 160],
    ['child3', 'npc_x_end_child_c', 'child_boy_2', 'sit', -1.8, 0.8, 95]] },
  shadow: { at: ['loc_hastinapura_west_gate', 70, -90], look: 90, cam: [[5.4, -1.5, 2.2], [3.9, 0.2, 1.8]], aim: 1.12, people: [['man', HE, 'sainik_old', 'sad', 0.5, 0, 180]] },
};
// (the bird of the card: a crow on the wall that waits for rice; a white swan that rises from the river, a vulture that turns over the field)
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
export class EndingScene {
  constructor(g, camera, looks) { this.g = g; this.camera = camera; this.looks = looks; this.ids = []; this.things = []; this.t = 0; this.part = 0; this.shots = []; }
  // true when it stands; while the picture is black, `most` ms at most
  async set(id, most = 9000) {
    const S = SCENES[id], g = this.g; if (!S) return false; this.id = id; this.gone = false; this.from = { km: g.hub.world.playerPosition(), yaw: g.state.yaw };
    const o = await this.go(S, most); if (!o) { this.back(); return false; }
    for (const [name, npc, model, act, right, on, turn] of S.people) {
      const eid = 'end_' + name, [id, char] = [].concat(npc), n = this.put(eid, id, model, char); if (!n) continue; const p = g.onGround(spot(o, this.A, right, on));
      g.placeNpc(n, p); n.home = p.clone(); n.yaw = yawOf(this.A, turn); n.obj.rotation.y = n.yaw; n.faceTarget = p.clone().add(V(Math.sin(n.yaw) * 8, 0, Math.cos(n.yaw) * 8)); g.acting.perform(eid, act, {});
    }
    const t0 = performance.now(); while (performance.now() - t0 < most && this.ids.some((i) => { const n = g.npcs.get(i); return n && !n.loaded; })) await wait(120);
    const here = this.ids.map((i) => g.npcs.get(i)).filter((n) => n && n.rig); if (S.home) for (const n of here) plainClothes(n.rig, true); for (const [name, , , , , , , far] of S.people) { const n = far && g.npcs.get('end_' + name); if (n && n.rig) n.rig.plain = true; }          // (no bow, no spear, no gold at the wheel)
    this.shots = [S]; return true;
  }
  put(eid, npc, model, char) { try { this.g.hub.npcs.spawn({ entityId: eid, npcId: npc, localId: eid, model, char, location: null }); } catch { return null; } const n = this.g.npcs.get(eid); if (n) this.ids.push(eid); return n; }
  // he himself stands behind the camera, so that the land, the town and the places are there; the middle of the picture (mission's frame)
  async go(S, most) {
    const g = this.g, raw = g.rawLocation(S.at[0], 0) ?? g.sys.rawPlace(S.at[0]); if (!raw) return null; const km = { x: raw.x + S.at[1] / 1000, y: raw.y + S.at[2] / 1000 }, A = axes(S.look), at = () => g.kmToF0(km);
    this.A = A; const t0 = performance.now(); g.placeHero(g.onGround(spot(at(), A, 3, -(S.cam[0][0] + 6))), yawOf(A, 180));
    while (!this.gone && performance.now() - t0 < most && g.sys.builtTile(km) && !g.world.tileAt(km.x, km.y)) await wait(120);
    await wait(350); if (this.gone) return null; if (g.places.ensure) g.places.ensure(km, 60); g.placeHero(g.onGround(spot(at(), A, 3, -(S.cam[0][0] + 6))), yawOf(A, 180)); return (this.o = g.onGround(at()));
  }
  // the last card: the wall, the crow, the morning
  async morning(bird = 'crow') {
    if (this.dawn) return; this.dawn = true; const M = MORNING, g = this.g; if (!await this.go(M, 4000)) return;
    const yaw = Math.atan2(this.A.on.x, this.A.on.z), add = (geo, p, ry) => { const m = new THREE.Mesh(geo, plainMat); m.position.copy(p); m.rotation.y = ry; g.root.add(m); this.things.push(m); return m; };
    add(mudWall(...M.wall), this.o, yaw);
    if (bird === 'crow') { const p = spot(this.o, this.A, M.crow, 0); p.y += M.wall[1] + 0.02; this.crow = add(crowShape(), p, yaw + 1.9); this.crow.scale.setScalar(1.25); this.crowYaw = this.crow.rotation.y; }
    else { const F = this.flyer = new THREE.Group(), white = bird === 'swan'; F.add(new THREE.Mesh(flyerBody(white), plainMat)); for (const s of [-1, 1]) { const w = new THREE.Mesh(tint(wingShape(s), white ? 0xf4f1e8 : 0x4a3a2c), plainMat); w.userData.s = s; F.add(w); } F.userData.white = white; if (white) for (const m of F.children) { const q = m.geometry.attributes.color.array; for (let i = 0; i < q.length; i++) q[i] *= 2.6; } F.scale.setScalar(white ? 1.5 : 2);          // (against the low sun a white bird was brown: lighter than white)
      g.root.add(F); this.things.push(...F.children); }
    this.shots.push(M); this.part = 1; this.t = 0;
  }
  // the swan goes up over the wall and away; the vulture turns in the sky, its wings still
  fly() {
    const F = this.flyer, t = this.t, A = this.A, w = F.userData.white, a = t * 0.32, p = w ? spot(this.o, A, -5 + t * 0.75, 9 + t * 0.4) : spot(this.o, A, 1 + Math.cos(a) * 5, 17 + Math.sin(a) * 5); p.y = this.o.y + (w ? 1.1 + Math.min(6, t * 0.3) : 5);
    const q = w ? A.right.clone().multiplyScalar(1.5).addScaledVector(A.on, 0.5) : A.right.clone().multiplyScalar(-Math.sin(a)).addScaledVector(A.on, Math.cos(a)); F.position.copy(p); F.rotation.set(w ? -0.2 : 0, Math.atan2(q.x, q.z), w ? 0 : 0.75, 'YXZ'); const f = w ? Math.sin(t * 7) * 0.55 : 0.16; for (const c of F.children) if (c.userData.s) c.rotation.z = c.userData.s * f;
  }
  update(dt) {
    const S = this.shots[this.part]; if (!S || !this.o) return false; this.t += dt; const g = this.g, e = Math.min(1, this.t / 45), k = e * (2 - e), [a, b] = S.cam, m = (i) => a[i] + (b[i] - a[i]) * k;
    const cam = spot(this.o, this.A, m(1), -m(0)), gr = g.ground(cam), look = this.o.clone(); cam.y = Math.max(this.o.y + m(2), (gr ?? -99) + 1); look.y += S.aim;
    this.camera.position.copy(g.sceneOf(cam)); this.camera.lookAt(g.sceneOf(look)); setSight(this.camera, null);          // (the line to the hero's head of the play before: whoever stood on it was not drawn, crowd.js inLine)
    if (this.looks) this.looks.overview = false;
    if (this.flyer) this.fly();
    if (this.crow) { const s = Math.floor(this.t / 1.7); this.crow.rotation.y = this.crowYaw + [0, 0.5, 0.1, -0.6, -0.2][s % 5]; }          // (it turns, as a crow does, in one go)
    return true;
  }
  // everybody goes, and he stands where the story left him
  back() {
    this.gone = true;
    for (const i of this.ids) { this.g.acting.stop(i); try { this.g.hub.npcs.despawn(i); } catch { /* gone already */ } } this.ids = [];
    for (const m of this.things) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); } this.things = []; this.shots = []; if (this.flyer) { this.g.root.remove(this.flyer); this.flyer = null; } this.crow = null;
    if (this.from) { this.g.placeHero(this.g.onGround(this.g.kmToF0(this.from.km)), this.from.yaw); this.from = null; }
  }
}
