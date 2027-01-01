// The hero rows a boat himself (params.boat_ride of any objective that ends at a place on the water; the C# runtime needs
// none of it):  { "boat": "<id of a spawned boat>", "with": ["nila"], "logs": 4, "burning": true, "load": { "kind": "pots", "count": 9, "from": "set_pots" } }
// He is put into the boat on the nearest water, the stick steers it as it steers his feet, and it runs against the bank
// where the river ends.  logs: that many trunks drift down on him (burning: the forest burns above); one that hits the
// boat hurts him and throws it aside.  with: they sit in it; load: boat_load.js, 1 draw call.  At the goal he steps ashore.  Cost: a trunk is 1 draw call, a burning one 2.
import * as THREE from 'three';
import { WATER_Y } from './player/moves.js';
import { audio } from '../audio/audio.js';
import { makeFire } from './big_scenes.js';
import { stepAshore, walksOn } from './shore.js';
import { makeLoad, SEATS, SEAT_Y } from './boat_load.js';
import { RQ } from '../render/quality.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z), DEEP = 0.3, deck = () => WATER_Y + 0.12;
const WORDS = { land: { en: 'Step ashore. Go on along the bank.', hi: 'किनारे उतरो। किनारे-किनारे आगे चलो।' }, go: { en: 'You row. Keep to the open water.', hi: 'तुम नाव खे रहे हो। खुले पानी में रहो।' }, logs: { en: 'Tree trunks in the river! Steer round them.', hi: 'नदी में पेड़ के तने! उनसे बचकर निकलो।' }, fire: { en: 'Burning trunks! Steer round them.', hi: 'जलते हुए तने! उनसे बचकर निकलो।' }, hit: { en: 'A trunk hit the boat!', hi: 'तना नाव से टकराया!' } };
export class BoatRide {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.on = null; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => { const r = e.def && e.def.params && e.def.params.boat_ride; if (r && r.boat) { this.end(false); this.on = { d: e.def, c: r, aboard: false, logs: [], yaw: 0, t: 0 }; } });
    for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => { if (this.on && this.on.d.id === e.objectiveId) this.end(true); });
    for (const k of ['MissionEnded', 'MissionRetry']) b.on(k, () => this.end(false));
  }
  say(k, s = 2.6) { const w = WORDS[k]; this.g.hud.toast(w[this.g.hud.lang] || w.en, s); audio.ui('objective'); }
  get waits() { return !!(this.on && !this.on.aboard && !this.on.landed); }      // he is about to be put into it
  get aboard() { return !!(this.on && this.on.aboard); }
  wet(p) { const h = this.g.ground(p); return h !== null && h !== undefined && h < WATER_Y - DEEP; }
  goalAt() { const d = this.on.d, id = d.location || d.target, km = id && this.sys.ctx && this.sys.ctx.resolveLocation(id); return km ? this.g.kmToF0(km) : null; }
  board() {
    const O = this.on, g = this.g, hc = g.c.heroControls, x = this.sys.entities(O.c.boat)[0], hero = g.heroF0(); if (!hc || !x) return;
    let best = null; for (let r = 0; r <= 90 && !best; r += 6) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, p = hero.clone().add(V(Math.sin(a) * r, 0, Math.cos(a) * r)); if (this.wet(p) && this.wet(p.clone().add(V(Math.sin(a) * 4, 0, Math.cos(a) * 4)))) { best = p.add(V(Math.sin(a) * 4, 0, Math.cos(a) * 4)); break; } if (!r) break; }
    if (!best) return; const mt = hc.mount; if (mt.driving) mt.leaveChariot(); else if (mt.riding) mt.dismount(true);
    const goal = this.goalAt(), to = goal ? flat(goal).sub(flat(best)) : V(0, 0, 1); O.yaw = Math.atan2(to.x, to.z); best.y = deck(); g.placeHero(best, O.yaw); O.boat = x; O.aboard = true; if (x.look) { x.look.position.copy(x.base || x.pos); O.oarLook = O.oarLook || this.paddle(); x.look.add(O.oarLook); }      // (a thing spawned at his feet is shown a little aside: game.js)
    const m = hc.moves, depth = m.waterDepth, floor = hc.floorAt; O.undo = () => { m.waterDepth = depth; hc.floorAt = floor; };
    m.waterDepth = () => 0;                      // he stands in the boat, he does not swim; the bank stops the boat
    hc.floorAt = (p) => { const g = this.g, h = hc.world.heightAt(p, false); return h !== null && h + (g.places && g.root ? g.places.lift(p.clone().sub(g.root.position), h) : 0) < WATER_Y - DEEP ? deck() : null; };          // (a hill of a set in a flood is a bank too)
    O.crew = [].concat(O.c.with || []).map((id) => this.sys.entities(id)[0]).filter((n) => n && !this.sys.isProp(n)); O.crew.forEach((n) => { n.path = null; n.ai = () => { n.speed = 0; return true; }; n.inBoat = { task: n.task }; n.task = 'sit'; }); if (RQ.phone) for (const n of O.crew.slice(1)) if (n.rig) n.rig.plain = true;          // (the second and third in the simple body: 5 draws less each)
    if (O.c.load && !O.load) this.load(O);
    this.say('go', 3); if (O.c.logs) O.told = 5;
  }
  // what the goal says is in it: pots, goats
  load(O) {
    const L = O.load = { it: null }, l = O.c.load, from = l.from && this.sys.entities(l.from)[0], had = from && (from.look || from.obj); if (had) had.visible = false;          // (no longer on the bank)
    makeLoad(l.kind, l.count, this.g.c.heroControls, RQ.phone).then((it) => { if (!it) return; if (O.load !== L) { it.dispose(); return; } L.it = it; (O.boat.look || O.boat.obj).add(it.mesh); }).catch(() => {});
  }
  unload(O) { const L = O.load; if (!L) return; O.load = null; if (L.it) L.it.dispose(); }
  // they are no longer in the boat: their own mind and task again
  off(O) { for (const n of O.crew || []) { n.ai = null; if (n.inBoat) { if (n.task === 'sit') n.task = n.inBoat.task; n.inBoat = null; } if (n.rig) n.rig.plain = false; } this.unload(O); }
  end(ashore) {
    const O = this.on; if (!O) return; this.on = null; if (O.undo) O.undo(); if (O.oarLook && O.oarLook.parent) O.oarLook.parent.remove(O.oarLook); this.off(O); for (const l of O.logs) this.g.root.remove(l.o);
    if (O.aboard && ashore) { this.on = O; const goal = this.goalAt(); this.on = null; const g = this.g, hero = g.heroF0(); if (goal && flat(goal).distanceTo(flat(hero)) < 90) { const up = (p) => g.ground(p), way = flat(goal).sub(flat(hero)).normalize(); let at = g.free(goal.clone(), 8, 0.6); if (!walksOn(up, at, way) && !walksOn(up, at, way.clone().negate())) at = stepAshore(up, hero, way); if (at) { g.onGround(at); g.placeHero(at, g.state.yaw); this.ashore(O.crew || [], at, way); } } }
  }
  // who sat in the boat steps ashore with him, to both sides of him, on dry ground (they stayed where the boat was, standing on the water)
  ashore(crew, at, dir) {
    const g = this.g, side = V(dir.z, 0, -dir.x), dry = (p) => { const h = g.ground(p); return h !== null && h !== undefined && h > WATER_Y - 0.1; };
    crew.forEach((n, i) => { const s = (i % 2 ? 1 : -1) * (1.3 + (i >> 1)); let p = null; for (const [f, k] of [[0.8, 1], [2.2, 1], [3.6, 1], [2.2 + i, 0.3], [0, 0]]) { p = at.clone().addScaledVector(dir, f).addScaledVector(side, s * k); if (dry(p)) break; } this.sys.moveThing(n, g.onGround(p)); });
  }
  // his paddle: it dips beside the boat as he rows
  paddle() {
    const o = new THREE.Group(), m = this.bark || (this.bark = new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 1 })); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.7, 6), m), b = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.46, 0.03), m); b.position.y = -0.95; s.position.y = -0.1; o.add(s, b); return o;
  }
  trunk() {
    const o = new THREE.Group(), R = this.bark || (this.bark = new THREE.MeshStandardMaterial({ color: 0x33241a, roughness: 1 })); const t = new THREE.Mesh(this.stem || (this.stem = new THREE.CylinderGeometry(0.24, 0.32, 4.4, 8).rotateZ(Math.PI / 2)), R); t.position.y = 0.06; o.add(t);
    if (this.on.c.burning) o.add(makeFire([[0, 0.2, 0, 1.9, 0.15, 1.2, 1]], { flames: 18, smoke: 6, sparks: 8, rise: 8, glow: [[0, 0, 3.2]] })); return o;
  }
  drift(l, hero, dir, first) {              // a trunk comes down the river from ahead of him
    const side = V(dir.z, 0, -dir.x); for (let k = 0; k < 6; k++) { const p = flat(hero).addScaledVector(dir, (first ? 26 : 44) + Math.random() * 26).addScaledVector(side, (Math.random() * 2 - 1) * (k < 3 ? 6 : 14)); if (this.wet(p)) { l.pos.copy(p); l.pos.y = WATER_Y; l.o.visible = true; l.hit = false; l.turn = Math.random() * 3; return; } } l.o.visible = false; l.pos.copy(hero).addScaledVector(dir, -60);
  }
  update(dt) {
    const O = this.on; if (!O || O.landed) return; const g = this.g; if (!O.aboard) { O.look = (O.look || 0) - dt; if (!this.sys.dark && O.look <= 0) { O.look = 0.4; this.board(); } return; } const S = g.state, hero = g.heroF0(), goal = this.goalAt();
    if (!this.wet(hero)) { O.dry = (O.dry || 0) + dt; if (O.dry > 1) { O.undo(); O.aboard = false; O.dry = 0; this.board(); return; } } else O.dry = 0;      // brought to another place: again to the water
    // the bank before the goal: he steps ashore there and walks the rest
    if (goal) { const to = flat(goal).sub(flat(hero)), m = to.length(); to.normalize(); if (m < 100 && !this.wet(hero.clone().addScaledVector(to, 3)) && !this.wet(hero.clone().addScaledVector(to, 7))) {
      O.undo(); O.aboard = false; O.landed = true; this.off(O); for (const l of O.logs) l.o.visible = false; const at = stepAshore((p) => g.ground(p), hero, to);
      if (at) { g.placeHero(g.onGround(at), Math.atan2(to.x, to.z)); this.ashore(O.crew, at, to); } this.say('land', 2.2); return; } }
    if (S.pos.y < deck() - 0.02) S.pos.y = deck();      // placed or thrown aside: never on the river's bed
    O.t += dt; let d = S.yaw - O.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); O.yaw += d * Math.min(1, dt * 2.4);
    const at = hero.clone(); at.y = WATER_Y - 0.1 + Math.sin(O.t * 1.7) * 0.03; this.sys.moveThing(O.boat, at); if (O.boat.look) O.boat.look.rotation.y = O.yaw; else O.boat.obj.rotation.y = O.yaw;
    if (S.speed > 0.4 && g.c.heroControls.heroGesture) { O.oar = (O.oar || 0) - dt; if (O.oar <= 0) { O.oar = 1.1; g.c.heroControls.heroGesture('work_row', 1.05); } }
    if (O.oarLook) { const w = O.oar === undefined ? 0 : (1.1 - O.oar) / 1.1 * Math.PI * 2; O.oarLook.position.set(-0.42, 1.12, 0.42 + Math.cos(w) * 0.22); O.oarLook.rotation.set(-0.35 * Math.cos(w), 0, -0.42 + Math.sin(w) * 0.12); }
    const sn = Math.sin(O.yaw), cs = Math.cos(O.yaw);
    O.crew.forEach((n, i) => { const [x, z] = SEATS[Math.min(i, SEATS.length - 1)], p = at.clone().add(V(x * cs + z * sn, SEAT_Y, z * cs - x * sn)); n.pos.copy(p); n.obj.position.copy(p); n.yaw = O.yaw; n.obj.rotation.y = O.yaw; n.speed = 0; });
    if (O.load && O.load.it && O.d.params.fragile_counter && this.sys.ctx) O.load.it.left(O.load.it.n - this.sys.ctx.getCounter(O.d.params.fragile_counter));          // (a broken pot is gone)
    if (!O.c.logs || !goal) return; const dir = flat(goal).sub(flat(hero)); if (dir.length() < 24) { for (const l of O.logs) l.o.visible = false; return; } dir.normalize();
    if (O.told !== undefined) { O.told -= dt; if (O.told > 0) return; O.told = undefined; this.say(O.c.burning ? 'fire' : 'logs', 3); }
    while (O.logs.length < Math.min(5, O.c.logs)) { const l = { o: this.trunk(), pos: V(), first: true, turn: 0, hit: false }; g.root.add(l.o); O.logs.push(l); this.drift(l, hero, dir, true); }
    for (const l of O.logs) {
      l.pos.addScaledVector(dir, -1.7 * dt); l.o.position.copy(l.pos); l.o.position.y = WATER_Y - 0.02 + Math.sin(O.t * 1.3 + l.turn) * 0.05; l.o.rotation.y = Math.atan2(dir.x, dir.z) + 0.5 * Math.sin(l.turn + O.t * 0.2);
      const w = flat(hero).sub(flat(l.pos)), ax = V(Math.cos(l.o.rotation.y), 0, -Math.sin(l.o.rotation.y)), k = Math.max(-2.2, Math.min(2.2, w.dot(ax))), away = w.addScaledVector(ax, -k), m = away.length();
      if (!l.hit && l.o.visible && m < 1.25) { l.hit = true; this.sys.hurtHero(O.c.burning ? 14 : 9); this.say('hit', 1.6); const p = S.pos.clone().addScaledVector(m > 0.01 ? away.normalize() : V(dir.z, 0, -dir.x), 1.4); if (g.c.heroControls.floorAt(p, p.y) !== null) S.pos.copy(p); S.speed *= 0.3; }
      if (flat(l.pos).sub(flat(hero)).dot(dir) < -9) this.drift(l, hero, dir, false);
    }
  }
  // for the autopilot: a point beside the trunk that is in his way, or null
  steer(hero, goal) {
    const O = this.on; if (!this.aboard) return null; const dir = flat(goal).sub(flat(hero)).normalize(), side = V(dir.z, 0, -dir.x); let best = null, bd = 15;
    for (const l of O.logs) { if (!l.o.visible || l.hit) continue; const w = flat(l.pos).sub(flat(hero)), a = w.dot(dir), s = w.dot(side); if (a > -2 && a < bd && Math.abs(s) < 3.6) { bd = a; best = hero.clone().addScaledVector(dir, Math.max(3, a * 0.6)).addScaledVector(side, s > 0 ? s - 5 : s + 5); } }
    return best && this.wet(best) ? best : null;
  }
}
