// What makes the squares of the four towns places, and who is there: each scene is a small set of things (town_pieces.js) with its people, in a frame of its own
// (a: to its right, z: to its front; metres).  A town's plan says where they stand (town_*.js, life); town_plans.js gives them out as lay.scenes, lay.herds and
// lay.smokes, and
//   city_market.js   sets the people into its one draw, each with his work, by day and by night, and lets him walk his way
//   wild.js          has the cattle and the goats, tied to their place
//   render/feel_look.js (SkyLife) has the smoke of the kilns and the hearths, render/lamps.js the lights by night
// Nothing solid and nobody of it stands on the place of a mission (T.clear), on a street or in a thing that is there already: such a scene is left out
// whole and is named in lay.missed (test_town_life.mjs wants that list empty).
// who(kind, cls, a, z, face, more): kind: what he does (city_market.js DAY), cls: man, woman, old, child, guard; face: where he looks (0 to the front, PI/2 to
//   the right, PI to the back); more: seat (the height he sits on), up (what he stands on), way (the points he walks between), load (pot, sack), n (1: also by
//   night, 2: only by night), x: 1 (left out where the machine is weak), job (his name: city_market.js JOBS), look (his clothes: city_rules.js)
const PI = Math.PI, LOW = 0.02;
const who = (kind, cls, a, z, face = 0, more = {}) => ({ kind, cls, a, z, face, ...more });
// n of them in a bow round (a, z), r off, looking at it; from .. to: which part of the round (0: to the front)
const bow = (n, a, z, r, from, to, f) => Array.from({ length: n }, (_, i) => { const t = n > 1 ? from + (to - from) * i / (n - 1) : (from + to) / 2; return f(a + Math.sin(t) * r, z + Math.cos(t) * r, t + PI, i); });
// there and back again
const back = (l) => [...l, ...l.slice(1, -1).reverse()];
const some = ['man', 'woman', 'old', 'man', 'woman', 'child', 'man', 'old', 'woman'];
const bare = { shawl: false };
// the thing: piece, a, z, turn, width, height, depth, solid
export const SCENES = {
  // the well: paved round it, women with their pots, one draws; two go home and come back
  wellside: (o) => ({ r: 4.6, own: 'well', lights: [['gate', -3.4, -2.6]], set: [['pave', 0, 0, 0, o.w || 8.6, 0.03, o.w || 8.6], ['trough', 3.7, -2.7, 0.5, 2, 0.55, 0.9, 1], ['jars', -2.9, 1.9, 0.7, 1.3, 0.9, 1.2, 1]],
    cast: [who('puller', 'woman', 0, 1.75, PI), who('pot', 'woman', 1.75, 1.05, PI + 1.0), who('friend', 'woman', -1.75, -0.35, 1.2), who('friend', 'woman', -2.35, 0.45, 1.7), who('friend', 'old', 1.8, -1.55, -0.6, { x: 1 }), who('jump', 'child', -1.2, 2.9, 2.4, { x: 1 })] }),
  // one tells the old stories from a stage, a drum beside him, the people sit on mats before him
  story: () => ({ r: 6.6, lights: [['gate', 4.6, 1.6], ['gate', -4.6, 5]], z0: -2.2, z1: 8.6, set: [['stage', 0, 0, 0, 5, 2.9, 3.2, 1], ['rug', 0, 4.6, 0, 6.4, 0.06, 3.6], ['festoon', 0, 8.2, 0, 11, 3.6, 1.2], ['flowers', -3.4, 1.2, 0, 1.3, 0.7, 1.2, 1]], posts: [[-5.5, 8.2], [5.5, 8.2]],
    cast: [who('teller', 'old', -0.3, 0.4, 0, { up: 0.58, job: 'teller' }), who('drum', 'man', 1.5, 0.1, -0.3, { seat: LOW, up: 0.58, job: 'drummer' }),
      ...bow(5, 0, 0.6, 3.1, -0.75, 0.75, (a, z, f, i) => who('hearer', some[i], a, z, f, { seat: LOW + 0.02 })), ...bow(6, 0, 0.6, 4.3, -0.72, 0.72, (a, z, f, i) => who('hearer', some[(i + 3) % 9], a, z, f, { seat: LOW + 0.02, x: i % 2 })),
      ...bow(4, 0, 0.6, 6.1, -0.62, 0.66, (a, z, f, i) => who(i % 2 ? 'watcher' : 'hearing', some[(i * 2 + 1) % 9], a, z, f, { x: i > 1 ? 1 : 0 }))] }),
  // the old men on the terrace under the tree, one before them; children run round it
  tree: () => ({ r: 4.6, own: 'treeseat', lights: [['shrine', 1.7, 1.7]], set: [],
    cast: [...bow(3, 0, 0, 2.05, -0.75, 0.75, (a, z, f, i) => who('elder', i === 1 ? 'man' : 'old', a, z, f + PI, { seat: 0.52, n: i < 2 ? 1 : 0 })), who('friend', 'man', 0.35, 4, PI), who('elder', 'old', -2.05, -0.35, -1.7, { seat: 0.52, x: 1 }),
      who('runner', 'child', 4.4, 0.4, 0, { way: back([[4.4, 0.4], [3.4, 3.7], [0.6, 5.2], [-2.8, 4.2], [-4.5, 0.9]]), quick: 1 }), who('runner', 'child', 2.6, 4.3, 0, { way: back([[2.6, 4.3], [-0.2, 5.5], [-3.6, 3.6], [-4.6, 0.2]]), quick: 1, x: 1 })] }),
  // a teacher on the terrace under his tree, his pupils on the ground before him, one who stands and says his verses (Takshashila)
  lesson: () => ({ r: 5.6, own: 'treeseat', lights: [['shrine', 1.7, 1.7]], set: [],
    cast: [who('teller', 'old', 0, 2.05, 0, { seat: 0.52, job: 'teacher' }), ...bow(4, 0, 0, 4.1, -0.7, 0.7, (a, z, f, i) => who('hearer', i % 2 ? 'child' : 'man', a, z, f, { seat: LOW })), ...bow(4, 0, 0, 5.1, -0.55, 0.55, (a, z, f, i) => who('hearer', i % 2 ? 'man' : 'child', a, z, f, { seat: LOW, x: i % 2 })), who('hearing', 'man', -3.9, 1.7, 1.2)] }),
  // a cloth on poles, the wares on the ground under it
  shade: (o) => ({ r: 2.7, set: [[o.cloth || 'shade', 0, 0, 0, 4.6, 2.75, 3.6]], posts: [[-2.2, -1.7], [2.2, -1.7], [-2.2, 1.7], [2.2, 1.7]],
    cast: [who('ground', 'man', -0.95, -0.85, 0, { seat: LOW, ware: o.ware || 'mat', job: 'seller' }), who('ground', 'woman', 1.05, -0.8, 0, { seat: LOW, ware: o.ware2 || 'matpots', job: 'seller' }), who('buyer', 'woman', -0.75, 1.15, PI), who('buyer', 'man', 1.3, 1.25, PI, { x: 1 })] }),
  // the potters: two at their wheels, one who feeds the fire, one who sets the pots out; what is dry is carried to the kiln
  potters: () => ({ r: 11, z0: -4, z1: 6, set: [['potwheel', -3.6, 1.6, 0, 1, 0.85, 1, 1], ['potwheel', -6.4, 1.9, 0, 1, 0.85, 1, 1], ['potrows', 3, 2.6, 0, 4.4, 0.55, 2.4, 1], ['potrows', 9.1, 2.4, 0.1, 4, 0.55, 2.4, 1], ['shadegold', -5, 1.2, 0, 5, 2.8, 3.8], ['jars', -8.7, 2, 0.4, 1.6, 1.1, 1.5, 1]], posts: [[-7.4, -0.6], [-2.6, -0.6], [-7.4, 3], [-2.6, 3]],
    cast: [who('potter', 'man', -3.6, 0.72, 0, { seat: LOW, job: 'potter' }), who('potter', 'old', -6.4, 1.02, 0, { seat: LOW, job: 'potter' }), who('stoker', 'man', 0.9, -2.2, PI, { job: 'potter', look: bare }), who('buyer', 'woman', 3.2, 4.4, PI, { job: 'potter' }), who('jump', 'child', -1.4, 3.6, 0.5, { x: 1 }),
      who('walk', 'woman', 6.1, 3.2, 0, { way: [[6.1, 4.6], [6.1, 0.2], [2.6, -1.4], [6.1, 0.2]], load: 'pot', job: 'potter' })] }),
  // the smith at his anvil, his boy at the bellows, one who waits for his blade
  smith: () => ({ r: 2.9, set: [['forge', 0, -0.4, 0, 2.6, 1.1, 1.8, 1], ['shade', 0.2, -0.1, 0, 5, 3, 4]], posts: [[-2.2, -2], [2.6, -2], [-2.2, 1.8], [2.6, 1.8]],
    cast: [who('smith', 'man', 0.32, 0.92, PI, { seat: LOW, job: 'smith', look: bare }), who('grind', 'man', -1.75, 0.4, 2.2, { seat: LOW, job: 'smith', look: bare }), who('watcher', 'man', 1.6, 1.9, PI + 0.6)], smoke: [-0.73, 1.2, -0.7, 0.45] }),
  // two on guard, one at each side of a way (o.w: half of it)
  guards: (o) => ({ r: 0.5, z0: -0.5, z1: 0.5, half: 1, set: [], cast: [who('guard', 'guard', -(o.w || 6), 0, 0, { n: 1, job: 'guard' }), who('guard', 'guard', o.w || 6, 0, 0, { n: 1, job: 'guard' })] }),
  // butter: two women at the great jar, one brings milk
  churn: () => ({ r: 2.6, set: [['churnpot', 0, 0, 0, 1.4, 1.35, 1.4, 1], ['rug', -1.3, 0.1, 1.57, 1.6, 0.05, 1], ['rug', 1.3, 0.1, 1.57, 1.6, 0.05, 1], ['jars', 0.1, -1.62, 0, 1.5, 1, 1.4, 1]],
    cast: [who('churner', 'woman', -1.15, 0.1, PI / 2, { seat: LOW + 0.02, job: 'milk' }), who('churner', 'woman', 1.15, 0.1, -PI / 2, { seat: LOW + 0.02, job: 'milk' }), who('pot', 'woman', -0.7, 1.7, PI - 0.3, { job: 'milk' }), who('jump', 'child', 1.1, 1.9, PI + 0.3, { x: 1 })] }),
  // the ring: two pairs hold each other, the teacher; the people stand round the rope, a drum
  wrestlers: () => ({ r: 14, own: 'ring', lights: [['gate', 11.8, 11.8], ['gate', -11.8, 11.8]], set: [['bench', -8, -13.2, 0, 4, 0.5, 0.6, 1], ['bench', -13.2, 0, 1.57, 4, 0.5, 0.6, 1]],
    cast: [...[[-2.6, 1.8, 0.7], [3, -2, -0.5]].flatMap(([a, z, t], i) => [-1, 1].map((e) => who('wrestler', 'man', a + Math.sin(t) * 0.52 * e, z + Math.cos(t) * 0.52 * e, t + (e > 0 ? PI : 0), { up: 0.13, job: 'wrestler', look: bare, x: i }))), who('watcher', 'old', -0.4, -2.6, 0.2, { up: 0.13, job: 'teacher', look: bare }),
      ...bow(5, 0, 0, 11.6, -0.5, 0.55, (a, z, f, i) => who(i % 2 ? 'watcher' : 'hearing', some[(i * 2) % 9], a, z, f)), ...bow(4, 0, 0, 11.7, 1.1, 2.0, (a, z, f, i) => who('watcher', some[(i + 5) % 9], a, z, f, { x: i % 2 })),
      who('drum', 'man', -10.4, 5.4, 2, { seat: LOW, job: 'drummer' }), who('elder', 'old', -13.1, 0.7, PI / 2, { seat: 0.5 }), who('elder', 'man', -13.1, -0.8, PI / 2, { seat: 0.5 }), who('elder', 'man', -7.6, -13.1, 0, { seat: 0.5, x: 1 })] }),
  // at a garden's hedge (it is behind them): one hoes, one waters from her pot, one with flowers
  gardeners: () => ({ r: 6, z0: -0.4, z1: 2.6, half: 1, set: [['flowers', 3.4, 1.4, 0.4, 1.4, 0.75, 1.3, 1]], cast: [who('hoe', 'man', -3.4, 0.7, PI, { job: 'gardener', look: bare }), who('hoe', 'old', 0.6, 0.75, PI, { job: 'gardener', look: bare, x: 1 }), who('buyer', 'woman', 4.9, 0.8, PI + 0.4, { job: 'gardener' }),
    who('walk', 'woman', -1.6, 2.2, 0, { way: [[-1.6, 2], [-6, 2.2], [-1.6, 2], [1.8, 2.2]], load: 'pot', job: 'gardener' })] }),
  // people of the court who stand and talk, a guard behind them
  court: () => ({ r: 2.6, lights: [['gate', -2.2, -1.2]], set: [], cast: [who('friend', 'man', -0.6, 0.35, PI / 2 - 0.3, { job: 'courtier', look: { shawl: true } }), who('friend', 'old', 0.6, 0.45, -PI / 2 - 0.3, { job: 'courtier', look: { shawl: true } }), who('hearing', 'man', 0.05, -0.65, 0, { job: 'courtier', look: { shawl: true } }), who('guard', 'guard', 1.9, -1.5, -0.4, { job: 'guard', x: 1 })] }),
  // women of the court by the water: two sit on a bench, one with flowers
  ladies: () => ({ r: 2.6, z0: -1, z1: 2.2, set: [['bench', 0, 0, 0, 2.6, 0.48, 0.6, 1], ['flowers', 1.9, 0.6, 0, 1.2, 0.7, 1.1, 1]], cast: [who('elder', 'woman', -0.65, 0.06, 0.2, { seat: 0.48 }), who('elder', 'woman', 0.6, 0.06, -0.3, { seat: 0.48 }), who('friend', 'woman', 0.1, 1.65, PI)] }),
  bench: () => ({ r: 1.9, lights: [['gate', 1.9, -0.2]], z0: -0.7, z1: 1.8, set: [['bench', 0, 0, 0, 2.6, 0.48, 0.6, 1]], cast: [who('elder', 'old', -0.6, 0.06, 0.4, { seat: 0.48, n: 1 }), who('elder', 'man', 0.55, 0.06, -0.4, { seat: 0.48, n: 1 }), who('friend', 'man', 0, 1.5, PI, { x: 1 })] }),
  // grain: a cart is unloaded, sacks lie in a heap, one counts; the men carry them to the tower's ladder and come back (o.to: where that is, in the scene's frame)
  grain: (o) => ({ r: 4.4, set: [['sackheap', -1.6, 0, 0.3, 2.8, 1.5, 2.2, 1], ['cart', 1.9, -0.6, 0.2, 3.4, 1.6, 1.9, 1]],
    cast: [who('hearing', 'old', -0.2, 1.7, -0.5, { job: 'granary' }), who('buyer', 'man', -1.5, 1.75, PI, { job: 'granary', look: bare }), who('walk', 'man', 0.4, 2.6, 0, { way: back([[0.4, 2.6], [4.8, 1.5], ...o.to]), load: 'sack', job: 'porter', look: bare }), who('walk', 'man', 4.9, 2.6, 0, { way: back([...[...o.to].reverse(), [4.9, 2.6], [-0.8, 3.2]]), load: 'sack', job: 'porter', look: bare, x: 1 })] }),
  // before the stone serpent: they sit with folded hands, one bows, one brings flowers; at night one keeps the lamps
  worship: () => ({ r: 6.4, own: 'serpent', lights: [['shrine', -3.2, 1.9], ['shrine', 4.6, 0.4]], set: [['pavestone', 0, 0, 0, 11, 0.03, 11], ['flowers', 4.3, 3.1, 0.5, 1.3, 0.7, 1.2, 1], ['lamppost', -3.2, 1.9, 0, 0.7, 1.15, 0.7, 1], ['lamppost', 4.6, 0.4, 0, 0.7, 1.15, 0.7, 1]],
    cast: [...bow(5, 0, 0, 4.1, -0.62, 0.62, (a, z, f, i) => who('worship', some[i], a, z, f, { seat: LOW + 0.03 })), ...bow(3, 0, 0, 5.2, -0.4, 0.4, (a, z, f, i) => who('pray', some[(i + 4) % 9], a, z, f, { x: i % 2 })), who('pray', 'old', 0.75, 3.2, PI + 0.1, { job: 'priest', look: bare, n: 1 }), who('worship', 'man', 0.1, 3.7, PI, { seat: LOW + 0.03, n: 2 })] }),
  // children play, one claps
  play: () => ({ r: 3.8, set: [], cast: [who('runner', 'child', 0, 2.6, 0, { way: bow(7, 0, 0, 2.7, 0, 2 * PI * 6 / 7, (a, z) => [a, z]), quick: 1 }), who('runner', 'child', -2, -1.6, 0, { way: bow(7, 0, 0, 2.7, PI, PI + 2 * PI * 6 / 7, (a, z) => [a, z]), quick: 1, x: 1 }), who('jump', 'child', 0.2, 0, 0.5)] }),
  // people who go through the town with their loads (o.way: the points; o.who: man or woman)
  porter: (o) => ({ r: 0.4, line: 1, set: [], cast: [who('walk', o.who || 'man', o.way[0][0], o.way[0][1], 0, { way: o.way, load: o.load === undefined ? (o.who === 'woman' ? 'pot' : 'sack') : o.load, job: o.job || (o.load === null ? null : 'porter'), look: o.load === null ? undefined : bare, x: o.x || 0 })] }),
  // round a fire at night
  watch: () => ({ r: 2.4, set: [['fire', 0, 0, 0, 1.1, 0.5, 1.1]], cast: [who('elder', 'man', -1.35, 0.2, PI / 2 + 0.1, { seat: LOW, n: 2 }), who('elder', 'old', 0.8, -1.15, -0.6, { seat: LOW, n: 2 }), who('hearer', 'man', 1.2, 0.8, PI + 1, { seat: LOW, n: 2 })] }),
  // a seat for a cart's driver: his cart, its shafts down, the beasts tied beside it (herds)
  cartstop: () => ({ r: 3.4, set: [['cart', 0, 0, 0.1, 3.4, 1.6, 1.9, 1], ['hay', 2.6, -0.9, 0, 1.7, 1.4, 1.7, 1], ['trough', -2.9, 0.2, 1.4, 1.9, 0.55, 0.9, 1]], cast: [who('elder', 'man', 0.4, 1.5, 0.3, { seat: LOW, job: 'driver' }), who('watcher', 'man', -0.9, 1.9, 0.9, { job: 'driver', x: 1 })] }),
  // by a pen or among the cows: one with his stick, a milkmaid with her jar
  herdsmen: () => ({ r: 0.5, half: 1, cow: [-1.9, -2.3, 0.4], set: [], cast: [who('hearing', 'man', -5.2, 5, 1.7, { job: 'cowherd', tool: 'stick', look: bare }), who('milk', 'woman', -2.4, -3.4, 0.4, { seat: LOW, job: 'milk', x: 1 })] }),
  // she milks the cow that stands there (cow: where, a and z, and the way the milkmaid looks: the cow stands across it), one with his stick beside them
  milking: () => ({ r: 1.6, half: 1, cow: [0, -1.15, PI], set: [['jars', -1.5, 0.9, 0.4, 1, 0.8, 0.9, 1]], cast: [who('milk', 'woman', 0, 0, PI, { seat: LOW, job: 'milk' }), who('hearing', 'man', 2.6, 1.8, PI - 0.4, { job: 'cowherd', tool: 'stick', look: bare })] }),
  // what only stands there
  flowerbed: (o) => ({ r: (o.w || 3) / 2, set: [['flowerbed', 0, 0, 0, o.w || 3, 0.5, o.w || 3, 1]], cast: [] }),
  bales: () => ({ r: 1.8, set: [['sackheap', 0, 0, 0, 2.6, 1.4, 2, 1]], cast: [] }),
};

