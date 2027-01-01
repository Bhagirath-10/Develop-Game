// Takshashila of the Gandharas (plan 27, 5.6): grey stone laced with beams, gables of slate, tall houses of wood over stone along the king's road that goes through it;
// on the north a terrace with the teachers' long hall and their yards under trees, stone steps up to it; in the south-east the horse market.
const lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI, line = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const lane = (r, x, y) => {
  const far = Math.hypot(x, y), t = r(), a = r(), b = r(), out = far > 230;
  if (t < (out ? 0.34 : 0.07)) return { k: 'garden', w: lerp(7, 15, a) }; if (t < (out ? 0.42 : 0.13)) return { k: 'gap', w: lerp(1.5, 5, a) };
  if (t < (out ? 0.54 : 0.28)) return { k: 'court', w: lerp(14, 18, a), d: lerp(14, 17, b), house: { k: 'flat', w: 9, d: 5.8, h: 4.2 }, shed: { k: 'thatch', w: 4, d: 3.2, h: 3 } };
  return t < 0.62 ? { k: 'flat', w: lerp(6.4, 8.6, a), d: lerp(6.2, 7.6, b), h: lerp(3.8, 4.8, r()) } : t < 0.8 ? { k: 'thatch', w: lerp(6, 7.6, a), d: lerp(5.6, 7, b), h: lerp(3.6, 4.4, r()) } : { k: 'tall', w: lerp(6.4, 7.8, a), d: lerp(6.4, 7.6, b), h: lerp(7, 8.4, r()) };
};
const main = (r) => { const t = r(), a = r(), b = r(); return t < 0.66 ? { k: 'tall', w: lerp(6.6, 8.2, a), d: lerp(6.8, 8, b), h: lerp(7.6, 9.2, r()) } : t < 0.93 ? { k: 'flat', w: lerp(7, 9, a), d: lerp(6.8, 8, b), h: lerp(4.2, 5, r()) } : { k: 'gap', w: 2.4 }; };
const front = (T, q, rot, h, r, l) => { if (r() > 0.13 || l.w < 5) return; const c = Math.cos(rot), s = Math.sin(rot), a = (r() < 0.5 ? -1 : 1) * h.w * 0.36, b = h.d / 2 + 0.85, x = q[0] + a * c + b * s, y = q[1] + a * s - b * c; if (T.spots.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[3] + 1)) return; T.prop(r() < 0.5 ? 'jars' : 'bales', x, y, rot, 1.5, 1.2, 1.3, { solid: true, see: true }); };
const UP = 4.6, Y0 = 84, Y1 = 122;

