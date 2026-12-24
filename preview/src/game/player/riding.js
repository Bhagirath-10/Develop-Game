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
//   sitOn(out, saddle, rig, speed)  the scene point of the rider's feet origin, so that his seat rests there
//   wearRiding(rig, saddle, legs)  lays the clothes for the saddle; wearRiding(rig, null) puts them back
// Another animal: saddleOf(o, { bone: 'seat_mahout' }) (the elephant: tried on him with a mahout's legs), and give the
// saddle back from Mount.seat() as { pos, yaw, pose, saddle }: hero.js does the rest while the pose has legs.
// The garment is known by its bones (skirt_front, skirt_L ... of pipeline/anim.py), not by its name or material.
import * as THREE from 'three';
import { applyPose, turnAbout, blend, MOVES } from './body.js';
import { holdBone, unpose } from '../../render/crowd.js';
import { RQ } from '../../render/quality.js';
import { underOff } from '../../render/under_cloth.js';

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
    return this.ends();
  }
  // the least and the most of the whole tube: most questions are answered by these alone
  ends() { this.min = Math.min(...this.r); this.max = Math.max(...this.r); return this; }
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
  let S = SADDLES.get(mesh.geometry); const z = at.z ?? restOf(mesh.skeleton, bi, _v).z;       // (no z: at the bone itself, e.g. the elephant's seat_mahout)
  if (!S) {
    // the body as it was made (standing), about a line through the barrel: the back's height at the seat, and the shape
    const P = mesh.geometry.attributes.position, n = P.count, pts = new Float32Array(n * 3);
    let top = -9; for (let i = 0; i < n; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix); _v.toArray(pts, i * 3); if (Math.abs(_v.x) < 0.05 && Math.abs(_v.z - z) < 0.06 && _v.y > top) top = _v.y; }
    const z0 = z - 0.75, tube = new Tube(1.5, 30, 24), yc = top - 0.3;
    for (let i = 0; i < n; i++) { const x = pts[i * 3], y = pts[i * 3 + 1] - yc, a = Math.atan2(x, y); if (y > -0.45) tube.add(pts[i * 3 + 2] - z0, a, Math.hypot(x, y)); }
    // (left and right alike: the wider of the two, so a turned head or a bent leg does not make one side other)
    for (let i = 0; i < tube.nt; i++) for (let j = 0; j < 12; j++) { const p = i * 24 + j, q = i * 24 + 23 - j; tube.r[p] = tube.r[q] = Math.max(tube.r[p], tube.r[q]); }
    tube.fill();
    S = { p: V(0, top, z).applyMatrix4(mesh.skeleton.boneInverses[bi]), top, z, tube, key: 's' + SADDLES_N++ };
    SADDLES.set(mesh.geometry, S);
  }
  return (o.userData.saddle = { o, bone, S });
}
let SADDLES_N = 0;
// the seat's point now (scene): it goes with the animal's back in every gait
export function saddlePoint(out, sd) { sd.bone.updateWorldMatrix(true, false); return out.copy(sd.S.p).applyMatrix4(sd.bone.matrixWorld); }

// how high what one sits on is over the soles of the standing body (scene metres)
const SIT = 0.895;                                    // of the hip joints' height (measured on the bodies: 8 to 9 cm under the joints)
export function sitHeight(rig) {
  if (!rig.hipY) {
    const b = rig.bones['DEF-thigh.L']; let y = 0;
    if (b) rig.root.traverse((o) => { if (y || !o.isSkinnedMesh) return; const i = o.skeleton.bones.indexOf(b); if (i >= 0) y = restOf(o.skeleton, i, _v).y; });
    rig.hipY = y || (rig.height * 0.52) / (rig.root.scale.y || 1);
  }
  return rig.hipY * SIT * (rig.root.scale.y || 1) - rig.footY;
}
// where the rider's origin (his soles, standing) goes, so that he sits on the animal's back; at a gallop he rises a little
// off it (the back works up and down under him there)
export function sitOn(out, sd, rig, speed = 0) { saddlePoint(out, sd); out.y += 0.012 * smooth((Math.abs(speed) - 5) / 5) - hipsNow(rig); return out; }
// (the clip lowers the hips a little and moves them up and down: as high as they are now, within reason)
function hipsNow(rig) {
  const h = sitHeight(rig), l = rig.bones['DEF-thigh.L'], r = rig.bones['DEF-thigh.R']; if (!l || !r) return h;
  l.updateWorldMatrix(true, false); r.updateWorldMatrix(false, false);          // this frame's pose, not the last one's
  const k = rig.root.scale.y || 1, y = (l.matrixWorld.elements[13] + r.matrixWorld.elements[13]) / 2 - rig.root.matrixWorld.elements[13];
  return h + clamp(y - rig.hipY * k, -0.12, 0.02);
}
// getting on: his legs from together (0) to astride (1), once he is on the animal's back (mount.js seat())
export const astride = (k) => blend({ ...MOVES.getOn, legs: [0.03, -1, 0.08, 0, -1, -0.08, 1] }, MOVES.ride, k);
const restOf = (sk, i, out) => out.setFromMatrixPosition(_m.copy(sk.boneInverses[i]).invert());

