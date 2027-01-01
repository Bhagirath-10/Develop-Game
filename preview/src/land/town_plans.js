// The own plan of each capital (plan 27, 5.6; package M6a): Indraprastha, Kampilya, Mathura, Ahichchhatra; the four far ones: town_plans_far.js.  townPlan(s, k): asked by layout() (towns.js) for
// a walled town, before its own plan.  k: { chapter, near, Rm, R, add, aside, dryNear, items, solids, streets }, the tools of layout().
// -> null, or { items, solids, streets, R, extra, look, scenes, herds, smokes } (the last three: who and what lives there, town_life.js).  extra: what is only drawn (jars, washing, yard walls: no map, no lamp and no list of houses asks for
// them; the solid ones are in solids).  look: what this town's houses, walls and towers are drawn with (town_pieces.js).
// A plan is said by its streets: lines with a width that stay clear, squares, the places of the missions, the great houses; then both sides of every street are
// built up, house by house, each with its door to the street, the gaps closed by yard walls.  Metres east, north of the town's middle.
// The four gates stay in the middles of the sides, and the wall where it was: roads, old saves and missions know them.
import { FAR_PLANS } from './town_plans_far.js';
import { KAMPILYA } from './town_kampilya.js';
import { INDRAPRASTHA } from './town_indraprastha.js';
import { MATHURA } from './town_mathura.js';
import { AHICHCHHATRA } from './town_ahichchhatra.js';
import { scene, herd } from './town_life.js';
import { fillSquares, treesOf } from './town_squares.js';
import { SQUARES } from './town_squares_data.js';

const PLANS = { kampilya: KAMPILYA, indraprastha: INDRAPRASTHA, mathura: MATHURA, ahichchhatra: AHICHCHHATRA, ...FAR_PLANS };
// the trees in the towns: metres east, north of the middle, the kind (build.js buildTrees: 0 neem, 1 fig, 2, 3 smaller neems, 4 bush, 7 palm), the size; build.js plants them, the plan leaves them room
const TREES = {};
// does it stand on terraces (plan.rise)?  Then each piece asks for the ground under itself (towns.js foot)
export const terraced = (id) => !!(PLANS[id] && PLANS[id].rise);
export const townTrees = (id) => TREES[id] || (TREES[id] = ((PLANS[id] && PLANS[id].trees) || []).concat(treesOf(SQUARES[id])));
// the colour of the trodden ground inside the walls (build.js)
export const townEarth = (id) => (PLANS[id] && PLANS[id].earth) || null;

// The ground inside the walls is as level as the houses stand on it.  A road cuts to the land's own height, also in a town: the east street of Indraprastha lay 3 m under
// its houses, the south one stood 1.6 m over them.  Before a gate it comes up over the causeway of the moat, 45 m long.  { lower(x, y, h, o) }: asked where the sea is (sea.js)
export function levelTowns(spec) {
  const T = spec.settlements.filter((s) => PLANS[s.id]), soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  return { lower(x, y, h, o) {
    for (const s of T) {
      const S = s.size * 0.43, dx = Math.abs(x - s.x), dy = Math.abs(y - s.y), far = Math.max(dx, dy); if (far > S + 0.05 || s.h === undefined) continue;
      // (a town that stands on terraces: plan.rise, metres over its middle; nothing near the walls, whose gates lie as before)
      const up = PLANS[s.id].rise, q = up && far < S ? up((x - s.x) * 1000, (y - s.y) * 1000) : 0; 
      const w = far < S - 0.004 ? 1 : (1 - soft(0.009, 0.013, Math.min(dx, dy))) * (1 - soft(S, S + 0.045, far)); return w > 0 ? h + (s.h + q + (o.small || 0) * 0.25 - h) * w : h;
    }
    return h;
  } };
}

