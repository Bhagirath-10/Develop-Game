// What is drawn of a standing or sitting person, for the separation step (solid.js): his limbs, from his bones.
// An upright line 24 cm thick is enough for two who stand straight.  But people bow, kneel at a fire, talk with their
// hands and wear wide skirts: the priest at his prayer bowed right through the hero's chest, the hands of one who talked
// were in the other's breast, and nothing that measured lines saw it.
//   limbs(B)        B's limbs now: { n, seg: [ax, ay, az, bx, by, bz, r] * n } in scene metres.  The bones' places of the
//                   last picture, moved to where he stands now: read, not reckoned anew
//                   of a horse, a cow (B.skin: its model): its neck and head; its body is the capsule's (solid_bodies.js)
//   limbOver(A, B)  how deep the two are in each other (m; 0: not at all)
//   hem(rig)        how far his cloth stands out below the hips (m), measured once for each made body
//   lowOver(L, S)   who kneels, sits or lies takes the ground his cloth and limbs lie on (room(): their outline seen from above, by 24 ways): how deep the
//                   feet and the hem of one who stands are in it (m).  Lines did not tell it: a skirt lies spread behind and beside him, and a foot reaches
//                   a hand's length before the leg
import * as THREE from 'three';

const TRUNK = 0.15, HEAD = 0.1, ARM = 0.045, HAND = 0.12, HEM = [0.13, 0.33];
const NAMES = { hip: 'DEF-spine', neck: 'DEF-spine.004', head: 'DEF-spine.006', ul: 'DEF-upper_arm.L', ur: 'DEF-upper_arm.R', el: 'DEF-forearm.L', er: 'DEF-forearm.R', hl: 'DEF-hand.L', hr: 'DEF-hand.R', kl: 'DEF-shin.L', kr: 'DEF-shin.R', fl: 'DEF-foot.L', fr: 'DEF-foot.R', tl: 'DEF-toe.L', tr: 'DEF-toe.R', sl: 'socket_hand_L', sr: 'socket_hand_R' };
const TOOL = 0.65;          // a tool in his hand so long at most is one of his limbs (a hammer, a broom's head; a guard's spear is not)
const HEMS = new WeakMap(), BONES = new WeakMap(); const _o = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();

// (the widest of all he wears: the made body with the most corners may be her long hair, which has no legs)
export function hem(rig) { let r = HEM[0]; rig.root.traverse((o) => { if (o.isSkinnedMesh && o.geometry.attributes.skinIndex) r = Math.max(r, hemOf(o)); }); return r; }
function hemOf(mesh) {
  const g = mesh.geometry, was = HEMS.get(g); if (was !== undefined) return was;
  // (the corners between hip and feet in the rest pose, off the line from the hip to the middle of the feet; a skirt hangs on the hip bone as much as on the
  // legs, so it is told by height, and only what hangs on an arm is left out; some 1500 corners are enough)
  const P = g.attributes.position, S = g.attributes.skinIndex, W = g.attributes.skinWeight, B = mesh.skeleton.bones, at = (re) => { const i = B.findIndex((b) => re.test(b.name)); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(_m.copy(mesh.skeleton.boneInverses[i]).invert()); };
  const hip = at(/^DEF-spine$/), fl = at(/^DEF-foot\.?L$/), fr = at(/^DEF-foot\.?R$/); let r = HEM[0]; if (!hip || !fl || !fr) { HEMS.set(g, r); return r; }
  const f = fl.add(fr).multiplyScalar(0.5).sub(hip), len = f.length() || 1; f.divideScalar(len); const arm = B.map((b) => /arm|hand|finger|thumb|palm|shoulder/i.test(b.name)), d = [], step = Math.max(1, Math.floor(P.count / 1500));
  for (let i = 0; i < P.count; i += step) { let k = 0; for (let j = 1; j < 4; j++) if (W.getComponent(i, j) > W.getComponent(i, k)) k = j; if (arm[S.getComponent(i, k)]) continue; const x = P.getX(i) - hip.x, y = P.getY(i) - hip.y, z = P.getZ(i) - hip.z, t = x * f.x + y * f.y + z * f.z; if (t > 0.3 * len && t < 0.95 * len) d.push(Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t))); }
  if (d.length > 30) { d.sort((a, b) => a - b); mesh.updateWorldMatrix(true, false); const e = mesh.matrixWorld.elements, k = Math.hypot(e[0], e[1], e[2]) || 1; r = Math.min(HEM[1], Math.max(HEM[0], d[Math.floor(d.length * 0.9)] * k - 0.02)); }
  HEMS.set(g, r); return r;
}

