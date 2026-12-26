// From the saddle and the car: he talks to the person of his goal, and to a mounted man; on a phone and a pad the one button
// says Talk then and Get off has its own; four metres count, from horse to horse.  And no hoof and no wheel goes in through
// the door of a room.  The faults it was made for: "Speak to Suvarna" in the riders' trial, both on their horses, with only
// Get off on the screen (900 s); the chariot that stood in the king's hall.  No browser.   node preview/test_saddle_talk.mjs
import { code } from './doc21_world.mjs';
let bad = 0; const check = (t, ok, x) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${t}${ok || x === undefined ? '' : ' ' + JSON.stringify(x)}`); if (!ok) bad++; };
async function look(cut) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), out = {};
  const world = (touch, seat, goal, dist, mounted, speed = 0) => {
    const n = { id: 'npc1', npcId: 'npc_x_rider', localId: 'rider', pos: V(0, 0, dist), loaded: true, mountObj: mounted ? {} : null, obj: {}, role: {} };
    const m = { riding: seat === 'horse', driving: seat === 'car', horse: { speed, state: 'ridden', pos: V() }, chariot: { speed, pos: V() }, horseNear: () => false, chariotNear: () => false };
    const g = Object.create(M.Game.prototype), h = Object.create(M.HeroControl.prototype), S = Object.create(M.Social.prototype); let said = null;
    Object.assign(g, { npcs: new Map([['npc1', n]]), props: new Map(), state: { pos: V(), yaw: 0, speed }, root: new T.Group(), c: { heroControls: h }, sys: { isFoe: () => false }, triggers: { offered: null }, runner: { tracker: { active: goal ? [{ state: 'active', count: () => 1, def: { type: goal, target: 'npc_x_rider' } }] : [] } }, inputLocked: () => false, hub: { log() {} }, bus: { emit: (k, e) => { said = [k, e.npcId]; } }, hud: { toast() {}, named: (a, b) => a + b, t: (x) => x, name: (x) => x } });
    Object.defineProperty(h, 'game', { value: g }); Object.assign(h, { mount: m, state: g.state, ui: { isTouch: touch }, input: { device: touch ? 'touch' : 'kb' }, bow: { aiming: false }, social: S, acts: { contextFirst: () => null, contextLast: () => null }, rides: { contextAction: () => null }, carry: { nearest: () => null }, melee: { isFoe: () => false }, walkers: () => [], actorFor: (k, x) => ({ kind: k, ref: x, id: x.id, loaded: true, pos: (o) => (o || V()).copy(x.pos) }) });
    S.h = h; S.menu = null; S.openMenu = () => { said = ['menu']; }; g.interact = M.Game.prototype.interact.bind(g); const act = h.contextAction(); if (act === 'mission' || act === 'talk') S.interact(act === 'mission' ? g.interact : null);
    return { act, said: said && said.join(' ') };
  };
  out.phone = world(true, 'horse', 'talk_to', 3.4, true); out.car = world(true, 'car', 'talk_to', 3.4, false); out.choose = world(true, 'horse', 'choose', 3, true);
  out.other = world(true, 'horse', null, 3.6, true); out.walker = world(true, 'horse', null, 2, false); out.fast = world(true, 'horse', 'talk_to', 3, true, 6); out.far = world(true, 'horse', 'talk_to', 4.6, true); out.keys = world(false, 'horse', 'talk_to', 3, true);
  // the door: a room 10 m deep with its middle at 0,0, the door toward +z, steps of 2.8 m before it
  const SP = Object.create(M.ScenePlaces.prototype), g = { origin0: { x: 0, y: 0 }, root: { position: V() } }; g.kmToF0 = (k) => V(k.x * 1000, 0, -k.y * 1000); g.f0ToKm = (p) => ({ x: p.x / 1000, y: -p.z / 1000 }); SP.g = g; SP.yards = [{ at: { x: 0, y: 0 }, c: 1, s: 0, w: 5.5, d: 5.5, x: 0, step: 2.8, out: 12.4 }]; g.places = SP;
  const mt = Object.create(M.Mount.prototype); mt.h = { game: g }; const at = (a, b) => (mt.atDoor ? mt.atDoor(V(0, 0, a), V(0, 0, b)) : null);
  // and every goal at a place in that room is done from where the horses stand (15.7 m from its middle here), on foot it is not: a race's mark, a road, a visit, a delivery, a passenger brought there
  const S = SP.yards[0], stand = S.d + S.step + 4.2, me = { x: 0, y: -stand / 1000 }, loc = { x: 0, y: 0 }, mount = { driving: true }; g.c = { heroControls: { mount } }; Object.assign(g, { hud: { setBlip() {} }, bus: { emit() {} }, props: new Map() });
  const hall = { ring: (p, r) => (SP.ring ? SP.ring(p, r) : r) }, ctx = (d) => ({ hub: { world: hall, npcs: {}, bus: { on: () => () => {}, emit() {} } }, def: {}, doneObjectives: new Set(), playerVehicle: 'car', positionOf: (id) => (/^loc/.test(id) ? loc : me), resolveLocation: () => loc, playerPosition: () => me, playerDistanceTo: (id) => (/^loc/.test(id) ? stand : 1), nearest: () => null, matches: () => false, setFlag() {}, runner: null });
  const goal = (type, more = {}) => { const o = new M.OBJECTIVES[type]({ id: 'x', type, location: 'loc_hall', radius_m: 8, ...more }, ctx()); o.unfetched = () => false; try { o.onTick(0.1); } catch (e) { if (process.env.DBG) console.log(type, e.message); /* what it does once it is done needs the whole game */ } return !!o.ruleMet; };
  const race = () => { const W = Object.create(M.MissionWorld.prototype), r = { on: true, t: 0, next: 0, laps: 1, perLap: 9, rivals: [], route: [{ km: loc, id: 'loc_hall' }, { km: { x: 9, y: 9 }, id: 'far' }], lanes: { cars: new Map() } }; W.g = g; W.race = r; Object.defineProperty(W, 'ctx', { value: ctx() }); g.state = { pos: V(), yaw: 0 }; g.heroF0 = () => V(0, 0, stand); mount.chariot = { pos: V(0, 0, stand), yaw: 0 }; W.updateRace(0.1); return r.next === 1; };
  const all = () => ({ race: race(), drive_chariot: goal('drive_chariot'), go_to: goal('go_to'), deliver: goal('deliver'), escort: goal('escort', { target: 'npc_x', params: {} }) });
  out.rings = { car: all() }; mount.driving = false; out.rings.foot = { go_to: goal('go_to'), escort: goal('escort', { target: 'npc_x', params: {} }) };
  out.door = { in: at(9, 8), before: at(12, 9), away: at(4, 7), beside: mt.atDoor ? mt.atDoor(V(9, 0, 0), V(8, 0, 0)) : null }; return out;
}
const r = await look(null);
check('on a phone in the saddle, the person of his goal mounted 3.4 m before him: the button talks, and it is his talk', r.phone.act === 'mission' && r.phone.said === 'TalkedTo npc_x_rider', r.phone);
check('on the chariot too', r.car.act === 'mission' && r.car.said === 'TalkedTo npc_x_rider', r.car);
check('a goal that chooses with him counts as a talk', r.choose.act === 'mission' && r.choose.said === 'TalkedTo npc_x_rider', r.choose);
check('another mounted man: the talk menu, from the saddle', r.other.act === 'talk' && r.other.said === 'menu', r.other);
check('a man on foot whom nobody asks him to talk to: Get off, as before', r.walker.act === 'dismount', r.walker);
check('at a trot he does not talk: Get off', r.fast.act === 'dismount', r.fast);
check('4.6 m off is too far', r.far.act === 'dismount', r.far);
check('on the keys F gets off and E talks, as before', r.keys.act === 'dismount', r.keys);
check('a team stops before the steps of a room, drives up to them and out again, and past the house', r.door.in === 'door' && r.door.before === null && r.door.away === null && r.door.beside === null, r.door);
check('from where his team stops before the door every goal in the room is done, a race too; on foot it is not', Object.values(r.rings.car).every(Boolean) && !Object.values(r.rings.foot).some(Boolean), r.rings);
const mark = await look([['game/systems.js', '(this.g.places && this.g.places.ring ? this.g.places.ring(mark.km, 12) : 12)', '12']]);
check('with the race mark at 12 m again this check fails', mark.rings.car.race === false && mark.rings.car.go_to, mark.rings);
const old = await look([['game/player/hero.js', "(this.ui.isTouch || this.input.device === 'pad' ? this.saddleTalk() : null) || ", '']]);
check('without the repair this check fails', old.phone.act === 'dismount' && old.phone.said === null, old.phone);
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
