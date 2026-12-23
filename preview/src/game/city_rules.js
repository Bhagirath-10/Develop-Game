// The rules of the living street (city_life.js) without any three.js, so a small node test can check them
// (test_city_rules.mjs): how many people are out at an hour, what they do and where, how each is made to look unlike the
// others round him, and the net of points a person can walk along, made from what stands in a tile's placements (houses,
// props, trees).  Metres of the world: x east, y north (km * 1000).

// ---------------------------------------------------------------- how many are out
// the share of the people out at an hour (population.json's idea for a capital's streets: full at the morning market and
// before dusk, thin at midday, a few with lamps at night)
const HOURS = [[0, 0.3], [4, 0.32], [5, 0.55], [6.5, 1], [11, 1], [12.5, 0.75], [15, 0.75], [16.5, 1], [19, 0.9], [20, 0.5], [22, 0.36], [24, 0.3]];
export function density(hour) {
  const h = ((hour % 24) + 24) % 24;
  for (let i = 0; i < HOURS.length - 1; i++) { const [a, x] = HOURS[i], [b, y] = HOURS[i + 1]; if (h <= b) return x + (y - x) * ((h - a) / (b - a)); }
  return HOURS[0][1];
}
// (Math.hypot makes garbage in a loop)
export const hyp = (a, b) => Math.sqrt(a * a + b * b);
export const isNight = (hour) => hour >= 19.5 || hour < 5.2;
// which greeting fits the hour (city_words.js): at night never a word of the day or the sun, whoever says it
export const greetAt = (hour, r = Math.random()) => (isNight(hour) ? 'greet_night' : r < 0.5 ? 'greet' : hour < 9 ? 'greet_morning' : hour > 16.5 ? 'greet_evening' : 'greet');
// how alive a settlement of this kind is (0: no city people)
export const SETTLED = { capital: 1, city: 1, town: 0.9, fort: 0.5, hill_fort: 0.5, village: 0.5, ghat_village: 0.5, hamlet: 0.3 };
// how many of them wear the whole body on a phone (the others the far one: one draw)
export const whole = (phone, step = 0) => (phone ? [3, 3, 2][step] ?? 3 : 99);
// how a settlement of the land lives (src/land): the walled ones as towns, the small ones as farm villages and herders'
// camps; hermitages, war camps and contest grounds have no passers-by (their people are the story's)
export const SORT = { village: 'village', ghat_village: 'village', forest_village: 'village', hamlet: 'village', camp: 'camp', herders_camp: 'herd' };
Object.assign(SETTLED, { forest_village: 0.42, herders_camp: 0.35, camp: 0.3 });
export const ROAD = { kings_road: 0.25, village_track: 0.14, track: 0.14, pilgrim_path: 0.14 };      // a few travellers
// what is done more or less there than in a town (not named: as in a town)
const DONE = {
  village: { patrol: 0, guard: 0, seller: 0, buyer: 0, hurry: 0.4, porter: 0.6, basket: 1.5, water: 1.4, wood: 1.5, cow: 2.4, goat: 2.4, play: 1.2 },
  herd: { patrol: 0, guard: 0, seller: 0, buyer: 0, hurry: 0.2, porter: 0.2, basket: 0.4, yoke: 0.6, cow: 5, goat: 5 },
  camp: { patrol: 0, guard: 0, seller: 0, buyer: 0, play: 0, water: 0.6, wood: 4, porter: 2, yoke: 1.5 },
  road: { stroll: 1, bundle: 3, staff: 1.5, porter: 1.6, yoke: 1.4, basket: 1, wood: 0.8, cow: 1.2, hurry: 0.6, lamp: 0.5 },
};

// the most people round the hero on each kind of machine
export function budget(T) {
  let n = !T ? 12 : T.phone ? [14, 12, 7][T.step || 0] ?? 12 : T.name === 'high' ? 20 : T.name === 'medium' ? 15 : 11;
  if (T && T.battery) n = Math.min(n, T.phone ? 7 : 9);
  return n;
}

