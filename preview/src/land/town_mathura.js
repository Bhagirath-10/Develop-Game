// Mathura on the Yamuna, the town of the cowherds and of Kamsa (plan 27, 5.6): a low wall of ochre clay, crooked lanes the cows made, thatch, pens and hay, the butter
// market, the wrestlers' ring before Kamsa's dark hall, and by the river side long houses on posts.
const lerp = (a, b, t) => a + (b - a) * t;
const lane = (r, x, y) => {
  const far = Math.hypot(x, y), t = r(), a = r(), b = r();
  if (t < (far > 230 ? 0.36 : 0.08)) return { k: 'garden', w: lerp(8, 18, a) }; if (t < (far > 230 ? 0.44 : 0.14)) return { k: 'gap', w: lerp(1.5, 5, a) };
  if (t < (far > 230 ? 0.5 : 0.3)) return { k: 'court', w: lerp(13, 17, a), d: lerp(13, 16, b), house: { k: a < 0.5 ? 'thatch' : 'flat', w: 7.4, d: 5.2, h: 4 }, shed: { k: 'thatch', w: 3.6, d: 2.8, h: 2.9 } };
  return t < 0.76 ? { k: 'thatch', w: lerp(5, 6.6, a), d: lerp(4.8, 6, b), h: lerp(3.5, 4.4, r()) } : t < 0.9 ? { k: 'flat', w: lerp(6, 8, a), d: lerp(5.6, 7, b), h: lerp(3.4, 4.2, r()) } : { k: 'tall', w: lerp(6, 7.4, a), d: lerp(5.6, 6.8, b), h: lerp(6, 7, r()) };
};
const main = (r) => { const t = r(), a = r(), b = r(); return t < 0.4 ? { k: 'tall', w: lerp(6, 8, a), d: lerp(6, 7.4, b), h: lerp(6.2, 7.4, r()) } : t < 0.72 ? { k: 'flat', w: lerp(6.4, 8.6, a), d: lerp(6, 7.4, b), h: lerp(3.8, 4.6, r()) } : t < 0.95 ? { k: 'thatch', w: lerp(5.6, 6.8, a), d: lerp(5.2, 6, b), h: lerp(4, 4.6, r()) } : { k: 'gap', w: 2.2 }; };
const front = (T, q, rot, h, r, l) => { if (r() > 0.2 || l.w < 5) return; const c = Math.cos(rot), s = Math.sin(rot), a = (r() < 0.5 ? -1 : 1) * h.w * 0.34, b = h.d / 2 + 0.85, x = q[0] + a * c + b * s, y = q[1] + a * s - b * c; if (T.spots.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[3] + 1)) return; T.prop(r() < 0.5 ? 'jars' : 'hay', x, y, rot, 1.5, 1.3, 1.3, { solid: true, see: true }); };

