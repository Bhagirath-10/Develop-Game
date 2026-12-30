// The satchel (doc 10 C4 "the bag", C9 food and medicine): eat and drink to heal (prana), to get the breath back
// (bala) and the focus (dhyana); four quick-use slots; and things picked up in the hand (doc 08 C8.2: a thrown stone
// makes a noise where it lands, a distraction): pick up a stone or a clay pot, drop it, or throw it where the camera
// looks.  The bag's things live in the mission's inventory (game.items) so the mission and the saves see them.
import * as THREE from 'three';
import { makeWeaponMesh } from './weapons.js';
import { RQ } from '../../render/quality.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// item effects (game/items/items.json stats; the cores of doc 08 C1 are folded into the bars in this preview)
export const FOOD = {
  item_meal_odana: { prana: 40, bala: 30, kind: 'eat' }, item_apupa: { prana: 20, bala: 20, kind: 'eat' }, item_saktu: { bala: 45, kind: 'eat' },
  item_milk: { prana: 10, bala: 10, kind: 'drink' }, item_curd: { prana: 25, bala: 10, kind: 'eat' }, item_honey: { dhyana: 25, bala: 10, kind: 'eat' },
  item_fruit_jujube: { bala: 15, kind: 'eat' }, item_water_skin: { bala: 15, kind: 'drink', uses: 5 }, item_herb_paste: { prana: 30, kind: 'salve' },
  item_bandage: { prana: 5, kind: 'salve' }, item_calm_draught: { dhyana: 60, kind: 'drink' },
  // horse fodder from the market (economy.js): fed to the horse standing by (its stamina)
  item_fodder_green: { horse: 20, kind: 'feed' }, item_barley_measure: { horse: 30, kind: 'feed' }, item_barley_ball: { horse: 50, kind: 'feed' },
};
const START = { item_meal_odana: 2, item_apupa: 2, item_saktu: 1, item_fruit_jujube: 3, item_water_skin: 1, item_herb_paste: 1, item_honey: 1 };
const EAT_S = 1.1;

// The phone's bag button.  false: a tap eats the first quick food, a long press opens the bag; true: a tap opens the bag (the
// quick food has its own button beside it).  Which of the two is the owner's to say; test_controls.mjs checks what stands here
export const BAG_OPENS_AT_TAP = false;          // (true: the Controls page says "Hold the Bag button", words.js: "Bag button" again)
export class Satchel {
  constructor(h) {
    this.h = h; this.local = new Map(); this.quick = ['item_apupa', 'item_meal_odana', 'item_water_skin', 'item_herb_paste'];
    this.waterUses = 5; this.eating = null; this.open = false; this.log = [];
    this.ate = new Map();          // how many of each he has eaten; a Retry gives back what he ate since the checkpoint (../skipped.js)
  }
  init() { for (const [k, n] of Object.entries(START)) if (this.count(k) === 0) this.give(k, n); }
  inv() { return this.h.game ? this.h.game.hub.inventory : null; }
  count(id) { const i = this.inv(); return i ? i.count(id) : this.local.get(id) || 0; }
  give(id, n = 1) { const i = this.inv(); if (i) i.give(id, n); else this.local.set(id, this.count(id) + n); }
  take(id, n = 1) { const i = this.inv(); if (i) i.take(id, n); else this.local.set(id, Math.max(0, this.count(id) - n)); }
  items() { return Object.keys(FOOD).filter((id) => this.count(id) > 0).map((id) => ({ id, n: id === 'item_water_skin' ? this.waterUses : this.count(id), kind: FOOD[id].kind })); }
  name(id) { return this.h.itemName(id); }
  // eat, drink or put on a salve: it takes a moment (the hand goes to the mouth), then the bars fill
  use(id) {
    const h = this.h, f = FOOD[id];
    if (!f || this.count(id) <= 0 || this.eating) return false;
    if (h.mount.driving) return false;
    if (f.horse && !(h.mount.horse && h.mount.horseNear(6))) { h.say('horse_first', 1.5); return false; }
    if (id === 'item_water_skin') { if (this.waterUses <= 0) return false; this.waterUses--; } else { this.take(id, 1); this.ate.set(id, (this.ate.get(id) || 0) + 1); }
    this.eating = { id, t: 0 };
    h.sound(f.kind === 'drink' ? 'drink' : 'eat');
    this.log.push('use ' + id);
    return true;
  }
  quickUse(i) { const id = this.quick[i]; if (!id) return false; return this.use(id); }
  update(dt) {
    const h = this.h, e = this.eating;
    if (e) {
      e.t += dt;
      if (e.t >= EAT_S) {
        const f = FOOD[e.id];
        if (f.horse && h.mount.horse) h.mount.horse.stamina = Math.min(100, h.mount.horse.stamina + f.horse);
        if (f.prana) h.heal(f.prana); if (f.bala) h.moves.bala = Math.min(100, h.moves.bala + f.bala); if (f.dhyana) h.bow.dhyana = Math.min(100, h.bow.dhyana + f.dhyana);
        h.toast(`${h.w(f.kind === 'drink' ? 'drank' : f.kind === 'feed' ? 'fed' : 'ate')}: ${this.name(e.id)}`, 1.5);
        this.eating = null;
      }
    }
    // the water bag fills again at the river (doc 10 C9)
    if (h.moves.wade || h.moves.swim) this.waterUses = 5;
  }
  pose() { return this.eating ? { t: Math.min(1, this.eating.t / EAT_S) } : null; }
}

