// The big moments of a big mission (docs/design/26-big-missions.md, 5.1 "The Cut Rope"), asked for with plain params of a
// goal; the C# runtime needs none of them, a mission without them pays nothing:
//   haul     (defend)          a roof comes down, he holds its rope: { "roof": loc, "men": [ids], "out": loc, "lost_flag": f }.
//                              Hold to pull, let go to breathe, keep the ring in the gold.  In the gold the roof stays up and
//                              the men come out from under it one by one; let it sag too long and it falls (lost_flag).
//                              "wait": true (a goal before it): the roof hangs there already, askew, the men under it.
//                              "low_flag": f (beside haul) is set when it once came down to their heads (a medal)
//   circler  (escort)          a beast swims round him and the one he fetches: { "who": prop, "round_m": 9, "every_s": 8 }, and "bite_flag": f.
//                              It comes at him in a straight line; who swims on, or aside, is missed.
//   roofs    (follow + route)  low roofs in the lane, up a ramp, along, and down again: [[loc, loc], ...]
//   bolt     (drive_chariot)   the oxen bolt after so many metres: { "after_m": 70, "calm_s": 3, "flag": f }: pull them in.
//   flees    (follow)          a rider before him, never caught: { "who": id, "route": [locs], "ahead_m": [16, 30], "say": [[m on the way, conversation]] }.  Far behind him he waits: the goal never ends without the player
//   blaze    (any goal)        fire on the thatch: { "at": [locs], "high_m": 2.2 (or one for each), "grows": true, "stays": true, "beam": loc, "low": loc (the camera low and close there) };
//                              it is out when the goal is done; with stays when the mission or a goal with "out": true ends
//   sails    (any goal)        a boat puts off with somebody on it: { "boat": prop, "who": id, "from": loc, "to": loc, "mps": 0.6 }
// Cost: a roof 1 draw and 900 triangles, the low roofs 1 draw, a fire 1 draw each, the beast 1 draw.  All of it goes with its goal.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { audio } from '../audio/audio.js';
import { access } from '../ui/access.js';
import { makeFire } from './big_scenes.js';
import { part, plainMat, plainProp, MUGGER_DEEP } from './prop_plain.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), P = (d, k) => (d && d.params ? d.params[k] : undefined), len2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), WATER_Y = 0.65;
const SAY = {
  haul: { en: 'Hold to pull. Let go to breathe. Stay in the gold.', hi: 'दबाकर खींचें। छोड़कर साँस लें। सुनहरे में रहें।' }, sinks: { en: 'It sinks! Pull!', hi: 'छत झुक रही है! खींचो!' }, slips: { en: 'Too hard! The rope slips!', hi: 'बहुत ज़ोर! रस्सी फिसली!' },
  lurch: { en: 'It jerks! Hold on!', hi: 'झटका! थामे रहो!' }, out: { en: '{n} of {of} are out', hi: '{of} में से {n} बाहर' }, comes: { en: 'It comes at you! Swim aside!', hi: 'वह आ रहा है! एक ओर तैरो!' }, bite: { en: 'It has torn your arm!', hi: 'उसने बाँह नोच ली!' },
  bolt: { en: 'The oxen bolt! Hold to pull them in.', hi: 'बैल बिदक गए! दबाकर लगाम खींचें।' }, calm: { en: 'Good. They are calm.', hi: 'शाबाश। बैल शांत हैं।' },
};

