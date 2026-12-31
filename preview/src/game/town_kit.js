// The shapes that Hastinapura's districts are dressed with (town_districts.js, roof_way.js): cloth over the lanes, awnings, banners, arches with the sign of a craft, watch towers, kilns, forges,
// boats, planks and ladders.  Code only: no download, no picture of their own.  They are put into the town's own surfaces (timber, thatch, stone ...) before those are joined
// (world.js finishTile), so they cost no draw; every face is seen from both sides as the town's are.
//   const K = new Kit(high)      high(x, y): the ground's height (metres of the tile, x east, y north)
//   K.add(item)                  item: [kind, ...numbers], see SHAPES at the end; metres of the tile, heights over the sea where they are called z, else over the ground
//   K.b                          material -> { P, C, U, I }: corners (three.js axes of the tile), colours, places in the picture (in rounds of it), triangles
//   K.solid                      [x, y, r]: what stands on the ground and has a body;   K.fires: [x, y, height over the ground, kind (render/lamps.js), strength];   K.smoke: [x, y, z]
export const DYE = {          // (a dye as the eye has it, sRGB)
  red: [0.72, 0.13, 0.09], madder: [0.62, 0.2, 0.15], saffron: [0.93, 0.5, 0.08], turmeric: [0.9, 0.68, 0.14], indigo: [0.13, 0.2, 0.45], sky: [0.35, 0.5, 0.68], green: [0.25, 0.42, 0.2], rose: [0.78, 0.36, 0.4],
  white: [0.93, 0.9, 0.82], raw: [0.76, 0.68, 0.52], sack: [0.55, 0.45, 0.31], black: [0.12, 0.11, 0.1], plum: [0.38, 0.14, 0.28], gold: [0.85, 0.62, 0.2], rope: [0.36, 0.28, 0.18], leaf: [0.2, 0.36, 0.12], ember: [1, 0.36, 0.06], water: [0.16, 0.27, 0.27], clay: [0.68, 0.34, 0.2], ash: [0.34, 0.32, 0.3],
};
export const DYES = Object.keys(DYE);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), LIN = Object.fromEntries(Object.entries(DYE).map(([k, c]) => [k, c.map(lin)]));
const dye = (k, s = 1) => { const c = LIN[typeof k === 'number' ? DYES[k] : k] || LIN.raw; return [c[0] * s, c[1] * s, c[2] * s]; };
const WOOD = [0.8, 0.72, 0.62], DARK = [0.42, 0.36, 0.3], STONE = [0.85, 0.82, 0.76], BRICK = [0.8, 0.62, 0.5], REED = [0.95, 0.88, 0.66], LIME = [0.92, 0.9, 0.86], MUD = [0.86, 0.74, 0.62];
// how many metres one round of the picture covers
const ROUND = { timber: 0.9, stone: 1.6, brick: 1.2, thatch: 1.6, tile: 1.4, lime: 3, mud: 3, pot: 1, yard: 4, cloth: 1 };

export class Kit {
  constructor(high) { this.high = high; this.b = {}; this.solid = []; this.fires = []; this.smoke = []; this.tris = 0; this.covers = []; this.trees = []; }
  // (cloth the camera must not get behind)
  cover(f) { const B = this.bag('cloth'), n = B.I.length; f(); this.covers.push(n, B.I.length); }
  bag(m) { return this.b[m] || (this.b[m] = { P: [], C: [], U: [], I: [], O: [] }); }
  // four corners (or three): [x, y, z] in metres east, north, up; c: one colour, or one for each corner; along: 0 the picture runs along a-b, 1 along b-c
  quad(m, a, b, c, d, col, along = 0) {
    const B = this.bag(m), n = B.P.length / 3, L = d ? [a, b, c, d] : [a, b, c], R = ROUND[m] || 1, len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / R, u = len(a, b), v = len(b, c), s = ((a[0] * 7.3 + a[1] * 3.1 + a[2]) % 1 + 1) % 1, UV = [[0, 0], [u, 0], [u, v], [0, v]];
    L.forEach((p, i) => { B.P.push(p[0], p[2], -p[1]); const k = Array.isArray(col[0]) ? col[i] : col; B.C.push(k[0], k[1], k[2]); const w = UV[i]; B.U.push((along ? w[1] : w[0]) + s, (along ? w[0] : w[1]) + s); });
    if (!this.shut) B.O.push(B.I.length, d ? 6 : 3);          // (a sheet, not the side of a closed shape: a wall from both sides, town_districts.js dressWalls)
    B.I.push(n, n + 1, n + 2); this.tris++; if (d) { B.I.push(n, n + 2, n + 3); this.tris++; }
  }
  // a box: middle of its foot, turned by a (radians, from east to north), size along its own x, y, up; faces: which (e w n s t b)
  box(m, x, y, z, w, d, h, col, a = 0, faces = 'ewnst') { this.shut = true;
    const c = Math.cos(a), s = Math.sin(a), p = (u, v, t) => [x + u * c - v * s, y + u * s + v * c, z + t], X = w / 2, Y = d / 2, lo = col.map((k) => k * 0.72), g = [lo, lo, col, col], F = { e: [[X, -Y], [X, Y]], w: [[-X, Y], [-X, -Y]], n: [[X, Y], [-X, Y]], s: [[-X, -Y], [X, -Y]] };
    for (const f of faces) { if (F[f]) { const [q, r] = F[f]; this.quad(m, p(...q, 0), p(...r, 0), p(...r, h), p(...q, h), g, h > Math.hypot(q[0] - r[0], q[1] - r[1]) ? 1 : 0); } else { const t = f === 't' ? h : 0; this.quad(m, p(-X, -Y, t), p(X, -Y, t), p(X, Y, t), p(-X, Y, t), f === 't' ? col : lo, d > w ? 1 : 0); } } this.shut = false;
  }
  // a beam from a to b, t thick (th high); four faces, no ends
  beam(m, a, b, t, col, th = t) { this.shut = true;
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1e-6, dz = b[2] - a[2], L = Math.hypot(l, dz); let s = [-dy / l, dx / l, 0], u = [-dx / l * dz / L, -dy / l * dz / L, l / L]; if (l < 0.02) { s = [1, 0, 0]; u = [0, 1, 0]; }
    const at = (p, i, j) => [p[0] + s[0] * i * t / 2 + u[0] * j * th / 2, p[1] + s[1] * i * t / 2 + u[1] * j * th / 2, p[2] + s[2] * i * t / 2 + u[2] * j * th / 2], E = [[-1, -1], [1, -1], [1, 1], [-1, 1]], lo = col.map((k) => k * 0.7);
    for (let k = 0; k < 4; k++) { const [i, j] = E[k], [e, f] = E[(k + 1) % 4]; this.quad(m, at(a, i, j), at(a, e, f), at(b, e, f), at(b, i, j), k === 0 ? lo : k === 2 ? col : col.map((c) => c * 0.86), 1); } this.shut = false;
  }
  post(x, y, h, t = 0.14, col = WOOD, sink = 0.25) { const g = this.high(x, y); this.beam('timber', [x, y, g - sink], [x, y, g + h], t, col); return g + h; }
  // a square of ground: brick paving (stone) or coloured earth
  flat(stone, a, b, c, d, col) { const m = stone ? 'slab' : 'yard', B = this.bag(m), n = B.P.length / 3, R = stone ? 2.2 : 4; [a, b, c, d].forEach((p, i) => { B.P.push(p[0], p[2], -p[1]); const k = Array.isArray(col[0]) ? col[i] : col; B.C.push(...k); B.U.push(p[0] / R, p[1] / R); }); B.I.push(n, n + 1, n + 2, n, n + 2, n + 3); this.tris += 2; }
  // a thin line, flat to the eye from below and the side
  // a thin post with three sides (at a street's length nobody counts them)
  leg(m, x, y, z0, z1, t, col, a = 0) { this.shut = true; const q = [0, 1, 2].map((k) => { const w = a + TAU / 4 + k * TAU / 3; return [x + Math.cos(w) * t * 0.6, y + Math.sin(w) * t * 0.6]; }); for (let k = 0; k < 3; k++) { const e = q[k], f = q[(k + 1) % 3]; this.quad(m, [...e, z0], [...f, z0], [...f, z1], [...e, z1], k ? col.map((c) => c * (0.7 + 0.15 * k)) : col, 1); } this.shut = false; }
  rope(a, b, sag = 0, t = 0.035, col = dye('rope')) { const n = sag > 0.25 ? 4 : sag > 0 ? 2 : 1; let p = a; for (let k = 1; k <= n; k++) { const q = this.hang(a, b, k / n, sag), w = t / 2; this.quad('cloth', [p[0], p[1], p[2] - w], [q[0], q[1], q[2] - w], [q[0], q[1], q[2] + w], [p[0], p[1], p[2] + w], col); p = q; } }
  hang(a, b, k, sag) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k - sag * 4 * k * (1 - k)]; }
  // a sheet: rows of points, each row as long as the next
  sheet(rows, colour, m = 'cloth') { for (let i = 1; i < rows.length; i++) for (let k = 1; k < rows[i].length; k++) this.quad(m, rows[i - 1][k - 1], rows[i][k - 1], rows[i][k], rows[i - 1][k], colour(i - 1, k - 1)); }
  add(it) { const f = SHAPES[it[0]]; if (!f) throw new Error('town_kit: no shape ' + it[0]); f(this, ...it.slice(1)); }
}
export const WASH = { white: [0.98, 0.96, 0.9], cream: [0.98, 0.86, 0.62], blue: [0.34, 0.5, 0.8], sky: [0.55, 0.72, 0.86], rose: [0.92, 0.52, 0.38], yellow: [0.96, 0.7, 0.26], red: [0.62, 0.17, 0.09], clay: [0.72, 0.36, 0.2], brown: [0.4, 0.27, 0.17], soot: [0.2, 0.18, 0.17], green: [0.42, 0.56, 0.34], deep: [0.13, 0.22, 0.5] };
const TAU = Math.PI * 2, noise = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
const at2 = (x, y, a, u, v) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];          // (a: the thing's front looks to its own -y: 0 = to the south)

