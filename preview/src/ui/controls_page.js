// The Controls page of the pause menu (doc 11 C12): every binding of the hero for keyboard and mouse, gamepad and
// touch, by context, in English and Hindi (src/game/player/words.js).  The column of the device in use is lit.
import { W, CONTROLS, BIND_HI } from '../game/player/words.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CSS = `
.cp { overflow: auto; max-height: 100%; padding: 4px 8px 24px; }
.cp p { color: var(--u-dim, #b9a888); font-size: 14px; max-width: 900px; margin: 4px 0 12px; line-height: 1.45; }
.cp h4 { margin: 14px 0 4px; color: var(--u-gold, #e0ad4f); font-size: 13px; letter-spacing: 0.1em; text-transform: uppercase; }
.cp table { border-collapse: collapse; width: 100%; max-width: 980px; font-size: 14px; }
.cp th { text-align: left; font-weight: 600; color: var(--u-dim, #b9a888); font-size: 12px; padding: 4px 8px; border-bottom: 1px solid var(--u-line, rgba(217,164,65,0.32)); }
.cp td { padding: 5px 8px; border-bottom: 1px solid rgba(255,255,255,0.06); vertical-align: top; }
.cp td:first-child { color: #fff3cf; width: 22%; }
.cp .lit { color: #fff; background: rgba(217,164,65,0.12); }
.cp th.lit { color: var(--u-gold2, #f3d08a); background: rgba(217,164,65,0.12); }
@media (max-width: 700px) { .cp table { font-size: 12px; } .cp td, .cp th { padding: 4px 5px; } }
`;
export function buildControlsPage(body, lang, device) {
  if (!document.getElementById('cp-css')) { const st = document.createElement('style'); st.id = 'cp-css'; st.textContent = CSS; document.head.appendChild(st); }
  const t = (k) => (W[lang] && W[lang][k]) || W.en[k] || k;
  const b = (x) => (lang === 'hi' ? BIND_HI[x] || x : x);
  const col = device === 'touch' ? 3 : device === 'pad' ? 2 : 1;
  body.classList.add('cp-body');
  const lit = (i) => (i === col ? ' class="lit"' : '');
  let html = `<div class="cp" data-ui="controls_page"><p>${esc(t('c_note'))}</p>`;
  // a phone shows its own column only (no key letters on a touch screen, a third of the words)
  const cols = col === 3 ? [3] : [1, 2, 3];
  const head = ['', 'c_keys', 'c_pad', 'c_touch'];
  for (const [ctx, rows] of CONTROLS) {
    html += `<h4>${esc(t(ctx))}</h4><table><tr><th>${esc(t('c_action'))}</th>${cols.map((i) => `<th${lit(i)}>${esc(t(head[i]))}</th>`).join('')}</tr>`;
    for (const r of rows) html += `<tr><td>${esc(t(r[0]))}</td>${cols.map((i) => `<td${lit(i)}>${esc(b(r[i]))}</td>`).join('')}</tr>`;
    html += '</table>';
  }
  body.innerHTML = html + '</div>';
}
