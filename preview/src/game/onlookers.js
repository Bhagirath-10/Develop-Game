// People who only watch: the benches of the arena, the men round a dice mat, a street full of citizens.  A living person of the
// game costs one draw or more and is moved every frame; a hundred of them no phone can pay.  Here the game's own built people
// are taken once each, sat down or stood up in the pose of an act (acting_acts.js), and what they look like then is kept as plain
// corners with the colours of their clothes: about a thousand triangles a person (o.tris).  Every seat gets one of these figures, turned,
// a little taller or shorter, its clothes lighter or darker, and all of them are one mesh and one draw (a crowd that cheers:
// a few, each hopping in its own time).  Meant for 6 m and further; those the player speaks to stay living people.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { applyPose } from './player/body.js';
import { ACTS } from './acting_acts.js';
import { farBody, releaseBody } from '../people.js';
import { townWalkers } from './cast.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gltfLoader } from '../gltf.js';
import { makeHorse } from './player/mount.js';
import { RQ } from '../render/quality.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const kept = new Map();                 // body + act + size -> the figure, or its promise

// the acts of a figure: the clip, its moment (s) and the pose over it
const poseOf = (act, k) => {
  const a = ACTS[act] || ACTS.idle, p = a.pose, keys = p && p.keys;
  return { clip: a.clip || 'idle', pose: keys ? keys[k % keys.length][1] : p || null, t: 0.4 + k * 0.9 };
};
// The head is a small part of a body, so the few triangles went to the cloth and the head shrank to a needle: for the count alone it is three times as big
function bigHead(rig, P) {
  let b = null; rig.root.traverse((o) => { if (o.isBone && o.name.replace(/\W/g, '') === 'DEFspine006') b = o; }); if (!b) return P;
  const c = b.getWorldPosition(V()), Q = P.slice(); c.y += 0.08;
  for (let i = 0; i < Q.length; i += 3) { const x = P[i] - c.x, y = P[i + 1] - c.y, z = P[i + 2] - c.z; if (x * x + y * y + z * z < 0.05) { Q[i] += x * 2; Q[i + 1] += y * 2; Q[i + 2] += z * 2; } }
  return Q;
}
// (held: a spear or a herdsman's staff in his right hand, company.js; upright, its foot on the ground)
async function figure(g, ch, act, k, tris, held = '') {
  const key = `${ch.id}|${act}|${k}|${tris}|${held}`; if (kept.has(key)) return kept.get(key);
  const made = (async () => {
    const rig = await g.c.loadCharacter(g.c.base + ch.glb, ch.colours);
    const own = !(rig.far && !RQ.low), mesh = own ? ((await farBody(rig.root, true)) || {}).mesh : rig.far.mesh; if (!mesh) return null;
    const hold = new THREE.Group(); hold.add(rig.root); rig.root.position.y = -rig.footY;
    const w = poseOf(act, k), A = rig.anim, clip = A && (A.by[w.clip] || A.by.idle);
    if (clip) { A.mixer.stopAllAction(); const a = A.mixer.clipAction(clip); a.reset().play(); a.setEffectiveWeight(1); A.mixer.update(w.t % Math.max(0.1, clip.duration)); }
    hold.updateMatrixWorld(true);
    if (w.pose) applyPose(rig, hold, w.pose);
    hold.updateMatrixWorld(true); mesh.skeleton.update();
    const pos = mesh.geometry.attributes.position, n = pos.count, P = new Float32Array(n * 3), v = V();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); mesh.applyBoneTransform(i, v); v.applyMatrix4(mesh.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
    const G = mesh.geometry.userData; let ix = new Uint32Array([...mesh.geometry.index.array, ...(G.aside || [])]);          // (aside: his beard, which is only painted on the simple body)
    if (ix.length / 3 > tris) { try { await MeshoptSimplifier.ready; const [l] = MeshoptSimplifier.simplify(ix, bigHead(rig, P), 3, tris * 3, 0.03, []); if (l && l.length >= 300) ix = l; } catch { /* whole */ } }
    // only the corners that are left, and their colours
    // (a head with a picture has the skin's colour in all its corners, his hair too: here there is no picture, so every part has its own)
    const C = mesh.geometry.attributes.color.clone(), at = new Map(), p2 = [], c2 = [], i2 = [];
    for (const r of G.runs || []) if (r.head && !r.sight) for (let i = r.v0; i < r.v1; i++) C.setXYZ(i, r.c[0], r.c[1], r.c[2]); else if (r.head) for (let i = r.v0, k = 0; i < r.v1; i++, k += 3) C.setXYZ(i, r.sight[k], r.sight[k + 1], r.sight[k + 2]);
    for (const i of ix) { let q = at.get(i); if (q === undefined) { q = at.size; at.set(i, q); p2.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); c2.push(C.getX(i), C.getY(i), C.getZ(i)); } i2.push(q); }
    if (held) {
      const b = rig.bones && (rig.bones.socket_hand_R || rig.bones['DEF-hand.R']); if (b) {
        const h = b.getWorldPosition(V()), H = held === 'spear' ? 2.15 : 1.6, pole = (geo, y, c) => { const col = new THREE.Color(c), a = geo.attributes.position, o = p2.length / 3; for (let i = 0; i < a.count; i++) { p2.push(a.getX(i) + h.x, a.getY(i) + y, a.getZ(i) + h.z); c2.push(col.r, col.g, col.b); } for (const i of geo.index.array) i2.push(i + o); };
        pole(new THREE.CylinderGeometry(0.014, 0.016, H, 5, 1), H / 2, 0x6b4a2c); if (held === 'spear') pole(new THREE.ConeGeometry(0.03, 0.24, 4), H + 0.12, 0x8c9096);
      }
    }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); f.setIndex(i2); f.computeVertexNormals();
    if (own) { mesh.removeFromParent(); mesh.geometry.dispose(); } releaseBody(rig);
    return { p: p2, n: f.attributes.normal.array, c: c2, i: i2 };
  })();
  kept.set(key, made); made.then((f) => { if (f) kept.set(key, f); else kept.delete(key); }, () => kept.delete(key));
  return made;
}