export const TAKSHASHILA = {
  look: { flat: 't_flat', tall: 't_tall', thatch: 't_thatch', wall: 't_wall', tower: 't_tower', merlon: 't_merlon', gatehouse: 't_gatehouse', stall: 't_stall', yard: 't_yard', terrace: 't_terrace' },
  wall: { h: 8, tower: 10, towerUp: 3, every: 75 }, earth: [0.23, 0.19, 0.14], side: 'lane',
  rise(x, y) { const m = Math.max(Math.abs(x), y); return m > 268 || y < Y0 ? 0 : UP * line(Y0, Y1, y) * (1 - line(222, 267, y)) * (1 - line(226, 262, Math.abs(x))); },
  styles: { lane: { pick: lane, front, washing: true, yard: 2, open: 0.22 }, main: { pick: main, front, open: 0.08, yard: 2 } },
  backs: { step: 9.8, jit: 0.25, keep: 0.7, kinds: [['flat', 6, 3.8, 5.4], ['thatch', 5.4, 3.6, 5], ['thatch', 4.6, 3.3, 4.4]] },
  trees: [[-234, 7.2, 0, 0.8], [-150, 7.2, 0, 0.8], [-94, -7.2, 1, 0.8], [7.2, -150, 0, 0.8], [-7.2, -94, 0, 0.8], [98, 7.2, 0, 0.8], [186, 7.2, 1, 0.8], [-18, 18, 1, 1.1], [-148, 150, 1, 1.2], [-112, 150, 1, 1.3], [-78, 150, 1, 1.2], [76, 150, 1, 1.2], [116, 150, 1, 1.2], [-190, 190, 0, 1.1], [176, 190, 0, 1.1], [180, -100, 0, 1], [-14, 132, 0, 1], [14, 132, 0, 1], [-14, 158, 0, 1.1], [14, 158, 0, 1.1], [-14, 184, 0, 1], [14, 184, 0, 1.1], [-170, -170, 0, 1.1], [60, -220, 0, 1.1], [-220, 40, 0, 1]],
  make(T) {
    const S = T.S, e = S - 19;
    T.square(-26, -26, 26, 26);
    T.street([[-S, 0], [-26, 0]], 12, 'main'); T.street([[26, 0], [S, 0]], 12, 'main'); T.street([[0, -26], [0, -S]], 10, 'main'); T.street([[0, 26], [0, Y0]], 11, 'main'); T.street([[0, Y0], [0, S]], 12, null);
    // the terrace: the long hall of the teachers and a second one, a yard with trees before each, the walls of the terrace along its foot
    T.square(-172, 126, -52, 214); T.square(48, 126, 142, 214);
    T.court(-166, 130, -56, 169, 2.4, [[0, 0, 10], [1, 0, 8], [3, 0, 6]]); T.put('palace_t', -111, 190, 0, 108, 18, 25); T.court(52, 130, 138, 169, 2.4, [[0, 0, 10], [3, 0, 8], [1, 0, 6]]); T.put('palace_t', 95, 190, 0, 78, 14, 22);
    for (const [x, y] of [[-148, 150], [-112, 150], [-78, 150], [76, 150], [116, 150]]) { T.prop('treeseat', x, y, 0, 5.4, 0.6, 5.4, { solid: true, see: true }); for (const [u, v, a] of [[0, -6.6, 0], [6.4, 0.5, PI / 2], [-6.4, 0.5, PI / 2]]) T.prop('seat', x + u, y + v, a, 3.2, 1.1, 1.3, { solid: true, see: true }); }
    for (let y = Y0 + 1; y < Y1; y += 3.1) T.prop('kerb', 0, y, 0, 11.4, 0.24, 0.55); for (const s of [-1, 1]) for (const y of [Y0 + 4, Y0 + 19, Y1 - 2]) T.put('banner', s * 6.6, y, 0, 1, 6, 1, { solid: false });
    T.street([[-111, 128], [-111, 110], [-60, 100], [-10, Y0 + 2]], 8, null); T.street([[95, 128], [95, 110], [60, 100], [10, Y0 + 2]], 8, null); T.street([[-52, 150], [48, 150]], 9, null); T.street([[-180, 118], [-180, 224], [150, 224], [150, 118]], 6.4, 'lane');
    for (let x = -236; x < 240; x += 9) if (T.free(x, Y0 - 3, 0, 4.3, 0.7)) { T.prop('terrace', x, Y0 - 3, 0, 9.1, 2.2, 1.2, { solid: true, see: true }); T.G.put(x, Y0 - 3, 0, 4.4, 0.7); }
    // the horse market: rails and troughs in rows, bales of wool, fodder
    T.square(96, -104, 190, -34); for (const [x, y] of [[114, -52], [114, -70], [114, -88], [140, -52], [140, -70], [140, -88], [166, -52], [166, -70]]) T.prop('rail', x, y, 0, 14, 1.3, 2, { solid: true, see: true }); for (const [x, y, a] of [[180, -88, 0.3], [184, -62, 1.2], [172, -96, 2], [103, -98, 0.6]]) T.prop('bales', x, y, a, 3, 2.4, 3, { solid: true, see: true }); T.put('longshed', 143, -100, PI, 40, 4.6, 7.4, { see: true });
    T.street([[143, 0], [143, -36]], 9, 'main'); T.street([[90, -24], [90, -110], [196, -110], [196, -24]], 6, 'main');
    // the lanes
    T.street([[-e, -e], [e, -e], [e, e], [-e, e], [-e, -e]], 8, 'lane', { only: 1 });
    T.quarter(-e, 0, 0, Y0 - 8, 6, 2, { jit: 6, w: 4.8, skip: 0.2 }); T.quarter(0, 0, e, Y0 - 8, 6, 2, { jit: 6, w: 4.8, skip: 0.2 }); T.quarter(-e, -140, 0, 0, 6, 3, { jit: 8, w: 4.8, skip: 0.25 }); T.quarter(-e, -e, 0, -140, 6, 3, { jit: 8, w: 4.8, skip: 0.3 }); T.quarter(0, -e, e, -112, 6, 4, { jit: 8, w: 4.8, skip: 0.3 }); T.quarter(0, -112, 90, 0, 2, 2, { jit: 6, w: 4.8, skip: 0.2 }); T.quarter(196, -112, e, 0, 2, 2, { jit: 5, w: 4.8 });
    T.quarter(-e, 100, -186, e, 2, 4, { jit: 5, w: 4.8, skip: 0.2 }); T.quarter(156, 100, e, e, 3, 4, { jit: 6, w: 4.8, skip: 0.2 }); T.quarter(-180, 228, 150, e, 8, 1, { jit: 2, w: 4.8, skip: 0.1 });
    T.corners(-26, -26, 26, 26, 'tall', 8, 8.6); T.edge([[[-26, 26], [-7, 26]], [[7, 26], [26, 26]], [[26, 26], [26, 7]], [[26, -7], [26, -26]], [[26, -26], [6, -26]], [[-6, -26], [-26, -26]], [[-26, -26], [-26, -7]], [[-26, 7], [-26, 26]]], 'main', 1);
    T.put('well', 15, 15, 0, 2.6, 1.2, 2.6, { see: true }); T.prop('treeseat', -18, 18, 0, 5, 0.6, 5, { solid: true, see: true });
  },
  stalls(T) {
    for (const [x, y, a] of [[20, -14, 1.57], [20, -19.5, 1.57], [-20, -14, -1.57], [-20, -19.5, -1.57], [14, -21, 0]]) if (T.clear(x, y, a, 2, 1.4)) T.put('stall', x, y, a, 3.8, 2.5, 2.5, { see: true, roof: 2.1 });
  },
  // who is where (town_life.js): the square, the teachers with their pupils under the trees, the horse market
  life(T) {
    const E = PI / 2, W = -PI / 2;
    T.scene('wellside', 15, 15, 0); T.scene('tree', -18, 18, 2.3); T.scene('story', 9, -12, E); T.scene('shade', -13, -12, 0.4, { cloth: 'shadegold', ware: 'mat', ware2: 'matpots' });
    for (const [x, y] of [[-148, 150], [-112, 150], [-78, 150], [76, 150], [116, 150]]) T.scene('lesson', x, y, 0); T.scene('guards', -111, 174, 0, { w: 9 }); T.scene('guards', 95, 176, 0, { w: 8 }); T.scene('court', -30, 144, 1.4); T.scene('bench', 30, 144, -0.6); T.scene('bench', -9.4, 170, E); T.scene('bench', 9.4, 146, W);
    T.scene('cartstop', 104, -44, 0); T.scene('court', 127, -61, 0.6); T.scene('court', 153, -79, 2); T.scene('shade', 184, -42, W, { ware: 'mat', ware2: 'mat' }); T.scene('smith', 176, -80, W); T.scene('herdsmen', 157, -48, 0);
    T.scene('porter', 0, 0, 0, { way: [[-200, 1], [-120, -1], [-40, 1], [-120, -1]] }); T.scene('porter', 0, 0, 0, { way: [[40, -1], [110, 1], [190, -1], [110, 1]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[1, -34], [-1, -60], [1, -78], [-1, -60]], load: null }); T.scene('porter', 0, 0, 0, { way: [[1, 40], [-1, 90], [1, 150], [-1, 90]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[2, -128], [-2, -160], [2, -200], [-2, -160]], load: null });
    for (const k of [[0, -1, 0], [1, 0, E], [0, 1, PI], [-1, 0, W]]) T.scene('guards', k[0] * (T.S - 13), k[1] * (T.S - 13), k[2], { w: 5.6 });
  },
  after(T) {
    T.clutter(-26, -26, 26, 26, 4); T.clutter(98, -102, 188, -36, 6, ['hay', 'cart', 'jars']); T.clutter(-164, 132, -58, 167, 4, ['jars', 'logs']);
  },
};
