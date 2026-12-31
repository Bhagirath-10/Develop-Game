// The course of a mission's race (systems.js startRace), drawn so a player sees where to drive: a pair of flag poles
// every 20 m or so along one lap (red and yellow cloth, the sides of the course), a gate at the line and at each mark on
// the way (two tall posts beside the road, a string of coloured cloths over it) and a ringed post where the race turns.
// Everything keeps beside the lanes of the race (race_lane.js): the posts of the line stood on the spot the race starts
// from, through the floor of the player's chariot.  Only the turning post stands in the course: they drive round it.
// Cheap on a phone: three instanced meshes (poles, red flags, yellow flags) and one mesh for all the posts and cloths;
// gone with the race.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { solidAt } from './player/mountcollide.js';

const MAX_PAIRS = 36;           // flag pole pairs per course (one lap)
export const HALF_WIDTH = 9;    // metres from the course line to a pole: the outer lane's car reaches 5.4 m
const GATE = [10.5, 12, 13.5, 9];          // metres from the line to a gate's post: the first that is free
const HIGH = 5.6, CAR = { b: 1.55, f: 4.05, w: 0.8 }, AIR = 2;          // a gate's posts (over a chariot's banner), a team (race_lane.js), the air between it and a pole
const RED = 0xb8361f, YELLOW = 0xe2a72a, WHITE = 0xf2ead6, WOOD = 0x6e5034;
let mats = null;
function materials() {
  if (mats) return mats;
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.2, 0, 0, -0.2, 0, 0.66, 0, 0], 3)); tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  mats = {
    wood: new THREE.MeshStandardMaterial({ color: WOOD, roughness: 0.9 }),
    red: new THREE.MeshStandardMaterial({ color: RED, roughness: 0.8, side: THREE.DoubleSide }),
    yellow: new THREE.MeshStandardMaterial({ color: YELLOW, roughness: 0.8, side: THREE.DoubleSide }),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    pole: new THREE.CylinderGeometry(0.05, 0.07, 2.2, 6),
    flag: tri,
  };
  return mats;
}

// metres from the point p to a team whose axle stands at c ({ x, z, yaw }), 0 inside it
export function toTeam(p, c) {
  const dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(c.yaw || 0), o = Math.cos(c.yaw || 0), l = dx * s + dz * o, w = dx * o - dz * s;
  return Math.hypot(Math.max(0, -CAR.b - l, l - CAR.f), Math.max(0, Math.abs(w) - CAR.w));
}

