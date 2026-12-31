// The things of the Sabha in the world (docs/design/19-multiplayer.md): the bullock carts of the escort, the grain store
// of the village, the wooden bird of the archery on its bamboo, the race's course down the arena road (flags along the
// lane, the gate at the line, the tall banner staff at the turn) and the earth ring of the wrestlers.  Made of what the
// game already has: the village cart and pots (assets/props), the bullocks and the carter (assets/animals, chars), the
// kit of mud huts (render/kit.js), Drona's bird (game/archery.js), the cloth colours of the mission's races
// (game/race_course.js).  Every shape is made once and kept for the next time, so nothing grows with the hours.
// sabha_people.js makes one SabhaThings and calls update once a frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as R from '../../../server/sabha/rules.js';
import { gltfLoader } from '../gltf.js';
import { kitMaterials, Bins, roundHut } from '../render/kit.js';
import { animalView } from '../render/crowd.js';
import { woodenBird, arrowMesh } from '../game/archery.js';
import { coatLook } from '../render/people_look.js';
import { makeHorse, animateHorse, makeChariot, CHARIOT } from '../game/player/mount.js';
import { MOVES, applyPose, skipped } from '../game/player/body.js';
import { ACTS } from '../game/acting_acts.js';
import { pose, setClip, releaseBody } from '../people.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
const _v = V(), _w = V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = V(0, 1, 0), ONE = V(1, 1, 1);
export const ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
export const wrapA = (x) => Math.atan2(Math.sin(x), Math.cos(x));