// ---------------------------------------------------------------- the bodies
// who may lend a passer-by his body: ordinary people only, never one of the epic (people.js, cast.js).  p_: the hero's
// own people of the story, used while the ordinary bodies (b_*) are not in the phone's first pack; o_: other townsmen.
//   heir: what class of person he can play; the first ones are taken first
export const BODIES = {
  woman: ['b_townswoman_1', 'b_townswoman_2', 'b_village_woman', 'b_maid', 'o_shona', 'o_w_cowherd_widow', 'p_vasanti'],
  man: ['b_townsman_1', 'b_porter', 'b_townsman_2', 'b_farmer', 'b_gopa', 'b_townsman_young', 'o_kshema', 'o_vishvaka', 'o_bahu', 'p_bhanu', 'o_armoury_master'],
  old: ['b_townsman_old', 'b_gopa_old', 'o_dyuman', 'o_armoury_master', 'o_bahu'],
  child: ['b_boy_small', 'b_girl', 'o_w_nishada_boy', 'p_bhanu', 'p_vasanti'],
  guard: ['b_padati_1', 'b_guard_palace', 'b_padati_2', 'town_chowki_veeru', 'o_bahu', 'o_armoury_master'],
};
const REAL_CHILD = /^(b_boy_small|b_girl|o_w_nishada_boy|town_cowherd_gopu)$/;
const WOMAN = /^(b_townswoman|b_village_woman|b_maid|b_girl|o_shona|o_w_cowherd|p_vasanti|b_old_woman)/;
export const sexOf = (body) => (WOMAN.test(body) ? 'female' : 'male');
export const realChild = (body) => REAL_CHILD.test(body);
// the class of each of the first n people, so any number of them is a good mix of a street
const MIX = ['woman', 'man', 'man', 'woman', 'child', 'old', 'man', 'woman', 'guard', 'man', 'woman', 'man', 'child', 'woman', 'old', 'man', 'woman', 'guard', 'man', 'child', 'woman', 'man', 'old', 'man'];
export const classOf = (i) => MIX[i % MIX.length];
// the body of the i-th person: of his class, one that is here, few different ones (kinds: at most so many models in
// memory; each costs pictures on the graphics card), and not the hero's own
export function bodyFor(i, here, { hero = null, kinds = 2 } = {}) {
  const cls = classOf(i); const l = BODIES[cls].filter((b) => b !== hero && here(b)).slice(0, cls === 'man' ? kinds + 1 : kinds);
  if (!l.length) return null;
  let k = 0; for (let j = 0; j < i; j++) if (classOf(j) === cls) k++;
  return { body: l[k % l.length], cls };
}

