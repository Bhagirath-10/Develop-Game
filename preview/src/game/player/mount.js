// Mounts and the chariot (doc 09 C3, C4, C5, C13): whistle for the horse (it comes from out of sight at a trot or a
// gallop), mount and get off, ride in five gaits (stand, walk, trot, canter, gallop) with the horse's own stamina,
// shoot and strike from the saddle (doc 08 C10); hold the whistle to have the chariot brought, take the reins, drive
// and step down.  The mission's vehicle (systems.js drive_chariot / race: PlayerVehicleChanged) is this same chariot:
// when a mission puts the player on a vehicle he stands on the chariot's platform, and taking the reins or stepping
// down tells the mission (PlayerVehicleChanged) as the engine would.
// The horse is the village horse model the world already has (assets/animals/horse.glb, its walk and trot clips;
// the gallop is the trot played faster); the chariot is made here from simple parts (two draws), no new asset files.
import * as THREE from 'three';
import { PLAIN_L, gearPicture, into } from '../../render/gear_picture.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gltfLoader } from '../../gltf.js';
import { mountBlocked, turnBlocked, solidAt, thingAt } from './mountcollide.js';
import { keepOut, makeWay, clearWay, standsAhead } from './keepout.js';
import { MOVES } from './body.js';
import { saddleOf, sitOn, layAhead } from './riding.js';
import { covered } from '../set_down.js';
import { breathe, maySprint, spentSlow } from '../race_pace.js';
import { coatLook } from '../../render/people_look.js';
import { trackHorse } from '../../render/crowd.js';
import { bolt } from './loose.js';
import { isWhite, whiten } from '../white_coat.js';
import { tooDeep, deeperIn, roundFree, mountAt, backFree, noseIn, stepBack, offWalls, alongWall, swerve, unseenSpot, talkRoom } from './ridepath.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// gaits (m/s): a country horse gallops 44 km/h on a road (doc 09 C3); the chariot 40 km/h (C5)
export const GAITS = ['gait_stop', 'gait_walk', 'gait_trot', 'gait_canter', 'gait_gallop'];
export const HORSE_SPEED = [0, 1.6, 3.6, 7.2, 12.2];
export const CHARIOT_SPEED = [0, 1.6, 3.6, 7.0, 11.1];
export const HORSE_STAMINA = { max: 100, gallop: 3.2, canter: 0.6, regen: 5 };
const CAR_ASIDE = 5.5;                       // a called chariot passes the camera this far to its side (m)
const SIDE_M = 1.8;                          // a called horse stands this far to the hero's side
const WHISTLE_M = 250;                       // the horse hears the whistle this far (bond level 1, doc 09 C3)

let horseSrc = null;
export function loadHorse(base, world) {
  if (horseSrc) return horseSrc;
  const have = world.animals && world.animals.src && world.animals.src.get('horse');
  horseSrc = have ? Promise.resolve(have.g) : new Promise((ok, fail) => gltfLoader().load(base + 'animals/horse.glb', ok, undefined, fail));
  horseSrc.catch(() => { horseSrc = null; });          // (a bad line: the next who asks tries again; there was no horse until the page was loaded anew)
  return horseSrc;
}
// (how large it is, from its bones and skin: measured once for all copies of a model, 15 ms each)
const boxes = new WeakMap(), boxOf = (g, o) => { let b = boxes.get(g); if (!b) boxes.set(g, b = new THREE.Box3().setFromObject(o)); return b; };
export function makeHorse(g) {
  const o = cloneSkinned(g.scene);
  o.traverse((c) => { if (c.isMesh) { if (/_LOD1(_\d+)?$/.test(c.name)) c.visible = false; c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; } });
  trackHorse(o); coatLook(o);
  const mixer = new THREE.AnimationMixer(o); const acts = {};
  for (const n of ['idle', 'walk', 'trot', 'graze']) { const c = THREE.AnimationClip.findByName(g.animations, n); if (c) { acts[n] = mixer.clipAction(c); acts[n].play(); acts[n].setEffectiveWeight(n === 'idle' ? 1 : 0); } }
  const box = boxOf(g, o), size = box.getSize(V());
  return { o, mixer, acts, w: { idle: 1, walk: 0, trot: 0, graze: 0 }, height: size.y, length: Math.max(size.z, size.x), minZ: box.min.z, maxZ: box.max.z };
}
export function animateHorse(H, speed, dt, grazing = false) {
  const want = { idle: 0, walk: 0, trot: 0, graze: 0 }, back = speed < 0 ? -1 : 1; speed = Math.abs(speed);       // (stepping back: the walk run backwards)
  if (speed < 0.15) want[grazing && H.acts.graze ? 'graze' : 'idle'] = 1;
  else if (speed < 2.6) want.walk = 1; else want.trot = 1;
  for (const n of Object.keys(want)) { if (!H.acts[n]) continue; H.w[n] += (want[n] - H.w[n]) * Math.min(1, dt * 6); H.acts[n].setEffectiveWeight(H.w[n]); }
  if (H.acts.walk) H.acts.walk.timeScale = back * THREE.MathUtils.clamp(speed / 1.6, 0.4, 1.6);
  if (H.acts.trot) H.acts.trot.timeScale = THREE.MathUtils.clamp(speed / 3.6, 0.7, 2.2);
  H.mixer.update(dt);
}