// ---- things lying about that can be picked up, dropped and thrown: stones and clay pots near the start and the
// school's well (a few, made here), and whatever the hero drops
export class Carry {
  constructor(h) { this.h = h; this.things = []; this.held = null; this.flying = []; this.noises = []; this.log = []; }
  init() {
    const h = this.h, s = h.state; const fwd = V(Math.sin(s.yaw), 0, Math.cos(s.yaw)), right = V(-fwd.z, 0, fwd.x);
    // a few stones and a pot a little way off the start (the way the walker's people stand is in front)
    const spots = RQ.phone ? [[3.5, -2.2, 'stone'], [4.2, -2.8, 'stone'], [5.5, 2.6, 'pot']] : [[3.5, -2.2, 'stone'], [4.2, -2.8, 'stone'], [2.8, -3.4, 'stone'], [5.5, 2.6, 'pot']];
    for (const [a, r, kind] of spots) this.add(kind, h.freeSpot(s.pos.clone().addScaledVector(fwd, a).addScaledVector(right, r), 4, 0.3));
  }
  add(kind, pos) {
    const m = makeWeaponMesh(kind); m.position.copy(pos).add(V(0, kind === 'stone' ? 0.05 : 0, 0));
    this.h.scene.add(m);
    const t = { kind, pos: pos.clone(), mesh: m }; this.things.push(t); return t;
  }
  nearest(r = 1.6) {
    const p = this.h.state.pos; let best = null, bd = r;
    for (const t of this.things) { const d = Math.hypot(t.pos.x - p.x, t.pos.z - p.z); if (d < bd && Math.abs(t.pos.y - p.y) < 1.2) { bd = d; best = t; } }
    return best;
  }
  pickUp(t = this.nearest()) {
    const h = this.h; if (!t || this.held) return false;
    this.things.splice(this.things.indexOf(t), 1); h.scene.remove(t.mesh);
    this.held = t; h.weapons.refresh(); h.sound('pickup');
    this.log.push('picked ' + t.kind);
    return true;
  }
  drop() {
    const h = this.h, t = this.held; if (!t) return false;
    this.held = null; h.weapons.refresh();
    const fwd = V(Math.sin(h.state.yaw), 0, Math.cos(h.state.yaw));
    const p = h.state.pos.clone().addScaledVector(fwd, 0.6); const gy = h.floorAt(p, h.state.pos.y + 0.3); if (gy !== null) p.y = gy;
    this.add(t.kind, p); this.log.push('dropped ' + t.kind);
    return true;
  }
  // throw where the camera looks (a high arc), 14 m/s
  throw() {
    const h = this.h, t = this.held; if (!t) return false;
    this.held = null; h.weapons.refresh();
    const s = h.state; const dir = h.game ? h.game.aimDir() : V(Math.sin(s.camYaw), 0, Math.cos(s.camYaw));
    dir.y += 0.28; dir.normalize();
    const from = s.pos.clone().add(V(0, 1.6, 0)).addScaledVector(V(Math.sin(s.yaw), 0, Math.cos(s.yaw)), 0.3);
    const m = makeWeaponMesh(t.kind); m.position.copy(from); h.scene.add(m);
    this.flying.push({ kind: t.kind, pos: from, vel: dir.multiplyScalar(t.kind === 'pot' ? 10 : 15), mesh: m, age: 0 });
    h.sound('throw'); this.log.push('threw ' + t.kind);
    return true;
  }
  update(dt) {
    const h = this.h;
    for (const f of [...this.flying]) {
      f.age += dt; f.vel.y -= 9.8 * dt;
      const next = f.pos.clone().addScaledVector(f.vel, dt);
      // a foe struck by the stone (6, staggers), else the ground
      let hit = null;
      for (const a of h.actorsNear(next, 0.9)) { const c = a.pos(V()).add(V(0, 1.2, 0)); if (c.distanceTo(next) < 0.6) { hit = a; break; } }
      // a wall in its way: it drops at the wall's foot (it flew through houses)
      const go = next.clone().sub(f.pos), len = go.length(); go.y = 0; const flat = go.length();
      const at = f.pos.clone(); at.y -= 0.75;                 // (wallAhead looks 0.75 and 1.4 m above the point given)
      if (!hit && flat > 1e-4 && len > 0 && h.wallAhead(at, go.divideScalar(flat), Math.max(0, flat - 0.3))) { next.copy(f.pos).addScaledVector(go, -0.15); f.age = 9; }
      const gy = h.world.heightAt(next, false);
      if (hit || (gy !== null && next.y <= gy + 0.05) || f.age > 5) {
        if (hit && hit.revered) h.melee.spared(hit);
        else if (hit) { if (h.melee.isFoe(hit) && hit.kind === 'mission') h.game.sys.damage(hit.ref, 6, true, false); h.melee.react(hit, 'flinch', 0.5); }
        const land = hit ? hit.pos(V()) : next.setY(gy ?? next.y);
        h.scene.remove(f.mesh); this.flying.splice(this.flying.indexOf(f), 1);
        // a pot breaks; a stone lies where it fell
        if (f.kind === 'stone') this.add('stone', land.clone());
        this.noise(land, 8);
        h.sound(f.kind === 'pot' ? 'pot' : 'stone', land);
        this.log.push(`landed ${f.kind} ${hit ? 'on ' + hit.name() : ''}`);
        continue;
      }
      f.pos.copy(next); f.mesh.position.copy(next); f.mesh.rotation.x += dt * 8;
    }
    for (const n of this.noises) n.t -= dt;
    this.noises = this.noises.filter((n) => n.t > 0);
  }
  // a noise ring (doc 08 C8.2): watchers within it turn to look there for a while (the stone's distraction)
  noise(p, r) {
    const g = this.h.game; this.noises.push({ p: p.clone(), r, t: 3 });
    if (!g) return;
    const q = p.clone().sub(g.root.position);
    for (const w of g.stealthWatchers().keys()) if (w.pos.distanceTo(q) < r * 2.5) { w.faceTarget = q.clone(); w.lookAtNoise = performance.now() + 3500; }
    this.h.toast(this.h.w('noise'), 1);
  }
  shift(d) { for (const t of this.things) { t.pos.add(d); t.mesh.position.add(d); } for (const f of this.flying) { f.pos.add(d); f.mesh.position.add(d); } }
}
