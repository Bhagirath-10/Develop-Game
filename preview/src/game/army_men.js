// The near ranks of an army (army.js): within about 30 m of the hero the men of the ranks are drawn from the game's own
// foot soldier (b_padati on the full page; else a plain built body with a spear), not from the small figure of
// army_look.js.  The body is read once (people.js: the same copy the real foot soldiers wear), posed standing with its
// spear (its idle clip), made light (some 720 triangles on a phone, 850 on a computer; the colour of
// each material as a vertex colour, the side's colour on his upper cloth and turban) and baked into ONE static
// geometry with the army's per-vertex parts (legs 1 / 2, the spear arm 3, a hide shield 5: the army's shader swings
// the legs on the march, thrusts the spear in a fight, lays the fallen down), drawn as one more InstancedMesh: one
// draw for all the near men.  Which men are near is chosen a few times a second (army.js pickNear): the far mesh
// hides them, this one draws them.  Until the body is in, the far figures stand there as before.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RQ } from '../render/quality.js';
import { averageColour, releaseBody } from '../people.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const menNote = { why: null, ms: 0, worst: 0 };      // (tests: why the near men are not there, and how long they took)
const BUILT = new Map();          // body url -> Promise<{ geo, hip, hand } | null> (kept for the next battle)

// how many near men a tier draws and how light each is
export function nearBudget() {
  if (RQ.lite) return { n: 0, tris: 0, r: 0 };
  if (RQ.phone) return { n: 28, tris: 720, r: 28 };
  let tier = 'high'; try { tier = (window.__preview && window.__preview.quality && window.__preview.quality().tier) || 'high'; } catch { /* before the page */ }
  return tier === 'low' ? { n: 40, tris: 720, r: 30 } : tier === 'medium' ? { n: 56, tris: 850, r: 32 } : { n: 72, tris: 850, r: 34 };
}
// the body: the game's foot soldier first, else a plain one who carries a spear
export function pickBody(manifest) {
  const list = (manifest && manifest.characters) || [];
  return list.find((c) => /^b_padati/.test(c.id)) || list.find((c) => /^b_(sainik|yoddha|soldier|guard)/.test(c.id))
    || list.find((c) => c.id === 'o_bahu') || list.find((c) => c.id === 'o_shona') || null;
}

