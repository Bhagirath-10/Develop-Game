// How the hero moves on foot (doc 11 C12 "On foot", doc 08 C1 and C8.2): walk, jog and sprint with the bala
// (stamina) bar, sneaking (crouch_walk, quieter, slower, seen from closer), jumping, vaulting low walls and the rope
// fences of the school, climbing low ledges, wading and swimming in the river.  It replaces the walker of main.js
// (the same floor, wall, people and tree tests, given by main.js) and keeps its rule: a step up of at most 0.65 m
// without jumping; deep water no longer stops him, he swims (no weapons in the water).
import * as THREE from 'three';
import { ClosedIn } from './closed_in.js';
import { WATER_Y, RIVER_Y } from '../water_level.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export { WATER_Y };                  // the water's surface (water_level.js: the rivers', or a flood's)
const SWIM_DEPTH = 1.15;             // deeper than this: he swims
const WADE_DEPTH = 0.45;             // deeper than this: he wades (slower)
const CHEST = 1.25;                  // the feet hang this far under the surface while swimming
const JUMP_V = 4.4;                  // m/s up: about a metre of jump
const G = 9.8;
export const SPEED = { sneak: 0.95, swim: 1.15, swimFast: 1.9, sprint: 6.6 };
// bala (doc 08 C1): 100; refill 20 a second after 1 s of rest; the sprint costs none (wave 9: running is unlimited)
export const BALA = { max: 100, refill: 20, rest: 1.0, sprint: 0, swimFast: 9, jump: 6, vault: 8, climb: 12 };
// noise rings (doc 08 C8.2): how far the hero is heard
export const NOISE = { sneak: 2, walk: 4, run: 12, sprint: 20, swim: 6 };

export class Moves {
  constructor(h) {
    this.h = h;
    this.bala = BALA.max; this.balaRestT = 0; this.winded = false;
    this.crouch = false; this.air = false; this.vy = 0;
    this.action = null;            // { kind: 'vault' | 'climb', t, dur, from, to, top }
    this.swim = false; this.wade = false; this.mode = 'stand';      // stand | walk | run | sprint | sneak | swim | air
    this.noise = 0; this.sprintTaps = []; this.sprinting = false; this.fences = [];
    this.lastLanding = 0; this.closedIn = new ClosedIn(this);
  }
  get state() { return this.h.state; }

  spend(n) { if (this.bala <= 0) return false; this.bala = Math.max(0, this.bala - n); this.balaRestT = BALA.rest; return true; }
  regen(dt) {
    this.balaRestT -= dt;
    // the breath comes back slower when he is badly hurt (prana under 30: half as fast)
    if (this.balaRestT <= 0 && this.bala < BALA.max) this.bala = Math.min(BALA.max, this.bala + BALA.refill * (this.h.hp() < 30 ? 0.5 : 1) * dt);
    if (this.winded && this.bala > 30) this.winded = false;
  }

  // ---- obstacles: walls (tile colliders), rope fences of the dressed school (low walls), people and trunks
  fenceSegs(p) {
    const out = [];
    const km = this.h.world.toWorldKm(p); const e = this.h.world.tileAt(km.x, km.y);
    if (!e || !e.place.dressFences) return out;
    const ox = e.group.position.x, oz = e.group.position.z, oy = e.group.position.y;
    if (!e.fenceScene || e.fenceAt !== `${ox},${oz}`) {
      e.fenceAt = `${ox},${oz}`;
      e.fenceScene = [];
      for (const run of e.place.dressFences) for (let i = 0; i < run.length - 1; i++) {
        const a = run[i], b = run[i + 1];
        e.fenceScene.push({ ax: ox + a[0], az: oz - a[1], bx: ox + b[0], bz: oz - b[1], top: oy + (a[2] ?? 0) + 1.1, ground: oy + (a[2] ?? 0) });
      }
    }
    return e.fenceScene;
  }
  // a fence crossed by the step p -> p + dir * len (with the body's radius): { seg, normal, dist }
  fenceAhead(p, dir, len, feetY = p.y) {
    let best = null;
    const r = 0.32, ex = p.x + dir.x * (len + r), ez = p.z + dir.z * (len + r);
    for (const s of this.fenceSegs(p)) {
      if (feetY > s.top - 0.05) continue;                         // over it (jumping)
      const t = segX(p.x, p.z, ex, ez, s.ax, s.az, s.bx, s.bz);
      if (t !== null && (!best || t < best.t)) {
        const nx = -(s.bz - s.az), nz = s.bx - s.ax, l = Math.hypot(nx, nz) || 1;
        best = { seg: s, t, dist: t * (len + r), normal: V(nx / l, 0, nz / l) };
      }
    }
    return best;
  }

