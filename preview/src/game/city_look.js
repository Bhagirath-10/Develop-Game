// The looks of the living street (city_life.js): a few built bodies made into many people who do not look alike.
//   Wardrobe   takes one copy of a body (people.js loadCharacter) and dresses it as often as wanted: other dyes, a turban
//              or none, a beard, moustache or a shaved chin, grey hair, a woman's veil, a man's shawl, darker or lighter
//              skin, taller, stouter, a child's size and head; the swords, bows, belts and jewels of the story put away
//   Load       what a person carries and how he holds it: a pot, a basket, a sack or wood on the head, a yoke with two
//              baskets on the shoulder, a bundle in the arms, a staff, a spear, a broom, a lamp
// Nothing here is loaded from a file: the clothes' colours, the veil, the shawl and the loads are made in code (our own
// work).  A person's far version (people.js far_body: one mesh with the colours in its corners) is dyed the same, so he
// does not change his clothes at eleven metres.  The meshes' corners are shared by all copies; only the colours (3 bytes a
// corner) and the list of triangles are a person's own, and they are written over, not made again, when he is dressed anew.
import { seatAt } from './crown.js';
import { underPicture } from './dye.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyPose, track } from './player/body.js';
import { ACTS } from './acting_acts.js';
import { makeProp } from './acting_props.js';
import { DYES, realChild } from './city_rules.js';
import { folkBody, folkReady, cutCloths, tuck } from './city_cloth.js';
import { RQ } from '../render/quality.js';
import { burns } from '../render/burning.js';
import { skinWith } from '../render/people_look.js';
import { held, upright } from './sweep.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const nameOf = (o) => (o.userData && o.userData.name) || o.name || '';
const matName = (m) => ((m && m.name) || '').replace(/_glb/g, '').replace(/\.\d+$/, '').replace(/_mat$/, '');
// never on a passer-by: weapons, crowns, gold and gems, the hunter's feathers, the soldier's straps
const AWAY_MAT = /^(gold|ruby|emerald|pearl|silver|capcloth|feather|forest_feather|quill|quiverleather|arrow_wood|bone|bead|spear|leather|steel|iron|seed|wood)/i;
const AWAY_NAME = /^(bow|arrow|quiver|crown|mukuta|kirita|spear|cone|sphere|mace|sword|shield|necklace|pendant|peacock|strap|bracer)/i;
const CLOTHS = /^(dhoti|sash|choli|blouse|skirt|sari|lungi|uttariya|veil|shawl|turban)/i, MAPPED = 1.55;
const HAIR = /^hair_\d+_(shell|cap|cards)|^hair_cap/i;

// ---------------------------------------------------------------- one body's parts, found once for each model
const kits = new WeakMap();        // the far body's shared position attribute -> its runs
function headFrame(rig) {
  rig.root.updateMatrixWorld(true);
  const b = rig.bones['DEF-spine.006']; const p = b.getWorldPosition(V()); rig.root.worldToLocal(p); return p;
}
// the triangles of a hair mesh without the beard (the hair in front of and below the ears), and without the moustache too
const shaved = new WeakMap();
function hairVariant(geo, headY, headZ, keep) {
  let v = shaved.get(geo); if (!v) shaved.set(geo, (v = {}));
  if (v[keep]) return v[keep];
  const pos = geo.attributes.position, ix = geo.index, out = [];
  for (let t = 0; t < ix.count; t += 3) {
    let y = 0, z = 0; for (let k = 0; k < 3; k++) { const i = ix.getX(t + k); y += pos.getY(i) / 3; z += pos.getZ(i) / 3; }
    if (isBeard(y, z, headY, headZ)) { if (keep === 'none' || isChin(y, headY)) continue; }
    out.push(ix.getX(t), ix.getX(t + 1), ix.getX(t + 2));
  }
  const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
  g.setIndex(pos.count > 65535 ? new THREE.Uint32BufferAttribute(out, 1) : new THREE.Uint16BufferAttribute(out, 1));
  g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere;
  return (v[keep] = g);
}
// (metres of the body: the head bone sits at the skull's base, about the height of the ear's lower end)
export const isBeard = (y, z, hy, hz) => y < hy + 0.045 && z > hz + 0.02;
const isChin = (y, hy) => y < hy + 0.0;

