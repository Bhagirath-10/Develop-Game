// The archery of a mission under the thumb: its two buttons (Aim, Draw) in the player's language, and the lesson of the
// first arrow.  The lesson names the button that is on the screen (it named the mouse's buttons, on a phone too), says
// one thing at a time and stays until it was done; Draw glows until the first arrow has flown.  Once per save (the
// flag hint.bow_done).  Draw also turns the view while the thumb slides on it, so one thumb draws, aims and lets go.
//   new BowLesson(game)     lesson.buttons(on), lesson.update() per frame, lesson.shot(draw) when the string is let go
import { glowEl } from '../ui/glow.js';
import { inputMode } from '../ui/padmode.js';

const W = {
  en: { aim: 'Aim', draw: 'Draw', hold: 'Hold “Draw”', slide: 'Slide to aim. Let go!', short: 'Too soon. Hold it longer.' },
  hi: { aim: 'साधें', draw: 'खींचें', hold: '“खींचें” दबाए रखें', slide: 'सरकाकर साधें। छोड़ दें!', short: 'जल्दी छोड़ा। देर तक दबाएँ।' },
};
const FLAG = 'hint.bow_done', MIN = 0.25, FULL = 0.5, SLOP = 8;

export class BowLesson {
  constructor(g) { this.g = g; this.step = null; this.said = null; }
  w(k) { return (W[this.g.hud.lang] || W.en)[k]; }
  touch() { return document.body.classList.contains('hero-touch') || matchMedia('(pointer: coarse)').matches; }
  // the round begins: the lesson if he has never shot; else (or with a mouse) the short word as before
  begin() {
    const g = this.g;
    if (!this.touch() || inputMode() === 'pad') { this.step = null; g.hud.showHint(g.hud.t(inputMode() === 'pad' ? 'aim_pad' : 'aim_help'), 8); return; }
    this.step = g.flags.get(FLAG) ? null : 'hold'; this.said = null;
  }
  buttons(on) {
    const box = this.g.hud.touch; box.innerHTML = ''; this.aim = this.draw = null; this.lang = this.g.hud.lang;
    if (!on) { if (this.step) { this.step = null; this.g.hud.showHint(null); } return; }
    const g = this.g;
    const mk = (cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'g-tbtn ' + cls; b.textContent = this.w(cls); box.appendChild(b); return b; };
    const aim = this.aim = mk('aim'), draw = this.draw = mk('draw');
    draw.dataset.down = '';            // acts on the press itself (src/ui/tap.js leaves it alone)
    aim.addEventListener('click', () => { g.aiming = !g.aiming; });
    let at = null;
    draw.addEventListener('pointerdown', (e) => { e.preventDefault(); try { draw.setPointerCapture(e.pointerId); } catch { /* an old browser */ } g.aiming = true; if (g.arch) g.arch.drawing = true; at = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false }; });
    draw.addEventListener('pointermove', (e) => {
      if (!at || at.id !== e.pointerId) return; const dx = e.clientX - at.x, dy = e.clientY - at.y;
      if (!at.on && Math.hypot(dx, dy) < SLOP) return;       // a thumb that only rests does not move the aim
      if (at.on && g.c.heroControls) g.c.heroControls.c.look(dx, dy);
      at.on = true; at.x = e.clientX; at.y = e.clientY;
    });
    draw.addEventListener('pointerup', () => { at = null; if (g.arch && g.arch.drawing) g.shoot(); });
    draw.addEventListener('pointercancel', () => { at = null; if (g.arch) { g.arch.drawing = false; g.arch.draw = 0; } });      // (a call comes in: no arrow lost)
  }
  update() {
    const g = this.g, a = g.arch; if (!a || !this.aim) return;
    if (this.lang !== g.hud.lang) { this.lang = g.hud.lang; this.said = null; this.aim.textContent = this.w('aim'); this.draw.textContent = this.w('draw'); }
    this.aim.classList.toggle('on', !!g.aiming);
    // while somebody speaks (the master's lesson) the lesson waits: one text at a time
    if (!this.step) return;
    const talk = !!(g.runner.dialogue && g.runner.dialogue.current) || !!g.cine;
    glowEl(this.draw, !a.drawing && !talk);
    const k = a.drawing ? (a.draw > FULL ? 'slide' : null) : talk ? null : this.step;
    if (k && k !== this.said) { this.said = k; g.hud.showHint(this.w(k), 60); }
  }
  // the string was let go
  shot(draw) {
    if (!this.step) return;
    if (draw < MIN) { this.step = 'short'; return; }
    this.step = null; this.said = null; this.g.flags.set(FLAG, true); glowEl(this.draw, false); this.g.hud.showHint(null);
  }
}
