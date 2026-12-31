// Kampilya, Drupada's town on the Ganga (plan 27, 5.6): brick and clay, long lanes down to the water gate, the potters' quarter with its kilns, the king's hall on
// its mound.  The Fall of Kampilya is fought here (ch03): narrow streets, and three of them wide enough for cars abreast: from the north gate to the square, the
// king's street before the palace, and the quiet street behind it.  The story's own sets (game/scene_places*.js) stand in the room left for them:
// the market of ch05 (60, -60), the well in the lane (-110, 90), the potter's yard (-400, 250), what the town threw across the way (-160, 160).
const lerp = (a, b, t) => a + (b - a) * t;
const house = (r, x, y) => {
  const far = Math.hypot(x, y), t = r(), a = r(), b = r();
  if (far > 300) { if (t < 0.5) return { k: 'garden', w: lerp(10, 22, a) }; if (t < 0.62) return { k: 'gap', w: lerp(2, 7, a) }; return t < 0.84 ? { k: 'thatch', w: lerp(5.4, 6.6, a), d: lerp(4.8, 6, b), h: lerp(3.6, 4.2, r()) } : { k: 'flat', w: lerp(6.4, 8.5, a), d: lerp(6, 7.5, b), h: lerp(3.4, 4, r()) }; }
  if (t < 0.06) return { k: 'gap', w: lerp(1.5, 3, a) };
  if (t < 0.17) return { k: 'court', w: lerp(14, 18, a), d: lerp(14, 17, b), house: a < 0.5 ? { k: 'tall', w: 7.6, d: 5.8, h: 6.8 } : { k: 'flat', w: 9, d: 5.8, h: 3.9 }, shed: { k: 'thatch', w: 3.6, d: 3, h: 3 } };
  if (t < 0.55) return { k: 'flat', w: lerp(6.4, 9, a), d: lerp(6.2, 8.4, b), h: lerp(3.6, 4.6, r()) };
  if (t < 0.8) return { k: 'tall', w: lerp(6, 8, a), d: lerp(6, 7.6, b), h: lerp(6.4, 7.8, r()) };
  return { k: 'thatch', w: lerp(5.4, 6.6, a), d: lerp(5, 6, b), h: lerp(3.8, 4.4, r()) };
};
// the great streets: more houses of two floors, no gardens
const great = (r) => { const t = r(), a = r(), b = r(); return t < 0.58 ? { k: 'tall', w: lerp(6.6, 9, a), d: lerp(6.6, 8, b), h: lerp(6.8, 8.4, r()) } : t < 0.93 ? { k: 'flat', w: lerp(7, 9.5, a), d: lerp(6.6, 8.4, b), h: lerp(3.8, 4.8, r()) } : { k: 'gap', w: 2.4 }; };
const front = (T, q, rot, h, r, l) => { if (r() > 0.16) return; const c = Math.cos(rot), s = Math.sin(rot), a = (r() < 0.5 ? -1 : 1) * h.w * 0.36, b = h.d / 2 + 0.75, x = q[0] + a * c + b * s, y = q[1] + a * s - b * c; if (l.w < 6 || T.spots.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[3] + 1)) return; T.prop(r() < 0.7 ? 'jars' : 'hay', x, y, rot, 1.4, 1.1, 1.2, { solid: true, see: true }); };

