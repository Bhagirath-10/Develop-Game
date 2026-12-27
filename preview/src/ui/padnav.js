// The controller in the screens that come up during play and are not the hero's own menus (doc 18 MO7): the dawn
// title card, the fail and pass cards, the "What next" card, the job post's board, a minigame, a mission's or a
// meeting's choices.  While one is up and the pad is in use, the d-pad (or the left stick) moves a gold ring between
// its buttons, A presses the ringed one, B its close button; those pad buttons do nothing else that frame (the hero
// neither dodges nor sprints).  A hint at the bottom shows the glyphs.  Touch and keys are left as they are.
// hero.move calls step() once a frame; it looks at a few elements only while the pad is in use.
import { glyph, padOn } from './padmode.js';
import { padw } from './pad_words.js';

// the top one wins: its root, its buttons, its close button, the button ringed first (Continue, not Replay)
const LAYERS = [
  { root: '#title2', items: 'button', back: 'button' },
  { root: '.g-screen.on', items: 'button', first: '[data-action="continue"], [data-action="retry"]' },
  { root: '.nx:not(.out)', items: '.nx-o, .nx-x', back: '.nx-x' },
  { root: '.jp', items: 'button', back: '[data-ui="post_close"]' },
  { root: '.g-minigame', items: 'button', self: true },
  { root: '#game-ui .g-choices.on', items: '.g-choice' },
];
const shown = (e) => !!e && e.isConnected && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
const EAT = ['p:0', 'p:1', 'p:12', 'p:13', 'p:14', 'p:15'];

export class PadNav {
  constructor() { this.el = null; this.layer = null; this.sy = 0; this.hint = null; this.hintKey = ''; this.log = []; }
  find() {
    for (const L of LAYERS) {
      const r = document.querySelector(L.root); if (!shown(r)) continue;
      const all = [...r.querySelectorAll(L.items)].filter(shown), up = all.filter((b) => !b.disabled), items = up.length ? up : all;      // (all asleep, deaf.js: the ring stands already, A does nothing and goes nowhere else)
      if (items.length) return { L, r, items };
      if (L.self) return { L, r, items: [r] };
    }
    return null;
  }
  // once a frame (hero.move): true = one of these screens is up and has this frame's pad buttons
  step(inp, lang, play) {
    if (!play || !padOn()) { this.clear(); return false; }
    const f = this.find(); if (!f) { this.clear(); return false; }
    if (f.r.sgPad && f.r.sgPad(inp)) { this.clear(); for (const n of EAT) inp.eat(n); return true; }      // a small game that is held or struck, not chosen (smallgames/index.js)
    const { L, items } = f;
    let i = items.indexOf(this.el);
    if (i < 0) { const pf = L.first && f.r.querySelector(L.first); i = pf ? Math.max(0, items.indexOf(pf)) : 0; }
    const P = (n) => inp.pressedNow.has(n);
    // the left stick moves too, once per push
    const ay = inp.pad.axes[1] || 0, ax = inp.pad.axes[0] || 0; const s = Math.abs(ay) > 0.6 ? Math.sign(ay) : Math.abs(ax) > 0.6 ? Math.sign(ax) : 0;
    const stick = s !== 0 && s !== this.sy ? s : 0; this.sy = s;
    const d = (P('p:12') || P('p:14') ? -1 : 0) + (P('p:13') || P('p:15') ? 1 : 0) + stick;
    if (d) i = (i + d + items.length) % items.length;
    this.ring(items[i]);
    const back = L.back ? f.r.querySelector(L.back) : null;
    if (P('p:0')) { this.log.push('press ' + (items[i].dataset.ui || items[i].className)); items[i].click(); }
    else if (P('p:1') && back) { this.log.push('back'); back.click(); }
    for (const n of EAT) inp.eat(n);
    this.showHint(lang, !!back);
    return true;
  }
  // a scene's conversation (the world held still): A shows the next line, as a tap on the subtitles does
  talkLine(inp, g, locked) {
    const d = locked && g && g.runner && g.runner.dialogue;
    if (d && d.current && inp.pressedNow.has('p:0')) { d.nextLine(); inp.eat('p:0'); this.log.push('next line'); }
  }
  ring(b) { if (this.el === b) return; if (this.el) this.el.classList.remove('pn-focus'); this.el = b; b.classList.add('pn-focus'); }
  showHint(lang, back) {
    if (!this.hint) { this.hint = document.createElement('div'); this.hint.className = 'pn-hint'; document.body.appendChild(this.hint); }
    const k = lang + back; if (k !== this.hintKey) { this.hintKey = k; this.hint.innerHTML = `<span>${glyph('A')}${padw(lang, 'choose')}</span>` + (back ? `<span>${glyph('B')}${padw(lang, 'back')}</span>` : ''); }
    this.hint.classList.add('on');
  }
  clear() {
    if (this.el) { this.el.classList.remove('pn-focus'); this.el = null; }
    if (this.hint && this.hint.classList.contains('on')) this.hint.classList.remove('on');
    this.sy = 0;
  }
  state() { return { focus: this.el ? (this.el.dataset.ui || this.el.dataset.choice || this.el.className) : null, hint: !!(this.hint && this.hint.classList.contains('on')), log: this.log.slice(-6) }; }
}
