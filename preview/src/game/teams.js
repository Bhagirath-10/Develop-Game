// The carts and chariots a mission sends along the road (escort, follow).  They slid over the ground as they had been set
// down, whichever way they faced, a column of four as one block, the yokes of the carts empty.  Now
//   a cart that will go has its two bullocks in the yoke from the start (one that is to be yoked first: when it goes), walking
//     while it moves and standing while it stands;
//   it turns to where it goes, its wheels roll, and the carts of a column go one behind the other in the first one's track;
//   nobody is run over: a cart waits while somebody stands before its team, and for the hero it keeps the length of the team off;
//   who has no room for his team where the column is put down (a wall, a tree, water) is not drawn until the road has room.
// The bullock is the built one of the streets: the full one only within NEAR_M of the lens and never more than two, else the light one, further off without the hair of its tail.
// On a phone the nearest team is drawn as two beasts, all the other teams of a column together as one body (Herd below).
// Check: test_teams.mjs.
import * as THREE from 'three';
import { gltfLoader } from '../gltf.js';
import { makeHorse, animateHorse, CHARIOT } from './player/mount.js';
import { roomFor, turnAt, parkAt } from './set_down.js';
import { plainKind } from './prop_plain.js';
import { RQ } from '../render/quality.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z);
const turnBy = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), aim = (yaw) => V(Math.sin(yaw), 0, Math.cos(yaw));
const ASIDE_M = 3.1, AHEAD_M = 6;          // a cart beside the one who leads it on foot: to his side; how far before him its aim lies (it stops HERO_M short of it)
export const GAP = 7.8, KEEP = 6.8, HERO_M = 7.6, NEAR_M = 12, FAR_M = 150;          // m: from axle to axle in a column; from the axle to a cart that waits before it; to the hero it follows (the noses are 4 m before the axle, and who walks with him keeps 2.6 m behind him: with 6.8 they were in his back); the full bullock; no team is drawn further off
const HOLD_S = 4, JUMP_M = 6;                                           // so long a cart waits for who stands before it; a step this long is no step, it was set down anew
const GOES = new Set(['escort', 'follow']), CART = /^(ox_cart|settler_cart|caravan_carts|cart)/, NOT = /wheel|broken|torch|mule|chariot/;
const _d = V();
const inPicture = (s, cam, far, wide) => { const f = (s.x - cam.x) * _d.x + (s.y - cam.y) * _d.y + (s.z - cam.z) * _d.z; return f > 0 && Math.sqrt(Math.max(0, far * far - f * f)) < f * wide + 5; };          // (5 m: the length of a cart with its team)
const P = (d, k) => (d.params || {})[k];

// what goes on the road in this mission: id -> true, or 'later' (somebody yokes it first, a collect goal on the cart itself)
export function goers(def) {
  const out = new Map(), first = new Set(); if (!def) return out;
  for (const s of def.stages || []) for (const o of s.objectives || []) {
    if (o.type === 'collect' && !out.has(o.target)) first.add(o.target);
    if (GOES.has(o.type) && !P(o, 'push_points')) for (const id of [o.target, ...(Array.isArray(P(o, 'convoy')) ? P(o, 'convoy') : [])]) if (id && !out.has(id)) out.set(id, first.has(id) ? 'later' : true);
  }
  return out;
}
export const isCart = (model) => CART.test(model) && !NOT.test(model);

// is q (frame 0) before the team of a cart at `at` that looks to yaw, or in it?
export const before = (at, yaw, q, wide = 1.1, far = 5) => { const f = aim(yaw), x = q.x - at.x, z = q.z - at.z, a = x * f.x + z * f.z, b = x * f.z - z * f.x; return a > 0.6 && a < far && Math.abs(b) < wide; };

