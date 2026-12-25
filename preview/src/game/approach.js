// The plan card (docs/design/18-gta-research.md MS9): before a big mission, two or three ways to do it on one short,
// phone-first card. Each way shows its name, one line of what it changes, its Dharma lean and its prep: a prep mission
// (kind "prep") done in free roam first. A way whose `requires` do not hold yet is locked; the card says what to do
// first, and "Prep first" leaves the mission so the player can go and do it (its P is on the map, in the colour of the hero who does it).
// The data is the mission's own `approaches` (schema: id, title, change, description, dharma, prep_missions, requires);
// a choose objective with params.from "approaches" opens the card (systems.js showBoard), the runner keeps the choice
// (ApproachChosen: the flag "approach", stage branches with approach_is) and adds the way's Dharma (mission.js Choose).
// The card waits until the briefing (a talk or a cutscene) is over.  Keys: 1-3 pick, arrows move, Enter picks.
import { aw } from './approach_words.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// "The Hill Fort: Salt for the Hill Lord" -> "Salt for the Hill Lord" (a prep mission is named after its mission)
export const shortTitle = (s) => { s = String(s || ''); const i = s.indexOf(': '); return i > 0 ? s.slice(i + 2) : s; };
export const lean = (d) => (d > 0 ? 'up' : d < 0 ? 'down' : 'even');
export function dharmaLabel(lang, d) { return `${aw(lang, 'dharma')} ${d > 0 ? '+' + d : d < 0 ? '−' + Math.abs(d) : aw(lang, 'even')}`; }

export class PlanCard {
  constructor(g) { this.g = g; this.el = null; this.objectiveId = null; this.list = []; this.focus = 0; css(); }
  get open() { return !!this.el; }
  get lang() { return this.g.hud.lang; }

  // the ways of the running mission, as the card shows them
  ways() {
    const g = this.g, c = g.runner && g.runner.ctx; if (!c) return [];
    return (c.def.approaches || []).map((a, i) => {
      const preps = (a.prep_missions || []).map((id) => ({ id, title: this.prepTitle(id), done: c.log.isPassed(id) }));
      const ok = (a.requires || []).every((r) => c.eval(r));
      // a way for him: what is asked besides the prep holds (the plan he made on the scouting, his side); a prep he can do: it is open now
      const his = (a.requires || []).every((r) => r.type === 'mission_passed' || c.eval(r));
      for (const p of preps) p.open = !p.done && his && this.prepOpen(p.id);
      return { his, id: a.id, n: i + 1, title: c.text(a.title), change: c.text(a.change || a.description || ''), dharma: typeof a.dharma === 'number' ? a.dharma : 0, ok, preps };
    });
  }
  prepDef(id) { const g = this.g; return (g.runner.missions && g.runner.missions[id]) || (g.campaign && g.campaign.meta && g.campaign.meta(id)) || null; }
  // is its P on the map now (campaign.js openChain)
  prepOpen(id) { const c = this.g.runner.ctx, d = this.prepDef(id); return !!d && ((d.availability && d.availability.requires) || []).every((r) => c.eval(r)); }
  // what he can do first: the card named the prep of the plan he had not made, and there was no P for it on the map
  needs() { return this.list.filter((w) => !w.ok).flatMap((w) => w.preps.filter((p) => p.open)); }
  prepTitle(id) {
    const def = this.prepDef(id), g = this.g;
    return def && def.title ? shortTitle(g.text(def.title)) : '';
  }

