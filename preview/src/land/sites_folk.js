// The people and animals of the roadside scenes (sites_kit.js).  Nobody here is a living character of the game (one of those is a draw and a
// skeleton of his own): the game's own built people and animals are taken once in two moments of what they do, and each corner knows both.  The
// scene's shader (sites_live.js) carries it from the one to the other and back: the woman draws the rope, the potter's hands move, the goat lifts
// its head.  All of a scene are in its one mesh; nothing is moved by the processor.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { applyPose } from '../game/player/body.js';
import { ACTS } from '../game/acting_acts.js';
import { farBody, releaseBody } from '../people.js';
import { gltfLoader } from '../gltf.js';
import { makeHorse } from '../game/player/mount.js';
import { gaps } from '../render/perf.js';
import { RQ } from '../render/quality.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const A = (u, f, w = 1) => [...u, ...f, w], mir = (a) => [-a[0], a[1], a[2], -a[3], a[4], a[5], a[6]], both = (a) => ({ armR: a, armL: mir(a) });
// who may stand for whom: the first of these whose body is on this phone
const WHO = {
  woman: ['b_village_woman', 'b_townswoman_1', 'b_townswoman_2', 'town_water_ganga'], woman2: ['b_townswoman_1', 'b_townswoman_2', 'b_village_woman'], old_woman: ['b_old_woman', 'b_widow', 'b_village_woman'],
  girl: ['b_girl', 'b_townswoman_1'], boy: ['b_boy_small', 'town_cowherd_gopu', 'b_townsman_young'], farmer: ['b_farmer', 'b_townsman_1', 'b_townsman_2'], man: ['b_townsman_1', 'b_townsman_2', 'b_farmer'], man2: ['b_townsman_2', 'b_porter', 'b_farmer'], young: ['b_townsman_young', 'b_townsman_1'],
  old: ['b_townsman_old', 'b_gopa_old', 'b_townsman_1'], driver: ['b_driver', 'b_groom', 'b_townsman_1'], herdsman: ['b_gopa', 'town_cowherd_gopu', 'b_farmer'], priest: ['b_brahmin', 'town_priest_haridas', 'b_townsman_old'], ascetic: ['b_ascetic', 'b_brahmin', 'b_townsman_old'],
  boatman: ['b_navika', 'b_porter', 'b_townsman_1'], porter: ['b_porter', 'b_townsman_2'], soldier: ['b_padati_1', 'b_padati_2', 'b_padati_3'], soldier2: ['b_padati_2', 'b_padati_3', 'b_padati_1'], old_soldier: ['b_padati_old', 'b_padati_1'], merchant: ['b_merchant', 'b_townsman_old'],
  wrestler: ['b_malla', 'b_porter', 'b_farmer'], smith: ['town_smith_bhola', 'b_porter', 'b_farmer'], forester: ['b_fighter_forest', 'b_porter', 'b_farmer'],
};
export const bodyOf = (g, who) => { const by = (id) => g.manifest.characters.find((c) => c.id === id), here = (c) => c && c.id !== g.c.hero.c.id && (!g.c.bodyHere || g.c.bodyHere(c.id)); for (const id of WHO[who] || []) { const c = by(id); if (here(c)) return c; } return g.manifest.characters.find((c) => /^b_(town|farm|port)/.test(c.id) && here(c)) || null; };
// the moments: from acting_acts.js, and a few of our own.  [first, second, seconds from the one to the other and back]
const OWN = {
  kindle: [{ ...both(A([0.2, -0.75, 0.6], [-0.1, -0.5, 0.85])), spine: [0, 0.35, 0] }, { ...both(A([0.25, -0.65, 0.7], [-0.15, -0.3, 0.95])), spine: [0.05, 0.42, 0] }, 1.3, 'sit_cross'],
  turn_clay: [{ ...both(A([0.25, -0.7, 0.65], [-0.2, -0.35, 0.9])), spine: [0.08, 0.34, 0] }, { ...both(A([0.3, -0.62, 0.72], [-0.25, -0.1, 0.96])), spine: [-0.05, 0.28, 0] }, 1.7, 'sit_cross'],
  flute: [{ armR: A([0.35, -0.5, 0.8], [-0.35, 0.75, 0.5]), armL: A([-0.05, -0.55, 0.85], [0.55, 0.65, 0.45]), spine: [0.06, 0, 0.03] }, { armR: A([0.37, -0.46, 0.8], [-0.35, 0.78, 0.48]), armL: A([-0.02, -0.5, 0.86], [0.52, 0.7, 0.45]), spine: [-0.06, 0.02, -0.03] }, 2.8, 'idle'],
  swing: [{ ...both(A([0.42, 0.25, 0.85], [0.05, 0.9, 0.35])), legs: [0.08, -0.35, 0.95, 0, -0.75, 0.65, 0.9], spine: [0, -0.1, 0] }, { ...both(A([0.42, 0.32, 0.82], [0.05, 0.92, 0.3])), legs: [0.08, -0.45, 0.9, 0, -0.95, -0.25, 0.9], spine: [0, 0.18, 0] }, 2.6, 'idle'],
  throw_dice: [{ armR: A([0.25, -0.6, 0.75], [0.05, -0.1, 1]), spine: [0, 0.22, 0] }, { armR: A([0.3, -0.35, 0.9], [0.1, 0.65, 0.7]), spine: [0, 0.08, 0] }, 1.6, 'sit_cross'],
  fork: [{ armR: A([0.25, -0.75, 0.6], [0.2, -0.5, 0.85]), armL: A([0.05, -0.6, 0.8], [0.35, -0.5, 0.8]), spine: [-0.25, 0.4, 0] }, { armR: A([0.3, 0.05, 0.95], [0.1, 0.45, 0.9]), armL: A([0.0, -0.3, 0.95], [0.4, 0.1, 0.9]), spine: [0.2, 0.0, 0] }, 1.8, 'idle'],
  reap: [{ armR: A([0.45, -0.75, 0.45], [0.15, -0.8, 0.55]), armL: A([0.05, -0.75, 0.65], [0.1, -0.85, 0.5]), spine: [0.25, 1.05, 0] }, { armR: A([0.05, -0.75, 0.65], [-0.35, -0.75, 0.55]), armL: A([0.0, -0.75, 0.65], [0.15, -0.85, 0.5]), spine: [-0.2, 0.98, 0] }, 1.5, 'idle'],
  wring: [{ ...both(A([0.3, -0.45, 0.85], [-0.3, 0.05, 0.95])), spine: [0, 0.3, 0] }, { armR: A([0.35, -0.35, 0.85], [-0.2, 0.4, 0.9]), armL: mir(A([0.3, -0.55, 0.8], [-0.3, -0.3, 0.9])), spine: [0.08, 0.38, 0] }, 1.4, 'idle'],
  drive_off: [{ armR: A([0.5, 0.45, 0.6], [0.3, 0.95, 0.1]), spine: [-0.15, -0.05, 0] }, { armR: A([0.35, 0.1, 0.95], [0.15, 0.2, 1]), spine: [0.18, 0.12, 0] }, 1.2, 'idle'],
};
const momentsOf = (act) => {
  const o = OWN[act]; if (o) return { a: o[0], b: o[1], s: o[2], clip: o[3] };
  const x = ACTS[act] || ACTS.idle, p = x.pose, keys = p && p.keys, clip = x.clip || 'idle'; if (keys) { const k = keys.reduce((m, q) => (Math.abs(q[0] - 0.5) < Math.abs(m[0] - 0.5) ? q : m)); return { a: keys[0][1], b: k[1], s: p.period || p.s || 2.4, clip }; }
  // (one pose only: he breathes and shifts a little)
  const s = (p && p.spine) || [0, 0, 0]; return { a: p || { spine: [0.02, 0, 0] }, b: { ...(p || {}), spine: [s[0] + 0.07, s[1] + 0.035, s[2] + 0.015] }, s: 4.2, clip };
};
const LIES = new Set(['lie', 'sleep']);