// fewer triangles over the same corners (the simplifier's own error in parts of the size; what it cannot do stays whole)
const thins = new Map();
export function fewer(ix, pos, tris, err = 0.05) {
  let out = thins.get(ix); if (out) return out; out = ix.array;
  if (ix.count / 3 > tris) try {
    const F = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { F[i * 3] = pos.getX(i); F[i * 3 + 1] = pos.getY(i); F[i * 3 + 2] = pos.getZ(i); }
    const [l] = MeshoptSimplifier.simplify(new Uint32Array(ix.array), F, 3, tris * 3, err, []); if (l && l.length >= 300) out = l;
  } catch { /* whole */ }
  thins.set(ix, out); return out;
}
// an animal's mesh with fewer triangles, for one further off (made once for all of its kind)
export function thinMesh(g, tris) { const ix = g.index; if (!ix) return g; let t = thins.get(g); if (!t) { const a = fewer(ix, g.attributes.position, tris); t = g; if (a !== ix.array) { t = new THREE.BufferGeometry(); for (const [k, x] of Object.entries(g.attributes)) t.setAttribute(k, x); t.setIndex(new THREE.BufferAttribute(g.attributes.position.count > 65535 ? new Uint32Array(a) : new Uint16Array(a), 1)); t.boundingBox = g.boundingBox; t.boundingSphere = g.boundingSphere; } thins.set(g, t); } return t; }

// the far body: which run of corners belongs to which part's material (people.js puts part after part, each in one colour)
export function farRuns(rig) {
  const far = rig.far && rig.far.mesh; if (!far) return null;
  const pos = far.geometry.attributes.position, col = far.geometry.attributes.color; let runs = kits.get(pos); if (runs) return runs;
  if (far.geometry.userData.runs) { runs = far.geometry.userData.runs.map((r) => ({ ...r })); kits.set(pos, runs); return runs; }       // (people.js wrote them down)
  runs = []; let start = 0;
  const parts = rig.far.hide.map((o) => ({ o, pos: o.geometry.attributes.position }));
  const find = (i) => {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    for (const p of parts) for (let k = 0; k < p.pos.count; k++) if (Math.fround(p.pos.getX(k)) === x && Math.fround(p.pos.getY(k)) === y && Math.fround(p.pos.getZ(k)) === z) return p.o;
    return null;
  };
  for (let i = 1; i <= pos.count; i++) {
    if (i < pos.count && col.getX(i) === col.getX(start) && col.getY(i) === col.getY(start) && col.getZ(i) === col.getZ(start)) continue;
    const o = find(start); const m = o && (Array.isArray(o.material) ? o.material[0] : o.material);
    // (tint: what the cloth's own picture makes of a dye on the whole body, Wardrobe.dye below; the far body has no pictures)
    const c = [col.getX(start), col.getY(start), col.getZ(start)], tint = m && m.map && CLOTHS.test(matName(m)) ? [m.color.r, m.color.g, m.color.b].map((x, k) => Math.min(1.3, (c[k] / Math.max(x, 1e-3)) * MAPPED)) : null;
    runs.push({ v0: start, v1: i, mat: matName(m), name: o ? nameOf(o) : '', c, tint }); start = i;
  }
  kits.set(pos, runs); return runs;
}