export const MATHURA = {
  look: { flat: 'm_flat', tall: 'm_tall', thatch: 'm_thatch', wall: 'm_wall', tower: 'm_tower', merlon: 'm_merlon', gatehouse: 'm_gatehouse', stall: 'm_stall', yard: 'm_yard' },
  wall: { h: 6.5, tower: 9, towerUp: 2.2, every: 86 }, earth: [0.36, 0.27, 0.16], side: 'lane',
  styles: { lane: { pick: lane, front, washing: true, yard: 1.7, open: 0.3 }, main: { pick: main, front, open: 0.12, yard: 1.9 } },
  backs: { step: 8.5, jit: 0.5, kinds: [['thatch', 5.4, 3.8, 4.8], ['thatch', 4.4, 3.4, 4], ['flat', 5.4, 3.6, 4.6]] },
  trees: [[-24, 24, 1, 1.3], [92, -62, 1, 1.1], [-120, -48, 0, 1], [40, 66, 0, 0.9], [-170, -130, 1, 1.1], [-190, 40, 0, 1], [140, -190, 1, 1.1], [-70, 210, 0, 1.1], [170, 230, 0, 1.1], [-220, 220, 2, 1.1], [30, -190, 0, 1], [220, 120, 7, 1], [226, 60, 7, 1.1], [232, -40, 7, 1], [228, -110, 7, 1.1], [236, 180, 7, 1]],
  make(T) {
    const e = T.S - 18;
    // the crooked square with its well and fig; the butter market; the ring of the wrestlers before the king's hall
    T.square(-32, -26, 26, 30); T.square(-20, -34, 32, 20); T.round(72, -44, 19); T.round(118, 62, 21); T.round(-100, 100, 12);
    T.court(66, 92, 168, 178, 4.5, [[0, 0, 9], [3, 10, 5]]); T.put('palace_m', 117, 138, 0, 62, 16, 44); T.prop('ring', 118, 62, 0, 22, 1.2, 22);
    T.street([[0, T.S], [0, 30]], 11, 'main'); T.street([[0, -30], [0, -T.S]], 9.5, 'main'); T.street([[-T.S, 0], [-32, 0]], 10, 'main'); T.street([[32, 0], [T.S, 0]], 11, 'main');
    T.street([[26, -20], [56, -38]], 9, 'main'); T.street([[88, -36], [100, -18], [104, 0]], 7, 'main'); T.street([[104, 0], [112, 44]], 9, 'main'); T.street([[118, 78], [117, 96]], 10, null);
    T.corners(-32, -26, 26, 30, 'tall', 7, 6.8); T.corners(-20, -34, 32, 20, 'tall', 7, 6.6); T.edge([[[-32, 30], [-7, 30]], [[7, 30], [26, 30]], [[32, 20], [32, 7]], [[32, -7], [32, -16]], [[32, -34], [6, -34]], [[-6, -34], [-20, -34]], [[-32, -26], [-32, -6]]], 'main', 1); T.edge([[[88, -64], [56, -64]], [[92, -44], [92, -62]], [[58, -24], [80, -24]]], 'main', 20);
    // the river side: a broad way along the east wall, the boatmen's houses on their posts
    T.street([[236, -e], [238, -120], [246, 0], [240, 130], [236, e]], 11, null); for (let y = -232; y < 250; y += 17) { if (Math.abs(y) < 22) continue; const x = 262 + Math.sin(y * 0.05) * 3; if (T.free(x, y, -Math.PI / 2, 7.4, 5.4)) { T.put('posthouse', x, y, -Math.PI / 2, 12, 8, 8.4); T.G.put(x, y, 0, 6.6, 8.2); } }
    // the way under the wall, and the lanes of the cows
    T.street([[e - 4, e], [-e, e], [-e, -e], [e - 4, -e]], 8, 'lane', { only: 1 });
    T.street([[-32, 14], [-70, 34], [-98, 74], [-100, 100], [-128, 138], [-196, 160], [-e, 176]], 6.4, 'main'); T.street([[-20, -34], [-52, -76], [-110, -98], [-160, -156], [-168, -e]], 6.4, 'main');
    T.quarter(-e, 0, 0, 150, 5, 3, { jit: 11, w: 4.4, skip: 0.3 }); T.quarter(-e, 150, 0, e, 5, 3, { jit: 11, w: 4.4, skip: 0.35 }); T.quarter(0, 0, 66, 178, 2, 4, { jit: 6, w: 4.2 }); T.quarter(0, 178, 236, e, 5, 2, { jit: 9, w: 4.6 }); T.quarter(168, 0, 238, 178, 1, 4, { jit: 4, w: 4.6 });
    T.quarter(-e, -140, 0, 0, 6, 3, { jit: 11, w: 4.4, skip: 0.3 }); T.quarter(-e, -e, 0, -140, 5, 3, { jit: 11, w: 4.4, skip: 0.35 }); T.quarter(0, -130, 238, -14, 5, 3, { jit: 8, w: 4.4, skip: 0.3 }); T.quarter(0, -e, 238, -130, 5, 3, { jit: 11, w: 4.6, skip: 0.35 });
    // the pens: a ring of wattle, hay in it
    this.pens = [[-150, 60], [-214, 100], [-60, 160], [-168, 214], [-214, -60], [-84, -176], [-226, -210], [66, -214], [184, -92], [44, 226]]; for (const [x, y] of this.pens) T.round(x, y, 12);
    T.put('well', -12, 14, 0, 2.4, 1.1, 2.4, { see: true }); T.prop('treeseat', -24, 24, 0, 5, 0.5, 5, { solid: true, see: true });
  },
  stalls(T) {
    for (const [x, y] of this.pens) { const g = T.r() * 6.28; for (let i = 0; i < 11; i++) { const a = g + (i + 1) / 12 * Math.PI * 2, X = x + Math.cos(a) * 9.4, Y = y + Math.sin(a) * 9.4; if (T.free(X, Y, a + Math.PI / 2, 2.4, 0.3)) T.prop('yard', X, Y, a + Math.PI / 2, 4.95, 1.25, 0.34, { solid: true, see: true }); } T.prop('hay', x + 2, y + 1, g, 3.2, 2.8, 3.2, { solid: true, see: true }); T.prop('hay', x - 3.4, y - 2.4, g, 2.6, 2.2, 2.6, { solid: true, see: true }); }
    // the butter market: a ring of stalls, jars beside them; some more along the square
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.26, x = 72 + Math.cos(a) * 14.5, y = -44 + Math.sin(a) * 14.5; if (i % 4 === 3) { T.prop('jars', x, y, a, 2, 1.4, 2, { solid: true, see: true }); continue; } T.put('stall', x, y, a + Math.PI * 1.5, 3.8, 2.5, 2.5, { see: true, roof: 2.1 }); }
    for (const x of [-26, -20.4]) T.put('stall', x, -22, Math.PI, 3.8, 2.5, 2.5, { see: true, roof: 2.1 }); for (const y of [14, 8]) T.put('stall', 28, y, -Math.PI / 2, 3.8, 2.5, 2.5, { see: true, roof: 2.1 });
  },
  // who is where (town_life.js): the well and the fig of the square, its cows; the butter market; the wrestlers; the pens; Kamsa's gate and yard; the boatmen
  life(T) {
    const PI = Math.PI, W = -PI / 2, E = PI / 2;
    T.prop('paveflags', 3, -3, 0, 21, 0.03, 21); T.scene('wellside', -12, 14, 0); T.scene('tree', -24, 24, 2.3); T.scene('story', 15, 25.5, 0.35); T.scene('shade', 26.6, -26, -2.2, { ware: 'matpots', ware2: 'mat' }); T.herd(-17, -9, 5, ['cow', 'cow', 'calf']); T.scene('bench', -27.6, 8.6, E); T.scene('watch', 21, -14);
    T.scene('churn', 70, -41, 0.4); T.scene('churn', 75.5, -47, 2.6); T.scene('shade', 67, -48.4, 0.9, { cloth: 'shadegold', ware: 'matpots', ware2: 'matpots' });
    T.scene('wrestlers', 118, 62, 0); T.scene('guards', 117, 89.4, 0, { w: 6 }); T.scene('court', 96, 112, 0.4); T.scene('guards', 117, 113.5, 0, { w: 5 }); T.scene('watch', 136, 104); T.scene('ladies', 152, 118, -0.6); T.scene('smith', 26.6, -8.6, W);
    for (const [i, [x, y]] of this.pens.entries()) { T.herd(x + 1.4, y - 3.8, 3.3, i % 3 === 2 ? ['goat', 'goat', 'goat', 'goat'] : ['cow', 'cow', 'cow', 'calf'], i % 3 === 2 ? 'town_goats' : 'town_cattle'); T.scene('herdsmen', x, y, 0); }
    // (a east, z south)
    T.scene('porter', 0, 0, 0, { way: [[-30, -2], [-6, -1], [30, 0], [60, -1], [30, 0], [-6, -1]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[1, 32], [0, 6], [1, -28], [0, 6]], load: null }); T.scene('porter', 0, 0, 0, { way: [[2, -36], [2, -70], [2, -110], [2, -70]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[-2, 40], [-2, 80], [-2, 130], [-2, 80]] });
    T.scene('porter', 0, 0, 0, { way: [[72, 33.6], [82.4, 44], [72, 54.4], [61.6, 44]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[240, -60], [244, 0], [240, 70], [244, 0]] }); T.scene('porter', 0, 0, 0, { way: [[243, 90], [240, 130], [237, 180], [240, 130]], who: 'woman' });
    for (const k of [[0, -1, 0], [1, 0, E], [0, 1, PI], [-1, 0, W]]) T.scene('guards', k[0] * (T.S - 13), k[1] * (T.S - 13), k[2], { w: 5.6 });
  },
  after(T) {
    T.clutter(-32, -26, 26, 30, 7); T.clutter(98, 40, 138, 84, 5, ['jars', 'logs']); T.clutter(56, -62, 90, -26, 3, ['jars', 'hay']); T.clutter(66, 92, 168, 178, 8, ['jars', 'logs', 'cart']); T.clutter(-114, 86, -86, 114, 3);
  },
};
