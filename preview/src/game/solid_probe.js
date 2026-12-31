// The overlap detector of the tests (test_solid.mjs): never made in play (window.__preview.solidProbe() makes it).
// Each sample (a drawn frame, or one logic step of the autopilot) it measures every body near the hero against every
// other body, the walls, the tree trunks and the solid props, the ground under it, and the camera, and keeps a report
// for each overlap: who, where, how deep (cm), how long (s), the mission and its stage.
//   body / body     capsules (solid_bodies.js): two standing people, a person and a fallen one (from his bones), a
//                   person and a horse, a chariot, a cart or an animal; depth = the two radii - the distance of the lines
//   body / wall     rays from the body's line outward at three heights (0.75, 1.15, 1.55 m: above what he steps onto)
//                   against the tile colliders, both faces: depth = radius - distance; a line that starts inside a
//                   solid (a back face first, most ways round) counts as inside by its radius and more
//   fallen / wall   the same rays from five points along the lying body, and one along it (a wall between head and feet)
//   body / tree, prop   the trunk's circle; a prop's footprint (the box of its model between knee and head height)
//   ground          feet more than 8 cm over or under the floor (a fallen body: its lowest and highest point)
//   camera          inside a solid (a back face first towards the hero), under the ground, or within 25 cm of a head
// Deliberate contact is left out through solid_bodies.js exemptPair (the list EXEMPT) and counted apart.
import * as THREE from 'three';
import { listBodies, capsule, segDist, exemptPair, EXEMPT, R_PERSON, footprint, boxDepth } from './solid_bodies.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HEIGHTS = [0.75, 1.15, 1.55];
const DIRS = Array.from({ length: 16 }, (_, i) => V(Math.sin(i * Math.PI / 8), 0, Math.cos(i * Math.PI / 8)));       // sixteen ways round: a post 20 cm wide is not missed
const MIN_CM = 2;                     // shallower than this is touching, not overlapping
const GAP_S = 0.35;                   // an overlap not seen for this long has ended
const JUMP_M = 1.5;                       // further than this in one sample: put there, not driven
const DS = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
// solid props a person does not stand in, and the ones he may sit on or keep (exempt for those)
const SOLID = /^(well|shrine|cart_|stall_|straw_heap|fodder_trough|water_trough|chicken_coop|charpai|fence_|firewood_stack|dung_wall|sacks|tree_platform|storage_jar|grindstone|weapon_rack|archery_target)/;
const SEAT = /^(charpai|tree_platform|stool|well|shrine)/;
const TRUNK = (size) => 0.225 * (size || 1);

export class SolidProbe {
  // c: { state, hero, world, camera, game(), ctl(), npcs() }
  constructor(c) {
    this.c = c; this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this.open = new Map(); this.done = []; this.t = 0; this.samples = 0; this.on = false; this.exempt = {}; this.ms = 0;
    this.twins = new WeakMap(); this.foot = new Map(); this.bodies = []; this.range = 40;
  }
  // every frame (main.js): the game's own clock for the tests, and a sample while the detector is on
  tick(dt) { this.clock = (this.clock || 0) + dt; if (this.on) this.sample(dt); }
  start() { this.on = true; return this; }
  stop() { this.on = false; this.close(true); return this; }
  reset() { this.open.clear(); this.done = []; this.t = 0; this.samples = 0; this.exempt = {}; this.ms = 0; }

