// Characters from pipeline/out/chars: loading, colours, and their animations.
//
// A character .glb made by char_build.py with the animation set of pipeline/anim.py has a clean skeleton of the Rigify
// "DEF-" bones, every mesh skinned to it, and named clips (idle, walk, run, sprint, carry, crouch_walk, bow_draw,
// bow_hold, bow_release, talk, sit_cross).  The clips are in place; the scene extras ('rathayuga_clips') give each one's
// speed in m/s.  They are played with a three.js AnimationMixer: idle when standing, walk / run / sprint blended by the
// speed the character really moves at, all three kept on one shared step phase so the feet do not slide while blending.
//
// Older .glb files have no clips: then, as before, the rigid clothes and props are hung on the bones they sit on and a
// few bones are swung in code (the fallback walk cycle below).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const gltf = new GLTFLoader();

// bones a rigid piece may hang on, from top to bottom
const HANG_BONES = ['DEF-spine.006', 'DEF-spine.004', 'DEF-spine.003', 'DEF-spine.001', 'DEF-spine',
  'DEF-upper_arm.L', 'DEF-upper_arm.R', 'DEF-forearm.L', 'DEF-forearm.R', 'DEF-hand.L', 'DEF-hand.R'];

// What a character material is, from its Blender name ("Dhoti_glb", "Gold.001", "Human.body_glb" ...)
const CLOTH = /^(dhoti|sash|uttariya|choli|turban|yajnopavita|blouse|kamarband|cloth|shawl|dupatta|lungi|angavastra|veil|sari|skirt|wool|cotton|silk|braid_tie)/i;
const METAL = /(gold|silver|brass|bronze|copper|steel|iron|metal)/i;
const HAIR = /^(hair|haircap|beard|brow|lash)/i;
const SKIN = /^human\.body/i;
const baseName = (m) => (m.name || '').replace(/_glb/g, '').replace(/\.\d+$/, '').replace(/_mat$/, '');

// Skin: light wraps a little round the terminator and the wrapped part turns red (light scattered under the skin),
// so faces and arms are soft instead of plastic.
const WRAP = /* glsl */ `
  float wrapNL = dot( geometryNormal, directLight.direction );
  vec3 wrapW = vec3( 0.42, 0.22, 0.16 );
  vec3 wrapI = clamp( ( vec3( wrapNL ) + wrapW ) / ( 1.0 + wrapW ), 0.0, 1.0 );
  reflectedLight.directDiffuse += wrapI * wrapI * directLight.color * BRDF_Lambert( material.diffuseColor ) * 1.05;`;
function skinShading(m) {
  const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
  m.onBeforeCompile = (sh, r) => {
    if (own) own.call(m, sh, r);
    const chunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', WRAP);
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', chunk);
  };
  m.customProgramCacheKey = () => 'skin-wrap';
}

// cloth: a soft sheen at grazing angles (cotton and silk), rough; physical material keeps name and colour for recolouring
function toCloth(m, sheen) {
  const c = new THREE.MeshPhysicalMaterial({
    name: m.name, color: m.color.clone(), map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, aoMap: m.aoMap,
    roughness: Math.max(0.78, m.roughness ?? 0.9), metalness: 0, side: THREE.DoubleSide,
    sheen, sheenRoughness: 0.55, sheenColor: m.color.clone().lerp(new THREE.Color(1, 1, 1), 0.35),
    transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest,
  });
  if (m.normalMap) c.normalScale.copy(m.normalScale);
  return c;
}

