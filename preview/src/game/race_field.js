// A race that is really driven (docs/design/28-endings.md, package E11: "Two Old Fools"; the young driver's challenge and the night chase of
// "The Song on the Road").  Plain numbers only, no three.js, no page: preview/test_last_missions_e11.mjs drives it by itself.
//   Track  a middle line (a ring or a road) as points every 2 m: where metre s is, which way it goes, how it bends
//   Field  the cars on it.  Each holds a lane, brakes for a bend, goes round who is slower, and has a habit of his own:
//     block  he drives before who comes up behind him      wide  he swings out in the bends (there is room inside of him)
//     bump   he shouts, leans over and knocks (who brakes or goes wide at the shout gets off)      soft  he does not see the soft sand
//   The player's car is one of them: who is knocked goes aside and loses some pace, and he knocks as well as they do.
//   The pack is drawn a little together round the player (pull), so that there is always somebody to race; on the last round each drives as he can.
// Lanes: metres beside the line, + to the left of the way on.
export const CAR = { len: 5.6, w: 1.75 }, HALF = 8.2, FAST = 11.1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Track {
  // pts: [{x, z}]; closed: the last goes on to the first
  constructor(pts, closed = false, step = 2) {
    this.closed = closed; const P = closed ? [...pts, pts[0]] : pts; let total = 0; for (let i = 1; i < P.length; i++) total += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z);
    const n = this.n = Math.max(2, Math.round(total / step)); this.L = total; this.step = total / n; this.p = []; let i = 1, at = 0, seg = Math.hypot(P[1].x - P[0].x, P[1].z - P[0].z);
    for (let k = 0; k <= n; k++) { const s = Math.min(total, k * this.step); while (s > at + seg + 1e-6 && i < P.length - 1) { at += seg; i++; seg = Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); } const f = seg ? clamp((s - at) / seg, 0, 1) : 0; this.p.push({ x: P[i - 1].x + (P[i].x - P[i - 1].x) * f, z: P[i - 1].z + (P[i].z - P[i - 1].z) * f }); }
    if (closed) this.p.pop(); const m = this.p.length, q = (j) => this.p[closed ? ((j % m) + m) % m : clamp(j, 0, m - 1)];
    this.p.forEach((a, j) => { const b = q(j - 1), c = q(j + 1), l = Math.hypot(c.x - b.x, c.z - b.z) || 1; a.dx = (c.x - b.x) / l; a.dz = (c.z - b.z) / l; });
    this.p.forEach((a, j) => { const b = q(j - 2), c = q(j + 2), d = (j > 1 && j < m - 2) || closed ? 4 : 2; a.k = turn(Math.atan2(c.dx, c.dz) - Math.atan2(b.dx, b.dz)) / (d * this.step); });          // (+: it bends to the left)
  }
  wrap(s) { return this.closed ? ((s % this.L) + this.L) % this.L : s; }
  at(s) {
    const e = this.closed ? 0 : s < 0 ? s : Math.max(0, s - this.L); s = this.closed ? this.wrap(s) : clamp(s, 0, this.L); const u = s / this.step, i = Math.floor(u), f = u - i, m = this.p.length, a = this.p[this.closed ? i % m : Math.min(m - 1, i)], b = this.p[this.closed ? (i + 1) % m : Math.min(m - 1, i + 1)];
    let dx = a.dx + (b.dx - a.dx) * f, dz = a.dz + (b.dz - a.dz) * f; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; return { x: a.x + (b.x - a.x) * f + dx * e, z: a.z + (b.z - a.z) * f + dz * e, dx, dz, k: a.k + (b.k - a.k) * f, sx: dz, sz: -dx };
  }
  point(s, l) { const q = this.at(s); return { x: q.x + q.sx * l, z: q.z + q.sz * l, yaw: Math.atan2(q.dx, q.dz) }; }
  // where (x, z) is on it, looked for round metre s0 (null: everywhere): { s (goes on over the rounds), l }
  near(x, z, s0 = null, reach = 40) {
    const m = this.p.length, j0 = s0 === null ? 0 : Math.round((s0 - reach) / this.step), j1 = s0 === null ? m - 1 : Math.round((s0 + reach) / this.step); let best = null;
    for (let j = j0; j <= j1; j++) { if (!this.closed && (j < 0 || j >= m)) continue; const a = this.p[((j % m) + m) % m], d = (a.x - x) ** 2 + (a.z - z) ** 2; if (!best || d < best.d) best = { d, j }; }
    if (!best) return { s: s0 || 0, l: 0 }; const a = this.p[((best.j % m) + m) % m], rx = x - a.x, rz = z - a.z; return { s: best.j * this.step + rx * a.dx + rz * a.dz, l: rx * a.dz - rz * a.dx };
  }
  // the sharpest bend in the next m metres
  bend(s, m) { let k = 0; for (let d = 0; d <= m; d += 4) { const q = this.at(s + d).k; if (Math.abs(q) > Math.abs(k)) k = q; } return k; }
}
// the ring on the arena road: two straights and two half circles.  c: its middle, north on top; half: metres from the middle to each straight, long: of a
// straight.  It starts at the line, `line` metres up the west straight, and goes north, east, south: the last bend is the south one
export function ring(c, half, long, line) {
  const P = [], N = 24; const z0 = c.z + long / 2, z1 = c.z - long / 2; P.push({ x: c.x - half, z: z0 - line });
  for (let i = 0; i <= N; i++) { const a = Math.PI * i / N; P.push({ x: c.x - half * Math.cos(a), z: z1 - half * Math.sin(a) }); }
  for (let i = 0; i <= N; i++) { const a = Math.PI * i / N; P.push({ x: c.x + half * Math.cos(a), z: z0 + half * Math.sin(a) }); }
  return new Track(P, true);
}
// a road through places: rounded at its corners
export function road(pts, round = 14) {
  const P = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1], la = Math.hypot(a.x - b.x, a.z - b.z), lc = Math.hypot(c.x - b.x, c.z - b.z), r = Math.min(round, la * 0.45, lc * 0.45), p = { x: b.x + (a.x - b.x) / la * r, z: b.z + (a.z - b.z) / la * r }, q = { x: b.x + (c.x - b.x) / lc * r, z: b.z + (c.z - b.z) / lc * r }; for (let j = 0; j <= 8; j++) { const t = j / 8, u = 1 - t; P.push({ x: p.x * u * u + 2 * b.x * u * t + q.x * t * t, z: p.z * u * u + 2 * b.z * u * t + q.z * t * t }); } }
  P.push(pts[pts.length - 1]); return new Track(P, false);
}

