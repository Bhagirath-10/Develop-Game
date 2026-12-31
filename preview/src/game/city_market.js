// The market's people (part of the living street, city_life.js): every stall has its seller, on the cushion behind the
// goods or on his feet, groups of buyers stand at many of them, others sell from a mat on the ground between the stalls.
// They are the still people of city_stills.js: one draw for all, made from the street's own bodies.  They fan the flies
// off, hold a cloth up, talk, point, lean over the goods, look about, walk on to the next stall, each in his own time.
//   near     the nearest few become full people of the street in the same clothes, place and pose (and still ones again
//            when the hero has gone on), so he can talk to them, frighten them, push past them
//   fear     a fight: the sellers duck behind their goods, the buyers run, and come back when it is quiet
//   night    a cloth over the goods and nobody there; a few stalls are still open: their goods lie out and the seller sits by a lamp
// The squares of the towns with a plan of their own (land/town_life.js) have their people here too: a site that is a `scene` has a cast instead of a
// seller: who sits, stands or walks where, by day and by night (cast()); one with a `way` goes along it and back all day (walkOn()).
// Where the stalls are is read from the placements (city_life.js findPosts, layPosts: t.stalls); nothing is a fixed place.
// The four stalls of the trade system (economy.js) are its own: nobody of ours stands there.
import * as THREE from 'three';
import * as R from './city_rules.js';
import { runDress, wornOf, clothesReady } from './city_look.js';
import { clipOf, actPose, dropOf, KEY, KEYS, POSES, makeKit, Stills, thingKit, toolAt, toolGeo, TOOLS, useOf, WALK, RUNS } from './city_stills.js';
import { setClip } from '../people.js';
import { crowd } from '../render/crowd.js';
import { burns } from '../render/burning.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wrap = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (l, r = Math.random) => l[Math.min(l.length - 1, Math.floor(r() * l.length))];
const _f = new THREE.Frustum(), _M = new THREE.Matrix4(), _s = new THREE.Sphere(), _p = V(), _q = V(), _w = V();
const REACH = 118;                          // m: how far off a stall gets its people
const LOD = [10, 21, 46];                   // m from the camera: the four steps of triangles
const TAU = Math.PI * 2, AWAY = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 1.9, -1.9], BACK = AWAY.map((x) => -x);

// what one does: the two poses he goes between, how long there and back (s), how long he stays at it, what in his hands
const DOES = {
  s: { a: 's0', b: 's1', T: 4.2, stay: [3, 8] }, sf: { a: 'sf0', b: 'sf1', T: 0.85, stay: [3, 7] }, so: { a: 'so0', b: 'so1', T: 2.6, stay: [3, 6] }, sc: { a: 'sc0', b: 'sc1', T: 1.1, stay: [2, 3.4] }, st: { a: 'st0', b: 'st1', T: 2.3, stay: [4, 8] }, sd: { a: 'sd', b: 'sd', T: 1, stay: [1, 1] },
  t: { a: 't0', b: 't1', T: 4.6, stay: [3, 8] }, tt: { a: 'tt0', b: 'tt1', T: 2.4, stay: [4, 9] }, tp: { a: 'tp0', b: 'tp1', T: 1.7, stay: [2, 4] }, tl: { a: 'tl0', b: 'tl1', T: 2.8, stay: [3, 7] }, th: { a: 'th0', b: 'th1', T: 5, stay: [4, 9] },
  // (the squares: land/town_life.js)
  sw: { a: 'sw0', b: 'sw1', T: 1.5, stay: [6, 14] }, sh: { a: 'sh0', b: 'sh1', T: 0.95, stay: [5, 12] }, sg: { a: 'sg0', b: 'sg1', T: 0.55, stay: [5, 12] }, sr: { a: 'sg0', b: 'sg1', T: 1.6, stay: [6, 14] }, sn: { a: 'sn0', b: 'sn1', T: 6, stay: [6, 14] },
  tn: { a: 'tn0', b: 'tn1', T: 5, stay: [6, 14] }, tg: { a: 'tg0', b: 'tg1', T: 6, stay: [8, 16] }, tb: { a: 'tb0', b: 'tb1', T: 1.7, stay: [6, 14] }, tm: { a: 'tm0', b: 'tm1', T: 2.1, stay: [8, 16] }, tu: { a: 'tu0', b: 'tu1', T: 1.4, stay: [5, 11] }, tj: { a: 'tj0', b: 'tj1', T: 0.62, stay: [1.2, 3] }, tv: { a: 'tv0', b: 'tv1', T: 4.6, stay: [4, 9] },
  tf: { a: 'tf0', b: 'tf1', T: 4.6, stay: [4, 10] }, tk: { a: 'tk0', b: 'tk1', T: 4, stay: [3, 7] }, tw: { a: 'tw0', b: 'tw1', T: 2.4, stay: [4, 8] }, tc: { a: 'tc0', b: 'tc1', T: 1.1, stay: [2, 3.4] }, td: { a: 'td', b: 'td', T: 1, stay: [1, 1] },
};
for (const d of Object.values(DOES)) { d.a = KEY[d.a]; d.b = KEY[d.b]; }
const DAY = {            // [what, how often]
  seat: [['s', 2.4], ['st', 2.4], ['so', 1.6], ['sc', 0.7]], fan: [['sf', 3.2], ['s', 1.6], ['st', 1.2], ['sc', 0.5]],
  stand: [['t', 1.2], ['tt', 2.4], ['tw', 2], ['tc', 0.8], ['tf', 0.8]], buyer: [['tl', 1.9], ['tp', 1.6], ['tt', 2.2], ['t', 1.2], ['tk', 1.1], ['th', 1], ['tf', 0.7]],
  puller: [['tu', 5], ['t', 1]], pot: [['tv', 1]], jump: [['tj', 2], ['t', 1.4], ['tc', 1], ['tt', 0.6]], teller: [['tt', 3], ['tp', 1.6], ['tc', 1.1]], drum: [['sg', 5], ['s', 0.8]], potter: [['sw', 5], ['s', 0.6]], smith: [['sh', 5], ['s', 0.7]], grind: [['sr', 5], ['s', 0.6]], churner: [['sr', 6], ['st', 0.6]], milk: [['sr', 4], ['sw', 2]],
  hearer: [['s', 4], ['st', 0.5], ['sn', 0.25]], hearing: [['tf', 2], ['th', 2], ['t', 1.4], ['tk', 0.8]], watcher: [['t', 2], ['tk', 1.4], ['tp', 0.8], ['tf', 1.2], ['tt', 0.8]], elder: [['s', 2.4], ['st', 2.6]], ground: [['s', 2], ['st', 2], ['so', 1.6], ['sc', 0.6]], stoker: [['tl', 3], ['t', 1]], guard: [['tg', 1]], wrestler: [['tm', 1]], hoe: [['tb', 5], ['t', 0.7]], worship: [['sn', 4], ['s', 0.7]], pray: [['tn', 5], ['t', 0.6]],
  walk: [['t', 2], ['tt', 1]], runner: [['tj', 1], ['t', 1]], loaded: [['tv', 1]],
  friend: [['tt', 3.4], ['t', 1.2], ['tf', 1.2], ['th', 1.2], ['tk', 0.7], ['tp', 0.5]],
};
// what each is called (English, Hindi), and what the squares' people hold
const JOBS = { guard: ['Guard', 'पहरेदार'], potter: ['Potter', 'कुम्हार'], smith: ['Smith', 'लोहार'], teller: ['Story-teller', 'कथावाचक'], drummer: ['Drummer', 'ढोलकिया'], seller: ['Seller', 'दुकानदार'], milk: ['Milkmaid', 'ग्वालिन'], cowherd: ['Cowherd', 'ग्वाला'], wrestler: ['Wrestler', 'पहलवान'], teacher: ['Wrestling teacher', 'अखाड़े के गुरु'], gardener: ['Gardener', 'माली'], courtier: ['Courtier', 'दरबारी'], granary: ['Granary man', 'कोठारी'], porter: ['Porter', 'कुली'], priest: ['Priest', 'पुजारी'], driver: ['Cart driver', 'गाड़ीवान'], child: ['Child', 'बच्चा'], old: ['Old man', 'बुज़ुर्ग'], woman: ['Woman', 'स्त्री'], man: ['Townsman', 'नगरवासी'] };
const ASH = [0.12, 0.085, 0.05], IRON = [0.2, 0.2, 0.21], HOLDS = { guard: { pole: ASH, tip: IRON }, smith: { hammer: ASH }, hoe: { hoe: ASH }, pot: { pot: [0.3, 0.1, 0.045] } }, STICK = { pole: ASH };
const chooseDo = (kind, not) => { const L = DAY[kind]; let s = 0; for (const x of L) if (x[0] !== not) s += x[1]; let r = Math.random() * s; for (const x of L) { if (x[0] === not) continue; r -= x[1]; if (r <= 0) return x[0]; } return L[0][0]; };

// the colours of wares and cloths (linear rgb)
const CLAY = [0.3, 0.1, 0.045], CANE = [0.33, 0.21, 0.08], COPPER = [0.42, 0.16, 0.06], WOOD = [0.12, 0.07, 0.035], JUTE = [0.3, 0.22, 0.12];
const VEG = [[0.1, 0.13, 0.05], [0.31, 0.15, 0.05], [0.22, 0.07, 0.045], [0.31, 0.24, 0.115], [0.09, 0.042, 0.07], [0.33, 0.28, 0.19], [0.155, 0.17, 0.07]];
const DYED = Object.values(R.DYES), COVERS = [[0.2, 0.14, 0.075], [0.24, 0.19, 0.12], [0.13, 0.085, 0.05], [0.09, 0.12, 0.17], [0.2, 0.065, 0.035]], STRIPES = [[0.25, 0.05, 0.03], [0.05, 0.07, 0.16], [0.3, 0.17, 0.03], [0.1, 0.06, 0.035]];

