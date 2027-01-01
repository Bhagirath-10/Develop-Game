// What a mission puts on ground whose houses are still being taken off (land/land.js clearTile: a second or two of work,
// in small pieces between the frames; ten seconds and more on a slow phone).  A person, a car or a jar gets its designed
// spot for the moment, though a house may still stand there, and is looked at once more when the houses are gone, against
// what stands there then: walls, trees and the stalls and sheds of the place.  Does he not fit, he is put on the nearest
// free spot, never before the player's eyes (out of the picture; when the player keeps looking, in a short dark), and not
// when he was touched, taken or talked to, or has gone somewhere since.
import * as THREE from 'three';
import { inPicture } from './comings.js';
import { darken } from './dark.js';
import { byCars, stepBeside, roomFor, lane, standAt, turnAt, dry, noteCar } from './set_down.js';
import { roleOf } from './acting_rules.js';
import { animalCount } from './acting_animals.js';

export const LOOK_S = 8, DARK_S = 0.45;          // (so long he waits for the player to look away; the short dark)
const PICK_M = 0.6, OUT_M = 7, CELL = 0.5, ASIDE_M = 6.5;          // (a piece is taken from 1.3 m, he shall come close to it from any side he likes; so far out the ground is open; the step of the look)
const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// is a man at q (scene) in the mission's standing chariot or cart p, or in its team?
const inCar = (p, q) => { if (p.look) p.look.getWorldPosition(_w); else _w.copy(p.pos); const y = p.look ? p.look.rotation.y : p.yaw, dx = q.x - _w.x, dz = q.z - _w.z, a = dx * Math.sin(y) + dz * Math.cos(y), b = dx * Math.cos(y) - dz * Math.sin(y); return a > -1.34 && a < (!p.look || /chariot|^ox_cart/.test(p.model) ? 4.1 : 3.2) && Math.abs(b) < 0.97; };
const _w = new THREE.Vector3();
export class Settled {
  constructor(g) { this.g = g; this.list = new Map(); this.counts = { early: 0, fitted: 0, moved: 0, dark: 0, aside: 0 }; }
  // put down just now: a person, a thing (kind 'npc', 'prop') or a pickup; room: the metres it needs round it
  put(x, kind, room = 0.4) { if (this.g.beingCleared(x.pos) || (x.car && this.away(x.pos))) { this.list.set(x, { kind, room, was: x.pos.clone(), t: 0, asked: false }); this.counts.early++; } this.beside(x, kind); if (kind !== 'pickup' && this.g.earlyGround) this.g.earlyGround.put(x); return x; }
  // who is put down on the place of a mission's chariot or cart steps beside it, and so do those who stand where one is put down;
  // not who rides, drives or is carried
  beside(x, kind) {
    const g = this.g; if (kind !== 'npc' && !x.car) return;
    for (const n of kind === 'npc' ? [x] : g.npcs.values()) {
      if (n.gone || n.dead || n.down || n.path || n.raceCar || n.reins || n.mounted || n.rideOn || n.borne || n.heldDown || (g.sys && g.sys.passengerOf && g.sys.passengerOf(n))) continue;
      const R = roleOf(n.model, n.localId, n.npcId); n.beast = !!R.animal; n.rowN = R.row ? animalCount(R.animal, R.count) : 1; const s = stepBeside(g, n, n.beast, n.rowN); if (!s) continue;
      if (n.home && flatD(n.home, n.pos) < 1) n.home.copy(s.at); n.pos.copy(s.at); if (n.obj) n.obj.position.copy(s.at); if (s.yaw !== null) { n.yaw = s.yaw; n.rowSide = s.side; if (n.obj) n.obj.rotation.y = s.yaw; } this.counts.beside = (this.counts.beside || 0) + 1;
      const L = this.list.get(n); if (L) L.was.copy(s.at);
    }
  }
  // is the town's own ground there not in yet?  (a car stood on nothing then: every turn had room, and the stables came in
  // round it; seen when he was brought there from far and the mission began at once)
  away(p) { const g = this.g, k = g.f0ToKm(p); return !!(g.sys && g.sys.builtTile && g.sys.builtTile(k) && !g.world.tileAt(k.x, k.y)); }
  touched(id) { for (const x of this.list.keys()) if (x.id === id || x.entityId === id) this.list.delete(x); }
  clear() { this.list.clear(); }
  fits(x, L) {
    const g = this.g; if (!(g.solid && g.solid.on)) return true;
    if (L.kind === 'piece') return this.open(x.pos, PICK_M, this.thing(x));
    if (x.car && !(roomFor(g, x.pos, x.look.rotation.y, 'stood') && lane(g, x.pos, x.look.rotation.y, 'team') && byCars(g, x.pos, x.look.rotation.y, x))) return false;
    return g.solid.clearAt(g.sceneOf(x.pos), { r: L.room, self: x, people: false }) && this.open(x.pos, L.room + 1.2, x);
  }
  // the player's own chariot, kept from the road before and left close to what the mission has stood here, waits a little
  // way off (it closed the way to the wheels he has to look at).  Asked as a scene's pictures begin and as pieces are laid
  // out, never while he drives, while the mission wants it, or before his eyes; true: it was led aside
  aside(unseen = false) {
    const g = this.g, m = g.c.heroControls && g.c.heroControls.mount, c = m && m.chariot; if (!c || !c.pos || m.driving || m.wanted || g.sys.vehicle || c.state === 'coming' || !(g.solid && g.solid.on)) return false;
    const here = c.pos.clone().sub(g.sceneOf(new THREE.Vector3())), things = [...[...g.props.values()].filter((p) => !p.gone && p.pos && p.car), ...(g.sys.pickups || []).filter((p) => !p.taken && p.pos)].map((p) => p.pos).filter((p) => flatD(p, here) < 40);
    const mid = (p, yaw) => new THREE.Vector3(p.x + Math.sin(yaw) * 2, p.y, p.z + Math.cos(yaw) * 2), free = (p, yaw, d) => things.every((q) => flatD(q, mid(p, yaw)) > d); if (free(here, c.yaw, ASIDE_M)) return false;
    if (!unseen && inPicture(g.c.camera, c.pos, 2, 80)) return false;
    for (let r = 6; r <= 30; r += 2) for (let k = 0; k < 14; k++) { const a = c.yaw + Math.PI + k * 0.449, q = new THREE.Vector3(here.x + Math.sin(a) * r, here.y, here.z + Math.cos(a) * r); if (!free(q, c.yaw, ASIDE_M + 1.5) || !dry(g, q)) continue;
      const t = turnAt(g, q, c.yaw, 'team'); if (t === null || !free(q, t, ASIDE_M + 1.5)) continue; c.pos.copy(g.sceneOf(g.onGround(q))); c.yaw = t; c.speed = 0; this.counts.aside++; return true; }
    return false;
  }
  // can a man come from open ground (OUT_M away) to within `near` of p?  Walked in half steps, past walls, trunks, stalls,
  // the sheds of a place and what the mission has stood there
  open(p, near, self = null) {
    const g = this.g, S = g.solid; if (!(S && S.on)) return true; const c = g.sceneOf(p.clone()), y0 = g.world.heightAt(c, false); if (y0 === null) return true;
    const cars = [...g.props.values()].filter((p) => p.car && p.look && p !== self && p.obj.visible !== false), own = g.c.heroControls && g.c.heroControls.mount; if (own && own.chariot && own.chariot.pos && !own.driving) cars.push(own.chariot);          // (the bodies the solid world knows end 20 m from the player)
    if (near === PICK_M && cars.some((p) => inCar(p, c))) return false;          // (a piece lies beside a cart, not under its edge)
    const h = new Map(), at = (i, j) => { const k = i * 1000 + j; if (h.has(k)) return h.get(k); const q = new THREE.Vector3(c.x + i * CELL, y0, c.z + j * CELL), y = g.world.heightAt(q, false); let v = null; if (y !== null) { q.y = y; if (S.clearAt(q, { r: 0.3, self, things: true }) && !cars.some((p) => inCar(p, q))) v = y; } h.set(k, v); return v; };
    const todo = [], been = new Set(), n = Math.ceil(near / CELL); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i, j) * CELL <= near && at(i, j) !== null) { todo.push([i, j]); been.add(i * 1000 + j); }
    todo.sort((a, b) => Math.hypot(...b) - Math.hypot(...a));
    while (todo.length) { const [i, j] = todo.pop(); if (Math.hypot(i, j) * CELL >= OUT_M) return true; const y = at(i, j); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (i + a) * 1000 + j + b; if (been.has(k)) continue; const z = at(i + a, j + b); if (z === null || Math.abs(z - y) > 0.6) continue; been.add(k); todo.push([i + a, j + b]); } }
    return false;
  }
  // the nearest spot round p a man can come to
  near(p, near, room, self = null) {
    const g = this.g; for (let r = 0; r <= 9; r += 1) for (let k = 0; k < (r ? 10 : 1); k++) { const a = k * 0.628 + r, q = g.onGround(new THREE.Vector3(p.x + Math.sin(a) * r, p.y, p.z + Math.cos(a) * r)); if (g.solid.clearAt(g.sceneOf(q.clone()), { r: room, self, things: true }) && this.open(q, near, self)) return q; }
    return null;
  }
  // the thing a piece is, where it is one: it is not in its own way (the axle pin lay at his feet, its light two steps on: he
  // stood on the pin and had it not), and where the light is moved it goes along
  thing(x) { const p = x.entityId && this.g.props.get(x.entityId); return p && !p.car && !(p.look && p.look.userData && p.look.userData.big) && flatD(p.pos, x.pos) < 0.5 ? p : null; }
  // one piece of several to be picked up (systems.js setupCollect): not in a shed's wall or under a cart
  piece(p) { this.list.delete(p); const L = { kind: 'piece', room: 0.3, was: p.pos.clone(), t: 0, asked: false }; if (this.g.beingCleared(p.pos)) { this.list.set(p, L); this.counts.early++; } else if (!this.fits(p, L)) { this.move(p, L); this.counts.moved++; } return p; }
  gone(x, L) { return x.gone || x.dead || x.down || x.taken || (x.pickups && x.pickups.some((p) => p.taken)) || flatD(x.pos, L.was) > 1 || (L.kind === 'npc' && !this.g.npcs.has(x.id)) || (L.kind === 'prop' && !this.g.props.has(x.id)); }
  seen(x) { const g = this.g; return !(g.sys.dark && g.sys.dark.t > 0.3) && inPicture(g.c.camera, g.sceneOf(x.pos), 1.5, 80); }
  update(dt) {
    if (!this.list.size) return; const g = this.g, sys = g.sys;
    const busy = !!(g.cine || g.choice || g.failInfo || (g.runner.dialogue && g.runner.dialogue.current));
    for (const [x, L] of this.list) {
      if (this.gone(x, L)) { this.list.delete(x); continue; } if (g.beingCleared(x.pos) || (x.car && this.away(x.pos))) continue; if (x.car && g.places) g.places.ensure(g.f0ToKm(x.pos), 90);
      if (!L.asked) { L.asked = true; if (x.car) noteCar(g, 'looked at', x.pos, x.look.rotation.y); if (this.fits(x, L)) { this.counts.fitted++; this.list.delete(x); this.beside(x, L.kind); continue; } }
      if (this.seen(x)) { L.t += dt; if (L.t > LOOK_S && !busy && !sys.dark && !sys.cutsNow.length) { sys.dark = { t: 0, km: null, snap: false, least: DARK_S }; darken(g, 'road', true); this.counts.dark++; } continue; }
      this.list.delete(x); this.counts.moved++; this.move(x, L);
    }
  }
  move(x, L) {
    const g = this.g, car = x.car && g.solid && g.solid.on && standAt(g, x.pos, x.look.rotation.y, x), to = (car && car.at) || (g.solid && g.solid.on && this.near(x.pos, L.kind === 'piece' ? PICK_M : L.room + 1.2, L.room, L.kind === 'piece' ? this.thing(x) : x)) || g.onGround(g.free(x.pos, 8, L.room)), by = to.clone().sub(x.pos);
    g.hub.log(`${x.localId || x.tag || x.id}: a house stood there when it was put down; now ${flatD(to, x.pos).toFixed(1)} m on, clear of what stands there`);
    if (L.kind === 'pickup' || L.kind === 'piece') { const p = this.thing(x); x.pos.copy(to); x.mesh.position.add(by); if (p && !(g.sys.pickups || []).some((q) => q !== x && q.entityId === p.id)) g.sys.moveThing(p, to); return; }          // (the thing goes along with its light)
    if (x.car) noteCar(g, car ? 'moved to' : 'moved, no place found', to, car ? car.yaw : x.look.rotation.y);
    if (car) x.look.rotation.y = car.yaw; g.sys.moveThing(x, to); if (x.home && flatD(x.home, L.was) < 1) x.home.copy(to);
    for (const p of g.sys.pickups || []) if ((p.on ? p.on === x.id : p.entityId === x.id) && !p.taken) { p.pos.add(by); g.onGround(p.pos); p.mesh.position.add(by); const M = this.list.get(p); if (M) M.was.copy(p.pos); }          // (what lies by it goes along)
    this.beside(x, L.kind);
  }
}
