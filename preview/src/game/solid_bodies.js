// Every body near the hero, behind one face, for the two things that look at all of them at once: the separation
// step that keeps bodies out of each other (solid.js) and the test's overlap detector (solid_probe.js).
//   hero, the mission's people (game.npcs), the walker's and the town's people (main.js npcs), the hero's horse and
//   chariot, other people's horses and carts (player/rides.js), a mission's standing chariot or cart, the animals,
//   the people of the street and of the market with the beasts they lead (city_life.js, city_market.js).
// A body is a capsule: a standing person an upright one, a horse or a chariot one along its length, a fallen person
// one from his head to his feet (from the bones, where they really are).  Positions are scene positions.
// And the one list of deliberate contact (EXEMPT): pairs that touch on purpose and are left alone.
import * as THREE from 'three';

export const R_PERSON = 0.24;            // half a person's width at the shoulders (m)
export const R_FALLEN = 0.2;             // a lying body's half thickness
// along the body (metres behind / ahead of its origin), half width, the height of its middle
export const SHAPE = {
  horse: { back: -0.75, front: 1.1, r: 0.32, mid: 1.0 },
  chariot: { back: -0.8, front: 3.3, r: 0.72, mid: 0.9 },
  cart: { back: -0.8, front: 2.4, r: 0.7, mid: 0.8 },
  oxcart: { back: -0.7, front: 3.2, r: 0.8, mid: 0.8 },             // with its two bullocks in the yoke (teams.js)
  elephant: { back: -0.9, front: 0.95, r: 0.8, mid: 1.5 },          // elephant_rules.js BODY
};

const LED = { cow: { back: -0.75, front: 0.8, r: 0.32, mid: 0.9 }, goat: { back: -0.35, front: 0.4, r: 0.18, mid: 0.45 } };          // (on a rope: city_life.js)
const STILLS = 16;                       // so far round him the market's still people are bodies (m)

