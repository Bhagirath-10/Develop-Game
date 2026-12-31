// Ahichchhatra, the old capital of north Panchala (plan 27, 5.6): a rampart of red earth and rough stone, 14 m with its rim, with round bastions; bent streets of
// low old houses; in the middle the first town, still in its own wall of three sides, with the kings' hall and the towers for the grain.
const lerp = (a, b, t) => a + (b - a) * t;
const lane = (r, x, y) => {
  const far = Math.hypot(x, y), t = r(), a = r(), b = r();
  if (t < (far > 260 ? 0.4 : 0.07)) return { k: 'garden', w: lerp(9, 20, a) }; if (t < (far > 260 ? 0.48 : 0.12)) return { k: 'gap', w: lerp(1.5, 5, a) };
  if (t < (far > 260 ? 0.55 : 0.3)) return { k: 'court', w: lerp(14, 18, a), d: lerp(13, 16, b), house: { k: 'flat', w: 9, d: 5.6, h: 4 }, shed: { k: a < 0.5 ? 'thatch' : 'flat', w: 3.6, d: 3, h: 3 } };
  return t < 0.8 ? { k: 'flat', w: lerp(6.4, 9, a), d: lerp(6, 8, b), h: lerp(3.4, 4.8, r()) } : t < 0.92 ? { k: 'thatch', w: lerp(5.4, 6.6, a), d: lerp(5, 6, b), h: lerp(3.7, 4.3, r()) } : { k: 'tall', w: lerp(6.4, 8, a), d: lerp(6, 7.4, b), h: lerp(6.4, 7.4, r()) };
};
const main = (r) => { const t = r(), a = r(), b = r(); return t < 0.36 ? { k: 'tall', w: lerp(7, 8.8, a), d: lerp(6.6, 8, b), h: lerp(6.6, 7.8, r()) } : t < 0.94 ? { k: 'flat', w: lerp(7, 9.6, a), d: lerp(6.6, 8.4, b), h: lerp(4, 5.2, r()) } : { k: 'gap', w: 2.4 }; };
const front = (T, q, rot, h, r, l) => { if (r() > 0.13 || l.w < 5) return; const c = Math.cos(rot), s = Math.sin(rot), a = (r() < 0.5 ? -1 : 1) * h.w * 0.36, b = h.d / 2 + 0.8, x = q[0] + a * c + b * s, y = q[1] + a * s - b * c; if (T.spots.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[3] + 1)) return; T.prop('jars', x, y, rot, 1.4, 1.1, 1.2, { solid: true, see: true }); };
// the corners of the old wall
const A = [-150, -98], B = [152, -74], C = [-34, 178], on = (P, Q, x, y) => { const t = y === null ? (x - P[0]) / (Q[0] - P[0]) : (y - P[1]) / (Q[1] - P[1]); return [lerp(P[0], Q[0], t), lerp(P[1], Q[1], t)]; };

