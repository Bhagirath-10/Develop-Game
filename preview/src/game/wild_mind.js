// How the wild animals think (wild.js): which herds live where, who leads, when they look up, flee, warn and charge,
// how they keep their spacing and find their way round trees, walls and water.  No three.js, no page: plain numbers in
// absolute metres (x east, z south), so `node preview/test_wild_mind.mjs` checks all of it in a second.
//
// The world is asked through `env` (wild.js Sense; a made-up field in the test):
//   h(x, z)          the ground's height, NaN off the land
//   free(x, z, r)    may a body of radius r stand here (no tree, wall, house, prop, deep water, edge of the land)?
//   open(x, z)       good ground for grazing (not a road, a yard, a field of crops, a street)
//   town(x, z)       metres to the nearest house (1e9: none near)
//   fire(x, z)       metres to the nearest fire
//   home(x, z)       metres to the nearest village, town or camp of the whole land (may be missing)
//   road(x, z, r)    is there a road within r? (may be missing)
//   water(x, z, r)   is there water within r?      cover(x, z, r)   the number of trees within r
// Nothing here makes garbage while it runs: herds and their members are made once, points are written into fields.

const TAU = Math.PI * 2;
export const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export function hash(...n) { let h = 2166136261; for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); } h ^= h >>> 15; return h >>> 0; }
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- the species, by the id of the model in the manifest
// (a species takes part as soon as its model is there).  r: the body's half width with a little air, len: half length
// (m); hp: what it takes to kill one; dharma: what killing one costs (doc 12 C13: a cow -10); turn: rad/s at a walk;
// solid: the hero cannot walk through it (a small one steps aside); tough: weapons only anger it
export const SPECIES = {
  cow: { r: 0.55, len: 1.1, hp: 70, dharma: -10, turn: 1.3, solid: true, call: 'moo_cow', tint: 0.1 },
  bullock: { r: 0.6, len: 1.2, hp: 80, dharma: -10, turn: 1.2, solid: true, call: 'moo_bullock', tint: 0.1 },
  calf: { r: 0.34, len: 0.7, hp: 30, dharma: -10, turn: 2.2, call: 'moo_calf', tint: 0.08 },
  goat: { r: 0.32, len: 0.55, hp: 25, dharma: -2, turn: 2.6, call: 'bleat', tint: 0.2 },
  horse: { r: 0.55, len: 1.2, hp: 80, dharma: -4, turn: 1.6, solid: true, call: 'snort', tint: 0.16 },
  donkey: { r: 0.42, len: 0.9, hp: 45, dharma: -2, turn: 1.9, solid: true, call: 'snort', tint: 0.12 },
  chital: { r: 0.32, len: 0.65, hp: 30, dharma: -2, turn: 2.8, call: 'wild_alarm', tint: 0.1 },
  chital_doe: { r: 0.28, len: 0.56, hp: 26, dharma: -2, turn: 3, call: 'wild_alarm', tint: 0.1 },
  elephant: { r: 0.92, len: 2.0, hp: 1e9, dharma: 0, turn: 0.8, solid: true, tough: true, call: 'wild_trumpet', tint: 0.1 },
  elephant_young: { r: 0.58, len: 1.1, hp: 1e9, dharma: 0, turn: 1.1, solid: true, tough: true, call: 'wild_trumpet', tint: 0.1 },
  jackal: { r: 0.24, len: 0.42, hp: 22, dharma: -1, turn: 3.2, call: 'wild_howl', tint: 0.12 },
  vulture: { r: 0.3, len: 0.4, hp: 12, dharma: -1, turn: 2.4, call: null, tint: 0.1 },
  crow: { r: 0.18, len: 0.2, hp: 5, dharma: -1, turn: 4, call: 'crow', tint: 0.05 },
};

// what an animal does -> the first of these clips that its model has
export const CLIPS = {
  graze: ['graze', 'peck', 'sniff', 'idle'], idle: ['idle'], walk: ['walk', 'hop', 'idle'], trot: ['trot', 'walk'], run: ['run', 'trot', 'walk'],
  charge: ['charge', 'run', 'trot', 'walk'], trumpet: ['trumpet', 'idle'], howl: ['howl', 'idle'], sniff: ['sniff', 'graze', 'idle'], takeoff: ['takeoff', 'fly', 'idle'], fly: ['fly', 'glide', 'idle'], glide: ['glide', 'fly', 'idle'],
};

// when a kind of animal is about, by the hour (doc 12 C13.1): [hour, share] points
const HOURS = {
  day: [[0, 0], [4, 0.2], [6, 1], [8, 1], [12, 0.7], [16, 1], [18, 0.6], [20, 0], [24, 0]],
  dawn_dusk: [[0, 0.3], [4, 0.8], [6, 1], [8, 0.7], [12, 0.35], [16, 0.8], [18, 1], [20, 0.6], [24, 0.3]],
  night: [[0, 1], [4, 1], [6, 0.25], [7, 0], [18, 0], [19, 0.6], [20, 1], [24, 1]],
  domestic: [[0, 0], [5, 0], [6.5, 1], [18, 1], [19.5, 0.3], [20.5, 0], [24, 0]],
};
export function activity(pattern, hour) {
  const P = HOURS[pattern]; if (!P) return 1;
  for (let i = 1; i < P.length; i++) if (hour <= P[i][0]) { const [a, x] = P[i - 1], [b, y] = P[i]; return x + ((y - x) * (hour - a)) / Math.max(1e-6, b - a); }
  return P[P.length - 1][1];
}