  // open the card for a board of systems.js; false while the briefing still plays (the caller asks again next frame)
  show(board) {
    const g = this.g;
    if (this.el && this.objectiveId === board.objectiveId) return true;
    // (a scene that is still to begin counts too: the stage opens in the dark, and the card lay over Nakula's council before he had said a word)
    const D = g.runner.dialogue; if (g.choice || g.cine || (g.sys && g.sys.dark) || (D && (D.current || D.queue.length))) return false;
    this.close();
    this.objectiveId = board.objectiveId; this.list = this.ways();
    this.focus = Math.max(0, this.list.findIndex((w) => w.ok));
    this.render();
    g.bus.emit('PlanCardShown', { objectiveId: board.objectiveId, ways: this.list.map((w) => ({ id: w.id, ok: w.ok })) });
    return true;
  }
  render() {
    const g = this.g, lang = this.lang, c = g.runner.ctx;
    const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const wrap = document.createElement('div'); wrap.className = 'pc-wrap on'; wrap.dataset.ui = 'plan_card';
    const need = this.needs();
    wrap.innerHTML = `<div class="pc" role="dialog"><small class="pc-k">${esc(aw(lang, 'head'))}</small><h2>${esc(c ? g.text(c.def.title) : '')}</h2>` +
      `<div class="pc-row n${this.list.length}">${this.list.map((w, i) => this.wayHtml(w, i, touch)).join('')}</div>` +
      (need.length ? `<div class="pc-foot" data-ui="plan_foot"><span>${need[0].title ? `<b>${esc(aw(lang, 'do_first'))}</b> ${esc(need[0].title)}${lang === 'hi' ? '।' : '.'}` : `<b>${esc(aw(lang, 'prep_do'))}</b>`} ${esc(aw(lang, 'find'))}</span>` +
        `<button type="button" class="pc-prep-btn" data-ui="plan_prep">${esc(aw(lang, 'prep_first'))}</button></div>` : '') +
      `</div>`;
    for (const b of wrap.querySelectorAll('.pc-way')) b.addEventListener('click', (e) => { e.stopPropagation(); this.pick(b.dataset.way); });
    const pb = wrap.querySelector('.pc-prep-btn'); if (pb) pb.addEventListener('click', (e) => { e.stopPropagation(); this.prepFirst(); });
    wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    g.hud.root.appendChild(wrap); this.el = wrap;
    if (g.hud.card) { g.hud.card.classList.remove('on'); g.hud.cardLeft = 0; }      // the start card gives way to the plan
  }
  wayHtml(w, i, touch) {
    const lang = this.lang;
    // (what is to be done first stands once, in the line below; a locked way says only that it is locked)
    const prep = !w.ok ? `<i class="pc-prep need"><u></u>${esc(aw(lang, 'locked'))}</i>` : w.preps.length ? `<i class="pc-prep ok">✓ ${esc(aw(lang, 'prep_done'))}</i>` : '';
    return `<button type="button" class="pc-way${w.ok ? '' : ' locked'}${i === this.focus ? ' focus' : ''}" data-way="${esc(w.id)}" data-ui="plan_way" data-ok="${w.ok ? 1 : 0}">` +
      `<span class="pc-t">${touch ? '' : `<kbd>${w.n}</kbd>`}<b>${esc(w.title)}</b></span>` +
      `<span class="pc-c">${esc(w.change)}</span>` +
      `<span class="pc-tags"><i class="pc-dh ${lean(w.dharma)}" data-dharma="${w.dharma}">${esc(dharmaLabel(lang, w.dharma))}</i>${prep}</span></button>`;
  }
  // a locked way is not taken: the card shakes it and points at its prep
  pick(id) {
    const w = this.list.find((x) => x.id === id); if (!w || !this.el) return false;
    if (!w.ok) {
      const b = this.el.querySelector(`.pc-way[data-way="${id}"]`); if (b) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
      const f = this.el.querySelector('.pc-foot'); if (f) { f.classList.remove('flash'); void f.offsetWidth; f.classList.add('flash'); }
      this.g.hud.toast(aw(this.lang, w.preps.some((p) => p.open) ? 'prep_do' : 'not_yours'), 2);
      return false;
    }
    this.close();
    this.g.sys.pickApproach(id);
    return true;
  }
  // leave the mission to do the prep in free roam (the giver's blip stays; the mission is offered again there)
  prepFirst() {
    const g = this.g, r = g.runner; if (!r.ctx) return false;
    // the Next line, the Next card and the gold marker go to the prep the card named (campaign.js next)
    const need = this.needs(); if (g.campaign && need[0]) g.campaign.prefer = need[0].id;
    this.close();
    r.dialogue.stopAll(); r.quit();
    g.hud.toast(aw(this.lang, 'find'), 4);
    return true;
  }
  move(d) {
    if (!this.el || !this.list.length) return;
    this.focus = (this.focus + d + this.list.length) % this.list.length;
    this.el.querySelectorAll('.pc-way').forEach((b, i) => b.classList.toggle('focus', i === this.focus));
  }
  // keys while the card is open: true when used
  key(code) {
    if (!this.el) return false;
    if (/^Digit[1-9]$/.test(code) || /^Numpad[1-9]$/.test(code)) { const w = this.list[Number(code.slice(-1)) - 1]; if (w) this.pick(w.id); return true; }
    if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowUp' || code === 'KeyW') { this.move(-1); return true; }
    if (code === 'ArrowRight' || code === 'KeyD' || code === 'ArrowDown' || code === 'KeyS') { this.move(1); return true; }
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') { const w = this.list[this.focus]; if (w) this.pick(w.id); return true; }
    if (code === 'KeyP' && this.el.querySelector('.pc-prep-btn')) { this.prepFirst(); return true; }
    return false;
  }
  close() { if (this.el) { this.el.remove(); this.el = null; } this.objectiveId = null; }