// Deliberate contact: who may touch whom, and why.  Everything else that overlaps is a fault.
export const EXEMPT = {
  riding: 'the hero on his horse, or driving his chariot: he sits on it',
  passenger: 'a passenger of the chariot the hero drives: he stands on its floor',
  rider: 'a townsman on his own horse or cart (player/rides.js), a race rival on his chariot',
  mounting: 'the 0.45 s swing into or out of the saddle',
  takedown: 'the choke / silent kill: the man is held in the hero\'s arms',
  team: 'a chariot and its own horses, a cart and its ox',
  touch: 'an act of touch the story asks for: an embrace, touching the feet, a hold (acting.js marks it n.contact)',
  seated: 'a person sitting on a seat, a platform or a bed (person / prop only)',
  keeper: 'a stall keeper standing in his own stall (person / prop only); the elephant\'s keeper at his shoulder',
  herd: 'animals of one herd crowd together (wild.js keeps them apart in its own way)',
  hidden: 'a body not drawn: gone indoors, despawned, not loaded yet',
  review: 'the review fly mode (the ` key): the hero passes through everything',
};

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// c: { state, hero, world, game(), ctl(), npcs() }
export function listBodies(c, range = 45, out = []) {
  out.length = 0;
  const s = c.state, g = c.game(), h = c.ctl(), hp = s.pos, r2 = range * range;
  const near = (p) => (p.x - hp.x) ** 2 + (p.z - hp.z) ** 2 < r2;
  const m = h && h.mount; const seated = !!(m && (m.riding || m.driving)) || !!(g && g.sys && (g.sys.vehicle || (g.sys.boat && g.sys.boat.aboard)));          // (in the boat he rows too: whoever sat with him pushed him out of it, down on the river's bed)
  out.push({ id: 'hero', kind: 'hero', name: 'hero', pos: hp.clone(), yaw: s.yaw, h: (c.hero.rig && c.hero.rig.height) || 1.75, r: R_PERSON, state: h && h.acts && h.acts.busy && (h.acts.busy.kind === 'sit' || h.acts.busy.ground) ? 'sit' : 'stand',        // (on a cot, a stool, the ground: he is where he sat down)
    obj: c.hero.obj, rig: c.hero.rig, ref: s, seated, fly: !!s.fast, air: !!(h && h.moves && (h.moves.air || h.moves.swim || h.moves.action || Math.abs(h.moves.vy || 0) > 0.01)) || Math.abs(s.vy || 0) > 0.01,       // a jump, a vault, a drop off a step, the water
    held: h && h.acts && h.acts.busy && h.acts.busy.kind === 'takedown' ? h.acts.busy.a.ref : null, transit: !!(m && m.transit) || !!(h && h.elephants && h.elephants.climb),
    moving: s.speed > 0.2,
    acts: !!(h && h.acts && h.acts.busy && h.acts.busy.kind !== 'sit'),
    robot: !!(g && g.autopilot && g.autopilot.on) });        // the tests' mission robot walks him in straight lines, through houses
  // townsmen in the saddle or on the cart's seat (player/rides.js): they sit, they do not stand
  let riders = null; if (h && h.rides) for (const R of h.rides.list) if (R.owner && (R.os === 'ride' || R.os === 'drive')) (riders || (riders = new Set())).add(R.owner);
  if (g) {
    for (const n of g.npcs.values()) {
      if (n.gone || !n.obj) continue;
      _v.copy(n.pos).add(g.root.position); if (!near(_v)) continue;
      const down = !!(n.dead || (n.down && !n.fled));          // (who got away counts as beaten, and runs on: nobody lays him flat)
      out.push({ id: 'mission:' + n.id, kind: 'mission', name: n.npcId || n.localId || n.id, pos: _v.clone(), yaw: n.yaw, h: n.height || 1.75, r: R_PERSON, state: down ? 'down' : n.sitting ? 'sit' : 'stand',
        obj: n.obj, rig: n.rig, ref: n, loaded: !!n.loaded, hiddenBody: !n.loaded || n.obj.visible === false || !!n.borne,
        seated: !!(g.sys.passengerOf && g.sys.passengerOf(n)) || !!n.raceCar || !!n.reins || !!n.mounted || !!n.rideOn || !!n.inBoat || !!(n.folk && n.folk.G.boat) || !!(riders && riders.has(n)), heldDown: !!n.heldDown, touch: n.contact || null, moving: n.speed > 0.2, foe: !down && g.sys.isFoe(n), fighting: !down && n.task === 'fight_player', flees: !down && n.task === 'flee' && n.speed > 0.2, companion: !down && (!!n.escort || n.task === 'follow_player' || n.task === 'walk_with_player'),
        atStall: typeof n.localId === 'string' && n.localId.startsWith('econ_') });
      // a race rival's chariot (prop_looks.js rideRival) is a body of its own: two teams drove through each other
      if (n.raceCar && n.obj.visible !== false) out.push({ id: 'car:' + n.id, kind: 'chariot', name: 'the chariot of ' + (n.npcId || n.localId || n.id), pos: _v.clone(), yaw: n.yaw || 0, shape: SHAPE.chariot, state: 'mount', obj: n.raceCar, ref: n.raceCar, owner: n, ownerOn: true, fixed: true });
    }
    if (g.sys.companies) g.sys.companies.bodies(near, out, g.root.position);          // (the still people round one of a crowd: company.js)
    if (g.places && g.places.bodies) g.places.bodies(Math.min(range, STILLS), hp, out);          // (those who watch in a dressed place: scene_places.js)
    for (const p of g.props.values()) {
      // the carts of a mission on the road, one or a column: each with its team
      const U = p.obj && p.obj.visible !== false && !p.driven && g.sys.teams ? g.sys.teams.bodies(p) : null;
      if (U && !/chariot/.test(p.model)) { U.forEach((u, i) => { _v.copy(u.at).add(g.root.position); if (near(_v)) out.push({ id: `prop:${p.id}:${i}`, kind: 'cart', name: p.model, pos: _v.clone(), yaw: u.yaw, shape: u.ox.length ? SHAPE.oxcart : SHAPE.cart, state: 'mount', obj: u.o, ref: p, fixed: true }); }); continue; }
      // a mission's standing chariot or cart (prop_looks.js); every other thing (a jar, a pin, a pyre) is no body
      if (!p.look || !p.obj || p.obj.visible === false || !/chariot|cart/.test(p.model) || /broken|wheel|sunk|_x\d|column|group|caravan|carter|bound|torch|_\d+$/.test(p.model)) continue;
      p.look.getWorldPosition(_v); if (!near(_v)) continue;
      const cart = !/chariot/.test(p.model);
      out.push({ id: 'prop:' + p.id, kind: cart ? 'cart' : 'chariot', name: p.model, pos: _v.clone(), yaw: p.look.rotation.y, shape: cart ? SHAPE.cart : SHAPE.chariot, state: 'mount', obj: p.look, ref: p, fixed: true });
    }
  }
  for (const n of c.npcs()) {
    if (!n.obj) continue;
    n.obj.getWorldPosition(_v); if (!near(_v)) continue;
    const down = !!(n.down || n.dead);
    out.push({ id: 'walker:' + (n.c && n.c.id), kind: 'walker', name: (n.c && (n.c.short || n.c.id)) || 'someone', pos: _v.clone(), yaw: n.obj.rotation.y, h: (n.rig && n.rig.height) || 1.75, r: R_PERSON,
      state: down ? 'down' : n.sitting ? 'sit' : 'stand', obj: n.obj, rig: n.rig, ref: n, hiddenBody: !!n.away || n.obj.visible === false, heldDown: !!n.heldDown, touch: n.contact || null, moving: !!(n.tl && n.tl.walking),
      atStall: !!(n.tl && n.tl.mode === 'stay' && (n.tl.kind === 'stall' || n.tl.kind === 'door')) });
  }
  // the living street (city_life.js): it was in no list, so a man of the story, a foe or a horse went through its people and no
  // test saw it (and under a test's browser the street is empty: ?city= fills it).  Who has his place there (on a seat, at his
  // work, behind his goods) stays; the others give way like any townsman.  The still ones of the market are bodies, too
  const C = g && g.city;
  if (C && C.on) {
    for (const n of C.live) {
      if (!n.obj) continue; n.obj.getWorldPosition(_v); if (!near(_v)) continue; const down = !!(n.down || n.dead), t = n.tl;
      out.push({ id: 'walker:' + n.c.id, kind: 'walker', name: n.role || n.c.id, pos: _v.clone(), yaw: n.obj.rotation.y, h: (n.rig && n.rig.height) || 1.75, r: R_PERSON, state: down ? 'down' : n.sitting || n.squat ? 'sit' : 'stand', obj: n.obj, rig: n.rig, ref: n,
        hiddenBody: !!n.away || n.obj.visible === false, heldDown: !!n.heldDown, touch: null, city: true, moving: !!(t && t.walking && t.v > 0.2), fixed: !down && (!!n.still || !!(t && t.post && t.fixed && t.mode === 'post')), atStall: !!(t && t.post) });
    }
    C.beasts.forEach((b, i) => { if (near(b.pos)) out.push({ id: 'led:' + i, kind: 'animal', name: 'a led ' + b.id, pos: b.pos.clone(), yaw: b.yaw, shape: LED[b.id] || LED.goat, state: 'mount', obj: null, skin: b.a.o, ref: b, fixed: true }); });
    if (C.folk && C.folk.bodies) C.folk.bodies(Math.min(range, STILLS), out);
  }
  if (m) {
    if (m.horse && m.horse.H && m.horse.H.o.visible !== false && near(m.horse.pos)) out.push({ id: 'horse', kind: 'horse', name: 'the hero\'s horse', pos: m.horse.pos.clone(), yaw: m.horse.yaw, shape: SHAPE.horse, state: 'mount', obj: m.horse.H.o, skin: m.horse.H.o, ref: m.horse, ridden: m.riding, own: true });
    if (m.chariot && m.chariot.C && m.chariot.C.g.visible !== false && near(m.chariot.pos)) out.push({ id: 'chariot', kind: 'chariot', name: 'the hero\'s chariot', pos: m.chariot.pos.clone(), yaw: m.chariot.yaw, shape: SHAPE.chariot, state: 'mount', obj: m.chariot.C.g, ref: m.chariot, ridden: m.driving, own: true });
  }
  if (h && h.rides) for (const R of h.rides.list) {
    const x = R.x; if (!x || !x.pos || !near(x.pos) || R.taken) continue;
    const cart = R.kind === 'cart';
    out.push({ id: 'ride:' + R.id, kind: cart ? 'cart' : 'horse', name: cart ? 'a carter\'s cart' : 'a townsman\'s horse', pos: x.pos.clone(), yaw: x.yaw, shape: cart ? SHAPE.cart : SHAPE.horse, state: 'mount', obj: null, skin: !cart && x.H ? x.H.o : null, ref: x,
      owner: R.owner || null, ownerOn: R.os === 'ride' || R.os === 'drive' });
  }
  // the elephant to ride (player/elephant.js; ridden, his record is mount.horse and the hero sits: exempt as riding)
  const el = h && h.elephants && h.elephants.E;
  if (el && el.x && el.x.pos && el.B && el.B.o && el.B.o.visible !== false && near(el.x.pos)) out.push({ id: 'elephant', kind: 'elephant', name: 'the elephant', pos: el.x.pos.clone(), yaw: el.x.yaw || 0, shape: SHAPE.elephant, state: 'mount', obj: el.B.o, ref: el.x, own: true, ridden: !!h.elephants.on, keeper: el.keeper || null, fixed: true });
  // the herds of the open land (wild.js; main.js hangs them on world.wild): each grown animal that is solid
  const wd = c.world.wild;
  if (wd && wd.herds && wd.group && wd.group.visible) { const ox = wd.env.ox(), oz = wd.env.oz();
    for (const H of wd.herds) { if (H.asleep || !H.shown) continue; for (const a of H.m) {
      if (!a.S || !a.S.solid || a.dead || a.flying) continue; _v.set(a.x - ox, 0, a.z - oz); if (!near(_v)) continue; _v.y = c.world.heightAt(_v, false) ?? hp.y;
      const L = Math.max(0, a.S.len - a.S.r);
      out.push({ id: 'wild:' + a.id, kind: 'animal', name: a.S.id || H.kind || 'wild animal', pos: _v.clone(), yaw: a.yaw, shape: { back: -L, front: L, r: a.S.r, mid: Math.max(a.S.r, (a.S.h || 1.2) * 0.6) }, state: 'mount', obj: null, ref: a, fixed: true, herd: H });
    } } }
  const an = c.world.animals;
  if (an && an.live) for (const [key, a] of an.live) {
    if (!a.o.visible || !near(a.o.position)) continue;
    out.push({ id: 'animal:' + key, kind: 'animal', name: a.id, pos: a.o.position.clone(), yaw: a.o.rotation.y, shape: animalShape(a), state: 'mount', obj: a.o, skin: a.o, ref: a, fixed: true });
  }
  return out;
}

