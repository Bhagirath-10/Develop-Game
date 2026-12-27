// The hero's deeds on foot beyond running, fighting and riding (GTA V / RDR2 on foot; doc 08 C6.2, C6.3, C8.4;
// doc 12 C12): sit on a cot, a low stool or the platform round a sacred tree; pray at a shrine (dhyana up); drink at
// a well or the river (prana and bala up, the water bag full); gestures from a wheel (namaskara, salute, slapping the
// arms, a wave, sitting down, meditation, yielding); shoving a person out of the way (a key, or walking into him);
// the stealth takedown from behind while sneaking (a choke: knocked out, wakes after two minutes; with a blade drawn
// a strike is a silent kill).  hero.js routes the buttons here (actions, the context button) and gives the body its
// clip and pose; the world's seats, shrines and wells are the props of the tiles (place.life) and the school's well.
import * as THREE from 'three';
import { MOVES, track, scalePose, addPoses, applyPose, skipped } from './body.js';
import { GestureWheel } from '../../ui/acts_ui.js';
import './acts_words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
// seats: the height of the seat (props.py b_charpai 0.44, b_stool 0.165, b_tree_platform 0.46)
const SEAT = { charpai: 0.44, stool: 0.17, tree_platform: 0.46 };
const SPOT_IDS = new Set(['charpai', 'stool', 'tree_platform', 'shrine', 'well']);
// how close a spot must be (metres from its edge) to be used
const REACH = { charpai: 0.9, stool: 1.0, tree_platform: 0.9, shrine: 1.7, well: 1.7 };
export const GESTURES = ['g_namaste', 'g_salute', 'g_taunt', 'g_wave', 'g_sit', 'g_meditate', 'g_yield'];
const GESTURE_S = { g_namaste: 1.8, g_salute: 1.6, g_taunt: 2.0, g_wave: 1.8, g_yield: 3.0 };     // the rest are held
export const TAKEDOWN = { reach: 1.6, behind: 55, choke: 1.8, kill: 1.4, wake: 120 };             // doc 08 C6.3, C8.4
const PRAY_S = 3.0, DRINK_S = 2.0, SHOVE_BALA = 8;
const BLADES = new Set(['sword', 'spear', 'dagger']);

// ---- the body (body.js poses: [right, up, forward] of the character's frame)
const arm = (u, f, w = 1) => [...u, ...f, w];
const mir = (a) => [-a[0], a[1], a[2], -a[3], a[4], a[5], a[6]];
const CHOKE = { armR: arm([0.3, -0.3, 0.9], [-0.9, 0.3, 0.3]), armL: arm([-0.3, -0.3, 0.9], [0.9, 0.3, 0.3]), spine: [0, 0.15, 0] };
const SLAP_R = { armR: arm([0.1, -0.45, 0.88], [-0.95, 0.25, 0.2]), armL: arm([-0.9, 0.2, 0.3], [-0.1, 1, 0.1]), spine: [0.25, 0, 0] };
const SLAP_L = { armL: mir(SLAP_R.armR), armR: mir(SLAP_R.armL), spine: [-0.25, 0, 0] };
const WAVE_A = { armR: arm([0.55, 0.8, 0.2], [0.75, 0.65, 0.05]) }, WAVE_B = { armR: arm([0.55, 0.8, 0.2], [0.05, 1, 0.1]) };
const YIELD = { armR: arm([0.55, 0.45, 0.35], [0.1, 1, 0.05]), armL: mir(arm([0.55, 0.45, 0.35], [0.1, 1, 0.05])), spine: [0, -0.05, 0] };
export const POSE = {
  choke: CHOKE,
  stab: [[0, CHOKE], [0.5, { ...CHOKE, armR: arm([0.35, -0.75, 0.45], [0.15, -0.2, 1]), blade: [0, 0.1, 1, 1] }],
    [0.68, { ...CHOKE, armR: arm([0.2, -0.45, 0.85], [-0.5, 0.05, 0.85]), blade: [-0.6, 0.05, 0.8, 1] }], [1, CHOKE]],
  victim: { armR: arm([0.3, 0.25, 0.9], [-0.55, 0.8, 0.2]), armL: mir(arm([0.3, 0.25, 0.9], [-0.55, 0.8, 0.2])), spine: [0, -0.35, 0] },
  shove: [[0, {}], [0.35, { armR: arm([0.25, -0.05, 1], [0, 0.1, 1]), armL: arm([-0.25, -0.05, 1], [0, 0.1, 1]), spine: [0, 0.25, 0] }], [1, {}]],
  g_namaste: MOVES.namaste,
  g_salute: { armR: arm([0.3, -0.55, 0.75], [-0.9, 0.4, 0.15]), spine: [0, 0.1, 0] },
  g_taunt: [[0, {}], [0.15, SLAP_R], [0.35, SLAP_L], [0.55, SLAP_R], [0.75, SLAP_L], [1, {}]],
  g_wave: [[0, WAVE_A], [0.25, WAVE_B], [0.5, WAVE_A], [0.75, WAVE_B], [1, WAVE_A]],
  g_yield: YIELD,
  g_meditate: MOVES.namaste,
  pray: { ...MOVES.namaste, spine: [0, 0.55, 0] },
  drink: { armR: arm([0.3, -0.7, 0.55], [-0.3, 0.9, 0.3]), armL: arm([-0.25, -0.8, 0.5], [0.1, 0.6, 0.8]), spine: [0, 0.45, 0] },
};