// ---------------------------------------------------------------- the clothes
const NS = 60, DS = 0.02, ST = 60;                     // lines round the body, the step along them (m), steps
const SKIRT = /^skirt_/, SKINNED = /^human\.body/i;
const gap = { body: 0.015, beast: 0.02 };              // the cloth lies this far off the skin
const RING = 0.04, LAP = 0.3, CROUP = 0.32, SHIN = 0.62;             // RING: over the hip joints the cloth stays as it is; how far it reaches forward and back of the hips; how far down the shin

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
  root.updateWorldMatrix(true, true); applyPose(rig, root, { legs }, { bare: true }); root.updateWorldMatrix(false, true);
  return () => {
    root.rotation.x = rot; for (const [b, p, q] of was) { b.position.copy(p); b.quaternion.copy(q); }
    if (rig.held) { for (const k of rig.held.values()) k.on = false; for (const [b, on, q] of held) { const k = rig.held.get(b); k.on = on; k.q.copy(q); } }
    root.updateWorldMatrix(false, true);
  };
}

// The corners of a skinned mesh in the rider's frame (his root's: x left, y up, z forward), as he sits now
function skinned(o, A, need) {
  const g = o.geometry, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, out = new Float32Array(n * 3), rest = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    if (!need(i)) continue;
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
    const over = 0.09; legs.push({ a: a.clone().addScaledVector(d, -over), d, u, w, len: len + 2 * over, r, T: new Tube(len + 2 * over, 14, 14) });
  }
  // the legs' skin, from the body's own corners
  for (const { o, C } of parts) {
    if (!SKINNED.test(o.material.name || '')) continue;
    const I = o.geometry.attributes.skinIndex, bones = o.skeleton.bones.map((b) => { const m = /^DEF-(thigh|shin)\.([LR])/.exec(nameOf(b)); return m ? (m[2] === 'L' ? 0 : 2) + (m[1] === 'shin' ? 1 : 0) : -1; });
    for (let i = 0; i < I.count; i++) {
      const L = bones[I.getX(i)]; if (L < 0) continue;
      for (const g of [legs[L], legs[L ^ 1]]) { _v.fromArray(C.now, i * 3).sub(g.a); const t = _v.dot(g.d); if (t < 0) continue; const x = _v.dot(g.u), y = _v.dot(g.w), r = Math.hypot(x, y); if (r < 0.15) g.T.add(t, Math.atan2(y, x), r); }
    }
  }
  for (const g of legs) {
    const some = g.T.r.some((r) => r > 0); if (some) g.T.fill(); else { g.T.r.fill(g.r); g.T.ends(); }
    list.push((x, y, z, m) => { x -= g.a.x; y -= g.a.y; z -= g.a.z; const t = x * g.d.x + y * g.d.y + z * g.d.z; if (t < 0 || t > g.len) return false; const p = x * g.u.x + y * g.u.y + z * g.u.z, q = x * g.w.x + y * g.w.y + z * g.w.z, r2 = p * p + q * q; const far = g.T.max + gap.body + m, near = g.T.min + gap.body + m; if (r2 > far * far) return false; if (r2 < near * near && near > 0) return true; const R = g.T.at(t, Math.atan2(q, p)) + gap.body + m; return r2 < R * R; });
  }
  const { tube } = sd.S, k = seat.k;
  list.push((x, y, z, m) => { x = (x - seat.x) * k; y = (y - seat.y) * k + 0.3; z = (z - seat.z) * k + 0.75; if (z < 0 || z > 1.5) return false; const r = Math.hypot(x, y); if (r > tube.max + 0.05 + m) return false; if (r < tube.min) return true; const a = Math.atan2(x, y); return r < tube.at(z, a) + gap.beast * Math.min(1.5, 0.5 + 0.9 * Math.abs(a)) + (0.012 + 0.015 * smooth((Math.abs(a) - 0.5) / 0.5)) * smooth((Math.abs(z - 0.75) - 0.15) / 0.25) + m; });
  const all = (x, y, z, m = 0) => { for (const f of list) if (f(x, y, z, m)) return true; return false; };
  all.axis = { x: seat.x, y: seat.y - 0.3 / k, z: J['thigh.L'].z }; return all;
}

// The lines the cloth lies along: from the hips' ring down, outward over what is under it, straight down where that ends
function* lines(inside, C, r0, y0, yEnd) {
  const L = [];
  for (let i = 0; i < NS; i++) {
    if (i % 10 === 9) yield;
    const a = (i / NS) * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a), Q = new Float32Array((ST + 1) * 2);
    let r = r0[i], y = y0; const at = (R, Y) => inside(C.x + sx * R, Y, C.z + cz * R);
    for (let k = 0; k < 40 && at(r, y); k++) r += 0.005;
    Q[0] = r; Q[1] = y;
    for (let k = 1; k <= ST; k++) {
      let b = 0; if (y > yEnd) for (; b < 17; b++) if (!at(r + Math.sin(b * 0.175) * DS, y - Math.cos(b * 0.175) * DS)) break;
      r += Math.sin(b * 0.175) * DS; y -= Math.cos(b * 0.175) * DS; Q[k * 2] = r; Q[k * 2 + 1] = y;
    }
    L.push(Q);
  }
  return L;
}

