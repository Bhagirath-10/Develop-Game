// The page of test_rider.mjs: one horse, one rider, the game's own code for the body, the pose, the seat and the clothes.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { RQ } from './src/render/quality.js';
import { loadCharacter, pose, setClip } from './src/people.js';
import { applyPose, MOVES } from './src/game/player/body.js';
import { saddleOf, sitOn, wearRiding, swayRiding, astride, layCost } from './src/game/player/riding.js';
import { unpose } from './src/render/crowd.js';
import { gltfLoader } from './src/gltf.js';
import { loadHorse, makeHorse, animateHorse, Mount, makeChariot, CHARIOT } from './src/game/player/mount.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const P = new URLSearchParams(location.search); RQ.phone = P.get('q') === 'phone' || P.get('q') === 'low'; RQ.low = P.get('q') === 'low'; RQ.light = RQ.phone;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(800, 360); document.body.appendChild(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xb9c4cc);
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x8a7355, 2.2)); const sun = new THREE.DirectionalLight(0xfff0dd, 2.6); sun.position.set(3, 6, 4); sun.castShadow = true; sun.shadow.camera.left = sun.shadow.camera.bottom = -3; sun.shadow.camera.right = sun.shadow.camera.top = 3; scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb09a78, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
const cam = new THREE.PerspectiveCamera(30, 800 / 360, 0.05, 50);
const manifest = await (await fetch('assets/manifest.json')).json();

const SPEED = { stand: 0, walk: 1.6, trot: 3.6, gallop: 12.2, jump: 7.2 }, GAIT = { stand: 0, walk: 1, trot: 2, gallop: 4, jump: 3 };
let H = null, rig = null, obj = null, h = null, mount = null, clock = 0;
const oldNow = performance.now.bind(performance); let fake = 0; performance.now = () => oldNow() + fake;      // (the clips and the bounce go by the clock)

async function load(id) {
  if (!H) { const g = await loadHorse('assets/', {}); H = makeHorse(g); scene.add(H.o); }
  if (obj) scene.remove(obj);
  const c = manifest.characters.find((x) => x.id === id); rig = await loadCharacter('assets/' + c.glb, c.colours); rig.isHero = true;
  obj = new THREE.Group(); obj.add(rig.root); rig.root.position.y = -rig.footY; scene.add(obj);
  h = { hero: { rig, obj }, game: null }; mount = new Mount(h); mount.riding = true; mount.horse = { H, pos: V(), yaw: 0, speed: 0, state: 'ridden', stamina: 100 };
  const parts = []; rig.root.traverse((o) => { if (o.isSkinnedMesh) parts.push(o.name); });
  return { height: +rig.height.toFixed(3), cm: c.height_cm, horse: +H.height.toFixed(3), parts: parts.length };
}
// one frame at a gait: the horse's clip, the seat, the pose, as hero.js does it (a jump: the horse pitched and off the ground)
function step(after, gait, dt = 0.05) {
  fake += dt * 1000; clock += dt; const x = mount.horse; x.speed = SPEED[gait]; mount.gait = GAIT[gait];
  animateHorse(H, x.speed, dt); H.o.position.copy(x.pos); H.o.rotation.set(gait === 'gallop' ? Math.sin(performance.now() / 95) * 0.035 : 0, x.yaw, 0);
  if (gait === 'jump') { const k = (clock % 0.9) / 0.9; x.pos.y = Math.sin(k * Math.PI) * 0.6; H.o.position.y = x.pos.y; } else x.pos.y = 0;
  const seat = mount.seat();
  if (!after && !mount.transit) seat.pos.set(x.pos.x, x.pos.y + H.height * 0.6 - rig.height * 0.53 + (x.speed > 2.5 ? Math.abs(Math.sin(performance.now() / (gait === 'gallop' ? 95 : 160))) * 0.05 : 0), x.pos.z - 0.12);   // (as it was until 22 December)
  obj.position.copy(seat.pos); obj.rotation.y = seat.yaw;
  const m = after ? MOVES[seat.pose] : window.lab.oldPose; pose(rig, 0, 0, 0); wearRiding(rig, after && seat.saddle ? seat.saddle : null, MOVES.ride.legs);
  applyPose(rig, obj, after && seat.astride < 1 ? astride(seat.astride) : m);
  if (after && seat.saddle) swayRiding(rig, x.speed, performance.now() / 1000);
  scene.updateMatrixWorld(true);
}
const settle = (after, gait) => { for (let i = 0; i < 14; i++) step(after, gait); };

