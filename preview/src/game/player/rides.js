// Other people's mounts (doc 09 C11, GTA's "take any vehicle"): a few horses and bullock carts that belong to the
// people of the land, near the hero.  A horse-keeper holds a pack horse at a tie post, a rider of the Kuru host walks
// his war horse along the road, a carter drives his oxen; the hero can walk up and take any of them (the context
// button: "Take the horse" / "Take the cart").  An owner who is there is pulled down (a short shove) and shouts, and
// the theft is a crime (bus 'Crime' { kind: 'horse_theft' }, a cart 'theft' with vehicle 'cart'; seen when the owner
// or anyone else sees it).  A taken horse handles like the hero's own (mount.js) with its own speeds and stamina: a
// pack horse is slower and tires sooner, a war horse is faster.  Left behind it stays where it was left and its owner
// walks to it later and takes it back.  The hero's own horse waits meanwhile and comes to the whistle as before.
// The bodies are the hero's own horse and chariot code paths (mount.js): the same horse model; a cart is the chariot
// body without its banner, with sacks, pulled slowly by two bullocks of the village (assets/animals/bullock.glb).
// Phone first: at most 2 of them near the hero on the phone tier (3 elsewhere), far ones are taken away.
// ?rides=0 turns them off.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inPicture } from '../comings.js';
import { gltfLoader } from '../../gltf.js';
import { coatLook } from '../../render/people_look.js';
import { loadHorse, makeHorse, animateHorse, makeChariot, CHARIOT, HORSE_SPEED } from './mount.js';
import { MOVES, applyPose, skipped } from './body.js';
import { saddleOf, sitOn, wearRiding, swayRiding } from './riding.js';
import { groundKind } from '../../render/groundlife.js';
import { solidAt } from './mountcollide.js';
import { RQ } from '../../render/quality.js';
import './rides_words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const flatDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// speeds (m/s) by gait (stand, walk, trot, canter, gallop) and stamina: doc 09 C3 (country horse 44 km/h, a war
// horse 48), C8 (a bullock cart 3 km/h at a walk, 10 km/h hurried)
const KINDS = {
  pack: { speeds: HORSE_SPEED.map((v) => v * 0.8), stam: { max: 100, gallop: 4.8, canter: 0.8, regen: 4 }, tint: 0xd2bd92, word: 'ride_pack', crime: 'horse_theft', why: 'stole a horse' },
  war: { speeds: HORSE_SPEED.map((v) => v * 1.1), stam: { max: 100, gallop: 2.2, canter: 0.4, regen: 6 }, tint: 0x5a4436, word: 'ride_war', crime: 'horse_theft', why: 'stole a horse' },
  cart: { speeds: [0, 0.9, 1.5, 2.1, 2.6], word: 'ride_cart', crime: 'theft', why: 'stole a cart' },
};
// the owners: the body (a built commoner) and the name (rides_words.js NAMES)
const OWNER = {
  tether: { body: 'npc_x_ride_groom', name: 'npc_o_ashvapala', cloth: { Dhoti: [0.55, 0.47, 0.33], Uttariya: [0.3, 0.12, 0.04], Sash: [0.3, 0.12, 0.04] } },
  rider: { body: 'npc_x_ride_horseman', name: 'npc_o_sadi', cloth: { Dhoti: [0.5, 0.44, 0.32], Uttariya: [0.36, 0.03, 0.02], Sash: [0.36, 0.03, 0.02] } },
  cart: { body: 'npc_x_ride_carter', name: 'npc_o_shakatika', cloth: { Dhoti: [0.62, 0.58, 0.48], Uttariya: [0.1, 0.16, 0.2], Sash: [0.1, 0.16, 0.2] } },
};
const STAY = 120;                // s: so long one of them stays when another kind has no room beside him (a phone)
const FAR = 170;                 // further than this from the hero (and not his now): taken away
const TAKE_HORSE = 2.6, TAKE_CART = 3.4;
const RIDER_SPEED = 1.7, CART_SPEED = 1.0;

let bullockSrc = null;
function loadBullock(base, world) {
  if (bullockSrc) return bullockSrc;
  const have = world.animals && world.animals.src && world.animals.src.get('bullock');
  bullockSrc = have ? Promise.resolve(have.g) : new Promise((ok, fail) => gltfLoader().load(base + 'animals/bullock.glb', ok, undefined, fail));
  bullockSrc.catch(() => { bullockSrc = null; });
  return bullockSrc;
}

