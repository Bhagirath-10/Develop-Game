// Where the ground is worn: footpaths and cart tracks that wander over the open land, the bare trodden earth round houses, wells,
// tents and the places people come to, and the dead leaves and small stones that gather at the foot of walls and trees.  A picture of
// 192 m round him (512 x 512), read by the ground's shader (terrain.js): r worn hard (a path, a rut), g trodden, b litter, a damp (round wells and water pots).
// It is made again when he has gone 22 m, in slices of about a millisecond a frame (three, while there is none yet for where he stands), none of it in a fight or on
// a fast ride; the same place always has the same paths (their net is seeded), so the new picture is the old one, moved; the first one of a place comes up within a second, and is there from the
// first look when a loading screen or a black picture lay before it (whole, dark).  The plants keep off the paths too (green_place.js, groundlife.js).
import * as THREE from 'three';
import { hash2, vnoise } from '../land/noise.js';
import { WATER_Y } from '../land/spec.js';

export const SIZE = 192, N = 512, STEP = 24;          // metres a side, points a side, the steps it moves in (m)
const WET = /^(well|water_pot|pot_group|fodder_trough|trough)/;
const FAST = 8;                            // m/s: a horse at a gallop, a chariot
const BLACK_MS = 40, BLACK_ALL = 400, LATE_MS = 12;          // ms a frame while the picture is black, so much of it in one dark, and after that
const NET = 58;                            // m between the knots of the net of paths
const AWAY = [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [-1, -1]];

