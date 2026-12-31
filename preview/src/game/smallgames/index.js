// The missions' small games (systems.js startMinigame opens one): eight that feel different, each round some seconds long,
// each learned from its picture and one line.
//   heave    hold and let go at the right strain: wheels, axles, a leg under a cart, the bellows
//   beat     blows in a rhythm: pins, iron
//   steady   keep it in the band: breath on embers and in the conch, a broken leg, frightened horses, oil, cloth
//   hush     work only while nobody looks: straps on a deer or a horse, the rope on his own hands
//   pick     look and choose: tracks, a loose pin, the shallow water, a voice in the dark
//   grapple  read his body and answer: wrestling, the bull's horns
//   dice, hands   the handful that comes out in fours, the cheat's hand; where the nut went
// Which place gets which is in plan.js; the drawing in art.js and signs.js; the words in words.js.
//
// The missions see what they always saw: sys.mg { minigame, objectiveId, params, round, rounds, wins, need }, a MinigameMiss
// for a lost round and one MinigameResult at the end (sys.finishMinigame).  A small game is over when need rounds are won or
// can no longer be won.  Time is the game's own seconds, never frames, and a press counts for the moment of the finger (lag),
// so a slow phone is no harder.  Nothing runs while no game is open.
import { audio } from '../../audio/audio.js';
import { inputMode, glyph } from '../../ui/padmode.js';
import { access } from '../../ui/access.js';
import { W, H, clamp, seeded } from './art.js';
import { planOf } from './plan.js';
import { sg } from './words.js';
import { Heave } from './heave.js';
import { Beat } from './beat.js';
import { Steady } from './steady.js';
import { Hush } from './hush.js';
import { Pick } from './pick.js';
import { Grapple } from './grapple.js';
import { Dice, Hands } from './dice.js';

const GAMES = { heave: Heave, beat: Beat, steady: Steady, hush: Hush, pick: Pick, grapple: Grapple, dice: Dice, hands: Hands };
const KEYS = { ArrowLeft: 'pull', KeyA: 'pull', ArrowRight: 'push', KeyD: 'push', ArrowDown: 'press', KeyS: 'press', ArrowUp: 'press' };
const PRESS = new Set(['Space', 'KeyE', 'Enter']);
const ICON = { l: '<svg viewBox="0 0 24 16"><path d="M10 1 2 8l8 7v-4h12V5H10z"/></svg>', r: '<svg viewBox="0 0 24 16"><path d="m14 1 8 7-8 7v-4H2V5h12z"/></svg>', d: '<svg viewBox="0 0 24 16"><path d="m2 7 10 9 10-9h-6V0H8v7z"/></svg>' };

