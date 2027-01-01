// Girivraja, Jarasandha's stronghold among five hills (plan 27, 5.6): walls of stones as big as carts, watch towers of stone, streets in rings about the wrestling pit,
// round houses, the hot spring and its channel; the prison of the captive kings in the north-west.
const lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
const lane = (r, x, y) => {
  const far = Math.hypot(x - 100, y - 100), t = r(), a = r(), b = r(), out = far > 300;
  if (t < (out ? 0.3 : 0.06)) return { k: 'garden', w: lerp(7, 15, a) }; if (t < (out ? 0.42 : 0.13)) return { k: 'gap', w: lerp(1.5, 5, a) };
  if (t < (out ? 0.52 : 0.24)) return { k: 'court', w: lerp(14, 17, a), d: lerp(14, 16, b), house: { k: 'thatch', w: 8.4, d: 5.6, h: 4.2 }, shed: { k: 'round', w: 3.8, d: 3.8, h: 3 } };
  return t < 0.58 ? { k: 'round', w: lerp(5.6, 7.4, a), d: lerp(5.6, 7.4, a), h: lerp(3.7, 4.6, r()) } : t < 0.8 ? { k: 'flat', w: lerp(6.4, 8.6, a), d: lerp(6.2, 7.6, b), h: lerp(3.6, 4.6, r()) } : t < 0.92 ? { k: 'thatch', w: lerp(6, 7.4, a), d: lerp(5.4, 6.4, b), h: lerp(3.9, 4.6, r()) } : { k: 'tall', w: lerp(6.8, 8, a), d: lerp(6.6, 7.6, b), h: lerp(6.2, 7.2, r()) };
};
const main = (r) => { const t = r(), a = r(), b = r(); return t < 0.46 ? { k: 'tall', w: lerp(7, 8.8, a), d: lerp(6.8, 8, b), h: lerp(6.4, 7.6, r()) } : t < 0.8 ? { k: 'flat', w: lerp(7.2, 9.4, a), d: lerp(6.8, 8, b), h: lerp(4, 5, r()) } : t < 0.93 ? { k: 'round', w: lerp(6.6, 7.8, a), d: lerp(6.6, 7.8, a), h: lerp(4.2, 4.9, r()) } : { k: 'gap', w: 2.6 }; };
const front = (T, q, rot, h, r, l) => { if (r() > 0.2 || l.w < 5) return; const c = Math.cos(rot), s = Math.sin(rot), a = (r() < 0.5 ? -1 : 1) * h.w * 0.38, b = h.d / 2 + 0.85, x = q[0] + a * c + b * s, y = q[1] + a * s - b * c; if (T.spots.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[3] + 1)) return; const k = r(); T.prop(k < 0.35 ? 'jars' : k < 0.7 ? 'hay' : 'logs', x, y, rot, 1.4, k < 0.7 ? 1.2 : 0.7, 1.2, { solid: true, see: true }); };
const PIT = [100, 100];
// what no street and no house may touch: the prison yard and its ways, the stable, the king's house, the spring
const KEEP = [[-230, 262, -168, 322], [106, -134, 194, -90], [58, 190, 142, 256], [-172, -142, -128, -98]];
const inside = (x, y, m = 0) => KEEP.some(([a, b, c, d]) => x > a - m && x < c + m && y > b - m && y < d + m);