export const inWar = (g) => !!(g && g.army && g.army.on && g.army.state !== 'none');
const _turn = new THREE.Vector3();
export class Rides {
  constructor(h) {
    this.h = h;
    this.list = [];               // { id, kind, role, x (the horse or cart record mount.js drives), owner, os, ... }
    this.taken = null; this.stash = undefined; this.stashC = undefined;   // the hero's own horse / chariot while he is on another's
    this.max = RQ.phone ? 2 : 3; this.next = 0; this.t = 0; this.spawnT = 1.5; this.busy = false; this.seq = 0; this.lines = 0;
    this.roles = Math.random() < 0.5 ? ['tether', 'cart', 'rider'] : ['tether', 'rider', 'cart']; this.turn = 0;          // (the tied horse first: he can take it at once)
    this.log = []; this.crimes = [];
    this.off = typeof location !== 'undefined' && new URLSearchParams(location.search).get('rides') === '0';
  }
  get scene() { return this.h.scene; }
  get game() { return this.h.game; }
  init() {
    const g = this.game; if (!g || this.off) return;
    // E (the mission's interact) and its prompt: by a mount that is not his, E takes it, as the context button does
    const interact = g.interact.bind(g);
    g.interact = () => (this.contextAction() && !this.missionFirst() ? this.take() : interact());
    const prompt = g.updatePrompt.bind(g);
    g.updatePrompt = () => { prompt(); const a = !this.missionFirst() && this.contextAction(); if (a) g.hud.prompt('E', this.h.w(a)); };
  }
  missionFirst() { const g = this.game; return !!(g && (g.triggers.offered || g.droppedNear() || this.h.social.missionWants())); }

  // ---------------------------------------------------------------- what the context button does by a mount
  // the mount within reach that is not his; null if his own horse or chariot is the one he means: the nearer one counts, and
  // the one he faces first (he looked at his own horse, a carter's cart stood closer behind his back, and the button stole it)
  nearest() {
    const h = this.h, m = h.mount, s = h.state;
    if (this.off || m.riding || m.driving || h.moves.swim || h.carry.held) return null;
    let best = null, bd = 1e9;
    for (const R of this.list) {
      if (R.taken || !R.x) continue;
      const d = flatDist(R.x.pos, s.pos); const reach = R.kind === 'cart' ? TAKE_CART : TAKE_HORSE;
      if (d < reach && h.faceScore(R.x.pos) < bd) { bd = h.faceScore(R.x.pos); best = R; }
    }
    if (!best) return null;
    if (m.horseNear(3) && h.faceScore(m.horse.pos) < bd) return null;
    if (m.chariotNear() && h.faceScore(m.chariot.pos) < bd) return null;
    return best;
  }
  contextAction() { const R = this.nearest(); return R ? (R.kind === 'cart' ? 'take_cart' : 'take_horse') : null; }

  // ---------------------------------------------------------------- taking one
  take(R = this.nearest()) {
    const h = this.h, m = h.mount, g = this.game;
    if (!R || R.taken || m.riding || m.driving) return false;
    const o = R.owner && !R.owner.gone ? R.owner : null;
    const ownerThere = !!(o && !o.down && !o.dead && (['hold', 'ride', 'drive'].includes(R.os) || flatDist(g.sceneOf(o.pos), R.x.pos) < 4));
    R.taken = true; R.left = false; this.taken = R;
    if (R.kind === 'cart') {
      this.stashC = m.chariot; if (this.stashC && this.stashC.state === 'coming') this.stashC.state = 'waiting';
      m.chariot = R.x; R.x.state = 'waiting'; m.board(true);
    } else {
      this.stash = m.horse; if (this.stash && this.stash.state === 'coming') this.stash.state = 'waiting';
      m.horse = R.x; R.x.state = 'waiting'; m.mount();
    }
    h.say(KINDS[R.kind].word, 2.2);
    // the owner is pulled down: a short shove, and he shouts
    if (ownerThere) this.shove(R);
    const seen = ownerThere || this.othersSee(R);
    const crime = { kind: KINDS[R.kind].crime, pos: h.state.pos.clone(), victimId: o ? h.actorFor('mission', o).id : null, witnessed: seen };
    if (R.kind === 'cart') crime.vehicle = 'cart';
    this.crimes.push({ kind: crime.kind, victimId: crime.victimId, witnessed: seen, vehicle: crime.vehicle || 'horse' });
    if (g) {
      g.bus.emit('Crime', crime);
      g.bus.emit('Commotion', { pos: h.state.pos.clone(), radius: 25, kind: crime.kind });
      h.addDharma(-5, KINDS[R.kind].why);
    }
    this.log.push(`took ${R.id} (${R.kind}${ownerThere ? ', owner pulled down' : ''}${seen ? ', seen' : ''})`);
    return true;
  }
  // anyone else who sees it (the mission's people, the walkers): within 35 m with a clear line to him
  othersSee(R) {
    const h = this.h, g = this.game; if (!g) return false;
    const chest = h.state.pos.clone().add(V(0, 1.2, 0));
    for (const a of h.actorsNear(h.state.pos, 35)) {
      if (a.down) continue;
      if (g.lineOfSight(a.head(_a), chest)) return true;
    }
    return false;
  }
  shove(R) {
    const h = this.h, g = this.game, o = R.owner;
    // down on the ground beside the mount (a rider off the saddle, a carter off the cart), pushed away from the hero
    const away = g.sceneOf(o.pos).sub(h.state.pos).setY(0); if (away.lengthSq() < 0.01) away.set(Math.cos(R.x.yaw), 0, -Math.sin(R.x.yaw));
    const p = h.freeSpot(R.x.pos.clone().addScaledVector(away.normalize(), R.kind === 'cart' ? 2.2 : 1.5), 3, 0.4);
    g.placeNpc(o, p.sub(g.root.position)); o.task = null; o.taskArgs = null;
    R.os = 'shoved'; R.ot = 0;
    this.shout(R, R.kind === 'cart' ? 's_cart' : 's_horse');
  }
  shout(R, key) {
    const h = this.h, o = R.owner; if (!o || o.gone) return;
    const L = h.w(key); const line = Array.isArray(L) ? L[(this.lines++) % L.length] : L;
    h.social.say(h.actorFor('mission', o), line); R.lastShout = this.t; R.said = line;
  }
  // the hero got off a mount that is not his: it stays where he left it; his own horse and chariot are his again
  release() {
    const h = this.h, m = h.mount, R = this.taken; if (!R) return;
    if (R.kind === 'cart') { m.chariot = this.stashC || null; this.stashC = undefined; }
    else { m.horse = this.stash || null; this.stash = undefined; }
    R.taken = false; R.left = true; R.x.state = 'left'; R.x.speed = 0; this.taken = null;
    h.say(R.owner && !R.owner.gone ? 'ride_left' : 'ride_back', 1.8);
    this.log.push('left ' + R.id);
  }