// Where the poles and posts stand (frame 0): { pairs: [{ p, yaw, k: 1 left, -1 right }], gates: [{ a, b, yaw }], turns: [{ p, yaw }] }.
// r: the race of systems.js ({ start, path or route: [{ km }], route, perLap })
export function courseSpots(g, r) {
  const F0 = (km) => g.onGround(g.kmToF0(km)), laps = r.route.slice(0, Math.max(1, r.perLap)), marks = new Set(laps.map((m) => m.km)), last = laps[laps.length - 1].km;
  const lap = [{ p: F0(r.start) }]; for (const k of r.path || r.route) { lap.push({ p: F0(k.km), mark: marks.has(k.km) }); if (k.km === last) break; }
  // nothing on a team, a cart or a man who stands there, none in or behind a wall, in a trunk, a stall or a well
  const teams = [], men = [{ p: g.heroF0(), r: 1.6 }], mt = g.c && g.c.heroControls && g.c.heroControls.mount;
  if (mt && mt.driving && mt.chariot) { const c = mt.chariot.pos.clone().sub(g.root.position); teams.push({ x: c.x, z: c.z, yaw: mt.chariot.yaw }); }
  for (const x of [...g.props.values(), ...g.npcs.values()]) { if (x.gone || !x.pos) continue; if (/chariot|cart|wagon/.test(x.model || '') && x.rig === undefined) teams.push({ x: x.pos.x, z: x.pos.z, yaw: x.yaw || (x.obj && x.obj.rotation.y) || 0 }); else men.push({ p: x.pos, r: 1 }); }
  const dir = new THREE.Vector3(), free = (from, side, off) => {
    const p = g.onGround(from.clone().addScaledVector(side, off)), s = g.sceneOf(p); if (p.y < 0.2) return null;
    if (g.c && g.c.wallAhead && g.c.wallAhead(g.sceneOf(from), dir.copy(side).multiplyScalar(Math.sign(off)), Math.abs(off) + 0.5)) return null;
    if ((g.world && g.world.toWorldKm && g.world.tileAt && solidAt(g.world, s, 0.4)) || teams.some((c) => toTeam(p, c) < AIR) || men.some((m) => Math.hypot(m.p.x - p.x, m.p.z - p.z) < m.r)) return null; return p;
  };
  const way = (a, b) => { const d = b.clone().sub(a); d.y = 0; const len = d.length(); return { d: len > 1e-3 ? d.multiplyScalar(1 / len) : new THREE.Vector3(0, 0, 1), len }; };
  let total = 0; for (let i = 0; i + 1 < lap.length; i++) total += way(lap[i].p, lap[i + 1].p).len;
  const step = Math.max(18, total / MAX_PAIRS), pairs = [], gates = [], turns = [];
  for (let i = 0, over = step / 2; i + 1 < lap.length; i++) {          // (a first leg of a metre is passed over: the poles began beside the teams at the line)
    const { d, len } = way(lap[i].p, lap[i + 1].p); if (len < 2) continue; const side = new THREE.Vector3(d.z, 0, -d.x);
    let s = i ? over : Math.min(step / 2, len / 2); for (; s < len - 6 && pairs.length < MAX_PAIRS * 2; s += step) for (const k of [-1, 1]) { const p = free(lap[i].p.clone().addScaledVector(d, s), side, k * HALF_WIDTH); if (p) pairs.push({ p, yaw: Math.atan2(d.x, d.z), k }); }
    over = lap[i + 1].mark ? step / 2 : Math.max(0, s - len);          // (round a house the poles go on at their distance, not from its corner)
  }
  const gate = (c, d) => { const side = new THREE.Vector3(d.z, 0, -d.x), put = (k) => { for (const w of GATE) { const p = free(c, side, k * w); if (p) return p; } return null; }, a = put(-1), b = put(1); if (a || b) gates.push({ a, b, yaw: Math.atan2(d.x, d.z) }); };
  const end = lap[lap.length - 1].p, round = lap.length > 1 && lap[0].p.distanceTo(end) <= 25;          // (the line he starts from is the finish too: its red side is on his left as he starts)
  for (let i = 1; i < lap.length; i++) {
    if (!lap[i].mark) continue; const from = way(lap[i - 1].p, lap[i].p).d, to = i + 1 < lap.length ? way(lap[i].p, lap[i + 1].p).d : null;
    if (to && from.dot(to) < -0.3) turns.push({ p: lap[i].p, yaw: Math.atan2(from.x, from.z) }); else gate(lap[i].p, i === lap.length - 1 && round ? way(lap[0].p, lap[1].p).d : from);
  }
  // the start, when it is not the line itself
  if (lap.length > 1 && !round) gate(lap[0].p, way(lap[0].p, lap[1].p).d);
  return { pairs, gates, turns };
}