// half of a roof as a part of the house's width or depth (towns.js HIPS), and how much of what stands out a neighbour keeps free: two eaves may touch, no roof reaches into a wall
const ROOF = { flat: 0.08, tall: 0.125, thatch: 0.21, round: 0.22 }, MEET = 0.24, CELL = 16;
const half = (k, w) => w * (0.5 + ROOF[k]) - MEET;          // (half the room a house takes along w)
const ROUND = Math.PI * 2;
class Ground {
  constructor() { this.cells = new Map(); this.stamp = 0; }
  each(r, f) { const q = Math.abs(r.c) * r.hw + Math.abs(r.s) * r.hd, w = Math.abs(r.s) * r.hw + Math.abs(r.c) * r.hd; for (let i = Math.floor((r.x - q) / CELL); i <= (r.x + q) / CELL; i++) for (let j = Math.floor((r.y - w) / CELL); j <= (r.y + w) / CELL; j++) if (f(i * 4096 + j)) return true; return false; }
  put(x, y, rot, hw, hd) { const r = { x, y, c: Math.cos(rot), s: Math.sin(rot), hw, hd, n: 0 }; this.each(r, (k) => { const l = this.cells.get(k); if (l) l.push(r); else this.cells.set(k, [r]); }); return r; }
  // does a turned box meet anything that is there?
  meets(x, y, rot, hw, hd) {
    const a = { x, y, c: Math.cos(rot), s: Math.sin(rot), hw, hd }, n = ++this.stamp;
    return this.each(a, (k) => { for (const b of this.cells.get(k) || []) { if (b.n === n) continue; b.n = n; if (over(a, b)) return true; } return false; });
  }
}
function over(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, cc = Math.abs(a.c * b.c + a.s * b.s), ss = Math.abs(a.s * b.c - a.c * b.s);
  return Math.abs(dx * a.c + dy * a.s) < a.hw + b.hw * cc + b.hd * ss && Math.abs(-dx * a.s + dy * a.c) < a.hd + b.hw * ss + b.hd * cc
    && Math.abs(dx * b.c + dy * b.s) < b.hw + a.hw * cc + a.hd * ss && Math.abs(-dx * b.s + dy * b.c) < b.hd + a.hw * ss + a.hd * cc;
}

export class Town {
  constructor(s, k, plan) {
    Object.assign(this, { s, k, plan, items: k.items, solids: k.solids, extra: [], G: new Ground(), S: s.wallS * 1000, lanes: [], scenes: [], herds: [], smokes: [], lights: [], rooms: [], missed: [] });
    const seed = Math.round(s.x * 997) * 7919 + Math.round(s.y * 991) * 104729 + 12345, rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; this.r = rng(seed); this.rng = (n) => rng(seed + n * 7717);
    this.in = this.S - (plan.ring ?? 12);
    // the places of the missions: nothing of ours in their ring
    this.spots = k.near.filter((p) => Math.abs(p[0]) < this.S + 40 && Math.abs(p[1]) < this.S + 40);
  }
  // (x, y): does a box there leave the missions' places alone?
  clear(x, y, rot, hw, hd) { const c = Math.cos(rot), s = Math.sin(rot); for (const p of this.spots) { const dx = p[0] - x, dy = p[1] - y; if (Math.abs(dx) > hw + hd + p[3] || Math.abs(dy) > hw + hd + p[3]) continue; const u = Math.max(0, Math.abs(dx * c + dy * s) - hw), v = Math.max(0, Math.abs(-dx * s + dy * c) - hd); if (u * u + v * v < p[3] * p[3]) return false; } return true; }
  free(x, y, rot, hw, hd) { const e = Math.abs(Math.cos(rot)) * hw + Math.abs(Math.sin(rot)) * hd, f = Math.abs(Math.sin(rot)) * hw + Math.abs(Math.cos(rot)) * hd; return Math.abs(x) + e < this.in && Math.abs(y) + f < this.in && this.clear(x, y, rot, hw, hd) && !this.G.meets(x, y, rot, hw, hd); }
  // a piece that all know of, as layout()'s add() makes it (o: { solid: false, lift, gold, k: its solid's name })
  put(k, x, y, rot, w, h, d, o = {}) { const it = { k, x, y, rot, w, h, d }; if (o.lift) it.lift = o.lift; if (o.gold) it.gold = true; this.items.push(it); if (o.solid !== false) this.solid(k, x, y, rot, w, h, d, o); return it; }
  solid(k, x, y, rot, w, h, d, o = {}) { const t = k === 'wall' ? [0.5, 0.78] : k === 'tower' ? [0.72, 0.72] : null, r = { k, x, y, hw: t ? t[0] * w : w / 2 + 0.15, hd: t ? t[1] * d : d / 2 + Math.max(0.15, d * 0.021), rot, h, w, d, see: !!o.see || Math.min(w, d) < 0.8, roof: o.roof || 0 }; this.solids.push(r); return r; }
  // what is only drawn (and solid, if it is to be)
  prop(k, x, y, rot, w, h, d, o = {}) { const it = { k, x, y, rot, w, h, d }; if (o.lift) it.lift = o.lift; this.extra.push(it); if (o.solid) this.solid(k, x, y, rot, w, h, d, o); return it; }