// ---------------------------------------------------------------- the herds
// mix: [species, share, at most]; lead: the one that must be there and leads; n: how many; space: m between two;
// notice / flee: how far off they look up / run, by how the hero comes (sneak, walk, run, gallop); safe: they stop this
// far off; town, fire: they keep this far from houses and fires; where: how likely by the land (`other`: any biome not
// named); water, cover: needs water or trees near; home: people's own animals, at most this far from a village or camp;
// road: this far off the roads; high: not on ground above this (m)
export const HERDS = {
  cattle: {
    lead: 'cow', mix: [['cow', 6, 9], ['calf', 2, 3], ['bullock', 1.4, 2]], n: [5, 8], space: 3.4, temper: 'tame', hours: 'domestic',
    notice: [5, 9, 14, 30], flee: [0, 0, 4, 11], noise: 30, safe: 26, town: 55, fire: 8, home: 1700, road: 9, high: 700, where: { farmland: 5, forest: 0.6, grassland: 4, scrub: 2, battlefield: 0, other: 2 },
  },
  goats: {
    lead: 'goat', mix: [['goat', 1, 12]], n: [5, 9], space: 2, temper: 'tame', hours: 'domestic',
    notice: [6, 10, 16, 32], flee: [0, 1.8, 7, 16], noise: 40, safe: 30, town: 50, fire: 8, home: 1300, road: 9, high: 1500, where: { farmland: 3, forest: 0.8, grassland: 3, scrub: 5, battlefield: 0, other: 2 },
  },
  // those of a town, in their pen or by a cart (land/town_life.js herd): they stay within `tie` metres of their place, by day and by night, and lift their heads where others flee
  town_cattle: { lead: 'cow', mix: [['cow', 1, 9]], n: [1, 4], space: 1.9, temper: 'tame', hours: 'always', notice: [3, 5, 9, 16], flee: [0, 0, 0, 0], noise: 0, safe: 10, town: -1, fire: 0, high: 9999, where: { other: 0 } },
  town_goats: { lead: 'goat', mix: [['goat', 1, 9]], n: [1, 4], space: 1.4, temper: 'tame', hours: 'always', notice: [3, 5, 9, 16], flee: [0, 0, 0, 0], noise: 0, safe: 10, town: -1, fire: 0, high: 9999, where: { other: 0 } },
  town_horses: { lead: 'horse', mix: [['horse', 1, 9]], n: [1, 4], space: 1.9, temper: 'tame', hours: 'always', notice: [3, 5, 9, 16], flee: [0, 0, 0, 0], noise: 0, safe: 10, town: -1, fire: 0, high: 9999, where: { other: 0 } },
  horses: {
    lead: 'horse', mix: [['horse', 1, 6]], n: [3, 5], space: 4, temper: 'shy', hours: 'domestic',
    notice: [10, 22, 34, 50], flee: [2, 6, 13, 24], noise: 50, safe: 70, town: 90, fire: 20, road: 15, high: 900, where: { farmland: 1, forest: 0.2, grassland: 2.5, scrub: 1, battlefield: 0, other: 0.6 },
  },
  donkeys: {
    lead: 'donkey', mix: [['donkey', 1, 7]], n: [3, 6], space: 3, temper: 'shy', hours: 'day',
    notice: [10, 24, 36, 55], flee: [3, 9, 18, 30], noise: 50, safe: 70, town: 120, fire: 20, road: 25, high: 900, where: { farmland: 0.8, forest: 0.4, grassland: 3, scrub: 4, battlefield: 1, other: 1 },
  },
  deer: {
    lead: 'chital', mix: [['chital_doe', 4, 9], ['chital', 0.6, 2]], n: [5, 9], space: 2.8, temper: 'shy', hours: 'dawn_dusk', cover: 3,
    notice: [14, 34, 48, 75], flee: [5, 18, 28, 46], noise: 70, safe: 95, town: 110, fire: 35, road: 40, high: 1200, where: { farmland: 2.6, forest: 7, grassland: 3, scrub: 2, battlefield: 1, other: 2 },
  },
  elephants: {
    lead: 'elephant', mix: [['elephant', 2, 3], ['elephant_young', 1, 2]], n: [2, 4], space: 7, temper: 'danger', hours: 'day', water: 130,
    notice: [26, 34, 42, 50], flee: [0, 0, 0, 0], noise: 0, safe: 60, town: 220, fire: 50, road: 60, high: 900, where: { farmland: 1.6, forest: 4.5, grassland: 3, scrub: 0.6, battlefield: 0, other: 0.6 },
  },
  jackals: {
    few: 0.4,          // (the only ones of the night: not in every place)
    lead: 'jackal', mix: [['jackal', 1, 4]], n: [2, 3], space: 3, temper: 'skulk', hours: 'night',
    notice: [14, 30, 42, 60], flee: [6, 11, 20, 34], noise: 45, safe: 45, town: 90, fire: 26, road: 20, high: 1500, where: { farmland: 3, forest: 2.5, grassland: 3, scrub: 3, battlefield: 7, other: 3 },
  },
  vultures: {
    lead: 'vulture', mix: [['vulture', 1, 6]], n: [3, 5], space: 1.8, temper: 'bird', hours: 'day',
    notice: [6, 16, 24, 40], flee: [3, 8, 14, 26], noise: 50, safe: 90, town: 200, fire: 30, where: { farmland: 0, forest: 0, grassland: 0.2, scrub: 0.3, battlefield: 8, other: 0 },
  },
  crows: {
    lead: 'crow', mix: [['crow', 1, 7]], n: [4, 7], space: 1.1, temper: 'bird', hours: 'day',
    notice: [4, 10, 16, 30], flee: [2, 5, 10, 20], noise: 45, safe: 70, town: 25, fire: 6, where: { farmland: 2, forest: 0.6, grassland: 0.8, scrub: 0.8, battlefield: 5, other: 1 },
  },
};
export const HERD_IDS = Object.keys(HERDS);

// the kind of land, from the tile's or the region's biome (game/world/regions.json)
export function landOf(biome) {
  const b = String(biome || '');
  if (/battle/.test(b)) return 'battlefield';
  if (/forest|foothill|himal/.test(b)) return 'forest';
  if (/grass|terai/.test(b)) return 'grassland';
  if (/scrub|ravine|thar|desert|rocky|upland|vindhya/.test(b)) return 'scrub';
  if (/farm|city|river/.test(b)) return 'farmland';
  return 'other';
}

// ---------------------------------------------------------------- who lives where (from a seed: the same herd is there
// when he comes back).  The land is cut in cells of CELL metres; a cell holds one herd or none for a part of the day.
export const CELL = 125;
export const partOfDay = (h) => (h < 5 ? 0 : h < 10 ? 1 : h < 16 ? 2 : h < 20 ? 3 : 4);
const DENSITY = 0.62;
// ctx: { seed, day, hour, land, has(speciesId) }.  Returns null or { x, z, r: rng, kinds: [the kinds to try, in order] }
export function cellPlan(ci, cj, ctx) {
  const r = rng(hash(ctx.seed || 7, ci, cj, ctx.day || 0, partOfDay(ctx.hour)));
  if (r() > DENSITY) return null;
  const x = (ci + 0.2 + 0.6 * r()) * CELL, z = (cj + 0.2 + 0.6 * r()) * CELL;
  const left = [];
  for (const id of HERD_IDS) {
    const K = HERDS[id]; if (!ctx.has(K.lead) || (K.few && r() > K.few)) continue;
    const w = (K.where[ctx.land] ?? K.where.other) * activity(K.hours, ctx.hour);
    if (w > 0.02) left.push([id, w]);
  }
  // an hour that suits few of them is a quiet hour: the place may stay empty
  let all = 0; for (const [, w] of left) all += w; if (r() > all / 1.6) return null;
  const kinds = [];
  while (left.length && kinds.length < 4) {
    let s = 0; for (const [, w] of left) s += w;
    let t = r() * s, k = 0; while (k < left.length - 1 && (t -= left[k][1]) > 0) k++;
    kinds.push(left[k][0]); left.splice(k, 1);
  }
  return kinds.length ? { x, z, r, kinds } : null;
}
// does this kind of herd fit here?  true, or why not
export function fits(id, x, z, env) {
  const K = HERDS[id];
  const h = env.h(x, z); if (!(h === h)) return 'no_land';
  if (env.town(x, z) < K.town) return 'town';
  if (env.fire(x, z) < K.fire * 1.6) return 'fire';
  if (K.high && h > K.high) return 'high';
  if (K.home && env.home && env.home(x, z) > K.home) return 'far';
  if (K.road && env.road && env.road(x, z, K.road)) return 'road';
  if (K.water && !env.water(x, z, K.water)) return 'dry';
  if (K.cover && env.cover(x, z, 70) < K.cover) return 'bare';
  let ok = 0; const R = K.space * 2.2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R, q = env.h(px, pz);
    if (!(q === q) || Math.abs(q - h) > R * 0.45) return 'steep';
    if (env.free(px, pz, 0.8) && env.open(px, pz)) ok++;
  }
  return ok >= 6 && env.free(x, z, 1) ? true : 'crowded';
}
// the members: the leader first, then the others by their share (those whose model is there); at most `cap`
export function musterOf(id, r, has, cap = 99) {
  const K = HERDS[id]; const n = Math.min(cap, K.n[0] + Math.floor(r() * (K.n[1] - K.n[0] + 1)));
  const out = [K.lead], count = { [K.lead]: 1 };
  const mix = K.mix.filter(([s]) => has(s));
  while (out.length < n) {
    const can = mix.filter(([s, , max]) => (count[s] || 0) < max); if (!can.length) break;
    let s = 0; for (const m of can) s += m[1];
    let t = r() * s, k = 0; while (k < can.length - 1 && (t -= can[k][1]) > 0) k++;
    out.push(can[k][0]); count[can[k][0]] = (count[can[k][0]] || 0) + 1;
  }
  return out;
}