// The cloth evens itself out: an edge is never drawn out to more than STRETCH of its length (it gives way at both ends),
// how far a point is off its line goes toward that of its neighbours, and points and the middles of the edges come off
// the skin again: no spikes, no slits, no thigh between two corners
const STRETCH = 1.4, PASSES = 12;
function* relax(Q, rest, one, I, take, up, inside, all) {
  const n = one.length, seen = new Set(), E = [], M = [], base = Q.slice();
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
    let a = one[I[t + e]], b = one[I[t + ((e + 1) % 3)]]; if (a === b || !take[a] || !take[b]) continue; if (a > b) [a, b] = [b, a];
    const k = a * n + b; if (!seen.has(k)) { seen.add(k); E.push(a, b); M.push(Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]) * STRETCH + 0.003); }
  }
  const S = new Float32Array(n * 3), N = new Float32Array(n), off = new Float32Array(n), push = (i, d) => { if (take[i] < 0.9 || off[i] > 0.1) return; off[i] += d; for (let c = 0; c < 3; c++) Q[i * 3 + c] += up[i * 3 + c] * d; };
  // (more: only those that stand out from their neighbours by more than this)
  const even = (w, more) => {
    S.fill(0); N.fill(0);
    for (let e = 0; e < E.length; e += 2) { const a = E[e], b = E[e + 1]; N[a]++; N[b]++; for (let c = 0; c < 3; c++) { S[a * 3 + c] += Q[b * 3 + c] - base[b * 3 + c]; S[b * 3 + c] += Q[a * 3 + c] - base[a * 3 + c]; } }
    for (let i = 0; i < n; i++) {
      if (one[i] !== i || !take[i] || !N[i]) continue; const k = i * 3, x = S[k] / N[i] - Q[k] + base[k], y = S[k + 1] / N[i] - Q[k + 1] + base[k + 1], z = S[k + 2] / N[i] - Q[k + 2] + base[k + 2];
      if (more && x * x + y * y + z * z < more * more) continue; const u = w * take[i]; Q[k] += x * u; Q[k + 1] += y * u; Q[k + 2] += z * u;
    }
  };
  const corners = () => { for (let i = 0; i < n; i++) if (one[i] === i && take[i]) for (let q = 0; q < 24 && inside(Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]); q++) push(i, 0.005); };
  const between = () => {
    for (let e = 0; e < E.length; e += 2) { const a = E[e] * 3, b = E[e + 1] * 3; for (let q = 0; q < 3 && inside((Q[a] + Q[b]) / 2, (Q[a + 1] + Q[b + 1]) / 2, (Q[a + 2] + Q[b + 2]) / 2, -0.006); q++) { push(E[e], 0.006); push(E[e + 1], 0.006); } }
  };
  // the middles of the wide triangles before him (a king's cloth is made of few): no knee and no shin comes through them
  const shins = () => {
    for (let t = 0; t < I.length; t += 3) {
      const i = one[I[t]], j = one[I[t + 1]], k = one[I[t + 2]]; if (!(take[i] && take[j] && take[k])) continue; const a = i * 3, b = j * 3, c = k * 3; if (!all && Q[a + 2] + Q[b + 2] + Q[c + 2] < 0.15) continue;
      if (Math.abs(Q[a] - Q[b]) + Math.abs(Q[a + 1] - Q[b + 1]) + Math.abs(Q[a + 2] - Q[b + 2]) + Math.abs(Q[a] - Q[c]) + Math.abs(Q[a + 1] - Q[c + 1]) + Math.abs(Q[a + 2] - Q[c + 2]) < 0.09) continue;
      for (let q = 0; q < 4 && inside((Q[a] + Q[b] + Q[c]) / 3, (Q[a + 1] + Q[b + 1] + Q[c + 1]) / 3, (Q[a + 2] + Q[b + 2] + Q[c + 2]) / 3, -0.004); q++) { push(i, 0.006); push(j, 0.006); push(k, 0.006); }
    }
  };
  for (let pass = 0; pass < PASSES; pass++) {
    yield;
    const last = pass >= PASSES - 3; off.fill(0);
    for (let e = 0; e < M.length; e++) {
      const i = E[e * 2], j = E[e * 2 + 1], a = i * 3, b = j * 3, x = Q[b] - Q[a], y = Q[b + 1] - Q[a + 1], z = Q[b + 2] - Q[a + 2], l = Math.hypot(x, y, z); if (l <= M[e]) continue;
      const w = (0.45 * (l - M[e])) / l, wa = w * take[i], wb = w * take[j]; Q[a] += x * wa; Q[a + 1] += y * wa; Q[a + 2] += z * wa; Q[b] -= x * wb; Q[b + 1] -= y * wb; Q[b + 2] -= z * wb;
    }
    if (pass % 2) even(0.5, 0);
    if (pass % 3 === 0 || last) corners(); if (last) { between(); shins(); }
  }
  yield; even(1, 0.012); off.fill(0); shins();
  for (let i = 0; i < n; i++) if (one[i] !== i && take[i]) for (let c = 0; c < 3; c++) Q[i * 3 + c] = Q[one[i] * 3 + c];
}