export class Acts {
  constructor(h) {
    this.h = h;
    this.busy = null;              // { kind: sit | pray | drink | gesture | takedown, t, dur, ... }
    this.shoveAnim = null; this.pushT = 0; this.shoveT = 0;
    this.spots = []; this.spotT = -1; this.spotNow = null;
    this.downs = [];               // knocked-out people who wake up again
    this.prayed = new Map();
    this.counts = { sit: 0, pray: 0, drink: 0, gesture: 0, shove: 0, takedown: 0, kill: 0 };
    this.log = [];
    this.tdFrame = -1; this.tdNow = null;
    this.wheel = new GestureWheel(this);
  }
  get state() { return this.h.state; }
  list() { return GESTURES; }
  get game() { return this.h.game; }
  emit(name, p) { const g = this.game; if (g) g.bus.emit(name, p); }

  // ======================================================================= what is about
  // the seats, shrines and wells within 14 m (refreshed twice a second: the tiles' props, the school's well)
  refreshSpots() {
    const h = this.h, s = this.state; const now = performance.now();
    if (now - this.spotT < 500 && this.spotAt && this.spotAt.distanceTo(s.pos) < 3) return;
    this.spotT = now; this.spotAt = (this.spotAt || V()).copy(s.pos);
    this.spots.length = 0; const props = h.world.props;
    for (const e of h.world.tiles.values()) {
      const ox = e.group.position.x, oy = e.group.position.y, oz = e.group.position.z;
      if (Math.abs(ox + 500 - s.pos.x) > 520 || Math.abs(oz - 500 - s.pos.z) > 520) continue;
      for (const list of [e.place.life, e.place.dressSpots]) for (const t of list || []) {
        if (!SPOT_IDS.has(t.id) || (t.type && t.type !== 'prop')) continue;
        if (list === e.place.life && !(props && props.ready && props.models.has(t.id))) continue;      // (its model is still to come: he sat on air where the cot would be)
        const x = ox + t.pos[0], z = oz - t.pos[1];
        if ((x - s.pos.x) ** 2 + (z - s.pos.z) ** 2 > 14 * 14) continue;
        this.spots.push({ id: t.id, p: V(x, oy + (t.z ?? 0), z), rot: t.rot || 0 });
        if (this.spots.length > 40) break;
      }
    }
  }
  // the distance from the hero to a spot's edge
  spotDist(sp, p) {
    const dx = p.x - sp.p.x, dz = p.z - sp.p.z, d = Math.hypot(dx, dz);
    if (sp.id === 'charpai') {
      // the cot: 1.9 m along its local x, 0.92 m across (props.py), turned by rot about the up axis
      const c = Math.cos(sp.rot), sn = Math.sin(sp.rot);
      const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      return Math.hypot(Math.max(0, Math.abs(lx) - 0.95), Math.max(0, Math.abs(lz) - 0.46));
    }
    if (sp.id === 'tree_platform') return d < 1.1 ? 9 : Math.max(0, d - 2.05);
    if (sp.id === 'stool') return Math.max(0, d - 0.22);
    if (sp.id === 'shrine') return Math.max(0, d - 0.55);
    return Math.max(0, d - 1.2);                  // a well
  }
  // the spot to use here: { sp, kind: sit | pray | drink } (or the river: { water: true, kind: 'drink' })
  spotNear() {
    const h = this.h, s = this.state, m = h.moves;
    if (m.swim || m.air || m.action || h.mount.riding || h.mount.driving || h.carry.held) return null;
    this.refreshSpots();
    let best = null, bd = 1e9;
    for (const sp of this.spots) {
      if (Math.abs(sp.p.y - s.pos.y) > 1.2) continue;
      const d = this.spotDist(sp, s.pos); if (d > REACH[sp.id] || d >= bd) continue;
      bd = d; best = { sp, kind: SEAT[sp.id] !== undefined ? 'sit' : sp.id === 'shrine' ? 'pray' : 'drink', d };
    }
    if (best) return best;
    // the river: wading, or the water just ahead
    const fwd = _a.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    if (m.wade || m.waterDepth(_b.copy(s.pos).addScaledVector(fwd, 0.9)) > 0.12) return { water: true, kind: 'drink', d: 0.5 };
    return null;
  }

