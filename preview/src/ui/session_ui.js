// Back in play fast (docs/design/18-gta-research.md OB7, CE7, MO1): when the player has a save (their own, per
// profile: saves.js reads through profiles.js scopeKey), the title shows Continue first and focused, with where and
// when they left off ("Chapter 1 · The School of Arms · 12 min ago"), over a darker, cleaner title; Menu under it.
// Without a save the title is as before (tap to begin).
import * as SV from './saves.js';
import { sw } from './session_words.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// "12 min ago", "3 h ago", "yesterday"
export function ago(iso, lang, now = Date.now()) {
  const t = Date.parse(iso); if (!Number.isFinite(t)) return '';
  const m = Math.max(0, Math.round((now - t) / 60000));
  if (m < 1) return sw(lang, 'just_now');
  if (m < 60) return sw(lang, 'min_ago', m);
  const h = Math.round(m / 60); if (h < 24) return sw(lang, 'h_ago', h);
  const d = Math.round(h / 24); return d === 1 ? sw(lang, 'd1_ago') : sw(lang, 'd_ago', d);
}

// the Continue block on the title (ui.js renderTitle): null when there is no save
export function titleContinue(ui, v) {
  const latest = SV.latestSave(); if (!latest || !latest.save || !latest.save.header) return null;
  css();
  v.classList.add('t-has-save');
  const lang = ui.lang, h = latest.save.header;
  const where = ui.saveLine(latest.save) || sw(lang, 'free_roam');
  const box = document.createElement('div'); box.className = 't-go';
  box.innerHTML = `<button type="button" class="t-cont" data-f="title" data-ui="title_continue"><span>${esc(sw(lang, 'continue'))}</span>` +
    `<small><b>${esc(sw(lang, 'last_time'))}</b> ${esc(where)} <i class="t-ago">· ${esc(ago(h.saved_at, lang))}</i></small></button>` +
    `<button type="button" class="t-menu" data-f="title" data-ui="title_menu">${esc(sw(lang, 'menu'))}</button>`;
  v.appendChild(box);
  const [cont, menu] = box.querySelectorAll('button');
  for (const b of [cont, menu]) b.addEventListener('pointerdown', (e) => e.stopPropagation());     // not the title's own tap (to the menu)
  cont.addEventListener('click', (e) => { e.stopPropagation(); ui.continueGame(); });
  menu.addEventListener('click', (e) => { e.stopPropagation(); ui.toMenu(); });
  return { slot: latest.slot, kind: latest.kind, saved_at: h.saved_at };
}

// keys on the title with Continue: up / down move, Enter presses the focused one (Continue first), any other key
// opens the menu as before
export function titleKey(ui, code) {
  if (!ui.layer.querySelector('.t-go')) return false;
  if (['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS'].includes(code)) { ui.move(code === 'ArrowUp' || code === 'KeyW' ? -1 : 1, 'v'); return true; }
  if (code === 'Enter' || code === 'NumpadEnter') { ui.activate(); return true; }
  return false;
}

let cssDone = false;
function css() {
  if (cssDone) return; cssDone = true;
  const s = document.createElement('style'); s.id = 'session-ui-css';
  s.textContent = `
  /* the title with a save: darker (a dark launch), the name higher, Continue first */
  .ui-title.t-has-save { justify-content: flex-start; }
  .ui-title.t-has-save .t-vig { background: radial-gradient(ellipse 80% 70% at 50% 40%, rgba(8, 5, 2, 0.45), rgba(8, 5, 2, 0.35) 55%, rgba(4, 2, 1, 0.8) 100%),
      linear-gradient(rgba(4, 2, 1, 0.6), rgba(4, 2, 1, 0.15) 30%, rgba(4, 2, 1, 0.35) 60%, rgba(4, 2, 1, 0.92)); }
  .ui-title.t-has-save .t-mid { margin-top: 15vh; }
  .ui-title.t-has-save .t-press { display: none; }
  .t-go { position: absolute; left: 0; right: 0; margin: 0 auto; bottom: 13vh; display: flex; flex-direction: column; align-items: center; gap: 8px; width: min(420px, 88vw); animation: urise 1s; }
  .ui-layer .t-cont { width: 100%; min-height: 64px; padding: 10px 22px; border: 1px solid #f3d08a; border-radius: 10px; background: linear-gradient(#e8b85c, #c98f2e); color: #1b1108;
            box-shadow: 0 10px 34px rgba(0, 0, 0, 0.55); cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .t-cont span { font: 600 24px/1.1 var(--disp); letter-spacing: 0.04em; }
  .ui-layer.hi .t-cont span { font-family: var(--deva); font-size: 22px; }
  /* a long mission title wraps to a second line (the time is never cut: "… · 1…") */
  .t-cont small { max-width: 100%; font: 500 13px/1.25 var(--sans); color: rgba(27, 17, 8, 0.82); text-align: center; overflow-wrap: anywhere;
                  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  .t-cont small .t-ago { white-space: nowrap; font-style: normal; }
  .t-cont small b { font-weight: 700; }
  .t-cont.focus { box-shadow: 0 0 0 3px rgba(255, 246, 223, 0.85), 0 0 26px rgba(243, 208, 138, 0.65), 0 10px 34px rgba(0, 0, 0, 0.55); }
  .ui-layer .t-menu { min-width: 150px; min-height: 46px; padding: 8px 22px; border: 1px solid rgba(217, 164, 65, 0.55); border-radius: 10px; background: rgba(14, 10, 6, 0.7); color: var(--u-ink);
            font: 600 16px/1 var(--sans); letter-spacing: 0.06em; cursor: pointer; }
  .ui-layer .t-menu.focus, .ui-layer .t-menu:hover { border-color: var(--u-gold2); box-shadow: 0 0 0 2px rgba(243, 208, 138, 0.5); color: #fff; }
  @media (max-height: 500px) { .ui-title.t-has-save .t-mid { margin-top: 5vh; } .ui-title.t-has-save .t-wheel { display: none; }
    .ui-title.t-has-save .t-name { font-size: clamp(34px, 7vw, 64px); } .ui-title.t-has-save .t-rule { margin: 8px 0 6px; } .ui-title.t-has-save .t-sub { font-size: 17px; }
    .t-go { bottom: 15vh; gap: 6px; } .ui-layer .t-cont { min-height: 56px; padding: 7px 18px; } .t-cont span { font-size: 21px; } .ui-layer .t-menu { min-height: 44px; } }
  `;
  document.head.appendChild(s);
}