// ---------------------------------------------------------------- the gaits: which clip, how fast it plays, at v m/s
// clips: { walk: { speed }, trot: { speed }, run ... } of the model.  A model with only a walk hurries at most 1.75 times
// as fast; the feet keep to the ground (the clip's own speed / the animal's)
export function gaits(clips) {
  const list = [];
  for (const k of ['walk', 'hop', 'trot', 'run']) if (clips[k] && clips[k].speed > 0) list.push({ clip: k, v: clips[k].speed });
  if (!list.length) list.push({ clip: 'walk', v: 1 });
  const last = list[list.length - 1];
  return { list, top: last.v * (last.clip === 'walk' ? 1.75 : last.clip === 'trot' ? 1.7 : last.clip === 'hop' ? 1.3 : 1.05),
    // a bird: how fast it flies, and how long its spring into the air takes (it leaves the ground a quarter into the clip)
    fly: (clips.fly && clips.fly.speed) || 9, up: (clips.takeoff && clips.takeoff.seconds) || 0.8, walk: list[0].v, jog: list.length > 1 ? list[1].v : list[0].v * 1.5 };
}
export function gaitAt(G, v, now = null) {
  let best = 0;
  for (let i = 1; i < G.list.length; i++) {
    let edge = Math.sqrt(G.list[i - 1].v * G.list[i].v); if (now === G.list[i].clip) edge *= 0.86;     // (it does not flicker between two)
    if (v > edge) best = i;
  }
  return G.list[best];
}

// ================================================================ a herd
// hero: { x, z, v, how: 0 sneak | 1 walk or still | 2 run | 3 gallop, still: s he has stood still, there: false when he
// must not matter (a cutscene) }; crowd: { n, x[], z[], r[] } the people, horses and carts near by.
const FACES = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.7];
export class Herd {
  // members: [species ids]; gaitsOf(id): the gaits of its model
  constructor(kind, ids, x, z, seed, gaitsOf, env = null) {
    this.kind = kind; this.K = HERDS[kind]; this.r = rng(seed); this.seed = seed;
    this.hx = x; this.hz = z;                // where the herd is at home now; it drifts as they graze
    this.sx = x; this.sz = z;                // where it was first (it does not drift far from there)
    this.cx = x; this.cz = z;                // the middle of the living
    this.state = 'calm'; this.t = 0; this.homeT = 12 + this.r() * 25; this.tx = 0; this.tz = 0; this.dir = 0; this.dirT = 0;
    this.guard = -1; this.closeT = 0; this.calmT = 0; this.callT = 8 + this.r() * 20; this.away = 0; this.awayT = 0; this.near = 1e9; this.gone = false;
    this.events = [];                        // what happened since the last look: look | flee | warn | charge | mock | hit | howl | fly
    this.m = ids.map((id, i) => {
      const S = SPECIES[id], G = gaitsOf(id), a = i * 2.39996 + this.r() * 0.5, d = this.K.space * Math.sqrt(i) * 1.05;
      let px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (env) for (let k = 0; k < 12 && !(env.free(px, pz, S.r + 0.2) && this.clearOf(px, pz, S, i)); k++) { const b = a + k * 1.3, e = d + k * 0.7; px = x + Math.cos(b) * e; pz = z + Math.sin(b) * e; }
      const m = { id, S, G, i, x: px, z: pz, yaw: this.r() * TAU, v: 0, go: false, tx: px, tz: pz, wait: this.r() * 14, act: this.r() < 0.72 ? 'graze' : 'idle', look: 0, delay: 0, late: 0, pace: 0.9 + this.r() * 0.16, hp: S.hp, dead: false, fall: 0, alt: 0, flying: 0, air: 0,
        slotA: a, slotD: d, side: 1, hold: 0, ph: this.r(), fresh: true, turning: 0, blocked: 0 };
      (this.made || (this.made = [])).push(m); return m;
    });
    this.made = null;
  }
  clearOf(x, z, S, upto) { const L = this.made || []; for (let i = 0; i < Math.min(upto, L.length); i++) { const o = L[i], R = S.len * 0.7 + o.S.len * 0.7 + 0.2; if ((o.x - x) ** 2 + (o.z - z) ** 2 < R * R) return false; } return true; }
  alive() { let n = 0; for (const m of this.m) if (!m.dead) n++; return n; }
  leader() { for (const m of this.m) if (!m.dead) return m; return null; }
  say(e) { if (this.events.length < 12) this.events.push(e); }