export const GIRIVRAJA = {
  keep: [[-224, 270, -176, 322], [116, -124, 184, -96], [84, 84, 116, 116]],
  look: { flat: 'g_flat', tall: 'g_tall', thatch: 'g_thatch', round: 'g_round', wall: 'g_wall', tower: 'g_tower', merlon: 'g_merlon', gatehouse: 'g_gatehouse', stall: 'g_stall', yard: 'g_yard', canal: 'g_canal' },
  wall: { h: 9.5, tower: 12, towerUp: 5, every: 97, unit: 16 }, earth: [0.2, 0.165, 0.12], side: 'lane',
  styles: { lane: { pick: lane, front, washing: true, yard: 1.9, open: 0.24 }, main: { pick: main, front, open: 0.1, yard: 2.1 } },
  backs: { step: 9.5, jit: 0.6, keep: 0.62, kinds: [['round', 5, 3.5, 5], ['round', 4.2, 3.2, 4.2], ['thatch', 5.6, 3.8, 4.8]] },
  trees: [[-262, -7.2, 0, 0.9], [-182, 7.2, 1, 0.9], [7.2, -190, 0, 0.9], [7.2, -134, 0, 0.8], [118, 7.2, 0, 0.9], [214, -7.2, 1, 0.9], [-7.2, 142, 0, 0.9], [7.2, 242, 0, 1], [-16, 16, 1, 1.2], [134, 62, 0, 1.1], [62, 136, 0, 1], [-168, -104, 1, 1], [-240, 60, 0, 1.1], [240, -200, 0, 1.1], [-80, 230, 1, 1.1], [250, 240, 0, 1.1], [-260, -250, 1, 1.1], [-90, -260, 0, 1.1], [276, 60, 1, 1]],
  make(T) {
    const S = T.S, e = S - 22, C = PIT;
    // a line left out where it would run through what is to be kept free, or into the wall
    const run = (P, w, side) => { let l = []; const end = () => { if (l.length > 1) T.street(l, w, side); l = []; }; for (const p of P) { if (Math.abs(p[0]) > e - 9 || Math.abs(p[1]) > e - 9 || inside(p[0], p[1], w / 2 + 1)) end(); else l.push(p); } end(); };
    const ring = (r, w, side) => { const n = Math.max(20, Math.round((r * PI * 2) / 15)), P = []; for (let i = 0; i <= n; i++) { const a = (i / n) * PI * 2 + 0.2; P.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]); } run(P, w, side); };
    // the pit in its ring of stones; the crossing of the four great streets
    T.round(C[0], C[1], 38); T.square(-22, -22, 22, 22); for (const [a, b, c, d] of KEEP) T.square(a, b, c, d);
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) * PI / 6; if (i % 3 === 1) continue; T.put('menhir', C[0] + Math.cos(a) * 32, C[1] + Math.sin(a) * 32, a + PI / 2, 2.6 + (i % 2) * 0.7, 4.2 + (i * 5) % 3, 1.9); }
    T.street([[0, S], [0, 22]], 11, 'main'); T.street([[0, -22], [0, -S]], 11, 'main'); T.street([[-S, 0], [-22, 0]], 12, 'main'); T.street([[22, 0], [S, 0]], 11, 'main'); T.street([[16, 16], [74, 74]], 10, 'main');
    T.corners(-22, -22, 22, 22, 'tall', 7.6, 7); T.edge([[[-22, 7], [-22, 22]], [[-22, 22], [-6, 22]], [[22, -6], [22, -22]], [[22, -22], [6, -22]], [[-6, -22], [-22, -22]], [[-22, -22], [-22, -7]]], 'main', 60);
    // the rings: the first round the pit, the others further and further out, till the wall cuts them
    ring(44, 9, 'main'); ring(84, 8, 'main'); ring(124, 6.6, 'lane'); ring(164, 6, 'lane'); ring(206, 6, 'lane'); ring(250, 6.4, 'lane'); for (const r of [294, 338, 384, 430, 478]) ring(r, 6, 'lane');
    // the short lanes from ring to ring, like the spokes of a wheel, set off from one another
    for (const [r0, r1, n, o] of [[48, 80, 6, 0.3], [88, 121, 8, 0.1], [127, 161, 10, 0.3], [167, 203, 13, 0.1], [209, 247, 15, 0.2], [253, 291, 18, 0.05], [297, 335, 20, 0.12], [341, 381, 22, 0.03], [387, 427, 24, 0.1], [433, 475, 26, 0.02]]) for (let i = 0; i < n; i++) { const a = ((i + o) / n) * PI * 2, c = Math.cos(a), s = Math.sin(a), P = []; for (let k = 0; k <= 4; k++) { const r = r0 + ((r1 - r0) * k) / 4; P.push([C[0] + c * r, C[1] + s * r]); } run(P, 5, 'lane'); }
    T.street([[-e, -e], [e, -e], [e, e], [-e, e], [-e, -e]], 8, 'lane', { only: 1 });
    // ways to what stands apart: to the gate of the prison and round its yard, to the stable
    T.street([[0, 254], [-90, 252], [-199, 256], [-240, 256], [-240, 330], [-160, 330], [-160, 256]], 7, 'lane'); T.street([[90, -140], [204, -140], [204, -84], [96, -84], [96, -140]], 7, null);
    // the house of Jarasandha over the pit
    T.court(60, 192, 140, 254, 4.4, [[0, 0, 11], [3, -16, 6]]); T.put('palace_g', 100, 230, 0, 54, 18, 36);
    // round houses close the gaps about the crossing, so that one stands on a square there and not in a field
    for (const g of [15, 30, 60, 75, 105, 120, 150, 165, 195, 210, 240, 255, 285, 300, 330, 345]) { const a = g * PI / 180, r = 36, x = Math.sin(a) * r, y = Math.cos(a) * r, rot = Math.atan2(-Math.sin(a), Math.cos(a)); if (T.free(x, y, rot, 4.2, 4.2)) { T.put('round', x, y, rot, 6.8, 4.5, 6.8); T.G.put(x, y, rot, 4, 4); } }
    // the hot spring, its channel down to the washing place
    T.put('hotspring', -150, -120, 0, 11, 1.5, 11, { see: true }); for (let i = 0; i < 2; i++) T.prop('canal', -150 + i * 0.01, -134.6 - i * 0.01, 0, 2.2, 0.8, 0.1); T.prop('pool', -164, -132, 0, 9, 0.7, 12, { solid: true, see: true });
    T.put('well', 14, 12, 0, 2.6, 1.2, 2.6, { see: true }); T.prop('treeseat', -16, 16, 0, 5, 0.6, 5, { solid: true, see: true });
  },
  stalls(T) {
    for (const [x, y, a] of [[18.6, -10, 1.57], [18.6, -15, 1.57], [11, -18.6, 0], [-11, -18.6, 0], [-18.6, -11, -1.57]]) if (T.clear(x, y, a, 2, 1.4)) T.put('stall', x, y, a, 3.8, 2.5, 2.5, { see: true, roof: 2.1 });
    for (const [x, y] of [[-12.5, -11.5], [12.5, -11.5], [-12.5, 11.5]]) if (T.clear(x, y, 0, 1.4, 1.1)) T.put('menhir', x, y, 0.3 + x, 2.6, 5.2, 1.9);
  },
  // who is where (town_life.js): the crossing, the king's yard over the pit, the washing place; the pit and the prison stay as the missions want them
  life(T) {
    const E = PI / 2, W = -PI / 2;
    T.scene('wellside', 14, 12, E, { lane: 1 }); T.scene('tree', -16, 16, PI); T.scene('shade', 10, -5, -2.3, { ware: 'matpots', ware2: 'mat' }); T.scene('churn', -12.6, -7, 1); T.scene('watch', -9, 10);
    T.scene('guards', 100, 208, 0, { w: 9 }); T.scene('guards', 100, 189, 0, { w: 7 }); T.scene('court', 76, 202, 0.6); T.scene('smith', 128, 203, 0); T.scene('gardeners', -164, -140, 0); T.scene('ladies', -140, -106, 2.4);
    T.scene('bench', 65, 87, 1.92); T.scene('bench', 135, 87, -1.92); T.scene('shade', 63, 118, W, { cloth: 'shadegold', ware: 'mat', ware2: 'mat' }); T.scene('play', 60, 84); T.scene('cartstop', 132, 240, 0);
    T.scene('porter', 0, 0, 0, { way: [[-160, 1], [-90, -1], [-30, 1], [-90, -1]] }); T.scene('porter', 0, 0, 0, { way: [[1, 40], [-1, 90], [1, 160], [-1, 90]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[-1, -40], [1, -90], [-1, -150], [1, -90]] }); T.scene('porter', 0, 0, 0, { way: [[40, -1], [100, 1], [170, -1], [100, 1]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[24, -24], [44, -44], [62, -62], [44, -44]], load: null });
    for (const k of [[0, -1, 0], [1, 0, E], [0, 1, PI]]) T.scene('guards', k[0] * (T.S - 13), k[1] * (T.S - 13), k[2], { w: 5.4 });
  },
  after(T) {
    T.clutter(-24, -24, 24, 24, 5); T.clutter(62, 194, 138, 252, 6, ['jars', 'cart', 'logs']); T.clutter(-170, -140, -130, -100, 3, ['jars']); T.clutter(66, 66, 134, 134, 3, ['logs', 'jars']);
  },
};
