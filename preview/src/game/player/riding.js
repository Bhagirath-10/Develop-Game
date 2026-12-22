// A person on an animal's back: where he sits, and how his long clothes lie.
//
// The clothes are made on a standing body: on a horse a skirt or a dhoti hung straight down through the saddle and came
// out under the belly.  The first time a body rides, its garment is laid over once more, as a cloth is: from the hips
// each line of it goes down and outward along whatever is under it (the thighs, the horse's back) and falls free where
// that ends, down to the shin on both sides, a short lap on the withers and on the croup.  The result is a second set of
// corner positions, normals and bone weights for the same mesh (its pictures, colours and triangles stay), kept with the
// body: everybody who wears that body shares it, putting it on is one assignment, and it moves with the skeleton like
// any other mesh, so nothing is worked out per frame.  Off the horse the mesh gets its own corners back.
//
//   saddleOf(H.o, at)           the seat on an animal's back, bound to its spine: { bone, p, shape }
//   sitOn(out, saddle, rig, o)  the scene point of the rider's feet origin, so that his seat rests there
//   wearRiding(rig, saddle, legs)  lays the clothes for the saddle; wearRiding(rig, null) puts them back
// The garment is known by its bones (skirt_front, skirt_L ... of pipeline/anim.py), not by its name or material.
import * as THREE from 'three';
import { applyPose, turnAbout } from './body.js';
import { holdBone, unpose } from '../../render/crowd.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const nameOf = (b) => (b.userData && b.userData.name) || b.name;
const _v = V(), _m = new THREE.Matrix4(), _s = V();

// ---------------------------------------------------------------- a solid measured from a mesh
// Round an axis (points a + d * t, t 0..len): how far the skin is from it, by t and by the angle about it.
class Tube {
  constructor(len, nt, na) { this.len = len; this.nt = nt; this.na = na; this.r = new Float32Array(nt * na); }
  add(t, a, r) {
    const i = Math.floor((t / this.len) * this.nt); if (i < 0 || i >= this.nt) return;
    const j = Math.floor(((a / (Math.PI * 2)) % 1 + 1) % 1 * this.na) % this.na, k = i * this.na + j; if (r > this.r[k]) this.r[k] = r;
  }
  // fields with no corner in them take the mean of their neighbours'
  fill() {
    const { r, nt, na } = this;
    for (let pass = 0; pass < 6; pass++) {
      const c = r.slice(); let left = 0;
      for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) {
        if (c[i * na + j]) continue;
        let s = 0, n = 0; for (const [u, v] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const q = i + u; if (q < 0 || q >= nt) continue; const x = c[q * na + ((j + v + na) % na)]; if (x) { s += x; n++; } }
        if (n) r[i * na + j] = s / n; else left++;
      }
      if (!left) break;
    }
    return this;
  }
  at(t, a) {
    const { r, nt, na } = this; const x = clamp((t / this.len) * nt - 0.5, 0, nt - 1), y = (((a / (Math.PI * 2)) % 1 + 1) % 1) * na - 0.5 + na;
    const i = Math.min(nt - 2, Math.floor(x)), j = Math.floor(y), fx = x - i, fy = y - j, j0 = j % na, j1 = (j + 1) % na;
    return (r[i * na + j0] * (1 - fy) + r[i * na + j1] * fy) * (1 - fx) + (r[(i + 1) * na + j0] * (1 - fy) + r[(i + 1) * na + j1] * fy) * fx;
  }
}