  // ------------------------------------------------------------ about five times a second
  think(dt, env, hero) {
    this.t += dt; this.calmT -= dt;
    let cx = 0, cz = 0, n = 0, near = 1e9, ni = -1;
    for (const m of this.m) {
      if (m.dead) continue; cx += m.x; cz += m.z; n++;
      const d = Math.hypot(m.x - hero.x, m.z - hero.z); if (d < near) { near = d; ni = m.i; }
    }
    if (!n) return;
    this.cx = cx / n; this.cz = cz / n; this.near = near;
    const K = this.K, how = hero.how, there = hero.there !== false;
    if (K.temper === 'danger') { this.thinkGiant(dt, env, hero, near, ni, there); return; }
    switch (this.state) {
      case 'calm':
      case 'look':
        if (there && near < K.flee[how]) { this.scare(hero.x, hero.z, 0); break; }
        if (there && near < K.notice[how] && !(K.temper === 'tame' && hero.still > 6)) {
          if (this.state === 'calm') { this.state = 'look'; this.t = 0; this.say('look'); for (const m of this.m) m.delay = this.r() * 0.9 + Math.hypot(m.x - hero.x, m.z - hero.z) * 0.02; }
          this.tx = hero.x; this.tz = hero.z;
          // tame ones look a while and go back to the grass; shy ones watch as long as he comes nearer
          if (this.t > (K.temper === 'tame' ? 3.5 : 7) && (K.temper === 'tame' || near > K.flee[how] * 1.5)) { this.state = 'calm'; this.t = -1e3; }
        } else if (this.state === 'look' && this.t > 1.5) { this.state = 'calm'; this.t = 0; }
        if (this.state === 'calm') { if (this.t < 0 && near > K.notice[how] * 1.15) this.t = 0; this.graze(dt, env, hero, near); }
        break;
      case 'flee': {
        if (this.fromHero && there) { this.tx = hero.x; this.tz = hero.z; }
        const off = Math.hypot(this.cx - this.tx, this.cz - this.tz);
        this.dirT -= dt; if (this.dirT <= 0) { this.dirT = 0.7; this.pickWay(env); }
        if (K.temper === 'bird') { if (off > K.safe && this.t > 3) this.gone = true; break; }
        if ((off > K.safe && this.t > 2.2) || this.t > 16) { this.state = 'slow'; this.t = 0; }
        break;
      }
      case 'slow':          // they fall into a walk, stop, look back, and it is their new home
        if (there && near < K.flee[how]) { this.scare(hero.x, hero.z, 0); break; }
        if (this.t > 2.6) {
          this.state = 'look'; this.t = -2; this.hx = this.sx = this.cx; this.hz = this.sz = this.cz; this.homeT = 15 + this.r() * 20;
          for (const m of this.m) { m.go = false; m.delay = this.r(); m.wait = 3 + this.r() * 6; }
        }
        break;
      default: break;
    }
  }
  // grazing: now and then the leader walks on and the others follow; jackals trot about and howl
  graze(dt, env, hero, near) {
    const K = this.K;
    this.homeT -= dt; if (this.tie) this.homeT = 9;
    if (this.homeT <= 0) {
      this.homeT = K.temper === 'skulk' ? 9 + this.r() * 12 : 35 + this.r() * 45;
      const back = Math.hypot(this.hx - this.sx, this.hz - this.sz) > 38;
      for (let k = 0; k < 7; k++) {
        const a = back && k < 4 ? Math.atan2(this.sz - this.hz, this.sx - this.hx) + (this.r() - 0.5) * 1.4 : this.r() * TAU, d = K.space * (2.5 + this.r() * 3.5);
        let x = this.hx + Math.cos(a) * d, z = this.hz + Math.sin(a) * d;
        // (a jackal is curious: when the hero stands still it comes a little nearer, never close)
        if (K.temper === 'skulk' && k === 0 && hero.still > 5 && near < 70) { const w = Math.atan2(hero.z - this.cz, hero.x - this.cx); x = this.cx + Math.cos(w) * Math.max(0, near - 24); z = this.cz + Math.sin(w) * Math.max(0, near - 24); }
        if (!env.free(x, z, 1.6) || !env.open(x, z) || env.town(x, z) < K.town || env.fire(x, z) < K.fire) continue;
        if (Math.hypot(x - hero.x, z - hero.z) < 14) continue;
        this.hx = x; this.hz = z;
        const L = this.leader(); let k2 = 0;
        for (const m of this.m) { if (m.dead) continue; m.wait = m === L ? 0 : 1.2 + (k2++) * 0.7 + this.r() * 3; m.move = true; }
        break;
      }
    }
    if (K.temper === 'skulk' && (this.callT -= dt) <= 0) {
      this.callT = 35 + this.r() * 50;
      if (near > 24) { this.say('howl'); let k = 0; for (const m of this.m) { if (m.dead) continue; m.go = false; m.act = 'howl'; m.fresh = true; m.wait = 5.5; m.delay = (k++) * 0.8; m.late = m.delay; } }
    }
    for (const m of this.m) {
      if (m.dead || m.go || this.state !== 'calm') continue;
      m.wait -= dt; if (m.wait > 0) continue;
      const far = Math.hypot(m.x - this.slotX(m), m.z - this.slotZ(m));
      if (m.move || far > K.space * 1.2 || this.r() < 0.45) {
        const a = this.r() * TAU, d = K.space * 0.45 * this.r(); let x = this.slotX(m) + Math.cos(a) * d, z = this.slotZ(m) + Math.sin(a) * d;
        for (let k = 0; k < 5 && !(env.free(x, z, m.S.r + 0.15) && env.fire(x, z) > K.fire && env.town(x, z) > K.town * 0.8); k++) { const b = this.r() * TAU, e = K.space * (0.6 + k * 0.5); x = this.slotX(m) + Math.cos(b) * e; z = this.slotZ(m) + Math.sin(b) * e; }
        if ((!this.tie || Math.hypot(x - this.sx, z - this.sz) < this.tie) && env.free(x, z, m.S.r + 0.1) && this.roomAt(m, x, z)) { m.go = true; m.tx = x; m.tz = z; m.late = 0; }
        m.move = false; m.wait = 4 + this.r() * 6;
      } else { m.act = this.r() < 0.7 ? (K.temper === 'skulk' ? 'sniff' : 'graze') : 'idle'; m.wait = 7 + this.r() * 16; }
    }
  }
  slotX(m) { return this.hx + Math.cos(m.slotA) * m.slotD; }
  slotZ(m) { return this.hz + Math.sin(m.slotA) * m.slotD; }
  roomAt(m, x, z) { for (const o of this.m) if (o !== m && !o.gone) { const R = (m.S.len + o.S.len) * 0.75 + 0.2; const ox = o.go ? o.tx : o.x, oz = o.go ? o.tz : o.z; if ((ox - x) ** 2 + (oz - z) ** 2 < R * R) return false; } return true; }

