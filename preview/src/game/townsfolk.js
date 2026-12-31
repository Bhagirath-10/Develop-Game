// The town's own people (the owner's decision, Dec 22: "the town's walkers become ordinary townsfolk; the epic's named
// people appear only in their story scenes").  Main.js stands them about near the start (placePeople) and townlife.js
// lives their day; here is who they are and the work they do when nothing else calls them:
//   a greens seller at her basket, a water carrier with a pot on her head, a watchman with his spear, a smith at his
//   anvil, a cowherd boy with his staff, the priest of the household fire sitting at it, a woman sweeping her doorway.
// Each is played by a built body (one without a part in the missions where it can be), in plain clothes (the gold, the
// crowns and the long bows of the epic's people put away), with a Hindi name.  The work is a pose of acting_acts.js
// with its props (acting_props.js), laid over the clip after main.js posed them (townlife.pose).
import * as THREE from 'three';
import { setClip, turnHead } from '../people.js';
import { applyPose, track, skipped } from './player/body.js';
import { ACTS } from './acting_acts.js';
import { makeProp } from './acting_props.js';
import { holdMesh } from '../render/held.js';
import { onHead } from './acting.js';
import { seatOn } from './crown.js';
import { NAMES_PLAIN } from './names_plain.js';
import { dyeFar } from './city_look.js';
import { waits, held, upright } from './sweep.js';

// body: the built character (the first built of the list; the last one is the fallback of game/characters/scene_cast.json); colours: the clothes dyed (linear rgb, by material); hide: the meshes / materials put away
const JEWELS = /^(gold|ruby|emerald|pearl|silver|capcloth|feather|forest_feather|quill|quiverleather|arrow_wood|bone|bead)/i;
const BOW = /^(bow|arrow|arrow_glb|quiver|crown|crown_cap|forest_feather|necklace\d*)/i;
export const TOWNSFOLK = [
  { id: 'town_vendor_champa', en: 'Champa', hi: 'चम्पा', what: { en: 'greens seller', hi: 'साग वाली' }, sex: 'female', body: ['o_shona', 'o_gauri', 'kunti', 'p_vasanti'], work: 'sell', group: 0,
    colours: { Choli: [0.55, 0.32, 0.04], Uttariya: [0.6, 0.12, 0.05], Dhoti: [0.5, 0.42, 0.25] } },
  { id: 'town_water_ganga', en: 'Ganga', hi: 'गंगा', what: { en: 'water carrier', hi: 'पनिहारिन' }, sex: 'female', body: ['o_gauri', 'o_shona', 'kunti', 'p_vasanti'], work: 'carry_pot', well: true, group: 0,
    colours: { Choli: [0.08, 0.2, 0.42], Uttariya: [0.35, 0.05, 0.08], Veil: [0.35, 0.05, 0.08], Dhoti: [0.55, 0.5, 0.38] } },
  { id: 'town_chowki_veeru', en: 'Vira', hi: 'वीर', what: { en: 'watchman', hi: 'पहरेदार' }, sex: 'male', body: ['jayadratha', 'jarasandha', 'o_bahu'], work: 'spear_guard', group: 0, brave: true,
    colours: { Uttariya: [0.3, 0.025, 0.012], Turban: [0.45, 0.2, 0.02], Dhoti: [0.5, 0.45, 0.36] } },
  { id: 'town_smith_bhola', en: 'Bhola', hi: 'भोला', what: { en: 'smith', hi: 'लोहार' }, sex: 'male', body: ['jarasandha', 'jayadratha', 'o_bahu'], work: 'hammer', group: 1, brave: true,
    colours: { Dhoti: [0.16, 0.1, 0.06], Sash: [0.08, 0.05, 0.03] }, hide: /^(uttariya|crown|necklace)/i },
  { id: 'town_cowherd_gopu', en: 'Gopu', hi: 'गोपू', what: { en: 'cowherd boy', hi: 'ग्वाला' }, sex: 'male', body: ['ekalavya', 'p_bhanu'], work: 'herd', child: true, group: 1,
    colours: { Dhoti: [0.6, 0.5, 0.2], Sash: [0.5, 0.1, 0.04] } },
  { id: 'town_priest_haridas', en: 'Agnidatta', hi: 'अग्निदत्त', what: { en: 'fire priest', hi: 'पुरोहित' }, sex: 'male', body: ['vyasa', 'o_armoury_master'], work: 'pray_fire', elder: true, group: 2,
    colours: { Uttariya: [0.6, 0.3, 0.05], Dhoti: [0.7, 0.65, 0.5] } },
  { id: 'town_sweeper_kamla', en: 'Kamla', hi: 'कमला', what: { en: 'housewife', hi: 'गृहिणी' }, sex: 'female', body: ['kunti', 'o_gauri', 'o_shona', 'p_vasanti'], work: 'sweep', group: 3,
    colours: { Veil: [0.55, 0.3, 0.06], Uttariya: [0.55, 0.3, 0.06], Choli: [0.3, 0.07, 0.05], Dhoti: [0.45, 0.4, 0.3] } },
];
// their names for every line and card (hud.name): the gossip stood there as "Town water ganga"
for (const t of TOWNSFOLK) NAMES_PLAIN[t.id] = { en: t.en, hi: t.hi };

