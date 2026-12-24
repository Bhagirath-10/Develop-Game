// The lower garment of one who sits on the ground (the clip sit_cross).  The clip laid the cloth out flat round him, a
// disc of a metre with a sharp rim and the knees bare.  Here the clip's cloth bones are set once per body, when it is read
// in: the cloth lies over the thighs, covers the knees and falls from them to the ground (what is too long for that goes
// into the ground, where nobody sees it).  Every copy of the body and its far form use the same clip.
import * as THREE from 'three';
const DOWN = new THREE.Vector3(0, -1, 0);
export function lapCloth(root, clips) {
  const clip = clips.find((c) => c.name === 'sit_cross'); if (!clip) return false;
  const B = {}; root.traverse((o) => { if (o.isBone) B[o.userData.name || o.name] = o; });
  const need = ['front', 'back', 'L', 'R'].flatMap((k) => [`skirt_${k}`, `skirt_${k}.001`]).concat('DEF-shin.L', 'DEF-shin.R', 'DEF-thigh.L', 'DEF-foot.L', 'DEF-foot.R');
  if (need.some((n) => !B[n])) return false;
  const keep = []; root.traverse((o) => { if (o.isBone) keep.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
  const at = (o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  // the body's own directions, standing: forward is where the toes point
  root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), local = (v) => v.applyMatrix4(inv);
  const m = new THREE.AnimationMixer(root), a = m.clipAction(clip); a.play(); m.update(0); root.updateMatrixWorld(true);
  const kl = local(at(B['DEF-shin.L'])), kr = local(at(B['DEF-shin.R'])), fl = local(at(B['DEF-foot.L'])), fr = local(at(B['DEF-foot.R']));
  const left = kl.x > kr.x ? 1 : -1, hip = local(at(B['DEF-thigh.L'])), ground = Math.min(fl.y, fr.y);
  const set = {}, wq = new THREE.Quaternion(), pq = new THREE.Quaternion(), rq = root.getWorldQuaternion(new THREE.Quaternion());
  const aim = (n, dir) => {                                            // the bone's own line (to its child, else on from its parent) turned to dir
    const b = B[n], kid = b.children.find((c) => c.isBone), from = at(b), to = kid ? at(kid) : from.clone().add(from.clone().sub(at(b.parent)));
    const d = to.sub(from).normalize(), want = dir.clone().normalize().applyQuaternion(rq); wq.setFromUnitVectors(d, want); b.parent.getWorldQuaternion(pq);
    b.quaternion.premultiply(pq.clone().invert().multiply(wq).multiply(pq)); b.updateMatrixWorld(true); set[n] = b.quaternion.clone();
  };
  const head = (n) => local(at(B[n]));
  // the front over the crossed shins, the sides over the knees, the back down behind the seat
  const shins = Math.max(fl.y, fr.y, ground) + 0.15, z = Math.max(fl.z, fr.z, kl.z, kr.z) + 0.04;
  aim('skirt_front', new THREE.Vector3(0, shins, z).sub(head('skirt_front'))); aim('skirt_front.001', new THREE.Vector3(0, -0.61, 0.79));
  for (const [k, p, s] of [['L', kl, left], ['R', kr, -left]]) {
    aim(`skirt_${k}`, p.clone().add(new THREE.Vector3(s * 0.08, 0.185, 0.05)).sub(head(`skirt_${k}`))); aim(`skirt_${k}.001`, new THREE.Vector3(0, -1, 0.9));
  }
  aim('skirt_back', new THREE.Vector3(0, -(hip.y - ground) - 0.05, -0.16)); aim('skirt_back.001', DOWN);
  a.stop(); m.uncacheRoot(root); for (const [o, p, q, s] of keep) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); } root.updateMatrixWorld(true);
  let n = 0;
  for (const [k, q] of Object.entries(set)) {
    const name = `${B[k].name}.quaternion`, v = new Float32Array([q.x, q.y, q.z, q.w, q.x, q.y, q.z, q.w]), t = new THREE.QuaternionKeyframeTrack(name, [0, clip.duration], v);
    const i = clip.tracks.findIndex((x) => x.name === name || x.name === `${B[k].uuid}.quaternion`); if (i >= 0) { t.name = clip.tracks[i].name; clip.tracks[i] = t; } else clip.tracks.push(t); n++;
  }
  clip.lap = n; return n;
}