// (a pause between two pieces of the work, so that no frame waits long; worst: the longest piece so far, ms)
let pieceT = 0;
export const pieceStart = () => { pieceT = performance.now(); };
export async function pause() { menNote.worst = Math.max(menNote.worst, Math.round(performance.now() - pieceT)); await new Promise((ok) => setTimeout(ok, 0)); pieceT = performance.now(); }
const sideOf = (name) => { const n = String(name).replace(/[._]?\d+$/, '').replace(/[._]/g, ''); return /left/i.test(name) || /L$/.test(n) ? 'L' : /right/i.test(name) || /R$/.test(n) ? 'R' : ''; };
const boneName = (b) => (b.userData && b.userData.name) || b.name || '';
const LEG = /thigh|shin|calf|knee|foot|toe/i, ARM = /shoulder|upper_?arm|fore_?arm|hand|palm|thumb|finger|f_index|f_middle|f_ring|f_pinky/i;
// the man of the ranks: his head, dhoti, turban and spear are the body's own made light, each with its share of the triangles; coat, arms, legs and feet are round
// tubes laid about his body, ring by ring.  (With a share by size for all of his twenty-five parts, hair layers, straps and rings among them, some thirty triangles
// were left for the body: a turban floated over a chest that ended at the dhoti's hem.  Made light as a whole he was ragged at the coat and thin at the ankles)
const HAIR = [0.03, 0.022, 0.018], BODY = /mb_|human\.body/i, NOT = /eyes|hair|moustache|rope|beard/i, NECK = /neck|spine\.00[45]$/i, HEAD = /head|face|jaw|chin|lip|nose|cheek|temple|\bear\b|brow|teeth|tongue|spine\.00[6-9]/i;
const WEAR = [[/turban_0|turban(?!_rope)|cap\b|helm/i, 0.22], [/dhoti|antariya|lungi/i, 0.3]], HEAD_SHARE = 0.38, HELD_SHARE = 0.1, TUBES = 460, THIN = 270;      // (triangles of all the tubes and the shield, THIN for the men on horses and cars, who are never nearer than 10 m; the shares are of the rest)
// a tube about the points of a body: at each ring's place (at: centre, dir: the way the limb runs there) as wide as the points near it, in each of its corners
function tube(points, rings, sides, { grow = 0, reach = 0.05, ends = true } = {}) {
  const P = [], I = [], u = V(), v = V(), q = V();
  rings.forEach((r) => {
    const d = r.dir.clone().normalize(); u.set(Math.abs(d.y) > 0.7 ? 1 : 0, Math.abs(d.y) > 0.7 ? 0 : 1, 0).addScaledVector(d, -(Math.abs(d.y) > 0.7 ? d.x : d.y)).normalize(); v.crossVectors(d, u);
    const near = []; for (const p of points) { q.copy(p).sub(r.at); const along = q.dot(d); if (Math.abs(along) < (r.reach || reach)) near.push([q.dot(u), q.dot(v)]); }
    const cx = near.length ? near.reduce((s, p) => s + p[0], 0) / near.length : 0, cy = near.length ? near.reduce((s, p) => s + p[1], 0) / near.length : 0;
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.5) / sides) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); let w = r.wide || 0.012; if (!r.wide) for (const p of near) w = Math.max(w, (p[0] - cx) * x + (p[1] - cy) * y);
      w = w * (r.scale || 1) + (r.grow ?? grow); P.push(r.at.x + u.x * (cx + x * w) + v.x * (cy + y * w), r.at.y + u.y * (cx + x * w) + v.y * (cy + y * w), r.at.z + u.z * (cx + x * w) + v.z * (cy + y * w));
    }
  });
  const n = rings.length; for (let k = 0; k < n - 1; k++) for (let i = 0; i < sides; i++) { const a = k * sides + i, b = k * sides + ((i + 1) % sides), c = a + sides, d = b + sides; I.push(a, b, c, b, d, c); }
  if (ends) for (let i = 1; i < sides - 1; i++) I.push((n - 1) * sides, (n - 1) * sides + i, (n - 1) * sides + i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const SKIP = /card|lash|brow|cornea|eye|tear|teeth|tongue|far_body|shadow/i, KEEP = /spear|shield|sword|bow|lance|club|mace/i;
const CLOTH = /uttariya|sash|turban|kanchuka|coat|tunic|vest|jacket|scarf|shawl|cloth|kavacha|cap\b/i;


// he sits a horse, or stands in a car: his bones turned in the scene's own directions (left is +x: he faces +z), whatever
// way the bones of his body point.  The left side of the body turns out to the left, the right one to the right
const POSE = {
  sit: [[/^(DEF-)?thigh|^skirt/i, -1.05, 0.62], [/^(DEF-)?shin/i, 1.2, 0], [/^(DEF-)?fore_?arm/i, -1.15, 0]],
  car: [[/^(DEF-)?fore_?arm/i, -1.2, 0]],
};
function pose(root, how) {
  const list = []; root.traverse((o) => { if (o.isBone) list.push(o); }); const w = new THREE.Quaternion(), pq = new THREE.Quaternion(), t = new THREE.Quaternion(), X = V(1, 0, 0), Z = V(0, 0, 1);
  for (const [re, down, out] of POSE[how]) for (const b of list) {
    const n = boneName(b); if (!re.test(n) || re.test(boneName(b.parent || {}) || '')) continue;      // (the first bone of a limb: the rest hangs on it)
    const s = sideOf(n) === 'L' ? 1 : sideOf(n) === 'R' ? -1 : 0; if (!s && /^skirt/i.test(n) && /back/i.test(n)) continue;
    root.updateMatrixWorld(true); b.getWorldQuaternion(w); b.parent.getWorldQuaternion(pq);
    t.setFromAxisAngle(Z, s * out).multiply(new THREE.Quaternion().setFromAxisAngle(X, down)); b.quaternion.copy(pq.invert().multiply(t).multiply(w));
  }
}
// coat, arms, legs and feet, laid about the body as it stands.  The coat is the quilted one of the small figure he replaces, in his side's colour: bare, he was
// another man as he came near
function limbs(o, by, bones, spearSide, how, skin, head, piece) {
  const at = (re, side) => { const e = Object.entries(bones).find(([n]) => re.test(n) && !/twist|\.0\d+$|_0\d+$/i.test(n) && sideOf(n) === side); return e ? V().setFromMatrixPosition(e[1].matrixWorld) : null; };
  const all = { arm: { L: [], R: [] }, leg: { L: [], R: [] }, trunk: [], neck: [] }, p = V();
  for (let v = 0; v < by.length; v++) {
    const n = by[v], s = sideOf(n), to = ARM.test(n) && !/shoulder/i.test(n) ? all.arm[s] : LEG.test(n) ? all.leg[s] : NECK.test(n) ? all.neck : HEAD.test(n) ? null : all.trunk;
    if (to) { o.getVertexPosition(v, p); to.push(p.clone().applyMatrix4(o.matrixWorld)); }
  }
  const along = (pts, list) => list.map(([k, t, more]) => { const a = pts[k], b = pts[k + 1]; return { at: a.clone().lerp(b, t), dir: b.clone().sub(a), ...more }; });
  for (const s of ['L', 'R']) {
    const a = [at(/^(DEF-)?upper_?arm/i, s), at(/^(DEF-)?fore_?arm/i, s), at(/^(DEF-)?hand/i, s)]; if (a.every(Boolean)) {
      a.push(a[2].clone().add(a[2].clone().sub(a[1]).setLength(0.17)));
      piece(tube(all.arm[s], along(a, [[0, 0.1], [0, 0.65], [1, 0.05], [1, 0.45], [1, 0.95], [2, 0.5, { reach: 0.04 }], [2, 0.95, { reach: 0.05, scale: 0.8 }]].filter((_, i) => !how || ![0, 3, 5].includes(i))), how ? 3 : 4), skin, s === spearSide ? 3 : 0);
    }
    const l = [at(/^(DEF-)?thigh/i, s), at(/^(DEF-)?shin/i, s), at(/^(DEF-)?foot/i, s), at(/^(DEF-)?toe/i, s)]; if (l.every(Boolean)) {
      l[3].add(l[3].clone().sub(l[2]).setY(0).setLength(0.07)); const foot = all.leg[s].filter((q) => q.y < l[2].y + 0.02), part = how ? 0 : s === 'L' ? 1 : 2;
      piece(tube(all.leg[s], along(l, [[0, 0.7], [1, 0.02], [1, 0.3], [1, 0.62], [1, 0.9], [1, 1.02]].filter((_, i) => !how || i !== 3)), how ? 4 : 5, { reach: 0.03 }), skin, part);
      if (foot.length) piece(tube(foot, [-0.08, 0.02, 0.12, 0.2].map((z, i) => ({ at: V(l[2].x, l[2].y * 0.5, l[2].z).addScaledVector(l[3].clone().sub(l[2]).setY(0).normalize(), z), dir: l[3].clone().sub(l[2]).setY(0), scale: i === 3 ? 0.8 : 1 })), 4, { reach: 0.04 }), skin, part);
    }
  }
  const top = at(/^(DEF-)?upper_?arm/i, 'L'), low = at(/^(DEF-)?thigh/i, 'L'); if (!top || !low || !all.trunk.length) return;
  const h = top.y - low.y, up = V(0, 1, 0), rings = [0.0, 0.25, 0.5, 0.75, 0.97].map((t) => ({ at: V(0, low.y + h * t, 0), dir: up, grow: t < 0.3 ? 0.04 : 0.016 })); rings.push({ at: V(0, top.y + 0.055, 0), dir: up, scale: 0.8, reach: 0.04, grow: 0.016 });      // (the hem lies over the top of the dhoti)
  const collar = all.neck.reduce((s, q) => s.add(q), V()).divideScalar(all.neck.length || 1), nape = all.neck.filter((q) => q.y < top.y + 0.1), mid = nape.length ? nape.reduce((s, q) => s.add(q), V()).divideScalar(nape.length) : collar;
  if (all.neck.length) rings.push({ at: V(mid.x, top.y + 0.075, mid.z), dir: up, reach: -1, wide: 0.075 });      // (the collar closes round the neck)
  piece(tube(all.trunk, how ? rings.filter((_, i) => i !== 1 && i !== 3) : rings, how ? 6 : 8, { reach: 0.06, ends: false }), [0.78, 0.78, 0.78], 0, 1);
  if (all.neck.length && head) piece(tube([], [V(mid.x, top.y + 0.03, mid.z), V(head.x, head.y, head.z)].map((q) => ({ at: q, dir: up, wide: 0.058 })), 6, { ends: false }), skin, 0);
}
async function make(g, ch, tris, how = null) {
  try { await MeshoptSimplifier.ready; } catch { return null; }
  let rig = null;
  try { rig = await g.c.loadCharacter(g.c.base + ch.glb, ch.colours); } catch { return null; }
  if (!rig || !rig.root) return null;
  pieceStart();
  try {
    const root = rig.root; root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.set(1, 1, 1);
    // standing, spear in hand: the idle clip a little way in (else the rest pose)
    const by = rig.anim ? rig.anim.by : {}; const clip = by.idle || by.talk || null;
    if (clip) { const mx = new THREE.AnimationMixer(root); mx.clipAction(clip).play(); mx.setTime(Math.min(0.3, clip.duration * 0.25)); }
    if (how) pose(root, how);
    root.updateMatrixWorld(true);
    const parts = [];
    root.traverse((o) => {
      if (!o.isMesh || o.userData.far || o.userData.joined || !o.geometry || !o.geometry.attributes.position) return;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material; const name = `${o.name} ${(mat && mat.name) || ''}`;
      if ((mat && mat.transparent && !KEEP.test(name)) || SKIP.test(name) || (how === 'car' && /spear|lance|shield/i.test(name))) return;
      let vis = true; for (let p = o; p; p = p.parent) if (p.visible === false) vis = false; if (!vis) return;
      const geo = o.geometry; if (!geo.boundingBox) geo.computeBoundingBox(); const sz = geo.boundingBox.getSize(V());
      if (Math.max(sz.x, sz.y, sz.z) < 0.12 && !KEEP.test(name)) return;
      const n = geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3, area = sz.x * sz.y + sz.y * sz.z + sz.x * sz.z, held = KEEP.test(name);
      if (!held && !NOT.test(name) && BODY.test(name) && o.isSkinnedMesh) { parts.push({ o, mat, name, n, cut: true, share: HEAD_SHARE, area }); return; }
      const w = /spear|lance|shield/i.test(name) ? HELD_SHARE : (WEAR.find(([re]) => !NOT.test(name) && re.test(name)) || [])[1]; parts.push({ o, mat, name, n, share: w || 0, area });
    });
    if (parts.some((p) => p.cut)) for (let i = parts.length - 1; i >= 0; i--) if (!parts[i].share) parts.splice(i, 1);
    if (!parts.length) return null;
    const cut = parts.some((p) => p.cut), goal = cut ? Math.max(230, tris - (how ? THIN : TUBES)) : tris;
    const areaAll = parts.reduce((s, p) => s + Math.sqrt(p.area), 0);
    // the spear's hand (the arm that thrusts in a fight), the hip the legs swing from
    let spearSide = 'R', hip = 0.92, hand = V(0.25, 1.05, 0.2), foreL = null;
    const bones = {}; root.traverse((o) => { if (o.isBone) bones[boneName(o)] = o; });
    for (const [n, b] of Object.entries(bones)) {
      const p = V().setFromMatrixPosition(b.matrixWorld);
      if (/thigh/i.test(n) && !/twist/i.test(n)) hip = Math.min(hip, p.y + 0.02);
      if (/hand/i.test(n) && sideOf(n) === 'R' && !/f_|thumb|palm/i.test(n)) hand = p.clone();
      if (/fore_?arm/i.test(n) && sideOf(n) === 'L' && !/twist/i.test(n)) foreL = p.clone();
    }
    let seat = null; if (how === 'sit') { const h = Object.entries(bones).filter(([n]) => /thigh/i.test(n) && !/\.0|twist/i.test(n)).map(([, b]) => V().setFromMatrixPosition(b.matrixWorld)); if (h.length) seat = h.reduce((s, p) => s.add(p), V()).divideScalar(h.length); }
    // each part made light by its share of the man (its size), twice if the first try came out heavy (sloppy pieces
    // keep a floor of triangles each)
    const holds = (o) => {      // the bone that holds each corner most
      if (pt0.has(o)) return pt0.get(o); const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, names = o.skeleton.bones.map(boneName), l = [];
      for (let v = 0; v < si.count; v++) { let w = -1, b = 0; for (let k = 0; k < 4; k++) if (sw.getComponent(v, k) > w) { w = sw.getComponent(v, k); b = si.getComponent(v, k); } l.push(names[b]); }
      pt0.set(o, l); return l;
    }, pt0 = new Map();
    const lighten = (pt, want) => {
      const geo = pt.o.geometry, pos = geo.attributes.position;
      let idx = pt.whole; if (!idx) {
        // corners at one place are one corner (the seams of the picture hold the simplifier fast), and the skin under his clothes is left out
        const src = geo.index ? geo.index.array : null, n = src ? src.length : pos.count, at = new Map(), one = new Uint32Array(pos.count), un = geo.attributes.under, of = pt.cut ? holds(pt.o) : null, l = [];
        for (let i = 0; i < pos.count; i++) { const k = `${Math.round(pos.getX(i) * 4000)},${Math.round(pos.getY(i) * 4000)},${Math.round(pos.getZ(i) * 4000)}`; let j = at.get(k); if (j === undefined) at.set(k, j = i); one[i] = j; }
        for (let i = 0; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map((q) => (src ? src[i + q] : i + q)), A = one[a], B = one[b], D = one[c]; if (A !== B && B !== D && A !== D && !(of && [a, b, c].some((v) => !HEAD.test(of[v]))) && !(of && un && Math.min(un.getX(a), un.getX(b), un.getX(c)) > 0.95)) l.push(A, B, D); }
        idx = pt.whole = new Uint32Array(l);
      }
      if (idx.length / 3 <= want * 1.15) return idx;
      if (!pt.F) { pt.F = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { pt.F[i * 3] = pos.getX(i); pt.F[i * 3 + 1] = pos.getY(i); pt.F[i * 3 + 2] = pos.getZ(i); } }
      try {
        let out = null;
        if (idx.length / 3 < 40000) { const [r] = MeshoptSimplifier.simplify(idx, pt.F, 3, want * 3, pt.share ? 1 : 0.08); out = r; }
        if (!out || out.length / 3 > want * 1.6) { const [r] = MeshoptSimplifier.simplifySloppy(idx, pt.F, 3, null, want * 3, 0.2); if (r && r.length >= 3) out = r; }
        if (out && out.length >= 3) idx = out;
      } catch { /* keep it whole */ }
      return idx;
    };
    let k = 1;
    for (let pass = 0; pass < 3; pass++) {
      let sum = 0;
      for (const pt of parts) {
        await pause();          // (one part a turn: no long frame while it is made)
        const held = KEEP.test(pt.name), n = pt.n;
        const want = held && n <= 80 ? n : Math.max(4, Math.round((pt.cut || WEAR[0][0].test(pt.name) ? 1 : k) * goal * (pt.share || Math.sqrt(pt.area) / areaAll)));
        pt.idx = lighten(pt, want); sum += pt.idx.length / 3;
      }
      if (sum <= goal * 1.1) break;
      k *= (goal / sum) * 0.95;
    }
    await pause();
    const P = [], N = [], C = [], PA = [], CL = [], I = []; let base = 0, hasSpear = false, hasShield = false;
    const tmp = V(), col = new THREE.Color(), look = {}; let headAt = null, headTop = 0;      // (look: his skin and his dhoti, for the small figures: army_look.js dressAs)
    for (const pt of parts) {
      await pause(); const { o, mat, name } = pt; const geo = o.geometry, pos = geo.attributes.position;
      const spear = /spear|lance/i.test(name); hasSpear = hasSpear || spear; hasShield = hasShield || /shield/i.test(name);
      const idx = pt.idx; pt.F = null; pt.whole = null;
      const cloth = CLOTH.test(name) && !/dhoti/i.test(name);
      if (cloth) col.setRGB(0.92, 0.92, 0.92); else if (/spearwood|lance/i.test(name)) col.setRGB(0.36, 0.25, 0.15); else if (/spearsteel/i.test(name)) col.setRGB(0.62, 0.46, 0.22); else col.copy(averageColour(mat || {}));
      const skin = !cloth && /mb_|body|skin/i.test(name) && !KEEP.test(name); if (skin && !look.skin) look.skin = [col.r, col.g, col.b]; if (/dhoti/i.test(name) && !look.dhoti) look.dhoti = [col.r, col.g, col.b];
      const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, sk = o.isSkinnedMesh ? o.skeleton : null;
      // a rigid piece follows the bone it hangs on
      let pb = ''; for (let p = o.parent; p && !pb; p = p.parent) if (p.isBone) pb = boneName(p);
      const remap = new Map(), bone = (v) => { if (!(sk && si && sw)) return pb; let w = -1, b = 0; for (let k = 0; k < 4; k++) { const ww = sw.getComponent(v, k); if (ww > w) { w = ww; b = si.getComponent(v, k); } } return sk.bones[b] ? boneName(sk.bones[b]) : ''; };
      // (hair behind and a beard below, by colour alone: his face was one dark plane at 10 m)
      const B = new THREE.Box3(), world = (v, to) => (o.isSkinnedMesh ? o.getVertexPosition(v, to) : to.fromBufferAttribute(pos, v)).applyMatrix4(o.matrixWorld); if (pt.cut) { for (const v of idx) B.expandByPoint(world(v, tmp)); headTop = B.max.y; headAt = B.getCenter(V()).setY(B.min.y + 0.05); }
      const dark = (i) => { const c = V(); for (let k = 0; k < 3; k++) c.add(world(idx[i + k], tmp)); c.divideScalar(3); const y = (c.y - B.min.y) / (B.max.y - B.min.y), z = (c.z - B.min.z) / (B.max.z - B.min.z); return z < 0.42 ? y > 0.25 : y < 0.36; }; let hair = false;
      for (let i = 0; i < idx.length; i++) {
        if (pt.cut && i % 3 === 0) hair = dark(i); const v = idx[i], key = hair ? -1 - v : v;
        if (!remap.has(key)) {
          remap.set(key, base + remap.size);
          world(v, tmp); P.push(tmp.x, tmp.y, tmp.z); N.push(0, 1, 0);
          const bn = bone(v), sd = sideOf(bn);
          PA.push(spear ? 3 : !how && LEG.test(bn) ? (sd === 'L' ? 1 : sd === 'R' ? 2 : 0) : ARM.test(bn) && sd === spearSide ? 3 : 0);
          if (hair) C.push(...HAIR); else C.push(col.r, col.g, col.b); CL.push(cloth ? 1 : 0);
        }
        I.push(remap.get(key));
      }
      base += remap.size;
    }
    await pause(); if (!I.length) return null;
    let geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setAttribute('aPart', new THREE.Float32BufferAttribute(PA, 1)); geo.setAttribute('aCloth', new THREE.Float32BufferAttribute(CL, 1));
    geo.setIndex(I); geo.computeVertexNormals();
    // a spear and a round hide shield when his body has none (the ranks of the epic: spear and shield)
    const extra = [];
    const piece = (gg, rgb, part, side = 0) => { gg.deleteAttribute('uv'); const n = gg.attributes.position.count; gg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, i) => rgb[i % 3]), 3)); gg.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1)); gg.setAttribute('aCloth', new THREE.Float32BufferAttribute(new Float32Array(n).fill(side), 1)); extra.push(gg); };
    const bd = parts.find((p) => p.cut); if (bd) { await pause(); limbs(bd.o, holds(bd.o), bones, spearSide, how, look.skin, headAt, piece); if (!parts.some((p) => WEAR[0][0].test(p.name) && p.share)) piece(new THREE.SphereGeometry(0.11, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 0.85, 1.12).translate(headAt.x, headTop - 0.085, headAt.z), [0.92, 0.92, 0.92], 0, 1); }      // (every man of the ranks wears his side's turban)
    if (how !== 'car' && !hasSpear) { piece(new THREE.CylinderGeometry(0.018, 0.022, 2.4, 4, 1, true).translate(hand.x, hand.y + 0.5, hand.z), [0.36, 0.25, 0.15], 3); piece(new THREE.ConeGeometry(0.035, 0.22, 4).translate(hand.x, hand.y + 1.8, hand.z), [0.62, 0.46, 0.22], 3); }
    if (!how && !hasShield && foreL) piece(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 10).rotateX(Math.PI / 2).translate(foreL.x + 0.06, foreL.y - 0.05, foreL.z + 0.14), [0.48, 0.35, 0.2], 5);
    if (extra.length) {
      const all = [geo, ...extra].map((x) => (x.index ? x.toNonIndexed() : x));
      const keep = ['position', 'normal', 'color', 'aPart', 'aCloth']; for (const x of all) for (const k of Object.keys(x.attributes)) if (!keep.includes(k)) x.deleteAttribute(k);
      const m = mergeGeometries(all); if (m) geo = m;
    }
    // feet on the ground, his middle on the spot
    // (in the saddle: his seat on the spot)
    if (seat) { geo.translate(-seat.x, -seat.y, -seat.z); return { geo, hip: 0, hand, tris: (geo.index ? geo.index.count : geo.attributes.position.count) / 3, body: ch.id, look, standIn: !!rig.wants }; }
    geo.computeBoundingBox(); const b = geo.boundingBox; geo.translate(0, -b.min.y, 0);
    return { geo, hip: hip - b.min.y, hand: hand.clone().setY(hand.y - b.min.y), tris: (geo.index ? geo.index.count : geo.attributes.position.count) / 3, body: ch.id, look, standIn: !!rig.wants };
  } catch (e) {
    menNote.why = 'make: ' + String(e && e.message || e).slice(0, 200);
    return null;
  } finally { releaseBody(rig); }
}

// one man of the ranks in the saddle ('sit': his seat at 0) or in a car ('car': no spear, his hands before him), for army_riders.js
export function bakedMan(g, tris, how) { const ch = pickBody(g.manifest); return ch && g.c && g.c.loadCharacter ? make(g, ch, tris, how) : Promise.resolve(null); }
// the near men's geometry for this game (made once; a body still to come in the phone's download is made again later)
export function nearMen(g) {
  const B = nearBudget(); if (!B.n) return Promise.resolve(null);
  const ch = pickBody(g.manifest); if (!ch || !g.c || !g.c.loadCharacter) return Promise.resolve(null);
  const key = ch.id + ':' + B.tris;
  let p = BUILT.get(key);
  if (!p) { const t0 = performance.now(); p = make(g, ch, B.tris).then((r) => { menNote.ms = Math.round(performance.now() - t0); if (!r && !menNote.why) menNote.why = 'no geometry'; return r; }); BUILT.set(key, p); p.then((r) => { if (!r || r.standIn) BUILT.delete(key); }); }
  return p;
}