// how one part of the far body is dressed: its colour into rgb (linear), and 0: put away, 1: worn, 2: hair without the beard
const _rgb = [0, 0, 0];
export function runDress(r, look, { up, lo, hd, woman, beard, grey }, rgb) {
  let k = 1, d = null; const mn = r.mat, c = r.c;
  if (AWAY_MAT.test(mn) || AWAY_NAME.test(r.name)) k = 0;
  else if (/^turban/i.test(mn)) { d = hd; k = hd && !woman ? 1 : 0; }
  else if (/^(uttariya|shawl)/i.test(mn)) { d = woman && hd ? hd : up; k = woman || look.shawl ? 1 : 0; }
  else if (/^veil/i.test(mn)) { d = hd; k = hd ? 1 : 0; }
  else if (/^(choli|blouse)/i.test(mn)) d = up; else if (/^sash/i.test(mn)) d = woman ? lo : up; else if (/^(dhoti|skirt|sari|lungi)/i.test(mn)) d = lo;
  else if (mn === 'hair_face') { d = grey ? GREY : c; k = r.name === 'moustache' && (woman || beard === 'none' || look.cls === 'child') ? 0 : 1; }          // (drawn brows and moustache: city_cloth.js)
  else if (/^human\.body/i.test(mn) || mn === 'mouth') { rgb[0] = c[0] * look.skin; rgb[1] = c[1] * look.skin; rgb[2] = c[2] * look.skin; return 1; }
  else if (HAIR.test(mn)) { d = grey ? GREY : c; k = beard === 'dark' || beard === 'grey' || woman ? 1 : 2; if (woman && hd && /cards/i.test(mn)) k = 0; }        // (a woman's braid lies under her veil)
  const q = d || c, s = r.shade || 1, t = d && r.tint; for (let e = 0; e < 3; e++) rgb[e] = q[e] * s * (t ? t[e] : 1); return k;        // (shade: the folds of a skirt)
}
const GREY = [0.27, 0.262, 0.25], GREYER = 10;          // (the simple body's grey; and how much lighter that makes the black hair's picture: at 3.6 an old man's hair was still black)
// what a look wears, in the wardrobe's words
// a woman under a veil wears a blouse of its cloth, a little darker: her arm moves and the wide veil hangs still, and where
// the sleeve came through it stood in ragged patches of another colour (doc 20, row 31)
const upperOf = (look, woman) => (woman && look.head ? DYES[look.head].map((v) => v * 0.82) : DYES[look.upper]);
export function wornOf(look, woman) { return { up: upperOf(look, woman), lo: DYES[look.lower], hd: look.head ? DYES[look.head] : null, woman, beard: woman ? 'dark' : look.beard, grey: look.beard === 'grey' || (look.cls === 'old' && woman) }; }
function paintRun(col, r, rgb) {
  const a = Math.min(255, Math.round(rgb[0] * 255)), b = Math.min(255, Math.round(rgb[1] * 255)), e = Math.min(255, Math.round(rgb[2] * 255));
  for (let v = r.v0; v < r.v1; v++) { col.array[v * 3] = a; col.array[v * 3 + 1] = b; col.array[v * 3 + 2] = e; }
}
// another person's far body dyed (townsfolk.js): dye(material's name, mesh's name) says [r, g, b], false (put away) or null (as
// it is).  The corners stay shared with the other copies, the colours and the triangles become his own
export function dyeFar(rig, dye) {
  const far = rig.far && rig.far.mesh, runs = farRuns(rig); if (!far || !runs) return false;
  const s = far.geometry, n = s.attributes.position.count, g = new THREE.BufferGeometry(), keep = [], of = new Uint8Array(n); const col = new THREE.BufferAttribute(new Uint8Array(n * 3), 3, true);
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(k, s.attributes[k]);
  // (the head keeps its picture, render/face_picture.js: its corners stand in the colour that picture is told from; the clothes are plain in their dye)
  const u = s.attributes.uv, uv = u && runs.some((r) => r.head) ? new THREE.BufferAttribute(new Float32Array(n * 2), 2) : null; if (uv) g.setAttribute('uv', uv);
  runs.forEach((r, i) => {
    const d = dye(r.mat, r.name); keep[i] = d !== false; of.fill(i, r.v0, r.v1); if (!r.head) { paintRun(col, r, d || r.c); return; } paintRun(col, r, d ? r.head.map((h, k) => (d[k] / Math.max(0.004, r.c[k])) * h) : r.head);
    for (let v = r.v0; v < r.v1; v++) { if (uv && (u.getX(v) || u.getY(v))) uv.setXY(v, u.getX(v), u.getY(v)); else { const c = r.sight ? r.sight.slice((v - r.v0) * 3, (v - r.v0) * 3 + 3) : d || r.c; for (let k = 0; k < 3; k++) col.array[v * 3 + k] = Math.min(255, Math.round(c[k] * 255)); } }
  }); g.setAttribute('color', col);
  const ix = s.index.array, out = []; for (let t = 0; t < ix.length; t += 3) if (keep[of[ix[t]]]) out.push(ix[t], ix[t + 1], ix[t + 2]);
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1)); g.boundingSphere = s.boundingSphere; g.boundingBox = s.boundingBox; far.geometry = g; return true;
}

// (the desktop's people have no far body: their skin and hair alone, to cut a veil by; one for all copies)
const cuts = new WeakMap();
function clothBody(rig) {
  const l = []; rig.root.traverse((o) => { if (!o.isSkinnedMesh) return; const m = matName(Array.isArray(o.material) ? o.material[0] : o.material); if (/^human\.body/i.test(m) || HAIR.test(m)) l.push([o, m]); }); const k = l.length ? l[0][0].geometry : rig; if (cuts.has(k)) return cuts.get(k);
  const P = [], runs = []; for (const [o, mat] of l) { const p = o.geometry.attributes.position, v0 = P.length / 3; for (let i = 0; i < p.count; i++) P.push(p.getX(i), p.getY(i), p.getZ(i)); runs.push({ v0, v1: P.length / 3, mat, name: nameOf(o) }); }
  const b = { attributes: { position: new THREE.Float32BufferAttribute(P, 3) }, runs }; cuts.set(k, b); return b;
}

