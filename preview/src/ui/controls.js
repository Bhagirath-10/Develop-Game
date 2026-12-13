// The hero's controls on the screen (doc 11 C12, C12.1): the phone layout like a modern open-world game on a phone
// (a floating stick on the left, big buttons on the right that change with what the hero does, a top bar with the
// weapon, the satchel, a quick-use slot and the whistle), and on every device the bars (prana, bala, dhyana, the
// horse), the weapon wheel, the satchel, the talk menu, the people's answers, the lock-on ring and the dhyana marks.
// Touch buttons act on the press (data-down: src/ui/tap.js leaves them alone) and follow their own finger, so a
// button pressed while the other thumb walks always answers; their size and opacity are the Settings' touch button
// size and opacity (--touch-scale, --touch-op).  The touch stick and the look area are the 3D view's own touches
// (main.js leaves them to this file).
import * as THREE from 'three';
import { W } from '../game/player/words.js';
import { WHEEL_ORDER } from '../game/player/weapons.js';

const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const _v = new THREE.Vector3();
const STICK_R = 56;

// period signs drawn as small SVGs (no icon font): a fist, a blade, a mace, a spear, a bow, a shield ...
export const ICON = {
  fists: '<path d="M7 14v-4a2 2 0 0 1 4 0v-2a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v6a6 6 0 0 1-6 6h-1a5 5 0 0 1-5-5z"/>',
  sword: '<path d="M18 4l2 2-9 9-2-2zM9 13l2 2-3 3-2-2zM5 19l-1 1"/>',
  mace: '<circle cx="16" cy="8" r="4"/><path d="M13 11l-8 8"/>',
  spear: '<path d="M20 4l-4 1-1 3 1 1 3-1zM15 9L4 20"/>',
  bow: '<path d="M6 4c8 3 11 9 14 16M6 4l14 16M12 8l-4 4"/>',
  shield: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/>',
  satchel: '<path d="M5 9h14l-1 11H6zM9 9V6a3 3 0 0 1 6 0v3"/>',
  whistle: '<path d="M4 12h10a4 4 0 1 1-4 4M14 8l3-3M18 10l3-1"/>',
  jump: '<path d="M12 19V7M7 12l5-5 5 5"/>',
  crouch: '<path d="M6 18h12M8 14l4-3 4 3M12 11V6"/>',
  dodge: '<path d="M5 16a7 7 0 1 1 7 4M5 16l-1-4M5 16l4-1"/>',
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  dhyana: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
  kick: '<path d="M8 4v8l-3 6h4l3-5 6 2"/>',
  block: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  throw: '<circle cx="8" cy="16" r="2.5"/><path d="M10 14c3-5 6-7 10-8"/>',
};
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k] || ''}</svg>`;

const CSS = `
#hero-ui { position: fixed; inset: 0; pointer-events: none; z-index: 3; font-family: system-ui, -apple-system, "Segoe UI", "Noto Sans", "Noto Sans Devanagari", sans-serif; color: #f4ead6; }
#hero-ui.hi { font-family: "Noto Sans Devanagari", "Nirmala UI", Mangal, system-ui, sans-serif; }
body.ui-on #hero-ui { visibility: hidden; }
body:has(#game-ui.cine) #hero-ui .hc-touch, body:has(#game-ui.cine) #hero-ui .hc-bars, body:has(#game-ui.cine) #hero-ui .hc-prompt { visibility: hidden; }
#hero-ui svg { width: 58%; height: 58%; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.hc-bars { position: fixed; top: calc(196px * var(--hud, 1)); right: 10px; width: calc(180px * var(--hud, 1)); display: flex; flex-direction: column; gap: 4px; }
.hc-bar { height: 7px; border-radius: 4px; background: rgba(12,9,6,0.7); overflow: hidden; position: relative; box-shadow: 0 0 0 1px rgba(217,164,65,0.35); }
.hc-bar i { position: absolute; left: 0; top: 0; bottom: 0; width: var(--v, 100%); border-radius: 4px; transition: width 0.15s; }
.hc-bar.prana i { background: linear-gradient(90deg, #b8331f, #e2553a); } .hc-bar.bala i { background: linear-gradient(90deg, #b08a2a, #e8c35a); }
.hc-bar.dhyana i { background: linear-gradient(90deg, #3c6ea8, #8fc3ff); } .hc-bar.horse i { background: linear-gradient(90deg, #6b4a26, #c08a4a); }
.hc-bar.low i { animation: hclow 0.6s infinite alternate; } @keyframes hclow { to { opacity: 0.45; } }
.hc-wpn { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #c9b896; margin-top: 2px; }
.hc-wpn b { color: #fff3cf; font-weight: 600; } .hc-wpn span { color: #c9b896; }
.hc-prompt { position: fixed; right: 16px; bottom: 104px; padding: 6px 11px; background: rgba(12,9,6,0.82); border-radius: 4px; font-size: 14px; display: none; }
.hc-prompt.on { display: block; } .hc-prompt kbd { display: inline-block; min-width: 18px; text-align: center; padding: 1px 6px; margin-right: 6px; border-radius: 3px; background: #f4ead6; color: #1b140d; font: 700 12px/1.4 system-ui; }
.hc-ring { position: fixed; width: 46px; height: 46px; margin: -23px 0 0 -23px; border: 2px solid #ff7a52; border-radius: 50%; box-shadow: 0 0 6px #000; display: none; }
.hc-ring.on { display: block; } .hc-ring::after { content: ""; position: absolute; left: 50%; top: -9px; border: 6px solid transparent; border-top-color: #ff7a52; transform: translateX(-50%); }
.hc-mark { position: fixed; width: 18px; height: 18px; margin: -9px 0 0 -9px; transform: rotate(45deg); border: 2px solid #ff3b2a; background: rgba(255,59,42,0.35); box-shadow: 0 0 6px #000; }
.hc-focus { position: fixed; inset: 0; background: radial-gradient(ellipse at center, rgba(60,70,90,0.08) 30%, rgba(15,22,40,0.62)); box-shadow: inset 0 0 0 3px rgba(143,195,255,0.35); display: none; }
.hc-focus.on { display: block; }
.hc-flash { position: fixed; inset: 0; background: radial-gradient(ellipse at center, rgba(160,20,10,0) 45%, rgba(160,20,10,0.55)); opacity: 0; transition: opacity 0.25s; }
.hc-flash.on { opacity: 1; transition: none; }
.hc-bubble { position: fixed; transform: translate(-50%, -100%); max-width: 260px; padding: 5px 10px; background: rgba(250,240,220,0.94); color: #2a1d10; border-radius: 10px; font-size: 14px; line-height: 1.3; box-shadow: 0 2px 6px rgba(0,0,0,0.5); }
.hc-bubble::after { content: ""; position: absolute; left: 50%; bottom: -8px; border: 5px solid transparent; border-top-color: rgba(250,240,220,0.94); transform: translateX(-50%); }
.hc-panel { position: fixed; z-index: 2; pointer-events: auto; background: rgba(12,9,6,0.9); border: 1px solid rgba(217,164,65,0.6); border-radius: 6px; padding: 8px; display: none; }
.hc-panel.on { display: block; animation: gfade 0.15s; }
.hc-panel h4 { margin: 0 0 6px; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #d9a441; }
.hc-talk { right: 18px; top: 50%; transform: translateY(-50%); min-width: 250px; }
.hc-row { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 34px; margin: 2px 0; padding: 4px 10px; background: rgba(40,28,16,0.8); border: 1px solid transparent; border-radius: 4px; color: #f4ead6; font: inherit; font-size: 15px; text-align: left; cursor: pointer; }
.hc-row.sel, .hc-row:hover { border-color: #d9a441; background: rgba(80,50,15,0.9); }
.hc-row kbd { min-width: 18px; text-align: center; padding: 0 5px; border-radius: 3px; background: #f4ead6; color: #1b140d; font: 700 12px/1.5 system-ui; }
.hc-row small { margin-left: auto; color: #c9b896; font-size: 12px; }
.hc-satchel { left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(520px, 86vw); }
.hc-satchel .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; }
.hc-satchel .bars { display: flex; gap: 10px; margin: 6px 0 2px; font-size: 12px; color: #c9b896; }
.hc-close { position: absolute; right: 6px; top: 4px; background: none; border: 0; color: #f4ead6; font-size: 22px; cursor: pointer; min-width: 40px; min-height: 36px; }
.hc-wheel { position: fixed; left: 50%; top: 50%; width: 300px; height: 300px; margin: -150px 0 0 -150px; border-radius: 50%; background: radial-gradient(circle, rgba(12,9,6,0.55) 30%, rgba(12,9,6,0.82) 70%); border: 1px solid rgba(217,164,65,0.6); display: none; pointer-events: auto; }
.hc-wheel.on { display: block; animation: gfade 0.12s; }
.hc-wheel .slot { position: absolute; width: 74px; height: 74px; margin: -37px 0 0 -37px; border-radius: 50%; border: 2px solid rgba(217,164,65,0.45); background: rgba(28,20,12,0.85); color: #f4ead6; display: flex; flex-direction: column; align-items: center; justify-content: center; font: 600 10px/1.1 inherit; cursor: pointer; }
.hc-wheel .slot svg { width: 32px; height: 32px; } .hc-wheel .slot.cur { border-color: #fff3cf; } .hc-wheel .slot.pick { background: #d9a441; color: #1b140d; transform: scale(1.12); }
.hc-wheel .slot.off { opacity: 0.4; } .hc-wheel .slot small { font-weight: 400; font-size: 9px; color: inherit; opacity: 0.8; }
.hc-wheel .mid { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); text-align: center; width: 120px; font-size: 13px; }
.hc-wheel .mid small { display: block; color: #c9b896; font-size: 10px; margin-top: 3px; }
.hc-touch { display: none; }
body.hero-touch #run { display: none !important; }
body.hero-touch .hc-touch { display: block; }
body.hero-touch .hc-prompt { display: none !important; }
body.hero-touch .hc-bars { top: calc(126px * var(--hud, 1)); width: calc(110px * var(--hud, 1)); }
.hc-btn { position: fixed; transform: translate(-50%, -50%) scale(var(--touch-scale, 1)); width: var(--s, 60px); height: var(--s, 60px); border-radius: 50%; border: 1.5px solid #d9a441; background: rgba(28,20,12,0.68); color: #f4ead6;
  display: none; flex-direction: column; align-items: center; justify-content: center; font: 600 10px/1.05 inherit; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; opacity: var(--touch-op, 0.6); padding: 0; }
.hc-btn.on { display: flex; } .hc-btn.down, .hc-btn.lit { background: #d9a441; color: #1b140d; opacity: 1; } .hc-btn svg { width: 46%; height: 46%; margin-bottom: 1px; }
.hc-btn.big { font-size: 12px; } .hc-btn.big svg { width: 42%; height: 42%; }
.hc-btn small { font-size: 9px; font-weight: 400; opacity: 0.85; }
.hc-btn .q { position: absolute; right: -4px; bottom: -4px; min-width: 18px; height: 18px; border-radius: 9px; background: #d9a441; color: #1b140d; font: 700 11px/18px system-ui; text-align: center; }
.hc-stick { position: fixed; width: ${STICK_R * 2}px; height: ${STICK_R * 2}px; margin: -${STICK_R}px 0 0 -${STICK_R}px; border-radius: 50%; border: 2px solid rgba(244,234,214,0.35); background: rgba(12,9,6,0.22); pointer-events: none; opacity: var(--touch-op, 0.6); }
.hc-stick i { position: absolute; left: 50%; top: 50%; width: 50px; height: 50px; margin: -25px 0 0 -25px; border-radius: 50%; background: rgba(244,234,214,0.55); border: 1px solid #d9a441; }
.hc-stick.sprint { border-color: #e8c35a; } .hc-stick.sprint i { background: #e8c35a; }
`;

// the touch buttons: [name, x %, y %, size px, contexts it shows in]
const BTN = [
  ['attack', 88, 75, 88], ['second', 75.5, 59, 64], ['third', 92.5, 54, 58], ['context', 70.5, 83, 66], ['dodge', 63, 66, 56], ['target', 79.5, 39, 50],
  ['faster', 77.5, 58, 66], ['slower', 78.5, 80, 56], ['weapon', 40, 9, 52], ['satchel', 48, 9, 52], ['quick', 55.5, 9, 46], ['whistle', 63.5, 9, 52], ['view', 71.5, 9, 46],
];

export class Controls {
  constructor(h) {
    this.h = h; this.swipe = null; this.touches = new Map(); this.btn = {};
    if (!document.getElementById('hero-ui-css')) { const st = el('style', null, document.head, CSS); st.id = 'hero-ui-css'; }
    this.root = el('div', null, document.body); this.root.id = 'hero-ui';
    this.focusEl = el('div', 'hc-focus', this.root);
    this.flashEl = el('div', 'hc-flash', this.root);
    this.bars = el('div', 'hc-bars', this.root);
    this.barEls = {};
    for (const k of ['prana', 'bala', 'dhyana', 'horse']) { this.barEls[k] = el('div', 'hc-bar ' + k, this.bars, '<i></i>'); }
    this.wpnLine = el('div', 'hc-wpn', this.bars);
    // the height of the bars (2 to 4 of them and the weapon line) for what the page puts under them (the Dharma wheel, timers)
    if (window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--hc-bars-h', this.bars.offsetHeight + 'px')).observe(this.bars);
    this.prompt = el('div', 'hc-prompt', this.root);
    this.ring = el('div', 'hc-ring', this.root);
    this.marks = el('div', null, this.root); this.bubbles = el('div', null, this.root);
    this.talk = el('div', 'hc-panel hc-talk', this.root);
    this.satchelEl = el('div', 'hc-panel hc-satchel', this.root);
    this.wheel = el('div', 'hc-wheel', this.root);
    this.toastEl = el('div', 'g-toast', this.root);
    // the touch layout
    this.touch = el('div', 'hc-touch', this.root);
    this.stickEl = el('div', 'hc-stick', this.touch, '<i></i>');
    for (const [name, x, y, s] of BTN) {
      const b = el('button', 'hc-btn' + (s >= 80 ? ' big' : ''), this.touch); b.type = 'button'; b.dataset.down = ''; b.dataset.hc = name;
      b.style.left = x + '%'; b.style.top = y + '%'; b.style.setProperty('--s', s + 'px');
      this.bindButton(b, name);
      this.btn[name] = b;
    }
    this.stickHome();
    this.setupTouch();
    // the browser's own click of a touch on one of these buttons (it acted on the press) is dropped: by the time it
    // comes, the press may have opened a menu under the finger
    this.upIds = new Map();
    addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      const now = performance.now();
      for (const [id, t] of this.upIds) if (now - t > 5000) this.upIds.delete(id);
      // the click carries the touch's pointer id (Chrome); without one, a click soon after a button's touch
      const mine = e.pointerId !== undefined && e.pointerId > 0 ? this.upIds.has(e.pointerId) : this.lastUp && now - this.lastUp < 900;
      if (!mine || (e.target.closest && e.target.closest('.hc-btn'))) return;
      this.upIds.delete(e.pointerId); this.lastUp = 0; e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    this.wheel.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.wheelPoint(e.clientX, e.clientY); });
    addEventListener('mousemove', (e) => { if (this.h.wheelOpen) this.wheelPoint(e.clientX, e.clientY); });
    this.isTouch = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/.test(navigator.userAgent);
    document.body.classList.toggle('hero-touch', this.isTouch);
    this.tick = 0; this.lastKey = '';
  }
  t(k) { return this.h.w(k); }

  // ---- a touch button: pressed while its finger is down (multi-touch), released when it lifts
  bindButton(b, name) {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { b.setPointerCapture(e.pointerId); } catch { /* */ }
      b.classList.add('down'); b._pid = e.pointerId;
      this.h.input.device = 'touch';
      this.press(b, name, true);
    });
    const up = (e) => { if (b._pid !== e.pointerId) return; b._pid = null; b.classList.remove('down'); this.press(b, name, false); if (e.pointerType !== 'mouse') { this.lastUp = performance.now(); this.upIds.set(e.pointerId, this.lastUp); } };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('pointermove', (e) => { if (b._pid === e.pointerId && name === 'weapon' && this.h.wheelOpen) this.wheelPoint(e.clientX, e.clientY); });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  // a button's meaning by context: the 'second' and 'third' buttons and the big one change (doc 11 C12.1)
  press(b, name, down) {
    const map = this.meaning || {};
    // the action is the one the button had when it was pressed (the layout may change while it is held)
    const act = down ? (b._act = map[name] || name) : (b._act || map[name] || name);
    const inp = this.h.input;
    if (down) inp.press('t:' + act); else inp.release('t:' + act);
    // the draw button aims too while held
    if (act === 'draw') { if (down) inp.press('t:aim'); else inp.release('t:aim'); }
  }

  // ---- the 3D view's touches: the stick (left 45 %), the look (the rest), a swipe (a dodge in a fight), a tap (dhyana marks)
  setupTouch() {
    const cv = this.h.c.canvas;
    cv.addEventListener('touchstart', (e) => {
      this.h.input.device = 'touch';
      if (!this.isTouch) { this.isTouch = true; document.body.classList.add('hero-touch'); }
      for (const t of e.changedTouches) {
        const stick = t.clientX < innerWidth * 0.45 && ![...this.touches.values()].some((s) => s.stick);
        this.touches.set(t.identifier, { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, t0: performance.now(), stick });
        if (stick) { this.stickEl.style.left = t.clientX + 'px'; this.stickEl.style.top = t.clientY + 'px'; this.h.input.stick.on = true; }
      }
      e.preventDefault();
    }, { passive: false });
    cv.addEventListener('touchmove', (e) => {
      const inp = this.h.input;
      for (const t of e.changedTouches) {
        const s = this.touches.get(t.identifier); if (!s) continue;
        if (s.stick) {
          const dx = t.clientX - s.x0, dy = t.clientY - s.y0; const len = Math.hypot(dx, dy);
          const k = Math.min(1, len / STICK_R);
          inp.stick.x = len > 1e-3 ? (dx / len) * k : 0; inp.stick.y = len > 1e-3 ? (dy / len) * k : 0;
          inp.stick.edge = len > STICK_R * 1.3;            // pushed past the ring: sprint (doc 11 C12.1 auto-sprint)
          const kx = Math.min(len, STICK_R) / (len || 1);
          this.stickEl.firstChild.style.transform = `translate(${dx * kx}px, ${dy * kx}px)`;
          this.stickEl.classList.toggle('sprint', inp.stick.edge);
        } else {
          this.h.c.look((t.clientX - s.x) * 1.2, (t.clientY - s.y) * 1.2);
        }
        s.x = t.clientX; s.y = t.clientY;
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        const s = this.touches.get(t.identifier); if (!s) continue;
        this.touches.delete(t.identifier);
        if (s.stick) { const inp = this.h.input; inp.stick.x = inp.stick.y = 0; inp.stick.edge = false; inp.stick.on = false; this.stickHome(); continue; }
        const dt = performance.now() - s.t0, dx = t.clientX - s.x0, dy = t.clientY - s.y0;
        // a quick swipe on the right side in a fight: the dodge, in that direction (doc 08 C5.1)
        if (dt < 350 && Math.hypot(dx, dy) > 60 && this.h.ctxNow === 'melee') this.swipe = { dx, dy };
        // a tap while in dhyana: mark the target under it (doc 08 C4.4)
        else if (dt < 450 && Math.hypot(dx, dy) < 14 && this.h.bow.focus) this.h.bow.markAtScreen(t.clientX, t.clientY);
      }
    };
    cv.addEventListener('touchend', end); cv.addEventListener('touchcancel', end);
  }
  stickHome() { this.stickEl.style.left = (innerWidth * 0.15) + 'px'; this.stickEl.style.top = (innerHeight * 0.72) + 'px'; this.stickEl.firstChild.style.transform = ''; this.stickEl.classList.remove('sprint'); }
  swipeDir() {
    const s = this.swipe, st = this.h.state; if (!s) return new THREE.Vector3(-Math.sin(st.yaw), 0, -Math.cos(st.yaw));
    const fwd = new THREE.Vector3(Math.sin(st.camYaw), 0, Math.cos(st.camYaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    return fwd.multiplyScalar(-s.dy).add(right.multiplyScalar(s.dx)).normalize();
  }

  // ---- panels
  // a menu just opened by a tap: the click the browser makes of that same tap must not choose a row under the finger
  fresh() { return performance.now() - (this.openedAt || 0) < 400; }
  toast(text, secs = 1.5) { const d = el('div', 'g-toastline', this.toastEl, esc(text)); setTimeout(() => d.remove(), secs * 1000); }
  flash() { this.flashEl.classList.add('on'); clearTimeout(this.flashT); this.flashT = setTimeout(() => this.flashEl.classList.remove('on'), 120); }
  showTalk(menu) {
    const box = this.talk;
    if (!menu) { box.classList.remove('on'); box.innerHTML = ''; return; }
    const keys = { m_greet: 'G', m_intimidate: 'T' };
    if (!box.classList.contains('on')) this.openedAt = performance.now();
    box.innerHTML = `<h4>${esc(menu.a.name())}</h4>`;
    menu.list.forEach((o, i) => {
      const b = el('button', 'hc-row' + (i === menu.sel ? ' sel' : ''), box, `${this.isTouch ? '' : `<kbd>${keys[o] || i + 1}</kbd>`}<span>${esc(this.t(o))}</span>`);
      b.type = 'button'; b.dataset.hc = o;
      b.addEventListener('click', (e) => { if (!(e.isTrusted && this.fresh())) this.h.social.choose(o); });   // a tap (tap.js) is never the opening touch's own click
    });
    box.classList.add('on');
  }
  showSatchel(on) {
    const box = this.satchelEl, h = this.h;
    if (!on) { box.classList.remove('on'); return; }
    if (!box.classList.contains('on')) this.openedAt = performance.now();
    const items = h.satchel.items();
    box.innerHTML = `<h4>${esc(this.t('satchel_title'))}</h4><button type="button" class="hc-close" data-hc="close">×</button>` +
      `<div class="bars"><span>${esc(this.t('prana'))} ${Math.round(h.hp())}</span><span>${esc(this.t('bala'))} ${Math.round(h.moves.bala)}</span><span>${esc(this.t('dhyana_bar'))} ${Math.round(h.bow.dhyana)}</span></div><div class="grid"></div>`;
    const grid = box.querySelector('.grid');
    if (!items.length) grid.textContent = this.t('empty_bag');
    items.forEach((it, i) => {
      const q = h.satchel.quick.indexOf(it.id);
      const b = el('button', 'hc-row' + (i === (h.satchelSel || 0) % Math.max(1, items.length) && h.input.device === 'pad' ? ' sel' : ''), grid, `${this.isTouch ? '' : `<kbd>${i + 1}</kbd>`}<span>${esc(h.itemName(it.id))}</span><small>×${it.n}${q >= 0 ? ' · ' + esc(this.t('quick')) + ' ' + (q + 1) : ''}</small>`);
      b.type = 'button'; b.dataset.hc = it.id;
      b.addEventListener('click', (e) => { if (e.isTrusted && this.fresh()) return; h.satchel.use(it.id); h.toggleSatchel(false); });
    });
    box.querySelector('.hc-close').addEventListener('click', () => h.toggleSatchel(false));
    box.classList.add('on');
  }
  showWheel(on) {
    const wl = this.wheel;
    if (!on) { wl.classList.remove('on'); return; }
    const items = this.h.weapons.wheelItems(); this.wheelItems = items;
    wl.innerHTML = `<div class="mid"><b>${esc(this.t('wheel_title'))}</b><small>${esc(this.t('wheel_help'))}</small></div>`;
    items.forEach((it, i) => {
      const a = (i / items.length) * Math.PI * 2;
      const b = el('button', 'slot' + (it.current ? ' cur' : '') + (it.can ? '' : ' off'), wl, `${svg(it.id)}<span>${esc(this.t(it.id === 'sword' ? 'sword' : it.id))}</span>${it.onHorse && !it.carried ? `<small>${esc(this.t('on_horse'))}</small>` : ''}`);
      b.type = 'button'; b.dataset.hc = 'wheel_' + it.id;
      b.style.left = `${150 + Math.sin(a) * 108}px`; b.style.top = `${150 - Math.cos(a) * 108}px`;
      b.addEventListener('click', () => this.h.closeWheel(it.id));
      it.el = b;
    });
    wl.classList.add('on');
  }
  // the slot in the direction of angle a (radians, 0 = up, clockwise)
  wheelAt(a) {
    const n = (this.wheelItems || []).length; if (!n) return null;
    const i = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / n)) % n;
    const it = this.wheelItems[i]; for (const x of this.wheelItems) x.el && x.el.classList.toggle('pick', x === it);
    return it.id;
  }
  wheelPoint(x, y) {
    const dx = x - innerWidth / 2, dy = y - innerHeight / 2; if (Math.hypot(dx, dy) < 40) return;
    this.h.wheelPick = this.wheelAt(Math.atan2(dx, -dy));
  }

  // ---- every frame
  update(dt) {
    const h = this.h, s = h.state, now = performance.now();
    this.root.classList.toggle('hi', h.lang() === 'hi');
    if (this.lang !== h.lang()) { this.lang = h.lang(); this.lastKey = ''; }
    // the lock-on ring and the dhyana marks follow their people every frame
    const lock = h.melee.lock;
    if (lock) { const p = this.screen(lock.head(_v).add(new THREE.Vector3(0, 0.15, 0))); this.ring.classList.toggle('on', !!p); if (p) { this.ring.style.left = p.x + 'px'; this.ring.style.top = p.y + 'px'; } }
    else this.ring.classList.remove('on');
    const marks = h.bow.marks;
    while (this.marks.children.length < marks.length) el('i', 'hc-mark', this.marks);
    while (this.marks.children.length > marks.length) this.marks.lastChild.remove();
    marks.forEach((m, i) => { const p = this.screen(m.centre()); const e = this.marks.children[i]; e.style.display = p ? 'block' : 'none'; if (p) { e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; } });
    this.focusEl.classList.toggle('on', h.bow.focus);
    // the people's answers
    const bs = [...h.social.bubbles.values()];
    while (this.bubbles.children.length < bs.length) el('div', 'hc-bubble', this.bubbles);
    while (this.bubbles.children.length > bs.length) this.bubbles.lastChild.remove();
    bs.forEach((b, i) => { const e = this.bubbles.children[i]; const p = this.screen(b.a.head(_v).add(new THREE.Vector3(0, 0.45, 0))); e.style.display = p ? 'block' : 'none'; if (p) { e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; } if (e.textContent !== b.text) e.textContent = b.text; });
    // the rest ten times a second
    if (now - this.tick < 100) return; this.tick = now;
    const set = (k, v, on = true) => { const e = this.barEls[k]; e.style.display = on ? '' : 'none'; e.style.setProperty('--v', Math.max(0, Math.min(100, v)) + '%'); e.classList.toggle('low', v < 25); };
    set('prana', h.hp()); set('bala', h.moves.bala); set('dhyana', h.bow.dhyana);
    const horse = h.mount.horse; set('horse', horse ? horse.stamina : 0, !!(horse && h.mount.riding));
    const w = h.weapons; const gait = h.mount.riding || h.mount.driving ? this.t(['gait_stop', 'gait_walk', 'gait_trot', 'gait_canter', 'gait_gallop'][h.mount.gait]) : '';
    const wtxt = `<b>${esc(this.t(w.current))}</b><span>${gait ? esc(gait) : w.current === 'bow' || w.selected === 'bow' && w.drawn ? '➶ ' + w.arrows : h.moves.crouch ? esc(this.t('crouch')) : ''}</span>`;
    if (this.wpnLine.innerHTML !== wtxt) this.wpnLine.innerHTML = wtxt;
    // the desktop prompt: what F / Space would do here (the mission's own prompt is shown by the mission)
    const ctxAct = h.contextAction(); const g = h.game;
    const ob = !h.moves.air && !h.mount.riding && !h.mount.driving ? h.moves.obstacle(new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw))) : null;
    let ptxt = '';
    if (ob) ptxt = `<kbd>Space</kbd>${esc(this.t(ob.kind))}`;
    else if (ctxAct && ctxAct !== 'mission' && !(g && g.hud.lastPrompt) && !h.shopOpen) ptxt = `<kbd>F</kbd>${esc(this.t(ctxAct === 'talk' ? 'interact' : ctxAct))}${ctxAct === 'talk' && h.social.nearest() ? ': ' + esc(h.social.nearest().name()) : ctxAct === 'pick_up' ? ': ' + esc(this.t(h.carry.nearest().kind)) : ''}`;
    if (this.prompt.innerHTML !== ptxt) this.prompt.innerHTML = ptxt;
    this.prompt.classList.toggle('on', !!ptxt);
    this.obstacleNow = ob;
    if (this.isTouch) this.layout(ctxAct, ob);
  }
  screen(p) { p.project(this.h.camera); if (p.z > 1 || p.z < -1 || Math.abs(p.x) > 1.2 || Math.abs(p.y) > 1.2) return null; return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight }; }

  // the right side's buttons for what the hero does now (doc 11 C12.1)
  layout(ctxAct, ob) {
    const h = this.h, c = h.ctxNow, g = h.game, w = h.weapons;
    const arch = !!(g && g.arch);
    // [button] -> [action, icon, word] or null (hidden)
    const L = { weapon: ['weapon', w.current === 'fists' ? 'fists' : w.current, this.t('weapon')], satchel: ['satchel', 'satchel', this.t('satchel')], quick: ['quick', null, ''], whistle: ['whistle', 'whistle', this.t('whistle')] };
    if (c === 'horse' || c === 'chariot') {
      Object.assign(L, { faster: ['faster', 'up', this.t('faster')], slower: ['slower', 'down', this.t('slower')] });
      if (c === 'horse' && w.bowReady) L.attack = ['draw', 'bow', this.t('draw')];
      else if (c === 'horse' && w.melee && w.drawn) L.attack = ['attack', w.current, this.t('attack')];
      if (c === 'horse' && h.bow.aiming) L.third = ['dhyana', 'dhyana', this.t('dhyana')];
    } else if (c === 'water') {
      // swimming: no weapons (the stick swims; at its edge he swims harder)
    } else if (arch) {
      // the mission's archery round has its own AIM and DRAW buttons
    } else if (c === 'carry') {
      Object.assign(L, { attack: ['attack', 'throw', this.t('throw')], second: ['drop', 'down', this.t('drop')], third: ['jump', 'jump', ob ? this.t(ob.kind) : this.t('jump')] });
    } else if (c === 'bow') {
      Object.assign(L, { attack: ['draw', 'bow', this.t('draw')], third: ['dhyana', 'dhyana', this.t('dhyana')], second: ['crouch', 'crouch', this.t(h.moves.crouch ? 'stand' : 'crouch')] });
      if (h.melee.foes().length) L.target = ['target', 'target', this.t('target')];
    } else if (c === 'melee') {
      Object.assign(L, { attack: ['attack', w.current, this.t('attack')], second: ['block', 'block', this.t('block')], third: ['kick', 'kick', this.t('kick')], dodge: ['dodge', 'dodge', this.t('dodge')], target: ['target', 'target', this.t('target')] });
    } else {
      Object.assign(L, { attack: ['attack', 'fists', this.t('attack')], second: ['crouch', 'crouch', this.t(h.moves.crouch ? 'stand' : 'crouch')], third: ['jump', 'jump', ob ? this.t(ob.kind) : this.t('jump')] });
    }
    if (ctxAct && ctxAct !== 'mission') L.context = ['context', null, this.t(ctxAct === 'talk' ? 'talk' : ctxAct)];
    // the quick-use slot: the first quick item and how many
    const qid = h.satchel.quick.find((id) => h.satchel.count(id) > 0);
    if (qid) L.quick = ['quick', null, `<span style="font-size:9px">${esc(h.itemName(qid).split(' ').slice(-1)[0])}</span><span class="q">${qid === 'item_water_skin' ? h.satchel.waterUses : h.satchel.count(qid)}</span>`];
    else delete L.quick;
    if (h.acts) h.acts.layout(L, ctxAct, this);          // the view button, the gesture wheel, the silent kill (acts.js)
    if (h.wheelOpen) { for (const k of Object.keys(L)) if (k !== 'weapon') delete L[k]; }
    // a menu open (talk, satchel): only the top bar stays; the menu has the screen
    if (h.social.menu || h.satchelOpen || h.shopOpen) for (const k of ['attack', 'second', 'third', 'dodge', 'target', 'faster', 'slower', 'context']) delete L[k];
    const menuKey = (h.social.menu ? 'M' : '') + (h.satchelOpen ? 'S' : '') + (h.shopOpen ? 'B' : '');
    const key = JSON.stringify(L) + (h.melee.blocking ? 'B' : '') + (h.bow.drawing ? 'D' : '') + menuKey;
    this.meaning = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v[0]]));
    if (key === this.lastKey) return; this.lastKey = key;
    for (const [name, b] of Object.entries(this.btn)) {
      const v = L[name];
      b.classList.toggle('on', !!v);
      if (!v) continue;
      const html = (v[1] ? svg(v[1]) : '') + (name === 'quick' ? v[2] : `<span>${esc(v[2])}</span>`);
      if (b._html !== html) { b.innerHTML = html; b._html = html; }
      b.classList.toggle('lit', (name === 'second' && v[0] === 'block' && h.melee.blocking) || (name === 'second' && v[0] === 'crouch' && h.moves.crouch) || (name === 'third' && v[0] === 'dhyana' && h.bow.focus));
    }
    if (qid) h.satchel.quick[0] = qid;
  }
}