// the far end of a tool, in its own frame; null for one too long or too small
const ENDS = new WeakMap();
function tipOf(g) {
  let t = ENDS.get(g); if (t !== undefined) return t; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, z = b.getSize(new THREE.Vector3()), k = z.x > z.y && z.x > z.z ? 'x' : z.y > z.z ? 'y' : 'z';
  t = b.getCenter(new THREE.Vector3()); t[k] = Math.abs(b.max[k]) > Math.abs(b.min[k]) ? b.max[k] : b.min[k]; if (t.length() > TOOL || t.length() < 0.15) t = null; ENDS.set(g, t); return t;
}
// (who is out of the picture, or was never drawn yet, has no places of the last picture: his bones are set anew now and then, `pic` tells the pictures.  Two women who were put
// face to face before the first picture had all their bones in one point, and nothing parted them)
const SET = new WeakMap();
function fresh(root, hip, pic, step) {
  let s = SET.get(root); if (!s) SET.set(root, (s = { pic: -1, at: -99 })); if (root.matrixWorldAutoUpdate && pic !== undefined && pic !== s.pic && s.pic !== -1) s.pic = pic;
  else if (s.pic === -1 || step - s.at >= 20) { s.at = step; s.pic = pic ?? 0; const was = root.matrixWorldAutoUpdate; root.matrixWorldAutoUpdate = true; root.updateWorldMatrix(true, true); root.matrixWorldAutoUpdate = was; return; }
  _m.copy(hip.matrix); for (let q = hip.parent; q && q !== root; q = q.parent) _m.premultiply(q.matrix); const a = _m.premultiply(root.matrixWorld).elements, b = hip.matrixWorld.elements;
  if (Math.abs(a[12] - b[12]) + Math.abs(a[14] - b[14]) < 0.08) return; const was = root.matrixWorldAutoUpdate; root.matrixWorldAutoUpdate = true; root.updateWorldMatrix(true, true); root.matrixWorldAutoUpdate = was;
}
function bonesOf(rig) {
  let b = BONES.get(rig); if (b !== undefined) return b; const B = rig.bones || {}; b = {}; for (const k in NAMES) b[k] = B[NAMES[k]] || null;
  if (!b.hip || !b.head || !b.fl || !b.fr) b = null; else b.hem = hem(rig); BONES.set(rig, b); return b;
}