// ---------------------------------------------------------------- the wardrobe of one copy
// before a body's first wardrobe: its far body made in small steps
export const clothesReady = (rig) => folkReady(rig, farRuns(rig));
export class Wardrobe {
  constructor(rig, body) {
    this.rig = rig; this.body = body; this.look = null;
    this.footY = rig.footY; this.height = rig.height;
    this.parts = { turban: [], cloth: [], hair: [], skin: [], wrap: [] };
    const away = [];
    rig.root.traverse((o) => {
      if (!o.isMesh || o.name === 'far_body' || o.name === 'contact_shadow') return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material, mn = matName(m), n = nameOf(o);
      if (AWAY_MAT.test(mn) || AWAY_NAME.test(n) || /cornea/i.test(mn)) { away.push(o); return; }
      const e = { o, m, base: m.color ? m.color.clone() : new THREE.Color(1, 1, 1), geo: o.geometry, parent: o.parent, mn };
      if (/^turban/i.test(mn)) this.parts.turban.push(e);
      else if (HAIR.test(mn)) this.parts.hair.push(e);
      else if (/^human\.body/i.test(mn)) this.parts.skin.push(e);
      else if (/^(uttariya|veil|shawl)/i.test(mn)) this.parts.wrap.push(e);
      else if (/^(dhoti|sash|choli|blouse|skirt|sari|lungi)/i.test(mn)) this.parts.cloth.push(e);
    });
    for (const o of away) if (o.parent) o.parent.remove(o);
    this.head = headFrame(rig);
    // a far body of his own: the corners shared, the colours and the triangles his
    const far = rig.far && rig.far.mesh, runs = farRuns(rig);
    if (far && runs) {
      // (the street's own far body, every garment whole: city_cloth.js; the near list and, for further off, the thinner one after it)
      const B = (this.folk = folkBody(rig, runs)), g = new THREE.BufferGeometry(), n = B.of.length; this.runs = B.runs; this.lists = B.lists;
      for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(k, B.attributes[k]);
      g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 3), 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(B.lists[0].length + B.lists[1].length), 1));
      g.boundingSphere = far.geometry.boundingSphere; g.boundingBox = far.geometry.boundingBox; g.userData.runs = B.runs; far.geometry = g; this.farGeo = g; kits.set(B.attributes.position, B.runs);
    }
    tuck(rig);
    this.speeds = rig.anim ? rig.anim.loco.map((c) => ({ v: c.v, stride: c.stride })) : [];
  }
  show(e, on) { if (on) { if (e.o.parent !== e.parent) e.parent.add(e.o); } else if (e.o.parent) e.o.parent.remove(e.o); }
  dye(m, base, d, k = 1) {
    if (!d) { m.color.copy(base); return; }
    m.color.setRGB(d[0], d[1], d[2]); if (m.map) underPicture(m, d); m.color.multiplyScalar(k);
  }
  // dress him: look = city_rules.js randomLook
  wear(look) {
    const P = this.parts, rig = this.rig; this.look = look; const child = look.cls === 'child', woman = P.cloth.some((e) => /choli|blouse/i.test(e.mn));
    const up = upperOf(look, woman), lo = DYES[look.lower], hd = look.head && DYES[look.head];
    for (const e of P.cloth) this.dye(e.m, e.base, /choli|blouse/i.test(e.mn) ? up : /sash/i.test(e.mn) ? (woman ? lo : up) : lo, /sash/i.test(e.mn) ? 0.8 : 1);
    for (const e of P.turban) { this.show(e, !!hd && !woman); if (hd) this.dye(e.m, e.base, hd); }
    for (const e of P.wrap) { const on = /veil/i.test(e.mn) ? !!hd : woman || look.shawl; this.show(e, on); this.dye(e.m, e.base, /veil/i.test(e.mn) || (woman && hd) ? hd : up); }
    for (const e of P.skin) e.m.color.copy(e.base).multiplyScalar(look.skin);
    const beard = woman ? 'dark' : look.beard, grey = look.beard === 'grey' || (look.cls === 'old' && woman), all = beard === 'dark' || beard === 'grey';
    // (the hair's soft edge is in the skin's own colour: none where the beard was, light where the hair is)
    for (const e of P.skin) e.o.geometry = all && !grey ? e.geo : skinWith(e.geo, (all ? 'all' : beard) + (grey ? '_grey' : ''), all ? null : (y, z) => isBeard(y, z, this.head.y, this.head.z) && (beard === 'none' || isChin(y, this.head.y)), grey ? GREYER : 1);
    for (const e of P.hair) {
      const cards = /cards/i.test(e.mn);
      // (the moustache is loose cards of its own; a woman's cards are her hair: under a veil only the braid's cap stays)
      if (cards && !woman) this.show(e, beard === 'dark' || beard === 'grey' || beard === 'moustache');
      else if (cards) this.show(e, !hd || !this.canVeil());
      else e.o.geometry = beard === 'dark' || beard === 'grey' || woman ? e.geo : hairVariant(e.geo, this.head.y, this.head.z, beard);
      if (grey) e.m.color.setRGB(...(e.m.map ? [GREYER, GREYER, GREYER * 1.02] : [0.2, 0.172, 0.145]));          // (a cap without a picture was chalk white)
      else e.m.color.copy(e.base);
    }
    // the made cloth
    const veiled = woman && !!hd && !P.wrap.some((e) => /veil/i.test(e.mn));
    this.made('veil', veiled, 'DEF-spine.006', hd); this.made('mantle', veiled, 'DEF-spine.003', hd); this.made('shawl', !woman && look.shawl && !P.wrap.length, 'DEF-spine.003', up);
    // his size; the gait's step with it, so the feet do not slide
    const s = look.tall, real = child && realChild(this.body), k = real ? 1 + (s - 0.67) * 0.8 : s;
    rig.root.scale.set(k * look.wide, k, k * look.wide); rig.footY = this.footY * k; rig.height = this.height * k; rig.root.position.y = -rig.footY;
    if (rig.anim) rig.anim.loco.forEach((c, i) => { c.v = this.speeds[i].v * k; c.stride = this.speeds[i].stride * k; });
    this.headK = child && !real ? 1.3 : 1;
    this.wearFar(look, { up, lo, hd, woman, beard, grey });
    this.k = k;
  }
  canVeil() { return true; }
  // the cloths cut to this body (one cut for all its copies); without a far body (the desktop) from the common measures
  cloths() {
    if (this.cut_) return this.cut_; const at = (b, d) => { const o = this.rig.bones[b]; if (!o) return d; this.rest(o); return this.bonePos.clone(); };
    const head = at('DEF-spine.006', V(0, this.height - 0.22, 0)), chest = at('DEF-spine.003', V(0, this.height * 0.68, 0)), arm = at('DEF-upper_arm.L', V(0.15, this.height * 0.81, 0)); arm.x = Math.abs(arm.x);
    return (this.cut_ = cutCloths(this.folk || clothBody(this.rig), { head, chest, arm }));
  }
  made(id, on, bone, d) {
    let m = this[id];
    if (!on || !d) { if (m && m.parent) m.parent.remove(m); return; }
    if (!m) {
      m = this[id] = new THREE.Mesh(this.cloths()[id], new THREE.MeshStandardMaterial({ name: 'Uttariya_city', side: THREE.DoubleSide, roughness: 0.92, metalness: 0 })); m.name = 'city_' + id; m.receiveShadow = true; m.castShadow = !RQ.phone; m.frustumCulled = false;
    }
    const b = this.rig.bones[bone]; if (!b) return;
    if (m.parent !== b) {
      // set upright in the body's own frame as he stands in his rest pose, then left to the bone
      const root = this.rig.root, s = root.scale.clone(), q = root.quaternion.clone(); root.scale.set(1, 1, 1);
      const p = this.rest(b);
      b.add(m); m.matrixAutoUpdate = true;
      const M = p.clone().invert().multiply(new THREE.Matrix4().makeTranslation(this.bonePos.x, this.bonePos.y, this.bonePos.z)); M.decompose(m.position, m.quaternion, m.scale);
      root.scale.copy(s); root.quaternion.copy(q);
    }
    m.material.color.setRGB(d[0], d[1], d[2]);
  }
  // the bone's place in the rest pose, in the body's frame (from the skeleton's own inverse matrices, so it does not matter how
  // he stands now)
  rest(b) {
    let sk = null; this.rig.root.traverse((o) => { if (!sk && o.isSkinnedMesh && o.skeleton.bones.includes(b)) sk = o; });
    const M = new THREE.Matrix4();
    if (sk) M.copy(sk.skeleton.boneInverses[sk.skeleton.bones.indexOf(b)]).invert();      // (nothing of where he stands: bindMatrixInverse follows his turn in the world, and a veil put on a turned woman hung turned)
    this.bonePos = V().setFromMatrixPosition(M); return M;
  }
  wearFar(look, { up, lo, hd, woman, beard, grey }) {
    const g = this.farGeo; if (!g) return;
    const col = g.attributes.color, runs = this.runs, keep = this.keep || (this.keep = new Uint8Array(runs.length));
    const pos = g.attributes.position, hy = this.head.y, hz = this.head.z;
    runs.forEach((r, i) => { keep[i] = runDress(r, look, { up, lo, hd, woman, beard, grey }, _rgb); paintRun(col, r, _rgb); });
    const out = g.index.array, of = this.folk.of; let n = 0; this.cut = 0;
    for (const src of [this.lists[0], this.lists[1]]) { if (src === this.lists[1]) this.cut = n;
    for (let t = 0; t < src.length; t += 3) {
      const k = keep[of[src[t]]]; if (!k) continue;
      if (k === 2) { const i = src[t]; if (isBeard(pos.getY(i), pos.getZ(i), hy, hz)) continue; }
      out[n++] = src[t]; out[n++] = src[t + 1]; out[n++] = src[t + 2];
    }
    }
    this.all = n; this.thin = null; this.further(false); g.index.needsUpdate = true; col.needsUpdate = true;
  }
  // further off: the thin one of the two
  further(on) { if (!this.farGeo || this.thin === on) return; this.thin = on; if (on) this.farGeo.setDrawRange(this.cut, this.all - this.cut); else this.farGeo.setDrawRange(0, this.cut); }
  // after the clip has posed him: a small person's larger head
  pose() { if (this.headK !== 1) { const b = this.rig.bones['DEF-spine.006']; if (b) b.scale.setScalar(this.headK); } }
  dispose() {
    if (this.farGeo) this.farGeo.dispose();
    for (const m of [this.veil, this.mantle, this.shawl]) if (m) m.material.dispose();
    const seen = new Set(); this.rig.root.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) seen.add(m); });
    for (const l of Object.values(this.parts)) for (const e of l) seen.add(e.m);
    for (const m of seen) if (m.name !== 'acting_props' && m.name !== 'acting_flame') m.dispose();          // (the pictures stay: they are shared by the copies)
  }
}