// A prop's footprint in its own frame: the box of its model between knee and head height (once per model); null: no model.
const FOOT = new Map();
export function footprint(world, id) {
  if (FOOT.has(id)) return FOOT.get(id);
  const md = world.props && world.props.models && world.props.models.get(id); if (!md) return null;          // (not loaded yet: asked again)
  const b = new THREE.Box3(), p = new THREE.Vector3();
  for (const { im, local } of md.lod[0]) { const a = im.geometry.attributes.position; for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(local); if (p.y > 0.35 && p.y < 1.5) b.expandByPoint(p); } }
  const box = b.isEmpty() ? null : { x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z };
  FOOT.set(id, box); return box;
}
// How deep a circle of radius r is in a prop's footprint (m, 0 = outside), and the level way out of it (tile
// coordinates: x east, y north) in out.  dx, dy: the circle's centre from the prop's own point; rot: the prop's turn.
export function boxDepth(f, dx, dy, rot, r, out) {
  const cs = Math.cos(rot), sn = Math.sin(rot); const wx = dx, wz = -dy;
  const px = wx * cs - wz * sn, pz = wx * sn + wz * cs;          // in the prop's frame (three.js x, z)
  const ax = px + r - f.x0, bx = f.x1 - (px - r), az = pz + r - f.z0, bz = f.z1 - (pz - r);
  const ix = Math.min(ax, bx), iz = Math.min(az, bz); if (!(ix > 0 && iz > 0)) return 0;
  if (out) {
    let ox = 0, oz = 0; if (ix < iz) ox = ax < bx ? -ix : ix; else oz = az < bz ? -iz : iz;
    const X = ox * cs + oz * sn, Z = -ox * sn + oz * cs; out.x = X; out.y = -Z;          // back to the tile's frame
  }
  return Math.min(ix, iz);
}