  // a man the hero can take down: sneaking, close behind him, in front of the hero, not fighting him, not one of the
  // story's named people (unless a foe)
  takedownTarget() {
    const h = this.h, s = this.state, g = this.game;
    if (this.tdFrame === h.input.frameNo) return this.tdNow;
    this.tdFrame = h.input.frameNo; this.tdNow = null;
    if (!h.moves.crouch || h.moves.swim || h.moves.air || h.mount.riding || h.mount.driving || this.busy || h.carry.held || h.melee.attack) return null;
    const fwd = _a.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    const cosFront = Math.cos(THREE.MathUtils.degToRad(50)), cosBack = Math.cos(THREE.MathUtils.degToRad(TAKEDOWN.behind));
    let best = null, bd = TAKEDOWN.reach;
    for (const a of h.actorsNear(s.pos, TAKEDOWN.reach + 0.3)) {
      if (a.down || !a.loaded || a.sitting || a.gone || h.melee.spars.has(a.id) || a.ref.heldDown || a.revered) continue;
      if (a.kind === 'mission') {
        const n = a.ref; const foe = g && g.sys.isFoe(n);
        if (n.task === 'fight_player' || n.escort || n.task === 'follow_player' || (n.npcId && !foe)) continue;
      }
      const to = a.pos(_b).sub(s.pos).setY(0); const d = to.length(); if (d < 0.15 || d > bd) continue;
      to.divideScalar(d);
      if (to.dot(fwd) < cosFront) continue;
      // his back to the hero: he faces the same way as the line from the hero to him
      const ay = a.yaw; if (Math.sin(ay) * to.x + Math.cos(ay) * to.z < cosBack) continue;
      bd = d; best = a;
    }
    this.tdNow = best;
    return best;
  }
  blade() { const w = this.h.weapons; return w.drawn && BLADES.has(w.current); }

  // ======================================================================= the context button (hero.contextAction)
  // first of all: standing up, closing the wheel, a takedown (over talking to the same man)
  contextFirst() {
    if (this.wheel.open) return 'close_gestures';
    const b = this.busy;
    if (b && (b.kind === 'sit' || (b.kind === 'gesture' && !b.dur))) return 'stand_up';
    if (b) return null;
    if (this.takedownTarget()) return this.blade() ? 'takedown_kill' : 'takedown';
    return null;
  }
  // a thing the goal wants taken lies near: he walks into it, and the big button must not offer something else for it
  pieceNear() { const g = this.h.game, sys = g && g.sys; if (!sys || !sys.pickups || !sys.pickups.length) return false; const p0 = g.heroF0(); return sys.pickups.some((p) => !p.taken && p.pos && Math.hypot(p.pos.x - p0.x, p.pos.z - p0.z) < 6); }
  // last: a seat, a shrine, a well or the river; on a touch screen, standing still with nothing else: the gestures
  contextLast() {
    const h = this.h;
    if (this.busy) return null;
    const sn = this.spotNear(); this.spotNow = sn;
    if (sn) return sn.kind;
    if (h.input.device === 'touch' && h.ctxNow === 'foot' && h.state.speed < 0.3 && !h.moves.crouch && !h.moves.air && !h.carry.held && !this.pieceNear()) return 'gesture';
    return null;
  }
  doContext(act) {
    switch (act) {
      case 'close_gestures': this.wheel.show(false); return true;
      case 'stand_up': this.stop(); return true;
      case 'takedown': case 'takedown_kill': { const a = this.takedownTarget(); return a ? this.startTakedown(a, false) : false; }
      case 'sit': case 'pray': case 'drink': { const sn = this.spotNow || this.spotNear(); return sn && sn.kind === act ? this.use(sn) : false; }
      case 'gesture': this.wheel.show(true, true); return true;
      default: return false;
    }
  }

