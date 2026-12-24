// The rules of riding an elephant, without a picture or a sound (elephant.js draws and asks the world; doc 09 C10, doc
// 08 C11): how heavy he is, how he turns, what a charge costs, whom it hurts, what frightens him and what he does then.
// Plain numbers and no imports, so preview/test_elephant_rules.mjs tries them with node in a second.
//
//   gait 0 stands, 1 walks, 2 walks fast, 3 charges.  Each gait has its own clip and its feet hold the ground only at
//   the clip's own speed; between two gaits gaitMix() blends the clips by their strides, so they hold it there too.
export const SPEED = [0, 1.6, 4.2, 5.6];              // m/s, the clips' own (game/world/life.json, pipeline/animals.py)
export const BODY = {
  half: 0.8, back: -1.7, front: 1.75,                 // the capsule he fills: half width, tail and forehead (m from his middle)
  acc: 1.15, accCharge: 2.8, brake: 2.1, creep: 0.8,  // m/s2; creep: the slow arc of a standing elephant who is asked to turn
  climb: 0.62, drop: 1.3, ford: 1.7,                  // steepest rise, highest edge (m), deepest water (m)
};
export const CHARGE = { wind: 1.15, drain: 7.5, need: 28, regen: 4.2, regenWalk: 2.4, tired: 30 };
export const FEAR = { warn: 55, calm: 32, bolt: 100, warnS: 1.7, boltS: 6.5, after: 38, refuseS: 3.8, fireM: 7, fire: 40, blow: 1.3, bump: 18, goad: 11, rest: 6.5, walk: 3.2, quiet: 1.4 };
export const SWEEP = { every: 1.7, dur: 0.95, hit: 0.42, reach: 2.7 };          // the trunk and the tusks swung at who stands before him (reach: m from his forehead)
export const TRUMPET = { every: 7, s: 3.97, radius: 16, foeM: 11 };

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---- the clips for a speed.  T: seconds of a cycle of each clip { walk, trot, charge }.
// Returns the weights and the cycles a second: a foot on the ground goes back sum(w * stride) a cycle, so at
// v / sum(w * stride) cycles a second it stands still on the earth.  (idle has no stride.)
export function gaitMix(v, T) {
  const w = { idle: 0, walk: 0, trot: 0, charge: 0 }; v = Math.max(0, v);
  if (v <= BODY.creep) { w.walk = v / BODY.creep; w.idle = 1 - w.walk; }
  else if (v <= SPEED[1]) w.walk = 1;
  else if (v <= SPEED[2]) { w.trot = (v - SPEED[1]) / (SPEED[2] - SPEED[1]); w.walk = 1 - w.trot; }
  else { w.charge = clamp((v - SPEED[2]) / (SPEED[3] - SPEED[2]), 0, 1); w.trot = 1 - w.charge; }
  const stride = w.walk * SPEED[1] * T.walk + w.trot * SPEED[2] * T.trot + w.charge * SPEED[3] * T.charge;
  return { w, stride, hz: stride > 1e-6 && v > 1e-3 ? v / stride : 0 };
}
// when each foot comes down and how long it stays, in shares of a cycle (pipeline/animals.py ELE_GAIT); z: how far
// ahead of his middle it stands
export const FEET = [{ n: 'hind_upper.L', off: 0, z: -0.9 }, { n: 'front_upper.L', off: 0.24, z: 0.76 }, { n: 'hind_upper.R', off: 0.5, z: -0.9 }, { n: 'front_upper.R', off: 0.74, z: 0.76 }];
// in a turn a foot on the ground must also go sideways under him (else it slides): how far (m) a foot is to the side at
// phase ph, turning w rad/s at hz cycles a second.  In the air it comes back the other way.
export function sideStep(foot, ph, w, hz, duty = 0.6) {
  if (hz < 1e-3) return 0;
  const p = (((ph - foot.off) % 1) + 1) % 1, reach = -w * foot.z * (duty / hz) / 2;
  if (p < duty) return reach * (2 * p / duty - 1);
  const u = (p - duty) / (1 - duty), s = u * u * (3 - 2 * u); return reach * (1 - 2 * s);
}
export const turnRadius = (v) => 1.5 + v * 1.25;

// ================================================================ his body and his mind
// free: he does as he is asked; wind: the warning before a charge; charge; refuse: he stands and shakes his head;
// bolt: he runs from what frightened him, whoever sits on him
export class Elephant {
  constructor() {
    this.gait = 0; this.speed = 0; this.yaw = 0; this.yawRate = 0; this.stamina = 100;
    this.mode = 'free'; this.t = 0; this.fear = 0; this.uneasy = false; this.warnT = 0; this.scareT = 99;
    this.src = null; this.goads = []; this.clock = 0; this.trumpetT = -99; this.calmT = -99; this.ev = [];
  }
  get charging() { return this.mode === 'charge'; }
  get wild() { return this.mode === 'bolt'; }
  say(kind, more) { this.ev.push({ kind, ...more }); }
  events() { const e = this.ev; this.ev = []; return e; }