// ---- measuring: the horse's body as a solid (its first mesh, posed on the CPU)
function horseSolid() {
  const list = []; H.o.traverse((o) => { if (o.isSkinnedMesh && o.visible && !/_LOD1/.test(o.name) && !/_LOD1/.test(o.parent.name) && !/hair/.test(o.material.name)) list.push(o); });
  const pos = [], idx = []; const v = V();
  for (const o of list) { const base = pos.length / 3, n = o.geometry.attributes.position.count; for (let i = 0; i < n; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); } const I = o.geometry.index.array; for (let i = 0; i < I.length; i++) idx.push(I[i] + base); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const bvh = new MeshBVH(g); const ray = new THREE.Ray(); const dirs = [V(0.31, 0.9, 0.3).normalize(), V(-0.93, 0.21, 0.3).normalize(), V(0.88, -0.3, 0.35).normalize()];
  const hit = {}; const box = new THREE.Box3().setFromBufferAttribute(g.attributes.position);
  // inside: the ray's crossings are odd in two of three directions; deep: how far from the skin (m)
  return { pos, dist(p) { bvh.closestPointToPoint(p, hit); return hit.distance; }, inside(p) { if (!box.containsPoint(p)) return 0; let k = 0; for (const d of dirs) { ray.origin.copy(p); ray.direction.copy(d); if (bvh.raycast(ray, THREE.DoubleSide).length % 2) k++; } if (k < 2) return 0; bvh.closestPointToPoint(p, hit); return hit.distance; },
    top(x, z) { ray.origin.set(x, 3, z); ray.direction.set(0, -1, 0); const r = bvh.raycastFirst(ray, THREE.DoubleSide); return r ? 3 - r.distance : null; },
    belly(z) { let y = 9; ray.origin.set(0, 0, z); ray.direction.set(0, 1, 0); const r = bvh.raycastFirst(ray, THREE.DoubleSide); if (r) y = r.distance; return y; } };
}
const CLOTH = /^(dhoti|skirt|sari|antariya)/i;
function clothPoints(name = CLOTH) {
  const out = []; const v = V();
  rig.root.traverse((o) => { if (!o.isSkinnedMesh || !name.test(o.name)) return; const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i++) out.push(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).clone()); });
  return out;
}
const YB = V();
function measure(after, gait) {
  settle(after, gait);
  let inside = 0, n = 0, deep = 0, low = 9, belly = 9, body = 0, bn = 0; const seatErr = [];
  for (let k = 0; k < (gait === 'stand' ? 1 : 5); k++) {
    step(after, gait, 0.11); const S = horseSolid();
    const pts = clothPoints(); for (const p of pts) { n++; const d = S.inside(p); if (d > 0.004) { inside++; deep = Math.max(deep, d); } low = Math.min(low, p.y - mount.horse.pos.y); }
    belly = Math.min(belly, S.belly(obj.position.z) - mount.horse.pos.y);
    // the legs' skin inside the horse, and the seat: the lowest point of the pelvis over the horse's back there
    const skin = clothPoints(/^mb_/); const hips = rig.bones['DEF-thigh.L'].getWorldPosition(YB).clone(), hy = hips.y; let gap = 9;
    for (const p of skin) { if (p.y > hy + 0.02 || p.y < hy - 0.7) continue; bn++; if (S.inside(p) > 0.01) body++; if (Math.abs(p.x) < 0.05 && Math.abs(p.z - hips.z) < 0.09) { const t = S.top(p.x, p.z); if (t !== null) gap = Math.min(gap, p.y - t); } }
    seatErr.push(gap * 100);
  }
  return { cloth_in_pct: +(100 * inside / n).toFixed(1), deepest_cm: +(deep * 100).toFixed(1), hem_over_belly_cm: +((low - belly) * 100).toFixed(1), legs_in_pct: +(100 * body / bn).toFixed(1), bare_thigh_pct: bare(), seat_cm: seatErr.map((x) => +x.toFixed(1)) };
}
// the thighs' skin that no cloth covers (looking from outside toward the bone), as a share: nobody rides with bare thighs
function bare(where) {
  const spots = [];
  const pos = [], idx = [], v = V(); rig.root.traverse((o) => { if (!o.isSkinnedMesh || !/^(dhoti|skirt|sari|antariya|waist|belt)/i.test(o.name)) return; const b = pos.length / 3, n = o.geometry.attributes.position.count; for (let i = 0; i < n; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); } for (const i of o.geometry.index.array) idx.push(i + b); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const bvh = new MeshBVH(g), ray = new THREE.Ray();
  const S = horseSolid(), skin = clothPoints(/^mb_/), B = (n) => rig.bones[n].getWorldPosition(V()); let n = 0, open = 0;
  for (const s of ['L', 'R']) { const a = B('DEF-thigh.' + s), k = B('DEF-shin.' + s), d = k.clone().sub(a), len = d.length(); d.divideScalar(len);
    for (const p of skin) { if ((p.x > 0) !== (s === 'L')) continue; const e = p.clone().sub(a), t = e.dot(d); if (t < len * 0.08 || t > len * 0.92) continue; e.addScaledVector(d, -t); if (e.length() > 0.14) continue; e.normalize(); if (S.inside(p) > 0) continue; n++; ray.origin.copy(p).addScaledVector(e, -0.0005); ray.direction.copy(e); const r = bvh.raycastFirst(ray, THREE.DoubleSide); if (!r) { const q = p.clone().addScaledVector(e, 0.25); if (S.inside(q) > 0) n--; else { open++; if (where) spots.push([s, +(t / len).toFixed(2), ...p.toArray().map((x) => +x.toFixed(2)), ...e.toArray().map((x) => +x.toFixed(1))]); } } } }
  if (where) return spots;
  return n ? +(100 * open / n).toFixed(1) : 0;
}
const VIEW = { rump: [-1.2, 1.0, -1.4], chest: [0.9, 0.5, 1.3], croup: [0.7, 0.9, -1.5], top: [0.1, 1.9, -0.6], left: [3.9, 0.3, 0.0], right: [-3.9, 0.3, 0], front: [1.5, 0.7, 3.5], back: [-1.4, 0.7, -3.5], close: [1.7, 0.35, 0.9], closeb: [1.6, 0.6, -1.1], high: [2.2, 2.4, 1.6], low: [2.4, -0.75, 0.9] };
function show(after, view, gait = 'stand') {
  settle(after, gait); const c = V(0, (view === 'chest' ? 1.75 : /close|croup|top|rump/.test(view) ? 1.4 : 1.25) + mount.horse.pos.y, 0.05), d = VIEW[view]; cam.position.copy(c).add(V(...d)); cam.lookAt(c); renderer.render(scene, cam); return renderer.info.render.calls;
}
// the same body off the horse: on the car (drive), on a seat 44 cm high (sit) or on his feet (stand), as the game puts him
const seatBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.44, 1.9), new THREE.MeshStandardMaterial({ color: 0x7a5a38 })); seatBox.position.y = 0.22; let car = null;
function stage(kind, view) {
  H.o.visible = false; if (!car) { car = makeChariot().g; scene.add(car); } scene.add(seatBox); car.visible = kind === 'drive'; seatBox.visible = kind === 'sit';
  setClip(rig, kind === 'sit' ? 'sit_cross' : 'idle'); wearRiding(rig, null);
  for (let i = 0; i < 30; i++) { fake += 50; obj.rotation.y = 0; obj.position.set(0, kind === 'drive' ? CHARIOT.deck + 0.04 : kind === 'sit' ? 0.44 : 0, kind === 'drive' ? 0.05 : kind === 'sit' ? 0.2 : 0); pose(rig, 0, 0, 0.05); if (kind === 'drive') applyPose(rig, obj, MOVES.drive); }
  scene.updateMatrixWorld(true); const c = V(0, 1.1, 0), d = VIEW[view]; cam.position.copy(c).add(V(...d)); cam.lookAt(c); renderer.render(scene, cam);
  if (kind !== 'drive') { car.visible = false; } H.o.visible = true; setClip(rig, null);
}
// getting on (mount.js: 0.45 s from the ground beside the horse) and off again: the share of bare thigh on the way, the
// meshes back in their own corners after it, and what the second set of corners weighs
function onAndOff() {
  settle(false, 'stand'); const bareGoing = []; mount.transit = { t: 0, dur: 0.45, from: V(1.1, 0, 0) };
  for (let k = 0; k <= 4; k++) { mount.transit.t = 0.45 * k / 4; mount.transit.dur = 0.45; step(true, 'stand', 0.01); bareGoing.push(bare()); } mount.transit = null; step(true, 'stand');
  const G = rig.garment, laid = G.filter((g) => g.o.geometry !== g.own).length; let bytes = 0; for (const g of G) if (g.o.geometry !== g.own) for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) bytes += g.o.geometry.attributes[k].array.byteLength;
  const shared = G.every((g) => g.o.geometry === g.own || (g.o.geometry.index.count <= g.own.index.count && g.o.geometry.attributes.color === g.own.attributes.color && (g.o.geometry.index !== g.own.index || g.o.geometry.attributes.uv === g.own.attributes.uv)));
  wearRiding(rig, null); return { meshes: G.length, laid, back: G.every((g) => g.o.geometry === g.own), shared, kb: Math.round(bytes / 1024), bareGoing };
}
function way(k, eye) { mount.transit = { t: 0.45 * k, dur: 0.45, from: V(1.1, 0, 0) }; step(true, 'stand', 0.01); mount.transit = null; cam.position.set(...eye); cam.lookAt(0.6, 1, 0); renderer.render(scene, cam); }
// the edges of the laid cloth, a hand under the hips and lower: one hem all round is one line; every tear is another
function tears() {
  let most = 0; for (const { o, own } of rig.garment) {
    if (!o.visible || o.geometry === own) continue; const g = o.geometry, I = g.index.array, n = g.attributes.position.count, cloth = o.skeleton.bones.map((b) => /^skirt_/.test((b.userData && b.userData.name) || b.name)), si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const y0 = rig.bones['DEF-thigh.L'].getWorldPosition(V()).y - 0.1, id = new Int32Array(n), at = new Map(), v = V(), low = new Uint8Array(n), hang = new Uint8Array(n);
    const spine = o.skeleton.bones.findIndex((b) => /^DEF-spine$/.test((b.userData && b.userData.name) || b.name));
    for (let i = 0; i < n; i++) { let w = 0; for (let k = 0; k < 4; k++) if (cloth[si.getComponent(i, k)] || si.getComponent(i, k) === spine) w += sw.getComponent(i, k); hang[i] = w > 0.98 ? 1 : 0; o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); low[i] = v.y < y0 ? 1 : 0; const key = [v.x, v.y, v.z].map((x) => Math.round(x * 2000)).join(); if (!at.has(key)) at.set(key, i); id[i] = at.get(key); }
    const E = new Map(); for (let t = 0; t < I.length; t += 3) { if (!hang[I[t]] || !hang[I[t + 1]] || !hang[I[t + 2]]) continue; for (let e = 0; e < 3; e++) { const a = id[I[t + e]], b = id[I[t + ((e + 1) % 3)]]; if (a === b) continue; const k = a < b ? a * n + b : b * n + a; E.set(k, (E.get(k) || 0) + 1); } }
    const up = new Map(), root = (x) => { while (up.get(x) !== x) x = up.get(x); return x; }; for (const [k, c] of E) if (c === 1) { const a = Math.floor(k / n), b = k % n; if (!low[a] || !low[b]) continue; for (const x of [a, b]) if (!up.has(x)) up.set(x, x); up.set(root(a), root(b)); }
    most = Math.max(most, new Set([...up.keys()].map(root)).size);
  } return most;
}
// behind the rider: how far the cloth stands off the horse (cm: the most, and the mean), over its back and its flanks
function standOff(where) {
  const S = horseSolid(), z0 = rig.bones['DEF-thigh.L'].getWorldPosition(V()).z - 0.14, v = V(), out = []; let most = 0, sum = 0, n = 0;
  for (const { o, own } of rig.garment) { if (!o.visible || o.geometry === own) continue; const I = o.geometry.index.array, si = o.geometry.attributes.skinIndex, sk = o.skeleton.bones.map((b) => /^skirt_|^DEF-spine$/.test((b.userData && b.userData.name) || b.name)); for (const i of new Set(I)) { if (!sk[si.getX(i)]) continue; o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); if (v.z > z0) continue; const d = S.dist(v) * 100; n++; sum += d; most = Math.max(most, d); if (where) out.push([d, v.x, v.y, v.z].map((x) => +x.toFixed(2))); } }
  return where ? out.sort((a, b) => b[0] - a[0]).slice(0, where) : { most: +most.toFixed(1), mean: +(sum / Math.max(1, n)).toFixed(1) };
}
// another rider than the hero: his clothes are laid a slice a frame; how many frames, and the longest slice
async function slices() { rig.isHero = false; let n = 0; step(true, 'stand'); while (rig.garment.every((g) => g.o.geometry === g.own) && n < 300) { await new Promise((r) => setTimeout(r, 8)); step(true, 'stand'); n++; } rig.isHero = true; wearRiding(rig, null); const c = layCost(); return { frames: n, all_ms: +c.last.toFixed(1), longest_ms: +c.slice.toFixed(1) }; }
// what it costs: the laying (once a body), and a frame of the rider with and without it (draw calls, triangles)
function cost(id) {
  const c = layCost(), f = (after) => { settle(after, 'walk'); cam.position.set(3.9, 1.6, 0); cam.lookAt(0, 1.3, 0); renderer.render(scene, cam); return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; };
  const t = (after) => { settle(after, 'walk'); const s = rig.garment && after ? MOVES.ride.legs : null, sd = mount.seat().saddle, t0 = oldNow(); for (let i = 0; i < 2000; i++) { wearRiding(rig, s ? sd : null, s); if (s) { swayRiding(rig, 5, i); unpose(rig); } } return +((oldNow() - t0) / 2000).toFixed(4); };
  return { lay_ms: +c.last.toFixed(1), most_ms: +c.ms.toFixed(1), made: c.made, before: f(false), after: f(true), frame_ms: t(true) };
}
window.lab = { slices, tears, standOff, far: (on) => { if (!rig.far) return null; for (const o of rig.far.hide) o.visible = !on; rig.far.mesh.visible = on; for (let i = 0; i < 40; i++) step(true, 'stand', 0.05); renderer.render(scene, cam); return rig.far.mesh.geometry.index.count / 3; }, clip: (n) => { setClip(rig, n || null); for (let i = 0; i < 40; i++) step(true, 'stand', 0.05); }, saddleOf, sitOn, wearRiding, applyPose, pose, get obj() { return obj; }, loadHorse, GLTF: gltfLoader, way, onAndOff, cost, stage, bare, oldPose: { ...MOVES.ride, legs: [0.4, -0.25, 0.9, 0.12, -1, 0.05, 1] }, layCost, load, solid: horseSolid, pts: clothPoints, measure, show, step, THREE, get rig() { return rig; }, get H() { return H; }, scene, cam, renderer };
