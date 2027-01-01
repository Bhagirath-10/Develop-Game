// Who rides with the player stands on the floor of his chariot (params.passenger of drive_chariot): "Drive Karna's chariot",
// and Karna ran behind it.  When he is beside it he steps up, behind the driver and to one side; he stays on as long as the
// player drives and nothing else is asked of him, and steps down beside the wheel when a scene begins (its camera needs people
// who stand apart), when the player gets off, or when he has to walk, fight or flee.
// The floor holds two at the sides; a third stands behind them at the open back, and the two then stand further forward.  A fourth
// keeps by the chariot as before (systems.js keepNear).
// A person of the story who walks with him (task follow_player) comes up too while a goal has him drive: Dyuman, who teaches
// him to hold the reins, ran behind the wheels for 1.4 km.  Those the goal names have the first places; no beast, no troop, no
// nameless man, nobody a goal needs on the ground.  He steps down as that goal is over and the chariot stands, at once when
// something asks for him (a talk with him, a fight).  Check: test_aboard.mjs.
import { onDry, ANKLE } from './dry_ground.js';
import * as THREE from 'three';
import { CHARIOT } from './player/mount.js';
import { plainProp } from './prop_plain.js';
export const PLACES = [[0.33, -0.3], [-0.33, -0.3], [0, -0.42]], FULL = [[0.38, -0.1], [-0.38, -0.1], [0, -0.42]], REACH = 4.5, STEP_S = 0.45;          // [to the side, forward] on the floor; metres; seconds
const ON_SACK = [-0.35, -0.2], SACK_Y = 0.33;          // the slow bullock cart: one friend sits on its left sack
const DRIVER = [0.24, 0.24], WARRIOR = [-0.22, -0.24];          // on the chariot of the one who is followed (params.driver)
const STAYS = new Set([null, undefined, '', 'idle', 'follow_player']);          // the tasks of one who has nothing else to do
const DRIVES = new Set(['drive_chariot', 'race']), FIGHTS = new Set(['defeat', 'survive', 'defend']);
const NAMELESS = /^npc_[as]_|^npc_horse/, MANY = /_x\d+$/;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Who comes along to a place (task walk_to, the place of a way goal of this stage) sets out when that goal has its turn: he
// walked off during the scene or the night watch before it, and the scene spoke to his back.
const LEGS = new Set(['go_to', 'escort', 'follow', 'drive_chariot', 'reach_unseen', 'race', 'deliver']);
export function notYet(tracker, place) {
  if (!tracker || !tracker.stage || tracker.stage.complete_when === 'any') return false; let open = false;
  for (const o of tracker.active) {
    if (o.def.location === place && LEGS.has(o.def.type)) return open && o.state === 'active';
    if (!o.def.optional && (o.state === 'active' || o.state === 'waiting')) open = true;
  }
  return false;
}

