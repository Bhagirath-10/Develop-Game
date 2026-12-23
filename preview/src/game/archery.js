// Bows and arrows for the preview: arrows fly with gravity (and a little wind), hit straw targets, the wooden
// bird, people, or stick in the ground and walls.  Small fixed sub-steps, so a slow computer (1 frame a second
// with software WebGL) gets the same flight as a fast one.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { photoTexture } from '../materials.js';

export const G = 9.81;
const STEP = 1 / 120;

// Launch pitch (radians) to hit a point dx metres away (flat) and dy metres higher at speed v; the low arc.
export function launchPitch(dx, dy, v) {
  const v2 = v * v, d = v2 * v2 - G * (G * dx * dx + 2 * dy * v2);
  if (d < 0) return Math.PI / 4;
  return Math.atan((v2 - Math.sqrt(d)) / (G * dx));
}
// Unit direction to launch from `from` to hit `to` at speed v.
export function aimDirection(from, to, v) {
  const flat = new THREE.Vector3(to.x - from.x, 0, to.z - from.z); const dx = flat.length(); flat.normalize();
  const a = launchPitch(dx, to.y - from.y, v);
  return flat.multiplyScalar(Math.cos(a)).setY(Math.sin(a)).normalize();
}

// A shaft with a head and three feathers along +z.
export function arrowMesh(len = 0.78) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, len, 5).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb99766, roughness: 0.8 }));
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 5).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5b5148, roughness: 0.5, metalness: 0.4 }));
  head.position.z = len / 2 + 0.03;
  const fm = new THREE.MeshStandardMaterial({ color: 0xe9e2cf, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const holder = new THREE.Group(); holder.rotation.z = (i / 3) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.035).rotateY(Math.PI / 2), fm); f.position.set(0, 0.02, -len / 2 + 0.07);
    holder.add(f); g.add(holder);
  }
  g.add(shaft, head);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// Round straw butt on a wooden stand, its face toward +z, centre 1.25 m up.
export function strawTarget() {
  const g = new THREE.Group(), parts = [];
  // (one mesh with its colours in the points: legs, straw and rings were eight draws a butt, 24 on the main street for the
  // three butts of the School of Arms, 420 m away)
  const add = (geo, colour, m = new THREE.Matrix4()) => {
    const c = new THREE.Color(colour), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(geo.applyMatrix4(m));
  };
  const at = (x, y, z, rx = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z);
  for (const [x, rz] of [[-0.45, -0.18], [0.45, 0.18]]) add(new THREE.CylinderGeometry(0.04, 0.05, 1.9, 6), 0x6e4a2a, at(x, 0.9, -0.15, 0, rz));
  add(new THREE.CylinderGeometry(0.04, 0.05, 1.7, 6), 0x6e4a2a, at(0, 0.8, -0.55, -0.35));
  add(new THREE.CylinderGeometry(0.62, 0.62, 0.32, 24).rotateX(Math.PI / 2), 0xcaa95a, at(0, 1.25, 0));
  // painted rings (ochre, lime, red earth, black centre), dulled by sun and dust; the straw shows through the paint
  [[0.5, 0x8c5c34], [0.34, 0xc9bd9c], [0.2, 0x6a2616], [0.08, 0x1d1712]].forEach(([r, c], i) => add(new THREE.CircleGeometry(r, 24), c, at(0, 1.25, 0.162 + i * 0.001)));
  const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: photoTexture('straw') }));
  m.name = 'straw_butt'; m.castShadow = true; m.receiveShadow = true; g.add(m);
  g.userData.centre = new THREE.Vector3(0, 1.25, 0); g.userData.radius = 0.62;
  return g;
}