// ---- the chariot: two spoked wheels on an axle, a small car with a wicker rail, a pole up to the yoke, a banner staff
// (its wood has a grain and its front is woven, out of the weapons' picture: a floor of one brown was the largest thing before the driver's eyes)
const vc = (g, hex, cell = 'WOOD', turn = false) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); into(g, cell, turn); const c = new THREE.Color(hex); const n = g.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
const stick = (a, b, r, hex) => { const d = b.clone().sub(a); const g = new THREE.CylinderGeometry(r, r, d.length(), 6); g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); return vc(g, hex); };
export const CHARIOT = { wheelR: 0.62, track: 1.5, deck: 0.74, poleTo: 2.5, yokeY: 1.22, horseZ: 1.35, horseX: 0.52 };
// cart: a plain farm cart (rides.js) - no banner staff, sacks of grain on the floor
export function makeChariot(cart = false) {
  const C = CHARIOT, WOOD = 0x6b4526, DARK = 0x3e2a18, WICKER = 0x9a7a4a, COPPER = 0xa0643a, CLOTH = 0xb5541c;
  const body = [];
  for (let i = 0; i < 6; i++) body.push(at(vc(new THREE.BoxGeometry(0.187, 0.07, 0.95), i % 2 ? WOOD : 0x643f22), (i - 2.5) * 0.1925, C.deck, 0));                      // the floor of the car: six boards
  for (const [x0, z0, x1, z1] of [[-0.57, 0.47, 0.57, 0.47], [-0.57, -0.47, -0.57, 0.47], [0.57, -0.47, 0.57, 0.47]]) {
    body.push(stick(V(x0, C.deck + 0.62, z0), V(x1, C.deck + 0.62, z1), 0.025, DARK));                     // the top rail (open at the back)
    const n = 6; for (let i = 0; i <= n; i++) { const t = i / n; const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; body.push(stick(V(x, C.deck, z), V(x, C.deck + 0.62, z), 0.012, WICKER)); }
  }
  body.push(at(vc(new THREE.BoxGeometry(1.1, 0.3, 0.02), WICKER, 'CANE'), 0, C.deck + 0.2, 0.46));              // the woven front
  body.push(stick(V(-C.track / 2 - 0.1, C.wheelR, 0), V(C.track / 2 + 0.1, C.wheelR, 0), 0.04, DARK));   // the axle
  body.push(stick(V(0, C.deck - 0.02, 0.1), V(0, C.yokeY, C.poleTo), 0.045, WOOD));                     // the pole
  body.push(stick(V(-C.horseX, C.yokeY, C.poleTo), V(C.horseX, C.yokeY, C.poleTo), 0.04, WOOD));         // the yoke, from horse to horse (its ends came out of their outer flanks: a dark round hole)
  for (const x of [-0.52, 0.52]) body.push(at(vc(new THREE.TorusGeometry(0.16, 0.025, 4, 10, Math.PI), DARK, 'WOOD', true), x, C.yokeY - 0.02, C.poleTo, 0, 0, Math.PI));
  if (cart) for (const [x, z, r] of [[-0.25, -0.2, 0.3], [0.25, -0.15, -0.2], [0, 0.18, 0.1]]) body.push(at(vc(new THREE.SphereGeometry(0.26, 7, 5).scale(1, 0.7, 1.25), 0xb8a47a, 'LEATHER'), x, C.deck + 0.2, z, 0, r, 0));   // sacks
  else {
    body.push(stick(V(-0.5, C.deck, -0.42), V(-0.5, C.deck + 2.6, -0.42), 0.02, DARK));                    // the banner staff (dhvaja)
    const flag = new THREE.BufferGeometry(); flag.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, C.deck + 2.55, -0.42, -0.5, C.deck + 2.15, -0.42, 0.1, C.deck + 2.4, -0.42], 3)); flag.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0.5], 2)); flag.computeVertexNormals();
    body.push(vc(flag, CLOTH, 'LEATHER'));
    body.push(at(vc(new THREE.SphereGeometry(0.05, 6, 4), COPPER, 'METAL'), -0.5, C.deck + 2.62, -0.42));
  }
  const bodyMesh = new THREE.Mesh(mergeGeometries(body, false), new THREE.MeshStandardMaterial({ vertexColors: true, map: gearPicture(), color: new THREE.Color().setScalar(1 / PLAIN_L), roughness: 0.8, side: THREE.DoubleSide })); bodyMesh.castShadow = true; bodyMesh.name = 'chariot_body';
  // the wheels (one mesh turning on the axle): rim, ten spokes, hub, each side
  const wheel = [];
  for (const x of [-C.track / 2, C.track / 2]) {
    wheel.push(at(vc(new THREE.TorusGeometry(C.wheelR, 0.035, 5, 24), DARK, 'WOOD', true), x, 0, 0, 0, Math.PI / 2, 0));
    wheel.push(at(vc(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 8), WOOD), x, 0, 0, 0, 0, Math.PI / 2));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; wheel.push(stick(V(x, 0, 0), V(x, Math.cos(a) * C.wheelR, Math.sin(a) * C.wheelR), 0.014, WOOD)); }
  }
  const wheelMesh = new THREE.Mesh(mergeGeometries(wheel, false), bodyMesh.material); wheelMesh.position.y = C.wheelR; wheelMesh.castShadow = true; wheelMesh.name = 'chariot_wheels';
  const g = new THREE.Group(); g.name = 'chariot'; g.add(bodyMesh, wheelMesh);
  return { g, wheels: wheelMesh };
}

export class Mount {
  constructor(h) {
    this.h = h;
    this.horse = null;            // { H, pos, yaw, speed, state: coming|waiting|ridden, stamina }
    this.chariot = null;          // { C, horses, pos, yaw, speed, state: coming|waiting|driven, vehicleId }
    this.riding = false; this.driving = false; this.gait = 0; this.transit = null;
    this.emitting = false; this.log = [];
  }
  get scene() { return this.h.scene; }
  init() {
    const g = this.h.game;
    if (g) g.bus.on('PlayerVehicleChanged', (e) => {
      if (this.emitting) return;
      this.wanted = e.vehicle || null;
      if (e.vehicle) this.missionVehicle(e.vehicle);
      else if (this.driving) this.vehicleId = null;          // the mission let the vehicle go; he keeps the reins
    });
  }
  // ---- calling (doc 09 C4)
  whistle() {
    const h = this.h;
    if (this.riding || this.driving) return;
    h.sound('whistle');
    if (h.moves.swim) { h.say('horse_shore', 2.5); return; }
    if (this.horse) {
      // left too far off to hear: it is on its way already, and comes in from out of sight (a new one was made each
      // time, and the old one stood in the world for good)
      if (this.horse.pos.distanceTo(h.state.pos) >= WHISTLE_M) { this.horse.pos.copy(this.startSpot(26)); this.horse.speed = 0; }
      this.comeTo(this.horse); h.say('horse_coming', 1.5); return;
    }
    this.spawnHorse().then(() => h.say('horse_coming', 1.5));
  }
  callChariot() {
    const h = this.h; if (this.riding || this.driving) return;
    h.sound('whistle');
    if (h.moves.swim) { h.say('chariot_shore', 2.5); return; }          // (it came to him under the river, its banner over the water)
    if (this.chariot) {
      if (this.chariot.pos.distanceTo(h.state.pos) >= WHISTLE_M) { this.chariot.pos.copy(this.carStart(18)); if (!this.h.game || !this.h.game.sys.ctx) this.coat(false); }
      this.chariot.state = 'coming'; this.chariot.comeT = 0; this.chariot.far = false; this.chariot.side = 0; h.say('chariot_coming', 2); return;
    }
    this.spawnChariot('chariot', 18).then(() => { if (this.driving || !this.chariot) return; this.chariot.state = 'coming'; this.chariot.comeT = 0; h.say('chariot_coming', 2); });
  }
  // which side of the hero a called car comes to stand on (1: his right, 3 m off; 2.2: farther off)
  carSide() {
    const h = this.h, s = h.state, right = V(-Math.cos(s.yaw), 0, Math.sin(s.yaw)), x = this.horse, on = x && x.state !== 'coming' && ((k) => this.carOnHorse(s.pos.clone().addScaledVector(right, 3 * k), s.yaw, x.pos, x.yaw));
    const ok = (k) => !h.wallAhead(s.pos, right.clone().multiplyScalar(Math.sign(k)), 3 * Math.abs(k) + 0.9) && !(on && on(k));
    const fits = (k) => ok(k) && this.carFits(s.pos.clone().addScaledVector(right, 3 * k), s.yaw);
    return [1, -1, 1.6, -1.6, 2.2, -2.2].find(fits) || [1, -1, 1.6, -1.6].find(ok) || (h.wallAhead(s.pos, right, 3.9) && !h.wallAhead(s.pos, right.clone().negate(), 3.9) ? -1 : 1);
  }
  // where a called animal starts: out of sight behind the camera, on open ground
  startSpot(dist) {
    const h = this.h, s = h.state; const back = V(-Math.sin(s.camYaw), 0, -Math.cos(s.camYaw));
    for (const k of [0, 0.6, -0.6, 1.2, -1.2, Math.PI]) {
      const p = s.pos.clone().addScaledVector(back.clone().applyAxisAngle(V(0, 1, 0), k), dist);
      const q = h.freeSpot(p, 8, 2); if (q && h.world.heightAt(q, false) !== null && h.moves.waterDepth(q) < 0.5) return q;
    }
    return h.freeSpot(s.pos.clone().addScaledVector(back, 6), 10, 2);
  }
  // one horse and one chariot, however often he whistles while the model is still coming in
  spawnHorse() { return this.horseP || (this.horseP = this.newHorse().finally(() => { this.horseP = null; })); }
  // (a called car: behind the camera and to the hero's right, where it will come up to him)
  carStart(dist) {
    const h = this.h, s = h.state, f = V(Math.sin(s.camYaw), 0, Math.cos(s.camYaw)), to = V(-Math.cos(s.yaw), 0, Math.sin(s.yaw)).multiplyScalar(this.carSide()), k0 = to.x * -f.z + to.z * f.x < 0 ? -1 : 1;      // (on the side it will stand on: it crossed over behind the glass)
    for (const k of [k0, -k0]) { const q = s.pos.clone().addScaledVector(f, -dist).addScaledVector(V(-f.z, 0, f.x), CAR_ASIDE * k), y = h.world.heightAt(q, false); if (y === null || Math.abs(y - s.pos.y) > 2) continue; q.y = y; if (!thingAt(h.world, q, 1.6) && h.moves.waterDepth(q) < 0.5 && !h.wallAhead(q, f, 6)) return q; }
    return this.startSpot(dist);
  }
  spawnChariot(id, dist = 6) { return this.chariotP || (this.chariotP = this.newChariot(id, dist).finally(() => { this.chariotP = null; })); }
  async newHorse() {
    const h = this.h;
    const g = await loadHorse(h.base, h.world);
    const H = makeHorse(g);
    const pos = this.startSpot(26);
    const x = { H, pos, yaw: 0, speed: 0, state: 'coming', stamina: HORSE_STAMINA.max, grazeT: 0 };
    H.o.position.copy(pos); this.scene.add(H.o);
    this.comeTo(x);
    // (he got on a stranger's horse meanwhile: his own waits for him, rides.js)
    const R = h.rides; if (R && R.taken && R.taken.kind !== 'cart') R.stash = x; else this.horse = x;
    this.log.push('horse spawned');
    return x;
  }
  async newChariot(id, dist) {
    const h = this.h;
    const g = await loadHorse(h.base, h.world);
    const C = makeChariot();
    const horses = [makeHorse(g), makeHorse(g)];
    for (const x of horses) C.g.add(x.o);
    horses[0].o.position.set(-CHARIOT.horseX, 0, CHARIOT.horseZ + (-horses[0].minZ)); horses[1].o.position.set(CHARIOT.horseX, 0, CHARIOT.horseZ + (-horses[1].minZ));
    const pos = dist > 0 ? this.carStart(dist) : h.state.pos.clone();
    const c = { C, horses, pos, yaw: h.state.yaw, speed: 0, state: 'waiting', vehicleId: id, wheelA: 0 };
    C.g.position.copy(pos); C.g.rotation.y = h.state.yaw; this.scene.add(C.g);
    const R = h.rides; if (R && R.taken && R.taken.kind === 'cart') R.stashC = c; else this.chariot = c;      // (on a stranger's cart: rides.js)
    this.log.push('chariot spawned');
    return c;
  }
  comeTo(x) { x.state = 'coming'; x.side = 0; x.comeT = 0; }
  // would the car with its team, standing at p and turned to yaw, stand in his own horse (or the horse at p in the team)?
  // Both are lines from end to end: the car's from 0.6 m behind its axle to the noses of its team
  carOnHorse(car, carYaw, horse, horseYaw) {
    const f = V(Math.sin(carYaw), 0, Math.cos(carYaw)), g = V(Math.sin(horseYaw), 0, Math.cos(horseYaw));
    for (let a = -0.6; a <= 3.9; a += 0.5) for (let b = -1.2; b <= 1.2; b += 0.6) if (Math.hypot(car.x + f.x * a - horse.x - g.x * b, car.z + f.z * a - horse.z - g.z * b) < 1.3) return true;
    return false;
  }