  // ---------------------------------------------------------------- spawning
  async spawn(role, at = null) {
    const h = this.h, g = this.game, s = h.state;
    this.busy = true;
    try {
      const fwd = V(Math.sin(s.camYaw), 0, Math.cos(s.camYaw)), right = V(-fwd.z, 0, fwd.x);
      // where: the first one near the start, to the hero's right; the others out of sight behind the camera
      let centre = at;
      if (!centre) {
        const first = !this.next++;
        centre = first ? s.pos.clone().addScaledVector(right, 11).addScaledVector(fwd, -3) : s.pos.clone().addScaledVector(fwd, -(45 + Math.random() * 30)).addScaledVector(right, (Math.random() - 0.5) * 60);
      }
      const R = { id: `ride${++this.seq}`, role, kind: role === 'tether' ? 'pack' : role === 'rider' ? 'war' : 'cart', owner: null, os: null, ot: 0, taken: false, left: false, t: 0, wallT: 0 };
      let pos, yaw;
      if (role === 'tether') {
        const post = at ? null : this.tiePost(centre, at ? 0 : 25);
        pos = h.freeSpot(post ? post.p.clone().add(V(Math.sin(post.rot) * 1.4, 0, Math.cos(post.rot) * 1.4)) : centre, 10, 1.4); yaw = post ? post.rot + Math.PI / 2 : Math.atan2(s.pos.x - pos.x, s.pos.z - pos.z) + 1.4;
        R.post = post ? post.p : null;
      } else {
        const cart = role === 'cart', route = await this.road(centre, cart ? 45 : 60, cart) || await this.road(centre, cart ? 24 : 32, cart);
        if (!route) return null;
        R.route = route; pos = route.a.clone(); yaw = Math.atan2(route.b.x - route.a.x, route.b.z - route.a.z);
      }
      if (h.world.heightAt(pos, false) === null || h.moves.waterDepth(pos) > (role === 'tether' ? 0 : 0.4)) return null;          // (nobody ties a horse in the river: at the ferry it stood on the water, its keeper beside it)
      // never in a room of the story, nor in the palace's hall (render/doorways.js place.halls): a pack horse stood tied in the assembly hall
      const hall = [...h.world.tiles.values()].some((e) => ((e.place && e.place.halls) || []).some((H) => Math.abs(pos.x - e.group.position.x - H.x) < H.w / 2 + 2 && Math.abs(e.group.position.z - pos.z - H.y) < H.d / 2 + 2));
      if (hall || (g && g.places && g.root && g.places.outside(pos.clone().sub(g.root.position)))) return null;
      await this.make(R, pos, yaw);
      // the owner: there with his horse or cart (a tied horse is now and then alone: its keeper is away)
      const alone = role === 'tether' && R.post && !at && this.seq % 3 === 0;
      if (g && !alone) {
        const O = OWNER[role];
        const id = g.spawnNpc({ npcId: O.body, model: 'rides', localId: 'rides_owner', entityId: `rides_${R.id}`, location: null });
        const n = g.npcs.get(id); n.npcId = O.name; n.rides = R; R.owner = n; R.cloth = O.cloth;
        if (role === 'tether') { R.os = 'hold'; const side = V(Math.cos(yaw), 0, -Math.sin(yaw)); if (h.moves.waterDepth(pos.clone().addScaledVector(side, 1.3)) > 0) side.negate(); g.placeNpc(n, h.freeSpot(pos.clone().addScaledVector(side, 1.3), 2, 0.4).sub(g.root.position)); }
        else R.os = role === 'rider' ? 'ride' : 'drive';
      }
      R.born = this.t; this.list.push(R);
      this.log.push(`spawned ${R.id} ${role} ${Math.round(flatDist(pos, s.pos))} m`);
      return R;
    } catch (e) { this.log.push('spawn failed: ' + (e && e.message)); return null; } finally { this.busy = false; }
  }
  // the body: the cart with its two bullocks, or the horse
  async make(R, pos, yaw) {
    const h = this.h;
    const K = KINDS[R.kind];
    if (R.kind === 'cart') {
      const [gb, C] = [await loadBullock(h.base, h.world), makeChariot(true)];
      const team = [makeHorse(gb), makeHorse(gb)];
      for (const [i, b] of team.entries()) { C.g.add(b.o); b.o.position.set((i ? 1 : -1) * 0.56, 0, CHARIOT.horseZ + 0.1 - b.minZ); }
      R.x = { C, horses: team, pos, yaw, speed: 0, state: 'world', vehicleId: 'cart', wheelA: 0, speeds: K.speeds, R };
      C.g.position.copy(pos); C.g.rotation.y = yaw; this.scene.add(C.g);
    } else {
      const H = makeHorse(await loadHorse(h.base, h.world));
      this.dress(H, R.kind);
      R.x = { H, pos, yaw, speed: 0, state: 'world', stamina: 100, grazeT: 0, speeds: K.speeds, stam: K.stam, R };
      H.o.position.copy(pos); H.o.rotation.y = yaw; this.scene.add(H.o);
    }
  }
  // a pack horse carries two bundles; each horse its own coat (the copy's own material, the same shader)
  dress(H, kind) {
    const tint = new THREE.Color(KINDS[kind].tint); const done = new Map();
    H.o.traverse((c) => { if (!c.isMesh || !c.material || Array.isArray(c.material)) return; let m = done.get(c.material); if (!m) { m = c.material.clone(); if (m.color) m.color.multiply(tint); done.set(c.material, m); } c.material = m; }); coatLook(H.o);          // (a copy of a material loses its hair: people_look.js)
    if (kind === 'pack') {
      // two small jute bundles over the hindquarters, behind where the rider sits
      const g = new THREE.SphereGeometry(0.16, 7, 5).scale(0.65, 1, 1.2); const mat = new THREE.MeshStandardMaterial({ color: 0x7d6740, roughness: 0.95 });
      const zc = H.minZ + (H.maxZ - H.minZ) * 0.3;
      const b = new THREE.Mesh(mergeGeometries([-0.22, 0.22].map((x) => g.clone().translate(x, 0, 0)), false), mat); g.dispose(); b.name = 'pack'; b.position.set(0, H.height * 0.6, zc); b.castShadow = true; H.o.add(b);          // (both are one draw)
    }
  }
  // a tie post of the village (a prop of the tile's street life) within r metres of p (scene)
  tiePost(p, r) {
    let best = null, bd = r * r;
    for (const e of this.h.world.tiles.values()) {
      const ox = e.group.position.x, oz = e.group.position.z;
      for (const t of e.place.life || []) {
        if (t.id !== 'tether_post') continue;
        const x = ox + t.pos[0], z = oz - t.pos[1], d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
        if (d2 < bd) { bd = d2; best = { p: V(x, (t.z ?? 0) + e.group.position.y, z), rot: t.rot || 0 }; }
      }
    }
    return best;
  }
  // is there room for the whole of it on the stretch from a along d, not only for the line down its middle: no wall beside it, no stall,
  // coop or trunk in its way, and at both ends the place to turn (a carter's cart stood in a wall for three seconds and in a
  // chicken coop for six: run ro_brawl of 25 December, the lane of brawl_lane)
  roomy(a, d, len, cart) {
    const h = this.h, w = h.world, half = cart ? 0.95 : 0.5, nose = cart ? CHARIOT.poleTo + 1.4 : 1.4, back = 1, p = V(), q = V();
    for (let k = -back; k <= len + nose; k += 0.6) { p.copy(a).addScaledVector(d, k); if (solidAt(w, p, half)) return false; }
    // (four metres at a time, each from the ground there: one long line went over the walls of a lower lane.  And back again: from inside a
    // house its walls are not seen)
    for (let k = -back; k < len + nose; k += 4) for (const s of [half, half / 2, 0, -half / 2, -half]) { p.copy(a).addScaledVector(d, k); p.x += d.z * s; p.z -= d.x * s; p.y = w.heightAt(p, false) ?? a.y; if (h.wallAhead(p, d, 4.2)) return false; p.addScaledVector(d, 4.2); p.y = w.heightAt(p, false) ?? a.y; if (h.wallAhead(p, q.copy(d).negate(), 4.2)) return false; }
    for (const e of [0, len]) for (let i = 0; i < 12; i++) {
      q.set(Math.sin(i * Math.PI / 6), 0, Math.cos(i * Math.PI / 6)); p.copy(a).addScaledVector(d, e); p.y = w.heightAt(p, false) ?? a.y;
      if (h.wallAhead(p, q, nose + 0.3)) return false; for (let r = nose - half + 0.3; r > half; r -= half * 1.6) if (solidAt(w, _turn.copy(p).addScaledVector(q, r), half)) return false;          // (all the way out: a thin post stands between two of the lines)
    }
    return true;
  }
  // a straight stretch of road (packed ground) near p, clear of walls and water: { a, b } (scene)
  findRoad(p, len, cart = false) { const L = this.roads(p, len, cart); let r; do r = L.next(); while (!r.done); return r.value; }
  // the same a little at a time, so that no picture waits for it (null too when the map's centre moved meanwhile: tried again later)
  async road(p, len, cart) { const L = this.roads(p, len, cart), n = this.moves0; for (;;) { const t = performance.now(); let r; do r = L.next(); while (!r.done && performance.now() - t < 2); if (this.moves0 !== n) return null; if (r.done) return r.value; await new Promise((ok) => setTimeout(ok, 16)); } }
  * roads(p, len, cart) {
    const h = this.h, w = h.world; let best = null, bs = -1;
    // (no room near the middle of it: further out, up to 95 m, there where he does not look)
    for (let i = 0; i < 72 && !(i >= 18 && best); i++) {
      const ang = i * 2.39996, r = i < 18 ? 4 + (i % 6) * 7 : 30 + (i % 9) * 8;
      const a = p.clone().add(V(Math.cos(ang) * r, 0, Math.sin(ang) * r)); const y = w.heightAt(a, false); if (y === null) continue; a.y = y;
      if (i >= 18 && h.camera && (flatDist(a, h.state.pos) > FAR - 20 || inPicture(h.camera, a, 2, FAR))) continue;
      if (h.moves.waterDepth(a) > 0.3) continue;
      const onRoad = groundKind(w, a, y) === 'packed';
      for (let k = 0; k < 8; k++) {
        const yaw = k * Math.PI / 4 + i * 0.1; const d = V(Math.sin(yaw), 0, Math.cos(yaw));
        let sc = onRoad ? 2 : 0, ok = true;
        for (let j = 1; j <= 5 && ok; j++) { _b.copy(a).addScaledVector(d, (len * j) / 5); const yy = w.heightAt(_b, false); if (yy === null || h.moves.waterDepth(_b) > 0.3) ok = false; else if (groundKind(w, _b, yy) === 'packed') sc++; }
        yield; if (!ok || sc <= bs || h.wallAhead(a, d, len) || !this.roomy(a, d, len, cart)) continue;        // the rays last: only for a better stretch
        bs = sc; best = { a: a.clone(), b: a.clone().addScaledVector(d, len), toB: true };
      }
      if (bs >= 5) break;
    }
    if (best) { best.b.y = w.heightAt(best.b, false) ?? best.a.y; }
    return best;
  }
  despawn(R) {
    const g = this.game;
    if (R.x) this.scene.remove(R.kind === 'cart' ? R.x.C.g : R.x.H.o);
    if (R.owner && g && !R.owner.gone) g.despawnNpc(R.owner.id);
    this.list.splice(this.list.indexOf(R), 1);
    this.log.push('despawned ' + R.id);
  }

