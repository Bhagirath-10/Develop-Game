// Twelve doors of Hastinapura that open (plan 27, section 6; package M11).  A lamp hangs beside each (door_lamp.js); the round button says "Enter", it is dark for less than half a second, and he stands in
// a room (town_rooms.js, indoor.js) with a person to talk to and things to use: arrows and a small game of the hammer at the smith's, a lost coin at the potter's, a cloak and a back way at the dyer's,
// dice for money, a loan, gold in a chest while its lady sleeps, a bed, a healer, the fire, old kings, a tale of the war, a room of his own.
//   while a mission runs no door opens (what it wants may be in the street); begins one while he is inside, he stands before the door again
//   saved inside: he comes back before the door (indoor.on.outside: ui/session.js, heroes.js)
//   the watch: saw a guard him go in, they stand at the door for WAIT_S and it does not help him to sit there; saw him none, they search the streets and lose him as always.  The inn and the dye house
//   have a back door, and who goes out by the dyer's in another cloak is lost to them
// What is kept for ever (the saves' flags, 'doors'): what he owes, the day of each thing that is there once a day, how far the tale is.
import * as THREE from 'three';
import { indoor, inRoom, floorY, LIFT } from './indoor.js';
import { ROOMS, buildRoom } from './town_rooms.js';
import { DOOR_WORDS, ACTS_OF } from './town_doors_words.js';
import { OUT } from './door_lamp.js';
import { darken } from './dark.js';
import { W } from './player/words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), BLACK_MS = 240, BODY_MS = 450, REACH = 1.9, TALK_M = 2.4, WAIT_S = 90, NEAR_M = 30;
const PRICE = { bed: 0.05, meal: 0.05, back: 0.1, heal: 0.05, offer: 0.05, loan: 1, debt: 1.2, day: 0.1, coin: 0.2, gold: 1.5 };
const CAT = { item_arrow_reed: { p: 0.2 }, item_sword_copper: { p: 6 }, item_herb_paste: { p: 0.1 }, item_bandage: { p: 0.02 } };          // (as in economy.js CAT, which brings the whole fight with it; test_town_doors.mjs holds them together)
const STAKE = { s10: 0.1, s50: 0.5 }, THROWS = 12;          // (so many games a day)
for (const lang of ['en', 'hi']) if (W[lang]) for (const k of ACTS_OF) if (W[lang][k] == null) W[lang][k] = DOOR_WORDS[lang].b[k];

// (in a room no mark of a far place hangs in the air)
const CSS = 'body.indoor .gg-pin, body.indoor #labels .label.poi { display: none !important; }';
export function make(o) { document.head.append(Object.assign(document.createElement('style'), { textContent: CSS })); return new Doors(o); }
class Doors {
  constructor(o) { this.o = o; this.g = null; this.busy = false; this.talk = null; this.game = null; this.log = []; this.lastSaid = ''; this.t = 0; this.rand = Math.random; }
  get h() { return this.g.c.heroControls; }
  lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(part, k, more) { const L = DOOR_WORDS[this.lang()]; return String((L[part] || {})[k] ?? DOOR_WORDS.en[part][k] ?? k).replace(/\{(\w)\}/g, (m, q) => (more && more[q] !== undefined ? more[q] : m)); }
  money(n) { return this.g.economy ? this.g.economy.money(n) : String(n); }
  toast(k, more, secs = 3) { const t = this.w('t', k, more); this.log.push(t); this.g.hud.toast(t, secs); }
  // ------------------------------------------------------------ what is remembered
  get mem() { if (!this._m || this._raw !== this.g.flags.get('doors')) { this._raw = this.g.flags.get('doors'); try { this._m = JSON.parse(this._raw || '{}'); } catch { this._m = {}; } } return this._m; }
  keep(k, v) { const m = this.mem; m[k] = v; this._raw = JSON.stringify(m); this.g.flags.set('doors', this._raw); }
  day() { return (this.g.sys && this.g.sys.day) || 1; }
  today(k) { return this.mem['d_' + k] === this.day(); }
  done(k) { this.keep('d_' + k, this.day()); }