const kept = new Map(), MOST = 14;           // body + act -> the figure or its promise; the oldest go
const keep = (key, make) => {
  if (kept.has(key)) { const v = kept.get(key); kept.delete(key); kept.set(key, v); return v; }
  const p = make(); kept.set(key, p); p.then((f) => { if (!f) kept.delete(key); }, () => kept.delete(key)); while (kept.size > MOST) kept.delete(kept.keys().next().value); return p;
};
export const folkKept = () => kept.size;
const q8 = (v) => Math.max(-127, Math.min(127, Math.round(v * 127)));
// a body in two moments: { p, d (from the first to the second), n, c, i, s (seconds), hands: { R: [first, second], L }, head, low }
export function figure(g, ch, act, tris) {
  return keep(`${ch.id}|${act}|${tris}`, async () => {
    const gap = gaps(5), rig = await g.c.loadCharacter(g.c.base + ch.glb, ch.colours); await gap();
    const own = !(rig.far && !RQ.low), mesh = own ? ((await farBody(rig.root, true)) || {}).mesh : rig.far.mesh; if (!mesh) return null;
    const M = momentsOf(act), hold = new THREE.Group(); hold.add(rig.root); rig.root.position.y = -rig.footY;
    const an = rig.anim, clip = an && (an.by[M.clip] || an.by.idle), pos = mesh.geometry.attributes.position, n = pos.count, P = [new Float32Array(n * 3), new Float32Array(n * 3)], hands = { R: [], L: [] }, arms = { R: [], L: [] }, head = [], v = V();
    const bone = (re) => { let b = null; rig.root.traverse((o) => { if (!b && o.isBone && re.test(o.name.replace(/\W/g, ''))) b = o; }); return b; }, hR = rig.bones['socket_hand_R'] || rig.bones['DEF-hand.R'], hL = rig.bones['socket_hand_L'] || rig.bones['DEF-hand.L'], hB = bone(/^DEFspine006$/);
    for (const k of [0, 1]) {
      if (clip) { an.mixer.stopAllAction(); const a = an.mixer.clipAction(clip); a.reset().play(); a.setEffectiveWeight(1); an.mixer.update(0); a.time = (0.3 + k * 0.45 * clip.duration) % clip.duration; an.mixer.update(0); }
      hold.updateMatrixWorld(true); const w = k ? M.b : M.a; if (w) applyPose(rig, hold, w); hold.updateMatrixWorld(true); mesh.skeleton.update();
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); mesh.applyBoneTransform(i, v); v.applyMatrix4(mesh.matrixWorld); P[k][i * 3] = v.x; P[k][i * 3 + 1] = v.y; P[k][i * 3 + 2] = v.z; }
      if (hR) hands.R.push(hR.getWorldPosition(V())); if (hL) hands.L.push(hL.getWorldPosition(V())); for (const [s, b] of [['R', rig.bones['DEF-forearm.R']], ['L', rig.bones['DEF-forearm.L']]]) if (b) arms[s].push(b.getWorldPosition(V())); if (hB) head.push(hB.getWorldPosition(V())); await gap();
    }
    // who sits: the cloth of a standing skirt stood out from him like a sail.  It is drawn in to him, all but his arms (what they hold stays in the hand)
    if (M.clip === 'sit_cross') { const sk = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, arm = mesh.skeleton.bones.map((b) => /hand|arm|finger|thumb|palm|shoulder|f_index|f_middle|f_ring|f_pinky/i.test(b.name)), hip = bone(/^DEFspine$/) || bone(/^DEFpelvis/), h = hip ? hip.getWorldPosition(V()) : V(0, 0.3, 0); for (const Q of P) for (let i = 0; i < n; i++) { let a = 0; for (let k = 0; k < 4; k++) if (arm[sk.getComponent(i, k)]) a += sw.getComponent(i, k); if (a > 0.4) continue; const x = Q[i * 3] - h.x, y = Q[i * 3 + 1] - h.y, z = Q[i * 3 + 2] - h.z, q = Math.hypot(x, z), most = 0.33 + 0.1 * Math.max(0, z / (q || 1)); if (y > 0.3 || q <= most) continue; const t = (most + (q - most) * 0.22) / q; Q[i * 3] = h.x + x * t; Q[i * 3 + 2] = h.z + z * t; if (y > 0.02) Q[i * 3 + 1] = h.y + y * Math.max(0.35, t); } }
    let ix = new Uint32Array(mesh.geometry.index.array);
    if (ix.length / 3 > tris) { try { await MeshoptSimplifier.ready; const B = P[0].slice(); if (head[0]) { const c = head[0].clone(); c.y += 0.08; for (let i = 0; i < B.length; i += 3) { const x = P[0][i] - c.x, y = P[0][i + 1] - c.y, z = P[0][i + 2] - c.z; if (x * x + y * y + z * z < 0.05) { B[i] += x * 2; B[i + 1] += y * 2; B[i + 2] += z * 2; } } } const [l] = MeshoptSimplifier.simplify(ix, B, 3, tris * 3, 0.05, []); if (l && l.length >= 300) ix = l; } catch { /* whole */ } } await gap();
    const C = mesh.geometry.attributes.color, at = new Map(), p = [], d = [], c = [], i2 = []; let low = 1e9;
    for (const i of ix) { let q = at.get(i); if (q === undefined) { q = at.size; at.set(i, q); for (let k = 0; k < 3; k++) { p.push(P[0][i * 3 + k]); d.push(P[1][i * 3 + k] - P[0][i * 3 + k]); } c.push(C.getX(i), C.getY(i), C.getZ(i)); low = Math.min(low, P[0][i * 3 + 1]); } i2.push(q); }
    if (own) { mesh.removeFromParent(); mesh.geometry.dispose(); } releaseBody(rig);
    if (LIES.has(act)) {          // on his back: the height becomes the length
      const turn = (a) => { for (let i = 0; i < a.length; i += 3) { const y = a[i + 1], z = a[i + 2]; a[i + 1] = z; a[i + 2] = -y; } }; turn(p); turn(d); for (const h of [...hands.R, ...hands.L, ...arms.R, ...arms.L, ...head]) h.set(h.x, h.z, -h.y); low = 1e9; for (let i = 1; i < p.length; i += 3) low = Math.min(low, p[i]);
    }
    for (let i = 1; i < p.length; i += 3) p[i] -= low; for (const h of [...hands.R, ...hands.L, ...arms.R, ...arms.L, ...head]) h.y -= low;          // (one who kneels or sits: his lowest part is on the ground)
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); f.setIndex(i2); f.computeVertexNormals();
    return { p: new Float32Array(p), d: new Float32Array(d), n: Int8Array.from(f.attributes.normal.array, q8), c: new Float32Array(c), i: new Uint16Array(i2), s: M.s, hands, arms, head, tris: i2.length / 3 };
  });
}

