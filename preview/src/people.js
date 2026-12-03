// Characters from pipeline/out/chars: loading, colours, and a simple walk cycle made in code.
//
// The glb files have a skinned body (Rigify "DEF-" bones) and rigid clothes and props (dhoti, armlets, quiver ...),
// and no animations yet.  To let the hero walk without tearing the clothes, every rigid piece is hung on the bone
// it sits on (dhoti on the pelvis, armlets on the upper arm ...), then a few bones are swung.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const gltf = new GLTFLoader();

// bones a rigid piece may hang on, from top to bottom
const HANG_BONES = ['DEF-spine.006', 'DEF-spine.004', 'DEF-spine.003', 'DEF-spine.001', 'DEF-spine',
  'DEF-upper_arm.L', 'DEF-upper_arm.R', 'DEF-forearm.L', 'DEF-forearm.R', 'DEF-hand.L', 'DEF-hand.R'];

function paint(root, colours) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      const key = (m.name || '').replace(/\.\d+$/, '');
      const c = colours[key];
      if (c && m.color && m.color.r > 0.99 && m.color.g > 0.99 && m.color.b > 0.99) m.color.setRGB(c[0], c[1], c[2]);   // only paint the ones that came white
      if (key === 'Human.body') { m.roughness = 0.62; }
      if (['Dhoti', 'Sash', 'Uttariya', 'Choli'].includes(key)) { m.roughness = 0.88; m.side = THREE.DoubleSide; }
      m.envMapIntensity = 0.8;
    });
    o.castShadow = true; o.receiveShadow = true;
    o.frustumCulled = false;      // skinned meshes have stale bounds once the bones move
  });
}

// Hang every rigid mesh on the nearest suitable bone so it follows the walk.
// Big pieces (dhoti, sash, shawl, bow) go on the spine; small ones (armlets, bracers, rings) on the nearest bone.
function hangRigidParts(root, bones) {
  root.updateMatrixWorld(true);
  const hang = HANG_BONES.map((n) => bones[n]).filter(Boolean);
  if (!hang.length) return;
  const rigid = [];
  root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) rigid.push(o); });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), seg = new THREE.Line3(), q = new THREE.Vector3(), size = new THREE.Vector3();
  for (const o of rigid) {
    const box = new THREE.Box3().setFromObject(o); box.getCenter(c); box.getSize(size);
    const big = Math.max(size.x, size.y, size.z) > 0.33;
    let best = null, bd = 1e9;
    for (const bn of hang) {
      if (big && !(bn.userData.name || bn.name).startsWith('DEF-spine')) continue;
      bn.getWorldPosition(a);
      const child = bn.children.find((k) => k.isBone);
      if (child) child.getWorldPosition(b); else b.copy(a).add(new THREE.Vector3(0, 0.1, 0));
      seg.set(a, b); seg.closestPointToPoint(c, true, q);
      const d = q.distanceTo(c);
      if (d < bd) { bd = d; best = bn; }
    }
    if (best && bd < 0.4) best.attach(o);
  }
}

// The glb keeps the body in its rest pose (arms out, an "A pose"), but the armlets, bracers and bangles were placed
// on the posed body in Blender (arms down, forearms a little forward).  So the arms are turned to where those pieces
// are: the upper arm toward the armlet, the forearm toward the bracer or bangle.  Without such pieces the arms hang
// down at the sides.  Some helper bones of the rig hang on the rig root (elbow, knee); they are hung on the limb
// first, and the shoulder helper turns half way, so the skin does not tear.
function centreOf(root, re) {
  let found = null;
  root.traverse((o) => { if (!found && o.isMesh && !o.isSkinnedMesh && re.test(o.userData.name || o.name)) found = o; });
  return found ? new THREE.Box3().setFromObject(found).getCenter(new THREE.Vector3()) : null;
}
function aimBone(root, bone, childBone, target, halfHelper) {
  const a = bone.getWorldPosition(new THREE.Vector3()), b = childBone.getWorldPosition(new THREE.Vector3());
  const turnW = new THREE.Quaternion().setFromUnitVectors(b.sub(a).normalize(), target.clone().normalize());
  const wq = bone.getWorldQuaternion(new THREE.Quaternion()), pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pq.invert().multiply(turnW.clone().multiply(wq)));
  root.updateMatrixWorld(true);
  if (halfHelper && halfHelper.parent) {        // half the turn, about the joint
    const parent = halfHelper.parent, pivot = new THREE.Object3D();
    root.add(pivot); pivot.position.copy(root.worldToLocal(a.clone())); pivot.updateMatrixWorld(true);
    pivot.attach(halfHelper);
    pivot.quaternion.copy(new THREE.Quaternion().slerp(turnW, 0.5)); pivot.updateMatrixWorld(true);
    parent.attach(halfHelper); root.remove(pivot); root.updateMatrixWorld(true);
  }
}
function poseArms(root, bones) {
  root.updateMatrixWorld(true);
  for (const side of ['L', 'R']) {
    for (const [h, limb] of [['DEF-elbow-helper.', 'DEF-upper_arm.%.001'], ['DEF-knee-helper.', 'DEF-thigh.%.001']]) {
      const hb = bones[h + side], lb = bones[limb.replace('%', side)];
      if (hb && lb) lb.attach(hb);
    }
  }
  root.updateMatrixWorld(true);
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const up = bones['DEF-upper_arm.' + side], fore = bones['DEF-forearm.' + side], hand = bones['DEF-hand.' + side];
    if (!up || !fore || !up.parent) continue;
    const armlet = centreOf(root, new RegExp('^armlet_' + side + '$'));
    const wrist = centreOf(root, new RegExp('^(bracer|bangle)s?_' + side + '$'));
    const shoulder = up.getWorldPosition(new THREE.Vector3());
    let dir = armlet ? armlet.clone().sub(shoulder) : null;
    if (!dir || dir.y > -0.02) dir = new THREE.Vector3(sx * Math.sin(0.2), -Math.cos(0.2), 0.04);
    aimBone(root, up, fore, dir, bones['DEF-shoulder-helper.' + side]);
    if (hand) {
      const elbow = fore.getWorldPosition(new THREE.Vector3());
      let fdir = wrist ? wrist.clone().sub(elbow) : null;
      if (!fdir || fdir.y > -0.02) fdir = new THREE.Vector3(sx * 0.05, -0.95, 0.25);
      aimBone(root, fore, hand, fdir);
    }
  }
}