// ---------------------------------------------------------------- the saddle
const SADDLES = new WeakMap();                       // geometry -> { p (in the bone), bone name, shape }
export const HORSE_SEAT = { z: -0.12, bone: 'spine' };           // just behind the withers, where the back is lowest
// o: the animal's object (its own frame: x left, y up, z forward); at.z: where along its back; at.bone: the bone there
export function saddleOf(o, at = HORSE_SEAT) {
  if (o.userData.saddle) return o.userData.saddle;
  let mesh = null; o.traverse((c) => { if (c.isSkinnedMesh && (!mesh || c.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = c; });
  if (!mesh) return null;
  const bi = Math.max(0, mesh.skeleton.bones.findIndex((b) => nameOf(b) === at.bone)), bone = mesh.skeleton.bones[bi];
  let S = SADDLES.get(mesh.geometry);
  if (!S) {
    // the body as it was made (standing), about a line through the barrel: the back's height at the seat, and the shape
    const P = mesh.geometry.attributes.position, n = P.count, pts = new Float32Array(n * 3);
    let top = -9; for (let i = 0; i < n; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix); _v.toArray(pts, i * 3); if (Math.abs(_v.x) < 0.05 && Math.abs(_v.z - at.z) < 0.06 && _v.y > top) top = _v.y; }
    const z0 = at.z - 0.75, tube = new Tube(1.5, 30, 24), yc = top - 0.3;
    for (let i = 0; i < n; i++) { const x = pts[i * 3], y = pts[i * 3 + 1] - yc, a = Math.atan2(x, y); if (y > -0.45) tube.add(pts[i * 3 + 2] - z0, a, Math.hypot(x, y)); }
    // (left and right alike: the wider of the two, so a turned head or a bent leg does not make one side other)
    for (let i = 0; i < tube.nt; i++) for (let j = 0; j < 12; j++) { const p = i * 24 + j, q = i * 24 + 23 - j; tube.r[p] = tube.r[q] = Math.max(tube.r[p], tube.r[q]); }
    tube.fill();
    S = { p: V(0, top, at.z).applyMatrix4(mesh.skeleton.boneInverses[bi]), top, z: at.z, tube, key: 's' + SADDLES_N++ };
    SADDLES.set(mesh.geometry, S);
  }
  return (o.userData.saddle = { o, bone, S });
}
let SADDLES_N = 0;
// the seat's point now (scene): it goes with the animal's back in every gait
export function saddlePoint(out, sd) { sd.bone.updateWorldMatrix(true, false); return out.copy(sd.S.p).applyMatrix4(sd.bone.matrixWorld); }

// how high what one sits on is over the soles of the standing body (scene metres)
const SIT = 0.905;                                    // of the hip joints' height (measured on the bodies: 8 to 9 cm under the joints)
export function sitHeight(rig) {
  if (!rig.hipY) {
    const b = rig.bones['DEF-thigh.L']; let y = 0;
    if (b) rig.root.traverse((o) => { if (y || !o.isSkinnedMesh) return; const i = o.skeleton.bones.indexOf(b); if (i >= 0) y = restOf(o.skeleton, i, _v).y; });
    rig.hipY = y || (rig.height * 0.52) / (rig.root.scale.y || 1);
  }
  return rig.hipY * SIT * (rig.root.scale.y || 1) - rig.footY;
}
// where the rider's origin (his soles, standing) goes, so that he sits on the animal's back
export function sitOn(out, sd, rig) { saddlePoint(out, sd); out.y -= sitHeight(rig); return out; }
const restOf = (sk, i, out) => out.setFromMatrixPosition(_m.copy(sk.boneInverses[i]).invert());

// ---------------------------------------------------------------- the clothes
const NS = 72, DS = 0.02, ST = 60;                     // lines round the body, the step along them (m), steps
const SKIRT = /^skirt_/, SKINNED = /^human\.body/i;
const gap = { body: 0.012, beast: 0.022 };              // the cloth lies this far off the skin
const RING = 0.04, LAP = 0.3, CROUP = 0.38, SHIN = 0.62;             // RING: over the hip joints the cloth stays as it is; how far it reaches forward and back of the hips; how far down the shin

// a body in the middle of its idle clip with the legs astride, whatever it does now; put() gives it its own pose back
function holdStill(rig, legs) {
  const was = [], held = rig.held ? [...rig.held].map(([b, k]) => [b, k.on, k.q.clone()]) : [];
  const { root } = rig, rot = root.rotation.x; root.rotation.x = 0;
  for (const b of Object.values(rig.bones)) was.push([b, b.position.clone(), b.quaternion.clone()]);
  unpose(rig);
  const idle = rig.anim && rig.anim.by.idle;
  if (idle) for (const t of idle.tracks) {
    const k = t.name.lastIndexOf('.'), b = root.getObjectByName(t.name.slice(0, k)), what = t.name.slice(k + 1);
    if (b && (what === 'quaternion' || what === 'position')) b[what].fromArray(t.values);
  }
  root.updateWorldMatrix(true, true); applyPose(rig, root, { legs }); root.updateWorldMatrix(false, true);
  return () => {
    root.rotation.x = rot; for (const [b, p, q] of was) { b.position.copy(p); b.quaternion.copy(q); }
    if (rig.held) { for (const k of rig.held.values()) k.on = false; for (const [b, on, q] of held) { const k = rig.held.get(b); k.on = on; k.q.copy(q); } }
    root.updateWorldMatrix(false, true);
  };
}

// The corners of a skinned mesh in the rider's frame (his root's: x left, y up, z forward), as he sits now
function skinned(o, A) {
  const g = o.geometry, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, out = new Float32Array(n * 3), rest = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    _v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix); const { x, y, z } = _v; rest[i * 3] = x; rest[i * 3 + 1] = y; rest[i * 3 + 2] = z;
    let X = 0, Y = 0, Z = 0, s = 0;
    for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (!w) continue; const e = A[I.getComponent(i, k)].elements; X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); s += w; }
    out[i * 3] = X / s; out[i * 3 + 1] = Y / s; out[i * 3 + 2] = Z / s;
  }
  return { rest, now: out };
}

