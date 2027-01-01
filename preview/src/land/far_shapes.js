// The shapes of the far world, made in the land worker (plan 27, 5.3; package M4).  No three.js here.
// farShapes(fn, msg) -> { far, buffers }: fn: the LandFn; msg: what was asked (land.worker.run({ type: 'far', what, ... }) -> { far }); buffers: the ArrayBuffers in
// `far` that are handed over.
//   what 'rocks'   where the rocks of some squares lie (rock_places.js, for rocks.js)
//   what 'hills'   at: [[X, Y, segs]]: the high ground of squares of 1 km, segs squares a side (16 or 8) -> [shape or null (nothing high there)]
// A shape: { pos (m from its own corner or foot), nrm, col (r g b, and how much of it stands out of the haze), idx }, plain arrays for one piece of render/farworld.js.
// The other shapes (towns, their roofs, villages, great trees, masts) are made in the page from the same plan as the near ones: townShape, crownShape, villageShape, markShape.
import { packRocks } from './rock_places.js';
import { buildChunk } from './build.js';
import { smooth, vnoise } from './noise.js';
import { FLAGS } from './far_marks.js';

export function farShapes(fn, msg) {
  if (msg.what === 'rocks') { const p = packRocks(fn, msg.at); return { far: p, buffers: [p.n.buffer, p.rocks.buffer] }; }
  if (msg.what === 'hills') { const l = msg.at.map(([X, Y, s, c]) => hillShape(fn, X, Y, s, c)), b = []; for (const s of l) if (s) b.push(s.pos.buffer, s.nrm.buffer, s.col.buffer, s.idx.buffer); return { far: l, buffers: b }; }
  return { far: null, buffers: [] };
}
// how much of the ground at height h stands out of the haze (render/phone.js has the same for what is drawn near): nothing of the plain, all of a hill's top
export const LOW = 8, HIGH = 21; export const stands = (h) => smooth(LOW, HIGH, h);
const TREES = [0.052, 0.07, 0.026];
// curtain: with a curtain at its edges (it stands beside ground that is drawn near)
export function hillShape(fn, X, Y, segs, curtain = segs > 8) {
  const c = buildChunk(fn, X, Y, 1, segs, 0, false), N = segs + 1, P = c.pos, at = new Int32Array(N * N).fill(-1), up = new Float32Array(N * N), quads = []; let top = 0, low = 999; for (let k = 0; k < N * N; k++) { top = Math.max(top, P[k * 3 + 1]); low = Math.min(low, P[k * 3 + 1]); } if (top < LOW + 5) return null;
  // the wood on it: its crowns make the hill higher and its edge uneven
  for (let k = 0; k < N * N; k++) { const i = k % N, j = (k / N) | 0, fo = c.aux[k * 4 + 1] / 255; up[k] = P[k * 3 + 1] + fo * (4 + 7 * vnoise((X * segs + i) * 0.83, (Y * segs + j) * 0.83, 311)); }
  // (the finer squares meet the coarser ones beside them)
  if (segs > 8) for (const [from, along] of [[0, 1], [segs * N, 1], [0, N], [segs, N]]) for (let i = 1; i < segs; i += 2) { const k = from + i * along; up[k] = (up[k - along] + up[k + along]) / 2; }
  for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) { const a = j * N + i; if (Math.max(up[a], up[a + 1], up[a + N], up[a + N + 1]) > LOW + 1) quads.push(a, a + 1, a + N + 1, a + N); } if (quads.length < 8) return null;
  let n = 0; const list = []; for (const k of quads) if (at[k] < 0) { at[k] = n++; list.push(k); }
  // the curtain at the edge of the square: no slit of sky where the ground drawn near is a little lower
  const edge = [], hang = 7; const side = (a, b) => { if (curtain && at[a] >= 0 && at[b] >= 0 && Math.min(up[a], up[b]) > LOW + 2) edge.push(a, b); }; for (let i = 0; i < segs; i++) { side(i, i + 1); side(segs * N + i + 1, segs * N + i); side((i + 1) * N, i * N); side(i * N + segs, (i + 1) * N + segs); }
  const m = n + edge.length, pos = new Float32Array(m * 3), nrm = new Int8Array(m * 4), col = new Uint8Array(m * 4), idx = new Uint16Array(quads.length / 4 * 6 + edge.length * 3); let q = 0;
  // (the foot goes down into the plain: it ended some metres over it, and from the flat land one saw a thin line of white sky under every hill)
  const put = (v, k, drop) => { pos[v * 3] = P[k * 3]; pos[v * 3 + 1] = up[k] - drop - 9 * (1 - smooth(LOW - 1, LOW + 3, P[k * 3 + 1])); pos[v * 3 + 2] = P[k * 3 + 2]; for (let t = 0; t < 3; t++) nrm[v * 4 + t] = Math.round(c.nrm[k * 3 + t] * 127); const fo = Math.min(1, c.aux[k * 4 + 1] / 255 * 1.3), sh = 0.8 + 0.4 * vnoise(k * 0.77 + X * 31, k * 0.31 + Y * 17, 312); for (let t = 0; t < 3; t++) col[v * 4 + t] = Math.min(255, Math.round(255 * (c.col[k * 3 + t] * 0.94 * (1 - fo) + TREES[t] * sh * fo))); col[v * 4 + 3] = Math.round(255 * stands(P[k * 3 + 1])); };
  list.forEach((k, v) => put(v, k, 0)); edge.forEach((k, i) => put(n + i, k, hang));
  for (let i = 0; i < quads.length; i += 4) { const [a, b, d, e] = [at[quads[i]], at[quads[i + 1]], at[quads[i + 2]], at[quads[i + 3]]]; idx[q++] = a; idx[q++] = b; idx[q++] = d; idx[q++] = a; idx[q++] = d; idx[q++] = e; }
  for (let i = 0; i < edge.length; i += 2) { const a = at[edge[i]], b = at[edge[i + 1]], c1 = n + i, d = n + i + 1; idx[q++] = a; idx[q++] = c1; idx[q++] = b; idx[q++] = b; idx[q++] = c1; idx[q++] = d; }
  return { pos, nrm, col, idx, top, low };
}