function relaxForearms(root, bones) {
  root.updateMatrixWorld(true);
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const fore = bones['DEF-forearm.' + side], hand = bones['DEF-hand.' + side];
    if (fore && hand && fore.parent) aimBone(root, fore, hand, new THREE.Vector3(sx * 0.06, -0.96, 0.22));
  }
}

export async function loadCharacter(url, colours) {
  const g = await new Promise((ok, fail) => gltf.load(url, ok, undefined, fail));
  const root = g.scene;
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.userData.name || o.name] = o; });   // GLTFLoader drops the dots from names; userData keeps them
  paint(root, colours || {});
  poseArms(root, bones);         // 1. the arms where Blender posed them, so the armlets and bracers fit
  hangRigidParts(root, bones);   // 2. hang the rigid pieces on the bones
  relaxForearms(root, bones);    // 3. then let the forearms hang naturally; the bracers go with them
  const box = new THREE.Box3().setFromObject(root);
  const rig = { root, bones, height: box.max.y - box.min.y, footY: box.min.y, rest: {} };
  for (const n of ['DEF-thigh.L', 'DEF-thigh.R', 'DEF-shin.L', 'DEF-shin.R', 'DEF-upper_arm.L', 'DEF-upper_arm.R', 'DEF-forearm.L', 'DEF-forearm.R', 'DEF-spine.003', 'DEF-foot.L', 'DEF-foot.R']) {
    if (bones[n]) rig.rest[n] = bones[n].quaternion.clone();
  }
  return rig;
}

// Walk cycle: phase in radians, amount 0 (standing) .. 1 (walking) .. 1.6 (running).
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const tmp = new THREE.Quaternion();
function turn(rig, name, axis, angle) {
  const b = rig.bones[name]; if (!b || !rig.rest[name]) return;
  b.quaternion.copy(rig.rest[name]).multiply(tmp.setFromAxisAngle(axis, angle));
}
export function pose(rig, phase, amount, breath = 0) {
  const s = Math.sin(phase), k = Math.min(1.6, amount);
  const legSwing = 0.38 * k, kneeBend = 0.55 * k, armSwing = 0.32 * k;
  turn(rig, 'DEF-thigh.L', X, legSwing * s);
  turn(rig, 'DEF-thigh.R', X, -legSwing * s);
  turn(rig, 'DEF-shin.L', X, -kneeBend * Math.max(0, -Math.cos(phase)) - 0.05 * k);
  turn(rig, 'DEF-shin.R', X, -kneeBend * Math.max(0, Math.cos(phase)) - 0.05 * k);
  turn(rig, 'DEF-upper_arm.L', X, -armSwing * s);
  turn(rig, 'DEF-upper_arm.R', X, armSwing * s);
  turn(rig, 'DEF-forearm.L', X, 0.15 * k + 0.05);
  turn(rig, 'DEF-forearm.R', X, 0.15 * k + 0.05);
  turn(rig, 'DEF-spine.003', Z, 0.03 * k * s + 0.01 * Math.sin(breath));
}

// Name tag in the page (DOM), kept over the head each frame.
export class Labels {
  constructor(el) { this.el = el; this.items = []; this.visible = true; }
  add(text, getPos, cls = '') {
    const d = document.createElement('div'); d.className = 'label ' + cls; d.textContent = text; this.el.appendChild(d);
    this.items.push({ d, getPos, cls }); return d;
  }
  update(camera, w, h) {
    const v = new THREE.Vector3();
    for (const it of this.items) {
      it.getPos(v);
      const dist = v.distanceTo(camera.position);
      v.project(camera);
      const far = it.cls.includes('poi') ? (this.poiFar || 600) : 60;
      const show = this.visible && (this.poi !== false || !it.cls.includes('poi')) && v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && dist < far;
      it.d.style.display = show ? 'block' : 'none';
      if (show) it.d.style.left = `${(v.x * 0.5 + 0.5) * w}px`, it.d.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
    }
  }
}