// ---------------------------------------------------------------- how they look
// dyes of the time (linear rgb): unbleached cotton, white, ochre, turmeric, madder, brick, indigo, faded indigo, leaf,
// moss, earth, charcoal, saffron, plum.  Duller than a dyer's sample card: the sun, the filmic curve and the grade of the
// picture (render/look.js) make every strong colour stronger, and these stand on a grey brown ground
export const DYES = {
  cotton: [0.38, 0.32, 0.225], white: [0.47, 0.44, 0.37], ochre: [0.31, 0.185, 0.075], turmeric: [0.36, 0.24, 0.075], madder: [0.215, 0.062, 0.042], brick: [0.235, 0.11, 0.066],
  indigo: [0.054, 0.066, 0.092], faded: [0.133, 0.153, 0.178], leaf: [0.088, 0.115, 0.058], moss: [0.14, 0.14, 0.075], earth: [0.145, 0.098, 0.06], charcoal: [0.06, 0.055, 0.05], saffron: [0.36, 0.165, 0.055], plum: [0.115, 0.052, 0.07],
};
const FOR = {
  man: { lower: ['cotton', 'white', 'ochre', 'faded', 'earth', 'moss', 'brick', 'cotton'], upper: ['madder', 'indigo', 'turmeric', 'leaf', 'cotton', 'saffron', 'earth', 'plum'], head: ['madder', 'white', 'saffron', 'indigo', 'moss', 'turmeric', 'cotton', 'faded'] },
  // (no brick for women: beside the skin it reads as skin, and a covered back looked bare)
  woman: { lower: ['madder', 'indigo', 'turmeric', 'leaf', 'plum', 'moss', 'saffron', 'faded', 'cotton'], upper: ['turmeric', 'indigo', 'madder', 'leaf', 'white', 'plum', 'ochre'], head: ['madder', 'turmeric', 'white', 'leaf', 'saffron', 'faded', 'moss', 'plum', 'indigo'] },
  guard: { lower: ['cotton', 'white'], upper: ['madder'], head: ['madder', 'brick'] },
};
FOR.old = { ...FOR.man, lower: ['white', 'cotton', 'white', 'ochre'], head: ['white', 'cotton', 'saffron'] };
FOR.child = { lower: ['turmeric', 'madder', 'faded', 'leaf', 'cotton', 'saffron'], upper: ['madder', 'indigo', 'turmeric', 'white', 'leaf'], head: ['madder'] };
const pick = (l, r) => l[Math.min(l.length - 1, Math.floor(r() * l.length))];
export function randomLook(body, cls, r) {
  const F = FOR[cls] || FOR.man, woman = sexOf(body) === 'female';
  const lower = pick(F.lower, r); let upper = pick(F.upper, r); if (upper === lower) upper = pick(F.upper, r);
  const old = cls === 'old', child = cls === 'child';
  return {
    body, cls, lower, upper,
    // a man's turban or his bare head; a woman's veil or her hair
    head: child ? null : woman ? (r() < 0.62 ? pick(F.head, r) : null) : cls === 'guard' || r() < 0.6 ? pick(F.head, r) : null,
    beard: child || woman ? 'none' : old ? 'grey' : r() < (cls === 'guard' ? 0.7 : 0.4) ? 'dark' : r() < 0.5 ? 'moustache' : 'none',
    shawl: !child && cls !== 'guard' && r() < (old ? 0.75 : 0.4),
    skin: 0.95 + r() * 0.55,
    tall: (child ? 0.62 + r() * 0.1 : (woman ? 0.95 : 0.96) + r() * 0.1 - (old ? 0.03 : 0)), wide: child ? 1 : old ? 0.93 + r() * 0.08 : 0.92 + r() * 0.2,
  };
}
// how unlike two people look (0: twins).  What the eye takes first from ten metres: the cloth's colours, the head, size
const hue = (a, b) => { if (a === b) return 0; if (!a || !b) return 1; const p = DYES[a], q = DYES[b]; return Math.min(1, 1.9 * hyp(Math.sqrt(p[0]) - Math.sqrt(q[0]), Math.sqrt(p[1]) - Math.sqrt(q[1]), Math.sqrt(p[2]) - Math.sqrt(q[2])) + 0.1); };
export function unlike(a, b) {
  let d = 2 * hue(a.lower, b.lower) + 1.2 * hue(a.upper, b.upper) + 1.4 * hue(a.head, b.head);
  if ((a.cls === 'child') !== (b.cls === 'child')) d += 2.5;
  if (sexOf(a.body) !== sexOf(b.body)) d += 2; else if (a.body !== b.body) d += 1;
  if (a.beard !== b.beard) d += 0.4; if (a.shawl !== b.shawl) d += 0.4;
  d += Math.min(0.8, Math.abs(a.tall - b.tall) * 6) + Math.min(0.5, Math.abs(a.wide - b.wide) * 3) + Math.min(0.4, Math.abs(a.skin - b.skin) * 1.2);
  return d;
}
export const TWINS = 1.7;            // under this two people would be taken for the same one
// a look for this body, the one of some tries that is least like anybody of `others`
export function lookFor(body, cls, others, r = Math.random, tries = 14) {
  let best = null, bs = -1;
  for (let i = 0; i < tries; i++) {
    const l = randomLook(body, cls, r); let s = 99;
    for (const o of others) if (o) s = Math.min(s, unlike(l, o));
    if (s > bs) { bs = s; best = l; }
  }
  best.apart = Math.round(bs * 100) / 100;
  return best;
}

