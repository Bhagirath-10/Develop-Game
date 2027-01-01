// Dwaraka, the city by the sea (plan 27, 5.6): laid out like a chessboard, as the Harivamsa tells of it (2.58): squares of white houses under blue-green vaults and
// squares of low white houses in turn, palms, gardens with water; Sudharma, the hall of the Yadavas; Krishna's house and Balarama's; on the west the sea gate with its
// fire tower, the harbour street, and ships off the causeway (sea.js).
const lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
const high = (r) => { const t = r(), a = r(), b = r(); return t < 0.86 ? { k: 'tall', w: lerp(6.6, 8.4, a), d: lerp(6.6, 8, b), h: lerp(6.2, 7.6, r()) } : t < 0.94 ? { k: 'garden', w: lerp(6, 10, a) } : { k: 'gap', w: lerp(1.5, 3, a) }; };
const low = (r) => { const t = r(), a = r(), b = r(); return t < 0.62 ? { k: 'flat', w: lerp(7, 9.4, a), d: lerp(6.8, 8.4, b), h: lerp(3.9, 5, r()) } : t < 0.74 ? { k: 'court', w: lerp(14, 18, a), d: lerp(14, 17, b), house: { k: 'flat', w: 9, d: 6, h: 4.4 }, shed: { k: 'flat', w: 3.8, d: 3.2, h: 3.2 } } : t < 0.9 ? { k: 'garden', w: lerp(8, 14, a) } : { k: 'gap', w: lerp(1.5, 3, a) }; };
const hut = (r) => { const t = r(), a = r(), b = r(); return t < 0.66 ? { k: 'thatch', w: lerp(5.2, 6.4, a), d: lerp(5, 6, b), h: lerp(3.7, 4.4, r()) } : t < 0.84 ? { k: 'flat', w: lerp(6, 7.6, a), d: lerp(5.6, 6.6, b), h: lerp(3.6, 4.2, r()) } : { k: 'gap', w: lerp(3, 8, a) }; };
const front = (T, q, rot, h, r) => { if (r() > 0.07) return; const c = Math.cos(rot), s = Math.sin(rot), a = (r() < 0.5 ? -1 : 1) * h.w * 0.36, b = h.d / 2 + 0.8, x = q[0] + a * c + b * s, y = q[1] + a * s - b * c; if (T.spots.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[3] + 1)) return; T.prop(r() < 0.7 ? 'jars' : 'bales', x, y, rot, 1.5, 1.3, 1.3, { solid: true, see: true }); };
const STEP = 74, LINES = [-370, -296, -222, -148, -74, 0, 74, 148, 222, 296, 370];
// the squares that are something else than houses: [west line, south line, how many squares wide, how many deep]
const OWN = [[0, -74, 2, 1], [74, 74, 1, 2], [-148, 148, 1, 2], [-370, 0, 1, 1]], GARDENS = [[148, -222], [-222, -222], [-222, 74], [222, 148], [-74, -296], [74, 296]];
const sea = (h, deep) => 0.65 - deep - h;          // (how far over the town's ground a hull lies that is so deep in the water)

