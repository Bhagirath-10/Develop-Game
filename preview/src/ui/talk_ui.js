// The talk prompt on the screen (social.js): up to four big rows at the bottom right (a 2 x 2 block on a phone), the
// person's name over them, like the interaction prompts of an open-world game.  Touch: tap a row (no keys shown); a
// hostile row (Threaten) fills while the finger holds it and acts only when full, a tap only says "Hold".  Keyboard:
// the rows carry their digits 1-4.

import { keyCap, inputMode } from './padmode.js';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CSS = `
#hero-ui .tk { position: fixed; right: max(16px, env(safe-area-inset-right)); bottom: 92px; width: 220px; pointer-events: auto; display: none; z-index: 2; }
#hero-ui .tk.on { display: block; animation: tkin 0.16s ease-out; }
@keyframes tkin { from { opacity: 0; transform: translateX(12px); } }
.tk-head { display: flex; align-items: center; justify-content: space-between; margin: 0 2px 4px 6px; }
.tk-head b { font-size: 12px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #e8c35a; text-shadow: 0 1px 3px #000; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tk-x { width: 44px; height: 44px; border: 0; border-radius: 50%; background: rgba(12,9,6,0.55); color: #f4ead6; font: 400 20px/1 system-ui; cursor: pointer; padding: 0; }
.tk-row { position: relative; overflow: hidden; display: flex; align-items: center; gap: 10px; width: 100%; min-height: 46px; margin: 6px 0; padding: 0 16px;
  background: rgba(12,9,6,0.86); border: 1px solid rgba(244,234,214,0.16); border-radius: 23px; color: #f4ead6; font: 600 17px/1.1 inherit; text-align: left; cursor: pointer;
  touch-action: none; user-select: none; -webkit-user-select: none; box-shadow: 0 2px 8px rgba(0,0,0,0.35); }
.tk-row span { position: relative; }
.tk-row.sel { border-color: #e8c35a; background: rgba(58,40,14,0.92); }
.tk-row:hover { border-color: rgba(232,195,90,0.7); }
.tk-row.nav { background: rgba(12,9,6,0.62); color: #d8ccb2; font-weight: 500; }
.tk-row kbd { position: relative; min-width: 20px; text-align: center; padding: 1px 5px; border-radius: 4px; background: rgba(244,234,214,0.92); color: #1b140d; font: 700 12px/1.4 system-ui; }
.tk-row.bad { border-color: rgba(226,85,58,0.55); }
.tk-row.bad small { position: relative; margin-left: auto; font: 600 10px/1 system-ui; letter-spacing: 0.1em; text-transform: uppercase; color: #f0a48f; }
.tk-row .fill { position: absolute; left: 0; top: 0; bottom: 0; width: calc(var(--k, 0) * 100%); background: linear-gradient(90deg, rgba(184,51,31,0.55), rgba(226,85,58,0.75)); pointer-events: none; }
.tk-row.nudge small { animation: tknudge 0.5s; } @keyframes tknudge { 30% { transform: scale(1.35); color: #fff; } }
body.hero-touch #hero-ui .tk { width: 292px; bottom: max(12px, env(safe-area-inset-bottom)); }
body.hero-touch .tk-rows { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
body.hero-touch .tk-row { min-height: 56px; margin: 0; padding: 0 14px; font-size: 19px; border-radius: 28px; }
body.hero-touch .tk-row kbd { display: none; }
`;

export class TalkUI {
  constructor(ui, parent) {
    this.ui = ui; this.h = ui.h;
    if (!document.getElementById('talk-ui-css')) { const st = document.createElement('style'); st.id = 'talk-ui-css'; st.textContent = CSS; document.head.appendChild(st); }
    this.box = document.createElement('div'); this.box.className = 'tk'; parent.appendChild(this.box);
    this.key = '';
  }
  get social() { return this.h.social; }
  show(menu) {
    const box = this.box;
    if (!menu) { box.classList.remove('on'); box.innerHTML = ''; this.key = ''; return; }
    const touch = inputMode() === 'touch';          // a controller on a phone: the lit row and its A glyph (padmode.js)
    const key = [menu.a.id, menu.list.join(','), menu.sel, touch, this.h.lang()].join('|');
    if (key === this.key && box.classList.contains('on')) return; this.key = key;
    // a new page under the finger: the browser's click of the same tap (sometimes a second one) must not pick a row
    if (!box.classList.contains('on') || this.rowsKey !== menu.list.join(',')) this.ui.openedAt = performance.now();
    this.rowsKey = menu.list.join(',');
    const so = this.social;
    const rows = menu.list.map((o, i) => {
      const bad = so.isHostile(o), nav = o === 'm_more' || o === 'm_back';
      return `<button type="button" class="tk-row${i === menu.sel && !touch ? ' sel' : ''}${bad ? ' bad' : ''}${nav ? ' nav' : ''}" data-hc="${o}">${bad ? '<i class="fill"></i>' : ''}` +
        `${touch ? '' : keyCap(String(i + 1), i === menu.sel ? 'A' : null)}<span>${esc(so.label(o))}</span>${bad ? `<small>${esc(so.label('hold'))}</small>` : ''}</button>`;
    }).join('');
    box.innerHTML = `<div class="tk-head"><b>${esc(menu.a.name())}</b><button type="button" class="tk-x" data-hc="close" aria-label="${esc(so.label('close'))}">×</button></div><div class="tk-rows">${rows}</div>`;
    const x = box.querySelector('.tk-x'); x.addEventListener('pointerdown', (e) => { x._pid = e.pointerId; }); x.addEventListener('pointerup', (e) => { if (x._pid === e.pointerId && !this.ui.fresh()) so.close(); });
    for (const b of box.querySelectorAll('.tk-row')) {
      const o = b.dataset.hc;
      if (so.isHostile(o)) {
        // held, not tapped: the press starts the fill, the release before it is full cancels it
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* */ } so.press(o, 'ptr'); });
        const up = () => so.release('ptr');
        b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
        b.addEventListener('contextmenu', (e) => e.preventDefault());
      } else {
        // a press and its release on the same row picks it (a stray click of an earlier tap, landing on a row that
        // has just appeared under the finger, picks nothing); a press is always a new touch, so a quick tap right
        // after the menu opened counts too
        b.addEventListener('pointerdown', (e) => { b._pid = e.pointerId; });
        b.addEventListener('pointerup', (e) => { if (b._pid !== e.pointerId) return; b._pid = null; so.press(o, 'ptr'); });
        b.addEventListener('pointercancel', () => { b._pid = null; });
      }
    }
    box.classList.add('on');
  }
  // the fill of a held row (k 0..1; null: empty)
  hold(opt, k) { const b = this.box.querySelector(`.tk-row[data-hc="${opt}"]`); if (b) b.style.setProperty('--k', k == null ? 0 : k); }
  // a hostile row tapped, not held: its "Hold" sign jumps
  nudge(opt) { const b = this.box.querySelector(`.tk-row[data-hc="${opt}"]`); if (!b) return; b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); }
}
