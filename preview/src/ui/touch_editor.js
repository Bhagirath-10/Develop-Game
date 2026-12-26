// The touch layout editor (doc 18 HUD3; Settings > Touch layout > Edit), like AC Mirage on the iPhone: the action
// buttons of one set (On foot, Fight, Bow, Sneak, Horse, Chariot) where they are in play; drag one to move it, tap
// it for its size (80-140 %) and opacity (30-100 %); Reset puts the set back; Done closes.  A drop where the button
// does not fit (off the safe area, on the top row, the radar's column, the info at the top left, another button) goes
// back with "No room there".  Every change is kept at once for the player (touch_layout.js, profiles.js).
import { W } from '../game/player/words.js';
import { ICON } from './controls.js';
import { hmw } from './hudmode_words.js';
import { SETS, SET_ORDER, K_MIN, K_MAX, O_MIN, O_MAX, geometry, placeSet, recOf, setButton, resetSet, isCustom, fits, fromScreen, sizeOf } from './touch_layout.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k] || ''}</svg>`;
const CSS = `
#te { position: fixed; inset: 0; z-index: 9; background: radial-gradient(ellipse at 60% 60%, rgba(40, 30, 18, 0.985), rgba(8, 6, 4, 0.99)); font-family: var(--sans, system-ui, sans-serif); color: var(--hud-ink, #f6eedd); touch-action: none; user-select: none; -webkit-user-select: none; }
#te.hi { font-family: var(--deva, "Noto Sans Devanagari", sans-serif); }
#te .te-keep { position: absolute; background: repeating-linear-gradient(45deg, rgba(255,244,222,0.07) 0 6px, transparent 6px 14px); border: 1px dashed rgba(255,244,222,0.18); box-sizing: border-box; pointer-events: none; }
#te .te-bar { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; padding: 0 6px; }
#te .te-bar b { min-width: 104px; text-align: center; font-size: 16px; font-weight: 600; }
#te button.te-b { min-width: 44px; min-height: 44px; padding: 0 14px; border-radius: 22px; border: 1px solid rgba(227,173,74,0.6); background: rgba(14,11,8,0.85); color: inherit; font: 600 14px/1 inherit; cursor: pointer; }
#te button.te-b.arr { padding: 0; width: 44px; font-size: 20px; }
#te button.te-b.gold { background: #e3ad4a; color: #1b140d; border-color: #e3ad4a; }
#te button.te-b:disabled { opacity: 0.4; }
#te .te-help { position: absolute; left: 50%; transform: translateX(-50%); font-size: 14px; color: var(--hud-dim, #c9bb9a); white-space: nowrap; text-shadow: 0 1px 2px #000; pointer-events: none; }
#te.hi .te-help { font-size: 16px; line-height: 1.4; }
#te .te-btn { position: absolute; transform: translate(-50%, -50%); width: var(--s); height: var(--s); border-radius: 50%; border: 1px solid rgba(255,244,222,0.4); background: rgba(14,11,8,0.6);
  display: flex; flex-direction: column; align-items: center; justify-content: center; font: 600 10px/1.05 inherit; color: inherit; padding: 0; box-sizing: border-box; cursor: grab; touch-action: none; opacity: var(--o, 0.72); }
#te .te-btn svg { width: 42%; height: 42%; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
#te .te-btn span { max-width: 90%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#te.hi .te-btn { font-size: 12px; }
#te .te-btn.sel { border: 2px solid #e3ad4a; box-shadow: 0 0 0 3px rgba(227,173,74,0.3); }
#te .te-btn.drag { cursor: grabbing; border-color: #fff; }
#te .te-btn.bad { border-color: #e2553a; box-shadow: 0 0 0 3px rgba(226,85,58,0.45); }
#te .te-panel { position: absolute; top: 50%; transform: translateY(-50%); width: 260px; box-sizing: border-box; padding: 10px 14px; border-radius: 8px; background: rgba(14,11,8,0.92); border: 1px solid rgba(255,244,222,0.22); display: none; }
#te .te-panel.on { display: block; }
#te .te-panel h4 { margin: 0 0 6px; font-size: 14px; color: #e3ad4a; }
#te .te-panel label { display: flex; align-items: center; gap: 8px; min-height: 44px; font-size: 14px; }
#te.hi .te-panel label { font-size: 16px; }
#te .te-panel label span { width: 64px; flex: none; } #te .te-panel label b { width: 44px; text-align: right; font-weight: 600; }
#te .te-panel input { flex: 1; min-width: 0; height: 32px; accent-color: #e3ad4a; }
#te .te-msg { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 6px 14px; border-radius: 8px; background: rgba(110,24,12,0.9); font-size: 14px; display: none; pointer-events: none; }
#te .te-msg.on { display: block; }
`;
let open = null;