// the same mesh with its garment laid for riding: new corners, normals and bones; everything else is shared
function* lay(o, g, C, W, inside, extra) {
  const n = g.attributes.position.count, sk = o.skeleton, rest = C.rest.slice(), bones = sk.bones.map(nameOf);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
  const a = g.attributes, spine = bones.indexOf('DEF-spine'), flap = { 1: bones.indexOf('skirt_L'), [-1]: bones.indexOf('skirt_R') };
  const Q = C.now.slice(), moved = new Uint8Array(n), hang = new Float32Array(n), take = new Float32Array(n), up = new Float32Array(n * 3), base = C.now.slice();
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) { SI[i * 4 + k] = a.skinIndex.getComponent(i, k); SW[i * 4 + k] = a.skinWeight.getComponent(i, k); }
    if (!C.cloth(i)) continue;
    const h = W.place(C.rest, i, _v, extra); if (h === null) continue;
    moved[i] = 1; hang[i] = h; const k = take[i] = smooth((W.y0 - C.rest[i * 3 + 1]) / 0.06); W.n.toArray(up, i * 3);
    for (let c = 0; c < 3; c++) { const q = i * 3 + c; base[q] += (_v.getComponent(c) - base[q]) * k; base[q] += W.n.getComponent(c) * W.fold * k; Q[q] = base[q]; }
  }
  const sheet = o.name === 'far_body' || RQ.light ? weave(g, rest, W, moved, extra, (i, s) => { const h = W.place(rest, i, _v, extra); moved[i] = 1; hang[i] = h || 0; take[i] = 1; W.n.toArray(up, i * 3); const m = smooth((W.y0 - rest[i * 3 + 1]) / 0.12); W.fold = s ? -0.02 : W.fold * m - 0.012 * (1 - m); for (let c = 0; c < 3; c++) Q[i * 3 + c] = base[i * 3 + c] = _v.getComponent(c) + W.n.getComponent(c) * W.fold; }) : null;
  // the corners at one place (a seam of the picture) are one point of the cloth
  const at = new Map(), one = new Int32Array(n), sum = new Float32Array(n * 3), I = sheet ? sheet.index : g.index.array;
  for (let i = 0; i < n; i++) {                                       // (within 1.5 mm: the packed models round their corners)
    one[i] = i; if (!moved[i]) continue;
    const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2], cell = (c, o) => Math.floor(c * 400 + o) + 4096; let hit = -1;
    for (let q = 0; q < 8 && hit < 0; q++) { const j = at.get((cell(x, q & 1 ? 0.5 : -0.5) * 16384 + cell(y, q & 2 ? 0.5 : -0.5)) * 16384 + cell(z, q & 4 ? 0.5 : -0.5)); if (j !== undefined && Math.abs(rest[j * 3] - x) + Math.abs(rest[j * 3 + 1] - y) + Math.abs(rest[j * 3 + 2] - z) < 0.0015) hit = j; }
    if (hit >= 0) one[i] = hit; else at.set((cell(x, 0) * 16384 + cell(y, 0)) * 16384 + cell(z, 0), i);
  }
  yield* relax(Q, rest, one, I, take, up, inside, !!sheet); yield;
  // behind him the sheet lies on the croup and the flank (evened out, its corners stood off them in the air)
  if (sheet) { const { x: ax, y: ay, z: az } = inside.axis; for (let i = 0; i < n; i++) {
    if (one[i] !== i || take[i] < 0.9) continue; const k = smooth((az - Q[i * 3 + 2] - 0.08) / 0.12); if (!k) continue; const dx = ax - Q[i * 3], dy = ay - Q[i * 3 + 1], l = Math.hypot(dx, dy); if (l < 0.05) continue;
    let d = 0; while (d < 0.16 && !inside(Q[i * 3] + (dx / l) * (d + 0.005), Q[i * 3 + 1] + (dy / l) * (d + 0.005), Q[i * 3 + 2], -0.008)) d += 0.005; Q[i * 3] += (dx / l) * d * k; Q[i * 3 + 1] += (dy / l) * d * k;
  } for (let i = 0; i < n; i++) if (one[i] !== i) for (let c = 0; c < 3; c++) Q[i * 3 + c] = Q[one[i] * 3 + c]; yield; }
  // normals of the laid cloth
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
  const out = new THREE.BufferGeometry(); for (const k of Object.keys(a)) if (k !== 'under') out.setAttribute(k, a[k]);
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  if (sheet && sheet.uv) out.setAttribute('uv', sheet.uv);
  out.setIndex(sheet ? new THREE.BufferAttribute(sheet.index, 1) : g.index); for (const q of g.groups) out.addGroup(q.start, q.count, q.materialIndex); out.boundingBox = g.boundingBox; out.boundingSphere = g.boundingSphere;
  g.addEventListener('dispose', () => out.dispose());                 // (a body let go by people.js takes it along)
  return out;
}