export const SHAPES = {
  // cloth over a lane from wall to wall: two ends, its width, how much it hangs, two dyes (stripes)
  span(K, x0, y0, z0, x1, y1, z1, w, sag, c1, c2) {
    const a = [x0, y0, z0], b = [x1, y1, z1], l = Math.hypot(x1 - x0, y1 - y0) || 1, s = [-(y1 - y0) / l, (x1 - x0) / l], n = 4, m = 3, rows = [];
    for (let i = 0; i <= n; i++) { const p = K.hang(a, b, 0.06 + 0.88 * i / n, sag), r = []; for (let k = 0; k <= m; k++) { const o = (k / m - 0.5) * w * (1 - 0.12 * Math.sin(Math.PI * i / n)); r.push([p[0] + s[0] * o, p[1] + s[1] * o, p[2] + (k === 0 || k === m ? 0.1 : -0.06)]); } rows.push(r); }
    K.cover(() => K.sheet(rows, (i, k) => dye(k === 1 ? c2 : c1, 0.94 + 0.12 * noise(i + x0, k + y0))));
    for (const [e, r] of [[a, rows[0]], [b, rows[n]]]) for (const p of [r[0], r[m]]) K.rope(e, p);
  },
  // a string of little flags
  flags(K, x0, y0, z0, x1, y1, z1, sag, c1, c2, c3) {
    const a = [x0, y0, z0], b = [x1, y1, z1], l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(4, Math.round(l / 0.95)), u = [(x1 - x0) / l, (y1 - y0) / l], C = [c1, c2, c3 ?? c1]; K.rope(a, b, sag);
    for (let i = 1; i < n; i++) { const p = K.hang(a, b, i / n, sag), t = (noise(i, x0) - 0.5) * 0.34; K.quad('cloth', [p[0] - u[0] * 0.2, p[1] - u[1] * 0.2, p[2]], [p[0] + u[0] * 0.2, p[1] + u[1] * 0.2, p[2]], [p[0] - u[1] * t, p[1] + u[0] * t, p[2] - 0.52], null, dye(C[i % 3])); }
  },
  // a garland of leaves and marigolds
  garland(K, x0, y0, z0, x1, y1, z1, sag, c) {
    const a = [x0, y0, z0], b = [x1, y1, z1], n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.8)); let p = a;
    for (let k = 1; k <= n; k++) { const q = K.hang(a, b, k / n, sag); K.quad('cloth', [p[0], p[1], p[2] + 0.06], [q[0], q[1], q[2] + 0.06], [q[0], q[1], q[2] - 0.09], [p[0], p[1], p[2] - 0.09], dye(k % 2 ? c : 'leaf')); p = q; }
  },
  // dyed lengths hung to dry on a rope over the lane: from, to, how long they hang, how many, dyes
  dry(K, x0, y0, z0, x1, y1, z1, sag, len, n, c1, c2, c3) {
    const a = [x0, y0, z0], b = [x1, y1, z1], C = [c1, c2, c3], l = Math.hypot(x1 - x0, y1 - y0) || 1, s = [-(y1 - y0) / l, (x1 - x0) / l]; K.rope(a, b, sag, 0.045);
    for (let i = 0; i < n; i++) {
      const k0 = 0.08 + 0.84 * (i + 0.08) / n, k1 = 0.08 + 0.84 * (i + 0.92) / n, p = K.hang(a, b, k0, sag), q = K.hang(a, b, k1, sag), h = len * (0.75 + 0.5 * noise(i, x0 + y0)), o = (noise(i + 3, y0) - 0.5) * 0.7, c = C[i % 3], rows = [];
      for (let r = 0; r <= 2; r++) { const f = r / 2, w = o * f * f; rows.push([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], q].map((v, j) => [v[0] + s[0] * (w + (j === 1 ? 0.12 : 0)), v[1] + s[1] * (w + (j === 1 ? 0.12 : 0)), v[2] - h * f])); }
      K.sheet(rows, (r, j) => dye(c, (j ? 1 : 0.84) * (r ? 0.92 : 1)));
    }
  },
  // cloth laid over a roof to dry, or a patch of new thatch: its four corners
  roof(K, x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3, c) { const n = 4, A = [x0, y0, z0 + 0.09], B = [x1, y1, z1 + 0.09], C = [x2, y2, z2 + 0.09], D = [x3, y3, z3 + 0.09], mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k); for (let i = 0; i < n; i++) K.quad('cloth', mix(A, B, i / n), mix(A, B, (i + 1) / n), mix(D, C, (i + 1) / n), mix(D, C, i / n), dye(c, i % 2 ? 0.82 : 1)); },
  // an awning on a house's front: x, y the middle of the house's foot, a its look, w wide, d deep, z the height at the wall
  awning(K, x, y, a, w, d, z, c1, c2) {
    const n = Math.max(2, Math.round(w / 0.9)), g = K.high(x, y), low = Math.max(g + 2.15, z - d * 0.34), rows = [0, 1, 2].map((r) => Array.from({ length: n + 1 }, (_, i) => { const [u, v] = at2(x, y, a, -w / 2 + w * i / n, -d * r / 2); return [u, v, z + (low - z) * r / 2 - (r === 1 ? 0.12 : 0)]; }));
    K.cover(() => K.sheet(rows, (r, i) => dye(i % 2 ? c1 : c2))); K.sheet([rows[2], rows[2].map((p) => [p[0], p[1], p[2] - 0.24])], (r, i) => dye(i % 2 ? c2 : c1, 0.9));
    for (const u of [-w / 2 + 0.06, w / 2 - 0.06]) { const [px, py] = at2(x, y, a, u, -d + 0.05); K.leg('timber', px, py, K.high(px, py) - 0.2, low + 0.03, 0.12, WOOD, a); K.solid.push([px, py, 0.12]); }
  },
  // a lean-to before a house, a shop or a porch: the middle of its back at the wall, its look, width, depth; roof 0 thatch, 1 tiles, 2 cloth; posts 0 wood, 1 white pillars; end: the side that is walled up (-1, 1, 0 none); two dyes (the cloth, and what hangs under its edge)
  shop(K, x, y, a, w, d, roof, posts, end, c1, c2) {
    const g = K.high(x, y), hi = g + 3, o = 0.35, F = [-1, 1].map((s) => at2(x, y, a, s * (w / 2 - 0.12), -d + 0.12)), lo = Math.max(...F.map((p) => K.high(...p)), g - 0.3) + 2.28, p = (u, v, z) => [...at2(x, y, a, u, v), z], m = ['thatch', 'tile', 'cloth'][roof], tint = roof === 2 ? null : roof ? [1, 0.88, 0.8] : REED.map((k) => k * (0.62 + 0.3 * noise(x, y))), W = w / 2 + (roof === 2 ? 0 : 0.25), D = d + o, out = lo - (hi - lo) * o / d;
    for (const q of F) { if (posts) K.beam('lime', [...q, K.high(...q) - 0.2], [...q, lo], 0.3, [0.98, 0.94, 0.86]); else K.leg('timber', ...q, K.high(...q) - 0.2, lo, 0.18, WOOD, a); K.solid.push([...q, posts ? 0.2 : 0.14]); } K.quad('timber', p(-w / 2, -d + 0.03, lo - 0.2), p(w / 2, -d + 0.03, lo - 0.2), p(w / 2, -d + 0.03, lo - 0.05), p(-w / 2, -d + 0.03, lo - 0.05), DARK, 1);
    if (roof === 2) { const n = Math.max(3, Math.round(w / 1.05)), A = Array.from({ length: n + 1 }, (_, i) => -W + 2 * W * i / n); K.cover(() => K.sheet([A.map((u) => p(u, 0, hi - 0.05)), A.map((u) => p(u, -D, out))], (r, i) => dye(i % 2 ? c1 : c2))); K.sheet([A.map((u) => p(u, -D, out)), A.map((u) => p(u, -D - 0.02, out - 0.26))], (r, i) => dye(i % 2 ? c2 : c1, 0.9)); }
    else { K.quad(m, p(-W, 0, hi), p(W, 0, hi), p(W, -D, out), p(-W, -D, out), tint, 1); K.quad(m, p(-W, -D, out), p(W, -D, out), p(W, -D + 0.03, out - (roof ? 0.1 : 0.2)), p(-W, -D + 0.03, out - (roof ? 0.1 : 0.2)), tint.map((k) => k * 0.75), 1); }
    if (noise(y, x) < 0.5) K.fires.push([...at2(x, y, a, (end || 1) * -(w / 2 - 0.55), -d + 0.42), 0.35, 'door', 0.5]);
    if (end) { const u = end * (w / 2 - 0.1), z = g - 0.2; K.box(posts ? 'lime' : 'mud', ...at2(x, y, a, u, -d * 0.42), z, 0.2, d * 0.84, posts ? 1.2 : 2.5, posts ? LIME : MUD, a, 'ewst'); for (const k of [0.24, 0.62]) K.solid.push([...at2(x, y, a, u, -k * d), d * 0.2]); }
    else if (c1 >= 0 && roof !== 2) { const u = -end || 1; for (let i = 0; i < 2; i++) { const v = -w * 0.3 + i * w * 0.34 * u; K.quad('cloth', p(v - 0.4, -d + 0.1, lo - 0.1), p(v + 0.4, -d + 0.1, lo - 0.1), p(v + 0.36, -d + 0.2, lo - 0.72), p(v - 0.36, -d + 0.2, lo - 0.72), dye(i ? c2 : c1)); } }
  },
  // the front of a house washed with lime: along its foot from one corner to the other, its foot and head over the sea, the colour, the band at its foot (names of WASH)
  wash(K, x0, y0, x1, y1, z0, z1, c, band) { const m = z0 + 0.72, a = (x, y, z) => [x, y, z]; if (c === band) { K.quad('lime', a(x0, y0, z0), a(x1, y1, z0), a(x1, y1, z1), a(x0, y0, z1), WASH[c] || WASH.white); return; } K.quad('lime', a(x0, y0, z0), a(x1, y1, z0), a(x1, y1, m), a(x0, y0, m), WASH[band] || WASH.red); K.quad('lime', a(x0, y0, m), a(x1, y1, m), a(x1, y1, z1), a(x0, y0, z1), WASH[c] || WASH.white); },
  // a bench of goods before a shop: heaps of coloured powder, grain and fruit
  goods(K, x, y, a, w, c1, c2, c3) { const g = K.high(x, y), C = [c1, c2, c3]; K.box('timber', x, y, g - 0.1, w, 0.85, 0.78, WOOD, a); const n = Math.round(w / 0.5); for (let i = 0; i < n; i++) for (const v of [-0.2, 0.2]) { const u = -w / 2 + (i + 0.5) * w / n, r = 0.21, t = (i + (v > 0 ? 1 : 0)) % 3, q = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([i1, j1]) => [...at2(x, y, a, u + i1, v + j1 * 0.9), g + 0.68]), top = [...at2(x, y, a, u, v), g + 0.68 + 0.2 + 0.1 * noise(i, v + x)]; for (let k = 0; k < 4; k++) if (k !== 2) K.quad('cloth', q[k], q[(k + 1) % 4], top, null, dye(C[t], k ? 0.8 : 1)); } K.solid.push([...at2(x, y, a, -w / 4, 0), 0.6], [...at2(x, y, a, w / 4, 0), 0.6]); },
  // bales, bolts of cloth and boxes against a wall
  bales(K, x, y, a, n, c1, c2, c3) { const C = [c1, c2, c3]; for (let i = 0; i < n; i++) { const r = Math.floor(i / 3), k = i % 3, [u, v] = at2(x, y, a, (k - 1) * 0.62 + (r % 2) * 0.3, 0), g = K.high(u, v); K.box('cloth', u, v, g + r * 0.4 - (r ? 0 : 0.05), 0.58, 0.72, 0.42, dye(C[i % 3], 0.9 + 0.2 * noise(i, x)), a + (noise(i, y) - 0.5) * 0.2); } K.solid.push([x, y, 0.75]); },
  // a banner on a pole: height, the cloth's width and length, dyes; a: which way its face looks
  // a tree of the game's own (town_districts.js gives it to the tile's trees: no draw of its own)
  tree(K, x, y, model, size) { K.trees.push([x, y, model, size]); },
  banner(K, x, y, a, h, w, len, c1, c2) {
    const g = K.high(x, y); K.beam('timber', [x, y, g - 0.3], [x, y, g + h], 0.13, DARK); const top = g + h - 0.35, e = (u) => at2(x, y, a, u, 0); K.beam('timber', [...e(-0.1), top], [...e(w + 0.1), top], 0.07, DARK);
    const n = 4, rows = []; for (let r = 0; r <= n; r++) rows.push([0, 0.5, 1].map((f) => { const [u, v] = at2(x, y, a, 0.08 + w * f, (f === 0.5 ? 0.1 : 0) + 0.12 * Math.sin(r * 1.4 + x)); return [u, v, top - 0.03 - len * r / n - (r === n && f === 0.5 ? -0.35 : 0)]; }));
    K.sheet(rows, (r) => dye(r === 1 || r === n - 1 ? c2 : c1, 0.95 + 0.1 * (r % 2))); K.box('gold', x, y, g + h, 0.2, 0.2, 0.32, [1, 1, 1], 0.78, 'ewns'); K.solid.push([x, y, 0.16]);
  },
  // an arch over a lane, with the sign of the craft: x, y the lane's middle, a its look (as one walks in), w between the posts, h clear under the beam
  arch(K, x, y, a, w, h, c1, c2, sign) {
    const T = []; for (const s of [-1, 1]) { const [u, v] = at2(x, y, a, s * w / 2, 0), g = K.high(u, v); K.box('stone', u, v, g - 0.3, 0.52, 0.52, 0.75, STONE, a); K.beam('timber', [u, v, g], [u, v, g + h + 0.95], 0.26, WOOD); K.solid.push([u, v, 0.34]); T.push(g + h); }
    const z = Math.max(...T), e = (u, v, t) => [...at2(x, y, a, u, v), z + t], o = w / 2 + 0.7; for (const t of [0.1, 0.75]) K.beam('timber', e(-o, 0, t), e(o, 0, t), 0.2, WOOD, 0.24); for (const s of [-1, 0, 1]) K.beam('timber', e(s * w / 4, 0, 0.2), e(s * w / 4, 0, 0.65), 0.1, DARK);
    // (a swag of cloth along the beam)
    const n = 6; for (let i = 0; i < n; i++) { const u0 = -w / 2 + w * i / n, u1 = u0 + w / n, m = (u0 + u1) / 2; K.quad('cloth', e(u0, -0.12, 0.02), e(u1, -0.12, 0.02), e(m, -0.2, -0.62), null, dye(i % 2 ? c1 : c2)); }
    K.box('timber', ...at2(x, y, a, 0, 0), z + 0.98, 1.5, 0.12, 1.2, [0.55, 0.42, 0.3], a); for (const f of [-1, 1]) SIGN[sign || 'pot'](K, (u, v) => e(u, f * 0.1, 1.58 + v), dye(c1), dye(c2));
  },
  // a watch tower: x, y, its size, the height of its floor, its look (the ladder's side), its dye
  tower(K, x, y, a, w, h, c1, c2) {
    const g = Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => K.high(...at2(x, y, a, i * w / 2, j * w / 2)))), f = K.high(x, y) + h, e = (u, v, z) => [...at2(x, y, a, u, v), z], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], o = w / 2;
    for (const [i, j] of C) { K.beam('timber', e(i * o * 1.12, j * o * 1.12, g - 0.4), e(i * o, j * o, f), 0.34, WOOD); K.beam('timber', e(i * o, j * o, f), e(i * o, j * o, f + 2.5), 0.15, WOOD); K.solid.push([...at2(x, y, a, i * o * 1.12, j * o * 1.12), 0.2]); }
    const n = Math.max(2, Math.round(h / 3.4)); for (let r = 1; r <= n; r++) { const z = g + (f - g) * r / n - (r === n ? 0.16 : 0), q = z - (f - g) / n, m = 1.12 - 0.12 * r / n; for (let k = 0; k < 4; k++) { const [i, j] = C[k], [s, t] = C[(k + 1) % 4]; K.beam('timber', e(i * o * m, j * o * m, z), e(s * o * m, t * o * m, z), 0.13, DARK, 0.17); if (k || r > 1) K.beam('timber', e(i * o * m, j * o * m, q), e(s * o * m, t * o * m, z), 0.09, DARK); } }
    // the floor (open where the ladder comes up: he steps on over its edge), the rail, the roof
    const O = o + 0.55; K.box('timber', x, y, f - 0.14, O * 2, O * 2, 0.14, WOOD, a, 'ewnstb');
    for (let k = 0; k < 4; k++) { const [i, j] = C[k], [s, t] = C[(k + 1) % 4], gap = k === 0; for (const [z, h] of [[0.36, 0.1], [0.82, 0.32]]) for (const [p, q] of gap ? [[0, 0.32], [0.68, 1]] : [[0, 1]]) K.beam('timber', e((i + (s - i) * p) * O, (j + (t - j) * p) * O, f + z), e((i + (s - i) * q) * O, (j + (t - j) * q) * O, f + z), 0.08, WOOD, h);          // (the upper one so broad that the hero's own feeling for walls, 0.75 m over his feet, meets it)
      if (!gap) { const r = [0, 1, 2, 3].map((q) => [i + (s - i) * q / 3, j + (t - j) * q / 3]); for (let q = 0; q < 3; q++) K.quad('cloth', e(r[q][0] * O * 1.02, r[q][1] * O * 1.02, f + 0.95), e(r[q + 1][0] * O * 1.02, r[q + 1][1] * O * 1.02, f + 0.95), e(r[q + 1][0] * O * 1.04, r[q + 1][1] * O * 1.04, f - 0.55), e(r[q][0] * O * 1.04, r[q][1] * O * 1.04, f - 0.55), dye(q % 2 ? c2 : c1)); } }
    const R = O + 0.55, z = f + 2.35, t = z + 1.9; for (let k = 0; k < 4; k++) { const [i, j] = C[k], [s, u] = C[(k + 1) % 4]; K.quad('thatch', e(i * R, j * R, z), e(s * R, u * R, z), e(0, 0, t), null, REED, 1); } K.beam('timber', e(0, 0, t - 0.2), e(0, 0, t + 2.6), 0.08, DARK);
    K.quad('cloth', e(0, 0, t + 2.5), e(1.5, 0.15, t + 2.2), e(1.35, -0.1, t + 1.75), e(0, 0, t + 1.5), dye(c1)); K.fires.push([...at2(x, y, a, o - 0.2, o - 0.2), h + 1.1, 'gate', 0.8]);
  },
  // a ladder: its foot, its head
  ladder(K, x0, y0, z0, x1, y1, z1, w = 0.5) {
    const l = Math.hypot(x1 - x0, y1 - y0), s = l > 0.02 ? [-(y1 - y0) / l * w / 2, (x1 - x0) / l * w / 2] : [w / 2, 0]; for (const k of [-1, 1]) K.beam('timber', [x0 + s[0] * k, y0 + s[1] * k, z0 - 0.15], [x1 + s[0] * k, y1 + s[1] * k, z1], 0.075, REED);
    const n = Math.round((z1 - z0) / 0.42); for (let i = 1; i < n; i++) { const p = i / n, x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p, z = z0 + (z1 - z0) * p; K.quad('timber', [x - s[0], y - s[1], z - 0.03], [x + s[0], y + s[1], z - 0.03], [x + s[0], y + s[1], z + 0.03], [x - s[0], y - s[1], z + 0.03], REED); }
  },
  // boards from roof to roof: two ends, width; rail: 1 a rail at both sides with little posts (a way over a street), from a metre in, so that one steps on from any side; cloth: a dye hung under the rail
  plank(K, x0, y0, z0, x1, y1, z1, w, rail, c) {
    const a = [x0, y0, z0], b = [x1, y1, z1], l = Math.hypot(x1 - x0, y1 - y0) || 1, s = [-(y1 - y0) / l, (x1 - x0) / l], n = rail ? 3 : Math.max(2, Math.round(w / 0.3)); for (let i = 0; i < n; i++) { const o = (i + 0.5) / n * w - w / 2, k = [s[0] * o, s[1] * o]; K.beam('timber', [a[0] + k[0], a[1] + k[1], a[2] - 0.04], [b[0] + k[0], b[1] + k[1], b[2] - 0.04], w / n - 0.03, [REED, WOOD, REED][i % 3], 0.08); }
    const m = Math.floor(l / 1.6); for (let i = 1; i < m; i++) { const p = K.hang(a, b, i / m, 0); K.quad('timber', [p[0] - s[0] * w / 2, p[1] - s[1] * w / 2, p[2] - 0.1], [p[0] + s[0] * w / 2, p[1] + s[1] * w / 2, p[2] - 0.1], [p[0] + s[0] * w / 2, p[1] + s[1] * w / 2, p[2] - 0.2], [p[0] - s[0] * w / 2, p[1] - s[1] * w / 2, p[2] - 0.2], DARK); }
    if (!rail) return; const q = Math.max(2, Math.round(l / 3.2)); for (const e of [-1, 1]) { const o = [s[0] * e * (w / 2 + 0.03), s[1] * e * (w / 2 + 0.03)]; let was = null; for (let i = 0; i <= q; i++) { const p = K.hang(a, b, Math.min(0.3, 1 / l) + (1 - 2 * Math.min(0.3, 1 / l)) * i / q, 0), t = [p[0] + o[0], p[1] + o[1], p[2] + 0.9]; K.beam('timber', [t[0], t[1], p[2] - 0.15], t, 0.07, WOOD); if (was) { K.rope(was, t, 0.06, 0.05); K.quad('timber', [was[0], was[1], was[2] - 0.28], [t[0], t[1], t[2] - 0.28], [t[0], t[1], t[2] - 0.04], [was[0], was[1], was[2] - 0.04], WOOD); if (c >= 0 && i % 2) K.quad('cloth', [was[0] + o[0] * 0.1, was[1] + o[1] * 0.1, was[2] - 0.05], [t[0] + o[0] * 0.1, t[1] + o[1] * 0.1, t[2] - 0.05], [t[0], t[1], t[2] - 0.8], [was[0], was[1], was[2] - 0.8], dye(c)); } was = t; } }
  },
  // a floor of boards on a roof: its middle, size, height, its four props down to the roof (how long)
  deck(K, x, y, a, w, d, z, down) { K.box('timber', x, y, z - 0.12, w, d, 0.12, REED, a, 'ewnstb'); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = at2(x, y, a, i * (w / 2 - 0.1), j * (d / 2 - 0.1)); K.beam('timber', [...p, z - down], [...p, z - 0.1], 0.1, DARK); } },
  // a room built over a lane from house to house: the lane's middle, a across it, long (across), wide (along), z of its floor
  over(K, x, y, a, l, w, z, c1, wall) {
    K.box('timber', x, y, z - 0.22, l, w, 0.22, DARK, a, 'ewnsb'); K.box(wall ? 'lime' : 'mud', x, y, z, l, w - 0.2, 2.3, wall ? LIME : MUD, a, 'ns'); const e = (u, v, t) => [...at2(x, y, a, u, v), z + t];
    for (const s of [-1, 1]) { const v = s * (w / 2 - 0.08); for (let i = 0; i < 3; i++) { const u = (i - 1) * l / 3.4; K.quad('timber', e(u - 0.42, v, 0.75), e(u + 0.42, v, 0.75), e(u + 0.42, v, 1.65), e(u - 0.42, v, 1.65), DARK.map((q) => q * 0.5)); for (const t of [0.7, 1.7]) K.beam('timber', e(u - 0.55, v + s * 0.03, t), e(u + 0.55, v + s * 0.03, t), 0.09, WOOD); } K.quad('cloth', e(-0.5, v + s * 0.06, 0.62), e(0.5, v + s * 0.06, 0.62), e(0.5, v + s * 0.16, -0.7), e(-0.5, v + s * 0.16, -0.7), dye(c1)); K.beam('timber', e(-l / 2, v, 2.3), e(l / 2, v, 2.3), 0.16, WOOD);
      for (const q of [-1, 1]) K.beam('timber', e(q * l / 2, s * (w / 2 - 0.15), -2), e(q * (l / 2 - 1.7), s * (w / 2 - 0.15), -0.2), 0.14, WOOD); K.quad('thatch', e(-l / 2 - 0.3, s * (w / 2 + 0.55), 2.15), e(l / 2 + 0.3, s * (w / 2 + 0.55), 2.15), e(l / 2 + 0.3, 0, 3.9), e(-l / 2 - 0.3, 0, 3.9), REED, 1); }
    for (const s of [-1, 1]) K.quad('mud', e(s * l / 2, -w / 2, 2.2), e(s * l / 2, w / 2, 2.2), e(s * l / 2, 0, 3.85), null, MUD);
  },
  // a potter's kiln: x, y, a its mouth, size
  kiln(K, x, y, a, r) {
    const g = K.high(x, y), n = 9, prof = [[1, -0.2], [1.02, 0.5], [0.9, 1.05], [0.62, 1.6], [0.3, 1.95], [0.26, 2.35]]; for (let j = 1; j < prof.length; j++) for (let i = 0; i < n; i++) { const p = (q, k) => { const t = a - TAU / 4 + (k - 0.5) / n * TAU, [s, z] = prof[q]; return [x + Math.cos(t) * s * r, y + Math.sin(t) * s * r, g + z * r * 0.85]; }, soot = j > 3 ? 0.4 : j > 2 ? 0.62 : 0.9; K.quad('brick', p(j - 1, i), p(j - 1, i + 1), p(j, i + 1), p(j, i), [0.95 * soot, 0.6 * soot, 0.45 * soot]); }
    const f = (u, v, z) => [...at2(x, y, a, u, v), g + z]; K.box('brick', ...at2(x, y, a, 0, -r * 1.02), g - 0.2, r * 1.1, r * 0.5, r * 0.75 + 0.2, BRICK, a); K.quad('cloth', f(-0.28 * r, -r * 1.29, 0.05), f(0.28 * r, -r * 1.29, 0.05), f(0.2 * r, -r * 1.29, 0.5 * r), f(-0.2 * r, -r * 1.29, 0.5 * r), [dye('ember', 1.1), dye('ember', 1.1), dye('black'), dye('black')]);
    K.solid.push([x, y, r * 1.12]); K.solid.push([...at2(x, y, a, 0, -r * 1.05), r * 0.55]); K.fires.push([...at2(x, y, a, 0, -r * 1.35), 0.35, 'hearth', 1]); K.smoke.push([x, y, g + 2.05 * r]);
  },
  // a smith's open shed against a wall: x, y the middle of its back, a its look
  forge(K, x, y, a, w, d, c) {
    const g = K.high(x, y), p = (u, v, z) => [...at2(x, y, a, u, v), g + z], hi = 3.5, lo = 2.6; for (const s of [-1, 1]) { const q = at2(x, y, a, s * (w / 2 - 0.1), -d + 0.1); K.beam('timber', [...q, K.high(...q) - 0.2], [...q, g + lo], 0.17, DARK); K.solid.push([...q, 0.17]); }
    K.quad('thatch', p(-w / 2 - 0.3, 0, hi), p(w / 2 + 0.3, 0, hi), p(w / 2 + 0.3, -d - 0.45, lo - 0.1), p(-w / 2 - 0.3, -d - 0.45, lo - 0.1), REED.map((k) => k * 0.5), 1); K.beam('timber', p(-w / 2 - 0.2, -d + 0.1, lo - 0.02), p(w / 2 + 0.2, -d + 0.1, lo - 0.02), 0.14, DARK);
    const h = at2(x, y, a, -w * 0.22, -0.75); K.box('brick', ...h, g - 0.15, 1.5, 1.1, 0.98, BRICK.map((k) => k * 0.5), a); K.box('cloth', ...h, g + 0.83, 1, 0.66, 0.06, dye('ember', 1.2), a, 't'); K.box('mud', ...at2(x, y, a, -w * 0.22, -0.4), g + 1.75, 1.2, 0.8, 2.6, MUD.map((k) => k * 0.42), a);
    const v = at2(x, y, a, w * 0.2, -1.5); K.box('timber', ...v, g - 0.1, 0.5, 0.5, 0.62, DARK, a); K.box('cloth', ...v, g + 0.52, 0.72, 0.26, 0.2, dye('black', 1.6), a); for (let i = 0; i < 4; i++) { const u = w * 0.05 + i * w * 0.11; K.quad('cloth', p(u, -0.05, 1.3), p(u + 0.12, -0.05, 1.3), p(u + 0.12, -0.05, 2.05 + (i % 2) * 0.2), p(u, -0.05, 2.05 + (i % 2) * 0.2), dye('ash', 1.2)); }
    K.quad('cloth', p(w / 2 + 0.05, -d + 0.1, lo - 0.15), p(w / 2 + 0.05, -d + 1.2, lo + 0.2), p(w / 2 + 0.05, -d + 1.2, lo - 0.9), p(w / 2 + 0.05, -d + 0.1, lo - 1), dye(c));
    K.solid.push([...h, 0.85]); K.solid.push([...v, 0.42]); K.fires.push([...h, 0.95, 'hearth', 1.1]); K.smoke.push([...at2(x, y, a, -w * 0.22, -0.4), g + 4.5]);
  },
  // a chariot wheel that leans on a wall: x, y its foot, a its look, r
  wheel(K, x, y, a, r, lean) {
    const g = K.high(x, y), n = 10, p = (t, s, o) => { const u = Math.cos(t) * s, z = Math.sin(t) * s + r; return [...at2(x, y, a, u, lean * z / (2 * r) + o), g + z]; }; for (let i = 0; i < n; i++) { const t0 = i / n * TAU, t1 = (i + 1) / n * TAU; K.quad('timber', p(t0, r, 0), p(t1, r, 0), p(t1, r * 0.84, 0), p(t0, r * 0.84, 0), WOOD); }
    for (let i = 0; i < 4; i++) { const t = i / 4 * Math.PI + 0.2, q = 0.045 / r; K.quad('timber', p(t - q, r * 0.88, -0.01), p(t + q, r * 0.88, -0.01), p(t + Math.PI - q, r * 0.88, -0.01), p(t + Math.PI + q, r * 0.88, -0.01), DARK); } for (let i = 0; i < 5; i++) K.quad('timber', p(i / 5 * TAU, r * 0.18, -0.03), p((i + 1) / 5 * TAU, r * 0.18, -0.03), p(0, 0, -0.13), null, WOOD);
  },
  // a boat keel up on two trestles
  boat(K, x, y, a, l, c) {
    const g = K.high(x, y), n = 6, z0 = 0.75, row = (k) => { const t = k / n * 2 - 1, w = 0.72 * Math.sqrt(Math.max(0, 1 - t * t * 0.96)), h = 0.62 - 0.2 * t * t; return [[-w, 0], [-w * 0.72, h * 0.72], [0, h], [w * 0.72, h * 0.72], [w, 0]].map(([v, z]) => [...at2(x, y, a, t * l / 2, v), g + z0 + z - 0.12 * t * t]); }; let was = row(0); for (let k = 1; k <= n; k++) { const r = row(k); for (let j = 1; j < 5; j++) K.quad('timber', was[j - 1], r[j - 1], r[j], was[j], j === 1 || j === 4 ? dye(c, 1.2) : [0.5, 0.42, 0.34]); was = r; }
    for (const s of [-1, 1]) { const u = s * l * 0.27; for (const v of [-0.55, 0.55]) K.beam('timber', [...at2(x, y, a, u, v), g - 0.1], [...at2(x, y, a, u, v * 0.7), g + z0 + 0.1], 0.1, DARK); K.beam('timber', [...at2(x, y, a, u, -0.7), g + z0], [...at2(x, y, a, u, 0.7), g + z0], 0.1, DARK); } K.solid.push([x, y, 0.8], [...at2(x, y, a, l * 0.3, 0), 0.75], [...at2(x, y, a, -l * 0.3, 0), 0.75]);
  },
  // a fishing net between two posts, with fish below it
  net(K, x, y, a, w, h) {
    const T = [-1, 1].map((s) => { const p = at2(x, y, a, s * w / 2, 0); K.solid.push([...p, 0.14]); K.post(...p, h + 0.2, 0.11); return p; }), z = K.high(x, y), at = (k, t) => { const p = [T[0][0] + (T[1][0] - T[0][0]) * k, T[0][1] + (T[1][1] - T[0][1]) * k], q = Math.sin(k * Math.PI); return [p[0], p[1], z + h - q * 0.35 - t * (h - 0.7 - 0.25 * q)]; }; K.rope(at(0, 0), at(1, 0), 0.02, 0.05); const n = 7; for (let i = 0; i < n; i++) for (const s of [0, 1]) { const u0 = (i + (s ? 1 : 0)) / n, u1 = (i + (s ? 0 : 1)) / n; for (const [t0, t1] of [[0, 0.5], [0.5, 1]]) { const A = at(u0, t0), B = at(u1, t1); K.quad('cloth', A, B, [B[0], B[1], B[2] + 0.05], [A[0], A[1], A[2] + 0.05], dye('raw', 0.7)); } }
    for (let i = 0; i < 6; i++) { const p = at((i + 0.7) / 6.6, 0); K.quad('cloth', [p[0], p[1], p[2] - 0.04], [p[0] + 0.07, p[1], p[2] - 0.2], [p[0], p[1], p[2] - 0.5], [p[0] - 0.07, p[1], p[2] - 0.2], dye('sky', 0.8)); }
  },
  // a fire altar of brick, open to the sky, under a canopy on four posts: size, dyes
  altar(K, x, y, a, s, c1, c2) {
    const g = K.high(x, y); [[1, 0.35], [0.74, 0.35], [0.5, 0.42]].reduce((z, [k, h]) => { K.box('brick', x, y, z, s * k, s * k, h, [0.95, 0.62, 0.45], a); return z + h; }, g - 0.05); K.box('cloth', x, y, g + 1.08, s * 0.3, s * 0.3, 0.05, dye('ember', 1.2), a, 't'); K.fires.push([x, y, 1.2, 'fire', 0.8]); K.smoke.push([x, y, g + 2.2]);
    const o = s * 0.85, h = 4.4, e = (i, j, z) => [...at2(x, y, a, i * o, j * o), g + z]; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { K.beam('timber', e(i, j, -0.3), e(i, j, h), 0.16, WOOD); K.solid.push([...at2(x, y, a, i * o, j * o), 0.18]); K.box('gold', ...at2(x, y, a, i * o, j * o), g + h, 0.16, 0.16, 0.3, [1, 1, 1], a + 0.78, 'ewns'); }
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let k = 0; k < 4; k++) { const [i, j] = C[k], [u, v] = C[(k + 1) % 4]; for (let q = 0; q < 4; q++) { const p = (f, m, z) => [...at2(x, y, a, (i + (u - i) * f) * o * m, (j + (v - j) * f) * o * m), g + z]; K.quad('cloth', p(q / 4, 1, h), p((q + 1) / 4, 1, h), p((q + 0.5) / 4, 1.03, h - 0.55), null, dye(q % 2 ? c1 : c2)); K.quad('cloth', p(q / 4, 1, h), p((q + 1) / 4, 1, h), p((q + 1) / 4, 0.42, h + 0.8), p(q / 4, 0.42, h + 0.8), dye(q % 2 ? c2 : c1)); } } K.solid.push([x, y, s * 0.62]);
  },
  // an open hall on posts: size, height of the eaves, its roof (0 thatch, 1 tiles), dye of its hangings (-1 none)
  hall(K, x, y, a, w, d, h, roof, c) {
    const g = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([i, j]) => K.high(...at2(x, y, a, i * w / 2, j * d / 2)))), p = (u, v, z) => [...at2(x, y, a, u, v), g + z]; K.box('brick', x, y, g - 0.6, w + 0.5, d + 0.5, 0.68, BRICK, a);
    const n = Math.max(2, Math.round(w / 3) + 1); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const u = -w / 2 + 0.3 + (w - 0.6) * i / (n - 1), q = at2(x, y, a, u, s * (d / 2 - 0.3)); K.beam('timber', [...q, g + 0.2], [...q, g + h], 0.2, WOOD); K.solid.push([...q, 0.2]); if (c >= 0 && i < n - 1 && s < 0) { const u1 = u + (w - 0.6) / (n - 1); K.quad('cloth', p(u, -d / 2 + 0.24, h - 0.05), p(u1, -d / 2 + 0.24, h - 0.05), p((u + u1) / 2, -d / 2 + 0.24, h - 0.75), null, dye(c)); } }
    const W = w / 2 + 0.8, D = d / 2 + 0.8, m = roof ? 'tile' : 'thatch', col = roof ? [1, 0.92, 0.85] : REED, t = h + d * 0.42, r = Math.max(0.2, w / 2 - d / 2); K.quad(m, p(-W, -D, h - 0.25), p(W, -D, h - 0.25), p(r, 0, t), p(-r, 0, t), col, 1); K.quad(m, p(W, D, h - 0.25), p(-W, D, h - 0.25), p(-r, 0, t), p(r, 0, t), col, 1); for (const s of [-1, 1]) K.quad(m, p(s * W, -D, h - 0.25), p(s * W, D, h - 0.25), p(s * r, 0, t), null, col, 1); K.beam('timber', p(-r - 0.2, 0, t + 0.05), p(r + 0.2, 0, t + 0.05), 0.2, DARK);
    K.solid.push([x, y, 0.1]);
  },
  // a tank with steps: size, a
  tank(K, x, y, a, w, d) {
    const g = K.high(x, y), ring = (o, i, zo, zi) => { const A = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let k = 0; k < 4; k++) { const [i0, j0] = A[k], [i1, j1] = A[(k + 1) % 4], q = (s, t, off, z) => [...at2(x, y, a, s * (w / 2 - off), t * (d / 2 - off)), g + z]; K.quad('stone', q(i0, j0, o, zo), q(i1, j1, o, zo), q(i1, j1, i, zi), q(i0, j0, i, zi), STONE.map((c) => c * (0.72 + 0.28 * (zo === zi)))); } };
    ring(-0.1, -0.1, -0.3, 0.5); ring(-0.1, 0.5, 0.5, 0.5); ring(0.5, 0.5, 0.5, 0.16); const c = dye('water', 1.3), e = (i, j) => [...at2(x, y, a, i * (w / 2 - 0.5), j * (d / 2 - 0.5)), g + 0.2]; K.quad('gold', e(-1, -1), e(1, -1), e(1, 1), e(-1, 1), [c[0] * 1.1, c[1] * 1.6, c[2] * 5]);
    for (let u = -w / 2 + 0.4; u <= w / 2; u += 1.2) for (const s of [-1, 1]) K.solid.push([...at2(x, y, a, Math.min(u, w / 2 - 0.2), s * (d / 2 - 0.2)), 0.7]); for (let v = -d / 2 + 0.8; v < d / 2; v += 1.2) for (const s of [-1, 1]) K.solid.push([...at2(x, y, a, s * (w / 2 - 0.2), v), 0.7]); K.solid.push([x, y, Math.min(w, d) / 2 - 0.4]);
  },
  // flat on the ground: brick paving (stone 1), or earth of another colour (soot, clay, dye) that fades at its edge.  Its squares lie on the ground's own (10 m, cut from south-west to north-east), so it lies on it everywhere
  floor(K, x, y, w, d, stone, r, g, b) {
    const F = stone ? 0 : 1.3, cuts = (lo, hi) => { const l = [lo]; if (F) l.push(lo + F); for (let v = Math.ceil((lo + F + 0.6) / 5) * 5; v < hi - F - 0.6; v += 5) l.push(v); if (F) l.push(hi - F); l.push(hi); return l; }, X = cuts(x - w / 2, x + w / 2), Y = cuts(y - d / 2, y + d / 2), n = X.length - 1, m = Y.length - 1;
    const P = (i, j) => [X[i], Y[j], K.high(X[i], Y[j]) + 0.015], C = (i, j) => { const k = stone ? 0.86 + 0.2 * noise(X[i], Y[j]) : 0.88 + 0.24 * noise(X[i] * 3, Y[j]); return !stone && (i === 0 || j === 0 || i === n || j === m) ? [0.96, 0.94, 0.9] : [r * k, g * k, b * k]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) K.flat(stone, P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), stone ? C(i, j) : [C(i, j), C(i + 1, j), C(i + 1, j + 1), C(i, j + 1)]);
  },
  // a stack of pots by a wall, tiles or bricks: n high
  pots(K, x, y, r, n) { const g = K.high(x, y); let z = g; for (let j = 0; j < n; j++) { const s = r * (1 - j * 0.12), m = 7, prof = [[0.55, 0], [1, 0.62], [0.52, 1.2], [0.64, 1.4]]; for (let q = 1; q < 4; q++) for (let i = 0; i < m; i++) { const p = (k, t) => [x + Math.cos(t / m * TAU) * prof[k][0] * s, y + Math.sin(t / m * TAU) * prof[k][0] * s, z + prof[k][1] * s]; K.quad('pot', p(q - 1, i), p(q - 1, i + 1), p(q, i + 1), p(q, i), [1, 0.86, 0.76]); } z += 1.35 * s; } K.solid.push([x, y, r * 0.9]); },
  // the king's upper hall of timber on the palace's roof: three floors, each smaller
  spire(K, x, y, z, w, d, c) {
    let W = w, D = d, t = z; for (let k = 0; k < 3; k++) { const h = 3.1 - k * 0.35; K.box('lime', x, y, t - (k ? 0.1 : 0.8), W, D, h + (k ? 0.1 : 0.8), LIME, 0, 'ewns'); K.box('ochre', x, y, t, W + 0.06, D + 0.06, 0.55, [0.95, 0.42, 0.3], 0, 'ewns'); for (const s of [-1, 1]) { const n = Math.round(W / 2.4); for (let i = 0; i < n; i++) { const u = x - W / 2 + (i + 0.5) * W / n; K.quad('timber', [u - 0.45, y + s * (D / 2 + 0.05), t + 0.9], [u + 0.45, y + s * (D / 2 + 0.05), t + 0.9], [u + 0.45, y + s * (D / 2 + 0.05), t + 2.2], [u - 0.45, y + s * (D / 2 + 0.05), t + 2.2], DARK.map((q) => q * 0.5)); } for (let i = 0; i <= n; i++) { const u = x - W / 2 + i * W / n; K.beam('timber', [u, y + s * (D / 2 + 0.7), t], [u, y + s * (D / 2 + 0.7), t + h], 0.2, WOOD); } K.beam('timber', [x - W / 2 - 0.7, y + s * (D / 2 + 0.7), t + 0.85], [x + W / 2 + 0.7, y + s * (D / 2 + 0.7), t + 0.85], 0.12, dye(c)); }
      const O = 1.5, T = t + h, H = 1.5 - k * 0.1, nW = W * 0.72, nD = D * 0.7, up = k === 2, tw = up ? nW * 0.5 : nW / 2 + 0.1, td = up ? 0.05 : nD / 2 + 0.1, A = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let q = 0; q < 4; q++) { const [i, j] = A[q], [u, v] = A[(q + 1) % 4]; K.quad('tile', [x + i * (W / 2 + O), y + j * (D / 2 + O), T - 0.35], [x + u * (W / 2 + O), y + v * (D / 2 + O), T - 0.35], [x + u * tw, y + v * td, T + H + (up ? 0.9 : 0)], [x + i * tw, y + j * td, T + H + (up ? 0.9 : 0)], [1, 0.9, 0.82], 1); }
      t = T + H - 0.15; W = nW; D = nD; } const top = t + 1; for (const s of [-1, 0, 1]) { K.box('gold', x + s * W * 0.4, y, top - 0.3, 0.42, 0.42, 0.7, [1, 1, 1], 0.78, 'ewns'); K.box('gold', x + s * W * 0.4, y, top + 0.4, 0.16, 0.16, 1.1, [1, 1, 1], 0.78, 'ewns'); } K.beam('timber', [x, y, top], [x, y, top + 5.4], 0.12, DARK); K.sheet([0, 1, 2, 3].map((i) => [[x + i * 0.95, y + 0.2 * Math.sin(i), top + 5.3 - i * 0.12], [x + i * 0.9, y + 0.25 * Math.sin(i + 1), top + 3.6 + i * 0.1]]), (i) => dye(i % 2 ? 'gold' : 'red'));
  },
};
// the signs of the crafts, on a board 1.5 x 1.2 m: p(across, up) from its middle
const disc = (K, p, x, y, r, c, n = 8) => { for (let i = 0; i < n; i++) K.quad('cloth', p(x, y), p(x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r), p(x + Math.cos((i + 1) / n * TAU) * r, y + Math.sin((i + 1) / n * TAU) * r), null, c); }, bar = (K, p, x0, y0, x1, y1, w, c) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, s = [-(y1 - y0) / l * w / 2, (x1 - x0) / l * w / 2]; K.quad('cloth', p(x0 - s[0], y0 - s[1]), p(x1 - s[0], y1 - s[1]), p(x1 + s[0], y1 + s[1]), p(x0 + s[0], y0 + s[1]), c); };
export const SIGN = {
  pot(K, p) { const c = dye('clay', 1.5); disc(K, p, 0, -0.1, 0.34, c); bar(K, p, 0, 0.1, 0, 0.36, 0.26, c); bar(K, p, -0.24, 0.38, 0.24, 0.38, 0.1, c); },
  hammer(K, p) { const c = dye('white', 0.8); bar(K, p, -0.3, -0.38, 0.16, 0.2, 0.11, dye('gold')); bar(K, p, -0.06, 0.38, 0.42, 0.0, 0.26, c); },
  wheel(K, p) { const c = dye('gold'); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU; bar(K, p, Math.cos(a) * 0.4, Math.sin(a) * 0.4, Math.cos(b) * 0.4, Math.sin(b) * 0.4, 0.1, c); } for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI; bar(K, p, -Math.cos(a) * 0.4, -Math.sin(a) * 0.4, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.06, c); } },
  cloth(K, p, c1, c2) { for (let i = 0; i < 5; i++) bar(K, p, -0.5 + i * 0.25, 0.34, -0.5 + i * 0.25, -0.34 - (i % 2) * 0.1, 0.24, i % 2 ? c1 : c2); },
  fish(K, p) { const c = dye('sky', 1.3); disc(K, p, -0.08, 0, 0.26, c, 6); K.quad('cloth', p(0.1, 0), p(0.5, 0.26), p(0.5, -0.26), null, c); disc(K, p, -0.2, 0.05, 0.05, dye('black'), 4); },
  fire(K, p) { K.quad('cloth', p(-0.3, -0.36), p(0.3, -0.36), p(0.06, 0.42), null, dye('saffron', 1.2)); K.quad('cloth', p(-0.15, -0.36), p(0.2, -0.36), p(-0.05, 0.14), null, dye('turmeric', 1.2)); },
  cow(K, p) { const c = dye('white'); disc(K, p, 0, -0.08, 0.26, c); bar(K, p, -0.2, 0.08, -0.42, 0.4, 0.09, dye('gold')); bar(K, p, 0.2, 0.08, 0.42, 0.4, 0.09, dye('gold')); disc(K, p, -0.09, 0, 0.04, dye('black'), 4); disc(K, p, 0.09, 0, 0.04, dye('black'), 4); },
  dice(K, p) { const c = dye('white'); bar(K, p, -0.42, 0, -0.04, 0, 0.36, c); bar(K, p, 0.08, 0.05, 0.46, 0.05, 0.36, c); for (const [x, y] of [[-0.32, 0.08], [-0.14, -0.08], [0.27, 0.05], [0.16, 0.15], [0.38, -0.05]]) disc(K, p, x, y, 0.045, dye('red'), 5); },
  spear(K, p) { for (const s of [-1, 1]) { bar(K, p, -0.42 * s, -0.42, 0.26 * s, 0.24, 0.07, dye('gold')); K.quad('cloth', p(0.18 * s, 0.26), p(0.3 * s, 0.16), p(0.46 * s, 0.46), null, dye('white')); } disc(K, p, 0, -0.05, 0.2, dye('red')); },
  lotus(K, p) { for (let i = -2; i <= 2; i++) { const a = i * 0.5; K.quad('cloth', p(0, -0.3), p(Math.sin(a - 0.24) * 0.34, -0.3 + Math.cos(a - 0.24) * 0.4), p(Math.sin(a) * 0.62, -0.3 + Math.cos(a) * 0.72), p(Math.sin(a + 0.24) * 0.34, -0.3 + Math.cos(a + 0.24) * 0.4), i % 2 ? dye('white') : dye('rose', 1.3)); } },
};