// ---------------------------------------------------------------- the rules, without a picture (preview/test_set_pieces.mjs)
// The pull: v is the strain in his arms, 0..1.  Held it grows, let go it falls; in the gold (LO..HI) the load stays up.
export const LO = 0.45, HI = 0.8, LURCH_S = 7;
export class Strain {
  constructor(ease = 0) { this.v = 0.55; this.sag = 0.12; this.held = false; this.slip = 0; this.t = 0; this.lurch = 0; this.ease = ease; this.gold = 0; }
  get inGold() { return this.slip <= 0 && this.v >= LO && this.v <= HI; }
  step(dt) {
    this.t += dt; this.slip = Math.max(0, this.slip - dt);
    if (this.held && this.slip <= 0) this.v += dt * 0.55; else this.v -= dt * (this.slip > 0 ? 0.7 : 0.38);
    this.v = clamp(this.v); let said = null;
    if (this.v >= 0.999 && this.slip <= 0) { this.slip = 0.7; this.sag += 0.14; said = 'slips'; }
    if (Math.floor(this.t / LURCH_S) > this.lurch && this.t > 6) { this.lurch = Math.floor(this.t / LURCH_S); this.v = clamp(this.v - 0.2); this.sag += 0.05; said = said || 'lurch'; }          // (the beams settle: it jerks in his hands)
    const soft = this.t < 3 ? 0.3 : 1 / (1 + 0.5 * this.ease);          // (the first three seconds, and after each lost try, it is gentler)
    if (this.inGold) { this.gold += dt; this.sag -= dt * 0.09; } else this.sag += dt * soft * (this.v < LO ? 0.06 + 0.14 * (LO - this.v) / LO : 0.05);
    this.sag = clamp(this.sag, 0.05, 1); return said;
  }
  bot() { return this.held ? this.v < HI - 0.1 : this.v < LO + 0.1; }          // a player who looks at the ring
}
// the way of somebody: points, metres along it
export class Way {
  constructor(pts) { this.pts = pts; this.at = [0]; for (let i = 1; i < pts.length; i++) this.at.push(this.at[i - 1] + len2(pts[i], pts[i - 1])); this.L = this.at[this.at.length - 1] || 0; }
  point(s) { let i = 1; while (i < this.pts.length - 1 && this.at[i] < s) i++; const a = this.pts[i - 1], b = this.pts[i] || a, k = clamp((s - this.at[i - 1]) / ((this.at[i] - this.at[i - 1]) || 1)); return { x: a.x + (b.x - a.x) * k, y: 0, z: a.z + (b.z - a.z) * k }; }
  along(p, from = 0) { let best = 1e9, s = from; for (let i = 1; i < this.pts.length; i++) { if (this.at[i] < from - 15 || this.at[i - 1] > from + 80) continue; const a = this.pts[i - 1], b = this.pts[i], l = (this.at[i] - this.at[i - 1]) || 1, k = clamp(((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (l * l)), m = Math.hypot(a.x + (b.x - a.x) * k - p.x, a.z + (b.z - a.z) * k - p.z); if (m < best) { best = m; s = this.at[i - 1] + k * l; } } return s; }
}
// how fast a rider goes who is never caught and never out of sight (gap: metres before his pursuer, v: the pursuer's pace)
export function fleeSpeed(gap, v, [near, far] = [16, 30]) { return gap < near ? Math.max(8.5, v * 1.3) : gap < (near + far) / 2 ? Math.max(6, v * 1.05) : gap < far ? Math.max(4.5, v * 0.92) : gap < far + 25 ? Math.max(3.2, v * 0.7) : gap < far + 50 ? 2.2 : 0; }
// a low roof from a to b: how high he stands on it at p (0: beside it).  Up a ramp, along, down a ramp
export const ROOF = { half: 1.15, ramp: 4.4, up: 2.0 };
export function roofUp(a, b, p) { const L = len2(a, b) || 1, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, s = (p.x - a.x) * ux + (p.z - a.z) * uz, q = Math.abs((p.x - a.x) * uz - (p.z - a.z) * ux); return q > ROOF.half || s < 0 || s > L ? 0 : ROOF.up * clamp(Math.min(s, L - s) / ROOF.ramp); }

// ---------------------------------------------------------------- one round thing for the thumb
const CSS = `#game-ui .g-grip { display: none; align-items: center; gap: 10px; pointer-events: none; order: -1; } #game-ui .g-grip.on { display: flex; } #game-ui .g-grip button { flex: none; width: 104px; height: 104px; padding: 0; border: 0; background: none; border-radius: 50%; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; } #game-ui .g-grip canvas { display: block; width: 104px; height: 104px; pointer-events: none; }
#game-ui .g-grip span { max-width: 216px; padding: 5px 10px; border-radius: 9px; background: rgba(10,6,3,0.74); color: #f6eedd; font-size: 14px; line-height: 1.3; } #game-ui .g-grip span:empty { display: none; } #game-ui.cine .g-grip, body.ui-on .g-grip, body.hc-modal .g-grip { display: none !important; }`;
export class Grip {
  constructor(g) { this.g = g; this.on = false; this.el = null; this.down = false; }
  build() {
    if (this.el || !this.g.hud || !this.g.hud.bottom) return; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); const el = this.el = document.createElement('div'); el.className = 'g-grip'; el.innerHTML = '<button type="button" aria-label="pull"><canvas></canvas></button><span></span>'; this.g.hud.bottom.prepend(el);
    const c = this.cv = el.querySelector('canvas'), k = this.k = Math.min(2, window.devicePixelRatio || 1); c.width = c.height = 104 * k; const b = el.querySelector('button');
    b.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); e.stopPropagation(); this.finger = e.pointerId; this.down = access.taps ? !this.down : true; }); b.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => { if (e.pointerId === this.finger && !access.taps) this.down = false; }); window.addEventListener('blur', () => { this.down = false; });
    const key = (e, dn) => { if (!this.on || (e.code !== 'Space' && e.code !== 'KeyE')) return; e.preventDefault(); e.stopImmediatePropagation(); this.down = dn; }; window.addEventListener('keydown', (e) => key(e, true), true); window.addEventListener('keyup', (e) => key(e, false), true);
  }
  show(S, words) { this.build(); this.S = S; this.on = true; this.down = false; if (this.el) { this.el.classList.add('on'); this.el.querySelector('span').textContent = words; } }
  hide() { this.on = false; this.down = false; this.S = null; if (this.el) this.el.classList.remove('on'); }
  held() {
    const a = this.g.autopilot; if (a && a.on) this.down = this.S.bot();          // (the test robot)
    let pad = false; try { for (const p of (navigator.getGamepads && navigator.getGamepads()) || []) if (p && p.buttons[0] && p.buttons[0].pressed) pad = true; } catch { /* none */ } return this.down || pad;
  }
  draw() {
    const S = this.S; if (!this.cv || !S) return; const c = this.cv.getContext('2d'), k = this.k; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 104, 104); c.translate(52, 52); const ring = (r, w, col) => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    c.beginPath(); c.arc(0, 0, 50, 0, 7); c.fillStyle = 'rgba(10,6,3,0.74)'; c.fill(); const R = (v) => 8 + 38 * v, a = R(LO), b = R(HI); ring((a + b) / 2, b - a, S.inGold ? 'rgba(217,164,65,0.62)' : 'rgba(217,164,65,0.34)'); ring(a, 1.5, '#d9a441'); ring(b, 1.5, '#d9a441');
    ring(R(S.v), 6, S.slip > 0 ? '#d8674c' : S.inGold ? '#ffd873' : '#f1e3c4'); c.font = '700 13px system-ui'; c.textAlign = 'center'; c.fillStyle = '#f1e3c4'; c.fillText((S.word ? [S.word.en, S.word.hi] : S.label || ['PULL', 'खींचो'])[this.g.hud.lang === 'hi' ? 1 : 0], 0, R(S.v) < 26 ? -26 : 5);          // (while the ring is small it lay on the word)
  }
}