// The light bodies (the phone, the low tier, everybody far off) have a garment of few triangles: thinned for a standing
// person, its folds one over the other, it came apart in scraps when it was laid over a horse.  There the hanging part is
// one new sheet, closed all round, in the corners the scraps leave free: the pictures of the garments go round with the
// angle and down with the height (pipeline/lib_cloth), so the sheet has the same border and pattern.  Never more triangles.
const TURN = Math.PI * 2;
function weave(g, rest, W, moved, extra, put) {
  if (g.groups.length || g.morphAttributes.position) return null;
  const I = g.index.array, n = moved.length, runs = (g.userData.runs || []).filter((r) => r.v1 > r.v0); let v0 = 0, v1 = n, cell = null;
  if (runs.length) { let most = -1; for (const r of runs) { let k = 0; for (let i = r.v0; i < r.v1; i++) k += moved[i]; if (k > most) { most = k; v0 = r.v0; v1 = r.v1; cell = r.cell || null; } } }
  const mine = (i) => moved[i] && i >= v0 && i < v1, held = new Uint8Array(n), stay = []; let gone = 0;
  for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (mine(a) && mine(b) && mine(c)) gone++; else { stay.push(a, b, c); held[a] = held[b] = held[c] = 1; } }
  const free = []; for (let i = v0; i < v1; i++) if (moved[i] && !held[i]) free.push(i);
  let nc = extra ? 48 : 72, nr; for (; ; nc -= 4) { if (nc < 20) return null; nr = Math.round(nc / 3.6); if ((nc + 1) * nr <= free.length && 2 * nc * (nr - 1) <= gone) break; }
  const uv0 = runs.length && !cell ? null : g.attributes.uv; let uv = null, across = null, down = null, a0 = 0;
  if (uv0) {                                                          // u by the angle (whole turns of the picture), v by the height
    let lo = 1e9, hi = -1e9, sv = 0, ss = 0, svs = 0, sss = 0, m = 0; const list = []; for (let i = v0; i < v1; i++) if (mine(i)) list.push(i);
    for (const i of list) { const u = uv0.getX(i), [, s, H] = W.of(rest, i), t = s / H, v = uv0.getY(i); lo = Math.min(lo, u); hi = Math.max(hi, u); m++; sv += v; ss += t; svs += v * t; sss += t * t; }
    const T = cell ? cell[2] : Math.max(1, Math.round(hi - lo)), kv = (m * svs - sv * ss) / Math.max(1e-6, m * sss - ss * ss), v00 = (sv - kv * ss) / m, x = new Float32Array(nc), y = new Float32Array(nc);
    for (const i of list) { const [a] = W.of(rest, i), f = a * nc, c = Math.floor(f), t = f - c, w = (uv0.getX(i) / T) * TURN; for (const [q, k] of [[c % nc, 1 - t], [(c + 1) % nc, t]]) { x[q] += Math.cos(w) * k; y[q] += Math.sin(w) * k; } }
    across = new Float32Array(nc + 1); let last = null, sum = 0;
    for (let c = 0; c <= nc; c++) { const q = c % nc; if (!x[q] && !y[q]) return null; const u = (Math.atan2(y[q], x[q]) / TURN) * T; if (last === null) across[c] = u; else { let d = u - last; d -= Math.round(d / T) * T; sum += d; across[c] = across[0] + sum; } last = u; }
    if (Math.abs(Math.abs(sum) - T) > 0.2 * Math.min(1, T)) return null;              // (another kind of picture: the garment stays as it is)
    if (cell) {                                                       // (the far body's one picture: the sheet begins where the cloth's part of it does)
      const A = across.map((u) => (u - cell[0]) / T), up = sum > 0 ? 1 : -1, want = up > 0 ? Math.ceil(A[0]) : Math.floor(A[0]); let c = 0; while (c < nc - 1 && (A[c + 1] - want) * up < 0) c++;
      const f0 = c + Math.min(1, Math.max(0, (want - A[c]) / (A[c + 1] - A[c] || 1))); a0 = f0 / nc; const B = across.slice();
      for (let q = 0; q <= nc; q++) { const f = f0 + q, k = Math.floor(f), w = f - k, U = (j) => A[j % nc] + up * Math.floor(j / nc); B[q] = cell[0] + T * Math.min(1, Math.max(0, (U(k) * (1 - w) + U(k + 1) * w - want) + (up > 0 ? 0 : 1))); } across = B;
    }
    down = (t) => v00 + kv * t; const A = new Float32Array(n * 2); for (let i = 0; i < n; i++) { A[i * 2] = uv0.getX(i); A[i * 2 + 1] = uv0.getY(i); } uv = new THREE.BufferAttribute(A, 2);
  }
  // what is left of the old cloth under the waist ends just below the sheet's upper edge
  for (let i = v0; i < v1; i++) if (moved[i] && held[i]) { const [a, s] = W.of(rest, i); W.at(a, Math.min(s, 0.03), 0).toArray(rest, i * 3); put(i, true); }
  const index = new (n > 65535 ? Uint32Array : Uint16Array)(stay.length + 6 * nc * (nr - 1)); index.set(stay); let at = stay.length;
  for (let r = 0; r < nr; r++) for (let c = 0; c <= nc; c++) {
    const i = free[r * (nc + 1) + c], a = ((c % nc) / nc + a0) % 1, H = W.of(null, 0, a)[2], t = r / (nr - 1), s = 0.004 + (H - 0.004) * t;
    W.at(a, s, 0.02 + 0.014 * Math.cos((c * Math.PI) / 2) * smooth(s / 0.15)).toArray(rest, i * 3); put(i, false); if (uv) uv.setXY(i, across[c], down(s / H));
    if (r && c) { const p = free[(r - 1) * (nc + 1) + c - 1], q = free[(r - 1) * (nc + 1) + c], u = free[r * (nc + 1) + c - 1]; index.set([p, u, q, q, u, i], at); at += 6; }
  }
  return { index, uv };
}

