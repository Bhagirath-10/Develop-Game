// The work done together (docs/design/19-multiplayer.md, "The work"): what the server's jobs and the chief's call look like.
// The wheel off the cart, the fires on the grain store, the well and the pot of water, the tied herdsman; the ring in which
// one fights the chief; the card with the word for each at the end.  Drawn from what the game has: the props well and
// water_pot, a body of the town, sprites for the fire.  The server decides everything (server/sabha/work.js); sabha_play.js
// makes one SabhaWork and calls update once a frame, after the people and the things are drawn.
import * as THREE from 'three';
import * as R from '../../../server/sabha/rules.js';
import { pose } from '../people.js';
import { MOVES, applyPose, skipped } from '../game/player/body.js';
import { ACTS, DROP } from '../game/acting_acts.js';
import { glb, groundPatch, ease } from './sabha_things.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _v = V(), _c = V();
const lazy = (make) => { let x = null; return () => x || (x = make()); };
const el = (cls, parent, text) => { const e = document.createElement('div'); e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
// he bends to his work: the arms and the back of the pose "tend", without its knees
const { armR, armL, spine } = ACTS.tend.pose; MOVES.sabha_hands = { armR, armL, spine: [0, 0.55, 0] };
const HERDSMAN = { body: ['p_bhanu', 'o_armoury_master', 'p_sainik'], cloth: { Dhoti: [0.62, 0.58, 0.48], Uttariya: [0.4, 0.3, 0.15], Sash: [0.3, 0.2, 0.1] } };
const TILT = 0.17;                  // the cart leans on the side of the wheel that is off

const puff = lazy(() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); });
// a fire at the foot of the thatch: seven tongues and three clouds of smoke
class Fire {
  constructor(at, phone) {             // (over the bright sky of the finer tiers the fire has to be brighter to be seen, and drawn after the sky)
    this.at = at; this.t = 0; this.list = [];
    for (let i = 0; i < 10; i++) {
      const smoke = i > 6, m = new THREE.SpriteMaterial({ map: puff(), color: smoke ? 0x4c453f : i % 2 ? 0xff7a18 : 0xffb43a, transparent: true, depthWrite: false, opacity: 0, blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending, fog: smoke });
      if (!smoke && !phone) m.color.multiplyScalar(3); const s = new THREE.Sprite(m); s.renderOrder = smoke ? 4 : 5; s.userData = { smoke, p: (i * 0.37) % 1, a: i * 2.4 }; at.add(s); this.list.push(s);
    }
  }
  step(dt) {
    this.t = Math.min(1, this.t + dt / 1.5);
    for (const s of this.list) {
      const u = s.userData; u.p = (u.p + dt / (u.smoke ? 3.2 : 0.8)) % 1; const p = u.p, k = this.t;
      if (u.smoke) { s.position.set(Math.cos(u.a) * 0.3 + p * 0.8, 1 + p * 3.2, Math.sin(u.a) * 0.3); s.scale.setScalar((0.6 + p * 1.6) * k); s.material.opacity = 0.4 * k * Math.sin(Math.min(1, p * 3) * Math.PI / 2) * (1 - p); }
      else { s.position.set(Math.cos(u.a) * 0.45 * (1 - p * 0.5), 0.15 + p * 1.5, Math.sin(u.a) * 0.45 * (1 - p * 0.5)); s.scale.setScalar((1.05 - p * 0.75) * k); s.material.opacity = k * Math.sin(Math.min(1, p * 1.5 + 0.12) * Math.PI) * 0.9; }
    }
  }
  free() { for (const s of this.list) { s.removeFromParent(); s.material.dispose(); } }
}
// a prop of the villages, near or simple, its meshes shared
function prop(P, id, into) {
  const lib = P.manifest.life && P.manifest.life.props;
  return glb(P.base + ((lib && lib.dir) || 'props/') + id + '.glb').then((g) => {
    const src = g.scene.getObjectByName(`${id}_LOD${P.phone ? 1 : 0}`) || g.scene.getObjectByName(`${id}_LOD0`); if (!src) return; src.parent.updateMatrixWorld(true);
    src.traverse((c) => { if (!c.isMesh) return; const m = new THREE.Mesh(c.geometry, c.material); m.applyMatrix4(c.matrixWorld); m.castShadow = !P.phone; m.receiveShadow = true; into.add(m); });
  }).catch(() => {});
}

