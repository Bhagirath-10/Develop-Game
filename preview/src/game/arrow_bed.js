// Bhishma's bed of arrows.  Whoever is spawned with a model of this name (bhishma_arrow_bed, bhishma_arrows) lies on it:
// the shafts that went through him hold him off the ground from the shoulders to the feet, some stand out of him, and his
// head has nothing under it.  Then, as the epic tells it, Arjuna gives him two things:
//   the pillow   three arrows under his head (his line in c_pillow; in later missions it is there from the start)
//   the water    an arrow into the earth at his right side, and a clear stream rises to his mouth (c_water)
// Cost: 1 draw call and 700 triangles; the pillow and the water one each while they are there.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { darkUntil } from './dark.js';

export const LIES_ON_ARROWS = /arrow_bed|bhishma_arrows/;
export const BED_Y = 0.62;                       // so high he lies above the ground
const SHAFT = 0x8a6a3e, DARK = 0x4a3420, FEATHER = [0xe9e2d0, 0xa8402c, 0x5a5148], Y = new THREE.Vector3(0, 1, 0);
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, name: 'arrow_bed' });
const wet = new THREE.MeshStandardMaterial({ color: 0xbfe6f2, emissive: 0x2c5a68, roughness: 0.15, transparent: true, opacity: 0.8, name: 'arrow_water' });

function tint(g, c) { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); const k = new THREE.Color(c), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; }
// one arrow from a to b (b: the end with the feathers when `fletched`)
function arrow(P, a, b, fletched, i = 0) {
  const d = b.clone().sub(a), L = d.length(), m = new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), new THREE.Vector3(1, 1, 1));
  P.push(tint(new THREE.CylinderGeometry(0.0085, 0.0085, L, 4, 1, true), i % 4 ? SHAFT : DARK).applyMatrix4(m));
  if (fletched) for (const r of [0, Math.PI / 2]) P.push(tint(new THREE.PlaneGeometry(0.055, 0.17).rotateY(r).translate(0, L / 2 - 0.11, 0), FEATHER[i % 3]).applyMatrix4(m));
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function arrowBed() {
  const g = new THREE.Group(), P = []; g.name = 'arrow_bed'; let i = 0; const r = (k) => Math.sin(i * 12.99 + k * 78.2);
  // under him, from the shoulders (z -0.55) to the heels (0.85); his head lies at z -0.75
  for (let z = -0.55; z <= 0.86; z += 0.105) { const w = z < -0.3 ? 0.25 : z < 0.2 ? 0.2 : 0.14; for (let k = -2; k <= 2; k++) { i++; const x = (k / 2) * w + 0.02 * r(1), zz = z + 0.03 * r(2); arrow(P, V(x + 0.07 * r(3), -0.03, zz + 0.07 * r(4)), V(x, BED_Y + 0.02, zz), false, i); } }
  // and out of him, the feathers up
  for (const [x, z, h] of [[-0.13, -0.42, 0.5], [0.1, -0.36, 0.44], [-0.05, -0.2, 0.52], [0.16, -0.12, 0.4], [-0.17, -0.05, 0.42], [0.04, 0.02, 0.48], [-0.1, 0.22, 0.4], [0.12, 0.3, 0.44], [-0.09, 0.46, 0.36], [0.1, 0.62, 0.38], [-0.27, -0.3, 0.36], [0.28, -0.24, 0.38]]) { i++; arrow(P, V(x, BED_Y + 0.02, z), V(x + 0.09 * r(1), BED_Y + 0.12 + h, z + 0.1 * r(2)), true, i); }
  const m = new THREE.Mesh(mergeGeometries(P, false), mat); m.castShadow = true; g.add(m); for (const q of P) q.dispose();
  const Q = []; for (const [k, x] of [[0, -0.1], [1, 0], [2, 0.1]]) arrow(Q, V(x * 2.4, -0.03, -0.9 + (k === 1 ? -0.16 : 0.03)), V(x * 0.6, BED_Y + 0.07, -0.78), true, k);
  const pillow = new THREE.Mesh(mergeGeometries(Q, false), mat); pillow.castShadow = true; g.add(pillow); for (const q of Q) q.dispose();
  const W = [new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-0.85, 0, -0.55), V(-0.46, 1.62, -0.68), V(-0.05, BED_Y + 0.27, -0.75)), 18, 0.011, 5), new THREE.CircleGeometry(0.46, 18).rotateX(-Math.PI / 2).translate(-0.85, 0.025, -0.55), new THREE.CylinderGeometry(0.03, 0.09, 0.28, 8, 1, true).translate(-0.85, 0.14, -0.55)].map((q) => { const n = q.index ? q.toNonIndexed() : q; n.deleteAttribute('uv'); return n; });
  const water = new THREE.Mesh(mergeGeometries(W, false), wet); g.add(water); for (const q of W) q.dispose();
  const A = []; arrow(A, V(-0.9, -0.05, -0.42), V(-0.98, 0.72, -0.28), true, 0); const shot = new THREE.Mesh(A.length > 1 ? mergeGeometries(A, false) : A[0], mat); g.add(shot);
  water.visible = shot.visible = false; g.userData = { pillow, water, shot }; return g;
}