// Many bullocks of the light model that move alike, one draw for all of them: skinned once, each set to its place by a matrix.
export class Herd {
  constructor(src, parent, n) {
    this.H = makeHorse(src); this.n = 0; this.parts = []; const all = []; this.H.o.updateMatrixWorld(true); this.H.o.traverse((c) => { if (c.isMesh) all.push(c); });
    const low = all.filter((c) => /_LOD1(_\d+)?$/.test(c.name)), use = (low.length ? low : all).filter((c) => c.material.name !== 'bullock_hair');
    for (const c of all) { c.visible = use.includes(c); c.castShadow = false; c.raycast = () => {}; if (!c.visible) continue;
      c.isInstancedMesh = true; c.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(16 * n), 16); c.instanceMatrix.setUsage(THREE.DynamicDrawUsage); c.instanceColor = c.morphTexture = null; c.count = 0; this.parts.push({ c, L: c.matrixWorld.clone(), back: c.matrixWorld.clone().invert() }); }
    this.H.o.visible = false; parent.add(this.H.o);
  }
  clear() { this.n = 0; }
  add(car, off) { for (const P of this.parts) { _m.multiplyMatrices(P.back, car).multiply(off).multiply(P.L).toArray(P.c.instanceMatrix.array, this.n * 16); } this.n++; }
  done(v, dt) { const was = this.H.o.visible; this.H.o.visible = this.n > 0; for (const P of this.parts) { P.c.count = this.n; P.c.instanceMatrix.needsUpdate = true; } if (this.n) animateHorse(this.H, v, was ? dt : 1); }          // (taken up anew: at once in the new gait)
}
const _m = new THREE.Matrix4(), goes = (v) => v >= 0.12;

