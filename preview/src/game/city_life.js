// The living street: round the hero, wherever he goes in a town, a dozen ordinary people are out: they carry water and
// loads, sell and buy, sweep, stand and talk, lead a cow or a goat, sit on a cot; children run, guards stand at the gates
// and walk their rounds, a few have lamps at night.  Only so many as the machine can bear (city_rules.js budget): one who
// is left behind is dressed anew and put on a street ahead, always where the player cannot see it.
//
//   streets    the net of points of city_rules.js, made from the placements of the tiles round the hero (houses, props,
//              trees); each way is tried once against the real walls before somebody takes it.  No fixed places anywhere.
//   posts      stalls, counters, cots, wells, shrines, doors and gates, found among the same placements
//   walking    city_life.js steers: each looks two seconds ahead, goes round the hero, his horse, the others, the
//              mission's people and the walls, waits, or turns back.  Fear, blows, the horse that comes and bumps are the
//              ones of townlife.js, which this extends (nothing of it is written again)
//   looks      city_look.js; the words city_words.js
//
// main.js has one line for it: attachCity(game, ctl, {...}).  It hangs itself on the hero's controls: every frame (before
// ctl.update), the floating origin (ctl.shift), who can be met (walkers), who is in the way (bumpInto).
// Off in a room with other players (game.sabha.on), in story scenes that bring their own crowd, and outside towns.
// ?city=0 none, ?city=N at most N people.  Under a test driver it stays away (as mystery.js and curio.js do) unless ?city.
import * as THREE from 'three';
import { pose as poseBody, setClip, turnHead, releaseBody } from '../people.js';
import { applyPose, skipped, MOVES } from './player/body.js';
import { ACTS, DROP } from './acting_acts.js';
import { crowd, animalView } from '../render/crowd.js';
import { inPicture } from './comings.js';
import { TownLife } from './townlife.js';
import { NAMES_PLAIN } from './names_plain.js';
import { CITY_WORDS, CITY_NAMES } from './city_words.js';
import { Wardrobe, Load, actPose, clothesReady } from './city_look.js';
import { waits } from './sweep.js';
import * as R from './city_rules.js';
import { CityDraw } from './city_draw.js';
import { Market } from './city_market.js';
import { ROAD_HALF as HALF } from '../land/spec.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _p = V(), _q = V(), _r = V(), _d = V(), _w = V(), _u = V();
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[Math.floor(Math.random() * l.length)];
const wrap = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const SLIM = [0, 0.75, -0.75], WIDE = [0, 0.75, -0.75, 1.15, -1.15];
const flat = (a, b) => R.hyp(a.x - b.x, a.z - b.z);
const FEAR = new Set(['flee', 'afraid', 'cower', 'brave', 'stepping']);
const OWN = new Set(['street', 'post', 'pair', 'rest']);          // the modes of this file; the others are townlife.js's
const TURNS = [0, 0.28, -0.28, 0.6, -0.6, 1.0, -1.0, 1.5, -1.5];     // the ways he weighs (rad off his own)
const WORK = /^(mortar_pestle|grindstone|grain_drying_mat|winnowing_tray|basket_stack|pot_group|hearth)$/;
const HEADLOAD = new Set(['pot', 'basket', 'fruit', 'sack', 'wood']);

export function attachCity(g, h, o) { const c = new CityLife(g, h, o); g.city = c; return c; }

export class CityLife extends TownLife {
  // o: { world, state, camera, manifest, base, loadCharacter, bodyHere, looks, npcs(), wallAhead, treeAt, timeName, warm, ready() }
  constructor(g, h, o) {
    super({ world: o.world, state: o.state, camera: o.camera, npcs: () => this.live, groups: [], game: () => g, hero: () => h, wallAhead: o.wallAhead, treeAt: o.treeAt, timeName: o.timeName });
    this.o = o; this.g = g; this.h = h; this.camera = o.camera;
    const q = g.params && g.params.get ? g.params.get('city') : null;
    this.cap = q !== null && q !== undefined && /^\d+$/.test(q) ? +q : null;
    this.on = this.cap !== 0 && (!navigator.webdriver || q != null);
    this.slots = []; this.live = []; this.sub = null; this.one = [null]; this.loading = null; this.failed = new Set();
    this.tiles = new Map(); this.posts = []; this.postsT = -99; this.fillUntil = -1; this.filling = false; this.lastPos = null; this.offT = 0; this.placeT = 0; this.look1 = 0;
this.draw = new CityDraw(this); this.folk = new Market(this); this.lands = []; this.strip = null; this.sort = 'town';
    if (o.world && o.world.leaving) o.world.leaving.push((e) => { if (o.world.tiles.get(e.tile.id) !== e) this.tiles.delete(e.tile.x * 10007 + e.tile.y); });          // (set far away in the dark, a town was remembered for good)
    this.net = new R.StreetNet((x, y) => {
      const t = this.tiles.get(Math.floor(x / 1000) * 10007 + Math.floor(y / 1000)); if (t) return t.done ? t.S : t.was;          // (a town made again, because a scene's things were put into it: the walls of before hold until the new ones are in; without them all stood in the wall for some pictures)
      for (let i = 0; i < this.lands.length; i++) { const L = this.lands[i]; if (Math.abs(x - L.x0) < L.R && Math.abs(y - L.y0) < L.R) return L.done ? L.S : null; }
      return this.strip;
    });
    this.things = []; this.nThings = 0;              // who and what is in the way this frame (reused)
    this.beasts = []; this.fallen = []; this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this.sayT = 6; this.talkT = 0; this.greeted = null; this.stat = { placed: 0, gone: 0, fills: 0, dressMs: 0, ms: 0, turned: 0, shut: 0 }; this.trace = [];
    this.seven = o.npcs || (() => []);
    if (this.on) this.hang();
  }
  people() { return this.sub || this.live; }