// ---------------------------------------------------------------- the loads
const col = (hex) => new THREE.Color(hex);
function part(g, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
  const c = col(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const ring = (y) => part(new THREE.TorusGeometry(0.075, 0.022, 5, 12), 0x9a7a45, 0, y + 0.02, 0, Math.PI / 2);
const basketOf = (fill) => {
  const P = [part(new THREE.CylinderGeometry(0.23, 0.15, 0.15, 14, 1, true), 0x9d7f45, 0, 0.09, 0), part(new THREE.CylinderGeometry(0.235, 0.235, 0.02, 14, 1, true), 0x7a5f30, 0, 0.165, 0), part(new THREE.CircleGeometry(0.21, 14), fill[0], 0, 0.145, 0, -Math.PI / 2)];
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.045 * Math.sqrt(i) + 0.02; P.push(part(new THREE.IcosahedronGeometry(0.05 + 0.012 * (i % 3), 0), fill[i % fill.length], Math.cos(a) * r, 0.17 - r * 0.12 + 0.02 * (i % 2), Math.sin(a) * r)); }
  return P;
};
const MAKE = {
  basket: () => mergeGeometries([ring(0.0), ...basketOf([0x4d7a2a, 0x6d8a32, 0xb06a20, 0x5a2a4a])], false),
  fruit: () => mergeGeometries([ring(0.0), ...basketOf([0xc07818, 0xa83a18, 0xb8912a])], false),
  sack: () => mergeGeometries([ring(0.0), part(new THREE.SphereGeometry(0.2, 12, 8).scale(1.5, 0.75, 0.95), 0xa38c5e, 0.02, 0.14, 0, 0, 0.4, 0.06), part(new THREE.ConeGeometry(0.05, 0.1, 7), 0x8d7648, 0.32, 0.17, -0.12, 0, 0, -1.3)], false),
  wood: () => { const P = [ring(0.0)]; for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.035 * Math.sqrt(i); P.push(part(new THREE.CylinderGeometry(0.014 + 0.004 * (i % 3), 0.018, 0.9 + 0.12 * (i % 4), 5), [0x5a4028, 0x6b4e30, 0x4a3522][i % 3], 0.03 * (i % 3 - 1), 0.12 + Math.sin(a) * r, Math.cos(a) * r, 0, 0.03 * (i % 5 - 2), Math.PI / 2)); }
    for (const x of [-0.22, 0.22]) P.push(part(new THREE.TorusGeometry(0.13, 0.012, 4, 10), 0xb59a5a, x, 0.12, 0, 0, Math.PI / 2)); return mergeGeometries(P, false); },
  // the bearer's yoke: a springy pole along his way, a basket hanging before and behind (origin on the shoulder)
  yoke: () => {
    const P = [part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.07, -0.78), V(0, 0.0, -0.35), V(0, 0.02, 0), V(0, 0.0, 0.35), V(0, -0.07, 0.78)]), 12, 0.017, 5, false), 0x8d7440)];
    for (const z of [-0.74, 0.74]) {
      for (let i = 0; i < 3; i++) { const a = i * 2.094; const top = V(0, -0.07, z), bot = V(Math.cos(a) * 0.2, -0.62, z + Math.sin(a) * 0.2); const d = bot.clone().sub(top), g = new THREE.CylinderGeometry(0.005, 0.005, d.length(), 3); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = top.add(bot).multiplyScalar(0.5); P.push(part(g, 0x6e5a35, m.x, m.y, m.z)); }
      for (const g of basketOf(z > 0 ? [0xb8a25a, 0xa8904a] : [0x8c4a2a, 0x9a5836])) { g.translate(0, -0.78, z); P.push(g); }
    }
    return mergeGeometries(P, false);
  },
  bundle: () => mergeGeometries([part(new THREE.SphereGeometry(0.15, 10, 7).scale(1.35, 0.85, 0.9), 0x9c8a66, 0, 0, 0), part(new THREE.TorusGeometry(0.13, 0.01, 4, 12), 0x6a2418, 0.02, 0, 0, 0, Math.PI / 2, 0), part(new THREE.ConeGeometry(0.05, 0.08, 6), 0x9c8a66, 0, 0.14, 0)], false),
  lamp: () => mergeGeometries([part(new THREE.SphereGeometry(0.05, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0x8c4a2a, 0, 0.045, 0), part(new THREE.CylinderGeometry(0.05, 0.05, 0.004, 10), 0x3a2410, 0, 0.044, 0)], false),
};
const geos = new Map();
let MAT = null, FLAME = null, GLOW = null, GLOWTEX = null;
export function makeLoad(id) {
  let g = geos.get(id); if (g === undefined) { g = MAKE[id] ? MAKE[id]() : null; geos.set(id, g); }
  if (!g) return makeProp(id);
  if (!MAT) MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, name: 'acting_props' });
  const m = new THREE.Mesh(g, MAT); m.name = 'prop_' + id; m.castShadow = !RQ.phone; m.receiveShadow = true; m.frustumCulled = false;
  if (id === 'lamp') m.add(...flame(0.045));
  return m;
}
// a lamp's small flame and its soft light on the air round it (a picture; no light of its own: they are dear on a phone)
function flame(y) {
  if (!FLAME) {
    FLAME = new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, name: 'acting_flame' });
    const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), r = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    r.addColorStop(0, 'rgba(255,190,100,0.9)'); r.addColorStop(0.25, 'rgba(255,150,60,0.35)'); r.addColorStop(1, 'rgba(255,120,30,0)'); c.fillStyle = r; c.fillRect(0, 0, S, S); GLOWTEX = new THREE.CanvasTexture(cv);
    GLOW = new THREE.SpriteMaterial({ map: GLOWTEX, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.75, name: 'acting_flame' });
  }
  const f = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.07, 6), FLAME); f.position.y = y + 0.035; f.name = 'flame'; f.frustumCulled = false; burns(f, 'hand');
  const s = new THREE.Sprite(GLOW); s.position.y = y + 0.05; s.scale.setScalar(0.9); s.name = 'glow';
  return [f, s];
}

