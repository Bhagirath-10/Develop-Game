// What the round map (radar.js) draws: a clean painted map that reads at a glance on 104 px (docs/design/27-better-map.md, 9.4), not the tile's photo.
//   the ground     flat painted colours: plain, wood with tree signs, sand, rock and hills with a dark side, snow; the river with its bank line
//   the town       pale streets, each block one flat clay shape with its top 2 px up (raised houses), the town wall dark, a landmark in gold
//   the signs      round pictures of 14 px: the goal, the next story and the two nearest others (choose())
// Under all lies one picture of the land 4 km across (Region): the worker gives its heights and woods, a point every 31 m; till they are there, the low mesh of
// the whole land, a point every 500 m.  So no square is ever bare, and the colours have no step from square to square.  What stands on it comes in squares of
// 1 km (Pieces), each made once, a few ms at a time: a few outlines (water, streets, walls, blocks; a built tile also a picture of its ground, soft at its rim).  What lies round him is painted from these on two
// sheets, north up, a few ms at a time (Sheet): the ground with the lower halves of the blocks, and their tops.  A picture of the round map lays the two
// sheets down turned, the tops 2 px higher: two pictures, where the old map drew up to six and every road.  The sheets are painted anew only when he has
// gone a third of the reach, when the reach changes or when a square is new.
import * as THREE from 'three';
import { access } from './access.js';

export const COL = {
  plain: '#e6d3a3', field: '#d8c98c', wood: '#8fa05e', tree: '#4f6b3a', rock: '#c79a6a', dark: '#8a6540', sand: '#efd9a0', snow: '#f4f6fa', snowDark: '#9fb6c9',
  water: '#2f6f8f', bank: '#173f55', wave: '#8fc0cf',
  street: '#f2e4c0', side: '#b98a63', top: '#d4a67c', wall: '#5a3a22', gold: '#d9a02b', goldSide: '#8f641a',
  king: '#f7ecd0', kingEdge: '#7a2f1d', road: '#8c6a44',
  way: '#ffbf2e', ink: '#1b140d', cream: '#fbf3e0', foe: '#e04a2f',
};
// how far the round map looks (m from the hero to the rim): on foot, at a canter, at a gallop
export const REACH = { foot: 150, canter: 230, gallop: 420 };
const ramp = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// (a man who runs, 6.6 m/s, is nearly as fast as a canter, 7.2: he keeps the near map)
export const reachFor = (speed, rides) => REACH.foot + (REACH.canter - REACH.foot) * (rides ? ramp(4.6, 6.6, speed) : ramp(7.4, 8.6, speed)) + (REACH.gallop - REACH.canter) * ramp(8.4, 10.6, speed);
export const REACH_RATE = 0.9;             // (of the way to it in a second: a slow change)

const WATER_Y = 0.65;                      // the river's surface (land/spec.js, tile_build.py)
const Q = 400, M = 1000 / Q;               // the cells in which houses are gathered into blocks: 2.5 m
const HUT = 9;                             // a hut of a village: a square of 9 m, or it is a crumb
const HOUSE = 1, WALL = 2, GOLD = 3, BASE = 4;
const WALLS = new Set(['mud', 'brick', 'stone', 'dress_mud', 'dress_stone']), ROOFS = new Set(['thatch', 'tile', 'lime', 'dress_thatch']), WET = new Set(['water', 'moat']), ROADS = new Set(['road']);
const SMALL = /^(stall|post|banner|merlon|door|guard|well|fire|rope|rack|horse|stakes|logs|cart|altar|stone|seat|mile|boat)$/, LANDMARK = /palace|temple|shrine|sabha|hall|landmark|canopy|stupa/;

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const RGB = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, hex(v)]));
const mix = (c, b, t) => { if (t <= 0) return; if (t > 1) t = 1; c[0] += (b[0] - c[0]) * t; c[1] += (b[1] - c[1]) * t; c[2] += (b[2] - c[2]) * t; };