  // ---- the mission's vehicle: he is put on it (drive_chariot, a race)
  async missionVehicle(id) {
    if (this.riding) this.dismount(true);
    if (!this.chariot) await this.spawnChariot(id, 0);
    if (this.wanted !== id || !this.chariot) return;          // the mission let it go while the models came in: he stays on foot
    this.chariot.vehicleId = id; const p = this.h.game && [...this.h.game.props.values()].find((x) => x.localId === id); if (p || !this.driving) this.coat(isWhite(p && p.model, id));
    if (this.driving) return;
    // the one he left somewhere else is brought to him (board() took him to where it stood, a kilometre back)
    const c = this.chariot, s = this.h.state;
    const at = this.h.game && this.h.game.sys && this.h.game.sys.carAt; if (at) { c.pos.copy(at.pos); c.yaw = at.yaw; this.h.game.sys.carAt = null; }          // (with room for the team: systems.js carSpot)
    else if (!this.beforeDoor(c, s.pos) && c.pos.distanceTo(s.pos) > 3.4) { c.pos.copy(s.pos); c.yaw = s.yaw; }
    this.board(true);
  }
  // the team he drives has the coat of the one that stood there for him (white_coat.js)
  coat(white) { for (const x of this.chariot.horses) whiten(x.o, white); }
  // a horse or a team never stands in a room of the story: before its door (game/scene_places.js).  True: it was moved
  beforeDoor(x, p = x.pos) {
    const g = this.h.game, q = g && g.places && g.places.outside(p.clone().sub(g.root.position)); if (!q) return false;
    x.pos.copy(q.pos).add(g.root.position); x.yaw = q.yaw; x.speed = 0; return true;
  }
  // is that step in through the door of a room of the story?  A horse or a team stops before it, he goes in on his feet (he
  // drove up the steps into the king's hall, and the chariot stood beside him before the throne).  Out it always may
  atDoor(from, to) {
    const g = this.h.game, P = g && g.places, r = g && g.root && g.root.position; if (!r) return null; const a = from.clone().sub(r), b = to.clone().sub(r);
    if (P && P.indoors && P.indoors(b)) return P.indoors(a) ? null : 'door';
    // (nor into the palace's outer stairs and the plinth behind them: a stone floor over the ground, lower than his head)
    const stone = (p) => covered(g, g.onGround(p), 2.1, 0.6); return g.solidsAt && stone(b) && !stone(a) ? 'door' : null;
  }
  // the next piece of the map is still coming in, with walls that may stand here: a horse or a team waits for it, 20 s at most
  waitsForMap(at) {
    const g = this.h.game, s = g && g.sys; if (!s || !s.lateTile || !g.world || !g.world.toWorldKm || !s.lateTile(g.world.toWorldKm(at))) { this.mapT = 0; return null; }
    const now = performance.now(); if (!this.mapT) this.mapT = now; return now - this.mapT < 20000 ? 'map' : null;
  }
  // where a called one comes to: beside him, or before the door of the room he is in
  // may the car and its team stand at p, turned to yaw?  The whole length of it: no wall, trunk, stall, no mat or basket of the street under the horses
  carFits(p, yaw) {
    const h = this.h, f = V(Math.sin(yaw), 0, Math.cos(yaw)), q = V();
    for (const z of [-0.7, 0.9, 2.3, 3.6]) if (thingAt(h.world, q.copy(p).addScaledVector(f, z), 0.75)) return false;
    return !h.wallAhead(p, f, 4.2);
  }
  // A called car comes from behind the hero, where the camera is: it went by right before the glass.  It keeps this far to the side of the
  // camera (m) till it is past it, and comes over to him then
  roundCamera(c, goal) {
    const h = this.h; if (!h.camera) return goal; const s = h.state, f = V(Math.sin(s.camYaw), 0, Math.cos(s.camYaw)), cam = h.camera.position, dx = c.pos.x - cam.x, dz = c.pos.z - cam.z, ahead = dx * f.x + dz * f.z;
    if (ahead > 1.5 || !(c.side) || h.wallAhead(h.state.pos, V(goal.x - s.pos.x, 0, goal.z - s.pos.z).normalize(), CAR_ASIDE + 1)) return goal;
    const r = V(f.z, 0, -f.x), k = Math.sign((goal.x - cam.x) * r.x + (goal.z - cam.z) * r.z) || 1, at = V(cam.x, c.pos.y, cam.z).addScaledVector(r, k * CAR_ASIDE).addScaledVector(f, Math.max(2.5, ahead + 5));
    return at;
  }
  callGoal(goal) { const g = this.h.game, q = g && g.places && g.places.outside(this.h.state.pos.clone().sub(g.root.position), true); return q ? q.pos.clone().add(g.root.position) : goal; }
  // a race on horseback (systems.js startRace, params.mount / mounted): his own horse is brought to him and he is in the
  // saddle, as soon as its model is in and no scene runs; a chariot he drives stays where it stands
  missionHorse(on = true) { this.saddleUp = on; }
  takeSaddle() {
    const h = this.h, s = h.state; if (this.riding) { this.saddleUp = false; return; }
    if (h.game.cine || h.moves.swim) return;
    if (!this.horse) { if (!this.horseP) this.spawnHorse().catch(() => { this.saddleUp = false; }); return; }
    if (this.driving) this.leaveChariot();
    const x = this.horse, c = this.chariot, near = c && c.pos.distanceTo(s.pos) < 4.5; this.saddleUp = false; x.shy = null;
    x.pos.copy(near ? this.footSpot(c, [[2.6, 0.5], [-2.6, 0.5], [0, -3.8], [3.2, 2.5], [-3.2, 2.5]]) : s.pos); x.yaw = near ? c.yaw : s.yaw;
    if (this.mount()) this.log.push('in the saddle for the race');
  }
  // ---- getting on and off
  horseNear(r = 3) { return !!(this.horse && this.horse.state !== 'ridden' && this.horse.pos.distanceTo(this.h.state.pos) < r) || (this.riding && r > 3); }
  chariotNear(r = 3.4) { return !!(this.chariot && !this.driving && this.chariot.pos.distanceTo(this.h.state.pos) < r); }
  mount() {
    const h = this.h, x = this.horse; if (!x || this.riding) return false;
    h.weapons.refresh(); h.melee.unlock();
    this.riding = true; x.state = 'ridden'; this.gait = 0; x.speed = 0;
    this.transit = { t: 0, dur: 0.45, from: h.state.pos.clone() };
    h.state.yaw = x.yaw; h.state.pos.copy(x.pos);
    h.sound('mount'); this.log.push('mounted');
    return true;
  }
  dismount(quiet) {
    const h = this.h, x = this.horse; if (!x || !this.riding) return false;
    this.riding = false; x.state = 'waiting'; x.speed = 0; this.gait = 0;
    h.state.pos.copy(this.footSpot(x, [[1.1, 0], [-1.1, 0], [1.1, -0.9], [-1.1, -0.9], [0, -1.9], [1.8, 0], [-1.8, 0]])); h.state.speed = 0;      // his left of the horse first
    if (!quiet) h.sound('mount');
    this.log.push('dismounted');
    return true;
  }
  // beaten in the saddle: he lies where he fell, the horse shies a few steps away from him.  (His own horse, or one he
  // took: rides.js steps that one.)  Off a chariot he falls behind it, off an elephant beside it: they stand where they are
  fallOff() {
    if (this.driving) return this.leaveChariot();
    const x = this.horse, high = !!(x && x.elephant); if (!this.dismount(true)) return false;
    if (!high) { this.h.state.pos.copy(x.pos).add(V(Math.cos(x.yaw) * 0.45, 0, -Math.sin(x.yaw) * 0.45)); const S = this.h.game && this.h.game.solid, q = S && S.fallSpot(x.pos, x.yaw); if (q) { this.h.state.pos.x = q.x; this.h.state.pos.z = q.z; this.h.state.yaw = q.yaw; } x.shy = { yaw: x.yaw, left: 5 }; }
    return true;
  }
  shyStep(x, dt) {
    const h = this.h;
    bolt(x.shy, x.pos, dt, (p, d, m) => !h.wallAhead(p, d, m + 0.4) && !h.bumpInto(p.clone().addScaledVector(d, m)), (p) => { const y = h.world.heightAt(p, false); if (y !== null) p.y = y; });
    x.yaw = x.shy.yaw; x.speed = x.shy.speed; if (x.shy.left <= 0 && !x.speed) x.shy = null;
  }
  board(fromMission) {
    const h = this.h, c = this.chariot; if (!c || this.driving) return false;
    if (this.riding) this.dismount(true);
    // the player never jumps through the world: a mission's car that stands far off (he left it on another road) is
    // brought to him, on free ground close by, and he gets on there
    if (this.beforeDoor(c, h.state.pos)) { if (h.game) h.game.flash(); h.state.camYaw = c.yaw; }          // (he comes out of the room to it, behind a short dark)
    else if (Math.hypot(c.pos.x - h.state.pos.x, c.pos.z - h.state.pos.z) > 4) { c.pos.copy(h.freeSpot(h.state.pos, 3, 1.4)); c.yaw = h.state.yaw; this.log.push('chariot brought'); }
    this.driving = true; c.state = 'driven'; this.gait = 0; c.speed = 0;
    h.state.pos.copy(c.pos); h.state.yaw = c.yaw; h.melee.unlock();
    if (!fromMission && h.game) { this.emitting = true; h.game.sys.vehicle = c.vehicleId || 'chariot'; h.game.bus.emit('PlayerVehicleChanged', { vehicle: c.vehicleId || 'chariot' }); this.emitting = false; }
    this.log.push('boarded');
    return true;
  }
  leaveChariot() {
    const h = this.h, c = this.chariot; if (!c || !this.driving) return false;
    this.driving = false; c.state = 'waiting'; c.speed = 0; this.gait = 0;
    h.state.pos.copy(this.footSpot(c, [[0, -1.2], [1.5, -0.6], [-1.5, -0.6], [0, -2], [1.9, 0.4], [-1.9, 0.4]])); h.state.speed = 0;      // off the open back first
    if (h.game && h.game.sys.vehicle) { this.emitting = true; h.game.sys.vehicle = null; h.game.bus.emit('PlayerVehicleChanged', { vehicle: null }); this.emitting = false; }
    this.log.push('stepped down');
    return true;
  }
  // a beam, a low roof or a gate's lintel at the rider's chest and head (wallAhead looks 0.75 and 1.4 m above the feet:
  // his head went through eaves and porches)
  headHits(h, x, fwd, step, isHorse) { return !!h.wallAhead(x.pos.clone().setY(x.pos.y + (isHorse ? 0.85 : 0.95)), fwd, step + 0.05); }
  // where he stands when he gets off x: the first of the spots ([to its left, ahead] m) with no wall between, no tree,
  // no person and no deep water (a man set down in a trunk or in a bystander could not take a step)
  footSpot(x, spots) {
    const h = this.h; const f = V(Math.sin(x.yaw), 0, Math.cos(x.yaw)), left = V(f.z, 0, -f.x);
    for (const [l, a] of spots) {
      const d = left.clone().multiplyScalar(l).addScaledVector(f, a), len = d.length(); const p = x.pos.clone().add(d);
      if (h.wallAhead(x.pos, d.divideScalar(len), len + 0.1) || h.bumpInto(p) || h.moves.waterDepth(p) > 1) continue;
      const gy = h.floorAt(p, x.pos.y + 0.3); if (gy === null || Math.abs(gy - x.pos.y) > 1) continue;
      p.y = gy; return p;
    }
    return h.freeSpot(x.pos.clone().addScaledVector(left, 1.1), 3, 0.4);
  }
  faster() { this.gait = Math.min(4, this.gait + 1); if (this.gait === 4 && this.horse && this.riding && !maySprint(this.horse)) { this.gait = 3; this.h.say('horse_tired', 2); } }
  // slower; standing still, "slower" is a step or two back (out of a corner, off a wall)
  slower() { const x = this.riding ? this.horse : this.chariot; if (this.gait === 0 && x && x.speed < 0.4) this.back = 1.4; else this.gait = Math.max(0, this.gait - 1); }
  // sway of the bow from the saddle (doc 08 C10): trot x1.8, gallop x2.5
  swayFactor() { if (!this.riding && !this.driving) return 1; return [1, 1.3, 1.8, 2.2, 2.5][this.gait] || 1; }