  // ======================================================================= the buttons (hero.actions, before the rest)
  // true: this frame's buttons are taken here (a wheel open, a deed under way)
  actions(ctx, f, r, P, D, T, Rl) {
    const h = this.h, inp = h.input;
    // the camera: V / the view button (top bar) / holding the pad's View button (its tap opens the Patra, patra.js)
    if (P('k:KeyV') || inp.holdStart('p:8') || P('t:view')) h.view.toggle();
    if (!D('p:8')) inp.holdDone('p:8');
    // the gesture wheel: hold B / d-pad down (let go on one); a tap is the namaskara
    if (ctx === 'foot' || ctx === 'melee') {
      if (inp.holdStart('k:KeyB') || inp.holdStart('p:13')) this.wheel.show(true, false);
      if (T('k:KeyB') || T('p:13')) { if (!this.wheel.open) this.gesture('g_namaste'); }
    }
    for (const n of ['k:KeyB', 'p:13']) if (!D(n)) inp.holdDone(n);
    if (this.wheel.open) {
      const ax = inp.pad.axes; if (Math.hypot(ax[2], ax[3]) > 0.5) this.wheel.pickAt(Math.atan2(ax[2], -ax[3]));
      if (!this.wheel.sticky && (Rl('k:KeyB') || Rl('p:13'))) { const g = this.wheel.pick; this.wheel.show(false); if (g) this.gesture(g); }
      if (P('k:Escape') || P('p:1')) this.wheel.show(false);
      if (P('k:KeyF') || P('k:KeyE') || P('p:3') || P('t:context')) { if (!this.wheel.sticky) this.wheel.show(false); else h.doContext(); }
      return true;
    }
    // a deed under way: a takedown takes everything; sitting, praying, drinking and gestures end when he moves
    const b = this.busy;
    if (b) {
      if (b.kind === 'takedown') return true;
      const move = Math.hypot(f, r) > 0.35;
      const jump = P('k:Space') || P('p:2') || P('t:jump'), crouch = P('k:ControlLeft') || P('k:ControlRight') || P('p:10') || P('t:crouch');
      const ctxKey = P('k:KeyF') || P('k:KeyE') || P('p:3') || P('t:context');
      const on = ctxKey && h.getsOn();                          // the button says Mount: one press ends the gesture and gets on
      if (move || jump || crouch || ctxKey) this.stop();
      if (on) h.doContext();
      return true;
    }
    // shove: G / B on foot with nothing in the hand
    if ((ctx === 'foot' || ctx === 'melee') && !h.carry.held && (P('k:KeyG') || (P('p:1') && ctx === 'foot'))) { if (this.shove()) return true; }
    // the silent kill: a strike while sneaking behind a man with a blade in the hand
    if (this.takedownTarget() && this.blade()) {
      const lmb = Rl('m:0') > 0 && inp.mouse.drag < 8;
      if (lmb || P('p:5') || P('t:kill')) { this.startTakedown(this.takedownTarget(), true); return true; }
      if (D('m:0')) { h.melee.charge = 0; return false; }
    }
    return false;
  }