// o: { lang, onClose, set }   returns { close, el, state() }
export function openTouchEditor(o = {}) {
  if (open) return open;
  if (!document.getElementById('te-css')) { const st = document.createElement('style'); st.id = 'te-css'; st.textContent = CSS; document.head.appendChild(st); }
  const lang = o.lang === 'hi' ? 'hi' : 'en';
  const t = (k) => hmw(lang, k);
  const w = (k) => (W[lang] && W[lang][k]) || W.en[k] || k;
  const root = document.createElement('div'); root.id = 'te'; root.className = lang; root.dataset.ui = 'touch_editor';
  document.body.appendChild(root);
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:var(--safe-t,0px) var(--safe-r,0px) var(--safe-b,0px) var(--safe-l,0px)';
  root.appendChild(probe);
  let set = SET_ORDER.includes(o.set) ? o.set : 'foot', sel = null, G = null, P = {};
  const keepBox = document.createElement('div'); root.appendChild(keepBox);
  const bar = document.createElement('div'); bar.className = 'te-bar'; root.appendChild(bar);
  bar.innerHTML = `<button type="button" class="te-b arr" data-ui="te_prev">‹</button><b data-ui="te_set"></b><button type="button" class="te-b arr" data-ui="te_next">›</button>` +
    `<button type="button" class="te-b" data-ui="te_reset">${esc(t('ed_reset'))}</button><button type="button" class="te-b gold" data-ui="te_done">${esc(t('ed_done'))}</button>`;
  const help = document.createElement('div'); help.className = 'te-help'; help.textContent = t('ed_help'); root.appendChild(help);
  const layer = document.createElement('div'); root.appendChild(layer);
  const panel = document.createElement('div'); panel.className = 'te-panel'; root.appendChild(panel);
  panel.innerHTML = `<h4></h4><label><span>${esc(t('ed_size'))}</span><input type="range" min="${K_MIN * 100}" max="${K_MAX * 100}" step="5" data-ui="te_size"><b></b></label>` +
    `<label><span>${esc(t('ed_see'))}</span><input type="range" min="${O_MIN * 100}" max="${O_MAX * 100}" step="5" data-ui="te_opacity"><b></b></label>`;
  const msg = document.createElement('div'); msg.className = 'te-msg'; msg.textContent = t('ed_no'); root.appendChild(msg);
  const [sizeIn, opIn] = panel.querySelectorAll('input');
  let msgT = 0;

  const geo = () => {
    const cs = getComputedStyle(document.documentElement), ps = getComputedStyle(probe), px = (v) => Math.max(0, Math.round(parseFloat(v) || 0));
    const sa = { t: px(ps.paddingTop), r: px(ps.paddingRight), b: px(ps.paddingBottom), l: px(ps.paddingLeft) };
    return geometry({ W: innerWidth, H: innerHeight, sa, hud: parseFloat(cs.getPropertyValue('--hud')) || 1, ts: parseFloat(cs.getPropertyValue('--touch-scale')) || 1, touch: true, compass: document.body.classList.contains('hm-compass') });
  };
  const globalOp = () => Math.max(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--touch-op')) || 0.6, 0.72);
  const draw = () => {
    G = geo();
    bar.style.top = (G.MT + 2) + 'px'; help.style.top = (G.MT + 52) + 'px';
    // the kept places, and the phone's notch and round corners (the safe area's edges)
    const sa = G.sa, edges = [];
    if (sa.l) edges.push({ l: 0, t: 0, r: sa.l, b: G.H }); if (sa.r) edges.push({ l: G.W - sa.r, t: 0, r: G.W, b: G.H });
    if (sa.t) edges.push({ l: 0, t: 0, r: G.W, b: sa.t }); if (sa.b) edges.push({ l: 0, t: G.H - sa.b, r: G.W, b: G.H });
    keepBox.innerHTML = G.keep.concat(edges).map((q) => `<i class="te-keep" style="left:${q.l}px;top:${q.t}px;width:${q.r - q.l}px;height:${q.b - q.t}px"></i>`).join('');
    bar.querySelector('b').textContent = t('set_' + set);
    bar.querySelector('[data-ui="te_reset"]').disabled = !isCustom(set);
    const names = SETS[set].map((b) => b[0]);
    P = placeSet(G, set, names);
    layer.innerHTML = '';
    for (const [n, ic, word] of SETS[set]) {
      const p = P[n]; const b = document.createElement('div'); b.className = 'te-btn' + (n === sel ? ' sel' : ''); b.dataset.ui = 'te_btn_' + n; b.dataset.n = n;
      b.innerHTML = `${svg(ic)}<span>${esc(n === 'context' ? hmw(lang, 'use') : w(word))}</span>`;
      b.style.left = p.x + 'px'; b.style.top = p.y + 'px'; b.style.setProperty('--s', p.s + 'px'); b.style.setProperty('--o', String(p.o ?? globalOp()));
      layer.appendChild(b); bind(b, n);
    }
    showPanel();
  };
  const showPanel = () => {
    if (!sel || !P[sel]) { panel.classList.remove('on'); return; }
    const rec = recOf(set, sel); const p = P[sel];
    const word = SETS[set].find((b) => b[0] === sel);
    panel.querySelector('h4').textContent = sel === 'context' ? hmw(lang, 'use') : w(word[2]);
    sizeIn.value = Math.round((rec.k || 1) * 100); opIn.value = Math.round((rec.o ?? globalOp()) * 100);
    const [sb, ob] = panel.querySelectorAll('b'); sb.textContent = sizeIn.value + '%'; ob.textContent = opIn.value + '%';
    // at the far edge of the other side of the screen: never over the button it is about (it reached past the middle and lay
    // on the inner buttons of a small phone); narrower where the room is short
    const right = p.x > G.W / 2, room = (right ? p.x - p.s / 2 - G.ML : G.W - G.MR - p.x - p.s / 2) - 12;
    panel.style.width = Math.max(180, Math.min(260, Math.round(room))) + 'px';
    panel.style.left = right ? G.ML + 'px' : ''; panel.style.right = right ? '' : G.MR + 'px';
    panel.classList.add('on');
  };
  const no = (b) => { b.classList.add('bad'); msg.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(() => { msg.classList.remove('on'); draw(); }, 900); };
  // the others of the set as placed now (for the fit check)
  const others = (n) => Object.entries(P).filter(([k]) => k !== n).map(([, p]) => p);
  const keepRec = (n, x, y, k, op) => { const r = recOf(set, n); setButton(set, n, fromScreen(G, x, y, k ?? r.k, op === undefined ? r.o : op)); };
  function bind(b, n) {
    let d = null;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { b.setPointerCapture(e.pointerId); } catch { /* */ }
      d = { id: e.pointerId, x0: e.clientX, y0: e.clientY, px: P[n].x, py: P[n].y, moved: false };
    });
    b.addEventListener('pointermove', (e) => {
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
      if (!d.moved && Math.hypot(dx, dy) < 6) return;
      d.moved = true; b.classList.add('drag'); panel.classList.remove('on');       // (out of the way while it moves; back on the far side when he lets go)
      const x = d.px + dx, y = d.py + dy; b.style.left = x + 'px'; b.style.top = y + 'px';
      b.classList.toggle('bad', !fits(G, { x, y, s: P[n].s }, others(n)));
    });
    const up = (e) => {
      if (!d || d.id !== e.pointerId) return;
      const dd = d; d = null; b.classList.remove('drag');
      if (!dd.moved) { sel = n; draw(); return; }
      const x = dd.px + e.clientX - dd.x0, y = dd.py + e.clientY - dd.y0;
      sel = n;
      if (!fits(G, { x, y, s: P[n].s }, others(n))) { no(b); return; }
      keepRec(n, x, y); draw();
    };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', (e) => { if (d && d.id === e.pointerId) { d = null; draw(); } });
  }
  sizeIn.addEventListener('input', () => {
    if (!sel) return; const k = Number(sizeIn.value) / 100; const p = P[sel];
    // a bigger button must still fit where it is
    const s = sizeOf(G, sel, k);
    if (!fits(G, { x: p.x, y: p.y, s }, others(sel))) { sizeIn.value = Math.round((recOf(set, sel).k || 1) * 100); no(layer.querySelector(`[data-n="${sel}"]`)); return; }
    keepRec(sel, p.x, p.y, k); draw();
  });
  opIn.addEventListener('input', () => { if (!sel) return; const p = P[sel]; keepRec(sel, p.x, p.y, undefined, Number(opIn.value) / 100); draw(); });
  const step = (dv) => { set = SET_ORDER[(SET_ORDER.indexOf(set) + dv + SET_ORDER.length) % SET_ORDER.length]; sel = null; draw(); };
  bar.querySelector('[data-ui="te_prev"]').addEventListener('click', () => step(-1));
  bar.querySelector('[data-ui="te_next"]').addEventListener('click', () => step(1));
  bar.querySelector('[data-ui="te_reset"]').addEventListener('click', () => { resetSet(set); sel = null; draw(); });
  bar.querySelector('[data-ui="te_done"]').addEventListener('click', () => close());
  // a tap on the empty screen: nothing chosen
  root.addEventListener('pointerdown', (e) => { if (e.target === root || e.target === layer) { sel = null; draw(); } });
  const onResize = () => draw();
  addEventListener('resize', onResize);
  function close() {
    if (!open) return; open = null;
    removeEventListener('resize', onResize); clearTimeout(msgT);
    root.remove();
    o.onClose && o.onClose();
  }
  draw();
  open = { close, el: root, state: () => ({ set, sel, places: Object.fromEntries(Object.entries(P).map(([k, p]) => [k, { x: Math.round(p.x), y: Math.round(p.y), s: p.s, o: p.o }])) }), setSet: (s) => { if (SET_ORDER.includes(s)) { set = s; sel = null; draw(); } } };
  return open;
}
export const touchEditor = () => open;