// ---------------------------------------------------------------- built things: boxes, roofs, cylinders with a colour for each face
const L = (r, g, b) => [r, g, b].map((c) => Math.pow(c / 255, 2.2)), MUD = L(176, 142, 104), LIME = L(226, 214, 190), BRICK = L(152, 108, 80), TILE = L(150, 70, 48), THATCH = L(168, 136, 82), WOOD = L(84, 60, 40), GOLD = [0.72, 0.42, 0.07], WHITE = L(236, 228, 210), STONE = L(150, 140, 124), RED = L(150, 62, 44), DARK = L(74, 64, 58);
// x east, y up, z south (m).  foot, tall: from what height on a face stands out of the haze (townShape: the walls' feet melt into it)
class Kit {
  constructor(foot = 0, tall = 7) { this.P = []; this.N = []; this.C = []; this.I = []; this.foot = foot; this.tall = tall; }
  face(pts, col) {
    const v = this.P.length / 3, [a, b, c] = pts, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1;
    for (const p of pts) { this.P.push(...p); this.N.push(n[0] / l, n[1] / l, n[2] / l); this.C.push(col[0], col[1], col[2], smooth(this.foot, this.foot + this.tall, p[1])); } for (let i = 1; i < pts.length - 1; i++) this.I.push(v, v + i, v + i + 1); return this;
  }
  // a block or a frustum of n sides: the ring of the foot (rx, rz) at y0, the ring of the top (r1 times as wide) at y1; cap: with a lid
  ring(x, z, rx, rz, y0, y1, r1, col, o = {}) {
    const n = o.n || 4, t = (o.rot || 0) + (n === 4 ? Math.PI / 4 : 0), k = n === 4 ? Math.SQRT2 : 1, c0 = Math.cos(o.rot || 0), s0 = Math.sin(o.rot || 0);
    const at = (i, f, y) => { const a = (n === 4 ? Math.PI / 4 : 0) + i / n * Math.PI * 2, u = Math.cos(a) * rx * k * f, v = Math.sin(a) * rz * k * f; return [x + u * c0 - v * s0, y, z - (u * s0 + v * c0)]; };
    for (let i = 0; i < n; i++) { const a = at(i, 1, y0), b = at(i + 1, 1, y0), c = at(i + 1, r1, y1), d = at(i, r1, y1); this.face(r1 > 0.01 ? [a, b, c, d] : [a, b, c], col); }
    if (o.cap !== false && r1 > 0.01) this.face(Array.from({ length: n }, (_, i) => at(i, r1, y1)), o.lid || col); return this;
  }
  block(x, z, w, d, y0, y1, col, rot = 0, lid) { return this.ring(x, z, w / 2, d / 2, y0, y1, 1, col, { rot, lid }); }
  roof(x, z, w, d, y0, y1, col, rot = 0, top = 0.2) { return this.ring(x, z, w / 2, d / 2, y0, y1, top, col, { rot }); }
  // a long flag on a pole; it hangs in two pieces, both sides drawn
  flag(x, z, y0, y1, w, h, col, pole = 0.22) {
    this.ring(x, z, pole, pole, y0, y1, 0.6, WOOD, { n: 5 }); const a = 0.5, dx = Math.cos(a), dz = Math.sin(a); let p = [x, z]; const cut = [1, 0.82, 0.42];
    for (let i = 0; i < 2; i++) { const q = [x + dx * w * (i + 1) / 2 + (i ? 0 : 0.25 * dz * w), z + dz * w * (i + 1) / 2 - (i ? 0 : 0.25 * dx * w)], A = [p[0], y1 - 0.3 - i * h * 0.12, p[1]], B = [q[0], y1 - 0.3 - (i + 1) * h * 0.12, q[1]], C = [q[0], B[1] - h * cut[i + 1], q[1]], D = [p[0], A[1] - h * cut[i], p[1]]; this.face([D, C, B, A], col).face([A, B, C, D], col); p = q; } return this;
  }
  // a crown of leaves: a rounded, uneven heap
  crown(x, z, r, y0, y1, col, seed = 1) {
    const n = 8, rows = [[0.72, 0], [1, 0.34], [0.82, 0.7], [0.3, 1]], at = (i, k) => { const a = i / n * Math.PI * 2, w = r * rows[k][0] * (0.82 + 0.36 * vnoise(seed * 7 + (i % n) * 1.7, k * 1.9 + seed, 313)); return [x + Math.cos(a) * w, y0 + (y1 - y0) * rows[k][1], z - Math.sin(a) * w]; };
    const dim = (f) => col.map((c) => c * f); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) this.face([at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], dim(0.72 + 0.2 * k + 0.12 * ((i * 5) % 3))); this.face(Array.from({ length: n }, (_, i) => at(i, 3)), dim(1.3)); this.face(Array.from({ length: n }, (_, i) => at(n - 1 - i, 0)), dim(0.4)); return this;
  }
  shape() { const m = this.P.length / 3, nrm = new Int8Array(m * 4), col = new Uint8Array(m * 4); for (let i = 0; i < m; i++) { for (let t = 0; t < 3; t++) nrm[i * 4 + t] = Math.round(this.N[i * 3 + t] * 127); for (let t = 0; t < 4; t++) col[i * 4 + t] = Math.round(255 * Math.max(0, Math.min(1, this.C[i * 4 + t]))); } return { pos: new Float32Array(this.P), nrm, col, idx: new Uint16Array(this.I) }; }
}