// ---------------------------------------------------------------- outlines (a square's own metres: x east, y south from its south-west corner, so y is 0 to -1000)
// the places lower than `level` on a grid of heights (n x n from the south-west, st m apart): the area and its edge
export function below(H, n, st, level) {
  // (a metre over the square's edge, for the joint with the next)
  const area = new Path2D(), edge = new Path2D(); let any = false;
  const X = [0, 1, 1, 0], Y = [0, 0, 1, 1];
  for (let j = 0; j < n - 1; j++) {
    let run = -1;
    const close = (i) => { if (run >= 0) { area.rect(run * st - (run ? 0 : 1), -(j + 1) * st - (j < n - 2 ? 0 : 1), (i - run) * st + (run ? 0 : 1) + (i < n - 1 ? 0 : 1), st + (j && j < n - 2 ? 0 : 1)); run = -1; any = true; } };
    for (let i = 0; i < n - 1; i++) {
      const k = j * n + i, h = [H[k], H[k + 1], H[k + n + 1], H[k + n]]; let c = 0; for (let q = 0; q < 4; q++) if (h[q] < level) c++;
      if (c === 4) { if (run < 0) run = i; continue; }
      close(i); if (!c) continue;
      const pts = [], cut = [];
      for (let q = 0; q < 4; q++) {
        const r = (q + 1) & 3, a = h[q] < level, b = h[r] < level;
        if (a) pts.push([(i + X[q]) * st, -(j + Y[q]) * st]);
        if (a !== b) { const t = (level - h[q]) / (h[r] - h[q]), p = [(i + X[q] + (X[r] - X[q]) * t) * st, -(j + Y[q] + (Y[r] - Y[q]) * t) * st]; pts.push(p); cut.push(p); }
      }
      pts.reverse(); pts.forEach((p, q) => (q ? area.lineTo(p[0], p[1]) : area.moveTo(p[0], p[1]))); area.closePath(); any = true;
      for (let q = 0; q + 1 < cut.length; q += 2) { edge.moveTo(cut[q][0], cut[q][1]); edge.lineTo(cut[q + 1][0], cut[q + 1][1]); }
    }
    close(n - 1);
  }
  return any ? { area, edge } : null;
}
// the cells of one kind as whole blocks: one outline round each (and one round each yard in it, the other way about).  As few rectangles, one to each
// run of cells, a block that stands askew was a pile of thin stripes with a line round every one on the page close up
export function rects(mask, kind) {
  const p = new Path2D(), seen = new Uint8Array(Q * Q); let n = 0, points = 0; const is = (i, j) => i >= 0 && j >= 0 && i < Q && j < Q && mask[j * Q + i] === kind;
  for (let k = 0; k < Q * Q; k++) {
    if (mask[k] !== kind || seen[k] || (k >= Q && mask[k - Q] === kind)) continue;          // (a cell whose lower side is an edge no outline has yet)
    const i0 = k % Q, j0 = (k - i0) / Q; let i = i0, j = j0, d = 0; p.moveTo(i * M, -j * M); n++;
    do {          // the block is on the left hand all the way: 0 east, 1 north, 2 west, 3 south
      if (d === 0) { seen[j * Q + i] = 1; i++; } else if (d === 1) j++; else if (d === 2) i--; else j--;
      const l = d === 0 ? is(i, j) : d === 1 ? is(i - 1, j) : d === 2 ? is(i - 1, j - 1) : is(i, j - 1), r = d === 0 ? is(i, j - 1) : d === 1 ? is(i, j) : d === 2 ? is(i - 1, j) : is(i - 1, j - 1);
      const e = !l ? (d + 1) & 3 : r ? (d + 3) & 3 : d; if (e !== d) { p.lineTo(i * M, -j * M); points++; d = e; }
    } while (i !== i0 || j !== j0 || d !== 0);
    p.closePath();
  }
  return n ? { path: p, n, points } : null;
}
// small gaps between houses closed (r cells to each side), inside the box [i0, j0, i1, j1] only: a block is one shape, the street beside it stays open
function close(mask, box, r) {
  const [i0, j0, i1, j1] = box, w = i1 - i0, h = j1 - j0; if (w <= 0 || h <= 0) return;
  const S = new Int32Array((w + 1) * (h + 1)), grown = new Uint8Array(w * h);
  const sum = (get) => { for (let j = 0; j < h; j++) { let row = 0; for (let i = 0; i < w; i++) { row += get(i, j); S[(j + 1) * (w + 1) + i + 1] = S[j * (w + 1) + i + 1] + row; } } };
  const count = (i, j) => { const a = Math.max(0, i - r), b = Math.max(0, j - r), c = Math.min(w, i + r + 1), d = Math.min(h, j + r + 1); return [S[d * (w + 1) + c] - S[b * (w + 1) + c] - S[d * (w + 1) + a] + S[b * (w + 1) + a], (c - a) * (d - b)]; };
  sum((i, j) => (mask[(j0 + j) * Q + i0 + i] ? 1 : 0));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) grown[j * w + i] = count(i, j)[0] ? 1 : 0;
  sum((i, j) => grown[j * w + i]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j0 + j) * Q + i0 + i; if (!mask[k] && grown[j * w + i]) { const [n, all] = count(i, j); if (n === all) mask[k] = HOUSE; } }
}
// a yard between its houses belongs to the block.  A street is where one looks far along between the houses (LONG cells, east-west or north-south); what is
// open and no street and small is a yard, also with a gap to the street
const YARD = 700, LONG = 26;               // cells: 4400 m2, 65 m
// a wall shorter than 40 m that joins no other is no town wall: a fence, a rack of the practice field; dark crumbs on the map
export function crumbs(mask) {
  const q = [], seen = new Uint8Array(Q * Q);
  for (let k0 = 0; k0 < Q * Q; k0++) {
    if (mask[k0] !== WALL || seen[k0]) continue; q.length = 0; q.push(k0); seen[k0] = 1; let a = Q, b = 0, c = Q, d = 0;
    for (let h = 0; h < q.length; h++) {
      const k = q[h], i = k % Q, j = (k - i) / Q; a = Math.min(a, i); b = Math.max(b, i); c = Math.min(c, j); d = Math.max(d, j);
      for (let v = Math.max(0, j - 2); v <= Math.min(Q - 1, j + 2); v++) for (let w = Math.max(0, i - 2); w <= Math.min(Q - 1, i + 2); w++) { const n = v * Q + w; if (mask[n] === WALL && !seen[n]) { seen[n] = 1; q.push(n); } }
    }
    if (Math.max(b - a, d - c) * M < 40 && a > 0 && c > 0 && b < Q - 1 && d < Q - 1) for (const k of q) mask[k] = 0;
  }
}
function yards(mask) {
  const far = new Uint8Array(Q * Q), seen = new Uint8Array(Q * Q), q = new Int32Array(Q * Q);
  for (const [one, row] of [[1, Q], [Q, 1]]) for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) {
    if (mask[j * row + i * one]) continue; const a = i; while (i < Q && !mask[j * row + i * one]) i++;
    if (i - a + (a === 0 || i === Q ? LONG / 2 : 0) >= LONG) for (let k = a; k < i; k++) far[j * row + k * one] = 1;
  }
  for (let s = 0; s < Q * Q; s++) {
    if (mask[s] || far[s] || seen[s]) continue; let n = 0, t = 1; q[0] = s; seen[s] = 1;
    while (n < t) { const k = q[n++], i = k % Q; for (const d of [i ? k - 1 : -1, i < Q - 1 ? k + 1 : -1, k - Q, k + Q]) if (d >= 0 && d < Q * Q && !mask[d] && !far[d] && !seen[d]) { seen[d] = 1; q[t++] = d; } }
    if (t <= YARD) for (n = 0; n < t; n++) mask[q[n]] = HOUSE;
  }
}
const cellBox = (x0, y0, x1, y1) => [Math.max(0, Math.round(x0 / M)), Math.max(0, Math.round(y0 / M)), Math.min(Q, Math.round(x1 / M)), Math.min(Q, Math.round(y1 / M))];
// a turned rectangle (its middle, size and turn) into the cells
function stamp(mask, x, y, w, d, rot, kind) {
  const c = Math.cos(rot), s = Math.sin(rot), ex = Math.abs(w / 2 * c) + Math.abs(d / 2 * s), ey = Math.abs(w / 2 * s) + Math.abs(d / 2 * c), [i0, j0, i1, j1] = cellBox(x - ex - M, y - ey - M, x + ex + M, y + ey + M);
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const dx = (i + 0.5) * M - x, dy = (j + 0.5) * M - y; if (Math.abs(dx * c + dy * s) <= w / 2 + 0.3 && Math.abs(-dx * s + dy * c) <= d / 2 + 0.3) mask[j * Q + i] = kind; }
}
const _m = new THREE.Matrix4();
// a mesh seen from above: every triangle to `each`(ax, ay, bx, by, cx, cy), the square's metres (y north); some thousand a step
function* above(mesh, inv, each) {
  const g = mesh.geometry, pos = g.attributes.position, ia = g.index ? g.index.array : null; if (!pos) return;
  _m.multiplyMatrices(inv, mesh.matrixWorld); const e = _m.elements.slice(), n = pos.count, P = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const a = pos.getX(i), b = pos.getY(i), c = pos.getZ(i); P[i * 2] = e[0] * a + e[4] * b + e[8] * c + e[12]; P[i * 2 + 1] = -(e[2] * a + e[6] * b + e[10] * c + e[14]); if (i % 8000 === 7999) yield; }
  const t = ia ? ia.length : n;
  for (let q = 0; q + 2 < t; q += 3) { const a = (ia ? ia[q] : q) * 2, b = (ia ? ia[q + 1] : q + 1) * 2, c = (ia ? ia[q + 2] : q + 2) * 2; each(P[a], P[a + 1], P[b], P[b + 1], P[c], P[c + 1]); if (q % 12000 === 11997) yield; }
}
// (points over the triangle no further apart than a cell)
function dots(ax, ay, bx, by, cx, cy, put) {
  const n = Math.max(1, Math.ceil(Math.max(Math.hypot(bx - ax, by - ay), Math.hypot(cx - ax, cy - ay), Math.hypot(cx - bx, cy - by)) / (M * 0.9)));
  if (n === 1) { put((ax + bx + cx) / 3, (ay + by + cy) / 3); return; }
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n; put(ax + (bx - ax) * u + (cx - ax) * v, ay + (by - ay) * u + (cy - ay) * v); }
}

