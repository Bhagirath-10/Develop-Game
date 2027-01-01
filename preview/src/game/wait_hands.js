// What he does with his hands while he waits (doc 26 N8: a wait with params.hands).  No wait of a mission is an empty one: a small round
// thing for the thumb in the corner where Strike is (nobody to strike while he waits), never a window and never over what he looks at.  He can walk and look about meanwhile, the wait goes on by itself, and
// nothing is lost when it goes wrong or when he leaves it alone.  The rules are those of the missions' small games (smallgames/), made light:
//   hush    keep still while the eye is open: hold while it sleeps, let go when it opens
//   steady  keep the breath in the gold: hold and let go
//   beat    strike when the ring closes on the drum
// What it is about is seen meanwhile (wait_view.js): params.kneel_by the animal he kneels at, params.watch whom he looks at.
// How it is done is said once, under the goal (ui/goal_card.js, goal_say.js hands_...).
// Only a mission that asks for it hears of it: params.hands_flag (set after hands_need good rounds, 1), params.hands_good_counter (each good
// round), params.hands_fail_flag (set after hands_misses bad ones, 3; its stage may fail on it).
import { audio } from '../audio/audio.js';
import { access } from '../ui/access.js';
import { inputMode } from '../ui/padmode.js';
import { Steady } from './smallgames/steady.js';
import { Hush } from './smallgames/hush.js';
import { Beat } from './smallgames/beat.js';
import { WaitView } from './wait_view.js';

export const HANDS = { hush: Hush, steady: Steady, beat: Beat };
const S = 92, KEYS = new Set(['Space', 'KeyE']), GOLD = '#d9a441', LIT = '#ffd873', RED = '#d8674c', INK = 'rgba(10,6,3,0.74)', PALE = 'rgba(241,227,196,0.85)';
const SOUND = { hit_wood: ['dhol_dagga', 0.8], hit_ground: ['dhol_tilli', 0.4], shout_halt: ['step_dirt', 0.5], hoof_dirt: ['step_dirt', 0.5], ui_pickup: ['ui_tick', 0.5] };          // (nobody shouts at him: it is only a miss)
const CSS = `#game-ui .g-hands { display: none; position: fixed; right: calc(var(--sa-r, 0px) + 18px); bottom: calc(var(--sa-b, 0px) + 18px); width: ${S}px; height: ${S}px; pointer-events: none; z-index: 6; zoom: 1; } #game-ui .g-hands.on { display: block; animation: gfade 0.25s; }
#game-ui .g-hands button { width: ${S}px; height: ${S}px; padding: 0; border: 0; background: none; border-radius: 50%; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; } #game-ui .g-hands button.pressed { filter: none; } #game-ui .g-hands canvas { display: block; width: ${S}px; height: ${S}px; pointer-events: none; }
#game-ui .g-hands kbd { position: absolute; left: 50%; bottom: 100%; transform: translateX(-50%); padding: 0 6px; border-radius: 3px; background: #f1e3c4; color: #1b140d; font: 700 12px/1.5 system-ui; } #game-ui .g-hands kbd:empty { display: none; } body.hands-on #hero-ui .hc-btn[data-hc="attack"] { display: none; }
#game-ui.cine .g-hands, body.ui-on .g-hands, body.hc-modal .g-hands, body.sg-on .g-hands, body:has(#game-ui .g-choices.on) .g-hands { display: none !important; }`;