// what the cloth may not go into: the animal and the rider's two legs
function solids(parts, J, sd, seat) {
  const list = [], legs = [];
  for (const s of ['L', 'R']) for (const [a, b, r] of [[J['thigh.' + s], J['shin.' + s], 0.1], [J['shin.' + s], J['foot.' + s], 0.07]]) {
    const d = b.clone().sub(a), len = d.length(); d.divideScalar(len);
    const u = V(0, 0, 1).addScaledVector(d, -d.z); if (u.lengthSq() < 0.05) u.set(0, 1, 0).addScaledVector(d, -d.y); u.normalize(); const w = d.clone().cross(u);
    legs.push({ a, d, u, w, len: len + 0.1, r, T: new Tube(len + 0.1, 9, 12) });
  }
  // the legs' skin, from the body's own corners
  for (const { o, C } of parts) {
    if (!SKINNED.test(o.material.name || '')) continue;
    const I = o.geometry.attributes.skinIndex, bones = o.skeleton.bones.map((b) => { const m = /^DEF-(thigh|shin)\.([LR])/.exec(nameOf(b)); return m ? (m[2] === 'L' ? 0 : 2) + (m[1] === 'shin' ? 1 : 0) : -1; });
    for (let i = 0; i < I.count; i++) {
      const L = bones[I.getX(i)]; if (L < 0) continue; const g = legs[L];
      _v.fromArray(C.now, i * 3).sub(g.a); const t = _v.dot(g.d); if (t < 0) continue; const x = _v.dot(g.u), y = _v.dot(g.w), r = Math.hypot(x, y); if (r < 0.17) g.T.add(t, Math.atan2(y, x), r);
    }
  }
  for (const g of legs) {
    const some = g.T.r.some((r) => r > 0); if (some) g.T.fill(); else g.T.r.fill(g.r);
    list.push((x, y, z, m) => { x -= g.a.x; y -= g.a.y; z -= g.a.z; const t = x * g.d.x + y * g.d.y + z * g.d.z; if (t < -0.03 || t > g.len) return false; const p = x * g.u.x + y * g.u.y + z * g.u.z, q = x * g.w.x + y * g.w.y + z * g.w.z, r2 = p * p + q * q; if (r2 > 0.05) return false; const R = g.T.at(Math.max(0, t), Math.atan2(q, p)) + gap.body + m; return r2 < R * R; });
  }
  const { tube } = sd.S, k = seat.k;
  list.push((x, y, z, m) => { x = (x - seat.x) * k; y = (y - seat.y) * k + 0.3; z = (z - seat.z) * k + 0.75; if (z < 0 || z > 1.5) return false; const r = Math.hypot(x, y); if (r > 0.6) return false; const a = Math.atan2(x, y); return r < tube.at(z, a) + gap.beast * Math.min(1, 0.6 + Math.abs(a)) + m; });
  return (x, y, z, m = 0) => { for (const f of list) if (f(x, y, z, m)) return true; return false; };
}