// ---------------------------------------------------------------- the painted ground: a small picture, a point of the grid a pixel
// nrm: the ground's own normals, which know the next square too (no seam in the hills); look(k, o): what is at a point: o { farm, forest, town, sand, snow } 0 to 1
export function ground(...a) { const g = groundSteps(...a); for (;;) { const q = g.next(); if (q.done) return q.value; } }
// (soft: how much of it shows at a point, 0 to 1: a built tile's rim lets the land under it through)
function* groundSteps(H, n, st, look, nrm, soft) {
  const cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d', CPU), im = x.createImageData(n, n), d = im.data, c = [0, 0, 0], o = {};
  const at = (i, j) => H[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  // (a near square knows its ground twice as fine as a far one: its slopes are taken over the same width, or the hills changed their colour at the edge)
  if (nrm) {
    const N = new Float32Array(nrm.length), R = Math.max(1, Math.round(31.25 / st)), wide = (v) => Math.min(R, v, n - 1 - v);          // (at the edge only along it: the next square does the same)
    for (let j = 0; j < n; j++) { if (j % 16 === 15) yield; for (let i = 0; i < n; i++) {
      let a = 0, b = 0, e = 0; const V = wide(j), W = wide(i); for (let v = -V; v <= V; v++) for (let w = -W; w <= W; w++) { const q = ((j + v) * n + i + w) * 3, f = (R + 1 - Math.abs(v)) * (R + 1 - Math.abs(w)); a += nrm[q] * f; b += nrm[q + 1] * f; e += nrm[q + 2] * f; } const q = (j * n + i) * 3; N[q] = a; N[q + 1] = b; N[q + 2] = e;
    } }
    nrm = N;
  }
  for (let j = 0; j < n; j++) { if (j % 16 === 15) yield; for (let i = 0; i < n; i++) {
    const k = j * n + i, p = ((n - 1 - j) * n + i) * 4;
    // the slope: how steep, and how much it turns from the light (north-west)
    const wx = Math.min(n - 1, i + 1) - Math.max(0, i - 1), wy = Math.min(n - 1, j + 1) - Math.max(0, j - 1), sx = nrm ? -nrm[k * 3] / nrm[k * 3 + 1] : (at(i + 1, j) - at(i - 1, j)) / (wx * st), sy = nrm ? nrm[k * 3 + 2] / nrm[k * 3 + 1] : (at(i, j + 1) - at(i, j - 1)) / (wy * st), steep = Math.hypot(sx, sy), away = (sy - sx) * 0.707;
    c[0] = RGB.plain[0]; c[1] = RGB.plain[1]; c[2] = RGB.plain[2]; o.own = false; look(k, o, c);          // (look may give the plain its region's colour: o.own)
    mix(c, RGB.field, o.farm * (o.own ? 0.4 : 0.8)); mix(c, RGB.sand, o.sand); mix(c, RGB.wood, ramp(0.2, 0.55, o.forest) * 0.95);
    const wet = H[k] < WATER_Y + 1.2 ? 1 : 0;             // (a river's bank is steep and no hill)
    const hill = wet ? 0 : ramp(0.1, 0.28, steep); mix(c, RGB.rock, hill * 0.85); mix(c, RGB.dark, (wet ? 0 : 1) * ramp(0.05, 0.3, away) * 0.9);
    if (o.snow > 0) { mix(c, RGB.snow, o.snow); mix(c, RGB.snowDark, o.snow * ramp(0.05, 0.4, away)); }
    mix(c, RGB.street, ramp(0.55, 0.95, o.town) * 0.8);
    d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = soft ? 255 * soft(i, j) : 255;
  } }
  x.putImageData(im, 0, 0); return cv;
}
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- the land under all: 4 km round him in one picture
const WIDE = 4, CELLS = 128;               // km; cells to a side: 31 m, the points of the land's own far squares
export class Region {
  constructor(world) { this.w = world; this.now = null; this.far = null; this.asked = null; this.gen = null; this.stats = { asked: 0, ms: 0 }; }
  // how many km it reaches past him, at the least
  past(r, me) { return r ? Math.min(me.x - r.x0, me.y - r.y0, r.x0 + r.size - me.x, r.y0 + r.size - me.y) : -1; }
  // is there one for him, or on its way?  lead: km ahead of him, the way he rides
  look(me, lead) {
    const L = this.w.land; if (!L || !L.worker || !L.terrain) return;
    const x0 = Math.round(me.x + lead.x - WIDE / 2), y0 = Math.round(me.y + lead.y - WIDE / 2), have = this.past(this.now, me);
    if (this.asked || have > 1.2 || (this.now && this.now.x0 === x0 && this.now.y0 === y0) || (have > 0.9 && L.worker.busy())) return;
    this.asked = { x0, y0 }; this.stats.asked++;
    L.worker.run({ type: 'chunk', x0, y0, size: WIDE, segs: CELLS, skirt: 0 }).then((r) => { const c = r && r.chunk; if (c) this.gen = this.make({ x0, y0, size: WIDE, segs: CELLS, h: c.h, aux: c.aux, col: c.col, nrm: c.nrm, fine: true }); else this.asked = null; }).catch(() => { this.asked = null; });
    if (have < 0.6 && this.past(this.far, me) < 0.6 && !this.gen) { const D = this.low(x0, y0); if (D) this.gen = this.make(D); }
  }
  // the same land from the low mesh of the whole land (a point every 500 m, there from the start)
  low(x0, y0) {
    const f = this.w.land.terrain.far, U = f && f.userData, A = f && f.geometry.attributes; if (!A || !U.segs || !A.aux || !A.position.array.length || !A.aux.array.length) return null;
    const n = 33, N = U.segs + 1, D = { x0, y0, size: WIDE, segs: n - 1, h: new Float32Array(n * n), aux: new Uint8Array(n * n * 4), col: new Float32Array(n * n * 3), nrm: new Float32Array(n * n * 3), fine: false }, P = A.position.array, X = A.aux.array, C = A.color.array, R = A.normal.array;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = Math.min(N - 1.001, Math.max(0, (x0 + i * WIDE / (n - 1) - U.x0) / U.cell)), v = Math.min(N - 1.001, Math.max(0, (y0 + j * WIDE / (n - 1) - U.y0) / U.cell)), a = Math.floor(u), b = Math.floor(v), fu = u - a, fv = v - b, k = j * n + i;
      const q = [[b * N + a, (1 - fu) * (1 - fv)], [b * N + a + 1, fu * (1 - fv)], [(b + 1) * N + a, (1 - fu) * fv], [(b + 1) * N + a + 1, fu * fv]];
      for (const [g, w] of q) { D.h[k] += P[g * 3 + 1] * w; for (let t = 0; t < 4; t++) D.aux[k * 4 + t] += X[g * 4 + t] * w; for (let t = 0; t < 3; t++) { D.col[k * 3 + t] += C[g * 3 + t] * w; D.nrm[k * 3 + t] += R[g * 3 + t] * w; } }
    }
    return D;
  }
  *make(D) {
    const t0 = performance.now(), n = D.segs + 1, st = D.size * 1000 / D.segs, A = D.aux, C = D.col, S = this.w.land.spec.settlements.filter((s) => s.walled && !this.w.tileAt(s.x, s.y));
    // (a walled town has its streets drawn: no pale ground round it)
    const walled = (k) => { const x = D.x0 + (k % n) * st / 1000, y = D.y0 + Math.floor(k / n) * st / 1000; return S.some((s) => Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) < s.wallS + 0.4); };
    const K = this.w.land.fn && this.w.land.fn.looks;
    D.img = yield* groundSteps(D.h, n, st, (k, o, c) => {
      let r = C[k * 3]; const b = C[k * 3 + 2]; if (K) { const x = D.x0 + (k % n) * st / 1000, y = D.y0 + Math.floor(k / n) * st / 1000; K.map(x, y, c); o.own = true; if (r > 0.26) { K.at(x, y); r -= Math.max(0, K.v[0] - 0.14) * 0.9; } }          // (the plain has the hue of the region's ground; a pale earth is no river's sand)
      o.farm = A[k * 4] / 255; o.forest = A[k * 4 + 1] / 255; o.town = A[k * 4 + 3] / 255; if (o.town > 0.5 && walled(k)) o.town = 0;
      o.snow = ramp(0.4, 0.7, b); o.sand = (1 - o.snow) * ramp(0.26, 0.42, r) * (1 - o.town);
    }, D.nrm);
    D.col = D.nrm = null; this.stats.ms = performance.now() - t0; return D;
  }
  // a slice of the painting.  True: a new picture is there
  step() {
    if (!this.gen) return false; const r = this.gen.next(); if (!r.done) return false;
    this.gen = null; const D = r.value; if (D.fine) { this.now = D; this.asked = null; } else if (!this.now || this.past(this.now, { x: D.x0 + 2, y: D.y0 + 2 }) < 0) this.far = D; else return false; return true;
  }
  // which of the two shows round him
  at(me) { const a = this.past(this.now, me), b = this.past(this.far, me); return a > 0.3 || a >= b ? (a > 0 ? this.now : null) : b > 0 ? this.far : null; }
  // the points of one square of 1 km (heights and woods), or null
  square(x, y) {
    const R = this.now; if (!R || x < R.x0 || y < R.y0 || x >= R.x0 + R.size || y >= R.y0 + R.size) return null;
    const m = R.segs / R.size, n = m + 1, N = R.segs + 1, h = new Float32Array(n * n), aux = new Uint8Array(n * n * 4), a = (x - R.x0) * m, b = (y - R.y0) * m;
    for (let j = 0; j < n; j++) { const q = (b + j) * N + a; h.set(R.h.subarray(q, q + n), j * n); aux.set(R.aux.subarray(q * 4, (q + n) * 4), j * n * 4); } return { segs: m, h, aux };
  }
}