export class SetPieces {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.H = this.B = this.K = this.F = this.L = this.R = null; this.fires = []; this.grip = new Grip(this.g); const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => this.end(e.objectiveId)); for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => this.clear());
    // (a fire is there before the goal begins: the camera shows it first)
    b.on('StageStarted', (e) => { const r = this.g.runner, st = r && r.ctx && r.ctx.def && (r.ctx.def.stages || []).find((s) => s.id === (e && e.stageId)); for (const o of (st && st.objectives) || []) if (o.params && o.params.blaze) this.light(o, o.params.blaze); if (this.H && this.H.over && ++this.H.stages > 2) this.dropRoof(); });
  }
  say(k, s = 2, v = {}) { const w = SAY[k], t = w[this.g.hud.lang] || w.en; this.g.hud.toast(Object.entries(v).reduce((x, [a, b]) => x.replace(`{${a}}`, b), t), s); }
  shake() { const f = this.g.feel; if (f && f.shake) f.shake(0.12); }
  words(k) { return SAY[k][this.g.hud.lang] || SAY[k].en; }
  lost() { const r = this.g.runner, c = this.sys.ctx; return r && r.log && c ? Math.min(2, r.log.failsAt(c.def.id, c.checkpointStage ?? c.def.start_stage)) : 0; }
  live(id) { const T = this.g.runner && this.g.runner.tracker; return T ? T.active.find((o) => o.def.id === id && o.state === 'active') : null; }
  begin(d) {
    if (!d || !d.params) return; const p = d.params, at = (id) => this.g.locF0(id);
    if (p.haul) this.startHaul(d, p.haul); if (p.circler) this.startCircle(d, p.circler); if (p.roofs) this.buildRoofs(d, p.roofs.map((r) => r.map(at)));
    if (p.bolt) this.K = { id: d.id, c: p.bolt, from: this.g.heroF0(), state: 'calm', t: 0 }; if (p.flees) this.startFlee(d, p.flees); if (p.sails) this.startSail(d, p.sails);
    if (p.blaze) this.light(d, p.blaze);
  }
  light(d, c) {
    [].concat(c.at || []).forEach((l, i) => {
      const old = this.fires.find((f) => f.at === l); if (old) { old.id = c.stays ? null : d.id; old.to = 1; return; } const at = c.raw && this.g.rawLocation(l, 0), q = at ? this.g.onGround(this.g.kmToF0(at)) : this.g.locF0(l); if (!q) return;          // (raw: a real roof; locF0 would look for open ground beside the house)
      const f = makeFire([[-3, 0, 0, 2.4, 0.9, 1.5, 1], [3, 0, 0, 2.4, 0.9, 1.7, 1], [0, 0.4, 0, 2.2, 0.8, 1.9, 1]], { flames: 46, smoke: 16, sparks: 22, rise: 13, seed: 5 + this.fires.length, glow: [[0, 3, 9]], power: 0.05 }); f.position.copy(q).add(V(0, Number([].concat(c.high_m)[i] ?? [].concat(c.high_m)[0]) || 0, 0)); this.g.root.add(f); this.fires.push({ id: c.stays ? null : d.id, at: l, f, k: 0.05, to: 1, wait: c.grows ? i * 9 : 0 });
    });
    // a burning beam that lies there: who comes nearer than a step burns
    if (c.beam && !this.fires.some((f) => f.at === c.beam)) { const q = this.g.locF0(c.beam); if (q) {
      const f = makeFire([[-1.3, 0.25, 0, 0.7, 0.3, 0.9, 1], [1.2, 0.2, 0, 0.7, 0.3, 0.7, 1]], { flames: 26, smoke: 8, sparks: 10, rise: 8, seed: 3, glow: [[0, 0.6, 5]], power: 0.05 }), P = [];
      part(P, new THREE.CylinderGeometry(0.15, 0.19, 4.4, 7).rotateZ(Math.PI / 2 - 0.05), 0x1c120c, 0, 0.24, 0); part(P, new THREE.CylinderGeometry(0.09, 0.11, 2.4, 6).rotateZ(Math.PI / 2), 0x140e0a, 0.7, 0.12, 0.6, 0, 0.5);
      f.add(new THREE.Mesh(mergeGeometries(P, false), plainMat)); f.position.copy(this.g.onGround(q)); this.g.root.add(f); this.fires.push({ id: c.stays ? null : d.id, at: c.beam, f, k: 0.05, to: 1, wait: 0, hot: q, hotT: 0 }); } }
    if (c.out) this.outWith = d.id;
    if (c.low) { const q = this.g.locF0(c.low); if (q) this.low = { id: d.id, q, was: this.low ? this.low.was : null }; }
  }
  // under the planks of a stand the camera comes low and close behind him: from over the top bench it saw the bench and not him
  under(dt) {
    const L = this.low, at = this.g.state; if (!L || !at) return; const near = L.id && len2(this.g.heroF0(), L.q) < 5, k = Math.min(1, dt * 3);
    if (near) { if (L.was === null) L.was = at.camDist; at.camDist += (2.1 - at.camDist) * k; at.camPitch += (-0.02 - at.camPitch) * k; return; }
    if (L.was !== null) { at.camDist += (L.was - at.camDist) * k; at.camPitch += (-0.28 - at.camPitch) * k; if (Math.abs(at.camDist - L.was) < 0.05) { at.camDist = L.was; L.was = null; if (!L.id) this.low = null; } } else if (!L.id) this.low = null;
  }
  end(id) {
    if (this.H && this.H.id === id && !this.H.over && !this.H.c.wait) { this.H.over = true; this.H.stages = 0; this.grip.hide(); this.allOut(); }
    if (this.B && this.B.id === id) this.stopCircle(); if (this.R && this.R.id === id) this.dropRoofs(); if (this.K && this.K.id === id) { if (this.K.state === 'wild') this.grip.hide(); this.K = null; }
    if (this.F && this.F.id === id) { const n = this.F.n; n.ai = null; n.speed = 0; this.F = null; } if (this.L && this.L.id === id) this.L.over = true;
    if (this.low && this.low.id === id) this.low.id = null;
    for (const f of this.fires) if (f.id === id || this.outWith === id) f.to = 0; if (this.outWith === id) this.outWith = null;
  }
  clear() { if (this.low) { if (this.low.was !== null) this.g.state.camDist = this.low.was; this.low = null; } this.grip.hide(); this.dropRoof(); this.stopCircle(); this.dropRoofs(); this.K = null; if (this.F) { this.F.n.ai = null; this.F = null; } if (this.L) { if (this.L.n) this.L.n.ai = null; this.L = null; } for (const f of this.fires) this.g.root.remove(f.f); this.fires = []; }
  update(dt) {
    if (!(dt > 0)) return; this.haul(dt); this.circle(dt); this.bolt(dt); this.under(dt); if (this.L) this.sail(dt);
    for (const f of [...this.fires]) { if (f.hot && f.to && (f.hotT -= dt) <= 0) { const h = this.g.heroF0(); if (Math.abs(h.z - f.hot.z) < 1.1 && Math.abs(h.x - f.hot.x) < 2.7) { f.hotT = 1.2; this.sys.hurtHero(6); this.shake(); } } f.wait -= dt; if (f.wait > 0 && f.to) continue; f.k += clamp(f.to - f.k, -dt * 0.8, dt * 0.35); f.f.material.uniforms.power.value = f.k; if (!f.to && f.k <= 0.01) { this.g.root.remove(f.f); f.f.geometry.dispose(); this.fires.splice(this.fires.indexOf(f), 1); } }
  }

  // ---------------------------------------------------------------- the roof on the rope
  startHaul(d, c) {
    const g = this.g, at = g.locF0(c.roof); if (!at) return;
    if (this.H && this.H.c.wait && this.H.c.roof === c.roof && !c.wait) { Object.assign(this.H, { id: d.id, c, hold: g.locF0(c.hold) || g.heroF0() }); this.H.S = new Strain(this.lost()); this.H.S.sag = 0.3; this.grip.show(this.H.S, this.words('haul')); return; }
    this.dropRoof(); const P0 = [], W = 8.4, D = 5.4;
    for (let i = 0; i <= 8; i++) part(P0, new THREE.CylinderGeometry(0.075, 0.09, D + 0.7, 6).rotateX(Math.PI / 2), 0x6b4a2c, -W / 2 + i * W / 8, 0, D / 2);
    for (const z of [0.1, D * 0.5, D - 0.1]) part(P0, new THREE.CylinderGeometry(0.1, 0.1, W + 0.5, 6).rotateZ(Math.PI / 2), 0x5a3c22, 0, 0.12, z);
    for (let i = 0; i < 6; i++) part(P0, new THREE.BoxGeometry(W + 0.5, 0.17, D / 6 + 0.12), i % 2 ? 0x8d7238 : 0x7c6330, 0, 0.27 + 0.03 * (i % 2), D * (i + 0.5) / 6);
    const slab = new THREE.Mesh(mergeGeometries(P0, false), plainMat); slab.castShadow = slab.receiveShadow = true; slab.name = 'falling_roof';
    const P1 = []; for (const x of [-W / 2, 0, W / 2]) part(P1, new THREE.CylinderGeometry(0.11, 0.14, 3.5, 7), 0x6b4a2c, x, 1.75, 0); part(P1, new THREE.CylinderGeometry(0.12, 0.16, 6.4, 7), 0x5a3c22, 0, 3.2, D + 1.1); part(P1, new THREE.CylinderGeometry(0.11, 0.14, 3.3, 7), 0x6b4a2c, W / 2 - 0.4, 0.5, D + 0.3, 1.25, 0.5); part(P1, new THREE.TorusGeometry(0.17, 0.05, 5, 10), 0xb59a6a, 0, 6.2, D + 1.1);
    const posts = new THREE.Mesh(mergeGeometries(P1, false), plainMat); posts.castShadow = true; const ropes = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5), new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 1 })); return m; });
    const o = new THREE.Group(), hinge = new THREE.Group(); hinge.position.y = 3.4; hinge.add(slab); o.add(posts, hinge, ...ropes); o.position.copy(at).add(V(0, 0, -D / 2)); g.root.add(o);
    const men = (c.men || []).map((id) => this.sys.entities(id)[0]).filter(Boolean), out = g.locF0(c.out) || at.clone().add(V(8, 0, 6));
    this.H = { id: d.id, c, o, hinge, ropes, D, S: new Strain(this.lost()), men, out, gone: 0, over: false, stages: 0, fall: 0, sayT: 0, at, hold: g.locF0(c.hold) || g.heroF0() }; if (c.wait) this.H.S.sag = 0.3;
    men.forEach((n, i) => { const q = g.onGround(at.clone().add(V((i % 3 - 1) * 2.3 + (i > 2 ? 0.8 : 0), 0, i > 2 ? 0.9 : -0.8))); n.path = null; n.task = null; this.sys.moveThing(n, q); n.ai = () => { n.speed = 0; return true; }; if (g.acting) g.acting.perform(n.id, i % 2 ? 'cower' : 'kneel', { seconds: 90 }); });
    if (!c.wait) this.grip.show(this.H.S, this.words('haul')); audio.play('hit_wood', { gain: 1, rate: 0.6 }); this.shake();
  }
  // the next one comes out from under it, bent low, and sits down in the open
  goes(i) {
    const H = this.H, n = H.men[i]; if (!n || n.isOut) return; n.isOut = true; const g = this.g, to = g.onGround(H.out.clone().add(V((i % 3 - 1) * 1.7, 0, Math.floor(i / 3) * 1.8))), side = g.onGround(H.at.clone().add(V(H.out.x > H.at.x ? 5.4 : -5.4, 0, 1.6))); let k = 0;
    if (g.acting) g.acting.perform(n.id, 'afraid', { seconds: 1.2 });
    n.ai = (m, hero, dt) => { const q = k ? to : side; if (len2(m.pos, q) < (k ? 0.5 : 1)) { if (!k) { k = 1; return true; } m.speed = 0; if (!m.sat) { m.sat = true; if (g.acting) g.acting.perform(m.id, i % 2 ? 'wounded' : 'sit', { seconds: 60 }); } return true; } this.sys.step(m, q, dt, k ? 2.4 : 2.0, 0); return true; };
    H.gone++; if (H.gone > 0) this.say('out', 1.6, { n: H.gone, of: H.men.length });
  }
  allOut() { const H = this.H; if (!H || H.fall) return; H.men.forEach((n, i) => { if (!n.isOut) this.goes(i); }); H.S.held = false; }
  haul(dt) {
    const H = this.H; if (!H) return; const g = this.g, S = H.S, o = this.live(H.id); const playing = !H.over && !H.c.wait && o && !g.cine && !(g.runner.state !== 'stage');
    if (playing) {
      const at = g.state; if (H.hold) { const u = V(H.hold.x, 0, H.hold.z), h = g.heroF0(), l = len2(u, h); if (l > 0.15) { const k = Math.min(1, dt * 5); at.pos.x += (u.x - h.x) * k; at.pos.z += (u.z - h.z) * k; } at.speed = 0; at.yaw = Math.atan2(H.at.x - H.hold.x, H.at.z - H.hold.z);
        // the camera low behind him: the roof and the men under it stand over his head, below the words at the top
        let y = at.yaw - at.camYaw; y = Math.atan2(Math.sin(y), Math.cos(y)); at.camYaw += y * Math.min(1, dt * 3); at.camPitch += (0.1 - at.camPitch) * Math.min(1, dt * 3); }          // (his hands are on the rope: he stands where he is)
      S.held = this.grip.held(); const said = S.step(dt); if (said) { this.say(said, 1.6); audio.play(said === 'lurch' ? 'hit_wood' : 'winnow', { gain: 0.8, rate: 0.7 }); this.shake(); } H.sayT -= dt; if (S.sag > 0.45 && S.v < LO && H.sayT <= 0) { this.say('sinks', 1.4); H.sayT = 3.5; audio.play('hit_wood', { gain: 0.6, rate: 0.7 }); }
      const n = H.men.length, need = o.durationS || 25; while (H.gone < n && (o.held || 0) > need * (H.gone + 0.6) / (n + 0.3)) this.goes(H.gone);
      if (g.c.heroControls && g.c.heroControls.heroGesture && (H.pose = (H.pose || 0) - dt) <= 0) { H.pose = 1.1; g.c.heroControls.heroGesture('work_draw_water', 1.5); }
      if (S.sag > 0.8) this.g.bus.emit('SetPiece', { what: 'low', objectiveId: H.id });
      if (S.sag >= 1 && !H.fall) { H.fall = 0.01; this.grip.hide(); audio.play('hit_wood', { gain: 1, rate: 0.5 }); this.shake(); }
      this.grip.draw();
    }
    if (H.fall) { H.fall += dt; if (H.fall > 0.9 && !H.told) { H.told = true; if (this.sys.ctx && H.c.lost_flag) this.sys.ctx.setFlag(H.c.lost_flag, true); } if (this.H !== H) return; }
    const sag = H.fall ? 1 + Math.min(0.35, H.fall * 0.7) : H.over ? 0.05 : S.sag; H.shown = H.shown === undefined ? sag : H.shown + (sag - H.shown) * Math.min(1, dt * (H.fall ? 9 : 4)); const jig = playing ? Math.sin(performance.now() / 45) * 0.004 * (1 + S.v) : 0;
    H.hinge.rotation.x = Math.asin(clamp((H.shown * 3.0) / (H.D + 0.4), 0, 0.98)) + jig;
    // the rope: from the edge of the roof over the pole down into his hands
    const e = V(0, 3.4 - Math.sin(H.hinge.rotation.x) * H.D, Math.cos(H.hinge.rotation.x) * H.D), top = V(0, 6.2, H.D + 1.1), hero = g.heroF0().sub(H.o.position), hand = playing ? hero.add(V(0, 1.15, -0.45)) : V(0.3, 0.4, H.D + 2.2);
    [[e, top], [top, hand]].forEach(([a, b], i) => { const m = H.ropes[i], u = b.clone().sub(a), l = u.length(); m.visible = !H.fall && l < 14; m.position.copy(a).addScaledVector(u, 0.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(V(0, 1, 0), u.normalize()); });
  }
  dropRoof() { const H = this.H; if (!H) return; this.H = null; this.g.root.remove(H.o); H.o.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); for (const n of H.men) { n.ai = null; n.isOut = n.sat = false; } if (!H.over) this.grip.hide(); }

  // ---------------------------------------------------------------- the crocodile round the swimmer
  startCircle(d, c) {
    this.stopCircle(); const x = this.sys.entities(c.who)[0], look = plainProp('mugger'); const o = new THREE.Group(); o.add(look); this.g.root.add(o); if (x && x.obj) x.obj.visible = false;
    const h = this.g.heroF0(), way = this.sys.entities(d.target)[0]; const m = way ? way.pos.clone() : h.clone(); this.B = { id: d.id, d, c, x, o, a: Math.atan2(m.z - h.z, m.x - h.x) + 0.8, pos: V(m.x, 0, m.z), state: 'round', t: (Number(c.every_s) || 8) * 0.7, bites: 0, yaw: 0 };
  }
  stopCircle() { const B = this.B; if (!B) return; this.B = null; this.g.root.remove(B.o); if (B.x && B.x.obj) B.x.obj.visible = true; }
  circle(dt) {
    const B = this.B; if (!B) return; const g = this.g, hero = g.heroF0(), h = g.c.heroControls, swims = !!(h && h.moves && h.moves.swim), who = this.sys.entities(B.d.target)[0], R = Number(B.c.round_m) || 9; if (g.cine) return;
    const mid = who && !who.escort ? who.pos : hero, was = B.pos.clone(), wet = (p) => { const y = g.ground(p); return y !== null && y < WATER_Y - 0.5; }; B.t -= dt; let to = null, v = 2.6;
    if (B.state === 'round') {
      B.a += dt * 2.4 / R; to = V(mid.x + Math.cos(B.a) * R, 0, mid.z + Math.sin(B.a) * R); if (!wet(to)) { B.a += dt * 0.8; to = V(was.x + (mid.x - was.x) * 0.3, 0, was.z + (mid.z - was.z) * 0.3); if (!wet(to)) to = was; }
      if (B.t <= 0) { if (swims && len2(B.pos, hero) < R + 6) { B.state = 'comes'; B.t = 3.4; const u = V(hero.x - was.x, 0, hero.z - was.z).normalize(), S = g.state; B.to = hero.clone().addScaledVector(V(Math.sin(S.yaw), 0, Math.cos(S.yaw)), Math.min(2, (S.speed || 0) * 0.8)).addScaledVector(u, 4); this.say('comes', 1.8); audio.play('splash', { pos: g.sceneOf(B.pos), gain: 0.9 }); } else B.t = 1; }
    } else if (B.state === 'comes') { to = B.to; v = 3.4; if (len2(B.pos, hero) < 1.3 && swims) { B.bites++; this.say('bite', 1.6); this.sys.hurtHero(16); this.g.bus.emit('SetPiece', { what: 'bite', objectiveId: B.id }); this.shake(); B.state = 'away'; B.t = 2.5; } else if (B.t <= 0 || len2(B.pos, B.to) < 0.5) { B.state = 'away'; B.t = 2; } } else { to = V(was.x * 2 - hero.x, 0, was.z * 2 - hero.z); v = 2.8; if (B.t <= 0 || !wet(to)) { B.state = 'round'; B.t = Number(B.c.every_s) || 8; B.a = Math.atan2(was.z - mid.z, was.x - mid.x); } }
    const u = V(to.x - was.x, 0, to.z - was.z), l = u.length(); if (l > 0.02) { u.normalize(); const next = was.clone().addScaledVector(u, Math.min(l, v * dt)); if (wet(next)) B.pos.copy(next); let q = Math.atan2(u.x, u.z) - B.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); B.yaw += clamp(q, -2.4 * dt, 2.4 * dt); }
    B.o.position.set(B.pos.x, WATER_Y - MUGGER_DEEP + Math.sin(performance.now() / 420) * 0.03 - (B.state === 'round' ? 0.06 : 0), B.pos.z); B.o.rotation.y = B.yaw;
    // (the robot of the tests: aside of its line, as the words say)
    B.aside = B.state === 'comes' && len2(B.pos, hero) < 7 ? V(-(B.to.z - B.pos.z), 0, B.to.x - B.pos.x).normalize() : null;
  }

  // ---------------------------------------------------------------- low roofs in the lane (chase.js runs over them)
  buildRoofs(d, list) {
    this.dropRoofs(); const g = this.g, P0 = [], L = list.filter((r) => r[0] && r[1]); if (!L.length) return; const base = L[0][0].clone();
    for (const [a, b] of L) {
      const l = len2(a, b), u = V((b.x - a.x) / l, 0, (b.z - a.z) / l), yaw = Math.atan2(u.x, u.z), n = Math.max(1, Math.round((l - 2 * ROOF.ramp) / 4.2)), w = ROOF.half * 2; const at = (s, y, q = 0) => { const p = a.clone().addScaledVector(u, s).add(V(u.z * q, 0, -u.x * q)); g.onGround(p); return [p.x - base.x, p.y - base.y + y, p.z - base.z]; };
      const pitch = Math.atan2(ROOF.up, ROOF.ramp), R = Math.hypot(ROOF.up, ROOF.ramp); for (const [s, k] of [[ROOF.ramp / 2, -1], [l - ROOF.ramp / 2, 1]]) { const m = new THREE.BoxGeometry(w - 0.3, 0.1, R).rotateX(k * pitch); part(P0, m, 0x7a5a34, ...at(s, ROOF.up / 2 - 0.05), 0, yaw, 0); for (let i = 1; i < 7; i++) part(P0, new THREE.BoxGeometry(w - 0.3, 0.05, 0.09).rotateX(k * pitch), 0x553c20, ...at(s + (i / 7 - 0.5) * ROOF.ramp, ROOF.up / 2 - k * (i / 7 - 0.5) * ROOF.up + 0.02), 0, yaw, 0); }
      const len = (l - 2 * ROOF.ramp) / n; for (let i = 0; i < n; i++) { const s = ROOF.ramp + len * (i + 0.5), mud = i % 2 ? 0x9c7650 : 0xa98259; part(P0, new THREE.BoxGeometry(w - 0.25, ROOF.up - 0.12, len - 0.75), mud, ...at(s, (ROOF.up - 0.12) / 2), 0, yaw, 0); part(P0, new THREE.BoxGeometry(w + 0.1, 0.14, len + 0.02), i % 2 ? 0x8d7238 : 0x7c6330, ...at(s, ROOF.up - 0.07), 0, yaw, 0); for (const q of [-1, 1]) { part(P0, new THREE.BoxGeometry(0.04, 0.95, 0.75), 0x3a2817, ...at(s, 0.55, q * (w / 2 - 0.1)), 0, yaw, 0); part(P0, new THREE.CylinderGeometry(0.05, 0.06, ROOF.up, 6), 0x5a3c22, ...at(s - len / 2 + 0.3, ROOF.up / 2, q * (w / 2 + 0.02))); } }
    }
    const mesh = new THREE.Mesh(mergeGeometries(P0, false), plainMat); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'low_roofs'; mesh.position.copy(base); g.root.add(mesh); this.R = { id: d.id, mesh, L };
    // who walks there stands on them: the places' own way to raise a floor (scene_places.js lift)
    const S = g.places; if (S && !S.liftRoofs) { const old = S.lift.bind(S); S.liftRoofs = true; S.lift = (v, y) => { const a = old(v, y), T = this.R; if (!T) return a; let up = 0; for (const [p, q] of T.L) up = Math.max(up, roofUp(p, q, v)); return Math.max(a, up); }; }
  }
  dropRoofs() { const R = this.R; if (!R) return; const g = this.g, hero = g.heroF0(); if (!this.sys.ctx || !R.L.some(([a, b]) => roofUp(a, b, hero) > 0.4)) { this.R = null; g.root.remove(R.mesh); R.mesh.geometry.dispose(); } else R.id = null; }          // (nobody loses the roof under his feet: it goes with the mission)

  // ---------------------------------------------------------------- the oxen bolt
  bolt(dt) {
    const K = this.K; if (!K) return; const g = this.g, h = g.c.heroControls, m = h && h.mount; if (!m || !m.driving || g.cine || !this.live(K.id)) return;
    if (K.state === 'calm') { if (len2(g.heroF0(), K.from) > (K.c.after_m || 60)) { K.state = 'wild'; K.t = 0; K.S = new Strain(this.lost()); K.S.v = 0.1; this.grip.show(K.S, this.words('bolt')); audio.play('neigh', { gain: 0.5, rate: 0.6 }); if (K.c.flag && this.sys.ctx) this.sys.ctx.setFlag(K.c.flag, true); } return; }
    if (K.state !== 'wild') return; const S = K.S; K.t += dt; S.held = this.grip.held(); S.step(dt); this.grip.draw(); const c = m.chariot; m.gait = 4; if (c) c.speed = Math.max(c.speed, 7.2 - 4 * clamp(S.gold / (K.c.calm_s || 3)));
    if (S.gold >= (K.c.calm_s || 3) || K.t > 25) { K.state = 'done'; this.grip.hide(); m.gait = 1; this.say('calm', 2); audio.ui('pickup'); }
  }

  // ---------------------------------------------------------------- the rider nobody catches
  startFlee(d, c) {
    const n = this.sys.entities(c.who)[0], pts = (c.route || []).map((id) => this.g.locF0(id)).filter(Boolean); if (!n || pts.length < 2) return; const way = new Way(pts), F = this.F = { id: d.id, n, way, c, s: 0, v: 0, was: null };
    n.task = null; n.path = null; F.s = Math.max(way.along(this.g.heroF0()) + (c.ahead_m || [16])[0], way.along(n.pos)); n.ai = (m, hero, dt) => this.flee(m, hero, dt);
  }
  // where one rides next who is after him: along his way, past the trees (the robot of the tests)
  after(n) { const F = this.F; if (!F || F.n !== n) return null; const q = F.way.point(Math.min(F.s - 3, (F.sh || 0) + 14)); return this.g.onGround(V(q.x, 0, q.z)); }
  flee(n, hero, dt) {
    const F = this.F; if (!F || F.n !== n) { n.ai = null; return false; } if (F.was && dt > 0) F.v += (Math.min(14, len2(hero, F.was) / dt) - F.v) * Math.min(1, dt * 2); F.was = hero.clone(); F.sh = F.way.along(hero, F.sh || 0);
    for (const x of F.c.say || []) if (F.sh >= x[0] && !(F.said = F.said || new Set()).has(x[1])) { F.said.add(x[1]); const r = this.g.runner, v = r.ctx && r.ctx.conversation(x[1]); if (v && !r.ctx.finishedConversations.has(v.id)) r.dialogue.play(v, r.ctx); }
    if (F.way.L - F.s < 2) { n.speed = 0; F.there = true; return true; } const gap = F.s - F.sh, v = fleeSpeed(gap, F.v, F.c.ahead_m), s0 = F.s;
    // he rides on his way itself, which is clear: looking for his own way he stood still for good at a corner, with the player three metres behind him
    if (!F.off) { const q = F.way.point(F.s); F.off = V(n.pos.x - q.x, 0, n.pos.z - q.z); } F.off.setLength(Math.max(0, F.off.length() - 7 * dt)); F.s = Math.min(F.way.L, F.s + v * dt);
    const q = F.way.point(F.s), a = F.way.point(Math.min(F.way.L, F.s + 5)), dir = V(a.x - q.x, 0, a.z - q.z); this.sys.moveThing(n, this.g.onGround(V(q.x + F.off.x, 0, q.z + F.off.z))); n.speed = dt > 0 ? (F.s - s0) / dt : 0; if (dir.lengthSq() > 1e-6) { n.walkDir = dir.normalize(); n.faceTarget = this.g.onGround(V(a.x, 0, a.z)); } return true;
  }

  // ---------------------------------------------------------------- the ferry puts off
  startSail(d, c) { const a = this.g.locF0(c.from), b = this.g.locF0(c.to), x = this.sys.entities(c.boat)[0], n = c.who ? this.sys.entities(c.who)[0] : null; if (!a || !b || !x) return; this.L = { id: d.id, c, a, b, x, n, t: 0, over: false }; if (n) { n.task = null; n.path = null; n.ai = () => { n.speed = 0; return true; }; } this.sail(0); }
  sail(dt) {
    const L = this.L; if (!L || L.x.gone) { this.L = null; return; } L.t += dt; const l = len2(L.a, L.b), k = clamp(L.t * (L.c.mps || 0.6) / l), p = L.a.clone().lerp(L.b, k); p.y = WATER_Y - 0.12 + Math.sin(L.t * 1.3) * 0.03; this.sys.moveThing(L.x, p); L.x.obj.rotation.y = 0;
    if (L.n && !L.n.gone) { const q = p.clone().add(V(0, 0.42, 0)); L.n.pos.copy(q); L.n.obj.position.copy(q); const h = this.g.heroF0(); L.n.faceTarget = h; L.n.yaw = Math.atan2(h.x - q.x, h.z - q.z); }
    if (k >= 1 && L.over) this.L = null;
  }
}
