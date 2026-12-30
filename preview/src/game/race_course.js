// The course of a mission's race (systems.js startRace), drawn so a player sees where to drive: a pair of flag poles
// every 20 m or so along one lap (red and yellow cloth, the sides of the course), a tall post with a banner at each
// turning mark and at the line, and the rivals each in a lane of their own (not all on one line, one inside the other).
// The ch02 race on the arena road was "a wood with no track and no rivals" (docs review, picture row 15).
// Cheap on a phone: three instanced meshes (poles, red flags, yellow flags) and a few tall posts; gone with the race.
import * as THREE from 'three';

const MAX_PAIRS = 36;           // flag pole pairs per course (one lap)
const HALF_WIDTH = 7;           // metres from the course line to a pole
let mats = null;
function materials() {
  if (mats) return mats;
  mats = {
    wood: new THREE.MeshStandardMaterial({ color: 0x6e5034, roughness: 0.9 }),
    red: new THREE.MeshStandardMaterial({ color: 0xb8361f, roughness: 0.8, side: THREE.DoubleSide }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xe2a72a, roughness: 0.8, side: THREE.DoubleSide }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2ead6, roughness: 0.8, side: THREE.DoubleSide }),
    pole: new THREE.CylinderGeometry(0.05, 0.07, 2.2, 6),
    flag: new THREE.PlaneGeometry(0.62, 0.4),
    post: new THREE.CylinderGeometry(0.16, 0.22, 4.4, 8),
    banner: new THREE.PlaneGeometry(1.3, 0.85),
  };
  return mats;
}

// r: the race of systems.js ({ start, route: [{ km }], perLap }); returns the group (give it to removeCourse)
export function drawCourse(g, r) {
  const M = materials(); const grp = new THREE.Group(); grp.name = 'race-course';
  const F0 = (km) => g.onGround(g.kmToF0(km));
  const lap = [r.start, ...r.route.slice(0, Math.max(1, r.perLap)).map((m) => m.km)];
  const spots = [];
  let total = 0; for (let i = 0; i + 1 < lap.length; i++) total += F0(lap[i]).distanceTo(F0(lap[i + 1]));
  const step = Math.max(18, total / MAX_PAIRS);
  for (let i = 0; i + 1 < lap.length; i++) {
    const a = F0(lap[i]), b = F0(lap[i + 1]); const d = b.clone().sub(a); d.y = 0; const len = d.length(); if (len < 2) continue; d.normalize();
    const side = new THREE.Vector3(d.z, 0, -d.x);
    for (let s = Math.min(step / 2, len / 2); s < len - 6 && spots.length < MAX_PAIRS * 2; s += step) {
      for (const k of [-1, 1]) { const p = g.onGround(a.clone().addScaledVector(d, s).addScaledVector(side, k * HALF_WIDTH)); spots.push({ p, yaw: Math.atan2(d.x, d.z), k }); }
    }
  }
  if (spots.length) {
    const poles = new THREE.InstancedMesh(M.pole, M.wood, spots.length);
    const red = new THREE.InstancedMesh(M.flag, M.red, spots.length); const yel = new THREE.InstancedMesh(M.flag, M.yellow, spots.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(0, 0, 0);
    spots.forEach((s, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw + Math.PI / 2);
      poles.setMatrixAt(i, m4.compose(s.p.clone().add(new THREE.Vector3(0, 1.1, 0)), q, one));
      const fp = s.p.clone().add(new THREE.Vector3(0, 1.95, 0));
      // the left side red, the right side yellow: the course reads at a glance
      red.setMatrixAt(i, m4.compose(fp, q, s.k < 0 ? one : none)); yel.setMatrixAt(i, m4.compose(fp, q, s.k > 0 ? one : none));
    });
    for (const x of [poles, red, yel]) { x.instanceMatrix.needsUpdate = true; x.frustumCulled = false; grp.add(x); }
  }
  // the turning marks and the line: a tall post with a white banner, two at the start
  const post = (p, off = 0, side = null) => {
    const at = side ? p.clone().addScaledVector(side, off) : p.clone(); g.onGround(at);
    const m = new THREE.Mesh(M.post, M.wood); m.position.copy(at).add(new THREE.Vector3(0, 2.2, 0)); grp.add(m);
    const b = new THREE.Mesh(M.banner, M.white); b.position.copy(at).add(new THREE.Vector3(0.7, 3.7, 0)); grp.add(b);
  };
  for (const m of r.route.slice(0, Math.max(1, r.perLap))) post(F0(m.km));
  const s0 = F0(lap[0]), s1 = lap.length > 1 ? F0(lap[1]) : null;
  if (s1) { const d = s1.clone().sub(s0); d.y = 0; d.normalize(); const side = new THREE.Vector3(d.z, 0, -d.x); post(s0, HALF_WIDTH, side); post(s0, -HALF_WIDTH, side); }
  g.root.add(grp);
  return grp;
}
export function removeCourse(g, grp) { if (grp && grp.parent) grp.parent.remove(grp); }

// a rival's place on the course: moved sideways into a lane of his own (2.4 m, -2.4 m, 4.6 m ... off the line the
// player drives), along to -> ahead
export function laneShift(to, ahead, i) {
  if (!ahead) return to;
  const d = ahead.clone().sub(to); d.y = 0; if (d.lengthSq() < 1e-6) return to; d.normalize();
  const lane = (i % 2 ? -1 : 1) * (2.4 + 2.2 * Math.floor(i / 2));
  return to.addScaledVector(new THREE.Vector3(d.z, 0, -d.x), lane);
}