// ---------------------------------------------------------------- the squares round him
const KEEP = 12;
const SHEET = 512, MARGIN = 1.35;          // the sheets: 512 px across, a third more than the reach to each side
// The sheets are painted by the processor, and each step at once (getImageData waits for it): a canvas keeps its orders until it is used, and then
// a whole sheet came in one picture (at a gallop 70 to 180 ms every ten seconds), whatever the clock had said.
const CPU = { willReadFrequently: true };
const UP = 2;                              // the tops of the houses, px of the screen
let shared = null;
export const pieces = () => shared;          // (the one the round map uses)
export class Pieces {
  constructor(world) { shared = this; this.w = world; this.region = new Region(world); const K = world.land && world.land.fn && world.land.fn.looks; if (K && !K.table) K.makeTable();          // (the regions' colours: made while the game loads, or the first picture of the round map waited for them)
    this.lead = { x: 0, y: 0 }; this.map = new Map(); this.stats = { made: 0, ms: 0, last: 0 }; this.ids = new WeakMap(); this.id = 0; this.lookT = -1e9; this.todo = null; this.roads = null; this.rev = 0; this.sheet = null; this.back = null; this.paint = null; }
  idOf(o) { let n = this.ids.get(o); if (!n) this.ids.set(o, (n = ++this.id)); return n; }
  // what stands in this square now, as one word: it is made again when that changes
  keyOf(x, y) {
    const e = this.w.tileAt(x + 0.5, y + 0.5), L = this.w.land; if (e) return [e, ...this.beside(e)].map((q) => `t${this.idOf(q)}.${!L || q.cleared ? 1 : 0}.${q.dressed ? 1 : 0}`).join() + this.rims(x, y);
    const D = this.points(x, y); if (!D) return null;
    let k = 'l' + (D === true ? 'far' : this.idOf(D)); for (const s of this.towns(x, y)) k += `.${s.id}${L.towns.time(s)}`; return k;
  }
  // the ground of a square of the land: as it is drawn where he is (15 m a point), else from the region (its points are those of the land's far squares)
  points(x, y) {
    const L = this.w.land, c = L && L.terrain && L.terrain.chunks.get(x + ',' + y), D = c && c.data, R = this.region.now; if (D && D.segs > 32) return D;
    if (R && x >= R.x0 && y >= R.y0 && x < R.x0 + R.size && y < R.y0 + R.size) return true; return D && D.segs >= 32 ? D : null;
  }
  // which sides of a built tile meet open land: there its picture is soft
  rims(x, y) { return this.w.land ? [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => (this.w.tileAt(x + a + 0.5, y + b + 0.5) ? 1 : 0)).join('') : '1111'; }
  // the tiles whose palace reaches over this one's edge (the palace of Hastinapura stands on two tiles, its walls belong to one)
  beside(e) { return [...this.w.tiles.values()].filter((q) => q !== e && Math.abs(q.tile.x - e.tile.x) < 2 && Math.abs(q.tile.y - e.tile.y) < 2 && this.palaces(q, e).length); }
  palaces(q, e) { return ((q.place && q.place.buildings) || []).filter((b) => b.kind === 'palace' && b.pos).map((b) => [b.pos[0] + (q.tile.x - e.tile.x) * 1000, b.pos[1] + (q.tile.y - e.tile.y) * 1000]).filter(([x, y]) => x > -82 && x < 1082 && y > -68 && y < 1068); }
  // the places of the land with a part in this square (the built tiles have their own)
  towns(x, y) { const L = this.w.land; return L.spec.settlements.filter((s) => { const R = (s.walled ? s.wallS : s.size * 0.6) + 0.05; return s.x + R > x && s.x - R < x + 1 && s.y + R > y && s.y - R < y + 1 && !this.w.tileAt(s.x, s.y); }); }
  // work for `ms` on the squares within `reach` m of him, the nearest first.  Is there more to do?
  pump(ms, me, reach) {
    const t0 = performance.now(), ahead = { x: me.x + this.lead.x * 0.8, y: me.y + this.lead.y * 0.8 };
    if (this.under(t0, ms)) return true;
    if (t0 - this.lookT > 400) {
      this.lookT = t0; this.todo = []; this.region.look(me, this.lead);
      // (round him and round where he will be in some seconds: the squares ahead first)
      const r = reach / 1000 + 0.12, fast = Math.hypot(this.lead.x, this.lead.y) > 0.15, rest = (k) => (k + '.').slice((k + '.').indexOf('.'));
      for (let y = Math.floor(Math.min(me.y, ahead.y) - r); y <= Math.floor(Math.max(me.y, ahead.y) + r); y++) for (let x = Math.floor(Math.min(me.x, ahead.x) - r); x <= Math.floor(Math.max(me.x, ahead.x) + r); x++) {
        const id = x + ',' + y, p = this.map.get(id), key = this.keyOf(x, y); if (p) p.used = t0;
        if (p && key && p.key !== key && fast && p.key[0] === 'l' && key[0] === 'l' && rest(p.key) === rest(key)) continue;          // (the same square a little finer: not at a gallop)
        if (key && (!p || p.key !== key)) this.todo.push({ x, y, id, key, d: Math.hypot(x + 0.5 - ahead.x, y + 0.5 - ahead.y) - (p ? 0 : 5) });          // (one that shows nothing yet before one to be made better)
      }
      this.todo.sort((a, b) => a.d - b.d);
      if (this.map.size > KEEP) for (const [id, p] of [...this.map].sort((a, b) => a[1].used - b[1].used).slice(0, this.map.size - KEEP)) if (t0 - p.used > 3000) this.map.delete(id);
      if (this.job && !this.todo.some((q) => q.id === this.job.id && q.key === this.job.key)) this.job = null;
      this.roadsNear(me);
    }
    while (this.job || this.todo.length) {
      if (!this.job) { const q = this.todo.shift(); if (this.map.has(q.id) && this.map.get(q.id).key === q.key) continue; this.job = { ...q, ms: 0, gen: this.make(q) }; }
      const J = this.job, a = performance.now(); let r; try { r = J.gen.next(); } catch (err) { console.warn('round map', J.id, err); r = { done: true, value: null }; }
      J.ms += performance.now() - a;
      if (r.done) { this.job = null; this.map.set(J.id, { x: J.x, y: J.y, key: J.key, used: t0, ...(r.value || {}) }); const S = this.paint || this.sheet, w = S ? S.R * MARGIN / 1000 + 0.5 : 9; if (!S || (Math.abs(J.x + 0.5 - S.x) < w && Math.abs(J.y + 0.5 - S.y) < w)) this.rev++; this.stats.made++; this.stats.ms += J.ms; this.stats.last = J.ms; }
      if (performance.now() - t0 >= ms) break;
    }
    return !!(this.job || this.todo.length);
  }
  // on in the page's idle time as well
  idle(me, reach) {
    this.at = [me, reach]; if (this.idleOn || typeof requestIdleCallback !== 'function') return; this.idleOn = true;
    const go = (dl) => { if (this.pump(Math.max(1, Math.min(10, dl.timeRemaining() - 1)), ...this.at)) requestIdleCallback(go, { timeout: 1000 }); else this.idleOn = false; };
    requestIdleCallback(go, { timeout: 1000 });
  }
  *make(q) { const e = this.w.tileAt(q.x + 0.5, q.y + 0.5); return e ? yield* this.tile(e, q) : yield* this.land(q); }