  testApi() {
    return {
      open: () => this.open,
      ways: () => (this.open ? this.list : this.ways()).map((w) => ({ ...w, preps: w.preps.map((p) => ({ ...p })) })),
      pick: (id) => this.pick(id),
      prepFirst: () => this.prepFirst(),
      key: (code) => this.key(code),
      focus: () => this.focus,
      // what is on screen: the ways' boxes (overlap checks), the words, key hints shown
      dom: () => {
        if (!this.el) return null;
        const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
        const box = this.el.querySelector('.pc');
        return { box: r(box), title: box.querySelector('h2')?.textContent || '', head: box.querySelector('.pc-k')?.textContent || '',
          ways: [...this.el.querySelectorAll('.pc-way')].map((b) => ({ id: b.dataset.way, ok: b.dataset.ok === '1', rect: r(b), title: b.querySelector('b')?.textContent || '',
            change: b.querySelector('.pc-c')?.textContent || '', dharma: b.querySelector('.pc-dh')?.textContent || '', prep: b.querySelector('.pc-prep')?.textContent || '',
            kbd: !!b.querySelector('kbd'), clipped: [...b.querySelectorAll('.pc-c, b, .pc-dh, .pc-prep')].some((x) => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1) })),
          foot: this.el.querySelector('.pc-foot')?.textContent || null, prepBtn: !!this.el.querySelector('.pc-prep-btn'),
          view: { w: innerWidth, h: innerHeight } };
      },
    };
  }
}