// ---------------------------------------------------------------- shared pieces, made once
const glbs = new Map();
export function glb(url) { if (!glbs.has(url)) { const p = new Promise((ok, no) => gltfLoader().load(url, ok, undefined, no)); glbs.set(url, p); p.catch(() => glbs.delete(url)); } return glbs.get(url); }
// parts painted by corner colours, merged into one mesh of one shared material
const prep = (g) => { const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (!['position', 'normal'].includes(k)) x.deleteAttribute(k); return x; };
function part(g, hex, m) {
  if (m) g.applyMatrix4(m); const x = prep(g), n = x.attributes.position.count, c = new THREE.Color(hex), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  x.setAttribute('color', new THREE.BufferAttribute(a, 3)); return x;
}
const merged = (list) => mergeGeometries(list, false);
const lazy = (make) => { let x = null; return () => x || (x = make()); };
const paintMat = lazy(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide, name: 'sabha_paint' }));
// cloth that waves in the wind: the corners away from the staff (x > 0) move; one clock for all
const wind = { value: 0 };
const clothMat = lazy(() => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, name: 'sabha_cloth' });
  m.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.31;
      #else
        float ph = modelMatrix[3].x * 0.7;
      #endif
      float far = max(0.0, transformed.x);
      transformed.z += sin(uWind * 5.2 - transformed.x * 3.4 + ph) * 0.16 * min(1.2, far) + sin(uWind * 8.1 - transformed.x * 6.0 + ph) * 0.05 * min(1.2, far);
      transformed.y -= far * far * 0.06;`);
  };
  return m;
});
// a soft dark patch under a beast or a cart: they stand on the ground also where no sun shadow is drawn (a phone)
const patchMat = lazy(() => {
  const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, 'rgba(0,0,0,0.8)'); r.addColorStop(0.45, 'rgba(0,0,0,0.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0.5, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, name: 'sabha_patch' });
});
const patchGeo = lazy(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
export function groundPatch(w, l) { const m = new THREE.Mesh(patchGeo(), patchMat()); m.scale.set(w, 1, l); m.position.y = 0.03; m.renderOrder = 1; m.name = 'ground_patch'; return m; }

// ---------------------------------------------------------------- horses and bullocks (mount.js makeHorse: shared meshes)
const coats = new Map();
export function coat(H, tint) {
  if (!tint) return;
  H.o.traverse((c) => {
    if (!c.isMesh || !c.material || Array.isArray(c.material)) return;
    const key = c.material.uuid + tint; if (!coats.has(key)) { const m = c.material.clone(); m.color.multiply(new THREE.Color(tint)); coats.set(key, m); }
    c.material = coats.get(key);
  }); coatLook(H.o);
}
// near: the full beast; far (and past a few steps on a phone): its simple version.  Unseen on a phone: not drawn.
export function beast(src, { tint = 0, shadow = true } = {}) {
  const H = makeHorse(src); coat(H, tint); H.full = []; H.simple = [];
  H.o.traverse((c) => { if (!c.isMesh) return; (/_LOD1(_\d+)?$/.test(c.name) ? H.simple : H.full).push(c); c.castShadow = shadow; });
  H.lod = 0; H.wait = 0;
  return H;
}
export function stepBeast(H, at, speed, dt, phone, grazing) {
  const view = animalView(at, 2.2); H.o.visible = view.seen; H.wait += dt;
  if (!view.seen) return;
  const d = at.distanceTo(camAt), lod = H.simple.length && d > (phone ? 8 : 20) - (H.lod ? 1.5 : 0) ? 1 : 0;
  if (lod !== H.lod) { H.lod = lod; for (const c of H.full) c.visible = !lod; for (const c of H.simple) c.visible = !!lod; }
  H.tick = ((H.tick || 0) + 1) % view.k; if (H.tick) return;
  animateHorse(H, speed, Math.min(0.25, H.wait), grazing); H.wait = 0;
}
export function freeBeast(H) { H.mixer.stopAllAction(); H.mixer.uncacheRoot(H.o); H.o.traverse((c) => { if (c.isSkinnedMesh && c.skeleton) c.skeleton.dispose(); }); }
export const camAt = V();             // where the camera is this frame (set by SabhaThings.update)

// ---------------------------------------------------------------- the bullock cart
// the village cart (assets/props/cart_solid.glb) cut in two: its solid wheels, turning on the axle, and the rest
const AXLE = 0.62;
let cartGeo = null;
function cutCart(g) {
  if (cartGeo) return cartGeo;
  g.scene.updateMatrixWorld(true);
  const node = g.scene.getObjectByName('cart_solid_LOD0') || g.scene, out = [];
  node.traverse((o) => {
    if (!o.isMesh) return;
    const src = o.geometry, idx = src.index, n = idx ? idx.count : src.attributes.position.count, keys = ['position', 'normal', 'uv', 'color'].filter((k) => src.attributes[k]);
    const nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), two = [new Map(keys.map((k) => [k, []])), new Map(keys.map((k) => [k, []]))];
    for (let i = 0; i < n; i += 3) {
      const id = [0, 1, 2].map((j) => (idx ? idx.getX(i + j) : i + j)), p = id.map((v) => V().fromBufferAttribute(src.attributes.position, v).applyMatrix4(o.matrixWorld));
      const wheel = p.every((v) => Math.abs(v.x) > 0.71 && Math.hypot(v.y - AXLE, v.z) < 0.67), to = two[wheel ? 1 : 0];
      id.forEach((v, j) => {
        for (const k of keys) {
          const a = src.attributes[k];
          if (k === 'position') to.get(k).push(p[j].x, p[j].y - (wheel ? AXLE : 0), p[j].z);
          else if (k === 'normal') { _v.fromBufferAttribute(a, v).applyMatrix3(nm).normalize(); to.get(k).push(_v.x, _v.y, _v.z); }
          else for (let c = 0; c < a.itemSize; c++) to.get(k).push(a.getComponent(v, c));
        }
      });
    }
    two.forEach((t, wheel) => {
      if (!t.get('position').length) return;
      const geo = new THREE.BufferGeometry(); for (const k of keys) geo.setAttribute(k, new THREE.Float32BufferAttribute(t.get(k), src.attributes[k].itemSize));
      out.push({ geo, mat: o.material, wheel: !!wheel });
    });
  });
  if (!out.some((x) => x.wheel)) return null;
  return (cartGeo = out);
}

class Cart {
  constructor(T) {
    this.T = T; this.obj = new THREE.Group(); this.obj.name = 'sabha_cart'; this.body = new THREE.Group(); this.wheels = new THREE.Group(); this.wheels.position.y = AXLE;
    this.obj.add(this.body, this.wheels, groundPatch(2.6, 3.4)); T.group.add(this.obj);
    this.at = null; this.yaw = null; this.speed = 0; this.turn = 0; this.team = []; this.man = null; this.t = 0; this.scared = 0;
    const P = T.P, lib = P.manifest.life && P.manifest.life.props;
    glb(P.base + ((lib && lib.dir) || 'props/') + 'cart_solid.glb').then((g) => cutCart(g)).catch(() => null).then((cut) => {
      if (this.gone) return;
      if (cut) for (const c of cut) { const m = new THREE.Mesh(c.geo, c.mat); m.castShadow = !P.phone; m.receiveShadow = true; (c.wheel ? this.wheels : this.body).add(m); }
      else { const c = makeChariot(true); this.own = c.g; this.body.add(c.g); c.wheels.position.y = 0; this.wheels.add(c.wheels); }
    });
    // two bullocks at the yoke: the cart is tipped back a little, so that the yoke lies on their necks
    const have = P.world.animals && P.world.animals.src && P.world.animals.src.get('bullock');
    (have ? Promise.resolve(have.g) : glb(P.base + 'animals/bullock.glb')).then((g) => {
      if (this.gone) return;
      for (const s of [-1, 1]) { const H = beast(g, { tint: s > 0 ? 0xe6dccb : 0, shadow: !P.phone }); H.o.position.set(s * 0.56, 0, 2.36); if (H.acts.walk) H.acts.walk.time = s > 0 ? 0.4 : 0; this.obj.add(H.o); this.team.push(H); }
    }).catch(() => {});
    // the carter on the front of the bed
    const ch = P.manifest.characters.find((x) => x.id === 'npc_x_ride_carter') || P.manifest.characters.find((x) => /p_sainik/.test(x.glb));
    if (ch) P.loadChar(P.base + ch.glb, ch.colours).then((rig) => {
      if (this.gone) { releaseBody(rig); return; }
      this.seat = new THREE.Group(); this.seat.position.set(0, 0.82 - 0.5 * rig.height, 0.72); rig.root.position.y = -rig.footY; this.seat.add(rig.root); this.obj.add(this.seat); this.man = rig; setClip(rig, 'idle');
      if (rig.contact) rig.contact.visible = false;
    }).catch(() => {});
  }
  update(dt, th) {
    const P = this.T.P, E = th.p[0], N = th.p[1];
    if (!this.at || Math.hypot(E - this.at[0], N - this.at[1]) > 8) { this.at = [E, N]; this.yaw = null; }
    const k = 1 - Math.exp(-dt * 6), dE = (E - this.at[0]) * k, dN = (N - this.at[1]) * k, d = Math.hypot(dE, dN);
    this.at[0] += dE; this.at[1] += dN;
    const sp = dt > 0 ? d / dt : 0; this.speed += (sp - this.speed) * Math.min(1, dt * 4); if (this.speed < 0.04) this.speed = 0;
    // it looks along its way: where it goes, and before that along the road of the escort
    let want = this.yaw;
    if (d > 0.002 && this.speed > 0.2) want = Math.atan2(dE, -dN);
    else if (want === null) {
      const r = P.net.venues && P.net.venues.escort.route; let best = 1e9; want = 0;
      for (let i = 0; r && i + 1 < r.length; i++) { const a = r[i], b = r[i + 1], L = Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])), t = Math.max(0, Math.min(0.98, ((E - a[0]) * (b[0] - a[0]) + (N - a[1]) * (b[1] - a[1])) / (L * L))); const q = Math.hypot(a[0] + (b[0] - a[0]) * t - E, a[1] + (b[1] - a[1]) * t - N); if (q < best) { best = q; want = Math.atan2(b[0] - a[0], -(b[1] - a[1])); } }
    }
    this.yaw = this.yaw === null ? want : this.yaw + wrapA(want - this.yaw) * Math.min(1, dt * 1.6);
    const o = this.obj; P.S.toScene([this.at[0], this.at[1], 0], o.position);
    if (!(this.look-- > 0)) {                // the ground under the wheels and under the beasts, a few times a second
      this.look = 6; const y0 = P.ground(o.position), y1 = P.ground(_v.set(o.position.x + Math.sin(this.yaw) * 2.4, 0, o.position.z + Math.cos(this.yaw) * 2.4));
      if (y0 !== null) { this.y = y0; this.dip = y1 === null ? 0 : Math.max(-0.3, Math.min(0.3, Math.atan2(y1 - y0, 2.4))); }
    }
    this.pitch = (this.pitch || 0) + ((this.dip || 0) - (this.pitch || 0)) * Math.min(1, dt * 3);
    o.position.y = this.y ?? P.S.state.pos.y; o.rotation.set(-this.pitch, this.yaw, 0, 'YXZ');
    this.turn += (this.speed * dt) / AXLE; this.wheels.rotation.x = this.turn;
    this.body.rotation.x = -0.085 + Math.sin(this.turn * 5) * 0.004 * Math.min(1, this.speed); this.body.position.y = AXLE * (1 - Math.cos(0.085));
    for (const H of this.team) stepBeast(H, _w.copy(o.position), this.speed, dt, P.phone, false);
    if (this.man) {
      const fight = [...P.net.bandits.values()].some((b) => b.st === 'fight' && b.buf.length && R.dist2(b.buf[b.buf.length - 1].p, this.at) < 15);
      this.scared += ((fight ? 1 : 0) - this.scared) * Math.min(1, dt * 4);
      const rig = this.man; if (rig.anim) rig.anim.lastPos = null;
      pose(rig, 0, 0, 0); if (rig.contact) rig.contact.visible = false;
      if (!skipped(rig)) { applyPose(rig, o, this.scared > 0.5 ? { ...ACTS.cower.pose, legs: SIT } : { ...MOVES.drive, legs: SIT }); }
    }
    this.t += dt; this.fire = this.T.burn(this, o, th.hp, 0, 1.3, -0.3, dt);
  }
  free() { this.gone = true; this.T.group.remove(this.obj); for (const H of this.team) freeBeast(H); if (this.man) this.T.P.freeRig(this.man); if (this.own) this.own.traverse((c) => { if (c.isMesh) c.geometry.dispose(); }); if (this.smoke) this.smoke.free(); }
}
const SIT = [0.12, -0.12, 1, 0.05, -0.97, 0.22, 1];

// ---------------------------------------------------------------- the grain store of the village
let storeParts = null;
function storeMeshes(P) {
  if (storeParts) return storeParts;
  // a round mud granary on its plinth, a smaller one beside it, thatched
  const bins = new Bins(), mats = kitMaterials(P.base, P.manifest);
  roundHut(bins, { x: 0, y: 0, z: 0, r: 1.9, h: 1.9, rot: 0, seed: 21 });
  roundHut(bins, { x: -3.1, y: 0, z: -1.6, r: 1.15, h: 1.45, rot: 0.7, seed: 34 });
  return (storeParts = bins.meshes(mats, !P.phone).map((m) => ({ geo: m.geometry, mat: m.material })));
}
// what stands round it: the props of the villages [id, x, z, turn]
const STORE_THINGS = [['sacks', 2.5, 1.5, 0.4], ['sacks', -1.6, 2.7, 2.2], ['storage_jar', 1.5, 2.6, 0], ['storage_jar', 2.75, 0.2, 1], ['grain_basket', 0.1, 3.0, 0.5], ['straw_heap', 3.4, -2.3, 0.8], ['basket_stack', -2.9, 0.9, 0]];
class Store {
  constructor(T) {
    this.T = T; const P = T.P; this.obj = new THREE.Group(); this.obj.name = 'sabha_store'; T.group.add(this.obj);
    for (const m of storeMeshes(P)) { const x = new THREE.Mesh(m.geo, m.mat); x.castShadow = !P.phone; x.receiveShadow = true; this.obj.add(x); }
    this.things = []; this.t = 0;
    const lib = P.manifest.life && P.manifest.life.props, near = P.phone ? STORE_THINGS.slice(0, 5) : STORE_THINGS;
    for (const [id, x, z, r] of near) glb(P.base + ((lib && lib.dir) || 'props/') + id + '.glb').then((g) => {
      if (this.gone) return; const src = g.scene.getObjectByName(`${id}_LOD${P.phone ? 1 : 0}`) || g.scene.getObjectByName(`${id}_LOD0`); if (!src) return;
      const o = new THREE.Group(); src.parent.updateMatrixWorld(true);
      src.traverse((c) => { if (!c.isMesh) return; const m = new THREE.Mesh(c.geometry, c.material); m.applyMatrix4(c.matrixWorld); m.castShadow = !P.phone; m.receiveShadow = true; o.add(m); });
      o.position.set(x, 0, z); o.rotation.y = r; this.obj.add(o); this.things.push(o); this.look = 0;
    }).catch(() => {});
  }
  update(dt, th) {
    const P = this.T.P, o = this.obj; P.S.toScene([th.p[0], th.p[1], 0], o.position);
    if (!(this.look-- > 0)) {
      this.look = 60; const y = P.ground(o.position); if (y !== null) { this.y = y - 0.04; for (const x of this.things) { const g = P.ground(_v.set(o.position.x + x.position.x, 0, o.position.z + x.position.z)); if (g !== null) x.position.y = g - this.y; } }
    }
    o.position.y = this.y ?? P.S.state.pos.y;
    // struck: it shudders and dust falls from the thatch
    this.hurtT = Math.max(0, (this.hurtT || 0) - dt); o.rotation.z = Math.sin(this.hurtT * 60) * 0.012 * this.hurtT;
    this.t += dt; this.fire = this.T.burn(this, o, th.hp, 0, 3.25, 0, dt, 1.75);
  }
  free() { this.gone = true; this.T.group.remove(this.obj); if (this.smoke) this.smoke.free(); }
}

// ---------------------------------------------------------------- smoke and fire of a store or cart that is being lost
const puffTex = lazy(() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.5, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
});
class Smoke {
  constructor(at, phone, r) {          // r: how far from the middle it comes out (through the slopes of a thatch)
    // (over the bright sky of the finer tiers, mixed before the exposure, smoke has to be thicker and fire brighter to be seen)
    this.at = at; this.r = r; this.thick = phone ? 0.6 : 1; this.grp = new THREE.Group(); this.grp.name = 'sabha_smoke'; this.puffs = []; at.add(this.grp);
    for (let i = 0; i < (phone ? 12 : 22); i++) {
      const fire = i % 2 === 1, m = new THREE.SpriteMaterial({ map: puffTex(), color: fire ? 0xff7a18 : 0x6a625b, transparent: true, depthWrite: false, opacity: 0, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending, fog: !fire }); if (fire && !phone) m.color.multiplyScalar(3);
      const s = new THREE.Sprite(m); s.renderOrder = fire ? 5 : 4; s.userData = { fire, p: (i * 0.37) % 1, a: i * 2.4 }; this.grp.add(s); this.puffs.push(s);
    }
  }
  step(dt, k, f) {
    for (const s of this.puffs) {
      const u = s.userData; u.p = (u.p + dt / (u.fire ? 0.9 : 3.6)) % 1; const p = u.p;
      if (u.fire) { s.position.set(Math.cos(u.a) * this.r * 1.2, p * 1.3, Math.sin(u.a) * this.r * 1.2); s.scale.setScalar((1.0 - p * 0.65) * (0.5 + f)); s.material.opacity = f * Math.sin(Math.min(1, p * 1.6) * Math.PI) * 0.85; }
      else { s.position.set(Math.cos(u.a) * this.r * (1 - p * 0.6) + p * p * 1.6, 0.2 + p * 5.2, Math.sin(u.a) * this.r * (1 - p * 0.6)); s.scale.setScalar(0.7 + p * 2.6); s.material.opacity = Math.min(1, k * Math.sin(p * Math.PI) * 0.72 * this.thick); }
    }
  }
  free() { this.at.remove(this.grp); for (const s of this.puffs) s.material.dispose(); }
}

// ---------------------------------------------------------------- the bird on its bamboo
const BAMBOO = 0x9b8452, RED = 0xb8361f, YELLOW = 0xe2a72a, WHITE = 0xf2ead6, WOOD = 0x6e5034, LEAF = 0x5c7a2c;
let birdSrc = null;
class Bird {
  constructor(T) {
    this.T = T; this.obj = new THREE.Group(); this.obj.name = 'sabha_bird'; T.group.add(this.obj);
    if (!birdSrc) birdSrc = { bird: woodenBird(), pole: part(new THREE.CylinderGeometry(0.022, 0.05, 1, 7).translate(0, 0.5, 0), BAMBOO), foot: merged([part(new THREE.CylinderGeometry(0.5, 0.62, 0.22, 12), 0x8a6a4a, M(0, 0.08, 0)), part(new THREE.TorusGeometry(0.09, 0.03, 4, 10).rotateX(Math.PI / 2), 0x9a8058, M(0, 0.24, 0))]) };
    this.bird = birdSrc.bird; this.bird.scale.setScalar(1.25); this.pole = new THREE.Mesh(birdSrc.pole, paintMat()); this.pole.castShadow = !T.P.phone; this.foot = new THREE.Mesh(birdSrc.foot, paintMat());
    this.obj.add(this.bird, this.pole, this.foot); this.t = 0;
  }
  update(dt) {
    const P = this.T.P, S = P.S, b = P.net.venues.arena.bird, A = S.arch || {};
    // where the server says the bird is now (rules.js birdAt; H above the shooter's ground), or still on its perch
    const q = R.birdAt ? R.birdAt(b, A.done ?? Math.max(0, R.ARCHERY.arrows - (A.left ?? R.ARCHERY.arrows)), P.net.serverNow()) : [b[0], b[1], 4.5];
    S.toScene([b[0], b[1], 0], this.obj.position); if (!(this.look-- > 0)) { this.look = 40; const y = P.ground(this.obj.position); if (y !== null) this.y = y; }
    this.obj.position.y = this.y ?? S.state.pos.y;
    const base = A.phase === 'run' || A.phase === 'lobby' ? S.state.pos.y : this.obj.position.y;       // it is judged at a height over the shooter's own feet
    const top = _v.set(q[0] - b[0], base + q[2] - this.obj.position.y, -(q[1] - b[1])); this.t += dt;
    const pole = this.pole, len = Math.max(0.5, top.length() - 0.02); pole.scale.set(1, len, 1); pole.quaternion.setFromUnitVectors(UP, _w.copy(top).normalize());
    this.bird.position.copy(top).add(_w.set(0, -0.2, 0));       // the middle of its body on the judged point
    const L = P.net.venues.arena.line; this.bird.rotation.y = Math.atan2(L[0] - b[0], -(L[1] - b[1])) + 0.5;
    this.shown = [q[0], q[1], this.obj.position.y + top.y];
  }
  free() { this.T.group.remove(this.obj); this.obj.clear(); }
}

// ---------------------------------------------------------------- the race's course
const HALF = 9, STEP = 25;             // metres from the middle of the road to the flags, and between two pairs of them
const race = lazy(() => {
  const pen = (hex, w, h) => { const g = new THREE.BufferGeometry(), n = 5, p = []; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, y = (t) => (h / 2) * (1 - t * 0.92); p.push(a * w, y(a), 0, a * w, -y(a), 0, b * w, y(b), 0, a * w, -y(a), 0, b * w, -y(b), 0, b * w, y(b), 0); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return part(g, hex); };
  const banner = (w, h, cols) => merged(cols.map((c, j) => { const g = new THREE.PlaneGeometry(w, h / cols.length, 10, 1).translate(w / 2, h / 2 - (j + 0.5) * (h / cols.length), 0); return part(g, c); }));
  const ring = (y, r) => part(new THREE.TorusGeometry(r, 0.035, 5, 12).rotateX(Math.PI / 2), 0xa0643a, M(0, y, 0));
  const garland = [];
  for (let i = 0; i <= 30; i++) {         // the toran over the line: mango leaves and marigolds on a rope
    const x = -HALF + (i / 30) * 2 * HALF, y = 4.9 - 0.7 * (1 - (x / HALF) ** 2); if (i < 30) { const x1 = -HALF + ((i + 1) / 30) * 2 * HALF, y1 = 4.9 - 0.7 * (1 - (x1 / HALF) ** 2), l = Math.hypot(x1 - x, y1 - y); garland.push(part(new THREE.CylinderGeometry(0.02, 0.02, l, 4), 0x9a8058, M((x + x1) / 2, (y + y1) / 2, 0, 0, 0, Math.PI / 2 + Math.atan2(y1 - y, x1 - x)))); }
    garland.push(part(new THREE.PlaneGeometry(0.2, 0.5), i % 2 ? LEAF : 0x7a8f34, M(x, y - 0.27, 0, 0, 0.3 * (i % 3 - 1), 0)), part(new THREE.IcosahedronGeometry(0.1, 0), i % 2 ? 0xe08a1c : YELLOW, M(x, y - 0.02, 0.02)));
  }
  return {
    pole: merged([part(new THREE.CylinderGeometry(0.045, 0.075, 3.6, 6), WOOD, M(0, 1.8, 0)), part(new THREE.SphereGeometry(0.08, 6, 5), 0xa0643a, M(0, 3.62, 0))]),
    red: pen(RED, 1.7, 0.85), yellow: pen(YELLOW, 1.7, 0.85),
    gate: merged([part(new THREE.CylinderGeometry(0.13, 0.2, 5.6, 9), WOOD, M(0, 2.8, 0)), ring(1.4, 0.2), ring(3.2, 0.18), ring(5.0, 0.16), part(new THREE.SphereGeometry(0.18, 8, 6), 0xa0643a, M(0, 5.7, 0)), part(new THREE.CylinderGeometry(0.42, 0.5, 0.35, 10), 0x9a8a74, M(0, 0.12, 0))]),
    gateFlag: banner(1.8, 1.2, [RED, WHITE, YELLOW]), toran: merged(garland),
    // the turning post: a banner staff as tall as the festival's pole, on a stepped stone, seen over the trees from the line
    staff: merged([part(new THREE.CylinderGeometry(0.12, 0.26, 13, 10), WOOD, M(0, 6.5, 0)), ...[1.6, 4.2, 6.8, 9.2].map((y) => ring(y, 0.25 - y * 0.009)), part(new THREE.SphereGeometry(0.3, 10, 8).scale(1, 1.3, 1), 0xc08a3a, M(0, 13.2, 0)),
      part(new THREE.CylinderGeometry(1.5, 1.6, 0.4, 12), 0xa39782, M(0, 0.15, 0)), part(new THREE.CylinderGeometry(1.0, 1.1, 0.4, 12), 0xb8a690, M(0, 0.5, 0)), part(new THREE.CylinderGeometry(0.34, 0.34, 1.2, 10), RED, M(0, 1.5, 0)), part(new THREE.CylinderGeometry(0.345, 0.345, 0.25, 10), WHITE, M(0, 1.5, 0))]),
    staffFlag: banner(5, 3.2, [RED, YELLOW, WHITE, RED]),
  };
});
class Course {
  constructor(T) {
    this.T = T; const V0 = T.P.net.venues.race, G = race(); this.start = V0.start; this.post = V0.post;
    const dE = this.post[0] - this.start[0], dN = this.post[1] - this.start[1], L = Math.hypot(dE, dN), u = [dE / L, dN / L], side = [-u[1], u[0]];     // side: the left of one who rides out
    this.yaw = Math.atan2(u[0], -u[1]); this.obj = new THREE.Group(); this.obj.name = 'sabha_course'; T.group.add(this.obj);
    this.spots = [];
    const at = (s, o) => [u[0] * s + side[0] * o, u[1] * s + side[1] * o];
    const add = (s, o, kind) => { const [e, n] = at(s, o); this.spots.push({ x: e, z: -n, y: null, kind, i: 0 }); };
    // riding out: red on the left, yellow on the right; round the post a bow of yellow flags
    for (let s = STEP; s < L - 12; s += STEP) { add(s, HALF, 'red'); add(s, -HALF, 'yellow'); }
    for (let i = -3; i <= 3; i++) add(L + Math.cos(i * 0.5) * 13, Math.sin(i * 0.5) * 13, 'yellow');
    const flags = this.spots.slice(); add(0, HALF, 'gate'); add(0, -HALF, 'gate'); add(L, 0, 'staff');
    const inst = (g, m, n) => { const x = new THREE.InstancedMesh(g, m, n); x.frustumCulled = false; x.castShadow = !T.P.phone; this.obj.add(x); x.count = n; for (let i = 0; i < n; i++) x.setMatrixAt(i, ZERO); return x; };
    this.poles = inst(G.pole, paintMat(), flags.length); this.red = inst(G.red, clothMat(), flags.filter((x) => x.kind === 'red').length); this.yellow = inst(G.yellow, clothMat(), flags.filter((x) => x.kind === 'yellow').length);
    this.gates = inst(G.gate, paintMat(), 2); this.gateFlags = inst(G.gateFlag, clothMat(), 2);
    let r = 0, y = 0, g = 0; flags.forEach((x, i) => { x.i = i; x.j = x.kind === 'red' ? r++ : y++; }); for (const x of this.spots) if (x.kind === 'gate') x.i = g++;
    const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !T.P.phone; this.obj.add(m); return m; };
    this.toran = mesh(G.toran, paintMat()); this.toran.rotation.y = this.yaw; this.staff = mesh(G.staff, paintMat()); this.staffFlag = mesh(G.staffFlag, clothMat()); this.staff.frustumCulled = this.staffFlag.frustumCulled = false;
    // the line itself: a strip of white rice flour across the road, laid on the ground
    const n = 24, pos = [], idx = []; this.line = [];
    for (let i = 0; i <= n; i++) for (const k of [-0.3, 0.3]) { const [e, nn] = at(k, -HALF + (i / n) * 2 * HALF); this.line.push([e, -nn]); pos.push(e, 0, -nn); if (i < n && k < 0) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setIndex(idx); lg.computeVertexNormals();
    this.lineMesh = new THREE.Mesh(lg, (T.lineMat = T.lineMat || new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 1, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide, name: 'sabha_line' }))); this.lineMesh.receiveShadow = true; this.lineMesh.visible = false; this.obj.add(this.lineMesh);
    this.next = 0; this.lineT = 0;
  }
  place(s, y) {
    s.y = y; const yawF = this.yaw + 0.55;      // the wind lies across the road: a rider sees each cloth's face
    _q.setFromAxisAngle(UP, yawF); _m.compose(_v.set(s.x, y, s.z), _q, ONE);
    if (s.kind === 'gate') { this.gates.setMatrixAt(s.i, _m); this.gates.instanceMatrix.needsUpdate = true; _m.compose(_v.set(s.x, y + 4.7, s.z), _q, ONE); this.gateFlags.setMatrixAt(s.i, _m); this.gateFlags.instanceMatrix.needsUpdate = true; const g = this.spots.filter((x) => x.kind === 'gate' && x.y !== null); this.toran.position.y = Math.max(...g.map((x) => x.y)); return; }
    if (s.kind === 'staff') { this.staff.position.set(s.x, y - 0.1, s.z); this.staffY = y; this.staffFlag.position.set(s.x, y + 10.9, s.z); this.staffFlag.rotation.y = this.yaw + 0.25; return; }
    this.poles.setMatrixAt(s.i, _m); this.poles.instanceMatrix.needsUpdate = true;
    const f = s.kind === 'red' ? this.red : this.yellow; _m.compose(_v.set(s.x, y + 3.1, s.z), _q, ONE); f.setMatrixAt(s.j, _m); f.instanceMatrix.needsUpdate = true;
  }
  update(dt) {
    const P = this.T.P; P.S.toScene([this.start[0], this.start[1], 0], this.obj.position); this.obj.position.y = 0;
    // the ground is asked for a few flags each frame, all of them again as the tiles of the road come in
    for (let k = 0; k < 6; k++) {
      const s = this.spots[this.next++ % this.spots.length], y = P.ground(_v.set(this.obj.position.x + s.x, 0, this.obj.position.z + s.z));
      const q = y ?? (s.y === null ? P.S.state.pos.y : s.y); if (s.y === null || Math.abs(q - s.y) > 0.03) this.place(s, q);
    }
    // half a kilometre off a true banner is three dots: it is let grow with the way to it, so the turn is seen from the line
    if (this.staffY !== undefined) { const s = this.staffFlag, k = Math.max(1, Math.min(2.6, Math.hypot(camAt.x - this.obj.position.x - s.position.x, camAt.z - this.obj.position.z - s.position.z) / 120)); s.scale.set(k, k, 1); s.position.y = this.staffY + 12.6 - 1.6 * k; }
    if ((this.lineT -= dt) < 0) {
      this.lineT = this.lineMesh.visible ? 6 : 0.5; const a = this.lineMesh.geometry.attributes.position; let ok = 0;
      this.line.forEach(([x, z], i) => { const y = P.ground(_v.set(this.obj.position.x + x, 0, this.obj.position.z + z)); if (y !== null) { a.setY(i, y + 0.035); ok++; } });
      if (ok === this.line.length) { a.needsUpdate = true; this.lineMesh.geometry.computeBoundingSphere(); this.lineMesh.visible = true; }
    }
  }
  free() { this.T.group.remove(this.obj); for (const x of [this.poles, this.red, this.yellow, this.gates, this.gateFlags]) x.dispose(); this.lineMesh.geometry.dispose(); }
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// ---------------------------------------------------------------- the wrestlers' ring: dug, oiled earth (akhara) with a low bank
class Ring {
  constructor(T, ring) {
    this.T = T; this.key = ringKey(ring); this.at = ring.at; this.r = ring.r; this.obj = null; this.t = 0;
  }
  build() {
    const P = this.T.P, r = this.r, c = P.S.toScene([this.at[0], this.at[1], 0], V()), y0 = P.ground(c); if (y0 === null) return;
    const rad = [0, r * 0.4, r * 0.75, r - 0.05, r + 0.16, r + 0.36, r + 0.62], lift = [0.05, 0.05, 0.05, 0.05, 0.19, 0.17, -0.03], n = 40, pos = [], col = [], uv = [], idx = [];
    const tone = [[1.0, 0.8, 0.62], [1.02, 0.81, 0.62], [0.98, 0.78, 0.6], [0.84, 0.65, 0.5], [1.32, 1.14, 0.92], [1.26, 1.09, 0.88], [0.84, 0.74, 0.62]];
    for (let j = 0; j < rad.length; j++) for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rad[j], z = Math.sin(a) * rad[j], g = i === n ? null : P.ground(_v.set(c.x + x, 0, c.z + z));
      const y = i === n ? pos[(j * (n + 1)) * 3 + 1] : (g === null ? 0 : g - y0) + lift[j], k = 0.94 + 0.1 * Math.sin(i * 7.3 + j * 3.1);
      pos.push(x, y, z); uv.push(x / 1.6, z / 1.6); col.push(tone[j][0] * k, tone[j][1] * k, tone[j][2] * k);
      if (j && i < n) { const p = (j - 1) * (n + 1) + i, q = j * (n + 1) + i; idx.push(p, p + 1, q, p + 1, q + 1, q); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, kitMaterials(P.base, P.manifest).plinth); m.receiveShadow = true; m.name = 'sabha_ring'; this.obj = new THREE.Group(); this.obj.add(m); this.y = y0; this.geo = g;
    // four small red flags on the bank, so that its edge is seen from afar
    const G = race(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6, x = Math.cos(a) * (r + 0.4), z = Math.sin(a) * (r + 0.4), y = P.ground(_v.set(c.x + x, 0, c.z + z)) ?? y0; const p = new THREE.Mesh(G.pole, paintMat()), f = new THREE.Mesh(i % 2 ? G.yellow : G.red, clothMat()); p.position.set(x, y - y0, z); p.scale.setScalar(0.42); f.position.set(x, y - y0 + 1.3, z); f.scale.setScalar(0.34); this.obj.add(p, f); }
    this.T.group.add(this.obj);
  }
  update() { if (!this.obj) { this.build(); if (!this.obj) return; } this.T.P.S.toScene([this.at[0], this.at[1], 0], this.obj.position); this.obj.position.y = this.y; }
  free() { if (this.obj) { this.T.group.remove(this.obj); this.geo.dispose(); } }
}
const ringKey = (r) => `${r.at[0]},${r.at[1]},${r.r}`;

// ---------------------------------------------------------------- sparks of iron on iron, dust of a fall: one small cloud for all
const BITS = 72;
class Bits {
  constructor(group) {
    const g = new THREE.BufferGeometry(); this.p = new Float32Array(BITS * 3); this.c = new Float32Array(BITS * 3); this.v = []; this.n = 0; this.live = 0;
    for (let i = 0; i < BITS; i++) this.v.push({ t: 0, dur: 1, x: 0, y: 0, z: 0, g: 0, col: [0, 0, 0] });
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    this.mesh = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.055, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: puffTex(), name: 'sabha_sparks' })); this.mesh.renderOrder = 6; this.mesh.frustumCulled = false; this.mesh.visible = false; group.add(this.mesh);
  }
  burst(at, n = 18, col = [1, 0.72, 0.3], speed = 3.4) {
    for (let k = 0; k < n; k++) { const i = this.n++ % BITS, v = this.v[i], a = Math.random() * 6.283, u = Math.random() * 1.4 - 0.3, s = speed * (0.4 + Math.random() * 0.6); this.p.set([at.x, at.y, at.z], i * 3); v.t = v.dur = 0.22 + Math.random() * 0.28; v.x = Math.cos(a) * s; v.z = Math.sin(a) * s; v.y = u * s; v.g = 9; v.col = col; }
    this.mesh.visible = true;
  }
  update(dt) {
    if (!this.mesh.visible) return; let live = 0;
    this.v.forEach((v, i) => { if (v.t <= 0) { this.c[i * 3] = this.c[i * 3 + 1] = this.c[i * 3 + 2] = 0; return; } v.t -= dt; live++; v.y -= v.g * dt; this.p[i * 3] += v.x * dt; this.p[i * 3 + 1] += v.y * dt; this.p[i * 3 + 2] += v.z * dt; const k = Math.max(0, v.t / v.dur) * 1.6; for (let j = 0; j < 3; j++) this.c[i * 3 + j] = v.col[j] * k; });
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.color.needsUpdate = true; if (!live) this.mesh.visible = false;
  }
}

export class SabhaThings {
  // P: SabhaPeople (its play, net, world, loaders and the group everything hangs in)
  constructor(P) { this.P = P; this.group = P.group; this.thing = null; this.bird = null; this.course = null; this.ring = null; this.arrows = []; this.bits = new Bits(P.group); this.now = 0; }
  update(dt) {
    const P = this.P, S = P.S, net = P.net; wind.value = (wind.value + dt) % 1000; P.S.camera.getWorldPosition(camAt);
    const th = net.thing, V0 = net.venues, kind = th ? th.kind : null;
    if (this.thing && this.thing.kind !== kind) { this.thing.free(); this.thing = null; P.g.hud.clearBlip('sabha:thing'); }
    if (th) {
      if (!this.thing) { this.thing = kind === 'cart' ? new Cart(this) : new Store(this); this.thing.kind = kind; }
      this.thing.update(dt, th); P.g.hud.setBlip('sabha:thing', { pos: S.km(this.thing.at || th.p), kind: 'objective' });
    }
    this.bird = this.keep(this.bird, !!(V0 && S.arch), () => new Bird(this)); if (this.bird) this.bird.update(dt);
    this.course = this.keep(this.course, !!(V0 && S.race), () => new Course(this)); if (this.course) this.course.update(dt);
    const ring = S.bout && S.bout.ring && Array.isArray(S.bout.ring.at) ? S.bout.ring : null;
    if (this.ring && (!ring || this.ring.key !== ringKey(ring))) { this.ring.free(); this.ring = null; }
    if (ring && !this.ring) this.ring = new Ring(this, ring); if (this.ring) this.ring.update();
    this.bits.update(dt); this.flyArrows(dt);
  }
  keep(x, want, make) { if (want) return x || make(); if (x) x.free(); return null; }
  // under half its strength it smokes, under a quarter it burns
  burn(x, obj, hp, px, py, pz, dt, r = 0.5) {
    const s = hp < 50 ? 0.45 + (50 - Math.max(0, hp)) / 90 : 0, f = hp < 25 ? 0.6 + (25 - Math.max(0, hp)) / 60 : 0;
    if (s && !x.smoke) { x.smoke = new Smoke(obj, this.P.phone, r); x.smoke.grp.position.set(px, py, pz); }
    if (x.smoke) { x.smoke.k = (x.smoke.k || 0) + (s - (x.smoke.k || 0)) * Math.min(1, dt); x.smoke.f = (x.smoke.f || 0) + (f - (x.smoke.f || 0)) * Math.min(1, dt); x.smoke.step(dt, x.smoke.k, x.smoke.f); }
    return f;
  }
  // another archer's arrow at the bird: from his bow to where the judge saw it pass (miss: metres from the eye)
  arrowAt(from, miss) {
    const a = this.arrows.find((x) => x.t < 0) || (this.arrows.length < 8 ? { obj: arrowMesh(), t: -1, a: V(), b: V() } : this.arrows[0]); if (!this.arrows.includes(a)) this.arrows.push(a);
    const b = this.P.net.venues.arena.bird, k = Math.min(1.6, miss || 0), an = Math.random() * 6.283; this.P.S.toScene([b[0], b[1], 0], a.b); a.b.y = this.bird && this.bird.shown ? this.bird.shown[2] : from.y + 3;
    a.b.x += Math.cos(an) * k; a.b.y += Math.sin(an) * k; a.a.copy(from); a.hit = miss < 0.35; a.t = 0; a.dur = Math.max(0.25, a.a.distanceTo(a.b) / 38); a.home = [...b]; this.group.add(a.obj); a.obj.visible = true;
  }
  flyArrows(dt) {
    for (const a of this.arrows) {
      if (a.t < 0) continue; a.t += dt; const over = a.hit ? 1 : 1.5, k = Math.min(over, a.t / a.dur), h = 1.2;
      _v.lerpVectors(a.a, a.b, k); _v.y += Math.sin(Math.min(1, k) * Math.PI) * h - Math.max(0, k - 1) * 6; const n = 0.02; _w.lerpVectors(a.a, a.b, k + n); _w.y += Math.sin((k + n) * Math.PI) * h;
      if (k < over) { a.obj.position.copy(_v); a.obj.lookAt(_w); }
      if (a.t > a.dur * over + (a.hit ? 6 : 0.1)) { a.t = -1; this.group.remove(a.obj); }
    }
  }
  clear() {
    if (this.thing) { this.thing.free(); this.thing = null; this.P.g.hud.clearBlip('sabha:thing'); }
    for (const k of ['bird', 'course', 'ring']) if (this[k]) { this[k].free(); this[k] = null; }
    for (const a of this.arrows) if (a.t >= 0) { a.t = -1; this.group.remove(a.obj); }
  }
  // the numbers the test asks for
  info() {
    const c = this.thing && this.thing.kind === 'cart' ? this.thing : null;
    return { cart: c ? { beasts: c.team.length, man: !!c.man, wheels: c.wheels.children.length, turn: c.turn, speed: c.speed, yaw: c.yaw, at: c.at.slice() } : null,
      store: this.thing && this.thing.kind === 'store' ? { things: this.thing.things.length, fire: this.thing.fire, smoke: this.thing.smoke ? Math.round(this.thing.smoke.k * 100) / 100 : 0 } : null,
      bird: this.bird ? this.bird.shown : null, ring: this.ring && this.ring.obj ? { r: this.ring.r } : null,
      course: this.course ? { flags: this.course.poles.count, line: this.course.lineMesh.visible, placed: this.course.spots.filter((s) => s.y !== null).length, of: this.course.spots.length } : null };
  }
}
export { CHARIOT };