  // what is in front of the hero: { kind: 'vault' | 'climb', top, land } or null (for the prompt and the jump button)
  obstacle(dir) {
    const h = this.h, s = this.state; if (this.swim || this.air || this.action) return null;
    const f = this.fenceAhead(s.pos, dir, 0.9);
    if (f) {
      const land = s.pos.clone().addScaledVector(dir, f.dist + 0.75);
      const fy = h.floorAt(land, s.pos.y + 0.4);
      if (fy !== null && Math.abs(fy - s.pos.y) < 1.0 && this.landClear(land.setY(fy))) return { kind: 'vault', top: f.seg.top, land, fence: true };
    }
    // a wall: the low ray (knee) hits, find its top with a ray down from above, just past the face
    const hitLow = h.wallAhead(s.pos, dir, 0.7); if (!hitLow) return null;
    const ray = h.ray; const objs = h.solidsNear(s.pos); if (!objs.length) return null;
    ray.set(V(s.pos.x, s.pos.y + 0.75, s.pos.z), dir); ray.far = 1.2;
    const face = ray.intersectObjects(objs, false)[0]; if (!face) return null;
    const over = s.pos.clone().addScaledVector(dir, face.distance + 0.25);
    ray.set(V(over.x, s.pos.y + 2.6, over.z), V(0, -1, 0)); ray.far = 3.2;
    const topHit = ray.intersectObjects(objs, false)[0]; if (!topHit) return null;
    const top = topHit.point.y, rise = top - s.pos.y;
    if (rise < 0.5 || rise > 2.3) return null;
    if (rise <= 1.35) {
      // vault: land on the far side (the floor there within a metre of here), or on top when it is deep (a ledge)
      const land = s.pos.clone().addScaledVector(dir, face.distance + 1.0);
      const fy = h.floorAt(land, top + 0.1);
      if (fy !== null && fy < top - 0.3 && !h.wallAhead(V(over.x, top + 0.05, over.z), dir, 0.6) && this.landClear(land.setY(fy))) return { kind: 'vault', top, land };
      return this.ledge(over, dir, top);
    }
    // a ledge he can pull himself onto: room on top (nothing at head height there)
    if (h.wallAhead(V(over.x, top + 0.05, over.z), dir, 0.4)) return null;
    return this.ledge(over, dir, top);
  }
  // up onto what is under his feet there, as deep on it as it goes and clear; on a thin wall he stood in the air behind
  // it and fell into the trunk or the man there (doc 21 A14)
  ledge(over, dir, top) {
    for (const on of [0.3, 0.05, -0.1]) {
      const land = over.clone().addScaledVector(dir, on).setY(top), f = this.h.floorAt(land, top + 0.1);
      if (f !== null && f > top - 0.15 && this.landClear(land)) return { kind: 'climb', top, land };
    }
    return null;
  }

  // where a vault ends: not in a trunk, a prop, a wall or a person (game/solid.js); else there is no vault
  landClear(p) { const so = this.h.game && this.h.game.solid; return !so || !so.on || so.clearAt(p, { self: this.state }); }

