// How a foe drives his chariot, and how anybody of the foe on wheels or in the saddle gives way to the hero (tactics.js calls it).
// He fought like a man on foot, his team of four metres before him: it stood in the hero, who could not ride off and was beaten to
// death in the middle of it (chapter 15, on the way to Ashvatthama).  Now
//   he comes on at a trot, passes at 2.5 to 3 m (4 m beside a chariot), thrusts once as he passes, drives on, is open while he turns
//     wide, and goes round at 16 m until his turn comes again;
//   the wheels only roll forward and turn on a circle of 4 m; a nose that would come nearer than KEEP to the hero turns off or
//     stops; and if the two bodies touch all the same (he rode into it), the foe is moved off, never the hero;
//   who has not seen the hero follows him far off (FAR) while the stage wants a talk of him and no fight.
// Check: test_foe_car.mjs.
import * as THREE from 'three';
import { SHAPE, R_PERSON, capsule, segDist } from '../solid_bodies.js';
import { animateHorse, CHARIOT } from './mount.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z);
const turnBy = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), at = (yaw) => V(Math.sin(yaw), 0, Math.cos(yaw));
export const PASS = 2.5, RING = 16, KEEP = 0.7, FAR = [48, 62], NEAR_LOOK = 130;
const RADIUS = 4, PULL = 4, PART = 3;          // m of its circle, m/s2, m/s at which it is moved off a body it touches
export { SHAPE };
export const onCar = (n) => !!(n.mountObj && n.role && n.role.mount === 'chariot');

// (a car that stands keeps its nose where it is: who does not move is turned to the hero, game.js)
const stand = (n) => { n.speed = 0.06; n.walkDir = at(n.yaw); };
// the hero as a body, in the mission's frame: himself, his horse or his team
const _h = { pos: V(), yaw: 0, shape: null, r: R_PERSON, h: 1.75, state: 'stand' }, _c1 = {}, _c2 = {}, _p = V(), _q = V();
export function heroBody(h, g) {
  const m = h.mount || {}, x = m.riding ? m.horse : m.driving ? m.chariot : null; _h.pos.copy(x ? x.pos : h.state.pos).sub(g.root.position); _h.pos.y = 0;
  _h.yaw = x ? x.yaw : h.state.yaw; _h.shape = m.riding ? SHAPE.horse : m.driving ? SHAPE.chariot : null; return _h;
}
// m between the two bodies (below 0: in each other), looked at from above
const gap = (B, pos, yaw, shape) => { const a = capsule({ shape: { ...shape, mid: 0 }, pos: flat(pos), yaw }, _c1), b = capsule(B, _c2); a.a.y = a.b.y = b.a.y = b.b.y = 0; return segDist(a.a, a.b, b.a, b.b, _p, _q) - a.r - b.r; };
export function gapTo(h, g, n, shape) { return gap(heroBody(h, g), n.pos, n.yaw, shape); }
export const middle = (B) => flat(B.pos).addScaledVector(at(B.yaw), (B.shape.front + B.shape.back) / 2);
// where he will be in half a second (his way since the last step, smoothed)
const _b2 = { pos: V() }; function soon(T, B, dt) { const v = T.heroV || (T.heroV = V()), w = T.heroP; if (w && dt > 0) v.lerp(_p.copy(B.pos).sub(w).divideScalar(dt).clampLength(0, 14), Math.min(1, dt * 6)); (T.heroP || (T.heroP = V())).copy(B.pos); const p = _b2.pos; Object.assign(_b2, B); _b2.pos = p.copy(B.pos).addScaledVector(v, 0.6); return _b2; }
// how far to the side of the hero's middle a pass goes
export function passAt(B, shape) { return B.shape ? Math.max(PASS + 0.3, (B.shape.front - B.shape.back) / 2 + B.shape.r + shape.r + 0.5) : PASS; }

// off the hero he touches: straight away from him, or along him where a wall is
export function giveWay(tac, n, shape, dt) {
  const g = tac.g, h = tac.h, B = heroBody(h, g), d = gap(B, n.pos, n.yaw, shape); if (d >= 0.25) return false;
  const away = _p.clone().sub(_q).setY(0); if (away.lengthSq() < 1e-4) away.copy(flat(n.pos).sub(B.pos)); if (away.lengthSq() < 1e-4) away.copy(at(n.yaw + Math.PI / 2)); away.normalize();
  const go = [away, V(away.z, 0, -away.x), V(-away.z, 0, away.x)].find((v) => open(tac, n, v, 0.3)); if (!go) return false;
  g.sys.moveThing(n, g.onGround(n.pos.clone().addScaledVector(go, Math.min(0.3 - d, (PART + (n.tac.heroV ? n.tac.heroV.length() * 0.7 : 0)) * dt)))); tac.counts.gaveWay = (tac.counts.gaveWay || 0) + 1; return true;
}
const open = (tac, n, dir, m) => { const g = tac.g, h = tac.h, p = g.sceneOf(n.pos); return !(h.wallAhead && h.wallAhead(p, dir, m + 0.9)) && !(h.treeAt && h.treeAt(p.clone().addScaledVector(dir, m), 0.8)); };