  // ---- a square of the land: its water and woods, and the plan of its towns
  *land({ x, y }) {
    const L = this.w.land, P = this.points(x, y), D = P === true ? this.region.square(x, y) : P, n = D.segs + 1, st = 1000 / D.segs, A = D.aux;
    const S = this.towns(x, y), out = {}; yield;
    this.water(out, D.h, n, st); yield;
    // tree signs in the woods, about 45 m apart
    const T = [], F = (i, j) => (D.h[j * n + i] > WATER_Y + 0.3 ? A[(j * n + i) * 4 + 1] : 0);          // (none in the river)
    for (let b = 0; b < 22; b++) for (let a = 0; a < 22; a++) { const X = (a + 0.2 + hash(x * 22 + a, y * 22 + b) * 0.6) * 45.4, Y = (b + 0.2 + hash(y * 22 + b, x * 22 - a) * 0.6) * 45.4; if (F(Math.round(X / st), Math.round(Y / st)) > 95) T.push([X, Y, 0.8 + hash(a, b) * 0.5]); }
    this.trees(out, T); yield; return S.length ? yield* this.plan(x, y, S, out) : out;
  }
  // the towns of a square: their houses gathered into blocks, the wall, the streets between (the pause map asks for it too: mapland.js)
  *plan(x, y, S, out) {
    const L = this.w.land;
    const mask = new Uint8Array(Q * Q), street = new Path2D(); let any = false;
    for (const s of S) {
      const lay = L.towns.lay(s), ox = (s.x - x) * 1000, oy = (s.y - y) * 1000; yield;
      if (s.walled) { const w = s.wallS * 1000; street.rect(ox - w, -oy - w, 2 * w, 2 * w); any = true; }
      let i = 0; for (const it of lay.items) {
        const k = it.k; if (SMALL.test(k) || k === 'gatehouse') continue; const X = ox + it.x, Y = oy + it.y, R = Math.max(it.w, it.d); if (X < -R || Y < -R || X > 1000 + R || Y > 1000 + R) continue;
        const wall = k === 'wall' || k === 'tower'; const hut = !s.walled && !wall && R < 14; stamp(mask, X, Y, hut ? HUT : wall ? it.w : Math.max(5, it.w), hut ? HUT : Math.max(wall ? 7 : 5, it.d), hut ? 0 : it.rot || 0, wall ? WALL : it.gold || LANDMARK.test(k) ? GOLD : HOUSE); if (++i % 250 === 0) yield;
      }
    }
    if (any) out.street = street;
    close(mask, [0, 0, Q, Q], 1); yield; yards(mask); yield; this.blocks(out, mask); return out;
  }
  // ---- a built tile: its own ground and its houses (what of them still stands), or till they are in, the blocks of its plan
  *tile(e, { x, y }) {
    const t = e.tile, place = e.place || {}, n = 101, st = 10, H = new Float32Array(n * n).fill(NaN);
    e.group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(e.group.matrixWorld).invert();
    if (e.ground) {
      const pos = e.ground.geometry.attributes.position; _m.multiplyMatrices(inv, e.ground.matrixWorld); const E = _m.elements.slice();
      for (let i = 0; i < pos.count; i++) { const a = pos.getX(i), b = pos.getY(i), c = pos.getZ(i), X = Math.round((E[0] * a + E[4] * b + E[8] * c + E[12]) / st), Y = Math.round(-(E[2] * a + E[6] * b + E[10] * c + E[14]) / st); if (X >= 0 && Y >= 0 && X < n && Y < n) H[Y * n + X] = E[1] * a + E[5] * b + E[9] * c + E[13]; }
    }
    for (let k = 0, h = WATER_Y + 2; k < n * n; k++) if (Number.isNaN(H[k])) H[k] = h; else h = H[k];
    yield;
    // woods where the trees stand close; fields
    const G = 20, cnt = new Uint8Array(G * G), sx = new Float32Array(G * G), sy = new Float32Array(G * G), farm = new Uint8Array(n * n);
    for (const tr of place.trees || []) { const i = Math.floor(tr.pos[0] / 50), j = Math.floor(tr.pos[1] / 50); if (i < 0 || j < 0 || i >= G || j >= G) continue; const c = j * G + i; cnt[c]++; sx[c] += tr.pos[0]; sy[c] += tr.pos[1]; }
    for (const f of place.fields || []) { const c = Math.cos(f.rot || 0), s = Math.sin(f.rot || 0), r = Math.hypot(...f.size) / 2; for (let j = Math.max(0, Math.ceil((f.pos[1] - r) / st)); j < n && j * st < f.pos[1] + r; j++) for (let i = Math.max(0, Math.ceil((f.pos[0] - r) / st)); i < n && i * st < f.pos[0] + r; i++) { const dx = i * st - f.pos[0], dy = j * st - f.pos[1]; if (Math.abs(dx * c + dy * s) < f.size[0] / 2 && Math.abs(-dx * s + dy * c) < f.size[1] / 2) farm[j * n + i] = 1; } }
    const wood = (i, j) => { const u = i * st / 50 - 0.5, v = j * st / 50 - 0.5, a = Math.floor(u), b = Math.floor(v), g = (p, q) => Math.min(1, cnt[Math.min(G - 1, Math.max(0, q)) * G + Math.min(G - 1, Math.max(0, p))] / 6), fu = u - a, fv = v - b; return (g(a, b) * (1 - fu) + g(a + 1, b) * fu) * (1 - fv) + (g(a, b + 1) * (1 - fu) + g(a + 1, b + 1) * fu) * fv; };
    const B = (place.buildings || []).filter((b) => b.box), near = (i, j) => { const X = i * st, Y = j * st; for (const { box: b } of B) if (X > b[0] - 14 && X < b[2] + 14 && Y > b[1] - 14 && Y < b[3] + 14) return 1; return 0; };
    const [e1, w1, n1, s1] = [...this.rims(x, y)].map(Number), soft = (i, j) => { const a = Math.min(e1 ? 9 : n - 1 - i, w1 ? 9 : i, n1 ? 9 : n - 1 - j, s1 ? 9 : j) / 8; return a >= 1 ? 1 : a * a * (3 - 2 * a); };
    const K = this.w && this.w.land && this.w.land.fn && this.w.land.fn.looks;
    const out = { img: yield* groundSteps(H, n, st, (k, o, c) => { const i = k % n, j = (k / n) | 0; if (K) { K.map(x + i * st / 1000, y + j * st / 1000, c); o.own = true; } o.snow = 0; o.sand = 0; o.town = 0; o.forest = near(i, j) ? 0 : wood(i, j); o.farm = farm[k]; }, null, soft) };
    yield;
    this.water(out, H, n, st); yield;
    const T = []; for (let c = 0; c < G * G; c++) if (cnt[c] > 2) { const X = sx[c] / cnt[c], Y = sy[c] / cnt[c]; if (!near(X / st, Y / st)) T.push([X, Y, Math.min(1.3, 0.7 + cnt[c] * 0.05)]); } this.trees(out, T);
    if (B.length) { const p = out.street = new Path2D(); for (const { box: b } of B) p.rect(b[0] - 14, -b[3] - 14, b[2] - b[0] + 28, b[3] - b[1] + 28); }
    yield;
    // the houses, the roads and the pools of the town's own mesh
    const mask = new Uint8Array(Q * Q), fill = { area: new Path2D(), n: 0 }, wet = { area: new Path2D(), n: 0 };
    const tri = (g) => (ax, ay, bx, by, cx, cy) => { if (Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) < 0.2) return; const f = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 0; g.area.moveTo(ax, -ay); if (f) { g.area.lineTo(bx, -by); g.area.lineTo(cx, -cy); } else { g.area.lineTo(cx, -cy); g.area.lineTo(bx, -by); } g.area.closePath(); g.n++; };
    let kind = HOUSE; const put = (X, Y) => { const i = Math.floor(X / M), j = Math.floor(Y / M); if (i >= 0 && j >= 0 && i < Q && j < Q && !(kind === BASE && mask[j * Q + i])) mask[j * Q + i] = kind; };
    const ready = !this.w.land || e.cleared, meshes = [], stat = ready && e.group.getObjectByName('static'), more = ready ? this.beside(e) : [];
    for (const q of more) q.group.updateMatrixWorld(true);
    for (const st of [stat, ...more.map((q) => q.group.getObjectByName('static'))]) if (st) st.traverse((o) => { if (o.isMesh && !o.userData.chunk && o.geometry) meshes.push([o.material.name || 'mud', o]); });
    if (e.dressed && e.dressed.root) e.dressed.root.traverse((o) => { if (o.isMesh && o.geometry) meshes.push([o.name || o.material.name, o]); });
    for (const [name, o] of meshes) {
      if (WALLS.has(name) || ROOFS.has(name)) kind = name === 'brick' || name === 'stone' ? BASE : HOUSE; if (WALLS.has(name) || ROOFS.has(name)) yield* above(o, inv, (...a) => dots(...a, put)); else if (WET.has(name)) yield* above(o, inv, tri(wet)); else if (ROADS.has(name)) yield* above(o, inv, tri(fill));
    }
    if (wet.n) out.pool = wet.area; if (fill.n) out.road = fill.area; yield;
    // what stands in no block, no hut and not in the palace of a walled town is its wall
    const inBox = new Uint8Array(Q * Q), mark = (b, v) => { for (let j = b[1]; j < b[3]; j++) inBox.fill(v, j * Q + b[0], j * Q + b[2]); };
    for (const { box: b } of B) mark(cellBox(b[0] - 3, b[1] - 3, b[2] + 3, b[3] + 3), 1);
    for (const h of place.buildings || []) if (h.pos) { if (h.kind !== 'gate' && h.kind !== 'palace') mark(cellBox(h.pos[0] - 9, h.pos[1] - 9, h.pos[0] + 9, h.pos[1] + 9), 1); }
    for (const q of [e, ...more]) for (const [X, Y] of this.palaces(q, e)) mark(cellBox(X - 82, Y - 68, X + 82, Y + 68), GOLD);
    // (the palace stands on one great floor of brick and stone: its halls are the landmark, not the floor)
    for (let k = 0; k < Q * Q; k++) if (mask[k]) mask[k] = B.length && !inBox[k] ? WALL : mask[k] !== BASE ? mask[k] : inBox[k] === GOLD ? 0 : HOUSE; yield; crumbs(mask);
    for (const { box: b } of B) { const c = cellBox(...b); if (!ready || !stat) for (let j = c[1]; j < c[3]; j++) mask.fill(HOUSE, j * Q + c[0], j * Q + c[2]); else close(mask, c, 5); }
    for (const h of place.buildings || []) if (h.pos && /hut/.test(h.kind)) { const c = cellBox(h.pos[0] - 9, h.pos[1] - 9, h.pos[0] + 9, h.pos[1] + 9); for (let j = c[1]; j < c[3]; j++) mask.fill(0, j * Q + c[0], j * Q + c[2]); stamp(mask, h.pos[0], h.pos[1], HUT, HUT, 0, HOUSE); }
    yield; close(mask, [0, 0, Q, Q], 1); yield;
    for (let k = 0; k < Q * Q; k++) if (mask[k] === HOUSE && inBox[k] === GOLD) mask[k] = GOLD;
    this.blocks(out, mask); return out;
  }
  water(out, H, n, st) { const w = below(H, n, st, WATER_Y); if (w) { out.water = w.area; out.bank = w.edge; const v = below(H, n, st, WATER_Y - 0.9); if (v) out.wave = v.edge; } }
  trees(out, T) { if (!T.length) return; const p = out.tree = new Path2D(); for (const [X, Y, s] of T) { p.moveTo(X + 7.5 * s, -Y); p.arc(X, -Y, 7.5 * s, 0, Math.PI * 2); } }
  blocks(out, mask) { for (const [kind, k] of [['wall', WALL], ['block', HOUSE], ['gold', GOLD]]) { const r = rects(mask, k); if (r) { out[kind] = r.path; out[kind + 'N'] = r.n; } } }

  // ---- the roads of the land within 1 km, where no built tile has its own: again when he has gone 250 m, or a tile came or went
  roadsNear(me) {
    const L = this.w.land; if (!L || !L.spec) return; const key = [...this.w.tiles.keys()].sort().join(), R = this.roads;
    if (R && R.key === key && Math.hypot(me.x - R.x, me.y - R.y) < 0.25) return;
    if (!R || R.key !== key) this.rev++; const N = this.roads = { key, x: me.x, y: me.y, king: null, road: null, path: null }, box = (p, q) => Math.max(p[0], q[0]) > me.x - 1 && Math.min(p[0], q[0]) < me.x + 1 && Math.max(p[1], q[1]) > me.y - 1 && Math.min(p[1], q[1]) < me.y + 1;
    for (const r of L.spec.roads) { let pen = false; const c = r.cls === 'kings_road' ? 'king' : r.cls === 'pilgrim_path' ? 'path' : 'road';
      for (let i = 1; i < r.pts.length; i++) {
        const p = r.pts[i - 1], q = r.pts[i]; if (!box(p, q)) { pen = false; continue; } const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.03));
        for (let k = pen ? 1 : 0; k <= n; k++) { const X = p[0] + (q[0] - p[0]) * k / n, Y = p[1] + (q[1] - p[1]) * k / n; if (this.w.tileAt(X, Y)) { pen = false; continue; } const P = N[c] || (N[c] = new Path2D()), a = (X - me.x) * 1000, b = -(Y - me.y) * 1000; if (pen) P.lineTo(a, b); else P.moveTo(a, b); pen = true; }
      } }
  }

  // ---- the outlines of the squares painted: v { mx, my (the middle, m), k (px a m), c (the middle, px), u (px of a screen px), reach (m) }, north up on two sheets (ctx, top)
  *layers(ctx, top, { mx, my, k, c, u, reach, me }) {
    const P = []; for (const p of this.map.values()) { const x = p.x * 1000 - mx, y = p.y * 1000 - my; if (x > reach || y > reach || x + 1000 < -reach || y + 1000 < -reach) continue; P.push([p, c + x * k, c - y * k]); }
    const at = (x, X, Y) => x.setTransform(k, 0, 0, k, X, Y), W = ctx.canvas.width;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = COL.plain; ctx.fillRect(0, 0, W, W); top.setTransform(1, 0, 0, 1, 0, 0); top.clearRect(0, 0, W, W);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const G = this.region.at(me); if (G) { this.lay(ctx, G, c - mx * k, c + my * k, k); yield; }
    for (const [p, X, Y] of P) if (p.img) { const n = p.img.width, st = 1000 / (n - 1); at(ctx, X, Y); ctx.drawImage(p.img, -st / 2, -1000 - st / 2, 1000 + st, 1000 + st); yield; }
    // (only the low mesh is there: the rivers from the land's own lines, till their banks are known)
    if (G && !G.fine) { at(ctx, c - mx * k, c + my * k); ctx.strokeStyle = COL.water; for (const q of this.w.land.spec.rivers || []) for (let i = 1; i < q.pts.length; i++) { const a = q.pts[i - 1], b = q.pts[i], X = mx / 1000, Y = my / 1000; if (Math.min(a[0], b[0]) > X + 1 || Math.max(a[0], b[0]) < X - 1 || Math.min(a[1], b[1]) > Y + 1 || Math.max(a[1], b[1]) < Y - 1) continue; ctx.lineWidth = (a[2] + b[2]) / 2; ctx.beginPath(); ctx.moveTo(a[0] * 1000, -a[1] * 1000); ctx.lineTo(b[0] * 1000, -b[1] * 1000); ctx.stroke(); } yield; }
    const fill = function* (part, col, x = ctx) { for (const [p, X, Y] of P) if (p[part]) { at(x, X, Y); x.fillStyle = col; x.fill(p[part]); yield; } };
    const line = function* (part, col, w) { for (const [p, X, Y] of P) if (p[part]) { at(ctx, X, Y); ctx.strokeStyle = col; ctx.lineWidth = w / k; ctx.stroke(p[part]); yield; } };
    yield* fill('water', COL.water); yield* fill('pool', COL.water); yield* line('wave', COL.wave, 0.8 * u); yield* line('bank', COL.bank, 1.5 * u); yield* fill('tree', COL.tree);
    const R = this.roads;
    if (R) {
      at(ctx, c + (R.x * 1000 - mx) * k, c - (R.y * 1000 - my) * k); const s = (p, col, w) => { if (p) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(p); } }, px = u / k, w = Math.max(6, 2.6 * px);
      if (R.path) { ctx.setLineDash([3 * px, 3.5 * px]); s(R.path, COL.road, 1.6 * px); ctx.setLineDash([]); }
      s(R.road, COL.road, Math.max(3.5, 1.8 * px)); s(R.king, COL.kingEdge, w + 2 * px); s(R.king, COL.king, w); yield;
    }
    yield* line('road', COL.road, 2 * u); yield* fill('road', COL.king); yield* fill('street', COL.street); yield* fill('wall', COL.wall); yield* fill('block', COL.side); yield* fill('gold', COL.goldSide);
    yield* fill('block', COL.top, top); yield* fill('gold', COL.gold, top); return P.some(([p]) => p.block || p.gold);
  }
  // the region's picture: X, Y: where 0, 0 km lies, k: px a m, over the transform b (or none)
  lay(ctx, G, X, Y, k, b = null) {
    const n = G.segs + 1, st = G.size * 1000 / G.segs; if (b) ctx.setTransform(...b); else ctx.setTransform(k, 0, 0, k, X, Y);
    ctx.drawImage(G.img, G.x0 * 1000 - st / 2, -(G.y0 + G.size) * 1000 - st / 2, n * st, n * st);
  }
  // the region's picture, made for so many ms from t0.  Is there more to do?
  under(t0, ms) { while (this.region.gen) { if (this.region.step()) { this.rev++; this.lookT = -1e9; } if (performance.now() - t0 >= ms) return !!this.region.gen; } return false; }
  // the two sheets round him, painted for so many ms: v { x, y (km), R (the reach shown), want (the reach to come), rim, u }.  Is there more to do?
  sheets(ms, v) {
    const t0 = performance.now(), R = v.want > v.R ? Math.min(v.want, v.R * 1.5) : v.R, S = this.sheet, off = (q) => Math.hypot(v.x - q.x, v.y - q.y) * 1000;
    if (!this.region.at(v)) { this.region.look(v, this.lead); if (this.under(t0, ms)) return true; }          // (nothing under him yet: that first)
    if (this.paint && (off(this.paint) > this.paint.R || this.paint.R * MARGIN < v.R)) this.paint = null;          // (he was carried off, or the reach ran away from it)
    // (new squares together: one new pair of sheets when they are ready, or after 1.5 s)
    if (!S || S.rev === this.rev) this.newT = t0; const news = S && S.rev !== this.rev && (!(this.job || (this.todo && this.todo.length) || this.region.gen) || t0 - this.newT > 1500);
    if (!this.paint && (!S || news || S.u !== v.u || off(S) + v.R > S.R * MARGIN - S.R * 0.1 || R > S.R * 1.15 || Math.max(v.R, v.want) < S.R * 0.8)) {
      const B = this.back || (this.back = [0, 1].map(() => { const cv = document.createElement('canvas'); cv.width = cv.height = SHEET; return cv.getContext('2d', CPU); }));
      const k = SHEET / 2 / (R * MARGIN), u = v.u * k / (v.rim / R);
      // (its middle a little ahead of him, the way he rides: it lasts longer)
      const l = Math.hypot(this.lead.x, this.lead.y), f = l > 0.05 ? 0.17 * R / 1000 / l : 0, x = v.x + this.lead.x * f, y = v.y + this.lead.y * f;
      this.paint = { x, y, R, k, u: v.u, rev: this.rev, ms: 0, gen: this.layers(B[0], B[1], { mx: x * 1000, my: y * 1000, k, c: SHEET / 2, u, reach: R * MARGIN, me: { x: v.x, y: v.y } }) };
    }
    const J = this.paint; if (!J) return false;
    for (;;) { const a = performance.now(), r = J.gen.next(); if (!r.done) for (const q of this.back) q.getImageData(0, 0, 1, 1); const b = performance.now(); if (this.stats.step === undefined || b - a > this.stats.step) this.stats.step = b - a; J.ms += b - a; if (r.done) { this.paint = null; const old = this.sheet; this.sheet = { ...J, gen: null, tops: r.value, pic: this.back }; this.back = old && old.pic; this.stats.sheets = (this.stats.sheets || 0) + 1; this.stats.sheetMs = J.ms; return false; } if (b - t0 >= ms) return true; }
  }
  // ---- one picture: the two sheets laid down turned, the tops 2 px higher: v { x, y (km), R, k (px a m), cs, sn (the turn), c (the middle), u }
  draw(ctx, v) {
    const S = this.sheet, x = S ? (S.x - v.x) * 1000 : 0, y = S ? (S.y - v.y) * 1000 : 0, off = S ? Math.hypot(x, y) : 1e9;
    // (no sheet reaches all round him, he was carried off or it is not painted yet: the land's own colours under it, never bare)
    if (!S || off + v.R > S.R * MARGIN) { const G = this.region.at(v); if (G) { ctx.imageSmoothingEnabled = true; const k = v.k, X = v.c - v.x * 1000 * k * v.cs + v.y * 1000 * k * v.sn, Y = v.c + v.x * 1000 * k * v.sn + v.y * 1000 * k * v.cs; this.lay(ctx, G, 0, 0, k, [k * v.cs, -k * v.sn, k * v.sn, k * v.cs, X, Y]); ctx.setTransform(1, 0, 0, 1, 0, 0); } }
    if (!S || off > S.R * MARGIN + v.R) return false;
    const f = v.k / S.k, X = v.c + x * v.k * v.cs - y * v.k * v.sn, Y = v.c - x * v.k * v.sn - y * v.k * v.cs, H = SHEET / 2; ctx.imageSmoothingEnabled = true;
    ctx.setTransform(f * v.cs, -f * v.sn, f * v.sn, f * v.cs, X, Y); ctx.drawImage(S.pic[0].canvas, -H, -H);
    if (S.tops) ctx.setTransform(f * v.cs, -f * v.sn, f * v.sn, f * v.cs, X, Y - UP * v.u), ctx.drawImage(S.pic[1].canvas, -H, -H);
    ctx.setTransform(1, 0, 0, 1, 0, 0); return true;
  }
}