// an animal in two moments: its far body in the plain colour of its hide, darker at the legs, paler under the belly (its picture cannot be asked: on a
// phone it is packed, and once drawn it is no longer in the page: a horse and a bullock stood there white as chalk)
const HIDE = { cow: 0xa58f72, bullock: 0xa99b82, calf: 0xb08a62, goat: 0x5c4636, horse: 0x6b4730, donkey: 0x8d857b, chital: 0xa36f42, vulture: 0x54453a, jackal: 0x94805f, crow: 0x17161a, dog: 0x9a7a55, elephant: 0x5b5652, chicken: 0x7a3a1e }, _c = new THREE.Color(), _d = new THREE.Color();
export function beast(g, kind, tris, clips = null) {
  return keep(`beast|${kind}|${tris}|${clips}`, async () => {
    const gap = gaps(5), have = g.world.animals && g.world.animals.src && g.world.animals.src.get(kind), a = have ? have.g : await gltfLoader().loadAsync(`${g.c.base}animals/${kind}.glb`), H = makeHorse(a), all = []; await gap(); H.o.traverse((c) => { if (c.isMesh) all.push(c); });
    const far = all.filter((c) => /_LOD1(_\d+)?$/.test(c.name)), use = far.length ? far : all.filter((c) => !/_LOD[2-9]/.test(c.name)), p = [], d = [], n = [], c = [], i2 = [], total = use.reduce((s, m) => s + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
    const names = (clips || 'idle,graze').split(','), acts = H.acts, on = (nm) => { for (const k in acts) acts[k].setEffectiveWeight(k === nm ? 1 : 0); };
    for (const nm of names) if (!acts[nm]) { const cl = THREE.AnimationClip.findByName(a.animations, nm); if (cl) acts[nm] = H.mixer.clipAction(cl); }
    const P = use.map(() => []); for (const k of [0, 1]) { const nm = acts[names[k]] ? names[k] : 'idle'; if (acts[nm]) { acts[nm].play(); on(nm); } H.mixer.update(k ? 1.7 : 0.4); H.o.updateMatrixWorld(true); use.forEach((m, q) => { if (m.skeleton) m.skeleton.update(); const s = m.geometry.attributes.position, F = new Float32Array(s.count * 3), v = V(); for (let i = 0; i < s.count; i++) { v.fromBufferAttribute(s, i); if (m.isSkinnedMesh) m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); F[i * 3] = v.x; F[i * 3 + 1] = v.y; F[i * 3 + 2] = v.z; } P[q].push(F); }); await gap(); }
    let tall = 0.1; for (const l of P) for (let i = 1; i < l[0].length; i += 3) tall = Math.max(tall, l[0][i]);
    for (const [q, m] of use.entries()) {
      const s = m.geometry, col = s.attributes.color, mat = m.material, base = b0(mat, kind); let ix = s.index ? new Uint32Array(s.index.array) : Uint32Array.from({ length: s.attributes.position.count }, (_, i) => i);
      const want = Math.max(24, Math.round(tris * (ix.length / 3) / total)); if (ix.length / 3 > want) { try { await MeshoptSimplifier.ready; const [l] = MeshoptSimplifier.simplify(ix, P[q][0], 3, want * 3, 0.06, []); if (l && l.length >= 24) ix = l; } catch { /* whole */ } } await gap();
      const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.BufferAttribute(P[q][0], 3)); f.setIndex(new THREE.BufferAttribute(ix, 1)); f.computeVertexNormals(); const N = f.attributes.normal, at = new Map(), b = p.length / 3;
      for (const i of ix) { let j = at.get(i); if (j === undefined) { j = at.size + b; at.set(i, j); for (let k = 0; k < 3; k++) { p.push(P[q][0][i * 3 + k]); d.push(P[q][1][i * 3 + k] - P[q][0][i * 3 + k]); } n.push(q8(N.getX(i)), q8(N.getY(i)), q8(N.getZ(i)));
        const Y = P[q][0][i * 3 + 1] / tall, u = N.getY(i); _c.copy(base).multiplyScalar(Y < 0.42 ? 0.62 + 0.9 * Y : 1); if (u < -0.35 && Y > 0.35) _c.lerp(_d.set(0xd8ccb4), 0.35); if (col && !mat.map) _c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).multiply(mat.color); c.push(_c.r, _c.g, _c.b); } i2.push(j); }
    }
    let low = 1e9; for (let i = 1; i < p.length; i += 3) low = Math.min(low, p[i]); for (let i = 1; i < p.length; i += 3) p[i] -= low;
    // (loaded for this picture alone: its own pictures, some 16 MB unpacked, are not kept)
    H.mixer.stopAllAction(); if (!have) a.scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const m of [o.material].flat()) for (const k in m) { const t = m[k]; if (t && t.isTexture) { t.dispose(); if (t.image && t.image.close) t.image.close(); } } } });
    return { p: new Float32Array(p), d: new Float32Array(d), n: Int8Array.from(n), c: new Float32Array(c), i: new Uint16Array(i2), s: names[0] === names[1] ? 5 : 11, tris: i2.length / 3 };
  });
}
const b0 = (mat, kind) => new THREE.Color(HIDE[kind.split('_')[0]] || 0x8a7458).multiplyScalar(/hoof|horn|eye|nose/i.test(mat.name || '') ? 0.35 : /hair|mane|tail/i.test(mat.name || '') ? 0.4 : /feather/i.test(mat.name || '') ? 0.75 : 1);