function paint(root, colours) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    const out = list.map((m) => {
      const key = (m.name || '').replace(/\.\d+$/, '');
      const name = baseName(m);
      const c = colours[key] || colours[name];
      if (c && m.color && m.color.r > 0.99 && m.color.g > 0.99 && m.color.b > 0.99) m.color.setRGB(c[0], c[1], c[2]);   // only paint the ones that came white
      m.envMapIntensity = 1.0;
      if (SKIN.test(name)) { m.roughness = 0.5; m.metalness = 0; skinShading(m); return m; }
      if (METAL.test(name)) {                               // jewellery and weapons: real metal, shining with the sky
        m.metalness = 1; m.roughness = /gold|brass|bronze|copper/i.test(name) ? 0.26 : 0.34; m.envMapIntensity = 1.4;
        if (/gold/i.test(name) && m.color.r > 0.6) m.color.setRGB(1.0, 0.74, 0.34);
        return m;
      }
      if (CLOTH.test(name)) return toCloth(m, 0.7);
      if (HAIR.test(name)) { m.roughness = Math.max(0.55, Math.min(0.75, m.roughness ?? 0.7)); return toCloth(m, 0.35); }
      if (/leather/i.test(name)) { m.roughness = 0.62; return m; }
      if (/wood/i.test(name)) { m.roughness = 0.7; return m; }
      return m;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
    o.castShadow = true; o.receiveShadow = true;
    o.frustumCulled = false;      // skinned meshes have stale bounds once the bones move
  });
}

// A soft dark patch under the feet: the contact shadow that keeps a person on the ground (also where the sun's
// shadow is off or far from them).
let blobTex = null;
function contactShadow(rig) {
  if (!blobTex) {
    const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d'); const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    r.addColorStop(0, 'rgba(0,0,0,0.85)'); r.addColorStop(0.35, 'rgba(0,0,0,0.55)'); r.addColorStop(0.7, 'rgba(0,0,0,0.15)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, S, S); blobTex = new THREE.CanvasTexture(cv);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: blobTex, transparent: true, depthWrite: false, opacity: 0.62, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  }));
  m.scale.set(0.75, 1, 0.62); m.position.y = rig.footY + 0.02; m.name = 'contact_shadow'; m.renderOrder = 1;
  rig.root.add(m); rig.contact = m;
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
  const clips = (g.animations || []).filter((c) => c.tracks.length);
  if (clips.length) {
    hangRigidParts(root, bones);   // any piece that is not skinned still follows its bone
    const box = new THREE.Box3().setFromObject(root);
    const rig = { root, bones, height: box.max.y - box.min.y, footY: box.min.y, rest: {} };
    rig.anim = makeAnimator(root, clips, root.userData.rathayuga_clips || {});
    contactShadow(rig);
    return rig;
  }
  poseArms(root, bones);         // 1. the arms where Blender posed them, so the armlets and bracers fit
  hangRigidParts(root, bones);   // 2. hang the rigid pieces on the bones
  relaxForearms(root, bones);    // 3. then let the forearms hang naturally; the bracers go with them
  const box = new THREE.Box3().setFromObject(root);
  const rig = { root, bones, height: box.max.y - box.min.y, footY: box.min.y, rest: {} };
  for (const n of ['DEF-thigh.L', 'DEF-thigh.R', 'DEF-shin.L', 'DEF-shin.R', 'DEF-upper_arm.L', 'DEF-upper_arm.R', 'DEF-forearm.L', 'DEF-forearm.R', 'DEF-spine.003', 'DEF-foot.L', 'DEF-foot.R']) {
    if (bones[n]) rig.rest[n] = bones[n].quaternion.clone();
  }
  contactShadow(rig);
  return rig;
}

// ---------------------------------------------------------------- clips (AnimationMixer)
// Speeds used when a .glb has clips but no speed table (m/s, as pipeline/anim.py makes them for men).
const DEFAULT_SPEED = { walk: 1.4, run: 4.5, sprint: 7.5, carry: 1.1, crouch_walk: 0.9 };
const LOCO = ['walk', 'run', 'sprint'];