  // the water he stands in: none on a deck, a ferry or a bridge whose floor under his feet is at the water or over it
  // (the river bed alone said "deep": he swam on the planks)
  depthUnder() {
    const s = this.state; const d = this.waterDepth(s.pos); if (d <= 0) return 0;
    const f = this.h.floorAt(s.pos, s.pos.y); return f !== null && f > WATER_Y - 0.08 && f - (WATER_Y - d) > 0.3 ? 0 : d;
  }

  waterDepth(p) {
    const g = this.h.world.heightAt(p, false); if (g === null) return 0; if (WATER_Y === RIVER_Y || g >= WATER_Y) return Math.max(0, WATER_Y - g);
    const G = this.h.game; return Math.max(0, WATER_Y - g - (G && G.places && G.root ? G.places.lift(p.clone().sub(G.root.position), g) : 0));          // (a flood: on its hill, on a floor it is less deep)
  }

  // input: { f, r (camera relative, -1..1), run, sprintTap, sprintHeld, jump, crouchToggle, aimCap, speedCap }
  update(dt, inp) {
    const h = this.h, s = this.state, S = h.manifest.speeds_mps;
    this.regen(dt);
    if (inp.crouchToggle && !this.swim) { this.crouch = !this.crouch; }
    // an action under way (vault, climb): it moves the hero by itself
    if (this.action) { this.runAction(dt); return; }

    const mag = Math.min(1, Math.hypot(inp.f, inp.r));
    const moving = mag > 0.1;
    // sprint: double tap and hold (keys, pad), or the stick pushed past its edge (touch); no bala needed
    // (two taps within 0.6 s, or within ten frames on a slow computer)
    this.frameNo = (this.frameNo || 0) + 1;
    if (inp.sprintTap) { const t = performance.now(); this.sprintTaps = this.sprintTaps.filter((x) => t - x.t < 600 || this.frameNo - x.f <= 10); this.sprintTaps.push({ t, f: this.frameNo }); }
    const wantSprint = moving && (inp.sprintEdge || (inp.sprintHeld && this.sprintTaps.length >= 2) || (inp.sprintHeld && inp.sprintAlways));
    if (!inp.sprintHeld && !inp.sprintEdge && this.sprintTaps.length > 1) this.sprintTaps = this.sprintTaps.slice(-1);          // (the newest: with the oldest kept, who ran and then tapped twice did not sprint)
    if (wantSprint && this.crouch) this.crouch = false;
    const depth = this.depthUnder();
    this.swim = depth > SWIM_DEPTH; this.wade = !this.swim && depth > WADE_DEPTH;
    if (this.swim) this.crouch = false;
    let target, mode;
    if (this.swim) {
      const fast = (inp.sprintHeld || inp.sprintEdge) && this.bala > 0 && !this.winded;
      target = moving ? (fast ? SPEED.swimFast : SPEED.swim) * mag : 0; mode = 'swim';
      if (fast && moving) { this.spend(BALA.swimFast * dt); if (this.bala <= 0) this.winded = true; }
    } else if (this.crouch) { target = moving ? SPEED.sneak * mag : 0; mode = moving ? 'sneak' : 'crouch'; }
    else if (wantSprint) {
      // running is free, as in GTA (the owner: "a limit while running is not needed"); the bala is for the special
      // moves: the dodge-roll, the heavy blow, the shove, the jump and the climb, the fast swim (and the horse's gallop)
      target = SPEED.sprint * mag; mode = 'sprint';
    } else if (moving && (inp.run || wantSprint)) { target = S.run * mag; mode = 'run'; }
    else { target = moving ? S.walk * Math.min(1, mag * 1.25) : 0; mode = moving ? 'walk' : 'stand'; }
    if (s.fast) { target = moving ? S.fast : 0; mode = 'fast'; }
    if (this.wade) target *= 0.6;
    if (!s.fast && inp.speedCap !== undefined) target = Math.min(target, inp.speedCap);
    this.sprinting = mode === 'sprint';
    s.speed += (target - s.speed) * Math.min(1, dt * (target > s.speed ? 4 : 7));
    if (s.speed < 0.02 && target === 0) s.speed = 0;
    s.blocked = '';

    // jump: up (and over what is low), or a vault / climb when something is in front
    const fwd = V(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    if (inp.jump && !this.air && !this.swim && !s.fast) {
      const ob = this.obstacle(moving ? h.moveDir(inp.f, inp.r) : fwd);
      if (ob && this.spend(ob.kind === 'vault' ? BALA.vault : BALA.climb)) this.startAction(ob, moving ? h.moveDir(inp.f, inp.r) : fwd);
      else if (this.bala > 0) { this.air = true; this.vy = JUMP_V; this.crouch = false; this.spend(BALA.jump); h.onJump && h.onJump(); }
      if (this.action) return;
    }

    if (this.dashState) {
      // a dodge-roll or the step of a strike: along its own line, the hero keeps facing where he faced
      const d = this.dashState; d.t += dt;
      this.stepMove(d.dir.clone(), Math.min(d.speed * dt, d.left), true); d.left -= d.speed * dt;
      if (d.t >= d.dur || d.left <= 0) this.dashState = null;
    } else if (moving) {
      const dir = h.moveDir(inp.f, inp.r);
      if (!inp.keepYaw) {
        const want = Math.atan2(dir.x, dir.z);
        let d = want - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        s.yaw += d * Math.min(1, dt * (this.swim ? 4 : 10));
      }
      this.stepMove(dir, s.speed * dt, false);
    }
    // stand on the floor, fall when it is lower, float in deep water
    const floor = s.fast ? h.world.heightAt(s.pos, true) : h.floorAt(s.pos, s.pos.y);
    const depthHere = this.depthUnder();
    if (floor !== null) {
      if (!s.fast && depthHere > SWIM_DEPTH) {
        // afloat: the feet under the surface, a gentle bob
        const want = WATER_Y - CHEST + Math.sin(performance.now() / 600) * 0.04;
        if (this.air || s.pos.y > want + 0.05) { this.vy -= G * dt; s.pos.y = Math.max(want, s.pos.y + this.vy * dt); if (s.pos.y <= want + 1e-3) { this.air = false; this.vy = 0; } }
        else { s.pos.y += (want - s.pos.y) * Math.min(1, dt * 3); this.vy = 0; this.air = false; }
        this.swim = true;
      } else if (this.air) {
        this.vy -= G * dt; s.pos.y += this.vy * dt;
        if (s.pos.y <= floor && this.vy <= 0) { s.pos.y = floor; this.air = false; this.vy = 0; this.lastLanding = performance.now(); h.onLand && h.onLand(); }
      } else if (s.pos.y > floor + 0.05) {
        this.vy -= G * dt; s.pos.y = Math.max(floor, s.pos.y + this.vy * dt);
        if (s.pos.y - floor > 0.6) this.air = true;
      } else { s.pos.y = floor; this.vy = 0; }
    }
    s.vy = this.vy;
    this.mode = this.air ? 'air' : mode;
    this.noise = this.swim ? (moving ? NOISE.swim : 1) : mode === 'sneak' || mode === 'crouch' ? NOISE.sneak : mode === 'sprint' ? NOISE.sprint : mode === 'run' ? NOISE.run : moving ? NOISE.walk : 0;
  }

  dash(dir, dist, dur) { this.dashState = { dir: dir.clone().setY(0).normalize(), speed: dist / dur, t: 0, dur, left: dist }; }
  // one step along dir: slide along walls and fences, stop at people and trunks, climb at most STEP_UP, never off the tiles
  // A long step (a sprint at a low frame rate is 1.6 m) is cut into pieces of 0.3 m at most, each tested: he does not
  // pass through a man or a trunk between two frames.
  stepMove(dir, stepLen, dash) {
    const s = this.state;
    if (s.fast || stepLen <= 0.3) this.stepOne(dir, stepLen, dash); else this.stepLong(dir, stepLen, dash);
    if (this.closedIn) this.closedIn.tried(stepLen);          // (solid things closed round him: out)
  }
  stepLong(dir, stepLen, dash) {
    const s = this.state;
    const n = Math.ceil(stepLen / 0.3);
    for (let i = 0; i < n; i++) { const x = s.pos.x, z = s.pos.z; this.stepOne(dir.clone(), stepLen / n, dash); if (s.pos.x === x && s.pos.z === z) break; }
  }
  stepOne(dir, stepLen, dash) {
    const h = this.h, s = this.state;
    if (!s.fast) {
      const n = h.wallAhead(s.pos, dir, stepLen) || (this.fenceAhead(s.pos, dir, stepLen)?.normal);
      if (n) {                                   // slide along the wall
        n.y = 0; n.normalize(); dir.addScaledVector(n, -dir.dot(n)); if (dir.lengthSq() < 1e-4) stepLen = 0; else dir.normalize();
        if (h.wallAhead(s.pos, dir, stepLen) || this.fenceAhead(s.pos, dir, stepLen)) stepLen = 0;
        s.blocked = 'wall';
      }
    }
    const next = s.pos.clone().addScaledVector(dir, stepLen);
    if (!s.fast && stepLen > 0) {
      const who = h.bumpInto(next, s.pos);
      if (who) { stepLen = 0; next.copy(s.pos); s.blocked = who; if (dash && this.dashState) this.dashState.left = 0; }
    }
    if (stepLen <= 0) return;
    const fy = s.fast ? h.world.heightAt(next, true) : this.air ? h.floorAt(next, s.pos.y) : h.floorAt(next, Math.max(s.pos.y, this.swim ? WATER_Y - CHEST : s.pos.y));
    if (fy === null) s.blocked = 'edge of the built world';
    else { s.pos.x = next.x; s.pos.z = next.z; s.floor = fy; }
  }
  startAction(ob, dir) {
    const s = this.state;
    const dur = ob.kind === 'vault' ? 0.62 : 0.95;
    this.action = { kind: ob.kind, t: 0, dur, from: s.pos.clone(), to: ob.land.clone(), top: ob.top, dir: dir.clone() };
    s.yaw = Math.atan2(dir.x, dir.z); s.speed = 0; this.crouch = false; this.air = false; this.vy = 0;
    this.mode = ob.kind;
    this.h.onAction && this.h.onAction(ob.kind);
  }
  runAction(dt) {
    const a = this.action, s = this.state;
    a.t += dt; const k = Math.min(1, a.t / a.dur);
    const p = a.from.clone().lerp(a.to, a.kind === 'climb' ? Math.max(0, (k - 0.45) / 0.55) : k);
    // the arc: over the top of the wall (vault), or up the face then onto it (climb)
    if (a.kind === 'vault') p.y = THREE.MathUtils.lerp(a.from.y, a.to.y, k) + Math.sin(k * Math.PI) * Math.max(0.35, a.top - Math.max(a.from.y, a.to.y) + 0.25);
    else p.y = k < 0.6 ? THREE.MathUtils.lerp(a.from.y, a.top + 0.05, k / 0.6) : a.top;
    s.pos.copy(p); s.speed = a.kind === 'vault' ? 3 : 1;
    this.mode = a.kind;
    if (k >= 1) { s.pos.copy(a.to); this.action = null; s.speed = 0; this.mode = 'stand'; this.h.onLand && this.h.onLand(); }
  }
}

// where the segment p->q crosses a->b: the fraction along p->q (0..1), else null
function segX(px, pz, qx, qz, ax, az, bx, bz) {
  const rx = qx - px, rz = qz - pz, sx = bx - ax, sz = bz - az;
  const den = rx * sz - rz * sx; if (Math.abs(den) < 1e-9) return null;
  const t = ((ax - px) * sz - (az - pz) * sx) / den, u = ((ax - px) * rz - (az - pz) * rx) / den;
  return t >= 0 && t <= 1 && u >= -0.02 && u <= 1.02 ? t : null;
}