  // ======================================================================= the deeds
  use(sn) {
    const h = this.h, s = this.state;
    if (sn.kind === 'sit') return this.sit(sn.sp);
    if (sn.kind === 'pray') {
      const sp = sn.sp; const front = V(Math.sin(sp.rot), 0, Math.cos(sp.rot));
      const at = sp.p.clone().addScaledVector(front, 1.05);
      const gy = h.floorAt(at, s.pos.y + 0.5); if (gy !== null && !h.wallAhead(s.pos, at.clone().sub(s.pos).setY(0).normalize(), Math.min(1.5, at.distanceTo(s.pos)))) { at.y = gy; s.pos.copy(at); }
      s.yaw = Math.atan2(sp.p.x - s.pos.x, sp.p.z - s.pos.z);
      this.begin({ kind: 'pray', dur: PRAY_S, sp }); this.counts.pray++;
      return true;
    }
    if (sn.kind === 'drink') {
      if (sn.sp) s.yaw = Math.atan2(sn.sp.p.x - s.pos.x, sn.sp.p.z - s.pos.z);
      this.begin({ kind: 'drink', dur: DRINK_S, water: !!sn.water }); this.counts.drink++;
      h.sound('drink');
      return true;
    }
    return false;
  }
  begin(b) {
    const h = this.h;
    this.busy = { t: 0, ...b }; this.state.speed = 0;
    h.moves.crouch = false; h.melee.setBlock(false); if (h.bow.aiming) h.bow.setAim(false);
    this.log.push(b.kind + (b.g ? ' ' + b.g : ''));
    this.emit('HeroGesture', { kind: b.g || b.kind, pos: this.state.pos.clone() });
  }
  // sit on a seat: the cot's long side (the nearer one), the middle of a stool, the rim of a tree platform; facing out
  sit(sp) {
    const h = this.h, s = this.state;
    const from = s.pos.clone();
    const at = sp.p.clone(); let yaw;
    if (sp.id === 'charpai') {
      const c = Math.cos(sp.rot), sn = Math.sin(sp.rot);
      const long = V(c, 0, -sn), across = V(sn, 0, c);
      const rel = s.pos.clone().sub(sp.p); const side = Math.sign(rel.dot(across)) || 1;
      at.addScaledVector(long, THREE.MathUtils.clamp(rel.dot(long), -0.55, 0.55)).addScaledVector(across, side * 0.22);
      yaw = Math.atan2(across.x * side, across.z * side);
    } else if (sp.id === 'tree_platform') {
      const out = s.pos.clone().sub(sp.p).setY(0).normalize();
      at.addScaledVector(out, 1.7); yaw = Math.atan2(out.x, out.z);
    } else { const out = s.pos.clone().sub(sp.p).setY(0); yaw = out.lengthSq() > 1e-4 ? Math.atan2(out.x, out.z) : s.yaw + Math.PI; }
    at.y = sp.p.y + SEAT[sp.id];
    s.pos.copy(at); s.yaw = yaw;
    this.begin({ kind: 'sit', sp, from, pos: at.clone(), yaw }); this.counts.sit++;
    return true;
  }
  gesture(g) {
    const h = this.h, s = this.state;
    if (this.busy || h.moves.swim || h.moves.air || h.mount.riding || h.mount.driving || h.carry.held) return false;
    this.counts.gesture++;
    if (g === 'g_sit' || g === 'g_meditate') { this.begin({ kind: 'gesture', g, dur: 0, pos: s.pos.clone(), yaw: s.yaw, ground: true }); return true; }
    this.begin({ kind: 'gesture', g, dur: GESTURE_S[g] || 1.8 });
    // the people near answer it
    const a = h.social.nearest(3.5);
    if (g === 'g_namaste' && a) { h.social.menu = { a, list: [], sel: 0 }; h.social.choose('m_greet'); h.gesture = null; }
    else if (g === 'g_wave' && a) h.social.reply(a, 'r_wave');
    else if (g === 'g_taunt') { if (a && !h.melee.isFoe(a)) { h.social.reply(a, 'r_taunt'); h.social.react(a, 'step_back'); } this.emit('Commotion', { pos: s.pos.clone(), radius: 8, kind: 'taunt' }); }
    return true;
  }
  // a hold let go before its end (doc 21 C8): the hero struck, fallen, or the mission failed; both are free at once
  letGo(why) {
    const b = this.busy; if (!b || b.kind !== 'takedown') return false;
    this.busy = null; this.h.moves.mode = 'stand';
    const r = b.a && b.a.ref; if (r) { r.heldDown = false; if (b.a.kind === 'walker') r.busy = false; else r.hitT = 1.2; }
    this.log.push('let go ' + why); return true;
  }
  stop() {
    const b = this.busy; if (!b) return;
    const s = this.state;
    if (b.kind === 'sit' && b.from && s.pos.distanceTo(b.pos) < 0.3) { s.pos.copy(b.from); s.yaw = b.yaw; }
    this.busy = null;
    this.h.moves.mode = 'stand';
  }

  // shove the person in front out of the way (or stagger a foe); bumping into someone shoves him too
  shove(target, bump = false) {
    const h = this.h, s = this.state;
    if (this.busy || performance.now() - this.shoveT < 600) return false;
    const a = target || this.frontPerson(1.5); if (!a) return false;
    if (a.revered) { if (!bump) h.melee.spared(a); return false; }
    if (bump && h.moves.bala < SHOVE_BALA) return false;
    if (bump && a.ref && a.ref.task !== 'follow_player' && /asleep|lying/.test(a.ref.model || '')) return false;      // (a sleeper called "Mind your step!" and slept on)
    if (!h.moves.spend(SHOVE_BALA)) { h.say('out_of_breath', 1); return false; }
    this.shoveT = performance.now(); this.shoveAnim = { t: 0 };
    s.yaw = Math.atan2(a.pos(_a).x - s.pos.x, a.pos(_a).z - s.pos.z);
    if (h.melee.isFoe(a)) { h.melee.stagger(a, 0.7); h.melee.knock(a, 1.0); }
    else { h.social.react(a, 'step_back'); h.social.reply(a, 'r_shove'); }
    h.sound('punch'); h.buzz(20);
    this.counts.shove++; this.log.push('shove ' + a.name());
    this.emit('Commotion', { pos: s.pos.clone(), radius: 6, kind: 'shove' });
    this.emit('HeroGesture', { kind: 'shove', pos: s.pos.clone(), victimId: a.id });
    return true;
  }
  frontPerson(r) {
    const h = this.h, s = this.state; const fwd = _a.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    let best = null, bd = r;
    for (const a of h.actorsNear(s.pos, r + 0.2)) {
      if (a.down || !a.loaded || a.sitting) continue;
      const to = a.pos(_b).sub(s.pos).setY(0); const d = to.length(); if (d > bd || d < 0.05) continue;
      if (to.divideScalar(d).dot(fwd) < 0.5) continue;
      bd = d; best = a;
    }
    return best;
  }