const A = (u, f, w = 1) => [...u, ...f, w];
const mir = (a) => [-a[0], a[1], a[2], -a[3], a[4], a[5], a[6]];
const HOLD_UP = { armR: A([0.5, 0.78, 0.15], [-0.42, 0.9, 0.0]) }, HOLD_UP_L = { armL: mir(HOLD_UP.armR) };
// what is carried: where it hangs (R, L, head, front, shoulder), how it is held upright, and the arms' pose over the walk
export const LOADS = {
  pot: { prop: 'pot', on: 'head', pose: HOLD_UP_L }, basket: { prop: 'basket', on: 'head', pose: HOLD_UP }, fruit: { prop: 'fruit', on: 'head', pose: HOLD_UP_L },
  sack: { prop: 'sack', on: 'head', pose: { ...HOLD_UP, ...HOLD_UP_L } }, wood: { prop: 'wood', on: 'head', pose: HOLD_UP },
  yoke: { prop: 'yoke', on: 'shoulder', pose: { armR: A([0.35, -0.35, 0.87], [-0.1, 0.72, 0.7]) } },
  bundle: { prop: 'bundle', on: 'front', at: [0, 1.12, 0.27], pose: { armR: A([0.25, -0.88, 0.32], [-0.35, 0.18, 0.95]), armL: mir(A([0.25, -0.88, 0.32], [-0.35, 0.18, 0.95])) } },
  staff: { prop: 'staff', on: 'R', orient: [[0.05, 1, 0.1], [0, 0, 1]], pose: { ...ACTS.herd.pose.keys[0][1], spine: [0, 0.2, 0] } },
  lead: { prop: 'staff', on: 'R', orient: [[0.05, 1, 0.12], [0, 0, 1]], pose: ACTS.herd.pose.keys[0][1] },
  spear: { prop: 'spear', on: 'R', orient: ACTS.spear_guard.orient.R, pose: ACTS.spear_guard.pose },
  lamp: { prop: 'lamp', on: 'L', upright: true, orient: [[0, 1, 0], [0, 0, 1]], pose: { armL: mir(A([0.2, -0.85, 0.45], [0.05, 0.25, 0.97])) } },
  broom: { prop: 'broom', on: 'R', orient: ACTS.sweep.orient.R, act: 'sweep' },
};
const KIDS = 0.86;
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _oq = new THREE.Quaternion(), _M = new THREE.Matrix4(), _a = V(), _b = V(), _x = V(), _U = V(), _F = V(), _R = V(), _p = V(), _s = V();
export class Load {
  constructor(n) { this.n = n; this.id = null; this.mesh = null; this.def = null; this.store = {}; }
  set(id) {
    if (id === this.id) return; this.id = id; this.def = id ? LOADS[id] : null;
    if (this.mesh && this.mesh.parent) this.mesh.parent.remove(this.mesh); this.mesh = null; if (!this.def) return;
    const m = this.store[id] || (this.store[id] = makeLoad(this.def.prop)); if (!m) return; this.mesh = m;
    this.n.obj.add(m); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(this.n.c.cls === 'child' ? KIDS : 1);
  }
  // the load at its place, after the body was posed.  It hangs on the person, not on a bone: the bone gives the place only
  place() {
    const m = this.mesh, d = this.def, n = this.n; if (!m) return; const B = n.rig.bones;
    if (d.on === 'front') { const k = n.rig.height / 1.72; m.position.set(d.at[0], d.at[1] * k, d.at[2]); return; }
    const b = d.on === 'head' ? B['DEF-spine.006'] : d.on === 'shoulder' ? B['DEF-upper_arm.R'] : (B['socket_hand_' + d.on] || B['DEF-hand.' + d.on]); if (!b) return;
    b.getWorldPosition(_p); n.obj.worldToLocal(_p);
    if (d.on === 'head') { if (seatAt(n.rig, _s)) n.obj.worldToLocal(_p.copy(_s)); else _p.y += 0.17; if (n.ward && n.ward.veil && n.ward.veil.parent) _p.y += 0.012; m.position.copy(_p); return; }
    if (d.on === 'shoulder') { _p.y += 0.055; _p.x += 0.035; m.position.copy(_p); return; }
    m.position.copy(_p); if (!d.orient) return;
    const [u, f] = n.broomK && d.act === 'sweep' ? upright(d.orient, n.broomK) : d.orient; _U.set(-u[0], u[1], u[2]).normalize(); _F.set(-f[0], f[1], f[2]); _F.addScaledVector(_U, -_F.dot(_U)).normalize().negate(); _x.crossVectors(_U, _F).normalize();
    _M.makeBasis(_x, _U, _F); m.quaternion.setFromRotationMatrix(_M);
  }
  flicker(t) { if (this.id === 'lamp' && this.mesh) { const k = 0.85 + 0.15 * Math.sin(t * 11) + 0.1 * Math.sin(t * 23.7); this.mesh.children[0].scale.set(1, k, 1); this.mesh.children[1].scale.setScalar(0.8 + 0.12 * k); } }
}
// the pose of an act of acting_acts.js at its time t
export function actPose(rig, obj, act, t, up = 0) { const d = ACTS[act]; if (d && d.pose) applyPose(rig, obj, held(d.pose.keys ? track(d.pose.keys, (t / d.pose.period) % 1) : d.pose, up)); }
void [_q, _pq, _oq, _a, _b, _R, _s];
