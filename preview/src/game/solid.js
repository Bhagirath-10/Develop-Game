// Solid bodies: nobody stands, walks, fights, falls or is put inside another body, a wall, a tree or a prop.
// One place for all of it (a player's picture showed the hero standing in a groom, a knocked-down man lying through
// his legs and against a wall: every mission and every system placed and moved its people by its own rules).
//   step(dt)     last each frame, for everyone within 42 m of the hero (hero, the mission's people, walkers, foes,
//                escorts, mounts, animals; solid_bodies.js): bodies that overlap are eased apart (never through a wall,
//                a trunk or a prop), a man who fights the hero keeps a blow's distance from him and from the next
//                fighter, a body pressed into a wall is eased out of it, a body that was put somewhere (a spawn, a
//                teleport, the end of a cutscene, a get-off, a knock-back) is checked and moved to a free spot when
//                the place is taken, and a body that falls is laid down clear of walls and people, on the ground.
//   clearAt(p)   is the spot free for a body?  walls at three heights, trunks and props, people
//   safeSpot(p)  the nearest free spot: the one placement rule (main.js freeSpot and game.free ask clearAt, so the
//                spawns, teleports, travel, get-off and followers of every system use it)
// Deliberate contact stays: solid_bodies.js EXEMPT (riding, passengers, a takedown's hold, the swing into the saddle).
// Cheap: a few dozen distance tests a frame and a few short rays (only for a body that is moved, one that was put
// somewhere, the hero, and two others in turn).
import * as THREE from 'three';
import { listBodies, capsule, segDist, exemptPair, R_PERSON, footprint, boxDepth } from './solid_bodies.js';
import { isLow, limbs, limbOver, lowOver, room } from './solid_limbs.js';
import { groundFires } from '../render/burning.js';
import { collidersNear } from './near_walls.js';
import { solidsRound } from './player/mountcollide.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RANGE = 42;                 // metres round the hero (as far as bodies are told apart in the picture)
const GAP = 0.06;                 // room kept between two bodies (m)
const FIGHT_GAP = 1.05;           // a man fighting the hero stands at least this far from him (his blow reaches 1.9 m)
const FIGHTERS_GAP = 0.85;        // two men fighting the hero, from each other
const SIGHT_GAP = 0.6;            // a companion keeps this far from the line between the camera and the hero (m)
const EASE = 2.4;                 // how fast an overlap is eased apart (m/s); a deep one faster
const WALL_H = [0.75, 1.15, 1.55];          // the heights a body is tested against walls (above what he steps onto)
const WALL_R = R_PERSON + 0.04;
const LAND = { land: true };
const DIR8 = Array.from({ length: 8 }, (_, i) => V(Math.sin(i * Math.PI / 4), 0, Math.cos(i * Math.PI / 4)));
const DIR8B = Array.from({ length: 8 }, (_, i) => V(Math.sin((i + 0.5) * Math.PI / 4), 0, Math.cos((i + 0.5) * Math.PI / 4)));     // the ways between: a post 20 cm wide slips between eight rays
const DIR16 = DIR8.concat(DIR8B);
const WAYS_OUT = [0.31, 2.47, 4.51].map((a) => V(Math.sin(a), 0, Math.cos(a)));          // (none along a wall of the town)
const LIMB_R = 1.3;               // so near (middle to middle, m) two people's limbs are looked at
const LIMB_EASE = 0.7;            // how fast they are parted for a hand or a hem (m/s): a small step
const FIRE_GAP = 0.22;            // from what burns on the ground to the middle of one who stands by it: his feet (m)
const JUMP = 1.2;                 // moved further than this in one step: put there, not walked (m)
const _a = V(), _b = V(), _c = V(), _d = V(), _n = V(), _o = V(), _p = V(), _q = V();
const _q2 = V(), _q3 = V(), _r = V(), _rd = V();
const BOTH = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const person = (b) => b.state !== 'mount';
const meets = (b) => b.kind === 'hero' ? !!b.acts : b.kind === 'mission' && !!(b.ref.act && b.ref.act.pf && b.ref.act.pf.target);          // (he hands something over, blesses, lifts: his hands are to reach the other)

const WAY = new THREE.Vector3(), _p2 = new THREE.Vector3();
export class Solid {
  // c: { state, hero, world, game(), ctl(), npcs(), floorAt(p, y) }
  constructor(c) {
    this.c = c; this.on = true; this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this.bodies = []; this.caps = []; this.cap1 = {}; this.twins = new WeakMap(); this.last = new WeakMap(); this.turn = 0; this.wasCine = false; this.ms = 0; this.steps = 0;
    this.counts = { eased: 0, placed: 0, laid: 0, wall: 0 };
  }