// A walled town from its own plan (towns.js layout: items { k, x, y (north), rot, w, h, d }): its walls in long runs, the towers of the corners and gates, the gatehouses, and
// its largest houses.  What the near town has stands where it stands; the roof on the king's house: crownShape.  -> { shape, house (the king's), gates: [[x, y]] }
export function townShape(items, base, most = 18) {
  const low = base - 9, K = new Kit(low, 8);          // (walls, towers and gates go down to the plain far off: from the river bank the sky was seen under them)
  const S = [], R = Math.max(1, ...items.filter((t) => t.k === 'wall').map((t) => Math.max(Math.abs(t.x), Math.abs(t.y)))), gates = items.filter((t) => t.k === 'gatehouse');
  for (const t of items) if (t.k === 'wall') { const along = Math.abs(Math.cos(t.rot)) > 0.7, c = along ? t.x : t.y, o = Math.round(along ? t.y : t.x), h = (t.w || 1) / 2; S.push([along, o, c - h, c + h, t.h, t.d]); }
  S.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]); let run = null; const out = (r) => { if (!r) return; const [al, o, a, b, h, d] = r, c = (a + b) / 2, w = b - a; K.block(al ? c : o, al ? -o : -c, al ? w : d * 0.6, al ? d * 0.6 : w, low, base + h * 1.05, BRICK, 0, MUD); };
  for (const s of S) if (run && run[0] === s[0] && Math.abs(run[1] - s[1]) < 3 && s[2] - run[3] < 9) run[3] = Math.max(run[3], s[3]); else { out(run); run = s.slice(); } out(run);
  for (const t of items) if (t.k === 'tower' && ((Math.abs(t.x) > R * 0.97 && Math.abs(t.y) > R * 0.97) || gates.some((g) => Math.hypot(g.x - t.x, g.y - t.y) < 24))) K.ring(t.x, -t.y, t.w * 0.68, t.d * 0.68, low, base + t.h * 1.08, 0.86, BRICK, { lid: MUD });
  for (const g of gates) { const b = base + (g.lift || 0); K.block(g.x, -g.y, g.w, g.d, low, b + g.h, BRICK, g.rot).roof(g.x, -g.y, g.w * 1.15, g.d * 1.2, b + g.h, b + g.h * 1.6, TILE, g.rot, 0.2); }
  const H = items.filter((t) => t.k === 'tall' || t.k === 'flat' || t.k === 'thatch').sort((a, b) => b.w * b.d * b.h * b.h - a.w * a.d * a.h * a.h), put = []; for (const t of H) { if (put.length >= most) break; if (put.some((q) => Math.abs(q.x - t.x) < 26 && Math.abs(q.y - t.y) < 26) && put.length > 3) continue; put.push(t);
    const y1 = base + t.h; K.ring(t.x, -t.y, t.w / 2, t.d / 2, base, y1, 1, t.k === 'tall' ? LIME : MUD, { rot: t.rot, cap: t.k === 'flat' }); if (t.k !== 'flat') K.roof(t.x, -t.y, t.w * 1.25, t.d * 1.25, y1, y1 + t.h * 0.35, t.k === 'tall' ? TILE : THATCH, t.rot, 0.15); }
  return { shape: K.shape(), house: items.filter((t) => /^palace_/.test(t.k)).sort((a, b) => b.w * b.d - a.w * a.d)[0] || H.find((t) => t.k === 'tall') || H[0] || items.find((t) => t.k === 'tower'), gates: gates.map((g) => [g.x, g.y, Math.max(g.w, g.d) / 2 + 3]), homes: put.slice(0, 7).map((t) => [t.x, t.y, Math.max(t.w, t.d) / 2 + 2, t.h * 0.7]) };
}
const LIFT = 6;
// how much of a crown stands, by the distance from the palace (km): whole from 680 m, where the haze takes it; it sinks into the palace's roof as one comes, and inside 380 m there is only the
// palace itself.  (Of flat colours and made for 6 km, it stood over the streets as a black tower, and its foot lay before the palace's doors.)
export const crownRise = (km) => { const t = Math.min(1, Math.max(0, (km - 0.38) / 0.3)); return t * t * (3 - 2 * t); };
// The roof on the king's house, by which one knows the town from 6 km: drawn near as far.  h: his house in the plan; base: its ground
export function crownShape(kind, flag, h, base) {
  // (it stands on a storey of his house's own width, over the roofs round it, and is as wide as 40 m and more: seen from the next town)
  // (where the town has a palace of its own, town_plans.js, it grows out of the palace's roof, narrower than the palace: it stood on some house of the lanes, 40 m wide over
  // a house of 8 m, and from the street its pillars and its roof hung in the air)
  const own = /^palace_/.test(h.k), K = new Kit(base + 3, 8), x = h.x, z = -h.y, y = own ? base + h.h * 0.86 : base + h.h + LIFT, w = own ? h.w * (kind === 'hall' ? 0.45 : 0.55) : Math.max(18, h.w), d = own ? h.d * 0.6 : Math.max(14, h.d), r = h.rot, F = FLAGS[flag], wide = own ? 1 : Math.max(1, Math.min(1.9, 42 / w)), TALL = own ? 1.35 : 1.6; let top = y;
  if (kind === 'gold') {          // [EPIC] the hall Maya built, golden, seen shining from afar
    K.block(x, z, w * 0.98, d * 0.98, y - 1, y + 5, WHITE, r, WHITE).roof(x, z, w * 1.7, d * 1.8, y + 5, y + 9, GOLD, r, 0.62).block(x, z, w * 0.86, d * 0.9, y + 9, y + 13, WHITE, r).roof(x, z, w * 1.24, d * 1.34, y + 13, y + 17, GOLD, r, 0.5).block(x, z, w * 0.42, d * 0.5, y + 17, y + 20, WHITE, r).roof(x, z, w * 0.74, d * 0.86, y + 20, y + 29, GOLD, r, 0.06); K.ring(x, z, 0.5, 0.5, y + 28, y + 36, 0.2, GOLD, { n: 6 }); top = y + 33;
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const c = Math.cos(r), s = Math.sin(r), u = a * w * 0.7, v = b * d * 0.74; K.ring(x + u * c - v * s, z - (u * s + v * c), 1.7, 1.7, y + 6, y + 11, 1, WHITE, { n: 6 }).ring(x + u * c - v * s, z - (u * s + v * c), 2.5, 2.5, y + 11, y + 16, 0.05, GOLD, { n: 6 }); }
  } else if (kind === 'keep') { K.ring(x, z, w * 0.33, d * 0.4, y - 1, y + 17, 0.84, RED, { rot: r }).block(x, z, w * 0.64, d * 0.76, y + 17, y + 20, DARK, r).block(x, z, w * 0.34, d * 0.4, y + 20, y + 25, RED, r).roof(x, z, w * 0.46, d * 0.54, y + 25, y + 29, TILE, r, 0.15); top = y + 28; }
  else if (kind === 'tiers') { const a = flag === 'green' ? WOOD : RED; for (let i = 0; i < 4; i++) { const f = 1.24 - i * 0.27, b = y + i * 5.4; K.roof(x, z, w * f, d * f, b, b + 3.4, i % 2 ? THATCH : TILE, r, 0.68).block(x, z, w * (f - 0.34), d * (f - 0.34), b + 2.6, b + 5.6, a, r); } K.roof(x, z, w * 0.24, d * 0.24, y + 21.4, y + 27, GOLD, r, 0.05); top = y + 25; }
  else if (kind === 'drums') { const c = Math.cos(r), s = Math.sin(r); for (const q of [-1, 1]) { const u = q * w * 0.3, X = x + u * c, Z = z - u * s, t = q < 0 ? 17 : 13, R = Math.min(w, d) * 0.21; K.ring(X, Z, R, R, y - 1, y + t, 0.88, DARK, { n: 10 }).ring(X, Z, R * 1.12, R * 1.12, y + t, y + t + 2.4, 1, STONE, { n: 10 }).ring(X, Z, R * 0.94, R * 0.94, y + t + 2.4, y + t + 7, 0.1, L(52, 66, 84), { n: 10 }); } top = y + 22; }
  else if (kind === 'hall') { K.block(x, z, w * 0.95, d * 0.9, y - 1, y + 4, L(196, 150, 96), r).roof(x, z, w * 1.9, d * 1.36, y + 3, y + 12, THATCH, r, 0.6).roof(x, z, w * 1.12, d * 0.78, y + 12, y + 17, L(140, 108, 60), r, 0.7); top = y + 16; }
  else if (kind === 'drum') { const R = Math.min(w, d) * 0.46; K.ring(x, z, R, R, y - 1, y + 9, 0.94, STONE, { n: 12 }).ring(x, z, R * 0.74, R * 0.74, y + 9, y + 18, 0.92, DARK, { n: 12 }).ring(x, z, R * 0.82, R * 0.82, y + 18, y + 20, 1, STONE, { n: 12 }).ring(x, z, R * 0.6, R * 0.6, y + 20, y + 25, 0.5, STONE, { n: 12 }); top = y + 25; }
  else if (kind === 'spires') { const c = Math.cos(r), s = Math.sin(r); for (const [a, b, t, q] of [[0, 0, 30, 0.2], [0.36, 0.3, 19, 0.13], [-0.36, 0.3, 19, 0.13], [0.36, -0.3, 19, 0.13], [-0.36, -0.3, 19, 0.13]]) { const u = a * w, v = b * d, X = x + u * c - v * s, Z = z - (u * s + v * c), R = w * q * 0.62; K.ring(X, Z, R, R, y - 1, y + t * 0.52, 0.8, WHITE, { n: 8 }).ring(X, Z, R * 0.86, R * 0.86, y + t * 0.52, y + t, 0.05, GOLD, { n: 8 }); } top = y + 27; }
  else if (kind === 'pillars') { const c = Math.cos(r), s = Math.sin(r); for (let i = 0; i < 5; i++) for (const b of [-1, 1]) { const u = (i / 4 - 0.5) * w * 0.86, v = b * d * 0.38, X = x + u * c - v * s, Z = z - (u * s + v * c); K.ring(X, Z, 1.1, 1.1, y - 0.5, y + 11, 0.85, WHITE, { n: 6, cap: false }); } K.block(x, z, w * 0.98, d * 0.92, y + 11, y + 13, STONE, r).roof(x, z, w * 0.8, d * 0.72, y + 13, y + 18, L(112, 120, 128), r, 0.4); top = y + 17; }
  else if (kind === 'dome') { const R = Math.min(w, d) * 0.5; K.ring(x, z, R, R, y - 1, y + 5, 1, WHITE, { n: 10 }).ring(x, z, R * 1.02, R * 1.02, y + 5, y + 10, 0.86, LIME, { n: 10 }).ring(x, z, R * 0.88, R * 0.88, y + 10, y + 14, 0.6, LIME, { n: 10 }).ring(x, z, R * 0.53, R * 0.53, y + 14, y + 16, 0.2, LIME, { n: 10 }); top = y + 16; }
  else { const t = kind === 'tower' ? 17 : 13; K.ring(x, z, 4.6, 4.6, y - 1, y + t, 0.7, kind === 'tower' ? WOOD : STONE).block(x, z, 8.6, 8.6, y + t, y + t + 1.2, WOOD).block(x, z, 5.4, 5.4, y + t + 1.2, y + t + 4.4, MUD).roof(x, z, 9, 9, y + t + 4.4, y + t + 8, THATCH, 0, 0.12); top = y + t + 7; }
  K.flag(x, z, top - 1, top + 8, 9, 3.2, F, 0.95);          // (a thick pole: it is never seen from nearer than some 800 m, and a thin one was not there: the flag hung in the air)
  for (let i = 0; i < K.P.length; i += 3) { K.P[i] = x + (K.P[i] - x) * wide; K.P[i + 1] = y + (K.P[i + 1] - y) * TALL; K.P[i + 2] = z + (K.P[i + 2] - z) * wide; }
  K.block(x, z, own ? w * 0.9 : h.w * 0.98, own ? d * 0.9 : h.d * 0.98, own ? base + 3 : y - LIFT - 1, y + 0.5, kind === 'gold' || kind === 'spires' || kind === 'dome' ? WHITE : kind === 'tiers' || kind === 'keep' ? RED : STONE, r); return { shape: K.shape(), foot: y, top: y + (top + 8 - y) * TALL, fire: kind === 'beacon' ? [x, y + 15 * TALL, z] : null };
}
// a village, a camp or a hermitage within 2 km: its houses as blocks with a roof
export function villageShape(items, ground, most = 12) {
  let low = Infinity; const L2 = items.filter((t) => /^(thatch|flat|tall|round|leaf|tent|tentR|canopy)$/.test(t.k)).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, most).map((t) => { const g = ground(t.x, t.y); low = Math.min(low, g); return [t, g]; }); if (!L2.length) return null;
  const K = new Kit(low + 0.6, 3.4); for (const [t, g] of L2) { const soft = /leaf|tent|canopy/.test(t.k), c = t.k === 'tentR' ? RED : soft ? L(214, 198, 168) : THATCH, h = t.h; if (!soft) K.ring(t.x, -t.y, t.w / 2, t.d / 2, g, g + h * 0.75, 1, MUD, { rot: t.rot, cap: false }); K.roof(t.x, -t.y, t.w * 1.3, t.d * 1.3, soft ? g : g + h * 0.72, g + h * (soft ? 1 : 1.36), t.k === 'flat' ? MUD : c, t.rot, 0.12); }
  return K.shape();
}
// what of a mark is in one's way: [x, z, radius m] from its middle
export const markSolid = (m) => (m.what === 'mast' ? [[0, 0, 2.6]] : m.what === 'banyan' && m.flag ? [[9, 7, 0.4]] : m.what === 'posts' ? Array.from({ length: 7 }, (_, i) => [Math.cos(i / 7 * 6.283) * 7, Math.sin(i / 7 * 6.283) * 7, 0.5]) : []);
// a mark of the open land (far_marks.js); h: its ground.  tree: the great tree itself (left out near, where the land's own tree stands there)
export function markShape(m, h, tree = true) {
  const K = new Kit(h + 1, 5), F = FLAGS[m.flag] || FLAGS.red;
  if (m.what === 'banyan') { if (tree) { K.ring(0, 0, 1.6, 1.6, h - 1, h + 9, 0.8, WOOD, { n: 6, cap: false }).crown(0, 0, 15, h + 6, h + 21, [0.045, 0.07, 0.022], m.x * 10).crown(8, 5, 9, h + 7, h + 17, [0.05, 0.075, 0.024], m.y * 10); } else if (m.flag) K.flag(9, 7, h - 1, h + 31, 13, 4.8, F, 0.36); }
  if (m.what === 'mast') K.ring(0, 0, 2.6, 2.6, h - 1, h + 0.9, 0.86, STONE, { n: 8 }).ring(0, 0, 1.5, 1.5, h + 0.9, h + 1.7, 0.9, STONE, { n: 8 }).flag(0, 0, h + 1.5, h + 31, 15, 5.2, F, 0.42);
  if (m.what === 'posts') for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, X = Math.cos(a) * 7, Z = Math.sin(a) * 7, t = i ? 8.5 : 14; K.ring(X, Z, 0.42, 0.42, h - 1, h + t, 0.8, L(120, 84, 54), { n: 5, cap: false }).ring(X, Z, 0.62, 0.62, h + t, h + t + 1, 0.6, F, { n: 5 }); }
  if (m.what === 'palms' && tree) for (const [X, Z, t] of [[0, 0, 19], [6, 3, 16], [-4, 5, 17]]) K.ring(X, Z, 0.4, 0.4, h - 1, h + t, 0.7, WOOD, { n: 5, cap: false }).crown(X, Z, 4.6, h + t - 2.4, h + t + 2.2, [0.06, 0.08, 0.025], X + 3);
  return K.P.length ? K.shape() : null;
}