  // ------------------------------------------------------------ the doors of the loaded tiles
  list() { const L = []; for (const e of this.o.world.tiles.values()) if (e.place && e.place.openDoors) L.push(...e.place.openDoors); return L; }
  allowed() {
    const g = this.g, h = this.h; if (!g || !h || this.busy || indoor.on || !g.economy) return false; if (h.mount.riding || h.mount.driving || (h.carry && h.carry.held)) return false;
    return !g.inputLocked() && !g.runner.busy && g.runner.state !== 'stage' && g.runner.state !== 'failed' && !(g.heat && (g.heat.busting || g.heat.parley));
  }
  // the door at hand (its place in the scene, for the round button), or null
  near() {
    this.at = null; if (!this.close || !this.allowed()) return null; const p = this.g.state.pos;
    for (const d of this.close) { const q = this.spot(d, 0); if (Math.hypot(q.x - p.x, q.z - p.z) < REACH && Math.abs(q.y - p.y) < 2) { this.at = d; return q; } } return null;
  }
  // a place out from the door (scene)
  spot(d, m, name = '') { const g = this.g, x = (name ? d.bx : d.x) + (name ? d.bnx : d.nx) * m, y = (name ? d.by : d.y) + (name ? d.bny : d.ny) * m, p = g.kmToF0({ x: x / 1000, y: y / 1000 }), k = g.ground(p); p.y = k === null ? 0 : k; return p.add(g.root.position); }
  yawOut(d, back) { return Math.atan2(back ? d.bnx : d.nx, -(back ? d.bny : d.ny)); }