export class Teams {
  constructor(sys) { this.sys = sys; this.g = sys.g; this.list = new Map(); this.src = null; }
  of(p) { return this.list.get(p) || null; }
  bullock() {
    const have = this.g.world.animals && this.g.world.animals.src && this.g.world.animals.src.get('bullock'); if (have) return Promise.resolve(have.g);
    if (!this.src) { this.src = new Promise((ok, fail) => gltfLoader().load(this.g.c.base + 'animals/bullock.glb', ok, undefined, fail)); this.src.catch(() => { this.src = null; }); }
    return this.src;
  }
  // a thing of the mission that goes on the road: its carts, each with its place, its turn and its team
  take(p) {
    const def = this.g.def || (this.sys.ctx && this.sys.ctx.def); if (this.def !== def) { this.def = def; this.go = goers(def); } const how = this.go.get(p.localId); if (!how || !p.look || p.driven) return null;
    const single = !!p.car, chariot = single && /chariot/.test(p.model), cart = isCart(p.model) && (single || plainKind(p.model).cart); if (!cart && !chariot) return null;
    const T = { p, cart, how, units: (single ? [p.look] : [...p.look.children]).map((o) => ({ o, at: p.pos.clone(), yaw: single ? o.rotation.y : this.g.state.yaw, u: 0, v: 0, room: true, ox: [] })), last: p.pos.clone(), trail: [], moved: false, hold: 0, yoked: false };
    if (!T.units.length) return null; this.list.set(p, T); this.layout(T, single ? p.look.rotation.y : this.toward(p), !single); return T;
  }
  toward(p) { const s = this.g.state, l = p.lead && p.lead.goal ? this.g.kmToF0(p.lead.goal) : null; return l && flat(l).distanceTo(flat(p.pos)) > 8 ? Math.atan2(l.x - p.pos.x, l.z - p.pos.z) : s.yaw; }
  // the first where the mission has it, turned to its way; the others behind it, each where there is room for a team
  layout(T, yaw, move) {
    const g = this.g, p = T.p, room = (q, a) => roomFor(g, q, a, 'team');
    if (!room(p.pos, yaw)) { const t = turnAt(g, p.pos, yaw, 'team'); if (t !== null) yaw = t; else if (move) { const s = parkAt(g, p.pos, yaw, 'team', 16); if (s) { this.sys.moveThing(p, s.at); yaw = s.yaw; } } }
    T.units[0].at.copy(p.pos); T.units[0].yaw = yaw; T.units[0].room = true; T.last.copy(p.pos);
    const back = [flat(p.pos)]; let at = p.pos.clone(), a = yaw;
    for (const U of T.units.slice(1)) {
      let ok = null; for (const k of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.1, -1.1]) { const q = g.onGround(at.clone().addScaledVector(aim(a + k), -GAP)); if (room(q, a + k)) { ok = [q, a + k]; break; } }
      U.room = !!ok; if (!ok) break; [at, a] = ok; U.at.copy(at); U.yaw = a; back.push(flat(at));
    }
    for (let i = back.length; i < T.units.length; i++) T.units[i].room = false;
    // the track from the last one to the first, with the metres on it
    T.trail = back.reverse().map((q) => ({ x: q.x, z: q.z, c: 0 })); T.trail.forEach((q, i) => { if (i) q.c = T.trail[i - 1].c + Math.hypot(q.x - T.trail[i - 1].x, q.z - T.trail[i - 1].z); });
    const C = T.trail[T.trail.length - 1].c; T.units.forEach((U, i) => { U.u = U.room ? Math.max(0, C - i * GAP) : -1; U.v = 0; }); this.place(T, 0, true);
  }
  point(T, u) {
    const L = T.trail; let i = L.length - 1; while (i > 1 && L[i - 1].c > u) i--; if (!i) return V(L[0].x, 0, L[0].z);
    const a = L[i - 1], b = L[i], k = Math.max(0, Math.min(1, (u - a.c) / (b.c - a.c || 1))); return V(a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k);
  }
  // does somebody stand before the team of cart i?  2: the hero, or another cart that goes first; 1: another man (asked before it takes a step: nobody is run over)
  inWay(T, i, hero) {
    const U = T.units[i]; if (before(U.at, U.yaw, hero)) return 2;
    for (const n of this.g.npcs.values()) if (!n.gone && !n.down && !n.dead && n.obj && !(this.sys.passengerOf && this.sys.passengerOf(n)) && !n.reins && Math.abs(n.pos.x - U.at.x) < 6 && Math.abs(n.pos.z - U.at.z) < 6 && before(U.at, U.yaw, n.pos, 0.95, 4.6)) return 1;
    // (two carts that both follow him: the mission's first one goes first, the other waits behind it)
    let mine = false; if (!i && T.p.escort) for (const [q, O] of this.list) if (q === T.p) mine = true; else if (q.escort && O.units.some((W) => W.room && [-0.8, 1.5, 3.2].some((a) => before(U.at, U.yaw, W.at.clone().addScaledVector(aim(W.yaw), a), 1.9, 5.4)))) return mine ? 1 : 2;
    return 0;
  }
  holds(p, hero, dt) { const T = this.list.get(p); const who = T ? this.inWay(T, 0, hero) : 0; if (!who) { if (T) T.hold = 0; return false; } T.hold += dt; return (who === 2 && !!p.escort) || T.hold < HOLD_S; }
  gap(p, gap) { return this.list.has(p) ? Math.max(gap, HERO_M) : gap; }
  // where a cart that comes with him goes to: to him; is he in a room of ours (walls, a door, a porch: scene_places.js yards; not a tent, a cave or an awning), to the free ground before
  // its door, and there it stands until he comes out: it drove in at the door after him, against a pillar of the porch.  Only a cart whose way ends in that same house goes to him still, else it never arrives
  aim(p, hero) { const at = this.door(p, hero); return at === hero ? this.beside(p, hero) : at; }
  // A cart that comes with one on foot goes beside him, the first at his right, the next at his left, where there is room: right behind him nobody saw it, and the
  // horns of its oxen stood in the picture from behind (ch03_the_new_border, ch04_the_cart_for_baka).  In a lane it goes behind him as before
  beside(p, hero) {
    const g = this.g, c = g.c && g.c.heroControls, m = c && c.mount, W = this.sys.ways; if (!p.escort || !this.list.has(p) || this.sys.vehicle || (m && (m.riding || m.driving)) || !W || !W.on || !g.state || g.state.yaw === undefined) return hero;
    const T = this.list.get(p), B = T.beside ||= { yaw: g.state.yaw, t: 0, side: 0 }, now = performance.now() / 1000, dt = Math.min(0.2, B.at ? now - B.at : 0); B.at = now;
    if ((g.state.speed || 0) > 0.4) B.yaw += THREE.MathUtils.clamp(turnBy(g.state.yaw, B.yaw), -1.2 * dt, 1.2 * dt);
    const spot = (side) => { const s = Math.sin(B.yaw), k = Math.cos(B.yaw); return hero.clone().add(new THREE.Vector3(-k * side * ASIDE_M + s * AHEAD_M, 0, s * side * ASIDE_M + k * AHEAD_M)); };
    B.t -= dt; if (B.t <= 0) { B.t = 0.6; const first = B.side || ([...this.list.keys()].filter((x) => x.escort).indexOf(p) % 2 ? -1 : 1); B.side = [first, -first].find((side) => { const q = spot(side); return W.clear(hero, q, 1.3) && W.clear(p.pos, q, 1.1); }) || 0; }
    if (!B.side) return hero; const q = spot(B.side), off = (x) => Math.hypot(p.pos.x - x.x, p.pos.z - x.z);
    return off(hero) > HERO_M + 0.1 && off(q) < HERO_M + 0.5 ? hero : g.onGround(q);          // (set down far before him after a cut road it had arrived there, 12 m off, and waited while he waited for it)
  }
  door(p, hero) {
    const g = this.g, S = g.places; if (!p.escort || !this.list.has(p) || !S || !S.outside) return hero; const q = S.outside(hero, true); if (!q) return hero;
    const c = this.sys.ctx, o = c && c.def && (c.def.stages || []).flatMap((s) => s.objectives || []).find((x) => x.id === p.escort && x.location), to = o && c.resolveLocation && c.resolveLocation(o.location), at = to && S.outside(g.kmToF0(to), true);
    return at && at.pos.distanceTo(q.pos) < 7 ? hero : q.pos;          // (the ground before one door is one place, up to 6 m to the side of it)
  }
  // every logic step, after the mission's things have moved
  update(dt) {
    const g = this.g, hero = g.heroF0(); for (const p of this.list.keys()) if (g.props.get(p.id) !== p) this.list.delete(p);
    for (const p of g.props.values()) {
      const T = this.list.get(p) || (p.teamless ? null : this.take(p)); if (!T) { p.teamless = p.teamless || !!(p.localId && this.def); continue; } if (p.obj.visible === false || p.driven) { if (p.driven && T.herds) for (const H of T.herds) H.H.o.visible = false; continue; }
      const d = flat(p.pos).sub(flat(T.last)), m = d.length(), U = T.units[0]; T.last.copy(p.pos); if (p.car && p.look.rotation.y !== U.set) U.yaw = p.look.rotation.y;          // (another has turned it: settled.js, set_down.js)
      if (m > JUMP_M) { this.layout(T, p.escort || p.lead || !p.car ? this.toward(p) : p.look.rotation.y, false); continue; }
      if (m > 1e-4) {
        T.moved = true; const e = T.trail[T.trail.length - 1], l = Math.hypot(p.pos.x - e.x, p.pos.z - e.z); if (l > 0.35) T.trail.push({ x: p.pos.x, z: p.pos.z, c: e.c + l });
        const v = Math.min(12, m / Math.max(dt, 1e-3)), t = (0.5 + v * 0.55) * dt; if (v > 0.1) U.yaw += THREE.MathUtils.clamp(turnBy(Math.atan2(d.x, d.z), U.yaw), -t, t); U.v += (v - U.v) * Math.min(1, dt * 8);
      } else U.v += -U.v * Math.min(1, dt * 8);
      U.at.copy(p.pos);
      const C = T.trail[T.trail.length - 1].c;
      for (let i = 1; i < T.units.length; i++) {
        const W = T.units[i], A = T.units[i - 1], to = Math.min(C - i * GAP, i > 1 && A.room ? A.u - KEEP : Infinity);          // (behind one that waits it waits too)
        if (!W.room) { if (to < 0.5) continue; const q = this.point(T, to), n = this.point(T, to + 2.4), a = Math.atan2(n.x - q.x, n.z - q.z); if (!roomFor(g, q, a, 'team')) continue; W.room = true; W.u = to; W.at.copy(q); W.yaw = a; continue; }
        let s = Math.min(Math.max(0, to - W.u), Math.max(2.4, U.v * 1.35) * dt); if (to - W.u > 30) s = to - W.u; if (s > 1e-4) { const who = this.inWay(T, i, hero); W.hold = who ? (W.hold || 0) + dt : 0; if (who === 2 || (who && W.hold < HOLD_S)) s = 0; }
        W.v += (s / Math.max(dt, 1e-3) - W.v) * Math.min(1, dt * 6); if (s <= 0) continue; W.u += s; W.at.copy(this.point(T, W.u)); const n = this.point(T, Math.min(C, W.u + 2.4)), t = (0.5 + W.v * 0.55) * dt;
        if (Math.hypot(n.x - W.at.x, n.z - W.at.z) > 0.3) W.yaw += THREE.MathUtils.clamp(turnBy(Math.atan2(n.x - W.at.x, n.z - W.at.z), W.yaw), -t, t);
      }
      const low = Math.min(...T.units.filter((W) => W.room).map((W) => W.u > 0 ? W.u : 0)) - 3; while (T.trail.length > 2 && T.trail[1].c < low) T.trail.shift();
      if (T.cart && !T.yoked && (T.how === true || p.escort || p.lead)) { T.yoked = true; this.bullock().then((src) => this.yoke(T, src)).catch(() => g.hub.log('no bullock model')); }
      this.place(T, dt);
    }
  }
  yoke(T, src) {
    if (this.list.get(T.p) !== T) return; const z = (H) => CHARIOT.horseZ + 0.1 - H.minZ;
    if (RQ.phone) {
      const own = (x) => { const H = makeHorse(src); H.o.traverse((c) => { if (c.isMesh) { c.castShadow = false; c.visible = !/_LOD1(_\d+)?$/.test(c.name); } }); H.o.position.set(x, 0, z(H)); H.o.visible = false; H.mixer.update(1 + x); T.units[0].o.add(H.o); return H; };
      T.near = [own(-0.56), own(0.56)]; T.herds = [0, 1].map(() => new Herd(src, T.units[0].o.parent, T.units.length * 2));
      const off = [-0.56, 0.56].map((x) => new THREE.Matrix4().makeTranslation(x, 0, z(T.near[0]))); for (const U of T.units) U.ox = off; return;
    }
    for (const U of T.units) for (const x of [-0.56, 0.56]) {
      const H = makeHorse(src), lod = [[], []]; H.o.traverse((c) => { if (c.isMesh) lod[/_LOD1(_\d+)?$/.test(c.name) ? 1 : 0].push(c); }); if (!lod[1].length) lod[1] = lod[0]; if (RQ.phone) for (const c of [...lod[0], ...lod[1]]) c.castShadow = false; H.lod = lod; H.full = null;
      H.o.position.set(x, 0, z(H)); H.mixer.update(Math.abs(Math.sin(T.units.indexOf(U) * 5.1 + x * 3)) * 2); U.o.add(H.o); U.ox.push(H);
    }
  }
  // each cart to its place on the ground, its wheels and its team
  place(T, dt, still) {
    const g = this.g, p = T.p, cam = g.c.camera ? g.c.camera.position : null, base = p.obj.position, inner = p.car ? null : p.look.position; let full = 1; const C = g.c.camera, wide = cam ? Math.tan((C.fov || 60) * Math.PI / 360) * Math.hypot(1, C.aspect || 2.2) : 0; if (cam) C.getWorldDirection(_d); const low = []; let own = null;
    for (const U of T.units) {
      const s = g.sceneOf(U.at), far = cam ? s.distanceTo(cam) : 0, seen = far < FAR_M && (far < 14 || !cam || inPicture(s, cam, far, wide));          // (a team outside the picture is not drawn: beasts with bones are never sorted out by themselves)
      U.o.visible = U.room; if (!U.room) continue;
      const y = g.onGround(U.at.clone()).y, f = aim(U.yaw), y1 = g.onGround(U.at.clone().addScaledVector(f, 3)).y; U.at.y = y;
      U.o.position.copy(U.at).sub(base); if (inner) U.o.position.sub(inner); U.o.rotation.order = 'YXZ'; U.set = U.o.rotation.y = U.yaw; U.tip = (U.tip || 0) + (-THREE.MathUtils.clamp(Math.atan2(y1 - y, 3), -0.22, 0.22) - (U.tip || 0)) * (still ? 1 : Math.min(1, dt * 5)); U.o.rotation.x = U.tip;
      if (still) continue; const car = U.o.userData.car; if (car && car.wheels) car.wheels.rotation.x += U.v * dt / CHARIOT.wheelR; const v = U.v < 0.12 ? 0 : U.v;
      if (car && far < FAR_M) for (const H of car.horses) animateHorse(H, v, dt);
      if (!U.ox.length) continue; const near = far < NEAR_M && full-- > 0; if (T.herds) { if (near && seen) own = U; else if (seen) low.push(U); continue; }
      for (const H of U.ox) { H.o.visible = seen; const how = near ? 2 : far < NEAR_M ? 1 : 0; if (H.full !== how) { H.full = how; for (const c of H.lod[1]) c.visible = !near && ((how > 0 && !RQ.phone) || c.material.name !== 'bullock_hair'); for (const c of H.lod[0]) c.visible = near || H.lod[1] === H.lod[0]; }          // (the tuft of the tail is a draw of its own: a column of six was 24)
      if (far < 60) animateHorse(H, v, dt); }
    }
    if (still || !T.herds) return; const gait = (U) => (goes(U.v) ? U.v : 0);
    for (const H of T.near) { H.o.visible = !!own; if (!own) continue; if (H.o.parent !== own.o) own.o.add(H.o); animateHorse(H, gait(own), dt); }
    // those that do what the first of them does, and the others
    const [A, B] = T.herds, first = low.length && goes(low[0].v); let other = null; A.clear(); B.clear();
    for (const U of low) { const same = goes(U.v) === first; if (!same) other = U; U.o.updateMatrix(); for (const m of U.ox) (same ? A : B).add(U.o.matrix, m); } A.done(low.length ? gait(low[0]) : 0, dt); B.done(other ? gait(other) : 0, dt);
  }
  // the bodies on the ground, for solid_bodies.js: { at (frame 0), yaw, o }
  bodies(p) { const T = this.list.get(p); return T ? T.units.filter((U) => U.room) : null; }
}