  // ---------------------------------------------------------------- the solids
  // both faces of a tile's collider (the game's own rays see front faces only: from inside a wall they see nothing)
  twin(col) { let m = this.twins.get(col); if (!m || m.geometry !== col.geometry) { m = new THREE.Mesh(col.geometry, DS); m.matrixAutoUpdate = false; this.twins.set(col, m); } m.matrixWorld = col.matrixWorld; return m; }
  colliders(p, pad = 6) {
    const out = []; const w = this.c.world;
    for (const e of w.tiles.values()) {
      if (!e.collider) continue; const g = e.group.position;
      if (p.x < g.x - pad || p.x > g.x + 1000 + pad || p.z > g.z + pad || p.z < g.z - 1000 - pad) continue;
      out.push(this.twin(e.collider));
    }
    return out;
  }
  // the nearest face from o along d within far: { t, back (a back face: the ray comes from inside) } or null
  cast(cols, o, d, far) {
    this.ray.set(o, d); this.ray.far = far; let best = null;
    for (const m of cols) { const h = this.ray.intersectObject(m, false)[0]; if (h && (!best || h.distance < best.distance)) best = h; }
    if (!best) return null;
    const n = best.face.normal.clone().transformDirection(best.object.matrixWorld);
    return { t: best.distance, back: n.dot(d) > 0 };
  }
  // how deep a circle of radius r about the point o (scene, at the height to test) is in a wall: cm, 0 = clear
  wallDepth(cols, o, r) {
    let deep = 0, backs = 0, fronts = 0, nearBack = 1e9;
    for (const d of DIRS) {
      const h = this.cast(cols, o, d, 3); if (!h) continue;
      if (h.back) { backs++; nearBack = Math.min(nearBack, h.t); } else fronts++;
      if (h.t < r) deep = Math.max(deep, r - h.t);
    }
    if (backs >= 5 && backs > 2 * fronts) deep = Math.max(deep, r + Math.min(nearBack, 1));        // back faces nearly all round him: inside a solid, by his radius and the way out
    return deep * 100;
  }
  // the floor under a point: the highest face not more than 0.65 m over y (what a walker steps onto), ground and solids
  floorAt(p, y) {
    const w = this.c.world; const km = w.toWorldKm(p); const e = w.tileAt(km.x, km.y); if (!e) return null;
    this.ray.set(V(p.x, y + 0.65, p.z), V(0, -1, 0)); this.ray.far = 60;
    // (a house near a tile's edge belongs to the tile next door, and a room of the story has a level floor of its own over the land, scene_places.js lift: Bhima in the
    // assembly hall "stood 175 cm over the ground".  Not g.ground(): that is what sets people down, and nobody is to be asked about himself)
    const near = [...w.tiles.values()].filter((t) => t !== e && t.collider && t.group && p.x > t.group.position.x - 6 && p.x < t.group.position.x + 1006 && p.z < t.group.position.z + 6 && p.z > t.group.position.z - 1006).map((t) => t.collider);
    const h = this.ray.intersectObjects([e.ground, e.collider, ...near].filter(Boolean), false)[0], f = h ? h.point.y : w.heightAt(p, false), G = this.c.game && this.c.game(), S = G && G.places;
    return f !== null && S && S.lift && G.root ? f + S.lift(p.clone().sub(G.root.position), f) : f;
  }
  footprint(id) { return footprint(this.c.world, id); }
  // trunks and props near a body: the deepest one, { cm, what }
  solidDepth(body, r) {
    const w = this.c.world, p = body.pos; const km = w.toWorldKm(p); const e = w.tileAt(km.x, km.y); if (!e) return null;
    const lx = p.x - e.group.position.x, ly = -(p.z - e.group.position.z); let best = null;
    const take = (cm, what) => { if (cm > MIN_CM && (!best || cm > best.cm)) best = { cm, what }; };
    for (const t of e.place.trees || []) {
      const dx = t.pos[0] - lx, dy = t.pos[1] - ly; if (Math.abs(dx) > 2 || Math.abs(dy) > 2) continue;
      take((TRUNK(t.size) + r - Math.hypot(dx, dy)) * 100, 'tree');
    }
    for (const s of e.place.dressSolids || []) { const d = Math.hypot(s.x - lx, s.y - ly); take((Math.min(s.r, 0.6) * 0.8 + r - d) * 100, 'solid'); }
    for (const l of e.place.life || []) {
      if (l.type !== 'prop' || !SOLID.test(l.id)) continue;
      const dx = lx - l.pos[0], dy = ly - l.pos[1]; if (Math.abs(dx) > 5 || Math.abs(dy) > 5) continue;
      if (body.state === 'sit' && SEAT.test(l.id)) { this.exempt.seated = (this.exempt.seated || 0) + 1; continue; }
      if (body.atStall && /^stall_/.test(l.id)) { this.exempt.keeper = (this.exempt.keeper || 0) + 1; continue; }
      const f = this.footprint(l.id); if (!f) continue;
      take(boxDepth(f, dx, dy, l.rot || 0, r) * 100, l.id);
    }
    return best;
  }