// ---------------------------------------------------------------- what they do
// who: the classes that do it; at: the kind of place (null: walks the street); w: how often, by day; night: at night;
// morning: times w before noon; speed (m/s); load: what he carries (city_look.js); max: at most so many at once
export const ROLES = {
  stroll:   { who: ['man', 'woman', 'old'], w: 2.2, night: 0.5, speed: [1.0, 1.3] },
  hurry:    { who: ['man', 'woman'], w: 0.9, night: 0.3, speed: [1.5, 1.75], max: 2 },
  water:    { who: ['woman'], w: 2.2, morning: 1.5, night: 0, speed: [0.95, 1.15], load: 'pot' },
  basket:   { who: ['woman', 'man'], w: 1.5, morning: 1.5, night: 0, speed: [1.0, 1.2], load: 'basket' },
  porter:   { who: ['man'], w: 1.8, morning: 1.3, night: 0.1, speed: [1.0, 1.2], load: 'sack' },
  wood:     { who: ['man', 'woman', 'old'], w: 1.0, night: 0, speed: [0.95, 1.1], load: 'wood', max: 2 },
  yoke:     { who: ['man'], w: 1.7, morning: 1.4, night: 0, speed: [1.1, 1.3], load: 'yoke', max: 2 },
  bundle:   { who: ['man', 'woman', 'child'], w: 1.0, night: 0.2, speed: [1.0, 1.25], load: 'bundle', max: 2 },
  staff:    { who: ['old'], w: 2.6, night: 0.4, speed: [0.72, 0.9], load: 'staff' },
  cow:      { who: ['man', 'old'], w: 1.3, night: 0, speed: [0.85, 0.95], load: 'lead', animal: 'cow', max: 1 },
  goat:     { who: ['child', 'man', 'woman'], w: 1.4, night: 0, speed: [0.85, 0.95], load: 'lead', animal: 'goat', max: 1 },
  play:     { who: ['child'], w: 3, night: 0, speed: [2.3, 3.0], run: true },
  patrol:   { who: ['guard'], w: 1.5, night: 3, speed: [1.05, 1.15], load: 'spear', max: 2 },
  lamp:     { who: ['man', 'woman', 'old'], w: 0, night: 4, speed: [0.95, 1.2], load: 'lamp' },
  // at a place
  seller:   { who: ['man', 'woman', 'old'], at: 'stall', w: 6, night: 0, stay: [180, 400] },
  buyer:    { who: ['man', 'woman', 'old'], at: 'counter', w: 4, morning: 1.6, night: 0, stay: [25, 70] },
  guard:    { who: ['guard'], at: 'gate', w: 9, night: 9, load: 'spear', stay: [600, 900] },
  sweeper:  { who: ['woman'], at: 'door', w: 1.6, morning: 1.6, night: 0, stay: [60, 140], max: 1 },
  squat:    { who: ['woman', 'old', 'man'], at: 'work', w: 1.4, night: 0, stay: [80, 180], max: 2 },
  sit:      { who: ['old', 'man', 'woman'], at: 'cot', w: 1.6, night: 0.2, stay: [90, 200], max: 2 },
  draw:     { who: ['woman'], at: 'well', w: 5, morning: 1.5, night: 0, stay: [40, 80], max: 2 },
  pray:     { who: ['old', 'woman', 'man'], at: 'shrine', w: 3, night: 0.3, stay: [20, 45], max: 1 },
  talk:     { who: ['man', 'woman', 'old'], at: 'street', w: 2.6, night: 0.5, stay: [50, 130], pair: true },
};
export const isPost = (role) => !!ROLES[role].at;
// a role for a person of this class: weighted, the ones already done by many (have: role -> how many) less, only the
// places there are (places: Set of kinds free near by)
export function roleFor(cls, { hour = 10, have = {}, places = new Set(), animals = new Set(), sort = 'town', r = Math.random } = {}) {
  const night = isNight(hour), done = DONE[sort]; const list = []; let sum = 0;
  for (const [id, R] of Object.entries(ROLES)) {
    if (!R.who.includes(cls)) continue;
    if (R.at && R.at !== 'street' && !places.has(R.at)) continue;
    if (R.animal && !animals.has(R.animal)) continue;
    const n = have[id] || 0; if (R.max && n >= R.max) continue;
    let w = night ? R.night ?? 0 : R.w * (hour < 12 ? R.morning || 1 : 1);
    if (done) w *= done[id] ?? (sort === 'road' ? 0 : 1);
    if (!w) continue;
    w /= 1 + n * 1.3; sum += w; list.push([id, w]);
  }
  if (!list.length) return 'stroll';
  let x = r() * sum; for (const [id, w] of list) { x -= w; if (x <= 0) return id; }
  return list[list.length - 1][0];
}