export class WaitHands {
  constructor(g) { this.g = g; this.o = null; this.game = null; this.kind = null; this.good = this.miss = 0; this.held = false; this.el = null; this.shown = false; this.view = new WaitView(g); }
  // the wait he is in now, if it is his turn and he is where he shall wait
  wait() {
    const T = this.g.runner && this.g.runner.tracker; if (!T || this.g.runner.state !== 'stage') return null;
    return T.active.find((o) => o.state === 'active' && o.def.type === 'wait' && HANDS[(o.def.params || {}).hands] && o.myTurn() && (!o.placeId || o.playerNear(o.placeId, Math.max(6, o.radius(6))))) || null;
  }
  tick(dt, free) {
    const o = free ? this.wait() : null; if (o !== this.o) { if (o && o !== this.was) this.open(o); this.o = o; if (o) { this.was = o; this.view.begin(o); } else { this.letGo(); this.view.off(); } this.show(!!o); }
    if (!o) return; const G = this.game; this.last = performance.now(); this.view.tick(dt); G.step(dt); this.auto();
    if (G.end && G.end.t > (G.end.ok ? 0.55 : 0.9)) this.round(G);
    if (this.cv && this.last - (this.drawn || 0) > 15) { this.drawn = this.last; this.draw(); }
  }
  open(o) { this.kind = o.def.params.hands; this.good = this.miss = 0; this.game = null; this.round(null); }
  round(old) {
    const G = { D: 0.6, rnd: Math.random, single: false, mg: { params: {}, need: 1, wins: 0 }, snd: (n, p = {}) => this.snd(n, p), over: (ok) => this.over(ok) }, part = { play: this.kind, scene: 'light' };
    const n = new HANDS[this.kind](G, part), kept = old && old.end && !old.end.ok && this.kind === 'hush' ? old.q * 0.5 : 0;          // (a miss costs him half of it, no more)
    if (this.kind === 'hush') { n.work = 2.6; n.warnS = 1; n.q = kept; } if (this.kind === 'steady') { n.fill = 2.6; if (old) { n.v = old.v; n.vy = old.vy * 0.3; } }
    this.game = n; this.touched = this.held; if (this.held && this.kind === 'steady') n.down(0); else if (old) this.held = false; this.words();
  }
  over(ok) {
    // (a round he never put his thumb to is no miss, only where the mission counts them)
    const o = this.o, p = (o && o.def.params) || {}; if (ok) this.good++; else if (this.touched || p.hands_fail_flag) this.miss++; else return; if (!o) return;
    if (ok) { o.countInto(1, 'hands_good_counter'); if (this.good >= (Number(p.hands_need) || 1)) o.setFlagParam('hands_flag', true); this.snd('ui_objective', { gain: 0.22, bus: 'ui' }); }
    else if (this.miss >= (Number(p.hands_misses) || 3)) o.setFlagParam('hands_fail_flag', true);
  }
  snd(name, o) { const [n, k] = SOUND[name] || [name, 1]; try { audio.play(n, { prio: 1, ...o, gain: (o.gain || 0.5) * k }); } catch { /* no sound */ } }
  auto() { const a = this.g.autopilot; if (a && a.on && this.game.bot) { const G = this.game; G.G.down = () => this.press(); G.G.up = () => this.letGo(); G.bot(false); } }          // (the test robot)

