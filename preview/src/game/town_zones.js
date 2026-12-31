// Which part of Hastinapura is where (plan 27, section 6): the blocks of the town, from the north row to the south row, sixteen from west to east.
// h herders and weavers, t teachers and priests, v river quarter, r rich quarter, k the king's, g travellers by the gates, m cloth market, b bazaar, s smiths and
// wheelwrights, y dyers, p potters, d drivers and stables, n plain houses, '.' open ground
export const X0 = [8523, 8587.4, 8651.8, 8716.2, 8780.6, 8845, 8909.4, 8973.8, 9014, 9035.2, 9099.6, 9164, 9228.4, 9292.8, 9357.2, 9421.6], X1 = [8578.4, 8642.8, 8707.2, 8771.6, 8836, 8900.4, 8964.8, 8986, 9026.2, 9090.6, 9155, 9219.4, 9283.8, 9348.2, 9412.6, 9477];
export const Y0 = [8923, 8987.4, 9051.8, 9116.2, 9180.6, 9245, 9309.4, 9373.8, 9435.2, 9499.6, 9564, 9628.4, 9692.8, 9757.2, 9821.6], Y1 = [8978.4, 9042.8, 9107.2, 9171.6, 9236, 9300.4, 9364.8, 9426.2, 9490.6, 9555, 9619.4, 9683.8, 9748.2, 9812.6, 9877];
export const PLAN = [
  '..hhhttttttthvvv', '..hhhttttttthvvv', 'hhhhrttttttthvvv', 'hhhrrrttttttnvvv', 'hhrrrrkkkknnnvvv', 'hhrrrrkkkknnnvvv', 'ggrrrrkkkknnvvvv',
  'gg..rrrbbmmmnvvv', 'g....rrbbmmmnnvv', '.....rrbbmmddnvv', 'g...ssbbbyyy...d', 'ggssssbbbyyy...d', 'ggssssbbbppyd..d', 'ggssssbbbpppdddd', 'gggssssggpppdddd'];