  // ---- what the rider asks
  faster() {
    if (this.mode === 'bolt' || this.mode === 'refuse' || this.mode === 'wind') return false;
    if (this.gait < 2) { if (this.gait === 1 && this.uneasy) return this.goad('uneasy'); this.gait++; return true; }
    if (this.gait >= 3) return false;
    if (this.uneasy) return this.goad('uneasy');
    if (this.stamina < CHARGE.need) return this.goad('tired');
    this.mode = 'wind'; this.t = 0; this.say('wind'); return true;
  }
  slower() {
    if (this.mode === 'bolt' || this.mode === 'refuse') return false;
    if (this.mode === 'wind') { this.mode = 'free'; this.gait = 1; return true; }
    if (this.mode === 'charge') this.endCharge('told');
    else this.gait = Math.max(0, this.gait - 1);
    return true;
  }
  stop() { if (this.mode === 'bolt') return false; if (this.mode === 'wind' || this.mode === 'charge') this.mode = 'free'; this.gait = 0; return true; }
  // pressed on although he is tired or afraid: he minds it, and the third time in ten seconds he will not go at all
  goad(why) {
    this.goads = this.goads.filter((t) => this.clock - t < 10); this.goads.push(this.clock);
    this.say('no', { why }); this.scare(FEAR.goad);
    if (this.goads.length >= 3 && this.mode === 'free') this.refuse();
    return false;
  }
  refuse() { this.mode = 'refuse'; this.t = 0; this.gait = 0; this.goads = []; this.say('refuse'); }
  trumpet() {
    if (this.mode === 'bolt' || this.mode === 'wind' || this.clock - this.trumpetT < TRUMPET.every) return false;
    this.trumpetT = this.clock; this.say('trumpet'); return true;
  }
  // he swings his trunk and tusks at who stands before him: not while he is afraid, and not twice a second
  sweep() {
    if ((this.mode !== 'free' && this.mode !== 'charge') || this.uneasy || this.clock - (this.sweepT ?? -99) < SWEEP.every) return false;
    this.sweepT = this.clock; this.stamina = Math.max(0, this.stamina - 2); this.say('sweep'); return true;
  }
  // the rider's hand on his head and a low word
  calm() {
    if (this.clock - this.calmT < 1.1) return false; this.calmT = this.clock;
    this.fear = Math.max(0, this.fear - (this.speed < 0.3 ? 34 : 20));
    if (this.mode === 'bolt') this.t += 1.2;
    if (this.mode === 'refuse' && this.fear < FEAR.calm) this.t = FEAR.refuseS;
    this.say('calm'); return true;
  }
  // something frightens or hurts him.  from: where it is from him { x, z } (he runs the other way)
  scare(n, from = null) { if (n <= 0) return; this.fear = Math.min(130, this.fear + n); this.scareT = 0; if (from && Math.hypot(from.x, from.z) > 1e-3) this.src = { x: from.x, z: from.z }; }
  endCharge(why) { if (this.mode !== 'charge') return; this.mode = 'free'; this.gait = why === 'tired' ? 1 : 2; this.say('charge_end', { why }); }
  // he ran into something that does not give way
  hit(hard) {
    const v = this.speed; this.speed = 0; this.yawRate *= 0.3;
    if (this.mode === 'charge') { this.endCharge('wall'); this.stamina = Math.max(0, this.stamina - 12); }
    if (this.mode !== 'bolt') this.gait = 0;
    if (hard && v > 3) { this.scare(FEAR.bump); this.say('crash', { v }); }
    return v;
  }