// what stands on the floor behind him on a drive with params.cargo ("Careful with the jars, suta", and the car was empty)
const LOADS = { jars: [['jar_sealed', -0.36, -0.74], ['jar_sealed', 0, -0.78], ['jar_sealed', 0.36, -0.74]], fragile: [['jar_sealed', -0.36, -0.66], ['sack', 0.05, -0.74], ['jar_sealed', 0.4, -0.66]] };
export class Aboard {
  constructor(sys) { this.sys = sys; this.on = new Map(); }          // person -> { place, t, from }
  // the chariot the player drives now.  On the slow bullock cart, its floor full of sacks, there is one place, on a sack: Kshema, who should
  // bring the iron home with him, ran behind the wheels for the whole way.  Not where it carries logs, stone or gifts
  get slow() { const x = this.sys.ox; return !!x; }
  car() { const s = this.sys, m = s.g.c.heroControls && s.g.c.heroControls.mount; return s.vehicle && !(s.ox && s.ox.logs && s.ox.logs.visible) && m && m.driving && m.chariot ? m.chariot : null; }
  at(car, place) {          // a place on the floor (the places of people are frame 0, the chariot's is the scene's)
    const [x, z] = this.slow ? ON_SACK : ([...this.on.values()].some((o) => o.place === 2) ? FULL : PLACES)[place], s = Math.sin(car.yaw), c = Math.cos(car.yaw), p = car.pos.clone().sub(this.sys.g.root.position);
    return p.add(V(c * x + s * z, CHARIOT.deck + (this.slow ? SACK_Y : 0.04), -s * x + c * z));
  }
  // the goal says he rides (params.passenger)
  named(n) { const s = this.sys; return s.passengers ? !!s.vehicle && s.passengers().includes(n) : s.passengerOf(n); }
  // the goal whose turn it is (a stage opens all its goals at once: the talk at the tent stands open during the drive there)
  turn() { const c = this.sys.ctx, T = c && c.runner && c.runner.tracker, o = T && T.active.find((x) => x.state === 'active' && !x.def.optional); return o ? o.def : null; }
  asks(n, d) { return FIGHTS.has(d.type) || !!d.target && (d.target === n.localId || d.target === n.npcId); }
  // one who only walks with him: may he ride now?
  comes(n) {
    if (n.task !== 'follow_player' || n.escort || !n.npcId || NAMELESS.test(n.npcId) || MANY.test(n.model || '') || n.animalObj || (n.role && (n.role.animal || n.role.mount)) || n.raceCar || n.paceCar || n.pace || n.carFor || n.mounted || n.rideOn || n.borne || n.folk || n.reins) return false;
    const d = this.turn(); if (!d || !(DRIVES.has(d.type) || (d.params && d.params.on_cart))) return false;          // (a thief on the moving cart is shaken off by driving)
    return this.sys.entities(n.localId).length < 2;
  }
  keeps(n) { const car = this.car(), d = this.turn(); return this.comes(n) || (n.task === 'follow_player' && !!car && Math.abs(car.speed || 0) > 0.8 && !(d && this.asks(n, d))); }          // (he does not jump off while it rolls)
  // the places kept for those the goal names who are not up yet
  kept() { return this.sys.passengers ? this.sys.passengers().filter((x) => x.rig !== undefined && !x.gone && !x.down && !x.dead && !this.on.has(x)).length : 0; }
  // (a camera lent to one who speaks out of sight is no scene: nobody steps down for it, seen_speaker.js)
  scene() { const c = this.sys.g.cine; return !!c && !c.lent; }
  // asked by keepNear for everyone who keeps by the player: true = he is on the chariot (or stepping up)
  take(n) {
    if (this.on.has(n)) return true;
    const car = this.car(); if (!car || this.scene() || n.rig === undefined || n.down || n.dead) return false;
    const named = this.named(n); if ((!named || this.slow) && !this.comes(n)) return false; if (this.slow && this.on.size) return false;
    const p = car.pos.clone().sub(this.sys.g.root.position); if (Math.hypot(p.x - n.pos.x, p.z - n.pos.z) > REACH) return false;
    if (!named && this.on.size + this.kept() >= PLACES.length) return false;
    if (named && this.on.size >= PLACES.length) { const last = [...this.on].reverse().find(([, S]) => S.comes); if (last) this.down(last[0]); }
    const taken = new Set([...this.on.values()].map((s) => s.place)), place = PLACES.findIndex((_, i) => !taken.has(i)); if (place < 0) return false;
    this.on.set(n, { place, t: 0, from: n.pos.clone(), comes: !named }); if (this.slow && this.sys.g.acting) { this.sits = n; this.sys.g.acting.perform(n.id, 'sit', { loop: true }); } return true;
  }
  stays(n) {
    if (n.gone || n.retired || n.down || n.dead || this.scene()) return false; const S = this.on.get(n), named = this.named(n);
    if (S && S.comes && named) S.comes = false; return named || (S && S.comes ? this.keeps(n) : STAYS.has(n.task));
  }
  down(n) {
    const S = this.on.get(n); if (!S) return; this.on.delete(n); if (this.sits === n) { this.sits = null; const A = this.sys.g.acting; if (A && A.stop) A.stop(n.id); } if (n.gone) return;
    const g = this.sys.g, m = g.c.heroControls.mount, car = m && m.chariot, [side, back] = [[1.9, 0], [-1.9, 0], [0, 2]][S.place], sin = Math.sin(car && car.yaw), cos = Math.cos(car && car.yaw);          // each to his own place: beside the one wheel, the other, behind the car
    if (!car) { this.sys.moveThing(n, g.onGround(n.pos.clone())); return; }
    const p = car.pos.clone().sub(g.root.position).add(V(cos * side - sin * back, 0, -sin * side - cos * back)); this.sys.moveThing(n, onDry(g, g.onGround(g.free(p, 3, 0.4)), ANKLE));          // (the car stood at a ferry, and the old king got down into the river)
  }
  // params.cargo of a drive, one who is brought home dead ("..._body"): he lies under a cloth on a board at the driver's right,
  // from the front rail out over the open back, as long as that goal is open
  body(car) {
    const T = this.sys.ctx && this.sys.ctx.runner.tracker, o = T && T.active.find((x) => x.state === 'active' && x.def.type === 'drive_chariot' && (/_body$/.test((x.def.params || {}).cargo || '') || LOADS[(x.def.params || {}).cargo])), to = o && car ? car.C.g : null;
    if (this.dead && this.dead.parent !== to) { this.dead.parent.remove(this.dead); this.dead = null; }
    if (!to || this.dead) return; const g = this.dead = new THREE.Group(), y = CHARIOT.deck + 0.06, L = LOADS[o.def.params.cargo];
    if (L) { for (const [m, x, z] of L) { const q = plainProp(m, null); if (!q) continue; q.position.set(x, 0, z); q.scale.setScalar(0.6); g.add(q); } g.position.set(0, y, 0); g.name = 'cargo'; to.add(g); return; }
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 1.95), new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.9 })), m = plainProp(o.def.params.cargo);
    b.castShadow = true; b.position.set(0, 0, 0); m.position.set(0, 0.02, 0); m.scale.x = 0.72; g.add(b, m); g.position.set(-0.31, y, -0.55); g.name = 'cargo'; to.add(g);
  }
  leave() { for (const n of [...this.on.keys()]) this.down(n); this.off(); }
  // a scene in which somebody of that chariot speaks: he steps down for it.  In one that only looks at it they stay on ("One chariot. A
  // boy in armour too big for him": the boy came without his driver)
  talking(d) {
    const g = this.sys.g; if (!this.scene()) return false; const c = ((g.def && g.def.dialogue) || []).find((x) => x.id === g.cine.conv); if (!c) return true;
    const on = [d.target, d.params.driver, ...(d.params.riders || [])].flatMap((id) => (id ? this.sys.entities(id) : [])); return c.lines.some((l) => on.includes(g.npcByMission(l.speaker)));
  }
  // who holds the reins of a chariot that goes with him, and who stands on it (params.driver, params.riders of a follow or an escort).
  // "Behind Shalya and Karna": Karna had a chariot under him, and Shalya, who drives it, went on foot behind; Krishna's chariot
  // rolled empty beside Krishna.  The driver stands at the front of the floor, the warrior a step behind him at the other side
  crew() {
    const g = this.sys.g, T = this.sys.ctx && this.sys.ctx.runner.tracker, o = T && T.active.find((x) => x.state === 'active' && /^(follow|escort)$/.test(x.def.type) && x.def.params && (x.def.params.driver || x.def.params.riders) && !this.talking(x.def)), P = o && o.def.params;
    const who = o ? this.sys.entities(o.def.target).filter((x) => !x.gone) : [], lead = who.find((x) => x.raceCar && x.rig) || null, prop = lead ? null : who.find((x) => x.look && x.obj.visible !== false && this.sys.teams && this.sys.teams.of(x)) || null, on = lead || prop, D = this.held;
    if (D && D.on !== on) this.off(); if (!on) return; const U = prop && this.sys.teams.of(prop).units[0], at = lead ? lead.pos : U.at, yaw = lead ? lead.yaw : U.yaw, s = Math.sin(yaw), c = Math.cos(yaw);
    if (!this.held) { this.held = { on, lead, at, yaw, men: new Map() }; if (lead) { const r = lead.rig.root.position; r.x += WARRIOR[0]; r.z += WARRIOR[1]; } }
    const H = this.held; H.yaw = yaw; H.at = at;
    [[P.driver, DRIVER, 'drive'], ...(P.riders || []).map((id) => [id, WARRIOR, null])].forEach(([id, [x, z], act]) => {
      const n = id && this.sys.entities(id).find((q) => q.rig && !q.gone && !q.down && !q.dead); if (!n || (n === lead)) return;
      if (!H.men.has(n)) { H.men.set(n, n.task); n.task = null; n.reins = true; if (n.path) n.path = null; if (act && g.acting) g.acting.perform(n.id, act, { loop: true }); }
      n.pos.copy(at).add(V(c * x + s * z, CHARIOT.deck + 0.04, -s * x + c * z)); n.obj.position.copy(n.pos); n.yaw = yaw; n.obj.rotation.y = yaw; n.speed = 0;
    });
  }
  off() {
    const D = this.held; if (!D) return; this.held = null; const g = this.sys.g; if (D.lead && D.lead.rig) { const r = D.lead.rig.root.position; r.x = r.z = 0; }
    let k = 1; for (const [n, task] of D.men) { n.reins = false; if (n.task === null) n.task = task; if (g.acting) g.acting.stop(n.id); if (n.gone) continue; this.sys.moveThing(n, onDry(g, g.onGround(g.free(D.at.clone().add(V(Math.cos(D.yaw) * 1.9 * k, 0, -Math.sin(D.yaw) * 1.9 * k)), 3, 0.4)), ANKLE)); k = -k; }
  }
  // every logic step, after the people and the chariot have moved
  update(dt) {
    this.crew(); const car = this.car(); this.body(car); if (!this.on.size) return;
    for (const [n, S] of [...this.on]) {
      if (!car || !this.stays(n)) { this.down(n); continue; }
      S.t += dt; const k = Math.min(1, S.t / STEP_S), p = this.at(car, S.place), y = p.y;
      if (k < 1) { p.lerpVectors(S.from, p, k); p.y = S.from.y + (y - S.from.y) * Math.min(1, k * 1.6) + 0.12 * Math.sin(Math.PI * k); }
      n.pos.copy(p); n.obj.position.copy(p); n.yaw = S.aim ?? car.yaw; n.obj.rotation.y = n.yaw; n.speed = 0;          // (he turns to whom he shoots at: rathin.js)
    }
  }
}
