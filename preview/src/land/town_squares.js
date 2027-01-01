// The squares, yards and wide streets of the capitals (build42): what stands in them, so that a man has something near on most sides and not a bare field.  Each town has a list of small groups
// (town_squares_data.js: which, where, how turned; found by make_town_squares.mjs from the plans and looked at in pictures); here is what a group is made of: rows of houses, pens with beasts, gardens behind
// low walls, stalls face to face, sheds, tanks, parked carts, stacks, awnings with sellers.  They come after all else of the plan (its houses, its people) and take only ground that is free; one on a mission's
// place is left out (a branch with new places).  Coordinates of a group: a to its right, z to its front, metres; its front looks into the square.
const PI = Math.PI;
// the houses of each town in its squares: [kind, width, height, depth]
const HOUSES = {
  girivraja: [['round', 6.2, 4.3, 6.2], ['flat', 7.4, 4.2, 6.8], ['tall', 7.4, 6.8, 7], ['thatch', 6.6, 4.3, 5.8]], takshashila: [['flat', 7.2, 4.4, 6.6], ['tall', 7.4, 7, 6.8], ['thatch', 6.8, 4.6, 5.8], ['tall', 7, 6.6, 6.8]],
  viratanagara: [['flat', 7.6, 4.3, 6.8], ['tall', 7.4, 6.9, 6.8], ['thatch', 6.8, 4.4, 5.8], ['flat', 6.8, 3.9, 6.4]], dwaraka: [['tall', 7.6, 7.2, 7], ['flat', 7.6, 4.6, 7], ['tall', 7.2, 6.8, 6.8], ['flat', 6.8, 4.2, 6.6]],
  indraprastha: [['tall', 7.6, 7.2, 7], ['flat', 7.8, 4.6, 7], ['flat', 7, 4.3, 6.6], ['tall', 7.2, 6.9, 6.8]], kampilya: [['flat', 7.4, 4.3, 6.8], ['tall', 7.4, 7, 6.8], ['thatch', 6.8, 4.5, 5.8], ['tall', 7, 6.7, 6.8]],
  mathura: [['thatch', 6.8, 4.5, 5.8], ['flat', 7.4, 4.2, 6.8], ['thatch', 6.4, 4.3, 5.6], ['tall', 7.2, 6.8, 6.8]], ahichchhatra: [['flat', 7.4, 4.3, 6.8], ['thatch', 6.8, 4.4, 5.8], ['tall', 7.2, 6.8, 6.8], ['flat', 6.8, 4, 6.4]],
};
const CLOTHS = { indraprastha: ['shadeblue', 'shadegold'], dwaraka: ['shadeblue', 'shade'], girivraja: ['shade', 'shadegold'], takshashila: ['shadegold', 'shadeblue'], viratanagara: ['shade', 'shadeblue'], kampilya: ['shade', 'shadegold'], mathura: ['shadegold', 'shade'], ahichchhatra: ['shade', 'shadegold'] };
const SMALL = { jars: [1.8, 1.2, 1.8], hay: [2.4, 2.1, 2.4], logs: [3.2, 1.05, 1.4], bales: [2.4, 1.9, 2.2], cart: [3.4, 1.6, 1.9], sackheap: [2.6, 1.4, 2], trough: [2.2, 0.6, 0.9], bricks: [2.6, 1.3, 1.3], potrows: [4, 0.55, 2.4], bench: [2.6, 0.48, 0.6] };
// one group being set: B.put(piece, a, z, turn, width, height, depth, hard)
class Build {
  constructor(T, x, y, rot, v) { const c = Math.cos(rot), s = Math.sin(rot); Object.assign(this, { T, x, y, rot, v, r: T.rng(9000 + Math.round(Math.abs(x * 13 + y * 31)) + v), at: (a, z) => [x + a * c + z * s, y + a * s - z * c] }); }
  put(k, a, z, t, w, h, d, hard = 1) { const [x, y] = this.at(a, z); return this.T.prop(k, x, y, this.rot + t, w, h, d, hard ? { solid: true, see: true } : {}); }
  thing(k, a, z, t = 0, f = 1) { const [w, h, d] = SMALL[k]; return this.put(k, a, z, t, w * f, h * f, d * f); }
  // things side by side, touching, their backs in one line zb (no slit between them holds a man fast: test_town_squares.mjs traps); one before the house that was set last, against its front
  line(zb, a, f, ...kinds) { for (const k of kinds) { const [w, , d] = SMALL[k]; this.thing(k, a + w * f / 2, zb + d * f / 2, 0, f); a += w * f; } }
  by(k, a, f = 0.8) { return this.thing(k, a, this.front + SMALL[k][2] * f / 2 + 0.04, 0, f); }
  known(k, a, z, t, w, h, d, o = { see: true }) { const [x, y] = this.at(a, z); return this.T.put(k, x, y, this.rot + t, w, h, d, o); }
  house(i, a, z, t = 0, f = 1) { const L = HOUSES[this.T.s.id], [k, w, h, d] = L[(this.v + i) % L.length], g = f * (0.94 + this.r() * 0.1), [x, y] = this.at(a, z); this.T.put(k, x, y, this.rot + t, w * g, h * (0.95 + this.r() * 0.1), d * g); this.front = z + d * g / 2 + 0.1; this.side = w * g / 2 + 0.15; return [w * g, d * g]; }
  wall(a0, z0, a1, z1, h = 1.15) { const L = Math.hypot(a1 - a0, z1 - z0); this.put('yard', (a0 + a1) / 2, (z0 + z1) / 2, -Math.atan2(z1 - z0, a1 - a0), L, h, 0.42); }
  fence(a0, z0, a1, z1) { const L = Math.hypot(a1 - a0, z1 - z0); this.put('fence', (a0 + a1) / 2, (z0 + z1) / 2, -Math.atan2(z1 - z0, a1 - a0), L, 1.25, 0.24); }
  hedge(a0, z0, a1, z1) { const L = Math.hypot(a1 - a0, z1 - z0); this.put('hedge', (a0 + a1) / 2, (z0 + z1) / 2, -Math.atan2(z1 - z0, a1 - a0), L, 1.2, 0.8); }
  ground(k, a, z, w, d = w, t = 0) { this.put(k, a, z, t, w, 0.025, d, 0); }
  scene(name, a, z, t = 0, o = {}) { const [x, y] = this.at(a, z); return this.T.scene(name, x, y, this.rot + t, { lane: 1, ...o }); }
  herd(a, z, r, ids, kind) { this.T.herd(...this.at(a, z), r, ids, kind); }
}
const BEASTS = { cows: [['cow', 'cow', 'calf'], 'town_cattle'], goats: [['goat', 'goat', 'goat', 'goat'], 'town_goats'], bullocks: [['bullock', 'bullock'], 'town_cattle'], horses: [['horse', 'horse', 'horse'], 'town_horses'] };
// a yard of rails with an open gate at its front: what the beasts eat along the back
const pen = (kind) => (B) => { const w = 14, d = 10, s = B.v % 2 ? 1 : -1; B.ground('pavestraw', 0, -0.4, 10.5, 7.6); B.fence(-w / 2, -d / 2, w / 2, -d / 2); B.fence(-w / 2, -d / 2, -w / 2, d / 2); B.fence(w / 2, -d / 2, w / 2, d / 2); B.fence(-w / 2, d / 2, s * 1.2 - 1.4, d / 2); B.fence(s * 1.2 + 1.4, d / 2, w / 2, d / 2);
  B.thing('trough', s * 4.2, -4.2); B.thing('hay', -s * 4.1, -2.1, 0.4, 0.9); B.herd(0.6 * s, -0.4, 3, ...BEASTS[kind]); };