// an animal's capsule from its model's box (once per kind)
const ANIMAL = new Map();
function animalShape(a) {
  let s = ANIMAL.get(a.id); if (s) return s;
  const rot = a.o.rotation.clone(), pos = a.o.position.clone(); a.o.rotation.set(0, 0, 0); a.o.position.set(0, 0, 0); a.o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(a.o); a.o.rotation.copy(rot); a.o.position.copy(pos); a.o.updateMatrixWorld(true);
  const w = Math.max(0.1, (b.max.x - b.min.x) * 0.35), top = Math.max(0.2, b.max.y);
  s = { back: b.min.z * 0.8 + w, front: b.max.z * 0.8 - w, r: Math.min(w, 0.45), mid: Math.max(w, top * 0.6) };
  if (s.front < s.back) s.front = s.back = (b.min.z + b.max.z) / 2;
  ANIMAL.set(a.id, s); return s;
}

// The capsule of a body: { a, b (scene points of its middle line), r }.  A fallen person from his bones.
export function capsule(body, out = {}) {
  const a = out.a || (out.a = V()), b = out.b || (out.b = V());
  if (body.shape) {
    const sh = body.shape, fx = Math.sin(body.yaw), fz = Math.cos(body.yaw);
    a.set(body.pos.x + fx * sh.back, body.pos.y + sh.mid, body.pos.z + fz * sh.back); b.set(body.pos.x + fx * sh.front, body.pos.y + sh.mid, body.pos.z + fz * sh.front);
    out.r = sh.r; return out;
  }
  if (body.state === 'down') {
    const bones = body.rig && body.rig.bones;
    const head = bones && bones['DEF-spine.006'], fl = bones && bones['DEF-foot.L'], fr = bones && bones['DEF-foot.R'];
    if (head && fl && fr && body.obj.parent) {
      body.obj.updateWorldMatrix(true, true);
      head.getWorldPosition(a); fl.getWorldPosition(b); fr.getWorldPosition(_w); b.add(_w).multiplyScalar(0.5);
      // the head bone sits at the neck: the capsule's end is the crown, a little further along
      _w.copy(a).sub(b); const len = _w.length(); if (len > 1e-3) a.addScaledVector(_w, 0.1 / len);
    } else {
      // no skeleton (a stand-in capsule): the object's own up axis, wherever it was turned to
      body.obj.updateWorldMatrix(true, false); _m.copy(body.obj.matrixWorld);
      b.set(0, 0.1, 0).applyMatrix4(_m); a.set(0, body.h - 0.1, 0).applyMatrix4(_m);
    }
    out.r = R_FALLEN; return out;
  }
  const top = body.state === 'sit' ? body.h * 0.6 : body.h;
  a.set(body.pos.x, body.pos.y + body.r, body.pos.z); b.set(body.pos.x, body.pos.y + Math.max(body.r, top - body.r), body.pos.z);
  out.r = body.r; return out;
}