  startTakedown(a, lethal) {
    const h = this.h, s = this.state, g = this.game;
    if (!a) return false;
    const foe = h.melee.isFoe(a);
    const p = a.pos(_a); s.yaw = Math.atan2(p.x - s.pos.x, p.z - s.pos.z);
    h.moves.crouch = false; s.speed = 0;
    if (a.kind === 'walker') a.ref.busy = true; else a.ref.hitT = 9;
    a.ref.heldDown = true;
    this.begin({ kind: 'takedown', a, lethal, foe, dur: lethal ? TAKEDOWN.kill : TAKEDOWN.choke });
    if (h.melee.lock === a) h.melee.unlock();
    void g;
    return true;
  }
  finishTakedown(b) {
    const h = this.h, g = this.game, a = b.a, s = this.state;
    a.ref.heldDown = false;
    if (a.kind === 'mission' && g) {
      g.sys.damage(a.ref, 9999, true, b.lethal);          // (a body that stands for a group may get up again: systems.js)
    } else {
      a.ref.down = true; if (b.lethal) a.ref.dead = true; a.ref.busy = true;
      a.obj.rotation.z = Math.PI / 2;
    }
    const guard = /guard|soldier|retainer|watch/.test((a.kind === 'mission' ? (a.ref.model || '') + (a.ref.localId || '') : a.ref.c?.id || ''));
    if (!b.lethal && !b.foe) this.downs.push({ a, until: performance.now() + TAKEDOWN.wake * 1000 });
    // an innocent: a crime (the heat area decides who saw it); a killing of a townsman costs Dharma (doc 08 C8.4)
    if (!b.foe) {
      this.emit('Crime', { kind: (b.lethal ? 'kill_' : 'down_') + (guard ? 'guard' : 'person'), pos: a.pos(V()), victimId: a.id, witnessed: undefined });
      if (b.lethal) h.addDharma(-10, 'killed a person');
    }
    this.counts.takedown++; if (b.lethal) this.counts.kill++;
    this.log.push((b.lethal ? 'killed ' : 'knocked out ') + a.name());
    h.toast(`${a.name()}: ${h.w(b.lethal ? 'killed_silently' : 'knocked_out')}`, 1.8);
    void s;
  }
  wake(d) {
    const a = d.a;
    if (a.ref.dead || a.gone) return;
    a.ref.down = false; a.obj.rotation.z = 0;
    if (a.kind === 'mission') a.ref.hp = 100; else a.ref.busy = false;
    this.log.push('woke ' + a.name());
  }