// ---------------------------------------------------------------- the way: from him on (what he has passed is gone, also a corner he cut)
export function wayAhead(rt, me) {
  let i = 1;
  while (i < rt.length - 1) {
    const a = rt[i], b = rt[i + 1], dx = (b.x - a.x) * 1000, dy = (b.y - a.y) * 1000, L2 = dx * dx + dy * dy || 1, px = (me.x - a.x) * 1000, py = (me.y - a.y) * 1000, t = (px * dx + py * dy) / L2;
    if (Math.hypot(px, py) < 4 || (t > 0 && Math.hypot(px - dx * Math.min(1, t), py - dy * Math.min(1, t)) < 7)) i++; else break;
  }
  return i;
}
export function drawWay(ctx, pts, ok, u) {
  if (pts.length < 2) return; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  if (!ok) ctx.setLineDash([5 * u, 6 * u]);          // (no way found: only the direction, not a road through the walls)
  ctx.strokeStyle = COL.ink; ctx.lineWidth = 7.4 * u; ctx.stroke(); ctx.strokeStyle = COL.way; ctx.lineWidth = 5 * u; ctx.stroke(); ctx.setLineDash([]);
}

// ---------------------------------------------------------------- the signs: which, and their pictures
const GOALS = new Set(['waypoint', 'objective', 'area']), FIRST = new Set(['objective', 'area', 'witness', 'watchpost', 'crime']);
const DOTS = new Set(['enemy', 'guard', 'ally', 'stir']);
// list: [{ b, id, d (m), dot }], goal: the blip the way goes to or null, next: the id of the next story's blip or null
// -> { goal, next, others: at most two, dots }
export function choose(list, goal, next) {
  const out = { goal: null, next: null, others: [], dots: [] }, rest = [];
  for (const q of list) { if (q.dot || DOTS.has(q.b.kind)) out.dots.push(q); else if (goal && q.b === goal) out.goal = q; else if (next && q.id === next) out.next = q; else rest.push(q); }
  if (!out.next && !next) { const g = rest.filter((q) => q.b.kind === 'giver').sort((a, b) => a.d - b.d)[0]; if (g) { out.next = g; rest.splice(rest.indexOf(g), 1); } }
  rest.sort((a, b) => (FIRST.has(b.b.kind) ? 1 : 0) - (FIRST.has(a.b.kind) ? 1 : 0) || a.d - b.d);          // (what a mission or the king's watch asks for comes before a shop)
  out.others = rest.slice(0, 2); return out;
}
export const SIGN_PX = 14;                 // across, on the screen
const JOB = { courier: 'letter', malla: 'wrestle', archery: 'bow', race: 'wheel', bounty: 'purse' };
const PIC = { waypoint: 'pin', objective: 'flag', area: 'flag', npc: 'person', giver: 'bang', side: 'ask', event: 'bang', shop: 'pot', market: 'pot', smith: 'anvil', stable: 'horse', job: 'cart', work: 'cart', gamble: 'dice', temple: 'flame', inn: 'roof', crime: 'bang', rumour: 'ask',
  suta: 'person', post: 'letter', view: 'peak', horse: 'horse', elephant: 'elephant', witness: 'bang', watchpost: 'roof' };