// nearest distance between the segments p1-q1 and p2-q2 (Ericson, Real-Time Collision Detection 5.1.9); c1, c2: the points
const _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _r = new THREE.Vector3();
export function segDist(p1, q1, p2, q2, c1 = _v, c2 = _w) {
  _d1.copy(q1).sub(p1); _d2.copy(q2).sub(p2); _r.copy(p1).sub(p2);
  const a = _d1.dot(_d1), e = _d2.dot(_d2), f = _d2.dot(_r); let s, t;
  if (a <= 1e-9 && e <= 1e-9) { s = t = 0; }
  else if (a <= 1e-9) { s = 0; t = THREE.MathUtils.clamp(f / e, 0, 1); }
  else {
    const cc = _d1.dot(_r);
    if (e <= 1e-9) { t = 0; s = THREE.MathUtils.clamp(-cc / a, 0, 1); }
    else {
      const b = _d1.dot(_d2), den = a * e - b * b;
      s = den > 1e-9 ? THREE.MathUtils.clamp((b * f - cc * e) / den, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = THREE.MathUtils.clamp(-cc / a, 0, 1); } else if (t > 1) { t = 1; s = THREE.MathUtils.clamp((b - cc) / a, 0, 1); }
    }
  }
  c1.copy(p1).addScaledVector(_d1, s); c2.copy(p2).addScaledVector(_d2, t);
  return c1.distanceTo(c2);
}

// Why two bodies may touch (a key of EXEMPT), or null: then an overlap of the two is a fault.
export function exemptPair(a, b) {
  if (a.hiddenBody || b.hiddenBody) return 'hidden';
  if (a.fly || b.fly) return 'review';
  for (const [x, y] of [[a, b], [b, a]]) {
    if (x.kind === 'hero') {
      if (x.seated) return y.kind === 'mission' && y.seated ? 'passenger' : 'riding';     // he is drawn on the mount: the mount's body stands for both
      if (x.transit && y.own) return 'mounting';
      if (x.held && x.held === y.ref) return 'takedown';
    }
    if (x.heldDown && y.kind === 'hero') return 'takedown';
    if (x.touch && (x.touch.with === 'hero' ? y.kind === 'hero' : !!y.ref && y.ref.id === x.touch.with)) return 'touch';
    if (x.seated && x.kind === 'mission') return y.kind === 'chariot' || y.kind === 'cart' || y.kind === 'hero' || y.seated ? 'passenger' : 'rider';
    if (x.owner && x.ownerOn && y.ref === x.owner) return 'rider';
    if (x.kind === 'elephant' && x.keeper && y.ref === x.keeper) return 'keeper';          // the mahavata stands at his elephant's shoulder
    if (x.herd && y.herd === x.herd) return 'herd';
  }
  return null;
}