  // one step.  o: { want (the way to go, radians, or null), turn (-1 .. 1, the keys), hold (the stick is pushed), fire
  // { d, x, z } or null, grade (rise over run ahead), depth }.  Returns { speed, yaw }; the caller moves him if he can.
  step(dt, o = {}) {
    this.clock += dt; this.t += dt; this.scareT += dt;
    // ---- his mind
    if (o.fire && o.fire.d < FEAR.fireM) this.scare((1 - o.fire.d / FEAR.fireM) * FEAR.fire * dt, o.fire);
    if (this.scareT > FEAR.quiet) this.fear = Math.max(0, this.fear - (this.speed < 0.3 ? FEAR.rest : FEAR.walk) * dt);
    if (!this.uneasy && this.fear >= FEAR.warn && this.mode !== 'bolt') { this.uneasy = true; this.warnT = 0; if (this.mode === 'wind' || this.mode === 'charge') this.mode = 'free'; this.gait = Math.min(this.gait, 2); this.say('warn'); }
    if (this.uneasy) {
      this.warnT += dt;
      if (this.fear < FEAR.calm) { this.uneasy = false; this.say('settled'); }
      else if (this.fear >= FEAR.bolt && this.mode !== 'bolt') {
        if (this.warnT >= FEAR.warnS) { this.mode = 'bolt'; this.t = 0; this.uneasy = false; this.boltYaw = this.src ? Math.atan2(-this.src.x, -this.src.z) : this.yaw; this.say('bolt'); }
        else this.fear = Math.min(this.fear, FEAR.bolt + 20);              // never without the warning first
      }
    }
    // ---- his state
    if (this.mode === 'wind' && this.t >= CHARGE.wind) { this.mode = 'charge'; this.gait = 3; this.t = 0; this.say('charge'); }
    if (this.mode === 'charge') { this.stamina -= CHARGE.drain * dt; if (this.stamina <= 0) { this.stamina = 0; this.endCharge('tired'); } }
    else if (this.mode === 'bolt') { this.stamina = Math.max(0, this.stamina - 3 * dt); if (this.t >= FEAR.boltS) { this.mode = 'free'; this.gait = 0; this.fear = Math.min(this.fear, FEAR.after); this.say('spent'); } }
    else this.stamina = Math.min(100, this.stamina + (this.gait <= 1 ? CHARGE.regen : CHARGE.regenWalk) * dt);
    if (this.mode === 'refuse' && this.t >= FEAR.refuseS) { this.mode = 'free'; this.say('again'); }
    if (this.mode === 'free' && this.gait === 0 && o.hold) this.gait = 1;
    // ---- how fast
    const turning = o.turn || (o.want != null && Math.abs(wrap(o.want - this.yaw)) > 0.25);
    let v = SPEED[this.gait];
    if (this.mode === 'wind') v = SPEED[1]; else if (this.mode === 'refuse') v = 0; else if (this.mode === 'bolt') v = 5.0;
    else if (this.gait === 0 && o.turn) v = BODY.creep;
    const g = o.grade || 0; if (g > 0.08) v *= clamp(1 - (g - 0.08) * 1.5, 0.35, 1); else if (g < -0.22) v = Math.min(v, SPEED[1] * 1.4);
    if ((o.depth || 0) > 0.7) v = Math.min(v, SPEED[1]);
    // no elephant walks into a fire: close before it he stands, whatever he is told (he may be turned away)
    if (o.fire && o.fire.d < 4.2 && this.mode !== 'bolt' && (o.fire.x * Math.sin(this.yaw) + o.fire.z * Math.cos(this.yaw)) > 0.35 * o.fire.d) { if (this.gait > 0 && this.clock - (this.balkT ?? -99) > 6) { this.balkT = this.clock; this.say('balk'); } v = o.turn || turning ? Math.min(v, 0.5) : 0; if (this.mode === 'wind' || this.mode === 'charge') this.mode = 'free'; this.gait = Math.min(this.gait, 1); }
    if (Math.abs(this.yawRate) > 0.3 && this.gait === 3) v *= 0.92;       // a charge is straight; a turn costs speed
    const up = this.mode === 'charge' || this.mode === 'bolt' ? BODY.accCharge : BODY.acc;
    this.speed += clamp(v - this.speed, -BODY.brake * dt, up * dt);
    // ---- where to: the turn builds up and dies away, as his weight does
    let w = 0; const max = Math.max(this.speed, 0.55) / turnRadius(this.speed);
    let want = o.want; if (this.mode === 'bolt') want = this.boltYaw + 0.35 * Math.sin(this.t * 1.7);
    if (this.mode === 'refuse') w = 0;
    else if (o.turn && this.mode !== 'bolt') w = clamp(-o.turn, -1, 1) * max;
    else if (want != null && (turning || Math.abs(wrap(want - this.yaw)) > 0.01)) w = clamp(wrap(want - this.yaw) * 1.5, -max, max);
    this.yawRate += (w - this.yawRate) * Math.min(1, dt * 2.6);
    if (this.speed < 0.05 && !w) this.yawRate = 0;
    this.yaw = wrap(this.yaw + this.yawRate * dt);
    return { speed: this.speed, yaw: this.yaw };
  }
  // left to himself: he rests
  rest(dt) { this.clock += dt; this.t += dt; this.scareT += dt; this.speed = 0; this.yawRate = 0; this.gait = 0; this.mode = 'free'; this.uneasy = false; this.stamina = Math.min(100, this.stamina + CHARGE.regen * dt); this.fear = Math.max(0, this.fear - FEAR.rest * dt); }
}

