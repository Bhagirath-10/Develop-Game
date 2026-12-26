// The fingers of a person in a scene (acting.js, an act's `hands`): a fist, or an open hand with the palm up and what
// lies in it.  Laid over the pose; the bones are given back before the next frame (render/crowd.js holdBone).
//   hands: { R: { curl: 1, palm: -1 } }   curl 1 a fist, 0 an open flat hand; palm 1 up, -1 down
import * as THREE from 'three';
import { holdBone } from '../render/crowd.js';
import { turnAbout } from './player/body.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const FINGERS = ['f_index', 'f_middle', 'f_ring'];
const at = (b, v) => b.getWorldPosition(v);
// the axis the fingers close about: with the bend they already have (else the thumb's side of the fist)
function closing(B, s, out) {
  const [a, b, c] = ['01', '02', '03'].map((k) => B[`DEF-f_middle.${k}.${s}`]); if (!a || !b || !c) return null;
  at(a, _a); at(b, _b); at(c, _c); out.copy(_b).sub(_a).cross(_d.copy(_c).sub(_b)); const k = out.length() / (_a.distanceTo(_b) * _b.distanceTo(_c) || 1);
  if (k < 0.03) { const t = B[`DEF-thumb.02.${s}`]; if (!t) return null; out.copy(at(t, out)).sub(_a); if (s === 'L') out.negate(); }
  return out.normalize();
}
export function poseHands(rig, hands) {
  const B = rig.bones;
  for (const s of ['R', 'L']) {
    const h = hands[s], hand = B[`DEF-hand.${s}`], arm = B[`DEF-forearm.${s}`]; if (!h || !hand || !arm) continue;
    const ax = new THREE.Vector3(); if (!closing(B, s, ax)) continue;
    // the palm: where the fingers close to, turned up or down about the forearm
    const f1 = B[`DEF-f_middle.01.${s}`], dir = at(f1, new THREE.Vector3()).sub(at(hand, _a)).normalize(), palm = ax.clone().cross(dir).normalize(), want = UP.clone().multiplyScalar(h.palm || 1); want.addScaledVector(dir, -want.dot(dir)).normalize();
    holdBone(rig, hand); turnAbout(hand, dir, Math.atan2(palm.clone().cross(want).dot(dir), palm.dot(want))); closing(B, s, ax);
    for (const f of FINGERS) {
      const bones = ['01', '02', '03'].map((k) => B[`DEF-${f}.${k}.${s}`]); if (bones.some((x) => !x)) continue;
      const tip = at(bones[1], new THREE.Vector3()).sub(at(bones[0], _a)).normalize(), has = Math.atan2(_b.copy(dir).cross(tip).dot(ax), dir.dot(tip));      // how far the first joint is closed already
      bones.forEach((b, i) => { holdBone(rig, b); turnAbout(b, ax, h.curl > 0.5 ? [1.25, 1.35, 0.9][i] * h.curl - (i ? 0 : has) : i ? -0.12 : 0.12 - has); });
    }
    const t = ['01', '02', '03'].map((k) => B[`DEF-thumb.${k}.${s}`]); if (h.curl > 0.5 && t[1]) t.forEach((b, i) => { if (b && i) { holdBone(rig, b); turnAbout(b, dir, (s === 'R' ? -1 : 1) * 0.5); } });
  }
}