const CSS = `
.g-minigame.sg { position: fixed; inset: 0; z-index: 2; display: flex; align-items: center; justify-content: center; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; color: var(--hud-ink, #f6eedd); }
.sg-p { box-sizing: border-box; width: min(100vw - 24px, (100vh - 166px) * 2.75, 600px); min-width: 300px; padding: 7px 10px 10px; background: linear-gradient(rgba(24, 17, 10, 0.94), rgba(12, 9, 6, 0.94)); border: 1px solid rgba(217, 164, 65, 0.65); border-radius: 8px; box-shadow: 0 10px 34px rgba(0, 0, 0, 0.5); animation: sg-in 0.22s ease-out; }
@keyframes sg-in { from { opacity: 0; transform: translateY(10px); } }
.sg-h { display: flex; align-items: center; gap: 10px; height: 26px; margin-bottom: 5px; }
.sg-h b { font: 600 17px/1.2 Georgia, "Noto Serif", "Tiro Devanagari Hindi", serif; color: #f3d08a; white-space: nowrap; }
.sg-pips { display: flex; gap: 5px; margin-left: auto; align-items: center; } .sg-pips i { width: 9px; height: 9px; border-radius: 50%; box-sizing: border-box; border: 1.5px solid rgba(241, 227, 196, 0.55); }
.sg-pips i.w { background: #ffd873; border-color: #ffd873; } .sg-pips i.l { background: none; border-color: #c8553d; position: relative; } .sg-pips i.l::after { content: ""; position: absolute; left: -1px; right: -1px; top: 2.2px; height: 1.6px; background: #c8553d; transform: rotate(-45deg); }
.sg-pips i.now { border-color: #ffd873; box-shadow: 0 0 0 2px rgba(255, 216, 115, 0.25); } .sg-pips small { font-size: 13px; color: #c9b896; margin-right: 3px; white-space: nowrap; }
.sg-x { height: 26px; padding: 0 10px; font: 13px system-ui, "Noto Sans Devanagari", sans-serif; color: #e2d2b0; background: none; border: 1px solid rgba(241, 227, 196, 0.35); border-radius: 13px; white-space: nowrap; }
.sg-s { position: relative; border-radius: 5px; overflow: hidden; line-height: 0; box-shadow: inset 0 0 0 1px rgba(217, 164, 65, 0.4); } .sg-s > canvas { display: block; width: 100%; aspect-ratio: ${W} / ${H}; }
.sg-c { display: flex; gap: 9px; } .sg-c button { flex: 1 1 0; min-width: 0; padding: 0; line-height: 0; background: #1a120b; border: 2px solid rgba(217, 164, 65, 0.45); border-radius: 7px; overflow: hidden; position: relative; transition: border-color 0.15s, opacity 0.2s, transform 0.12s; } .sg-c canvas { width: 100%; aspect-ratio: 132 / 100; display: block; }
.sg-c button:active { transform: scale(0.97); } .sg-c button.ok { border-color: #ffd873; box-shadow: 0 0 14px rgba(255, 216, 115, 0.55); } .sg-c button.bad { border-color: #c8553d; } .sg-c button.dim { opacity: 0.45; }
.sg-c button.ok::after, .sg-c button.bad::after { content: "✓"; position: absolute; right: 5px; top: 5px; width: 22px; height: 22px; border-radius: 50%; background: #ffd873; color: #1b120a; font: 700 15px/22px system-ui; } .sg-c button.bad::after { content: "✗"; background: #c8553d; color: #fff; }
.sg-c kbd { position: absolute; left: 5px; top: 5px; line-height: 18px !important; }
.sg-say { min-height: 23px; margin: 6px 0 5px; text-align: center; font: 15px/1.5 system-ui, -apple-system, "Segoe UI", "Noto Sans", "Noto Sans Devanagari", sans-serif; color: #f6eedd; } .sg-say.ok { color: #ffd873; } .sg-say.bad { color: #ff9f80; } .sg-say b { margin-right: 6px; }
.sg-b { display: flex; gap: 8px; min-height: 46px; } .sg-b button { flex: 1 1 0; min-width: 0; height: 46px; padding: 0 6px; display: flex; align-items: center; justify-content: center; gap: 6px; font: 600 16px/1 system-ui, "Noto Sans", "Noto Sans Devanagari", sans-serif; color: #fff4d8; background: linear-gradient(#54381b, #38240f); border: 1.5px solid #d9a441; border-radius: 9px; }
.sg-b button.down, .sg-b button:active { background: linear-gradient(#d9a441, #a87424); color: #1b120a; } .sg-b span { white-space: nowrap; } .sg-b svg { width: 22px; height: 16px; fill: #f3d08a; flex: none; } .sg-b button.glow { border-color: #ffd873; box-shadow: 0 0 0 3px rgba(255, 216, 115, 0.4), 0 0 18px rgba(255, 216, 115, 0.6); }
.sg-b.off button { opacity: 0.4; } .sg-b.none { display: none; }
.sg-spot { position: absolute; transform: translate(-50%, -50%); background: transparent; border: 1.5px solid rgba(217, 164, 65, 0.45); border-radius: 12px; padding: 0; } .sg-spot kbd { position: absolute; left: 5px; top: 5px; line-height: 18px !important; } .sg-spot:active { background: rgba(255, 216, 115, 0.16); }
/* and on a small screen what would lie over or behind it */
body.sg-on .g-card.mc { visibility: hidden !important; }
@media (max-height: 480px) { body.sg-on #hero-ui .hc-status, body.sg-on #hero-ui .hc-bars, body.sg-on #hero-ui .pt-chip, body.sg-on #game-ui .g-teaser, body.sg-on #game-ui .g-jobcard, body.sg-on:has(.g-minigame.sg) #game-ui .g-objective, body.sg-on:has(.g-minigame.sg) #labels { visibility: hidden !important; } }
/* the pause button's corner stays free on a phone */
@media (max-width: 760px) { body.sg-on #minimap { opacity: 0 !important; } .sg-p { width: min(100vw - 134px, (100vh - 166px) * 2.75); } }
body.calm .sg-p { animation: none; }
/* his hands are busy: the buttons of walking and fighting wait below the window (the pause button stays) */
body.sg-on #hero-ui .hc-touch, body.sg-on #hero-ui .hc-stick, body.sg-on #game-ui .g-touch, body.sg-on #game-ui .g-prompt, body.sg-on #hero-ui .hc-prompt { visibility: hidden !important; pointer-events: none !important; } body.sg-on #hero-ui .hc-touch * { visibility: hidden !important; pointer-events: none !important; }
`;

