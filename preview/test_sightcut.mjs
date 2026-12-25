// The crown of a tree right beside the camera (src/render/sightcut.js leafCut): it must not fill the picture, nothing else changes.
//   node preview/test_sightcut.mjs            the rule by numbers: pictures of 13 000 looks through crowns of sprays, before and after
// The real page, before and after, and a drive through trees: test_leaves.mjs.
import * as THREE from 'three';
import { SIGHT_R, LEAF, CROWNS, leafCut, setSight, fillOf } from './src/render/sightcut.js';

let bad = 0, n = 0; const ok = (c, what, d = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${what} ${d}`); };
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const camera = () => { const c = new THREE.PerspectiveCamera(55, 800 / 360, 0.1, 900); c.position.set(100, 4, 50); c.rotation.set(-0.28, 0.7, 0, 'YXZ'); c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert(); return c; };
// a crown whose middle is there in the view of the camera (right, up, back), as an ellipsoid and as sprays
const crown = (cam, x, y, z, rh = 4, rv = 2.8) => { const p = V(x, y, z).applyMatrix4(cam.matrixWorld), c = { x: p.x, y: p.y, z: p.z, rh, rv, X: p.x, Z: -p.z }; c.sprays = []; while (c.sprays.length < 260) { const q = V(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1), l = q.length(); if (l < 1.1 && l > 0.5) c.sprays.push(V(p.x + q.x * rh, p.y + q.y * rv, p.z + q.z * rh).applyMatrix4(cam.matrixWorldInverse)); } return c; };
// the part of the picture leaves take, with the shader's two rules
const taken = (cam, crowns, back) => {
  const t = Math.tan((cam.fov * Math.PI) / 360), w = t * cam.aspect, H = V(0, 0.3, -back), K = CROWNS.k.value.toArray(), A = CROWNS.at.value; let sum = 0;
  for (let i = 0; i < 80; i++) for (let j = 0; j < 36; j++) {
    const d = V(((i + 0.5) / 40 - 1) * w, ((j + 0.5) / 18 - 1) * t, -1).normalize(); let free = 1;
    for (const c of crowns) for (const s of c.sprays) {
      const a = s.dot(d); if (a < 0.2 || s.lengthSq() - a * a > 0.56) continue; const p = d.clone().multiplyScalar(a), st = p.dot(H) / H.lengthSq(), k = Math.max(0, Math.min(1, st)), sd = p.distanceTo(H.clone().multiplyScalar(k)), sr = SIGHT_R.cam + (SIGHT_R.hero - SIGHT_R.cam) * k;
      let out = Math.max(st < 1.04 ? 1 - ss(sr * 0.6, sr, sd) : 0, 1 - ss(SIGHT_R.near * 0.6, SIGHT_R.near, a));
      const lr = LEAF.reach * Math.max(...[0, 1].map((q) => (p.distanceTo(V(A[q].x, A[q].y, A[q].z)) < A[q].w ? K[q] : 0))), near = 1 - ss(lr, lr * LEAF.soft + 0.01, a); out = Math.max(out, near); free *= 1 - (1 - out) * 0.7;
    }
    sum += 1 - free;
  }
  return sum / 2880;
};
const settle = (cam, L) => { for (let i = 0; i < 60; i++) { setSight(cam, V(0, 0, 0)); leafCut(cam, L, 1 / 30); } };
for (const [who, back] of [['on a chariot', 6.6], ['on foot', 4.2]]) for (const [where, ...at] of [['at his left', -4.2, 0.5, -2.5], ['left before him', -3.5, 1, -4], ['beside', -4.6, 0, -1], ['over the left corner', -3, 2.5, -4.5], ['at his right', 4.3, 0.4, -2]]) {
  const cam = camera(), L = [crown(cam, ...at)]; LEAF.on = 0; settle(cam, L); const was = taken(cam, L, back); LEAF.on = 1; settle(cam, L); const is = taken(cam, L, back);
  ok(is <= 0.3 && is < was * 0.62 && was > 0.25, `${who}, a crown ${where}: about a fifth of the picture (three tenths at most), far more without the rule`, `${was.toFixed(2)} -> ${is.toFixed(2)}`);
}
// on a chariot under low boughs: they go 3.5 m round the lens, not further
for (const [x, z, y] of [[0, -3, 7.6], [2.5, -1, 7.6], [-2, -4, 7.7]]) { const cam = camera(); cam.position.y = 4; cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const c = { x: cam.position.x + x, y, z: cam.position.z + z, rh: 4.4, rv: 3, X: 1, Z: 1 }; settle(cam, []); for (let i = 0; i < 60; i++) { setSight(cam, V(0, 0, 0)); leafCut(cam, [c], 1 / 30, true); } const k = CROWNS.k.value.x * LEAF.reach, all = (settle(cam, [c]), CROWNS.k.value.x); ok(k > 2 && k <= 3.51 && all === 0, 'on a chariot under low boughs: the leaves go up to 3.5 m from the lens, on foot none', `${k.toFixed(1)} m`); }
for (const pitch of [-0.28, 0, 0.5]) for (const [x, z] of [[0, -2], [2.5, 0], [-1, -4]]) { const cam = camera(); cam.position.y = 2.6; cam.rotation.x = pitch; cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const c = { x: cam.position.x + x, y: 6.2, z: cam.position.z + z, rh: 4, rv: 2.7, X: 1, Z: 1 }; settle(cam, [c]); const k = CROWNS.k.value.x; ok(k === 0, `on foot under a tree, looking ${pitch > 0 ? 'up' : pitch ? 'down' : 'level'}: it is not bare`, k.toFixed(2)); }
{ const cam = camera(), far = crown(cam, -5, 1, -12), wee = crown(cam, -9.5, 0, 1); settle(cam, [far, wee]); ok(CROWNS.k.value.length() === 0, 'a tree farther away, and one hardly in the picture, are as they were'); }
{ const cam = camera(), a = crown(cam, -4.2, 0.5, -2.5); settle(cam, []); let was = 0, most = 0; for (let i = 0; i < 40; i++) { setSight(cam, V(0, 0, 0)); leafCut(cam, [a], 1 / 30); most = Math.max(most, CROWNS.k.value.x - was); was = CROWNS.k.value.x; } ok(was > 0.9 && most < 0.09, 'the leaves go softly, within half a second', `${was.toFixed(2)}, ${most.toFixed(2)} in a frame`); setSight(cam, null); ok(CROWNS.k.value.length() === 0, 'a scene with a camera of its own has none of it'); }
{ // driving past: no jumps from frame to frame, and the lens in the crown is not a special case
  const cam = camera(), fwd = V(0, 0, -1).applyQuaternion(cam.quaternion); fwd.y = 0; fwd.normalize(); const p = cam.position.clone().addScaledVector(fwd, 26).add(V(fwd.z, 0, -fwd.x).multiplyScalar(4.6)), a = { x: p.x, y: p.y + 0.5, z: p.z, rh: 4, rv: 2.8, X: 1, Z: 1 }; settle(cam, []); let was = 0, most = 0, top = 0;
  for (let i = 0; i < 150; i++) { cam.position.addScaledVector(fwd, 8 / 30); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); setSight(cam, V(0, 0, 0)); leafCut(cam, [a], 1 / 30); const k = Math.max(...CROWNS.k.value.toArray()); most = Math.max(most, Math.abs(k - was)); top = Math.max(top, k); was = k; }
  ok(top > 0.5 && most < 0.09 && was === 0, 'past a tree at 8 m/s: in and out softly', `most ${top.toFixed(2)}, ${most.toFixed(2)} in a frame`); }
// where he waits for Karna, the lens of the play and two beside it: low outer boughs before the lens, the middle of the tree out of the picture
for (const [turn, ...at] of [['0.40', -4.48, 3.75, 0.73], ['0.46', -5.11, 3.83, 0.46], ['0.52', -5.71, 3.93, 0.15]]) { const cam = camera(); settle(cam, [crown(cam, ...at, 5.36, 3.9)]); const k = CROWNS.k.value.x; ok(k > 0.6, `where he waits for Karna, the camera at ${turn}: a third of the picture was leaves`, k.toFixed(2)); }
{ const cam = camera(); settle(cam, [crown(cam, -7.58, 4.32, -1.13, 5.36, 3.9)]); const k = CROWNS.k.value.x; ok(k === 0, 'and at 0.72, where they take a seventh, they stay', k.toFixed(2)); }
{ // the camera swings round him, past a crown beside the way: the leaves come and go once a turn, softly, never to and fro
  let most = 0, turns = 0, seen = 0, worst = 0;
  for (const [who, back, up] of [['chariot', 7.7, 2.6], ['far', 12, 5], ['foot', 4.2, 1.6]]) for (const speed of [0.5, 2, 4]) for (const off of [3, 5, 8, 11]) for (const high of [3.5, 4.5, 6]) for (const fps of [20, 30, 60]) {
    const cam = camera(), a = { x: off, y: high, z: 1, rh: 4, rv: 2.8, X: 1, Z: 1 }; settle(cam, []); let was = 0, dir = 0, flips = 0, end = 0; const n = Math.round((2 * Math.PI) / speed * fps);
    for (let i = 0; i < n; i++) { const y = (i / n) * 2 * Math.PI; cam.position.set(Math.sin(y) * back, up + 1.5, Math.cos(y) * back); cam.rotation.set(-Math.atan2(up, back), y, 0, 'YXZ'); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); setSight(cam, V(0, 1.5, 0)); leafCut(cam, [a], 1 / fps); const k = Math.max(...CROWNS.k.value.toArray()), d = k - was; if ((k - end) * (dir || 1) >= 0) { end = k; dir = dir || (k > 0.02 ? 1 : 0); } else if (dir && Math.abs(k - end) > 0.08) { flips++; dir = -dir; end = k; }          // (less is a look more or less of the 91 through the picture: 0.2 m)
      most = Math.max(most, Math.abs(d) * fps); was = k; }
    if (flips || dir) { turns++; seen = Math.max(seen, flips); if (flips > 2) worst++; }
  }
  ok(turns > 40 && most < 2.6 && !worst, 'the camera swings past a crown: in and out softly, not to and fro', `${turns} swings with leaves out, at most ${seen} changes of direction in a whole turn, ${most.toFixed(2)} a second`); }
{ const cam = camera(), a = crown(cam, 0, 0, 0); ok(fillOf(cam, a) === 1, 'the lens in a crown: all of the picture'); }
console.log(bad ? `FAILED: ${bad} of ${n}` : `PASSED: ${n} checks`); process.exit(bad ? 1 : 0);