// ---------------------------------------------------------------- the net of paths (absolute metres: x east, y north)
const knot = (i, j) => [(i + 0.15 + 0.7 * hash2(i, j, 301)) * NET, (j + 0.15 + 0.7 * hash2(i, j, 302)) * NET];
export class Paths {
  constructor(land) { this.land = land; this.kept = new Map(); }
  // how likely two knots are joined: people walk near villages, places and roads, seldom in the open
  often(x, y) { const c = this.land && this.land.fn.cell(x / 1000, y / 1000); return !c ? 0.3 : c.sett.length || c.spot.length ? 0.44 : c.road.length ? 0.3 : 0.17; }
  joined(i, j, d) {
    if (d > 2) { i += AWAY[d][0]; j += AWAY[d][1]; d -= 3; }
    const a = knot(i, j), b = knot(i + AWAY[d][0], j + AWAY[d][1]); return hash2(i * 3 + d, j, 303) < this.often((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  // the way from knot i, j in direction d (0..2), or null: { p: [x, y, ...] every 3 m or so, w: half its width in m, cart, a0, a1: how strong at its ends }
  way(i, j, d) {
    const key = `${i},${j},${d}`; if (this.kept.has(key)) return this.kept.get(key); let out = null;
    if (this.joined(i, j, d)) {
      const a = knot(i, j), i2 = i + AWAY[d][0], j2 = j + AWAY[d][1], b = knot(i2, j2), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, n = Math.max(4, Math.round(L / 3)), bow = (hash2(i, j * 3 + d, 304) - 0.5) * 0.5 * L, p = [];
      // (it bows to one side, and wanders a little as feet do; nothing at its ends, where the next one goes on)
      for (let k = 0; k <= n; k++) { const t = k / n, s = 4 * t * (1 - t), x = a[0] + dx * t, y = a[1] + dy * t, o = bow * s + (vnoise(x / 11, y / 11, 305) - 0.5) * 5 * Math.min(1, s * 2); p.push(x - dy / L * o, y + dx / L * o); }
      const ends = (q, r, but) => AWAY.some((_, e) => e !== but && this.joined(q, r, e)) ? 1 : 0;
      const cart = hash2(i, j, 306) < 0.4; out = { p, cart, w: cart ? 1.0 : 0.26 + 0.2 * hash2(i, j * 3 + d, 307), a0: ends(i, j, d), a1: ends(i2, j2, d + 3) };
    }
    if (this.kept.size > 900) this.kept.clear(); this.kept.set(key, out); return out;
  }
  // all that touch a box
  in(x0, y0, x1, y1) {
    const out = []; for (let j = Math.floor(y0 / NET) - 2; j <= Math.floor(y1 / NET) + 1; j++) for (let i = Math.floor(x0 / NET) - 2; i <= Math.floor(x1 / NET) + 1; i++) for (let d = 0; d < 3; d++) {
      const W = this.way(i, j, d); if (!W) continue; const a = knot(i, j), b = knot(i + AWAY[d][0], j + AWAY[d][1]), m = 16;
      if (Math.max(a[0], b[0]) + m < x0 || Math.min(a[0], b[0]) - m > x1 || Math.max(a[1], b[1]) + m < y0 || Math.min(a[1], b[1]) - m > y1) continue; out.push(W);
    } return out;
  }
}

// ---------------------------------------------------------------- the picture
const BLANK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); BLANK.needsUpdate = true;
export const WEAR_U = { uWear: { value: BLANK }, uWearBox: { value: new THREE.Vector3(0, 0, 0) }, uWearK: { value: 0 } };          // its south-west corner (m), its size (0: none); how far it has come up, 0..1

export class Wear {
  constructor() { this.at = null; this.job = null; this.px = null; this.down = new Map(); this.dark = 0; this.stats = { made: 0, ms: 0, max: 0 }; }
  // the state of the built ground: another one, another picture
  sigOf(world) { const L = world.land || null; return `${L ? L.tileKeys + '|' + (L.o && L.o.chapter ? L.o.chapter() : '') : ''}|${[...world.tiles.values()].map((e) => (e.groundLife ? 2 : 1)).join('')}`; }
  begin(world, x, y, far, sig, now) { this.fresh = far > SIZE / 2 - 8; this.at = [Math.round(x / STEP) * STEP, Math.round(y / STEP) * STEP]; this.rush = far > 60 || sig !== this.sig; this.sig = sig; this.last = now; this.job = this.make(world, this.at[0] - SIZE / 2, this.at[1] - SIZE / 2); }
  // the picture for where he stands, made in one go behind a loading screen, `most` ms at most: what is left over is done in slices
  // as always.  It never throws and never waits: when it does not work the game goes on without paths
  whole(world, c, most = 170) {          // (one step more may take 30 ms: with it still under 0.2 s)
    const t0 = performance.now(); try {
      const x = c.x + world.origin.x * 1000, y = -c.z + world.origin.y * 1000, sig = this.sigOf(world), far = this.at ? Math.max(Math.abs(x - this.at[0]), Math.abs(y - this.at[1])) : 1e9;
      if (this.job && (far > 22 || sig !== this.sig)) this.job = null; if (!this.job && far <= 22 && sig === this.sig) { WEAR_U.uWearK.value = 1; return true; }
      if (!this.job) this.begin(world, x, y, far, sig, t0);
      while (performance.now() - t0 < most) if (this.job.next().done) { this.job = null; this.stats.made++; WEAR_U.uWearK.value = 1; return true; }
    } catch (e) { this.job = null; console.warn('worn ground', e); } finally { this.stats.whole = Math.round(performance.now() - t0); }
    return false;
  }
  // world: the World (its built tiles, world.land); c: him, in the scene; busy: asked only when there is work: is he in a fight?
  // dark: the same way: is the picture black just now (a jump through the dark)?  Then more at a time, whatever else goes on, and the paths are there at once
  update(world, c, dt = 0, busy = null, dark = null) {
    const x = c.x + world.origin.x * 1000, y = -c.z + world.origin.y * 1000, t0 = performance.now(), K = WEAR_U.uWearK; K.value = Math.min(1, K.value + Math.min(0.2, (t0 - (this.t0 || t0)) / 1000)); this.t0 = t0;
    if (dt && this.was) { const v = Math.hypot(x - this.was[0], y - this.was[1]) / dt; if (v < 60) this.v = (this.v || 0) + (v - (this.v || 0)) * Math.min(1, dt * 3); } this.was = [x, y];
    const sig = this.sigOf(world);
    const far = this.at ? Math.max(Math.abs(x - this.at[0]), Math.abs(y - this.at[1])) : 1e9;
    if (this.job && far > 60) this.job = null;          // (he was set down elsewhere meanwhile: that picture is of no use)
    const black = !!(dark && dark()); if (!black) this.dark = 0; if (this.job || far > 22 || sig !== this.sig) { if (!black && (this.v > FAST || (busy && busy()))) return; }
    if (!this.job && (far > 22 || (sig !== this.sig && t0 - (this.last || 0) > 1500))) this.begin(world, x, y, far, sig, t0);
    if (!this.job) return; const end = t0 + (black ? (this.dark < BLACK_ALL ? BLACK_MS : LATE_MS) : this.rush ? 3 : 1); while (performance.now() < end) if (this.job.next().done) { this.job = null; this.stats.made++; if (black) K.value = 1; else if (this.fresh) K.value = 0; break; }
    const ms = performance.now() - t0; if (black) this.dark += ms; this.stats.ms += ms; this.stats.max = Math.max(this.stats.max, ms);
  }
  net(land) { return this.paths && this.paths.land === land ? this.paths : (this.paths = new Paths(land)); }
  * make(world, X, Y) {
    const M = SIZE, solid = new Uint8Array(M * M), trod = new Float32Array(M * M), lit = new Float32Array(M * M), wet = new Float32Array(M * M), boxes = [], L = world.land;          // (squares of 1 m; row 0 the south)
    // round a point: strength k in the middle, none at r
    const disc = (A, x, y, r, k) => { const i0 = Math.max(0, Math.floor(x - r)), i1 = Math.min(M - 1, Math.ceil(x + r)), j0 = Math.max(0, Math.floor(y - r)), j1 = Math.min(M - 1, Math.ceil(y + r)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = 1 - Math.hypot(i + 0.5 - x, j + 0.5 - y) / r; if (d > 0) A[j * M + i] = Math.max(A[j * M + i], k * Math.min(1, d * 1.8)); } };
    // the built tiles: their own 1 m map of houses, walls and roads (groundlife.js), their trees
    for (const e of world.tiles.values()) {
      const G = e.groundLife, ox = e.tile.x * 1000 - X, oy = e.tile.y * 1000 - Y; if (ox > M || oy > M || ox < -1000 || oy < -1000) continue;
      if (G) for (let j = Math.max(0, oy); j < Math.min(M, oy + G.N); j++) for (let i = Math.max(0, ox); i < Math.min(M, ox + G.N); i++) { const k = G.mask[(j - oy) * G.N + i - ox]; if (k === 2) solid[j * M + i] = 1; else if (k === 3) trod[j * M + i] = 0.8; }
      yield; if (G) for (const t of G.trees) { const x = ox + t.x, y = oy + t.y; if (x > -6 && y > -6 && x < M + 6 && y < M + 6) disc(lit, x, y, Math.min(5.5, t.r), 0.6); }
      const P = e.place || {};          // (the lightest step makes no map of the tile: its streets and wells are known without it)
      for (const q of P.life || []) if (WET.test(q.id)) { const x = ox + q.pos[0], y = oy + q.pos[1]; if (x > -4 && y > -4 && x < M + 4 && y < M + 4) disc(wet, x, y, /well/.test(q.id) ? 4.5 : 1.7, 1); }
      for (const b of P.buildings || []) if (b.box) { const [x0, y0, x1, y1] = b.box; const B = [ox + Math.min(x0, x1), oy + Math.min(y0, y1), ox + Math.max(x0, x1), oy + Math.max(y0, y1)]; if (B[0] > M + 90 || B[1] > M + 90 || B[2] < -90 || B[3] < -90) continue; boxes.push(B);
        if (!G) for (let j = Math.max(0, Math.round(B[1])); j < Math.min(M, B[3]); j++) for (let i = Math.max(0, Math.round(B[0])); i < Math.min(M, B[2]); i++) solid[j * M + i] = 1; }
    }
    yield;
    // the streets of a built town, the open strips between two blocks of houses: trodden from side to side, with tracks along the middle
    const streets = []; for (const [f, s] of [[0, 1], [1, 0]]) for (const a of boxes) {          // (f: across the street, s: along it)
      let best = null; for (const b of boxes) { const gap = b[f] - a[f + 2], lo = Math.max(a[s], b[s]), hi = Math.min(a[s + 2], b[s + 2]); if (gap > 2 && gap < 46 && hi - lo > 8 && (!best || gap < best[0])) best = [gap, lo, hi]; }
      if (!best || best[2] < -30 || best[1] > M + 30 || a[f + 2] > M || a[f + 2] + best[0] < 0) continue; const [gap, lo, hi] = best, m = a[f + 2] + gap / 2, r0 = Math.max(0, Math.floor(a[f + 2])), r1 = Math.min(M - 1, Math.ceil(a[f + 2] + gap)), q0 = Math.max(0, Math.floor(lo - 14)), q1 = Math.min(M - 1, Math.ceil(hi + 14));
      for (let q = q0; q <= q1; q++) for (let r = r0; r <= r1; r++) { const o = f === 0 ? q * M + r : r * M + q; trod[o] = Math.max(trod[o], 1); }
      for (const o of gap > 16 ? [-0.13, 0.12] : [0]) { const p = []; for (let q = lo - 14; q <= hi + 14; q += 4) { const u = m + o * gap + (vnoise((q + (f ? X : Y)) / 17, (m + (f ? Y : X)) / 40 + o * 9, 309) - 0.5) * Math.min(5, gap * 0.28); if (f === 0) p.push(X + u, Y + q); else p.push(X + q, Y + u); } streets.push({ p, cart: gap > 8, w: 0.4, a0: 1, a1: 1 }); }
      // (pale earth before the stalls, where people stand)
      if (gap > 16) for (const o of [3.6, gap - 3.6]) { const p = []; for (let q = lo; q <= hi; q += 4) { const u = a[f + 2] + o + (vnoise((q + (f ? X : Y)) / 9, o + m, 312) - 0.5) * 2.4; if (f === 0) p.push(X + u, Y + q); else p.push(X + q, Y + u); } streets.push({ p, cart: false, w: 0.85, k: 0.55, a0: 1, a1: 1 }); } yield;
    }
    yield;
    if (L) {
      const cells = new Set(); for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const c = L.fn.cell((X + i * M / 4) / 1000, (Y + j * M / 4) / 1000); if (c) cells.add(c); }
      const setts = new Set(), spots = new Set(); for (const c of cells) { for (const q of c.sett) if (q.s) setts.add(q.s); for (const q of c.spot) spots.add(q); }
      for (const s of setts) {
        const sx = s.x * 1000 - X, sy = s.y * 1000 - Y, r = s.size * 500 + 60; if (sx + r < 0 || sy + r < 0 || sx - r > M || sy - r > M || L.towns.builtSquare(s.x, s.y) || (s.kind === 'war_camp' && L.o.chapter && L.o.chapter() < 13)) continue;
        for (const b of L.towns.lay(s).solids) {
          const x = sx + b.x, y = sy + b.y, w = b.ring || Math.hypot(b.hw, b.hd); if (x + w < -4 || y + w < -4 || x - w > M + 4 || y - w > M + 4) continue; const C = b.ring ? 1 : Math.cos(b.rot), S = b.ring ? 0 : Math.sin(b.rot);
          for (let j = Math.max(0, Math.floor(y - w)); j <= Math.min(M - 1, Math.ceil(y + w)); j++) for (let i = Math.max(0, Math.floor(x - w)); i <= Math.min(M - 1, Math.ceil(x + w)); i++) { const dx = i + 0.5 - x, dy = j + 0.5 - y; if (b.ring ? Math.abs(Math.hypot(dx, dy) - w) < 0.8 : Math.abs(dx * C + dy * S) < b.hw + 0.3 && Math.abs(-dx * S + dy * C) < b.hd + 0.3) solid[j * M + i] = 1; }
        } yield;
      }
      for (const q of spots) { const x = q.ax * 1000 - X, y = q.ay * 1000 - Y; if (x > -12 && y > -12 && x < M + 12 && y < M + 12) disc(trod, x, y, Math.max(6, (q.trod || 0) + 3), 0.75); else continue;
        // (a place by the water: the way down to it)
        const key = `${q.ax},${q.ay},${L.tileKeys}`; let to = this.down.get(key); if (to === undefined) { to = null; for (let k = 0; k < 16; k++) { for (let r = 6; r <= 60 && (!to || r < to[0]); r += 4) { const u = x + X + Math.cos(k * 0.3927) * r, v = y + Y + Math.sin(k * 0.3927) * r; if (L.fn.height(u / 1000, v / 1000) < WATER_Y + 0.2) { to = [r, u, v]; break; } } yield; } if (this.down.size > 300) this.down.clear(); this.down.set(key, to); }
        if (to) { const p = [], n = Math.max(3, Math.round(to[0] / 3)); for (let k = 0; k <= n; k++) { const t = k / n, b = Math.sin(t * 3.1416) * 0.09 * to[0]; p.push(x + X + (to[1] - x - X) * t - (to[2] - y - Y) / to[0] * b, y + Y + (to[2] - y - Y) * t + (to[1] - x - X) / to[0] * b); } streets.push({ p, cart: false, w: 0.55, a0: 1, a1: 1 }); }
      }
      yield;
      for (const ch of L.flora.chunks.values()) { const l = ch.list; if (!l || !l.length || ch.x === undefined || world.tileAt(ch.x + 0.5, ch.y + 0.5)) continue; const ox = ch.x * 1000 - X, oy = ch.y * 1000 - Y; if (ox > M || oy > M || ox < -1000 || oy < -1000) continue; for (let k = 0; k < l.length; k += 6) { const x = ox + l[k], y = oy - l[k + 2]; if (x > -5 && y > -5 && x < M + 5 && y < M + 5) disc(lit, x, y, 4.6 * Math.min(1.2, l[k + 3]), 0.8); } yield; }
    }
    // round what stands: litter close to its foot, trodden earth for some metres (the squares about it, softened twice)
    const soft = function* (r) { const A = Float32Array.from(solid), B = new Float32Array(M * M); for (let pass = 0; pass < 2; pass++) for (const [I, O, a, b] of [[A, B, 1, M], [B, A, M, 1]]) { for (let q = 0; q < M; q++) { let sum = 0; const o = q * b; for (let k = -r; k < M; k++) { if (k + r < M) sum += I[o + (k + r) * a]; if (k - r - 1 >= 0) sum -= I[o + (k - r - 1) * a]; if (k >= 0) O[o + k * a] = sum / (2 * r + 1); } } yield; } return A; };
    const wide = yield* soft(4), foot = yield* soft(1);
    const k = N / SIZE, near = new Float32Array(M * M), foul = new Float32Array(M * M); for (let s = 0; s < M * M; s++) { near[s] = Math.max(trod[s], Math.min(1, wide[s] * 2.6) * 0.9); foul[s] = Math.max(lit[s], Math.min(0.9, foot[s] * 1.7)); } yield;
    // the squares of 1 m drawn larger, each point from the four about it
    const out = this.spare || new Uint8Array(N * N * 4), I0 = new Int32Array(N), F0 = new Float32Array(N); for (let i = 0; i < N; i++) { const u = Math.min(M - 1.001, Math.max(0, (i + 0.5) / k - 0.5)); I0[i] = Math.floor(u); F0[i] = u - I0[i]; }
    for (let j = 0; j < N; j++) {
      const b = I0[j] * M, g = F0[j]; for (let i = 0; i < N; i++) {
        const o = b + I0[i], f = F0[i], c0 = (1 - f) * (1 - g), c1 = f * (1 - g), c2 = (1 - f) * g, c3 = f * g, q = (j * N + i) * 4; out[q] = 0;
        out[q + 1] = 255 * (near[o] * c0 + near[o + 1] * c1 + near[o + M] * c2 + near[o + M + 1] * c3); out[q + 2] = 255 * (foul[o] * c0 + foul[o + 1] * c1 + foul[o + M] * c2 + foul[o + M + 1] * c3); out[q + 3] = 255 * (wet[o] * c0 + wet[o + 1] * c1 + wet[o + M] * c2 + wet[o + M + 1] * c3);
      }
      if (j % 12 === 11) yield;
    }
    // the paths and the tracks: soft at the sides, two ruts for a cart, with a strip of grass between
    const paths = this.net(L), high = (x, y) => (L ? L.fn.height(x / 1000, y / 1000) : 9), ways = paths.in(X, Y, X + SIZE, Y + SIZE); let done = 0; yield;
    // (some stretches are walked less, and no rut is as wide or as deep all along: grass and earth come over them)
    const deep = (x, y, side) => (0.6 + 0.4 * vnoise(x / 23, y / 23, 308)) * (0.5 + 0.5 * Math.min(1, 1.5 * vnoise(x / 6, y / 6, 309 + side))), wideAt = (x, y, side) => 0.7 + 0.7 * vnoise(x / 8 + 40, y / 8, 311 + side);
    for (const W of [...ways, ...streets]) {
      const P = W.p, n = P.length / 2, h = W.cart ? 0.62 : W.w * 2.4 + 0.2, much = W.k || 1;
      for (const side of W.cart ? [-0.76, 0.76] : [0]) for (let a = 0; a < n - 1; a++) {
        const x = P[a * 2], y = P[a * 2 + 1], u = P[a * 2 + 2], v = P[a * 2 + 3]; if (Math.max(x, u) < X - 3 || Math.min(x, u) > X + SIZE + 3 || Math.max(y, v) < Y - 3 || Math.min(y, v) > Y + SIZE + 3) continue;
        const i = Math.floor((x + u) / 2 - X), j = Math.floor((y + v) / 2 - Y); if (i >= 0 && j >= 0 && i < M && j < M && solid[j * M + i]) continue; if (++done % 12 === 0) yield; if (high(x, y) < WATER_Y + 0.25) continue;
        const l = Math.hypot(u - x, v - y) || 1, end = (t) => much * Math.min(1, W.a0 ? 1 : t * 3, W.a1 ? 1 : (1 - t) * 3), ox = -(v - y) / l * side, oy = (u - x) / l * side;
        const s0 = end(a / n) * deep(x, y, side), s1 = end((a + 1) / n) * deep(u, v, side), h0 = h * wideAt(x, y, side), h1 = h * wideAt(u, v, side), H = Math.max(h0, h1), ax = x + ox - X, ay = y + oy - Y, dx = u - x, dy = v - y;
        const i0 = Math.max(0, Math.ceil((Math.min(ax, ax + dx) - H) * k - 0.5)), i1 = Math.min(N - 1, Math.floor((Math.max(ax, ax + dx) + H) * k - 0.5)), j0 = Math.max(0, Math.ceil((Math.min(ay, ay + dy) - H) * k - 0.5)), j1 = Math.min(N - 1, Math.floor((Math.max(ay, ay + dy) + H) * k - 0.5));
        for (let r = j0; r <= j1; r++) for (let c = i0; c <= i1; c++) {
          const X0 = (c + 0.5) / k - ax, Y0 = (r + 0.5) / k - ay, t = Math.min(1, Math.max(0, (X0 * dx + Y0 * dy) / (l * l))), d = 1 - Math.hypot(X0 - dx * t, Y0 - dy * t) / (h0 + (h1 - h0) * t); if (d <= 0) continue;
          const s = 255 * (s0 + (s1 - s0) * t), o = (r * N + c) * 4, R = s * Math.min(1, d * 1.5), G = s * 0.46 * Math.min(1, d * 2.5); if (R > out[o]) out[o] = R; if (G > out[o + 1]) out[o + 1] = G;
        }
      }
    }
    yield;
    let T = this.tex; if (!T) { T = this.tex = new THREE.DataTexture(out, N, N, THREE.RGBAFormat); T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.anisotropy = 2; T.name = 'wear'; }
    this.spare = this.px; this.px = out; this.X = X; this.Y = Y; T.image = { data: out, width: N, height: N }; T.needsUpdate = true; WEAR_U.uWear.value = T; WEAR_U.uWearBox.value.set(X, Y, SIZE);
  }
  // how worn it is at a point (absolute metres east, north), 0..1: for what grows there
  wornAt(x, y) { const P = this.px; if (!P) return 0; const i = Math.floor((x - this.X) / SIZE * N), j = Math.floor((y - this.Y) / SIZE * N); if (i < 0 || j < 0 || i >= N || j >= N) return 0; const o = (j * N + i) * 4; return Math.min(1, P[o] / 150 + P[o + 1] / 600); }
}
export const wear = new Wear();