// One of a great crowd (the stands of the arena, a race): a person of our own few shapes, not a cut-down body - a body with
// its layers of cloth falls to splinters at two hundred triangles, these shapes stay whole when the hero walks past the front row.
// k: which one (skin, cloth, turban, beard, shawl); near: the front rows (about 330 triangles, the others about 170)
const SKINS = [0x5a3420, 0x6e4329, 0x7d4f33, 0x8d5f3f], CLOTHS = [0xe6dcc4, 0xd9cdb0, 0x9c2f22, 0xb8862f, 0x2f4a6e, 0x55692f, 0x8a4a5e, 0xc97a3a];
const plain = new Map();
function crowdFigure(act, k, near) {
  const key = `${act}|${k}|${near}`; if (plain.has(key)) return plain.get(key);
  const P = [], M = Math.PI, sit = act === 'sit', up = act === 'cheer', skin = SKINS[k % 4], A = CLOTHS[(k * 3 + 1) % 8], B = CLOTHS[(k * 5 + 2) % 8], woman = k % 3 === 1, h = sit ? 0 : 0.78;
  const add = (g, c, x = 0, y = 0, z = 0) => { g.translate(x, y + h, z); const n = g.attributes.position.count, q = new THREE.Color(c), C = new Float32Array(n * 3); for (let i = 0; i < n; i++) { C[i * 3] = q.r; C[i * 3 + 1] = q.g; C[i * 3 + 2] = q.b; } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.deleteAttribute('uv'); P.push(g); };
  // a limb from a to b
  const limb = (a, b, r0, r1, c) => { const d = V(...b).sub(V(...a)), g = new THREE.CylinderGeometry(r1, r0, d.length(), near ? 6 : 4, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); add(g, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
  const n = near ? 9 : 6;
  if (sit) {       // the folded legs under the cloth, the knees out to the sides
    add(new THREE.SphereGeometry(1, n, near ? 3 : 2, 0, M * 2, 0, M / 2).scale(0.37, 0.2, 0.29), A, 0, 0, 0.09);
    if (near) for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.115, 6, 4).scale(1.15, 0.85, 1.2), A, s * 0.27, 0.09, 0.13);
  } else { add(new THREE.CylinderGeometry(0.155, woman ? 0.27 : 0.2, 0.8, n, 1, true).scale(1, 1, 0.78), A, 0, -0.36, 0); for (const s of [-1, 1]) if (near) add(new THREE.BoxGeometry(0.08, 0.06, 0.2), skin, s * 0.09, -0.75, 0.06); }
  // the trunk, wider at the shoulders; the cloth over one shoulder, or all round (a woman's)
  const trunk = woman ? B : skin; add(new THREE.CylinderGeometry(woman ? 0.17 : 0.195, 0.145, 0.42, n, 1, true).scale(1, 1, 0.62), trunk, 0, 0.27, 0); add(new THREE.SphereGeometry(1, n, 2, 0, M * 2, 0, M / 2).scale(woman ? 0.17 : 0.195, 0.085, 0.121), trunk, 0, 0.48, 0);
  add(new THREE.CylinderGeometry(0.155, 0.16, 0.07, n, 1, true).scale(1, 1, 0.68), B, 0, 0.075, 0);
  if (!woman && k % 2 === 0) { add(new THREE.CylinderGeometry(0.21, 0.165, 0.5, near ? 6 : 3, 1, true, k % 4 ? 0.2 : M + 0.2, M * 0.8).scale(1, 1, 0.68).rotateZ(k % 4 ? 0.1 : -0.1), B, 0, 0.29, 0); }
  // neck, head, hair or turban, beard
  if (near) add(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 6, 1, true), skin, 0, 0.58, 0);
  add(new THREE.SphereGeometry(1, near ? 8 : 6, near ? 6 : 4).scale(0.087, 0.122, 0.102), skin, 0, 0.715, 0.012);
  if (woman) add(new THREE.SphereGeometry(1, near ? 8 : 6, near ? 4 : 3, 0, M * 2, 0, M * 0.72).scale(0.112, 0.15, 0.115).rotateX(-0.5), k % 2 ? B : 0x17100c, 0, 0.715, -0.02);
  else if (k % 4 === 3) add(new THREE.SphereGeometry(1, near ? 8 : 6, 3, 0, M * 2, 0, M * 0.6).scale(0.1, 0.135, 0.114).rotateX(-0.45), 0x17100c, 0, 0.72, -0.004);
  else { add(new THREE.SphereGeometry(1, near ? 9 : 6, near ? 4 : 3).scale(0.135, 0.075, 0.14), CLOTHS[(k * 7 + 2) % 8], 0, 0.8, -0.005); }
  if (!woman && k % 3 === 0) add(new THREE.SphereGeometry(1, 6, near ? 3 : 2).scale(0.062, 0.075, 0.05), k % 2 ? 0x17100c : 0x9a948a, 0, 0.625, 0.075);
  // the arms: on the knees, up in the air, or folded before him; one arm is bare
  for (const s of [-1, 1]) {
    const S0 = [s * 0.2, 0.46, 0], E = up ? [s * 0.31, 0.66 + (k % 2) * 0.05, 0.08] : sit ? [s * 0.29, 0.25, 0.06] : [s * 0.25, 0.22, 0.02], H = up ? [s * (0.2 + (k % 3) * 0.05), 0.93, 0.13] : sit ? [s * 0.23, 0.17, 0.27] : [s * 0.04, 0.23, 0.19];
    limb(S0, E, 0.05, 0.042, woman ? B : skin); limb(E, H, 0.042, 0.03, skin); if (near) add(new THREE.OctahedronGeometry(0.048), skin, ...H);
  }
  const g = mergeGeometries(P.map((q) => (q.index ? q : q.setIndex([...Array(q.attributes.position.count).keys()]))), false);
  const f = { p: [...g.attributes.position.array], n: g.attributes.normal.array, c: [...g.attributes.color.array], i: [...g.index.array] }; plain.set(key, f); return f;
}