export function smallCss() { if (document.getElementById('sg-css')) return; const s = document.createElement('style'); s.id = 'sg-css'; s.textContent = CSS; document.head.appendChild(s); }

export class Small {
  // o: { title, lang, place ("mission/objective"), optional, seed }
  constructor(sys, mg, o) {
    this.sys = sys; this.mg = mg; this.lang = o.lang; this.o = o; const p = mg.params;
    this.D = clamp(Number(p.difficulty) || 1, 0.4, 4); this.single = mg.rounds === 1; this.all = p.win_needed === false;      // "stay in the ring for three falls": every round is played, no win is asked
    this.plan = planOf(mg.minigame, p, o.place); this.rnd = seeded(o.seed ?? Math.floor(Math.random() * 1e9)); this.rnd(); this.marks = []; this.known = new Set(); this.phase = 'play'; this.t = 0; this.auto = null; this.last = performance.now(); this.drawn = 0; this.fingers = new Set(); this.held = false;
    this.build(); this.round();
  }
  w(k, o) { return sg(this.lang, k, o); }
  snd(name, o = {}) { try { audio.play(name, { prio: 2, gain: 0.6, ...o }); } catch { /* no sound */ } }

  // ---- the window
  build() {
    smallCss();
    const el = this.el = document.createElement('div'); el.className = 'g-minigame sg'; el.lang = this.lang;
    el.innerHTML = '<div class="sg-p"><div class="sg-h"><b></b><span class="sg-pips"></span></div><div class="sg-s"><canvas></canvas></div><div class="sg-c"></div><div class="sg-say"></div><div class="sg-b" data-down></div></div>';
    const q = (s) => el.querySelector(s); this.stage = q('.sg-s'); this.cv = q('.sg-s canvas'); this.cards = q('.sg-c'); this.sayEl = q('.sg-say'); this.btns = q('.sg-b'); this.pips = q('.sg-pips'); q('.sg-h b').textContent = this.o.title;
    if (this.o.optional) { const x = document.createElement('button'); x.type = 'button'; x.className = 'sg-x'; x.textContent = this.w('leave'); x.addEventListener('click', (e) => { e.stopPropagation(); this.sys.leaveMinigame(); }); q('.sg-h').appendChild(x); }
    (document.getElementById('game-ui') || document.body).appendChild(el);
    // the whole screen is the button where one presses or holds: a thumb need not look for it
    const down = (e) => { if (e.target.closest('.sg-x, .sg-c button, .sg-spot, .sg-b button[data-k]:not([data-k="hold"]):not([data-k="hit"]):not([data-k="begin"])')) return; if (e.button > 0) return; e.preventDefault(); this.fingers.add(e.pointerId); this.press(); };
    const up = (e) => { if (this.fingers.delete(e.pointerId) && !this.fingers.size) this.letGo(); };
    el.addEventListener('pointerdown', down); this.offs = [[window, 'pointerup', up], [window, 'pointercancel', up], [window, 'blur', () => { this.fingers.clear(); this.letGo(); }], [window, 'keyup', (e) => { if (PRESS.has(e.code)) { this.fingers.delete('key'); this.letGo(); } }],
      [window, 'keydown', (e) => { if (e.repeat && (KEYS[e.code] || PRESS.has(e.code))) { e.preventDefault(); e.stopImmediatePropagation(); } }, true], [window, 'inputmode', () => this.lay()]];
    for (const [t, n, f, c] of this.offs) t.addEventListener(n, f, !!c);
    el.addEventListener('contextmenu', (e) => e.preventDefault()); el.sgPad = (inp) => this.pad(inp);
  }
  close() { for (const [t, n, f, c] of this.offs) t.removeEventListener(n, f, !!c); this.el.remove(); this.shut = true; }

