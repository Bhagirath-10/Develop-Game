// Indraprastha, the new city of the Pandavas (plan 27, 5.6): white walls behind a broad moat, four wide avenues with canals and palms, garden beds, a lake,
// the golden hall that is seen over the wall.  "It shone like a second heaven": laid out with cords on open ground, so its streets are straight and its houses even.
// Maya's hall (0, 200) is a set of the story (game/scene_rooms.js); the camps of the kings lie inside the wall in the south-east (440, -270).
const lerp = (a, b, t) => a + (b - a) * t;
const villa = (a, b) => ({ k: 'court', w: lerp(19, 23, a), d: lerp(18, 21, b), house: a < 0.6 ? { k: 'tall', w: 11, d: 7, h: 8 } : { k: 'flat', w: 13, d: 7, h: 4.8 }, shed: { k: 'flat', w: 5, d: 3.6, h: 3.4 } });
const lane = (r, x, y) => {
  const far = Math.max(Math.abs(x), Math.abs(y)), t = r(), a = r(), b = r();
  if (t < (far > 330 ? 0.34 : 0.14)) return { k: 'garden', w: lerp(12, 22, a) }; if (t < (far > 330 ? 0.6 : 0.42)) return villa(a, b);
  return t < 0.72 ? { k: 'flat', w: lerp(8.5, 10.5, a), d: lerp(7.6, 9, b), h: lerp(4.4, 5, r()) } : t < 0.93 ? { k: 'tall', w: lerp(7.6, 9.4, a), d: lerp(7.6, 8.6, b), h: lerp(7.6, 8.6, r()) } : { k: 'gap', w: 3 };
};
const avenue = (r) => { const t = r(), a = r(), b = r(); return t < 0.66 ? { k: 'tall', w: lerp(9, 11, a), d: lerp(8.4, 9.6, b), h: lerp(8.6, 9.6, r()) } : t < 0.95 ? { k: 'flat', w: lerp(10, 12, a), d: lerp(8.4, 9.6, b), h: lerp(4.8, 5.4, r()) } : { k: 'gap', w: 3 }; };
const front = (r) => { const a = r(), b = r(); return { k: r() < 0.8 ? 'tall' : 'flat', w: lerp(8.6, 10, a), d: lerp(8.4, 9.4, b), h: lerp(8.8, 9.6, r()) }; };
// where the lanes cross the avenues (the canals and the palms leave them open)
const CROSS = [96, 180, 264, 348, 432], open = (v) => CROSS.some((c) => Math.abs(Math.abs(v) - c) < 8);
const palms = []; for (let v = 68; v < 440; v += 28) for (const e of [-13, 13]) { const u = open(v) ? v + 11 : v; if (u > 436) continue; palms.push([u, e, 7, 1], [-u, e, 7, 1]); if (u > 270) palms.push([e, u, 7, 1]); if (u > 60) palms.push([e, -u, 7, 1]); }