// w, d: the ground a group takes (with its eaves and the step before its doors); low: nothing of it is higher than a man's hips
export const KITS = {
  house: { w: 10, d: 9.6, make: (B) => { B.house(0, 0, -0.6); if (B.v % 3) B.by(B.v % 3 === 1 ? 'jars' : 'logs', 2.4); } },
  pair: { w: 19, d: 9.6, make: (B) => { B.house(0, -4.7, -0.6); B.house(1, 4.7, -0.6); B.by(['jars', 'bench', 'logs', 'bales'][B.v % 4], B.v % 2 ? 6.6 : 2.8); } },
  row: { w: 28.6, d: 9.6, make: (B) => { B.house(0, -9.4, -0.6); B.by(['jars', 'logs', 'bench'][B.v % 3], -11.2); B.house(1, 0, -0.6); B.house(2, 9.4, -0.6); B.by('jars', 7.4, 0.75); B.wall(-6.7, -1.6, -2.8, -1.6, 2); B.wall(2.8, -1.6, 6.7, -1.6, 2); } },
  // a house behind its yard: a low wall to the street, washing, the hearth's wood
  yardhouse: { w: 16, d: 16, make: (B) => { B.house(0, -2.1, -3.6); B.wall(-7.4, 7.3, -1.7, 7.3, 1.5); B.wall(1.1, 7.3, 7.4, 7.3, 1.5); B.wall(-7.4, -7.3, -7.4, 7.3, 1.5); B.wall(7.4, -7.3, 7.4, 7.3, 1.5); B.thing('logs', 6.6, -4.2, PI / 2, 0.9); B.thing('hay', 5.1, 1.2, 0, 0.8); B.thing('jars', -5, 4.2, 0.4, 0.8); B.ground('pavestraw', 3.4, 1.6, 6, 5); } },
  cows: { w: 14.8, d: 11, make: pen('cows') }, goats: { w: 14.8, d: 11, make: pen('goats') }, bullocks: { w: 14.8, d: 11, make: pen('bullocks') }, horses: { w: 14.8, d: 11, make: pen('horses') },
  // an open shed with its fence before it, a cart, hay
  stable: { w: 17, d: 13, make: (B) => { B.known('longshed', 0, -3.6, 0, 15, 4.4, 5.4); B.fence(-7.6, 5.6, -1.6, 5.6); B.fence(1.6, 5.6, 7.6, 5.6); B.fence(-7.6, -0.9, -7.6, 5.6); B.fence(7.6, -0.9, 7.6, 5.6); B.thing('hay', 4.7, 2.5, 0.3); B.thing('trough', -4.8, 3.8); B.ground('pavestraw', 0, 1.8, 13, 6); B.herd(-0.6, 2.4, 2.4, ...BEASTS[B.T.s.id === 'takshashila' || B.T.s.id === 'girivraja' ? 'horses' : 'bullocks']); } },
  shed: { w: 15, d: 10, make: (B) => { const D = B.T.s.id === 'dwaraka'; B.known('longshed', 0, -1.8, 0, 13, 4.2, 5); B.thing('cart', -5, 3.2, 0.1); B.thing(D ? 'bales' : 'sackheap', 1.2, 2.9 + (D ? 0.2 : 0)); B.thing(D ? 'jars' : 'hay', 5.1, 3.1, 0, 0.9); } },
  // a garden behind a low wall: two beds, a tree
  garden: { w: 16, d: 12.6, trees: [[0, -2.6, 0, 0.8]], make: (B) => { B.wall(-7.6, -5.9, 7.6, -5.9); B.wall(-7.6, -5.9, -7.6, 5.9); B.wall(7.6, -5.9, 7.6, 5.9); B.wall(-7.6, 5.9, -1.5, 5.9); B.wall(1.5, 5.9, 7.6, 5.9); B.put('bed', -4.85, -0.6, 0, 4.9, 0.6, 10); B.put('bed', 4.85, -0.6, 0, 4.9, 0.6, 10); } },
  hedged: { w: 14.4, d: 11, make: (B) => { B.hedge(-6.8, -4.9, 6.8, -4.9); B.hedge(-6.8, -4.4, -6.8, 4.9); B.hedge(6.8, -4.4, 6.8, 4.9); B.hedge(-6.3, 4.9, -1.5, 4.9); B.hedge(1.5, 4.9, 6.3, 4.9); B.put('bed', -4.2, 0.15, 0, 4.9, 0.6, 4.8); B.put('bed', 4.2, 0.15, 0, 4.9, 0.6, 4.8); B.thing('bench', 0, -4, 0, 1); } },
  // stalls in a row, what is sold behind them in heaps; and two rows face to face
  stalls: { w: 15.4, d: 7, make: (B) => { for (const [i, a] of [-5, 0, 5].entries()) { B.known('stall', a, -0.6, 0, 3.8, 2.5, 2.5, { see: true, roof: 2.1 }); void i; } B.thing(['bales', 'sackheap', 'jars'][B.v % 3], -2.5, -2.4, 0.3, 0.75); B.thing('jars', 2.5, -2.55, 0, 0.8); B.ground('pavestraw', 0, 1.6, 13, 4); } },
  bazaar: { w: 15.4, d: 15.4, make: (B) => { for (const a of [-5, 0, 5]) { B.known('stall', a, -5.4, 0, 3.8, 2.5, 2.5, { see: true, roof: 2.1 }); B.known('stall', a, 5.4, PI, 3.8, 2.5, 2.5, { see: true, roof: 2.1 }); } B.ground('pavestraw', 0, 0, 14, 8); B.thing('jars', 2.5, -7, 0, 0.7); B.thing('sackheap', -2.5, 7, 0, 0.6); } },
  // a tank with a wall at its back, women at its edge
  tank: { w: 15, d: 13.6, make: (B) => { B.ground('pavewet', 0, 0.6, 14, 12.4); B.put('pool', 0, -1, 0, 11, 0.6, 8); B.wall(-7, -6.3, 7, -6.3, 1.5); B.wall(-7, -6.3, -7, 1.6, 1.5); B.thing('jars', 6, 5.1, 0, 0.9); B.scene('ladies', -1.4, 4.45); } },
  carts: { w: 15, d: 8, make: (B) => { B.thing('cart', -5.4, -1.6, -PI / 2 + 0.06); B.thing('cart', -2, -1.4, -PI / 2 - 0.05); B.thing('cart', 1.4, -1.7, -PI / 2 + 0.04); B.thing('hay', 5.6, -1.6, 0.4); B.thing('trough', 6.3, 3.3, 0.1); B.ground('pavestraw', 1, 0, 11, 6); if (B.v % 2) B.herd(4.4, 1.4, 1.2, ['bullock', 'bullock'], 'town_cattle'); } },
  stack: { w: 9.4, d: 5.4, make: (B) => { const P = [['hay', 'hay', 'logs'], ['logs', 'bales', 'jars'], ['sackheap', 'hay', 'jars'], ['logs', 'logs', 'hay']][B.v % 4]; B.line(-1.7, -4, 1, ...P); } },
  bricks: { w: 9.4, d: 6, make: (B) => { B.line(-2, -4, 1, 'bricks', 'bricks', 'bricks'); B.thing('bricks', -2.6, 1.6, 0.05); B.thing('logs', 1.6, 1.7, 0.04); } },
  // a cloth, two who sell on the ground under it, their sacks behind them
  awning: { w: 8.4, d: 7, make: (B) => { const C = CLOTHS[B.T.s.id]; B.scene('shade', 0, -0.4, 0, { cloth: C[B.v % C.length], ware: B.v % 2 ? 'mat' : 'matpots', ware2: B.v % 2 ? 'matpots' : 'mat' }); B.thing(['bales', 'sackheap', 'jars'][B.v % 3], -2.9, -2.6, 0.2, 0.75); B.thing(['jars', 'bales'][B.v % 2], 2.6, -2.7, 0.7, 0.75); } },
  // the old men under their tree
  elders: { w: 9.6, d: 10.6, trees: [[0, -0.6, 1, 1.05]], make: (B) => { B.put('treeseat', 0, -0.6, 0, 5, 0.6, 5); B.scene('tree', 0, -0.6); } },
  shade: { w: 7, d: 7, trees: [[0, 0, 0, 1]], make: (B) => { B.put('treeseat', 0, 0, 0, 4, 0.55, 4); if (B.v % 2) B.thing('jars', 2.7, 2.2, 0, 0.7); } },
  well: { w: 10.6, d: 10.6, make: (B) => { B.known('well', 0, 0, 0, 2.6, 1.2, 2.6); B.scene('wellside', 0, 0); B.ground('pavewet', 3.4, -2.2, 4.4, 3.4); } },
  // a shrine: a pillar or a pavilion on paving, lamps, one who prays
  pillar: { w: 8, d: 8, make: (B) => { B.ground('pavestone', 0, 0, 7.6); B.known('mast', 0, 0, 0, 3, 13, 3); B.put('lamppost', -2.95, 1.6, 0, 0.7, 1.15, 0.7); B.put('lamppost', 2.95, 1.6, 0, 0.7, 1.15, 0.7); } },
  pole: { w: 4, d: 4, make: (B) => { B.known('mast', 0, 0, 0, 2.4, 13, 2.4); } },
  smith: { w: 9, d: 7.6, make: (B) => { B.wall(-4.2, -3.4, 4.2, -3.4, 2); B.scene('smith', 0.4, 0); B.thing('logs', -3.1, -2.75, 0, 0.7); } },
  washing: { w: 13, d: 7, make: (B) => { for (const z of [-1.8, 0.8]) { B.put('washing', 0, z, 0, 10, 1.5, 1, 0).lift = 1; for (const a of [-5, 5]) B.put('post', a, z, 0, 0.14, 2.6, 0.14); } B.wall(-6.2, -3.3, 6.2, -3.3, 1.4); B.thing('jars', 5.3, 2.75, 0, 0.8); } },
  corner: { w: 11, d: 8, make: (B) => { B.wall(-5, -3.6, 5, -3.6, 1.6); B.wall(-5, -3.6, -5, 2.6, 1.6); B.line(-3.4, 0, 0.9, 'logs', 'hay'); B.thing('jars', -2.5, -1, 0.4, 0.9); } },
  talk: { w: 7, d: 6, make: (B) => { B.wall(-3.2, -2, 3.2, -2, 1.5); B.scene('bench', 0, -1.25); } },
  watch: { w: 6.4, d: 6.4, make: (B) => { B.scene('watch', 0, 0); B.thing('logs', 0, -2.6, 0, 0.8); } },
  play: { w: 9, d: 9, low: 1, make: (B) => { B.scene('play', 0, 0); } },
  churn: { w: 8, d: 7, make: (B) => { B.wall(-3.8, -3.5, 3.8, -3.5, 1.5); B.scene('churn', 0, 0.3); } },
  herdsman: { w: 13, d: 11, make: (B) => { B.herd(0.6, -0.4, 2.6, ['cow', 'cow', 'calf'], 'town_cattle'); B.scene('milking', -1.6, 1.4); B.thing('hay', -5, -3.8, 0.3); B.thing('trough', 3.8, -4.2, 0); } },
  kiln: { w: 11, d: 9, make: (B) => { B.known('kiln', -2.4, -1.4, 0, 4.6, 4.2, 4.6); B.thing('logs', 2.9, -3, 0); B.thing('potrows', 3.1, 0.6); B.thing('jars', -3.6, 3.1, 0.3, 0.8); } },
  granary: { w: 9.4, d: 9.4, make: (B) => { B.known('granary', 0, -0.6, 0, 7.4, 9.6, 7.4); B.thing('sackheap', 3.6, 3.2, 0.3, 0.8); } },
  kiosk: { w: 7.4, d: 7.4, make: (B) => { B.known('kiosk', 0, 0, 0, 5.4, 5.6, 5.4); } },
  nets: { w: 11, d: 7, make: (B) => { B.known('nets', 0, -2, 0, 9, 2.3, 1); B.thing('jars', -3.6, 0.6, 0.2, 0.9); B.thing('bales', 2.8, 1, 0.5, 0.8); } },
  bales: { w: 10, d: 6, make: (B) => { B.line(-1.9, -4, 1.1, 'bales', 'bales', 'sackheap'); B.thing('jars', 0.6, 2.4, 0, 0.8); } },
  stones: { w: 9, d: 5, make: (B) => { B.known('menhir', -2.4, -0.4, 0.2, 2.2, 5.2, 1.6); B.known('menhir', 1.6, 0, -0.3, 1.8, 3.6, 1.4); } },
  rock: { w: 11, d: 9, make: (B) => { B.known('boulder', -1.4, -0.6, 0.3, 7, 5, 5.6); B.known('boulder', 4.6, 3, 0.2, 2.2, 1.5, 2); } },
  // small ones for what is left between the others: a length of low wall or hedge, a heap, a tree of its own
  lowwall: { w: 8.6, d: 3, make: (B) => { B.wall(-4, -0.5, 4, -0.5, 1.25); B.line(-0.26, B.v % 2 ? 0.8 : -2.8, 0.75, ['jars', 'logs', 'sackheap', 'bench'][B.v % 4]); } },
  hedgerow: { w: 8.8, d: 2.2, make: (B) => { B.hedge(-4.2, 0, 4.2, 0); } },
  heap: { w: 5.4, d: 3.4, make: (B) => { B.line(-1.1, -2.2, 0.9, ['hay', 'bales', 'jars', 'logs'][B.v % 4], ['jars', 'sackheap', 'hay', 'jars'][B.v % 4]); } },
  tree: { w: 4.4, d: 4.4, trees: [[0, 0, 0, 0.9]], make: (B) => { if (B.v % 2) B.ground('paveworn', 0, 0, 4.4); } },
  // only the ground: a paved way, a worn one, a round of paving (v: the piece)
  path: { w: 0, d: 0, flat: 1, make: (B, o) => { B.put(['pavestrip', 'pavewhite', 'paveworn'][B.v % 3], 0, 0, 0, o[1], 0.03, o[0], 0); } },
  // worn, wet or straw on the bare ground (made by the tool, FLOOR=1)
  floor: { w: 0, d: 0, flat: 1, make: (B, o) => { B.put(['paveworn', 'pavestraw', 'pavewet'][B.v % 3], 0, 0, 0, o[0], 0.025, o[1], 0); } },
  round: { w: 0, d: 0, flat: 1, make: (B, o) => { B.put(['pave', 'pavestone', 'pavestraw', 'pavewet', 'paveworn'][B.v % 5], 0, 0, 0, o[0], 0.03, o[1] || o[0], 0); } },
  tied: { w: 12, d: 3.6, make: (B) => { for (const [i, a] of [-4.6, -1.9, 2.7].entries()) if (i !== B.v % 3) B.put('horse', a, 0.3, -PI / 2 + 0.12 * (i - 1), 2.3, 1.75, 0.62); B.ground('pavestraw', 0, 0.4, 12, 4); } },
  beasts: { w: 6, d: 6, low: 1, make: (B, o) => { B.herd(0, 0, 2.4, ...BEASTS[o[0]]); } },
  people: { w: 0, d: 0, low: 1, flat: 1, make: (B, o) => { B.scene(o[0], 0, 0, 0, o[1] || {}); } },
};
// the ground of a group in a town's plan: free of a mission's place and of what the plan keeps for the story
const kept = (T, x, y, rot, w, d) => { if (!T.clear(x, y, rot, w, d)) return true; for (const [a, b, c, e] of T.plan.keep || []) { const C = Math.abs(Math.cos(rot)), S = Math.abs(Math.sin(rot)), u = C * w + S * d, v = S * w + C * d; if (x + u > a && x - u < c && y + v > b && y - v < e) return true; } return false; };
// list: [kit, east, north, turn in degrees, which look of it, more (path: length and width...)]
export function* fillSquares(T, list) {
  let c = 0; for (const [k, x, y, deg, v = 0, ...o] of list || []) { const K = KITS[k], rot = deg * PI / 180; if (!K || (!K.flat && kept(T, x, y, rot, K.w / 2, K.d / 2))) continue; if (++c % 8 === 0) yield; const n = T.solids.length; K.make(new Build(T, x, y, rot, v), o); for (let i = n; i < T.solids.length; i++) T.solids[i].sq = x * 1000 + y;          // (whose it is: test_town_squares.mjs)
    if (K.w && !K.low) T.G.put(x, y, rot, K.w / 2, K.d / 2); }
}
// the trees of the groups, as the plans name theirs (town_plans.js trees)
export const treesOf = (list) => (list || []).flatMap(([k, x, y, deg]) => (KITS[k] && KITS[k].trees ? KITS[k].trees : []).map(([a, z, kind, size]) => { const c = Math.cos(deg * PI / 180), s = Math.sin(deg * PI / 180); return [x + a * c + z * s, y + a * s - z * c, kind, size]; }));
