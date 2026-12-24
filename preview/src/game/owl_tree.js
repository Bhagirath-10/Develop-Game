// The night under the banyan (ch17_the_owl_and_the_crows).  The critical edition: in a thick wood a huge banyan of a thousand
// branches; two of the three sleep on the bare ground, Drona's son lies awake; crows roost in the tree by the thousand; an owl,
// tawny and big, comes without a sound and kills them in their sleep, one by one.  How the tree stands and where they lie is ours.
//   SETS_OWL        the tree, a place of scene_places.js: it stands for the whole game, so he sees it from the road
//   owlRoost()      the prop owl_and_crows_roost: 26 crows asleep on two low limbs (one stirs now and then) and, when a line of the
//                   scene shows it (big_scenes.js viewShot calls userData.seen), the owl: a glide out of the dark, from crow to crow,
//                   and up into the crown.  The crows fall; nothing bloody.  3 draws, about 5,000 triangles
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { banyan, bush } from '../render/kit.js';
import { part, plainMat } from './prop_plain.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TRUNK = [0, -9], PI = Math.PI;
// the two bare limbs the crows sleep on, from the trunk outwards (metres from the middle of the place)
const LIMBS = [[V(-0.8, 4.5, -8.6), V(-3, 4.9, -6.2), V(-6.2, 5.35, -5)], [V(0.8, 4.4, -8.6), V(2.6, 4.75, -6), V(5.8, 5.1, -4.4)]].map((p) => new THREE.CatmullRomCurve3(p));
export const ROOST = [3.4, 4.85, -5.7];          // where the lens looks: the right limb, on which the owl comes down

export const SETS_OWL = {
  raiders_banyan: {
    see: 420, keep: 520,
    make(T) {
      const [x, z] = TRUNK, y = T.y(x, z); for (const s of banyan(T.bins, { x, y, z, r: 13, seed: 41 })) T.solids.push([s.p.x, s.p.z, s.r]);
      for (const c of LIMBS) for (let i = 0; i < 3; i++) { const a = c.getPoint(i / 3), b = c.getPoint((i + 1) / 3); T.stick('bark', [a.x, a.y, a.z], [b.x, b.y, b.z], 0.27 - 0.06 * i, 0.21 - 0.06 * i, 7); }
      // the scrub round it, open to the south, from where one comes
      for (const [a, r, s] of [[0.9, 15, 1.3], [1.5, 17, 1.1], [2.1, 15.5, 1.5], [2.7, 18, 1.2], [3.3, 16, 1.4], [3.9, 17.5, 1.1], [4.5, 15.5, 1.3], [5.2, 17, 1.4]]) { const bx = Math.sin(a) * r, bz = -9 + Math.cos(a) * r; bush(T.bins, { x: bx, y: T.y(bx, bz), z: bz, s, seed: 50 + Math.round(a * 10) }); }
    }, open: () => true,
  },
};