// what the lines of the story change: true when Arjuna has given the pillow / the water at this line
export const givesPillow = (e) => e.conversation === 'c_pillow' && e.speaker === 'npc_arjuna';
export const givesWater = (e) => e.conversation === 'c_water' && e.index >= 3;

// the bed of this man: built when he first lies on it
export function layOn(g, n) {
  if (n.arrowBed) return; const b = n.arrowBed = arrowBed(); n.obj.add(b);
  const conv = (g.def && g.def.dialogue) || [], told = g.pillowOf === (g.runner && g.runner.ctx);
  if (conv.some((c) => c.id === 'c_pillow') && !told) b.userData.pillow.visible = false;
  round(g, n);
}
// those round him: nobody in the arrows; and on the evening he fell nobody with a weapon in his hand (they had laid them down)
const ROOM = 1.75, HALF = 0.95;
export function stepBack(p, bed, yaw) {        // where p has to stand: out of the bed's room, on his own side; null = he stands well
  const s = Math.sin(yaw), c = Math.cos(yaw), dx = p.x - bed.x, dz = p.z - bed.z, along = dx * s + dz * c, k = Math.max(-HALF, Math.min(HALF, along)), ax = bed.x + s * k, az = bed.z + c * k, ex = p.x - ax, ez = p.z - az, d = Math.hypot(ex, ez);
  if (d >= ROOM) return null; return d > 0.05 ? { x: ax + ex / d * ROOM, z: az + ez / d * ROOM } : { x: ax + c * ROOM, z: az - s * ROOM };
}
function round(g, n) {
  const fell = !n.fellNow && ((g.def && g.def.dialogue) || []).some((c) => c.id === 'c_pillow'), w = g.c.heroControls && g.c.heroControls.weapons;
  if (fell && w && w.drawn) w.holster();
  for (const m of g.npcs.values()) {
    if (m === n || m.gone || !m.pos || m.mountObj || m.animalObj || Math.hypot(m.pos.x - n.pos.x, m.pos.z - n.pos.z) > 14) continue;
    if (fell && !m.unarmed) { m.unarmed = true; if (m.act) m.act.id = null; }
    const q = m.speed > 0.05 ? null : stepBack(m.pos, n.pos, n.yaw || 0); if (q) { const p = g.onGround(new THREE.Vector3(q.x, m.pos.y, q.z)); g.placeNpc(m, p); m.home = p.clone(); }
  }
}
// the camera when a line shows the bed (line.view): his head from his right side, a little behind it, low; with the water the
// spring stands in front.  Of a few places round it the first with nobody in the way
export function bedView(g, n) {
  const u = n.arrowBed.userData, s = Math.sin(n.yaw || 0), c = Math.cos(n.yaw || 0), at = (x, y, z) => V(n.pos.x + x * c + z * s, n.pos.y + y, n.pos.z - x * s + z * c);
  const [e, l] = u.water.visible ? [[-2.5, 1.25, -1.7], [-0.35, 0.72, -0.55]] : [[-1.5, 0.95, -1.75], [0, 0.6, -0.68]], look = at(...l), others = [...g.npcs.values()].filter((m) => m !== n && !m.gone && m.pos).map((m) => m.pos).concat(g.heroF0());
  // (how many stand before him in the picture, not only on the line to him: one at its edge filled a third of it)
  const before = (p) => others.filter((o) => { const dx = look.x - p.x, dz = look.z - p.z, l = Math.hypot(dx, dz), f = ((o.x - p.x) * dx + (o.z - p.z) * dz) / l; return f > -0.3 && f < l * 0.9 && Math.abs((o.x - p.x) * dz - (o.z - p.z) * dx) / l < Math.max(0, f) * 0.85 + 0.45; }).length;
  // (and who stands beside or behind him so near that his head is over the picture's edge)
  const cut = (p) => others.filter((o) => { const dx = look.x - p.x, dz = look.z - p.z, l = Math.hypot(dx, dz), f = ((o.x - p.x) * dx + (o.z - p.z) * dz) / l; return f > 0.3 && f < 3.6 && Math.abs((o.x - p.x) * dz - (o.z - p.z) * dx) / l < f * 0.85 + 0.45; }).length * 0.4;
  const from = (a) => { const x = e[0] - l[0], z = e[2] - l[2]; return at(l[0] + x * Math.cos(a) + z * Math.sin(a), e[1], l[2] - x * Math.sin(a) + z * Math.cos(a)); }, a = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2].map((k) => [before(from(k)) + cut(from(k)), k]).sort((p, q) => p[0] - q[0] || Math.abs(p[1]) - Math.abs(q[1]))[0][1];
  return { cam: from(a), look };
}
// The tenth day, c_fall.  As somebody says "He is falling", a short dark, and he lies on the arrows where his car stood: he stood on it
// while Kshema said that he had not touched the ground.  The mission's next stage lays him at the place of the bed, as it always did.
const LAY_MS = 280, BODY_MS = 1500, FALLS_AT = 2;
export const fallsOff = (g, e) => (e.conversation === 'c_fall' && e.index >= FALLS_AT ? [...g.npcs.values()].find((m) => m.npcId === 'npc_bhishma' && !m.gone && !LIES_ON_ARROWS.test(m.model || '')) || null : null);
export function layDown(g, n) {
  if (n.gone) return null; const p = n.pos.clone(), yaw = n.yaw || 0; g.despawnNpc(n.id);          // (his car and its horses go with him: the picture is dark)
  const m = g.npcs.get(g.spawnNpc({ npcId: n.npcId, localId: n.localId, model: 'bhishma_arrow_bed', entityId: n.id })); m.fellNow = true; m.yaw = yaw; m.obj.rotation.y = yaw; g.placeNpc(m, g.onGround(p)); m.home = m.pos.clone(); return m;
}
function fallLine(g, e) {
  const n = fallsOff(g, e); if (!n) return; if (e.index > FALLS_AT) { layDown(g, n); return; }          // (he taps fast: the next line is there already)
  const at = () => g.runner && g.runner.ctx && g.runner.ctx.stageId, stage = at();
  darkUntil(g, new Promise((ok) => setTimeout(() => { if (n.gone || at() !== stage) { ok(); return; } const m = layDown(g, n), t0 = performance.now(), look = () => (m.loaded || m.gone || performance.now() - t0 > BODY_MS ? setTimeout(ok, 120) : setTimeout(look, 50)); look(); }, LAY_MS)));
}
// who speaks from behind the horses of a car (from the front board to their noses) steps out to a side of it, there where most room is round him
export function clearOfTeam(n, car, others = []) {
  const s = Math.sin(car.yaw || 0), c = Math.cos(car.yaw || 0), dx = n.pos.x - car.pos.x, dz = n.pos.z - car.pos.z, x = dx * c - dz * s, z = dx * s + dz * c; if (z < 0.3 || z > 5.4 || Math.abs(x) > 2.6) return null;
  const own = x < 0 ? -1 : 1, at = (k, m) => ({ x: car.pos.x + k * c + m * s, z: car.pos.z - k * s + m * c }), room = (q) => Math.min(2.6, ...others.map((o) => Math.hypot(o.x - q.x, o.z - q.z)));
  return [[own * 3.2, -0.4], [own * 4.4, 0.6], [-own * 3.2, -0.4], [-own * 4.4, 0.6], [own * 4.4, -2.4], [-own * 4.4, -2.4]].map(([k, m], i) => { const q = at(k, m); return [room(q) - i * 0.01, q]; }).sort((a, b) => b[0] - a[0])[0][1];
}
function besideTeam(g, e) {
  if (e.conversation !== 'c_fall' || e.index > 1) return; const n = g.npcByMission(e.speaker); if (!n || n.mountObj || !n.pos) return;
  const others = [...g.npcs.values()].filter((m) => m !== n && !m.gone && m.pos).map((m) => m.pos).concat(g.heroF0());
  for (const car of g.npcs.values()) { if (car === n || car.gone || !car.mountObj || !car.role || car.role.mount !== 'chariot') continue; const q = clearOfTeam(n, car, others); if (q) { const p = g.onGround(g.free(new THREE.Vector3(q.x, n.pos.y, q.z), 2.5, 0.5)); g.placeNpc(n, p); n.home = p.clone(); return; } }
}
export function bedLine(g, e) {
  besideTeam(g, e); fallLine(g, e);
  for (const n of g.npcs.values()) if (n.arrowBed && !n.gone) round(g, n);
  const p = givesPillow(e), w = givesWater(e); if (!p && !w) return; if (p) g.pillowOf = g.runner && g.runner.ctx;
  for (const n of g.npcs.values()) if (n.arrowBed) { const u = n.arrowBed.userData; if (p) u.pillow.visible = true; if (w) u.water.visible = u.shot.visible = true; }
}