// A horse's or a cow's head and neck reach out of its body's line, up, forward or down to the grass: { neck, head: bones, tip: the head's far end in the
// head bone's own frame, r }, looked up once for each animal
const HEADS = new WeakMap(), TIPS = new WeakMap();
function headOf(o) {
  let h = HEADS.get(o); if (h !== undefined) return h; let mesh = null; o.traverse((x) => { if (x.isSkinnedMesh && x.geometry.attributes.skinIndex && (!mesh || x.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = x; });
  const B = mesh ? mesh.skeleton.bones : [], i = B.findIndex((b) => /head/i.test(b.name)), neck = i >= 0 && B[i].parent && B[i].parent.isBone ? B[i].parent : null; h = null;
  if (neck) { let t = TIPS.get(mesh.geometry);
    if (!t) { const P = mesh.geometry.attributes.position, S = mesh.geometry.attributes.skinIndex, W = mesh.geometry.attributes.skinWeight, e = mesh.skeleton.boneInverses[i].elements, l = [], n = Math.max(1, Math.floor(P.count / 3000));
      for (let v = 0; v < P.count; v += n) { let k = 0; for (let j = 1; j < 4; j++) if (W.getComponent(v, j) > W.getComponent(v, k)) k = j; if (S.getComponent(v, k) !== i) continue; const x = P.getX(v), y = P.getY(v), z = P.getZ(v); l.push([e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]); }
      l.sort((a, b) => Math.hypot(...b) - Math.hypot(...a)); const k = Math.max(1, Math.floor(l.length * 0.12)), f = l.slice(0, k).reduce((a, q) => [a[0] + q[0] / k, a[1] + q[1] / k, a[2] + q[2] / k], [0, 0, 0]); t = { f, ok: l.length > 5 }; TIPS.set(mesh.geometry, t); }
    if (t.ok) h = { neck, head: B[i], f: t.f }; }
  HEADS.set(o, h); return h;
}
function beastLimbs(B, out) {
  out.n = 0; const seg = out.seg || (out.seg = new Float64Array(7 * 12)), h = headOf(B.skin); if (!h) return out; const o = B.skin.matrixWorld.elements, dx = B.pos.x - o[12], dy = B.pos.y - o[13], dz = B.pos.z - o[14], n = h.neck.matrixWorld.elements, e = h.head.matrixWorld.elements, f = h.f;
  const tx = e[0] * f[0] + e[4] * f[1] + e[8] * f[2] + e[12], ty = e[1] * f[0] + e[5] * f[1] + e[9] * f[2] + e[13], tz = e[2] * f[0] + e[6] * f[1] + e[10] * f[2] + e[14], l = Math.hypot(tx - e[12], ty - e[13], tz - e[14]), r = Math.min(0.14, l * 0.25);
  seg.set([n[12] + dx, n[13] + dy, n[14] + dz, e[12] + dx, e[13] + dy, e[14] + dz, r * 1.15, e[12] + dx, e[13] + dy, e[14] + dz, tx + dx, ty + dy, tz + dz, r]); out.n = 2; return out;
}

// is he low (sits, lies, has just been struck down)?  Asked of two who fight, before any limb is worked out: on their feet they are left to the fight
export function isLow(B) { if (B.state === 'sit' || B.state === 'down') return true; const b = B.rig && B.obj ? bonesOf(B.rig) : null; return !!b && !!b.hip && b.hip.matrixWorld.elements[13] - B.rig.root.matrixWorld.elements[13] < 0.6; }
export function limbs(B, out, pic, step = 0) {
  out.low = false; out.feet = 0;
  if (B.state === 'mount') { if (B.skin) return beastLimbs(B, out); out.n = 0; return out; }
  out.n = 0; const seg = out.seg || (out.seg = new Float64Array(7 * 12)), p = B.pos;
  const b = B.rig && B.obj ? bonesOf(B.rig) : null;
  const put = (ax, ay, az, bx, by, bz, r) => { const i = 7 * out.n++; seg[i] = ax; seg[i + 1] = ay; seg[i + 2] = az; seg[i + 3] = bx; seg[i + 4] = by; seg[i + 5] = bz; seg[i + 6] = r; };
  if (!b) { const h = B.h || 1.7, sit = B.state === 'sit'; put(p.x, p.y + 0.2, p.z, p.x, p.y + (sit ? 0.55 : 0.8) * h - 0.1, p.z, 0.2); if (sit) put(p.x, p.y + 0.15, p.z, p.x + Math.sin(B.yaw) * 0.2, p.y + 0.15, p.z + Math.cos(B.yaw) * 0.2, 0.26); return out; }          // (a still one of the market)
  // the world's middle moved, he took his step: the bones are told from his own point of the last picture
  // (told from the model's root, which is set together with his bones.  And who is not in the picture keeps the bones of the place where he was last drawn,
  // metres off: his hip is compared with where the root says it is, and he is set anew when the two do not agree)
  fresh(B.rig.root, b.hip, pic, step); const R = B.rig.root, o = R.matrixWorld.elements, q = R.parent === B.obj ? _o.copy(R.position).negate().applyQuaternion(_q.copy(R.quaternion).invert()).divide(R.scale) : _o.set(0, 0, 0);
  const dx = p.x - (o[0] * q.x + o[4] * q.y + o[8] * q.z + o[12]), dy = p.y - (o[1] * q.x + o[5] * q.y + o[9] * q.z + o[13]), dz = p.z - (o[2] * q.x + o[6] * q.y + o[10] * q.z + o[14]);
  const line = (u, v, r) => { if (!u || !v) return; const a = u.matrixWorld.elements, c = v.matrixWorld.elements; put(a[12] + dx, a[13] + dy, a[14] + dz, c[12] + dx, c[13] + dy, c[14] + dz, r); };
  line(b.hip, b.neck || b.head, TRUNK); const h = b.head.matrixWorld.elements; put(h[12] + dx + h[4] * 0.05, h[13] + dy + h[5] * 0.05, h[14] + dz + h[6] * 0.05, h[12] + dx + h[4] * 0.12, h[13] + dy + h[5] * 0.12, h[14] + dz + h[6] * 0.12, HEAD);
  line(b.ul, b.el, ARM); line(b.ur, b.er, ARM); 
  // (the bone of a hand is its wrist: the line goes on to the knuckles, along the hand; without them the fingers of one who shows something stood 5 to 8 cm in the hero's breast)
  for (const [u, v] of [[b.el, b.hl], [b.er, b.hr]]) if (u && v) { const a = u.matrixWorld.elements, c = v.matrixWorld.elements; put(a[12] + dx, a[13] + dy, a[14] + dz, c[12] + c[4] * HAND + dx, c[13] + c[5] * HAND + dy, c[14] + c[6] * HAND + dz, ARM); }
  B.tool = false; if (B.kind === 'walker') for (const h of [b.sl || b.hl, b.sr || b.hr]) if (h) for (const m of h.children) if (m.isMesh && m.visible) { const t = tipOf(m.geometry); if (!t) continue; const e = m.matrixWorld.elements, ax = h.matrixWorld.elements; put(ax[12] + dx, ax[13] + dy, ax[14] + dz, e[0] * t.x + e[4] * t.y + e[8] * t.z + e[12] + dx, e[1] * t.x + e[5] * t.y + e[9] * t.z + e[13] + dy, e[2] * t.x + e[6] * t.y + e[10] * t.z + e[14] + dz, 0.05); B.tool = true; break; }
  // the legs with the cloth over them: on his feet one cone's worth of skirt between hips and feet; kneeling or sitting each leg for itself
  const H = b.hip.matrixWorld.elements, l = b.fl.matrixWorld.elements, r = b.fr.matrixWorld.elements, fy = (l[13] + r[13]) / 2;
  out.low = B.state === 'sit' || B.state === 'down' || H[13] + dy - p.y < 0.55; out.hx = H[12] + dx; out.hz = H[14] + dz; out.dx = dx; out.dy = dy; out.dz = dz; out.b = b;
  if (H[13] - fy > 0.55) put(H[12] + dx, H[13] - 0.25 + dy, H[14] + dz, (l[12] + r[12]) / 2 + dx, fy + 0.2 + dy, (l[14] + r[14]) / 2 + dz, b.hem);
  else { const k = Math.min(0.2, b.hem); line(b.hip, b.kl, k); line(b.hip, b.kr, k); line(b.kl, b.fl, k * 0.7); line(b.kr, b.fr, k * 0.7); }
  // where his feet are on the ground: ankle, toes, and the hem between them; of one who walks the round his steps go in, and the step before him (with each step's own foot he shook to and fro before one who sits)
  if (!out.low && B.moving) { const F = out.foot || (out.foot = new Float64Array(15)); F[0] = p.x; F[1] = p.z; F[2] = Math.max(0.32, b.hem * 0.8); F[3] = p.x + Math.sin(B.yaw) * 0.18; F[4] = p.z + Math.cos(B.yaw) * 0.18; F[5] = 0.28; out.feet = 6; }
  else if (!out.low) {
    const F = out.foot || (out.foot = new Float64Array(15)), s = Math.sin(B.yaw) * 0.15, c = Math.cos(B.yaw) * 0.15; let i = 0; for (const [a, t] of [[l, b.tl], [r, b.tr]]) { const e = t && t.matrixWorld.elements; F[i++] = a[12] + dx; F[i++] = a[14] + dz; F[i++] = 0.07; F[i++] = e ? e[12] + dx : a[12] + dx + s; F[i++] = e ? e[14] + dz : a[14] + dz + c; F[i++] = 0.07; }
    F[i++] = (l[12] + r[12]) / 2 + dx; F[i++] = (l[14] + r[14]) / 2 + dz; F[i++] = b.hem * 0.8; out.feet = i;
  }
  return out;
}

// ---------------------------------------------------------------- the ground that one who is low takes
const N = 24, TAU = Math.PI * 2, ROOMS = new WeakMap(); const _v = new THREE.Vector3();
// the outline of what is drawn of him under hip height, from his hip's middle: { r: 24 lengths by the ways round him, at: his limbs' places then }.  Measured where he is
// now (some 400 corners of what he wears), once for the way he sits or lies; again when his limbs lie otherwise.  now: seconds; null: not measured yet
export function room(B, L, now, may) {
  const rig = B.rig, b = L.b; if (!rig || !b) return null; let o = ROOMS.get(rig); if (o && now >= o.t && now - o.t < 0.6) return o; const cs = Math.cos(B.yaw), sn = Math.sin(B.yaw), seg = [];
  for (const k of ['kl', 'kr', 'fl', 'fr', 'head', 'hl', 'hr']) { const q = b[k]; if (!q) { seg.push(0, 0); continue; } const e = q.matrixWorld.elements, x = e[12] + L.dx - L.hx, z = e[14] + L.dz - L.hz; seg.push(x * cs - z * sn, x * sn + z * cs); }
  if (o) { let off = 0; const n = B.state === 'down' ? 14 : 8; for (let i = 0; i < n; i++) off = Math.max(off, Math.abs(o.at[i] - seg[i])); if (off < 0.12) { o.t = now; return o; } }
  if (!may()) return o || null;
  const r = new Float64Array(N), top = B.pos.y + 0.55, M = []; let all = 0; rig.root.traverse((m) => { if (m.isSkinnedMesh && m.visible && m.geometry.attributes.skinIndex) { M.push(m); all += m.geometry.attributes.position.count; } });
  for (const m of M) { const n = m.geometry.attributes.position.count, step = Math.max(1, Math.floor(all / 400)); for (let i = 0; i < n; i += step) {
    m.getVertexPosition(i, _v).applyMatrix4(m.matrixWorld); if (_v.y + L.dy > top) continue; const x = _v.x + L.dx - L.hx, z = _v.z + L.dz - L.hz, d = Math.sqrt(x * x + z * z); if (d > 2.2) continue;
    const a = Math.atan2(x * cs - z * sn, x * sn + z * cs), k = (Math.round(a / TAU * N) + N) % N; if (d > r[k]) r[k] = d; } }
  // (a way few corners fell on: as far as the nearer of its neighbours)
  const q = r.slice(), at = (k) => r[(k + N) % N]; for (let k = 0; k < N; k++) for (const [a, b] of [[1, 1], [1, 2], [2, 1], [2, 2]]) q[k] = Math.max(q[k], 0.97 * Math.min(at(k - a), at(k + b)));
  o = { r: q, at: seg, t: now }; ROOMS.set(rig, o); return o;
}
export function lowOver(L, O, yaw, S) {
  let most = 0; const F = S.foot; if (!S.feet) return 0;
  for (let i = 0; i < S.feet; i += 3) { const x = F[i] - L.hx, z = F[i + 1] - L.hz, d = Math.sqrt(x * x + z * z), a = ((Math.atan2(x, z) - yaw) / TAU % 1 + 1) % 1 * N, k = Math.floor(a), f = a - k, r = O.r[k % N] * (1 - f) + O.r[(k + 1) % N] * f + F[i + 2] - d; if (r > most) most = r; }
  return most;
}

// the shortest way between two lines (Ericson 5.1.9), in plain numbers: 60 pairs of them for two people who are close
function near2(a, i, b, j) {
  const ux = a[i + 3] - a[i], uy = a[i + 4] - a[i + 1], uz = a[i + 5] - a[i + 2], vx = b[j + 3] - b[j], vy = b[j + 4] - b[j + 1], vz = b[j + 5] - b[j + 2], wx = a[i] - b[j], wy = a[i + 1] - b[j + 1], wz = a[i + 2] - b[j + 2];
  const A = ux * ux + uy * uy + uz * uz || 1e-9, E = vx * vx + vy * vy + vz * vz || 1e-9, F = vx * wx + vy * wy + vz * wz, C = ux * wx + uy * wy + uz * wz, D = ux * vx + uy * vy + uz * vz, den = A * E - D * D;
  let s = den > 1e-9 ? (D * F - C * E) / den : 0; s = s < 0 ? 0 : s > 1 ? 1 : s; let t = (D * s + F) / E; if (t < 0) { t = 0; s = -C / A; s = s < 0 ? 0 : s > 1 ? 1 : s; } else if (t > 1) { t = 1; s = (D - C) / A; s = s < 0 ? 0 : s > 1 ? 1 : s; }
  const x = wx + ux * s - vx * t, y = wy + uy * s - vy * t, z = wz + uz * s - vz * t; return Math.sqrt(x * x + y * y + z * z);
}
export function limbOver(A, B) {
  let most = 0; const a = A.seg, b = B.seg;
  for (let i = 0; i < A.n * 7; i += 7) for (let j = 0; j < B.n * 7; j += 7) { const r = a[i + 6] + b[j + 6]; const d = r - near2(a, i, b, j); if (d > most) most = d; }
  return most;
}