// one step of the wheels toward a goal; false: something is in the way
function roll(tac, n, goal, speed, dt) {
  const g = tac.g, h = tac.h, T = n.tac, S = SHAPE.chariot, B = heroBody(h, g), to = flat(goal).sub(flat(n.pos)); T.carV = T.carV || 0; const B2 = soon(T, B, dt), near = (pos, yaw) => Math.min(gap(B, pos, yaw, S), gap(B2, pos, yaw, S));
  if (T.backT > 0) {          // back from a wall, the nose swinging to his side
    T.backT -= dt; const f = at(n.yaw), s = 1.6 * dt; T.carV = -1.6; if (open(tac, n, f.clone().negate(), 1.6) && gap(B, n.pos.clone().addScaledVector(f, -s), n.yaw, S) > KEEP) g.sys.moveThing(n, g.onGround(n.pos.clone().addScaledVector(f, -s)));
    n.yaw += 0.7 * dt * (T.side || 1); stand(n); return true;
  }
  const want = Math.atan2(to.x, to.z), off = turnBy(want, n.yaw); let v = THREE.MathUtils.clamp(Math.abs(off) > 1.2 ? Math.min(speed, 3.2) : speed, T.carV - 2 * PULL * dt, Math.max(0, T.carV) + PULL * dt);
  const max = (Math.max(v, 0.6) / RADIUS) * dt, step = (yaw, s) => n.pos.clone().addScaledVector(at(yaw), s * dt);
  let yaw = n.yaw + THREE.MathUtils.clamp(off, -max, max); const now0 = near(n.pos, n.yaw); let next = step(yaw, v), room = near(next, yaw);
  // too near the hero and coming nearer: the side that leads away from him, else he reins in
  // (looked for a team's stopping way ahead: at 7 m/s it is four metres long before it stands)
  const ahead = (y) => near(n.pos.clone().addScaledVector(at(y), Math.min(5, v * v / 4 / PULL + v * 0.25)), y);
  if (ahead(yaw) < KEEP && room < now0) {
    const a = n.yaw + max, b = n.yaw - max, ra = ahead(n.yaw + 0.5), rb = ahead(n.yaw - 0.5); yaw = ra > rb ? a : b;
    if (Math.max(ra, rb) < KEEP || room < KEEP) v = Math.max(0, T.carV - 9 * dt); next = step(yaw, v); room = near(next, yaw); if (room < 0.3 && room < now0) { v = 0; next = n.pos.clone(); yaw = n.yaw; }
  }
  const f = at(yaw); if (v > 0 && !open(tac, n, f, S.front + 1 + v * 0.3)) { T.carV = 0; T.backT = 1.4; T.side = -(T.side || 1); stand(n); return false; }
  // (behind another car of his own side: slower)
  for (const m of g.sys.foes()) if (m !== n && onCar(m) && !m.down) { const q = flat(m.pos).sub(flat(n.pos)), l = q.length(); if (l < 9 && l > 0.1 && q.dot(f) / l > 0.6) { v *= 0.4; next = step(yaw, v); break; } }
  g.sys.moveThing(n, g.onGround(next)); n.yaw = yaw; T.carV = v; n.speed = Math.max(v, 0.06); n.walkDir = f; return true;
}
// the wheels turn and the team trots (prop_looks.js hangs them on the car)
export function carLook(n, dt) { const L = n.mountObj && n.mountObj.userData.car, v = (n.tac && n.tac.carV) || 0; if (!L) return; if (L.wheels) L.wheels.rotation.x += v * dt / CHARIOT.wheelR; for (const H of L.horses) animateHorse(H, v, dt); }

// the stage wants a talk of him and no fight: nobody is sent for him from afar (tactics.js), and a car keeps its distance
export function peace(g) {
  const c = g.runner && g.runner.ctx, L = ((c && c.stage && c.stage.objectives) || []).filter((o) => !o.optional && !(c.doneObjectives && c.doneObjectives.has(o.id)));
  return L.some((o) => /^(talk_to|recite)$/.test(o.type)) && !L.some((o) => /^(defeat|defend|survive|escape|chase|tail)$/.test(o.type));
}
// who has not seen him: he keeps 48 to 62 m off and drives along, so that the hero is watched and has his peace
export function shadow(tac, n, hero, dt, d) {
  const to = flat(hero).sub(flat(n.pos)), T = n.tac; if (!T || n.waits || n.hurt || n.hostileFor || !peace(tac.g) || d > NEAR_LOOK || d <= tac.D.sight) { if (T) T.carV = 0; return false; }
  if (d >= FAR[0] && d <= FAR[1]) { T.carV = 0; stand(n); return true; }
  roll(tac, n, d > FAR[1] ? hero : flat(n.pos).sub(to), d > FAR[1] ? Math.min(6, 1.5 + (d - FAR[1]) * 0.4) : Math.min(7.5, 3 + (FAR[0] - d) * 0.5), dt); return true;
}