  // ---------------------------------------------------------------- every frame (after the mission's people)
  update(dt) {
    const h = this.h, m = h.mount, g = this.game; if (this.off) return;
    this.t += dt;
    // he got off one that is not his
    if (this.taken && (this.taken.kind === 'cart' ? !m.driving : !m.riding)) this.release();
    // his own horse waits (not drawn by mount.js while he is on another's)
    if (this.stash && this.stash !== m.horse) { const x = this.stash; x.speed = 0; x.H.o.position.copy(x.pos); animateHorse(x.H, 0, dt, true); }
    // now and then: the far ones away, a new one if there are fewer than the cap (not in a scene, not on autopilot)
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 2;
      // (only out of the picture: doc 21 G6, looking back at 175 m they are still there)
      // where two armies stand nobody waits with a pack horse or drives his cart (a horse-keeper stood in the front line of the tenth day); who was there goes as soon as he is not looked at
      const flood = !!(g && g.sys && g.sys.flood && g.sys.flood.on), war = inWar(g) || flood; for (const R of war ? [...this.list] : []) if (!R.taken && !R.left && (!inPicture(h.camera, R.x.pos, 2, FAR) || (flood && h.moves.waterDepth(R.x.pos) > 0.35))) this.despawn(R);          // (nor where the river rises, game/flood.js: his horse lay in the water beside the kiln)
      for (const R of [...this.list]) if (!R.taken && flatDist(R.x.pos, h.state.pos) > FAR && !inPicture(h.camera, R.x.pos, 2, FAR * 1.6)) this.despawn(R);
      // (and where one kind has to wait: who has been there two minutes goes when he is well out of sight, and the next kind comes)
      if (this.list.length >= this.max && this.max < this.roles.length) { const R = this.list.find((X) => !X.taken && !X.left && this.t - (X.born ?? this.t) > STAY && flatDist(X.x.pos, h.state.pos) > 45 && !inPicture(h.camera, X.x.pos, 2, FAR * 1.6)); if (R && !this.busy) this.despawn(R); }
      const quiet = !g || (!g.cine && !(g.autopilot && g.autopilot.on) && !g.inputLocked());
      if (!this.busy && quiet && !war && !this.course && this.list.length < this.max && h.world.tiles.size) {
        const have = new Set(this.list.map((R) => R.role));
        // (the kinds take turns: with two at a time on a phone it was always the tied horse and the cart, and nobody ever saw a horseman)
        const n = this.roles.length, k = [...this.roles.keys()].map((i) => (this.turn + i) % n).find((i) => !have.has(this.roles[i])) ?? this.turn % n, role = this.roles[k]; this.turn = k + 1;
        this.spawn(role).then((R) => { if (!R) this.spawnT = 8; });     // no place for it here: try again later
      }
    }
    for (const R of [...this.list]) { if (R.goes && !R.taken) this.despawn(R); else this.step(R, dt); }
    // while a scene of the story is shown the tied horse, the cart and the horseman of the street are not drawn, nor who is with them: they stood between the ones who speak
    const away = !!(g && (g.cine || g.bigChoice)); if (away || this.hid) { this.hid = away; for (const R of this.list) { const show = !away || !!R.taken || !!R.left; for (const o of [R.x.C && R.x.C.g, R.x.H && R.x.H.o, ...(R.x.horses || []).map((b) => b.o || (b.H && b.H.o)), R.owner && R.owner.obj]) if (o) o.visible = show; } }
  }
  step(R, dt) {
    const h = this.h, g = this.game, x = R.x, s = h.state;
    if (!R.taken) {
      if (this.course && this.aside(R, dt)) { /* off the race course */ }
      else if (R.os === 'ride' || R.os === 'drive') this.travel(R, dt);
      else if (x.shy) h.mount.shyStep(x, dt);
      else x.speed = 0;
      if (R.kind === 'cart') {
        x.C.g.position.copy(x.pos); x.C.g.rotation.y = x.yaw;
        x.wheelA += (x.speed * dt) / CHARIOT.wheelR; x.C.wheels.rotation.x = x.wheelA;
        for (const b of x.horses) animateHorse(b, x.speed, dt);
      } else {
        x.grazeT = x.speed > 0.1 ? 0 : x.grazeT + dt;
        x.H.o.position.copy(x.pos); x.H.o.rotation.y = x.yaw; animateHorse(x.H, x.speed, dt, x.grazeT > 5);
      }
    }
    const o = R.owner; if (!o || !g) return;
    if (o.gone) { R.owner = null; return; }
    if (o.loaded && !R.dressed) { R.dressed = true; this.cloth(o, R.cloth); }
    if (o.rig && (R.os !== 'ride' || o.down || o.dead)) wearRiding(o.rig, null);
    if (o.down || o.dead) return;
    // the owner, by what he is doing
    const op = g.sceneOf(o.pos);
    switch (R.os) {
      case 'ride': case 'drive': {
        // in the saddle, or standing in the cart behind the oxen
        const fwd = _a.set(Math.sin(x.yaw), 0, Math.cos(x.yaw));
        const rh = o.height || 1.75;
        const sd = R.os === 'ride' && o.rig ? saddleOf(x.H.o) : null;
        const p = R.os === 'ride' ? (sd ? sitOn(V(), sd, o.rig, x.speed) : x.pos.clone().add(V(0, x.H.height * 0.6 - rh * 0.53, 0))) : x.pos.clone().add(V(0, CHARIOT.deck + 0.04, 0)).addScaledVector(fwd, 0.05);
        o.pos.copy(p).sub(g.root.position); o.obj.position.copy(o.pos); o.yaw = x.yaw; o.obj.rotation.y = x.yaw;
        if (o.rig && !skipped(o.rig)) { wearRiding(o.rig, sd, MOVES.ride.legs); applyPose(o.rig, o.obj, MOVES[R.os === 'ride' ? 'ride' : 'drive']); if (sd) swayRiding(o.rig, x.speed, this.t); }
        break;
      }
      case 'shoved': {
        R.ot += dt; const k = Math.min(1, R.ot / 0.9);
        o.obj.rotation.x = -Math.sin(k * Math.PI) * 0.5;         // pushed back, and up again
        if (R.ot > 1.1) { o.obj.rotation.x = 0; R.os = 'chase'; R.ot = 0; }
        break;
      }
      case 'chase': {
        // he runs after the thief a little, shouting, then gives up
        R.ot += dt; const d = flatDist(op, s.pos);
        if (R.ot > 7 || d > 30 || !R.taken) { R.os = 'idle'; o.task = null; o.taskArgs = null; break; }
        if ((R.ot % 0.6) < dt) this.walkTo(o, s.pos, true);
        if (this.t - R.lastShout > 3.5) this.shout(R, R.kind === 'cart' ? 's_cart' : 's_horse');
        break;
      }
      case 'idle': if (R.left) { R.os = 'fetch'; R.ot = 0; this.walkTo(o, x.pos, false); } break;
      case 'fetch': {
        R.ot += dt;
        if (!R.left) { R.os = 'idle'; o.task = null; break; }
        if (flatDist(op, x.pos) < (R.kind === 'cart' ? 3 : 1.9)) this.reclaim(R);
        else if (o.task !== 'walk_to' || (R.ot % 3) < dt) this.walkTo(o, x.pos, false);
        break;
      }
      default: break;
    }
  }
  // A race on horseback runs here (activities.js; course: its two ends, in the game's frame): a horseman who met the hero on the course
  // stopped before him, the hero's horse stopped too, and both stood nose to nose while the other rider went home.  Out of
  // the picture he is gone; in it he goes to the side, ten metres off the line, and waits there.  true: he does that now
  aside(R, dt) {
    const C = this.course, x = R.x, o = this.game.root.position, ab = _a.copy(C.b).sub(C.a).setY(0), L = ab.length() || 1; ab.divideScalar(L);
    const px = x.pos.x - o.x - C.a.x, pz = x.pos.z - o.z - C.a.z, along = px * ab.x + pz * ab.z, lat = px * ab.z - pz * ab.x;
    if (along < -12 || along > L + 14 || Math.abs(lat) > 14) return false;
    if (!inPicture(this.h.camera, x.pos, 2, FAR)) { if (!R.left) R.goes = true; x.speed = 0; return true; }
    if (Math.abs(lat) >= 10) { x.speed = 0; return true; }
    const s = lat >= 0 ? 1 : -1, w = Math.atan2(ab.z * s, -ab.x * s); let dy = w - x.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); x.yaw += THREE.MathUtils.clamp(dy, -dt * 2.5, dt * 2.5);
    x.speed = 3; const mx = ab.z * s * 3 * dt, mz = -ab.x * s * 3 * dt; x.pos.x += mx; x.pos.z += mz; const y = this.h.world.heightAt(x.pos, false); if (y !== null) x.pos.y = y;
    if (R.os === 'hold' && R.owner && !R.owner.down) { R.owner.pos.x += mx; R.owner.pos.z += mz; }
    return true;
  }
  // a rider or a carter goes up and down his stretch of road; he stops for the hero in his way
  travel(R, dt) {
    const h = this.h, x = R.x, s = h.state, rt = R.route; if (!rt) { x.speed = 0; return; }
    const goal = rt.toB ? rt.b : rt.a;
    const to = _b.set(goal.x - x.pos.x, 0, goal.z - x.pos.z); const d = to.length();
    if (d < 2) rt.toB = !rt.toB;
    let dy = Math.atan2(to.x, to.z) - x.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    x.yaw += THREE.MathUtils.clamp(dy, -dt * 0.9, dt * 0.9);
    const fwd = _a.set(Math.sin(x.yaw), 0, Math.cos(x.yaw));
    const len = R.kind === 'cart' ? CHARIOT.poleTo + 1.4 : 1.4;
    // the hero ahead: he reins in (and calls out)
    const hx = s.pos.x - x.pos.x, hz = s.pos.z - x.pos.z, hd = Math.hypot(hx, hz);
    // (and for him close beside it: a man who walks up to a rider or a carter makes him halt)
    const inWay = (hd < len + 3 && (hx * fwd.x + hz * fwd.z) > hd * 0.4) || hd < (R.kind === 'cart' ? TAKE_CART : TAKE_HORSE) + 0.8;
    if (inWay && R.owner && this.t - (R.lastShout || -99) > 8) this.shout(R, 's_way');
    let want = inWay || Math.abs(dy) > 1.2 ? 0.35 * (inWay ? 0 : 1) : R.kind === 'cart' ? CART_SPEED : RIDER_SPEED;
    // a wall, a tree or water ahead: turn round
    R.wallT -= dt;
    if (R.wallT <= 0 && x.speed > 0.2) {
      R.wallT = 0.4; const ahead = _b.copy(x.pos).addScaledVector(fwd, len + 0.8);
      if (h.wallAhead(x.pos, fwd, len + 0.8) || h.treeAt(ahead, 0.3) || solidAt(h.world, ahead, R.kind === 'cart' ? 0.95 : 0.5) || h.moves.waterDepth(ahead) > 0.5 || h.world.heightAt(ahead, false) === null) { rt.toB = !rt.toB; want = 0; }
    }
    x.speed += (want - x.speed) * Math.min(1, dt * 2);
    x.pos.addScaledVector(fwd, x.speed * dt);
    const gy = h.world.heightAt(x.pos, false); if (gy !== null) x.pos.y = gy;
  }
  walkTo(o, p, run) {
    const g = this.game; const km = g.f0ToKm(p.clone().sub(g.root.position));
    o.task = 'walk_to'; o.taskArgs = { x_km: km.x, y_km: km.y, run };
  }
  // the owner is back with his mount: the keeper holds it again, the rider gets up and rides on, the carter drives
  reclaim(R) {
    const g = this.game, o = R.owner, x = R.x;
    R.left = false; x.state = 'world'; o.task = null; o.taskArgs = null;
    this.shout(R, R.kind === 'cart' ? 's_found_cart' : 's_found');
    if (R.role === 'tether') R.os = 'hold';
    else {
      R.os = R.role === 'rider' ? 'ride' : 'drive';
      // his stretch of road from here (where the hero left it), back toward where he came from
      if (R.route) { const back = R.route.a.clone().sub(x.pos).setY(0); const L = Math.min(60, Math.max(20, back.length())); if (back.lengthSq() < 1) back.set(Math.sin(x.yaw), 0, Math.cos(x.yaw)); R.route = { a: x.pos.clone(), b: x.pos.clone().addScaledVector(back.normalize(), L), toB: true }; }
    }
    g.hub && g.hub.log && g.hub.log(`${R.id}: the owner took it back`);
    this.log.push('reclaimed ' + R.id);
  }
  cloth(o, cloth) {
    if (!o.rig || !cloth) return;
    o.rig.root.traverse((c) => {
      if (!c.isMesh) return;
      for (const m of Array.isArray(c.material) ? c.material : [c.material]) { const col = cloth[(m.name || '').replace(/\.\d+$/, '')]; if (col && m.color) m.color.setRGB(col[0], col[1], col[2]); }
    });
  }
  shift(d) {
    this.moves0 = (this.moves0 || 0) + 1;
    const m = this.h.mount;
    for (const R of this.list) {
      if (R.x && R.x !== m.horse && R.x !== m.chariot) R.x.pos.add(d);
      if (R.route) { R.route.a.add(d); R.route.b.add(d); }
      if (R.post) R.post.add(d);
    }
    if (this.stash && this.stash !== m.horse) this.stash.pos.add(d);
    if (this.stashC && this.stashC !== m.chariot) this.stashC.pos.add(d);
  }

  // ---------------------------------------------------------------- the automatic test (test_rides.mjs)
  testApi() {
    const r = this, h = this.h;
    const r1 = (v) => Math.round(v * 10) / 10;
    return {
      state: () => ({
        list: r.list.map((R) => ({ id: R.id, role: R.role, kind: R.kind, dist: r1(flatDist(R.x.pos, h.state.pos)), speed: r1(R.x.speed), taken: R.taken, left: R.left,
          owner: R.owner && !R.owner.gone ? { state: R.os, id: R.owner.id, dist: r1(flatDist(h.game.sceneOf(R.owner.pos), h.state.pos)), toHorse: r1(flatDist(h.game.sceneOf(R.owner.pos), R.x.pos)), loaded: !!R.owner.loaded, task: R.owner.task || null, said: R.said || null } : null })),
        taken: r.taken ? r.taken.id : null, crimes: r.crimes.slice(), log: r.log.slice(-12), max: r.max, ownHorse: h.mount.horse && !h.mount.horse.R, bubble: h.social.lastLine || null,
      }),
      spawn: async (role = 'tether', dist = 8) => { const s = h.state; const p = s.pos.clone().add(V(Math.sin(s.yaw) * dist, 0, Math.cos(s.yaw) * dist)); const R = await r.spawn(role, p); return R ? R.id : null; },
      // stand beside a world mount (its left side), facing it
      nextTo: (id, d = 1.5) => {
        const R = r.list.find((x) => x.id === id) || r.list[0]; if (!R) return false;
        const side = V(Math.cos(R.x.yaw), 0, -Math.sin(R.x.yaw)); const q = h.freeSpot(R.x.pos.clone().addScaledVector(side, d), 1.2, 0.3);
        h.state.pos.copy(q); h.state.yaw = h.state.camYaw = Math.atan2(R.x.pos.x - q.x, R.x.pos.z - q.z); return true;
      },
      clear: () => { for (const R of [...r.list]) if (!R.taken) r.despawn(R); r.spawnT = 1e9; return true; },
      resume: () => { r.spawnT = 0; return true; },
    };
  }
}