  // ---------------------------------------------------------------- one sample
  where(p) { const km = this.c.world.toWorldKm(p); return { x_km: +km.x.toFixed(4), y_km: +km.y.toFixed(4), y: +p.y.toFixed(2) }; }
  stage() { const g = this.c.game(); const ctx = g && g.runner && g.runner.ctx; return ctx ? { mission: (g.def && g.def.id) || null, stage: ctx.stageId || null, cine: !!g.cine } : { mission: null, stage: null, cine: !!(g && g.cine) }; }
  note(type, a, b, cm, at, extra) {
    if (!(cm > MIN_CM)) return;
    const key = type + '|' + a + '|' + b; let o = this.open.get(key);
    if (!o) { o = { type, a, b, cm: 0, s: 0, from: +this.t.toFixed(2), ...this.stage() }; this.open.set(key, o); }
    o.seen = this.t; o.s += this.dt;
    if (cm > o.cm) { o.cm = Math.round(cm * 10) / 10; o.where = this.where(at); if (extra) Object.assign(o, extra); }
  }
  close(all = false) { for (const [k, o] of this.open) if (all || this.t - o.seen > GAP_S) { this.open.delete(k); delete o.seen; o.s = +o.s.toFixed(2); this.done.push(o); } }

  // dt: the game time this sample stands for
  sample(dt = 1 / 60) {
    const t0 = performance.now(); this.dt = dt; this.t += dt; this.samples++;
    // the picture is black (a stage that begins in the dark: dark.js; a road being cut): what is set down in it is put right before anybody sees it
    const D = this.c.game && this.c.game(); if (D && ((D.stageFade && D.stageFade.black) || (D.sys && D.sys.dark && D.sys.dark.t > 0.3))) { this.exempt.dark = (this.exempt.dark || 0) + 1; this.carAt = null; return; }
    const list = listBodies(this.c, this.range, this.bodies); const caps = list.map((b) => capsule(b, {}));
    // the mission robot puts himself, and his chariot or horse with him, where he wants to be (autopilot_walk.js put), on a man too:
    // no player can.  For a second and a half after that (who stood there is eased out) what it touches is the robot's; so it is
    // when it is somewhere else all at once (JUMP_M: a scene, a checkpoint).  Between, he drives by the player's own drive: the game's
    const G = this.c.game && this.c.game(), F = G && G.autopilot && G.autopilot.feet, puts = F ? F.puts || 0 : 0;
    const car = list[0] && list[0].robot ? list.find((b) => b.own) : null, at = car && car.pos, p0 = this.carAt;
    if (at && (!p0 || (at.x - p0.x) ** 2 + (at.z - p0.z) ** 2 > JUMP_M ** 2 || puts !== this.puts)) this.carMoved = this.t; this.puts = puts; this.carAt = at ? at.clone() : null;
    const robots = at && this.t - (this.carMoved ?? -9) < 1.5 ? car : null;
    const c1 = V(), c2 = V();
    for (let i = 0; i < list.length; i++) {
      const A = list[i], ca = caps[i];
      for (let j = i + 1; j < list.length; j++) {
        const B = list[j], cb = caps[j];
        if (A.fixed && B.fixed) continue;                       // two things nobody moves (an animal and a parked cart)
        const reach = ca.r + cb.r + 4; if (Math.abs(A.pos.x - B.pos.x) > reach || Math.abs(A.pos.z - B.pos.z) > reach) continue;
        const d = segDist(ca.a, ca.b, cb.a, cb.b, c1, c2); const cm = (ca.r + cb.r - d) * 100; if (cm <= MIN_CM) continue;
        const why = exemptPair(A, B) || (robots && (A === robots || B === robots) ? 'robots mount' : null); if (why) { this.exempt[why] = (this.exempt[why] || 0) + 1; continue; }
        const mount = (x) => x.state === 'mount'; const down = (x) => x.state === 'down';
        const type = mount(A) || mount(B) ? (mount(A) && mount(B) ? 'mount/mount' : 'person/mount') : down(A) || down(B) ? (down(A) && down(B) ? 'fallen/fallen' : 'person/fallen') : 'person/person';
        this.note(type, A.id, B.id, cm, c1.clone().add(c2).multiplyScalar(0.5), { names: [A.name, B.name] });
      }
      if (A.hiddenBody || A.fly || (A.kind === 'hero' && A.seated) || A.seated || A.kind === 'animal') continue;
      if (A.kind === 'still') continue;          // (a still one of the market, one who watches in a dressed place: he stands on the floor and by the things of his own set)
      if (A.robot) { this.exempt.robot = (this.exempt.robot || 0) + 1; continue; }       // the mission robot's hero walks through houses: his walls and ground are not the game's
      // walls
      const cols = this.colliders(A.pos);
      if (cols.length) {
        let cm = 0;
        if (A.state === 'mount' || A.state === 'down') {
          const o = V();
          for (let k = 0; k <= 4; k++) { o.lerpVectors(ca.a, ca.b, k / 4); if (A.state === 'down') o.y = Math.max(o.y, (this.groundY(o) ?? o.y - 0.25) + 0.25); cm = Math.max(cm, this.wallDepth(cols, o, ca.r)); }
          // a wall between the two ends: the part of the body beyond it
          const a = ca.a.clone(), b = ca.b.clone(); if (A.state === 'down') { a.y = Math.max(a.y, (this.groundY(a) ?? a.y - 0.25) + 0.25); b.y = Math.max(b.y, (this.groundY(b) ?? b.y - 0.25) + 0.25); }
          const len = a.distanceTo(b);
          if (len > 0.2) { const d = b.clone().sub(a).divideScalar(len); const h = this.cast(cols, a, d, len); if (h) cm = Math.max(cm, (Math.min(h.t, len - h.t) + ca.r) * 100); }
        } else {
          const top = A.state === 'sit' ? A.h * 0.6 : A.h;
          for (const hh of HEIGHTS) { if (hh > top - 0.1) continue; cm = Math.max(cm, this.wallDepth(cols, V(A.pos.x, A.pos.y + hh, A.pos.z), ca.r)); }
        }
        this.note(A.state === 'down' ? 'fallen/wall' : A.state === 'mount' ? 'mount/wall' : 'person/wall', A.id, 'wall', cm, A.pos, { names: [A.name, 'wall'] });
      }
      // trunks and props (a mount: its front, middle and back)
      if (A.state === 'mount') {
        for (const k of [0, 0.5, 1]) { const q = { ...A, pos: V().lerpVectors(ca.a, ca.b, k) }; const s = this.solidDepth(q, ca.r); if (s && !(A.kind === 'cart' && /^cart_/.test(s.what))) this.note('mount/' + (s.what === 'tree' ? 'tree' : 'prop'), A.id, s.what, s.cm, q.pos, { names: [A.name, s.what] }); }
      } else if (A.state === 'down') {
        for (const k of [0, 0.5, 1]) { const q = { ...A, pos: V().lerpVectors(ca.a, ca.b, k) }; const s = this.solidDepth(q, ca.r); if (s) this.note('fallen/' + (s.what === 'tree' ? 'tree' : 'prop'), A.id, s.what, s.cm, q.pos, { names: [A.name, s.what] }); }
      } else { const s = this.solidDepth(A, ca.r); if (s) this.note('person/' + (s.what === 'tree' ? 'tree' : 'prop'), A.id, s.what, s.cm, A.pos, { names: [A.name, s.what] }); }
      // the ground
      if (A.state === 'down') {
        // each part against the ground under that part (feet, middle, head): on a slope the lower end is no deeper in
        // the ground than the upper one.  (It was the lower end against the ground under his middle: 8 to 12 cm "under
        // ground" for every man lying along a slope.)
        const mid = V().lerpVectors(ca.a, ca.b, 0.5); let under = -9, over = 9, any = false;
        for (const k of [0, 0.5, 1]) { const q = V().lerpVectors(ca.a, ca.b, k), lo = q.y - ca.r; const gy = this.floorAt(q, lo) ?? this.groundY(q); if (gy === null) continue; any = true; under = Math.max(under, gy - lo); over = Math.min(over, lo - gy); }
        if (any) { if (under > 0.08) this.note('fallen/under ground', A.id, 'ground', under * 100, mid, { names: [A.name, 'ground'] }); else if (over > 0.12) this.note('fallen/over ground', A.id, 'ground', over * 100, mid, { names: [A.name, 'ground'] }); }
      } else if (A.state !== 'mount' && !A.air) {
        const fy = this.floorAt(A.pos, A.pos.y);
        if (fy !== null) { const d = A.pos.y - fy; if (d > 0.08) this.note('feet over ground', A.id, 'ground', d * 100, A.pos, { names: [A.name, 'ground'] }); else if (d < -0.08) this.note('feet under ground', A.id, 'ground', -d * 100, A.pos, { names: [A.name, 'ground'] }); }
      } else if (A.state === 'mount' && !A.fixed) {
        const gy = this.groundY(A.pos); if (gy !== null && Math.abs(A.pos.y - gy) > 0.15) this.note(A.pos.y > gy ? 'feet over ground' : 'feet under ground', A.id, 'ground', Math.abs(A.pos.y - gy) * 100, A.pos, { names: [A.name, 'ground'] });
      }
    }
    for (const f of this.cameraFaults(this.c.camera.position, list)) this.note(f.type, 'camera', f.what, f.cm, this.c.camera.position, { names: ['camera', f.what] });
    this.close();
    this.ms += performance.now() - t0;
  }
  groundY(p) { return this.c.world.heightAt(p, false); }
  // the camera at p: in a wall, under the ground, in a head
  cameraFaults(p, list = listBodies(this.c, this.range, [])) {
    const out = []; const s = this.c.state; if (s.view && s.view !== 'follow') return out;
    const g = this.c.game(); if (g && (g.cine || (g.autopilot && g.autopilot.on))) return out;                     // a cutscene's own camera is its director's
    const cols = this.colliders(p);
    if (cols.length) {
      // towards the hero's head: a back face first means the camera is inside what it should look past
      const head = V(s.pos.x, s.pos.y + 1.55, s.pos.z); const d = head.clone().sub(p); const len = d.length();
      if (len > 0.3) { d.divideScalar(len); const h = this.cast(cols, p, d, len); if (h && h.back) out.push({ type: 'camera/wall', what: 'wall', cm: Math.max(h.t * 100, MIN_CM + 1) }); }
      let near = 0; for (const dd of DIRS) { const h = this.cast(cols, p, dd, 0.12); if (h) near = Math.max(near, 0.12 - h.t); }
      if (near > 0 && !out.length) out.push({ type: 'camera/wall', what: 'wall', cm: near * 100 + MIN_CM });
    }
    const gy = this.c.world.heightAt(p, false); if (gy !== null && gy - p.y > 0.02) out.push({ type: 'camera/ground', what: 'ground', cm: (gy - p.y) * 100 + MIN_CM });
    const hd = V(); const eye = V(s.pos.x, s.pos.y + 1.55, s.pos.z), ca = {}, c1 = V(), c2 = V(); const far = eye.distanceTo(p);
    for (const b of list) {
      if (b.state === 'mount' || b.hiddenBody) continue;
      if (b.rig && b.rig.lens) { this.exempt.lens = (this.exempt.lens || 0) + 1; continue; }          // (he is not drawn while he is so near the lens: render/crowd.js atLens)
      // a standing person on the line from the camera to the hero's head (not the hero, not one he fights): he fills the picture
      if (b.kind !== 'hero' && b.state === 'stand' && !b.fighting && far > 1 && far < 12) { capsule(b, ca); const d = segDist(p, eye, ca.a, ca.b, c1, c2); const along = c1.distanceTo(p); if (d < ca.r + 0.1 && along > 0.2 && along < far - 0.5) out.push({ type: 'camera/person in the way', what: b.id, cm: (ca.r + 0.1 - d) * 100 + MIN_CM }); }
      const bone = b.rig && b.rig.bones && b.rig.bones['DEF-spine.006'];
      if (bone && b.obj.parent) bone.getWorldPosition(hd).y += 0.08; else hd.set(b.pos.x, b.pos.y + b.h * 0.93, b.pos.z);
      const d = hd.distanceTo(p); if (d < 0.25) out.push({ type: 'camera/head', what: b.id, cm: (0.25 - d) * 100 + MIN_CM });
    }
    return out;
  }