export const DWARAKA = {
  look: { flat: 'd_flat', tall: 'd_tall', thatch: 'd_thatch', wall: 'd_wall', tower: 'd_tower', merlon: 'd_merlon', gatehouse: 'd_gatehouse', stall: 'd_stall', yard: 'd_yard' },
  wall: { h: 9, tower: 11, towerUp: 2.6, every: 86, unit: 22 }, earth: [0.4, 0.32, 0.2], side: 'low', R: 780,
  styles: { high: { pick: high, front, yard: 2, open: 0.1 }, low: { pick: low, front, washing: true, yard: 2, open: 0.2 }, hut: { pick: hut, front, washing: true, yard: 1.6, open: 0.4 } },
  backs: { step: 12.5, jit: 0.03, keep: 0.55, kinds: [['flat', 6.4, 3.9, 5.6], ['flat', 5, 3.6, 5]] },
  trees: [[-290, 7.8, 7, 1], [-258, 7.8, 7, 1.1], [-234, -7.8, 7, 1], [-210, 7.8, 7, 1.1], [-186, -7.8, 7, 1.1], [-162, 7.8, 7, 1], [-134, -7.8, 7, 1.1], [-110, 7.8, 7, 1], [-86, -7.8, 7, 1.1], [-62, 7.8, 7, 1], [74, 7.8, 7, 1.1], [138, -7.8, 7, 1], [222, 7.8, 7, 1.1], [286, -7.8, 7, 1], [-24, 24, 7, 1.2], [24, 24, 7, 1.1], [-24, -24, 7, 1.1], [16, -60, 7, 1.2], [16, -16, 7, 1.1], [88, 96, 7, 1.1], [134, 96, 7, 1.2], [84, 164, 7, 1], [-138, 170, 7, 1.1], [-84, 164, 7, 1.2], [-138, 280, 7, 1], [-376, 30, 7, 1.1], [-376, -40, 7, 1.2], [-376, 150, 7, 1.1], [-376, -160, 7, 1.1], [-376, 260, 7, 1.2], [-376, -280, 7, 1], [134, 160, 0, 1], [-84, 284, 1, 1], [171, -168, 7, 1.2], [199, -202, 7, 1.1], [171, -202, 0, 1], [-199, -168, 7, 1.2], [-171, -202, 7, 1.1], [-171, -168, 7, 1], [-199, 128, 7, 1.2], [-171, 94, 7, 1.1], [-199, 94, 7, 1], [245, 202, 7, 1.2], [273, 168, 7, 1.1], [273, 202, 0, 1], [-51, -242, 7, 1.2], [-23, -276, 7, 1.1], [-51, -276, 7, 1], [97, 350, 7, 1.2], [125, 316, 7, 1.1], [125, 350, 7, 1]],
  make(T) {
    const S = T.S, own = (x, y) => OWN.some(([a, b, n, m]) => x > a && x < a + n * STEP && y > b && y < b + m * STEP), rest = (x, y) => own(x, y) || GARDENS.some(([a, b]) => x > a && x < a + STEP && y > b && y < b + STEP);
    // the board: streets straight as a line, broken only where a great house stands over them
    T.square(-31, -31, 31, 31);
    for (const v of LINES) { const w = v ? 7 : 13; if (v) for (const flip of [0, 1]) { let from = null; const cut = (a) => { if (from !== null && a > from) T.street(flip ? [[from, v], [a, v]] : [[v, from], [v, a]], w, null); from = null; }; for (let a = -370; a < 370; a += STEP) { const m = a + STEP / 2, in2 = flip ? own(m, v - 1) && own(m, v + 1) : own(v - 1, m) && own(v + 1, m); if (in2) cut(a); else if (from === null) from = a; } cut(flip ? 402 : 370); } }
    T.street([[0, S], [0, 0]], 13, null); T.street([[0, 0], [0, -S]], 13, null); T.street([[S, 0], [0, 0]], 13, null); T.street([[0, 0], [-S, 0]], 18, null);
    T.street([[402, -402], [402, 402], [-384, 402]], 10, null); T.street([[402, -402], [-384, -402]], 10, null); T.street([[-388, 402], [-388, -402]], 20, null);
    // the squares: high houses and low ones in turn
    const block = (x0, y0, x1, y1, side) => T.edge([[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]], side);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const x = LINES[i], y = LINES[j]; if (rest(x + 9, y + 9)) continue; const n = (a, side) => a + side * (a === 0 && side ? 6.6 : 3.6), west = x + STEP <= 0; block(n(x, 1), y === 0 && west ? 9.2 : n(y, 1), n(x + STEP, -1), y + STEP === 0 && west ? -9.2 : n(y + STEP, -1), (i + j) % 2 ? 'low' : 'high'); }
    // the rim of the board, under the wall
    for (const s of [1, -1]) for (let i = 0; i < 10; i++) { const x = LINES[i]; block(x + 3.6, s > 0 ? 373.6 : -396.8, x + STEP - 3.6, s > 0 ? 396.8 : -373.6, 'hut'); block(373.6, x + 3.6 + (x === 0 ? 3 : 0), 396.8, x + STEP - 3.6 - (x === -74 ? 3 : 0), 'hut'); }
    // the square in the middle
    T.edge([[[-31, 31], [-7, 31]], [[7, 31], [31, 31]], [[31, 31], [31, 7]], [[-31, -7], [-31, -31]], [[-31, -31], [-7, -31]]], 'high', 1); T.put('well', -14, 15, 0, 2.6, 1.2, 2.6, { see: true });
    // Sudharma, its door to the west, a garden court before it
    T.square(6.6, -70.4, 70.4, -6.6); T.square(77.6, -70.4, 144.4, -6.6); T.put('palace_d', 110, -38, -PI / 2, 58, 21, 50); for (const [x, y] of [[22, -40], [30, -20]]) T.prop('bed', x, y, PI / 2, 16, 0.6, 8, { solid: true, see: true }); T.put('kiosk', 140, -62, 0, 5, 5, 5, { see: true });
    // Krishna's house in its garden, Balarama's
    T.court(80, 80, 142, 218, 3.6, [[0, -11, 9], [3, -20, 6]]); T.put('palace_d', 109, 191, 0, 48, 16, 38); T.prop('pool', 122, 106, 0, 22, 0.7, 12, { solid: true, see: true }); T.prop('bed', 88, 106, 0, 10, 0.6, 16, { solid: true, see: true }); T.prop('bed', 128, 134, 0, 16, 0.6, 14, { solid: true, see: true }); T.put('kiosk', 134, 120, 0, 5, 5, 5, { see: true });
    T.court(-144, 154, -78, 292, 3.6, [[0, 0, 9], [1, 0, 6]]); T.put('palace_d', -111, 252, 0, 44, 15, 36); T.prop('bed', -130, 206, 0, 16, 0.6, 14, { solid: true, see: true }); T.prop('bed', -90, 180, 0, 10, 0.6, 14, { solid: true, see: true });
    // the chariot yard by the sea gate
    T.court(-366, 9.5, -300, 70, 3, [[0, 7, 12], [1, 14, 6]]); T.put('longshed', -355, 40, PI / 2, 46, 5, 9.4, { see: true }); T.put('longshed', -307, 28, -PI / 2, 30, 5, 9.4, { see: true }); T.prop('hay', -340, 62, 0, 3.4, 3, 3.4, { solid: true, see: true });
    // the gardens
    for (const [a, b] of GARDENS) { const x = a + STEP / 2, y = b + STEP / 2; T.square(a + 3.6, b + 3.6, a + STEP - 3.6, b + STEP - 3.6); T.prop('pool', x, y, 0, 24, 0.7, 24, { solid: true, see: true }); for (const [u, v] of [[-22, 0], [22, 0]]) T.prop('bed', x + u, y + v, 0, 10, 0.6, 40, { solid: true, see: true }); for (const v of [-21, 21]) T.put('kiosk', x, y + v, 0, 5.4, 5.4, 5.4, { see: true }); }
    // the harbour street: the fire on its tower, sheds for the cargo against the wall
    T.round(-406, 24, 6.4); T.put('firetower', -406, 24, 0, 10, 24, 10); for (const y of [-330, -270, -210, -150, -90, 90, 150, 210, 270, 330]) if (T.free(-411, y, PI / 2, 15, 3.2)) { T.put('longshed', -411.4, y, PI / 2, 30, 4.8, 7.4, { see: true }); T.G.put(-411.4, y, PI / 2, 15, 3.8); }
    // ships: two at the causeway, others off the beach; boats and nets on the sand
    const h = T.s.h ?? 3.75; for (const [x, y, a, L] of [[-616, -124, 0.43, 24], [-664, -62, 0.45, 22], [-586, -186, 1.5, 24], [-596, -262, 1.72, 22], [-690, -196, 0.9, 26], [-760, -90, 1.2, 25], [-640, -340, 0.2, 24]]) T.put('ship', x, y, a, L, L * 0.62, L * 0.33, { lift: sea(h, 2) });
    for (const [x, y, a] of [[-527, -150, 0.1], [-526, -196, -0.2], [-524, -236, 0.15], [-520, -300, 0], [-523, -120, 0.3]]) T.put('boat', x, y, a, 7, 2.2, 7, { see: true }); for (const [x, y] of [[-508, -138], [-506, -176], [-507, -216], [-504, -262]]) T.put('nets', x, y, PI / 2, 9, 2.3, 1, { see: true });
  },
  stalls(T) {
    // the market along the way from the sea gate to the middle
    for (let x = -290; x < -44; x += 12.4) for (const s of [1, -1]) if (T.clear(x, s * 7.4, 0, 2, 1.4) && LINES.every((v) => Math.abs(v - x) > 6)) T.put('stall', x, s * 7.4, s > 0 ? 0 : PI, 3.8, 2.6, 2.4, { see: true, roof: 2.2 });
    for (let i = 0, y = -344; y < 350; i++, y += 11.5) { const x = [-399.5, -381, -397.5, -382.5][i % 4], k = ['bales', 'jars', 'bales', 'hay', 'cart', 'jars', 'bales', 'logs'][i % 8], [w, h, d] = { bales: [2.8, 2.2, 2.6], jars: [2, 1.4, 2], hay: [2.4, 2.1, 2.4], cart: [3.4, 1.6, 1.9], logs: [3.4, 1, 1.3] }[k]; if (T.clear(x, y, 0, 2, 2) && Math.abs(y) > 12) T.prop(k, x, y, y * 0.7, w, h, d, { solid: true, see: true }); }
    // stalls round the square in the middle
    for (const [x, y, a] of [[-26, 14, -PI / 2], [-26, 20, -PI / 2], [-20, 26, PI], [-14, 26, PI], [26, 14, PI / 2], [26, 20, PI / 2], [14, 26, PI], [20, 26, PI], [-26, -14, -PI / 2], [-26, -20, -PI / 2], [-14, -26, 0], [-20, -26, 0]]) if (T.clear(x, y, a, 2, 1.4)) T.put('stall', x, y, a, 3.8, 2.6, 2.4, { see: true, roof: 2.2 });
  },
  // who is where (town_life.js): the square, Sudharma's court, the gardens of the great houses, the chariot yard, the harbour
  life(T) {
    const E = PI / 2, W = -PI / 2;
    T.scene('wellside', -14, 15, 0); T.scene('story', 11, -12, E); T.scene('shade', 14, 16, 0.4, { cloth: 'shadeblue', ware: 'matpots', ware2: 'mat' });
    T.scene('guards', 79, -38, W, { w: 9 }); T.scene('court', 38, -52, 0.5); T.scene('court', 44, -26, 2.2); T.scene('ladies', 108, 122, 0); T.scene('gardeners', 128, 125.6, 0); T.scene('guards', 109, 163, 0, { w: 8 }); T.scene('ladies', -98, 194, 0.4); T.scene('guards', -111, 230, 0, { w: 8 }); T.scene('play', -106, 172);
    T.scene('cartstop', -330, 26, 0); T.herd(-334, 46, 5, ['bullock', 'bullock', 'cow']); T.scene('smith', -331, 56, 0); T.scene('watch', -396, 34); T.scene('bench', -400, 12, W); T.scene('shade', -394, -34, E, { cloth: 'shadegold', ware: 'matpots', ware2: 'mat' }); T.scene('shade', -394, 66, E, { ware: 'mat', ware2: 'matpots' }); T.scene('grain', -396, -60, W, { lane: 1, to: [[8, 0], [14, 0]] });
    for (const [a, b] of GARDENS) { T.scene('bench', a + 15 + 10, b + 9, 0); T.scene('play', a + STEP - 10.5, b + 10.5); }
    T.scene('porter', 0, 0, 0, { way: [[-392, -20], [-389, -80], [-391, -140], [-389, -80]] }); T.scene('porter', 0, 0, 0, { way: [[-389, 20], [-391, 80], [-389, 140], [-391, 80]] }); T.scene('porter', 0, 0, 0, { way: [[-300, 2], [-200, -2], [-100, 2], [-200, -2]] }); T.scene('porter', 0, 0, 0, { way: [[-60, -3], [-20, -2], [30, 2], [90, 3], [30, 2], [-20, -2]], who: 'woman' });
    T.scene('porter', 0, 0, 0, { way: [[2, 40], [1, 90], [2, 140], [1, 90]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[-2, -40], [-1, -90], [-2, -140], [-1, -90]], load: null });
    for (const k of [[0, -1, 0], [1, 0, E], [0, 1, PI], [-1, 0, W]]) T.scene('guards', k[0] * (T.S - 13), k[1] * (T.S - 13), k[2], { w: 6 });
  },
  after(T) {
    T.clutter(-31, -31, 31, 31, 4, ['jars']); T.clutter(-366, 10, -300, 70, 5, ['cart', 'hay', 'jars']); T.clutter(6, -70, 70, -6, 3, ['jars']);
  },
};