  // ---- what stays clear
  // a street: its line, its width; side: what is built along it (a style; null: nothing)
  street(p, w, side = this.plan.side, more = {}) { const l = { p, w, side, ...more }; this.lanes.push(l); for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, d] = p[i], L = Math.hypot(c - a, d - b); if (L > 0.1) this.G.put((a + c) / 2, (b + d) / 2, Math.atan2(d - b, c - a), L / 2 + (more.open ? 0 : w * 0.3), w / 2); } return l; }
  // the houses along the edge of a square: on the left of each line, their doors to it (own: with dice of their own, so that no other house of the town moves for them)
  edge(lines, side = this.plan.side, own = 0) { for (const p of lines) this.lanes.push({ p, w: 0.6, side, only: 1, own: own && own++ }); }
  square(x0, y0, x1, y1) { this.G.put((x0 + x1) / 2, (y0 + y1) / 2, 0, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2); }
  round(x, y, r) { for (const a of [0, Math.PI / 4]) this.G.put(x, y, a, r * 0.92, r * 0.92); }
  // a quarter of lanes: a net of crooked lines from (x0, y0) to (x1, y1), nx by ny blocks, each inner crossing moved by up to `jit`; its rim meets the streets round it.
  // skip: the share of the pieces of the shorter lanes that are left out (long blocks, dead ends); turn: the lanes run the other way
  quarter(x0, y0, x1, y1, nx, ny, o = {}) {
    const { w = 5, jit = 5, skip = 0.2, side } = o, P = [], at = (i, j) => P[j * (nx + 1) + i];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const fx = i / nx, fy = j / ny, ix = i > 0 && i < nx, iy = j > 0 && j < ny; P.push([x0 + (x1 - x0) * fx + (ix ? (this.r() - 0.5) * 2 * jit : 0), y0 + (y1 - y0) * fy + (iy ? (this.r() - 0.5) * 2 * jit : 0)]); }
    const run = (list, all) => { let l = [list[0]]; for (let q = 1; q < list.length; q++) { if (!all && this.r() < skip) { if (l.length > 1) this.street(l, w, side); l = [list[q]]; } else l.push(list[q]); } if (l.length > 1) this.street(l, w, side); };
    const long = o.turn ? 1 : 0;
    for (let i = 1; i < nx; i++) run(Array.from({ length: ny + 1 }, (_, j) => at(i, j)), long === 1);
    for (let j = 1; j < ny; j++) run(Array.from({ length: nx + 1 }, (_, i) => at(i, j)), long === 0);
  }

  // ---- the wall: runs with battlements, a tower every 70 m, four gates in the middles of the sides
  walls(o = {}) {
    const S = this.S, H = o.h || 9, gate = 7, every = o.every || 70, tw = o.tower || 11, put = (k, p, a, w, h, d, m) => this.put(k, p[0], p[1], a, w, h, d, m), none = { solid: false };
    for (let side = 0; side < 4; side++) {
      const ang = side * Math.PI / 2, c = Math.round(Math.cos(ang)), sn = Math.round(Math.sin(ang)), P = (u, v) => [u * c - v * sn, u * sn + v * c], n = Math.max(2, Math.round((2 * S) / every));
      for (let i = 0; i < n; i++) {
        const u0 = -S + (2 * S * i) / n, u1 = -S + (2 * S * (i + 1)) / n, segs = u1 <= -gate || u0 >= gate ? [[u0, u1]] : [[u0, Math.min(u1, -gate)], [Math.max(u0, gate), u1]];
        for (const [a, b] of segs) {
          if (b - a < 1) continue; { const n = o.unit ? Math.max(1, Math.round((b - a) / o.unit)) : 1, q = (b - a) / n; for (let e = 0; e < n; e++) put('wall', P(a + q * (e + 0.5), -S), ang, q, H, 6); }          // (unit: one piece each so many metres, so that the blocks of a stone wall keep their size)
          const m = Math.max(1, Math.round((b - a) / 9.6)), q = (b - a) / m; for (let e = 0; e < m; e++) put('merlon', P(a + q * (e + 0.5), -S - 1.45), ang, q, 1.3, 0.6, { solid: false, lift: H * 1.08 });
        }
        if (Math.abs(u1) > gate + 12) put('tower', P(u1, -S), ang, tw, H + (o.towerUp ?? 3), tw);
      }
      for (const g of [-1, 1]) {
        put('tower', P(g * (gate + 5), -S), ang, 10, H + 5, 12); put('banner', P(g * (gate + 5), -S - 2), ang, 1, 7, 1, { solid: false, lift: H + 5 });
        const Ld = gate - 0.4, a = (70 * Math.PI) / 180, du = -g * Math.cos(a), dv = Math.sin(a); put('door', P(g * gate + du * Ld / 2, -S - 2.5 + dv * Ld / 2), ang + Math.atan2(dv, du), Ld, H - 1.5, 0.35, none);
        const at = P(g * (gate + 4), -S + 9); if (!this.spots.some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 1.2 + p[3])) put('guard', at, ang, 2.4, 2.8, 2.4, { see: true, roof: 2.8 });
        for (const e of [16, 30]) put('banner', P(g * (gate + 2), -S - e), ang, 1, 6, 1, none);
      }
      put('post', P(0, -S), ang, gate * 2 + 2, 1.6, 7, { solid: false, lift: H + 1.5 }); put('gatehouse', P(0, -S), ang, gate * 2 + 8, 4.2, 9, { solid: false, lift: H + 3.1 });
      this.k.streets.push([P(0, -S - 30), P(0, 0)]);
      // (inside the gate the way is open)
      this.G.put(...P(0, -S + 14), ang, 15, 15);
    }
  }
  // an inner wall along a line of corners (closed), with towers at the corners and a way through at each of `gates` [x, y, width], on the wall's line
  inner(P, h, d, gates, tw = 7) {
    for (let i = 0; i < P.length; i++) {
      const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length], L = Math.hypot(bx - ax, by - ay), tx = (bx - ax) / L, ty = (by - ay) / L, a = Math.atan2(ty, tx); let from = tw / 2 - 0.5;
      const g = gates.map(([x, y, w]) => ({ u: (x - ax) * tx + (y - ay) * ty, v: Math.abs(-(x - ax) * ty + (y - ay) * tx), w })).filter((q) => q.v < 3 && q.u > 0 && q.u < L).sort((p, q) => p.u - q.u);
      const run = (u, v) => { for (const n = Math.max(1, Math.round((v - u) / 40)), q = (v - u) / n; u < v - 1; u += q) this.put('wall', ax + tx * (u + q / 2), ay + ty * (u + q / 2), a, q, h, d); };
      for (const q of g) { run(from, q.u - q.w / 2 - 2.2); from = q.u + q.w / 2 + 2.2; for (const e of [-1, 1]) this.put('tower', ax + tx * (q.u + e * (q.w / 2 + 2.2)), ay + ty * (q.u + e * (q.w / 2 + 2.2)), a, 5, h + 2.5, 5); } run(from, L - tw / 2 + 0.5);
      this.put('tower', ax, ay, a, tw, h + 2, tw);
      this.G.put((ax + bx) / 2, (ay + by) / 2, a, L / 2 + tw / 2, d * 0.78 + 0.6); this.G.put(ax, ay, a, tw * 0.8, tw * 0.8);
    }
  }
  // a yard with its own wall and a gate: gate: [side (0 south, 1 east, 2 north, 3 west), where on it (m from its middle), how wide]
  court(x0, y0, x1, y1, h, gates) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, W = x1 - x0, D = y1 - y0;
    for (const [side, px, py, L, a] of [[0, mx, y0, W, 0], [1, x1, my, D, Math.PI / 2], [2, mx, y1, W, 0], [3, x0, my, D, Math.PI / 2]]) {
      let from = -L / 2; const g = gates.filter((q) => q[0] === side).sort((a, b) => a[1] - b[1]), run = (a, b) => { if (b - a > 0.5) this.put('wall', px + Math.cos(a0) * (a + b) / 2, py + Math.sin(a0) * (a + b) / 2, a0, b - a, h, 2); }, a0 = a;
      for (const [, at, w] of g) { run(from, at - w / 2); from = at + w / 2; for (const e of [-1, 1]) this.put('tower', px + Math.cos(a) * (at + e * (w / 2 + 1)), py + Math.sin(a) * (at + e * (w / 2 + 1)), a, 2.6, h + 1.4, 2.6); } run(from, L / 2);
    }
    this.square(x0 - 2, y0 - 2, x1 + 2, y1 + 2);
  }

  // ---- both sides of the streets
  *build() { for (const l of this.lanes) if (l.side) { yield; const r = this.r; if (l.own) this.r = this.rng(l.own); for (const d of l.only ? [l.only] : [1, -1]) this.row(l, d); this.r = r; } }
  row(l, dir) {
    const style = this.plan.styles[l.side], r = this.r;
    for (let i = 1; i < l.p.length; i++) {
      const [ax, ay] = l.p[i - 1], [bx, by] = l.p[i], L = Math.hypot(bx - ax, by - ay); if (L < 6) continue;
      const tx = (bx - ax) / L, ty = (by - ay) / L, nx = -ty * dir, ny = tx * dir, rot = Math.atan2(-nx, ny), off = l.w / 2 + 0.1; let u = 0.5, end = null, end0 = 0;
      const P = (a, b) => [ax + tx * a + nx * b, ay + ty * a + ny * b];
      // the gap to the last house: a wall round the yard behind (now and then it is open: into the yard)
      const close = (to, face) => { const g = to - end0; if (end !== null && g > 1.3 && (g > 30 || r() > (style.open ?? 0.25))) for (let a = end0; a < to - 1; a += 24) { const b = Math.min(to, a + 24), q = P((a + b) / 2, off + 0.5), w = b - a - 0.3; if (w > 1 && this.free(q[0], q[1], rot, w / 2 - 0.1, 0.25)) this.wallOf(q[0], q[1], rot, w, style.yard || 2.1); } void face; };
      while (u < L - 4) {
        const x = ax + tx * u, y = ay + ty * u, p = style.pick(r, x, y, this); let h = p, k = p.k;
        if (k === 'gap') { u += h.w; continue; }
        if (k === 'garden') { const w = Math.min(h.w, L - u - 0.5), q = P(u + w / 2, off + 0.5); if (w > 3 && this.free(q[0], q[1], rot, w / 2, 0.3)) { this.wallOf(q[0], q[1], rot, w - 0.2, style.yard || 2.1); this.G.put(q[0], q[1], rot, w / 2, 0.3); end = end0 = u + w; u += w; } else u += 3; continue; }
        if (k === 'court') { const w = h.w, d = h.d, q = P(u + w / 2, off + d / 2); if (u + w < L && this.free(q[0], q[1], rot, w / 2, d / 2)) { close(u); this.yardHouse(q[0], q[1], rot, w, d, h); this.G.put(q[0], q[1], rot, w / 2, d / 2); end = end0 = u + w; u += w; continue; } h = p.house; k = h.k; }          // (no room for the yard: its house alone)
        const hw = half(k, h.w), hd = half(k, h.d); let ok = false;
        // (where it does not fit: a little further on)
        for (let t = 0; t < 6 && u + 2 * hw < L + 1.5; t++) { const q = P(u + hw, off + hd + (h.back || 0)); if (this.free(q[0], q[1], rot, hw, hd)) { close(u + hw * 0.1); this.put(k, q[0], q[1], rot, h.w, h.h, h.d); this.G.put(q[0], q[1], rot, hw, hd); if (style.front) style.front(this, q, rot, h, r, l); end = u; end0 = u + hw + h.w / 2; u += 2 * hw; ok = true; break; } u += 1.5; }
        if (!ok && !(u + 2 * hw < L + 1.5)) break;
      }
      close(L - 0.5);
      // washing over the narrow lanes
      if (dir === 1 && style.washing && l.w < 6.5) for (let a = 14 + r() * 20; a < L - 8; a += 30 + r() * 40) { const [x, y] = [ax + tx * a, ay + ty * a]; if (this.spots.some((p) => Math.hypot(p[0] - x, p[1] - y) < 14)) continue; this.prop('washing', x, y, Math.atan2(nx, -ny) + Math.PI / 2, l.w + 1.2, 1.5, 1, { lift: 3.5 }); }
    }
  }
  wallOf(x, y, rot, w, h) { this.prop('yard', x, y, rot, w, h, 0.42, { solid: true }); }
  // a house behind its own yard: a wall with an open door to the street, the house across the back, a shed along one side
  yardHouse(x, y, rot, w, d, h) {
    const c = Math.cos(rot), s = Math.sin(rot), P = (a, b) => [x + a * c + b * s, y + a * s - b * c], f = d / 2 - 0.5, g = (this.r() - 0.5) * w * 0.4, door = 1.3, big = h.house, small = h.shed;          // (b: to the street)
    for (const [a, b] of [[-w / 2, g - door], [g + door, w / 2]]) if (b - a > 0.8) this.wallOf(...P((a + b) / 2, f), rot, b - a, 2.1);
    const hd = half(big.k, big.d); this.put(big.k, ...P(0, -d / 2 + hd), rot, big.w, big.h, big.d);
    const o = this.r() < 0.5 ? 1 : -1, room = d - 2 * hd - 1.6; if (room > 2 * half(small.k, small.w)) this.put(small.k, ...P(o * (w / 2 - half(small.k, small.d)), f - 0.6 - half(small.k, small.w)), rot + o * -Math.PI / 2, small.w, small.h, small.d);
    if (this.r() < 0.7) { const q = P(-o * (w / 2 - 1.4), f - 1.6); this.prop(this.r() < 0.5 ? 'jars' : 'hay', q[0], q[1], rot, 1.7, 1.2, 1.7, { solid: true, see: true }); }
  }
  // a house at each corner of a square, where no row reaches; it looks along the square's side
  corners(x0, y0, x1, y1, k, w, h) { const q = half(k, w) + 0.3; for (const [x, y, rot] of [[x0 - q, y1 + q, Math.PI / 2], [x1 + q, y1 + q, -Math.PI / 2], [x1 + q, y0 - q, -Math.PI / 2], [x0 - q, y0 - q, Math.PI / 2]]) if (this.free(x, y, rot, q - 0.3, q - 0.3)) { this.put(k, x, y, rot, w, h, w); this.G.put(x, y, rot, q - 0.3, q - 0.3); } }
  // what stands about along the edges of a square: a cart, jars, hay, timber; not before a mission's place, not in a street, not at a door
  clutter(x0, y0, x1, y1, n, kinds = ['jars', 'cart', 'hay', 'logs']) {
    const r = this.rng(500 + Math.round(Math.abs(x0 * 3 + y0 * 7))), SZ = { jars: [1.9, 1.3, 1.9], cart: [3.4, 1.6, 1.9], hay: [2.4, 2.1, 2.4], logs: [3.4, 1, 1.3], treeseat: [4.4, 0.5, 4.4], bed: [7, 0.7, 5] }, L = [];
    for (let t = 0; t < n * 9 && L.length < n; t++) {
      const k = kinds[Math.floor(r() * kinds.length)], [w, h, d] = SZ[k], e = Math.floor(r() * 4), u = r(), q = 3 + r() * 3.5, x = e === 0 ? x0 + q : e === 1 ? x1 - q : x0 + (x1 - x0) * u, y = e === 2 ? y0 + q : e === 3 ? y1 - q : y0 + (y1 - y0) * u, m = Math.hypot(w, d) / 2, a = r() * 6.28;
      if (!this.clear(x, y, 0, m, m) || Math.min(Math.abs(x), Math.abs(y)) < 9 + m || this.rooms.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[2] + m + 0.8) || L.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[2] + m + 1.6) || this.solids.some((o) => { const q = o.hw + o.hd + m + 1.4, X = o.x - x, Y = o.y - y; return X < q && X > -q && Y < q && Y > -q && Math.hypot(X, Y) < Math.hypot(o.hw, o.hd) + m + 1.4; }) || (this.plan.trees || []).some((p) => Math.hypot(p[0] - x, p[1] - y) < m + 1.6) || this.extra.some((o) => o.k === 'bed' && Math.abs(o.x - x) < o.w / 2 + m && Math.abs(o.y - y) < o.d / 2 + m)
        || this.lanes.some((l) => l.w > 2 && l.p.some((p, i) => { if (!i) return false; const o = l.p[i - 1], X = p[0] - o[0], Y = p[1] - o[1], v = Math.max(0, Math.min(1, ((x - o[0]) * X + (y - o[1]) * Y) / (X * X + Y * Y || 1))); return Math.hypot(o[0] + X * v - x, o[1] + Y * v - y) < l.w / 2 + m; }))) continue;
      L.push([x, y, m]); this.prop(k, x, y, a, w, h, d, { solid: true, see: true });
    }
  }
  // a scene of the town's life with its things and its people; beasts at a place (town_life.js)
  scene(name, x, y, rot, o) { return scene(this, name, x, y, rot, o); }
  herd(x, y, r, ids, kind) { herd(this, x, y, r, ids, kind); }
  // behind the rows: the older houses and sheds inside a block, a way of a man's width between them.  jit: how crooked they stand; keep: how many of the tries
  *backs({ step = 10, jit = 0.12, keep = 0.8, kinds }) {
    const r = this.r, e = this.in - 14;
    for (let y = -e; y < e; y += step) { yield; for (let x = -e; x < e; x += step) {
      if (r() > keep) continue; const X = x + (r() - 0.5) * step * 0.5, Y = y + (r() - 0.5) * step * 0.5, [k, w, h, d] = kinds[Math.floor(r() * kinds.length)], rot = Math.floor(r() * 4) * Math.PI / 2 + (r() - 0.5) * jit * 2, f = 0.9 + r() * 0.2, hw = half(k, w * f), hd = half(k, d * f);
      if (!this.free(X, Y, rot, hw + 0.75, hd + 0.75)) continue; this.put(k, X, Y, rot, w * f, h * f, d * f); this.G.put(X, Y, rot, hw, hd);
    } }
  }
}