  // something frightens them at x, z: a rider, a cry, an arrow.  The nearest run first, the others a moment later
  scare(x, z, how = 1) {
    if (this.K.temper === 'danger') { this.anger(x, z); return; }
    if (this.tie) { if (this.state === 'calm') { this.state = 'look'; this.t = 0; this.tx = x; this.tz = z; this.say('look'); } return; }
    const again = this.state === 'flee';
    this.tx = x; this.tz = z; this.fromHero = how === 0; this.state = 'flee'; this.t = 0; this.dirT = 0;
    if (again) return;
    this.dir = Math.atan2(this.cz - z, this.cx - x);
    let min = 1e9; for (const m of this.m) { m.far = Math.hypot(m.x - x, m.z - z); if (!m.dead && m.far < min) min = m.far; }
    for (const m of this.m) { m.go = false; m.late = Math.min(0.75, (m.far - min) * 0.035) + this.r() * 0.18; if (this.K.temper === 'bird') { m.flying = 1; m.fresh = true; } }
    this.say(this.K.temper === 'bird' ? 'fly' : 'flee');
  }
  // the way they run: away from the fright, where the ground is open, not into a town, a fire or the water
  pickWay(env) {
    const base = Math.atan2(this.cz - this.tz, this.cx - this.tx); let best = -1e9, dir = base;
    for (const f of FACES) {
      const a = base + f, c = Math.cos(a), s = Math.sin(a); let q = Math.cos(f) * 2.2 + Math.cos(a - this.dir) * 0.8;
      if (this.K.temper !== 'bird') {
        for (const d of [7, 15, 26]) { const px = this.cx + c * d, pz = this.cz + s * d; if (!env.free(px, pz, 1)) q -= d < 10 ? 2.2 : 1.1; if (env.town(px, pz) < this.K.town * 0.5) q -= 0.8; if (env.fire(px, pz) < this.K.fire) q -= 1.5; }
      }
      if (q > best) { best = q; dir = a; }
    }
    this.dir = dir;
  }

  // ------------------------------------------------------------ elephants: they graze by the water; come near and the
  // nearest grown one turns, spreads its ears and trumpets (the warning); stay or come closer and it charges.  It runs
  // slower than a man sprints, turns slowly, and never follows him farther than 36 m from the herd: there is always a
  // way out.  The first charge is a mock one: it stops short of a man who gives ground.
  thinkGiant(dt, env, hero, near, ni, there) {
    const K = this.K, homeD = Math.hypot(hero.x - this.cx, hero.z - this.cz);
    const g = this.guard >= 0 ? this.m[this.guard] : null;
    switch (this.state) {
      case 'calm':
        this.graze(dt, env, hero, near);
        if (there && near < 24 && this.calmT <= 0) this.warn(hero, ni);
        break;
      case 'warn': {
        this.tx = hero.x; this.tz = hero.z;
        this.closeT = near < 14 ? this.closeT + dt : Math.max(0, this.closeT - dt);
        if (!there || near > 32) { if (this.t > 3) { this.state = 'calm'; this.t = 0; this.guard = -1; } } else if (this.t > 1.4 && (near < 8 || this.closeT > 4.5)) this.charge();
        else if (this.t > 7 && near < 24) { this.t = 1.5; g.act = 'trumpet'; g.fresh = true; this.say('warn_again'); }
        break;
      }
      case 'charge': {
        this.tx = hero.x; this.tz = hero.z;
        const d = Math.hypot(g.x - hero.x, g.z - hero.z), out = Math.hypot(g.x - this.hx, g.z - this.hz);
        const giving = hero.v > 1.5 && d > this.lastD - 1.2 * dt;      // he runs from it
        if (this.mock && d < 6 && (giving || hero.v > 2.5) && this.t > 0.8) { this.say('mock'); this.endCharge(5); } else if (!there || this.t > 6.5 || out > 36 || homeD > 48 || g.blocked > 0.8) this.endCharge(4);
        this.lastD = d; break;
      }
      case 'back':
        if (this.t > 1.8 && g && !g.go && g.act !== 'walk') { g.go = true; g.tx = this.slotX(g); g.tz = this.slotZ(g); g.late = 0; }
        if (there && near < 7 && this.calmT <= 0) { this.warn(hero, ni); break; }
        if (this.t > 9 || (g && this.t > 3 && !g.go)) { this.state = 'calm'; this.t = 0; this.guard = -1; }
        break;
      default: this.state = 'calm';
    }
  }
  warn(hero, ni) {
    let g = ni; if (/young/.test(this.m[g].id)) { let bd = 1e9; for (const m of this.m) if (!m.dead && !/young/.test(m.id)) { const d = Math.hypot(m.x - hero.x, m.z - hero.z); if (d < bd) { bd = d; g = m.i; } } }
    this.guard = g; const m = this.m[g]; m.go = false; m.act = 'trumpet'; m.fresh = true; m.wait = 8; this.state = 'warn'; this.t = 0; this.closeT = 0; this.tx = hero.x; this.tz = hero.z; this.say('warn');
    // the others draw together, away from him, the young one behind them
    const a = Math.atan2(this.cz - hero.z, this.cx - hero.x); this.hx += Math.cos(a) * 5; this.hz += Math.sin(a) * 5;
    for (const o of this.m) if (o !== m && !o.dead) { o.wait = this.r() * 1.5; o.move = true; }
  }
  charge() { this.mock = !this.charged; this.charged = true; this.state = 'charge'; this.t = 0; this.lastD = 1e9; const g = this.m[this.guard]; g.go = false; g.blocked = 0; g.late = 0; this.say('charge'); }
  endCharge(calm) { this.state = 'back'; this.t = 0; this.calmT = calm; const g = this.m[this.guard]; g.act = 'idle'; g.go = false; }
  // an arrow or a blow: it does not wait to warn
  anger(x, z) {
    if (this.state === 'charge') return;
    let g = -1, bd = 1e9; for (const m of this.m) if (!m.dead && !/young/.test(m.id)) { const d = Math.hypot(m.x - x, m.z - z); if (d < bd) { bd = d; g = m.i; } }
    if (g < 0) return; this.guard = g; this.tx = x; this.tz = z; this.charge(); this.mock = false;
  }