  // ------------------------------------------------------------ in and out
  dark(fn, wait) {
    const g = this.g, me = {}; this.busy = true; darken(g, me, true); setTimeout(() => {
      try { fn(); } catch (e) { console.error('town_doors', e); if (indoor.on) this.strike(); }
      const t0 = performance.now(), light = () => { if (wait && !wait() && performance.now() - t0 < BODY_MS) { setTimeout(light, 30); return; } darken(g, me, false); this.busy = false; }; setTimeout(light, 40);
    }, BLACK_MS);
  }
  enter(d) {
    const g = this.g, H = g.heat, hot = !!(H && H.level > 0), seen = hot && (H.seen || H.list.some((n) => H.standing(n) && n.sees)); this.from = performance.now();
    this.dark(() => { this.goIn(d, seen); if (hot) this.toast(seen ? 'wait' : 'unseen', null, 4); else g.hud.toast(this.w('name', d.id), 2.2); }, () => this.people.every((n) => n.loaded || n.gone));
  }
  goIn(d, seen = false) {
    const g = this.g, s = g.state, night = g.hour < 6 || g.hour >= 18.5, R = buildRoom(g, d.id, night), a = this.yawOut(d), at = g.kmToF0({ x: d.rx / 1000, y: d.ry / 1000 }), y = this.o.world.heightAt(g.sceneOf(at), false) || 0;
    R.group.position.set(at.x, y - g.root.position.y + LIFT, at.z); R.group.rotation.y = a; g.root.add(R.group); R.group.updateMatrixWorld(true); this.people = []; this.d = d; this.night = night; this.steps = 0;
    const F = this.spot(d, OUT), km = this.o.world.toWorldKm(F), deg = (((Math.PI - a) * 180 / Math.PI) % 360 + 360) % 360;
    document.body.classList.add('indoor'); Object.assign(R, { id: d.id, turn: a, door: d, hold: seen ? { t: WAIT_S } : null, outside: { x_km: +km.x.toFixed(5), y_km: +km.y.toFixed(5), z_m: +F.y.toFixed(2), heading_deg: +deg.toFixed(1) }, keep: () => [R.group, ...this.people.map((n) => n.obj)] }); indoor.on = R;
    ROOMS[d.id].people.forEach((q, i) => this.person(q, i)); const c = ROOMS[d.id].come; { const q = ROOMS[d.id].people[0], z = this.people[0] ? this.people[0].at0 : [q.x, q.z], t = Math.atan2(z[0] - c[0], z[1] - c[1]) + 0.24, w = t > 0 ? t - Math.PI : t + Math.PI; this.put(this.toScene(c[0], c[1]), a + Math.PI + Math.max(-0.45, Math.min(0.45, w))); }          // (who lives here is seen beside him, not hidden behind his back)
    { const w = this.h.weapons; if (w && w.drawn) w.holster(); }          // (nobody walks into a house with a drawn sword)
    if (d.id === 'rich' && night) setTimeout(() => { if (indoor.on === R) this.toast('sneak', null, 4); }, 1600); this.log.push('in ' + d.id);
  }
  toScene(x, z) { const R = indoor.on, c = Math.cos(R.turn), s = Math.sin(R.turn), o = R.group.position, r = this.g.root.position; return V(o.x + r.x + x * c + z * s, floorY(R), o.z + r.z + z * c - x * s); }
  person(q, i) {
    const g = this.g, id = `door_${indoor.on.id}${i}`, asleep = q.bed && this.night; if (g.npcs.has(id)) g.despawnNpc(id);
    g.spawnNpc({ npcId: 'npc_door_' + indoor.on.id + (i ? i : ''), char: q.char, model: 'villager', localId: null, location: null, entityId: id }); const n = g.npcs.get(id); if (!n) return;
    let [x, z] = [q.x, q.z], yaw = q.yaw; if (asleep) { x = q.bedAt ? q.bedAt[0] : x; z = q.bedAt ? q.bedAt[1] : z; yaw = q.bedYaw ?? yaw; }
    const p = this.toScene(x, z).sub(g.root.position); p.y -= 0.012; if (asleep) p.y += q.bedH || 0; g.placeNpc(n, p); n.home = p.clone(); n.yaw = yaw + indoor.on.turn; n.obj.rotation.y = n.yaw; n.task = null; n.door = true; n.asleep = !!asleep; n.at0 = [x, z]; n.act0 = asleep ? 'sleep' : q.act; n.doorBed = asleep ? { y: p.y, yaw: n.yaw } : null; n.floorN = 9; if (g.acting) g.acting.perform(id, n.act0, { loop: true }); this.people.push(n);
  }
  put(p, yaw) { const s = this.g.state; s.pos.copy(p); s.vy = 0; s.speed = 0; s.yaw = s.camYaw = yaw; s.camPitch = -0.2; if (this.h.moves) this.h.moves.vy = 0; if (this.g.trail) this.g.trail.push(this.g.heroF0()); }
  // out by the front door, or by the back one
  leave(back = false, then = null) {
    const d = this.d, g = this.g; this.shut(); this.dark(() => {
      this.strike(); const p = this.spot(d, OUT, back ? 'b' : ''), q = g.c.freeSpot ? g.c.freeSpot(p, 1.5, 0.45) : p; this.put(Math.hypot(q.x - p.x, q.z - p.z) < 1.6 ? q : p, this.yawOut(d, back)); this.log.push(back ? 'out by the back' : 'out'); if (then) then();
    });
  }
  // the room is taken down; where he stands is somebody else's care
  strike() {
    const R = indoor.on; if (!R) return; this.shut(); this.stopGame(); indoor.on = null; document.body.classList.remove('indoor'); for (const n of this.people || []) this.g.despawnNpc(n.id); this.people = []; this.g.root.remove(R.group); R.group.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); this.g.floors = null;
  }

  // ------------------------------------------------------------ every frame
  update(f) {
    const g = this.o.game && this.o.game(); if (!g || !g.c || !g.c.heroControls) return; if (this.g !== g) { this.g = g; g.doors = this; this.people = []; this.keys(); } if (!f.dt) return;
    this.t -= f.dt; if (this.t <= 0) { this.t = 0.4; const k = f.hero; this.close = k && this.list().filter((d) => Math.hypot(d.x - k.x * 1000, d.y - k.y * 1000) < NEAR_M); if (!this.close || !this.close.length) this.close = null; }
    const R = indoor.on; if (!R || this.busy) return; const s = g.state, [x, z] = inRoom(R, s.pos);
    // (put somewhere else by the map, a load, a fall: the room goes; a mission has begun: he is set before the door)
    if (Math.abs(x) > R.half[0] + 1 || Math.abs(z) > R.half[1] + 1 || Math.abs(s.pos.y - floorY(R)) > 4) { this.strike(); return; }
    if (g.runner.busy || g.runner.state === 'stage') { this.leave(false, () => this.toast('gate')); return; }
    if (R.hold && (R.hold.t -= f.dt) <= 0) { R.hold = null; if (g.heat && g.heat.level > 0) this.toast('tired'); }
    if (this.talk) { const n = this.talk.n, d = Math.hypot(n.at0[0] - x, n.at0[1] - z); if (d > TALK_M + 0.8 || n.down || n.gone) this.shut(); }
    // (whoever lies in a bed lies on it: the ground under the bed is not her place)
    for (const n of this.people) if (n.doorBed && (n.pos.y !== n.doorBed.y || n.yaw !== n.doorBed.yaw)) { this.moved = (this.moved || 0) + 1; n.pos.y = n.doorBed.y; n.yaw = n.doorBed.yaw; n.obj.position.copy(n.pos); n.obj.rotation.y = n.yaw; n.faceTarget = null; }
    // (she sleeps lightly: his steps near her bed)
    const L = this.people.find((n) => n.asleep); if (L && !L.woke) { const d = Math.hypot(L.at0[0] - x, L.at0[1] - z), loud = s.speed > 0.4 && !(this.h.moves && this.h.moves.crouch); this.steps = loud && d < 6.5 ? this.steps + f.dt * (s.speed > 2.4 ? 3 : 1) : Math.max(0, this.steps - f.dt * 0.3); if (this.steps > 1.6) { L.woke = true; L.asleep = false; g.acting && g.acting.perform(L.id, 'sit', { loop: true }); this.say(L, 'angry'); } }
    if (this.game) this.tickGame(f.dt);
  }
  // the guards who saw him go in: in a half circle before the door, looking at it (heat.js think)
  holds(n, dt) {
    const g = this.g, R = indoor.on, d = R.door, i = Math.max(0, g.heat.list.filter((q) => g.heat.standing(q)).indexOf(n)), a = this.yawOut(d) + [0.5, -0.5, 1.05, -1.05, 0, 1.4][i % 6], r = 3.2 + (i > 3 ? 1.2 : 0), F = this.spot(d, 0).sub(g.root.position);
    if (!n.goal) n.goal = V(); n.goal.set(F.x + Math.sin(a) * r, F.y, F.z + Math.cos(a) * r); if (Math.hypot(n.pos.x - n.goal.x, n.pos.z - n.goal.z) > 0.5) { n.faceTarget = null; g.sys.step(n, n.goal, dt, Math.hypot(n.pos.x - n.goal.x, n.pos.z - n.goal.z) > 7 ? 4.4 : 2, 0.3); } else { if (!n.faceTarget) n.faceTarget = V(); n.faceTarget.copy(F); } return true;
  }

  // ------------------------------------------------------------ the round button in the room: what he stands at, one thing at a time
  here() {
    const R = indoor.on; if (!R || this.busy || this.talk) return null; const s = this.g.state, [x, z] = inRoom(R, s.pos), a = s.yaw - R.turn, fx = Math.sin(a), fz = Math.cos(a); let best = null, b = Infinity;
    const take = (k, u, v, r, n) => { const d = Math.hypot(u - x, v - z); if (d > r) return; const q = d + (1 - (d > 0.05 ? ((u - x) * fx + (v - z) * fz) / d : 1)) * 0.8; if (q < b) { b = q; best = { k, n }; } };
    this.people.forEach((n, i) => { if (!n.gone && !n.down && !n.dead && !n.fright && !n.asleep) take('talk', n.at0[0], n.at0[1], TALK_M, n); }); for (const [k, u, v, r] of ROOMS[R.id].spots) take(k, u, v, r); return best;
  }
  context() { if (this.game) return 'd_strike'; if (this.g.inputLocked()) return null; const q = this.here(); return q ? 'd_' + q.k : null; }
  press(act) {
    if (act === 'd_in') { if (!this.near()) return false; this.enter(this.at); return true; } if (this.game) { this.hit(); return true; }
    const q = this.here(); if (!q || 'd_' + q.k !== act) return false; if (q.k === 'talk') { this.open(q.n); return true; } this.use(q.k); return true;
  }
  use(k) {
    const g = this.g, h = this.h, id = indoor.on.id, main = this.people[0];
    switch (k) {
      case 'out': this.leave(); return;
      case 'back': { const free = id === 'dyer' || this.mem.back || this.paidBack; if (!free) { this.say(main, 'hi'); this.open(main); return; } this.leave(true, () => this.toast('back')); return; }
      case 'strike': if (this.today('strike')) { this.say(main, 'donework'); return; } this.say(main, 'work'); this.startGame(); return;
      case 'look': this.toast('arms'); return;
      case 'arms': this.toast('arms'); return;
      case 'jar': h.sound('pot'); if (this.mem.jar) this.toast('empty'); else { this.keep('jar', 1); this.toast('coin'); g.purse.earn(PRICE.coin, 'found'); this.say(main, 'gone'); } return;
      case 'drink': h.sound('drink'); h.heal(20); this.toast('water'); return;
      case 'cloak': { const hot = g.heat && g.heat.level > 0; if (!hot) { this.toast('cloak0'); return; } this.leave(true, () => { g.heat.clear(false); this.toast('cloaked', null, 4); }); return; }
      case 'ledger': this.toast('ledger'); return; case 'mirror': this.toast('mirror'); return; case 'herbs': this.toast('herbs'); return;
      case 'bell': h.sound('parry'); this.toast('bell'); g.bus.emit('DoorBell', {}); return;
      case 'drum': h.sound('thud'); setTimeout(() => h.sound('thud'), 260); setTimeout(() => h.sound('thud'), 430); this.toast('drum'); return;
      case 'offer': if (this.today('offer')) { this.toast('once'); return; } if (!g.purse.spend(PRICE.offer, 'offering')) { this.toast('nomoney'); return; } this.done('offer'); this.toast('offered'); h.addDharma(1, 'an offering to the fire'); this.say(main, 'thanks'); return;
      case 'leaves': { const n = ((this.mem.king || 0) % 3) + 1; this.keep('king', n); this.say(main, 'king' + n); return; }
      case 'map': { if (this.mem.map) { this.toast('maps0'); return; } let r = []; try { const d = this.d; r = g.curio.reveal({ id: 'archive', top: [d.x / 1000, d.y / 1000] }) || []; g.curio.write(); g.curio.markAll(); } catch (e) { console.warn('town_doors: map', e); } if (!r.length) { this.toast('maps0'); return; } this.keep('map', 1); this.toast('maps', null, 4); return; }
      case 'rest': this.rest(id); return;
      case 'mychest': if (this.today('mine')) { this.toast('mine0'); return; } this.done('mine'); { const E = g.economy; h.weapons.arrows = (h.weapons.arrows || 0) + 12; if (E.kit) { E.kit.arrows = h.weapons.arrows; E.writeKit(); } if (E.room('item_fruit_jujube')) E.give('item_fruit_jujube'); } h.sound('pickup'); this.toast('mine'); return;
      case 'chest': this.steal(); return;
    }
  }
  // a bed: his own, or the inn's for a coin
  rest(id) {
    const g = this.g; if (g.heat && g.heat.level > 0) { this.toast('nightnow'); return; } if (id === 'inn' && !this.bed) { this.open(this.people[0]); return; } this.bed = false;
    this.dark(() => { const hr = g.hour ?? 12; this.h.heal(100); if (hr >= 17 || hr < 5) { if (hr >= 17 && g.sys.restDay) g.sys.restDay(); g.setHour(6.2); this.toast('morning'); } else { g.setHour(Math.min(17.5, hr + 2)); this.toast('noon'); } if (g.campaign) { g.campaign.clockBucket = null; if (g.campaign.timePassed) g.campaign.timePassed(); } });
  }
  // the merchant's gold: by day under her eyes, by night while she sleeps
  steal() {
    const g = this.g, L = this.people[0], pos = g.state.pos.clone(); if (this.today('gold')) { this.toast('bare'); return; } const seen = L && !L.asleep && !L.down && !L.dead; this.done('gold'); this.h.sound('pickup'); g.purse.earn(this.mem.robbed ? PRICE.gold / 3 : PRICE.gold, 'stolen'); this.keep('robbed', 1); this.h.addDharma(-5, 'theft');
    if (!seen) { this.toast('stole', null, 4); return; } this.toast(L.woke ? 'woke' : 'seen', null, 4); this.say(L, 'thief'); this.keep('thief', this.day()); g.bus.emit('Crime', { kind: 'theft', pos, victimId: 'mission:' + L.id, witnessed: true }); const R = indoor.on; if (R && g.heat && g.heat.level > 0) { R.hold = { t: WAIT_S }; const F = this.spot(R.door, 2).sub(g.root.position); if (g.heat.lastSeen) g.heat.lastSeen.copy(F); else g.heat.lastSeen = F; }
  }

  // ------------------------------------------------------------ the talk
  say(n, k) { if (!n || n.gone) return; const t = this.w(indoor.on ? indoor.on.id : this.d.id, k); this.lastSaid = t; this.log.push('says: ' + t); n.lookUntil = performance.now() + 5000; this.h.social.say(this.h.actorFor('mission', n), t); }
  open(n) {
    const id = indoor.on.id, i = this.people.indexOf(n); if (i > 0) { this.say(n, id === 'dice' ? 'rule' : 'road'); return; }
    if (this.today('said')) this.lastSaid = ''; const first = id === 'lender' && this.mem.debt ? 'owe' : id === 'rich' && this.mem.thief === this.day() ? 'angry' : 'hi'; this.say(n, first); if (first === 'angry') return; this.show(n);
  }
  show(n) { const L = this.choices(indoor.on.id).slice(0, 4); L.push({ id: 'bye', label: this.w('c', 'bye') }); this.talk = { n, L }; this.g.hud.choices(L, (k) => this.pick(k), { q: '' }); }
  shut() { if (!this.talk) return; this.talk = null; if (!this.g.choice) this.g.hud.choices(null); }
  c(id, n) { return { id, label: this.w('c', id, n === undefined ? null : { n: this.money(n) }) }; }
  choices(id) {
    const c = (k, n) => this.c(k, n), E = this.g.economy, hp = this.h.hp(), hot = this.g.heat && this.g.heat.level > 0;
    return { smith: () => [c('arrows', CAT.item_arrow_reed.p), ...(E.owns('item_sword_copper') ? [] : [c('sword', CAT.item_sword_copper.p)]), c('work'), c('ask')], potter: () => [c('ask'), c('work')], dyer: () => [c('hide'), c('cloth')], dice: () => [c('s10', STAKE.s10), c('s50', STAKE.s50), c('rule')],
      lender: () => [this.mem.debt ? c('pay', PRICE.debt) : c('lend', PRICE.loan), c('who')], rich: () => [c('lady'), c('gem')], inn: () => [c('bed', PRICE.bed), c('meal', PRICE.meal), ...(this.paidBack ? [] : [c('backway', PRICE.back)]), c('road')], healer: () => [...(hp < 99 ? [c('heal', PRICE.heal)] : []), c('herb', CAT.item_herb_paste.p), c('band', CAT.item_bandage.p), c('learn')],
      temple: () => [c('bless'), c('fire')], archive: () => [c('king'), c('read')], soldier: () => [c((this.mem.tale || 0) % 3 ? 'more' : 'tale'), c('gift')], home: () => [c('eat'), c('talkof')] }[id]();
  }
  buy(item, n, said) { const g = this.g, E = g.economy; if (!E.room(item)) { this.toast('full'); return false; } if (!g.purse.spend(CAT[item].p, 'buy ' + item)) { this.toast('nomoney'); return false; } E.give(item); this.h.sound('pickup'); this.say(n, said); return true; }
  pay(p, why) { if (this.g.purse.spend(p, why)) return true; this.toast('nomoney'); return false; }
  pick(k) {
    const T = this.talk; if (!T) return; const n = T.n, g = this.g, h = this.h, id = indoor.on.id, again = () => { if (indoor.on && !this.busy) this.show(n); }; this.shut(); if (k === 'bye') return;
    switch (id + '.' + k) {
      case 'smith.arrows': this.buy('item_arrow_reed', n, 'sold'); again(); return; case 'smith.sword': this.buy('item_sword_copper', n, 'sold'); return; case 'smith.ask': this.say(n, 'ask'); return; case 'smith.work': if (this.today('strike')) this.say(n, 'donework'); else { this.say(n, 'work'); this.startGame(); } return;
      case 'potter.ask': { this.say(n, 'ask1'); let r = null; try { r = g.echoes && g.echoes.offerRumour(); } catch { /* none here */ } if (r) setTimeout(() => { if (indoor.on && !n.gone) { const t = r[this.lang()]; if (t) h.social.say(h.actorFor('mission', n), t); } }, 3200); return; } case 'potter.work': this.say(n, this.mem.jar ? 'gone' : 'hint'); return;
      case 'dyer.hide': this.say(n, g.heat && g.heat.level > 0 ? 'hide' : 'safe'); return; case 'dyer.cloth': this.say(n, 'cloth'); again(); return;
      case 'dice.rule': this.say(n, 'rule'); again(); return; case 'dice.s10': case 'dice.s50': this.dice(n, STAKE[k], again); return;
      case 'lender.lend': this.keep('debt', this.day()); g.purse.earn(PRICE.loan, 'borrowed'); this.say(n, 'lent'); return; case 'lender.pay': if (this.pay(PRICE.debt, 'paid back')) { this.keep('debt', 0); h.addDharma(2, 'a debt paid'); this.say(n, 'paid'); } return; case 'lender.who': this.say(n, 'who'); again(); return;
      case 'rich.lady': this.say(n, 'lady'); return; case 'rich.gem': this.say(n, 'gem'); return;
      case 'inn.bed': if (g.heat && g.heat.level > 0) { this.toast('nightnow'); return; } if (this.pay(PRICE.bed, 'a bed')) { this.say(n, 'bed'); this.bed = true; setTimeout(() => { if (indoor.on && indoor.on.id === 'inn') this.rest('inn'); }, 1500); } return; case 'inn.meal': if (this.pay(PRICE.meal, 'a meal')) { h.sound('eat'); h.heal(35); this.say(n, 'meal'); } again(); return; case 'inn.backway': if (this.pay(PRICE.back, 'the back door')) { this.paidBack = true; this.keep('back', 1); this.say(n, 'back'); } return; case 'inn.road': this.say(n, 'road'); again(); return;
      case 'healer.heal': if (this.pay(PRICE.heal, 'the healer')) { h.heal(100); this.say(n, 'heal'); } return; case 'healer.herb': this.buy('item_herb_paste', n, 'sold'); again(); return; case 'healer.band': this.buy('item_bandage', n, 'sold'); again(); return; case 'healer.learn': this.say(n, h.hp() > 98 ? 'well' : 'learn'); again(); return;
      case 'temple.bless': this.say(n, 'bless'); return; case 'temple.fire': this.say(n, 'fire'); again(); return;
      case 'archive.king': this.use('leaves'); again(); return; case 'archive.read': this.say(n, 'read'); again(); return;
      case 'soldier.tale': case 'soldier.more': { const i = ((this.mem.tale || 0) % 3) + 1; this.keep('tale', i); this.say(n, 'tale' + i); if (i < 3) again(); return; } case 'soldier.gift': if (this.mem.gift) this.say(n, 'gone'); else { this.keep('gift', 1); g.economy.give('item_arrow_reed'); h.sound('pickup'); this.say(n, 'gift'); } return;
      case 'home.eat': if (this.today('eat')) this.say(n, 'full'); else { this.done('eat'); h.sound('eat'); h.heal(40); this.say(n, 'eat'); } again(); return; case 'home.talkof': { const a = h.dharma(); this.say(n, a >= 5 ? 'good' : a <= -5 ? 'bad' : 'plain'); again(); return; }
    }
  }
  // the four throws: Krita 4, Treta 3, Dvapara 2, Kali 1; the same twice: nobody pays
  dice(n, stake, again) {
    const g = this.g, k = this.today('dice') ? this.mem.games || 0 : 0; if (k >= THROWS) { this.say(n, 'stop'); return; } if (!g.purse.can(stake)) { this.toast('nomoney'); return; } this.done('dice'); this.keep('games', k + 1);
    const a = 1 + Math.floor(this.rand() * 4), b = 1 + Math.floor(this.rand() * 4); this.h.sound('stone'); this.toast('throw', { a, b }, 3.4); if (a > b) g.purse.earn(stake, 'dice'); else if (b > a) g.purse.spend(stake, 'dice'); setTimeout(() => { if (indoor.on && !n.gone) { this.say(n, a > b ? 'win' : a === b ? 'same' : a === 1 ? 'kali' : 'lose'); again(); } }, 900);
  }

  // ------------------------------------------------------------ three blows of the hammer: a mark runs along a bar, strike when it is in the gold
  startGame() {
    if (typeof document === 'undefined') return; const el = document.createElement('div'); el.id = 'door-bar'; el.innerHTML = '<i></i><b></b><p></p>'; el.style.cssText = 'position:fixed;left:50%;top:46%;width:min(300px,60vw);height:22px;margin-left:calc(min(300px,60vw)/-2);background:rgba(20,14,9,.72);border-radius:11px;z-index:5;pointer-events:none;overflow:visible';
    const [i, b, p] = el.children; i.style.cssText = 'position:absolute;top:3px;bottom:3px;background:linear-gradient(#f3c65a,#c8862a);border-radius:8px'; b.style.cssText = 'position:absolute;top:-5px;bottom:-5px;width:5px;margin-left:-2px;background:#fff6e0;border-radius:3px'; p.style.cssText = 'position:absolute;top:28px;left:-20px;right:-20px;margin:0;text-align:center;color:#fff2d8;font:600 14px/1.3 system-ui,"Noto Sans Devanagari",sans-serif;text-shadow:0 1px 3px #000'; document.body.appendChild(el);
    this.game = { el, i, b, p, t: 0, n: 0, hits: 0, wait: 0.5 }; p.textContent = this.w('t', 'strike'); this.gold();
  }
  gold() { const G = this.game; G.w = 0.22 - 0.04 * G.n; G.at = 0.2 + this.rand() * (0.6 - G.w); G.i.style.left = G.at * 100 + '%'; G.i.style.width = G.w * 100 + '%'; }
  tickGame(dt) { const G = this.game, [x, z] = inRoom(indoor.on, this.g.state.pos); if (Math.hypot(x - 1.6, z + 1.1) > 4.5) { this.stopGame(); return; } G.t += dt * (0.62 + 0.12 * G.n); G.wait -= dt; const k = G.t % 2; G.x = k < 1 ? k : 2 - k; G.b.style.left = G.x * 100 + '%'; if ((G.life = (G.life || 0) + dt) > 40) this.stopGame(); }
  hit() {
    const G = this.game; if (G.wait > 0) return; const ok = G.x >= G.at - 0.015 && G.x <= G.at + G.w + 0.015; G.hits += ok ? 1 : 0; G.n++; G.wait = 0.45; this.h.sound(ok ? 'parry' : 'thud'); this.h.buzz(ok ? 30 : 12); G.p.textContent = this.w('t', ok ? 'good' : 'bad'); if (G.n < 3) { this.gold(); return; }
    const won = G.hits >= 2; this.stopGame(); this.done('strike'); this.say(this.people[0], won ? 'paid' : 'poor'); if (won) this.g.purse.earn(PRICE.day, 'work at the forge');
  }
  stopGame() { if (!this.game) return; this.game.el.remove(); this.game = null; }
  // (the answers by the keys 1 to 5, as everywhere)
  keys() {
    const g = this.g, key = g.key.bind(g); g.key = (e) => { if (this.talk && !e.repeat && /^Digit[1-9]$/.test(e.code)) { const o = this.talk.L[Number(e.code.slice(5)) - 1]; if (o) this.pick(o.id); return true; } return key(e); };
  }
  // (for the tests: each thing of the room and a free place to stand at it, looking at it)
  spotsNow() {
    const R = indoor.on, all = [...this.people.filter((n) => !n.asleep).slice(0, 2).map((n) => ['talk', n.at0[0], n.at0[1], TALK_M]), ...ROOMS[R.id].spots], out = [], hard = [...R.solids, ...this.people.map((n) => [n.at0[0], n.at0[1], 0.5])];
    for (const [k, x, z, r] of all) { let best = null; for (let m = 0.5; m <= r - 0.15; m += 0.15) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, u = x + Math.sin(a) * m, v = z + Math.cos(a) * m; if (Math.abs(u) > R.half[0] - 0.45 || Math.abs(v) > R.half[1] - 0.45 || hard.some((q) => Math.hypot(q[0] - u, q[1] - v) < q[2] + 0.3)) continue; const far = Math.min(...all.filter((q) => q[1] !== x || q[2] !== z).map((q) => Math.hypot(q[1] - u, q[2] - v))) * 0.3 - Math.hypot(u, v) * 0.1; if (!best || far > best[0]) best = [far, u, v]; } out.push({ k, stand: best ? [best[1], best[2], Math.atan2(x - best[1], z - best[2])] : null }); } return out;
  }
  testApi() {
    return { local: (p) => { const [x, z] = inRoom(indoor.on, p), y = p.y - floorY(indoor.on); return { x: +x.toFixed(2), z: +z.toFixed(2), y: +y.toFixed(2), in: Math.abs(x) < indoor.on.half[0] && Math.abs(z) < indoor.on.half[1] && y > 0.2 && y < ROOMS[indoor.on.id].H }; }, list: () => this.list().map((d) => ({ ...d })), inside: () => (indoor.on ? indoor.on.id : null), room: () => (indoor.on ? { id: indoor.on.id, outside: indoor.on.outside, hold: indoor.on.hold && indoor.on.hold.t, at: inRoom(indoor.on, this.g.state.pos), turn: indoor.on.turn, people: this.people.map((n) => ({ id: n.id, loaded: !!n.loaded, at: n.at0, pos: inRoom(indoor.on, this.g.sceneOf(n.pos)), act: n.act && n.act.id, y: +(n.pos.y + this.g.root.position.y - floorY(indoor.on)).toFixed(2), yaw: +(n.yaw - indoor.on.turn).toFixed(2), moved: this.moved })) } : null),
      busy: () => this.busy, near: () => (this.near() ? this.at.id : null), context: () => (indoor.on ? this.context() : null), press: (a) => this.press(a), pick: (k) => this.pick(k), choices: () => (this.talk ? this.talk.L.map((c) => ({ ...c })) : null), log: () => this.log.slice(-20), mem: () => ({ ...this.mem }), game: () => (this.game ? { x: this.game.x, at: this.game.at, w: this.game.w, n: this.game.n, hits: this.game.hits } : null), goto: (x, z, yaw) => { if (indoor.on) this.put(this.toScene(x, z), yaw + indoor.on.turn); }, rand: (f) => { this.rand = f || Math.random; } };
  }
}