let cssDone = false;
function css() {
  if (cssDone || typeof document === 'undefined') return; cssDone = true;
  const s = document.createElement('style'); s.id = 'plan-card-css';
  s.textContent = `
  /* the plan card: lamp-black, gold line, the ways side by side (the look of the mission start card) */
  body:has(.pc-wrap.on) #hero-ui, body:has(.pc-wrap.on) .ui-pausebtn, body:has(.pc-wrap.on) #run, body:has(.pc-wrap.on) :is(.g-feed, #minimap, .g-prompt, .g-top, #labels, .g-dharma) { visibility: hidden; }
  .pc-wrap { position: fixed; inset: 0; z-index: 6; display: flex; align-items: center; justify-content: center; pointer-events: auto;
             background: radial-gradient(ellipse at center, rgba(14, 9, 4, 0.45), rgba(6, 4, 2, 0.82)); }
  .pc { width: min(780px, 96vw); max-height: 96vh; overflow: auto; padding: 14px 16px 12px; box-sizing: border-box; background: rgba(14, 10, 6, 0.9);
        border: 1px solid rgba(217, 164, 65, 0.55); border-radius: 10px; box-shadow: 0 22px 64px rgba(0, 0, 0, 0.6); color: var(--u-ink, #f3ead8);
        font-family: var(--sans, system-ui, sans-serif); text-align: center; animation: pcin 0.4s cubic-bezier(0.2, 0.8, 0.2, 1); }
  @keyframes pcin { from { opacity: 0; transform: translateY(14px) scale(0.98); } to { opacity: 1; transform: none; } }
  #game-ui.hi .pc { font-family: var(--deva), var(--sans, sans-serif); }
  .pc-k { display: block; font-size: 11px; font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase; color: var(--u-gold2, #e0ad4f); }
  #game-ui.hi .pc-k { letter-spacing: 0.04em; font-size: 13px; }
  .pc h2 { margin: 4px 0 10px; font: 400 24px/1.15 var(--disp, serif); color: #fff; }
  #game-ui.hi .pc h2 { font-family: var(--deva); font-weight: 600; }
  .pc-row { display: flex; gap: 10px; justify-content: center; }
  .pc-way { flex: 1 1 0; min-width: 0; max-width: 250px; min-height: 132px; padding: 10px 11px 9px; box-sizing: border-box; display: flex; flex-direction: column; align-items: stretch; gap: 6px;
            text-align: left; cursor: pointer; border-radius: 8px; border: 1px solid rgba(217, 164, 65, 0.4); background: linear-gradient(rgba(42, 30, 16, 0.92), rgba(24, 17, 9, 0.92));
            color: inherit; font: inherit; transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s; }
  .pc-way:hover, .pc-way.focus { border-color: #f3d08a; box-shadow: 0 0 0 2px rgba(243, 208, 138, 0.45), 0 8px 24px rgba(0, 0, 0, 0.45); transform: translateY(-2px); }
  .pc-way.locked { cursor: default; background: rgba(20, 15, 9, 0.85); border-style: dashed; border-color: rgba(217, 164, 65, 0.3); }
  .pc-way.locked .pc-t b, .pc-way.locked .pc-c { opacity: 0.6; }
  .pc-way.shake { animation: pcshake 0.35s; }
  @keyframes pcshake { 0%, 100% { transform: none; } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  .pc-t { display: flex; align-items: center; gap: 7px; }
  .pc-t b { font: 600 17px/1.15 var(--sans, sans-serif); color: #fff; overflow-wrap: anywhere; }
  .pc-t kbd { flex: none; min-width: 20px; height: 20px; border-radius: 4px; border: 1px solid rgba(243, 208, 138, 0.7); font: 700 12px/18px var(--sans, sans-serif); text-align: center; color: #f3d08a; }
  .pc-c { font-size: 14px; line-height: 1.3; color: var(--u-dim, #d8c9aa); overflow-wrap: anywhere; }
  .pc-tags { margin-top: auto; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
  .pc-tags i { font-style: normal; font-size: 12px; font-weight: 600; line-height: 1.2; padding: 2px 8px; border-radius: 999px; max-width: 100%; box-sizing: border-box; overflow-wrap: anywhere; }
  .pc-dh.up { background: rgba(120, 190, 110, 0.16); border: 1px solid rgba(140, 210, 120, 0.55); color: #bfe6a8; }
  .pc-dh.down { background: rgba(220, 90, 60, 0.16); border: 1px solid rgba(230, 110, 80, 0.55); color: #ffb39e; }
  .pc-dh.even { background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.25); color: #e8dcc2; }
  .pc-prep.ok { background: rgba(224, 173, 79, 0.12); border: 1px solid rgba(224, 173, 79, 0.45); color: #f3d08a; }
  .pc-prep.need { display: inline-flex; align-items: flex-start; gap: 6px; background: rgba(255, 255, 255, 0.05); border: 1px dashed rgba(243, 208, 138, 0.55); color: #f3d08a; border-radius: 7px; }
  .pc-prep.need u { flex: none; position: relative; width: 9px; height: 7px; margin-top: 5px; border-radius: 2px; background: #f3d08a; }
  .pc-prep.need u::before { content: ""; position: absolute; left: 1px; top: -5px; width: 5px; height: 5px; border: 1.5px solid #f3d08a; border-bottom: 0; border-radius: 4px 4px 0 0; }
  .pc-foot { display: flex; align-items: center; justify-content: center; gap: 12px; margin-top: 10px; font-size: 13px; color: var(--u-dim, #d8c9aa); }
  .pc-foot b { color: #f3d08a; font-weight: 700; }
  .pc-foot.flash { animation: pcflash 0.8s; }
  @keyframes pcflash { 0%, 100% { color: var(--u-dim, #d8c9aa); } 30% { color: #fff; } }
  .pc-prep-btn { flex: none; min-height: 40px; padding: 6px 16px; border-radius: 8px; border: 1px solid rgba(217, 164, 65, 0.6); background: rgba(14, 10, 6, 0.8);
                 color: #f3d08a; font: 600 14px/1 var(--sans, sans-serif); cursor: pointer; }
  .pc-prep-btn:hover { border-color: #f3d08a; color: #fff; }
  @media (max-height: 500px) {
    .pc { padding: 9px 12px 8px; } .pc h2 { font-size: 19px; margin: 2px 0 7px; } .pc-k { font-size: 10px; }
    .pc-row { gap: 8px; } .pc-way { min-height: 0; padding: 8px 9px 7px; gap: 4px; } .pc-t b { font-size: 15px; } .pc-c { font-size: 13px; }
    .pc-tags i { font-size: 11px; } .pc-foot { margin-top: 7px; font-size: 12px; gap: 8px; } .pc-prep-btn { min-height: 44px; padding: 4px 12px; font-size: 13px; }
  }
  @media (max-width: 520px) { .pc-row { flex-direction: column; } .pc-way { max-width: none; min-height: 0; } }
  `;
  document.head.appendChild(s);
}