// a thing to put hands to: its body in the world and its words over it
class Job {
  constructor(W, j) {
    this.W = W; this.id = j.id; this.kind = j.kind; this.obj = new THREE.Group(); this.obj.name = 'sabha_job_' + j.kind; W.group.add(this.obj); this.t = 0; this.look = 0; this.y = null;
    this.tag = el('sb-job', W.S.hudLayer); this.word = el('sb-job-w', this.tag); this.bar = el('', el('sb-job-b', this.tag)); this.tag.style.visibility = 'hidden';
    const P = W.P;
    if (j.kind === 'fire') this.fire = new Fire(this.obj, P.phone);
    if (j.kind === 'well') { prop(P, 'well', this.obj); const pot = new THREE.Group(); pot.position.set(1.9, 0, 1.3); prop(P, 'water_pot', pot); this.obj.add(pot); }
    if (j.kind === 'free') this.man(P);
  }
  man(P) {
    const C = P.manifest.characters, ch = HERDSMAN.body.map((id) => C.find((x) => x.id === id)).find(Boolean); if (!ch) return;
    P.loadChar(P.base + ch.glb, { ...(ch.colours || {}), ...HERDSMAN.cloth }).then((rig) => {
      if (this.gone || !rig) { if (rig) P.freeRig(rig); return; }
      this.rig = rig; rig.root.position.y = -rig.footY; this.obj.add(rig.root); rig.root.traverse((o) => { if (o.isMesh && /^(spear|Cone|bow|arrow)$/.test(o.name)) o.visible = false; });
      this.rope = new THREE.Mesh(rope(), ropeMat()); this.rope.position.set(0, 1.15 * rig.height / 1.75, 0.075); this.rope.rotation.x = 0.2; this.obj.add(this.rope);
    }).catch(() => {});
  }
  place(p) {
    const P = this.W.P; P.S.toScene([p[0], p[1], 0], this.obj.position);
    if (this.y === null || !(this.look-- > 0)) { this.look = 40; const g = P.ground(this.obj.position); if (g !== null) this.y = g; }
    this.obj.position.y = this.y ?? P.S.state.pos.y;
  }
  update(dt, j) {
    this.t += dt; if (!this.run) this.place(j.p);
    if (this.fire) this.fire.step(dt);
    const rig = this.rig; if (!rig) return;
    // tied he kneels; freed he gets up, joins his hands to them and runs home
    this.up = Math.max(0, Math.min(1, (this.up || 0) + (this.freeT ? dt / 0.7 : -dt))); const h = rig.height / 1.75; let go = 0;
    if (this.freeT) { this.freeT += dt; if (this.freeT > 2.6) { go = Math.min(4.4, (this.freeT - 2.6) * 3); this.obj.rotation.y = this.run; this.obj.position.x += Math.sin(this.run) * go * dt; this.obj.position.z += Math.cos(this.run) * go * dt; const g = this.W.P.ground(this.obj.position); if (g !== null) this.obj.position.y = g; } }
    else this.obj.rotation.y = this.turn ?? (this.turn = Math.random() * 6);
    rig.root.position.y = -rig.footY - DROP.kneel * h * (1 - ease(this.up)); if (this.rope) { this.rope.visible = !this.freeT; this.rope.position.y = (1.15 - DROP.kneel) * h; }
    if (rig.anim && !go) rig.anim.lastPos = null; this.walkT = (this.walkT || 0) + dt * (go ? 2 + go * 1.2 : 0);
    pose(rig, this.walkT, Math.min(1.6, go / 1.4), this.t);
    if (!skipped(rig)) { if (this.up < 0.6) applyPose(rig, this.obj, ACTS.bound.pose); else if (!go) applyPose(rig, this.obj, MOVES.namaste); }
  }
  free() { this.gone = true; this.W.group.remove(this.obj); this.tag.remove(); if (this.fire) this.fire.free(); if (this.rig) this.W.P.freeRig(this.rig); this.rig = null; }
}
const rope = lazy(() => new THREE.TorusGeometry(0.22, 0.02, 5, 20).rotateX(Math.PI / 2).scale(1.05, 2.6, 0.8)), ropeMat = lazy(() => new THREE.MeshStandardMaterial({ color: 0xa88a58, roughness: 0.95, name: 'sabha_rope' }));
const ash = lazy(() => new THREE.MeshBasicMaterial({ color: 0xe9dcc0, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, name: 'sabha_ash' }));