let langOf = () => 'en';
export function setTownLang(fn) { langOf = fn; }
// the cast entry main.js uses for a townsman: { id, short, name, sex, glb, colours, ... } with his body's file
export function townCast(manifest, hero, avoid = []) {
  const built = manifest.characters.filter((c) => c.id !== (hero && hero.id));
  const out = [];
  for (const t of TOWNSFOLK) {
    const body = built.find((c) => c.id === t.id) || t.body.map((b) => built.find((c) => c.id === b && !avoid.includes(b))).find(Boolean) || t.body.map((b) => built.find((c) => c.id === b)).find(Boolean)
      || built.find((c) => (c.sex || 'male') === t.sex && !avoid.includes(c.id)) || built[0];
    if (!body) continue;
    const c = { ...body, town: t, id: t.id, body: body.id, en: t.en, hi: t.hi, work: t.work, colours: body.colours };
    Object.defineProperty(c, 'short', { get: () => (langOf() === 'hi' ? t.hi : t.en), enumerable: true });
    Object.defineProperty(c, 'name', { get: () => (langOf() === 'hi' ? `${t.hi}, ${t.what.hi}` : `${t.en}, the ${t.what.en}`), enumerable: true });
    out.push(c);
  }
  return out;
}
// plain clothes: dyed, the gold and the epic's things put away; a boy is small
export function dress(rig, c) {
  const t = c && c.town; if (!rig || !t || c.body === t.id) return;      // (his own body: dressed when it was made)
  const away = [];
  rig.root.traverse((o) => {
    if (!o.isMesh || o.name === 'far_body' || o.name === 'contact_shadow') return;
    const name = (o.userData && o.userData.name) || o.name || '';
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const mname = (mats[0] && mats[0].name || '').replace(/_glb/g, '').replace(/\.\d+$/, '');
    if (BOW.test(name) || JEWELS.test(mname) || (t.hide && (t.hide.test(name) || t.hide.test(mname)))) { away.push(o); return; }
    const out = mats.map((m) => {
      const key = (m.name || '').replace(/_glb/g, '').replace(/\.\d+$/, '').replace(/_mat$/, '');
      const col = t.colours && t.colours[key];
      if (!col || !m.color) return m;
      const k = m.clone(); k.color.setRGB(col[0], col[1], col[2]); if (k.map) k.color.multiplyScalar(1.6); return k;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
  // the far body of the phone tier wears the same (it stood there in the body's own colours past eleven metres)
  if (rig.far) dyeFar(rig, (mat, name) => (BOW.test(name) || JEWELS.test(mat) || (t.hide && (t.hide.test(name) || t.hide.test(mat))) ? false : (t.colours && t.colours[mat]) || null));
  // put away for good (the phone's crowd shows and hides a body's parts by distance: these are not in it any more)
  for (const o of away) if (o.parent) o.parent.remove(o);
  if (t.child) { rig.root.scale.setScalar(0.72); rig.footY *= 0.72; rig.height *= 0.72; }
}

// the work, after main.js posed the people (townlife.pose): the pose of the act and its props, while he is at home
// (not under way, not afraid, not talking to the hero) and not the one of his group who speaks now
const _v = new THREE.Vector3();
export function work(n, dt, talking, hero = null) {
  const c = n.c; const t = c && c.town; if (!t || !n.rig || !n.rig.anim) return;
  const s = n.tl; const home = s && (s.mode === 'home' || (s.mode === 'stay' && s.kind !== 'shrine')) && !s.walking && !n.busy && !n.away;
  const W = n.work || (n.work = { t: Math.random() * 5, props: {}, act: null });
  W.t += dt;
  // what he does: his work at home; on the way, only what goes with walking (the pot on her head, the spear, the staff)
  let act = null;
  if (home && !talking) act = s.mode === 'stay' && s.kind === 'well' && t.well ? 'draw_water' : t.work;
  else if (home && talking) act = t.work === 'pray_fire' ? 'pray_fire' : 'talk';
  else if (s && s.walking && ACTS[t.work].walk && s.mode !== 'flee' && s.why !== 'flee') act = t.work;
  if (act !== W.act) {
    W.act = act;
    const def = ACTS[act] || {};
    // the props of the work stay with the act; the ones that walk (pot, spear, staff) stay while he walks
    const want = act ? { ...(def.props || {}) } : {};
    if (act === 'talk' && ACTS[t.work].walk) Object.assign(want, ACTS[t.work].props || {});
    if (act === 'draw_water') want.head = null;
    props(n, W, want);
    if (def.clip === 'sit_cross') { if (!n.sitting) { setClip(n.rig, 'sit_cross'); n.sitting = true; } }
    else if (n.sitting && t.work === 'pray_fire' && !act) { setClip(n.rig, null); n.sitting = false; }
  }
  // (her broom stands still while he is in its way: sweep.js)
  const up = act === 'sweep' ? waits(n, n.obj.getWorldPosition(_v), n.obj.rotation.y, hero, dt) : 0; if (up) W.t -= dt * up;
  if (!act || skipped(n.rig)) return;
  const def = ACTS[act];
  if (def.pose && act !== 'talk') applyPose(n.rig, n.obj, held(def.pose.keys ? track(def.pose.keys, (W.t / def.pose.period) % 1) : def.pose, up));
  if (def.hop) n.rig.root.position.y = -n.rig.footY + Math.max(0, Math.sin(W.t * 6)) * 0.06;
  for (const k of ['R', 'L', 'head']) {
    const p = W.props[k]; if (!p) continue;
    const o = k === 'head' ? [[0, 1, 0], [0, 0, 1]] : (def.orient && def.orient[k]) || (ACTS[t.work].orient && ACTS[t.work].orient[k]);
    if (o) orient(p, n.obj, up ? upright(o, up) : o, def.sway && def.pose ? Math.sin((W.t / def.pose.period) * Math.PI * 2) * def.sway * (1 - up) : 0);
  }
  const f = W.props.front && W.props.front.userData.flame; if (f) f.scale.set(1, 0.85 + 0.3 * Math.abs(Math.sin(W.t * 9)), 1);
  if (def.head && !talking) turnHead(n.rig, 0, def.head * 0.5);
  if (W.props.head) onHead(W.props.head, n.obj, n.rig, t.child && n.c.body !== t.id ? 0.72 : 1);       // (last: as his head is now)
}
function props(n, W, want) {
  const B = n.rig.bones;
  const slot = { R: B.socket_hand_R || B['DEF-hand.R'], L: B.socket_hand_L || B['DEF-hand.L'], head: B['DEF-spine.006'], front: n.obj };
  for (const k of ['R', 'L', 'head', 'front']) {
    const cur = W.props[k]; const id = want[k] || null;
    if (cur && cur.name === 'prop_' + id) continue;
    if (cur && cur.parent) cur.parent.remove(cur);
    W.props[k] = null;
    if (!id || !slot[k]) continue;
    const m = holdMesh(makeProp(id)); if (!m) continue;      // (on a phone all of them are one draw: render/held.js)
    slot[k].add(m);
    if (k === 'front') m.position.set(0.1, 0, id === 'hearth' ? 0.75 : 0.55);
    else {
      slot[k].updateWorldMatrix(true, false); const sc = new THREE.Vector3(); slot[k].getWorldScale(sc); m.scale.setScalar(1 / Math.max(1e-3, sc.x));
      if (k === 'head') seatOn(m, n.rig, Math.max(1e-3, sc.x)); else m.rotation.set(0, 0, -Math.PI / 2);
    }
    W.props[k] = m;
  }
}
const _oq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const R = new THREE.Vector3(), U = new THREE.Vector3(), F = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
function orient(mesh, obj, [up, fwd], twist) {
  obj.getWorldQuaternion(_oq);
  F.set(0, 0, 1).applyQuaternion(_oq); U.set(0, 1, 0).applyQuaternion(_oq); R.set(-1, 0, 0).applyQuaternion(_oq);
  const u = _a.set(0, 0, 0).addScaledVector(R, up[0]).addScaledVector(U, up[1]).addScaledVector(F, up[2]).normalize();
  const f = _b.set(0, 0, 0).addScaledVector(R, fwd[0]).addScaledVector(U, fwd[1]).addScaledVector(F, fwd[2]);
  if (twist) { u.applyAxisAngle(U, twist); f.applyAxisAngle(U, twist); }
  f.addScaledVector(u, -f.dot(u)).normalize(); f.negate();
  _c.crossVectors(u, f).normalize();
  _m.makeBasis(_c, u, f); _q.setFromRotationMatrix(_m);
  mesh.parent.getWorldQuaternion(_pq); mesh.quaternion.copy(_pq.invert().multiply(_q));
}
// a stand-in of the missions in plain clothes (doc 20 #12, #22: a groom with a crown, a wrestler with a spear): the
// crowns, the gold and gems, the bows, quivers, spears and maces of the epic's people put away for good
const EPIC_THINGS = /^(spear|cone|sphere|bow|bow_string|prop_bow|prop_bow_string|prop_arrow|arrow|arrow_glb|quiver.*|kirita.*|mukuta.*|crown.*|peacock.*|earring.*|necklace\d*|pendant|mace.*|forest_feather.*)$/i;
// one of the epic who has left the world for the forest or the last road ("ascetic" in his mission's model; Sanjaya, who goes to the forest with the old king): cloth of bark, brown and undyed
export const inBark = (n) => /(^|_)ascetic(_|$)|^suta_minister_old$/.test(n.model || '') && /^npc_[a-z]+$/.test(n.npcId || '');
export const BARK_CLOTHES = { plain: true, Dhoti: [0.3, 0.19, 0.1], Uttariya: [0.36, 0.23, 0.12], Sash: [0.2, 0.12, 0.06], Choli: [0.24, 0.15, 0.08], Veil: [0.36, 0.23, 0.12], Turban: [0.3, 0.19, 0.1] };
// a simple body's shape with some of its parts left out (null: it has none of them)
function without(s, gone) {
  const runs = s.userData.runs, off = runs && s.index ? runs.filter(gone) : []; if (!off.length) return null;
  const g = new THREE.BufferGeometry(), A = s.index.array, keep = []; for (const [k, a] of Object.entries(s.attributes)) g.setAttribute(k, a);
  for (let i = 0; i < A.length; i += 3) if (!off.some((r) => A[i] >= r.v0 && A[i] < r.v1)) keep.push(A[i], A[i + 1], A[i + 2]);
  g.setIndex(new THREE.BufferAttribute(new A.constructor(keep), 1)); g.boundingBox = s.boundingBox; g.boundingSphere = s.boundingSphere; g.userData = s.userData; return g;
}
export function plainClothes(rig, bare = false) {          // bare: the rings and guards of his arms too, of whatever metal
  if (!rig) return 0;
  const away = [], epic = (name, mat) => (bare && /^(armlet|bracer|bangle|ring)/i.test(name || '')) || EPIC_THINGS.test(String(name || '').replace(/\.\d+$/, '')) || JEWELS.test(String(mat || '').replace(/_glb/g, '').replace(/\.\d+$/, ''));
  rig.root.traverse((o) => {
    if (!o.isMesh || o.name === 'far_body' || o.name === 'contact_shadow') return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (epic((o.userData && o.userData.name) || o.name, m && m.name)) away.push(o);
  });
  for (const o of away) if (o.parent) o.parent.remove(o);
  // his simplified figure without them too (its shape is shared by all who wear the body: he gets his own list of its triangles): a quiver, a spear on the
  // back and gold on the arms came and went as he was drawn simply or whole
  const far = rig.far && rig.far.mesh, g = far && without(far.geometry, (r) => epic(r.name, r.mat)); if (g) far.geometry = g;
  return away.length;
}
// a king's crown and the gold on his arms, taken off and put on again (disguise.js: Karna is made king in the middle of chapter 2): on the whole
// body the parts are put away (crowd.js and joined.js leave out what is put away), on the simple one their triangles are left out of his own list
const KINGS = /^(mukuta|kirita|crown|armlet|bracer)/i;
export function kingly(rig, on) {
  if (!rig || !rig.root || !!rig.uncrowned === !on) return 0; rig.uncrowned = !on; let n = 0; const far = rig.far && rig.far.mesh, whole = rig.detailOn !== false;
  rig.root.traverse((o) => { if (!o.isMesh || o === far || o.userData.joined || !KINGS.test((o.userData && o.userData.name) || o.name || '')) return; o.userData.away = !on; o.visible = on && whole; n++; });
  if (far && far.geometry.index) {
    if (on) { if (rig.crownedFar) far.geometry = rig.crownedFar; rig.crownedFar = null; } else { const g = without(far.geometry, (r) => KINGS.test(r.name || '')); if (g) { rig.crownedFar = far.geometry; far.geometry = g; } }
  }
  return n;
}

// the test's view of them (test_acting.mjs)
export function townInfo(n) {
  const W = n.work || {}; const t = n.c && n.c.town;
  return { id: n.c.id, name: n.c.short, en: t ? t.en : null, hi: t ? t.hi : null, work: t ? t.work : null, act: W.act || null, props: Object.fromEntries(Object.entries(W.props || {}).filter(([, v]) => v).map(([k, v]) => [k, v.name.replace('prop_', '')])),
    sitting: !!n.sitting, child: !!(t && t.child), mode: n.tl ? n.tl.mode : null };
}