// The lines the cloth lies along: from the hips' ring down, outward over what is under it, straight down where that ends
function lines(inside, C, r0, y0) {
  const L = [];
  for (let i = 0; i < NS; i++) {
    const a = (i / NS) * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a), Q = new Float32Array((ST + 1) * 2);
    let r = r0[i], y = y0; const at = (R, Y) => inside(C.x + sx * R, Y, C.z + cz * R);
    for (let k = 0; k < 40 && at(r, y); k++) r += 0.005;
    Q[0] = r; Q[1] = y;
    for (let k = 1; k <= ST; k++) {
      let b = 0; for (; b < 17; b++) if (!at(r + Math.sin(b * 0.175) * DS, y - Math.cos(b * 0.175) * DS)) break;
      r += Math.sin(b * 0.175) * DS; y -= Math.cos(b * 0.175) * DS; Q[k * 2] = r; Q[k * 2 + 1] = y;
    }
    L.push(Q);
  }
  return L;
}

// the same mesh with its garment laid for riding: new corners, normals and bones; everything else is shared
function lay(o, C, W, extra) {
  const g = o.geometry, n = g.attributes.position.count, sk = o.skeleton, bones = sk.bones.map(nameOf);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
  const a = g.attributes, spine = bones.indexOf('DEF-spine'), flap = { 1: bones.indexOf('skirt_L'), [-1]: bones.indexOf('skirt_R') };
  const Q = C.now.slice(), moved = new Uint8Array(n), hang = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) { SI[i * 4 + k] = a.skinIndex.getComponent(i, k); SW[i * 4 + k] = a.skinWeight.getComponent(i, k); }
    if (!C.cloth(i)) continue;
    const h = W.place(C.rest, i, _v, extra); if (h === null) continue;
    moved[i] = 1; hang[i] = h; const k = smooth((W.y0 - C.rest[i * 3 + 1]) / 0.06);
    for (let c = 0; c < 3; c++) Q[i * 3 + c] += (_v.getComponent(c) - Q[i * 3 + c]) * k;
  }
  // normals: of the laid cloth, the corners at one place (a seam of the picture) sharing theirs
  const at = new Map(), one = new Int32Array(n), sum = new Float32Array(n * 3), I = g.index.array;
  for (let i = 0; i < n; i++) { const key = `${Math.round(C.rest[i * 3] * 5e3)},${Math.round(C.rest[i * 3 + 1] * 5e3)},${Math.round(C.rest[i * 3 + 2] * 5e3)}`; const j = at.get(key); if (j === undefined) at.set(key, i); one[i] = j === undefined ? i : j; }
  for (let t = 0; t < I.length; t += 3) {
    const x = I[t] * 3, y = I[t + 1] * 3, z = I[t + 2] * 3; if (!moved[I[t]] && !moved[I[t + 1]] && !moved[I[t + 2]]) continue;
    const ax = Q[y] - Q[x], ay = Q[y + 1] - Q[x + 1], az = Q[y + 2] - Q[x + 2], bx = Q[z] - Q[x], by = Q[z + 1] - Q[x + 1], bz = Q[z + 2] - Q[x + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    for (const v of [I[t], I[t + 1], I[t + 2]]) { const q = one[v] * 3; sum[q] += nx; sum[q + 1] += ny; sum[q + 2] += nz; }
  }
  // back into the frame the mesh was made in, through the bones as they stand in the riding pose
  const M = new THREE.Matrix4(), B = o.bindMatrix.clone().invert(), nrm = V(), M3 = new THREE.Matrix3();
  for (let i = 0; i < n; i++) {
    if (!moved[i]) { _v.fromBufferAttribute(a.position, i).toArray(P, i * 3); nrm.fromBufferAttribute(a.normal, i).toArray(N, i * 3); continue; }
    const f = hang[i], b = flap[Q[i * 3] >= 0 ? 1 : -1], w = b < 0 ? 0 : f, e = M.elements, s = C.A[spine].elements, d = b < 0 ? s : C.A[b].elements;
    for (let k = 0; k < 16; k++) e[k] = s[k] * (1 - w) + d[k] * w;
    M.invert().premultiply(B); _v.fromArray(Q, i * 3).applyMatrix4(M).toArray(P, i * 3);
    nrm.fromArray(sum, one[i] * 3).applyMatrix3(M3.setFromMatrix4(M)).normalize().toArray(N, i * 3);
    SI.set([spine, Math.max(0, b), 0, 0], i * 4); SW.set([1 - w, w, 0, 0], i * 4);
  }
  const out = new THREE.BufferGeometry(); for (const k of Object.keys(a)) out.setAttribute(k, a[k]);
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  out.setIndex(g.index); for (const q of g.groups) out.addGroup(q.start, q.count, q.materialIndex); out.boundingBox = g.boundingBox; out.boundingSphere = g.boundingSphere;
  g.addEventListener('dispose', () => out.dispose());                 // (a body let go by people.js takes it along)
  return out;
}