// ---------------------------------------------------------------- where they can walk
// the room a thing takes on the street (m from its middle)
const PROP_R = { water_pot: 0.25, pot_stack: 0.3, storage_jar: 0.45, pot_group: 0.65, grain_basket: 0.35, basket_stack: 0.6, winnowing_tray: 0.35, charpai: 0.95, stool: 0.25, mortar_pestle: 0.5, grindstone: 0.5, hearth: 0.65,
  firewood_stack: 0.7, cloth_line: 1.6, dung_cakes_drying: 0.6, dung_cake_stack: 0.85, dung_wall: 0.9, straw_heap: 1.9, grain_drying_mat: 1.5, sacks: 0.8, fodder_trough: 0.8, water_trough: 1.0, tether_post: 0.8, hitching_rail: 1.6,
  chicken_coop: 0.65, fence_wattle: 1.3, fence_rail: 1.3, well: 1.85, shrine: 0.7, tree_platform: 2.15, cart_solid: 2.2, cart_spoked: 2.2, yoke: 0.8, stall_pottery: 2.0, stall_cloth: 1.9, stall_vegetables: 1.9, stall_metalware: 1.9,
  archery_target: 0.8, weapon_rack: 0.9, cow: 1.2, bullock: 1.3, calf: 0.8, goat: 0.65, dog: 0.5, chicken: 0.2, horse: 1.3 };
// the long ones as boxes that lie as they are turned: [x0, y0, x1, y1] about their middle (game/world/life.json)
const PROP_BOX = { stall_pottery: [-2.0, -1.6, 2.0, 1.3], stall_cloth: [-1.85, -1.6, 1.85, 1.3], stall_vegetables: [-1.85, -1.6, 1.85, 1.3], stall_metalware: [-1.85, -1.6, 1.85, 1.3], charpai: [-0.98, -0.47, 0.98, 0.47],
  cart_solid: [-1.05, -3.27, 1.05, 1.37], cart_spoked: [-1.05, -3.27, 1.05, 1.37], fence_wattle: [-1.3, -0.12, 1.3, 0.12], fence_rail: [-1.3, -0.12, 1.3, 0.12], cloth_line: [-1.7, -0.3, 1.7, 0.3], hitching_rail: [-1.6, -0.25, 1.6, 0.25] };