  // ---- rounds and their parts
  round() { this.parts = [...this.plan(this.mg.round)]; this.marks.length = this.mg.round; this.part(); }
  part() {
    const p = this.parts.shift(), C = GAMES[p.play]; this.mg.play = p.play; this.mg.scene = p.scene || p.theme || ''; this.game = new C(this, p); this.held = false; this.toggled = false; this.drawnCards = '';
    this.phase = C.waits && !this.known.has(p.play + this.mg.scene) ? 'ready' : 'play'; this.known.add(p.play + this.mg.scene); this.t = 0; this.say(null); this.lay();
    // a thumb (E, A) still down from the round before holds on, as he feels it: he pressed, and the horses stood free until he let go
    // and pressed again.  (Not where one tap holds and the next lets go: it would never end)
    if (this.phase === 'play' && p.play === 'steady' && !access.taps && (this.fingers.size || this.padHeld)) this.press();
  }
  redo() { this.say(null); this.lay(); }                 // the game shows other buttons now
  // a part is over (the games call it)
  over(ok, key) {
    if (this.phase === 'after') return; this.held = false; this.phase = 'after'; this.t = 0; this.ok = ok; this.more = ok && this.parts.length > 0; this.say(key, ok); this.span = this.more ? 0.75 : ok ? 1.15 : 1.9; this.btns.classList.add('off'); this.drawnCards = '';
    if (this.more) return;
    this.marks[this.mg.round] = ok; if (ok) { this.mg.wins++; this.snd('ui_objective', { gain: 0.35, bus: 'ui' }); } else { this.mg.mistakes++; this.mg.lostAt = this.isCards ? this.game.q : `${this.mg.play}_${this.mg.scene}`; this.sys.g.bus.emit('MinigameMiss', { minigame: this.mg.minigame, objectiveId: this.mg.objectiveId }); }      // (tallies.js)
    this.drawPips();
  }
  after() {
    if (this.more) { this.part(); return; }
    const m = this.mg; m.round++; const lostN = m.round - m.wins;
    if (this.all ? m.round >= m.rounds : m.wins >= m.need) this.sys.finishMinigame(true); else if (!this.all && lostN > m.rounds - m.need) this.sys.finishMinigame(false); else this.round();
  }