// ---------------------------------------------------------------- the things: made of a few simple shapes, in the stall's own frame (x along it, z to the buyers)
const at = (g, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => { g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(sx, sy, sz))); return g; };
const basket = (x, y, z, r, cane, fill, far) => [[at(new THREE.CylinderGeometry(r, r * 0.72, r * 0.6, 8, 1, true), x, y + r * 0.3, z), cane, far], [at(new THREE.SphereGeometry(r * 0.92, 8, 3, 0, TAU, 0, Math.PI / 2), x, y + r * 0.5, z, 0, 1, 0.55, 1), fill, far]];
const pot = (x, y, z, h, part, far) => [at(new THREE.LatheGeometry([[0.02, 0], [0.34, 0.1], [0.46, 0.42], [0.34, 0.72], [0.2, 0.84], [0.28, 1]].map(([a, b]) => new THREE.Vector2(a, b)), 7), x, y, z, x * 7, h, h, h), part, far];
const box = (w, h, d, x, y, z, part, far, ry = 0) => [at(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, ry), part, far];
// the cloth over a closed stall: over the goods on the platform, down the front over those on the ground; stripe: its woven bands
function coverGeo(stripe) {
  const P = [[-0.88, 0.06], [-0.8, 0.7], [-0.35, 0.86], [0.12, 0.82], [0.52, 0.72], [0.72, 0.47], [1.26, 0.38], [1.48, 0.03]], U = [-1.72, -1.6, -1.3, -1.12, -0.6, 0, 0.6, 1.12, 1.3, 1.6, 1.72], X = [], I = [];
  for (let i = 0; i + 1 < U.length; i++) { if ((i === 2 || i === 7) !== stripe) continue; const n = X.length / 3;
    P.forEach(([z, y], j) => { for (const k of [i, i + 1]) { const edge = k === 0 || k === U.length - 1, lump = 0.045 * Math.sin(k * 2.3 + j) + 0.03 * Math.sin(k * 1.1 - j * 1.7); X.push(U[k] + 0.02 * Math.sin(j * 3 + k), Math.max(0.03, edge ? 0.1 + 0.05 * Math.sin(j * 2.1) : y + (j && j < P.length - 1 ? lump : 0)), z + 0.03 * Math.sin(k * 1.9)); } });
    for (let j = 0; j + 1 < P.length; j++) { const a = n + j * 2, b = a + 1, c = a + 2, d = a + 3; I.push(a, c, b, b, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(X, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export const THINGS = {
  cover: () => [[coverGeo(false), 0, true], [coverGeo(true), 2, true], ...[-1.3, -0.4, 0.5, 1.35].map((x, i) => [at(new THREE.OctahedronGeometry(0.1, 0), x, 0.06, 1.5 + 0.04 * (i % 2), i), 1, false])],
  mat: () => [[at(new THREE.PlaneGeometry(1.5, 0.95).rotateX(-Math.PI / 2), 0, 0.025, 0.85), 0, true], ...basket(-0.42, 0.03, 0.82, 0.25, 1, 2, true), ...basket(0.12, 0.03, 0.95, 0.22, 1, 3, true), [at(new THREE.SphereGeometry(0.2, 7, 3, 0, TAU, 0, Math.PI / 2), 0.52, 0.03, 0.72, 0, 1, 0.6, 1), 4, true], [at(new THREE.SphereGeometry(0.14, 7, 3, 0, TAU, 0, Math.PI / 2), 0.5, 0.03, 1.12, 0, 1.2, 0.6, 1), 3, false]],
  matpots: () => [[at(new THREE.PlaneGeometry(1.5, 0.95).rotateX(-Math.PI / 2), 0, 0.025, 0.85), 0, true], pot(-0.5, 0.03, 0.8, 0.34, 1, true), pot(-0.12, 0.03, 0.98, 0.28, 2, true), pot(0.22, 0.03, 0.74, 0.36, 1, true), pot(0.55, 0.03, 1.02, 0.24, 2, false), pot(0.56, 0.03, 0.66, 0.26, 2, false)],
  // on the counter of a stall of the land (towns.js): y from the counter's top
  veg: () => [...basket(-1.35, 0, 0.1, 0.27, 0, 1, true), ...basket(-0.7, 0, 0.25, 0.25, 0, 2, true), ...basket(-0.05, 0, 0.08, 0.28, 0, 3, true), ...basket(0.62, 0, 0.24, 0.25, 0, 4, true), ...basket(1.3, 0, 0.1, 0.27, 0, 1, true)],
  pots: () => [[-1.4, 0.4], [-0.95, 0.3], [-0.5, 0.42], [-0.02, 0.3], [0.45, 0.38], [0.92, 0.28], [1.38, 0.4]].map(([x, h], i) => pot(x, 0, 0.12 + 0.16 * (i % 2), h, i % 3 ? 0 : 1, i % 2 === 0)),
  rolls: () => [-1.35, -0.8, -0.25, 0.3, 0.85, 1.38].flatMap((x, i) => [box(0.46, 0.1, 0.34, x, 0, 0.15, i % 5, true, 0.05 * (i % 3)), box(0.45, 0.1, 0.33, x + 0.01, 0.1, 0.15, (i + 2) % 5, true, -0.04 * (i % 2)), box(0.44, 0.09, 0.32, x, 0.2, 0.15, (i + 3) % 5, false, 0.03)]),
  lamp: () => [[at(new THREE.SphereGeometry(0.07, 8, 3, 0, TAU, Math.PI / 2, Math.PI / 2), 0, 0.06, 0), 0, true], [at(new THREE.ConeGeometry(0.022, 0.1, 5), 0, 0.12, 0), 1, true]],
};

// ----------------------------------------------------------------
export class Market {
  constructor(C) {
    this.C = C; this.S = null; this.kits = new Map(); this.things = {}; this.pool = []; this.sites = new Map(); this.people = []; this.goods = []; this.making = null; this.busyKit = null; this.loading = null; this.bad = new Set();
    this.t = 0; this.siteT = 0; this.near = 1; this.bx = 0; this.by = 0; this.based = false; this.close = []; this.out = []; this.stat = { ms: 0, avg: 0, tris: 0, swaps: 0, back: 0, fled: 0, ducked: 0, strolls: 0 }; this.trace = []; this.frameN = 0; this.on = true;
  }
  get step() { const L = this.C.o.looks || {}; return L.T && L.T.phone ? L.phoneStep || 0 : 0; }
  get phone() { const T = (this.C.o.looks || {}).T || {}; return !!T.phone; }
  // still people at most (the slow steps of the phone tier: fewer), full ones in their place, triangles
  most() { return this.phone ? [110, 96, 48][this.step] ?? 96 : 110; }
  fulls() { return this.phone ? [3, 2, 1][this.step] ?? 2 : 4; }
  budget() { return this.phone ? [10800, 10800, 8000][this.step] ?? 10800 : 60000; }
  // is there a market round him that these people serve?
  live() { return this.on && this.S && this.S.mesh && this.kits.size > 0 && this.sites.size > 0; }
  open() { const S = this.C.g && this.C.g.sys; return !(S && S.kampilya && S.kampilya.empty) && !R.isNight(this.C.hour()) && !/night/i.test(this.C.c.timeName ? this.C.c.timeName() || '' : ''); }

  // ---------------------------------------------------------------- the bodies: the ones the street already has
  wanted() {
    const C = this.C, out = []; for (let i = 0; i < 14 && out.length < (this.phone ? 4 : 6); i++) { const b = C.bodyOf(i); if (b && b.cls !== 'child' && b.cls !== 'guard' && !this.bad.has(b.body) && !out.some((x) => x.body === b.body)) out.push(b); } return out;
  }
  // one more copy of a body, for one who comes near (the first of each also gives the poses)
  async bring(b) {
    const C = this.C, c = C.o.manifest.characters.find((x) => x.id === b.body); const rig = await C.o.loadCharacter(C.o.base + c.glb, c.colours); if (!rig || !rig.anim) throw new Error('no body');
    if (!rig.far && C.o.farBody) rig.far = await C.o.farBody(rig.root); await clothesReady(rig); const n = C.person(100 + this.pool.length, b, rig); n.folk = true; if (!rig.far || !n.ward.farGeo) throw new Error('no far body'); if (C.o.warm) await C.o.warm(n.obj); this.pool.push(n); return n;
  }
  make() {
    const C = this.C; if (this.loading) return;
    if (this.making) { const t0 = performance.now(), slice = C.t < C.fillUntil || (C.o.playing && !C.o.playing()) ? 9 : 1.6; do { const r = this.making.next(); if (r.done) { this.making = null; if (r.value) { r.value.cls = this.busyKit.cls; this.kits.set(r.value.id, r.value); if (this.kits.size === 1) this.siteT = 0; } else this.bad.add(this.busyKit.body); break; } } while (performance.now() - t0 < slice); return; }
    const next = this.wanted().find((b) => !this.kits.has(b.body)); if (!next) return;
    if (C.loading || (C.slots.length < Math.min(4, C.needed()))) return;
    if (!this.S) {
      for (const k in THINGS) this.things[k] = thingKit(k, THINGS[k]()); this.S = {};
    }
    this.busyKit = next; this.loading = this.bring(next).then((n) => { if (!this.S) { this.pool = this.pool.filter((x) => x !== n); C.scrap(n); return; } if (!this.S.mesh) this.mesh(n.rig.far.mesh.material); this.making = makeKit(n); }).catch((e) => { this.bad.add(next.body); C.log.push(`market ${next.body}: ${e && e.message}`); }).finally(() => { this.loading = null; });
  }

  // the one mesh, in the far bodies' material (no shader of its own)
  mesh(material) { this.S = new Stills({ people: 110, things: 80, tris: this.phone ? 34000 : 80000, shadows: !crowd.on, material }); let top = this.C.world.root; while (top.parent) top = top.parent; top.add(this.S.mesh); this.S.mesh.visible = false; }

  // ---------------------------------------------------------------- the stalls round him
  wide(site, a, z) { const c = Math.cos(site.yaw), s = Math.sin(site.yaw); return [site.x + a * c + z * s, site.y + a * s - z * c]; }     // (his own frame -> world metres: x east, y north)
  room(t, x, y, ex, ey) { return t.S.room(x, y, ex, ey); }
  findSites() {
    const C = this.C, hx = C.wx(C.state.pos), hy = C.wy(C.state.pos); if (!this.based || Math.hypot(hx - this.bx, hy - this.by) > 1500) this.rebase(hx, hy);
    const list = []; for (const [k, t] of C.tiles) if (t.stalls && t.done) for (const s of t.stalls) { const d = R.hyp(s.x - hx, s.y - hy); if (d < REACH) { s.d = d; s.t = t; s.tk = k; list.push(s); } }
    // (the town made again, a scene's things were put into it: a stall that is still there keeps its people; they all went and others came, before his eyes.  But not one who would stand in a thing that came: his stall is laid out anew)
    for (const [k, s] of this.sites) { const T = C.tiles.get(s.tk); if (T && T !== s.t && T.done && T.stalls && T.stalls.some((q) => keyOf(q) === k) && (s.cast || !s.people.some((p) => !p.n && p.mode === 'post' && this.room(T, p.x, p.y, s.x, s.y) < 0))) { s.t = T; for (const p of s.people) this.claim(p); }
      const d = R.hyp(s.x - hx, s.y - hy), gone = !T || (T !== s.t && T.done); if (d > REACH + 14 || gone) { this.drop(s); this.sites.delete(k); } }
    list.sort((a, b) => a.d - b.d); let made = 0; const fresh = this.fresh(); const yaw = C.state.yaw, fx = Math.sin(yaw), fy = -Math.cos(yaw), ahead = (s) => (s.x - hx) * fx + (s.y - hy) * fy > -4, keeps = (s) => (s.cast ? this.due(s).length * (ahead(s) ? 1 : 0.35) : ahead(s) ? 3 : 1);
    this.toCome = list.reduce((n, s) => n + (this.sites.has(keyOf(s)) ? 0 : keeps(s)), 0);
    for (const s of list) { const k = keyOf(s); if (this.sites.has(k)) continue; this.toCome -= keeps(s); if (made >= (fresh ? 99 : 3)) break; if (!fresh || s.cast) for (let i = 0, k = s.cast ? this.due(s).length : 3; i < k && this.people.length + k + 1 > this.most() && this.spare(hx, hy);) i++; if (this.people.length >= this.most() && !this.spare(hx, hy)) break; const site = this.site(s); this.sites.set(k, site); made++; }
    this.more = made >= 3 && !fresh;
    // open or closed: changed where nobody looks, or when the picture is new
    // (as with new ones: each keeps places for those still to change.  In the morning the first dozen took all the places, and the stalls from 75 m on stood open with goods and nobody for the whole day)
    const open = this.open(), turn = []; for (const s of this.sites.values()) if (s.open !== open && (s.open === null || fresh || !this.sees(s.x, s.y, 3) || R.hyp(s.x - hx, s.y - hy) > 75)) { s.d = R.hyp(s.x - hx, s.y - hy); turn.push(s); this.toCome += keeps(s); }
    for (const s of turn.sort((a, b) => a.d - b.d)) { this.toCome -= keeps(s); for (let i = 0, k = s.cast ? this.due(s, open).length : 3; i < k && this.people.length + k + 1 > this.most() && this.spare(hx, hy);) i++; this.set(s, open); }
    // (the trade system's own stalls came in after ours)
    const E = this.C.g.economy; if (E && E.built && !this.eco) { this.eco = true; for (const [k, s] of this.sites) if (this.traders(s.x, s.y, 3.6)) { this.drop(s); this.sites.delete(k); } for (const p of [...this.people]) if (this.traders(p.x, p.y, 3)) this.gone(p); } if (E && !E.built) this.eco = false;
  }
  // a stall's seller goes before buyers: the farthest buyer nobody sees makes room for him.  And for its buyers: a stall gets its
  // people once, at the street's far end; all places were taken by the stalls round where he came, and he rode past sellers alone.
  // So every stall still to come keeps places (findSites: three where he looks, the seller's behind him), and one that comes in
  // later may take those of four behind him
  spare(hx, hy) { let far = null, fd = 0; for (const p of this.people) { if (p.role !== 'buyer' || p.n || (!this.fresh() && this.sees(p.x, p.y))) continue; const d = R.hyp(p.x - hx, p.y - hy); if (d > fd) { fd = d; far = p; } } if (far) this.gone(far); return !!far; }
  fresh() { const C = this.C; return C.t < C.fillUntil || (C.o.playing && !C.o.playing()); }
  rebase(x, y) { this.force = true; this.bx = Math.round(x); this.by = Math.round(y); this.based = true; for (const g of this.goods) this.lay(g); }
  sees(x, y, r = 1.2) { const C = this.C; _s.center.set(x - C.ox, C.state.pos.y + 0.9, C.oy - y); _s.radius = r; return _f.intersectsSphere(_s); }
  traders(x, y, r) { const E = this.C.g.economy, g = this.C.g; if (!E || !E.built) return false; for (const st of E.stalls) if (st.pos) { const p = _q.copy(st.pos).add(g.root.position); if (R.hyp(this.C.wx(p) - x, this.C.wy(p) - y) < r) return true; if (st.keeperAt) { _q.copy(st.keeperAt).add(g.root.position); if (R.hyp(this.C.wx(_q) - x, this.C.wy(_q) - y) < r * 0.6) return true; } } return false; }
  site(s) {
    // (one seller for each stall, always the same: his number is made of its place)
    const h = (Math.round(s.x * 10) * 73856093) ^ (Math.round(s.y * 10) * 19349663), r = numbers(h);
    const site = { ...s, people: [], goods: [], open: null, seed: h }; const C = this.C, own = this.traders(s.x, s.y, 3.6);
    const g = C.world.heightAt(C.toScene(s.x, s.y, _p), false); site.g = s.base ?? g ?? C.state.pos.y; site.h = g; if (s.cast) { this.set(site, this.open()); return site; }
    if (own) { site.shut = true; site.open = this.open(); return site; }
    // the seller's place: on his cushion, or on his feet behind the goods
    const places = s.land ? [{ a: rndOf(r, -0.7, 0.7), z: -1.3, seat: 0 }, { a: -0.9, z: -1.25, seat: 0 }, { a: 0.9, z: -1.25, seat: 0 }] : r() < 0.62 ? [{ a: 1.1, z: -0.5, seat: 0.63 }, { a: -0.4, z: -1.0, seat: 0 }] : [{ a: -0.45, z: -1.0, seat: 0 }, { a: 0.3, z: -1.0, seat: 0 }, { a: 1.1, z: -0.5, seat: 0.63 }];
    for (const p of places) { const [x, y] = this.wide(site, p.a, p.z); if (this.room(s.t, x, y, s.x, s.y) < (p.seat ? 0.05 : 0.18)) continue; site.seller = { x, y, seat: p.seat }; break; }
    if (!site.seller) { const [x, y] = this.wide(site, 1.1, -0.5); if (!s.land) site.seller = { x, y, seat: 0.63 }; }
    site.sold = r(); site.lamp = r() < 0.16; site.looks = r();
    // one who sells from a mat on the ground beside it
    if (r() < (s.land ? 0.35 : 0.62)) for (const [a, z] of [[3.05, 0.35], [-3.05, 0.35], [3.3, 0.7], [-3.3, 0.7]]) { const [x, y] = this.wide(site, a, z), [gx, gy] = this.wide(site, a, z + 0.85); if (this.room(s.t, x, y) < 0.62 || this.room(s.t, gx, gy) < 0.72 || this.crowdedAt(x, y, 1.9) || this.traders(gx, gy, 3.4) || (s.land && !this.free(x, y))) continue; site.mat = { x, y }; break; }
    this.set(site, this.open()); return site;
  }
  // how the market's people round him look: whoever comes into the street is dressed unlike them
  looksNear() { const C = this.C, hx = C.wx(C.state.pos), hy = C.wy(C.state.pos), l = []; for (const p of this.people) if (Math.abs(p.x - hx) < 25 && Math.abs(p.y - hy) < 25) l.push(p.look); return l; }
  free(x, y) { const C = this.C, p = C.toScene(x, y, _p), g = C.world.heightAt(p, false); if (g === null || g < 0.3) return false; p.y = g; return !C.c.treeAt(p, 0.4); }
  crowdedAt(x, y, r) { const C = this.C; for (const n of C.live) if (!n.still && n.tl.mode === 'post' && R.hyp(C.wx(n.obj.position) - x, C.wy(n.obj.position) - y) < r) return true; for (const p of this.people) if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r && R.hyp(p.x - x, p.y - y) < r) return true; for (const g of this.goods) if (g.kit.id !== 'cover' && R.hyp(g.x - x, g.y - y) < r) return true; return false; }
  // a scene's people now (land/town_life.js who): by day all but those of the night, by night those who stay; fewer on the weak phones
  due(s, open = this.open()) { const k = this.step; return s.cast.filter((m, i) => (open ? m.n !== 2 : !!m.n) && !(m.x && (k === 2 || (k === 1 && (i + Math.round(s.x)) % 2)))); }
  stage(site, open) {
    for (const m of this.due(site, open)) {
      const way = m.way && m.way.map(([a, z]) => this.wide(site, a, z)), at0 = way ? (site.nth = (site.nth ?? Math.abs(Math.round(site.x * 7 + site.y * 3))) + 1) % way.length : 0, [x, y] = way ? way[at0] : this.wide(site, m.a, m.z);
      if (this.traders(x, y, 2.4)) continue; const p = this.person(site, 'folk', { x, y, yaw: site.yaw + m.face, seat: m.seat, up: m.up, kind: m.load ? 'loaded' : m.kind, cls: m.cls, exact: true, tools: { ...(HOLDS[m.kind] || {}), ...(m.tool === 'stick' ? STICK : {}), ...(m.load === 'pot' ? { pot: CLAY } : m.load === 'sack' ? { sack: JUTE } : {}) }, wear: m.look }, m.ware === 'matpots' ? 'stall_pottery' : m.ware ? 'stall_vegetables' : 'scene');
      if (!p) continue; p.job = JOBS[m.job] || JOBS[m.cls] || JOBS.man; p.extra = !!m.x; if (!open) p.night = true;
      if (way) { p.way = way; p.wi = at0; p.quick = !!m.quick; p.rest = rnd(0, 3); }
      if (m.ware) this.thing(site, m.ware, x, y, p.g, p.yaw, m.ware === 'matpots' ? [pick(COVERS), CLAY, pick([COPPER, [0.17, 0.15, 0.13]])] : [pick(COVERS), CANE, pick(VEG), pick(VEG), pick(VEG)]);
      if (!open && m.kind !== 'guard') { const [lx, ly] = this.wide(site, m.a + Math.sin(m.face + 0.7) * 0.6, m.z + Math.cos(m.face + 0.7) * 0.6), g = this.C.world.heightAt(this.C.toScene(lx, ly, _p), false); if (g !== null && !site.goods.length) this.thing(site, 'lamp', lx, ly, g + 0.02, 0, [CLAY, [16, 7, 1.6]]); }
    }
  }
  // along his way and back, all day: a few steps' rest where it ends (there his load is no lighter); the children do not rest
  walkOn(p) { const n = p.way.length; p.wi = (p.wi + 1) % n; this.send(p, [[p.way[p.wi][0], p.way[p.wi][1]]], p.quick ? rnd(2.7, 3.3) : p.tools.pot || p.tools.sack ? rnd(0.95, 1.12) : rnd(1.05, 1.3), 'way'); }
  // are there men and women to choose from?  (the bodies come one after another: the first scenes were made of the first body alone, and the smith was a woman)
  bothSexes() { const l = [...this.kits.values()]; return (l.some((k) => k.woman) && l.some((k) => !k.woman)) || this.wanted().every((b) => this.kits.has(b.body)); }
  // the stall's day or its night
  set(site, open) {
    this.clear(site); site.open = open; if (site.shut) return; if (site.cast) { if (!this.bothSexes()) { site.open = null; return; } return this.stage(site, open); } const r = Math.random, id = site.id; const wares = site.land ? ['veg', 'pots', 'rolls'][Math.floor(site.sold * 3)] : null;
    const type = site.land ? { veg: 'stall_vegetables', pots: 'stall_pottery', rolls: 'stall_cloth' }[wares] : id;
    const lay = () => this.thing(site, wares, site.x, site.y, site.g + 0.78, site.yaw, wares === 'veg' ? [CANE, pick(VEG, r), pick(VEG, r), pick(VEG, r), pick(VEG, r)] : wares === 'pots' ? [CLAY, [0.16, 0.14, 0.12]] : [pick(DYED), pick(DYED), pick(DYED), R.DYES.cotton, pick(DYED)]);
    if (!open) {
      if (site.lamp && site.seller) { const p = this.person(site, 'seller', site.seller, type); if (p) { p.night = true; const [x, y] = site.seller.seat ? this.wide(site, 0.45, -0.1) : this.wide(site, 0.2, 0); this.thing(site, 'lamp', x, y, site.g + (site.land ? 0.8 : 0.45), site.yaw, [CLAY, [16, 7, 1.6]]); if (site.land) lay(); } }          // (he sat behind an empty board: whoever is there at night still sells)
      else if (!site.land) this.thing(site, 'cover', site.x, site.y, site.h ?? site.g, site.yaw, [COVERS[Math.floor(site.looks * COVERS.length)], [0.25, 0.22, 0.18], STRIPES[Math.floor(site.sold * STRIPES.length)]]);
      return;
    }
    if (site.land) lay();
    if (site.seller) this.person(site, 'seller', site.seller, type);
    if (site.mat) { const pots = r() < 0.35, m = this.person(site, 'mat', { ...site.mat, seat: 0.02 }, pots ? 'stall_pottery' : 'stall_vegetables'); if (m) this.thing(site, pots ? 'matpots' : 'mat', site.mat.x, site.mat.y, m.g, m.yaw, pots ? [pick(COVERS), CLAY, pick([COPPER, [0.17, 0.15, 0.13]])] : [pick(COVERS), CANE, pick(VEG), pick(VEG), pick(VEG)]); }
    // the buyers: none, one, or two or three together
    const busy = R.density(this.C.hour()), k = r() < 0.14 + 0.45 * (1 - busy) ? 0 : r() < 0.3 ? 1 : r() < 0.6 ? 2 : 3; const spots = this.spots(site); for (let i = 0; i < k && i < spots.length; i++) this.person(site, 'buyer', spots[i], type, i);
    // two or three who have met, further out: they talk (the middle of the street stays free, ten metres of it)
    if (r() < (site.land ? 0.25 : 0.6) * busy) { const a = rnd(-1.6, 1.6), z = rnd(3.7, 4.5), k3 = r() < 0.6 ? 2 : 3, t0 = rnd(0, TAU); for (let i = 0; i < k3; i++) { const t = t0 + (i * TAU) / k3, [x, y] = this.wide(site, a + Math.cos(t) * 0.52, z + Math.sin(t) * 0.52), [mx, my] = this.wide(site, a, z); if (this.room(site.t, x, y, site.x, site.y) < 0.35 || this.crowdedAt(x, y, 0.6) || this.traders(x, y, 3) || (site.land && !this.free(x, y))) continue; this.person(site, 'buyer', { x, y, yaw: Math.atan2(mx - x, y - my), kind: 'friend' }, type, i); } }
  }
  // the places before the goods
  spots(site) { const z = site.land ? 2.25 : 2.05, a0 = rnd(-1.0, 0.1), d = rnd(0.72, 0.9), L = [[a0, z], [a0 + d, z + rnd(0, 0.15)], [a0 + d * 0.45 + rnd(-0.2, 0.2), z + rnd(0.72, 0.9)], [a0 + d * 2, z + 0.1]], out = []; for (const [a, b] of L) { const [x, y] = this.wide(site, a, b); if (this.room(site.t, x, y, site.x, site.y) < 0.3 || this.crowdedAt(x, y, 0.62) || this.traders(x, y, 3)) continue; out.push({ x, y }); } return out; }
  clear(site) { for (const p of [...site.people]) this.gone(p, true); for (const g of site.goods) { this.S.remove(g.x_); if (g.fire) g.fire.removeFromParent(); const i = this.goods.indexOf(g); if (i >= 0) this.goods.splice(i, 1); } site.goods.length = 0; site.people.length = 0; }
  drop(site) { this.clear(site); const C = this.C, t = C.tiles.get(site.tk); if (t && t.posts) for (const p of t.posts) if (p.taken === this) p.taken = null; }
  thing(site, id, x, y, z, yaw, colours) { const kit = this.things[id]; if (!kit) return null; const x_ = this.S.add(kit, colours); if (!x_) return null; const g = { x, y, z, yaw, x_, kit, site, seen: false }; if (id === 'lamp') { g.fire = burns(new THREE.Object3D(), 'hand'); this.S.mesh.add(g.fire); } site.goods.push(g); this.goods.push(g); this.lay(g); return g; }        // (the lamp's light on the ground, the goods and the seller: render/lamps.js)
  lay(g) { this.S.put(g.x_, g.x - this.bx, g.z, this.by - g.y, g.yaw, 0, 0, 0, 0); if (g.fire) g.fire.position.set(g.x - this.bx, g.z + 0.2, this.by - g.y); }
  // one more: role seller, mat (he sells on the ground), buyer
  person(site, role, at, type, i = 0) {
    if (this.people.length + (role === 'seller' || role === 'folk' ? 0 : this.toCome || 0) >= this.most()) return null; const C = this.C, kits = [...this.kits.values()], r = role === 'seller' ? numbers(site.seed + 77) : Math.random;
    const cls = at.cls || (r() < 0.36 ? 'woman' : r() < 0.3 ? 'old' : 'man'), like = cls === 'guard' ? 'man' : cls === 'child' ? (r() < 0.4 ? 'woman' : 'man') : cls; let l = kits.filter((k) => k.cls === like); if (!l.length && at.cls) l = kits.filter((k) => k.woman === (like === 'woman')); const kit = l.length ? pick(l, r) : pick(kits, r); const near = this.lookN || (this.lookN = []);
    const g = C.world.heightAt(C.toScene(at.x, at.y, _p), false); if (g === null) return null;
    const look = R.lookFor(kit.id, at.cls || kit.cls, role === 'seller' ? near : near.concat(C.live.map((n) => n.look)), r, 7); if (at.wear) Object.assign(look, at.wear); near.push(look); if (near.length > 9) near.shift();
    const seat = at.seat || 0, up = at.up || 0, sit = seat > 0, stand = role === 'buyer' || role === 'folk' ? at.kind || 'buyer' : sit ? (r() < 0.45 ? 'fan' : 'seat') : 'stand';
    const tools = { ...at.tools }; if (role === 'folk' && !/^stall/.test(type)); else if (stand === 'fan') tools.fan = [0.36, 0.27, 0.11]; else if (role !== 'buyer') { if (/cloth/.test(type)) tools.cloth = pick(DYED, r); else tools.ware = /pottery/.test(type) ? CLAY : /metal/.test(type) ? COPPER : pick(VEG, r); }
    const x_ = this.S.add(kit, look, tools); if (!x_) return null; const yaw = at.yaw !== undefined ? at.yaw + (at.exact ? rnd(-0.05, 0.05) : rnd(-0.15, 0.15)) : role === 'buyer' ? site.yaw + Math.PI + rnd(-0.3, 0.3) + (i === 2 ? rnd(-0.5, 0.5) : 0) : site.yaw + (role === 'mat' ? rnd(-0.25, 0.25) : sit ? -0.12 : rnd(-0.15, 0.15));
    const p = { site, role, kind: stand, kit, look, tools, x_, x: at.x, y: at.y, g, z: g + seat + up, seat, up, yaw, homeX: at.x, homeY: at.y, homeYaw: yaw, head: 0, headTo: 0, headT: rnd(0, 3), ph: rnd(0, TAU), rate: rnd(0.85, 1.18), a: 0, b: 0, k: 0, does: null, next: null, from: 0, tr: 1, trT: 0.6, left: 0, mode: 'post', path: null, v: 0, n: null, hide: 0, seen: false, strollT: rnd(8, 45), id: ++ids, post: null };
    p.post = { kind: role === 'buyer' || role === 'folk' ? 'counter' : 'stall', x: p.x, y: p.y, yaw, seat: seat || undefined, ex: site.x, ey: site.y, id: site.id, still: p, fixed: true, taken: null }; this.start(p, sit ? 's' : 't'); if (Math.random() < 0.8) this.start(p, chooseDo(p.kind)); p.left = rnd(0.5, p.left);
    site.people.push(p); this.people.push(p); this.claim(p); return p;
  }
  // the street's own sellers and buyers keep off these places; one of them who is there already stays (ours waits)
  claim(p) { const t = p.site.t; if (!t.posts || p.role === 'folk') return; for (const q of t.posts) { if (q.ex !== p.site.x || q.ey !== p.site.y) continue; if (p.role === 'buyer' ? q.kind === 'counter' && R.hyp(q.x - p.x, q.y - p.y) < 0.8 : p.role === 'seller' && q.kind === 'stall') { if (q.taken && q.taken !== this) p.wait = q; else q.taken = this; } } }
  gone(p, quick) { if (p.n) { const n = p.n; p.n = null; n.still = null; if (this.C.live.includes(n) && (quick || n.tl.post === p.post)) { if (n.tl.post === p.post) { n.tl.fixed = false; n.tl.post = null; } if (this.C.unseen(n.obj.position)) this.C.dismiss(n, 'left'); else this.C.resume(n); } } this.S.remove(p.x_); for (const l of [this.people, p.site.people]) { const i = l.indexOf(p); if (i >= 0) l.splice(i, 1); } }

  // ---------------------------------------------------------------- what he does: between two poses, then over into the next
  start(p, what) { const d = DOES[what]; p.does = what; p.a = d.a; p.b = d.b; p.k = 0; p.tr = 1; p.left = rnd(...d.stay); p.ph = 0; }
  turnTo(p, what, T = rnd(0.45, 0.75)) { if (what === p.does && p.tr >= 1) return; p.from = p.mode === 'go' ? (p.k > 0.5 ? p.b : p.a) : p.k > 0.5 ? p.b : p.a; p.next = what; p.tr = 0; p.trT = T; }
  live1(p, dt) {
    if (p.mode === 'go') return this.go(p, dt);
    if (p.tr < 1) { p.tr += dt / p.trT; const d = DOES[p.next]; if (p.tr >= 1) { this.start(p, p.next); return; } p.a = p.from; p.b = d.a; const x = clamp(p.tr, 0, 1); p.k = x * x * (3 - 2 * x); return; }
    const d = DOES[p.does], was = p.ph; p.ph += (dt * TAU * p.rate) / d.T; p.k = 0.5 - 0.5 * Math.cos(p.ph); p.left -= dt;
    // (over into the next only when he is quite in one of the two)
    if (p.left <= 0 && Math.floor(was / Math.PI) !== Math.floor(p.ph / Math.PI)) { p.k = Math.floor(p.ph / Math.PI) % 2; p.from = p.k ? p.b : p.a; p.next = p.mode === 'duck' ? (p.seat ? 'sd' : 'td') : chooseDo(p.kind, p.does); p.tr = 0; p.trT = rnd(0.45, 0.8); }
    if (p.mode === 'duck' && this.C.t > p.calm) { p.mode = 'post'; this.turnTo(p, p.seat ? 's' : 't', 0.9); }
  }
  // the head: at one who talks, at the hero as he goes by, at the goods, about the street
  look(p, dt, hx, hy, dh) {
    p.headT -= dt; if (p.headT <= 0) { p.headT = rnd(1.4, 4.5); const w = Math.random(); p.eye = dh < 13 && w < 0.5 ? 1 : 0; const m = !p.eye && w < 0.8 ? pick(p.site.people) : null; p.headTo = m && m !== p ? wrap(Math.atan2(m.x - p.x, p.y - m.y) - p.yaw) : w < 0.9 ? rnd(-0.6, 0.6) : 0; }
    let to = p.eye ? wrap(Math.atan2(hx - p.x, p.y - hy) - p.yaw) : p.headTo; if (Math.abs(to) > 1.9) to = 0; if (p.mode !== 'post') to = 0; p.head += (clamp(to, -1.05, 1.05) - p.head) * Math.min(1, dt * 3);
  }

  // ---------------------------------------------------------------- on his feet: to the next stall, or away from a fight
  send(p, path, v, why) { p.mode = 'go'; p.path = path; p.v = 0; p.vTo = v; p.why = why; p.wayT = 0; p.start = p.k > 0.5 ? p.b : p.a; p.tr = 0; p.cyc = Math.random(); if (!p.kit.walkN) p.kit.walkN = true; }
  go(p, dt) {
    const run = p.vTo > 2.4, first = KEY[run ? 'r0' : p.tools.pot || p.tools.sack ? 'v0' : 'w0'], n = run ? RUNS : WALK, st = p.kit.stride[run ? 'run' : 'walk'] || { v: run ? 4.5 : 1.4, stride: run ? 2.6 : 1.3 }; let t = p.path[0], stop = false;
    if (t) {
      const dx = t[0] - p.x, dy = t[1] - p.y, d = R.hyp(dx, dy), want = Math.atan2(dx, -dy); if (d < (p.path.length > 1 ? 0.5 : 0.12)) { p.path.shift(); t = p.path[0]; }
      else if (p.why === 'way' && p.path.length === 1 && d < 1 && (p.quick || (p.wi && p.wi !== p.way.length >> 1))) { p.wi = (p.wi + 1) % p.way.length; p.path.push([p.way[p.wi][0], p.way[p.wi][1]]); }
      else { p.yaw += clamp(wrap(want - p.yaw), -(run ? 9 : 4) * dt, (run ? 9 : 4) * dt); stop = !run && this.blocked(p, dx / d, dy / d); const to = stop ? 0 : p.vTo * (Math.abs(wrap(want - p.yaw)) > 0.9 ? 0.3 : 1) * (p.path.length === 1 && d < 0.8 ? 0.35 + 0.8 * d : 1); p.v += clamp(to - p.v, -6 * dt, (run ? 9 : 3) * dt); const m = Math.min(p.v * dt, d); p.x += (dx / d) * m; p.y += (dy / d) * m; p.gT = (p.gT || 0) - dt; if (p.gT <= 0) { p.gT = 0.25; const g = this.C.world.heightAt(this.C.toScene(p.x, p.y, _p), false); if (g !== null) p.g = g; } p.z += (p.g - p.z) * Math.min(1, dt * 8); if (stop) { p.wayT += dt; if (p.wayT > 5) { if (p.why === 'back') p.trail = p.path.slice().reverse(); p.path.length = 0; } } }
    }
    if (p.tr < 1) { p.tr += dt / 0.28; p.a = p.start; p.b = first + Math.floor(p.cyc * n) % n; p.k = clamp(p.tr, 0, 1); if (p.tr >= 1) p.tr = 2; else return; }
    if (!p.path[0]) return this.arrive(p);
    // (somebody is in his way: he stops and stands, then goes on)
    if (stop && p.v < 0.3) { if (!p.stood) { p.stood = 0.001; p.start = p.k > 0.5 ? p.b : p.a; } p.stood = Math.min(1, p.stood + dt * 4); p.a = p.start; p.b = p.tools.pot || p.tools.sack ? KEY.tv0 : KEY.t0; p.k = p.stood; return; }
    if (p.stood) { p.stood = 0; p.start = p.k > 0.5 ? p.b : p.a; p.tr = 0; return; } p.cyc = (p.cyc + (dt * p.v) / (st.stride * p.look.tall)) % 1; const f = p.cyc * n, i = Math.floor(f); p.a = first + i % n; p.b = first + (i + 1) % n; p.k = f - i;
  }
  blocked(p, ux, uy) { const C = this.C; for (let i = 0; i < C.nThings; i++) { const o = C.things[i], dx = C.ox + o.x - p.x, dy = C.oy - o.z - p.y, f = dx * ux + dy * uy; if (o.of === p || f < 0.1 || f > 0.9 + o.r) continue; if (Math.abs(dx * uy - dy * ux) < 0.3 + o.r) return true; } return false; }
  arrive(p) {
    const why = p.why; p.path = null; p.a = p.k > 0.5 ? p.b : p.a; p.b = p.a; p.k = 0;
    if (why === 'way') { p.mode = 'post'; p.away = false; p.homeX = p.x; p.homeY = p.y; p.homeYaw = p.yaw; p.post.x = p.x; p.post.y = p.y; p.post.yaw = p.yaw; p.rest = p.quick ? 0.2 : rnd(4, 11); this.turnTo(p, chooseDo(p.kind), 0.5); return; }
    if (why === 'flee') { p.mode = 'duck'; p.calm = this.C.t + rnd(9, 16); p.away = true; this.turnTo(p, Math.random() < 0.6 ? 'td' : 't', 0.4); return; }
    // (held up on his way home: he goes on with the rest of it, he does not stay in the middle of the lane)
    const off = why === 'back' && R.hyp(p.x - p.homeX, p.y - p.homeY) > 0.8; p.again = off ? (p.again || 0) + 1 : 0; if (off && p.again > 8) p.astray = true;
    p.mode = 'post'; p.away = off && !p.astray; p.yawTo = p.homeYaw; if (!off && p.seat) p.z = p.g + p.seat; p.post.x = p.x; p.post.y = p.y; p.post.yaw = p.homeYaw; this.turnTo(p, chooseDo(p.kind), 0.5);
  }
  // the ways he may go: over the net of the street, clear of the stalls and of the others
  clearWay(p, ax, ay, bx, by, free) { const C = this.C, d = R.hyp(bx - ax, by - ay), n = Math.ceil(d / 0.5); for (let i = 1; i <= n; i++) { const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n; if (C.net.room(x, y, p.site.x, p.site.y) < 0.28) return false; if (free) for (const q of this.people) if (q !== p && !q.n && Math.abs(q.x - x) < 0.5 && Math.abs(q.y - y) < 0.5) return false; } return true; }
  stroll(p) {
    const C = this.C, l = []; for (const s of this.sites.values()) if (s.open && s !== p.site && !s.shut && R.hyp(s.x - p.x, s.y - p.y) < 15 && s.people.length < 5) l.push(s); if (!l.length) return; const s = pick(l), q = this.spots(s)[0]; if (!q) return;
    const lane = (site, x, y) => { const c = Math.cos(site.yaw), n = Math.sin(site.yaw); return [x + n * 1.35, y - c * 1.35]; }; const a = lane(p.site, p.x, p.y), b = lane(s, q.x, q.y); if (!this.clearWay(p, p.x, p.y, a[0], a[1], true) || !this.clearWay(p, a[0], a[1], b[0], b[1], true)) return;
    const i = p.site.people.indexOf(p); if (i >= 0) p.site.people.splice(i, 1); this.unclaim(p); p.site = s; s.people.push(p); p.homeX = q.x; p.homeY = q.y; p.homeYaw = s.yaw + Math.PI + rnd(-0.3, 0.3); p.post = { ...p.post, x: q.x, y: q.y, yaw: p.homeYaw, ex: s.x, ey: s.y, still: p, taken: null }; this.send(p, [a, b, [q.x, q.y]], rnd(1.05, 1.3), 'stroll'); this.claim(p); this.stat.strolls++;
  }
  unclaim(p) { const t = p.site.t; if (t.posts) for (const q of t.posts) if (q.taken === this && q.ex === p.site.x && q.ey === p.site.y && q.kind === 'counter' && R.hyp(q.x - p.homeX, q.y - p.homeY) < 0.8) q.taken = null; }

  // ---------------------------------------------------------------- a fight, a blade, a horse among them
  alarm(pos, radius) {
    if (!this.live()) return; const C = this.C, x = C.wx(pos), y = C.wy(pos);
    for (const p of this.people) {
      if (p.n) continue; const d = R.hyp(p.x - x, p.y - y); if (d > radius * 1.1) continue; p.calm = C.t + rnd(14, 26); if (p.kind === 'guard') { p.yawTo = Math.atan2(x - p.x, p.y - y); p.turned = p.calm; continue; }          // (a guard looks at it, his spear in his hand)
      if (p.way && p.mode === 'go' && p.why === 'way') { p.homeX = p.x; p.homeY = p.y; p.homeYaw = p.yaw; p.trail = null; }
      if ((p.role === 'buyer' || (p.role === 'folk' && p.kind !== 'guard' && !p.up && p.seat < 0.2)) && p.mode !== 'go' && !(p.mode === 'duck' && d > 9)) { if (this.runFrom(p, x, y)) { this.stat.fled++; continue; } }
      if (p.mode === 'go') { if (p.why === 'flee') continue; if (this.runFrom(p, x, y)) continue; }
      if (p.mode !== 'duck') { p.mode = 'duck'; this.stat.ducked++; this.turnTo(p, p.seat ? 'sd' : 'td', rnd(0.22, 0.4)); }
    }
  }
  runFrom(p, x, y) {
    const dx = p.x - x, dy = p.y - y, d = R.hyp(dx, dy) || 1, a0 = Math.atan2(dx / d, dy / d), out = [p.site.x + (p.x - p.site.x) * 1.7, p.site.y + (p.y - p.site.y) * 1.7];
    for (const far of [19, 13, 8]) for (const da of Math.random() < 0.5 ? AWAY : BACK) { const q0 = [p.x + Math.sin(a0 + da) * far, p.y + Math.cos(a0 + da) * far], q1 = [out[0] + Math.sin(a0 + da) * far, out[1] + Math.cos(a0 + da) * far]; for (const path of [[q0], [out, q1]]) { const q = path[path.length - 1]; let ax = p.x, ay = p.y, ok = true; for (const s of path) { if (!this.clearWay(p, ax, ay, s[0], s[1], false)) { ok = false; break; } ax = s[0]; ay = s[1]; } if (ok && !this.crowdedAt(q[0], q[1], 0.75) && !this.people.some((o) => o !== p && o.path && o.path.length && R.hyp(o.path[o.path.length - 1][0] - q[0], o.path[o.path.length - 1][1] - q[1]) < 0.75)) { if (!p.away && p.mode === 'post' || !p.trail) p.trail = []; p.trail.push([p.x, p.y]); for (const s of path.slice(0, -1)) p.trail.push(s); this.send(p, path.map((s) => [s[0], s[1]]), rnd(3.9, 4.8), 'flee'); return true; } } }
    return false;
  }

  // ---------------------------------------------------------------- the nearest become full people, and back
  swapIn(p) {
    const C = this.C, n = this.pool.find((x) => !x.inUse && x.body === p.kit.id); if (!n) { this.wantBody = p.kit; return false; }
    const at = C.toScene(p.x, p.y); at.y = p.g; p.post.x = p.x; p.post.y = p.y; p.post.yaw = p.yaw; p.post.taken = null; const fear = p.mode === 'duck';
    C.enter(n, p.role === 'buyer' ? 'buyer' : 'seller', at, { p: p.post, look: p.look }); n.still = p; n.wasStill = false; p.n = n; n.tl.timer = 1e9; n.obj.rotation.y = n.baseYaw = p.yaw; n.lift = p.seat + p.up; n.head = p.head; if (p.role === 'folk') { n.role = p.kind === 'guard' ? 'guard' : 'buyer'; n.job = p.job; if (p.kind === 'guard') n.tl.role = 'brave'; } else n.job = null; n.pitch = 0; n.actT = 0; n.glanceT = p.headT; n.glancing = false; n.lookAround = p.headTo || 0;
    // (the clip whole at once, not faded in from standing; drawn from this frame on, as the far body until the street's own rule says otherwise)
    const A = n.rig.anim, clip = clipOf(p.a); setClip(n.rig, clip === 'idle' || !A.by[clip] ? null : clip); for (const k in A.w) A.w[k] = k === clip ? 1 : 0; if (A.w[clip] === undefined && A.act.idle) A.w.idle = 1;
    const rig = n.rig; rig.lod = null; rig.root.visible = true; rig.root.matrixWorldAutoUpdate = true; if (rig.far && crowd.on) { rig.detailOn = false; n.whole = false; for (const o of rig.detail || []) o.visible = false; for (const o of rig.far.hide) o.visible = false; rig.far.mesh.visible = true; }
    if (rig.contact) rig.contact.visible = true;
    this.bare(n); n.toolM = []; for (const id of TOOLS) if (p.tools[id]) { const T = this.tools || (this.tools = {}), m = T[id + n.i] || (T[id + n.i] = new THREE.Mesh(toolGeo(id), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, metalness: 0, name: 'city_tool' }))); m.frustumCulled = false; m.name = 'city_tool'; m.matrixAutoUpdate = false; m.userData.tool = id; m.material.color.setRGB(...p.tools[id]); n.toolM.push(m); n.obj.add(m); }
    this.S.set(p.x_, -1); this.stat.swaps++; this.trace.push({ in: true, id: p.id, d: +R.hyp(p.x - C.wx(C.state.pos), p.y - C.wy(C.state.pos)).toFixed(1), t: +C.t.toFixed(2) }); if (this.trace.length > 40) this.trace.shift();
    if (fear) { n.tl.danger = C.state.pos.clone(); n.tl.calmAt = p.calm; C.cower(n); p.mode = 'post'; } return true;
  }
  bare(n) { if (n.toolM) for (const m of n.toolM) if (m.parent) m.parent.remove(m); }
  swapOut(p) {
    const C = this.C, n = p.n; p.n = null; n.still = null; p.head = n.head; p.yaw = n.obj.rotation.y; p.x = C.wx(n.obj.position); p.y = C.wy(n.obj.position); p.mode = 'post'; p.yawTo = p.homeYaw; n.tl.fixed = false; n.tl.post = null; n.job = null; this.bare(n);
    n.wasStill = true; C.dismiss(n, 'still'); this.stat.back++; this.trace.push({ in: false, id: p.id, d: +R.hyp(p.x - C.wx(C.state.pos), p.y - C.wy(C.state.pos)).toFixed(1), t: +C.t.toFixed(2) });
  }
  // the street took the full one away (he ran off and was left behind): his place is empty until nobody looks
  // (a new picture, the hero somewhere else at once: his place is filled again with it)
  lost(n, why) { const p = n.still; if (!p) return; n.still = null; p.n = null; n.job = null; this.bare(n); if (p.x_ && this.people.includes(p)) { p.empty = why === 'jump' || why === 'hours' ? 0 : this.C.t + 12; p.x = p.homeX; p.y = p.homeY; p.yaw = p.homeYaw; p.mode = 'post'; this.start(p, p.seat ? 's' : 't'); } }
  // his pose now, laid over the clip (city_life.js poseAll)
  pose(n) {
    const p = n.still, rig = n.rig; if (n.hail > 1.9 && !/c$/.test(p.does) && p.tr >= 1) p.left = 0;
    // (his clip keeps the still body's time: with a clock of its own a hand stood up to 20 cm elsewhere when they were exchanged)
    const A = rig.anim, clip = clipOf(p.a); if (A && A.act[clip] && A.by[clip] && clip === clipOf(p.b)) { const u = POSES[KEYS[p.a]].at, w = POSES[KEYS[p.b]].at; A.act[clip].time = (u + (w - u) * p.k) * A.by[clip].duration; }
    actPose(rig, n.obj, p.a, p.b, p.k); const d = dropOf(p.a, p.b, p.k); if (d) rig.root.position.y -= d * (rig.height / 1.75);
    if (n.toolM && n.toolM.length) { n.obj.updateWorldMatrix(true, true); for (const m of n.toolM) if (m.parent) { const id = m.userData.tool; toolAt(id, rig, n.obj, useOf(id, p.a, p.b, p.k), m.matrix); m.matrixWorldNeedsUpdate = true; } }
  }

  // ---------------------------------------------------------------- every frame (city_life.js frame, before the street's people act)
  frame(dt) {
    const t0 = performance.now(), C = this.C; this.t += dt; this.frameN++; const some = (C.market || C.staged) && this.on;
    if (!some && !this.sites.size) { if (this.S && this.S.mesh) this.S.mesh.visible = false; this.idle = (this.idle || 0) + dt; return; } this.idle = 0; this.make(); const S = this.S; if (!S || !S.mesh || !this.kits.size) return;
    // the picture of the last frame, a little wider
    const cam = C.camera; cam.updateMatrixWorld(); _f.setFromProjectionMatrix(_M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); cam.getWorldPosition(_w);
    if (this.t >= this.siteT || C.t < C.fillUntil) { this.siteT = this.t + (this.more ? 0.05 : 0.6); this.findSites(); this.guard(); }
    const hp = C.state.pos, hx = C.wx(hp), hy = C.wy(hp), v = C.speedNow(), cx = _w.x + C.ox, cy = C.oy - _w.z, talk = !!(C.g.cine), near = this.near; let sum = 0; this.close.length = 0; this.out.length = 0; if (this.off) { this.off = false; S.dirty = true; }
    S.mesh.position.set(this.bx - C.ox, 0, C.oy - this.by);
    for (const g of this.goods) { const d = R.hyp(g.x - cx, g.y - cy); this.lod(g, g.x_, g.x, g.y, d, g.kit.id === 'lamp' ? 0.6 : 2, near); if (g.x_.lod >= 0) sum += g.kit.tris[g.x_.lod]; }
    let out = 0; const rin = 6.6 + Math.min(4, v * 0.45), rout = rin + 2.8;
    for (const p of this.people) {
      if (p.n) out++; const dh = R.hyp(p.x - hx, p.y - hy);
      if (p.wait) { if (p.wait.taken && p.wait.taken !== this) { S.set(p.x_, -1); continue; } if (this.sees(p.x, p.y) && dh < 95 && !this.fresh()) { S.set(p.x_, -1); continue; } p.wait.taken = this; p.wait = null; }
      if (p.empty) { if (C.t < p.empty || (this.sees(p.x, p.y) && dh < 95 && !this.fresh())) { S.set(p.x_, -1); continue; } p.empty = 0; }
      const cd = R.hyp(p.x - cx, p.y - cy), seen = p.seen;
      if ((seen || p.n || p.mode !== 'post') && !this.paused) { this.live1(p, dt); this.look(p, dt, hx, hy, dh); if (p.yawTo !== undefined && p.mode === 'post' && !p.n) { const d = wrap(p.yawTo - p.yaw); p.yaw += clamp(d, -3 * dt, 3 * dt); if (Math.abs(d) < 0.01) p.yawTo = undefined; } }
      // a fight is over: he walks back to where he stood
      if (p.away && p.mode === 'post') { const free = !this.people.some((q) => q !== p && Math.abs(q.x - p.homeX) < 0.5 && Math.abs(q.y - p.homeY) < 0.5); p.away = false; const T = p.trail; if (free && this.clearWay(p, p.x, p.y, p.homeX, p.homeY, false)) this.send(p, [[p.homeX, p.homeY]], 1.2, 'back'); else if (free && T && T.length) this.send(p, [...T].reverse(), 1.2, 'back'); else p.astray = true; }
      // (no way back: he stands where he is until nobody looks, then he is at his place again)
      if (p.astray && p.mode === 'post' && !p.n && !seen && !this.sees(p.x, p.y) && !this.sees(p.homeX, p.homeY)) { p.astray = false; p.x = p.homeX; p.y = p.homeY; p.yaw = p.homeYaw; const g = C.world.heightAt(C.toScene(p.x, p.y, _p), false); if (g !== null) { p.g = g; p.z = g + p.seat + p.up; } }
      if (p.turned && C.t > p.turned) { p.turned = 0; p.yawTo = p.homeYaw; }
      if (p.way && p.mode === 'post' && !p.n && p.tr >= 1 && !p.away && !p.astray && (p.rest -= dt) < 0 && !(dh < 2.4 && !p.quick) && this.C.gathered) this.walkOn(p);
      if (p.role === 'buyer' && p.mode === 'post' && !p.n && dh > 9 && seen && (p.strollT -= dt) < 0) { p.strollT = rnd(14, 45); if (p.tr >= 1 && this.C.gathered) this.stroll(p); }
      if (p.n) { const n = p.n, s = n.tl; p.lod = -1; S.set(p.x_, -1); if (s.mode === 'post' && !n.busy && !C.talking(n) && dh > rout && (p.tr >= 1 || dh > rout + 4) && !s.walking && !(s.stumble > 0)) this.swapOut(p); else continue; }
      const hidden = p.hide || (talk && (p.role === 'buyer' || p.role === 'folk') && (dh < 4.5 || cd < 3.5)) || (p.night === undefined && !p.site.open); if (hidden) { S.set(p.x_, -1); p.seen = false; continue; }
      if (dh < rin && p.mode !== 'go' && p.tr >= 1) {      // (not while a hand swings from one thing to the next: there the two bodies are not quite alike)
        p.dh = dh; this.close.push(p); }
      this.lod(p, p.x_, p.x, p.y, cd, 1.1, near); if (p.x_.lod >= 0) { sum += p.kit.tris[p.x_.lod]; const w = seen ? (p.mode === 'go' ? p.x_.lod - 1 : p.x_.lod) : 0; if (w < 1 || this.force || (this.frameN + p.id) % (w + 1) === 0) S.put(p.x_, p.x - this.bx, p.z, this.by - p.y, p.yaw, p.a, p.b, p.k, p.head); }      // (near ones every frame, the others every second to fourth)
    }
    this.force = false;
    // too much for the machine: every step of detail a little nearer; room again: a little further
    const B = this.budget(); if (sum > B) this.near = Math.max(0.2, near * (sum > B * 1.15 ? 0.85 : 0.95)); else if (sum < B * 0.8 && near < 1.25) this.near = Math.min(1.25, near * 1.02);
    this.full(out); if (S.dirty) for (const o of this.out) { o.seen = false; S.set(o.x_, -1); } S.end(); this.stat.ms = performance.now() - t0; this.stat.avg = this.stat.avg * 0.97 + this.stat.ms * 0.03; this.stat.tris = S.tris;
  }
  lod(o, x_, x, y, d, r, k) {
    // (in the picture: a little before he is in it, and out of the list only when he is well out of it)
    // (below 0.5 the farthest buyers are left out, never a seller, and the steps come no nearer than 0.38: fewer of them, never torn clothes)
    const C = this.C, far = (o.role === 'buyer' || o.extra) && k < 0.5 ? 172 * k : 86; k = Math.max(0.38, k); if (this.phone && d > (x_.lod < 0 ? far : far + 4)) { o.seen = false; this.S.set(x_, -1); return; }      // (on a phone a person there is eight pixels high)
    _s.center.set(x - C.ox, C.state.pos.y + 0.8, C.oy - y); _s.radius = r + 0.9; if (!_f.intersectsSphere(_s)) { if (x_.lod < 0) { o.seen = false; return; } _s.radius = r + 4; if (!_f.intersectsSphere(_s)) { this.out.push(o); return; } }
    o.seen = true; let l = 0; for (let i = 0; i < 3; i++) if (d > LOD[i] * k * (x_.lod >= 0 && x_.lod <= i ? 1.07 : 0.95)) l = i + 1; if (this.step === 2 && l === 0) l = 1; this.S.set(x_, l);
  }
  full(out) {
    const C = this.C, L = this.close; if (this.held) { const k = L.findIndex((p) => p.id === this.held.only); if (k < 0) return; L.splice(0, L.length, L[k]); } if (!L.length || !C.was) return; L.sort(byNear); const most = this.fulls();
    for (let i = 0; i < L.length && i < most; i++) {
      const p = L[i]; if (out >= most) {      // the farthest of the full ones gives way to a nearer one
        let far = null, fd = p.dh + 1.6; for (const q of this.people) if (q.n && q.n.tl.mode === 'post' && !q.n.busy && !C.talking(q.n)) { const d = R.hyp(q.x - C.wx(C.state.pos), q.y - C.wy(C.state.pos)); if (d > fd) { fd = d; far = q; } } if (!far) break; this.swapOut(far); out--; }
      if (this.swapIn(p)) out++; break;                             // (one a frame: a dress costs a millisecond)
    }
    if (this.wantBody && !this.loading && !this.making && this.pool.length < this.kits.size + (this.phone ? 3 : 5)) { const k = this.wantBody; this.wantBody = null; this.loading = this.bring({ body: k.id, cls: k.cls }).catch(() => null).finally(() => { this.loading = null; }); }
  }
  // nobody stands on a mission's person, in a marker, in a talk's picture
  guard() {
    const C = this.C, g = C.g, L = this.ban || (this.ban = []); L.length = 0; for (const n of g.npcs.values()) if (!n.gone && n.obj) { _p.copy(n.pos).add(g.root.position); if (_p.distanceTo(C.state.pos) < 90) L.push(C.wx(_p), C.wy(_p), n.trader ? 1.6 : 1.1); }
    if (g.hud && g.hud.blips) for (const b of g.hud.blips.values()) if (b.pos && /^(objective|giver|side|event|npc)$/.test(b.kind)) L.push(b.pos.x * 1000, b.pos.y * 1000, 2.2);
    for (const p of this.people) { let h = 0; for (let i = 0; i < L.length; i += 3) if (Math.abs(L[i] - p.x) < L[i + 2] && Math.abs(L[i + 1] - p.y) < L[i + 2] && (p.role === 'buyer' || p.role === 'folk' || L[i + 2] < 1.7)) { h = 1; break; } if (h && p.n && !p.n.busy && !C.talking(p.n)) this.swapOut(p); p.hide = h; }
  }
  // for the others: who is in the way, who can be heard
  gather() { if (!this.live()) return; const C = this.C, hx = C.wx(C.state.pos), hy = C.wy(C.state.pos); this.C.gathered = true; for (const p of this.people) { if (p.n || p.hide || p.empty || p.wait || p.seat > 0.1 || p.up) continue; if (Math.abs(p.x - hx) > 32 || Math.abs(p.y - hy) > 32) continue; const w = p.mode === 'go' ? p.v : 0; C.thing(p.x - C.ox, C.oy - p.y, 0.3, Math.sin(p.yaw) * w, Math.cos(p.yaw) * w, null, p); } }
  bump(q) { if (!this.live()) return null; const C = this.C, x = C.wx(q), y = C.wy(q); for (const p of this.people) if (!p.n && !p.hide && !p.empty && !p.wait && Math.abs(p.x - x) < 0.5 && Math.abs(p.y - y) < 0.5 && R.hyp(p.x - x, p.y - y) < 0.5) return p.job ? p.job[C.lang() === 'hi' ? 1 : 0] : C.lang() === 'hi' ? (p.role === 'buyer' ? 'ग्राहक' : 'दुकानदार') : p.role === 'buyer' ? 'Buyer' : 'Stall keeper'; return null; }
  // for solid_bodies.js: each of the still ones near him as one who stands (or sits) there; who goes to the next stall gives way himself (go)
  bodies(range, out) {
    if (!this.live()) return; const C = this.C, hx = C.wx(C.state.pos), hy = C.wy(C.state.pos);
    for (const p of this.people) { if (p.n || p.hide || p.empty || p.wait || Math.abs(p.x - hx) > range || Math.abs(p.y - hy) > range) continue; const v = p.at3 || (p.at3 = V()); v.set(p.x - C.ox, p.z, C.oy - p.y); out.push({ id: 'market:' + p.id, kind: 'still', name: p.job ? p.job[0] : p.role === 'buyer' ? 'a buyer' : 'a seller', pos: v, yaw: p.yaw, h: 1.7 * (p.look.tall || 1), r: 0.24, state: p.seat > 0 || p.mode === 'duck' ? 'sit' : 'stand', obj: null, rig: null, ref: p, fixed: true, atStall: true }); }
  }
  ears(l) { if (!this.live()) return; const C = this.C, E = this.earList || (this.earList = Array.from({ length: 10 }, () => ({ obj: new THREE.Object3D() }))), hx = C.wx(C.state.pos), hy = C.wy(C.state.pos); let k = 0; for (const p of this.people) { if (p.n || p.hide || p.empty || k >= E.length || R.hyp(p.x - hx, p.y - hy) > 24) continue; const o = E[k++]; o.obj.position.set(p.x - C.ox, p.g, C.oy - p.y); l.push(o); } }
  // a soft patch under those who stand near (city_draw.js puts it into its own draw)
  feet(put) { if (!this.live()) return; for (const p of this.people) if (!p.n && p.x_.lod >= 0 && p.x_.lod < 2 && p.seat < 0.1 && !p.up) put(p); }
  hideAll() { if (this.S && this.S.mesh) this.S.mesh.visible = false; for (const p of this.people) if (p.n) this.swapOut(p); this.off = true; }
  // ---------------------------------------------------------------- for the automatic test (test_market.mjs)
  testApi() {
    const M = this, C = this.C, HANDS = /forearm|hand|thumb|palm|(^|-)f_|finger/i; const made = [];
    // the still one and the full one of one person in the same pose, d metres from the camera, with the eye of the phone, from the side where the
    // corner `at` is (compare()); and how many points of each picture are the person's, how many differ between the two
    const both = (p, at, d) => { const n = p.n, rig = n.rig, G = C.g.c.renderer, gl = G.getContext(), cam = C.camera.clone(), a = p.yaw + Math.atan2(at[2], at[1]), x = p.x - C.ox, z = C.oy - p.y, was = [n.obj.visible, rig.root.visible, rig.far.mesh.visible, ...rig.far.hide.map((o) => o.visible), ...(rig.detail || []).map((o) => o.visible)]; let top = C.world.root; while (top.parent) top = top.parent;
      // (all others are left out: nobody stands before them)
      const lods = M.people.map((q) => q.x_.lod), seen = C.live.map((m) => m.obj.visible); M.people.forEach((q) => M.S.set(q.x_, -1)); C.live.forEach((m) => { if (m !== n) m.obj.visible = false; });
      cam.clearViewOffset(); cam.near = d - 0.7; cam.position.set(x + Math.sin(a) * d, p.z + 1.7, z + Math.cos(a) * d); cam.lookAt(x, p.z + 0.95, z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      for (const o of [...rig.far.hide, ...(rig.detail || [])]) o.visible = false; rig.root.visible = true; rig.far.mesh.visible = true;
      const take = (full, still) => { n.obj.visible = full; M.S.set(p.x_, still ? 0 : -1); if (still) M.S.put(p.x_, p.x - M.bx, p.z, M.by - p.y, p.yaw, p.a, p.b, p.k, n.head); M.S.end(); G.render(top, cam); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return { px, pic: G.domElement.toDataURL('image/png') }; };
      const F = take(true, false), A = take(false, true), E = take(false, false), diff = (u, v) => { let q = 0; for (let i = 0; i < u.px.length; i += 4) if (Math.abs(u.px[i] - v.px[i]) + Math.abs(u.px[i + 1] - v.px[i + 1]) + Math.abs(u.px[i + 2] - v.px[i + 2]) > 36) q++; return q; };
      M.people.forEach((q, i) => M.S.set(q.x_, lods[i])); C.live.forEach((m, i) => { m.obj.visible = seen[i]; }); M.S.end();
      let k = 0; n.obj.visible = was[k++]; rig.root.visible = was[k++]; rig.far.mesh.visible = was[k++]; for (const o of [...rig.far.hide, ...(rig.detail || [])]) o.visible = was[k++];
      return { d, still: diff(A, E), full: diff(F, E), differ: diff(A, F), pics: [A.pic, F.pic] }; };
    return {
      state: () => ({ kits: [...M.kits.values()].map((k) => ({ id: k.id, cls: k.cls, corners: k.nv, bones: k.nb, tris: k.tris })), bad: [...M.bad], sites: M.sites.size, people: M.people.length, roles: M.people.reduce((o, p) => { o[p.role] = (o[p.role] || 0) + 1; return o; }, {}), full: M.people.filter((p) => p.n).length, pool: M.pool.length, open: M.open(), step: M.step,
        shown: (M.S && M.S.shown) || 0, tris: (M.S && M.S.tris) || 0, visible: !!(M.S && M.S.mesh && M.S.mesh.visible), near: +M.near.toFixed(2), ms: +M.stat.avg.toFixed(3), stat: { ...M.stat }, made: M.S && M.S.stat ? M.S.stat.made : 0 }),
      // each stall within r metres: is it in the picture, who sells there
      stalls: (r = 100) => { const out = [], hx = C.wx(C.state.pos), hy = C.wy(C.state.pos); for (const t of C.tiles.values()) for (const s of t.stalls || []) { const d = R.hyp(s.x - hx, s.y - hy); if (d > r) continue; const site = [...M.sites.values()].find((q) => q.x === s.x && q.y === s.y), p = site && site.people.find((q) => q.role === 'seller'); const real = C.live.find((n) => n.role === 'seller' && n.tl.post && Math.abs(n.tl.post.ex - s.x) < 0.1 && Math.abs(n.tl.post.ey - s.y) < 0.1);
        out.push({ x: +s.x.toFixed(1), y: +s.y.toFixed(1), d: +d.toFixed(1), seen: M.sees(s.x, s.y, 0.5), trade: !!(site && site.shut), open: site ? site.open : null, cover: !!(site && site.goods.some((g) => g.kit.id === 'cover')), lamp: !!(site && site.goods.some((g) => g.kit.id === 'lamp')), g: site ? [site.g, site.h, site.base] : null, goods: site ? site.goods.map((g) => [g.kit.id, +g.z.toFixed(2), g.x_.lod]) : [], seller: !!(real || (p && (p.n || p.x_.lod >= 0))), buyers: site ? site.people.filter((q) => q.role === 'buyer').length : 0 }); } return out; },
      people: () => M.people.map((p) => { const q = C.toScene(p.x, p.y), g = C.world.heightAt(q, false); q.y = g ?? 0; const top = C.world.heightAt(q, true), sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => C.c.wallAhead(q, V(a, 0, b), 0.12)).length, wall = sides > 1 || (top !== null && g !== null && top - g > 0.25 && top - g < 1.6) || !!C.c.treeAt(q, 0); return { id: p.id, role: p.role, kind: p.kind, body: p.kit.id, x: +p.x.toFixed(2), y: +p.y.toFixed(2), d: +R.hyp(p.x - C.wx(C.state.pos), p.y - C.wy(C.state.pos)).toFixed(1), seat: p.seat, z: +p.z.toFixed(2), ground: g, room: +C.net.room(p.x, p.y, p.site.x, p.site.y).toFixed(2), wall, mode: p.mode, does: p.does, shown: p.x_.lod, full: p.n ? p.n.c.id : null, hide: p.hide, empty: p.empty || 0, look: p.look, side: +((p.x - p.site.x) * Math.sin(p.site.yaw) - (p.y - p.site.y) * Math.cos(p.site.yaw)).toFixed(2) }; }),
      // the bodies as they are made: which cloth each corner belongs to, the lists of triangles from near to far (is every garment closed?)
      bodies: () => { const o = {}; for (const n of [...M.pool, ...C.live, ...made]) { const B = n.ward.folk; if (B && !o[n.body]) o[n.body] = { woman: B.woman, waist: B.waist, choli: B.choli, neck: B.neck, runs: B.runs.map((r) => r.mat), of: [...B.of], P: Array.from(B.attributes.position.array, (x) => +x.toFixed(4)), lists: B.lists.map((l) => [...l]) }; } return o; },
      // every woman the street and the market may bring at all; one of them made for the test alone, who stands nowhere (bodies and looks know her too); and all those let go
      has: (id) => C.o.manifest.characters.some((c) => c.id === id),
      // every woman of the lists, in this page's pack or not
      lent: () => [...new Set([...R.BODIES.woman, ...Object.values(R.BODIES).flat().filter((b) => R.sexOf(b) === 'female')])],
      // a woman made for the test, as she sits: in each list of the still body [triangles of feet and shins she stands with, how many of these a man 3.5 m before
      // her would see on her skirt if she kept them, how many are drawn when she sits, how many of those he sees]
      seated: (id) => { const n = made.find((x) => x.body === id), mk = makeKit(n); let r; do r = mk.next(); while (!r.done); const K = r.value, X = new Float32Array(K.nv * 3), at = KEY.s0 * K.nb * 12, mat = (v) => (K.parts[K.run[v]].r ? K.parts[K.run[v]].r.mat : '');
        for (let v = 0; v < K.nv; v++) for (let e = 0; e < 4; e++) { const w = K.SW[v * 4 + e] / 255, o = at + K.SI[v * 4 + e] * 12; if (w) for (let q = 0; q < 3; q++) X[v * 3 + q] += w * (K.M[o + q] * K.P[v * 3] + K.M[o + 3 + q] * K.P[v * 3 + 1] + K.M[o + 6 + q] * K.P[v * 3 + 2] + K.M[o + 9 + q]); }
        const P = (v) => V(X[v * 3], X[v * 3 + 1], X[v * 3 + 2]), seen = (l, legs) => { const cloth = []; for (let t = 0; t < l.length; t += 3) if (!/^(human|hair|eye|far_eyes)/i.test(mat(l[t])) && mat(l[t])) cloth.push([P(l[t]), P(l[t + 1]), P(l[t + 2])]); let k = 0; const ray = new THREE.Ray(), h = V(); for (const t of legs) { const c = P(l[t]).add(P(l[t + 1])).add(P(l[t + 2])).divideScalar(3); if ([-0.7, 0, 0.7].some((a) => { ray.origin.set(Math.sin(a) * 3.5, 1.5, Math.cos(a) * 3.5); ray.direction.copy(c).sub(ray.origin).normalize(); const d = ray.origin.distanceTo(c) - 0.004; return !cloth.some((q) => { const x = ray.intersectTriangle(q[0], q[1], q[2], false, h); return x && x.distanceTo(ray.origin) < d; }); })) k++; } return k; };
        const legsOf = (l) => { const o = []; for (let t = 0; t < l.length; t += 3) if (K.leg && (K.leg[l[t]] || K.leg[l[t + 1]] || K.leg[l[t + 2]])) o.push(t); return o; }, x = { kit: K, lists: K.lists, lod: -1 }; Stills.prototype.seat.call({}, x, true);
        return K.lists.map((l, i) => { const a = legsOf(l), s = x.sitting ? x.sitting[i] : l, b = legsOf(s); return [a.length, seen(l, a), b.length, seen(s, b)]; }); },
      women: () => [...new Set([...R.BODIES.woman, ...Object.values(R.BODIES).flat().filter((b) => R.sexOf(b) === 'female')])].filter((b) => C.o.manifest.characters.some((c) => c.id === b)),
      one: async (id) => { const c = C.o.manifest.characters.find((x) => x.id === id), rig = await C.o.loadCharacter(C.o.base + c.glb, c.colours); if (!rig.far) rig.far = await C.o.farBody(rig.root); await clothesReady(rig); const n = C.person(900 + made.length, { body: id, cls: R.realChild(id) ? 'child' : 'woman' }, rig); made.push(n); },
      // her simple body alone before a plain ground, list l of triangles, from a side: deg 0 her face, 180 her back (the picture as a data link)
      alone: ({ id, l, deg, d }) => { const n = made.find((x) => x.body === id), G = C.g.c.renderer, cam = C.camera.clone(), S = new THREE.Scene(), far = n.rig.far.mesh, a = (deg * Math.PI) / 180, h = n.rig.height || 1.6, sun = new THREE.DirectionalLight(0xffffff, 2.4), g = far.geometry, ix = g.index, dr = { ...g.drawRange };
        S.background = new THREE.Color(0.5, 0.55, 0.6); S.add(new THREE.HemisphereLight(0xffffff, 0x998877, 2), sun, n.obj); n.rig.root.visible = true; n.rig.root.traverse((o) => { if (o.isMesh) o.visible = o === far; }); for (let q = far.parent; q && q !== S; q = q.parent) q.visible = true;
        cam.clearViewOffset(); cam.fov = 26; cam.near = 0.1; cam.far = 50; cam.position.set(Math.sin(a) * 2.6, h * 0.8, Math.cos(a) * 2.6); cam.lookAt(0, h * 0.68, 0); if (d) { cam.fov = C.camera.fov; cam.position.set(Math.sin(a) * d, h + 0.8, Math.cos(a) * d); cam.lookAt(0, h * 0.6, 0); } cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); sun.position.copy(cam.position).add(new THREE.Vector3(Math.cos(a), 1.6, -Math.sin(a)));
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(n.ward.lists[l]), 1)); g.setDrawRange(0, n.ward.lists[l].length); G.render(S, cam); const u = G.domElement.toDataURL('image/jpeg', 0.92); g.setIndex(ix); g.setDrawRange(dr.start, dr.count); S.remove(n.obj); return u; },
      letGo: () => { for (const n of made.splice(0)) C.scrap(n); },
      // what a look puts on: each run's number for so many looks of a woman (0: put away)
      looks: (body, k = 200) => { const n = [...M.pool, ...C.live, ...made].find((x) => x.body === body), rgb = [0, 0, 0], out = {}; for (let i = 0; i < k; i++) { const l = R.randomLook(body, i % 9 ? 'woman' : 'old', Math.random), w = wornOf(l, true); n.ward.runs.forEach((r) => { if (runDress(r, l, w, rgb) === 0) out[r.mat] = (out[r.mat] || 0) + 1; }); } return out; },
      // how far (radians) each made cloth is turned from its body, measured in the rest pose of the bone it hangs on
      hung: () => { const o = []; for (const n of [...M.pool, ...C.live]) for (const id of ['veil', 'mantle']) { const W = n.ward, was = W.look, y = n.obj.rotation.y; n.obj.rotation.y = 1.3; n.obj.updateMatrixWorld(true); W.wear({ ...W.look, head: null }); if (W[id] && W[id].parent) W[id].parent.remove(W[id]); W.wear({ ...W.look, head: 'white' }); const m = W[id]; if (m && m.parent) { const b = m.parent; let sk = null; n.rig.root.traverse((x) => { if (!sk && x.isSkinnedMesh && x.skeleton.bones.includes(b)) sk = x; }); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(sk.skeleton.boneInverses[sk.skeleton.bones.indexOf(b)].clone().invert())).multiply(m.quaternion); o.push([n.body, id, +(2 * Math.acos(Math.min(1, Math.abs(q.w)))).toFixed(3)]); } W.wear(was); n.obj.rotation.y = y; } return o; },
      // one of them from close by, from a side of his: deg 0 his face, 180 his back (the picture as a data link)
      portrait: ({ id, deg }) => { const p = M.people.find((x) => x.id === id); if (!p) return null; const cam = C.camera.clone(), a = p.yaw + (deg * Math.PI) / 180, y = p.z + (p.seat > 0.1 || p.role === 'mat' ? 0.5 : 0.86), x = p.x - C.ox, z = C.oy - p.y, G = C.g.c.renderer, r = 2.9; let top = C.world.root; while (top.parent) top = top.parent; cam.fov = 40; cam.near = r - 1;      // (who stands between is cut away)
         cam.position.set(x + Math.sin(a) * r, y + 0.5, z + Math.cos(a) * r); cam.lookAt(x, y, z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); if (p.n) { p.n.rig.root.visible = true; } G.render(top, cam); return G.domElement.toDataURL('image/jpeg', 0.92); },
      hold: (v) => { M.held = v; if (v === true) for (const p of M.people) if (p.n) M.swapOut(p); }, pause: (v) => { M.paused = v; }, show: (v) => { if (M.S && M.S.mesh) M.S.mesh.layers.mask = v ? 1 : 0; },
      trace: () => M.trace.slice(), on: (v) => { M.on = v; if (!v) { M.hideAll(); for (const s of M.sites.values()) M.drop(s); M.sites.clear(); } }, alarm: (r = 25) => C.bus.emit('Commotion', { pos: C.state.pos.clone(), radius: r, kind: 'fight' }), calm: () => { for (const p of M.people) p.calm = 0; C.live.forEach((n) => { n.tl.calmAt = 0; }); },
      // (the check's own control: the full one in another colour, or turned; the comparison must say so)
      spoil: ([id, how]) => { const p = M.people.find((x) => x.id === id && x.n), c = p && p.n.rig.far.mesh.geometry.attributes.color; if (!p) return false; if (how === 'turn') p.n.obj.rotation.y += 0.35; else if (how === 'back') { p.n.obj.rotation.y = p.yaw; if (made.spoilt) c.array.set(made.spoilt); made.spoilt = null; } else { made.spoilt = c.array.slice(); for (let i = 0; i < c.count; i++) c.setX(i, c.getX(i) > 0.5 ? c.getX(i) - 0.3 : c.getX(i) + 0.3); } c.needsUpdate = true; return true; },
      // a full one beside the still one he took the place of: how far apart the same corners are now (m), the colours' difference (0..1)
      compare: () => M.people.filter((p) => p.n && p.n.tl.mode === 'post').map((p) => {
        const n = p.n, far = n.rig.far.mesh, K = p.kit, x_ = p.x_, S = M.S, D = S.sk.boneMatrices, col = far.geometry.attributes.color, v = V(); n.obj.updateWorldMatrix(true, true); far.skeleton.update(); S.put(x_, p.x - C.ox, p.z, C.oy - p.y, p.yaw, p.a, p.b, p.k, n.head); let most = 0, sum = 0, k = 0, dc = 0, worst = 0, at = [0, 0, 0]; const part = { hand: [0, 0, null], rest: [0, 0, null] }, fi = far.geometry.attributes.skinIndex, fw = far.geometry.attributes.skinWeight, hands = far.skeleton.bones.map((b) => HANDS.test(b.name));          // (at: the worst corner's height, how far before him, how far to his left)
        for (let i = 0; i < K.order.length; i += 7) { let X = 0, Y = 0, Z = 0; for (let e = 0; e < 4; e++) { const w = K.SW[i * 4 + e] / 255, o = (x_.b0 + K.SI[i * 4 + e]) * 16, a = K.P[i * 3], b = K.P[i * 3 + 1], c = K.P[i * 3 + 2]; X += w * (D[o] * a + D[o + 4] * b + D[o + 8] * c + D[o + 12]); Y += w * (D[o + 1] * a + D[o + 5] * b + D[o + 9] * c + D[o + 13]); Z += w * (D[o + 2] * a + D[o + 6] * b + D[o + 10] * c + D[o + 14]); }
          far.getVertexPosition(K.order[i], v); far.localToWorld(v); const d = Math.hypot(v.x - X, v.y - Y, v.z - Z); let h = 0; for (let e = 0; e < 4; e++) if (hands[fi.getComponent(K.order[i], e)]) h += fw.getComponent(K.order[i], e); const q = part[h > 0.5 ? 'hand' : 'rest'];
          if (d > q[0]) { const dx = v.x - p.x + C.ox, dz = v.z - C.oy + p.y, s = Math.sin(p.yaw), c = Math.cos(p.yaw); q[0] = d; q[1] = i; q[2] = [v.y - p.z, dx * s + dz * c, dx * c - dz * s]; if (d > most) { most = d; worst = i; at = q[2]; } } sum += d; k++; for (let e = 0; e < 3; e++) dc = Math.max(dc, Math.abs(x_.colours[K.run[i] * 3 + e] - col.getComponent(K.order[i], e))); }
        const r = { id: p.id, does: p.does, role: p.role, from: KEYS[p.a], to: KEYS[p.b], k: +p.k.toFixed(2), body: K.id, where: K.parts[K.run[worst]].r ? K.parts[K.run[worst]].r.mat : K.parts[K.run[worst]].kind, bone: far.skeleton.bones[fi.getX(K.order[worst])].name, hand: +part.hand[0].toFixed(3), rest: +part.rest[0].toFixed(3), mean: +(sum / k).toFixed(3), most: +most.toFixed(3), colour: +dc.toFixed(3), at: at.map((q) => +q.toFixed(2)), place: +Math.hypot(n.obj.position.x - (p.x - C.ox), n.obj.position.z - (C.oy - p.y)).toFixed(3), turn: +Math.abs(wrap(n.obj.rotation.y - p.yaw)).toFixed(3) };
        for (const w of ['hand', 'rest']) if (made.keep && part[w][2] && part[w][0] > (made.keep[w] ? made.keep[w].off : 0)) made.keep[w] = { off: part[w][0], what: { ...r, at: part[w][2].map((q) => +q.toFixed(2)), where: K.parts[K.run[part[w][1]]].r ? K.parts[K.run[part[w][1]]].r.mat : K.parts[K.run[part[w][1]]].kind, bone: far.skeleton.bones[fi.getX(K.order[part[w][1]])].name }, ...both(p, part[w][2], 3.5) };
        return r; }),
      // (with time paused: a full one in just this pose, his head turned by so much)
      strike: ([id, a, b, k, head = 0]) => { const p = M.people.find((x) => x.id === id && x.n); if (!p) return false; p.a = KEY[a]; p.b = KEY[b]; p.k = k; p.tr = 1; const n = p.n; n.head = n.lookAround = p.headTo = head; n.glancing = false; n.glanceT = p.headT = 1e6; return true; },
      // (the check's control: the forearms swing with the head, as they did before 26 December)
      beside: ([id, at]) => { const p = M.people.find((x) => x.id === id && x.n); return p ? both(p, at, 3.5) : null; },
      swing: (v) => { for (const k of M.kits.values()) for (const i of k.arms || []) k.turn[i] = v ? 1 : 0; },
      // from now on compare() keeps its worst pair, one of the hands and one of all the rest: both drawn at that moment
      keep: (on) => { if (on) { made.keep = {}; return null; } const k = made.keep; made.keep = null; return k; },
    };
  }
  // the street is put away: everything back
  release() { for (const s of this.sites.values()) this.drop(s); this.sites.clear(); this.people.length = 0; this.goods.length = 0; for (const n of this.pool) this.C.scrap(n); this.pool.length = 0; this.kits.clear(); this.things = {}; if (this.tools) for (const m of Object.values(this.tools)) m.material.dispose(); this.tools = null; if (this.S && this.S.mesh) this.S.dispose(); this.S = null; this.making = null; }
}
const numbers = (h) => () => { h = (h + 0x6d2b79f5) | 0; let x = Math.imul(h ^ (h >>> 15), 1 | h); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const keyOf = (s) => Math.round(s.x * 10) + ':' + Math.round(s.y * 10);
let ids = 0; const byNear = (a, b) => a.dh - b.dh; const rndOf = (r, a, b) => a + r() * (b - a);