// one crow asleep: its head drawn in, grey neck, the tail over the branch; its feet at 0
function crowShape() {
  const P = [], black = 0x474b5c, neck = 0xa6a8b6;
  part(P, new THREE.IcosahedronGeometry(0.1, 1).scale(0.85, 0.95, 1.45), black, 0, 0.13, 0, -0.5); part(P, new THREE.IcosahedronGeometry(0.066, 1), neck, 0, 0.225, 0.075); part(P, new THREE.IcosahedronGeometry(0.06, 1).scale(1, 0.9, 1.1), black, 0, 0.255, 0.105);
  part(P, new THREE.ConeGeometry(0.02, 0.08, 4), 0x3a3a40, 0, 0.235, 0.185, PI / 2 + 0.35); part(P, new THREE.BoxGeometry(0.09, 0.015, 0.2), black, 0, 0.04, -0.17, -0.75);
  const g = mergeGeometries(P, false); for (const q of P) q.dispose(); return g;
}
// the owl: a big round head with a pale face and yellow eyes, a broad body; each wing by itself, from the shoulder outwards
function owlShape() {
  const P = [], tawny = 0xc99a62, pale = 0xe8d6ae, dark = 0x7d5733;
  part(P, new THREE.IcosahedronGeometry(0.17, 2).scale(0.95, 1, 1.5), tawny, 0, 0, -0.02); part(P, new THREE.IcosahedronGeometry(0.16, 2).scale(1.1, 0.95, 0.9), tawny, 0, 0.1, 0.27); part(P, new THREE.IcosahedronGeometry(0.13, 1).scale(0.9, 0.8, 1.2), pale, 0, -0.06, 0.02);
  for (const s of [-1, 1]) { part(P, new THREE.CylinderGeometry(0.078, 0.078, 0.02, 12), pale, s * 0.07, 0.12, 0.4, PI / 2); part(P, new THREE.IcosahedronGeometry(0.034, 1), 0xffc21a, s * 0.068, 0.125, 0.412); part(P, new THREE.IcosahedronGeometry(0.017, 0), 0x0a0806, s * 0.066, 0.125, 0.442); part(P, new THREE.ConeGeometry(0.03, 0.12, 4), dark, s * 0.11, 0.25, 0.27, 0, 0, -s * 0.4); part(P, new THREE.CylinderGeometry(0.02, 0.028, 0.16, 5), pale, s * 0.06, -0.19, 0.06, 0.5); }
  part(P, new THREE.ConeGeometry(0.022, 0.07, 4), 0x2a2018, 0, 0.075, 0.43, PI - 0.4); part(P, new THREE.BoxGeometry(0.24, 0.02, 0.3), dark, 0, 0, -0.36, 0.1);
  const g = mergeGeometries(P, false); for (const q of P) q.dispose(); return g;
}
function wingShape(s) {
  const P = [], tawny = 0xbd8f58, dark = 0x94693f;
  for (let i = 0; i < 6; i++) { const w = 0.15, l = 0.5 - 0.035 * i + (i === 5 ? -0.06 : 0); part(P, new THREE.BoxGeometry(w, 0.018, l), i % 2 ? tawny : dark, s * (0.12 + i * 0.135), 0.01 * i, -0.09 + 0.02 * i - l * 0.12, 0, s * -0.11 * i); }
  part(P, new THREE.BoxGeometry(0.82, 0.05, 0.11), tawny, s * 0.5, 0.02, 0.13, 0, s * 0.06); const g = mergeGeometries(P, false); for (const q of P) q.dispose(); return g;
}

