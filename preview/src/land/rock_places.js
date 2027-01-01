// Where the rocks of the hills lie (plan 27, 5.2; package M5; drawn by rocks.js): the land's own numbers say it, so they are the same for every player and need
// no save.  In the page and in the land worker: no three.js here.
//   rocksOf(fn, X, Y)   the rocks of a square of 125 m (X, Y in eighths of a km): [{ x, y (km), h (its middle, m), sx, sy, sz (half sizes, m), yaw, k (which shape), t (its colour), n }]
//   packRocks(fn, list) those of many squares as plain numbers, for the worker's answer; unpackRocks: back
// None on a road, in a village, in the water, within 35 m of a place of a mission, or where a tree stands.
import { hash2, vnoise, smooth } from './noise.js';
import { WATER_Y, CLEAR_KM } from './spec.js';
import { buildTrees } from './build.js';
import { onSite } from './sites.js';

export const SQ = 8, BIG = 0.012, NUM = 10; const GRID = 11, STEP = 1 / SQ / GRID;          // squares a km; km; numbers a rock; places tried along a side
const o = {}, TINTS = ['rock', 'grey', 'granite', 'mossy'];
export function rocksOf(fn, X, Y) {
  const x0 = X / SQ, y0 = Y / SQ, out = []; let any = false;
  // (most of the land has no rock at all: five looks say so)
  for (const [u, v] of [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) { fn.sample(x0 + u / SQ, y0 + v / SQ, o); if (o.hill > 0.02 || o.rock > 0.26) any = true; } if (!any) return out;
  const c = fn.cell(x0 + 0.5 / SQ, y0 + 0.5 / SQ); if (!c) return out; let trees = null;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const ix = X * GRID + i, iy = Y * GRID + j, r = hash2(ix, iy, 201); if (r > 0.62) continue;
    const x = x0 + (i + 0.1 + hash2(ix, iy, 202) * 0.8) * STEP, y = y0 + (j + 0.1 + hash2(ix, iy, 203) * 0.8) * STEP; fn.sample(x, y, o);
    if (o.h < WATER_Y + 1.2 || o.tile > 0 || o.town > 0.05 || o.road > 0.01 || o.sand > 0.1) continue;
    const hill = o.hill || 0, bare = o.bare || 0, rock = o.rock, face = hill > 0.05 ? o.face : 'rock'; if (face === 'clay' || face === 'sand' || face === 'brick') continue;          // (a bank of clay has no stones)
    const heap = smooth(0.46, 0.7, vnoise(x * 17, y * 17, 205) * 0.65 + vnoise(x * 41, y * 41, 206) * 0.35), tor = face === 'granite';
    const gx = (fn.height(x + 0.007, y) - fn.height(x - 0.007, y)) / 14, gy = (fn.height(x, y + 0.007) - fn.height(x, y - 0.007)) / 14, st = Math.hypot(gx, gy), z = fn.sample(x, y, o).h;
    let p = hill * (tor ? 0.08 + 0.55 * heap : 0.015 + 0.2 * heap) + bare * 0.26 + (1 - hill) * smooth(0.26, 0.6, rock) * (0.1 * heap + 0.16 * smooth(0.25, 0.6, st)); if (r > p || st > 1.05 || (st > 0.7 && r > p * 0.4)) continue;          // (on a wall no boulder stays)
    // how large: most are small; the great ones lie on the domes, and as slabs in the cliffs
    const q = hash2(ix, iy, 207), g = hash2(ix, iy, 208), e = hash2(ix, iy, 209); let k, s, sx, sy, sz, yaw = e * 6.283, sink;
    if (bare > 0.45 && st > 0.5 && q < 0.5) { k = 3; s = 3 + 4.5 * g; sx = s * (1 + 0.5 * e); sy = s * (0.62 + 0.3 * q); sz = s * 0.5; yaw = Math.atan2(gx, gy) + (e - 0.5) * 0.5; sink = st > 0.95 ? 0.6 : 0.88; }          // (a ledge that comes out of the hill; only in a wall does it stand as a wall)
    else { s = (tor ? 0.9 + 4.6 * Math.pow(g, 2.2) : 0.8 + (bare > 0.2 ? 2.6 : 2) * Math.pow(g, 3)) * (hill ? 1 : 0.95); k = tor ? (q < 0.66 ? 0 : q < 0.86 ? 1 : 2) : q < 0.2 ? 0 : q < 0.8 ? 1 : 2; if (k === 2 && s < 1.6) k = 1;
      sx = s * (0.85 + 0.45 * e); sz = s * (0.8 + 0.4 * q); sy = s * (k === 2 ? 1.5 : k === 0 ? 0.82 : 0.68); sink = k === 2 ? 0.55 : 0.42; }
    const R = Math.max(sx, sz) / 1000; if (fn.clearDist(x, y) < CLEAR_KM + R || fn.spotDist(x, y) < 0.01 + R || onSite(fn, x, y, R * 1000 + 0.5)) continue;          // (nor in a roadside scene: sites.js)
    // off the roads by its own size, off what stands by them
    let no = false; for (const t of c.road) { const dx = t.bx - t.ax, dy = t.by - t.ay, L = dx * dx + dy * dy; let a = L > 0 ? ((x - t.ax) * dx + (y - t.ay) * dy) / L : 0; a = a < 0 ? 0 : a > 1 ? 1 : a; if (Math.hypot(t.ax + dx * a - x, t.ay + dy * a - y) < t.hw + R + 0.0025) { no = true; break; } }
    if (!no) for (const t of beside(fn, x, y)) if (Math.hypot(t.x - x, t.y - y) < 0.006 + R) { no = true; break; } if (no) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.y - y) * 1000 < (Math.max(t.sx, t.sz) + R * 1000) * 0.72)) continue;
    // no tree grows out of it
    if (!trees) { trees = []; const cx = Math.floor(x0 + 1e-6), cy = Math.floor(y0 + 1e-6), T = buildTrees(fn, cx, cy, 0.014, 1e9, [x0 - BIG, y0 - BIG, x0 + 1 / SQ + BIG, y0 + 1 / SQ + BIG]); for (let n = 0; n < T.length; n += 6) trees.push([cx + T[n] / 1000, cy - T[n + 2] / 1000, T[n + 3]]); fn.sample(x, y, o); }
    if (trees.some((t) => Math.hypot(t[0] - x, t[1] - y) < R * 0.9 + 0.0006 * t[2])) continue;
    out.push({ x, y, h: z - sy * sink + sy * 0.5, sx, sy, sz, yaw, k, t: hill > 0.4 && o.forest > 0.5 && bare < 0.3 ? 'mossy' : TINTS.includes(face) ? face : 'rock', n: hash2(ix, iy, 210) });
  }
  return out;
}
const BESIDE = new WeakMap();
function beside(fn, x, y) { let m = BESIDE.get(fn); if (!m) { BESIDE.set(fn, (m = new Map())); for (const t of fn.s.roadside || []) { const k = Math.floor(t.x * 4) * 4096 + Math.floor(t.y * 4); let a = m.get(k); if (!a) m.set(k, (a = [])); a.push(t); } } const l = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = m.get((Math.floor(x * 4) + i) * 4096 + Math.floor(y * 4) + j); if (a) l.push(...a); } return l; }

export function packRocks(fn, at) { const L = [], n = []; for (const [X, Y] of at) { const l = rocksOf(fn, X, Y); n.push(l.length); for (const r of l) L.push(r.x, r.y, r.h, r.sx, r.sy, r.sz, r.yaw, r.k, TINTS.indexOf(r.t), r.n); } return { n: new Uint16Array(n), rocks: new Float64Array(L) }; }
export function unpackRocks(p) { let i = 0; const A = p.rocks; return Array.from(p.n, (m) => Array.from({ length: m }, () => { const r = { x: A[i], y: A[i + 1], h: A[i + 2], sx: A[i + 3], sy: A[i + 4], sz: A[i + 5], yaw: A[i + 6], k: A[i + 7], t: TINTS[A[i + 8]], n: A[i + 9] }; i += NUM; return r; })); }