  // ---- the words and buttons
  say(key, ok, quiet) { if (quiet) return; const e = this.sayEl; e.className = 'sg-say' + (ok === true ? ' ok' : ok === false ? ' bad' : ''); const mark = this.phase === 'after' && !this.more ? (this.ok ? '<b>✓</b>' : '<b>✗</b>') : ''; e.innerHTML = mark + this.w(key || this.game.hint); }
  drawPips() { const m = this.mg, L = []; for (let i = 0; i < m.rounds; i++) L.push(`<i class="${this.marks[i] === true ? 'w' : this.marks[i] === false ? 'l' : i === m.round && this.phase !== 'after' ? 'now' : ''}"></i>`); this.pips.innerHTML = m.rounds > 1 ? `<small>${this.all ? '' : this.w('win_n', { n: m.need })}</small>` + L.join('') : ''; }
  lay() {
    if (this.shut) return; this.drawPips(); const mode = inputMode(), ready = this.phase === 'ready', B = ready ? [{ k: 'begin', label: 'begin', tap: true }] : this.game.buttons(), key = (kb, pad) => (mode === 'kb' ? `<kbd>${kb}</kbd>` : mode === 'pad' && pad ? glyph(pad) : '');
    const cards = B.filter((b) => b.card), spots = B.filter((b) => b.spot), plain = B.filter((b) => !b.card && !b.spot); this.btnList = B; this.isCards = this.game instanceof Pick;
    this.stage.style.display = this.isCards ? 'none' : ''; this.cards.style.display = this.isCards ? '' : 'none'; this.cards.innerHTML = ''; this.stage.querySelectorAll('.sg-spot').forEach((e) => e.remove());
    const on = (b, k) => b.addEventListener('click', (e) => { e.stopPropagation(); this.choose(k); });
    for (const b of cards) { const e = document.createElement('button'); e.type = 'button'; e.dataset.k = b.k; e.innerHTML = '<canvas></canvas>' + key(b.k + 1); on(e, b.k); this.cards.appendChild(e); }
    for (const b of spots) { const e = document.createElement('button'), [x, y, w, h] = b.spot; e.type = 'button'; e.dataset.k = b.k; e.className = 'sg-spot'; e.style.cssText = `left:${(x / W) * 100}%;top:${(y / H) * 100}%;width:${(w / W) * 100}%;height:${(h / H) * 100}%`; e.innerHTML = key(b.k + 1); on(e, b.k); this.stage.appendChild(e); }
    this.btns.innerHTML = ''; this.btns.className = 'sg-b' + (this.isCards ? ' none' : '');
    for (const b of plain) { const e = document.createElement('button'); e.type = 'button'; e.dataset.k = b.k; const kb = { pull: '←', press: '↓', push: '→', cheat: 'E' }[b.k] || 'E', pad = { pull: 'X', press: 'A', push: 'B' }[b.k] || 'A'; e.innerHTML = key(kb, pad) + (b.icon ? ICON[b.icon] : '') + `<span>${this.w(b.label)}</span>`; if (!b.hold && !b.tap) { e.addEventListener('pointerdown', (ev) => { if (ev.button > 0) return; ev.preventDefault(); this.choose(b.k); }); e.addEventListener('click', (ev) => { if (ev.detail === 0) this.choose(b.k); }); } this.btns.appendChild(e); }
    this.drawnCards = ''; this.draw(true);
  }