// The wooden bird of Drona's test: body, head (comes off), beak, tail.  Faces +z.
export function woodenBird() {
  // A carved and painted wooden bird (the epic's target in Drona's test): a slim body with a raised breast, folded wings
  // laid along its sides, a fanned tail, the head on a neck with a beak and eyes, standing on a short branch (int5
  // m09_shoot: it was two green balls on the trunk).  Painted: green body, red and gold bands, ochre wings with dark
  // feather lines (vertex colours in one material for the wood, a few draws in all).
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5c32, roughness: 0.8 });
  const paint = new THREE.MeshStandardMaterial({ color: 0x2f7a44, roughness: 0.6 });
  const red = new THREE.MeshStandardMaterial({ color: 0xa8281c, roughness: 0.6 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.5, metalness: 0.2 });
  const ochre = new THREE.MeshStandardMaterial({ color: 0xb8863c, roughness: 0.7, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c140c, roughness: 0.8 });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  // the body, a little tilted up at the breast
  add(new THREE.SphereGeometry(0.15, 14, 10).scale(0.78, 0.82, 1.45), paint, 0, 0.2, 0, -0.18);
  add(new THREE.TorusGeometry(0.118, 0.012, 5, 16), red, 0, 0.215, 0.06, 0, 0, 0);
  add(new THREE.TorusGeometry(0.11, 0.009, 5, 16), gold, 0, 0.2, -0.05, 0, 0, 0);
  // the folded wings: flat leaf shapes along the sides, ochre with dark feather lines
  const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.quadraticCurveTo(0.07, 0.07, 0.0, 0.3); wingShape.quadraticCurveTo(-0.04, 0.12, 0, 0);
  const wingGeo = new THREE.ShapeGeometry(wingShape, 6);
  for (const sx of [-1, 1]) {
    const w = add(wingGeo, ochre, sx * 0.118, 0.24, 0.1, Math.PI / 2 + 0.12, 0, sx * 0.25); w.material = ochre; w.scale.set(sx, 1, 1);
    for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.004, 0.004, 0.09), dark, sx * 0.123, 0.23 + k * 0.012, -0.02 - k * 0.05, 0, 0, 0);
  }
  // the tail: a fan of three flat feathers
  for (const a of [-0.35, 0, 0.35]) add(new THREE.BoxGeometry(0.05, 0.008, 0.2), a ? ochre : red, Math.sin(a) * 0.06, 0.24, -0.29, 0.25, a, 0);
  // the head on its neck
  add(new THREE.CylinderGeometry(0.045, 0.06, 0.09, 8), paint, 0, 0.31, 0.13, 0.5);
  const head = new THREE.Group(); head.position.set(0, 0.37, 0.18);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), paint));
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.11, 6).rotateX(Math.PI / 2), gold); beak.position.set(0, -0.012, 0.1); head.add(beak);
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 5), red); crest.position.set(0, 0.075, -0.01); crest.rotation.x = -0.4; head.add(crest);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), dark);
  for (const x of [-0.058, 0.058]) { const e = eye.clone(); e.position.set(x, 0.015, 0.035); head.add(e); }
  g.add(head);
  // legs and the short branch it stands on
  for (const x of [-0.035, 0.035]) add(new THREE.CylinderGeometry(0.009, 0.009, 0.09, 5), wood, x, 0.07, 0.02);
  add(new THREE.CylinderGeometry(0.022, 0.026, 0.42, 6), wood, 0, 0.02, 0.0, 0, 0, Math.PI / 2);
  const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 5), wood); peg.position.y = -0.04; g.add(peg);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.head = head;
  return g;
}