// seats: [{ x, y, z, yaw, act, s, woman }] (metres of the group; woman: a woman's body, false: a man's, else as it comes); o: { tris a person, bodies (how many different ones), hop (they cheer), turns (one after the other, no two alike side by side) }
// plain: a great crowd, of our own shapes (crowdFigure)
// Fills the group when the figures are there.  mat: the plain painted material (prop_plain.js)
export { crowdFigure };
export async function onlookers(g, group, seats, mat, o = {}) {
  const list = townWalkers(g.manifest, g.c.hero.c, 40) || g.manifest.characters.filter((c) => c.id !== g.c.hero.c.id);
  const here = list.filter((c) => !g.c.bodyHere || g.c.bodyHere(c.id)), many = o.bodies || 5;
  // (spread over the list: men and women, old and young, not the first five)
  const step = Math.max(1, here.length / many), who = []; for (let i = 0; i < here.length && who.length < many; i += step) who.push(here[Math.floor(i)]);
  if (!who.length) return 0;
  // (woman may also be a pattern: only bodies whose name fits, the brahmins at the feast had a guard's spear and quiver)
  const kin = (w) => { if (w instanceof RegExp) { const l = g.manifest.characters.filter((c) => w.test(c.id) && c.id !== g.c.hero.c.id && (!g.c.bodyHere || g.c.bodyHere(c.id))).slice(0, 3); if (l.length) return l; w = false; } const l = w === undefined ? who : here.filter((c) => (c.sex === 'female') === w).slice(0, 3); return l.length ? l : who; };
  // (a great crowd: a mesh for every side of the field, so that those behind the player are not drawn; each side cheers in its own time)
  const N = o.sides || (o.hop ? 2 : 1), side = (s, j) => (o.sides ? Math.floor((Math.atan2(s.x, s.z) / (Math.PI * 2) + 1) * N) % N : j % N);
  const parts = Array.from({ length: N }, () => ({ p: [], n: [], c: [], i: [], b: 0, who: [] }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = V(); let sat = 0;
  for (const [j, s] of seats.entries()) {
    let f = null; const r = Math.abs(Math.sin(j * 91.7 + 3)); 
    if (o.plain) f = crowdFigure(s.act, Math.floor(r * 997) % 24, !!(s.near || o.near));
    else try { const l = kin(s.woman); f = await figure(g, l[o.turns ? j % l.length : Math.floor(r * 997) % l.length], s.act, j % 2, o.tris || 1100, s.held); } catch { f = null; }
    if (group.userData.gone) return 0;
    if (!f) continue;
    const T = parts[side(s, j)], k = 0.8 + 0.28 * Math.abs(Math.sin(j * 37.1)), size = (s.s || 1) * (0.95 + 0.09 * Math.abs(Math.sin(j * 17.3)));
    m.compose(V(s.x, s.y || 0, s.z), q.setFromAxisAngle(UP, s.yaw), V(size, size, size));
    for (let i = 0; i < f.p.length; i += 3) {
      v.set(f.p[i], f.p[i + 1], f.p[i + 2]).applyMatrix4(m); T.p.push(v.x, v.y, v.z);
      v.set(f.n[i], f.n[i + 1], f.n[i + 2]).applyQuaternion(q); T.n.push(v.x, v.y, v.z); T.c.push(f.c[i] * k, f.c[i + 1] * k, f.c[i + 2] * k);
    }
    T.who.push([j, T.i.length, T.i.length + f.i.length]);          // (where each of them is in the mesh: company.js leaves out who stands before the lens)
    for (const i of f.i) T.i.push(i + T.b); T.b += f.p.length / 3; sat++;
  }
  parts.forEach((T, j) => {
    if (!T.i.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(T.n, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(T.c, 3)); geo.setIndex(T.i);
    const x = new THREE.Mesh(geo, mat); x.name = 'onlookers'; x.userData.who = T.who; x.castShadow = false; x.receiveShadow = true; group.add(x);
    // (only while it is drawn: a crowd out of the picture costs nothing)
    if (o.hop) x.onBeforeRender = () => { const t = performance.now() / 1000; x.position.y = 0.05 * Math.max(0, Math.sin(t * 5.2 + j * 2.1)) * (0.5 + 0.5 * Math.sin(t * 0.7 + j)); };
  });
  return sat;
}

// standing animals of a stable or a camp: the built horse, ox or cow taken once in the pose of a moment and laid down as many times as
// wanted in one mesh of its own material (a living one is a skinned body and a mixer each).  list: [{ kind, x, y, z, yaw, t }]
const still = new Map();
async function stillBeast(g, kind, t) {
  const key = `${kind}|${t}`; if (still.has(key)) return still.get(key);
  const made = (async () => {
    const have = g.world.animals && g.world.animals.src && g.world.animals.src.get(kind), a = have ? have.g : await gltfLoader().loadAsync(`${g.c.base}animals/${kind}.glb`), H = makeHorse(a);
    const all = []; H.o.traverse((c) => { if (c.isMesh) all.push(c); }); const far = all.filter((c) => /_LOD1(_\d+)?$/.test(c.name)), use = far.length ? far : all;
    if (H.acts.graze && H.acts.idle) { H.acts.graze.setEffectiveWeight(t % 2); H.acts.idle.setEffectiveWeight(1 - (t % 2)); }
    H.mixer.update(0.4 + t * 1.1); H.o.updateMatrixWorld(true);
    return use.map((m) => {
      if (m.skeleton) m.skeleton.update(); const s = m.geometry, n = s.attributes.position.count, P = new Float32Array(n * 3), v = V();
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(s.attributes.position, i); if (m.isSkinnedMesh) m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); for (const k of ['uv', 'color']) if (s.attributes[k]) q.setAttribute(k, s.attributes[k].clone());
      if (s.index) q.setIndex(s.index.clone()); q.computeVertexNormals(); return { q, mat: m.material };
    });
  })();
  still.set(key, made); made.catch(() => still.delete(key)); return made;
}
export async function beasts(g, group, list) {
  const bins = new Map();
  for (const b of list) for (const [i, piece] of (await stillBeast(g, b.kind, b.t || 0)).entries()) {
    if (RQ.phone && b.kind !== 'horse' && /hair/.test(piece.mat.name || '')) continue;       // (the tuft of a cow's tail would be a draw of its own; a horse keeps his mane)
    const k = b.kind + i; if (!bins.has(k)) bins.set(k, { mat: piece.mat, list: [] });
    bins.get(k).list.push(piece.q.clone().applyMatrix4(new THREE.Matrix4().compose(V(b.x, b.y, b.z), new THREE.Quaternion().setFromAxisAngle(UP, b.yaw), V(1, 1, 1))));
  }
  if (group.userData.gone) return;
  for (const { mat, list: L } of bins.values()) { const geo = mergeGeometries(L, false); if (!geo) continue; const m = new THREE.Mesh(geo, mat); m.name = 'set_beasts'; m.receiveShadow = true; group.add(m); }
}