export const AHICHCHHATRA = {
  look: { flat: 'a_flat', tall: 'a_tall', thatch: 'a_thatch', wall: 'a_wall', tower: 'a_tower', merlon: 'a_merlon', gatehouse: 'a_gatehouse', stall: 'a_stall', yard: 'a_yard' },
  wall: { h: 12, tower: 15, towerUp: 2, every: 172 }, earth: [0.35, 0.2, 0.125], side: 'lane',
  styles: { lane: { pick: lane, front, washing: true, yard: 2.2, open: 0.22 }, main: { pick: main, front, open: 0.08, yard: 2.3 } },
  backs: { step: 9.5, jit: 0.4, kinds: [['flat', 6.6, 4, 5.6], ['flat', 5, 3.4, 4.6], ['thatch', 5, 3.8, 4.6]] },
  trees: [[-82, -66, 1, 1.2], [40, 84, 1, 1.1], [108, -52, 0, 1], [-190, 60, 0, 1], [190, 90, 1, 1.1], [-110, 220, 1, 1.1], [130, 250, 0, 1.1], [-230, -170, 1, 1.1], [60, -230, 0, 1], [220, -200, 1, 1.1], [-260, 200, 2, 1.1], [260, 230, 2, 1.1], [-130, -250, 0, 1]],
  make(T) {
    const e = T.S - 22, g = [on(A, B, 0, null), on(B, C, null, 0), on(B, C, 0, null), on(C, A, null, 0)];
    // the first town in its three walls: the place where the people gather, the kings' hall, the grain
    T.inner([A, B, C], 7.5, 4, [[...g[0], 10], [...g[1], 10], [...g[2], 21], [...g[3], 10]], 9);
    T.round(0, 0, 26); T.put('palace_a', -44, 72, Math.PI / 5, 40, 14, 30); T.G.put(-44, 72, Math.PI / 5, 22, 17); T.square(-30, 24, -12, 50);
    this.grain = [[52, 40], [66, 24], [38, 56], [-76, -40], [-92, -58], [-62, -64], [96, -34]]; for (const [x, y] of this.grain) { T.put('granary', x, y, x > 0 ? -2.3 : 0.6, 8, 10.5, 8); T.round(x, y, 5.6); }
    const S = T.S; T.street([[0, S], [0, g[2][1]]], 11, 'main'); T.street([[0, g[2][1]], [0, 20]], 9, 'lane'); T.street([[0, -20], g[0]], 10, 'main'); T.street([g[0], [0, -S]], 11, 'main'); T.street([[-S, 0], g[3]], 12, 'main'); T.street([g[3], [-20, 0]], 10, 'main'); T.street([[20, 0], g[1]], 10, 'main'); T.street([g[1], [S, 0]], 11, 'main');
    T.round(...g[0], 10); T.round(...g[1], 10); T.round(...g[2], 10); T.round(...g[3], 10);
    // the ring lane outside the old wall, the bent streets from there to the rampart
    const out = (P, q) => { const l = Math.hypot(...P); return [P[0] * (l + q) / l, P[1] * (l + q) / l]; }, a = out(A, 26), b = out(B, 26), c = out(C, 24), mid = (P, Q, q) => { const m = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2]; return out(m, q); };
    T.street([a, mid(A, B, 20), b, mid(B, C, 18), c, mid(C, A, 18), a], 7, 'main');
    T.street([a, [-214, -168], [-250, -e]], 6.4, 'main'); T.street([b, [226, -132], [e, -190]], 6.4, 'main'); T.street([c, [-66, 252], [-120, e]], 6.4, 'main'); T.street([mid(B, C, 18), [128, 150], [214, 214], [250, e]], 6.4, 'main'); T.street([mid(C, A, 18), [-190, 96], [-270, 140], [-e, 150]], 6.4, 'main');
    T.street([[-e, -e], [e, -e], [e, e], [-e, e], [-e, -e]], 8, 'lane', { only: 1 });
    T.round(50, 150, 12);
    T.quarter(-e, 0, -98, 170, 4, 3, { jit: 13, w: 4.8, skip: 0.25 }); T.quarter(-e, 170, 0, e, 5, 3, { jit: 13, w: 4.8, skip: 0.3 }); T.quarter(0, 150, 160, e, 3, 3, { jit: 12, w: 4.8, skip: 0.3 }); T.quarter(110, 0, e, 160, 4, 3, { jit: 13, w: 4.8, skip: 0.25 }); T.quarter(160, 160, e, e, 3, 3, { jit: 12, w: 4.8, skip: 0.3 });
    T.quarter(-e, -130, -150, 0, 3, 3, { jit: 12, w: 4.8, skip: 0.25 }); T.quarter(-e, -e, 0, -130, 6, 4, { jit: 14, w: 4.8, skip: 0.3 }); T.quarter(0, -e, e, -110, 6, 4, { jit: 14, w: 4.8, skip: 0.3 }); T.quarter(170, -110, e, 0, 3, 2, { jit: 10, w: 4.8, skip: 0.25 });
    // the oldest lanes, inside the three walls
    T.quarter(-128, -84, -12, -12, 3, 2, { jit: 5, w: 4 }); T.quarter(12, -74, 116, -12, 3, 2, { jit: 5, w: 4 }); T.quarter(12, 14, 84, 78, 2, 2, { jit: 5, w: 4 }); T.quarter(-90, 14, -12, 150, 2, 4, { jit: 5, w: 4 });
    T.corners(-22, -22, 24, 24, 'tall', 7.6, 7.2); T.edge([[[6, 25], [22, 25]], [[25, 22], [25, 6]], [[25, -6], [25, -22]], [[22, -25], [6, -25]], [[-6, -25], [-22, -25]], [[-25, -22], [-25, -6]]], 'main', 1);
    // the serpent of the old tale, who held his hoods over the sleeping king: the town has its name from him
    T.prop('serpent', -13, 12, 2.36, 5.4, 5.6, 5.4, { solid: true });
    T.put('well', 20, 20, 0, 2.6, 1.2, 2.6, { see: true });
  },
  stalls(T) {
    for (const [x, y, a] of [[19.5, -12.5, 1.4], [16.5, -18, 0.8], [-17, -18, -0.8], [-20, -12.5, -1.4], [-20, 17, -2.2]]) if (T.clear(x, y, a, 2, 1.4)) T.put('stall', x, y, a, 4, 2.6, 2.6, { see: true, roof: 2.2 });
  },
  // who is where (town_life.js): the worshippers of the stone serpent, the well, the granary men at their towers, the old kings' gate, the story-teller
  life(T) {
    const PI = Math.PI, W = -PI / 2, E = PI / 2;
    T.prop('paveflags', 6, -4, 0, 20, 0.03, 20); T.scene('worship', -13, 12, 2.36); T.scene('wellside', 20, 20, 0); T.scene('shade', 21.6, -4.8, W, { cloth: 'shadegold' }); T.scene('bench', -23, 5, E); T.scene('watch', -11.5, -13.5); T.scene('story', 7.5, -20.8, PI); T.scene('flowerbed', -22.4, -7.4, 0, { w: 2.6 });
    T.scene('grain', 45, 31.5, 0, { to: [[4.6, -3]] }); T.scene('grain', -74, -61, 0, { to: [[6.4, 0.6]] }); T.scene('smith', 36, 17.5, 0);
    T.scene('guards', -26, 47.5, PI / 5, { w: 4.6 }); T.scene('court', -21, 40, -0.4); T.scene('ladies', -16, 29.5, 0.6);
    // (a east, z south)
    T.scene('porter', 0, 0, 0, { way: [[2, 24], [2, 40], [2, 62], [2, 40]] }); T.scene('porter', 0, 0, 0, { way: [[24, 2], [44, 2], [70, 2], [44, 2]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[-24, -1], [-44, -1], [-70, -1], [-44, -1]] }); T.scene('porter', 0, 0, 0, { way: [[-1, 20], [-3, 4], [-2, -20], [-3, 4]], who: 'woman', load: null }); T.scene('porter', 0, 0, 0, { way: [[3, 110], [2, 150], [3, 200], [2, 150]] }); T.scene('porter', 0, 0, 0, { way: [[-130, 2], [-170, 2], [-220, 2], [-170, 2]], who: 'woman' });
    T.herd(50, 137, 4, ['goat', 'goat', 'goat'], 'town_goats'); T.herd(-6, -8.5, 2.6, ['bullock']);
    for (const k of [[0, -1, 0], [1, 0, E], [0, 1, PI]]) T.scene('guards', k[0] * (T.S - 13), k[1] * (T.S - 13), k[2], { w: 5.6 });
  },
  after(T) {
    T.clutter(-26, -26, 26, 26, 6); T.clutter(-32, 24, -10, 52, 4, ['jars', 'cart', 'logs']); T.clutter(38, 138, 62, 162, 3);
  },
};