export class SabhaWork {
  constructor(S) {
    this.S = S; this.P = S.people; this.group = new THREE.Group(); this.group.name = 'sabha_work'; S.scene.add(this.group);
    this.jobs = new Map(); this.leaving = []; this.pots = new Map(); this.ring = null; this.tilt = 0; this.css();
  }
  get net() { return this.S.net; }
  jobsNow(kind) { return [...this.net.jobs.values()].filter((j) => j.kind === kind); }
  // what he can put his hands to where he stands
  handy(me) {
    const mine = this.net.mine(), D = this.net.duel; if (!mine || mine.st !== 'ok' || mine.mv !== 'foot' || (D && D.to === this.net.id)) return null;
    let best = null, bd = 1e9;
    for (const j of this.net.jobs.values()) { if ((j.kind === 'fire') !== mine.pot && (j.kind === 'fire' || j.kind === 'well')) continue; const d = R.dist2(me, j.p); if (d < R.HANDS[j.kind].m - 0.3 && d < bd) { bd = d; best = j; } }
    return best;
  }
  // may he strike this one now?  (one fights one while the chief is in the ring)
  mayStrike(id) { const D = this.net.duel; return !D || (D.on && (id === D.chief) === (this.net.id === D.to)); }
  objective() {
    const D = this.net.duel, S = this.S, me = this.net.id, name = D ? S.nameOf(D.to) : '';
    if (D && !D.on) return S.w('obj_call', { name, n: D.left }); if (D) return D.to === me ? S.w('obj_duel') : S.w('obj_hold');
    if (this.jobsNow('wheel').length) return S.w('obj_wheel'); if (this.jobsNow('fire').length) { const m = this.net.mine(); return S.w(m && m.pot ? 'obj_pour' : 'obj_fire'); }
    const f = this.jobsNow('free'); if (f.length) return S.w('obj_free', { n: Math.min(...f.map((j) => j.left)) });
    return null;
  }

  event(m) {
    const S = this.S, me = this.net.id, nm = (id) => S.nameOf(id), w = (k, o) => S.w(k, o); if (!S.work && !['tally'].includes(m.e)) return;
    switch (m.e) {
      case 'jam': S.banner(w('jam')); S.toast(w('jam_how'), 4); break;
      case 'lifted': S.toast(w('lifted'), 2.5); S.h.sound('thud'); break;
      case 'captive': S.banner(w(m.n > 1 ? 'captives' : 'captive')); S.toast(w('captive_how'), 4); break;
      case 'freed': S.toast(w('freed'), 2.5); break;
      case 'taken': S.toast(w('taken'), 3); break;
      case 'fire': S.toast(w('fire'), 3); break;
      case 'water': if (m.id === me) { S.toast(w('water'), 3); S.h.sound('mark'); } break;
      case 'spilled': S.toast(w('spilled'), 2.5); break;
      case 'doused': S.toast(w(m.n ? 'doused' : 'doused_all'), 2.5); break;
      case 'call': if (m.to === me) S.ask = { kind: 'call' }; else { if (S.ask && S.ask.kind === 'call') S.ask = null; S.banner(w('called', { name: nm(m.to) })); } S.drawAsk(); S.conch(); break;
      case 'call_off': this.noAsk(); S.toast(w('call_off'), 3); break;
      case 'call_on': this.noAsk(); S.banner(m.to === me ? w('one_one') : w('he_fights', { name: nm(m.to) })); S.toast(w(m.to === me ? 'stay_ring' : 'obj_hold'), 4); S.conch(); break;
      case 'earnest': S.toast(w('earnest'), 2.5); break;
      case 'call_won': S.banner(w(m.id === me ? 'call_won_me' : 'call_won')); S.toast(w('all_down'), 4); S.conch(); break;
      case 'call_lost': S.banner(w(m.why === 'ring' ? 'call_ring' : 'call_fell', { name: nm(m.id) })); S.toast(w('all_fight'), 4); break;
      default: break;
    }
  }
  noAsk() { const S = this.S; if (S.ask && S.ask.kind === 'call') { S.ask = null; S.drawAsk(); } }

