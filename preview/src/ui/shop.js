// The market panel (src/game/economy.js): one keeper's stall, in the look of the satchel and the talk menu
// (src/ui/controls.js): the purse, Buy / Sell / Haggle, big rows that scroll, the keeper's last words.  Touch: tap a row
// to choose it, tap it again to buy or sell (doc 10 C15 "no mistakes on the phone"); the mouse the same; keys and the
// gamepad are read by the economy (W S, Enter, A D, H, Esc / d-pad, A, LB RB, X, B).
import { keyCap } from './padmode.js';
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = `
.hc-shop { left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(560px, 94vw); max-height: 88vh; box-sizing: border-box; }
.hc-shop.on { display: flex; flex-direction: column; }
.hc-shop h4 small { margin-left: 8px; color: #c9b896; letter-spacing: 0.04em; text-transform: none; font-weight: 400; }
.hc-shop .sh-top { display: flex; align-items: baseline; gap: 10px; margin: 0 34px 6px 0; font-size: 13px; color: #c9b896; }
.hc-shop .sh-top b { color: #f3d08a; font-weight: 600; } .hc-shop .sh-deal { margin-left: auto; color: #9fd38a; } .hc-shop .sh-deal.bad { color: #ff9a7a; }
.hc-shop .sh-why { margin: -2px 0 6px; font-size: 13px; color: #9fd38a; } .hc-shop .sh-why.bad { color: #ff9a7a; }
.hc-shop .sh-tabs { display: flex; gap: 6px; margin-bottom: 6px; }
.hc-shop .sh-tab { flex: 1; min-height: 40px; border-radius: 4px; border: 1px solid rgba(217,164,65,0.45); background: rgba(40,28,16,0.8); color: #f4ead6; font: inherit; font-size: 15px; cursor: pointer; }
.hc-shop .sh-tab.sel { background: #d9a441; color: #1b140d; border-color: #d9a441; } .hc-shop .sh-tab:disabled { opacity: 0.4; cursor: default; }
.hc-shop .sh-list { overflow-y: auto; flex: 1 1 auto; min-height: 0; overscroll-behavior: contain; touch-action: pan-y; }
.hc-shop .sh-row { min-height: 44px; }
.hc-shop .sh-row span { display: flex; flex-direction: column; } .hc-shop .sh-row span i { font-style: normal; font-size: 11px; color: #c9b896; }
.hc-shop .sh-row b { margin-left: auto; color: #f3d08a; font-weight: 600; white-space: nowrap; }
.hc-shop .sh-do { margin-left: 12px; padding: 5px 14px; border-radius: 4px; background: #d9a441; color: #1b140d; font-style: normal; font-weight: 600; font-size: 14px; }
.hc-shop .sh-row.off { opacity: 0.45; } .hc-shop .sh-row.off b { color: #c9b896; }
.hc-shop .sh-empty { padding: 12px; color: #c9b896; font-size: 14px; }
.hc-shop .sh-line { min-height: 20px; margin-top: 6px; font-size: 14px; color: #fff3cf; font-style: italic; }
.hc-shop .sh-help { margin-top: 4px; font-size: 11px; color: #a8987a; }
body.hero-touch .hc-shop .sh-row { min-height: 50px; font-size: 16px; } body.hero-touch .hc-shop .sh-tab { min-height: 46px; }
@media (max-height: 460px) { .hc-shop { max-height: 94vh; padding: 6px; } .hc-shop h4 { margin-bottom: 2px; } .hc-shop .sh-help { display: none; } }
`;

export class ShopPanel {
  // root: the hero's UI layer (#hero-ui); on: { row(i), tab(t), haggle(), close() }
  constructor(root, on) {
    if (!document.getElementById('hc-shop-css')) { const st = el('style', null, document.head, CSS); st.id = 'hc-shop-css'; }
    this.on = on; this.box = el('div', 'hc-panel hc-shop', root); this.box.dataset.hc = 'shop'; this.openedAt = 0; this.key = '';
  }
  get open() { return this.box.classList.contains('on'); }
  // the click a touch makes of the tap that opened the panel must not buy the row under the finger
  fresh() { return performance.now() - this.openedAt < 350; }
  hide() { this.box.classList.remove('on'); this.box.innerHTML = ''; this.key = ''; }
  // v: { title, place, purseLabel, purse, deal: {text, bad} | null, tabs: [{id, label, sel, off}], rows: [{id, name, note, price, off}], sel, empty, line, help,
  //    act: the word on the chosen row by touch (Buy, Sell: a second tap; the gold tab above was taken for the button),
  //    why: {text, bad} | null (the price moved by what the town saw, with the reason: src/game/memory.js) }
  show(v) {
    const key = JSON.stringify(v); if (key === this.key && this.open) return; this.key = key;
    const box = this.box;
    if (!this.open) this.openedAt = performance.now();
    const list0 = box.querySelector('.sh-list'); const scroll = list0 ? list0.scrollTop : 0;
    box.innerHTML = `<h4>${esc(v.title)}<small>${esc(v.place && v.place !== v.title ? v.place : '')}</small></h4><button type="button" class="hc-close" data-hc="shop_close">×</button>` +
      `<div class="sh-top"><span>${esc(v.purseLabel)}: <b data-hc="purse">${esc(v.purse)}</b></span>${v.deal ? `<span class="sh-deal${v.deal.bad ? ' bad' : ''}">${esc(v.deal.text)}</span>` : ''}</div>` +
      (v.why ? `<div class="sh-why${v.why.bad ? ' bad' : ''}" data-hc="shop_why">${esc(v.why.text)}</div>` : '') + `<div class="sh-tabs"></div><div class="sh-list"></div>` +
      `<div class="sh-line" data-hc="shop_line">${esc(v.line || '')}</div><div class="sh-help">${esc(v.help || '')}</div>`;
    const tabs = box.querySelector('.sh-tabs');
    for (const t of v.tabs) {
      const b = el('button', 'sh-tab' + (t.sel ? ' sel' : ''), tabs, esc(t.label)); b.type = 'button'; b.dataset.hc = 'shop_' + t.id; b.disabled = !!t.off;
      b.addEventListener('click', () => { if (this.fresh()) return; if (t.id === 'haggle') this.on.haggle(); else this.on.tab(t.id); });
    }
    const list = box.querySelector('.sh-list');
    if (!v.rows.length) el('div', 'sh-empty', list, esc(v.empty || ''));
    v.rows.forEach((r, i) => {
      const b = el('button', 'hc-row sh-row' + (i === v.sel ? ' sel' : '') + (r.off ? ' off' : ''), list, `${keyCap(i < 9 ? String(i + 1) : '·', i === v.sel ? 'A' : null)}<span>${esc(r.name)}${r.note ? `<i>${esc(r.note)}</i>` : ''}</span><b>${esc(r.price)}</b>${i === v.sel && v.act && !r.off ? `<em class="sh-do">${esc(v.act)}</em>` : ''}`);
      b.type = 'button'; b.dataset.hc = 'row_' + r.id;
      b.addEventListener('click', () => { if (!this.fresh()) this.on.row(i); });
    });
    list.scrollTop = scroll;
    const selEl = list.children[v.sel]; if (selEl && selEl.scrollIntoView) selEl.scrollIntoView({ block: 'nearest' });
    box.querySelector('.hc-close').addEventListener('click', () => this.on.close());
    box.classList.add('on');
  }
}
