// The gesture wheel of the hero (src/game/player/acts.js): held open with B / the d-pad down (the mouse, the right
// stick or the finger picks, letting go does it), or opened by the context button on a touch screen (tap a gesture).
// It wears the weapon wheel's look (controls.js .hc-wheel); the icons of the gestures and of the view button (top bar)
// are added to the touch layout's icons.
import { ICON } from './controls.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
Object.assign(ICON, {
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="1.2"/><path d="M12 3v2M5 5l1.5 1.5M19 5l-1.5 1.5"/>',
  g_namaste: '<path d="M12 3l-3 9 3 3 3-3zM9 12l-2 6M15 12l2 6"/>',
  g_salute: '<path d="M8 20v-7l3-3h5M11 10l2-5"/><circle cx="17" cy="9" r="1.5"/>',
  g_taunt: '<path d="M6 20V10l3-4M18 20V10l-3-4M9 6l3 3 3-3"/>',
  g_wave: '<path d="M8 20v-8M8 12l-3-6M8 12l2-7M8 12l5-5M8 12l6-2"/>',
  g_sit: '<circle cx="12" cy="5" r="2"/><path d="M12 7v6M5 18c3-3 11-3 14 0M8 14h8"/>',
  g_meditate: '<circle cx="12" cy="5" r="2"/><path d="M12 7v6M4 18c4-3 12-3 16 0M9 11l3 2 3-2"/>',
  g_yield: '<circle cx="12" cy="8" r="2"/><path d="M12 10v10M6 3l2 7h8l2-7"/>',
});
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k] || ''}</svg>`;

export class GestureWheel {
  constructor(acts) { this.acts = acts; this.open = false; this.sticky = false; this.pick = null; this.el = null; this.items = []; }
  ensure() {
    if (this.el) return;
    const ui = this.acts.h.ui;
    this.el = document.createElement('div'); this.el.className = 'hc-wheel'; this.el.dataset.hc = 'gesture_wheel';
    ui.root.appendChild(this.el);
    addEventListener('mousemove', (e) => { if (this.open && !this.sticky) this.point(e.clientX, e.clientY); });
    // on a phone a touch beside it puts it away (the stick is hidden under it: who opened it by mistake stood and could not walk)
    addEventListener('pointerdown', (e) => { if (this.open && this.sticky && !this.el.contains(e.target) && performance.now() - this.openedAt >= 300) this.show(false); }, true);
  }
  // on: open or close; sticky: stays open until a gesture is tapped (touch), else it is held
  show(on, sticky = false) {
    this.ensure();
    if (!on) { this.open = false; this.el.classList.remove('on'); this.pick = null; this.acts.h.ui.lastKey = ''; return; }
    const h = this.acts.h; const list = this.acts.list();
    this.open = true; this.sticky = !!sticky; this.pick = null; this.openedAt = performance.now();
    const t = (k) => h.w(k);
    this.el.innerHTML = `<div class="mid"><b>${esc(t('gestures_title'))}</b><small>${esc(t(sticky ? 'gestures_help_touch' : 'gestures_help'))}</small></div>`;
    this.items = list.map((g, i) => {
      const a = (i / list.length) * Math.PI * 2;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'slot'; b.dataset.hc = g;
      b.innerHTML = `${svg(g)}<span>${esc(t(g))}</span>`;
      for (const c of b.children) c.style.pointerEvents = 'none';     // the tap lands on the button, not its icon
      b.style.left = `${150 + Math.sin(a) * 108}px`; b.style.top = `${150 - Math.cos(a) * 108}px`;
      b.addEventListener('click', () => { if (performance.now() - this.openedAt < 300) return; this.show(false); this.acts.gesture(g); });
      this.el.appendChild(b);
      return { id: g, el: b };
    });
    // on a phone it stays open until tapped, and the HUD (the pause and context buttons) steps aside under it: a close
    // button, so it can be put away without making a gesture
    if (sticky) {
      const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.dataset.hc = 'gesture_close'; x.textContent = '×'; x.setAttribute('aria-label', t('gestures_close'));
      x.style.cssText = 'position:absolute;right:-4px;top:-4px;width:48px;height:48px;border-radius:50%;border:1px solid var(--hud-line);background:rgba(28,20,12,0.9);color:var(--hud-ink);font:400 26px/1 system-ui;cursor:pointer';
      x.addEventListener('click', () => { if (performance.now() - this.openedAt < 300) return; this.show(false); });
      this.el.appendChild(x);
    }
    this.el.classList.add('on');
    h.ui.lastKey = '';
  }
  // the slot in the direction of angle a (radians, 0 = up, clockwise)
  pickAt(a) {
    const n = this.items.length; if (!n) return null;
    const i = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / n)) % n;
    const it = this.items[i]; for (const x of this.items) x.el.classList.toggle('pick', x === it);
    this.pick = it.id; return it.id;
  }
  point(x, y) { const dx = x - innerWidth / 2, dy = y - innerHeight / 2; if (Math.hypot(dx, dy) < 40) return; this.pickAt(Math.atan2(dx, -dy)); }
  update() { if (this.open && this.lang !== this.acts.h.lang()) { this.lang = this.acts.h.lang(); this.show(true, this.sticky); } else this.lang = this.acts.h.lang(); }
}