// ================================================================ whom he runs into
// who: { foe, revered, story } (story: somebody the mission or the book needs); how: 'charge' | 'fast' | 'bolt' | 'walk' |
// 'sweep' (the trunk).
// toss: metres thrown aside; dmg: on a foe's 100; down: he lies a while; crime and dharma: harm done to the peaceful
// (adharma, and the king's justice if somebody saw it: heat.js).  What a frightened elephant does weighs less: the
// rider was warned, but he did not order it.  The revered and the story's people always get out of the way unhurt.
export function impact(who, how) {
  if (how === 'walk') return { toss: 0, dmg: 0, down: false, crime: null, dharma: 0 };
  if (who.revered || who.story) return { toss: 1.6, dmg: 0, down: false, crime: null, dharma: 0, aside: true };
  const hard = how !== 'fast' && how !== 'sweep';
  if (who.foe) return { toss: hard ? 3.2 : how === 'sweep' ? 2.2 : 1.3, dmg: hard ? 62 : how === 'sweep' ? 34 : 22, down: false, crime: null, dharma: 0 };
  if (!hard) return { toss: 1.2, dmg: 0, down: false, crime: 'strike_person', dharma: -2 };
  return { toss: 2.8, dmg: 0, down: true, crime: 'down_person', dharma: how === 'bolt' ? -3 : -8 };
}
// is the point (dx, dz from his middle, his way yaw) inside him, `pad` wider?  Returns where it lies: { along, side, in, out }
export function inBody(dx, dz, yaw, pad = 0) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), along = dx * fx + dz * fz, side = dx * fz - dz * fx;       // side + is his left
  const a = clamp(along, BODY.back + BODY.half, BODY.front - BODY.half), d = Math.hypot(along - a, side), r = BODY.half + pad;
  return { along, side, a, d, in: d < r, out: r - d };
}

// ================================================================ an open place for him and his keeper
// h(x, z): the ground's height or null (off the built land, a hole); solid(x, z, r): something stands within r.  The
// nearest place round 0, 0 where a body of his size can stand and turn, on ground that may slope or roll but not break, dry,
// with a clear way out of 14 m at least.  Returns { x, z, yaw, run } or null.  Never asks for flat land.
export function findPlace(h, solid, o) { const g = placeSteps(h, solid, o); for (;;) { const r = g.next(); if (r.done) return r.value; } }
// the same, one try at a time (a frame each on a phone)
export function* placeSteps(h, solid, o = {}) {
  const R = o.r ?? 70, room = o.room ?? 4.5, dry = o.dry ?? -1e9;
  let best = null, bs = 1e9;
  for (let i = 0, n = o.tries ?? 90; i < n; i++) {
    const r = R * Math.sqrt(i / n), a = i * 2.39996, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (r * 0.6 >= bs + 20) break;                                                   // nothing farther out can beat it
    yield i;
    const y = h(x, z); if (y === null || y < dry) continue;
    let rough = 0, ok = true;
    for (let k = 0; k < 8 && ok; k++) {
      const b = k * Math.PI / 4, q = h(x + Math.cos(b) * room, z + Math.sin(b) * room), p = h(x + Math.cos(b) * room / 2, z + Math.sin(b) * room / 2);
      if (q === null || p === null || q < dry) { ok = false; break; }
      rough = Math.max(rough, Math.abs(q - y) / room, Math.abs(p - y) / (room / 2));
      if (rough > 0.3) ok = false;
    }
    if (!ok || solid(x, z, room)) continue;
    if (o.wall) { for (let k = 0; k < 4 && ok; k++) if (o.wall(x, z, k * Math.PI / 2, room)) ok = false; if (!ok) continue; }
    // the longest clear way out
    let run = 0, yaw = 0;
    for (let k = 0; k < 12; k++) {
      const b = k * Math.PI / 6, sx = Math.sin(b), sz = Math.cos(b); let d = room, py = y;
      for (; d <= 42; d += 3) { const q = h(x + sx * d, z + sz * d); if (q === null || q < dry || Math.abs(q - py) > 1.3 || solid(x + sx * d, z + sz * d, 1.3)) break; py = q; }
      if (d > run && !(o.wall && o.wall(x, z, b, d))) { run = d; yaw = b; }
    }
    if (run < 14) continue;
    const s = r * 0.6 + rough * 60 - Math.min(run, 40) * 0.5; if (s < bs) { bs = s; best = { x, y, z, yaw, run, rough }; }
  }
  return best;
}