  // ---------------------------------------------------------------- every frame, after the people and the things
  update(dt) {
    const S = this.S, net = this.net, on = !!S.work;
    // his card goes when the time to answer is over (or he came back on a new line and is still asked)
    const D = on ? net.duel : null; if (D && !D.on && D.to === net.id) { if (!S.ask && !this.said) { S.ask = { kind: 'call' }; S.drawAsk(); } } else { this.said = false; this.noAsk(); }
    for (const [id, x] of this.jobs) if (!on || !net.jobs.has(id)) { this.jobs.delete(id); S.g.hud.clearBlip('sabha:j:' + id); this.leave(x, on); }
    if (on) for (const j of net.jobs.values()) { let x = this.jobs.get(j.id); if (!x) { x = new Job(this, j); this.jobs.set(j.id, x); } x.update(dt, j); this.label(x, j); if (j.kind === 'free') S.g.hud.setBlip('sabha:j:' + j.id, { pos: S.km(j.p), kind: 'objective' }); }
    for (let i = this.leaving.length - 1; i >= 0; i--) { const x = this.leaving[i]; x.update(dt, null); if (x.t - x.t0 > 10) { x.free(); this.leaving.splice(i, 1); } }
    // the cart leans till the wheel is on again
    const wheel = on && this.jobsNow('wheel')[0], th = this.P.things.thing; this.tilt += ((wheel ? TILT * (1 - 0.7 * wheel.k) : 0) - this.tilt) * Math.min(1, dt * 5);
    if (this.tilt > 0.002 && th && th.kind === 'cart') { th.obj.rotation.z = -this.tilt; th.obj.position.y -= this.tilt * 0.25; }
    this.circle(D && D.on ? D : null); this.hands(on);
    this.S.solid.more = [...this.jobs.values()].filter((x) => x.kind === 'well').map((x) => x.obj.position);
  }
  leave(x, on) { x.tag.style.visibility = 'hidden'; if (on && x.kind === 'free' && this.freedAt && R.dist2(this.freedAt, x.p) < 1.5) { x.t0 = x.t; x.freeT = 0.001; const S = this.S, me = S.myMetres(); x.run = Math.atan2(x.p[0] - me[0], -(x.p[1] - me[1])) || 1; this.leaving.push(x); } else x.free(); }
  // the bodies that work bend to it; a pot of water hangs in the left hand of him who carries it
  hands(on) {
    const S = this.S, P = this.P, seen = new Set(), h = S.h;
    for (const [id, buf] of this.net.buf) {
      const s = buf[buf.length - 1], own = id === this.net.id, a = own ? null : P.avatars.get(id), rig = own ? h.hero && h.hero.rig : a && a.rig; if (!s || !rig || !on) continue;
      if (s.busy) { if (own) { if (!h.gesture && !h.melee.attack && !(S.state.speed > 0.4)) h.gesture = { kind: 'sabha_hands', t: 0, dur: 1.2 }; } else if (!a.gesture) a.gesture = { act: ACTS.tend, t: 0, dur: 1.2 }; }
      if (!s.pot) continue; seen.add(id); let pot = this.pots.get(id); if (!pot) { pot = new THREE.Group(); prop(P, 'water_pot', pot); pot.scale.setScalar(0.72); this.group.add(pot); this.pots.set(id, pot); }
      const b = rig.bones['DEF-hand.L']; if (b) { b.getWorldPosition(pot.position); pot.position.y -= 0.36; }
    }
    for (const [id, pot] of this.pots) if (!seen.has(id)) { this.pots.delete(id); this.group.remove(pot); }
  }
  label(x, j) {
    x.p = j.p; const S = this.S, mine = this.net.mine(), me = S.myMetres(), d = R.dist2(me, j.p), D = this.net.duel; const e = x.tag;
    // the well is named only while there is a fire and he has no water; the fire asks for water of him who has none
    const show = !(D && D.to === this.net.id) && d < 60 && (j.kind !== 'well' || (this.jobsNow('fire').length > 0 && !(mine && mine.pot)));
    const far = d > 12 ? Math.round(d / 5) * 5 : 0, word = S.w('job_' + j.kind) + (far ? ` · ${far} m` : ''); if (x.said !== word) { x.said = word; x.word.textContent = word; }
    x.bar.parentElement.style.display = j.k > 0 ? '' : 'none'; x.bar.style.width = Math.round(j.k * 100) + '%';
    _v.copy(x.obj.position); _v.y += { wheel: 2.5, free: 1.7, well: 2.6, fire: 2.1 }[j.kind]; S.camera.getWorldPosition(_c); _v.project(S.camera);
    if (!show || !(_v.z < 1 && Math.abs(_v.x) < 0.98 && Math.abs(_v.y) < 0.98)) { e.style.visibility = 'hidden'; return; }
    e.style.visibility = ''; e.style.transform = `translate(${((_v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-_v.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
  }
  // the ring in the dust: a line of ash that follows the ground
  circle(D) {
    const key = D ? D.at.join() + D.r : ''; if (this.ring && this.ring.key !== key) { this.group.remove(this.ring.m); this.ring.m.geometry.dispose(); this.ring = null; } if (!D) return;
    if (!this.ring) {
      const c = this.S.toScene([D.at[0], D.at[1], 0], V()), n = 72, pos = [], idx = [], y0 = this.P.ground(c); if (y0 === null) return;
      for (let i = 0; i <= n; i++) for (const s of [-0.13, 0.13]) { const a = (i / n) * Math.PI * 2, r = D.r + s * (1 + 0.35 * Math.sin(i * 5.1)), x = Math.cos(a) * r, z = Math.sin(a) * r, g = this.P.ground(_v.set(c.x + x, 0, c.z + z)); pos.push(x, (g === null ? y0 : g) - y0 + 0.05, z); }
      for (let i = 0; i < n; i++) { const p = i * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, ash()); m.renderOrder = 2; m.frustumCulled = false; m.name = 'sabha_call_ring'; this.group.add(m); this.ring = { key, m, y: y0 };
    }
    this.S.toScene([D.at[0], D.at[1], 0], this.ring.m.position); this.ring.m.position.y = this.ring.y;
  }

  // ---------------------------------------------------------------- the end: the honours of the work and a word for each
  tally(m) {
    const S = this.S, me = this.net.id; this.closeTally(); S.bannerEl.classList.remove('on'); const c = (this.card = el('sb-tally on', S.hudRoot)); c.dataset.ui = 'sabha_tally';
    const pay = m.pays && m.pays[me]; const why = 'c_why_' + m.why; el('sb-ty-t', c, S.w(m.won ? 'c_won' : S.w(why) !== why ? why : 'c_lost') + (m.s ? ` · ${Math.floor(m.s / 60)}:${String(m.s % 60).padStart(2, '0')}` : '') + (pay ? ` · ${S.w('paid', { n: pay })}` : ''));
    if (m.won) { const row = el('sb-ty-h', c); for (const k of m.all || []) { const has = (m.honours || []).includes(k); el(has ? 'has' : '', row, (has ? '✦ ' : '✧ ') + S.w('h_' + k + (k === 'whole' ? '_' + m.kind : ''))); } }
    const g = el('sb-ty-l', c); for (const [id, k, n] of (m.tally || []).slice(0, 8)) { const r = el(id === me ? 'me' : '', g); el('n', r, id === me ? S.w('you') : S.nameOf(id)); el('p', r, S.w('p_' + k, { n })); }
    const row = el('sb-row', c); if (S.again) S.button(row, 'sabha_tally_again', S.w('again'), () => { this.closeTally(); S.playAgain(); }).classList.add('gold'); S.button(row, 'sabha_tally_ok', S.w('good'), () => this.closeTally());
    this.cardT = setTimeout(() => this.closeTally(), 20000);
  }
  closeTally() { clearTimeout(this.cardT); if (this.card) this.card.remove(); this.card = null; }
  clear() {
    for (const [id, x] of this.jobs) { this.S.g.hud.clearBlip('sabha:j:' + id); x.free(); } this.jobs.clear(); for (const x of this.leaving) x.free(); this.leaving.length = 0;
    for (const p of this.pots.values()) this.group.remove(p); this.pots.clear(); this.circle(null); this.S.solid.more = []; this.closeTally(); this.tilt = 0; this.said = false;
  }
  info() { return { jobs: [...this.jobs.values()].map((x) => ({ kind: x.kind, parts: x.obj.children.length, rig: !!x.rig, label: x.tag.style.visibility !== 'hidden' })), pots: this.pots.size, ring: this.ring ? { r: this.net.duel && this.net.duel.r } : null, tilt: Math.round(this.tilt * 100) / 100, card: !!this.card, leaving: this.leaving.length }; }
  css() {
    if (document.getElementById('sabha-work-css')) return; const s = document.createElement('style'); s.id = 'sabha-work-css';
    s.textContent = `.sb-job { position: absolute; left: 0; top: 0; padding: 2px 8px 3px; border-radius: 9px; background: rgba(20, 14, 8, 0.72); border: 1px solid rgba(243, 208, 138, 0.55); color: #ffe9b0; font-size: 12px; font-weight: 600; white-space: nowrap; pointer-events: none; }
.sb-job-b { height: 4px; margin-top: 2px; border-radius: 2px; background: rgba(255,255,255,.2); overflow: hidden; } .sb-job-b div { height: 100%; background: #e8933a; }
.sb-tally { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(520px, 76vw); padding: 12px 16px; border-radius: 14px; background: rgba(20, 14, 8, 0.95); border: 1px solid rgba(243, 208, 138, 0.35); color: #f3e6c8; pointer-events: auto; }
.sb-ty-t { text-align: center; font-size: 18px; font-weight: 700; color: #f3d08a; }
.sb-ty-h { display: flex; justify-content: center; gap: 14px; margin: 4px 0 8px; font-size: 13px; color: rgba(243, 230, 200, 0.5); } .sb-ty-h .has { color: #ffd77a; font-weight: 600; }
.sb-ty-l { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 18px; margin-bottom: 10px; font-size: 13px; line-height: 1.25; } .sb-ty-l .n { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sb-ty-l .p { color: rgba(243, 230, 200, 0.75); font-size: 12px; } .sb-ty-l .me .n { color: #f3d08a; }
.sb-ty-l .n::first-letter { text-transform: uppercase; }
@media (max-height: 420px) { /* between the stick and the buttons of a phone, under the top row */ .sb-tally { left: 180px; right: 180px; top: 60px; transform: none; width: auto; padding: 5px 10px 6px; } .sb-ty-t { font-size: 15px; line-height: 1.2; } .sb-ty-h { gap: 10px; margin: 1px 0 4px; font-size: 11.5px; } .sb-ty-l { gap: 2px 10px; font-size: 12px; line-height: 1.15; margin-bottom: 5px; } .sb-ty-l .p { font-size: 11px; } }`;
    document.head.appendChild(s);
  }
}