  // ---- fingers, keys, a pad
  get lag() { return clamp((performance.now() - this.last) / 1000, 0, 0.25) * (this.sys.g.timeScale || 1); }
  press() {
    if (this.shut || this.sys.mgHidden) return; if (this.phase === 'ready') { this.phase = 'play'; this.t = 0; this.fingers.clear(); this.snd('ui_confirm', { gain: 0.4 }); this.lay(); return; }
    if (this.phase === 'after') { if (this.t > 0.45) this.t = this.span; return; }
    if (access.taps && this.btnList.some((b) => b.hold)) { this.toggled = !this.toggled; if (!this.toggled) { this.held = false; this.game.up(this.lag); this.look(); return; } }
    if (!this.held) { this.held = true; this.game.down(this.lag); this.look(); }
  }
  letGo() { if (this.shut || !this.held || (access.taps && this.toggled && this.btnList.some((b) => b.hold))) return; this.held = false; if (this.phase === 'play') this.game.up(this.lag); this.look(); }
  down(lag) { this.held = true; this.game.down(lag); } up(lag) { this.held = false; this.game.up(lag); }                // (the robot's hand)
  look() { const b = this.btns.querySelector('[data-k="hold"], [data-k="hit"]'); if (b) b.classList.toggle('down', this.held); }
  choose(k) { if (this.shut) return; if (this.phase === 'ready' || this.phase === 'after') { this.press(); return; } if (this.game.choose) this.game.choose(k); }
  key(e) {
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); const has = (k) => this.btnList.some((b) => b.k === k);
    if (PRESS.has(e.code)) { if (this.phase === 'play' && has('cheat')) this.choose('cheat'); else { this.fingers.add('key'); this.press(); } return true; }
    if (KEYS[e.code] && has('pull')) { this.choose(KEYS[e.code]); return true; }
    if (n && this.phase === 'play') { const b = this.btnList[Number(n[1]) - 1]; if (b && !b.hold && !b.tap) this.choose(b.k); return true; }
    return !!n;
  }
  // a controller, once a frame (padnav.js): true = the press was for the game; false = pictures to choose from, the gold ring goes round
  pad(inp) {
    const P = (i) => inp.pressedNow.has('p:' + i); const has = (k) => this.btnList.some((b) => b.k === k), hold = inp.down0.has('p:0');
    if (this.phase === 'play' && (this.isCards || this.btnList.some((b) => b.spot))) return false;
    if (P(1) && this.o.optional && !has('pull')) { this.sys.leaveMinigame(); return true; }
    if (this.phase === 'play' && has('pull')) { if (P(2) || P(14)) this.choose('pull'); else if (P(0) || P(13) || P(12)) this.choose('press'); else if (P(1) || P(15)) this.choose('push'); for (const i of [2, 3]) inp.eat('p:' + i); return true; }
    if (P(0)) { if (this.phase === 'play' && has('cheat')) this.choose('cheat'); else { this.padHeld = true; this.press(); } } else if (this.padHeld && !hold) { this.padHeld = false; this.letGo(); } inp.eat('p:2'); inp.eat('p:3'); return true;
  }

  // ---- time (systems.js update; it stands still in the pause)
  // the robot (autopilot.js): play well, or badly for a test
  bot(bad = false) { this.auto = { bad }; }
  tick(dt) {
    this.last = performance.now(); const n = Math.max(1, Math.ceil(dt / 0.034)); const bot = this.auto; this.auto = null;
    for (let i = 0; i < n && !this.shut; i++) {
      const d = dt / n; this.t += d;
      if (bot && this.phase === 'ready' && this.t > 0.2) this.press();
      if (this.phase === 'play') { if (bot) this.game.bot(bot.bad); this.game.step(d); } else if (this.phase === 'after') { this.game.step(d); if (this.t >= this.span) this.after(); }
    }
    if (!this.shut) this.draw();
  }
  draw(now) {
    const t = performance.now(); if (!now && t - this.drawn < 12) return; this.drawn = t; const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (this.isCards) { const g = this.game, st = g.chosen + this.phase; for (const [k, b] of [...this.cards.children].entries()) { if (st === this.drawnCards && !g.moves(k)) continue; b.className = this.phase === 'after' ? g.mark(k) : b.classList.contains('pn-focus') ? 'pn-focus' : ''; const cv = b.querySelector('canvas'), [w, h] = Pick.CARD; const c = this.fit(cv, w, h, dpr); g.drawCard(c, k); } this.drawnCards = st; return; }
    const c = this.fit(this.cv, W, H, dpr); c.clearRect(0, 0, W, H); c.save(); this.game.draw(c); c.restore();
    const gl = this.phase === 'play' ? this.game.glow : null; if (gl !== this.glowK) { this.glowK = gl; for (const b of this.btns.children) b.classList.toggle('glow', b.dataset.k === gl); }
  }
  fit(cv, w, h, dpr) { const r = cv.clientWidth || w, px = Math.round(r * dpr); if (cv.width !== px) { cv.width = px; cv.height = Math.round(px * h / w); } const c = cv.getContext('2d'); c.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0); return c; }
  state() { return { play: this.mg.play, scene: this.mg.scene, phase: this.phase }; }
}
