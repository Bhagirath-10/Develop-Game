// The hero wheel and the card of a change (docs/design/11, C10 "the hero wheel"): three portraits in the hero's colour
// and shape (gold square, green circle, blue diamond), left / top / right; held open (Alt, the pad) or opened by the
// touch button and closed by a tap.  heroes.js says what stands on them and does the change.
import { FACES } from './hero_faces.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CSS = `
#hs-ui { position: fixed; inset: 0; pointer-events: none; z-index: 6; font-family: system-ui, -apple-system, "Segoe UI", "Noto Sans", "Noto Sans Devanagari", sans-serif; color: var(--hud-ink, #f4ead6); }
#hs-ui.hi { font-family: "Noto Sans Devanagari", "Nirmala UI", Mangal, system-ui, sans-serif; }
body.ui-on #hs-ui { visibility: hidden; }
body.hs-fly #hero-ui, body.hs-fly #game-ui, body.hs-fly #minimap, body.hs-fly .ui-pausebtn, body.hs-fly #labels, body.hs-fly .hm-strip { opacity: 0 !important; pointer-events: none !important; }
body.hs-fly #hero-ui *, body.hs-fly #game-ui *, body.hs-fly .ui-pausebtn { pointer-events: none !important; }
.hs-face { position: relative; width: var(--fs, 84px); height: var(--fs, 84px); flex: none; }
.hs-face i { position: absolute; inset: 0; overflow: hidden; background: #2a1d10 center / cover; border: 3px solid var(--hc); box-sizing: border-box; box-shadow: 0 2px 10px rgba(0,0,0,0.55); }
.hs-face.square i { border-radius: 12px; } .hs-face.circle i { border-radius: 50%; }
.hs-face.diamond i { inset: 8%; transform: rotate(45deg); border-radius: 10px; } .hs-face.diamond i u { position: absolute; inset: -22%; background: inherit; transform: rotate(-45deg); }
.hs-face.diamond i { background-image: none !important; }
/* the wheel */
.hs-wheel { position: fixed; inset: 0; display: none; background: radial-gradient(ellipse at 50% 46%, rgba(14,11,8,0.80) 0%, rgba(14,11,8,0.62) 45%, rgba(14,11,8,0.25) 100%); }
.hs-wheel.on { display: block; pointer-events: auto; animation: gfade 0.12s; }
.hs-wheel .box { position: absolute; left: 50%; top: 50%; width: min(620px, 96vw); height: min(330px, 96vh); transform: translate(-50%, -50%); }
.hs-slot { position: absolute; width: 190px; margin: 0 0 0 -95px; padding: 6px 4px; display: flex; flex-direction: column; align-items: center; gap: 3px; background: none; border: 0; color: inherit; font: inherit; cursor: pointer; pointer-events: auto; touch-action: manipulation; text-align: center; }
.hs-slot.top { left: 50%; top: 0; } .hs-slot.left { left: 17%; top: 32%; } .hs-slot.right { left: 83%; top: 32%; }
.hs-slot b { font-size: 16px; line-height: 1.2; margin-top: 3px; text-shadow: 0 1px 3px #000; }
.hs-slot small { font-size: 12px; line-height: 1.25; color: var(--hud-dim, #d5c6a8); text-shadow: 0 1px 2px #000; max-width: 180px; } .hs-slot small.no { color: #ffb48f; }
#hs-ui.hi .hs-slot small { font-size: 13px; }
.hs-slot .n { position: absolute; right: -4px; top: -4px; min-width: 22px; height: 22px; border-radius: 11px; padding: 0 4px; box-sizing: border-box; background: #f4ead6; color: #1b140d; font: 700 13px/22px system-ui; z-index: 1; }
.hs-slot.off .hs-face i { filter: grayscale(0.85) brightness(0.55); } .hs-slot.cur b::after { content: " •"; color: var(--hc); }
.hs-slot.pick .hs-face { transform: scale(1.12); } .hs-slot.pick .hs-face i { box-shadow: 0 0 0 3px rgba(255,244,222,0.85), 0 2px 12px #000; } .hs-slot .hs-face { transition: transform 0.12s; }
.hs-mid { position: absolute; left: 50%; bottom: 4%; transform: translateX(-50%); width: 230px; text-align: center; font-size: 15px; font-weight: 600; text-shadow: 0 1px 3px #000; } .hs-mid small { display: block; font-weight: 400; font-size: 12px; color: var(--hud-dim, #d5c6a8); margin-top: 2px; }
.hs-x { position: absolute; right: calc(var(--sa-r, 0px) + 10px); top: 10px; width: 48px; height: 48px; border-radius: 50%; border: 1px solid var(--hud-line, #6b5a3a); background: rgba(28,20,12,0.9); color: inherit; font: 400 26px/1 system-ui; pointer-events: auto; }
/* the card of a change */
.hs-card { position: fixed; left: calc(16px + var(--safe-l, 0px)); bottom: max(24px, 9vh); transform: translate(-12px, 0); display: flex; align-items: center; gap: 14px; max-width: clamp(190px, 50vw - 156px, 400px); padding: 10px 20px 10px 14px; box-sizing: border-box; background: rgba(14,11,8,0.82); border-left: 4px solid var(--hc); border-radius: 12px; opacity: 0; transition: opacity 0.3s, transform 0.3s; }
.hs-card.on { opacity: 1; transform: none; } .hs-card .hs-face { --fs: 70px; }
.hs-card b { display: block; font-size: 20px; line-height: 1.2; color: var(--hc); } .hs-card span { display: block; font-size: 14.5px; line-height: 1.35; } .hs-card span + span { color: var(--hud-dim, #d5c6a8); font-size: 13.5px; }
#hs-ui.hi .hs-card span { font-size: 15.5px; } #hs-ui.hi .hs-card span + span { font-size: 14.5px; }
.hs-dark { position: fixed; inset: 0; background: #0b0805; opacity: 0; transition: opacity 0.28s; } .hs-dark.on { opacity: 1; }
/* (the left side: it stood in the middle, over the hero himself and two of the buttons.  On a phone above the stick) */
body.hero-touch .hs-card { bottom: auto; top: calc(var(--top-t, 66px) + 36px); max-width: min(290px, 37vw); gap: 10px; padding: 7px 12px 7px 9px; } body.hero-touch .hs-card .hs-face { --fs: 48px; }
body.hero-touch:has(.hs-card.on) #game-ui .gg-how { display: none; } body.hero-touch .hs-card b { font-size: 16px; } body.hero-touch #hs-ui .hs-card span { font-size: 13px; } body.hero-touch #hs-ui .hs-card span + span { font-size: 12.5px; }
body:has(#hs-ui .hs-card.on) .g-feed { visibility: hidden; }
@media (max-height: 400px) { body.hero-touch .hs-card { max-width: min(290px, 33vw); padding-right: 8px; } } body.hero-touch:has(.hs-card.on) #hero-ui .hc-stick { opacity: 0; }
/* a menu of the world is open (a stall, the bag, the letters, the job board, answers): the card lay over its rows */
body:has(.hc-panel.on, .hc-wheel.on, .pt-panel.on, .jp, #game-ui .g-choices.on, .g-jobcard.on) #hs-ui .hs-card { visibility: hidden; }
@media (max-width: 700px) { .hs-slot { width: 170px; margin-left: -85px; } .hs-slot small { max-width: 165px; } }
`;
const face = (h, cls = '') => {
  const src = FACES[h.id] ? `background-image:url(${FACES[h.id]})` : '';
  return `<span class="hs-face ${h.shape} ${cls}"><i style="${src}">${h.shape === 'diamond' && src ? `<u style="${src};background-size:cover;background-position:center"></u>` : ''}</i>${h.waiting ? `<em class="n">${h.waiting}</em>` : ''}</span>`;
};

export class HeroWheel {
  // o: { items() -> [{ id, name, hex, shape, slot, line, why, current, waiting, label }], word(k), lang(), choose(id), device() }
  constructor(o) {
    this.o = o; this.open = false; this.sticky = false; this.pick = null; this.items = [];
    if (!document.getElementById('hs-css')) { const s = document.createElement('style'); s.id = 'hs-css'; s.textContent = CSS; document.head.appendChild(s); }
    this.root = document.createElement('div'); this.root.id = 'hs-ui'; document.body.appendChild(this.root);
    const mk = (cls) => { const d = document.createElement('div'); d.className = cls; this.root.appendChild(d); return d; };
    this.dark = mk('hs-dark'); this.el = mk('hs-wheel'); this.el.dataset.hs = 'wheel'; this.cardEl = mk('hs-card'); this.cardEl.dataset.hs = 'card';
    addEventListener('mousemove', (e) => { if (this.open && !this.sticky) this.point(e.clientX, e.clientY); });
    // a tap beside the portraits puts it away
    this.el.addEventListener('click', (e) => { if (this.fresh()) return; if (!(e.target.closest && e.target.closest('.hs-slot'))) this.show(false); });
  }
  fresh() { return performance.now() - (this.openedAt || 0) < 300; }
  show(on, sticky = false) {
    if (!on) { this.open = false; this.pick = null; this.el.classList.remove('on'); return; }
    this.root.classList.toggle('hi', this.o.lang() === 'hi');
    this.open = true; this.sticky = !!sticky; this.pick = null; this.openedAt = performance.now();
    this.items = this.o.items(); const dev = this.o.device();
    this.el.innerHTML = `<div class="box">${this.items.map((h) => `<button type="button" class="hs-slot ${h.slot}${h.why ? ' off' : ''}${h.current ? ' cur' : ''}" data-hs="${h.id}" style="--hc:${h.hex}" aria-label="${esc(h.label)}">${face(h)}<b>${esc(h.name)}</b><small class="${h.why ? 'no' : ''}">${esc(h.why || h.line)}</small></button>`).join('')}` +
      `<div class="hs-mid">${esc(this.o.word('title'))}<small>${esc(this.o.word(sticky ? 'help_touch' : dev === 'pad' ? 'help_pad' : 'help_kb'))}</small></div></div>` + (sticky ? `<button type="button" class="hs-x" data-hs="close" aria-label="${esc(this.o.word('close'))}">×</button>` : '');
    for (const h of this.items) {
      h.el = this.el.querySelector(`[data-hs="${h.id}"]`);
      for (const c of h.el.children) c.style.pointerEvents = 'none';
      h.el.addEventListener('click', () => { if (!this.fresh()) this.take(h.id); });
    }
    this.el.classList.add('on');
  }
  take(id) { this.show(false); this.o.choose(id); }
  // let go of the key: the one picked (or nothing)
  letGo() { const id = this.pick; this.show(false); if (id) this.o.choose(id); }
  setPick(id) { this.pick = id; for (const h of this.items) h.el.classList.toggle('pick', h.id === id); return id; }
  // the slot in the direction of angle a (radians, 0 = up, clockwise); straight down: none
  pickAt(a) {
    const d = Math.atan2(Math.sin(a), Math.cos(a));
    const slot = Math.abs(d) < 0.75 ? 'top' : d > 0 && d < 2.5 ? 'right' : d < 0 && d > -2.5 ? 'left' : null;
    const h = this.items.find((x) => x.slot === slot); return this.setPick(h ? h.id : null);
  }
  point(x, y) { const dx = x - innerWidth / 2, dy = y - innerHeight / 2; if (Math.hypot(dx, dy) >= 40) this.pickAt(Math.atan2(dx, -dy)); }

  // the card: who it is now, one or two short lines; secs 0 = until cardOff
  card(h, lines, secs = 0) {
    this.root.classList.toggle('hi', this.o.lang() === 'hi');
    this.cardEl.style.setProperty('--hc', h.hex);
    this.cardEl.innerHTML = `${face({ ...h, waiting: 0 })}<div><b>${esc(h.name)}</b>${lines.filter(Boolean).map((l) => `<span>${esc(l)}</span>`).join('')}</div>`;
    this.cardEl.classList.add('on'); this.cardText = this.cardEl.innerText; clearTimeout(this.cardT);
    if (secs) this.cardT = setTimeout(() => this.cardOff(), secs * 1000);
  }
  cardOff() { this.cardEl.classList.remove('on'); }
}
