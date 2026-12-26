// A plough behind the one who pulls it (params.plough on an escort: the mare, the wrestler, the potter of The First Furrow): it follows
// him over the field and leaves the turned earth of the furrow behind it; both stay there till the mission is over.  Without it he "pulled the
// plough" with nothing behind him.  Three draws: the plough, its ropes, the furrow.
import * as THREE from 'three';
import { plainProp, plainMat } from './prop_plain.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), MOST = 300, STEP = 0.45, WIDE = [-0.52, -0.2, 0, 0.2, 0.52], HIGH = [0, 0.13, -0.02, 0.13, 0], EARTH = [0x6a4d31, 0x573f28, 0x3f2d1c, 0x573f28, 0x6a4d31].map((c) => new THREE.Color(c));
export class Plough {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.on = null; const B = this.g.bus;
    B.on('ObjectiveStarted', (e) => { const d = e.def; if (d && d.params && d.params.plough && d.type === 'escort') { this.clear(); this.on = { id: d.id, who: d.target, last: null, n: 0, pulls: true }; } });
    for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) B.on(k, (e) => { if (this.on && e.objectiveId === this.on.id) { this.on.pulls = false; if (this.on.ropes) this.on.ropes.visible = false; } });
    for (const k of ['MissionEnded', 'MissionRetry']) B.on(k, () => this.clear());
  }
  clear() { const O = this.on; this.on = null; if (!O) return; for (const m of [O.look, O.ropes, O.furrow]) if (m) { this.g.root.remove(m); m.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); } }
  // the furrow: a strip five corners wide, two ridges with the cut between them
  strip() {
    const G = new THREE.BufferGeometry(), idx = []; for (let i = 0; i < MOST - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k; idx.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
    for (const n of ['position', 'normal', 'color']) G.setAttribute(n, new THREE.BufferAttribute(new Float32Array(MOST * 15), 3)); G.setIndex(idx); G.setDrawRange(0, 0); const m = new THREE.Mesh(G, plainMat); m.name = 'furrow'; m.frustumCulled = false; m.receiveShadow = true; return m;
  }
  turn(O, p, yaw) {          // one more step of turned earth
    if (O.n >= MOST) return; const A = O.furrow.geometry.attributes, s = V(Math.cos(yaw), 0, -Math.sin(yaw));
    WIDE.forEach((w, k) => { const q = this.g.onGround(p.clone().addScaledVector(s, w + 0.05 * Math.sin(O.n * 2.3 + k))), i = O.n * 5 + k, c = EARTH[k], b = 0.9 + 0.2 * Math.abs(Math.sin(O.n * 1.7 + k)); A.position.setXYZ(i, q.x, q.y + 0.03 + HIGH[k] * b, q.z); A.normal.setXYZ(i, s.x * (k - 2) * 0.2, 1, s.z * (k - 2) * 0.2); A.color.setXYZ(i, c.r * b, c.g * b, c.b * b); });
    O.n++; for (const n of ['position', 'normal', 'color']) A[n].needsUpdate = true; O.furrow.geometry.setDrawRange(0, Math.max(0, O.n - 1) * 24);
  }
  update(dt) {
    const O = this.on; if (!O || !O.pulls) return; const g = this.g, x = this.sys.entities(O.who).find((e) => !e.gone && e.pos); if (!x) return; const horse = /horse|bull/.test(x.model || ''), back = horse ? 3.6 : 2.6, yaw = x.yaw || 0;
    if (!O.look) {
      O.look = plainProp('plough_wood', g.c.heroControls); O.at = g.onGround(x.pos.clone().add(V(-Math.sin(yaw) * back, 0, -Math.cos(yaw) * back))); O.yaw = yaw; O.furrow = this.strip();
      const R = new THREE.BufferGeometry(); R.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); O.ropes = new THREE.LineSegments(R, new THREE.LineBasicMaterial({ color: 0xb79a63 })); O.ropes.frustumCulled = false; g.root.add(O.look, O.furrow, O.ropes);
    }
    // it is dragged: it comes after him when he is further off than the rope is long, and turns to where he is
    const to = V(x.pos.x - O.at.x, 0, x.pos.z - O.at.z), far = to.length(); if (far > 14) { O.at = g.onGround(x.pos.clone().add(V(-Math.sin(yaw) * back, 0, -Math.cos(yaw) * back))); O.last = null; } else if (far > back) O.at = g.onGround(O.at.clone().addScaledVector(to.normalize(), Math.min(far - back, 3 * dt + 0.02)));
    const want = Math.atan2(x.pos.x - O.at.x, x.pos.z - O.at.z); O.yaw += Math.atan2(Math.sin(want - O.yaw), Math.cos(want - O.yaw)) * Math.min(1, dt * 4);
    O.look.position.copy(O.at); O.look.rotation.y = O.yaw; const f = V(Math.sin(O.yaw), 0, Math.cos(O.yaw)), side = V(f.z, 0, -f.x);
    if (!O.last) { O.last = O.at.clone(); this.turn(O, O.at.clone().addScaledVector(f, -0.45), O.yaw); } else if (Math.hypot(O.at.x - O.last.x, O.at.z - O.last.z) > STEP) { O.last = O.at.clone(); this.turn(O, O.at.clone().addScaledVector(f, -0.45), O.yaw); }
    const tip = O.at.clone().addScaledVector(f, 1.85).add(V(0, 0.62, 0)), P = O.ropes.geometry.attributes.position; [-1, 1].forEach((k, i) => { const h = x.pos.clone().addScaledVector(side, k * (horse ? 0.3 : 0.2)).add(V(0, horse ? 1.15 : 1.25, 0)); P.setXYZ(i * 2, tip.x, tip.y, tip.z); P.setXYZ(i * 2 + 1, h.x, h.y, h.z); }); P.needsUpdate = true;
  }
}