// how the garment of this body lies: place(rest corner) -> its place in the riding pose
function* drape(garment, inside, J, y0rest, cRest) {
  const hip = J['thigh.L'].clone().add(J['thigh.R']).multiplyScalar(0.5), C = hip.clone(), y0 = hip.y + RING, NB = 30, DY = 0.04, TWO = Math.PI * 2;
  // the garment as it was made, by the angle about the body and the height: its ring at the hips, its inner side, its length
  const r0 = new Float32Array(NS), len = new Float32Array(NS), inner = new Float32Array(NS * NB).fill(9);
  const each = (f) => { for (const G of garment) for (let i = 0; i < G.rest.length / 3; i++) if (G.cloth(i)) { const x = G.rest[i * 3] - cRest.x, z = G.rest[i * 3 + 2] - cRest.z, s = y0rest - G.rest[i * 3 + 1]; f(Math.floor((((Math.atan2(x, z) / TWO) % 1 + 1) % 1) * NS) % NS, Math.hypot(x, z), s); } };
  each((j, r, s) => { if (Math.abs(s) < 0.03) r0[j] = Math.max(r0[j], r); len[j] = Math.max(len[j], s); if (s >= 0) { const b = Math.min(NB - 1, Math.floor(s / DY)); for (let d = -2; d <= 2; d++) { const q = b * NS + ((j + d + NS) % NS); inner[q] = Math.min(inner[q], r); } } });
  const round = (A, empty) => { for (let pass = 0; pass < NS; pass++) { let left = 0; const c = A.slice(); for (let i = 0; i < NS; i++) if (!c[i]) { const p = c[(i + NS - 1) % NS], q = c[(i + 1) % NS]; if (p || q) A[i] = p && q ? (p + q) / 2 : p || q; else left++; } if (!left) return; } for (let i = 0; i < NS; i++) A[i] = A[i] || empty; };
  round(r0, 0.17);
  const soft = (A, times) => { for (let p = 0; p < times; p++) { const c = A.slice(); for (let i = 0; i < NS; i++) A[i] = (c[(i + NS - 1) % NS] + 2 * c[i] + c[(i + 1) % NS]) / 4; } };
  soft(r0, 1);
  for (let b = 0; b < NB; b++) { const row = inner.slice(b * NS, (b + 1) * NS); for (let i = 0; i < NS; i++) if (row[i] > 8) row[i] = 0; round(row, 0); soft(row, 2); inner.set(row, b * NS); }
  round(len, 0.5); soft(len, 2);
  const knee = (J['shin.L'].y + J['shin.R'].y) / 2, foot = (J['foot.L'].y + J['foot.R'].y) / 2, yHem = knee + (foot - knee) * SHIN;
  yield; const L = yield* lines(inside, C, r0, y0, yHem - 0.06);
  // one sheet: each point toward the middle of its four neighbours, then off the skin again, a few times over, so that
  // there is no step between a line that lies on the back and the next one that climbs the thigh
  const dir = [...Array(NS)].map((_, i) => [Math.sin((i / NS) * TWO), Math.cos((i / NS) * TWO)]);
  const out2 = (i, k) => { const q = L[i], a = Math.max(0, k - 1) * 2, b = Math.min(ST, k + 1) * 2; const x = Math.max(0, q[a + 1] - q[b + 1]), y = Math.max(0.2 * DS, q[b] - q[a]), l = Math.hypot(x, y); return [x / l, y / l]; };
  for (let pass = 0; pass < 9; pass++) {
    yield;
    const c = L.map((q) => q.slice());
    for (let i = 0; i < NS; i++) { const l = c[(i + NS - 1) % NS], r = c[(i + 1) % NS], m = c[i], o = L[i]; for (let q = 2; q < (ST + 1) * 2; q++) o[q] = (l[q] + r[q] + 2 * m[q] + m[q - 2] + (q < ST * 2 ? m[q + 2] : 2 * m[q] - m[q - 2])) / 6; }
    if (pass % 2 === 0) for (let i = 0; i < NS; i++) for (let k = 0; k <= ST; k++) {
      const o = L[i]; if (o[k * 2 + 1] < yHem - 0.06) break;
      const [nx, ny] = out2(i, k); for (let t = 0; t < 30 && inside(C.x + dir[i][0] * o[k * 2], o[k * 2 + 1], C.z + dir[i][1] * o[k * 2], 0.004); t++) { o[k * 2] += nx * 0.006; o[k * 2 + 1] += ny * 0.006; }
    }
  }
  // how much of its length each line may use: to the shin at the sides, a lap in front, a little on the croup
  const use = new Float32Array(NS);
  for (let i = 0; i < NS; i++) {
    const a = Math.abs(((i / NS) * 360 + 180) % 360 - 180), ahead = Math.abs(dir[i][1]), reach = a < 90 ? LAP + 0.22 * smooth((a - 8) / 24) : CROUP + 0.08 * smooth((172 - a) / 25);
    let k = 0; while (k < ST && L[i][k * 2 + 1] > yHem && L[i][k * 2] * ahead < reach) k++; use[i] = k * DS;
  }
  soft(use, 5);
  for (let i = 0; i < NS; i++) use[i] = Math.min(use[i], len[i]);
  soft(use, 2);
  const innerAt = (i0, i1, t, h) => { h = clamp(h, 0, NB - 1.001); const b = Math.floor(h), u = h - b, at = (k) => inner[k * NS + i0] * (1 - t) + inner[k * NS + i1] * t, p = at(b), q = at(b + 1); return q ? p * (1 - u) + q * u : p; };
  const W = {
    y0: y0rest, n: V(), fold: 0,
    // a corner of the garment as it was made (or an angle): its angle (0..1), how far under the hips, the garment's length there
    of(R, i, a) { const s = R ? y0rest - R[i * 3 + 1] : 0; if (R) a = ((Math.atan2(R[i * 3] - cRest.x, R[i * 3 + 2] - cRest.z) / TWO) % 1 + 1) % 1; const f = a * NS, i0 = Math.floor(f) % NS, t = f - Math.floor(f); return [a, s, Math.max(0.05, len[i0] * (1 - t) + len[(i0 + 1) % NS] * t)]; },
    // the place there, so far off the garment's inner side
    at(a, s, off) { const f = a * NS, i0 = Math.floor(f) % NS, r = (innerAt(i0, (i0 + 1) % NS, f - Math.floor(f), s / DY - 0.5) || 0.17) + off; return V(cRest.x + Math.sin(a * TWO) * r, y0rest - s, cRest.z + Math.cos(a * TWO) * r); },
    // -> how much it hangs free (0..1: its share of the skirt bones, which sway), or null: not moved
    place(R, i, out, extra = 0) {
      const x = R[i * 3] - cRest.x, z = R[i * 3 + 2] - cRest.z, s = y0rest - R[i * 3 + 1]; if (s <= 0) return null;
      const r = Math.hypot(x, z), an = Math.atan2(x, z), f = (((an / TWO) % 1 + 1) % 1) * NS, i0 = Math.floor(f) % NS, i1 = (i0 + 1) % NS, t = f - Math.floor(f);
      const U = use[i0] * (1 - t) + use[i1] * t, H = Math.max(0.05, len[i0] * (1 - t) + len[i1] * t), hem = Math.min(0.12, U * 0.5);
      const d = clamp(s <= H - hem ? (s * (U - hem)) / Math.max(0.02, H - hem) : U - (H - s), 0, ST * DS - 0.001) / DS, k0 = Math.floor(d), u = d - k0;
      const mix = (e) => (L[i0][k0 * 2 + e] * (1 - u) + L[i0][k0 * 2 + 2 + e] * u) * (1 - t) + (L[i1][k0 * 2 + e] * (1 - u) + L[i1][k0 * 2 + 2 + e] * u) * t;
      const n0 = out2(i0, k0), n1 = out2(i1, k0), nx = n0[0] * (1 - t) + n1[0] * t, ny = n0[1] * (1 - t) + n1[1] * t;
      const fold = (0.7 - 0.45 * smooth((ny - 0.4) / 0.4)) * clamp(r - innerAt(i0, i1, t, s / DY - 0.5), 0, 0.045) + extra;        // its folds stand out from what it lies on
      const sa = Math.sin(an), ca = Math.cos(an), R1 = mix(0), Y1 = mix(1);
      out.set(C.x + sa * R1, Y1, C.z + ca * R1); const ux = Math.max(nx, 0), uy = Math.max(ny, 0.15); W.n.set(sa * ux, uy, ca * ux).normalize(); W.fold = fold;
      return 0.9 * smooth((knee + 0.04 - Y1) / 0.32) * smooth((Math.abs(out.x) - 0.12) / 0.1);
    },
  };
  return W;
}