  // ======================================================================= every frame
  // in place of the walk (hero.move) while a deed holds the hero where he is
  holds() { return !!this.busy; }
  hold(dt) {
    const h = this.h, s = this.state, b = this.busy;
    b.t += dt; h.moves.regen(dt);
    s.speed = 0; h.moves.mode = b.kind === 'gesture' ? b.g : b.kind;
    if (b.kind === 'sit' || (b.kind === 'gesture' && b.ground)) {
      // moved by someone else (a teleport, a cutscene): he is up again
      if (s.pos.distanceTo(b.pos) > 0.3) { this.busy = null; h.moves.mode = 'stand'; return; }
      s.pos.copy(b.pos); s.yaw = b.yaw;
      if (b.g === 'g_meditate') h.bow.dhyana = Math.min(100, h.bow.dhyana + 4 * dt);
      else h.heal(0.5 * dt);
      return;
    }
    if (b.kind === 'pray' && b.t >= b.dur) {
      h.bow.dhyana = Math.min(100, h.bow.dhyana + 40);
      const k = h.social.dayKey() + ':' + Math.round(b.sp.p.x) + ',' + Math.round(b.sp.p.z);
      if (!this.prayed.has(k)) { this.prayed.set(k, true); h.addDharma(1, 'prayed at a shrine'); }
      h.say('prayed', 2); this.busy = null; return;
    }
    if (b.kind === 'drink' && b.t >= b.dur) {
      h.heal(15); h.moves.bala = Math.min(100, h.moves.bala + 40); h.satchel.waterUses = 5;
      h.say('drank_water', 2); this.busy = null; return;
    }
    if (b.kind === 'gesture' && b.dur && b.t >= b.dur) { this.busy = null; return; }
    if (b.kind === 'takedown' && b.t >= b.dur) { this.busy = null; this.finishTakedown(b); }
  }
  // after the mission and the people (hero.update): the man held in the choke stays in the hero's arms; bumping
  // into someone shoves him; the knocked-out wake
  update(dt) {
    const h = this.h, s = this.state, b = this.busy;
    if (this.shoveAnim) { this.shoveAnim.t += dt; if (this.shoveAnim.t > 0.45) this.shoveAnim = null; }
    if (b && b.kind === 'takedown') {
      const a = b.a; const fwd = _a.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
      const p = _b.copy(s.pos).addScaledVector(fwd, 0.5); const gy = h.world.heightAt(p, false); if (gy !== null) p.y = gy;
      a.setPos(p); a.yaw = s.yaw;
      if (a.kind === 'mission') a.ref.hitT = 9;
    }
    // walking into someone (blocked by a person) for a moment, or at a run: he is shoved aside (GTA)
    const blk = s.blocked;
    const person = blk && blk !== 'wall' && blk !== 'tree' && blk !== 'solid' && !blk.startsWith('edge') && h.ctxNow === 'foot' && !this.busy && !h.carry.held;
    if (person) {
      this.pushT += dt;
      const runs = h.moves.mode === 'run' || h.moves.mode === 'sprint';
      if (this.pushT > (runs ? 0.05 : 0.45)) { const a = this.frontPerson(1.2); if (a && !h.melee.isFoe(a)) this.shove(a, true); this.pushT = 0; }
    } else this.pushT = Math.max(0, this.pushT - dt);
    if (this.downs.length) { const now = performance.now(); for (let i = this.downs.length - 1; i >= 0; i--) if (now > this.downs[i].until) { this.wake(this.downs[i]); this.downs.splice(i, 1); } }
    this.wheel.update();
  }
  // the hero's clip (hero.js: the 'act' channel) and the camera height
  clip() {
    const b = this.busy; if (!b) return null;
    const rig = this.h.hero.rig; const has = (n) => !!(rig.anim && rig.anim.by && rig.anim.by[n]);
    if (b.kind === 'sit' || (b.kind === 'gesture' && b.ground)) return has('sit_cross') ? 'sit_cross' : null;
    if (b.kind === 'drink' && b.water) return has('crouch_walk') ? 'crouch_walk' : null;
    return null;
  }
  camLift() { const b = this.busy; if (!b) return null; if (b.kind === 'sit' || (b.kind === 'gesture' && b.ground)) return -0.6; if (b.kind === 'drink' && b.water) return -0.35; return null; }
  // the procedural pose over the clip
  pose() {
    const b = this.busy, out = [];
    if (this.shoveAnim) out.push(track(POSE.shove, Math.min(1, this.shoveAnim.t / 0.45)));
    if (!b) return out.length ? out[0] : null;
    const k = b.dur ? Math.min(1, b.t / b.dur) : 0;
    const fade = b.dur ? Math.min(1, b.t / 0.2, (b.dur - b.t) / 0.25) : Math.min(1, b.t / 0.3);
    let p = null;
    if (b.kind === 'takedown') p = b.lethal ? track(POSE.stab, k) : POSE.choke;
    else if (b.kind === 'pray') p = scalePose(POSE.pray, Math.max(0, fade));
    else if (b.kind === 'drink') p = scalePose(POSE.drink, Math.max(0, fade));
    else if (b.kind === 'gesture') { const P = POSE[b.g]; if (P) p = scalePose(Array.isArray(P) ? track(P, (b.t / 1.0) % 1) : P, Math.max(0, fade)); }
    if (p) out.push(p);
    return out.length ? addPoses(...out) : null;
  }
  // the man in the choke: his arms at the hero's arm, bent back
  posePeople() {
    const b = this.busy; if (!b || b.kind !== 'takedown') return;
    const a = b.a; if (!a.rig || skipped(a.rig)) return;
    applyPose(a.rig, a.obj, POSE.victim);
  }

  // ======================================================================= the touch layout (controls.js layout())
  layout(L, ctxAct, ui) {
    const h = this.h;
    L.view = ['view', 'eye', ui.t('view')];
    if (this.wheel.open) { for (const k of Object.keys(L)) if (k !== 'context') delete L[k]; return; }
    if (this.takedownTarget() && this.blade() && L.attack) L.attack = ['kill', h.weapons.current, ui.t('silent_kill')];
    if (this.busy && this.busy.kind !== 'takedown') for (const k of ['attack', 'second', 'third', 'dodge', 'target']) delete L[k];
    void ctxAct;
  }
  info() {
    const b = this.busy;
    return { busy: b ? (b.kind === 'gesture' ? b.g : b.kind) : null, wheel: this.wheel.open, td: this.takedownTarget() ? this.takedownTarget().name() : null,
      spot: this.spotNow ? (this.spotNow.water ? 'water' : this.spotNow.sp.id) : null, acts: { ...this.counts }, actLog: this.log.slice(-8), first: this.h.view.first, downs: this.downs.length };
  }