  // ---- the thumb, the keys
  press() { if (!this.o || !this.game || this.game.end) return; if (access.taps && this.kind !== 'beat' && this.held) { this.letGo(); return; } this.held = this.touched = true; this.game.down(Math.min(0.2, (performance.now() - (this.last || 0)) / 1000) * (this.g.timeScale || 1)); }
  letGo() { if (!this.held) return; this.held = false; if (this.game) this.game.up(0); }
  key(e, down) { if (!this.shown || !this.o || !KEYS.has(e.code) || (e.code === 'KeyE' && down && this.asked())) return false; if (down && !this.held) { this.press(); this.byKey = e.code; } return true; }
  asked() { const p = this.g.hud.promptBox; return !!(p && p.classList && p.classList.contains('on')); }          // (E does what it says there first)
  build() {
    if (this.el || typeof document === 'undefined' || !this.g.hud || !this.g.hud.bottom || !document.head) return;
    const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); const el = this.el = document.createElement('div'); el.className = 'g-hands'; el.innerHTML = '<button type="button" aria-label="hands"><canvas></canvas></button><kbd></kbd>'; (document.getElementById('game-ui') || this.g.hud.bottom).appendChild(el);
    this.cv = el.querySelector('canvas'); const k = this.k = Math.min(2, window.devicePixelRatio || 1); this.cv.width = this.cv.height = S * k; const b = el.querySelector('button'), up = (e) => { if (e.pointerId === this.finger) { this.finger = null; if (!access.taps) this.letGo(); } };
    b.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); e.stopPropagation(); this.finger = e.pointerId; this.press(); }); b.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, up); window.addEventListener('blur', () => this.letGo()); window.addEventListener('keyup', (e) => { if (e.code === this.byKey) { this.byKey = null; if (!access.taps) this.letGo(); } });
  }
  show(on) { if (on) this.build(); this.shown = on; if (this.el) { this.el.classList.toggle('on', on); document.body.classList.toggle('hands-on', on); } if (on) this.words(); }
  // the key's name where he has a keyboard; what to do is said under the goal
  words() { if (!this.el) return; const t = inputMode() === 'kb' ? (this.g.hud.lang === 'hi' ? 'स्पेस' : 'Space') : ''; if (this.said !== t) { this.said = t; this.el.querySelector('kbd').textContent = t; } }
  pose() { return this.o ? this.view.hands(this.kind === 'steady' && this.game ? (this.game.end && this.game.end.ok ? 1 : (this.game.inT || 0) / this.game.fill * 0.6) : 0) : null; }          // (his arms: hero.js)
  close() { this.view.off(); this.letGo(); this.o = this.was = null; this.game = null; this.show(false); }

  // ---- the picture: 92 points across, readable under a thumb's edge
  draw() {
    const c = this.cv.getContext('2d'), G = this.game; c.setTransform(this.k, 0, 0, this.k, 0, 0); c.clearRect(0, 0, S, S); c.translate(S / 2, S / 2);
    const disc = (r, col) => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = col; c.fill(); }, ring = (r, w, col, a = 0, b = Math.PI * 2) => { c.beginPath(); c.arc(0, 0, r, a, b); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    disc(44, INK); const end = G.end; this[this.kind](c, G, disc, ring);
    if (end && end.ok) { ring(42, 4, LIT); c.beginPath(); c.moveTo(-11, 1); c.lineTo(-3, 9); c.lineTo(12, -10); c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = LIT; c.stroke(); c.lineCap = 'butt'; }
  }
  done(ring, q) { ring(42, 4, 'rgba(241,227,196,0.2)'); if (q > 0) ring(42, 4, LIT, -Math.PI / 2, -Math.PI / 2 + Math.min(1, q) * Math.PI * 2); }
  // an eye: shut (hold), it stirs (gold, be ready), open and red (let go)
  hush(c, G, disc, ring) {
    this.done(ring, G.q); if (G.end && G.end.ok) return; const a = G.a, open = Math.max(0, (a - 0.12) / 0.88), col = G.state === 'look' ? RED : G.state === 'warn' ? LIT : PALE, h = 17 * open;
    if (this.held && G.state !== 'look') disc(33, 'rgba(217,164,65,0.28)');
    c.beginPath(); c.moveTo(-25, 0); c.quadraticCurveTo(0, -h * 1.5, 25, 0); c.quadraticCurveTo(0, open < 0.05 ? 15 : h * 1.5, -25, 0); if (open < 0.05) { c.beginPath(); c.moveTo(-25, -2); c.quadraticCurveTo(0, 15, 25, -2); } else { c.fillStyle = 'rgba(250,240,220,0.95)'; c.fill(); }
    c.lineWidth = 4; c.lineCap = 'round'; c.strokeStyle = col; c.stroke(); if (open < 0.05) for (const x of [-15, 0, 15]) { const y = 6.5 - (x * x) * 0.012; c.beginPath(); c.moveTo(x, y); c.lineTo(x * 1.2, y + 7); c.lineWidth = 3; c.stroke(); }
    else { c.beginPath(); c.arc(0, 0, Math.max(2, 8 * open), 0, 7); c.fillStyle = G.state === 'look' ? '#a3301c' : '#5b3a16'; c.fill(); c.beginPath(); c.arc(0, 0, Math.max(1, 3.6 * open), 0, 7); c.fillStyle = '#120a05'; c.fill(); } c.lineCap = 'butt';
  }
  // his breath: a ball that grows while he holds; it shall fill the gold ring
  steady(c, G, disc, ring) {
    this.done(ring, G.inT / G.fill); if (G.end && G.end.ok) return; const R = (v) => 6 + 31 * v, a = R(Math.max(0, G.mid - G.half)), b = R(Math.min(1, G.mid + G.half));
    disc(R(G.v), G.inside ? 'rgba(255,216,115,0.9)' : 'rgba(226,210,176,0.75)'); ring((a + b) / 2, b - a, G.inside ? 'rgba(217,164,65,0.55)' : 'rgba(217,164,65,0.4)'); ring(a, 1.5, GOLD); ring(b, 1.5, GOLD); if (!G.inside) { c.fillStyle = PALE; const up = G.v < G.mid; c.beginPath(); c.moveTo(-7, up ? 4 : -4); c.lineTo(7, up ? 4 : -4); c.lineTo(0, up ? -6 : 6); c.closePath(); c.fillStyle = '#241509'; c.fill(); }
  }
  // a drum from above, and the ring that closes on it
  beat(c, G, disc, ring) {
    const l = G.last, hit = l && l.t < 0.22; if (!(G.end && G.end.ok)) { disc(hit ? 17.5 : 16, hit ? (l.ok ? LIT : RED) : '#c89a5b'); ring(16, 3, '#6b4527'); disc(5.5, '#3a2310'); }
    const k = G.end ? -1 : G.hits.findIndex((x, i) => x === null && G.t < G.beatAt(i) + G.win); if (k >= 0) { const q = (G.beatAt(k) - G.t) / G.T, near = Math.abs(q * G.T) <= G.win; if (q < 1.1) ring(17 + Math.max(0, q) * 24, near ? 5 : 3, near ? LIT : PALE); }
    if (!(G.end && G.end.ok)) G.hits.forEach((x, i) => { const a = -Math.PI / 2 + (i - (G.n - 1) / 2) * 0.32; c.beginPath(); c.arc(Math.cos(a) * 41, Math.sin(a) * 41, 3.2, 0, 7); c.fillStyle = x === true ? LIT : x === false && this.touched ? RED : 'rgba(241,227,196,0.35)'; c.fill(); });
  }
  state() { return { shown: this.shown, kind: this.o ? this.kind : null, good: this.good, miss: this.miss, held: this.held, state: this.game && this.game.state }; }
}