const FROM = V(11, 5.2, 0.5), AWAY = V(-9, 9.5, -12), COME = 1, GLIDE = 2.4, HOP = 0.62, KILLS = 9, G = 9.8;
const ease = (k) => k * k * (3 - 2 * k), clamp = (k) => Math.max(0, Math.min(1, k));
// where the owl is t seconds after the line began: { pos, dir, flap (0 a glide), taken: how many crows it has reached } or null when it is not there; pure, for the test
export function owlAt(t, spots) {
  if (t < COME) return null; const at = (i) => spots[i].clone().add(V(0, 0.38, 0.12)); t -= COME;
  if (t < GLIDE) { const k = t / GLIDE, a = FROM, b = at(0), m = a.clone().lerp(b, 0.55).add(V(0, -1.3, 0)), p = (q) => a.clone().multiplyScalar((1 - q) ** 2).addScaledVector(m, 2 * q * (1 - q)).addScaledVector(b, q * q), e = 1 - (1 - k) ** 1.5; const pos = p(e); return { pos, dir: p(Math.min(1, e + 0.02)).sub(p(Math.max(0, e - 0.02))).normalize(), flap: k > 0.86 ? 1 : 0, taken: 0 }; }
  t -= GLIDE; const i = Math.floor(t / HOP);
  if (i < KILLS - 1) { const k = ease(clamp((t - i * HOP) / HOP * 1.5 - 0.5)), a = at(i), b = at(i + 1); return { pos: a.clone().lerp(b, k).add(V(0, Math.sin(k * PI) * 0.35, Math.sin(k * PI) * 0.25)), dir: b.clone().sub(a).setY(0).normalize(), flap: k > 0 && k < 1 ? 1.4 : 0.25, taken: i + 1 }; }
  t -= (KILLS - 1) * HOP; const k = clamp((t - 0.5) / 1.8), a = at(KILLS - 1); if (k >= 1) return null;
  return { pos: a.clone().lerp(AWAY, k * k), dir: AWAY.clone().sub(a).normalize(), flap: 1.2, taken: KILLS };
}
export const TAKES_S = COME + GLIDE + (KILLS - 1) * HOP;
export function owlRoost() {
  const g = new THREE.Group(), N = 13, spots = [], yaw = [], R = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
  LIMBS.forEach((c, l) => { for (let i = 0; i < N; i++) { const p = c.getPoint(0.17 + 0.8 * (i + 0.35 * R(i + l * 20)) / N); p.y += 0.25 - 0.13 * (i / N); spots.push(p); yaw.push((R(i * 3 + l) - 0.5) * 1.1); } });
  const crows = new THREE.InstancedMesh(crowShape(), plainMat, spots.length); crows.name = 'roost'; crows.frustumCulled = false; crows.castShadow = false; crows.raycast = () => {};
  const owl = new THREE.Group(), body = new THREE.Mesh(owlShape(), plainMat), wings = [-1, 1].map((s) => new THREE.Mesh(wingShape(s), plainMat)); owl.add(body, ...wings); owl.scale.setScalar(1.5); owl.visible = false; for (const m of [body, ...wings]) { m.raycast = () => {}; m.frustumCulled = false; }
  // whom it takes: from the outer end of the right limb inwards, then the left one
  const takes = [25, 23, 21, 19, 17, 14, 2, 5, 8], fell = new Array(spots.length).fill(null), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1.3, 1.3, 1.3), p = V(), path = takes.map((i) => spots[i]);
  let began = null; const ground = () => (g.userData.floor ?? 0);
  const draw = (now) => {
    const t = began === null ? -1 : (now - began) / 1000, o = t < 0 ? null : owlAt(t, path); owl.visible = !!o;
    if (o) { owl.position.copy(o.pos); owl.rotation.set(-Math.asin(clamp(Math.abs(o.dir.y)) * Math.sign(o.dir.y)) * 0.6, Math.atan2(o.dir.x, o.dir.z), 0, 'YXZ'); const f = o.flap ? Math.sin(t * 17) * 0.6 * o.flap : 0.12 + 0.05 * Math.sin(t * 3); wings[0].rotation.z = -f; wings[1].rotation.z = f; }
    const n = t < COME + GLIDE ? 0 : o ? o.taken : KILLS; for (let i = 0; i < n; i++) if (fell[takes[i]] === null) fell[takes[i]] = COME + GLIDE + i * HOP;
    for (let i = 0; i < spots.length; i++) {
      p.copy(spots[i]); e.set(0, yaw[i], 0);
      if (fell[i] !== null && t >= 0) { const s = Math.min(t - fell[i], Math.sqrt(2 * Math.max(0.1, p.y - ground()) / G)); p.y = Math.max(ground() + 0.06, p.y - G * s * s / 2); p.x += 0.35 * s * (R(i) - 0.5); p.z += 0.5 * s; e.set(s * 4.2, yaw[i] + s * 1.5, s * 2.6); }
      else { const k = (now / 1000 + i * 2.7) % 23, stir = k < 1.6 ? Math.sin(k / 1.6 * PI) : 0; e.y += stir * 0.9; p.y += 0.035 * Math.abs(Math.sin(k * 5)) * stir; e.x = 0.03 * Math.sin(now / 900 + i); }          // (one after the other stirs in its sleep)
      crows.setMatrixAt(i, M.compose(p, q.setFromEuler(e), one));
    }
    crows.instanceMatrix.needsUpdate = true;
  };
  draw(0); crows.onBeforeRender = () => draw(performance.now()); g.add(crows, owl);
  g.name = 'big:owl_and_crows_roost'; g.userData.big = true; g.userData.mid = ROOST; g.userData.seen = (now) => { if (began === null || now - began > 30000) { fell.fill(null); began = now; } }; g.userData.draw = draw; g.userData.crows = crows; g.userData.owl = owl; g.userData.fell = fell;
  return g;
}