  // ======================================================================= hooks for the automatic test (test_moves.mjs)
  testApi() {
    const h = this.h, acts = this;
    return {
      // stand next to the nearest seat / shrine / well of the loaded tiles (id), facing it; a seat with nobody beside it
      goToSpot: (id) => {
        const s = h.state; let best = null, bd = 1e12;
        for (const e of h.world.tiles.values()) {
          const ox = e.group.position.x, oy = e.group.position.y, oz = e.group.position.z;
          for (const list of [e.place.life, e.place.dressSpots]) for (const t of list || []) {
            if (t.id !== id || (t.type && t.type !== 'prop')) continue;
            const p = V(ox + t.pos[0], oy + (t.z ?? 0), oz - t.pos[1]); const d = p.distanceToSquared(s.pos);
            if (d < bd && !(SEAT[id] && [...h.actorsNear(p, 4)].length)) { bd = d; best = { p, rot: t.rot || 0 }; }      // a person beside the seat takes the button (Talk)
          }
        }
        if (!best) return null;
        const sp = { id, p: best.p, rot: best.rot };
        // try round it for a free place at the reach where the floor is near the spot's
        for (let k = 0; k < 16; k++) {
          const ang = best.rot + (id === 'shrine' ? 0 : 0.4) + k * Math.PI / 8;
          const out = V(Math.sin(ang), 0, Math.cos(ang));
          const r = { charpai: 1.1, stool: 0.8, tree_platform: 2.5, shrine: 1.2, well: 2.0 }[id];
          const q = best.p.clone().addScaledVector(out, r); const gy = h.world.heightAt(q, false); if (gy === null || Math.abs(gy - best.p.y) > 0.4) continue;
          q.y = gy; if (h.bumpInto(q)) continue;
          if (acts.spotDist(sp, q) > REACH[id] - 0.05) continue;
          h.state.pos.copy(q); h.state.yaw = h.state.camYaw = Math.atan2(best.p.x - q.x, best.p.z - q.z); acts.spotT = -1;
          return { dist: Math.round(Math.sqrt(bd)), edge: Math.round(acts.spotDist(sp, q) * 100) / 100 };
        }
        return null;
      },
      // the river's edge: dry ground with water a metre ahead (near x0, y0 km)
      goToWater: (x0, y0, r = 0.3) => {
        const W = 0.65; let best = null;
        for (let dx = -r; dx <= r; dx += 0.003) for (let dy = -r; dy <= r; dy += 0.003) {
          const hh = h.c.heightAtKm(x0 + dx, y0 + dy); if (hh === null || hh > W - 0.25 || hh < W - 0.4) continue;
          const d = Math.hypot(dx, dy); if (!best || d < best.d) best = { x: x0 + dx, y: y0 + dy, d };
        }
        return best;
      },
      // a man of the mission standing `dist` m in front of the hero with his back to him
      spawnBehind: (dist = 1.0, model = 'guard') => {
        const g = h.game; if (!g) return null; const s = h.state;
        const fwd = V(Math.sin(s.yaw), 0, Math.cos(s.yaw));
        const id = g.spawnNpc({ npcId: null, model, localId: 'test_mark_' + g.nextId, entityId: 'test_mark_' + g.nextId, location: null });
        const n = g.npcs.get(id); const at = s.pos.clone().addScaledVector(fwd, dist).sub(g.root.position);
        n.pos.copy(at); n.yaw = s.yaw; n.obj.position.copy(n.pos); n.obj.rotation.y = n.yaw;
        return id;
      },
      npc: (id) => { const g = h.game; const n = g && g.npcs.get(id); return n ? { down: !!n.down, dead: !!n.dead, loaded: !!n.loaded, hp: n.hp ?? 100 } : null; },
      wakeAll: () => { for (const d of acts.downs) d.until = 0; },
      gestureSlot: (g) => { const e = acts.wheel.el.querySelector(`[data-hc="${g}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; },
      camera: () => { const c = h.camera.position; const p = h.state.pos; return { dxz: Math.round(Math.hypot(c.x - p.x, c.z - p.z) * 100) / 100, dy: Math.round((c.y - p.y) * 100) / 100, visible: h.hero.obj.visible, camYaw: h.state.camYaw }; },
    };
  }
}