export const KAMPILYA = {
  look: { flat: 'k_flat', tall: 'k_tall', thatch: 'k_thatch', wall: 'k_wall', tower: 'k_tower', merlon: 'k_merlon', gatehouse: 'k_gatehouse', stall: 'k_stall' },
  wall: { h: 9 }, earth: [0.33, 0.245, 0.155], side: 'lane',
  styles: { lane: { pick: house, front, washing: true }, great: { pick: great, front, open: 0.1 }, market: { pick: great, open: 0 } },
  backs: { step: 11, jit: 0.1, kinds: [['flat', 6.4, 4, 5.4], ['flat', 5, 3.4, 4.4], ['thatch', 5.4, 3.8, 4.8], ['thatch', 4.4, 3.4, 4]] },
  trees: [[-38, -31, 1, 1.25], [-24, 214, 1, 1.1], [-122, 214, 0, 1], [-22, 136, 2, 1], [-372, 276, 1, 1.1], [-330, 222, 0, 1], [176, -60, 1, 1.1], [20, 362, 0, 0.9], [-200, 14, 0, 1], [220, -14, 0, 1], [10, -200, 1, 1.1], [300, 220, 1, 1.2], [-300, -220, 0, 1.1], [260, -300, 1, 1.1], [-260, -330, 2, 1.1], [330, 330, 2, 1.2], [-350, 120, 0, 1], [350, -160, 0, 1], [-120, -260, 0, 1], [140, 250, 0, 1]],
  make(T) {
    const { S } = T, e = S - 20;
    // the square with the well; the small square north-east of it; the open ground before the well lane
    T.square(-46, -40, 46, 46); T.round(70, 70, 15); T.square(-98, 56, -50, 104); T.round(-160, 160, 18);
    // the king's yard: the gate to the south, the palace on its mound
    T.court(-134, 124, -18, 227, 4.5, [[0, 0, 10], [2, 40, 5]]); T.put('palace_k', -76, 184, 0, 70, 18, 46);
    for (const x of [-122, -30]) for (const y of [146, 206]) T.put('tall', x, y, x < -76 ? Math.PI / 2 : -Math.PI / 2, 11, 7.5, 7.5);
    // the great streets
    T.street([[0, S], [0, 46]], 16, 'great'); T.street([[0, -40], [0, -S]], 12, 'great'); T.street([[-S, 0], [-46, 0]], 13, 'great'); T.street([[46, 0], [S, 0]], 13, 'great');
    T.street([[-235, 118], [-160, 118], [-146, 116], [-76, 113], [0, 113], [70, 113]], 15, 'great'); T.street([[70, 113], [70, 46], [70, 0]], 12, 'great'); T.street([[46, 46], [62, 62]], 12, null);
    T.street([[-160, 250], [-160, 160], [-146, 122]], 14, 'great'); T.street([[-160, 243], [-78, 242], [0, 243]], 14, 'great');
    T.edge([[[-46, 46], [-9, 46]], [[9, 46], [38, 46]], [[46, 38], [46, 8]], [[46, -8], [46, -34]], [[33, -40], [7, -40]], [[-7, -40], [-46, -40]], [[-46, -40], [-46, -8]], [[-46, 8], [-46, 46]], [[34, -36], [56, -36]], [[72, -36], [88, -36]], [[88, -84], [34, -84]], [[34, -84], [34, -74]]], 'great');
    T.edge([[[-49, 104], [-49, 56]], [[-50, 55], [-64, 55]], [[-80, 55], [-98, 55]], [[84, 60], [84, 46]], [[56, 86], [64, 100]]], 'great');
    // the lane to the well, and on to the north between two of its houses
    T.street([[-60, 88], [-96, 92]], 10, null); T.street([[-107.5, 98], [-107, 116]], 7, null); T.street([[-72, 60], [-60, 40], [-52, 24], [-46, 20]], 8, 'lane');
    T.corners(-46, -40, 46, 46, 'tall', 9, 8.4); T.corners(-98, 56, -50, 104, 'flat', 8, 4.6); T.corners(34, -84, 88, -36, 'tall', 8.6, 8);
    // the market street: two rows of stalls before the houses, from the square to the wall lane
    T.street([[8, -60], [40, -60]], 20, null); T.street([[80, -60], [150, -60], [236, -62]], 21, 'market'); T.street([[64, 0], [64, -40]], 7, 'great'); T.square(34, -84, 88, -36);
    T.street([[26, -40], [26, -52]], 12, null);
    // the way under the wall
    T.street([[-e, -e], [e, -e], [e, e], [-e, e], [-e, -e]], 8, 'lane', { only: 1 });
    // the potters' quarter in the west: their street, three kilns on an open yard
    T.round(-400, 250, 17); T.street([[-400, 250], [-300, 246], [-235, 246], [-160, 246]], 8); T.square(-352, 258, -300, 292);
    for (const [x, y, a] of [[-342, 284, 0.1], [-326, 287, 0], [-310, 283, -0.2]]) { T.put('kiln', x, y, a, 5, 4.6, 5); T.put('fire', x, y - 4, 0, 1, 0.5, 1, { solid: false }); T.prop('jars', x + 3.6, y - 3.6, a, 1.8, 1.2, 1.8, { solid: true, see: true }); T.prop('jars', x - 3.8, y - 5, a + 1, 1.8, 1.2, 1.8, { solid: true, see: true }); }
    // the lanes
    T.quarter(-e, 118, -235, 246, 3, 3, { jit: 6 }); T.quarter(-235, 118, -160, 246, 1, 3, { jit: 3, w: 4.6 }); T.quarter(-e, 0, -98, 118, 5, 3, { jit: 6, w: 4.8 });
    T.quarter(-e, 246, -160, e, 4, 3, { jit: 7 }); T.quarter(-160, 243, 0, e, 3, 3, { jit: 5, w: 4.8 });
    T.quarter(0, 113, 130, 243, 3, 3, { jit: 5, w: 4.8 }); T.quarter(0, 243, 130, e, 2, 3, { jit: 6 });
    // (the long lanes down to the ghats)
    T.street([[130, 0], [130, 113], [130, 243], [130, e]], 6); T.quarter(130, 0, e, 243, 3, 5, { jit: 5, w: 5, skip: 0.45 }); T.quarter(130, 243, e, e, 3, 3, { jit: 6, skip: 0.4 });
    T.quarter(70, 0, 130, 113, 1, 2, { jit: 3, w: 4.6 });
    T.quarter(-e, -170, 0, 0, 6, 3, { jit: 6, w: 4.8 }); T.quarter(-e, -e, 0, -170, 5, 4, { jit: 9 });
    T.street([[-e, -170], [0, -170], [236, -170], [e, -170]], 6); T.quarter(0, -170, 236, -84, 4, 2, { jit: 5, w: 4.8 }); T.quarter(0, -e, e, -170, 5, 4, { jit: 9 }); T.quarter(236, -170, e, 0, 2, 3, { jit: 5 }); T.street([[236, 0], [236, -62], [236, -170]], 6);
    // the well of the square, under its fig
    T.put('well', -22, -20, 0, 2.4, 1.1, 2.4, { see: true }); T.prop('treeseat', -38, -31, 0, 5.2, 0.55, 5.2, { solid: true, see: true });
  },
  stalls(T) {
    // the stalls: along both sides of the market street, and along the west and south of the square
    const stall = (x, y, rot) => { if (T.clear(x, y, rot, 2, 1.5) && !KAMPILYA.trees.some((t) => Math.hypot(t[0] - x, t[1] - y) < 6)) T.put('stall', x, y, rot, 4, 2.6, 2.6, { see: true, roof: 2.21 }); };
    // (two and two, then a gap a person walks through, 2.7 m, every 12 m: the unbroken row made the way into the market 107 m long, test_set_ways_land)
    for (let i = 0, x = 92; x < 228; x += i++ % 2 ? 7 : 5) { if (Math.abs(x - 112) < 6 || Math.abs(x - 176) < 5) continue; stall(x, -60 + 7.6 - (x > 150 ? (x - 150) / 43 : 0), 0); stall(x + 2, -60 - 7.6 - (x > 150 ? (x - 150) / 43 : 0), Math.PI); }
    for (let y = -30; y < 30; y += 5.6) if (Math.abs(y) > 8) stall(-42, y, Math.PI / 2); for (let x = -26; x < 40; x += 5.6) if (Math.abs(x) > 8 && Math.abs(x - 26) > 7) stall(x, -36.5, Math.PI);
  },
  // who is where (town_life.js): the well, the story-teller, the smith and the cloths of the square; the potters before their kilns; the king's gate and yard; loads on the market street
  life(T) {
    const PI = Math.PI, W = -PI / 2, E = PI / 2, N = PI;
    // (the middle is paved, flat: the king's ring, the duel and the chariots keep all their room)
    T.prop('paveplaza', 0, 0, 0, 31, 0.03, 31); T.prop('pavering', 0, 0, 0, 37, 0.03, 37);
    T.scene('wellside', -22, -20, 0); T.scene('tree', -38, -31, 2.3); T.scene('story', 20.5, 38, 0); T.scene('smith', 39.5, -21, W); T.scene('shade', 39.6, 16, W, { cloth: 'shadegold' }); T.scene('shade', 39.6, 23.5, W, { cloth: 'shadeblue', ware: 'matpots', ware2: 'mat' });
    T.scene('cartstop', -31, 38, 0.2); T.herd(-22.5, 38.5, 2.6, ['bullock', 'bullock']); T.scene('play', -31, 27.5); T.scene('bench', -36, 13, E); T.scene('watch', 36, 4.5); T.scene('flowerbed', 13, 41.5, 0, { w: 3 });
    T.scene('potters', -326, 272, N); for (const [x, y] of [[-342, 284], [-326, 287], [-310, 283]]) T.smokes.push({ x, y, h: 4.6, k: 1 });
    T.scene('guards', -76, 121.4, 0, { w: 6.4 }); T.scene('court', -100, 150, 0.3); T.scene('guards', -76, 156, 0, { w: 6 }); T.scene('ladies', -50, 152, -0.4); T.scene('watch', -112, 136); T.scene('gardeners', -97, 132.4, 0);
    for (const [x, y, w] of [[-56, 137, 6], [-96, 136, 6]]) T.scene('flowerbed', x, y, 0, { w });
    // (the loads go up and down the middle of the market street and over the square; the frame of these is the town's own: a east, z south)
    T.scene('porter', 0, 0, 0, { way: [[94, 57.6], [140, 57.4], [206, 58.6], [140, 57.4]] }); T.scene('porter', 0, 0, 0, { way: [[212, 61.6], [150, 60.6], [98, 61.4], [150, 60.6]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[132, 63.4], [160, 63.6], [196, 64.2], [160, 63.6]], load: null, x: 1 });
    T.scene('porter', 0, 0, 0, { way: [[-30, 6], [-10, 5], [30, 5], [-10, 5]] }); T.scene('porter', 0, 0, 0, { way: [[3, -36], [4, -12], [3, 34], [4, -12]], who: 'woman', load: null }); T.scene('porter', 0, 0, 0, { way: [[5, -170], [5, -110], [5, -58], [5, -110]] }); T.scene('porter', 0, 0, 0, { way: [[-4, -64], [-4.4, -120], [-4, -180], [-4.4, -120]], who: 'woman' });
    T.scene('guards', 0, -T.S + 13, 0, { w: 5.6 }); T.scene('guards', -T.S + 13, 0, W, { w: 5.6 });
  },
  after(T) {
    T.clutter(-46, -40, 46, 46, 9); T.clutter(34, -84, 88, -36, 5); T.clutter(-98, 56, -50, 104, 4); T.clutter(56, 56, 84, 84, 3); T.clutter(-134, 124, -18, 227, 8, ['jars', 'logs', 'cart']);
  },
};