  // ------------------------------------------------------------ every frame: where each one is
  move(dt, env, hero, crowd) {
    dt = Math.min(dt, 0.12);
    const K = this.K, there = hero.there !== false;
    for (const m of this.m) {
      if (m.dead) { m.fall = Math.min(1, m.fall + dt / 0.8); m.v = 0; continue; }
      if (m.gone) continue; if (m.stand) { m.v = 0; m.turn = 0; m.go = false; continue; }          // (the cow that is milked stands where she is: wild.js townHerds)
      let vw = 0, yw = m.yaw, turn = m.S.turn;
      const L = m.late > 0 ? (m.late -= dt) > 0 : false;
      if (m.flying) { this.fly(m, dt, L, env); continue; }
      const st = this.state;
      if (st === 'flee' && !L) {
        // with the herd: its way, a little toward its middle, apart from the nearest
        const c = Math.cos(this.dir), s = Math.sin(this.dir); let ax = c * 1.6, az = s * 1.6;
        const dx = this.cx - m.x, dz = this.cz - m.z, dc = Math.hypot(dx, dz); if (dc > K.space * 1.6) { const k = Math.min(1, (dc - K.space * 1.6) / 8); ax += (dx / dc) * k; az += (dz / dc) * k; }
        const ex = m.x - this.tx, ez = m.z - this.tz, e = Math.hypot(ex, ez) || 1; if (e < 14) { ax += (ex / e) * 1.2; az += (ez / e) * 1.2; }
        for (const o of this.m) if (o !== m && !o.dead) { const px = m.x - o.x, pz = m.z - o.z, p = Math.hypot(px, pz) || 0.01, R = K.space * 0.75; if (p < R) { const k = (1 - p / R) * 1.5; ax += (px / p) * k; az += (pz / p) * k; } }
        yw = Math.atan2(ax, az); vw = m.G.top * m.pace * (dc > 9 && dx * c + dz * s > 0 ? 1.06 : 1); turn = m.S.turn * 1.9; m.act = 'run';
      } else if (st === 'slow') { yw = Math.atan2(Math.cos(this.dir), Math.sin(this.dir)); vw = m.G.walk + (m.G.top - m.G.walk) * Math.max(0, 1 - this.t / 1.7); if (this.t > 2) vw = m.G.walk * 0.8; } else if (st === 'charge' && m.i === this.guard && !L) {
        yw = Math.atan2(this.tx - m.x, this.tz - m.z); vw = Math.min(5.7, 1.2 + this.t * 5); turn = 1.15; m.act = 'charge';
        const d = Math.hypot(this.tx - m.x, this.tz - m.z), front = Math.cos(wrap(yw - m.yaw));
        if (there && d < m.S.len + 0.75 && front > 0.6) { this.say('hit'); this.endCharge(7); vw = 0; }
      } else if ((st === 'look' || st === 'flee' || ((st === 'warn' || st === 'back') && m.i === this.guard && !m.go)) && !(m.delay > 0 && (m.delay -= dt) > 0)) {
        // head up, toward it; the body follows when it is far round
        if (m.go && st === 'look') m.go = false;
        if (m.act !== 'trumpet' && m.act !== 'howl') m.act = 'idle';
        const w = wrap(Math.atan2(this.tx - m.x, this.tz - m.z) - m.yaw), lim = st === 'warn' ? 0.12 : 0.9;
        if (Math.abs(w) > lim || (m.turning && Math.abs(w) > 0.15)) { m.turning = 1; yw = m.yaw + w; turn = m.S.turn * 0.75; } else m.turning = 0;
      } else if (m.go) {
        const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz);
        if (d < 0.35 + m.S.r * 0.4 || m.blocked > 1.5) { m.go = false; m.blocked = 0; m.act = this.r() < 0.75 ? (K.temper === 'skulk' ? 'sniff' : 'graze') : 'idle'; m.wait = 8 + this.r() * 15; } else {
          yw = Math.atan2(dx, dz); vw = d > K.space * 3 && K.temper === 'skulk' ? m.G.jog : m.G.walk * (0.85 + 0.2 * m.pace); if (d < 1.2) vw *= 0.7;
          if (Math.abs(wrap(yw - m.yaw)) > 1.2) vw *= 0.35;
        }
      }
      // room for the hero: a tame animal he walks up to takes a few steps aside
      if (there && st !== 'charge' && !m.S.tough) {
        const px = m.x - hero.x, pz = m.z - hero.z, p = Math.hypot(px, pz), R = m.S.len * 0.6 + 1.0;
        if (p < R && !m.go && (m.hold -= dt) <= 0) {
          m.hold = 1.6; const a = Math.atan2(px, pz) + (this.r() - 0.5) * 0.8, q = 2.2 + this.r();
          for (const f of [0, 0.9, -0.9, 1.7, -1.7]) { const x = m.x + Math.sin(a + f) * q, z = m.z + Math.cos(a + f) * q; if (env.free(x, z, m.S.r + 0.1)) { m.go = true; m.tx = x; m.tz = z; if (this.state === 'look') { this.state = 'calm'; this.t = -1e3; } break; } }
        }
      }
      this.step(m, dt, vw, yw, turn, env, hero, crowd, there);
    }
  }
  // one step: turn toward yw (at most `turn` a second), round what is in the way, at up to vw m/s
  step(m, dt, vw, yw, turn, env, hero, crowd, there) {
    // one that stands costs nothing; now and then it looks whether somebody has come too near
    if (vw <= 0.05 && m.v === 0 && Math.abs(wrap(yw - m.yaw)) < 0.01) { m.turn = 0; m.idle = (m.idle || 0) + 1; if (m.idle % 5 === 0) this.apart(m, env, hero, crowd, there); return; }
    m.idle = m.i;
    if (vw > 0.05) {
      const look = Math.max(1.1 + m.S.len * 0.5, vw * 0.55), pad = m.S.r + 0.12; let ok = false;
      for (let k = 0; k < FACES.length; k++) {
        const f = FACES[k] * m.side, a = yw + f, x = m.x + Math.sin(a) * look, z = m.z + Math.cos(a) * look;
        if (env.free(x, z, pad) && env.free(m.x + Math.sin(a) * look * 0.5, m.z + Math.cos(a) * look * 0.5, pad) && !this.taken(m, x, z, crowd, hero, there)) { yw = a; ok = true; if (k > 1 && FACES[k] < 0) m.side = -m.side; if (k > 2) vw *= 0.75; break; }
      }
      m.blocked = ok ? Math.max(0, m.blocked - dt) : m.blocked + dt; if (!ok) vw = 0;
    }
    // the turn is wider at speed
    const dyaw = wrap(yw - m.yaw), rate = turn * (0.6 + 0.4 / (1 + m.v * 0.12)), lim = rate * dt; const did = clamp(dyaw, -lim, lim);
    m.yaw = wrap(m.yaw + did); m.turn = did / Math.max(dt, 1e-4);
    if (vw > 0.05 && Math.abs(dyaw) > 0.7) vw *= Math.max(0.3, 1 - (Math.abs(dyaw) - 0.7) * 0.8);
    const acc = vw > m.v ? (vw > 3 ? 7 : 2.2) : (m.v > 3 ? 7 : 3.2); m.v += clamp(vw - m.v, -acc * dt, acc * dt); if (m.v < 0.02) m.v = 0;
    if (m.v > 0) {
      const x = m.x + Math.sin(m.yaw) * m.v * dt, z = m.z + Math.cos(m.yaw) * m.v * dt;
      if (env.free(x, z, m.S.r)) { m.x = x; m.z = z; } else { m.v *= 0.5; m.blocked += dt; const q = 0.35 * dt; const ax = m.x + Math.cos(m.yaw) * q * 4 * m.side, az = m.z - Math.sin(m.yaw) * q * 4 * m.side; if (env.free(ax, az, m.S.r)) { m.x = ax; m.z = az; } }
    }
    this.apart(m, env, hero, crowd, there);
  }
  // bodies do not go into each other, nor into the hero, a person or a cart (each gives way by its size)
  apart(m, env, hero, crowd, there) {
    const L = this.m, mx = m.x, mz = m.z, r = m.S.r;
    for (let i = 0; i < L.length; i++) { const o = L[i]; if (o === m || o.gone) continue; const R = r + o.S.r + (m.v + o.v > 1 ? 0.05 : 0.2), dx = mx - o.x, dz = mz - o.z; if (dx * dx + dz * dz < R * R) this.part(m, o.x, o.z, R, o.dead ? 1 : 0.5, env); }
    if (there && !(this.state === 'charge' && m.i === this.guard)) { const R = r + (hero.r || 0.4), dx = mx - hero.x, dz = mz - hero.z; if (dx * dx + dz * dz < R * R) this.part(m, hero.x, hero.z, R, m.S.solid ? 0.35 : 1, env); }
    if (crowd) for (let i = 0; i < crowd.n; i++) { const R = r + crowd.r[i], dx = mx - crowd.x[i], dz = mz - crowd.z[i]; if (dx * dx + dz * dz < R * R) this.part(m, crowd.x[i], crowd.z[i], R, 1, env); }
  }
  part(m, x, z, R, k, env) {
    const dx = m.x - x, dz = m.z - z, d2 = dx * dx + dz * dz; if (d2 >= R * R) return;
    const d = Math.sqrt(d2) || 0.01, p = Math.min(0.25, (R - d) * k), nx = m.x + (dx / d) * p, nz = m.z + (dz / d) * p;
    if (env.free(nx, nz, m.S.r * 0.9)) { m.x = nx; m.z = nz; }
  }
  taken(m, x, z, crowd, hero, there) {
    if (this.state !== 'flee') for (const o of this.m) if (o !== m && !o.gone) { const R = m.S.r + o.S.r + 0.15; if ((o.x - x) ** 2 + (o.z - z) ** 2 < R * R) return true; }
    if (there && !(this.state === 'charge' && m.i === this.guard)) { const R = m.S.r + 0.9; if ((hero.x - x) ** 2 + (hero.z - z) ** 2 < R * R) return true; }
    if (crowd) for (let i = 0; i < crowd.n; i++) { const R = m.S.r + crowd.r[i] + 0.3; if ((crowd.x[i] - x) ** 2 + (crowd.z[i] - z) ** 2 < R * R) return true; }
    return false;
  }
  // a big bird (a model with wings): up and away over the trees
  fly(m, dt, wait, env) {
    if (wait) return;
    m.air += dt; const up = m.G.up; m.act = m.air < up ? 'takeoff' : m.alt > 9 && Math.sin(m.air * 0.9 + m.ph * 6) > 0.2 ? 'glide' : 'fly'; if (m.air < up * 0.25) { m.v = 0; return; }
    const yw = Math.atan2(Math.cos(this.dir + (m.ph - 0.5) * 0.9), Math.sin(this.dir + (m.ph - 0.5) * 0.9)); m.yaw = wrap(m.yaw + clamp(wrap(yw - m.yaw), -2.6 * dt, 2.6 * dt));
    m.v = Math.min(m.G.fly * m.pace, m.v + 8 * dt); m.x += Math.sin(m.yaw) * m.v * dt; m.z += Math.cos(m.yaw) * m.v * dt; m.alt += Math.min(4.2, 1 + m.air * 2.4) * (m.act === 'glide' ? 0.35 : 1) * dt;
    void env;
  }
  // hurt by the hero (points); returns 'dead', 'hurt' or 'angry'
  hurt(m, points, x, z) {
    if (m.dead) return null;
    if (m.S.tough) { this.anger(x, z); return 'angry'; }
    m.hp -= points;
    if (m.hp <= 0) { m.dead = true; m.fall = 0; m.go = false; m.act = 'idle'; m.v = 0; this.scare(x, z, 1); return 'dead'; }
    this.scare(x, z, 1); return 'hurt';
  }
}