// the gates and turning posts as one mesh
function posts({ gates, turns }) {
  const out = [], col = new THREE.Color(), m4 = new THREE.Matrix4(), put = (geo, hex, m) => { const q = geo.index ? geo.toNonIndexed() : geo, n = q.attributes.position.count, c = new Float32Array(n * 3); col.set(hex); for (let i = 0; i < n; i++) col.toArray(c, i * 3); q.deleteAttribute('uv'); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (m) q.applyMatrix4(m); out.push(q); };
  const cloth = (x, y, z, dx, dz, w, h, hex, point) => { const q = new THREE.BufferGeometry(), a = point ? [x, y + h / 2, z, x, y - h / 2, z, x + dx * w, y, z + dz * w] : [x - dx * w / 2, y, z - dz * w / 2, x + dx * w / 2, y, z + dz * w / 2, x, y - h, z], l = Math.hypot(dx, dz) || 1, n = [-dz / l, 0, dx / l]; q.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([...n, ...n, ...n], 3)); put(q, hex); };
  const stick = (p, r, from, to, hex) => put(new THREE.CylinderGeometry(r, r * 1.06, to - from, 8), hex, m4.makeTranslation(p.x, p.y + (from + to) / 2, p.z));
  for (const { a, b, yaw } of gates) {
    const sx = Math.cos(yaw), sz = -Math.sin(yaw);
    for (const [p, k] of [[a, -1], [b, 1]]) { if (!p) continue; const hex = k > 0 ? RED : YELLOW; stick(p, 0.1, -0.3, HIGH, WOOD); for (const y of [1.2, 2.4, 3.6]) stick(p, 0.115, y, y + 0.35, hex); put(new THREE.SphereGeometry(0.17, 8, 6), YELLOW, m4.makeTranslation(p.x, p.y + HIGH + 0.1, p.z)); cloth(p.x, p.y + HIGH - 0.45, p.z, k * sx, k * sz, 1.7, 0.75, hex, true); }
    if (!a || !b) continue; const n = Math.max(6, Math.round(a.distanceTo(b) / 0.75)), at = (t) => new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, HIGH - 0.25 - 2.4 * t * (1 - t), 0));          // (it hangs 0.6 m)
    for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), l = p.distanceTo(q); put(new THREE.CylinderGeometry(0.018, 0.018, l, 3), WOOD, m4.compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()), new THREE.Vector3(1, 1, 1))); cloth((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2, (q.x - p.x) / l, (q.z - p.z) / l, 0.5, 0.6, [RED, YELLOW, WHITE][i % 3]); }
  }
  for (const { p, yaw } of turns) {
    for (let i = 0; i < 8; i++) stick(p, 0.2, i ? i * 0.6 : -0.3, (i + 1) * 0.6, i % 2 ? WHITE : RED);
    put(new THREE.SphereGeometry(0.3, 10, 7), YELLOW, m4.makeTranslation(p.x, p.y + 5, p.z)); for (const k of [-1, 1]) cloth(p.x, p.y + 4.4, p.z, k * Math.cos(yaw), -k * Math.sin(yaw), 1.5, 0.8, k > 0 ? RED : YELLOW, true);
  }
  return out.length ? mergeGeometries(out, false) : null;
}

// Only a race for sport is dressed like one: laps, a turning post or a field of drivers.  A run in earnest (spare arrows to the
// front in the war, a queen's flight, a messenger's road) had bright cloths over the way on the battlefield: it has the gold mark.
export const forSport = (def) => { const P = def.params || {}; return !!(P.laps || P.turning_post || P.rival_count); };

// draws it; returns the group (give it to removeCourse)
export function drawCourse(g, r) {
  const M = materials(), grp = new THREE.Group(), S = courseSpots(g, r); grp.name = 'race-course';
  if (S.pairs.length) {
    const n = S.pairs.length, poles = new THREE.InstancedMesh(M.pole, M.wood, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    const flags = [[1, M.red], [-1, M.yellow]].map(([k, m]) => ({ k, i: 0, mesh: new THREE.InstancedMesh(M.flag, m, S.pairs.filter((s) => s.k === k).length) }));
    S.pairs.forEach((s, i) => {
      poles.setMatrixAt(i, m4.compose(s.p.clone().add(new THREE.Vector3(0, 1.1, 0)), q.identity(), one));
      // the left side red, the right side yellow, the cloth across the way and outward: the course reads at a glance
      const f = flags.find((x) => x.k === s.k); f.mesh.setMatrixAt(f.i++, m4.compose(s.p.clone().add(new THREE.Vector3(0, 1.95, 0)), q.setFromAxisAngle(up, s.yaw + (s.k < 0 ? Math.PI : 0)), one));
    });
    for (const x of [poles, ...flags.map((f) => f.mesh)]) { x.instanceMatrix.needsUpdate = true; x.frustumCulled = false; grp.add(x); }
  }
  const geo = posts(S); if (geo) { const m = new THREE.Mesh(geo, M.paint); m.name = 'race-posts'; grp.add(m); }
  g.root.add(grp);
  return grp;
}
export function removeCourse(g, grp) { if (!grp) return; if (grp.parent) grp.parent.remove(grp); for (const x of grp.children) if (x.name === 'race-posts') x.geometry.dispose(); else if (x.dispose) x.dispose(); }
