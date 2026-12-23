// What a mission puts on ground whose houses are still being taken off (land/land.js clearTile: a second or two of work,
// in small pieces between the frames; ten seconds and more on a slow phone).  A person, a car or a jar gets its designed
// spot for the moment, though a house may still stand there, and is looked at once more when the houses are gone, against
// what stands there then: walls, trees and the stalls and sheds of the place.  Does he not fit, he is put on the nearest
// free spot, never before the player's eyes (out of the picture; when the player keeps looking, in a short dark), and not
// when he was touched, taken or talked to, or has gone somewhere since.
import * as THREE from 'three';
import { inPicture } from './comings.js';
import { parkAt, roomFor } from './set_down.js';

export const LOOK_S = 8, DARK_S = 0.45;          // (so long he waits for the player to look away; the short dark)
const PICK_M = 0.6, OUT_M = 7, CELL = 0.5;          // (a piece is taken from 1.3 m, he shall come close to it from any side he likes; so far out the ground is open; the step of the look)
const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// is a man at q (scene) in the mission's standing chariot or cart p, or in its team?
const inCar = (p, q) => { p.look.getWorldPosition(_w); const y = p.look.rotation.y, dx = q.x - _w.x, dz = q.z - _w.z, a = dx * Math.sin(y) + dz * Math.cos(y), b = dx * Math.cos(y) - dz * Math.sin(y); return a > -1.1 && a < (/chariot/.test(p.model) ? 3.6 : 2.7) && Math.abs(b) < 0.97; };
const _w = new THREE.Vector3();
export class Settled {
  constructor(g) { this.g = g; this.list = new Map(); this.counts = { early: 0, fitted: 0, moved: 0, dark: 0 }; }
  // put down just now: a person, a thing (kind 'npc', 'prop') or a pickup; room: the metres it needs round it
  put(x, kind, room = 0.4) { if (this.g.beingCleared(x.pos)) { this.list.set(x, { kind, room, was: x.pos.clone(), t: 0, asked: false }); this.counts.early++; } return x; }
  touched(id) { for (const x of this.list.keys()) if (x.id === id || x.entityId === id) this.list.delete(x); }
  clear() { this.list.clear(); }
  fits(x, L) {
    const g = this.g; if (!(g.solid && g.solid.on)) return true;
    if (L.kind === 'piece') return this.open(x.pos, PICK_M);
    if (x.car && !roomFor(g, x.pos, x.look.rotation.y, 'team')) return false;
    return g.solid.clearAt(g.sceneOf(x.pos), { r: L.room, self: x, people: false }) && this.open(x.pos, L.room + 1.2, x);
  }
  // can a man come from open ground (OUT_M away) to within `near` of p?  Walked in half steps, past walls, trunks, stalls,
  // the sheds of a place and what the mission has stood there
  open(p, near, self = null) {
    const g = this.g, S = g.solid; if (!(S && S.on)) return true; const c = g.sceneOf(p.clone()), y0 = g.world.heightAt(c, false); if (y0 === null) return true;
    const cars = [...g.props.values()].filter((p) => p.car && p.look && p !== self && p.obj.visible !== false);          // (the bodies the solid world knows end 20 m from the player)
    const h = new Map(), at = (i, j) => { const k = i * 1000 + j; if (h.has(k)) return h.get(k); const q = new THREE.Vector3(c.x + i * CELL, y0, c.z + j * CELL), y = g.world.heightAt(q, false); let v = null; if (y !== null) { q.y = y; if (S.clearAt(q, { r: 0.3, self, things: true }) && !cars.some((p) => inCar(p, q))) v = y; } h.set(k, v); return v; };
    const todo = [], been = new Set(), n = Math.ceil(near / CELL); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i, j) * CELL <= near && at(i, j) !== null) { todo.push([i, j]); been.add(i * 1000 + j); }
    todo.sort((a, b) => Math.hypot(...b) - Math.hypot(...a));
    while (todo.length) { const [i, j] = todo.pop(); if (Math.hypot(i, j) * CELL >= OUT_M) return true; const y = at(i, j); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (i + a) * 1000 + j + b; if (been.has(k)) continue; const z = at(i + a, j + b); if (z === null || Math.abs(z - y) > 0.6) continue; been.add(k); todo.push([i + a, j + b]); } }
    return false;
  }
  // the nearest spot round p a man can come to
  near(p, near, room, self = null) {
    const g = this.g; for (let r = 0; r <= 9; r += 1) for (let k = 0; k < (r ? 10 : 1); k++) { const a = k * 0.628 + r, q = g.onGround(new THREE.Vector3(p.x + Math.sin(a) * r, p.y, p.z + Math.cos(a) * r)); if (g.solid.clearAt(g.sceneOf(q.clone()), { r: room, things: true }) && this.open(q, near, self)) return q; }
    return null;
  }
  // one piece of several to be picked up (systems.js setupCollect): not in a shed's wall or under a cart
  piece(p) { this.list.delete(p); const L = { kind: 'piece', room: 0.3, was: p.pos.clone(), t: 0, asked: false }; if (this.g.beingCleared(p.pos)) { this.list.set(p, L); this.counts.early++; } else if (!this.fits(p, L)) { this.move(p, L); this.counts.moved++; } return p; }
  gone(x, L) { return x.gone || x.dead || x.down || x.taken || (x.pickups && x.pickups.some((p) => p.taken)) || flatD(x.pos, L.was) > 1 || (L.kind === 'npc' && !this.g.npcs.has(x.id)) || (L.kind === 'prop' && !this.g.props.has(x.id)); }
  seen(x) { const g = this.g; return !(g.sys.dark && g.sys.dark.t > 0.3) && inPicture(g.c.camera, g.sceneOf(x.pos), 1.5, 80); }
  update(dt) {
    if (!this.list.size) return; const g = this.g, sys = g.sys;
    const busy = !!(g.cine || g.choice || g.failInfo || (g.runner.dialogue && g.runner.dialogue.current));
    for (const [x, L] of this.list) {
      if (this.gone(x, L)) { this.list.delete(x); continue; } if (g.beingCleared(x.pos)) continue;
      if (!L.asked) { L.asked = true; if (this.fits(x, L)) { this.counts.fitted++; this.list.delete(x); continue; } }
      if (this.seen(x)) { L.t += dt; if (L.t > LOOK_S && !busy && !sys.dark && !sys.cuts.length) { sys.dark = { t: 0, km: null, snap: false, least: DARK_S }; if (g.fadeEl) g.fadeEl.classList.add('on'); this.counts.dark++; } continue; }
      this.list.delete(x); this.counts.moved++; this.move(x, L);
    }
  }
  move(x, L) {
    const g = this.g, car = x.car && g.solid && g.solid.on && parkAt(g, x.pos, x.look.rotation.y, 'team', 9), to = (car && car.at) || (g.solid && g.solid.on && this.near(x.pos, L.kind === 'piece' ? PICK_M : L.room + 1.2, L.room, x)) || g.onGround(g.free(x.pos, 8, L.room)), by = to.clone().sub(x.pos);
    g.hub.log(`${x.localId || x.tag || x.id}: a house stood there when it was put down; now ${flatD(to, x.pos).toFixed(1)} m on, clear of what stands there`);
    if (L.kind === 'pickup' || L.kind === 'piece') { x.pos.copy(to); x.mesh.position.add(by); return; }
    if (car) x.look.rotation.y = car.yaw; g.sys.moveThing(x, to); if (x.home && flatD(x.home, L.was) < 1) x.home.copy(to);
    for (const p of g.sys.pickups || []) if ((p.on ? p.on === x.id : p.entityId === x.id) && !p.taken) { p.pos.add(by); g.onGround(p.pos); p.mesh.position.add(by); const M = this.list.get(p); if (M) M.was.copy(p.pos); }          // (what lies by it goes along)
  }
}