export const pictureOf = (b) => b.pic || (b.kind === 'side' && JOB[b.job]) || PIC[b.kind] || 'dot';
const BACK = { objective: '#c93a22', area: '#c93a22', waypoint: '#ffffff', giver: '#e3a72f', npc: '#2f7fd0', side: '#3f7fd6', event: '#2f7fd0', shop: '#2f8048', market: '#2f8048', crime: '#c0392b', rumour: '#6b4a2a', suta: '#7a5a3a', witness: '#e07b10' };
// each picture in a box of 10 x 10 round 0, 0
export const PICTURE = {          // (more of them for the map page: map_signs.js)
  flag(c) { c.fillRect(-3.4, -4.6, 1.3, 9.6); c.beginPath(); c.moveTo(-2.4, -4.6); c.lineTo(4.4, -2); c.lineTo(-2.4, 0.8); c.fill(); },
  pin(c) { c.beginPath(); c.arc(0, -1.2, 3.4, Math.PI * 0.85, Math.PI * 0.15); c.lineTo(0, 5); c.fill(); },
  bang(c) { c.beginPath(); c.moveTo(-1.5, -5); c.lineTo(1.5, -5); c.lineTo(0.9, 1.4); c.lineTo(-0.9, 1.4); c.fill(); c.beginPath(); c.arc(0, 3.7, 1.35, 0, 7); c.fill(); },
  ask(c) { c.lineWidth = 1.9; c.beginPath(); c.arc(0, -2.2, 2.5, Math.PI, Math.PI * 0.35); c.lineTo(0, 1.6); c.stroke(); c.beginPath(); c.arc(0, 4.1, 1.2, 0, 7); c.fill(); },
  person(c) { c.beginPath(); c.arc(0, -2.5, 2.3, 0, 7); c.fill(); c.beginPath(); c.arc(0, 4.8, 4.2, Math.PI, 0); c.fill(); },
  pot(c) { c.beginPath(); c.ellipse(0, 1.4, 4.4, 3.6, 0, 0, 7); c.fill(); c.fillRect(-1.8, -4, 3.6, 3); c.fillRect(-3, -4.8, 6, 1.5); },
  anvil(c) { c.fillRect(-4.5, -3.2, 9, 2.8); c.fillRect(-1.6, -0.5, 3.2, 3); c.fillRect(-3.6, 2.2, 7.2, 2); },
  wheel(c) { c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 4.1, 0, 7); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, x = Math.cos(a) * 4, y = Math.sin(a) * 4; c.moveTo(-x, -y); c.lineTo(x, y); } c.stroke(); },
  cart(c) { c.fillRect(-4.8, -3, 9.6, 3.2); c.beginPath(); c.arc(-2.3, 2.8, 1.9, 0, 7); c.arc(2.6, 2.8, 1.9, 0, 7); c.fill(); },
  dice(c, back) { c.fillRect(-3.8, -3.8, 7.6, 7.6); c.fillStyle = back; for (const p of [-2, 0, 2]) { c.beginPath(); c.arc(p, p, 0.95, 0, 7); c.fill(); } },
  flame(c) { c.beginPath(); c.moveTo(0, -5.4); c.bezierCurveTo(4.4, -1.4, 4, 4.6, 0, 4.8); c.bezierCurveTo(-4, 4.6, -4.4, -1.4, 0, -5.4); c.fill(); },
  roof(c) { c.beginPath(); c.moveTo(-5, -0.4); c.lineTo(0, -4.8); c.lineTo(5, -0.4); c.fill(); c.fillRect(-3.4, -0.4, 6.8, 4.6); },
  peak(c) { c.beginPath(); c.moveTo(-5, 3.8); c.lineTo(-0.8, -4.6); c.lineTo(1.4, -0.6); c.lineTo(2.6, -2.2); c.lineTo(5.2, 3.8); c.fill(); },
  letter(c, back) { c.fillRect(-4.6, -3.2, 9.2, 6.4); c.strokeStyle = back; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-4.4, -2.8); c.lineTo(0, 0.7); c.lineTo(4.4, -2.8); c.stroke(); },
  purse(c) { c.beginPath(); c.arc(0, 1.5, 3.7, 0, 7); c.fill(); c.beginPath(); c.moveTo(-2.7, -4.8); c.lineTo(2.7, -4.8); c.lineTo(1.1, -1.6); c.lineTo(-1.1, -1.6); c.fill(); },
  bow(c) { c.lineWidth = 1.5; c.beginPath(); c.arc(-3.4, 0, 5.4, -1.05, 1.05); c.stroke(); c.lineWidth = 0.8; c.beginPath(); c.moveTo(-0.7, -4.7); c.lineTo(-0.7, 4.7); c.stroke(); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-4.4, 0); c.lineTo(4.6, 0); c.stroke(); c.beginPath(); c.moveTo(5.2, 0); c.lineTo(2.6, -1.8); c.lineTo(2.6, 1.8); c.fill(); },
  wrestle(c) { c.beginPath(); c.arc(-2.4, -3, 1.7, 0, 7); c.arc(2.4, -3, 1.7, 0, 7); c.fill(); c.lineWidth = 1.8; c.beginPath(); c.moveTo(-3.8, 4.4); c.lineTo(-2.4, 0.6); c.lineTo(0.8, -0.4); c.moveTo(3.8, 4.4); c.lineTo(2.4, 0.6); c.lineTo(-0.8, -0.4); c.stroke(); },
  horse(c) { c.beginPath(); c.moveTo(-3.4, 4.8); c.quadraticCurveTo(-4, -2.4, 0.2, -4.4); c.lineTo(1, -5.6); c.lineTo(1.9, -3.8); c.lineTo(4.6, -0.2); c.lineTo(3, 1.5); c.lineTo(0.8, 0.2); c.quadraticCurveTo(0.2, 2.4, 2.4, 4.8); c.fill(); },
  elephant(c) { c.beginPath(); c.ellipse(-1, -0.6, 3.8, 3.4, 0, 0, 7); c.fill(); c.fillRect(-4, 0.6, 1.9, 4); c.fillRect(-0.4, 0.6, 1.9, 4); c.lineWidth = 1.5; c.beginPath(); c.moveTo(2.4, -1.4); c.quadraticCurveTo(4.6, 0, 4, 3.8); c.stroke(); },
  dot(c) { c.beginPath(); c.arc(0, 0, 2.6, 0, 7); c.fill(); },
};
const light = (h) => { const [r, g, b] = hex(h); return r * 0.3 + g * 0.59 + b * 0.11; };
// one sign, upright, its middle at x, y: a cream ring with a dark edge, its colour, its picture.  With Settings > Colour-safe marks the goal and a chance meeting are diamonds.
export function drawSign(ctx, b, x, y, u, { spec = {}, big = 1, pulse = 0 } = {}) {
  let back = b.color === 'red' ? '#c0392b' : b.color === 'blue' ? '#2f7fd0' : b.color && b.color[0] === '#' ? b.color : BACK[b.kind] || spec.color || '#7a5a3a';
  if (back.length === 4) back = '#' + [...back.slice(1)].map((q) => q + q).join('');
  const r = SIGN_PX / 2 * u * big * (1 + pulse), safe = access.marks && (GOALS.has(b.kind) || b.kind === 'event'), shape = (q) => { ctx.beginPath(); if (safe) { const w = q * 1.18; ctx.moveTo(0, -w); ctx.lineTo(w, 0); ctx.lineTo(0, w); ctx.lineTo(-w, 0); ctx.closePath(); } else ctx.arc(0, 0, q, 0, Math.PI * 2); ctx.fill(); };
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = COL.ink; shape(r); ctx.fillStyle = COL.cream; shape(r - 0.8 * u); ctx.fillStyle = back; shape(r - 1.9 * u);
  const s = (r - 1.9 * u) / (safe ? 7.6 : 6.4); ctx.scale(s, s); ctx.fillStyle = ctx.strokeStyle = light(back) > 150 ? COL.ink : COL.cream; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; PICTURE[pictureOf(b)](ctx, back); ctx.restore();
}
// Where the signs lie, so that none covers another: the goal keeps its place, its words go beside it; the next story moves along the rim (or a little aside,
// when it is in view) until it is free, then the N; another sign that lies under one of these is left out.  All in canvas pixels.
// o: { c, u, rim, goal, next, others: [{ x, y, out }] (out: at the rim), half: half the width of the goal's words (0: none), north: the angle of the N, was: the sides taken last time }
const SPAN = 7.4, NORTH = 6.4, TIP = 3.4;          // px of the screen: half of a sign, of the N, of the arrow at the rim
export function settle({ c, u, rim, goal = null, next = null, others = [], half = 0, north = 0, was = {} }) {
  const edge = rim - (SIGN_PX / 2 + 5) * u, wide = access.marks ? SPAN * 1.15 : SPAN, out = { goal: null, words: null, next: null, north: null, others: [], shapes: [], was: {} };
  const sign = (x, y, a) => [{ x, y, r: wide * u }, ...(a === null ? [] : [{ x: x + Math.cos(a) * 8.4 * u, y: y + Math.sin(a) * 8.4 * u, r: TIP * u }])], rimAt = (a) => [c + Math.cos(a) * edge, c + Math.sin(a) * edge, a];
  const free = (list) => list.every((q) => out.shapes.every((s) => (s.w ? Math.hypot(Math.max(0, Math.abs(q.x - s.x) - s.w), Math.max(0, Math.abs(q.y - s.y) - s.h)) > q.r : Math.hypot(q.x - s.x, q.y - s.y) > q.r + s.r)));
  // the nearest free angle on either side; the side taken last time is kept while the other is not much nearer (or the sign would jump to and fro)
  const along = (a, make, id) => {
    if (free(make(a))) return a; let best = a, least = 1e9;
    for (const side of [1, -1]) for (let d = 1; d <= 180; d++) { const b = a + side * d * Math.PI / 180; if (!free(make(b))) continue; const n = d - (was[id] === side ? 25 : 0); if (n < least) { least = n; best = b; out.was[id] = side; } break; }
    return best;
  };
  const place = (e) => (e.out ? rimAt(Math.atan2(e.y - c, e.x - c)) : [e.x, e.y, null]);
  if (goal) {
    out.goal = place(goal); const [gx, gy] = out.goal; out.shapes.push(...sign(...out.goal));
    if (half) {
      const up = gy > c ? -1 : 1, side = gx > c ? -1 : 1; let least = 1e9;
      for (const [dx, dy, dear] of [[0, 13.5 * up, 0], [side, 0, 0.5], [0, -13.5 * up, 1], [-side, 0, 1.5]]) {
        const y = gy + dy * u, w = Math.sqrt(Math.max(0, (rim - 10) ** 2 - (Math.abs(y - c) + 5 * u) ** 2)) - half; let x = gx + dx * (half + 9 * u); if (w < 0 || (dx && Math.abs(x - c) > w)) continue; x = Math.min(c + w, Math.max(c - w, x));
        const box = { x, y, w: half, h: 5.2 * u }, n = dear + (free([{ x: Math.min(x + half, Math.max(x - half, gx)), y, r: 5.2 * u }]) ? 0 : 5) + (Math.abs(x - c) < half + 6 * u && Math.abs(y - c) < 12 * u ? 2 : 0); if (n < least) { least = n; out.words = [x, y]; out.box = box; }
      }
      if (out.box) out.shapes.push(out.box);
    }
  }
  if (next) {
    let p = place(next);
    if (next.out) p = rimAt(along(p[2], (a) => sign(...rimAt(a)), 'next'));
    else if (!free(sign(...p))) for (let d = 2; d < 40; d += 2) { let q = null; for (let i = 0; i < 24 && !q; i++) { const a = Math.atan2(p[1] - (goal ? out.goal[1] : c), p[0] - (goal ? out.goal[0] : c)) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 12, x = p[0] + Math.cos(a) * d * u, y = p[1] + Math.sin(a) * d * u; if (Math.hypot(x - c, y - c) <= edge && free(sign(x, y, null))) q = [x, y, null]; } if (q) { p = q; break; } }
    out.next = p; out.shapes.push(...sign(...p));
  }
  const nr = rim - 6.2 * u, N = (a) => [{ x: c + Math.cos(a) * nr, y: c + Math.sin(a) * nr, r: NORTH * u }], a = along(north, N, 'north'); out.north = [N(a)[0].x, N(a)[0].y]; out.shapes.push(...N(a));
  for (const e of others) { const q = e.out ? null : place(e); if (q && free(sign(...q))) { out.others.push(q); out.shapes.push(...sign(...q)); } else out.others.push(null); }
  return out;
}
// the arrow at the rim that says: further on that side (a: the angle from the middle)
export function drawEdgeArrow(ctx, x, y, a, u, col) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); const r = SIGN_PX / 2 * u; ctx.beginPath(); ctx.moveTo(r + 4.6 * u, 0); ctx.lineTo(r - 0.6 * u, -4 * u); ctx.lineTo(r - 0.6 * u, 4 * u); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.8 * u; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); ctx.restore();
}
// words on the round map: the goal's metres, "No road"
export function drawWords(ctx, t, x, y, u, col = COL.cream, px = 10.5) {
  ctx.font = `bold ${Math.round(px * u)}px system-ui, "Noto Sans Devanagari", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 3 * u; ctx.strokeStyle = COL.ink; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); const w = ctx.measureText(t).width; ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic'; return w;
}
// where a foe on guard looks: pale while he sees nobody, red when he sees the hero
export function drawCone(ctx, x, y, turn, r, sees) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, -Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05); ctx.closePath(); ctx.fillStyle = sees ? 'rgba(224,40,24,0.55)' : 'rgba(40,24,12,0.22)'; ctx.fill(); ctx.lineWidth = sees ? 4 : 2.5; ctx.strokeStyle = sees ? 'rgba(150,16,8,0.9)' : 'rgba(40,24,12,0.45)'; ctx.stroke(); ctx.restore();
}
export function drawHero(ctx, c, turn, u) {
  ctx.save(); ctx.translate(c, c); ctx.rotate(turn); ctx.scale(u, u); ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6.2, 6.4); ctx.lineTo(0, 2.8); ctx.lineTo(-6.2, 6.4); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 3.2; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = '#ffdf8f'; ctx.fill(); ctx.restore();
}