// ================================================================ small birds: a flock is one mind
// how: ground (peck, hop, look), up (they take off together and come down somewhere else or leave), soar (vultures
// turning high over a battlefield or a dead animal), pass (a flock that crosses the sky)
export const FLOCKS = {
  egret: { n: [3, 6], size: 0.3, neck: 0.62, leg: 0.62, v: 7, beat: 9, amp: 0.75, space: 3.2, notice: [3, 9, 15, 32], body: [0.86, 0.85, 0.8], tip: [0.8, 0.79, 0.74], warm: 1, hours: [5.7, 18.5], call: null },
  myna: { n: [5, 9], size: 0.135, neck: 0.12, leg: 0.3, v: 9, beat: 21, amp: 0.95, space: 1.5, notice: [2.5, 7, 13, 28], body: [0.1, 0.055, 0.035], tip: [0.03, 0.025, 0.022], warm: 1, hours: [5.8, 18.4], call: 'mynah' },
  parakeet: { n: [6, 11], size: 0.19, neck: 0, leg: 0, v: 13, beat: 24, amp: 0.8, space: 1.6, notice: [0, 0, 0, 0], body: [0.13, 0.36, 0.05], tip: [0.05, 0.22, 0.12], warm: 1, hours: [6, 18.3], call: 'wild_parakeet' },
  vulture: { n: [4, 7], size: 0.64, neck: 0.2, leg: 0.3, v: 8, beat: 5, amp: 0.4, space: 12, notice: [0, 0, 0, 0], body: [0.1, 0.075, 0.055], tip: [0.035, 0.03, 0.028], warm: 0, hours: [7, 17.8], call: null },
};
export class Flock {
  constructor(kind, how, x, y, z, seed, dir = 0) {
    this.kind = kind; this.F = FLOCKS[kind]; this.how = how; this.r = rng(seed); this.x = x; this.y = y; this.z = z; this.dir = dir; this.t = 0; this.gone = false; this.flights = 0; this.host = null;
    const r = this.r, F = this.F, n = F.n[0] + Math.floor(r() * (F.n[1] - F.n[0] + 1));
    this.b = Array.from({ length: n }, (_, i) => {
      const a = i * 2.4 + r(), d = F.space * Math.sqrt(i + 0.4), b = { ox: Math.cos(a) * d, oz: Math.sin(a) * d, oy: (r() - 0.5) * F.space * 0.8, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: r() * TAU, shut: how === 'ground' ? 1 : 0, ph: r() * TAU, beat: 0, neck: 1, bank: 0, wait: r() * 5, late: 0, hop: 0, k: 0.9 + r() * 0.2, gy: NaN };
      b.x = x + b.ox; b.z = z + b.oz; b.y = how === 'ground' ? y : y + b.oy;
      if (how === 'soar') { b.a = a; b.R = 13 + r() * 16; b.x = x + Math.cos(a) * b.R; b.z = z + Math.sin(a) * b.R; }
      if (how === 'pass') { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1; b.ox = -Math.sin(dir) * row * F.space - Math.cos(dir) * row * side * F.space * 0.8; b.oz = -Math.cos(dir) * row * F.space + Math.sin(dir) * row * side * F.space * 0.8; b.x = x + b.ox; b.z = z + b.oz; b.vx = Math.sin(dir) * F.v; b.vz = Math.cos(dir) * F.v; b.yaw = dir; }
      return b;
    });
  }
  // up and away from fx, fz; to: where they come down again ({ x, y, z }) or null: they leave
  start(fx, fz, to) {
    if (this.how !== 'ground') return false;
    this.how = 'up'; this.t = 0; this.flights++; this.to = to; this.dir = Math.atan2(this.x - fx, this.z - fz) + (this.r() - 0.5) * 0.5; this.host = null;
    let min = 1e9; for (const b of this.b) { b.late = Math.hypot(b.x - fx, b.z - fz); min = Math.min(min, b.late); } for (const b of this.b) b.late = Math.min(0.7, (b.late - min) * 0.05) + this.r() * 0.2;
    return true;
  }
  update(dt, env) {
    dt = Math.min(dt, 0.1); this.t += dt; const F = this.F;
    if (this.how === 'up') {
      const to = this.to; let tx, tz;
      if (to) { tx = to.x; tz = to.z; } else { tx = this.x + Math.sin(this.dir) * 60; tz = this.z + Math.cos(this.dir) * 60; }
      const go = Math.atan2(tx - this.x, tz - this.z), d = Math.hypot(tx - this.x, tz - this.z); this.dir = wrap(this.dir + clamp(wrap(go - this.dir), -0.75 * dt, 0.75 * dt));
      const v = to && d < 14 ? F.v * Math.max(0.12, d / 14) : F.v; if (this.t > 0.3) { const s = to && d < 9 && d > 0.01 ? 1 : 0, ux = s ? (tx - this.x) / d : Math.sin(this.dir), uz = s ? (tz - this.z) / d : Math.cos(this.dir); this.x += ux * v * dt; this.z += uz * v * dt; }
      const high = to ? Math.min(11, d * 0.32) + to.y : this.y + 2.6 * dt; this.y = to ? this.y + clamp(high - this.y, -3 * dt, 3.4 * dt) : high;
      if (to && d < 0.5 && Math.abs(this.y - to.y) < 0.6) { this.how = 'land'; this.t = 0; this.x = to.x; this.y = to.y; this.z = to.z; }
      if (!to && this.t > 22) this.gone = true;
    } else if (this.how === 'land') { if (this.t > 3.5) { this.how = 'ground'; this.t = 0; } } else if (this.how === 'pass') { this.x += Math.sin(this.dir) * F.v * dt; this.z += Math.cos(this.dir) * F.v * dt; this.y += Math.sin(this.t * 0.7) * 0.4 * dt; if (this.t > 60) this.gone = true; }
    for (const b of this.b) {
      let flap = 1;
      if (this.how === 'ground' || ((this.how === 'up' && (b.late -= dt) > 0))) {
        b.shut += (1 - b.shut) * Math.min(1, dt * 9); b.beat *= 0.8; b.bank *= 0.8; b.vx = b.vy = b.vz = 0;
        b.wait -= dt;
        if (b.wait <= 0) { b.wait = 0.7 + this.r() * 4; b.act = this.r(); if (b.act > 0.55) { b.hop = 0.3 + this.r() * 0.35; b.yaw = wrap(b.yaw + (this.r() - 0.5) * 2); const nx = b.x + Math.sin(b.yaw) * 1.2, nz = b.z + Math.cos(b.yaw) * 1.2; if (Math.hypot(nx - this.x, nz - this.z) > F.space * 3.4) b.yaw = Math.atan2(this.x - b.x, this.z - b.z); if (!env.free(b.x + Math.sin(b.yaw) * 0.8, b.z + Math.cos(b.yaw) * 0.8, 0.1)) b.hop = 0; b.gy = NaN; } }
        if (b.hop > 0) { b.hop -= dt; const s = (F.leg > 0.6 ? 0.55 : 0.9) * dt; b.x += Math.sin(b.yaw) * s; b.z += Math.cos(b.yaw) * s; b.gy = NaN; }
        if (!(b.gy === b.gy)) { const h = env.h(b.x, b.z); b.gy = h === h ? h : this.y; }
        b.y = b.gy + (b.hop > 0 && F.leg < 0.6 ? Math.abs(Math.sin(b.hop * 22)) * 0.05 : 0);
        const peck = b.act < 0.4 && b.wait > 0.5; b.neck += ((peck ? -0.75 : F.neck) - b.neck) * Math.min(1, dt * 7);
        continue;
      }
      let tx, ty, tz, vm = F.v * 1.35 * b.k;
      if (this.how === 'soar') { b.a += (F.v / b.R) * dt; tx = this.x + Math.cos(b.a) * b.R; tz = this.z + Math.sin(b.a) * b.R; ty = this.y + b.oy + Math.sin(this.t * 0.13 + b.ph) * 2.5; flap = Math.sin(this.t * 0.35 + b.ph * 3) > 0.93 ? 1 : 0; } else { tx = this.x + b.ox * (this.how === 'up' && this.to ? 0.8 : 1); tz = this.z + b.oz * (this.how === 'up' && this.to ? 0.8 : 1); ty = this.y + Math.max(this.how === 'up' ? 0.4 : -9, b.oy); }
      if (this.how === 'land') { if (!(b.gy === b.gy)) { const h = env.h(tx, tz); b.gy = h === h ? h : this.y; } ty = b.gy; } else b.gy = NaN;
      const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, soft = this.how === 'land' ? 2.4 : 1.3; let wx = dx * soft, wy = dy * soft, wz = dz * soft; const w = Math.hypot(wx, wz); if (w > vm) { wx *= vm / w; wz *= vm / w; } wy = clamp(wy, -3, 3.6);
      if (this.how === 'soar') { wx = -Math.sin(b.a) * F.v + dx * 0.5; wz = Math.cos(b.a) * F.v + dz * 0.5; }
      const k = Math.min(1, dt * (this.how === 'land' ? 5 : 2.6)); b.vx += (wx - b.vx) * k; b.vy += (wy - b.vy) * k; b.vz += (wz - b.vz) * k;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const v = Math.hypot(b.vx, b.vz); let turn = 0; if (v > 0.6) { const dy2 = wrap(Math.atan2(b.vx, b.vz) - b.yaw); turn = clamp(dy2, -4 * dt, 4 * dt); b.yaw = wrap(b.yaw + turn); }
      b.bank += (clamp(turn / Math.max(dt, 1e-3), -1.2, 1.2) * 0.55 - b.bank) * Math.min(1, dt * 4);
      const down = this.how === 'land' && Math.abs(b.y - b.gy) < 0.08 && v < 0.8; b.shut += ((down ? 1 : 0) - b.shut) * Math.min(1, dt * 9);
      b.neck += ((down ? F.neck : 0) - b.neck) * Math.min(1, dt * 5);
      b.ph2 = (b.ph2 || b.ph) + dt * F.beat * b.k * (b.vy > 0.8 ? 1.25 : 1); b.beat = flap ? Math.sin(b.ph2) * F.amp : b.beat + (0.12 - b.beat) * Math.min(1, dt * 3);
    }
  }
}
