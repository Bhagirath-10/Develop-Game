// Viratanagara of the Matsyas (plan 27, 5.6): rose stone among boulders as high as houses, one main street that winds from gate to gate, the king's quarter on a terrace
// over it, a higher one in the north-west, pens for the herds, the festival ground in the south-west.
const lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI, soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// the main street: metres north at so many metres east (spec.js leads the king's road along it)
export const windingStreet = (x) => 26 * Math.sin((x * PI * 2) / 300) * (1 - soft(236, 300, Math.abs(x)));
const lane = (r, x, y) => {
  const far = Math.hypot(x, y), t = r(), a = r(), b = r(), out = far > 250;
  if (t < (out ? 0.34 : 0.07)) return { k: 'garden', w: lerp(7, 15, a) }; if (t < (out ? 0.42 : 0.13)) return { k: 'gap', w: lerp(1.5, 5, a) };
  if (t < (out ? 0.54 : 0.3)) return { k: 'court', w: lerp(13, 17, a), d: lerp(13, 16, b), house: { k: a < 0.5 ? 'thatch' : 'flat', w: 8, d: 5.4, h: 4 }, shed: { k: 'thatch', w: 3.8, d: 3, h: 3 } };
  return t < 0.68 ? { k: 'flat', w: lerp(6.2, 8.6, a), d: lerp(6, 7.6, b), h: lerp(3.6, 4.8, r()) } : t < 0.86 ? { k: 'thatch', w: lerp(5.4, 6.8, a), d: lerp(5, 6.2, b), h: lerp(3.7, 4.4, r()) } : { k: 'tall', w: lerp(6.6, 8, a), d: lerp(6.4, 7.6, b), h: lerp(6.6, 7.6, r()) };
};
const main = (r) => { const t = r(), a = r(), b = r(); return t < 0.52 ? { k: 'tall', w: lerp(7, 8.6, a), d: lerp(6.8, 8, b), h: lerp(6.8, 8, r()) } : t < 0.94 ? { k: 'flat', w: lerp(6.8, 9, a), d: lerp(6.4, 8, b), h: lerp(4, 5.2, r()) } : { k: 'gap', w: 2.4 }; };
const front = (T, q, rot, h, r, l) => { if (r() > 0.22 || l.w < 5) return; const c = Math.cos(rot), s = Math.sin(rot), a = (r() < 0.5 ? -1 : 1) * h.w * 0.36, b = h.d / 2 + 0.85, x = q[0] + a * c + b * s, y = q[1] + a * s - b * c; if (T.spots.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[3] + 1)) return; const k = r(); T.prop(k < 0.4 ? 'jars' : k < 0.75 ? 'hay' : 'logs', x, y, rot, 1.4, k < 0.75 ? 1.2 : 0.7, 1.2, { solid: true, see: true }); };
// the rooms of the story (scene_rooms_plan.js) and what else stands in the king's quarter: [west, south, east, north]
const ROOMS = [[30, 118, 60, 147], [38, 86, 63, 110], [75, 138, 96, 158], [136, 91, 154, 108], [-30, 166, -10, 183]];