  // ---------------------------------------------------------------- on the hero's controls
  hang() {
    const h = this.h, c = this;
    const up = h.update.bind(h); h.update = (dt, real) => { c.frame(dt); up(dt, real); };
    const sh = h.shift.bind(h); h.shift = (d) => { sh(d); c.shift(d); };
    const w = h.c.walkers; h.c.walkers = () => c.join(w());
    const b = h.bumpInto; h.bumpInto = (p, from) => b(p, from) || c.bump(p, from);          // (from: his own step; without it no step out of a post or away from a man was free)
    // the Talk button: not for everyone who walks past, only for one who stands, or when the hero stands before him
    const near = h.social.nearest.bind(h.social); h.social.nearest = (r) => { c.shy = true; try { return near(r); } finally { c.shy = false; } };
  }
  join(list) {
    if (!this.live.length) return list;
    const s = this.state, out = list.slice();
    for (const n of this.live) { if (this.shy && n.tl.walking && !(s.speed < 0.4 && flat(n.obj.position, s.pos) < 1.9)) continue; out.push(n); }
    return out;
  }
  bump(p, from) {
    const off = (x, z) => !!from && (x - p.x) ** 2 + (z - p.z) ** 2 >= (x - from.x) ** 2 + (z - from.z) ** 2;          // (a step away from him is free, as in main.js bumpInto)
    for (const n of this.live) { const q = n.obj.position; if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 0.55 ** 2 && !off(q.x, q.z)) return n.c.short; }
    for (const a of this.beasts) if ((a.pos.x - p.x) ** 2 + (a.pos.z - p.z) ** 2 < (a.r + 0.3) ** 2 && !off(a.pos.x, a.pos.z)) return a.id;
    return from && this.folk.bump(from) ? null : this.folk.bump(p);
  }

  // ---------------------------------------------------------------- the land: tiles near the hero read in small pieces
  wx(p) { return p.x + this.ox; } wy(p) { return this.oy - p.z; }
  toScene(x, y, out = V()) { return out.set(x - this.ox, this.state.pos.y, this.oy - y); }
  land() {
    const O = this.world.origin; this.ox = O.x * 1000; this.oy = O.y * 1000;
    const hx = this.wx(this.state.pos), hy = this.wy(this.state.pos); let work = null;
    for (const e of this.world.tiles.values()) {
      const x0 = e.tile.x * 1000, y0 = e.tile.y * 1000;
      const d = R.hyp(Math.max(x0 - hx, hx - x0 - 1000, 0), Math.max(y0 - hy, hy - y0 - 1000, 0)); const k = e.tile.x * 10007 + e.tile.y;
      let t = this.tiles.get(k);
      if (d > 145) { if (t && d > 400) this.tiles.delete(k); continue; }
      const pl = e.place || {}, sum = (pl.buildings || []).length * 7919 + (pl.life || []).length * 31 + (pl.dressSolids || []).length + (pl.trees || []).length * 13;
      if (t && t.sum === sum) { if (!t.done && !work) work = t; continue; }
      // (the ground under him has come in after him: the town is new to the eye, so are its people)
      if (!t && d === 0) this.fill('tile');
      // (new, or its placements were changed: a dressed place put in later)
      // (who sits on a cot that has gone with its house gets up: land/open_ground.js)
      if (t && t.posts) for (const n of this.live) { const p = n.tl.post; if (p && p.seat && t.posts.includes(p) && !(pl.life || []).some((l) => l.id === p.id && R.hyp(l.pos[0] + x0 - p.ex, l.pos[1] + y0 - p.ey) < 0.1)) this.resume(n); }
      // (only what stands there, not the tile with its walls: a market's stalls keep t when the town has long been let go)
      const own = e.cityOwn || (e.cityOwn = { tile: e.tile, place: e.place });
      t = { e: own, sum, done: false, S: new R.Solids(), was: t && t.e === own ? t.done ? t.S : t.was : null, x0, y0, posts: null }; t.gen = R.fillSolids(t.S, pl, x0, y0); this.tiles.set(k, t);
      this.net.cells.clear(); if (!work) work = t;
    }
    if (this.world.land) work = this.landPlaces(hx, hy) || work;
    if (work) { const t0 = performance.now(); do { if (work.gen.next().done) { work.done = true; work.gen = null; if (work.was) { work.was = null; this.net.cells.clear(); } if (work.lay) this.layPosts(work); else this.findPosts(work); this.postsT = -99; break; } } while (performance.now() - t0 < 1.2 || this.t < this.fillUntil); }
    // (the points far behind are forgotten)
    if (this.net.cells.size > 1800) this.net.prune(hx, hy, 160);
  }
  // the towns and villages of the land (src/land), which have no built tile, and its roads
  landPlaces(hx, hy) {
    const T = this.world.land.towns; let work = null;
    for (const p of T.places.values()) {
      const x0 = p.s.x * 1000, y0 = p.s.y * 1000, far = Math.max(Math.abs(x0 - hx), Math.abs(y0 - hy)) - p.lay.R; let t = null; for (let i = 0; i < this.lands.length; i++) if (this.lands[i].id === p.s.id) t = this.lands[i];
      if (t && t.lay === p.lay) { if (!t.done && !work) work = t; continue; }
      if (far > 145) continue; if (t) this.dropLand(t); else if (far < -30 && this.t > 1.5) this.fill('place');
      t = { id: p.s.id, s: p.s, lay: p.lay, e: {}, R: p.lay.R, x0, y0, done: false, S: new R.Solids(), posts: null }; t.gen = R.fillLay(t.S, p.lay, x0, y0); this.lands.push(t); this.tiles.set('L' + t.id, t); this.net.cells.clear(); if (!work) work = t;
    }
    for (let i = this.lands.length - 1; i >= 0; i--) if (!T.places.has(this.lands[i].id)) this.dropLand(this.lands[i]);
    // the pieces of road within 420 m, as km points of the plan; made again after 100 m
    const roads = this.world.land.spec && this.world.land.spec.roads;
    if (roads && !(this.strip && R.hyp(hx - this.stripX, hy - this.stripY) < 100)) {
      const S = this.strip || (this.strip = new R.Strip()), kx = hx / 1000, ky = hy / 1000, r = 0.42; S.segs.length = 0; this.stripX = hx; this.stripY = hy;
      for (const road of roads) if (!road.race) for (let i = 1; i < road.pts.length; i++) {
        const a = road.pts[i - 1], b = road.pts[i]; if (Math.max(a[0], b[0]) < kx - r || Math.min(a[0], b[0]) > kx + r || Math.max(a[1], b[1]) < ky - r || Math.min(a[1], b[1]) > ky + r) continue;
        S.segs.push(a[0] * 1000, a[1] * 1000, b[0] * 1000, b[1] * 1000, (HALF[road.cls] || 1.6) + 0.8); S.cls = road.cls;
      }
    }
    return work;
  }
  dropLand(t) { const i = this.lands.indexOf(t); if (i >= 0) this.lands.splice(i, 1); this.tiles.delete('L' + t.id); this.net.cells.clear(); this.postsT = -99; }
  // what there is to do in one of them (world metres, yaw of the scene, as findPosts)
  layPosts(t) {
    t.B = new R.Blocks(t.lay, t.x0, t.y0, t.s.h || 0); const out = (t.posts = []); let h = 0; const put = (kind, x, y, fx, fy, more) => { if (t.S.room(t.x0 + x, t.y0 + y, more.ex, more.ey) > (more.seat ? 0.12 : 0.32)) out.push({ kind, x: t.x0 + x, y: t.y0 + y, yaw: Math.atan2(fx, -fy), taken: null, ...more }); };
    for (const it of t.lay.items) {
      const own = { ex: t.x0 + it.x, ey: t.y0 + it.y, id: it.k }; const s = Math.sin(it.rot), c = Math.cos(it.rot); // (its front is (s, -c) east, north)
      if (it.k === 'stall') {
        // (the ring of stalls: the buyers inside it, the seller behind his counter; in a town with a plan of its own, town_plans.js, each stall has its front to the buyers)
        const l = R.hyp(it.x, it.y + 20) || 1, ux = it.x / l, uy = (it.y + 20) / l, k = !t.lay.look && ux * s - uy * c > 0 ? 1 : -1, fx = s * k, fy = -c * k; (t.stalls || (t.stalls = [])).push({ x: own.ex, y: own.ey, yaw: Math.atan2(-fx, fy), id: 'stall', land: true, base: (t.s.h ?? null) === null ? undefined : t.s.h - 0.05 });
        put('stall', it.x + fx * 1.25, it.y + fy * 1.25, -fx, -fy, own); for (const a of [-0.8, 0.8]) put('counter', it.x - fx * 1.95 + c * a, it.y - fy * 1.95 + s * a, fx, fy, own);
      } else if (it.k === 'well') for (const a of [0.6, 2.4, 4.4]) put('well', it.x + Math.cos(a) * 2.15, it.y + Math.sin(a) * 2.15, -Math.cos(a), -Math.sin(a), { ...own, still: true });
      else if (/^(flat|thatch|tall|round)$/.test(it.k) && it.w < 20) {
        const d = it.d / 2; h++; if (h % 3 === 0) put('door', it.x + s * (d + 1), it.y - c * (d + 1), -s, c, own);
        // sits on the ground beside his door
        else if (h % 3 === 1) put('cot', it.x + s * (d + 0.75) + c * 1.7, it.y - c * (d + 0.75) + s * 1.7, s, -c, { ...own, seat: 0.02 });
      }
    }
    for (const q of t.lay.scenes || []) (t.stalls || (t.stalls = [])).push({ x: t.x0 + q.x, y: t.y0 + q.y, yaw: q.rot, id: 'scene:' + q.name, land: true, cast: q.cast, r: q.r });
    if (t.s.walled) for (const [ox, oy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) for (const k of [-1, 1]) for (const w of [1, -1]) {
      if (k > 0 && w > 0) (t.gates || (t.gates = [])).push([t.x0 + ox * t.s.wallS * 1000, t.y0 + oy * t.s.wallS * 1000, ox, oy]);
      const S = t.s.wallS * 1000 + 6 * w; put('gate', ox * S - oy * 6.2 * k, oy * S + ox * 6.2 * k, ox * w, oy * w, { gate: true, id: 'gate' });
    }
  }
  // the settlement he is in: how alive it is (0: none)
  settled() {
    const hx = this.wx(this.state.pos), hy = this.wy(this.state.pos); let k = 0; this.place = null; this.sort = 'town';
    for (const t of this.tiles.values()) for (const s of (t.e.place && t.e.place.settlements) || []) {
      const v = R.SETTLED[s.kind] ?? 0; if (v <= k || !s.pos) continue;
      if (R.hyp(t.x0 + s.pos[0] - hx, t.y0 + s.pos[1] - hy) < (s.radius || 80) * 1.1 + 20) { k = v; this.place = s.id; this.sort = R.SORT[s.kind] || 'town'; }
    }
    for (const t of this.lands) { const v = R.SETTLED[t.s.kind] ?? 0; if (v > k && Math.max(Math.abs(t.x0 - hx), Math.abs(t.y0 - hy)) < t.R + 15) { k = v; this.place = t.id; this.sort = R.SORT[t.s.kind] || 'town'; } }
    // on or beside a road of the land: a few travellers
    if (!k && this.strip && !this.world.tileAt(hx / 1000, hy / 1000)) { const d = this.strip.room(hx, hy) > -R.FAR ? 0 : this.roadFar(hx, hy); if (d < 45) { k = R.ROAD[this.strip.cls] || 0.14; this.place = 'road'; this.sort = 'road'; } }
    return k;
  }

  roadFar(x, y) { const L = this.strip.segs; let d = 1e9; for (let i = 0; i < L.length; i += 5) { const dx = L[i + 2] - L[i], dy = L[i + 3] - L[i + 1], t = clamp(((x - L[i]) * dx + (y - L[i + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), e = R.hyp(L[i] + dx * t - x, L[i + 1] + dy * t - y); if (e < d) d = e; } return d; }

  // ---------------------------------------------------------------- the posts of a tile (world metres, yaw of the scene)
  findPosts(t) {
    const out = (t.posts = []); const pl = t.e.place || {};
    const put = (kind, x, y, fx, fy, more) => out.push({ kind, x: t.x0 + x, y: t.y0 + y, yaw: Math.atan2(fx, -fy), taken: null, ...more });
    for (const l of pl.life || []) {
      if (l.type !== 'prop' || l.zone === 'courtyard') continue;
      const s = Math.sin(l.rot || 0), c = Math.cos(l.rot || 0), [x, y] = l.pos; const at = (a, b) => [x + a * c - b * s, y + a * s + b * c];
      const own = { ex: t.x0 + x, ey: t.y0 + y, id: l.id }; const from = out.length;
      if (/^stall_/.test(l.id)) {
        (t.stalls || (t.stalls = [])).push({ x: t.x0 + x, y: t.y0 + y, yaw: l.rot || 0, id: l.id });      // (city_market.js: his seller, his buyers)
        // the seller sits on his cushion at the back of the platform (pipeline/props.py _stall); buyers before the goods
        put('stall', ...at(1.1, 0.5), s, -c, { ...own, seat: 0.63 });
        for (const a of [-0.75, 0.55]) put('counter', ...at(a, -2.0), -s, c, own);
      } else if (l.id === 'charpai') {
        for (const k of [-1, 1]) { const q = at(0.35 * k, -0.62 * k); if (t.S.room(t.x0 + q[0], t.y0 + q[1], own.ex, own.ey) > 0.5) { put('cot', ...at(0.4 * k, -0.05 * k), s * k, -c * k, { ...own, seat: 0.45 }); break; } }
      } else if (l.id === 'well') for (const a of [0.6, 2.4, 4.4]) put('well', x + Math.cos(a) * 2.15, y + Math.sin(a) * 2.15, -Math.cos(a), -Math.sin(a), { ...own, still: true });
      else if (l.id === 'shrine') put('shrine', ...at(0, -1.15), -s, c, own);
      else if (WORK.test(l.id) && l.zone !== 'gate') put('work', ...at(0, -0.72), -s, c, { ...own, tool: l.id });
      else if (l.zone === 'house_front' && /^(water_pot|storage_jar|grain_basket)$/.test(l.id)) put('door', ...at(0, -1.0), -s, c, own);
      // (nobody stands in the thing beside it)
      for (let i = out.length - 1; i >= from; i--) if (t.S.room(out[i].x, out[i].y, own.ex, own.ey) < (out[i].seat ? 0.1 : 0.32)) out.splice(i, 1);
    }
    for (const q of pl.townGuards || []) put('gate', q[0], q[1], q[2], q[3], { gate: true, id: 'gate' });          // (before the king's steps: town_districts.js)
    for (const b of pl.buildings || []) if (b.kind === 'gate' && b.pos) {
      // one at each side of the way through, on the town's side, looking along it
      const a = ((b.yaw_deg ?? 0) * Math.PI) / 180, fx = Math.sin(a), fy = Math.cos(a); (t.gates || (t.gates = [])).push([t.x0 + b.pos[0], t.y0 + b.pos[1], fx, fy]);
      for (const k of [-1, 1]) for (const w of [1, -1]) put('gate', b.pos[0] + fy * 2.55 * k + fx * 4.2 * w, b.pos[1] - fx * 2.55 * k + fy * 4.2 * w, fx * w, fy * w, { gate: true });
    }
  }
  nearPosts() {
    if (this.t - this.postsT < 1.5) return; const hx = this.wx(this.state.pos), hy = this.wy(this.state.pos);
    if (this.t - this.postsT < 12 && R.hyp(hx - this.postsX, hy - this.postsY) < 7) return;      // (he stands: nothing new)
    this.postsT = this.t; this.postsX = hx; this.postsY = hy; this.posts.length = 0;
    for (const t of this.tiles.values()) if (t.posts) for (const p of t.posts) if (!p.bad && (p.x - hx) ** 2 + (p.y - hy) ** 2 < 118 * 118) this.posts.push(p);
    this.market = this.posts.reduce((n, p) => n + (p.kind === 'stall'), 0) >= 3; this.staged = false; for (const t of this.tiles.values()) if (t.stalls && t.done) for (const s of t.stalls) if (s.cast && R.hyp(s.x - hx, s.y - hy) < 118) this.staged = true;          // (a scene of the square, land/town_life.js: city_market.js has its people)
  }

  // how far each point is by foot from the street the hero looks along: who is wanted there comes the short way
  field() {
    if (this.t - (this.fieldT ?? -9) < 1.2 && this.t > this.fillUntil) return; this.fieldT = this.t; const hp = this.state.pos, v = this.speedNow(); const k = v > 0.8 ? 1 : 0;
    this.camera.getWorldDirection(_q); const l = R.hyp(_q.x, _q.z) || 1; const fx = k ? this.dirX : _q.x / l, fz = k ? this.dirZ : _q.z / l; this.goX = fx; this.goY = -fz; const hx = this.wx(hp), hy = this.wy(hp); let from = null;
    const near = this.net.near(hx, hy, 75, 60); this.fieldN = (this.fieldN || 0) + 1;
    for (const d of [16 + v * 3, 10, 0]) { const x = hx + fx * d, y = hy - fz * d; if (d && this.net.way(hx, hy, x, y) < 0.1) continue; from = this.net.nearest(x, y, 9); if (from) break; }
    this.from = from; if (!from) return; const q = this.queue || (this.queue = []); q.length = 0; q.push(from); from.f = this.fieldN; from.far = 0;
    for (let i = 0; i < q.length && i < 420; i++) for (const e of this.net.next(q[i])) if (e.ok !== false && e.n.f !== this.fieldN && R.hyp(e.n.x - hx, e.n.y - hy) < 95 + (near.wide || 0)) { e.n.f = this.fieldN; e.n.far = q[i].far + e.d; q.push(e.n); }
    void near;
  }
  few() { this.inSight(); return this.close < Math.min(this.market ? 7 : 5, (this.wanted || 0) * 0.6); }
  farAhead(hp) { let k = 0; for (const m of this.live) if (m.tl.wide && flat(m.obj.position, hp) > 60 && (this.speedNow() < 0.8 || (m.obj.position.x - hp.x) * this.dirX + (m.obj.position.z - hp.z) * this.dirZ > 0)) k++; return k; }
  farOf(q) { return q.f === this.fieldN ? q.far : 1e3; }
  // how many the player can see now (counted a few times a second)
  inSight() { if (this.t - (this.sightT ?? -9) > 0.4) { this.sightT = this.t; let k = 0; this.close = 0; for (const n of this.live) if (!this.hidden(n.obj.position, 0.4)) { const d = flat(n.obj.position, this.state.pos); if (d < 34) this.close++; k += d < 45 ? 1 : d < 75 ? 0.45 : 0.15; if (d < 60) n.tl.met = true; } this.sight = k; } return this.sight || 0; }

  // ---------------------------------------------------------------- how many now
  allowed() {
    const g = this.g; if (!this.on || (g.sabha && g.sabha.on)) return false;
    if (g.sys && g.sys.kampilya && g.sys.kampilya.empty) return false;          // (a battle in this town: they are in their houses)
    if (g.coldOpen) return false;                      // the last night of the war, at the camp's gate: no townspeople, no cows
    if (g.cine && this.ownCrowd()) return false;
    return true;
  }
  // a story scene that brings its own people
  ownCrowd() {
    if (this.cineIs !== g_cine(this.g)) {
      this.cineIs = g_cine(this.g); let k = 0; const hp = this.state.pos;
      for (const n of this.g.npcs.values()) if (n.loaded && !n.gone && n.obj && n.obj.visible && this.g.sceneOf(n.pos).distanceTo(hp) < 35) k++;
      this.cineCrowd = k >= 5;
    }
    return this.cineCrowd;
  }
  wholeOnes() { const L = this.o.looks || {}; return R.whole(!!(L.T && L.T.phone), L.phoneStep || 0); }
  most() { const L = this.o.looks || {}, T = L.T || {}; const b = R.budget({ phone: !!T.phone, step: L.phoneStep || 0, name: L.tier, battery: !!T.battery }); return this.cap !== null ? this.cap : b; }
  want() {
    const alive = this.alive; if (!alive) return 0;
    let k = this.most(); const hp = this.state.pos, g = this.g;
    // the townsfolk and the mission's people near him count too: the machine draws them as well
    let near = 0; for (const n of this.seven()) if (!n.away && flat(n.obj.position, hp) < 40) near += 0.6;
    for (const n of g.npcs.values()) if (n.loaded && !n.gone && n.obj && n.obj.visible) { _p.copy(n.pos).add(g.root.position); if (flat(_p, hp) < 45) near += 0.9; }
    const town = g.townlife; const quiet = town && town.quiet ? 1 - 0.7 * town.quiet : 1;
    const busy = g.runner && g.runner.busy ? 0.75 : 1;
    const full = R.density(this.hour()) * alive * quiet * busy * (this.market && this.hour() < 12 ? 1.1 : 1);
    // (in a market some of the places are kept for the still people who come near: city_market.js)
    if (this.market && this.folk.live()) k -= Math.min(2, this.folk.fulls());
    return Math.max(0, Math.round(Math.min(k, k * full) - near));
  }

  // ---------------------------------------------------------------- every frame
  frame(dt) {
    const t0 = performance.now(); this.t += dt; this.hook();
    const hp = this.state.pos;
    // he was put somewhere else (a journey, a save, a mission's start), or a scene cut to another place: all new at once
    if (this.lastPos && flat(this.lastPos, hp) > 45) { this.fill('jump'); }
    (this.lastPos || (this.lastPos = V())).copy(hp);
    // (hours went by at once, a night's sleep: other people are about)
    const hr = this.hour(), dh = Math.abs(hr - (this.lastHr ?? hr)); this.lastHr = hr; if (Math.min(dh, 24 - dh) > 1) this.fill('hours');
    const ok = this.allowed(); if (ok !== this.was) { this.was = ok; if (ok) this.fill('on'); }
    this.dt = dt; this.land(); this.fillWait(); if (this.t - (this.settleT ?? -9) > 1 || this.t < this.fillUntil) { this.settleT = this.t; this.alive = this.settled(); }
    if (!ok || (!this.alive && !this.live.length)) { this.folk.hideAll(); while (!ok && this.live.length) this.dismiss(this.live[this.live.length - 1], 'off'); this.offT += dt; if (this.offT > 40 && this.slots.length) this.release(); this.stat.ms = performance.now() - t0; return; }
    this.offT = 0; this.cineStage(); if (this.t < this.fillUntil) this.sightT = -9;
    this.nearPosts(); this.field(); this.load(); this.gather(dt); this.folk.frame(dt); this.crew(dt);
    for (const n of this.live) this.act(n, dt);
    for (const n of this.live) if (n.tl.mode === 'flee' || n.tl.mode === 'stepping' || n.tl.mode === 'dodge') this.apart(n);
    // blows, bumps and the horse are for those on their feet
    const feet = this.feet || (this.feet = []); feet.length = 0; for (const n of this.live) if (!n.sitting && !n.squat) feet.push(n);
    this.sub = feet; this.bumps(dt); this.giveWay(); this.sub = null;
    this.herd(dt); this.words(dt); this.poseAll(dt); this.falling(dt); this.draw.frame(this.wholeOnes());
    this.stat.ms = performance.now() - t0; this.stat.avg = (this.stat.avg || this.stat.ms) * 0.97 + this.stat.ms * 0.03;
  }
  // the picture is new: everybody at his place at once.  It waits for the land (a tile still to come) and, the first time,
  // for the bodies, some seconds at most
  fillWait() {
    if (!this.filling) return; const hx = Math.floor(this.wx(this.state.pos) / 1000), hy = Math.floor(this.wy(this.state.pos) / 1000), t = this.tiles.get(hx * 10007 + hy);
    const late = !t && this.world.land && this.world.land.towns.builtSquare && this.world.land.towns.builtSquare(hx + 0.5, hy + 0.5);      // (its tile is still on its way)
    const ready = (t ? t.done : !late && this.landIn()) && (this.filled || (this.slots.length >= this.needed() && !this.loading)); if (!this.o.ready || this.o.ready()) this.fillT = (this.fillT || 0) + this.dt;
    if (!ready && this.fillT < (late ? 25 : 9)) { this.fillUntil = this.t + 0.3; return; } this.filled = this.filled || this.slots.length > 0; this.filling = false; this.fillUntil = this.t + 0.6; this.settleT = -9; this.postsT = -99; this.fieldT = -9;
  }
  // off the built tiles: the places of the land come in a quarter of a second after him, one a frame
  landIn() { return !!this.world.land && this.fillT > 0.8 && this.lands.every((t) => t.done); }
  fill(why) { this.filling = true; this.fillT = 0; this.fillUntil = this.t + 0.6; this.stat.fills++; this.log.push('fill ' + why); this.placeT = 0; const all = why === 'jump'; for (let i = this.live.length - 1; i >= 0 && (all || why === 'hours'); i--) if (all || !this.live[i].busy) this.dismiss(this.live[i], why); }
  // a talk filmed in the street: nobody stands in the picture's middle; they go at the cut
  cineStage() {
    const c = g_cine(this.g); if (c === this.stageOf) return; this.stageOf = c;
    if (!c) { this.fillUntil = this.t + 0.4; return; }
    for (let i = this.live.length - 1; i >= 0; i--) { const n = this.live[i]; if (!n.busy && flat(n.obj.position, this.state.pos) < 7) this.dismiss(n, 'scene'); }
  }
  // the town's noise comes over the game's bus (townlife.js sends it: the hero's blows, the weapon he points)
  hook() {
    const g = this.g; if (!g.bus || this.bus === g.bus) return; this.bus = g.bus;
    g.bus.on('Commotion', (e) => this.onCommotion(e)); g.bus.on('Crime', (e) => this.onCrime(e));
  }

  // ---------------------------------------------------------------- the bodies: read in one after the other
  bodyOf(i) {
    const T = (this.o.looks && this.o.looks.T) || {}; const m = this.o.manifest; this.known = this.known || new Set(m.characters.map((c) => c.id));
    const here = (b) => this.known.has(b) && !this.failed.has(b) && (!this.o.bodyHere || this.o.bodyHere(b));
    return R.bodyFor(i, here, { hero: this.o.heroId || m.hero, kinds: T.phone ? 1 : 2 });
  }
  // (a road with two travellers: not all the bodies)
  needed() { const m = this.most(); return this.alive < 0.3 ? Math.min(m, 6) : m; }
  load() {
    if (this.loading || (this.o.ready && !this.o.ready())) return;
    if (this.t < (this.loadT || 0)) return; const most = this.most();
    if (this.slots.length > most + 1) { const n = this.slots.find((x) => !x.inUse && x.i >= most); if (n) this.scrap(n); }
    let i = -1; const need = this.needed(); for (let k = 0; k < need; k++) if (!this.slots.some((n) => n.i === k)) { i = k; break; }
    // (the town's own bodies came in with the phone app's download: worn from the next time he is not in use)
    let old = null; if (i < 0 && this.t - (this.betterT || 0) > 4) { this.betterT = this.t; for (const n of this.slots) if (!n.inUse) { const b = this.bodyOf(n.i); if (b && b.body !== n.body) { i = n.i; old = n; break; } } }
    if (i < 0) { this.loadT = this.t + 0.3; return; }
    const b = this.bodyOf(i); if (!b) return;
    const c = this.o.manifest.characters.find((x) => x.id === b.body); this.loading = b.body;
    (async () => {
      const rig = await this.o.loadCharacter(this.o.base + c.glb, c.colours);
      if (!rig) throw new Error('no body'); await clothesReady(rig);
      const n = this.person(i, b, rig); if (this.o.warm) await this.o.warm(n.obj);
      if (old) this.scrap(old); this.slots.push(n);
    })().catch((e) => { this.failed.add(b.body); this.log.push(`${b.body}: ${e && e.message}`); }).finally(() => { this.loading = null; });
  }
  person(i, b, rig) {
    const obj = new THREE.Group(); obj.name = 'city_' + i; obj.add(rig.root); const life = this;
    const c = { id: `city_${b.cls}_${i}`, sex: R.sexOf(b.body), cls: b.cls, body: b.body };
    const n = { i, body: b.body, rig, c, obj, breath: i * 1.7, head: 0, pitch: 0, glanceT: rnd(1, 4), baseYaw: 0, sitting: false, busy: false, moving: true, away: true, amount: 0, phase: 0, tl: null, inUse: false, actT: rnd(0, 6), lift: 0, city: true };
    Object.defineProperty(c, 'short', { get: () => life.nameOf(n), enumerable: true }); Object.defineProperty(c, 'name', { get: () => life.nameOf(n), enumerable: true });
    // (the subtitles and the crier name a person by his id)
    NAMES_PLAIN['npc_' + c.id] = NAMES_PLAIN[c.id] = { get en() { return life.nameOf(n, 'en'); }, get hi() { return life.nameOf(n, 'hi'); } };
    n.ward = new Wardrobe(rig, b.body); n.load = new Load(n);
    if (rig.anim) rig.anim.mixer.timeScale = 0.88 + 0.26 * ((i * 0.618) % 1);
    // (dressed once now, so the veil's and the shawl's shaders are made with the rest)
    n.ward.wear({ ...R.randomLook(b.body, b.cls, Math.random), head: 'madder', shawl: true });
    return n;
  }
  nameOf(n, lang = this.lang()) {
    if (n.job) return n.job[lang === 'hi' ? 1 : 0]; const N = CITY_NAMES[n.role] || CITY_NAMES[n.c.cls] || CITY_NAMES.man; const f = n.c.sex === 'female';
    if (lang === 'hi') return N[f ? 2 : 1]; return n.c.cls === 'old' && f ? 'Old woman' : N[0];
  }
  scrap(n) { const i = this.slots.indexOf(n); if (i >= 0) this.slots.splice(i, 1); n.ward.dispose(); releaseBody(n.rig); if (n.obj.parent) n.obj.parent.remove(n.obj); }
  release() { for (const n of [...this.slots]) if (!n.inUse) this.scrap(n); for (const f of this.fallen) this.world.root.remove(f.m); this.fallen.length = 0; this.draw.dispose(); this.folk.release(); this.net.cells.clear(); this.log.push('all given back'); }

  // ---------------------------------------------------------------- who and what is in the way
  thing(x, z, r, vx, vz, ref, of = null) { const i = this.nThings++; const o = this.things[i] || (this.things[i] = {}); o.x = x; o.z = z; o.r = r; o.vx = vx; o.vz = vz; o.ref = ref; o.of = of; }
  gather() {
    this.nThings = 0; const s = this.state, h = this.h, g = this.g;
    const m = h.mount, x = m && (m.riding ? m.horse : m.driving ? m.chariot : null);
    if (x && x.pos) { const v = x.speed || 0; this.thing(x.pos.x, x.pos.z, m.riding ? 1.2 : 1.7, Math.sin(x.yaw) * v, Math.cos(x.yaw) * v, 'hero'); }
    else this.thing(s.pos.x, s.pos.z, g_cine(g) ? 2.6 : 0.34, Math.sin(s.yaw) * s.speed, Math.cos(s.yaw) * s.speed, 'hero');
    if (m) { if (m.horse && m.horse.pos && !m.riding) this.thing(m.horse.pos.x, m.horse.pos.z, 1.15, 0, 0, null); if (m.chariot && m.chariot.pos && !m.driving) this.thing(m.chariot.pos.x, m.chariot.pos.z, 1.9, 0, 0, null); }
    for (const n of this.live) { const v = n.tl.walking ? n.tl.v || 0 : 0, y = n.obj.rotation.y; this.thing(n.obj.position.x, n.obj.position.z, n.load.id === 'yoke' ? 0.62 : 0.32, Math.sin(y) * v, Math.cos(y) * v, n); }
    for (const n of this.seven()) if (!n.away) this.thing(n.obj.position.x, n.obj.position.z, 0.34, 0, 0, null);
    for (const n of g.npcs.values()) if (!n.gone && n.obj) { _p.copy(n.pos).add(g.root.position); if (flat(_p, s.pos) < 90) this.thing(_p.x, _p.z, n.horse ? 1.1 : 0.36, 0, 0, null); }
    for (const a of this.beasts) this.thing(a.pos.x, a.pos.z, a.r, 0, 0, a);
    // (the cattle of a town's pens and squares: wild.js; metres east and south of the plan)
    const W = this.world.wild; if (W && W.herds) for (const H of W.herds) if (H.tie && Math.abs(H.cx - this.ox - s.pos.x) < 45 && Math.abs(H.cz + this.oy - s.pos.z) < 45) for (const m of H.m) if (!m.dead) this.thing(m.x - this.ox, m.z + this.oy, m.S.r + 0.1, 0, 0, null);
    const E = g.economy; if (E && E.built && E.stalls) for (const st of E.stalls) if (st.pos) { _p.copy(st.pos).add(g.root.position); this.thing(_p.x, _p.z, 1.3, 0, 0, null); }
    this.folk.gather();
  }
  // whom the sound hears (src/audio): the town's walkers, the street's people, the nearest of the market's still ones
  heard(npcs) { const l = this.ears || (this.ears = []); l.length = 0; for (const n of npcs) l.push(n); for (const n of this.live) l.push(n); this.folk.ears(l); return l; }
  crowded(q, self, r = 0.95) {
    for (let i = 0; i < this.nThings; i++) { const o = this.things[i]; if (o.ref === self && self) continue; if (self && o.ref && o.ref.by === self) continue; const k = r - 0.34 + o.r; if ((o.x - q.x) ** 2 + (o.z - q.z) ** 2 < k * k) return true; }
    return false;
  }

  // ---------------------------------------------------------------- can the player see a body at p?
  hidden(p, wide = 1.6) {
    const cam = this.camera; cam.getWorldPosition(_w);
    if (!inPicture(cam, p, wide, 400)) return R.hyp(p.x - _w.x, p.z - _w.z) > 6;
    // in the picture: only when houses stand before all of him (with some room to spare for one who is put there or goes:
    // he may be at a corner's edge and come out with his first step)
    const dx = p.x - _w.x, dz = p.z - _w.z, l = R.hyp(dx, dz) || 1, ax = -dz / l, az = dx / l;
    for (const e of wide > 1 ? WIDE : SLIM) if (!this.behind(p.x + ax * e, p.y + (e ? 1.2 : 1.75), p.z + az * e)) return false;
    return wide <= 1 || this.behind(p.x, p.y + 1.95, p.z);
  }
  // so far away that a body this tall is no more than five rows of the picture: a speck in the haze
  tiny(tall) { const c = this.camera, px = (c.userData.farScale || c.userData.pxScale || 0.5) * 720; return (px * tall) / (5 * 2 * Math.tan((c.fov * Math.PI) / 360)); }
  unseen(p, tall = 1.75, wide) { this.camera.getWorldPosition(_w); return R.hyp(p.x - _w.x, p.z - _w.z) > this.tiny(tall) || this.hidden(p, wide); }
  behind(x, y, z) {
    for (let i = 0; i < this.lands.length; i++) { const B = this.lands[i].B; if (B && B.hide(this.wx(_w), this.wy(_w), _w.y, x + this.ox, this.oy - z, y)) return true; }
    _d.set(x - _w.x, y - _w.y, z - _w.z); const d = _d.length(); _d.divideScalar(d); this.ray.set(_w, _d); this.ray.far = d - 0.4;
    for (const t of this.tiles.values()) { const e = t.e.tile && this.world.tiles.get(t.e.tile.id); if (e && e.collider && this.ray.intersectObject(e.collider, false).length) return true; }
    return false;
  }

  // ---------------------------------------------------------------- coming and going
  crew(dt) {
    const want = this.want(), hp = this.state.pos, now = this.t < this.fillUntil || (this.o.playing && !this.o.playing()); this.wanted = want;
    // one a frame is looked at (more in a slow picture): is he left behind?
    const v = this.speedNow(); for (let k = clamp(Math.round(this.dt / 0.04), 1, 4); k > 0 && this.live.length; k--) {
      const n = this.live[this.look1++ % this.live.length], s = n.tl, p = n.obj.position, d = flat(p, hp);
      if (!n.busy && !this.talking(n) && s.mode !== 'report') {
        const ahead = v > 0.8 ? ((p.x - hp.x) * this.dirX + (p.z - hp.z) * this.dirZ) / (d || 1) : 0;
        const over = this.live.length > want, empty = this.inSight() < want * 0.45, far = d > (s.wide || 72) + v * 3 || (d > (v > 5 ? 16 : 42) && ahead < -0.2) || (empty && d > 24 && (ahead < -0.25 || (d > 46 && (s.mode === 'post' ? d < 70 || ahead < 0.6 : !s.draw)))) || (d > 26 && over) || (d > 20 && s.lost);
        if (far && this.unseen(p)) this.dismiss(n, 'left');
      }
    }
    if (this.live.length >= want || !this.slots.length) return;
    this.placeT -= dt; if (this.placeT > 0 && !now) return; this.placeT = 0.12;
    for (let k = now ? want - this.live.length : Math.min(want - this.live.length, this.dt > 0.1 ? 2 : 1); k > 0; k--) {
      const night = R.isNight(this.hour()); let n = null; for (const x of this.slots) if (!x.inUse && !(x.c.cls === 'child' && (night || this.sort === 'road')) && !(x.c.cls === 'guard' && this.sort !== 'town') && (!n || (x.freed || 0) < (n.freed || 0))) n = x; if (!n) return;
      n.freed = this.t; if (!this.place1(n, now)) { if (!now) this.placeT = 0.3; if (!now) return; }
    }
  }
  speedNow() {
    const h = this.h, m = h.mount, x = m && (m.riding ? m.horse : m.driving ? m.chariot : null); const yaw = x ? x.yaw : this.state.yaw; const v = Math.abs(x ? x.speed || 0 : this.state.speed || 0);
    this.dirX = Math.sin(yaw); this.dirZ = Math.cos(yaw); return v;
  }
  have() { const c = this.haveC || (this.haveC = {}); for (const k in c) c[k] = 0; for (const n of this.live) c[n.role] = (c[n.role] || 0) + 1; return c; }
  // put one on the street; now: the picture is new (a journey's end), so also where it can be seen
  place1(n, now) {
    const hp = this.state.pos, v = this.speedNow(), hx = this.wx(hp), hy = this.wy(hp); const reach = now ? 58 : 66 + v * 4, least = now ? 4.5 : 15;
    let fx = this.dirX, fz = this.dirZ; if (v < 0.8) { this.camera.getWorldDirection(_q); const l = R.hyp(_q.x, _q.z) || 1; fx = _q.x / l; fz = _q.z / l; }
    const have = this.have(), places = new Set(); for (const p of this.posts) if (!p.taken) places.add(p.kind); if (this.folk.live()) places.delete('counter'), places.delete('stall');
    const animals = new Set(); const src = this.world.animals && this.world.animals.src; for (const a of ['cow', 'goat']) if (src && src.has(a) && this.world.animals.ready) animals.add(a);
    // (a market has its sellers and buyers first)
    const cls = n.c.cls, trade = this.market && !R.isNight(this.hour()) && cls !== 'child' && cls !== 'guard' && (now || (v > 3 ? this.t > (this.noTrade || 0) : Math.random() < 0.6)) ? ((have.seller || 0) < (v > 3 ? Math.max(3, this.wanted >> 1) : 3 + (this.wanted > 10)) && places.has('stall') ? 'seller' : (have.buyer || 0) < 2 && places.has('counter') ? 'buyer' : null) : null;
    const role = n.want1 || trade || (cls === 'guard' && places.has('gate') && 'guard') || R.roleFor(n.c.cls, { hour: this.hour(), have, places, animals, sort: this.sort }), D = R.ROLES[role];
    const wide = Math.max(reach, Math.min(115, this.tiny(0.95) + 28)); const list = [], mid = this.live.length % 5 < 3 ? 15 : 40; const score = (x, y, q, post) => {      // (mid: most near him, the others up the street he will walk)
      const dx = x - hx, dy = y - hy, d = R.hyp(dx, dy); if (d < least || d > (D.at === 'stall' ? wide : reach)) return -1e9;
      let c = 0; for (const m of this.live) { const e = R.hyp(this.wx(m.obj.position) - x, this.wy(m.obj.position) - y); if (e < 16) c += 1 - e / 16; }
      const a = (dx * fx - dy * fz) / d;                     // (north is -z)
      if (now) return rnd(0, 0.4) + a * (this.market ? 0.8 : 0.6) - Math.abs(d - mid) / (this.market ? 26 : 36) - (this.market ? 0.3 : 0.4) * c;
      // (q: a point of the net: so far on foot from the street before him, he is there soon)
      if (!q && post) q = post.q || (post.q = this.net.nearest(x, y, 11)); const w = q ? Math.min(this.farOf(q), 150) : d + 30; return rnd(0, 0.45) + a * (v > 3 ? 0.9 : 0.35) - Math.abs(w - (14 + v * 6)) / 45 - 0.35 * c;
    };
    if (D.at && D.at !== 'street') { for (const p of this.posts) if (p.kind === D.at && !p.taken && !p.bad) { const s = score(p.x, p.y, null, p); if (s > -1e8) list.push({ s, p, x: p.x, y: p.y }); } }
    else for (const q of this.net.near(hx, hy, reach, now ? 1e9 : 30)) { const s = score(q.x, q.y, q); if (s > -1e8) list.push({ s, q, x: q.x, y: q.y }); }
    // a long straight street: from its far end, a speck still, they come towards him
    if (!now && !D.at && (v > 3 || this.inSight() < this.wanted * 0.4) && this.farAhead(hp) < (v > 3 ? 6 : 3)) { const f = this.tiny(1.75); if (f < 135) for (let k = 0; k < 4; k++) { const d = f + 3 + k * 6, x = hx + fx * d, y = hy - fz * d; if (this.net.way(hx + fx * 8, hy - fz * 8, x, y) < 0) break; const q = this.net.nearest(x, y, 9); if (q) list.push({ s: rnd(0.2, 0.8), q, x: q.x, y: q.y, far: true }); } }
    // a road of the land: they come from far along it, both ways
    if (!now && this.sort === 'road') { const f = Math.max(60, this.tiny(1.75)), L = this.strip.segs; if (f < 290) for (let i = 0; i < L.length; i += 5) { const l = R.hyp(L[i + 2] - L[i], L[i + 3] - L[i + 1]), m = Math.max(1, Math.ceil(l / 9)); for (let k = 0; k < m; k++) { const x = L[i] + (L[i + 2] - L[i]) * k / m, y = L[i + 1] + (L[i + 3] - L[i + 1]) * k / m, d = R.hyp(x - hx, y - hy); if (d < f + 3 || d > f + 26) continue; const q = this.net.nearest(x, y, 8); if (q) list.push({ s: 2 + ((x - hx) * fx - (y - hy) * fz) / d + rnd(0, 0.4), q, x: q.x, y: q.y, far: true }); } } }
    list.sort((a, b) => b.s - a.s);
    for (let i = 0; i < Math.min(list.length, now ? 14 : 18); i++) {
      const c = list[i], p = this.toScene(c.x, c.y);
      if (this.crowded(p, null, D.pair ? 1.9 : 1.15) || this.folk.crowdedAt(c.x, c.y, D.pair ? 1.5 : 0.75)) continue;          // (crowded knows the market's people only within 32 m)
      const g = this.world.heightAt(p, false); if (g === null) continue; p.y = g;
      const tall = c.p && c.p.seat ? 0.95 : 1.75; if (!now && !this.unseen(p, tall)) continue;
      // no house over it, no water (a post stands at its own thing, which is no wall)
      const top = this.world.heightAt(p, true); if (g < 0.3 || (top !== null && top - g > 0.25 && !c.p) || this.c.treeAt(p, 0.3)) { if (c.p) c.p.bad = true; else this.net.cells.set(this.net.key(c.q.i, c.q.j), null); continue; }
      // (under the gate's roof is no fault: only its walls are looked for)
      if (c.p && c.p.gate ? [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, z]) => this.c.wallAhead(p, _d.set(x, 0, z), 0.25)) : top !== null && top - g > 0.9 && c.p && !/stall/.test(c.p.id || '')) { c.p.bad = true; continue; }
      // from his place there must be a way into the street
      if (c.p && !c.p.seat && c.p.way === undefined) { const q = this.net.nearest(c.x, c.y, 13); c.p.way = !!q && this.net.way(c.x, c.y, q.x, q.y, c.p.ex, c.p.ey) > 0.24; if (!c.p.way) { c.p.bad = true; continue; } }
      if (D.pair) { if (this.pairUp(n, c.q, p, now)) return true; continue; }
      this.enter(n, role, p, c); n.tl.draw = !now && !!c.q; if (now && c.q && Math.random() < 0.6) { n.tl.hx = fx; n.tl.hy = -fz; } if (c.far || D.at === 'stall') n.tl.wide = Math.max(150, c.far ? this.tiny(1.75) + 45 : 0); if (c.q && !this.plan(n)) { this.dismiss(n, 'no way'); continue; }
      if (c.q) { n.obj.rotation.y = Math.atan2(n.tl.path[0].x - p.x, n.tl.path[0].z - p.z); n.tl.v = n.tl.speed; if (D.animal) this.lead(n, D.animal); }
      this.note('in', n, now); return true;
    }
    if (trade) this.noTrade = this.t + 1.2;            // (no stall out of view: walkers for now)
    return false;
  }
  note(what, n, now) { this.stat[what === 'in' ? 'placed' : 'gone']++; const p = n.obj.position; this.trace.push({ what, id: n.c.id, role: n.role, now: !!now, t: +this.t.toFixed(2), d: Math.round(flat(p, this.state.pos)), seen: !this.unseen(p, n.sitting ? 0.95 : 1.75, 0.9) }); if (this.trace.length > 80) this.trace.shift(); }
  // dressed and set down at p with his part
  enter(n, role, p, c = {}) {
    const D = R.ROLES[role], t0 = performance.now(); n.role = role; n.want1 = null;
    const look = c.look || R.lookFor(n.body, n.c.cls, this.live.map((m) => m.look).concat(this.folk.looksNear())); if (role === 'sweeper' || role === 'water') look.shawl = false; if (D.load === 'yoke') look.shawl = false;
    n.look = look; n.ward.wear(look); this.stat.dressMs = performance.now() - t0;
    n.busy = false; n.down = n.dead = false; n.busyUntil = 0; n.sitting = false; n.squat = false; n.lift = 0; n.moving = true; n.away = false; n.inUse = true; n.loadDown = false; n.head = n.pitch = 0; n.nod = 0;
    n.obj.rotation.set(0, 0, 0); n.obj.position.copy(p); n.obj.visible = true; n.rig.root.rotation.x = 0;
    n.load.set(D.load === 'basket' && Math.random() < 0.5 ? 'fruit' : D.load || null);
    const A = n.rig.anim; if (A) { A.lastPos = null; A.lastT = null; A.speed = 0; } setClip(n.rig, null);
    const s = (n.tl = { mode: 'street', home: p.clone(), homeYaw: 0, homeGroup: null, homeSit: false, timer: 0, q: Math.random(), walking: false, path: [], speed: rnd(...(D.speed || [1, 1.25])), why: '', spot: null, danger: null, calmAt: 0, stumble: 0, blockT: 0, groundT: 0, said: -99,
      role: n.c.cls === 'guard' ? 'brave' : n.c.cls === 'old' ? 'elder' : 'common', keep: true, gy: p.y, v: 0, aim: 0, aimT: Math.random() * 0.15, off: 0, node: c.q || null, hx: 0, hy: 0, lane: rnd(0.5, 1) * rnd(0.8, 3.2), post: null, legs: 0, stuck: 0, waitH: 0 });
    if (n.c.cls === 'child' && D.run !== true) s.speed *= 0.95;
    this.world.root.add(n.obj); this.live.push(n);
    this.thing(p.x, p.z, 0.32, 0, 0, n);
    if (c.p) { c.p.taken = n; s.post = c.p; this.stand(n); }
    return n;
  }
  dismiss(n, why) {
    const i = this.live.indexOf(n); if (i < 0) return; if (n.still) this.folk.lost(n, why); if (why !== 'no way') this.note('out', n, why !== 'left');
    this.live.splice(i, 1); const s = n.tl; if (s.post && s.post.taken === n) s.post.taken = null;
    if (n.mate) { const m = n.mate; n.mate = m.mate = null; if (m.tl && m.tl.mode === 'pair') { m.tl.timer = Math.min(m.tl.timer, rnd(0.5, 3)); } }
    this.freeBeast(n); if (n.obj.parent) n.obj.parent.remove(n.obj); n.inUse = false; n.away = true; n.busy = n.down = n.dead = false; n.obj.rotation.z = 0; n.freed = this.t; this.forget(n);
    if (n.ward.look) n.look = null;
  }

  // the next one in this body is another man: what the hero did to the last is not remembered of him
  forget(n) {
    const id = n.c.id, h = this.h, g = this.g, w = 'walker:' + id; if (h.actors && h.actors.delete) h.actors.delete(n);
    const S = h.social; if (S) { if (S.bubbles) S.bubbles.delete(w); if (S.greetedToday) for (const k of S.greetedToday.keys()) if (k.endsWith(':' + id)) S.greetedToday.delete(k); }
    const st = g.echoes && g.echoes.st && g.echoes.st.people; if (st) { delete st[w]; delete st[id]; }
    if (g.progress && g.progress.standing) delete g.progress.standing[id];
  }

  // ---------------------------------------------------------------- two who stand and talk
  pairUp(n, q, p, now) {
    if (q.room < 1.7) return false;
    let m = null; for (const x of this.slots) if (!x.inUse && x !== n && x.c.cls !== 'child' && x.c.cls !== 'guard') { m = x; break; } if (!m) return false;
    if (this.live.length + 2 > this.wanted + 1) return false;
    const a = Math.random() * 6.28, r = 0.62; const at = (k) => { const e = this.toScene(q.x + Math.cos(a) * r * k, q.y + Math.sin(a) * r * k); e.y = p.y; return e; };
    const A = at(1), B = at(-1); if (!this.standOk(A) || !this.standOk(B) || (!now && !(this.unseen(A) && this.unseen(B)))) return false;
    for (const [x, e, o] of [[n, A, B], [m, B, A]]) { this.enter(x, 'talk', e, { q }); const s = x.tl; s.mode = 'pair'; s.timer = rnd(...R.ROLES.talk.stay); x.obj.rotation.y = x.baseYaw = Math.atan2(o.x - e.x, o.z - e.z) + rnd(-0.15, 0.15); }
    n.mate = m; m.mate = n; n.turnT = 0; n.speaks = false; m.speaks = false; m.turnT = 1e9; this.note('in', n, now); this.note('in', m, now); return true;
  }

  // ---------------------------------------------------------------- at a post
  stand(n) {
    const s = n.tl, p = s.post, D = R.ROLES[n.role]; s.mode = 'post'; s.walking = false; s.v = 0; n.amount = 0; s.path.length = 0;
    this.toScene(p.x, p.y, _r); n.obj.position.x = _r.x; n.obj.position.z = _r.z; n.baseYaw = p.yaw; if (s.timer <= 0) s.timer = rnd(...(D.stay || [20, 60]));
    n.sitting = !!p.seat; n.squat = p.kind === 'work'; if (n.rig.anim) setClip(n.rig, p.seat && n.rig.anim.by.sit_cross ? 'sit_cross' : p.kind === 'counter' ? 'talk' : null);
    s.fixed = !!p.seat || !!p.fixed || p.kind === 'work' || p.kind === 'gate'; if (n.role === 'water') n.loadDown = true;
    if (!n.obj.rotation.y && s.fixed) n.obj.rotation.y = p.yaw; else if (this.t < this.fillUntil || !s.legs) n.obj.rotation.y = p.yaw;
  }
  // on with the day: into the street
  resume(n) {
    const s = n.tl; let from = s.from; n.sitting = n.squat = false; n.loadDown = false; if (n.rig.anim) setClip(n.rig, null);
    if (s.post) { if (s.post.taken === n) s.post.taken = null; from = s.post; s.from = s.post.seat ? s.post : null; s.post = null; } s.fixed = false;
    if (n.mate) { const m = n.mate; n.mate = m.mate = null; if (m.tl && m.tl.mode === 'pair') m.tl.timer = Math.min(m.tl.timer, rnd(0.6, 2.5)); }
    const D = R.ROLES[n.role]; if (D.at) { n.role = n.c.cls === 'guard' ? 'patrol' : 'stroll'; s.speed = rnd(...R.ROLES.stroll.speed); }
    const p = n.obj.position, q = this.net.nearest(this.wx(p), this.wy(p), 13); s.path.length = 0; s.hx = s.hy = 0;
    if (q && this.net.way(this.wx(p), this.wy(p), q.x, q.y, from ? from.ex : undefined, from ? from.ey : undefined) > 0.12) { const e = this.toScene(q.x, q.y); e.y = p.y; if (this.clear(p, e)) { s.node = q; s.path.push(e); s.mode = 'street'; s.walking = true; s.why = 'street'; s.lost = false; if (n.mateWas) n.mateWas = null; this.plan(n); return true; } }
    s.mode = 'rest'; s.timer = rnd(2, 5); s.walking = false; s.lostN = (s.lostN || 0) + 1; s.lost = s.lostN > 2; return false;
  }

  // ---------------------------------------------------------------- the way: always two points ahead, so nobody stops at a corner
  plan(n) {
    const s = n.tl; if (!s.node) return false; const hp = this.state.pos, tx = this.wx(hp), ty = this.wy(hp);
    s.walking = true; s.why = 'street'; s.mode = 'street';
    for (let tries = 0; s.path.length < 2 && tries < 5; tries++) {
      const q = s.node, d = R.hyp(q.x - tx, q.y - ty);
      let pull = clamp((d - 34) / 40, 0, 0.8), gx = tx, gy = ty; if (n.role === 'play') { const k = this.live.find((m) => m !== n && m.role === 'play'); if (k) { gx = this.wx(k.obj.position); gy = this.wy(k.obj.position); pull = 0.7; } }
      if (s.path.length && s.legs > 1 && this.errand(n, q)) return true;
      let e = null; const F = this.farOf(q);
      if (s.draw && ((s.met && F < 24) || F < 9)) { s.draw = false; if (Math.random() < 0.85) { s.hx = this.goX || 0; s.hy = this.goY || 0; } }          // (into his street, mostly the way he goes: they stay before him)
      // (too few before the hero: who has gone on some way comes back past him; the street round him does not run dry)
      if (!s.draw && F > 20 && F < 1e3 && this.few()) s.draw = true;
      if ((s.draw || (F > 55 && F < 1e3)) && (n.role !== 'play' || F > 30)) { let b = F; for (const x of this.net.next(q)) if (x.ok !== false) { const w = this.farOf(x.n) - Math.min(x.room, 2) * 0.8 + 3.2 * Math.abs(Math.sin(s.q * 91 + x.n.i * 7.3 + x.n.j * 3.1)); if (w < b) { b = w; e = x; } } }
      if (!e) e = R.chooseNext(this.net, q, s.hx, s.hy, { tx: gx, ty: gy, pull }); if (!e) return s.path.length > 0;
      if (e.ok === undefined) {
        const a = this.toScene(q.x, q.y, V()), b = this.toScene(e.n.x, e.n.y, V()); const g = this.world.heightAt(a, false); a.y = g ?? a.y; b.y = a.y;
        const gb = this.world.heightAt(b, false); if (gb !== null) b.y = gb; e.ok = g !== null && this.wayClear(a, b) && this.open(q.x, q.y, e.n.x, e.n.y); this.stat.tried = (this.stat.tried || 0) + 1;
      }
      if (!e.ok) { this.net.shut(q, e.n); this.stat.shut++; continue; }
      const ux = (e.n.x - q.x) / e.d, uy = (e.n.y - q.y) / e.d, lane = Math.min(s.lane, Math.max(0, Math.min(e.room, e.n.room) - 0.85));
      let x = e.n.x + uy * lane, y = e.n.y - ux * lane; if (this.net.room(x, y) < 0.65 || this.under(x, y)) { x = e.n.x; y = e.n.y; }
      s.hx = ux; s.hy = uy; s.node = e.n; s.legs++; s.path.push(this.toScene(x, y));
    }
    return s.path.length > 0;
  }
  // something over the ground at x, y: a town's bank or wall that no list tells of, a roof (a gate's way through is none)
  under(x, y) {
    const p = this.toScene(x, y, _u), g = this.world.heightAt(p, false); if (g === null) return false; p.y = g; const top = this.world.heightAt(p, true); if (top === null || top - g < 0.25) return false;
    for (const t of this.tiles.values()) if (t.gates) for (const q of t.gates) { const dx = x - q[0], dy = y - q[1]; if (Math.abs(dx * q[2] + dy * q[3]) < 16 && Math.abs(dy * q[2] - dx * q[3]) < 3.05) return false; }
    return true;
  }
  open(ax, ay, bx, by) { const n = Math.max(1, Math.ceil(R.hyp(bx - ax, by - ay) / 2)); for (let i = 1; i <= n; i++) if (this.under(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; }
  // the real walls, water, steps, ropes (townlife.js clear), once for each way
  wayClear(a, b) { return super.clear(a, b); }
  // a run away or a step aside also keeps out of the things on the street
  clear(a, b) {
    const n = this.live.find((m) => m.obj.position === a || flat(m.obj.position, a) < 0.05); const o = n && n.tl && (n.tl.post || n.tl.from), p = o && o.seat ? o : null; const ax = this.wx(a), ay = this.wy(a), bx = this.wx(b), by = this.wy(b);
    const m0 = this.net.room(ax, ay, p ? p.ex : undefined, p ? p.ey : undefined), l = R.hyp(bx - ax, by - ay), k = Math.ceil(l / 0.7); for (let i = 1; i <= k; i++) { const m = this.net.room(ax + (bx - ax) * i / k, ay + (by - ay) * i / k, p ? p.ex : undefined, p ? p.ey : undefined); if (m < 0.24 && m < m0 + 0.02) return false; }
    return super.clear(a, b);
  }
  // something to do on the way: a look at a stall, the well, a prayer
  errand(n, q) {
    if (n.role === 'play' || n.role === 'hurry' || n.role === 'patrol' || n.beast || Math.random() > 0.3) return false;
    const water = n.role === 'water';
    for (const p of this.posts) {
      if (p.taken || p.bad || !(water ? p.kind === 'well' : p.kind === 'counter' || (p.kind === 'shrine' && !n.load.id))) continue;
      const d = R.hyp(p.x - q.x, p.y - q.y); if (d > 11 || d < 0.6 || this.net.room(p.x, p.y, p.ex, p.ey) < 0.35) continue;
      const a = this.toScene(q.x, q.y), b = this.toScene(p.x, p.y); if (this.crowded(b, n) || !this.wayClear(a, b)) { p.bad = !this.crowded(b, n); continue; }
      p.taken = n; n.tl.post = p; n.tl.path.push(b); return true;
    }
    return false;
  }

  // he who runs from a fight or springs aside for a horse looks at nobody: where his way crosses another's he passes beside him (0.5 m), not through.  Only the
  // runner gives way (one who stands afraid stays where he is), and not into a wall or the hero
  apart(n) {
    const p = n.obj.position, hp = this.state.pos, ride = this.riding() ? 1.3 : 0.55; for (const m of this.live) {
      if (m === n) continue; const q = m.obj.position; let x = p.x - q.x, z = p.z - q.z; const d = R.hyp(x, z); if (d >= 0.5) continue; if (d < 0.01) { x = 0.01; z = 0; }
      const a = Math.atan2(x, z) + 0.4; _p.set(q.x + Math.sin(a) * 0.51, p.y, q.z + Math.cos(a) * 0.51); if (flat(_p, hp) < ride && flat(_p, hp) < flat(p, hp)) continue;
      const w = this.net.room(this.wx(_p), this.wy(_p)); if (w > 0.28 || w >= this.net.room(this.wx(p), this.wy(p))) { p.x = _p.x; p.z = _p.z; }
    }
  }

  // ---------------------------------------------------------------- what each does this frame
  act(n, dt) {
    const s = n.tl; n.actT += dt;
    if (n.down || n.dead) { n.amount = 0; s.walking = false; if (n.load.id) this.drop(n); return; }
    if (n.busy || this.talking(n)) { if (!n.sitting && !n.squat) this.hold(n, dt); n.amount = 0; s.v = 0; s.held = true; return; }
    if (s.held) { s.held = false; if (s.mode === 'stay') { s.timer = 0.5; } }
    if (s.stumble > 0) { s.stumble -= dt; if (s.stumble <= 0) n.rig.root.rotation.x = 0; s.v = 0; return; }
    s.timer -= dt; n.amount = 0;
    switch (s.mode) {
      case 'street': this.steer(n, dt); break;
      case 'rest': this.face(n, n.baseYaw, dt); if (s.timer <= 0) this.resume(n); break;
      case 'post':
        this.face(n, this.nearHero(n, 2.2) && !s.fixed && n.role !== 'pray' ? Math.atan2(this.state.pos.x - n.obj.position.x, this.state.pos.z - n.obj.position.z) : n.baseYaw, dt);
        if (s.timer <= 0 && !s.fixed) { s.timer = 0; this.resume(n); }
        break;
      case 'pair': this.gossip(n, dt); break;
      case 'stay': if (s.timer <= 0) this.goBack(n); break;
      case 'afraid': case 'cower': case 'brave':
        if (s.danger) this.face(n, Math.atan2(s.danger.x - n.obj.position.x, s.danger.z - n.obj.position.z), dt * 3); if (this.t > s.calmAt) this.calm(n); break;
      case 'back': s.mode = 'stay'; s.timer = 0; break;
      default: if (s.walking) { super.walk(n, dt); s.v = n.amount * 1.39; } else { s.mode = 'stay'; s.timer = 1; }
    }
  }
  nearHero(n, r) { return flat(n.obj.position, this.state.pos) < r; }
  face(n, yaw, dt) { const d = wrap(yaw - n.obj.rotation.y); n.obj.rotation.y += clamp(d, -2.4 * dt, 2.4 * dt); }
  gossip(n, dt) {
    const s = n.tl, m = n.mate; if (!m || !m.tl) { if (s.timer <= 0) this.resume(n); return; }
    this.face(n, Math.atan2(m.obj.position.x - n.obj.position.x, m.obj.position.z - n.obj.position.z), dt);
    if (n.turnT < 1e8) { n.turnT -= dt; if (n.turnT <= 0) { n.turnT = rnd(3, 7); const k = Math.random() < 0.5; n.speaks = k; m.speaks = !k; setClip(n.rig, k ? 'talk' : null); setClip(m.rig, k ? null : 'talk'); } }
    if (s.timer <= 0) { s.timer = 0; this.resume(n); }
  }

  // ---------------------------------------------------------------- walking: two seconds ahead
  steer(n, dt) {
    const s = n.tl, p = n.obj.position, st = this.state, run = s.speed > 2; if (s.path.length < 2 && !s.post) this.plan(n);
    let t = s.path[0]; if (!t) { this.arrive(n); return; }
    let dx = t.x - p.x, dz = t.z - p.z, d = R.hyp(dx, dz);
    if (s.path.length > 1) {
      const u = s.path[1]; if (d < (run ? 1.6 : 1.0) || (d < 2.8 && dx * (u.x - t.x) + dz * (u.z - t.z) < 0)) { s.path.shift(); s.from = null; if (n.role === 'play' && s.legs % 5 === 4 && Math.random() < 0.6) { this.rest(n, rnd(1.5, 4)); return; } if (n.role === 'stroll' && Math.random() < 0.04) { this.rest(n, rnd(3, 6)); return; } t = s.path[0]; dx = t.x - p.x; dz = t.z - p.z; d = R.hyp(dx, dz); }
    } else if (d < (s.post ? 0.14 : 0.5)) { s.path.shift(); this.arrive(n); return; }
    // the hero has come to talk: he stands before him and looks at him; a moment's courtesy
    const hx = st.pos.x - p.x, hz = st.pos.z - p.z, dh = R.hyp(hx, hz);
    if (!run && dh < 1.9 && st.speed < 0.3 && !this.riding() && -(hx * Math.sin(st.yaw) + hz * Math.cos(st.yaw)) > 0.75 * dh && s.waitH < 5) { s.waitH += dt; s.v = 0; this.face(n, Math.atan2(hx, hz), dt * 1.4); if (s.waitH > 4.6 && s.waitH < 4.6 + dt * 1.5) this.say(n, 'way'); return; }
    if (dh > 4) s.waitH = 0;
    const want = Math.atan2(dx, dz), yaw = n.obj.rotation.y;
    s.aimT -= dt; if (s.aimT <= 0) { s.aimT = run ? 0.08 : 0.15 + 0.05 * Math.random(); this.choose(n, want, d, run); }
    let slow = s.slow ?? 1; const go = want + s.off; const turn = wrap(go - yaw);
    n.obj.rotation.y = yaw + clamp(turn, -(run ? 5 : 3) * dt, (run ? 5 : 3) * dt);
    if (Math.abs(turn) > 0.5) slow *= clamp(1.35 - Math.abs(turn) * 0.75, 0.2, 1); if (s.post && s.path.length === 1 && d < 1) slow *= 0.45 + 0.55 * d;
    if (this.beastSlow(n)) slow *= 0.7;
    s.v += clamp(s.speed * slow - s.v, -5 * dt, 2.4 * dt); if (s.v < 0.02) s.v = 0;
    const m = Math.min(s.v * dt, 0.5), y = n.obj.rotation.y; _p.set(p.x + Math.sin(y) * m, p.y, p.z + Math.cos(y) * m);
    if (m > 0 && !this.free(n, _p, p)) { s.v = 0; s.aimT = 0; s.stuck += dt; } else { p.x = _p.x; p.z = _p.z; if (s.v > 0.25) s.stuck = Math.max(0, s.stuck - dt * 0.5); else s.stuck += dt; }
    if (s.stuck > 2.6) { s.stuck = 1.2; s.turnN = (s.turnN || 0) + 1; this.stat.turned++; this.turnBack(n); }
    s.groundT -= dt; if (s.groundT <= 0) { s.groundT = crowd.on ? 0.15 : 0.06; const g = this.world.heightAt(p, false); if (g !== null) s.gy = g; }
    p.y += (s.gy - p.y) * Math.min(1, dt * 12); n.amount = s.v / 1.39;
  }
  riding() { const m = this.h.mount; return !!(m && (m.riding || m.driving)); }
  rest(n, t) { const s = n.tl; s.mode = 'rest'; s.timer = t; s.walking = false; s.v = 0; n.baseYaw = n.obj.rotation.y + rnd(-0.9, 0.9); }
  // may he stand at q (coming from p)?
  free(n, q, p) {
    const o = n.tl.post || n.tl.from, ex = o ? o.ex : undefined, ey = o ? o.ey : undefined;
    const a = this.net.room(this.wx(q), this.wy(q), ex, ey); if (a < 0.24 && a < this.net.room(this.wx(p), this.wy(p), ex, ey) - 1e-4) return false;
    for (let i = 0; i < this.nThings; i++) {
      const t = this.things[i]; if (t.ref === n || (t.ref && t.ref.by === n)) continue; const r = 0.26 + t.r, dx = t.x - q.x, dz = t.z - q.z, d = dx * dx + dz * dz;
      if (d < r * r && d < (t.x - p.x) ** 2 + (t.z - p.z) ** 2) return false;
    }
    return true;
  }
  choose(n, want, dist, run) {
    const s = n.tl, p = n.obj.position, sp = Math.max(0.7, s.speed), o = s.post || s.from, ex = o ? o.ex : undefined, ey = o ? o.ey : undefined; let best = 1e9, off = 0;
    const far = run ? 2 : 1.4;
    for (let q = 0; q < TURNS.length; q++) {
      const a = TURNS[q];
      const y = want + a, sx = Math.sin(y), sz = Math.cos(y); let c = Math.abs(a) * 0.7 + Math.abs(a - s.off) * 0.22 + (a < 0 ? 0 : 0.02);
      for (let j = 0; j < 2; j++) { const k = j ? far : 0.6; if (k > dist + 0.3) break; const m = this.net.room(p.x + this.ox + sx * k, this.oy - p.z - sz * k, ex, ey); if (m < 0.28) c += k < 1 ? 5 : 2.2; else if (m < 0.6) c += (0.6 - m) * 1.6; }
      for (let i = 0; i < this.nThings; i++) {
        const t = this.things[i]; if (t.ref === n || (t.ref && t.ref.by === n)) continue; const rx = t.x - p.x, rz = t.z - p.z; if (rx * rx + rz * rz > (t.r > 1 ? 80 : 26)) continue;
        const vx = sx * sp - t.vx, vz = sz * sp - t.vz, vv = vx * vx + vz * vz; const tt = vv > 0.01 ? clamp((rx * vx + rz * vz) / vv, 0, 2.4) : 0;
        const mx = rx - vx * tt, mz = rz - vz * tt, m = R.hyp(mx, mz), need = 0.42 + t.r; if (tt > 0 && rx * rx + rz * rz < need * need) c += 2.5; if (m < need) c += ((need - m) / need) * 2.2 * (3 - tt) + (tt < 0.8 ? 0.8 : 0.1);
      }
      if (c < best) { best = c; off = a; }
    }
    // a way aside is tried against the real wall too
    if (off && best < 4) { _d.set(Math.sin(want + off), 0, Math.cos(want + off)); if (this.c.wallAhead(p, _d, 0.7)) best = 9; }
    s.off = off; s.slow = best > 4.2 ? (s.stuck > 1.2 ? 0.35 : 0) : best > 2.6 ? 0.45 : 1;      // (long shut in: the least bad way, step by step)
  }
  // no way on: back where he came from, or any other way
  turnBack(n) {
    const s = n.tl; if (s.post) { if (s.post.taken === n) s.post.taken = null; s.post = null; } s.path.length = 0; s.hx = -s.hx; s.hy = -s.hy; s.off = 0; s.lost = s.turnN > 4;
    const p = n.obj.position, x = this.wx(p), y = this.wy(p); let best = null, bs = 1e9;
    for (const q of this.net.near(x, y, 14, 20)) { const d = R.hyp(q.x - x, q.y - y); if (d < 1.5 || this.net.way(x, y, q.x, q.y) < 0.2) continue; const k = d - 5 * ((q.x - x) * s.hx + (q.y - y) * s.hy) / d + rnd(0, 3); if (k < bs) { bs = k; best = q; } }
    if (!best) { this.rest(n, rnd(2, 4)); return; }
    s.node = best; const e = this.toScene(best.x, best.y); e.y = p.y; if (!this.wayClear(p, e)) { this.rest(n, rnd(1.5, 3)); return; } s.path.push(e); this.plan(n);
  }

  // ---------------------------------------------------------------- townlife.js asks: where to now?
  arrive(n) {
    const s = n.tl; if (s.why === 'street') { if (s.post) { s.timer = 0; const D = { counter: [12, 30], well: [12, 22], shrine: [10, 20] }[s.post.kind] || [15, 30]; s.timer = rnd(...D); this.stand(n); this.counts.arrived++; } else if (!this.plan(n)) this.rest(n, 2); return; }
    if (s.why === 'post') { s.why = ''; this.stand(n); return; }
    super.arrive(n); if (s.why === 'dodge') s.timer = rnd(0.8, 2.2); if (s.why === 'flee') n.moving = true; n.moving = true;
  }
  alarm(pos, radius, kind) { super.alarm(pos, radius, kind); this.folk.alarm(pos, radius); }
  goBack(n) {
    const s = n.tl; s.spot = null; s.joinGroup = null; const P = s.post;
    if (P && s.fixed && !P.taken) P.taken = n;
    if (P && s.fixed && P.taken === n) {
      const e = this.toScene(P.x, P.y); e.y = n.obj.position.y; if (flat(e, n.obj.position) < 0.5) { this.stand(n); return; }
      const path = this.route(n.obj.position, e); if (path) { this.setWalk(n, path, 1.2, 'post'); s.mode = 'toPost'; return; }
      s.lost = true;
    }
    this.resume(n);
  }
  rejoinHome(n) { this.resume(n); }
  startTrip() { return false; }
  leaveGroup(n) { n.sitting = n.squat = false; n.loadDown = false; if (n.mate) { const m = n.mate; n.mate = m.mate = null; if (m.tl && m.tl.mode === 'pair') m.tl.timer = Math.min(m.tl.timer, 1); } if (n.rig) setClip(n.rig, null); if (n.tl.cowerClip) this.uncower(n); if (n.tl.post && !n.tl.fixed) { if (n.tl.post.taken === n) n.tl.post.taken = null; n.tl.post = null; } }
  flee(n, from) { super.flee(n, from); n.tl.path.length && (n.tl.v = 0); this.drop(n); if (n.beast) n.beast.loose = true; }
  cower(n) { super.cower(n); this.drop(n); }

  // ---------------------------------------------------------------- what he lets fall when he runs
  drop(n) {
    const L = n.load; if (!L.mesh || !HEADLOAD.has(L.id) && !/yoke|bundle|broom/.test(L.id)) return; const m = L.mesh, id = L.id; L.place();
    m.updateWorldMatrix(true, false); const w = V(), q = new THREE.Quaternion(); m.matrixWorld.decompose(w, q, _q); L.store[id] = null; L.set(null); this.world.root.add(m); this.world.root.worldToLocal(w); m.position.copy(w); m.quaternion.copy(q);
    const g = this.world.heightAt(w, false); this.fallen.push({ m, vy: 0, g: (g ?? w.y - 1.5) + (id === 'pot' ? 0.1 : 0.04), roll: rnd(-1, 1), t: 0, id }); if (this.fallen.length > 10) this.world.root.remove(this.fallen.shift().m);
  }
  falling(dt) {
    for (let i = this.fallen.length - 1; i >= 0; i--) {
      const f = this.fallen[i]; f.t += dt; if (f.m.position.y > f.g) { f.vy -= 9.8 * dt; f.m.position.y = Math.max(f.g, f.m.position.y + f.vy * dt); if (HEADLOAD.has(f.id)) { f.m.rotation.x = clamp(f.m.rotation.x + dt * 2.6 * f.roll, -1.45, 1.45); } }
      if (f.t > 15 && (i + Math.floor(this.t * 4)) % 8 === 0 && this.hidden(f.m.position)) { this.world.root.remove(f.m); this.fallen.splice(i, 1); }
    }
  }

  // ---------------------------------------------------------------- the led animal: on its rope behind him
  lead(n, id) {
    const A = this.world.animals, a = A.take(id), src = A.src.get(id); const k = id === 'cow' ? { len: 2.5, r: 0.75 } : { len: 1.6, r: 0.42 };
    const y = n.obj.rotation.y, p = n.obj.position; const b = { by: n, id, a, ...k, pos: V(p.x - Math.sin(y) * k.len, p.y, p.z - Math.cos(y) * k.len), yaw: y, v: 0, gT: 0, gy: p.y, clip: null, act: {}, src };
    a.o.position.copy(b.pos); a.o.rotation.set(0, y, 0); a.o.visible = true; this.world.animals.group.add(a.o); this.clipOf(b, 'walk');
    if (!this.ropeG) { this.ropeG = new THREE.CylinderGeometry(0.011, 0.011, 1, 4); this.ropeG.translate(0, 0.5, 0); this.ropeM = new THREE.MeshStandardMaterial({ color: 0x7a6238, roughness: 1, name: 'acting_props' }); }
    b.rope = new THREE.Mesh(this.ropeG, this.ropeM); b.rope.frustumCulled = false; this.world.root.add(b.rope); b.head = null; a.o.traverse((x) => { if (x.isBone && /head/i.test(x.name) && !b.head) b.head = x; });
    n.beast = b; this.beasts.push(b);
  }
  clipOf(b, id) {
    if (b.clip === id) return; const c = b.src.g.animations.find((x) => x.name === id || x.name.endsWith('_' + id)); if (!c) return; const to = b.a.mixer.clipAction(c), from = b.act[b.clip]; to.reset().play(); if (from && from !== to) to.crossFadeFrom(from, 0.35, false); b.act[id] = to; b.clip = id;
  }
  beastSlow(n) { const b = n.beast; return b && !b.loose && flat(b.pos, n.obj.position) > b.len + 0.25; }
  freeBeast(n) {
    const b = n.beast; if (!b) return; n.beast = null; if (b.thin) for (const [o, g] of b.a.whole) o.geometry = g; const i = this.beasts.indexOf(b); if (i >= 0) this.beasts.splice(i, 1); const A = this.world.animals; b.a.mixer.stopAllAction(); if (b.a.o.parent) b.a.o.parent.remove(b.a.o); this.world.root.remove(b.rope); if (!A.free.has(b.id)) A.free.set(b.id, []); A.free.get(b.id).push(b.a);
  }
  herd(dt) {
    for (const b of this.beasts) {
      const h = b.by.obj.position; const dx = h.x - b.pos.x, dz = h.z - b.pos.z, d = R.hyp(dx, dz) || 1; const over = b.loose ? 0 : d - b.len; const vt = over > 0 ? Math.min(2.6, over * 4 + 0.35) : 0;
      b.v += clamp(vt - b.v, -3 * dt, 3 * dt); if (b.v < 0.04) b.v = 0;
      if (b.v > 0) { const want = Math.atan2(dx, dz); b.yaw += clamp(wrap(want - b.yaw), -1.6 * dt, 1.6 * dt); const m = Math.min(b.v * dt, 0.3); b.pos.x += (Math.sin(b.yaw) * 0.6 + (dx / d) * 0.4) * m; b.pos.z += (Math.cos(b.yaw) * 0.6 + (dz / d) * 0.4) * m; }
      b.gT -= dt; if (b.gT <= 0) { b.gT = 0.2; const g = this.world.heightAt(b.pos, false); if (g !== null) b.gy = g; } b.pos.y += (b.gy - b.pos.y) * Math.min(1, dt * 8);
      const o = b.a.o; o.position.copy(b.pos); o.rotation.y = b.yaw; const vw = animalView(b.pos, b.id === 'cow' ? 2 : 1.2); o.visible = b.rope.visible = vw.seen;
      this.clipOf(b, b.v > 0.12 ? 'walk' : 'idle'); const w = b.act.walk; const sp = ((b.src.clips.walk || {}).speed || 1); if (w) w.timeScale = b.clip === 'walk' ? clamp(b.v / sp, 0.5, 1.9) : 1; b.wait = (b.wait || 0) + dt; if (crowd.frame % vw.k === 0) { b.a.mixer.update(b.wait); b.wait = 0; }
      if (vw.seen && !b.loose) {
        if (b.head) { b.head.updateWorldMatrix(true, false); b.head.getWorldPosition(_q); } else { _q.copy(b.pos); _q.y += b.id === 'cow' ? 1.1 : 0.65; _q.x += Math.sin(b.yaw) * 0.6; _q.z += Math.cos(b.yaw) * 0.6; } this.world.root.worldToLocal(_q);
        const H = b.by.rig.bones['DEF-hand.L'] || b.by.rig.bones['DEF-forearm.L']; if (H) { H.getWorldPosition(_r); this.world.root.worldToLocal(_r); } else { _r.copy(h); _r.y += 0.9; }
        _d.copy(_q).sub(_r); const l = _d.length(); b.rope.position.copy(_r); b.rope.scale.set(1, l, 1); b.rope.quaternion.setFromUnitVectors(UP, _d.divideScalar(l || 1));
      } else b.rope.visible = false;
    }
  }

  // ---------------------------------------------------------------- the bodies, after they have moved
  poseAll(dt) {
    const hp = this.state.pos;
    for (const n of this.live) {
      n.breath += dt; const s = n.tl, rig = n.rig, D = R.ROLES[n.role], fear = FEAR.has(s.mode);
      if (!crowd.on) { const d = flat(n.obj.position, _w.copy(this.camera.position)); rig.root.visible = inPicture(this.camera, n.obj.position, d < 30 ? 4.5 : 1.6, 400) && !rig.lens; if (!rig.root.visible && (this.look1 + n.i) % 6) { continue; } }
      if (n.sitting && s.mode === 'post' && rig.anim && rig.anim.override !== 'sit_cross') setClip(rig, 'sit_cross');
      poseBody(rig, 0, n.amount, n.breath);
      // on his seat, on his heels
      const post = s.mode === 'post' ? s.post : null; const lift = post && post.seat ? post.seat : n.squat && !n.busy ? -DROP.heels * (rig.height / 1.75) : 0;
      n.lift += (lift - n.lift) * Math.min(1, s.legs ? dt * 6 : 1); rig.root.position.y = -rig.footY + n.lift;
      if (n.broomK && !(post && post.kind === 'door')) n.broomK = 0;
      if (skipped(rig)) continue;
      if (!fear && !(s.stumble > 0) && !n.down) {
        if (post && !n.busy && n.still) this.folk.pose(n);
        else if (post && !n.busy) {
          const kind = post.kind;
          if (kind === 'stall') { if (n.hail > 0) applyPose(rig, n.obj, ACTS.beckon.pose.keys[Math.floor(n.actT * 3) % 2][1]); }
          else if (kind === 'work') actPose(rig, n.obj, 'tend', n.actT);
          else if (kind === 'well') actPose(rig, n.obj, 'draw_water', n.actT);
          else if (kind === 'shrine') actPose(rig, n.obj, 'pray', n.actT);
          else if (kind === 'door') { if (n.load.id !== 'broom') n.load.set('broom'); const up = waits(n, n.obj.position, n.obj.rotation.y, hp, dt); n.actT -= dt * up; actPose(rig, n.obj, 'sweep', n.actT, up); }
        }
        const L = n.load.def; if (L && L.pose && !n.loadDown) applyPose(rig, n.obj, L.pose);
        else if (n.nod > 0 && !post) applyPose(rig, n.obj, { armR: MOVES.namaste.armR, armL: MOVES.namaste.armL });
      }
      if (n.nod > 0) n.nod -= dt; if (n.hail > 0) n.hail -= dt;
      // the head: at the hero as he goes by, at the one who talks, else about the street
      const p = n.obj.position, dh = flat(p, hp); n.glanceT -= dt;
      if (n.glanceT < 0) { n.glancing = dh < 9 && Math.random() < 0.65; n.lookAround = Math.random() < 0.5 ? rnd(-0.7, 0.7) : 0; n.glanceT = n.glancing ? rnd(1.4, 3) : rnd(2, 5); }
      let want = n.lookAround || 0, tilt = 0; const at = fear ? s.danger : n.glancing || (dh < 2.6 && s.mode !== 'pair') ? hp : n.mate && s.mode === 'pair' ? n.mate.obj.position : null;
      if (at) { want = wrap(Math.atan2(at.x - p.x, at.z - p.z) - n.obj.rotation.y); if (Math.abs(want) > 1.9) want = 0; }
      if (n.role === 'sweeper' || n.squat || n.role === 'pray') { want *= 0.3; tilt = 0.25; } if (HEADLOAD.has(n.load.id)) want *= 0.6;
      n.head += (clamp(want, -1.1, 1.1) - n.head) * Math.min(1, dt * 3); n.pitch += (tilt - n.pitch) * Math.min(1, dt * 3); turnHead(rig, n.head, n.pitch);
      if (n.ward.headK !== 1) n.ward.pose();
      if (n.load.mesh) { if (n.loadDown) n.load.mesh.position.set(0.42, 0, 0.35); else n.load.place(); if (n.load.id === 'lamp') n.load.flicker(n.actT); }
      if (fear && !(n.load.id === 'spear') || s.stumble > 0) { this.one[0] = n; this.sub = this.one; super.pose(); this.sub = null; }
    }
  }
  pose() { /* poseAll does it */ }

  // ---------------------------------------------------------------- words: one short line now and then
  line(key) { const L = CITY_WORDS[this.lang()] || CITY_WORDS.en; return L[key] ? pick(L[key]) : super.line(key); }
  say(n, key) { if (this.h.social && this.h.social.say) this.bubble(n, key, false); n.tl.said = this.t; }
  words(dt) {
    this.sayT -= dt; if (this.sayT > 0 || this.g.cine || (this.h.social && this.h.social.menu) || (this.g.runner && this.g.runner.dialogue && this.g.runner.dialogue.current)) return; this.sayT = 0.5;
    const hp = this.state.pos, hr = this.hour(), g = this.g; let who = null, wd = 1e9;
    for (const n of this.live) { const s = n.tl; if (!OWN.has(s.mode) || n.busy || this.t - s.said < 40) continue; const d = flat(n.obj.position, hp); if (d < (n.role === 'seller' ? 7 : n.mate ? 6 : 4.2) && d < wd && inPicture(this.camera, n.obj.position, 0.3, 30)) { wd = d; who = n; } }
    if (!who) return; const n = who, role = n.role, bad = (g.heat && g.heat.level > 0) || (g.progress && g.progress.dharma <= -30), ride = this.riding(); let k;
    if (n.mate) k = 'talk'; else if (bad) k = 'fear'; else if (ride && Math.random() < 0.7) k = 'horse'; else if (role === 'seller') { k = 'seller'; n.hail = 2.2; } else if (role === 'buyer') k = 'buyer'; else if (n.c.cls === 'guard') k = 'guard'; else if (n.c.cls === 'child') k = 'child';
    else if (n.beast) k = 'herd'; else if ((n.load.id && HEADLOAD.has(n.load.id)) || n.load.id === 'yoke') k = Math.random() < 0.7 ? 'load' : 'greet'; else if (n.c.cls === 'old') k = Math.random() < 0.6 ? 'elder' : 'greet';
    else k = 'greet';
    if (k === 'greet') k = R.greetAt(hr);
    this.say(n, k); if (/greet|elder/.test(k)) { n.nod = 1.6; n.glancing = true; n.glanceT = 2.5; } this.sayT = rnd(11, 22);
  }

  // ---------------------------------------------------------------- the floating origin
  shift(d) { for (const n of this.live) n.obj.position.add(d); super.shift(d); for (const b of this.beasts) { b.pos.add(d); b.a.o.position.add(d); } for (const f of this.fallen) f.m.position.add(d); if (this.lastPos) this.lastPos.add(d); const O = this.world.origin; this.ox = O.x * 1000; this.oy = O.y * 1000; }

  // ---------------------------------------------------------------- hooks for the automatic test (test_city.mjs)
  testApi() {
    const C = this;
    return {
      market: C.folk.testApi(), on: () => C.on, state: () => ({ t: +C.t.toFixed(2), on: C.on, allowed: C.was, place: C.place, alive: C.alive, market: !!C.market, hour: C.hour(), want: C.wanted, live: C.live.length, slots: C.slots.length, most: C.most(), loading: C.loading, failed: [...C.failed], posts: C.posts.length, nodes: C.net.cells.size, stat: { ...C.stat }, counts: { ...C.counts }, line: C.lastLine || null, log: C.log.slice(-12), beasts: C.beasts.length, fallen: C.fallen.length }),
      people: () => C.live.map((n) => {
        const p = n.obj.position, s = n.tl, P = s.post; const g = C.world.heightAt(p, false), top = C.world.heightAt(p, true); const wx = C.wx(p), wy = C.wy(p);
        return { id: n.c.id, body: n.body, cls: n.c.cls, role: n.role, load: n.load.id, mode: s.mode, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), wx: +wx.toFixed(2), wy: +wy.toFixed(2), yaw: +n.obj.rotation.y.toFixed(2), v: +(s.v || 0).toFixed(2), walking: !!s.walking, sitting: n.sitting, d: +flat(p, C.state.pos).toFixed(1), room: +C.net.room(wx, wy, P ? P.ex : undefined, P ? P.ey : undefined).toFixed(2),
          house: !!(top !== null && g !== null && top - g > 0.25 && !P), ground: g, look: n.look, seen: !C.hidden(p, 0.6), far: n.rig.detailOn === false };
      }),
      trace: () => C.trace.slice(), fill: () => C.fill('jump'), calmNow: () => { for (const n of C.live) n.tl.calmAt = C.t; },
      force: (role, i) => { const n = i == null ? C.slots.find((x) => !x.inUse && R.ROLES[role].who.includes(x.c.cls)) : C.slots[i]; if (n) { n.want1 = role; n.freed = -1; } return n ? n.c.id : null; },
      hourSet: (x) => { C.hourSet = x; }, setOn: (v) => { C.on = v; }, posts: () => C.posts.map((p) => ({ kind: p.kind, x: p.x, y: p.y, yaw: p.yaw, taken: !!p.taken, bad: !!p.bad })),
      // everybody in a row before the hero, each with another load (pictures of the looks)
      lineup: (looks, gap = 1.05, dist = 6) => {
        const st = C.state, fx = Math.sin(st.yaw), fz = Math.cos(st.yaw); C.on = false; const ids = ['pot', 'staff', 'sack', 'basket', null, 'staff', 'yoke', 'wood', 'spear', 'bundle', 'lamp', 'fruit', null, null]; const out = []; const others = [];
        while (C.live.length) C.dismiss(C.live[0], 'off');
        C.slots.forEach((n, i) => { const k = i - (C.slots.length - 1) / 2; const p = V(st.pos.x + fx * dist - fz * k * gap, st.pos.y, st.pos.z + fz * dist + fx * k * gap); const g = C.world.heightAt(p, false); p.y = g ?? p.y; n.look = R.lookFor(n.body, n.c.cls, others); others.push(n.look); n.ward.wear(n.look); n.obj.position.copy(p); n.obj.rotation.y = st.yaw + Math.PI; C.world.root.add(n.obj); n.load.set(ids[i % ids.length]); out.push({ id: n.c.id, body: n.body, look: n.look }); });
        C.show = () => { for (const n of C.slots) { n.breath += 0.03; poseBody(n.rig, 0, 0, n.breath); if (n.load.def && n.load.def.pose) applyPose(n.rig, n.obj, n.load.def.pose); n.ward.pose(); n.load.place(); } C.lined = C.slots; C.draw.frame(C.wholeOnes()); }; const f = C.frame; C.frame = () => C.show(); C.unshow = () => { C.lined = null; C.frame = f; for (const n of C.slots) if (n.obj.parent) n.obj.parent.remove(n.obj); C.on = true; }; return out;
      },
      endLineup: () => C.unshow && C.unshow(), far: (on) => { for (const n of C.slots) if (n.rig.far) { for (const o of n.rig.far.hide) o.visible = !on; n.rig.far.mesh.visible = on; n.rig.detailOn = !on; } },
    };
  }
}
const UP = V(0, 1, 0);
const g_cine = (g) => g.cine || null;