// one logic step of a foe on his chariot
export function driveCar(tac, n, hero, dt, d, dir, now, over = false) {
  const g = tac.g, T = n.tac, D = tac.D, S = SHAPE.chariot, B = heroBody(tac.h, g), pass = passAt(B, S); n.faceTarget = null; T.side = T.side || (Math.random() < 0.5 ? 1 : -1);
  if (B.shape) hero = middle(B);
  { const q = flat(hero).sub(flat(n.pos)); d = q.length(); if (d > 1e-3) dir = q.divideScalar(d); }
  if (giveWay(tac, n, S, dt)) { T.carV = Math.max(0, (T.carV || 0) - 8 * dt); if (T.state === 'charge') { T.state = 'turn'; T.t = 1.2; tac.release(n); } }
  const f = at(n.yaw), away = () => flat(n.pos).addScaledVector(f, 8);
  // (the hero is down: off him, and wait there)
  if (over) { tac.release(n); T.state = 'ride'; if (d < 12) roll(tac, n, away(), 4, dt); else { T.carV = 0; stand(n); } return true; }
  switch (T.state) {
    case 'charge': {
      T.warn = 'charge'; T.warnK = Math.max(0, 1 - d / RING);
      if (!T.passed) {
        // on the line that touches a circle of the pass's width round him, on the side the nose is already on
        const base = Math.atan2(dir.x, dir.z); if (d > pass + 4) T.passSide = turnBy(n.yaw, base) >= 0 ? 1 : -1;
        const line = base + (T.passSide || 1) * Math.asin(Math.min(1, (pass + 0.15) / Math.max(d, pass + 0.15)));
        roll(tac, n, flat(n.pos).addScaledVector(at(line), 6), D.charge * 0.85, dt);
        if (!T.struck && d < pass + 1) { T.struck = true; if (!tac.wallTo(n)) tac.hitHero(n, T.K.charge || Math.round(T.K.light * 1.4), 'charge'); }
        if (f.dot(dir) < 0 && d < pass + 5) { T.passed = true; T.t = 0.35; }
        if (T.t < -7) { T.state = 'turn'; T.t = 0.6; tac.release(n); }
      } else { roll(tac, n, away(), D.charge * 0.85, dt); if (T.t <= 0) { T.state = 'turn'; T.t = 2.6 * D.open; T.openUntil = now + T.t; tac.release(n); } }
      break;
    }
    // (he reins in behind the hero and swings the team round: the moment to strike him down)
    case 'turn': T.warn = 'open'; roll(tac, n, flat(n.pos).addScaledVector(at(n.yaw + T.side * 0.9), 6), 1.8, dt); if (T.t <= 0) { T.state = 'ride'; T.cd = D.gap[0] + Math.random() * (D.gap[1] - D.gap[0]) + 1.5; } break;
    case 'stagger': T.carV = 0; stand(n); if (T.t <= 0) T.state = 'ride'; break;
    case 'ride':
      if (T.cd <= 0 && d > 10 && d < 34 && Math.abs(turnBy(Math.atan2(dir.x, dir.z), n.yaw)) < 1.9 && now - (tac.chargeAt ?? -99) >= tac.chargePause(n) && tac.turnFree('riders', n)) {
        tac.chargeAt = now; T.state = 'charge'; T.passed = T.struck = false; T.t = 0; T.passSide = 0; tac.counts.charges++; tac.log.push('charge ' + n.id); tac.hint('t_hint_charge'); break;
      }
      { const b = Math.atan2(-dir.x, -dir.z) + T.side * 0.45; roll(tac, n, flat(hero).add(at(b).multiplyScalar(RING)), d > 24 ? 6.5 : 4, dt); }
      break;
    default:          // (what a man on foot does: a car does none of it; who calls the others has called them)
      if (T.state === 'call') for (const m of g.sys.foes()) if (m !== n && m.task === 'fight_player' && flat(m.pos).distanceTo(flat(n.pos)) < D.help) (m.tac || tac.init(m)).alerted = true;
      tac.release(n); T.state = 'ride'; stand(n);
  }
  return true;
}