  // ---------------------------------------------------------------- walls, trunks, props
  // (off the built tiles: the walls and houses of the wide land's places, src/land/towns.js, asked through LAND)
  // the tiles' walls that come within 4 m, the next tile's too (near_walls.js); null: none
  collider(p) { const w = this.c.world; const near = collidersNear(w, p, 4); if (near.length) return near; const km = w.toWorldKm(p); return w.tileAt(km.x, km.y) ? null : w.land && w.land.towns && w.land.towns.rayDist ? LAND : null; }
  // the same walls with both faces to ask (made anew when a tile's houses are taken away: the old ones stood on in here, and who
  // walked over the open ground was set back out of a house that was gone: the lost child at the arena gate)
  bothFaces(col) { return col.map((c) => { let m = this.twins.get(c); if (!m || m.geometry !== c.geometry) { m = new THREE.Mesh(c.geometry, BOTH); m.matrixAutoUpdate = false; this.twins.set(c, m); } m.matrixWorld = c.matrixWorld; return m; }); }
  // a wall within `far` of the point o (at its own height) along d: the distance, or -1
  wallT(col, o, d, far) { if (col === LAND) { const t = this.c.world.land.towns.rayDist(o, d, far); return t <= far ? t : -1; } this.ray.set(o, d); this.ray.far = far; const h = this.ray.intersectObjects(col, false)[0]; return h ? h.distance : -1; }
  // may a body at p (feet) move `len` along d (level, unit)?  rays at three heights, as far as the step and his radius
  wayClear(p, d, len, r = WALL_R) {
    const col = this.collider(p);
    if (col) for (const h of WALL_H) { _o.set(p.x, p.y + h, p.z); if (this.wallT(col, _o, d, len + r) >= 0) return false; }
    _q2.set(p.x + d.x * len, p.y, p.z + d.z * len);          // (into a wall's body he cannot step: the rays above met its face)
    return !this.trunkAt(_q2, 0) || !!this.trunkAt(p, 0);          // (one who stands in a prop's circle may walk out of it)
  }
  // a tree trunk or a dressed place's solid at p (their radius already holds a person's); the big props too
  // (a prop by its footprint: the box of its model between knee and head; out: the level way out, in the tile's frame)
  trunkAt(p, pad, out) {
    const c = solidsRound(this.c.world, p); if (!c) return null;
    for (const s of c.list) {
      const dx = c.lx - s.x, dy = c.ly - s.y;
      if (s.kind !== 'prop') { const r = s.r + pad - 0.05; if (r > 0 && dx * dx + dy * dy < r * r) { if (out) { const d = Math.hypot(dx, dy) || 1; out.x = dx / d * (r - d + GAP); out.y = dy / d * (r - d + GAP); } return s.kind; } continue; }
      // (a yard's hearth: small, but nobody stands in it)
      if (s.id === 'hearth') { const r = 0.27 + FIRE_GAP + pad, d = Math.hypot(dx, dy); if (d < r) { if (out) { out.x = (d ? dx / d : 1) * (r - d + 0.01); out.y = (d ? dy / d : 0) * (r - d + 0.01); } return 'hearth'; } continue; }
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4 || /^(stool|tether_post|pot_stack|basket_stack)/.test(s.id)) continue;          // (small things are stepped over)
      const f = footprint(this.c.world, s.id);
      if (!f) { const r = s.r - 0.6 + pad; if (r > 0 && dx * dx + dy * dy < r * r) { if (out) { const d = Math.hypot(dx, dy) || 1; out.x = dx / d * (r - d + GAP); out.y = dy / d * (r - d + GAP); } return 'prop'; } continue; }
      if (boxDepth(f, dx, dy, s.rot, R_PERSON + pad, out) > 0.02) return 'prop';
    }
    return null;
  }
  // Inside a solid (the body of a wall, a house that is one block): back faces nearly all round him at chest height, seen
  // with both faces of the collider (the game's own rays see front faces only: from inside they see nothing).
  // A room or a hall with a roof is not that: people stand there.
  inSolid(p) {
    const col = this.collider(p); if (!col || col === LAND) return false;
    const m = this.bothFaces(col);
    let backs = 0, fronts = 0;
    for (const d of DIR8) {
      _o.set(p.x, p.y + 1.15, p.z); this.ray.set(_o, d); this.ray.far = 3; const h = this.ray.intersectObjects(m, false)[0]; if (!h) continue;
      _q.copy(h.face.normal).transformDirection(h.object.matrixWorld); if (_q.dot(d) <= 0) fronts++; else backs++;
    }
    if (backs >= 3 && backs > 2 * fronts) return true;
    // Two houses built into each other, or a deep one whose far walls are out of reach: some back faces and some front ones, or a few back ones only.  There
    // the walls on the way out are counted, all of them: he who leaves more bodies than he enters stood in one (a man pressed into such a corner stayed in it)
    return backs > 0 && this.within(m, p);
  }
  within(m, p) {
    let n = 0; _o.set(p.x, p.y + 1.15, p.z); this.ray.firstHitOnly = false; this.ray.far = 40;
    for (const d of WAYS_OUT) { this.ray.set(_o, d); let k = 0; for (const h of this.ray.intersectObjects(m, false)) { _q.copy(h.face.normal).transformDirection(h.object.matrixWorld); k += _q.dot(d) > 0 ? 1 : -1; } if (k > 0) n++; }
    this.ray.firstHitOnly = true; return n >= 2;
  }
  // the floor under a body whose feet are at about y: a plinth, a veranda or a raised court he stands on (people
  // stand on floors up to 1.8 m over the bare ground, game.js ground), else the ground
  floor(p, y) { const f = this.c.floorAt ? this.c.floorAt(p, y) : null; return f ?? this.c.world.heightAt(p, false); }
  // how far a body at p is pressed into the walls round it, as the way out: out (level vector), its length returned
  wallPress(p, out, heights = WALL_H, r = WALL_R, dirs = DIR8) {
    out.set(0, 0, 0); const col = this.collider(p); if (!col) return 0;
    let deep = 0;                          // the deepest one; a corner comes right over a few frames
    for (const h of heights) for (const d of dirs) {
      _o.set(p.x, p.y + h, p.z); const t = this.wallT(col, _o, d, r); if (t < 0) continue;
      if (r - t > deep) { deep = r - t; out.set(-d.x * deep, 0, -d.z * deep); }
    }
    return deep;
  }

  // ---------------------------------------------------------------- is a spot free?  the nearest free spot
  // what burns on the ground near him (render/burning.js): a camp fire, a hearth a cook or a priest has before him.  Looked up a few times a second
  fires() {
    if (this.firesAt !== undefined && this.steps - this.firesAt < 20 && this.steps >= this.firesAt) return this.fireList; this.firesAt = this.steps; const L = this.fireList || (this.fireList = []), h = this.c.state.pos; L.length = 0;
    for (const f of groundFires(this.c.hero && this.c.hero.obj, this.fireAll || (this.fireAll = []))) { const e = f.o.matrixWorld.elements; f.o.getWorldPosition(_p); if (e && Math.abs(_p.x - h.x) < RANGE && Math.abs(_p.z - h.z) < RANGE) L.push({ o: f.o, x: _p.x, y: _p.y, z: _p.z, r: f.r + FIRE_GAP }); } return L;
  }
  // the fire whose round p is in (feet): what he goes off by is written to out; null: none.  (On an altar, a hearth's block, a pole it burns over the ground: no foot is in it)
  inFire(p, self, out) {
    for (const f of this.fires()) { const dx = p.x - f.x, dz = p.z - f.z; if (Math.abs(dx) > f.r || Math.abs(dz) > f.r || f.y - p.y > 0.8 || p.y - f.y > 0.5) continue; const d = Math.hypot(dx, dz); if (d >= f.r) continue;
      if (out) { const l = f.r - d; if (d > 0.02) out.set(dx / d * l, 0, dz / d * l); else out.set(l, 0, 0); } return f; }
    return null;
  }
  // nobody stands in a fire: he is eased out of its round.  Not one in the air (he jumps over it), at a work by it, sitting there; one of the story who is on his way
  // to that very point (a place of the mission with a fire laid on it) is let through after a second and a half, else he never arrived
  offFires(list, caps, dt, g) {
    if (!this.fires().length) return;
    for (let i = 0; i < list.length; i++) {
      const B = list[i]; if (B.state !== 'stand' || B.air || B.acts) continue; const f = this.inFire(B.pos, B.ref, _c); if (!f || !this.weight(B, g)) continue;
      const w = B.kind === 'hero' ? null : (this.firePast || (this.firePast = new WeakMap())), t = w && w.get(B.ref); if (w) { const T = t && t.o === f.o ? t : { o: f.o, s: 0 }; if (T.s > 1.5) continue; T.s += dt; w.set(B.ref, T); }
      const l = _c.length(), k = Math.min(l, B.kind === 'hero' ? Math.max(l - 0.06, EASE * dt) : EASE * dt) / l; if (this.ease(B, _c.x * k, _c.z * k)) { caps[i] = capsule(B, caps[i]); this.counts.fire = (this.counts.fire || 0) + 1; }
    }
  }
  // p: scene point (feet).  opts: { r (room to walls), self (a body's ref: not counted), people (default true) }
  clearAt(p, opts = {}) {
    const r = Math.max(WALL_R, opts.r || 0); const w = this.c.world;
    if (w.heightAt(p, false) === null) return this.peopleClear(p, opts);            // off the built tiles: the story's flat stand-in ground
    if (this.inSolid(p) || (opts.props !== false && this.trunkAt(p, 0)) || this.inFire(p, opts.self)) return false;
    const col = this.collider(p);
    if (col) for (const h of WALL_H) for (const d of DIR8) { _o.set(p.x, p.y + h, p.z); if (this.wallT(col, _o, d, r) >= 0) return false; }
    return this.peopleClear(p, opts);
  }
  peopleClear(p, opts = {}) {
    if (opts.people === false) return true;
    const list = this.fresh(); _a.set(p.x, p.y + R_PERSON, p.z); _b.set(p.x, p.y + 1.5, p.z);
    for (let i = 0; i < list.length; i++) {
      const B = list[i]; if ((opts.things && !B.fixed) || B.ref === opts.self || (opts.self && B.ref && B.ref.rideOn === opts.self) || B.hiddenBody || B.fly || (B.kind === 'hero' && B.seated)) continue;
      if (Math.abs(B.pos.x - p.x) > 5 || Math.abs(B.pos.z - p.z) > 5) continue;
      const cb = capsule(B, this.cap1);
      if (segDist(_a, _b, cb.a, cb.b, _c, _d) < R_PERSON + cb.r + GAP) return false;
    }
    return true;
  }
  // the bodies now (listed once a frame by step; anew when asked between frames: a spawn, a teleport)
  // (a list of its own: step() walks this.bodies while it asks)
  fresh() { if (this.stamp !== this.c.frame() || !this.all) { this.stamp = this.c.frame(); listBodies(this.c, RANGE + 20, this.all || (this.all = [])); } return this.all; }
  stale() { this.stamp = -1; }
  safeSpot(p, opts = {}) {
    const w = this.c.world; const q = p.clone(); const maxR = opts.maxR ?? 6;
    for (let r = 0; r <= maxR; r += 0.35) for (let a = 0; a < Math.PI * 2; a += r ? 0.7 / r : 7) {
      q.set(p.x + Math.cos(a + r) * r, p.y, p.z + Math.sin(a + r) * r);
      const g = w.heightAt(q, false); if (g !== null && Math.abs(g - p.y) < 1.2) q.y = g; else if (g !== null && r > 0) continue;
      if (opts.way && r > 0 && !this.wayClear(p, WAY.set(q.x - p.x, 0, q.z - p.z).normalize(), r)) continue;          // (way: not on the far side of a wall)
      if (this.clearAt(q, opts)) return q;
    }
    return p.clone();
  }

  // the map's centre moves: the places kept in scene numbers come along (the fallen were thrown a kilometre: doc 21 I4)
  shift(d) {
    const g = this.c.game(), all = [this.c.state, ...(g ? g.npcs.values() : []), ...this.c.npcs(), ...(g && g.city ? g.city.live : [])];
    for (const n of all) for (const o of [n._lie, this.last.get(n)]) if (o) { o.x += d.x; o.z += d.z; }
    this.stale(); this.firesAt = undefined;
  }
  // ---------------------------------------------------------------- moving a body
  put(B, x, z) {
    const g = this.c.game(), w = this.c.world;
    if (B.kind === 'hero') {
      // (and his body, which was set down where he stood at the start of this picture (main.js updateHero): else each picture showed him as deep in the other as he had walked since the last one, 5 cm at a walk and 15 at a run)
      const s = this.c.state, o = this.c.hero.obj, y = s.pos.y, dx = x - s.pos.x, dz = z - s.pos.z; s.pos.x = x; s.pos.z = z; const f = this.c.floorAt(s.pos, s.pos.y); if (f !== null && !B.air) s.pos.y = f; B.pos.copy(s.pos);
      if (B.state !== 'mount' && Math.abs(o.position.x + dx - x) < 1 && Math.abs(o.position.z + dz - z) < 1) { o.position.x += dx; o.position.z += dz; o.position.y += s.pos.y - y; } return;
    }
    if (B.kind === 'mission') {
      const n = B.ref; n.pos.x = x - g.root.position.x; n.pos.z = z - g.root.position.z;
      if (B.state !== 'down') g.onGround(n.pos); else if (n._lie) { n._lie.x = x; n._lie.z = z; }
      n.obj.position.copy(n.pos); B.pos.copy(n.pos).add(g.root.position); return;
    }
    if (B.kind === 'walker') {
      const o = B.ref.obj; _p.set(x, B.pos.y, z); const gy = w.heightAt(_p, false); if (gy !== null && B.state !== 'down') _p.y = gy; B.pos.copy(_p);
      if (o.parent) o.parent.worldToLocal(_p); o.position.copy(_p); if (B.ref.tl && B.ref.tl.gy !== undefined && gy !== null) B.ref.tl.gy = gy;
    }
  }
  // ease B by (dx, dz): the whole way, else along the wall, else not at all.  true when he moved
  // how deep one who stands at p is in a pillar or another solid of a dressed place (m; under 0: so far off it).  (A trunk's circle in the list is wide
  // enough for his whole body already, a solid's is its own)
  roundDepth(x, y, z) {
    _rd.set(x, y, z); const c = solidsRound(this.c.world, _rd); let most = -9; if (c) for (const s of c.list) if (s.kind === 'solid') { const dx = c.lx - s.x, dy = c.ly - s.y; most = Math.max(most, Math.min(s.r, 0.6) * 0.8 + 0.22 - Math.sqrt(dx * dx + dy * dy)); } return most;
  }
  // One of the story who walks past a pillar or a post of a dressed place, or stands at it: his shoulder goes round it (trunkAt() asks for his middle alone:
  // Daruka and Satyaki went 21 cm deep through the posts at the west gate).  Who walks is moved to the side only, never back, and between two posts
  // never nearer to the other one: a gap he fits through does not hold him
  offPosts(B, dt) {
    const c = solidsRound(this.c.world, B.pos); if (!c) return false; const p = B.pos, deep = this.roundDepth(p.x, p.y, p.z); if (deep < 0.015) return false;
    let q = null, m = 9; for (const s of c.list) if (s.kind === 'solid') { const d = Math.hypot(c.lx - s.x, c.ly - s.y) - Math.min(s.r, 0.6) * 0.8; if (d < m) { m = d; q = s; } } if (!q) return false;
    let x = c.lx - q.x, z = -(c.ly - q.y), l = Math.hypot(x, z); if (l < 0.02) { x = Math.cos(B.yaw); z = -Math.sin(B.yaw); l = 1; } x /= l; z /= l;
    if (B.moving) { const rx = Math.cos(B.yaw), rz = -Math.sin(B.yaw), s = x * rx + z * rz >= 0 ? 1 : -1; x = rx * s; z = rz * s; }
    const k = Math.min(deep + 0.01, Math.max(EASE * dt, deep - 0.1)); if (this.roundDepth(p.x + x * k, p.y, p.z + z * k) >= deep || !this.wayClear(p, _n.set(x, 0, z), k)) return false;
    this.put(B, p.x + x * k, p.z + z * k); this.counts.posts = (this.counts.posts || 0) + 1; return true;
  }
  ease(B, dx, dz) {
    const len = Math.hypot(dx, dz); if (len < 1e-4) return false;
    _n.set(dx / len, 0, dz / len);
    // (nobody is pushed deeper into a pillar: wayClear() asks for his middle alone, and Vidura stood 17 cm in one, pushed there by the hero's elbow)
    const at = Math.max(0, this.roundDepth(B.pos.x, B.pos.y, B.pos.z)) + 1e-4, free = (d) => this.wayClear(B.pos, d, len) && this.roundDepth(B.pos.x + d.x * len, B.pos.y, B.pos.z + d.z * len) <= at;
    if (free(_n)) { this.put(B, B.pos.x + dx, B.pos.z + dz); return true; }
    // along the wall: the two level directions square to the push, the one that leads away
    for (const s of [1, -1]) { _d.set(-_n.z * s, 0, _n.x * s); if (free(_d)) { this.put(B, B.pos.x + _d.x * len, B.pos.z + _d.z * len); return true; } }
    return false;
  }
  // the nearest free ground beside a horse, a car, a cart: his own side first, level with where he is, then further along, then the other side
  beside(B, cm, body) {
    const ax = cm.b.x - cm.a.x, az = cm.b.z - cm.a.z, al = Math.hypot(ax, az) || 1, fx = ax / al, fz = az / al, x = B.pos.x - cm.a.x, z = B.pos.z - cm.a.z, u = x * fx + z * fz, v = x * fz - z * fx, own = v >= 0 ? 1 : -1;
    let best = null, m = 9;
    for (const sd of [own, -own]) for (const du of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) for (const more of [0.02, 0.4]) {
      const k = sd * (body + more), qx = cm.a.x + fx * (u + du) + fz * k, qz = cm.a.z + fz * (u + du) - fx * k, dx = qx - B.pos.x, dz = qz - B.pos.z, l = Math.hypot(dx, dz) + (sd === own ? 0 : 1); if (l >= m) continue;
      _n.set(dx, 0, dz); const len = _n.length(); if (len > 1e-4) _n.divideScalar(len); _r.set(qx, B.pos.y, qz);
      if ((len > 1e-4 && !this.wayClear(B.pos, _n, len)) || this.trunkAt(_r, 0) || !this.clearAt(_r, { self: B.ref })) continue; m = l; best = [qx, qz];
    }
    if (!best) return false; this.put(B, best[0], best[1]); return true;
  }
  // a townsman's last step to where he is going
  lastStep(B) { const t = B.kind === 'walker' && B.state === 'stand' && !B.fixed && B.ref.tl, q = t && t.walking && t.path && t.path[0], o = B.ref.obj && B.ref.obj.position; return !!(q && o && Math.abs(q.x - o.x) < 0.7 && Math.abs(q.z - o.z) < 0.7); }
  // how freely a body gives way: 0 = stays where he is
  weight(B, g) {
    if (!person(B) || B.fixed || B.hiddenBody || B.seated || B.fly) return 0;
    if (B.state === 'down') return 0;                  // (a man who cannot get round him has him laid anew: step 2)
    if (B.kind === 'hero') return g && g.cine ? 0 : B.held || B.air ? 0 : 0.35;
    if (B.heldDown || B.state === 'sit') return 0;
    if (B.kind === 'walker') {
      if (B.city && B.ref.tl && B.ref.tl.mode === 'street' && !(B.ref.tl.post && B.ref.tl.path.length < 2)) return 1;          // (he steers by himself, two points ahead: a push does not lose him his way)
      // the last step to where he is going is his (townlife.js arrives within 0.2 m: eased off it he never arrived,
      // and stood for ever "stepping aside" or "fleeing"); the others give way
      const t = B.ref.tl, q = t && t.walking && t.path && t.path[0], o = B.ref.obj && B.ref.obj.position;
      if (q && o && Math.abs(q.x - o.x) < 0.7 && Math.abs(q.z - o.z) < 0.7) return 0;
      return B.ref.busy || B.atStall ? 0.3 : 1;
    }
    return 1;
  }

  // ---------------------------------------------------------------- what is drawn: limbs in limbs (solid_limbs.js)
  // how deep the drawn A is in the drawn B.  Not between two who fight each other (blows and shoves touch; one who only stands or
  // prays there is no part of it: three bandits fought the hero through a praying priest), not among the actors of a scene
  // (acting.js keeps their distances and lets hands meet)
  // (a man struck down who rises again, or whose next man comes in his place, lies there and is still a fighter: nobody stands on him)
  drawnOver(A, B, i, j, cine) {
    this.lowIs = 0; const fight = (A.kind === 'hero' || A.fighting || A.foe || A.companion) && (B.kind === 'hero' || B.fighting || B.foe || B.companion) && (A.foe || B.foe); if ((A.state === 'mount' && (!A.skin || B.state === 'mount')) || (B.state === 'mount' && !B.skin) || (A.state === 'down' && B.state === 'down') || A.air || B.air || (cine && A.kind !== 'walker' && B.kind !== 'walker') || meets(A) || meets(B) || (fight && isLow(A) === isLow(B))) return 0;
    const L = this.limbs || (this.limbs = []), at = (X, k) => { const l = L[k] || (L[k] = {}); if (l.step !== this.steps || l.ref !== X.ref) { limbs(X, l, this.pic, this.steps); l.step = this.steps; l.ref = X.ref; } return l; };
    const la = at(A, i), lb = at(B, j); if (fight && !la.low === !lb.low) return 0; let o = limbOver(la, lb);
    // (one of them kneels, sits or lies: the ground he takes, against the other's feet; an outline is measured once a frame at the most)
    if (!la.low !== !lb.low) { this.lowIs = la.low ? 1 : 2; const X = la.low ? A : B, l = la.low ? la : lb, O = room(X, l, this.now || 0, () => this.roomAt !== this.steps && ((this.roomAt = this.steps), true)); if (O) o = Math.max(o, lowOver(l, O, X.yaw, la.low ? lb : la)); }
    return o > 0.02 ? o - 0.01 : 0;
  }
  // (from, to: the points of the two middle lines that are nearest to each other: off one who lies he goes square to him, not away from his feet)
  // (least: a man who falls comes down on the place of one who stands: Karna stood in him to the middle, and was eased out at a stroll, 38 cm for 0.2 s)
  partDrawn(A, B, wa, wb, over, dt, from, to, least = 0) {
    // (but one at his work stays at it, and the hero steps back from his hammer)
    // (and while he presses on into one who can not give way so fast, he is stopped by what the other has not done: his hand was 8 cm in him for a second)
    const hero = A.kind === 'hero' ? A : B.kind === 'hero' ? B : null, he = hero && (hero === A ? wa : wb), presses = !!(he && hero.moving && (hero === A ? wb : wa) && over > 0.015);
    if (A.kind === 'hero' && wb) { if (wa && B.tool && !B.moving) wb = 0; else wa = 0; } else if (B.kind === 'hero' && wa) { if (wb && A.tool && !A.moving) wa = 0; else wb = 0; }
    const lies = !!from; let nx = lies ? to.x - from.x : B.pos.x - A.pos.x, nz = lies ? to.z - from.z : B.pos.z - A.pos.z, nl = Math.hypot(nx, nz); if (nl < 0.02) { const y = lies && A.state === 'down' ? A.yaw + Math.PI / 2 : lies ? B.yaw + Math.PI / 2 : B.yaw; nx = Math.cos(y); nz = -Math.sin(y); nl = 1; } nx /= nl; nz /= nl;
    const k = Math.min(over, (wa && A.kind === 'hero') || (wb && B.kind === 'hero') ? Math.max(EASE * dt, over - ((A.kind === 'hero' ? A : B).moving ? 0.02 : 0.06)) : Math.max((A.moving || B.moving || over > 0.12 ? EASE : LIMB_EASE) * dt, least)), sum = wa + wb, ka = (k * wa) / sum, kb = (k * wb) / sum;
    let mb = kb > 0 && this.ease(B, nx * kb, nz * kb), ma = ka > 0 && this.ease(A, -nx * ka, -nz * ka);
    if (!mb && kb > 0) ma = this.ease(A, -nx * kb, -nz * kb) || ma; else if (!ma && ka > 0) mb = this.ease(B, nx * ka, nz * ka) || mb;
    if (presses && over - k > 0.015) { const r = over - k - 0.01, s = hero === A ? -1 : 1; if (this.ease(hero, nx * r * s, nz * r * s)) ma = mb = true; }
    if (ma || mb) this.counts.drawn = (this.counts.drawn || 0) + 1; return ma || mb;
  }

  // ---------------------------------------------------------------- every frame, last
  step(dt) {
    if (!this.on || !(dt > 0)) return;
    const t0 = performance.now(); const g = this.c.game(); const cine = !!(g && g.cine); this.now = (this.now || 0) + dt;
    this.pic = this.c.drawn ? this.c.drawn() : undefined; this.stamp = -1; const list = listBodies(this.c, RANGE, this.bodies); const caps = this.caps;
    for (let i = 0; i < list.length; i++) caps[i] = capsule(list[i], caps[i] || {});
    const hero = list[0]; if (hero.fly) { this.wasCine = cine; return; }
    // 1. a body that was put somewhere (not walked there), a new one, everyone when a cutscene ends: a free spot
    const ended = this.wasCine && !cine; this.wasCine = cine;
    for (let i = 0; i < list.length; i++) {
      const B = list[i]; if (!person(B) || B.hiddenBody || B.seated || B.heldDown || B.state === 'sit' || B.fixed) { if (B.kind !== 'still') this.last.delete(B.ref); continue; }
      if (B.state === 'down') {
        // (knocked through a wall's face as he fell: he falls where he stood, on this side of it)
        const w0 = !B.ref._lie && B.kind === 'mission' && this.last.get(B.ref);
        if (w0 && (B.pos.x - w0.x) ** 2 + (B.pos.z - w0.z) ** 2 < 36 && this.crossWall(w0.x, w0.z, B.pos.x, B.pos.z, B.pos.y + 0.9)) { B.pos.x = w0.x; B.pos.z = w0.z; this.counts.kept = (this.counts.kept || 0) + 1; }
        this.lie(B, caps[i], list, caps, i); continue;
      }
      if (B.ref._lie) this.rise(B);
      if (B.city) continue;          // (the street puts its own people where there is room: city_life.js place1)
      const was = this.last.get(B.ref);
      const jump = Math.max(JUMP, 14 * dt);              // (a sprint at a low frame rate is a long step, not a jump)
      const jumped = !was || (B.pos.x - was.x) ** 2 + (B.pos.z - was.z) ** 2 > jump * jump;
      if ((jumped || ended) && !cine && !(B.kind === 'hero' && (B.held || B.air))) {
        this.stale();
        const o = { self: B.ref, props: !B.atStall };
        if (!this.clearAt(B.pos, o)) { let q = this.safeSpot(B.pos, { ...o, maxR: 2, way: true }); if (q.distanceToSquared(B.pos) < 1e-6) q = this.safeSpot(B.pos, { ...o, maxR: 5 }); if (q.distanceToSquared(B.pos) > 1e-6) { this.put(B, q.x, q.z); caps[i] = capsule(B, caps[i]); this.counts.placed++; } }
      }
      // nobody of the mission's people crosses a wall's face in a step, whoever moved him (a blow's push, a dodge, a
      // walk straight on): back to where he stood.  One held up for good is let through unseen (headway.js)
      else if (was && B.kind === 'mission' && !cine && this.crossWall(was.x, was.z, B.pos.x, B.pos.z, B.pos.y + 0.9)) { this.put(B, was.x, was.z); caps[i] = capsule(B, caps[i]); this.counts.kept = (this.counts.kept || 0) + 1; }
      if (was) { was.x = B.pos.x; was.z = B.pos.z; } else this.last.set(B.ref, { x: B.pos.x, z: B.pos.z });
    }
    // 2. bodies in each other: eased apart
    const rate = EASE * dt;
    for (let i = 0; i < list.length; i++) {
      const A = list[i]; if (A.hiddenBody) continue;
      for (let j = i + 1; j < list.length; j++) {
        const B = list[j]; if (B.hiddenBody) continue;
        const dx0 = B.pos.x - A.pos.x, dz0 = B.pos.z - A.pos.z; const far = A.state === 'down' || B.state === 'down' ? 6.2 : 4.5; if (Math.abs(dx0) > far || Math.abs(dz0) > far) continue;          // (a lying man reaches 1.8 m from his feet, a team's noses 4 m from its axle)
        let wa = this.weight(A, g), wb = this.weight(B, g);
        // two townsmen on the last step to one spot (they ran from a fight to it, or home to one circle): neither gave way and they stood in
        // each other.  The second one's spot is beside the first one's
        const both = !wa && !wb && this.lastStep(A) && this.lastStep(B); if (both) wb = 1;
        if (!wa && !wb) {
          // a beast of the town (a cow, a goat: it stands where the tile put it) and a horse or cart that came to stand
          // in it: the beast shuffles aside
          const an = A.kind === 'animal' && A.obj && !A.herd ? A : B.kind === 'animal' && B.obj && !B.herd ? B : null, ot = an === A ? B : A;
          if (an && ot.state === 'mount' && ot.kind !== 'animal' && !ot.hiddenBody) {
            const ca = caps[i], cb = caps[j], d = segDist(ca.a, ca.b, cb.a, cb.b, _a, _b), over = ca.r + cb.r + GAP - d;
            if (over > 0) { let nx = an.pos.x - ot.pos.x, nz = an.pos.z - ot.pos.z; const nl = Math.hypot(nx, nz) || 1; const k = Math.min(over, Math.max(rate, over - 0.3)); _p.set(an.pos.x + (nx / nl) * k, an.pos.y, an.pos.z + (nz / nl) * k);
              if (this.clearAt(_p, { people: false, self: an.ref })) { an.obj.position.x += (nx / nl) * k; an.obj.position.z += (nz / nl) * k; if (an.ref.base) { an.ref.base.x += (nx / nl) * k; an.ref.base.z += (nz / nl) * k; }          // (life.js sets it from its base every frame)
                an.pos.x = _p.x; an.pos.z = _p.z; caps[an === A ? i : j] = capsule(an, caps[an === A ? i : j]); this.counts.beast = (this.counts.beast || 0) + 1; } }
          }
          if (A.state === 'down' && B.state === 'down') { if (!cine && A.ref._lie && B.ref._lie) this.lieApart(A, B, caps[i], caps[j], dt); continue; }
          // a fallen man under the wheels or the hooves of one that came to stand on him: he slides out beside it
          const dn = A.state === 'down' && A.ref._lie ? A : B.state === 'down' && B.ref._lie ? B : null, mt = dn === A ? B : A;
          if (dn && mt.state === 'mount' && mt.kind !== 'animal' && !mt.hiddenBody && !cine && !exemptPair(A, B)) {
            this.fromUnder(dn, caps[dn === A ? i : j], caps[dn === A ? j : i], dt);
          }
          continue;
        }
        if (exemptPair(A, B)) continue;
        const ca = caps[i], cb = caps[j];
        // the room the two keep: bodies apart; a fighter a blow's distance from the hero and from the next fighter
        const body = ca.r + cb.r + GAP; let need = body;
        if (A.state === 'stand' && B.state === 'stand' && !cine) {
          // (only men who are fighting him now: a guard he steals up on does not shuffle away)
          if (A.kind === 'hero' && B.fighting) { need = FIGHT_GAP; if (wb) wa = 0; } else if (A.fighting && B.fighting) need = FIGHTERS_GAP;
        }
        const d = segDist(ca.a, ca.b, cb.a, cb.b, _a, _b), drawn = d < LIMB_R ? this.drawnOver(A, B, i, j, cine) : 0; if (d >= need && !drawn) continue;
        // (what is drawn of them is in each other: who can gives way; the hero is not moved for another man's gesture)
        // (and the hero who walks into somebody: how far he is in him, by lines or by limbs, is made good in this very picture)
        const walksIn = A.kind === 'hero' && A.moving && B.state === 'stand' && !B.fighting && !B.foe && !A.air;
        if (drawn > need - d || walksIn) {
          // (who kneels or lies stays, the other steps back: away from the middle of him)
          const low = this.lowIs; if (low && wa && wb) { if (low === 1) wa = 0; else wb = 0; }
          if (low && A.state !== 'down' && B.state !== 'down') { const l = this.limbs[low === 1 ? i : j]; _a.copy(A.pos); _b.copy(B.pos); (low === 1 ? _a : _b).set(l.hx, 0, l.hz); }
          if (this.partDrawn(A, B, wa, wb, Math.max(drawn, need - d), dt, low ? _a : null, _b, A.state === 'down' || B.state === 'down' ? body - d - 0.08 : 0)) { caps[i] = capsule(A, ca); caps[j] = capsule(B, cb); } continue; }
        // the way apart, level: from A's nearest point to B's; on one spot: to B's left (his own side, so two always part)
        let nx = _b.x - _a.x, nz = _b.z - _a.z, nl = Math.hypot(nx, nz);
        // (right over the middle of one who lies: square to him; it was away from his feet, along him, and he stayed in him)
        if (nl < 0.02 && (A.state === 'down' || B.state === 'down')) { const L = A.state === 'down' ? ca : cb; nx = L.b.z - L.a.z; nz = L.a.x - L.b.x; nl = Math.hypot(nx, nz); }
        if (nl < 0.02) { nx = dx0; nz = dz0; nl = Math.hypot(nx, nz); }
        if (nl < 0.02) { nx = Math.cos(B.yaw + i); nz = -Math.sin(B.yaw + i); nl = 1; }
        nx /= nl; nz /= nl;
        // softly; but the bodies themselves are never left more than 2 cm in each other
        const gx = B.pos.x, gz = B.pos.z, over = need - d; const k = Math.min(over, Math.max(rate, body - d - 0.08));
        const sum = wa + wb; const ka = (k * wa) / sum, kb = (k * wb) / sum;
        let mb = kb > 0 && this.ease(B, nx * kb, nz * kb), ma = ka > 0 && this.ease(A, -nx * ka, -nz * ka);
        // one of the two could not give way (a wall): the other takes his share
        if (!mb && kb > 0 && wa) ma = this.ease(A, -nx * kb, -nz * kb) || ma; else if (!ma && ka > 0 && wb) mb = this.ease(B, nx * ka, nz * ka) || mb;
        if (both && mb) { const q = B.ref.tl.path[0]; if (q) { q.x += B.pos.x - gx; q.z += B.pos.z - gz; } }
        if (ma || mb) { this.counts.eased++; if (ma) caps[i] = capsule(A, ca); if (mb) caps[j] = capsule(B, cb); }
        // a horse or car that drove onto him where he cannot give way straight (a trunk, a wall, the next man behind him): he is beside it at once
        const M = A.state === 'mount' ? i : B.state === 'mount' ? j : -1, W = M === i ? B : A, wi = M === i ? j : i;
        if (M >= 0 && W.state === 'stand' && (M === i ? wb : wa) && segDist(caps[M].a, caps[M].b, caps[wi].a, caps[wi].b, _a, _b) < body - 0.1) { if (this.beside(W, caps[M], body)) { caps[wi] = capsule(W, caps[wi]); this.counts.beside = (this.counts.beside || 0) + 1; } }
        else if (!ma && !mb && d < body - 0.05) for (const F of [A, B]) {
          // nobody could move, and one of the two lies there: he is laid anew, clear of the other (at most once a second)
          const L = F.state === 'down' && F.ref._lie; if (L && !(this.now - (L.at || 0) < 1)) { F.ref._lie = null; F.ref._lieAt = this.now; }
        }
      }
    }
    if (!cine) this.offFires(list, caps, dt, g);
    // 2b. a companion between the camera and the hero (his head and spear filled the middle of the picture): he steps
    // out of the line of sight, to the side he is nearer to
    const cam = this.c.camera && this.c.camera.position;
    if (cam && !cine && !hero.fly && (!this.c.state.view || this.c.state.view === 'follow')) {
      const sx = hero.pos.x - cam.x, sz = hero.pos.z - cam.z, sl = Math.hypot(sx, sz);
      if (sl > 1 && sl < 12) for (let i = 1; i < list.length; i++) {
        const B = list[i]; if (!B.companion || B.state !== 'stand' || B.hiddenBody || B.seated) continue;
        const t = ((B.pos.x - cam.x) * sx + (B.pos.z - cam.z) * sz) / (sl * sl); if (t < 0.05 || t > 0.95) continue;
        let lx = B.pos.x - (cam.x + sx * t), lz = B.pos.z - (cam.z + sz * t); const d = Math.hypot(lx, lz); if (d >= SIGHT_GAP) continue;
        if (d < 0.02) { lx = sz / sl; lz = -sx / sl; } else { lx /= d; lz /= d; }
        const k = Math.min(SIGHT_GAP - d, 1.8 * dt); if (this.ease(B, lx * k, lz * k)) caps[i] = capsule(B, caps[i]);
      }
    }
    // 3. pressed into a wall or a trunk: eased out.  The hero every frame at one of the three heights in turn (all
    // three when he touches something), one other body in turn: eight short rays each
    this.tick = (this.tick || 0) + 1; this.odd = this.tick % 2;
    // (while he touches a wall, and for a second after, all three heights every frame, and out at once.  And while he walks: with one height in turn he was
    // two or three pictures long 14 cm in what stands out of a wall at that one height, a sill or a beam)
    if (!hero.seated && hero.state !== 'sit' && !hero.air && !cine && !hero.robot) { const near = this.now - (this.heroWall || -9) < 1; if (this.unpress(hero, dt, near || hero.moving ? WALL_H : WALL_H.slice(this.tick % 3, this.tick % 3 + 1), true, !near)) { this.heroWall = this.now; if (!near) this.unpress(hero, dt, WALL_H, true); } }
    // (those who walk with him and those who fight him every frame, at one height: they keep up at a run along the
    // walls he passes, they circle and dodge on a veranda between its posts and the house; and who has had enough and runs away through all that stands there)
    for (let i = 1; i < list.length; i++) { const B = list[i]; if ((B.companion || B.fighting || B.flees) && B.state === 'stand' && !B.hiddenBody && !B.seated) this.unpress(B, dt, WALL_H.slice(this.tick % 3, this.tick % 3 + 1)); }
    if (!cine) for (let i = 1; i < list.length; i++) { const B = list[i]; if (B.kind === 'mission' && B.state === 'stand' && !B.hiddenBody && !B.seated && !B.heldDown && !B.touch && !B.atStall && this.offPosts(B, dt)) caps[i] = capsule(B, caps[i]); }
    // (the others one after the other, one in every second picture; those who can not be moved, the beasts and the carts have no turn: in a full town each came to it once a second)
    if (this.tick % 2) for (let k = 1; k < list.length; k++) { const B = list[(this.turn + k) % list.length]; if (B === hero || B.state !== 'stand' || B.hiddenBody || B.seated || B.companion || B.fighting || B.flees || !this.weight(B, g)) continue; this.turn = (this.turn + k) % list.length; const h = Math.random() < 0.5 ? 1 : 2; this.odd = Math.random() < 0.5; this.unpress(B, dt, WALL_H.slice(h, h + 1)); break; }
    // 4. a townsman's horse or cart left standing with its pole or its tail through a wall (doc 21 S5): one of them a
    // few times a second: backed (or drawn on) along its own length until both ends are clear
    if (this.tick % 12 === 0) { const k = (this.tick / 12) % list.length | 0; const B = list[k]; if (B && B.state === 'mount' && B.shape && !B.ownerOn && String(B.id).startsWith('ride:') && this.parkClear(B)) caps[k] = capsule(B, caps[k]); }
    for (let i = 0; i < list.length; i++) { const B = list[i], was = this.last.get(B.ref); if (was) { was.x = B.pos.x; was.z = B.pos.z; } }
    this.ms += performance.now() - t0; this.steps++;
  }
  // (softly; but who was knocked or dodged 20 or 30 cm into a wall or a trough in one step comes out of the most of it in the next: he stood in it for 0.3 to 0.4 s)
  unpress(B, dt, heights, hard, half) {
    // in the body of a wall or a house (walked there by a rule that goes straight on, or put there): out to the free spot
    if ((!hard || this.tick % 12 === 0) && this.inSolid(B.pos)) {
      const o = { self: B.ref, props: !B.atStall, maxR: 8 }; const q = this.safeSpot(B.pos, o);
      if (q.distanceToSquared(B.pos) > 1e-6) { this.put(B, q.x, q.z); this.counts.placed++; return true; }
    }
    // (the hero touching a wall: sixteen ways round; else eight, the other eight on the next turn)
    const press = this.wallPress(B.pos, _c, heights, WALL_R, hard && !half && heights.length > 1 ? DIR16 : this.odd ? DIR8B : DIR8); let moved = false;
    if (press > 0.01) {
      const k = (hard ? Math.max(press - 0.02, Math.min(press, EASE * dt)) : Math.min(press, Math.max(EASE * dt, press * 8 * dt, press - 0.06))) / press; const x = B.pos.x + _c.x * k, z = B.pos.z + _c.z * k;
      _q3.set(x, B.pos.y, z); if (!this.inSolid(_q3)) { this.put(B, x, z); this.counts.wall++; moved = true; } else if (press > 0.1 && !hard) return this.asideOf(B);
    }
    // his middle inside a thin thing (a veranda's post, a wall's end: from inside its faces are not seen, so nothing
    // pressed): asked with both faces, a few times a second, and out through the nearest one
    else if (!hard && (B.fighting || B.companion) && (this.tick + (B.pos.x * 7 | 0)) % 5 === 0) {
      _q3.copy(B.pos);
      if (this.outOfThin(_q3) && !this.inSolid(_q3)) { this.put(B, _q3.x, _q3.z); this.counts.wall++; this.counts.post = (this.counts.post || 0) + 1; moved = true; }
    }
    // a trunk, a hut, a cart, a well (the town's own people keep the spots the town gave them, at a stall or a well)
    if (B.kind === 'walker' || B.atStall) return moved;
    const k = this.trunkAt(B.pos, 0, _b);
    if (k) { const len = Math.hypot(_b.x, _b.y); if (len > 1e-3) { const s = Math.min(len, hard || B.flees || (B.fighting && B.moving) ? len : Math.max(EASE * dt, len * 8 * dt, len - 0.06)) / len;          // (who runs on into it, in flight, is held at its side at once: eased, he stood in it as long as he ran)
      if (len > 0.1 && !hard && !this.wayClear(B.pos, _n.set(_b.x / len, 0, -_b.y / len), len) && this.asideOf(B)) return true; if (this.ease(B, _b.x * s, -_b.y * s)) return true; } }
    return moved;
  }
  // (the short way out of a trough by a wall leads into the wall: he slid along inside it, 30 cm deep for 0.4 s.  The nearest free ground on this side of
  // the wall, then; and where the others stand on all of it, the nearest without asking for them: they are parted afterwards)
  asideOf(B) {
    this.stale();
    for (const people of [true, false]) { const q = this.safeSpot(B.pos, { self: B.ref, maxR: 2, way: true, people }); if (q.distanceToSquared(B.pos) > 1e-6) { this.put(B, q.x, q.z); this.counts.placed++; return true; } }
    return false;
  }

  // ---------------------------------------------------------------- a fallen body
  // The game drops a body by turning it a quarter about its feet (rotation.z): it lay half in the ground, kept turning
  // to face the hero, and lay through walls and people.  Here, once when he falls: the way he lies is turned (and his
  // feet slid) until head to feet is clear of walls, trunks and the people standing by, he is lifted onto the ground
  // and tilted with its slope; then he is held so.  People are eased round him (step 2).
  lie(B, cap, list, caps, idx) {
    const ref = B.ref; let L = ref._lie;
    if (!L) {
      const len = Math.max(1.2, B.h); let best = null;
      const feet0 = this.offWall(B.pos.clone());          // (knocked against a wall, or a hand's breadth behind its face: out first)
      // clear of walls, trunks and people; if there is no such way (a crowd in a lane): clear of walls and trunks, and the
      // people are eased off him
      // (first with a hand's breadth more: his arms and his cloth lie beside him)
      // (among others who lie in a narrow lane there is often room beside them, not further along: his feet are set a step to the side as well,
      // and every ten degrees; and where nothing is clear at all he lies where he is least in another, not in the first place without a wall)
      for (const people of [1.5, 1, 2, 0]) {                  // 1: clear of everyone; 2: of the others who lie there; 0: of walls only
        const full = people === 2, ways = full ? 36 : 24; let least = 9;
        for (const side of full ? [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4] : [0]) {
          for (const slide of full ? [0, 0.3, 0.6, 1.0, 1.6, 2.3, 3.2, 4.2] : [0, 0.5, 1.0, 1.6, 2.3]) {          // (clear of the others who lie there: further along a lane full of them)
            for (let k = 0; k < ways && !best; k++) {          // every 15 degrees: in a lane 2.3 m wide only the lane's own way fits
              const yaw = B.yaw + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI * 2 / ways);
              // the head lies to his side: (-cos yaw, 0, sin yaw) from the feet (rotation.z = 90 degrees)
              _n.set(-Math.cos(yaw), 0, Math.sin(yaw));
              for (const back of slide ? [1, -1] : [0]) {
                _p.copy(feet0).addScaledVector(_n, -slide * back); _p.x -= _n.z * side; _p.z += _n.x * side;
                if (people) { if (!this.lieFree(_p, _n, len, list, caps, idx, full, people === 1.5 ? 0.22 : 0)) continue; }
                else { const o = this.lieIn(_p, _n, len, list, caps, idx); if (o > least - 0.02) continue; }
                _r.set(_p.x - feet0.x, 0, _p.z - feet0.z); const far = _r.length(); if (far > 1e-3 && !this.wayClear(feet0, _r.multiplyScalar(1 / far), far)) continue;
                if (!this.lieClear(_p, _n, len, null, null, 0, false, 0, people === 1.5 ? 0.42 : 0.3)) continue;
                if (people) { best = { yaw, x: _p.x, z: _p.z }; break; }
                least = this.lieIn(_p, _n, len, list, caps, idx); this.leastAt = { yaw, x: _p.x, z: _p.z };
              }
            }
            if (best) break;
          }
          if (best) break;
        }
        if (!people && least < 9) best = this.leastAt;
        if (best) break;
      }
      let lean = 0;
      if (!best) {
        // no way was clear (his feet at a wall in a lane full of people): the feet off the wall, then the way with the
        // most room (walls, posts, a plinth's edge, a trunk all end it), back along it by what is missing; and where
        // even that is shorter than he is, he does not lie through the wall: he lies propped against it, his head up
        // it, as far out as the room goes
        let fx = feet0.x, fz = feet0.z, top = -1, yawB = B.yaw;
        _p.copy(feet0); if (this.wallPress(_p, _c, [0.3, 0.75], 0.45, DIR16) > 0) { fx += _c.x; fz += _c.z; }
        for (let k = 0; k < 24; k++) {
          const yaw = B.yaw + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 12); _n.set(-Math.cos(yaw), 0, Math.sin(yaw));
          const free = this.lieRoom(fx, feet0.y, fz, _n, len + 0.5);
          if (free > top + 1e-3) { top = free; yawB = yaw; }
        }
        _n.set(-Math.cos(yawB), 0, Math.sin(yawB)); const miss = len + 0.3 - top;
        if (miss > 0) { _d.copy(_n).negate(); const back = Math.min(miss, Math.max(0, this.lieRoom(fx, feet0.y, fz, _d, miss + 0.3) - 0.3)); fx -= _n.x * back; fz -= _n.z * back; top += back; }
        if (top < len + 0.25) { lean = Math.asin(Math.min(1, Math.max(0.3, (top - 0.3) / len))); this.counts.propped = (this.counts.propped || 0) + 1; }
        best = { yaw: yawB, x: fx, z: fz }; this.counts.lieFallback = (this.counts.lieFallback || 0) + 1;
      }
      // the ground under feet and head: lifted by half his thickness, tilted with the slope
      const w = this.c.world; _n.set(-Math.cos(best.yaw), 0, Math.sin(best.yaw));
      _a.set(best.x, B.pos.y, best.z); _b.copy(_a).addScaledVector(_n, len);
      const gf = this.floor(_a, B.pos.y) ?? B.pos.y; let gh = this.floor(_b, B.pos.y) ?? gf; if (Math.abs(gh - gf) > 0.5) gh = gf;
      // the highest ground under him counts (head, shoulders, hip, knees, feet, and a hand's breadth to both sides):
      // he is lifted until no part of him is under it
      let hump = 0; for (const k of [0, 0.25, 0.5, 0.75, 1]) for (const o of [0, 0.25, -0.25]) { if (!k && !o) continue;
        _q3.set(_a.x + _n.x * len * k - _n.z * o, B.pos.y, _a.z + _n.z * len * k + _n.x * o); const gk = this.floor(_q3, B.pos.y); if (gk !== null && Math.abs(gk - gf) < 0.5) hump = Math.max(hump, gk - (gf + (gh - gf) * k)); }
      L = ref._lie = { yaw: best.yaw, x: best.x, z: best.z, y: gf + 0.2 + hump, rz: lean || Math.PI / 2 - Math.atan2(gh - gf, len), at: ref._lieAt || 0, born: this.now || 0, lean: !!lean };
      this.counts.laid++;
    }
    // held so (the mission turns its people to the hero and stands them on the ground every step)
    this.held(B, L);
    capsule(B, cap);
    // his real bones (the fall's own motion lays head and feet a little off the plan; and who is struck down in a lunge lies bent for the first half second,
    // his head half a metre beside it): out of a wall with them, at once when he falls, then a few times a second, at most eight times
    if (L.born === this.now && !L.fix) { for (let k = 0; k < 4 && this.bonesOut(B, L, cap); k++); } else if ((this.tick + idx) % (this.now - L.born < 1 ? 2 : 6) === 0 && (L.fix || 0) < 8) this.bonesOut(B, L, cap);
  }
  // from his middle to each end a ray, and from each end one to both sides: what meets a wall slides him back off it
  bonesOut(B, L, cap) {
    const col = this.collider(B.pos); if (!col) return false;
    const off = (k) => { _n.copy(_d).negate(); if (!this.wayClear(B.pos, _n, k + 0.1)) return false; L.x -= _d.x * k; L.z -= _d.z * k; L.fix = (L.fix || 0) + 1; this.counts.relaid = (this.counts.relaid || 0) + 1; this.held(B, L); capsule(B, cap); return true; };
    for (const e of [cap.a, cap.b]) {
      _q.copy(cap.a).add(cap.b).multiplyScalar(0.5); _d.copy(e).sub(_q); _d.y = 0; const len = _d.length(); if (len < 0.05) continue; _d.multiplyScalar(1 / len);
      const t = this.wallT(col, _q, _d, len + cap.r); if (t >= 0) { if (off(Math.min(0.6, len + cap.r - t + 0.03))) return true; L.fix = 8; return false; }
    }
    // (all eight ways while he is falling, his head swings half a metre then: a corner of a house stood slantwise before it, or pressed in his side between head and feet; four after)
    const dirs = this.now - L.born < 1 ? DIR8 : this.tick % 4 < 2 ? DIR8.filter((_, i) => i % 2) : DIR8.filter((_, i) => !(i % 2));
    for (const k of [0, 1, 0.75, 0.5, 0.25]) {
      const e = _p2.lerpVectors(cap.a, cap.b, k); let m = 0; for (const d of dirs) { const t = this.wallT(col, e, d, cap.r); if (t >= 0 && cap.r - t > m) { m = cap.r - t; _q.copy(d); } }
      if (m > 0.03) { _d.copy(_q); if (off(m + 0.02)) return true; }
    }
    return false;
  }
  // a standing horse or cart whose front or back end is through a wall: moved along its own length until neither is
  // (at most 3.5 m); true: it was moved
  parkClear(B) {
    const fx = Math.sin(B.yaw), fz = Math.cos(B.yaw), y = B.pos.y + 0.6, F = B.shape.front + 0.2, K = B.shape.back - 0.2, x0 = B.pos.x, z0 = B.pos.z;
    const bad = (x, z) => (this.crossWall(x, z, x + fx * F, z + fz * F, y) ? 1 : 0) + (this.crossWall(x, z, x + fx * K, z + fz * K, y) ? 2 : 0);
    const b0 = bad(x0, z0); if (!b0) return false;
    for (let d = 0.4; d <= 3.5; d += 0.4) for (const s of b0 === 2 ? [1, -1] : [-1, 1]) {
      const x = x0 + fx * d * s, z = z0 + fz * d * s; if (this.crossWall(x0, z0, x, z, y) || bad(x, z)) continue;
      B.ref.pos.x = x; B.ref.pos.z = z; B.pos.x = x; B.pos.z = z; this.counts.parked = (this.counts.parked || 0) + 1; return true;
    }
    return false;
  }
  // p inside a thin closed thing (a post, a wall's end): to both sides of some level line the nearest face is seen from
  // behind, less than 0.8 m apart.  p is moved out through the nearer one (0.3 m clear); true: it was inside
  outOfThin(p) {
    const col = this.collider(p); if (!col || col === LAND) return false;
    const m = this.bothFaces(col);
    const back = (d, sgn) => { _o.set(p.x, p.y + 0.5, p.z); _d.copy(d).multiplyScalar(sgn); this.ray.set(_o, _d); this.ray.far = 0.6; const h = this.ray.intersectObjects(m, false)[0]; if (!h) return -1; _q.copy(h.face.normal).transformDirection(h.object.matrixWorld); return _q.dot(_d) > 0 ? h.distance : -1; };
    let best = null, bt = 9;
    for (let i = 0; i < 4; i++) { const d = DIR8[i]; const t1 = back(d, 1); if (t1 < 0) continue; const t2 = back(d, -1); if (t2 < 0 || t1 + t2 > 0.8) continue; if (t1 < bt) { bt = t1; best = [d, 1]; } if (t2 < bt) { bt = t2; best = [d, -1]; } }
    if (!best) return false;
    p.x += best[0].x * best[1] * (bt + 0.3); p.z += best[0].z * best[1] * (bt + 0.3); return true;
  }
  // does the straight way from (ax, az) to (bx, bz) at height y cross a wall's face, from either side?
  crossWall(ax, az, bx, bz, y) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz); if (len < 1e-3) return false;
    const col = this.collider(_q3.set(bx, y, bz)); if (!col || col === LAND) return false;          // (the built tiles' walls: they have two faces to ask)
    _o.set(ax, y, az); _d.set(dx / len, 0, dz / len);
    const m = this.bothFaces(col);
    this.ray.set(_o, _d); this.ray.far = len; return this.ray.intersectObjects(m, false).length > 0;
  }
  // how much room a lying body has from the feet (x, y, z) along dir, up to far: to the first wall (down his middle at
  // two heights and along both sides), trunk, solid thing or change of floor (a plinth's edge)
  lieRoom(x, y, z, dir, far) {
    let free = far; const col = this.collider(_q3.set(x, y, z)); const sx = -dir.z, sz = dir.x;
    if (col) for (const [h, off] of [[0.3, 0], [0.75, 0], [0.3, 0.22], [0.3, -0.22]]) { _o.set(x - dir.x * 0.25 + sx * off, y + h, z - dir.z * 0.25 + sz * off); const t = this.wallT(col, _o, dir, far + 0.25); if (t >= 0 && t - 0.25 < free) free = Math.max(0, t - 0.25); }
    for (let d = 0.3; d < free; d += 0.3) { _q3.set(x + dir.x * d, y, z + dir.z * d); const f = this.floor(_q3, y); if ((f !== null && Math.abs(f - y) > 0.35) || this.trunkAt(_q3, -0.05) || this.inSolid(_q3)) { free = Math.max(0, d - 0.15); break; } }
    return free;
  }
  // head to feet clear: walls (a ray along him at two heights and to both sides), trunks, the standing people
  // p moved off the walls round it to 0.4 m: seen with both faces of the collider, so a point a little behind a
  // wall's face (pushed there) comes out through that face, not deeper
  offWall(p) {
    const col = this.collider(p); if (!col || col === LAND) return p;
    const m = this.bothFaces(col);
    for (let n = 0; n < 2; n++) {
      let best = null, bt = 0.4, back = false;
      for (const d of DIR16) { _o.set(p.x, p.y + 0.5, p.z); this.ray.set(_o, d); this.ray.far = 0.4; const h = this.ray.intersectObjects(m, false)[0]; if (!h || h.distance >= bt) continue;
        _q.copy(h.face.normal).transformDirection(h.object.matrixWorld); bt = h.distance; best = d; back = _q.dot(d) > 0; }
      if (!best) break;
      if (back) { p.x += best.x * (bt + 0.4); p.z += best.z * (bt + 0.4); } else { p.x -= best.x * (0.4 - bt); p.z -= best.z * (0.4 - bt); }
    }
    return p;
  }
  // the hero beaten in the saddle: where his feet come down and which way he faces, so that he lies on his back clear of walls,
  // carts, beasts and people (he lay between the oxen, under the pole of a carter's cart).  null: nowhere near is free
  fallSpot(at, yaw, len = 1.75) {
    if (!this.on) return null;
    const list = this.bodies.filter((B) => B.kind !== 'hero' && !B.ridden), caps = list.map((B) => capsule(B, {})), f = V(), n = V(), way = V(), sx = Math.cos(yaw), sz = -Math.sin(yaw);
    for (const off of [0.45, 1.2, 2, 2.8, 3.7, 4.6]) for (const s of [1, -1]) {          // (4.6: a street with posts and stands has less free ground close by)
      way.set(sx * s, 0, sz * s); f.copy(at).addScaledVector(way, off); if (!this.wayClear(at, way, off)) continue;
      for (let k = 0; k < 12; k++) {
        const y = yaw + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 6); n.set(-Math.sin(y), 0, -Math.cos(y));
        if (this.lieClear(f, n, len, list, caps, -1)) return { x: f.x, z: f.z, yaw: y };
      }
    }
    return null;
  }
  // (side: his head and arms may lie 20 cm off the plan's line: where there is room for it, so much more is kept to a wall beside him)
  lieClear(feet, dir, len, list, caps, idx, fallenOnly, more = 0, side = 0.3) {
    const col = this.collider(feet);
    if (col) {
      _d.set(-dir.z, 0, dir.x);
      // along him: down his middle at two heights, and along both his sides (a post, a wall's end, a wall at a slant)
      for (const [h, off] of [[0.3, 0], [0.75, 0], [0.3, 0.22], [0.3, -0.22]]) { _o.set(feet.x - dir.x * 0.25 + _d.x * off, feet.y + h, feet.z - dir.z * 0.25 + _d.z * off); if (this.wallT(col, _o, dir, len + 0.5) >= 0) return false; }
      for (const k of [0, 0.5, 1]) for (const s of [1, -1]) { _o.set(feet.x + dir.x * len * k, feet.y + 0.3, feet.z + dir.z * len * k); _c.copy(_d).multiplyScalar(s); if (this.wallT(col, _o, _c, side) >= 0) return false; }
    }
    for (const k of [0, 0.35, 0.7, 1]) { _q3.set(feet.x + dir.x * len * k, feet.y, feet.z + dir.z * len * k); if (this.trunkAt(_q3, -0.05) || this.inSolid(_q3)) return false; }
    // (and beside a pillar or a post of a dressed place, not with his back across its foot: asked every 35 cm of him, a post slipped between the four points above)
    for (let k = 0; k <= 5; k++) if (this.roundDepth(feet.x + dir.x * len * k / 5, feet.y, feet.z + dir.z * len * k / 5) > 0.01) return false;
    // on one floor from feet to head (not half on a veranda's plinth, half off it)
    for (const k of [0.5, 1]) { _q3.set(feet.x + dir.x * len * k, feet.y, feet.z + dir.z * len * k); const f = this.floor(_q3, feet.y); if (f !== null && Math.abs(f - feet.y) > 0.35) return false; }
    return !list || this.lieFree(feet, dir, len, list, caps, idx, fallenOnly, more);
  }
  // clear of the people (fallenOnly: of the others who lie there): no ray, so it is asked first
  lieFree(feet, dir, len, list, caps, idx, fallenOnly, more = 0) {
    _a.set(feet.x, feet.y + 0.2, feet.z); _b.copy(_a).addScaledVector(dir, len);
    for (let i = 0; i < list.length; i++) {
      if (i === idx) continue; const B = list[i]; if (B.hiddenBody || (!person(B) && B.kind === 'animal') || (fallenOnly && B.state !== 'down')) continue;
      if (Math.abs(B.pos.x - feet.x) > 4 || Math.abs(B.pos.z - feet.z) > 4) continue;
      const cb = caps[i]; if (segDist(_a, _b, cb.a, cb.b, _c, _d) < 0.2 + (person(B) ? more : 0) + cb.r + GAP + (B.state === 'down' ? 0.15 : 0)) return false;          // (his bones lie up to 20 cm off the plan's line)
    }
    return true;
  }
  held(B, L) {
    const ref = B.ref, obj = B.obj, g = this.c.game();
    if (B.kind === 'mission') { ref.pos.set(L.x - g.root.position.x, L.y, L.z - g.root.position.z); ref.yaw = L.yaw; ref.faceTarget = null; obj.position.copy(ref.pos); }
    else { _p.set(L.x, L.y, L.z); if (obj.parent) obj.parent.worldToLocal(_p); obj.position.copy(_p); }
    obj.rotation.y = L.yaw; obj.rotation.z = L.rz; B.pos.set(L.x, L.y, L.z); B.yaw = L.yaw;
  }
  // to the side of the car his middle is on.  How far it came onto him in this picture is made good at once, and half a metre more in his own time: a car
  // that turned over him ploughed him before it for four seconds (Karna's archer).  Where a wall stops him he is laid anew, clear of it
  fromUnder(D, cd, cm, dt, again) {
    const L = D.ref._lie, over = cd.r + cm.r + GAP - segDist(cd.a, cd.b, cm.a, cm.b, _a, _b); if (over <= -0.5 || (over <= 0 && !L.rolls)) { L.rolls = false; return; } L.rolls = true;
    const ax = cm.b.x - cm.a.x, az = cm.b.z - cm.a.z, al = Math.hypot(ax, az) || 1, mx = (cd.a.x + cd.b.x - cm.a.x - cm.b.x) / 2, mz = (cd.a.z + cd.b.z - cm.a.z - cm.b.z) / 2, sd = mx * az - mz * ax >= 0 ? 1 : -1, ux = sd * az / al, uz = -sd * ax / al;
    // (straight aside he comes clear of a nose only slowly: by the part of the way that leads off it)
    const nx = _a.x - _b.x, nz = _a.z - _b.z, nl = Math.hypot(nx, nz), along = nl > 0.05 ? Math.max(0.5, (nx * ux + nz * uz) / nl) : 1, k = Math.min((over + 0.5) / along, Math.max(1.5 * dt, Math.min(0.6, (over - 0.02) / along)));
    _p.set(L.x + ux * k, D.pos.y, L.z + uz * k); _n.set(-Math.cos(L.yaw), 0, Math.sin(L.yaw));
    if (this.lieClear(_p, _n, Math.max(1.2, D.h))) { L.x = _p.x; L.z = _p.z; this.held(D, L); capsule(D, cd); this.counts.fromUnder = (this.counts.fromUnder || 0) + 1; if (over > 0.05 && !again) this.fromUnder(D, cd, cm, 0, true); }
    else if (over > 0.05 && !(this.now - (L.at || 0) < 1)) { D.ref._lie = null; D.ref._lieAt = this.now; }
  }
  // two who lie in each other all the same (the last one found no room): the one who fell last slides off the other in his first two seconds, before he
  // has come to rest; where a wall holds him, the other one does
  lieApart(A, B, ca, cb, dt) {
    const late = Math.max(A.ref._lie.born, B.ref._lie.born); if (this.now - late > 2) return; const over = ca.r + cb.r + 0.02 - segDist(ca.a, ca.b, cb.a, cb.b, _a, _b); if (over <= 0) return;
    let x = _b.x - _a.x, z = _b.z - _a.z, l = Math.hypot(x, z); if (l < 0.05) { x = cb.a.x + cb.b.x - ca.a.x - ca.b.x; z = cb.a.z + cb.b.z - ca.a.z - ca.b.z; l = Math.hypot(x, z); } if (l < 0.01) { x = 1; z = 0; l = 1; }
    const k = Math.min(over, dt) / l, go = (X, s) => { const L = X.ref._lie; if (L.lean) return false; _p.set(L.x + x * k * s, X.pos.y, L.z + z * k * s); _n.set(-Math.cos(L.yaw), 0, Math.sin(L.yaw)); if (!this.lieClear(_p, _n, Math.max(1.2, X.h))) return false; L.x = _p.x; L.z = _p.z; this.held(X, L); capsule(X, X === A ? ca : cb); return true; };
    if (B.ref._lie.born >= A.ref._lie.born ? go(B, 1) || go(A, -1) : go(A, -1) || go(B, 1)) this.counts.lieApart = (this.counts.lieApart || 0) + 1;
  }
  // how deep one who lay so would be in the others who lie there (m; 0: not at all)
  lieIn(feet, dir, len, list, caps, idx) {
    let most = 0; _a.set(feet.x, feet.y + 0.2, feet.z); _b.copy(_a).addScaledVector(dir, len);
    for (let i = 0; i < list.length; i++) { const B = list[i]; if (i === idx || B.state !== 'down' || B.hiddenBody || Math.abs(B.pos.x - feet.x) > 4 || Math.abs(B.pos.z - feet.z) > 4) continue; const cb = caps[i]; most = Math.max(most, 0.35 + cb.r + GAP - segDist(_a, _b, cb.a, cb.b, _c, _d)); }
    return most;
  }
  // up again (a knocked-out man wakes, the watch's man is put back): on his feet, on the ground
  rise(B) {
    const ref = B.ref; ref._lie = null; B.obj.rotation.z = 0;
    const gy = this.floor(B.pos, B.pos.y); if (gy === null) return;
    if (B.kind === 'mission') { ref.pos.y = gy; B.obj.position.y = gy; } else { _p.set(B.pos.x, gy, B.pos.z); if (B.obj.parent) B.obj.parent.worldToLocal(_p); B.obj.position.y = _p.y; }
    B.pos.y = gy;
  }

  testApi() {
    return { on: (v) => { if (v !== undefined) this.on = !!v; return this.on; }, counts: () => ({ ...this.counts }), msPerStep: () => (this.steps ? +(this.ms / this.steps).toFixed(3) : 0),
      reset: () => { this.ms = 0; this.steps = 0; }, bodies: () => this.bodies.length,
      kinds: () => { const o = {}; for (const B of this.bodies) { const k = B.id.split(':')[0]; o[k] = (o[k] || 0) + 1; } return o; },
      // two bodies by their ids: how deep what is drawn of them is in each other (m), and each one's limbs
      drawn: (a, b) => { const l = this.bodies, i = l.findIndex((B) => B.id === a), j = l.findIndex((B) => B.id === b); if (i < 0 || j < 0) return null; const over = this.drawnOver(l[i], l[j], i, j, false), L = this.limbs; const O = [i, j].map((k) => { const o = L && L[k] && L[k].low && room(l[k], L[k], this.now || 0, () => false); return o ? Array.from(o.r, (v) => +v.toFixed(2)) : null; }); return { over: +over.toFixed(3), room: O, w: [this.weight(l[i], this.c.game()), this.weight(l[j], this.c.game())], limbs: [i, j].map((k) => L && L[k] && L[k].seg ? Array.from(L[k].seg.slice(0, L[k].n * 7), (v) => +v.toFixed(2)) : null) }; },
      // each fallen body: where the plan lays his feet and head, and where his bones really are (m)
      lies: () => this.bodies.filter((B) => B.state === 'down' && B.ref._lie).map((B) => { const L = B.ref._lie, c = capsule(B, {}), len = Math.max(1.2, B.h); const hx = L.x - Math.cos(L.yaw) * len, hz = L.z + Math.sin(L.yaw) * len;
        return { id: B.id, fix: L.fix || 0, feetOff: +Math.hypot(c.b.x - L.x, c.b.z - L.z).toFixed(2), headOff: +Math.hypot(c.a.x - hx, c.a.z - hz).toFixed(2), boneLen: +Math.hypot(c.a.x - c.b.x, c.a.z - c.b.z).toFixed(2), len: +len.toFixed(2) }; }),
      clearAt: (x, y, z) => this.clearAt(V(x, y, z)), safeSpot: (x, y, z) => { const q = this.safeSpot(V(x, y, z)); return { x: q.x, y: q.y, z: q.z }; } };
  }
}