  // ---------------------------------------------------------------- places for the tests
  // a real wall near p: a face standing upright at knee, chest and head height with open ground before it.
  // { point (on the wall, at the ground's height), normal (level, out of the wall), lane (m to a wall facing it, or null) }
  findWall(p, far = 60, lane = false, why = null) {
    const cols = this.colliders(p, far); if (!cols.length) return null; const w = this.c.world; let best = null;
    const no = (k) => { if (why) why[k] = (why[k] || 0) + 1; };
    const hitOf = (o, d, f) => { this.ray.set(o, d); this.ray.far = f; let hit = null; for (const m of cols) { const x = this.ray.intersectObject(m, false)[0]; if (x && (!hit || x.distance < hit.distance)) hit = x; } return hit; };
    for (let r = 0; r <= far; r += 4) for (let a = 0; a < Math.PI * 2; a += r ? 4 / r : 7) {
      const o = V(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r); const gy = w.heightAt(o, false); if (gy === null) continue;
      const top = w.heightAt(o, true); if (top === null || top - gy > 0.25) continue; o.y = gy + 1.15;
      for (const d of DIRS) {
        const h0 = hitOf(o, d, 8); if (!h0) continue;
        let n = h0.face.normal.clone().transformDirection(h0.object.matrixWorld); if (n.dot(d) > 0) { no('back'); continue; }
        if (Math.abs(n.y) > 0.2) { no('leaning'); continue; } n.y = 0; n.normalize();
        // square on to it, from 1.5 m before the place the first ray met it
        const from = h0.point.clone().addScaledVector(n, 1.5); const g1 = w.heightAt(from, false); if (g1 === null || Math.abs(g1 - gy) > 0.2) { no('ground'); continue; }
        from.y = g1 + 1.15; const back = n.clone().negate(); const hit = hitOf(from, back, 2); if (!hit || Math.abs(hit.distance - 1.5) > 0.1) { no('not flat'); continue; }
        const pt = hit.point.clone();
        // upright from knee to head, a metre wide, with open ground before it
        let ok = true; const side = V(-n.z, 0, n.x);
        for (const hh of [0.75, 1.55]) for (const k of [-0.5, 0, 0.5]) { const q = pt.clone().addScaledVector(n, 0.8).addScaledVector(side, k); q.y = g1 + hh; const x = this.cast(cols, q, back, 1.2); if (!x || x.back || Math.abs(x.t - 0.8) > 0.15) ok = false; }
        if (!ok) { no('not upright'); continue; }
        const q = pt.clone().addScaledVector(n, 0.05); q.y = g1 + 1.15; const opp = this.cast(cols, q, n, 6);
        if (lane ? !(opp && !opp.back && opp.t > 1.8 && opp.t < 3.2) : !!(opp && opp.t < 4)) { no('room'); continue; }
        const tp = w.heightAt(pt.clone().addScaledVector(n, 1.0), true); if (tp === null || tp - g1 > 0.25) { no('roofed'); continue; }
        const sc = r + h0.distance; if (!best || sc < best.sc) best = { sc, point: V(pt.x, g1, pt.z), normal: n, lane: opp ? +opp.t.toFixed(2) : null };
      }
      if (best && r > best.sc + 8) return best;
    }
    return best;
  }
  // the nearest tree trunk to p in its tile: { point (scene), r (the trunk's radius) }
  findTree(p) {
    const w = this.c.world; const km = w.toWorldKm(p); const e = w.tileAt(km.x, km.y); if (!e) return null; let best = null;
    for (const t of e.place.trees || []) { const x = e.group.position.x + t.pos[0], z = e.group.position.z - t.pos[1]; const d = Math.hypot(x - p.x, z - p.z); if (!best || d < best.d) best = { d, point: V(x, 0, z), r: TRUNK(t.size) }; }
    if (best) best.point.y = w.heightAt(best.point, false) ?? p.y;
    return best;
  }