// how the garment of this body lies: place(rest corner) -> its place in the riding pose
function drape(garment, inside, J, y0rest, cRest) {
  const hip = J['thigh.L'].clone().add(J['thigh.R']).multiplyScalar(0.5), C = hip.clone(), y0 = hip.y + RING, NB = 30, DY = 0.04, TWO = Math.PI * 2;
  // the garment as it was made, by the angle about the body and the height: its ring at the hips, its inner side, its length
  const r0 = new Float32Array(NS), len = new Float32Array(NS), inner = new Float32Array(NS * NB).fill(9);
  const each = (f) => { for (const { C: G, o } of garment) for (let i = 0; i < o.geometry.attributes.position.count; i++) if (G.cloth(i)) { const x = G.rest[i * 3] - cRest.x, z = G.rest[i * 3 + 2] - cRest.z, s = y0rest - G.rest[i * 3 + 1]; f(Math.floor((((Math.atan2(x, z) / TWO) % 1 + 1) % 1) * NS) % NS, Math.hypot(x, z), s); } };
  each((j, r, s) => { if (Math.abs(s) < 0.03) r0[j] = Math.max(r0[j], r); len[j] = Math.max(len[j], s); if (s >= 0) { const b = Math.min(NB - 1, Math.floor(s / DY)); for (let d = -2; d <= 2; d++) { const q = ((j + d + NS) % NS) * NB + b; inner[q] = Math.min(inner[q], r); } } });
  const round = (A, empty) => { for (let pass = 0; pass < NS; pass++) { let left = 0; const c = A.slice(); for (let i = 0; i < NS; i++) if (!c[i]) { const p = c[(i + NS - 1) % NS], q = c[(i + 1) % NS]; if (p || q) A[i] = p && q ? (p + q) / 2 : p || q; else left++; } if (!left) return; } for (let i = 0; i < NS; i++) A[i] = A[i] || empty; };
  round(r0, 0.17); round(len, 0.5);
  const soft = (A, times) => { for (let p = 0; p < times; p++) { const c = A.slice(); for (let i = 0; i < NS; i++) A[i] = (c[(i + NS - 1) % NS] + 2 * c[i] + c[(i + 1) % NS]) / 4; } };
  soft(r0, 1); soft(len, 2);
  const L = lines(inside, C, r0, y0);
  // no steps between a line that lies on the back and the next one that climbs the thigh
  for (let pass = 0; pass < 6; pass++) {
    const c = L.map((q) => q.slice());
    for (let i = 0; i < NS; i++) for (let k = 1; k <= ST; k++) for (let e = 0; e < 2; e++) { const q = k * 2 + e, u = c[i][q - 2], v = k < ST ? c[i][q + 2] : c[i][q]; L[i][q] = (c[(i + NS - 1) % NS][q] + c[(i + 1) % NS][q] + 2 * c[i][q] + u + v) / 6; }
  }
  const dir = [...Array(NS)].map((_, i) => [Math.sin((i / NS) * TWO), Math.cos((i / NS) * TWO)]);
  const out2 = (i, k) => { const q = L[i], a = Math.max(0, k - 1) * 2, b = Math.min(ST, k + 1) * 2; let x = -(q[b + 1] - q[a + 1]), y = q[b] - q[a]; const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  for (let i = 0; i < NS; i++) for (let k = 0; k <= ST; k++) { const [nx, ny] = out2(i, k); for (let t = 0; t < 24 && inside(C.x + dir[i][0] * L[i][k * 2], L[i][k * 2 + 1], C.z + dir[i][1] * L[i][k * 2]); t++) { L[i][k * 2] += nx * 0.006; L[i][k * 2 + 1] += ny * 0.006; } }
  // how much of its length each line may use: to the shin at the sides, a lap in front, a little on the croup
  const knee = (J['shin.L'].y + J['shin.R'].y) / 2, foot = (J['foot.L'].y + J['foot.R'].y) / 2, yHem = knee + (foot - knee) * SHIN, use = new Float32Array(NS);
  for (let i = 0; i < NS; i++) {
    const a = Math.abs(((i / NS) * 360 + 180) % 360 - 180), reach = a < 90 ? LAP + 0.5 * smooth((a - 8) / 24) : CROUP + 0.5 * smooth((162 - a) / 30);
    let k = 0; while (k < ST && L[i][k * 2 + 1] > yHem && L[i][k * 2] < reach) k++; use[i] = k * DS;
  }
  soft(use, 5);
  for (let i = 0; i < NS; i++) use[i] = Math.min(use[i], len[i]);
  soft(use, 2);
  const W = {
    y0: y0rest, C, L, use, len,
    // -> how much it hangs free (0..1: its share of the skirt bones, which sway), or null: not moved
    place(R, i, out, extra = 0) {
      const x = R[i * 3] - cRest.x, z = R[i * 3 + 2] - cRest.z, s = y0rest - R[i * 3 + 1]; if (s <= 0) return null;
      const r = Math.hypot(x, z), f = (((Math.atan2(x, z) / TWO) % 1 + 1) % 1) * NS, i0 = Math.floor(f) % NS, i1 = (i0 + 1) % NS, t = f - Math.floor(f);
      const U = use[i0] * (1 - t) + use[i1] * t, H = Math.max(0.05, len[i0] * (1 - t) + len[i1] * t), hem = Math.min(0.12, U * 0.5);
      const d = clamp(s <= H - hem ? (s * (U - hem)) / Math.max(0.02, H - hem) : U - (H - s), 0, ST * DS - 0.001) / DS, k0 = Math.floor(d), u = d - k0;
      const mix = (e) => (L[i0][k0 * 2 + e] * (1 - u) + L[i0][k0 * 2 + 2 + e] * u) * (1 - t) + (L[i1][k0 * 2 + e] * (1 - u) + L[i1][k0 * 2 + 2 + e] * u) * t;
      const n0 = out2(i0, k0), n1 = out2(i1, k0), nx = n0[0] * (1 - t) + n1[0] * t, ny = n0[1] * (1 - t) + n1[1] * t;
      const fold = 0.7 * clamp(r - inner[i0 * NB + Math.min(NB - 1, Math.floor(s / DY))], 0, 0.045) + extra;        // its folds stand out from what it lies on
      const sa = x / (r || 1), ca = z / (r || 1); let R1 = mix(0) + nx * fold, Y1 = mix(1) + ny * fold;
      for (let q = 0; q < 16 && inside(C.x + sa * R1, Y1, C.z + ca * R1); q++) { R1 += nx * 0.006; Y1 += ny * 0.006; }
      out.set(C.x + sa * R1, Y1, C.z + ca * R1);
      return 0.9 * smooth((knee + 0.04 - Y1) / 0.32) * smooth((Math.abs(out.x) - 0.12) / 0.1);
    },
  };
  return W;
}

// put the clothes on for riding (sd: saddleOf) or back as they were (null); cheap to call every frame
const LAID = new WeakMap();                          // geometry as it was made -> Map(key -> laid geometry)
export function wearRiding(rig, sd, legs) {
  const k = rig.root.scale.y || 1, want = sd && legs ? `${sd.S.key} ${k.toFixed(2)} ${legs.join(',')}` : null;
  if ((rig.worn || null) === want) return false;
  rig.worn = want;
  if (!rig.garment) {
    rig.garment = [];
    rig.root.traverse((o) => {
      if (!o.isSkinnedMesh || !o.geometry.index) return;
      const w = o.skeleton.bones.map((b) => SKIRT.test(nameOf(b))); if (!w.includes(true)) return;
      const I = o.geometry.attributes.skinIndex, S = o.geometry.attributes.skinWeight; let has = false;
      for (let i = 0; i < I.count && !has; i += 3) for (let c = 0; c < 4; c++) if (S.getComponent(i, c) > 0.2 && w[I.getComponent(i, c)]) has = true;
      if (has) rig.garment.push({ o, own: o.geometry });
    });
  }
  for (const g of rig.garment) g.o.geometry = g.own;
  if (!want || !rig.garment.length || !rig.bones['DEF-thigh.L'] || !rig.bones['DEF-spine']) return true;
  const have = (g) => { const m = LAID.get(g.own); return m && m.get(want); };
  if (!rig.garment.every(have)) {
    const t0 = performance.now(); makeLaid(rig, sd, legs, want, k); wearRiding.ms = performance.now() - t0; wearRiding.made = (wearRiding.made || 0) + 1;
  }
  for (const g of rig.garment) g.o.geometry = have(g) || g.own;
  return true;
}
function makeLaid(rig, sd, legs, key, k) {
  sitHeight(rig);
  const put = holdStill(rig, legs);
  try {
    const inv = rig.root.matrixWorld.clone().invert(), J = {};
    for (const s of ['L', 'R']) for (const b of ['thigh', 'shin', 'foot']) J[`${b}.${s}`] = V().setFromMatrixPosition(rig.bones[`DEF-${b}.${s}`].matrixWorld).applyMatrix4(inv);
    const parts = [], mats = new Map(); let cRest = null;
    const read = (o) => {
      let A = mats.get(o.skeleton); if (!A) { A = o.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld).multiply(o.skeleton.boneInverses[i])); mats.set(o.skeleton, A); }
      if (!cRest) { const i = (n) => o.skeleton.bones.indexOf(rig.bones[n]), a = i('DEF-thigh.L'), b = i('DEF-thigh.R'); if (a >= 0 && b >= 0) cRest = restOf(o.skeleton, a, V()).add(restOf(o.skeleton, b, V())).multiplyScalar(0.5); }
      return { ...skinned(o, A), A };
    };
    rig.root.traverse((o) => { if (o.isSkinnedMesh && SKINNED.test((o.material && o.material.name) || '')) parts.push({ o, C: read(o) }); });
    const garment = rig.garment.map(({ o }) => {
      const C = read(o), w = o.skeleton.bones.map((b) => SKIRT.test(nameOf(b))), I = o.geometry.attributes.skinIndex, S = o.geometry.attributes.skinWeight;
      C.cloth = (i) => { for (let c = 0; c < 4; c++) if (w[I.getComponent(i, c)] && S.getComponent(i, c) > 0.01) return true; return false; };
      return { o, C };
    });
    const inside = solids(parts, J, sd, { x: 0, y: rig.hipY * SIT, z: 0, k });
    const W = drape(garment, inside, J, cRest.y + RING, cRest);
    for (const { o, C } of garment) { let m = LAID.get(o.geometry); if (!m) LAID.set(o.geometry, (m = new Map())); m.set(key, lay(o, C, W, o.name === 'far_body' ? 0.012 : 0)); }
  } finally { put(); }
}
export const layCost = () => ({ ms: wearRiding.ms || 0, made: wearRiding.made || 0 });

// the hanging sides of the garment move with the pace: out from the flank, never into it (after applyPose, each frame)
export function swayRiding(rig, speed, t) {
  if (!rig.worn || !rig.bones.skirt_L) return;
  const v = Math.min(12, Math.abs(speed)); if (v < 0.3) return;
  _s.set(0, 0, 1).transformDirection(rig.root.matrixWorld);
  const f = 5 + v * 0.45;
  for (const [n, m, p] of [['skirt_L', 1, 0], ['skirt_R', -1, 1.7]]) { const b = rig.bones[n]; holdBone(rig, b); turnAbout(b, _s, m * (0.012 * v + 0.007 * v * (1 + Math.sin(t * f + p)))); }
}