function makeAnimator(root, clips, meta) {
  const mixer = new THREE.AnimationMixer(root);
  const by = {}; for (const c of clips) by[c.name] = c;
  const A = { mixer, by, meta, act: {}, w: {}, phase: Math.random(), lastT: null, lastPos: null, speed: 0, override: null, loco: [] };
  const add = (n) => {
    if (!by[n] || A.act[n]) return;
    const a = mixer.clipAction(by[n]);
    const loop = meta[n] ? meta[n].loop !== false : !/^bow_draw|^bow_release/.test(n);
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop;
    a.play(); a.setEffectiveWeight(0); A.act[n] = a; A.w[n] = 0;
  };
  add('idle');
  for (const n of LOCO) if (by[n]) {
    add(n);
    const d = by[n].duration, v = (meta[n] && meta[n].speed) || DEFAULT_SPEED[n];
    A.act[n].timeScale = 0;                         // their time is set from the shared phase
    A.loco.push({ n, v, d, stride: v * d });
  }
  A.loco.sort((a, b) => a.v - b.v);
  if (A.act.idle) { A.act.idle.time = Math.random() * by.idle.duration; A.w.idle = 1; A.act.idle.setEffectiveWeight(1); }
  else if (A.loco.length) A.w[A.loco[0].n] = 1;
  return A;
}

// target weights for a speed: idle below a slow walk, then walk -> run -> sprint by speed
function locoWeights(A, s) {
  const w = {}; for (const n in A.w) w[n] = 0;
  const L = A.loco;
  if (!L.length) { if ('idle' in w) w.idle = 1; return w; }
  const k = Math.min(1, Math.max(0, (s - 0.08) / (0.45 * L[0].v)));       // 0 standing .. 1 walking
  if ('idle' in w) w.idle = 1 - k;
  const moving = 'idle' in w ? k : 1;
  if (s <= L[0].v) { w[L[0].n] = moving; return w; }
  for (let i = 0; i < L.length - 1; i++) {
    if (s <= L[i + 1].v) { const f = (s - L[i].v) / (L[i + 1].v - L[i].v); w[L[i].n] = moving * (1 - f); w[L[i + 1].n] = moving * f; return w; }
  }
  w[L[L.length - 1].n] = moving; return w;
}

function updateAnimator(rig, hintSpeed) {
  const A = rig.anim;
  const now = performance.now() / 1000;
  const dt = A.lastT === null ? 0 : Math.min(0.25, Math.max(0, now - A.lastT)); A.lastT = now;
  const p = rig.root.getWorldPosition(new THREE.Vector3());
  let s = A.speed;
  if (A.lastPos && dt > 1e-4) {
    const d = Math.hypot(p.x - A.lastPos.x, p.z - A.lastPos.z) / dt;
    if (d < 25) s = d;                              // a jump (floating origin shift, teleport) is not a speed
  } else if (hintSpeed !== null) s = hintSpeed;
  A.lastPos = p;
  A.speed += (s - A.speed) * Math.min(1, dt * 10);
  if (A.override) {                                 // a one-off clip (bow, talk, sit ...) chosen by the page
    for (const n in A.w) A.w[n] += ((n === A.override ? 1 : 0) - A.w[n]) * Math.min(1, dt * 8);
  } else {
    const tw = locoWeights(A, A.speed);
    for (const n in A.w) A.w[n] += ((tw[n] || 0) - A.w[n]) * Math.min(1, dt * 6);
  }
  // one shared phase for the gait clips: it advances by the distance walked over the blended stride
  let wl = 0, stride = 0;
  for (const c of A.loco) { wl += A.w[c.n]; stride += A.w[c.n] * c.stride; }
  stride = wl > 1e-3 ? stride / wl : (A.loco[0] ? A.loco[0].stride : 1);
  const sp = Math.max(A.speed, A.loco.length && A.speed > 0.08 ? 0.5 * A.loco[0].v : 0);   // a slow shuffle still steps
  A.phase = (A.phase + (dt * sp) / stride) % 1;
  for (const c of A.loco) A.act[c.n].time = A.phase * c.d;
  let sum = 0; for (const n in A.w) sum += A.w[n];
  for (const n in A.w) A.act[n].setEffectiveWeight(sum > 1e-6 ? A.w[n] / sum : 0);
  A.mixer.update(dt);
}