  // ---------------------------------------------------------------- the report
  report(minCm = 5) {
    const all = this.done.concat([...this.open.values()].map((o) => ({ ...o, s: +o.s.toFixed(2), open: true, seen: undefined })));
    const by = {};
    for (const o of all) {
      if (o.cm < minCm || o.s < 0.095) continue;          // (a single frame is not seen)
      const k = by[o.type] || (by[o.type] = { count: 0, seconds: 0, worstCm: 0, worst: null });
      k.count++; k.seconds = +(k.seconds + o.s).toFixed(2); if (o.cm > k.worstCm) { k.worstCm = o.cm; k.worst = o; }
    }
    return { samples: this.samples, seconds: +this.t.toFixed(1), minCm, total: Object.values(by).reduce((n, k) => n + k.count, 0), by, exempt: { ...this.exempt }, exemptList: EXEMPT,
      probeMsPerSample: this.samples ? +(this.ms / this.samples).toFixed(2) : 0, events: all.filter((o) => o.cm >= minCm && o.s >= 0.095).sort((a, b) => b.cm - a.cm).slice(0, 60) };
  }
  // what overlaps right now (one sample, nothing kept): for the planted checks
  now() {
    const keep = { open: this.open, done: this.done, t: this.t, samples: this.samples, exempt: this.exempt, ms: this.ms };
    this.open = new Map(); this.done = []; this.exempt = {};
    this.sample(0); const out = [...this.open.values()].map((o) => ({ type: o.type, a: o.a, b: o.b, cm: o.cm, names: o.names })); const ex = this.exempt;
    Object.assign(this, keep);
    return { faults: out, exempt: ex, bodies: this.bodies.map((b) => ({ id: b.id, kind: b.kind, state: b.state })) };
  }
}
export { R_PERSON };
