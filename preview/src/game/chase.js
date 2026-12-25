// A chase through the streets (a follow with params.catch_m and params.route: the places he runs past, round the corners
// of real houses).  He has a short start and keeps his distance to the one who is after him, whatever the player's pace:
// he turns his jars over in the lane, people jump aside, a cart is in the way.  After tire_s seconds (or tire_m metres)
// his breath is gone: who stayed near him has him a few seconds later, also after a stumble or two; who fell far behind
// sees him reach his friends (mission.js: the lost flag, the story goes on without the medal).
//   route: [loc...]  jars: [loc...] (four jars at each)  people: [localId...] (they step out of the way)  tire_s, tire_m
import * as THREE from 'three';
import { makeProp } from './acting_props.js';
import { audio } from '../audio/audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const len2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const JARS = 4, JAR_S = 0.7;
const SAY = { tired: { en: 'He is out of breath! Now!', hi: 'उसकी साँस फूल गई! अब!' } };

// How fast one runs who is chased with no place to go to.  Whoever stands nearer than NEAR_M as it begins gets away with a burst
// (he is never moved before the player's eyes), then away fast, then out of breath: a sprint has him in 10 to 20 s, a plain run in 20 to 40
export const NEAR_M = 18, BURST = 8.6, BURST_S = 4.5, RUN = 3.6;
export function runSpeed(c, gap, dt) {
  c.t += dt; if (c.burst === undefined) c.burst = gap < NEAR_M ? BURST_S : 0;
  if (c.burst > 0) { c.burst = gap >= NEAR_M ? 0 : c.burst - dt; if (c.burst > 0) return BURST; }
  return RUN * (1.35 - 0.75 * Math.min(1, c.t / 25));
}
export class LaneChase {
  constructor(sys, n, d) {
    const g = sys.g, p = d.params || {}; Object.assign(this, { sys, g, n, d, ctx: g.runner.ctx, t: 0, v: 0, tired: false, s: 0, sh: 0, was: null, people: p.people || [], hops: new Map(), jars: [] });
    this.pts = p.route.map((id) => g.locF0(id)).filter(Boolean); this.at = [0]; for (let i = 1; i < this.pts.length; i++) this.at.push(this.at[i - 1] + len2(this.pts[i], this.pts[i - 1]));
    this.L = this.at[this.at.length - 1]; this.tireS = p.tire_s || 22; this.tireM = p.tire_m || this.L * 0.75;
    // his start: so many metres along the way from the player, whose back the camera now shows with the lane before him
    const h = g.heroF0(); this.sh = this.along(h, 0); this.s = Math.min(this.L * 0.35, this.sh + (Number(p.head_start_m) || 8));
    const at = this.point(this.s), on = this.point(this.s + 2); n.path = null; sys.moveThing(n, g.onGround(g.free(at, 3, 0.5))); n.yaw = Math.atan2(on.x - at.x, on.z - at.z);
    g.state.yaw = g.state.camYaw = Math.atan2(at.x - h.x, at.z - h.z);
    this.makeJars(p.jars || []);
  }
  // metres along the way of the point nearest to p, never far back from where he was (the way may come back beside itself)
  along(p, from) {
    let best = 1e9, s = from;
    for (let i = 1; i < this.pts.length; i++) {
      const a = this.pts[i - 1], b = this.pts[i], l = this.at[i] - this.at[i - 1] || 1; if (this.at[i] < from - 6 || this.at[i - 1] > from + 30) continue;
      const k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (l * l))), m = Math.hypot(a.x + (b.x - a.x) * k - p.x, a.z + (b.z - a.z) * k - p.z);
      if (m < best) { best = m; s = this.at[i - 1] + k * l; }
    }
    return s;
  }
  point(s) {
    let i = 1; while (i < this.pts.length - 1 && this.at[i] < s) i++;
    const k = Math.max(0, Math.min(1, (s - this.at[i - 1]) / (this.at[i] - this.at[i - 1] || 1))); return this.pts[i - 1].clone().lerp(this.pts[i], k);
  }
  // one step of the runner (systems.js npcTask)
  run(n, dt, hero) {
    this.t += dt; this.sys.chaseT = this.t; if (this.was && dt > 0) this.v += (Math.min(9, len2(hero, this.was) / dt) - this.v) * Math.min(1, dt * 2.5); this.was = hero.clone();
    this.s = this.along(n.pos, this.s); this.sh = this.along(hero, this.sh); const gap = Math.max(len2(hero, n.pos), this.s - this.sh);
    if (!this.tired && ((this.t > this.tireS && this.s > this.L * 0.4) || this.s > this.tireM)) { this.tired = true; if (gap < 30) this.g.hud.toast(SAY.tired[this.g.hud.lang] || SAY.tired.en, 2.5); }
    // fresh: his pursuer's pace and a little more when he is near; out of breath: slower than a jog
    const v = this.tired ? 2.5 : Math.max(this.t < 2 ? 5.2 : 3.4, Math.min(8.6, this.v * (gap < 5 ? 1.18 : gap < 8 ? 1.03 : gap < 13 ? 0.93 : 0.8)));
    if (this.L - this.s < 2) return this.sys.walkTo(n, this.g.onGround(this.pts[this.pts.length - 1].clone()), dt, v, n.lead.location);
    this.sys.step(n, this.g.onGround(this.point(this.s + 3)), dt, v, 0); return true;
  }
  // where a pursuer runs to next: past the corners, not through the houses (the robot of the tests)
  next(hero) { this.sh = this.along(hero, this.sh); return this.s - this.sh < 4 ? this.n.pos.clone() : this.g.onGround(this.point(Math.min(this.s, this.sh + 3))); }

  // ---------------------------------------------------------------- the people in the lane, and his jars
  update(dt) {
    const g = this.g, hero = g.heroF0();
    for (const id of this.people) {
      const p = [...g.npcs.values()].find((x) => x.localId === id && !x.gone); if (!p) continue;
      let h = this.hops.get(id);
      if (!h && (len2(p.pos, this.n.pos) < 5 || len2(p.pos, hero) < 4)) {
        const s = this.along(p.pos, Math.max(0, this.s - 4)), at = this.point(s), on = this.point(s + 1), side = V(-(on.z - at.z), 0, on.x - at.x).normalize(); if (side.dot(V(p.pos.x - at.x, 0, p.pos.z - at.z)) < 0) side.negate();
        h = { t: 0, from: p.pos.clone(), to: g.onGround(g.free(p.pos.clone().addScaledVector(side, 1.9), 1, 0.4)) }; this.hops.set(id, h); p.task = null; p.path = null;
        p.faceTarget = this.n.pos.clone(); if (g.acting) g.acting.perform(p.id, 'afraid', { seconds: 3 });
      }
      if (h && h.t < 0.45) { h.t += dt; const k = Math.min(1, h.t / 0.45), q = h.from.clone().lerp(h.to, k * (2 - k)); q.y += Math.sin(k * Math.PI) * 0.16; this.sys.moveThing(p, q); }
    }
    let moved = false;
    for (const j of this.jars) {
      if (j.t === 0 && (!this.n || len2(j.home, this.n.pos) > 2.6)) continue; if (j.t >= JAR_S + j.wait) continue;
      if (j.t === 0 && j.first) { const pos = g.sceneOf(j.home); audio.play('hit_wood', { pos, rate: 0.8, gain: 0.9 }); audio.play('hit_ground', { pos, rate: 1.5, gain: 1, delay: 0.25 }); }
      j.t += dt; moved = true;
    }
    if (moved) this.poseJars();
  }
  makeJars(ids) {
    const one = ids.length && makeProp('pot'); if (!one) return; const g = this.g, src = one.geometry.index ? one.geometry.toNonIndexed() : one.geometry; src.computeBoundingBox(); const b = src.boundingBox, k = 0.46 / (b.max.y - b.min.y);
    ids.forEach((id, i) => {
      const at = g.locF0(id); if (!at) return; const w = this.nearest(at); const on = this.point(w.s + 1), way = V(on.x - w.p.x, 0, on.z - w.p.z).normalize(), into = V(w.p.x - at.x, 0, w.p.z - at.z).normalize();
      for (let q = 0; q < JARS; q++) {
        const home = g.onGround(at.clone().addScaledVector(way, (q % 2) * 0.46 - 0.2).addScaledVector(into, (q >> 1) * -0.44)), r = (q * 7 + i * 3) % 5 / 5;
        const to = g.onGround(home.clone().addScaledVector(into, 1.1 + 1.5 * r).addScaledVector(way, 0.6 + 1.3 * ((q * 3 + i) % 4) / 4)); this.jars.push({ home, to, t: 0, wait: 0.12 * q, first: q === 0, turn: 2.2 + 2.5 * r });
      }
    });
    this.src = src; this.k = k; this.foot = b.min.y; const n = src.attributes.position.count * this.jars.length, geo = new THREE.BufferGeometry(), C = src.attributes.color;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const col = new Float32Array(n * 3); this.jars.forEach((_, i) => { for (let v = 0; v < C.count; v++) for (let c = 0; c < 3; c++) col[(i * C.count + v) * 3 + c] = C.getComponent(v, c); }); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.mesh = new THREE.Mesh(geo, one.material); this.mesh.name = 'chase_jars'; this.mesh.castShadow = one.castShadow; this.mesh.receiveShadow = true; g.root.add(this.mesh); this.poseJars();
  }
  nearest(p) { let m = 1e9, r = null; for (let s = 0; s < this.L; s += 1) { const q = this.point(s), d = len2(p, q); if (d < m) { m = d; r = { s, p: q }; } } return r; }
  poseJars() {
    const P = this.src.attributes.position, N = this.src.attributes.normal, geo = this.mesh.geometry, A = geo.attributes.position, B = geo.attributes.normal, v = V(), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), ax = V();
    this.jars.forEach((j, i) => {
      const k = Math.max(0, Math.min(1, (j.t - j.wait) / JAR_S)), e = k * (2 - k), dir = V(j.to.x - j.home.x, 0, j.to.z - j.home.z).normalize(); ax.set(dir.z, 0, -dir.x);
      // it falls over on his side first, then rolls on
      q.setFromAxisAngle(ax, Math.min(1, k * 2.6) * Math.PI / 2); roll.setFromAxisAngle(ax, Math.max(0, k - 0.38) * j.turn); q.premultiply(roll); const at = j.home.clone().lerp(j.to, e), up = 0.2 * Math.min(1, k * 2.6);
      for (let c = 0; c < P.count; c++) {
        v.set(P.getX(c), P.getY(c) - this.foot, P.getZ(c)).multiplyScalar(this.k); if (k > 0) v.y -= 0.2 * Math.min(1, k * 2.6); v.applyQuaternion(q); A.setXYZ(i * P.count + c, at.x + v.x, at.y + up + v.y, at.z + v.z);
        v.set(N.getX(c), N.getY(c), N.getZ(c)).applyQuaternion(q); B.setXYZ(i * P.count + c, v.x, v.y, v.z);
      }
    });
    A.needsUpdate = B.needsUpdate = true; geo.computeBoundingSphere();
  }
  // a jar that lies in the way holds the player up
  bump(q, f) { for (const j of this.jars) if (j.t > j.wait + JAR_S * 0.5 && len2(j.to, q) < 0.42 && !(f && len2(j.to, f) < 0.42)) return 'jar'; return null; }
  clear() { if (this.mesh) { this.g.root.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; } this.jars = []; }
}