// Play a clip by name on its own (e.g. 'bow_draw', 'talk', 'sit_cross'), or null to go back to idle / walking.
export function setClip(rig, name) {
  const A = rig && rig.anim; if (!A) return false;
  if (name && !A.by[name]) return false;
  if (name && !A.act[name]) {
    const a = A.mixer.clipAction(A.by[name]);
    const loop = A.meta[name] ? A.meta[name].loop !== false : true;
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop;
    a.play(); a.setEffectiveWeight(0); A.act[name] = a; A.w[name] = 0;
  }
  if (name) A.act[name].reset().play();
  A.override = name || null;
  return true;
}
export function clipNames(rig) { return rig && rig.anim ? Object.keys(rig.anim.by) : []; }
// Where the feet are in the stride, for footsteps (src/audio): 0..2, a whole number at each heel strike.  With clips the
// left heel strikes at phase 0 and the right at 0.5 (pipeline/anim.py); the fallback cycle below at sin(phase) = +-1.
export function stepPhase(rig, phase) {
  if (rig && rig.anim && rig.anim.loco.length) return rig.anim.phase * 2;
  const v = phase / Math.PI - 0.5; return v - Math.floor(v / 2) * 2;
}

// Fallback walk cycle: phase in radians, amount 0 (standing) .. 1 (walking) .. 1.6 (running).
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const tmp = new THREE.Quaternion();
function turn(rig, name, axis, angle) {
  const b = rig.bones[name]; if (!b || !rig.rest[name]) return;
  b.quaternion.copy(rig.rest[name]).multiply(tmp.setFromAxisAngle(axis, angle));
}
// pose(): called every frame for every character.  With clips it drives the mixer (the speed is measured from how far
// the character moved; `amount`, the page's speed / walking speed, is only a first guess); without clips it is the
// fallback walk cycle made in code.
export function pose(rig, phase, amount, breath = 0) {
  if (rig.anim) { updateAnimator(rig, amount > 0 ? amount * (rig.anim.loco[0] ? rig.anim.loco[0].v : 1.4) : 0); return; }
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
  // filter(item): false hides a label (the mission hides the walker's names and places and shows its own objective label)
  constructor(el) { this.el = el; this.items = []; this.visible = true; this.filter = null; }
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
      const show = this.visible && (!this.filter || this.filter(it)) && (this.poi !== false || !it.cls.includes('poi')) && v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && dist < far;
      it.d.style.display = show ? 'block' : 'none';
      if (show) it.d.style.left = `${(v.x * 0.5 + 0.5) * w}px`, it.d.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
    }
  }
}

// Turn the head (and a little the neck) by yaw radians about the up direction, after the clip has posed the body:
// people look around, at whoever talks, or at the player.  Only for bones a clip drives (else it would add up).
const _hq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
export function turnHead(rig, yaw, pitch = 0) {
  if (!rig || !rig.anim) return;
  if (!rig.headBones) {
    const driven = new Set(); for (const c of Object.values(rig.anim.by)) for (const t of c.tracks) driven.add(t.name.split('.')[0]);
    rig.headBones = [['DEF-spine.004', 0.25], ['DEF-spine.005', 0.3], ['DEF-spine.006', 0.45]]
      .map(([n, k]) => [rig.bones[n], k]).filter(([b]) => b && b.parent && driven.has(b.name));
  }
  for (const [b, k] of rig.headBones) {
    b.parent.getWorldQuaternion(_pq);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(rig.root.getWorldQuaternion(_hq));
    _wq.setFromAxisAngle(_up, yaw * k).multiply(_hq.setFromAxisAngle(right, pitch * k));
    // world-space turn expressed in the parent's space: q' = P^-1 * W * P * q
    b.quaternion.premultiply(_pq.clone().invert().multiply(_wq).multiply(_pq));
  }
}
