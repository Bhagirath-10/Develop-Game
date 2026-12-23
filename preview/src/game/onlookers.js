// People who only watch: the benches of the arena, the men round a dice mat, a street full of citizens.  A living person of the
// game costs one draw or more and is moved every frame; a hundred of them no phone can pay.  Here the game's own built people
// are taken once each, sat down or stood up in the pose of an act (acting_acts.js), and what they look like then is kept as plain
// corners with the colours of their clothes: a few hundred triangles a person.  Every seat gets one of these figures, turned,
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
async function figure(g, ch, act, k, tris) {
  const key = `${ch.id}|${act}|${k}|${tris}`; if (kept.has(key)) return kept.get(key);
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
    let ix = new Uint32Array(mesh.geometry.index.array);
    if (ix.length / 3 > tris) { try { await MeshoptSimplifier.ready; const [l] = MeshoptSimplifier.simplify(ix, P, 3, tris * 3, tris < 300 ? 0.16 : 0.06, []); if (l && l.length >= 300) ix = l; } catch { /* whole */ } }
    // only the corners that are left, and their colours
    const C = mesh.geometry.attributes.color, at = new Map(), p2 = [], c2 = [], i2 = [];
    for (const i of ix) { let q = at.get(i); if (q === undefined) { q = at.size; at.set(i, q); p2.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); c2.push(C.getX(i), C.getY(i), C.getZ(i)); } i2.push(q); }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); f.setIndex(i2); f.computeVertexNormals();
    if (own) { mesh.removeFromParent(); mesh.geometry.dispose(); } releaseBody(rig);
    return { p: p2, n: f.attributes.normal.array, c: c2, i: i2 };
  })();
  kept.set(key, made); made.then((f) => { if (f) kept.set(key, f); else kept.delete(key); }, () => kept.delete(key));
  return made;
}

// seats: [{ x, y, z, yaw, act, s }] (metres of the group); o: { tris a person, bodies (how many different ones), hop (they cheer) }
// Fills the group when the figures are there.  mat: the plain painted material (prop_plain.js)
export async function onlookers(g, group, seats, mat, o = {}) {
  const list = townWalkers(g.manifest, g.c.hero.c, 40) || g.manifest.characters.filter((c) => c.id !== g.c.hero.c.id);
  const here = list.filter((c) => !g.c.bodyHere || g.c.bodyHere(c.id)), many = o.bodies || 5;
  // (spread over the list: men and women, old and young, not the first five)
  const step = Math.max(1, here.length / many), who = []; for (let i = 0; i < here.length && who.length < many; i += step) who.push(here[Math.floor(i)]);
  if (!who.length) return 0;
  // (a great crowd: a mesh for every side of the field, so that those behind the player are not drawn; each side cheers in its own time)
  const N = o.sides || (o.hop ? 2 : 1), side = (s, j) => (o.sides ? Math.floor((Math.atan2(s.x, s.z) / (Math.PI * 2) + 1) * N) % N : j % N);
  const parts = Array.from({ length: N }, () => ({ p: [], n: [], c: [], i: [], b: 0 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = V(); let sat = 0;
  for (const [j, s] of seats.entries()) {
    let f = null; const r = Math.abs(Math.sin(j * 91.7 + 3)); 
    try { f = await figure(g, who[Math.floor(r * 997) % who.length], s.act, j % 2, s.near ? 520 : o.tris || 420); } catch { f = null; }
    if (group.userData.gone) return 0;
    if (!f) continue;
    const T = parts[side(s, j)], k = 0.8 + 0.28 * Math.abs(Math.sin(j * 37.1)), size = (s.s || 1) * (0.95 + 0.09 * Math.abs(Math.sin(j * 17.3)));
    m.compose(V(s.x, s.y || 0, s.z), q.setFromAxisAngle(UP, s.yaw), V(size, size, size));
    for (let i = 0; i < f.p.length; i += 3) {
      v.set(f.p[i], f.p[i + 1], f.p[i + 2]).applyMatrix4(m); T.p.push(v.x, v.y, v.z);
      v.set(f.n[i], f.n[i + 1], f.n[i + 2]).applyQuaternion(q); T.n.push(v.x, v.y, v.z); T.c.push(f.c[i] * k, f.c[i + 1] * k, f.c[i + 2] * k);
    }
    for (const i of f.i) T.i.push(i + T.b); T.b += f.p.length / 3; sat++;
  }
  parts.forEach((T, j) => {
    if (!T.i.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(T.n, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(T.c, 3)); geo.setIndex(T.i);
    const x = new THREE.Mesh(geo, mat); x.name = 'onlookers'; x.castShadow = false; x.receiveShadow = true; group.add(x);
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