// the meshes of this body that hang on the skirt bones
function garmentOf(rig) {
  if (rig.garment) return;
  rig.garment = [];
  rig.root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry.index) return;
    const w = o.skeleton.bones.map((b) => SKIRT.test(nameOf(b))); if (!w.includes(true)) return;
    const I = o.geometry.attributes.skinIndex, S = o.geometry.attributes.skinWeight; let has = false;
    for (let i = 0; i < I.count && !has; i += 3) for (let c = 0; c < 4; c++) if (S.getComponent(i, c) > 0.2 && w[I.getComponent(i, c)]) has = true;
    if (has) rig.garment.push({ o, own: o.geometry });
  });
}
// put the clothes on for riding (sd: saddleOf) or back as they were (null); cheap to call every frame
const LAID = new WeakMap();                          // geometry as it was made -> Map(key -> laid geometry)
const keyOf = (rig, sd, legs) => `${sd.S.key} ${(rig.root.scale.y || 1).toFixed(2)} ${legs.join(',')}`;
export function wearRiding(rig, sd, legs) { const c = wear(rig, sd, legs); if (sd && legs) squareHips(rig); return c; }
// Astride, the hips look where the animal does, whatever the clip: an archer standing side-on turned them by 60 degrees,
// and on a horse one thigh was bare and the cloth of the other lay in the horse.  The back takes the turn instead.
function squareHips(rig) {
  const B = rig.bones, l = B['DEF-thigh.L'], r = B['DEF-thigh.R'], h = B['DEF-spine'], a = B['DEF-spine.001'], b = B['DEF-spine.002']; if (!l || !r || !h || !a || !b) return;
  l.updateWorldMatrix(true, false); r.updateWorldMatrix(false, false); _v.setFromMatrixPosition(l.matrixWorld).sub(_s.setFromMatrixPosition(r.matrixWorld));
  const e = rig.root.matrixWorld.elements, x = _v.x * e[0] + _v.y * e[1] + _v.z * e[2], z = _v.x * e[8] + _v.y * e[9] + _v.z * e[10], turn = Math.atan2(-z, x); if (Math.abs(turn) < 0.12) return;
  _s.setFromMatrixColumn(rig.root.matrixWorld, 1).normalize(); for (const q of [h, a, b]) holdBone(rig, q);
  turnAbout(h, _s, -turn); turnAbout(a, _s, turn * 0.5); turnAbout(b, _s, turn * 0.5);
}
function wear(rig, sd, legs) {
  const k = rig.root.scale.y || 1, want = sd && legs ? keyOf(rig, sd, legs) : null;
  if ((rig.worn || null) === want) { if (want && rig.lay && rig.lay.left > 0) layNext(rig); return false; }
  rig.worn = want; underOff(rig.root, !!want);
  garmentOf(rig);
  for (const g of rig.garment) g.o.geometry = g.own;
  // the soft patch on the ground: under the animal, not under his feet in the air
  if (rig.contact) { rig.contact.position.y = rig.footY / k + 0.02 - (want ? (sd.S.top - sitHeight(rig)) / k : 0); rig.contact.scale.set(want ? 0.8 / k : 0.75, 1, want ? 2.1 / k : 0.62); }
  rig.lay = null; if (!want || !rig.garment.length || !rig.bones['DEF-thigh.L'] || !rig.bones['DEF-spine']) return true;
  rig.lay = { sd, legs, want, k, left: rig.garment.length };
  layNext(rig);
  return true;
}
// The same work before it is needed (the horse is near and he may mount), a little on each frame: call it until he rides.
export function layAhead(rig, sd, legs) {
  if (!sd || rig.ahead === sd.S.key || rig.worn) return; garmentOf(rig);              // (rig.ahead: the animal it is ready for)
  if (!rig.bones['DEF-thigh.L'] || !rig.bones['DEF-spine']) { rig.ahead = sd.S.key; return; }
  const Y = { sd, legs, want: keyOf(rig, sd, legs), k: rig.root.scale.y || 1 };
  for (const g of rig.garment) if (g.o.visible && !laid(g, Y, rig, SLICE)) return;
  rig.ahead = sd.S.key;
}
// each mesh once it is seen (the simple far body and the full one are seldom both).  The hero's own at once if they were
// not made before; the others' in slices, their clothes lie right a few frames after they come in sight
const SLICE = 6; let lastSlice = 0;                  // ms a frame
function layNext(rig) {
  const Y = rig.lay;
  for (const g of rig.garment) {
    if (g.o.geometry !== g.own || !g.o.visible) continue;
    const L = laid(g, Y, rig, rig.isHero ? Infinity : SLICE); if (L) { g.o.geometry = L; Y.left--; }
  }
}
// the laid geometry of a mesh, or null while it is being made (whoever wears the same body goes on with the same work)
function laid(g, Y, rig, ms) {
  let m = LAID.get(g.own); if (!m) LAID.set(g.own, (m = new Map()));
  let L = m.get(Y.want); if (L && L.isBufferGeometry) return L;
  const t0 = performance.now(); if (ms < Infinity && t0 - lastSlice < 4) return null;            // (one slice a frame for all of them)
  if (!L) { m.set(Y.want, (L = layOne(rig, g, Y))); L.ms = 0; }
  let d; do d = L.next(); while (!d.done && performance.now() - t0 < ms);
  const now = performance.now(); lastSlice = now; L.ms += now - t0; cost.slice = Math.max(cost.slice, ms < Infinity ? now - t0 : 0);
  if (!d.done) return null;
  cost.last = L.ms; cost.ms = Math.max(cost.ms, L.ms); cost.made++; m.set(Y.want, d.value); return d.value;
}
const cost = { ms: 0, last: 0, made: 0, slice: 0 }; export const layCost = () => ({ ...cost });
const BODY = new WeakMap();                          // the body's own full garment mesh -> Map(key -> its lines)
// the body is read in one go (it stands in the riding pose for that moment only), all the rest works on the copies
function layOne(rig, g, { sd, legs, want, k }) {
  sitHeight(rig); const o = g.o, own = g.own, extra = o.name === 'far_body' ? 0.022 : 0;
  const id = rig.garment[0].own; let m = BODY.get(id); if (!m) BODY.set(id, (m = new Map()));
  const put = holdStill(rig, legs); let C, now = null, F = m.get(want);
  try {
    const inv = rig.root.matrixWorld.clone().invert();
    const mats = new Map(), Aof = (q) => { let A = mats.get(q.skeleton); if (!A) mats.set(q.skeleton, (A = q.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld).multiply(q.skeleton.boneInverses[i])))); return A; };
    const read = (q) => {
      const w = q.skeleton.bones.map((b) => SKIRT.test(nameOf(b))), I = q.geometry.attributes.skinIndex, S = q.geometry.attributes.skinWeight;
      const cloth = (i) => { for (let c = 0; c < 4; c++) if (w[I.getComponent(i, c)] && S.getComponent(i, c) > 0.01) return true; return false; };
      const A = Aof(q); return { ...skinned(q, A, cloth), A, cloth };
    };
    C = read(o);
    if (!F) {
      const J = {}, sk = o.skeleton, i = (n) => sk.bones.indexOf(rig.bones[n]);
      for (const s of ['L', 'R']) for (const b of ['thigh', 'shin', 'foot']) J[`${b}.${s}`] = V().setFromMatrixPosition(rig.bones[`DEF-${b}.${s}`].matrixWorld).applyMatrix4(inv);
      const cRest = restOf(sk, i('DEF-thigh.L'), V()).add(restOf(sk, i('DEF-thigh.R'), V())).multiplyScalar(0.5), parts = [];
      rig.root.traverse((q) => { if (q.isSkinnedMesh && SKINNED.test((q.material && q.material.name) || '')) { const leg = q.skeleton.bones.map((b) => /^DEF-(thigh|shin)/.test(nameOf(b))), I = q.geometry.attributes.skinIndex; parts.push({ o: q, C: skinned(q, Aof(q), (n) => leg[I.getX(n)]) }); } });
      const inside = solids(parts, J, sd, { x: 0, y: (J['thigh.L'].y + J['thigh.R'].y) / 2 - rig.hipY * (1 - SIT), z: 0, k });
      now = { inside, J, cRest };
    }
  } finally { put(); }
  return (function* () {
    if (!F) { yield; F = { inside: now.inside, W: yield* drape([C], now.inside, now.J, now.cRest.y + RING, now.cRest) }; m.set(want, F); }
    yield; return yield* lay(o, own, C, F.W, F.inside, extra);
  })();
}
// the hanging sides of the garment move with the pace: out from the flank, never into it (after applyPose, each frame)
export function swayRiding(rig, speed, t) {
  if (!rig.worn || !rig.bones.skirt_L) return;
  const v = Math.min(12, Math.abs(speed)); if (v < 0.3) return;
  _s.set(0, 0, 1).transformDirection(rig.root.matrixWorld);
  const f = 5 + v * 0.45;
  for (const [n, m, p] of [['skirt_L', 1, 0], ['skirt_R', -1, 1.7]]) { const b = rig.bones[n]; holdBone(rig, b); turnAbout(b, _s, m * v * (0.008 + 0.005 * (1 + Math.sin(t * f + p)))); }
}