export const FIELD_GRID = (i) => ({ s: -1 - 6.9 * Math.floor((i + 1) / 3), l: [0, -4.6, 4.6][(i + 1) % 3] });          // (the player stands at [0]: the middle of the first row)
export const HARD = [0.95, 1.007, 1.025];          // how fast the others are: Easy, Normal, Hard
export class Field {
  // cars: [{ id, top, bend, habit, lane, off, friend }]; o: { hard 0..2, last (the last round: nobody waits), soft: [{ s, l, r }], rnd, half (m to a side), mode: 'race' | 'hunt' }
  constructor(track, cars, o = {}) {
    this.T = track; this.o = { hard: 1, half: HALF, mode: 'race', soft: [], ...o }; this.rnd = o.rnd || Math.random; this.t = 0; this.hero = { s: 0, l: 0, v: 0, push: 0, yaw: 0 }; this.events = [];
    this.cars = cars.map((c, i) => ({ top: 10.3, bend: 8.8, habit: '', lane: 0, off: 0, ...c, i, s: c.s || 0, l: c.l ?? c.lane ?? 0, v: c.v || 0, push: 0, yaw: 0, state: 'run', cool: 3 + i * 0.7 + 3 * this.rnd(), lean: 0, dust: 0 })); if (this.o.mode === 'race') for (const c of this.cars) { c.off += 6 * (this.rnd() - 0.5); c.top *= 1 + 0.012 * (this.rnd() - 0.5); }          // (no two races are the same)
  }
  say(type, car, more) { this.events.push({ type, id: car && car.id, ...more }); }
  take() { const e = this.events; this.events = []; return e; }
  car(id) { return this.cars.find((c) => c.id === id); }
  live() { return this.cars.filter((c) => c.state === 'run'); }
  // the player's car now: where it is, how fast it goes
  see(x, z, yaw, v, jump = false) { const H = this.hero, q = this.T.near(x, z, jump ? null : H.s); if (jump && this.T.closed && q.s > this.T.L - 30) q.s -= this.T.L; H.s = q.s; H.l = q.l; H.v = v; const f = this.T.at(H.s); H.yaw = turn(yaw - Math.atan2(f.dx, f.dz)); return H; }
  place() { return 1 + this.cars.filter((c) => c.state === 'run' && c.s > this.hero.s).length; }
  inSoft(s, l) { const w = this.T.wrap(s); return this.o.soft.some((q) => Math.hypot(Math.min(Math.abs(w - q.s), this.T.closed ? this.T.L - Math.abs(w - q.s) : 1e9), l - q.l) < q.r); }
  // who is before him in his lane, within m: [metres to his back, his pace]
  before(c, l, m, all) { let b = null; for (const o of all) { if (o === c) continue; const d = o.s - c.s; if (d > 0 && d < m + CAR.len && Math.abs(o.l - l) < CAR.w + 0.35 && (!b || d < b[0])) b = [d, o.v, o]; } return b; }
  free(c, l, all) { return Math.abs(l) <= this.o.half - 1.2 && !all.some((o) => o !== c && Math.abs(o.s - c.s) < CAR.len + 1.5 && Math.abs(o.l - l) < CAR.w + 0.3 && Math.abs(o.l - l) < Math.abs(o.l - c.l) + 0.2); }
  step(dt) {
    if (!(dt > 0)) return; this.t += dt; const H = this.hero, run = this.live(), all = [...run, H], k = HARD[this.o.hard] ?? 1; H.hero = true;
    for (const c of run.slice().sort((a, b) => b.s - a.s)) this.o.mode === 'hunt' ? this.hunts(c, all, dt, k) : this.races(c, all, dt, k);
    for (const c of this.cars) if (c.state !== 'run' && c.state !== 'gone') this.leaves(c, dt);
    this.touch(run, dt);
    for (const c of this.cars) { c.cool -= dt; c.s += c.v * dt / clamp(1 - this.T.at(c.s).k * c.l, 0.6, 1.6); c.l = clamp(c.l + c.push * dt, -this.o.half - 4, this.o.half + 4); c.push *= Math.exp(-3.2 * dt); }
  }
  lanes(c, want, rate, dt) { const d = clamp(want - c.l, -rate * dt, rate * dt); c.l += d; c.yaw += ((d / dt) / Math.max(4, c.v) - c.yaw) * Math.min(1, dt * 5); }
  // one of a race
  races(c, all, dt, hard) {
    const T = this.T, H = this.hero, kn = T.bend(c.s, 6 + c.v * 1.1), inner = Math.sign(kn), R = Math.abs(kn) > 0.02 ? 1 / Math.abs(kn) - inner * c.l : 99;
    // drawn a little to the player: who leads by far waits, who fell far back drives harder; on the last round hardly.  slack: whose horses are tired, the one who will most likely go out next
    const gap = H.s + c.off - c.s, P = this.o.last ? [0.05, 0.06] : c.id === this.o.slack ? [0.15, 0.02] : [0.15, 0.17], pull = 1 + clamp(gap / 70, -P[0], P[1]);
    let v = Math.min(c.top, R < 60 ? c.bend * Math.sqrt(Math.max(8, R) / 16) : 99) * hard * pull; if (c.dust > 0) { c.dust -= dt; v *= 0.8; } if (this.inSoft(c.s, c.l)) v = Math.min(v, 7.4);
    let want = c.lane; if (Math.abs(kn) > 0.02) want = c.habit === 'wide' ? -inner * 5.6 : clamp(c.lane + inner * 3.2, -6, 6);
    if (c.habit !== 'soft') for (const q of this.o.soft) { let d = q.s - T.wrap(c.s); if (T.closed && d < -T.L / 2) d += T.L; if (d > -2 && d < 24 && Math.abs(want - q.l) < q.r + 0.9) want = q.l + (want >= q.l ? 1 : -1) * (q.r + 1.1); }
    const d = H.s - c.s, near = Math.abs(d) < 22;
    if (c.habit === 'block' && d < -3 && d > -18 && !(c.tired > this.t)) { want = clamp(H.l, -6, 6); c.held = (c.held || 0) + dt; if (c.held > 7) { c.held = 0; c.tired = this.t + 5; } }          // (he cannot do it for ever: after seven seconds he looks ahead again)
    // the one who knocks: a shout, he leans over for 0.9 s, then he comes
    if (c.habit === 'bump' && !this.o.calm && near) {
      if (!c.lean && c.cool <= 0 && Math.abs(d) < 3.6 && Math.abs(H.l - c.l) < 5.2 && Math.abs(H.l - c.l) > CAR.w) { c.lean = 0.95; this.say('shout', c, { side: Math.sign(H.l - c.l) }); }
    }
    if (c.lean > 0) { c.lean -= dt; if (c.lean <= 0) { c.lean = 0; c.charge = 0.7; } else want = c.l; } if (c.charge > 0) { c.charge -= dt; c.cool = 9 + 3 * this.rnd(); this.lanes(c, H.l, 5.4, dt); } else {
      const b = this.before(c, c.l, 9, all), w = this.before(c, want, 9, all); let to = want;
      if (w && w[1] < v + 0.3) { const s = [w[2].l + CAR.w + 0.7, w[2].l - CAR.w - 0.7].sort((p, q) => Math.abs(p - c.l) - Math.abs(q - c.l)).find((l) => this.free(c, l, all)); if (s !== undefined) to = s; else to = c.l; }
      if (!this.free(c, c.l + Math.sign(to - c.l) * 0.5, all)) to = c.l; if (near && Math.abs(d) < CAR.len && Math.abs(H.l - c.l) < CAR.w + 0.8) { const a = c.l + (c.l > H.l ? 1 : -1) * 1.2; if (this.free(c, a, all)) to = a; } this.lanes(c, clamp(to, 1.2 - this.o.half, this.o.half - 1.2), 2.7, dt);
      if (b && b[0] < CAR.len + 3.4) v = Math.min(v, b[1] + clamp((b[0] - CAR.len - 0.8) * 1.2, -2.5, 3));
    }
    c.v += (v - c.v) * Math.min(1, dt * (v > c.v ? 1.5 : 2.2));
  }
  // one who hunts him: he comes up from behind beside him, holds on there, and grabs.  Knocked aside he falls back; three times, and his car is done
  hunts(c, all, dt, hard) {
    const H = this.hero, side = c.side || (c.side = c.i % 2 ? 1 : -1), busy = this.cars.some((o) => o !== c && o.state === 'run' && o.grab > 0), T = this.T; let want, ds, v; c.rest = (c.rest ?? 2 * this.rnd()) - dt;
    const close = c.rest <= 0 && !busy && this.t > (this.o.grace || 6); ds = H.s - (close ? 0.6 : 13 + 7 * c.i) - c.s; if (close && c.side * H.l > this.o.half - 3.2) c.side = -c.side;
    want = clamp(H.l + c.side * (close ? 2.9 : 1.5), 1 - this.o.half, this.o.half - 1); v = clamp(H.v + ds * 0.55, 0, Math.max(H.v + 1, 12.4) * hard); if (Math.abs(T.bend(c.s, 12)) > 0.03) v = Math.min(v, 10.2);
    const w = this.before(c, c.l, 9, all); if (w && !(close && w[2].hero)) v = Math.min(v, w[1] + clamp((w[0] - CAR.len - 1) * 1.1, -3, 3)); else if (w && w[0] < CAR.len + 0.8 && Math.abs(H.l - c.l) < CAR.w + 0.3) v = Math.min(v, H.v - 0.5);
    if (w && w[2].hero && Math.abs(want - c.l) < 0.4 && w[0] < CAR.len + 1) want = c.l + c.side; this.lanes(c, want, 3, dt); c.v += (v - c.v) * Math.min(1, dt * 2.2);
    const by = Math.abs(c.s - H.s) < 2.6 && Math.abs(Math.abs(c.l - H.l) - 2.9) < 1.3;
    if (close && by) { if (!(c.grab > 0)) { c.grab = 0; this.say('reach', c, { side: Math.sign(c.l - H.l) }); } c.grab += dt; if (c.grab > (this.o.hold || 2.1) / hard) { c.grab = 0; c.rest = (this.o.rest || 7) * (0.8 + 0.4 * this.rnd()); this.say('grab', c); } } else if (c.grab > 0) { c.grab = Math.max(0, c.grab - dt * 1.5); if (!c.grab) this.say('miss', c); }
  }
  // he is out of the race: to the side, and he stands
  leaves(c, dt) { const s = c.l >= 0 ? 1 : -1, w = c.state === 'broken' ? s * (this.o.half - 1.4) : s * (this.o.half + 3.4); this.lanes(c, w, 3.4, dt); c.v = Math.max(0, c.v - (c.state === 'broken' ? 3.4 : 2.6) * dt); }
  out(id, state = 'out') { const c = this.car(id); if (c) { c.state = state; c.lean = c.charge = c.grab = 0; } return c; }
  // wheel to wheel: whoever comes in from the side knocks the other away; both lose a little, he who was not ready more
  touch(run, dt) {
    const H = this.hero; H.knock = (H.knock || 0) - dt;
    for (const c of run) {
      const ds = c.s - H.s, dl = c.l - H.l, in2 = CAR.w - Math.abs(dl); if (Math.abs(ds) > CAR.len - 0.3 || in2 <= 0) continue; const s = Math.sign(dl) || 1;
      // (one before the other in the same lane is no knock: lanes.stops keeps him behind)
      if (Math.abs(ds) > 3.6 && Math.abs(dl) < 1.1) { if (ds < 0) c.v = Math.min(c.v, Math.max(0, H.v - 0.8)); continue; }
      c.l += s * in2 * 0.6; H.push -= s * in2 * 2.2; if (H.knock > 0) continue; H.knock = this.o.mode === 'hunt' ? 1.2 : 2.2; const his = c.charge > 0, mine = !his && Math.abs(H.yaw) > 0.05 && Math.sign(H.yaw) === s;
      H.push -= s * (his ? 5.2 : mine ? 0.8 : 1.8); c.push += s * (mine ? 5.6 : 1.6); H.slow = his ? 0.76 : mine ? 0.97 : 0.92; c.v *= mine ? 0.8 : 0.95; if (mine) c.dust = 1.6; c.charge = 0; c.lean = 0; c.cool = Math.max(c.cool, 4); this.say('knock', c, { by: his ? 'him' : mine ? 'me' : 'both' });
      if (this.o.mode === 'hunt') { const held = c.grab > 0.25; c.grab = 0; if (mine || held) { c.rest = (this.o.rest || 7) * (0.8 + 0.4 * this.rnd()); c.v *= 0.72; c.hits = (c.hits || 0) + (mine ? 1 : 0); if (c.hits >= (this.o.hits || 2)) { c.state = 'broken'; this.say('done', c); } } }
    }
    for (let i = 0; i < run.length; i++) for (let j = i + 1; j < run.length; j++) { const a = run[i], b = run[j], dl = a.l - b.l, o = CAR.w - Math.abs(dl); if (o > 0 && Math.abs(a.s - b.s) < CAR.len - 0.2) { const s = Math.sign(dl) || 1; if (Math.abs(a.s - b.s) > 3.4 && o > 0.7) { const r = a.s < b.s ? a : b, f = r === a ? b : a; r.v = Math.min(r.v, f.v - 0.4); } else { a.l += s * o * 2 * dt; b.l -= s * o * 2 * dt; } } }
  }
}
// the order of the others over the line `to` (metres since the start): who is still out there when all but one are home?  race: { goal, home: [] }
export function roundEnds(F, to, home) {
  for (const c of F.live()) if (c.s >= to && !home.includes(c.id)) home.push(c.id); if (F.hero.s >= to && !home.includes('hero')) home.push('hero');
  const left = [...F.live().filter((c) => !home.includes(c.id)).map((c) => c.id), ...(home.includes('hero') ? [] : ['hero'])]; return { place: home.indexOf('hero') + 1, last: left.length === 1 ? left[0] : null, left };
}
