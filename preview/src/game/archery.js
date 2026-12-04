// Bows and arrows for the preview: arrows fly with gravity (and a little wind), hit straw targets, the wooden
// bird, people, or stick in the ground and walls.  Small fixed sub-steps, so a slow computer (1 frame a second
// with software WebGL) gets the same flight as a fast one.
import * as THREE from 'three';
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
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6e4a2a, roughness: 0.9 });
  for (const [x, rz] of [[-0.45, -0.18], [0.45, 0.18]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.9, 6), wood); leg.position.set(x, 0.9, -0.15); leg.rotation.z = rz; g.add(leg);
  }
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.7, 6), wood); back.position.set(0, 0.8, -0.55); back.rotation.x = -0.35; g.add(back);
  const straw = new THREE.MeshStandardMaterial({ color: 0xcaa95a, roughness: 1, map: photoTexture('straw') });
  const butt = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.32, 24).rotateX(Math.PI / 2), straw); butt.position.y = 1.25; g.add(butt);
  // painted rings (ochre, lime, red earth, black centre), dulled by sun and dust; the straw shows through the paint
  [[0.5, 0x8c5c34], [0.34, 0xc9bd9c], [0.2, 0x6a2616], [0.08, 0x1d1712]].forEach(([r, c], i) => {
    const ring = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshStandardMaterial({ color: c, roughness: 1, map: photoTexture('straw') }));
    ring.position.set(0, 1.25, 0.162 + i * 0.001); g.add(ring);
  });
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.centre = new THREE.Vector3(0, 1.25, 0); g.userData.radius = 0.62;
  return g;
}

// The wooden bird of Drona's test: body, head (comes off), beak, tail.  Faces +z.
export function woodenBird() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.75 });
  const paint = new THREE.MeshStandardMaterial({ color: 0x3f7a4a, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10).scale(0.8, 0.8, 1.35), paint); body.position.y = 0.16; g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6).rotateX(-Math.PI / 2), wood); tail.position.set(0, 0.2, -0.3); g.add(tail);
  const head = new THREE.Group(); head.position.set(0, 0.33, 0.17);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), paint); head.add(skull);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 6).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.6 })); beak.position.z = 0.11; head.add(beak);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 4), new THREE.MeshStandardMaterial({ color: 0x111111 }));
  for (const x of [-0.07, 0.07]) { const e = eye.clone(); e.position.set(x, 0.02, 0.04); head.add(e); }
  g.add(head);
  const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 5), wood); peg.position.y = 0.0; g.add(peg);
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