  // ---- a ridden or driven mount moves the hero (state.pos stays on the ground under him; the camera rises)
  drive(dt, steer) {
    const h = this.h, s = h.state;
    const isHorse = this.riding; const x = isHorse ? this.horse : this.chariot;
    // a taken horse or cart (rides.js) has its own speeds and stamina
    const was = s.blocked; s.blocked = '';
    const speeds = x.speeds || (isHorse ? HORSE_SPEED : CHARIOT_SPEED), ST = x.stam || HORSE_STAMINA;
    if (steer.faster) this.faster();
    if (steer.slower) this.slower();
    if (steer.hold && this.gait === 0 && steer.mag > 0.5) this.gait = 1;
    if (isHorse) {
      // (in a race, activities.js, he gets his breath back at a canter too; one who was ridden till he had none left is slow for a while)
      if (breathe(x, this.gait, ST, this.racing, dt)) { this.gait = 3; h.say('horse_tired', 2); }
    }
    const target = speeds[this.gait] * (isHorse ? spentSlow(x, this.gait) : 1);
    x.speed += (target - x.speed) * Math.min(1, dt * (target > x.speed ? 1.6 : 2.4));
    // steer: the stick's direction (camera relative), or A / D turning; the turn gets wider with speed
    const radius = isHorse ? 1.6 + x.speed * 0.55 : 3.5 + x.speed * 1.6;
    const maxTurn = (Math.max(0.8, x.speed) / radius) * (this.turnK || 1);       // turnK: Bhanu turns tighter (heroes.js)
    let turn = 0;
    if (steer.turn) turn = -steer.turn * maxTurn * dt * 1.3;
    else if (steer.dir) { let d = Math.atan2(steer.dir.x, steer.dir.z) - x.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); turn = THREE.MathUtils.clamp(d, -maxTurn * dt * 1.5, maxTurn * dt * 1.5); }
    if (x.speed < 0.2 && !steer.turn && !steer.dir) turn = 0;
    const len = isHorse ? 1.2 : CHARIOT.poleTo + 1.2;
    // round a trunk or a cart by itself, unless he pulls hard the other way (ridepath.js)
    const away = swerve(h, x, dt, isHorse, len, Math.max(x.speed, target * 0.4)); if (away && (!turn || Math.sign(turn) === Math.sign(away) || Math.abs(turn) < maxTurn * dt * 1.2)) turn = away;
    // no room to turn (mountcollide.js): standing, it steps back and turns then.  The nose does not go into a wall; only one
    // shut in on all sides turns all the same after two seconds (never held for good)
    // (a race rival's car beside him is such a thing too: he does not swing his team into it: race_lane.js)
    const race = h.game && h.game.sys && h.game.sys.race, lanes = race && (!isHorse || race.horses) && race.lanes, into = (yaw, look) => !!lanes && lanes.turns(x.pos.clone().sub(h.game.root.position), x.yaw, yaw, look), backs = (m) => backFree(h, x, isHorse, m) && !(lanes && lanes.stops(x.pos.clone().sub(h.game.root.position), x.yaw, -m) !== null);
    const reach = Math.max(0.05, dt), stand = x.speed < 0.7, held = Math.abs(turn) > 1e-5 && (noseIn(h, x, turn, len, isHorse) ? 'nose' : turnBlocked(h, x, x.yaw, x.yaw + turn, isHorse, len) || into(x.yaw + turn) ? 'side' : null), room = !!held && stand && backs(reach);
    // (the side the stick asks for first: always left, against his thumb, it swung to and fro on the river's edge and rolled on into the deep)
    // (reach: as far as the step back of this picture goes; asked for 5 cm at 15 pictures a second it said yes, did not move, and stood there for good)
    // the stick pulled back in a tight place: round to the side where there is room, else straight back as long as he holds it
    this.tight = held || was === 'wall' ? 2.5 : Math.max(0, (this.tight || 0) - dt);
    // (once begun he goes on to that side as long as the next step of it is free: asked anew in every picture he swung to and fro on the spot)
    const goes = (k) => k && !noseIn(h, x, k * maxTurn * dt, len, isHorse) && !turnBlocked(h, x, x.yaw, x.yaw + k * maxTurn * dt, isHorse, len) && !into(x.yaw + k * maxTurn * dt);
    const pull = this.tight > 0 && stand && steer.dir && steer.mag > 0.6 && Math.cos(Math.atan2(steer.dir.x, steer.dir.z) - x.yaw) < -0.75, side = this.sideTo = !pull ? 0 : goes(this.sideTo) ? this.sideTo : roundFree(h, x, isHorse, len, turn, (yaw) => into(yaw, true)), rear = pull && !side && backs(reach);
    this.heldT = held && stand && !room && !side ? (this.heldT || 0) + dt : Math.max(0, (this.heldT || 0) - dt * 0.2);
    if (side) turn = side * maxTurn * dt;
    else if (rear) { this.back = Math.max(this.back || 0, 0.35); this.tight = 2.5; turn = 0; }
    else if (held && !(this.heldT > 2)) { if (held === 'nose' || room || !stand) turn = 0; if (room) this.back = Math.max(this.back || 0, 0.35); }
    // (a rival's car beside him is no wall that never goes: asked for room it makes some, race_lane.js give; he waits for it, 1.7 s at the most)
    const rival = turn && into(x.yaw + turn); this.rivalT = rival ? (this.rivalT || 0) + dt : Math.max(0, (this.rivalT || 0) - dt * 0.2); if (rival && this.rivalT < 1.7) turn = 0;
    x.yaw += turn;
    const fwd = V(Math.sin(x.yaw), 0, Math.cos(x.yaw)); x.backV = 0;
    if (this.back > 0) { this.back = this.gait > 1 ? 0 : this.back - dt; x.speed = 0; if (backs(dt) && stepBack(h, x, dt, isHorse)) x.backV = 0.8; else this.back = 0; }
    const step = x.speed * dt;
    if (step > 1e-4) {
      const nose = x.pos.clone().addScaledVector(fwd, len);
      const ahead = nose.clone().addScaledVector(fwd, step + 0.3);
      // a person in the way steps aside (keepout.js): an animal that starts or walks slowly goes on by itself; a fast one
      // stops at him and goes on at a trot (its pace was lost: among four watchmen it stood until W was pressed again)
      const fast = x.speed >= 1.5, making = makeWay(h, x, fwd, ahead, dt);
      clearWay(h, x, fwd, nose, isHorse ? 0.42 : 0.92, dt);          // the town's people step out of the way in time
      const wall = h.wallAhead(x.pos, fwd, len + step + 0.2), slide = wall && alongWall(h, x, fwd, wall, len + 0.2);
      if (slide) {          // met at a slant: on along it, turning with it, a little slower
        let d = Math.atan2(slide.x, slide.z) - x.yaw; d = THREE.MathUtils.clamp(Math.atan2(Math.sin(d), Math.cos(d)), -2.2 * dt, 2.2 * dt); if (!turnBlocked(h, x, x.yaw, x.yaw + d, isHorse, len) && !into(x.yaw + d)) x.yaw += d;
        x.speed = Math.max(Math.min(x.speed, 1.6), x.speed * (1 - 1.2 * dt)); if (this.gait > 3) this.gait = 3;
      }
      // (one that it touches already is no wall: solid.js eases the two apart)
      const side = isHorse ? 0.32 : 0.75, other = mountAt(h, x, ahead, side, false), beast = other && !mountAt(h, x, nose, side - 0.1, false) ? other : null;
      const door = this.atDoor(x.pos, ahead); if (door && !(this.doorT > performance.now())) { this.doorT = performance.now() + 6000; h.say('get_off_in', 1.8); }
      // (reined in for one of the story's people: it goes on at a trot, and he steps aside when it is there.  Stopped between 0.9 and
      // 1.5 m before him nobody stepped anywhere, and it stood until it was spurred again)
      const reined = standsAhead(h, x, fwd, nose, isHorse ? 0.42 : 0.92);
      const blocked = door || this.waitsForMap(ahead) || (slide ? null : wall) || h.bumpInto(ahead) || beast || reined || mountBlocked(h, x, fwd, step, isHorse, len) || this.headHits(h, x, slide || fwd, step, isHorse) || tooDeep(h, ahead, nose, isHorse) || (h.world.heightAt(ahead, false) === null && h.floorAt(ahead, x.pos.y + 0.5) === null);
      if (blocked && x.speed > 1.5 && h.game) h.game.bus.emit('MountBump', { speed: x.speed, what: typeof blocked === 'string' ? blocked : 'wall', vehicle: !isHorse });     // a knock (tallies.js)
      if (blocked) { x.speed = 0; if (!making && !(reined && blocked === reined)) this.gait = 0; else if (fast) this.gait = Math.min(this.gait, 2); s.blocked = typeof blocked === 'string' ? blocked : 'wall'; }
      else {          // (a race rival's chariot, or horse in a race on horseback, before him: at that one's pace, never into it: race_lane.js)
        const pace = lanes ? lanes.stops(x.pos.clone().sub(h.game.root.position), x.yaw, step) : null;
        if (pace === null) x.pos.addScaledVector(slide || fwd, step); else x.speed = Math.min(x.speed, pace);
      }
      if (blocked && tooDeep(h, ahead, nose, isHorse) && !(this.deepT > performance.now())) { this.deepT = performance.now() + 9000; h.say('too_deep', 1.6); }
    }
    if (step > 1e-4 || turn || x.backV) offWalls(h, x, dt, isHorse, len);
    const gy = h.floorAt(x.pos, x.pos.y + 0.5); if (gy !== null) x.pos.y = gy;
    s.pos.copy(x.pos); s.yaw = x.yaw; s.speed = x.speed || x.backV;
    // the body where it is now (update() placed it before this step): the rider is not a step ahead of his horse
    const o = isHorse ? x.H.o : x.C.g; o.position.copy(x.pos); o.rotation.y = x.yaw;
  }
  // ---- every frame: called animals walk up, the bodies are placed and animated
  // A scene of the story (letterbox) while he rides: the horse trotted on through it, 26 m in the first lines, and the
  // picture showed his back in the saddle.  He stands for it: off his own horse, which waits behind him out of the picture,
  // and he is in the saddle again when it is over and he is still there.  Another's horse, a car, an elephant: they halt
  sceneStops(on) {
    const h = this.h, s = h.state, x = this.horse, own = this.riding && x && !x.elephant && !(h.rides && h.rides.taken);
    if (on) {
      if (this.riding || this.driving) { this.gait = 0; this.back = 0; if (this.driving) this.chariot.speed = 0; else if (!x.elephant) x.speed = 0; }
      this.again = null; const back = [[0.6, -4.5], [-1.5, -4.2], [2, -3.6], [2.6, -2], [-2.6, -2]];
      if (this.driving) this.backFromTalk();
      if (!own) {           // the horse he has just got off stood between the two who talk
        if (x && !this.riding && !x.elephant && !x.R && x.state === 'waiting' && x.pos.distanceTo(s.pos) < 3.6) { x.pos.copy(this.footSpot({ pos: s.pos.clone(), yaw: s.yaw }, back)); }
        return;
      }
      const yaw = x.yaw; this.dismount(true); s.yaw = yaw;
      x.pos.copy(this.footSpot(x, back)); this.again = { x, t: 0 }; this.log.push('off for a scene'); return;
    }
    const A = this.again; this.again = null; if (!A || this.horse !== A.x || this.riding || this.driving || x.state !== 'waiting' || (h.game.sys && h.game.sys.vehicle) || x.pos.distanceTo(s.pos) > 7) return;
    x.pos.copy(s.pos); x.yaw = s.yaw; if (this.mount()) this.log.push('on again after the scene');
  }
  // a scene, and his chariot stands among those who talk: it stands off from them, he on it (ridepath.js talkRoom).  The
  // picture changes with the scene, so it may pass the people who stand round it, but no wall, tree or water
  backFromTalk() {
    const h = this.h, g = h.game, x = this.chariot, f = V(Math.sin(x.yaw), 0, Math.cos(x.yaw)), all = [...g.npcs.values()].filter((n) => !n.gone && n.pos).map((n) => g.sceneOf(n.pos)).filter((p) => p.distanceTo(x.pos) < 24);
    const T = talkRoom(x.pos, x.yaw, all, (dx, dz, m) => {
      const d = V(dx, 0, dz); for (const along of [-0.8, 1.2, 3.2]) { const a = x.pos.clone().addScaledVector(f, along), p = a.clone().addScaledVector(d, m); if (h.wallAhead(a, d, m + 0.8) || solidAt(h.world, p, 0.6) || h.moves.waterDepth(p) > 0.6) return false; const y = h.floorAt(p, x.pos.y + 0.8); if (y === null || Math.abs(y - x.pos.y) > 0.8) return false; }
      return true;
    });
    if (!T) return; x.pos.addScaledVector(V(T[1], 0, T[2]), T[0]); const y = h.floorAt(x.pos, x.pos.y + 0.8); if (y !== null) x.pos.y = y; h.state.pos.copy(x.pos); this.log.push('off from the talk ' + T[0]);
  }
  // what waits stands on the ground, asked twice a second: set down before the place had come to a slow phone, it stood 3 m
  // under the real ground (or over it) for good, and the button never said Mount.  The world's own floor (c.floorAt): in a
  // boat the hero's floorAt says deck wherever the water is deep (boat.js), and a horse left in the river rose to it
  footing(x, dt) {
    if ((x.footT = (x.footT || 0) - dt) > 0 || (this.h.game && this.h.game.cine)) return; x.footT = 0.5;
    const y = this.h.c.floorAt(x.pos, x.pos.y + 0.6); if (y !== null && Math.abs(y - x.pos.y) > 0.6) x.pos.y = y;
  }
  update(dt) {
    const h = this.h, s = h.state;
    const cine = !!(h.game && h.game.cine && !h.game.cine.lent); if (cine !== !!this.cineWas) { this.cineWas = cine; this.sceneStops(cine); }
    if (this.saddleUp) this.takeSaddle();
    const x = this.horse;
    if (x) {
      if (x.state === 'coming') this.come(x, dt);
      else if (x.state === 'waiting') { x.speed = 0; this.footing(x, dt); if (x.shy) this.shyStep(x, dt); else x.grazeT += dt; }
      x.H.o.position.copy(x.pos); x.H.o.rotation.y = x.yaw;
      // a gallop: the trot faster, the body pitching
      x.H.o.rotation.x = this.riding && this.gait === 4 ? Math.sin(performance.now() / 95) * 0.035 : 0;
      animateHorse(x.H, this.riding && x.backV ? -x.backV : x.speed, dt, x.state === 'waiting' && x.grazeT > 6 && h.moves.waterDepth(x.pos) < 0.2);          // (in the river it grazed with its head under the water)
    }
    const c = this.chariot;
    if (c) {
      if (c.state === 'coming') {
        // the stable hand drives it up beside the hero: the car 3 m to his right, the team ahead
        const right = V(-Math.cos(s.yaw), 0, Math.sin(s.yaw));
        if (!c.side || c.side0 !== s.yaw) {          // (a wall there, or his own horse: to his left; a horse on both sides of him: farther off)
          c.side0 = s.yaw; c.side = this.carSide();
        }
        const end = this.callGoal(s.pos.clone().addScaledVector(right, 3.0 * c.side)), goal = c.far ? end : this.roundCamera(c, end);
        const to = V(goal.x - c.pos.x, 0, goal.z - c.pos.z); const d = to.length();
        if (d < 0.35 || (d < 2 && c.pos.distanceTo(s.pos) < 3.3)) { c.state = 'waiting'; c.speed = 0; h.say('chariot_here', 1.5); }   // close enough to board (chariotNear 3.4 m)
        else {
          // close to the spot it slides in straight (a stable hand leads the team), turned the way the hero faces
          const want = d > 4 ? Math.atan2(to.x, to.z) : s.yaw; let dy = want - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * Math.min(1, dt * 2);
          c.speed = Math.max(1.2, Math.min(5, d * 1.2));   // no endless creep at the end
          const way = d > 4 ? V(Math.sin(c.yaw), 0, Math.cos(c.yaw)) : to.normalize(), go = d > 4 ? c.speed * dt : Math.min(d, c.speed * dt);
          // never through a house or a trunk: a wall in its way and it comes on from behind his back; again one (or 20 s on
          // the road), and it stands on open ground near him
          c.comeT = (c.comeT || 0) + dt;
          // he stands in the river: it waits at the edge, never on into deeper water
          const wet = h.moves.waterDepth(c.pos.clone().addScaledVector(way, go + CHARIOT.horseZ + 1.3));
          if (wet > 0.5 && wet > h.moves.waterDepth(c.pos) + 0.05) { c.state = 'waiting'; c.speed = 0; c.comeT = 0; h.say('chariot_here', 1.5); }
          else if (c.comeT > 20 || h.wallAhead(c.pos, way, go + 0.9) || solidAt(h.world, c.pos.clone().addScaledVector(way, go), 0.9)) {
            const q = !c.far && c.comeT < 20 && unseenSpot(h, 1.3); c.far = true;
            if (q) { c.pos.copy(q); c.yaw = Math.atan2(goal.x - q.x, goal.z - q.z); }
            else { const at = h.freeSpot(goal, 14, 2.4); if (h.moves.waterDepth(at) <= 0.5) { c.pos.copy(at); c.yaw = s.yaw; } c.state = 'waiting'; c.speed = 0; c.comeT = 0; h.say('chariot_here', 1.5); }
          } else c.pos.addScaledVector(way, go);
          const gy = h.world.heightAt(c.pos, false); if (gy !== null) c.pos.y = gy;
        }
      } else if (c.state === 'waiting') { c.speed = 0; this.footing(c, dt); }
      c.C.g.position.copy(c.pos); c.C.g.rotation.y = c.yaw;
      const roll = this.driving && c.backV ? -c.backV : c.speed; c.wheelA += (roll * dt) / CHARIOT.wheelR; c.C.wheels.rotation.x = c.wheelA;
      for (const hz of c.horses) animateHorse(hz, roll, dt);
    }
    if (this.transit) { this.transit.t += dt; if (this.transit.t >= this.transit.dur) this.transit = null; }
    if (x && !this.riding && h.hero && h.hero.rig && x.pos.distanceTo(h.state.pos) < 15) layAhead(h.hero.rig, saddleOf(x.H.o), MOVES.ride.legs);   // his clothes for the saddle, before he mounts
    if (x || c) this.pushed = keepOut(h, this);               // nobody stands inside the horse or the chariot (keepout.js)
  }
  // the way for a led animal at p: dir itself, else the first of a few turns to either side with no wall, trunk or prop
  // within step + look metres; null when there is none (only: dir or nothing)
  clearWay(p, dir, step, look, only = false) {
    const h = this.h;
    for (const a of only ? [0] : [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const d = a ? dir.clone().applyAxisAngle(V(0, 1, 0), a) : dir;
      const sx = d.z * 0.35, sz = -d.x * 0.35;          // from both flanks: he does not brush along a corner
      if (!h.wallAhead(V(p.x + sx, p.y, p.z + sz), d, step + look) && !h.wallAhead(V(p.x - sx, p.y, p.z - sz), d, step + look) && !h.wallAhead(p, d, step + look) && !deeperIn(h, p, p.clone().addScaledVector(d, step + look * 0.6), 0.35)) return d;
    }
    return null;
  }
  // a called horse comes up beside the hero: to his side (the side it comes from, or the open one by a wall), 1.8 m off,
  // never stopping behind him where the camera is; the last metres it walks straight in and turns the way he faces.
  // Big frames (a slow phone) cannot overshoot: the steps are capped by what is left of the way.
  // a called horse that finds no way comes on from behind his back; not while he sees it stand there (unless it must)
  fromBehind(x, must = false) {
    const h = this.h, W = h.game.sys.ways;
    if (!must && W.seenScene(x.pos) && h.game.lineOfSight(x.pos.clone().add(V(0, 1.3, 0)), h.camera.position)) return false;
    const q = unseenSpot(h, 0.6) || (must ? this.startSpot(7) : null); if (!q) return false;
    x.pos.copy(q); x.way = null; x.side = 0; x.speed = 0; return true;
  }
  come(x, dt) {
    const h = this.h, s = h.state;
    const right = V(-Math.cos(s.yaw), 0, Math.sin(s.yaw));
    const rel = V(x.pos.x - s.pos.x, 0, x.pos.z - s.pos.z);
    if (!x.side || rel.length() > 9) { x.side = rel.dot(right) >= 0 ? 1 : -1; x.sideOk = false; }
    const side = right.clone().multiplyScalar(x.side);
    let goal = s.pos.clone().addScaledVector(side, SIDE_M);
    if (!x.sideOk && rel.length() < 9) {          // a wall or a solid at that side: the other side (else a free spot near it)
      x.sideOk = true;
      const c = this.chariot; if (h.wallAhead(s.pos, side, SIDE_M + 0.6) || h.bumpInto(goal) || (c && c.state !== 'coming' && this.carOnHorse(c.pos, c.yaw, goal, s.yaw))) { x.side = -x.side; side.negate(); goal = s.pos.clone().addScaledVector(side, SIDE_M); }
    }
    goal = this.callGoal(goal);
    const to = V(goal.x - x.pos.x, 0, goal.z - x.pos.z); const d = to.length();
    x.comeT = (x.comeT || 0) + dt;
    // round the walls and houses, through the gate (game/ways.js): the next corner, the goal itself, or null: it waits for its way
    // (near him with no wall between: straight to him; a spot by a wall counts as too tight for the plan)
    const W = h.game && h.game.sys && h.game.sys.ways, straight = d < 14 && !h.wallAhead(x.pos, to.clone().normalize(), Math.max(0.1, d - 0.3)), via = W && W.on && !straight ? W.turnScene(x, x.pos, goal, dt) : goal, bend = via !== goal;
    if (bend) {
      if (via) to.set(via.x - x.pos.x, 0, via.z - x.pos.z);
      if (!via || x.comeT > 25) { x.speed = 0; if (x.comeT > 12 && !W.seenScene(x.pos) && !W.seenScene(goal)) { x.pos.copy(h.freeSpot(goal, 2, 0.5)); x.way = null; }
        else if (x.comeT > 12 && this.fromBehind(x)) x.comeT = 0;          // (he looks at the spot beside him)
        if (!via || x.way === null) return; }
    }
    // there; or long on the way close by (a wall, a crowd, the hero walking on): it stands where it is if within reach to
    // mount, else on free ground by its spot; it always arrives
    const reach = x.pos.distanceTo(s.pos) < 2.9;
    if (d < 0.3 || (x.comeT > 12 && !bend && (reach || d < 8)) || (reach && s.speed > 0.5 && x.comeT > 3)) {
      if (d >= 0.3 && !reach && s.pos.y - x.pos.y < 1.8) x.pos.copy(h.freeSpot(goal, 2, 0.5));          // (he is up on a roof: it waits below, not in the house)
      x.state = 'waiting'; x.speed = 0; x.yaw = s.yaw; x.comeT = 0; x.side = 0; x.stuckT = 0; x.flipped = false;
    } else if (d < 4.5 && !bend) {
      // the last metres: straight in at a walk, turning to the hero's way as he stands
      x.speed = Math.max(1.0, Math.min(3.2, d * 1.1));
      to.normalize(); const go = Math.min(d, x.speed * dt);
      // a trunk, a cart or a wall in the last steps: round it, else the other side of him; else it stands where it is
      const way = this.clearWay(x.pos, to, go, d < 1.6 ? 0.3 : 0.9);
      if (way) x.pos.addScaledVector(way, go); else if ((x.stuckT = (x.stuckT || 0) + dt) > 0.6) { x.stuckT = 0; if (reach) x.comeT = 99; else if (!x.flipped) { x.flipped = true; x.side = -x.side; } else x.comeT = 99; }
      const want = d < 2.2 ? s.yaw : Math.atan2(to.x, to.z); let dy = want - x.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); x.yaw += dy * Math.min(1, dt * 4);
    } else {
      const way = this.clearWay(x.pos, to.clone().normalize(), 0.5, 2.2) || to.clone().normalize();
      const want = Math.atan2(way.x, way.z); let dy = want - x.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); x.yaw += dy * Math.min(1, dt * 3);
      x.speed += ((d > 12 ? 9 : 3.6) - x.speed) * Math.min(1, dt * 2);
      const fwd = V(Math.sin(x.yaw), 0, Math.cos(x.yaw)); const step = Math.min(x.speed * dt, bend ? to.length() + 0.4 : Math.max(0.2, d - 4));
      if (this.clearWay(x.pos, fwd, step, 0.8, true)) x.pos.addScaledVector(fwd, step);
      else if (bend) {          // (a tight turn on its way round: at a walk)
        x.speed = 0; x.way.look = 0; to.normalize(); const q = this.clearWay(x.pos, to, 1.5 * dt, 0.1); if (q) { x.pos.addScaledVector(q, 1.5 * dt); x.speed = 1.5; x.stuckT = Math.max(0, (x.stuckT || 0) - dt * 0.5); }
        // (a gap a man goes through and no horse: from behind him then)
        else if ((x.stuckT = (x.stuckT || 0) + dt) > 2.5 && this.fromBehind(x, x.stuckT > 9)) x.stuckT = 0;
      } else {
        // held up: it slows and looks for a way; after a moment it comes on from behind the camera, never set down before his eyes
        x.speed = 0; x.stuckT = (x.stuckT || 0) + dt;
        if (x.stuckT > 1.2) { x.stuckT = 0; x.pos.copy(unseenSpot(h, 0.6) || this.startSpot(7)); x.side = 0; }
      }
    }
    const gy = h.world.heightAt(x.pos, false); if (gy !== null) x.pos.y = gy;
  }
  // where the hero's body goes: in the saddle, on the platform (null on foot)
  seat() {
    if (this.riding && this.horse) {
      const x = this.horse;
      // on the horse's back, which carries him in every gait (riding.js)
      const saddle = saddleOf(x.H.o), p = sitOn(V(), saddle, this.h.hero.rig, x.speed);
      if (!this.transit) return { pos: p, yaw: x.yaw, pose: 'ride', saddle };
      // getting on: up beside the horse with his legs together and his clothes hanging, down on its back, and only there
      // his legs part and the clothes lie round them (nobody sees under them on the way)
      const k = Math.min(1, this.transit.t / this.transit.dur), y = THREE.MathUtils.lerp(this.transit.from.y, p.y, THREE.MathUtils.smoothstep(k, 0, 0.55)) + 0.3 * Math.sin(Math.PI * Math.min(1, k / 0.72));
      p.lerpVectors(this.transit.from, p, THREE.MathUtils.smoothstep(k, 0.08, 0.6)); p.y = y;
      return k < 0.7 ? { pos: p, yaw: x.yaw, pose: 'getOn' } : { pos: p, yaw: x.yaw, pose: 'ride', saddle, astride: THREE.MathUtils.smoothstep(k, 0.62, 0.95) };
    }
    if (this.driving && this.chariot) {
      const c = this.chariot; const p = c.pos.clone().add(V(0, CHARIOT.deck + 0.04, 0)).addScaledVector(V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), 0.05);
      return { pos: p, yaw: c.yaw, pose: 'drive' };
    }
    return null;
  }
  shift(d) { for (const x of [this.horse, this.chariot]) if (x) x.pos.add(d); if (this.transit) this.transit.from.add(d); }
  // the long weapons the horse carries (doc 08 C5.6): a small bundle at its flank (not drawn: kept as data here)
  loadHorse() {}
  state() {
    return { riding: this.riding, driving: this.driving, gait: this.gait, horse: this.horse ? { state: this.horse.state, dist: Math.round(this.horse.pos.distanceTo(this.h.state.pos) * 10) / 10, speed: Math.round(this.horse.speed * 10) / 10, stamina: Math.round(this.horse.stamina) } : null,
      chariot: this.chariot ? { state: this.chariot.state, dist: Math.round(this.chariot.pos.distanceTo(this.h.state.pos) * 10) / 10, speed: Math.round(this.chariot.speed * 10) / 10, vehicle: this.chariot.vehicleId } : null };
  }
}