// in steps (a long walled town took 60 ms at one go on a desk, several times that on a phone): towns.js draws on them with an eye on the clock
// a line of washing over a lane hangs from a house at each of its ends (where a gap or a yard lies there it hung in the air)
const hung = (T, o) => [-1, 1].every((e) => { const x = o.x + e * Math.cos(o.rot) * o.w / 2, y = o.y + e * Math.sin(o.rot) * o.w / 2; return T.solids.some((q) => { const dx = x - q.x, dy = y - q.y, m = q.hw + q.hd + 1; if (dx > m || dx < -m || dy > m || dy < -m || q.h < 3 || !/^(flat|tall|thatch|round)$/.test(q.k)) return false; const c = Math.cos(q.rot), s = Math.sin(q.rot); return Math.abs(dx * c + dy * s) < q.hw + 0.9 && Math.abs(-dx * s + dy * c) < q.hd + 0.9; }); });
// (up to 10 m along the lane to where two houses face each other, or not at all)
function* hang(T) {
  const L = T.extra; T.extra = []; let c = 0;
  for (const o of L) { if (o.k !== 'washing' || o.lift !== 3.5) { T.extra.push(o); continue; } const { x, y } = o; for (const t of [0, 2.5, -2.5, 5, -5, 7.5, -7.5, 10, -10]) { o.x = x - Math.sin(o.rot) * t; o.y = y + Math.cos(o.rot) * t; if (hung(T, o)) { T.extra.push(o); break; } } if (++c % 6 === 0) yield; }
}
// (what a plan says at one go about its people is done one after the other)
function* later(T, f) { const Q = [], N = ['scene', 'herd', 'prop', 'clutter']; for (const n of N) T[n] = (...a) => { Q.push([n, a]); }; f(); for (const n of N) delete T[n]; for (const [n, a] of Q) { T[n](...a); yield; } }
export function* townSteps(s, k) {
  const plan = PLANS[s.id]; if (!plan) return null;
  const T = new Town(s, k, plan); T.walls(plan.wall); for (const [x, y, , z = 1] of plan.trees || []) T.round(x, y, 1.6 * z); yield; plan.make(T); yield; yield* T.build(); yield* hang(T); if (plan.stalls) plan.stalls(T); yield; if (plan.life) yield* later(T, () => plan.life(T)); if (plan.after) yield* later(T, () => plan.after(T)); yield* fillSquares(T, SQUARES[s.id]); if (plan.backs) yield* T.backs(plan.backs);
  return { items: T.items, solids: T.solids, streets: k.streets, R: Math.max(T.S + 40, plan.R || 0), extra: T.extra, look: plan.look, trees: townTrees(s.id), keep: PLANS[s.id].keep, scenes: T.scenes, herds: T.herds, smokes: T.smokes, lights: T.lights, missed: T.missed };
}