// the scene `name` at (x, y), its front turned by rot (0: south, PI/2: east, PI: north, -PI/2: west)
export function scene(T, name, x, y, rot = 0, o = {}) {
  // (who goes through the town: his scene is the middle of his way)
  if (o.way) { const n = o.way.length, a = o.way.reduce((s, p) => s + p[0], 0) / n, z = o.way.reduce((s, p) => s + p[1], 0) / n; x = a; y = -z; o = { ...o, way: o.way.map((p) => [p[0] - a, p[1] - z]) }; }
  const S = SCENES[name](o), c = Math.cos(rot), s = Math.sin(rot), P = (a, z) => [x + a * c + z * s, y + a * s - z * c], bad = (why) => { T.missed.push(`${name} ${Math.round(x)}, ${Math.round(y)}: ${why}`); return false; };
  const solid = S.set.filter((q) => q[7]), lane = (px, py, r) => T.lanes.some((l) => l.w > 2 && l.p.some((p, i) => { if (!i) return false; const q = l.p[i - 1], e = l.w * 0.4 + r; if ((px < p[0] - e && px < q[0] - e) || (px > p[0] + e && px > q[0] + e) || (py < p[1] - e && py < q[1] - e) || (py > p[1] + e && py > q[1] + e)) return false; const X = p[0] - q[0], Y = p[1] - q[1], v = Math.max(0, Math.min(1, ((px - q[0]) * X + (py - q[1]) * Y) / (X * X + Y * Y || 1))); return Math.hypot(q[0] + X * v - px, q[1] + Y * v - py) < l.w * 0.4 + r; }));
  // (all of it or nothing)
  for (const [k, a, z, t, w, , d] of solid) {
    const [px, py] = P(a, z), m = Math.hypot(w, d) / 2; if (!T.clear(px, py, rot + t, w / 2, d / 2)) return bad(`${k} on a mission's place`); if (!o.lane && lane(px, py, Math.min(w, d) / 2)) return bad(`${k} in a street`);
    if ((T.plan.trees || []).some((q) => Math.hypot(q[0] - px, q[1] - py) < m + 0.5)) return bad(`${k} in a tree`);
    const all = T.solids; for (let i = 0; i < all.length; i++) { const b = all[i], e = b.hw + b.hd + m, X = px - b.x, Y = py - b.y; if (X > e || X < -e || Y > e || Y < -e) continue; const C = Math.cos(b.rot), N = Math.sin(b.rot), dx = px - b.x, dy = py - b.y; if (Math.abs(dx * C + dy * N) < b.hw + Math.min(w, d) / 2 && Math.abs(-dx * N + dy * C) < b.hd + Math.min(w, d) / 2) return bad(`${k} in a ${b.k}`); }
  }
  for (const q of S.cast) if (!q.way) { const [px, py] = P(q.a, q.z); if (!T.clear(px, py, 0, 0.3, 0.3)) return bad(`a ${q.cls} on a mission's place`); }
  for (const [k, a, z, t, w, h, d, hard] of S.set) { const [px, py] = P(a, z); if (k === 'fire') T.put(k, px, py, rot + t, w, h, d, { solid: false }); else T.prop(k, px, py, rot + t, w, h, d, hard ? { solid: true, see: true } : {}); }
  for (const [a, z] of S.posts || []) { const [px, py] = P(a, z); T.solid('pole', px, py, rot, 0.12, 2.6, 0.12, { see: true }); }
  if (S.smoke) { const [px, py] = P(S.smoke[0], S.smoke[2]); T.smokes.push({ x: px, y: py, h: S.smoke[1], k: S.smoke[3] }); }
  for (const [kind, a, z] of S.lights || []) { const [px, py] = P(a, z); if (T.clear(px, py, 0, 0.3, 0.3)) T.lights.push({ kind, x: px, y: py }); }
  if (S.cow) { const [px, py] = P(S.cow[0], S.cow[1]), f = S.cow[2] + PI / 2, a = Math.sin(f), z = Math.cos(f); T.herds.push({ x: px, y: py, r: 0.3, ids: ['cow'], kind: 'town_cattle', stand: Math.atan2(a * c + z * s, z * c - a * s) }); }
  if (S.cast.length) T.scenes.push({ name, x, y, rot, r: S.r, cast: S.cast });
  if (!S.line && !S.half) T.rooms.push([x, y, S.r]); return true;
}
// beasts at a place: ids (cow, calf, bullock, goat), r: how far from it they go
export const herd = (T, x, y, r, ids, kind = 'town_cattle') => { T.herds.push({ x, y, r, ids, kind }); T.rooms.push([x, y, r]); };