export const letter = (i, j) => (i < 0 || j < 0 || i > 15 || j > 14 ? '.' : PLAN[14 - j][i]);          // (j: from the south)
const at = (A, B, v) => { for (let i = 0; i < A.length; i++) { const lo = i ? (B[i - 1] + A[i]) / 2 : A[0] - 9, hi = i < A.length - 1 ? (B[i] + A[i + 1]) / 2 : B[i] + 9; if (v >= lo && v < hi) return i; } return -1; };
// the part of the town at a point (metres of the world): its letter, or '' outside the walls
export function zoneAt(x, y) { if (x < 8500 || x > 9500 || y < 8900 || y > 9900) return ''; if (x > 8900 && x < 9095 && y > 9428 && y < 9630) return 'k'; const i = at(X0, X1, x), j = at(Y0, Y1, y); return i < 0 || j < 0 ? '.' : letter(i, j); }
// how the walls of a part look: each of mud, lime, ochre, brick times this; the roofs (thatch, tile) times that.  (their corners' own colours: nothing more to draw)
export const TINT = {
  s: [[0.56, 0.52, 0.5], [0.66, 0.62, 0.58]], p: [[1.02, 0.74, 0.58], [1.05, 0.86, 0.72]], y: [[0.76, 0.82, 1.0], [0.92, 0.92, 0.95]], m: [[1.1, 0.95, 0.74], [1.05, 0.98, 0.86]], b: [[1.12, 0.98, 0.8], [1.06, 0.98, 0.9]],
  r: [[1.22, 1.16, 1.06], [1.1, 0.92, 0.82]], k: [[1.2, 1.12, 1.02], [1.1, 0.9, 0.8]], t: [[1.24, 1.22, 1.14], [1.12, 1.08, 0.92]], v: [[0.84, 0.92, 0.9], [0.86, 0.9, 0.86]], d: [[1.0, 0.86, 0.66], [1.0, 0.92, 0.76]],
  h: [[0.98, 0.92, 0.76], [1.0, 1.0, 0.82]], g: [[1.04, 0.92, 0.78], [1.0, 0.95, 0.85]], n: [[1, 0.96, 0.9], [1, 1, 1]],
};
// the things before the houses: what one finds more of in this part, in the place of something else (smaller or as large as that: it stands as free as the other did)
export const SWAP = {
  s: { charpai: 'firewood_stack', chicken_coop: 'grindstone', winnowing_tray: 'grindstone', stool: 'water_pot', dung_cakes_drying: '', dung_wall: '', grain_basket: 'sacks', mortar_pestle: '', basket_stack: '' },
  p: { charpai: 'pot_stack', chicken_coop: 'storage_jar', winnowing_tray: 'pot_group', stool: 'pot_group', grain_basket: 'pot_stack', dung_wall: 'firewood_stack', dung_cakes_drying: '', mortar_pestle: 'water_pot', sacks: 'storage_jar', basket_stack: 'pot_stack' },
  y: { charpai: 'storage_jar', chicken_coop: 'storage_jar', winnowing_tray: '', grain_basket: 'water_pot', dung_wall: '', dung_cakes_drying: '', mortar_pestle: 'water_pot', sacks: 'storage_jar', pot_stack: 'water_pot' },
  m: { dung_wall: '', dung_cakes_drying: '', chicken_coop: 'sacks', mortar_pestle: 'basket_stack', firewood_stack: 'sacks', winnowing_tray: 'basket_stack', hearth: '', fodder_trough: 'sacks' },
  b: { dung_wall: '', dung_cakes_drying: '', chicken_coop: 'sacks', firewood_stack: 'sacks', mortar_pestle: '' },
  r: { dung_wall: '', dung_cakes_drying: '', chicken_coop: 'storage_jar', firewood_stack: '', winnowing_tray: '', fodder_trough: '', hearth: '', mortar_pestle: '', sacks: 'storage_jar', grain_basket: 'storage_jar', pot_stack: 'storage_jar' },
  k: { dung_wall: '', dung_cakes_drying: '', chicken_coop: '', firewood_stack: '', winnowing_tray: '', fodder_trough: '', hearth: '', mortar_pestle: '', sacks: 'storage_jar', grain_basket: 'storage_jar', pot_stack: 'storage_jar', charpai: 'storage_jar', stool: '' },
  t: { dung_wall: '', chicken_coop: 'firewood_stack', winnowing_tray: '', sacks: 'grain_basket', dung_cakes_drying: 'grain_basket', storage_jar: 'water_pot', pot_group: 'water_pot' },
  v: { dung_wall: 'basket_stack', chicken_coop: 'basket_stack', dung_cakes_drying: 'basket_stack', winnowing_tray: 'basket_stack', firewood_stack: 'basket_stack', mortar_pestle: 'water_pot', grain_basket: 'basket_stack' },
  d: { charpai: 'fodder_trough', chicken_coop: 'fodder_trough', winnowing_tray: 'tether_post', stool: 'tether_post', grain_basket: 'sacks', mortar_pestle: 'tether_post', pot_stack: 'water_pot', basket_stack: 'sacks', pot_group: 'water_pot' },
  h: { pot_stack: 'dung_cakes_drying', sacks: 'basket_stack', storage_jar: 'basket_stack', stool: 'tether_post' },
  g: { dung_wall: '', stool: 'tether_post', mortar_pestle: 'water_pot', winnowing_tray: 'grain_basket' },
};
// the fronts of the houses washed with lime, each part in its own colours: [wash, band at the foot] (town_kit.js WASH), and how many of ten houses have it
export const WASHED = { m: [[['cream', 'red'], ['yellow', 'red'], ['rose', 'brown'], ['sky', 'deep']], 7], b: [[['white', 'red'], ['cream', 'red'], ['yellow', 'brown']], 6], y: [[['blue', 'deep'], ['sky', 'deep'], ['blue', 'white']], 8], p: [[['clay', 'white'], ['rose', 'white']], 6], r: [[['white', 'red'], ['white', 'yellow'], ['cream', 'red']], 9], k: [[['white', 'red']], 10], t: [[['white', 'yellow'], ['white', 'red']], 9], v: [[['sky', 'brown'], ['green', 'brown'], ['white', 'deep']], 5], d: [[['yellow', 'brown'], ['cream', 'brown']], 4], g: [[['cream', 'brown'], ['rose', 'white']], 3], h: [[['white', 'brown'], ['cream', 'clay']], 2], n: [[['cream', 'red'], ['white', 'brown']], 3] };
export const WASHES = [...new Set(Object.values(WASHED).flatMap((w) => w[0].flatMap(([a, b]) => [a + ' ' + b, a + ' ' + a, b + ' ' + b])))].map((q) => q.split(' '));
// the washed fronts of a tile, from the short list the generator writes: as town_kit.js wash() has them
export function* washesOf(s) { if (!s) return; const n = s.split(' ').map((v) => parseInt(v, 36)); let at = 0; for (let i = 0; i < n.length; i += 5) { at += n[i]; const ns = at >= 200000, u = (at - 50000 - (ns ? 200000 : 0)) / 100, a = n[i + 1] / 10, b = a + n[i + 2] / 10, z = n[i + 3] / 20, W = WASHES[n[i + 4] % 64], h = Math.floor(n[i + 4] / 64) / 10; yield ns ? ['wash', u, a, u, b, z, z + h, W[0], W[1]] : ['wash', a, u, b, u, z, z + h, W[0], W[1]]; } }
// The list of the things of a tile, column by column in whole numbers (a third of the plain list, packed): shape -> one line for each of its numbers, "<parts of one> <number in base 36> ..."; the first line as steps from thing to thing.
export function packItems(items) {
  const by = {}, out = {}; for (const i of items) (by[i[0]] || (by[i[0]] = [])).push(i.slice(1));
  for (const k in by) { const L = by[k].sort((a, b) => a[0] - b[0]), n = Math.max(...L.map((r) => r.length)); out[k] = []; for (let j = 0; j < n; j++) { const v = L.map((r) => r[j] ?? 0); if (v.some((x) => typeof x === 'string')) { out[k].push('$ ' + v.join(' ')); continue; } const s = [1, 10, 20, 100].find((q) => v.every((x) => Math.abs(x * q - Math.round(x * q)) < 1e-6)) || 100, q = v.map((x) => Math.round(x * s)); out[k].push([s, ...(j ? q : q.map((x, i) => x - (i ? q[i - 1] : 0))).map((x) => x.toString(36))].join(' ')); } }
  return out;
}
export function* itemsOf(P) { for (const k in P) { const C = P[k].map((l, j) => { const v = l.split(' '); if (v[0] === '$') return v.slice(1); const s = +v[0], o = new Float64Array(v.length - 1); let was = 0; for (let i = 1; i < v.length; i++) { const x = parseInt(v[i], 36); was = j ? x : was + x; o[i - 1] = was / s; } return o; }); for (let i = 0; i < C[0].length; i++) yield [k, ...C.map((c) => c[i])]; } }

// which built town this is: a number from its trees, gates and halls.  Every new build of the tiles moves some houses (they keep off the story's places), and what is fitted to the old ones
// would stand in their doors: the list says for which town it was made (make_town_dress.mjs), and a tile that is another one stays without its districts (town_districts.js)
export function tilePrint(place) { let h = 17; const add = (v) => { h = (Math.imul(h, 31) + Math.round(v * 10)) | 0; }; for (const t of place.trees || []) if (!t.town) { add(t.pos[0]); add(t.pos[1]); add(t.size || 1); } for (const b of place.buildings || []) if (b.pos) { add(b.pos[0]); add(b.pos[1]); } return h; }