export const INDRAPRASTHA = {
  look: { flat: 'i_flat', tall: 'i_tall', thatch: 'i_thatch', wall: 'i_wall', tower: 'i_tower', merlon: 'i_merlon', gatehouse: 'i_gatehouse', stall: 'i_stall', yard: 'i_yard' },
  wall: { h: 12, tower: 12, towerUp: 5 }, earth: [0.42, 0.35, 0.24], side: 'lane',
  styles: { lane: { pick: lane, open: 0.2, yard: 2.4 }, avenue: { pick: avenue, open: 0.05, yard: 2.6 }, front: { pick: front, open: 0, yard: 0 } },
  backs: { step: 10.5, jit: 0, kinds: [['flat', 8.4, 4.6, 6.6], ['flat', 6, 4.2, 6], ['tall', 7.4, 7.6, 6.8]] },
  trees: [...palms, [-206, 268, 1, 1.2], [-144, 270, 0, 1.1], [-242, 146, 0, 1], [-242, 256, 1, 1.1], [-112, 262, 2, 1], [128, 142, 2, 1], [232, 142, 2, 1], [128, 268, 2, 1], [232, 268, 2, 1], [66, 292, 0, 1.1], [-60, 292, 0, 1.1], [-300, -300, 1, 1.2], [-140, -220, 0, 1], [220, -222, 0, 1], [300, -120, 1, 1.1], [-310, 230, 0, 1.1], [330, 320, 1, 1.1], [-220, -400, 0, 1.1], [150, -380, 1, 1.1]],
  make(T) {
    const e = T.S - 20, bed = (x, y, w, d) => { if (T.clear(x, y, 0, w / 2, d / 2)) T.prop('bed', x, y, 0, w, 0.7, d); };
    // the middle with the ground that was measured first; the open place before Maya's hall
    T.square(-48, -48, 48, 48); T.square(-98, 118, 108, 266);
    for (const x of [-34, 34]) for (const y of [-34, 34]) { bed(x, y, 20, 20); T.prop('kiosk', x, y, 0, 5.4, 6, 5.4, { solid: true }); T.prop('stambha', Math.sign(x) * 20.4, Math.sign(y) * 20.4, 0, 2.6, 11, 2.6, { solid: true }); } for (const [x, y] of [[-46, 184], [46, 184], [-50, 246], [44, 250]]) bed(x, y, 26, 18); for (const x of [-22, 22]) bed(x, 140, 22, 22);
    // the golden hall in its yard, the gate to the west
    T.court(116, 128, 246, 284, 5, [[3, 0, 12], [0, 0, 8]]); T.put('palace_i', 182, 206, -Math.PI / 2, 74, 26, 74);
    for (const y of [142, 270]) for (const x of [150, 214]) T.prop('kiosk', x, y, 0, 6, 6.4, 6, { solid: true });
    // the lake in the queens' garden
    T.court(-256, 128, -102, 284, 2.6, [[1, -30, 10], [0, 0, 8]]); T.prop('pool', -180, 206, 0, 78, 0.7, 70, { solid: true, see: true }); for (const [x, y] of [[-236, 180], [-236, 230], [-124, 230]]) bed(x, y, 22, 34); bed(-180, 146, 60, 14); bed(-180, 266, 44, 16); T.prop('kiosk', -180, 206, 0, 9, 8, 9); T.prop('kiosk', -122, 180, 0, 7, 7, 7, { solid: true });
    // the four avenues with their canals; the royal road from the west gate to Maya's hall
    T.street([[0, T.S], [0, 266]], 30, 'avenue'); T.street([[0, 118], [0, 48]], 30, 'avenue'); T.street([[0, -48], [0, -T.S]], 30, 'avenue'); T.street([[-T.S, 0], [-48, 0]], 30, 'avenue'); T.street([[48, 0], [T.S, 0]], 30, 'avenue');
    // (the fronts round the middle: the best houses of the new city, wall to wall)
    T.corners(-48, -48, 48, 48, 'tall', 10.4, 9.4); T.edge([[[-48, 48], [-16, 48]], [[16, 48], [48, 48]], [[48, -48], [16, -48]], [[-16, -48], [-48, -48]], [[-48, 16], [-48, 48]], [[-48, -48], [-48, -16]], [[48, -16], [48, -48]], [[48, 48], [48, 16]]], 'front', 1);
    T.street([[-264, 14], [-264, 104], [-98, 108], [0, 110]], 17, 'avenue'); T.street([[0, 110], [262, 108], [262, 0]], 14, 'avenue'); T.street([[108, 206], [117, 206]], 14, null);
    const canal = (x, y, rot, l) => { if (T.clear(x, y, rot, 1.6, l / 2)) T.prop('canal', x, y, rot, 3.2, 0.62, l, { solid: true, see: true }); }, legs = [52, ...CROSS.flatMap((c) => [c - 8, c + 8])];
    for (let i = 0; i + 1 < legs.length; i += 2) { const a = legs[i], b = Math.min(legs[i + 1], 436), l = b - a; if (l < 6) continue; for (const q of [-9.4, 9.4]) { const m = (a + b) / 2; canal(m, q, Math.PI / 2, l); canal(-m, q, Math.PI / 2, l); if (a > 264) canal(q, m, 0, l); } }
    // the lanes, straight and even
    T.street([[-e, -e], [390, -e]], 9, null); T.street([[e, -46], [e, e], [-e, e], [-e, -e]], 9, null);
    // (the guests' field in the south-east: the camps of the kings)
    T.square(388, -T.S, T.S, -50); T.edge([[[386, -50], [386, -430]]]);
    for (const c of CROSS.slice(0, 4)) { T.street([[-e, -c], [-15, -c]], 7); T.street([[15, -c], [386, -c]], 7); T.street([[-c, -15], [-c, -e]], 7); if (c < 380) T.street([[c, -15], [c, -e]], 7); }
    for (const c of [348]) { T.street([[-e, c], [-15, c]], 7); T.street([[15, c], [e, c]], 7); } T.street([[-e, 290], [-106, 290], [-15, 290]], 8); T.street([[15, 290], [e, 290]], 8);
    for (const c of [348, 420]) { T.street([[-c, 15], [-c, e]], 7); T.street([[c, 15], [c, e]], 7); } for (const c of [96, 180, 264]) { T.street([[-c, 290], [-c, e]], 7); T.street([[c, 290], [c, e]], 7); }
    T.street([[-e, 180], [-264, 180]], 7); T.street([[-264, 104], [-264, 290]], 8); T.street([[254, 108], [254, 290]], 8); T.street([[254, 200], [e, 200]], 7); T.street([[-180, 15], [-180, 98]], 7); T.street([[-96, 15], [-96, 98]], 7); T.street([[96, 15], [96, 98]], 7); T.street([[180, 15], [180, 98]], 7); T.street([[-264, 66], [-15, 66]], 7); T.street([[15, 66], [262, 66]], 7); T.street([[262, 104], [e, 104]], 7); T.street([[-e, 96], [-264, 96]], 7);
    for (const [x, y] of [[-222, -222], [-138, -306], [222, -306], [138, -138], [-306, -138], [306, -222], [384, 244], [-384, 236], [306, 60], [-220, 34]]) T.round(x, y, 19);          // (a garden in the middle of a block)
  },
  stalls(T) {
    // the market on the south avenue
    for (let y = -74; y > -250; y -= 6.4) for (const s of [-1, 1]) if (!open(y) && T.clear(s * 9.5, y, 0, 2.4, 2.4) && !INDRAPRASTHA.trees.some((t) => Math.hypot(t[0] - s * 9.5, t[1] - y) < 3.4)) T.put('stall', s * 9.5, y, s * -Math.PI / 2, 4, 2.7, 2.6, { see: true, roof: 2.3 });
    T.put('well', 20.4, -36, 0, 2.4, 1.1, 2.4, { see: true });
  },
  // who is where (town_life.js): gardeners at the beds, people of the court, guards at the golden hall, the market of the south avenue
  life(T) {
    const PI = Math.PI, W = -PI / 2, E = PI / 2;
    T.prop('paverings', 0, 0, 0, 57, 0.03, 57); T.scene('wellside', 20.4, -36, 0, { w: 7 });
    T.scene('gardeners', -34, 22.6, 0); T.scene('gardeners', 22.8, 34, W); T.scene('gardeners', -34, -45.2, 0); T.scene('court', 27, 17.6, W); T.scene('court', -19.6, 29, 0.4); T.scene('story', 38.5, -13.5, W); T.scene('ladies', 44.5, 18.6, W); T.scene('ladies', -44.8, 18.4, E); T.scene('bench', -45.4, -13, E); T.scene('watch', -26.5, -20.8);
    // before Maya's hall and in the yards of the golden hall and of the lake
    T.scene('story', 82, 158, W); T.scene('court', 78, 186, -0.8); T.scene('court', -74, 176, 0.6); T.scene('ladies', -80, 200, E); T.scene('play', -78, 226); T.scene('gardeners', 46, 173.4, 0); T.scene('gardeners', -46, 173.4, 0); T.scene('gardeners', -50, 235.4, 0); T.scene('flowerbed', 88, 236, 0, { w: 5 }); T.scene('flowerbed', -88, 150, 0, { w: 5 });
    T.scene('guards', 113.6, 206, W, { w: 8.4 }); T.scene('guards', 140.4, 206, W, { w: 7 }); T.scene('court', 136, 180, 0.8); T.scene('ladies', 170, 146, 0); T.scene('watch', 130, 150);
    T.scene('ladies', -180, 162, PI); T.scene('gardeners', -180, 156.6, PI); T.scene('gardeners', -222.4, 180, E); T.scene('court', -113, 192, W); T.scene('play', -124, 158);
    // (a east, z south: loads between the stalls, people on the avenues)
    T.scene('porter', 0, 0, 0, { way: [[2, 76], [2.4, 120], [2, 170], [2.4, 120]] }); T.scene('porter', 0, 0, 0, { way: [[-2.4, 180], [-2, 130], [-2.4, 80], [-2, 130]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[0, 176], [0, 210], [0, 244], [0, 210]] }); T.scene('porter', 0, 0, 0, { way: [[4.6, 60], [5, 90], [4.6, 130], [5, 90]], load: null, who: 'woman', x: 1 });
    T.scene('porter', 0, 0, 0, { way: [[-52, 3], [-90, 3], [-140, 3], [-90, 3]] }); T.scene('porter', 0, 0, 0, { way: [[52, -3], [90, -3], [140, -3], [90, -3]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[-3, -52], [-3, -80], [-3, -104], [-3, -80]], load: null }); T.scene('porter', 0, 0, 0, { way: [[13, 20], [13, -8], [12, -40], [13, -8]], who: 'woman' }); T.scene('porter', 0, 0, 0, { way: [[-22, -5], [-13, -13], [-13, 20], [-13, -13]] });
    for (const k of [[0, -1, 0], [1, 0, E], [0, 1, PI], [-1, 0, W]]) T.scene('guards', k[0] * (T.S - 13), k[1] * (T.S - 13), k[2], { w: 5.6 });
  },
  after(T) {
    const bed = (x, y, w, d) => { if (T.clear(x, y, 0, w / 2, d / 2)) T.prop('bed', x, y, 0, w, 0.7, d); }; for (const [x, y] of [[-222, -222], [-138, -306], [222, -306], [138, -138], [-306, -138], [306, -222], [384, 244], [-384, 236]]) bed(x, y, 26, 24);
    T.clutter(-48, -48, 48, 48, 8, ['jars', 'treeseat', 'cart']); T.clutter(-98, 118, 108, 266, 12, ['jars', 'treeseat', 'bed']); T.clutter(116, 128, 246, 284, 8, ['bed', 'treeseat', 'jars']);
  },
};