export const VIRATANAGARA = {
  keep: ROOMS.concat([[-220, -220, -180, -180]]),
  look: { flat: 'v_flat', tall: 'v_tall', thatch: 'v_thatch', wall: 'v_wall', tower: 'v_tower', merlon: 'v_merlon', gatehouse: 'v_gatehouse', stall: 'v_stall', yard: 'v_yard' },
  wall: { h: 7.5, tower: 10, towerUp: 2.6, every: 86, unit: 17 }, earth: [0.34, 0.2, 0.125], side: 'lane',
  // the ground: over the main street a terrace of 3.2 m, in the north-west one of 5.6 m; level where rooms stand; down again before the walls
  rise(x, y) { const m = Math.max(Math.abs(x), Math.abs(y)); if (m > 314) return 0; return (3.2 * soft(8, 40, y - windingStreet(x)) + 2.4 * soft(-72, -108, x) * soft(64, 100, y)) * (1 - soft(272, 314, m)); },
  styles: { lane: { pick: lane, front, washing: true, yard: 1.7, open: 0.26 }, main: { pick: main, front, open: 0.1, yard: 1.9 } },
  backs: { step: 9.5, jit: 0.45, keep: 0.7, kinds: [['flat', 6, 3.8, 5.2], ['thatch', 5.2, 3.8, 4.6], ['flat', 5, 3.5, 4.6]] },
  trees: [[-274, 14.9, 0, 1], [-214, 34.3, 1, 1], [-170, 19.6, 0, 1.1], [-106, -28.7, 0, 1], [-50, -30.5, 1, 0.9], [78, 17.9, 0, 1], [146, 12.2, 1, 1], [186, -25.8, 0, 1], [246, -12, 0, 1.1], [-13, -13, 1, 1.2], [100, 120, 0, 1.1], [118, 188, 0, 1.1], [-160, -150, 0, 1.1], [-236, -170, 1, 1.1], [160, -120, 0, 1.1], [-120, 160, 1, 1.1], [-200, 230, 0, 1.1], [230, 230, 1, 1.1], [240, -230, 0, 1], [-60, -250, 0, 1.1], [90, -220, 1, 1]],
  make(T) {
    const S = T.S, e = S - 20, f = windingStreet, MAIN = []; for (let x = -S; x <= S; x += 12) MAIN.push([x, f(x)]); MAIN.push([S, 0]);
    T.square(-20, -20, 20, 20); for (const r of ROOMS) T.square(...r); T.round(-200, -200, 31);
    T.street(MAIN.filter((p) => p[0] < -18), 11, 'main'); T.street(MAIN.filter((p) => p[0] > 18), 11, 'main');
    const N = [[0, S], [0, 292], [-26, 252], [-52, 214], [-54, 160], [-48, 110], [-22, 62], [-6, 18]], Z = [[4, -18], [14, -64], [44, -112], [44, -176], [14, -232], [0, -286], [0, -S]]; T.street(N, 9, 'main'); T.street(Z, 9, 'main');
    // the king's quarter behind its own wall: two gates over the main street, one for the horses
    T.court(-34, 63, 172, 252, 4, [[0, 30 - 69, 19], [0, 62 - 69, 18.5], [0, 124 - 69, 32], [1, -20, 9], [2, -9, 10], [3, -46, 9]]);
    T.put('palace_v', 37, 188, 0, 54, 17, 34); T.put('longshed', 158, 78, -PI / 2, 26, 4.8, 9, { see: true }); for (const [x, y, k, w, h] of [[112, 226, 'tall', 8, 7.4], [124, 226, 'tall', 8, 7], [136, 226, 'flat', 9, 5], [148, 226, 'tall', 8, 7.4], [148, 206, 'flat', 8.6, 4.8], [-20, 226, 'flat', 9, 5], [-8, 226, 'tall', 8, 7.2], [148, 128, 'flat', 9, 5], [148, 142, 'tall', 8, 7.2], [118, 100, 'flat', 9, 4.8]]) if (T.clear(x, y, 0, w / 2, w / 2)) T.put(k, x, y, x > 140 && y < 220 ? -PI / 2 : 0, w, h, w * 0.86);
    // the ways to the gates, up from the main street
    T.street([[30, 22], [30, 58]], 13, null); T.street([[62, 32], [62, 60]], 13, null); T.street([[122, 24], [123, 58]], 16, null); T.street([[-48, 112], [-36, 112]], 8, null); T.street([[176, 138], [206, 138]], 7, null); T.street([[60, 256], [60, 290]], 8, null);
    // the lanes
    T.street([[-e, -e], [e, -e], [e, e], [-e, e], [-e, -e]], 8, 'lane', { only: 1 });
    T.quarter(-e, 44, -58, 170, 5, 3, { jit: 10, w: 4.8, skip: 0.25 }); T.quarter(-e, 170, -44, e, 5, 3, { jit: 11, w: 4.8, skip: 0.3 }); T.quarter(-24, 262, e, e, 6, 1, { jit: 3, w: 4.8, skip: 0.1 }); T.quarter(180, 20, e, 262, 3, 5, { jit: 9, w: 4.8, skip: 0.25 });
    T.quarter(-e, -150, -10, -32, 6, 2, { jit: 9, w: 4.8, skip: 0.25 }); T.quarter(-160, -e, 0, -150, 3, 4, { jit: 9, w: 4.8, skip: 0.25 }); T.quarter(-e, -e, -240, -150, 1, 3, { jit: 4, w: 4.8 }); T.quarter(48, -e, e, -36, 6, 6, { jit: 11, w: 4.8, skip: 0.3 }); T.street([[-168, -200], [-150, -200]], 8, null); T.street([[-200, -166], [-206, -150]], 8, null);
    // the pens of the herds
    this.pens = [[-292, -112], [-292, 116], [288, -160], [-270, -292], [286, 40]]; for (const [x, y] of this.pens) T.round(x, y, 12);
    // boulders: where a lane leaves room, some as high as a house of three floors
    const r = T.rng(77); let n = 0; for (let t = 0; t < 900 && n < 46; t++) { const x = (r() - 0.5) * 2 * (e - 14), y = (r() - 0.5) * 2 * (e - 14), up = Math.abs(y - f(x) - 24) < 16, w = (n < 18 ? 14 : 7) + r() * 5, h = w * (0.68 + r() * 0.2), a = r() * 6.28, two = r() < 0.4; if (x > -40 && x < 178 && y > 56 && y < 258) continue; if (n >= 30 && !up) continue; if (!T.free(x, y, a, w * 0.46, w * 0.42)) continue; T.prop(two ? 'boulder2' : 'boulder', x, y, a, w, h, w * 0.9); T.solid('boulder', x, y, a, w * 0.84, h, w * 0.74); T.G.put(x, y, a, w * 0.46, w * 0.42); n++; }
    // the wall of the terrace along the foot of the slope
    for (let x = -300; x < 300; x += 9) { const y = f(x) + 15.2, m = Math.atan2(f(x + 4) - f(x - 4), 8); if (T.free(x, y, m, 4.3, 0.7)) { T.prop('terrace', x, y, m, 9.2, 1.7, 1.1, { solid: true, see: true }); T.G.put(x, y, m, 4.4, 0.7); } }
    T.corners(-20, -20, 20, 20, 'tall', 7.4, 7.4); T.edge([[[-20, -4], [-20, 20]], [[-20, 20], [-12, 20]], [[1, 20], [20, 20]], [[20, 4], [20, -20]], [[20, -20], [10, -20]], [[-1, -20], [-20, -20]]], 'main', 60);
    // the row of houses at the top of the slope, their doors over the street
    T.edge([[-318, -270], [-266, -218], [-214, -166], [-162, -114], [-110, -76], [182, 232], [236, 286]].map(([a, b]) => [[a, f(a) + 33], [b, f(b) + 33]]), 'main', 40);
    T.put('well', -13, 13, 0, 2.6, 1.2, 2.6, { see: true }); T.prop('treeseat', -13, -13, 0, 5, 0.6, 5, { solid: true, see: true });
  },
  stalls(T) {
    for (const [x, y] of this.pens) { const g = T.r() * 6.28; for (let i = 0; i < 11; i++) { const a = g + (i + 1) / 12 * PI * 2, X = x + Math.cos(a) * 9.4, Y = y + Math.sin(a) * 9.4; if (T.free(X, Y, a + PI / 2, 2.4, 0.3)) T.prop('yard', X, Y, a + PI / 2, 4.95, 1.25, 0.4, { solid: true, see: true }); } T.prop('hay', x + 2, y + 1, g, 3.2, 2.8, 3.2, { solid: true, see: true }); T.prop('hay', x - 3.4, y - 2.4, g, 2.6, 2.2, 2.6, { solid: true, see: true }); }
    for (const [x, y, a] of [[15, -14, 1.57], [-3, -16, 0], [-15.6, 6, -1.57], [6, 16, 3.14]]) if (T.clear(x, y, a, 2, 1.4)) T.put('stall', x, y, a, 3.8, 2.5, 2.5, { see: true, roof: 2.1 });
    // the king's garden before his house: beds, flags along the way to his door; the market under the terrace wall
    for (const [x, y, w, d] of [[14, 158, 18, 7], [62, 166, 14, 7], [2, 196, 7, 22], [74, 192, 7, 22], [120, 196, 14, 7]]) if (T.clear(x, y, 0, w / 2, d / 2)) T.prop('bed', x, y, 0, w, 0.6, d, { solid: true, see: true }); for (const y of [150, 158, 166]) for (const x of [28, 46]) T.put('banner', x, y, 0, 1, 6, 1, { solid: false });
    for (let x = -270; x < 280; x += 7.5) { const y = windingStreet(x) + 11.6, m = Math.atan2(windingStreet(x + 4) - windingStreet(x - 4), 8); if (Math.abs(x) < 24 || (x > 14 && x < 140) || Math.round(x / 7.5) % 5 > 2 || !T.clear(x, y, m, 2.1, 1.5) || T.solids.some((o) => o.k !== 'stall' && o.k !== 'terrace' && Math.hypot(o.x - x, o.y - y) < Math.min(o.hw, 9) + 4.6)) continue; T.put('stall', x, y, m, 3.8, 2.5, 2.4, { see: true, roof: 2.1 }); }
  },
  // who is where (town_life.js): the square on the winding street, the king's yard, the herdsmen at their pens
  life(T) {
    const E = PI / 2, W = -PI / 2;
    T.scene('wellside', -13, 13, W); T.scene('tree', -13, -13, 0.8); T.scene('shade', 13, 13, 0.4, { cloth: 'shadeblue', ware: 'matpots', ware2: 'mat' });
    T.scene('guards', 37, 168, 0, { w: 7 }); T.scene('story', 90, 175, 0); T.scene('court', 8, 178, 0.4); T.scene('gardeners', 62, 161.6, 0); T.scene('ladies', 120, 206, 0); T.scene('smith', 138, 90, W); T.scene('churn', -14, 206, 0.4); T.scene('play', 104, 144); T.scene('cartstop', 150, 172, W); T.scene('watch', 12, -10); T.scene('bench', 60, 84, 0);
    for (const [i, [x, y]] of this.pens.entries()) { T.herd(x + 1.4, y - 3.8, 3.3, i % 3 === 2 ? ['goat', 'goat', 'goat', 'goat'] : ['cow', 'cow', 'cow', 'calf'], i % 3 === 2 ? 'town_goats' : 'town_cattle'); T.scene('herdsmen', x, y, 0); }
    const f = windingStreet, way = (a, b) => { const l = []; for (let x = a; x <= b; x += 14) l.push([x, -f(x)]); return [...l, ...l.slice(1, -1).reverse()]; };
    T.scene('porter', 0, 0, 0, { way: way(-130, -32) }); T.scene('porter', 0, 0, 0, { way: way(32, 130), who: 'woman' }); T.scene('porter', 0, 0, 0, { way: way(-250, -150), who: 'woman' }); T.scene('porter', 0, 0, 0, { way: way(150, 250) }); T.scene('porter', 0, 0, 0, { way: way(-24, 32), load: null });
    T.scene('porter', 0, 0, 0, { way: [[30, -28], [31, -44], [30, -72], [31, -44]] });
    for (const k of [[0, -1, 0], [1, 0, E], [0, 1, PI], [-1, 0, W]]) T.scene('guards', k[0] * (T.S - 13), k[1] * (T.S - 13), k[2], { w: 5.6 });
  },
  after(T) {
    T.clutter(-32, 65, 170, 250, 12, ['jars', 'cart', 'hay', 'logs']); T.clutter(-20, -20, 20, 20, 3); T.clutter(-228, -228, -172, -172, 4, ['cart', 'jars', 'logs']);
  },
};