const BUILD_R = { hut: 4, round_hut: 3.6, palace: 0, gate: 0 };
export const CELL = 8, FAR = 4;              // the net's mesh (m), and the farthest a wall is looked for (m)
const BIN = 8;
// what stands in one tile: boxes [x0, y0, x1, y1], turned boxes [x, y, cos, sin, x0, y0, x1, y1] and discs [x, y, r], found by the 8 m square they reach into
export class Solids {
  constructor(boxes = [], discs = []) {
    this.bins = new Map(); this.n = boxes.length + discs.length;
    for (const b of boxes) this.put(b[0], b[1], b[2], b[3], b);
    for (const d of discs) this.put(d[0] - d[2], d[1] - d[2], d[0] + d[2], d[1] + d[2], d);
  }
  put(x0, y0, x1, y1, o) {
    for (let i = Math.floor((x0 - FAR) / BIN); i <= Math.floor((x1 + FAR) / BIN); i++) for (let j = Math.floor((y0 - FAR) / BIN); j <= Math.floor((y1 + FAR) / BIN); j++) {
      const k = i * 100003 + j; let l = this.bins.get(k); if (!l) this.bins.set(k, (l = [])); l.push(o);
    }
  }
  // how far the nearest of them is from x, y: at most FAR; below 0 inside one
  // (ex, ey: a thing that is not counted, by its middle: the stall he stands at)
  room(x, y, ex, ey) {
    const l = this.bins.get(Math.floor(x / BIN) * 100003 + Math.floor(y / BIN)); let d = FAR; if (!l) return d;
    for (let n = 0; n < l.length; n++) {
      const o = l[n]; let v;
      if (ex !== undefined && o.length !== 4 && Math.abs(o[0] - ex) < 0.01 && Math.abs(o[1] - ey) < 0.01) continue;
      if (o.length === 3) v = hyp(o[0] - x, o[1] - y) - o[2];
      else if (o.length === 8) {
        const px = x - o[0], py = y - o[1], a = px * o[2] + py * o[3], b = py * o[2] - px * o[3], dx = Math.max(o[4] - a, a - o[6]), dy = Math.max(o[5] - b, b - o[7]);
        v = dx > 0 && dy > 0 ? hyp(dx, dy) : Math.max(dx, dy);
      } else {
        const dx = Math.max(o[0] - x, x - o[2]), dy = Math.max(o[1] - y, y - o[3]);
        v = dx > 0 && dy > 0 ? hyp(dx, dy) : Math.max(dx, dy);
      }
      if (v < d) d = v;
    }
    return d;
  }
}
// a tile's placements as Solids, in world metres (ox, oy: the tile's south-west corner); a generator, so a phone does it in
// pieces between frames
export function* fillSolids(S, place, ox, oy) {
  let n = 0; const box = (x0, y0, x1, y1) => S.put(x0, y0, x1, y1, [x0, y0, x1, y1]), disc = (x, y, r) => S.put(x - r, y - r, x + r, y + r, [x, y, r]);
  for (const b of place.buildings || []) {
    if (b.box) box(ox + b.box[0], oy + b.box[1], ox + b.box[2], oy + b.box[3]);
    else if (b.pos) { const r = b.r || (BUILD_R[b.kind] ?? 3.5); if (r) disc(ox + b.pos[0], oy + b.pos[1], r); }
    // (a gatehouse: its two towers, the way through between them; pipeline/city.py gate)
    if (b.kind === 'gate' && b.pos) { const a = ((b.yaw_deg ?? 0) * Math.PI) / 180, x = ox + b.pos[0], y = oy + b.pos[1]; for (const q of [[-11.3, -3.05], [3.05, 11.3]]) S.put(x - 14, y - 14, x + 14, y + 14, [x, y, Math.cos(a), Math.sin(a), q[0], -7.6, q[1], 7.6]); }
    if (++n % 20 === 0) yield;
  }
  for (const t of place.trees || []) { disc(ox + t.pos[0], oy + t.pos[1], 0.35 + 0.25 * (t.size || 1)); if (++n % 150 === 0) yield; }
  for (const t of place.life || []) {
    const b = t.type === 'prop' && PROP_BOX[t.id];
    if (b) { const x = ox + t.pos[0], y = oy + t.pos[1], R0 = hyp(Math.max(-b[0], b[2]), Math.max(-b[1], b[3])); S.put(x - R0, y - R0, x + R0, y + R0, [x, y, Math.cos(t.rot || 0), Math.sin(t.rot || 0), ...b]); if (++n % 150 === 0) yield; continue; }
    disc(ox + t.pos[0], oy + t.pos[1], (PROP_R[t.id] ?? 0.6) + (t.type === 'animal' && /walk|trot/.test(t.clip || '') ? 1.5 : 0)); if (++n % 150 === 0) yield; }
  for (const s of place.dressSolids || []) disc(ox + s.x, oy + s.y, s.r);
}
// a settlement of the land (src/land/towns.js layout): its walls, houses and stalls as turned boxes, a pen as a disc
export function* fillLay(S, lay, ox, oy) {
  let n = 0; for (const b of lay.solids) {
    const x = ox + b.x, y = oy + b.y, R0 = b.ring ? b.ring + 0.4 : hyp(b.hw, b.hd);
    S.put(x - R0, y - R0, x + R0, y + R0, b.ring ? [x, y, R0] : [x, y, Math.cos(b.rot), Math.sin(b.rot), -b.hw, -b.hd, b.hw, b.hd]); if (++n % 150 === 0) yield;
  }
}
// what hides a man: the walls and houses of such a place (not the stalls, the wells, the tents), a little smaller than
// they are, up to where their roofs lean in: x, y, cos, sin, half width, half depth, top
export class Blocks {
  constructor(lay, ox, oy, base) {
    this.b = []; for (const it of lay.items) if (/^(wall|tower|flat|tall|thatch|round)$/.test(it.k) && !it.lift && it.h >= 3) { const q = it.k === 'round' ? 0.35 : 0.47; this.b.push(ox + it.x, oy + it.y, Math.cos(it.rot), Math.sin(it.rot), it.w * q, it.k === 'wall' ? it.d * 0.25 : it.d * q, base + it.h * (it.k === 'thatch' || it.k === 'round' ? 0.72 : 0.95)); }
  }
  // is the line from (ax, ay, height az) to (bx, by, bz) stopped?  (one that starts inside a house is not)
  hide(ax, ay, az, bx, by, bz) {
    const B = this.b, dx = bx - ax, dy = by - ay;
    for (let i = 0; i < B.length; i += 7) {
      const hw = B[i + 4], hd = B[i + 5], r = hw + hd, cx = B[i], cy = B[i + 1]; if ((cx + r < ax && cx + r < bx) || (cx - r > ax && cx - r > bx) || (cy + r < ay && cy + r < by) || (cy - r > ay && cy - r > by)) continue;
      const c = B[i + 2], s = B[i + 3], px = (ax - cx) * c + (ay - cy) * s, py = (ay - cy) * c - (ax - cx) * s, ux = dx * c + dy * s, uy = dy * c - dx * s; let t0 = 0, t1 = 1;
      if (Math.abs(ux) < 1e-9) { if (Math.abs(px) > hw) continue; } else { const a = (-hw - px) / ux, b = (hw - px) / ux; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (Math.abs(uy) < 1e-9) { if (Math.abs(py) > hd) continue; } else { const a = (-hd - py) / uy, b = (hd - py) / uy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (t0 > 0 && t0 < t1 && Math.max(az + (bz - az) * t0, az + (bz - az) * t1) < B[i + 6]) return true;
    }
    return false;
  }
}
// a road of the land as a narrow street: room is how far one is from its edge; below 0 off it (segs: ax, ay, bx, by, half)
export class Strip {
  constructor() { this.segs = []; }
  room(x, y) {
    let best = -FAR; const L = this.segs;
    for (let i = 0; i < L.length; i += 5) {
      const ax = L[i], ay = L[i + 1], h = L[i + 4], dx = L[i + 2] - ax, dy = L[i + 3] - ay, px = x - ax, py = y - ay; const l2 = dx * dx + dy * dy; let t = l2 > 0 ? (px * dx + py * dy) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - dx * t, ey = py - dy * t, v = h - Math.sqrt(ex * ex + ey * ey); if (v > best) best = v;
    }
    return best > FAR ? FAR : best;
  }
}
export function solidsOf(place, ox, oy) { const S = new Solids(); for (const _ of fillSolids(S, place, ox, oy)); return S; }
// The net: at most one point in each 8 m square, where there is the most room; two points are joined when a person can
// go straight from one to the other.  Squares are looked at when somebody needs them and kept (prune drops the far ones).
export class StreetNet {
  // solidsAt(x, y) -> Solids or null (no built land there)
  constructor(solidsAt) { this.at = solidsAt; this.cells = new Map(); }
  room(x, y, ex, ey) { const s = this.at(x, y); return s ? s.room(x, y, ex, ey) : -1; }
  key(i, j) { return i * 1000003 + j; }
  node(i, j) {
    const k = this.key(i, j); let n = this.cells.get(k); if (n !== undefined) return n;
    if (!this.at((i + 0.5) * CELL, (j + 0.5) * CELL)) return null;            // (no land there yet: not remembered)
    let best = null, bs = 1.15;
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) {
      const x = (i + (a + 0.5) / 5) * CELL, y = (j + (b + 0.5) / 5) * CELL; const m = this.room(x, y);
      const s = Math.min(m, 3.4) - 0.05 * hyp(a - 2, b - 2);
      if (s > bs) { bs = s; best = { x, y, room: m, i, j, next: null, bad: null, ok: undefined }; }
    }
    // not on top of the next square's point (the two sides of one lane)
    if (best) for (let a = -1; a <= 1 && best; a++) for (let b = -1; b <= 1; b++) { const o = this.cells.get(this.key(i + a, j + b)); if (o && hyp(o.x - best.x, o.y - best.y) < 3.6) { best = null; break; } }
    this.cells.set(k, best); return best;
  }
  // the least room on the straight way
  way(ax, ay, bx, by, ex, ey) {
    const d = hyp(bx - ax, by - ay), n = Math.max(1, Math.ceil(d / 0.8)); let m = FAR;
    for (let i = 0; i <= n; i++) { const v = this.room(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, ex, ey); if (v < m) { m = v; if (m < 0.3) return m; } }
    return m;
  }
  next(n) {
    if (n.next) return n.next;
    const out = [];
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      if (!a && !b) continue; const o = this.node(n.i + a, n.j + b); if (!o) continue;
      const d = hyp(o.x - n.x, o.y - n.y); if (d > 15) continue;
      const w = this.way(n.x, n.y, o.x, o.y); if (w >= 0.65) out.push({ n: o, d, room: w });
    }
    return (n.next = out);
  }
  // the way n -> o was found shut by a wall the placements do not tell of
  shut(n, o) { if (n.next) n.next = n.next.filter((e) => e.n !== o); if (o.next) o.next = o.next.filter((e) => e.n !== n); }
  // the points within r of x, y (at most `make` new squares looked at; the rest next time)
  near(x, y, r, make = 40) {
    const out = []; let made = 0; this.short = false;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) {
      const cx = (i + 0.5) * CELL - x, cy = (j + 0.5) * CELL - y; if (cx * cx + cy * cy > r * r) continue;
      let n = this.cells.get(this.key(i, j));
      if (n === undefined) { if (made >= make) { this.short = true; continue; } made++; n = this.node(i, j); }
      if (n) out.push(n);
    }
    return out;
  }
  nearest(x, y, r = 14) {
    let best = null, bd = r;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) {
      const n = this.node(i, j); if (!n) continue; const d = hyp(n.x - x, n.y - y); if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  prune(x, y, r) { for (const [k, n] of this.cells) if (!n || hyp(n.x - x, n.y - y) > r) this.cells.delete(k); }
}
// the next point for somebody at n who came along (hx, hy): on in his direction where he can, now and then into another
// lane, back only at a dead end; toward (tx, ty) when he has strayed far from the hero (pull 0..1); skip(node): not there
export function chooseNext(net, n, hx, hy, { tx = 0, ty = 0, pull = 0, skip = null, r = Math.random } = {}) {
  let best = null, bs = -1e9; const hl = hyp(hx, hy);
  for (const e of net.next(n)) {
    if (skip && skip(e.n)) continue;
    const dx = (e.n.x - n.x) / e.d, dy = (e.n.y - n.y) / e.d;
    let s = r() * 0.55 + Math.min(e.room, 2.5) * 0.12 - Math.abs(e.d - 8) * 0.02;
    if (hl > 0) { const c = (dx * hx + dy * hy) / hl; s += c * 1.1; if (c < -0.5) s -= 1.5; }
    if (pull > 0) { const px = tx - n.x, py = ty - n.y, pl = hyp(px, py) || 1; s += pull * 1.6 * (dx * px + dy * py) / pl; }
    if (s > bs) { bs = s; best = e; }
  }
  return best;
}