// Arrows in flight.  targets(): [{ id, centre: Vector3 (scene), radius, kind, onHit(arrow, point) }];
// solids(p): meshes to stick in.  onSound(kind, scenePoint, arrow): where an arrow stops, for its sound (kind: the
// target's kind, 'ground' or 'wood' for a wall or post).
export class ArrowFlight {
  constructor(scene, { targets, solids, origin = null, wind = new THREE.Vector3(), onSound = null }) {
    this.scene = scene; this.targets = targets; this.solids = solids; this.wind = wind; this.onSound = onSound;
    this.origin = origin;          // where the arrows' frame sits in the scene (the walls are raycast in the scene)
    this.flying = []; this.stuck = []; this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
  }
  fire(from, vel, owner, meta = {}) {
    const mesh = arrowMesh(); mesh.position.copy(from); this.scene.add(mesh);
    const a = { mesh, pos: from.clone(), vel: vel.clone(), owner, meta, age: 0 };
    a.mesh.lookAt(from.clone().add(vel));
    this.flying.push(a); return a;
  }
  shift(d) { for (const a of [...this.flying, ...this.stuck]) { a.pos.add(d); a.mesh.position.add(d); } }
  update(dt) {
    const p0 = new THREE.Vector3(), seg = new THREE.Vector3(), tmp = new THREE.Vector3(), close = new THREE.Vector3();
    for (const a of [...this.flying]) {
      let t = dt, done = false;
      while (t > 1e-6 && !done) {
        const h = Math.min(STEP, t); t -= h; a.age += h;
        p0.copy(a.pos);
        a.vel.y -= G * h; a.vel.addScaledVector(this.wind, h);
        a.pos.addScaledVector(a.vel, h);
        seg.subVectors(a.pos, p0); const len = seg.length(); if (len < 1e-6) continue; seg.divideScalar(len);
        // targets first (closest approach of the step to each sphere)
        let best = null, bestT = 1e9;
        for (const tg of this.targets()) {
          if (tg.owner && tg.owner === a.owner) continue;
          tmp.subVectors(tg.centre, p0); const s = THREE.MathUtils.clamp(tmp.dot(seg), 0, len);
          close.copy(p0).addScaledVector(seg, s);
          if (close.distanceTo(tg.centre) <= tg.radius && s < bestT) { bestT = s; best = tg; }
        }
        // then walls and ground
        this.ray.set(this.origin ? tmp.copy(p0).add(this.origin()) : p0, seg); this.ray.far = len;
        const hit = this.ray.intersectObjects(this.solids(p0), false)[0];
        if (hit && hit.distance < bestT) { a.pos.copy(p0).addScaledVector(seg, hit.distance + 0.12); this.stick(a, null, hit.object); done = true; break; }
        if (best) {
          a.pos.copy(p0).addScaledVector(seg, bestT + 0.05);
          const keep = best.onHit ? best.onHit(a, a.pos.clone()) : true;
          if (keep === 'pass') { this.sound(best.kind, a); continue; }
          this.stick(a, best); done = true; break;
        }
        if (a.age > 6 || a.pos.y < -50) { this.remove(a); done = true; break; }
      }
      if (!done) { a.mesh.position.copy(a.pos); a.mesh.lookAt(tmp.copy(a.pos).add(a.vel)); }
    }
    for (const s of [...this.stuck]) { s.left -= dt; if (s.left <= 0) { this.scene.remove(s.mesh); this.stuck.splice(this.stuck.indexOf(s), 1); } }
  }
  sound(kind, a) { if (this.onSound) this.onSound(kind, this.origin ? a.pos.clone().add(this.origin()) : a.pos.clone(), a); }
  stick(a, target, solid = null) {
    this.flying.splice(this.flying.indexOf(a), 1);
    this.sound(target ? target.kind : solid && solid.userData.isGround ? 'ground' : 'wood', a);
    a.mesh.position.copy(a.pos); a.mesh.lookAt(a.pos.clone().add(a.vel));
    a.target = target; a.left = a.owner === 'player' ? 60 : 12;
    if (target && target.attach) target.attach.attach(a.mesh);
    this.stuck.push(a);
    a.meta.onLand && a.meta.onLand(a, target);
    if (this.stuck.length > 40) { const old = this.stuck.shift(); old.mesh.parent && old.mesh.parent.remove(old.mesh); }
  }
  remove(a) { this.flying.splice(this.flying.indexOf(a), 1); this.scene.remove(a.mesh); a.meta.onLand && a.meta.onLand(a, null); }
  clear() { for (const a of [...this.flying, ...this.stuck]) a.mesh.parent && a.mesh.parent.remove(a.mesh); this.flying = []; this.stuck = []; }
}
