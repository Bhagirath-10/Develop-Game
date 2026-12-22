// Kirti, the compendium page (docs/design/18-gta-research.md MS6): a panel of the menus beside the Journey and the
// Chronicle (opened from both), and a small feed line "Kirti 13%" in play each time Kirti goes up a whole percent.
//  - The page: the Kirti ring, then the ten groups, each with its count ("3 of 27"), a thin bar and one line; a tap on a
//    group that lists things (tales, stones, animals and high places, mounts, weapons, people, rumours) opens its
//    entries, each with one short line of lore (things not found yet show only "Not found yet"; people not met show
//    no name).  Back goes to the groups first.
//  - The numbers are game/kirti.js's, from the running game (pause) or from the player's latest save (the title's
//    Journey): the save belongs to the active player profile, so each player has his own Kirti.
// Phone first: one column of groups on a narrow screen, two from 600 px; a phone held sideways (360 px high) scrolls.
import { kirtiOf, srcOfGame, srcOfSave, KirtiTrack, GROUPS } from '../game/kirti.js';
import { KW, kw, PEOPLE, STAR_LORE, WILD, MOUNTS, ARMS, TALE_LORE, RUMOUR_LORE } from './kirti_words.js';
import { nakName } from '../game/curio_words.js';
import { mwOf } from '../game/mystery_words.js';
import { RUMOUR_SHORT, coinSvg } from './medals_words.js';
import { srcFromSave, emptySrc } from './journey.js';
import { PW } from './profile_words.js';
import * as SV from './saves.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const CHECK_S = 2;                     // Kirti is worked out again this often in play (for the toast)
const LISTS = new Set(['tales', 'stones', 'wild', 'horses', 'weapons', 'people', 'rumours', 'strange']);
// the panel's title word (ui.js renderPanel looks a panel's id up in the words of the menus)
for (const l of ['en', 'hi']) if (PW[l] && !PW[l].kirti) PW[l].kirti = KW[l].kirti;

export class KirtiUi {
  constructor(u) {
    this.u = u; this.track = null; this.acc = 0; this.ext = -1; this.log = []; this.last = null; this.open = null;
    const upd = u.update.bind(u);
    u.update = (dt) => { this.tick(dt); return upd(dt); };
    css();
  }
  get lang() { return this.u.lang === 'hi' ? 'hi' : 'en'; }
  w(k, o) { return kw(this.lang, k, o); }
  listen(g) { this.track = new KirtiTrack(g); }

  // ---------------------------------------------------------------- the numbers now (in a game, or the latest save)
  inGame() { const m = this.u.mode; return (m === 'pause' || m === 'play') && !!this.u.game; }
  now() {
    const D = this.u.data; if (!D) return null;
    if (this.inGame()) return kirtiOf(D, srcOfGame(this.u.game));
    const l = SV.latestSave();
    return kirtiOf(D, l ? srcOfSave(l.save, srcFromSave(l.save)) : { ...emptySrc(), rumours: {} });
  }

  // ---------------------------------------------------------------- in play: note what is ridden and owned; the toast
  tick(dt) {
    const u = this.u, g = u.game, T = this.track; if (!g || !T || u.mode !== 'play' || u.restoring || !u.data) return;
    T.tick(dt);
    this.acc += dt; if (this.acc < CHECK_S) return; this.acc = 0;
    T.sync();
    const K = kirtiOf(u.data, srcOfGame(g)); this.last = K;
    const top = T.top();
    // a save just loaded or a new game (the flag changed under us): no toast this time; a game without a told percent
    // yet starts from what it has now
    const loaded = this.ext !== T.loads; this.ext = T.loads;
    if (top == null) { T.setTop(K.whole); return; }
    if (loaded || K.whole <= top) return;
    T.setTop(K.whole);
    this.log.push({ t: 'up', from: top, to: K.whole });
    if (u.direct && navigator.webdriver && u.P.get('kirti') !== '1') return;      // the older tests play undisturbed
    g.hud.consequence(`<i class="kt-mark"></i>${esc(kw(g.hud.lang === 'hi' ? 'hi' : 'en', 'toast', { n: K.whole }))}`, 'kirti', 4, 'kirti');
  }

  // ---------------------------------------------------------------- beside the Journey and the Chronicle
  link(parent, cls, ui) {
    const K = this.now(); if (!K) return null;
    const b = el('button', cls, parent, `<span class="kt-ring sm" style="--p:${K.pct}"></span><span>${esc(this.w('kirti'))}</span><b data-ui="${ui}_pct">${K.whole}%</b><i>›</i>`);
    b.type = 'button'; b.dataset.f = 'p'; b.dataset.ui = ui;
    b.addEventListener('click', () => this.u.push('kirti'));
    return b;
  }
  journeyButton(aside) { return this.link(aside, 'jy-chron kt-link', 'journey_kirti'); }
  chronicleCard(grid) { const s = el('section', 'cr-card kt-cr', grid); this.link(s, 'jy-chron kt-link', 'chronicle_kirti'); return s; }

  // ---------------------------------------------------------------- the page (a panel of ui.js)
  build(body, res) {
    body.classList.add('kt');
    const K = this.now(); if (!K) { body.textContent = '…'; return; }
    this.shown = K; this.open = null;
    const draw = () => (this.open ? this.drawList(body, res, K, this.open) : this.drawGroups(body, res, K));
    res.innerBack = () => { if (!this.open) return false; const id = this.open; this.open = null; draw(); const b = body.querySelector(`[data-ui="kirti_g_${id}"]`); if (b) this.u.focusEl(b); return true; };
    this.redraw = draw;
    draw();
  }
  count(g) { return this.w('of', { a: g.done, b: g.total }); }
  drawGroups(body, res, K) {
    body.innerHTML = '';
    res.grid = true; res.focusFirst = null;
    el('div', 'kt-head', body, `<span class="kt-ring" style="--p:${K.pct}"><b data-ui="kirti_pct">${K.whole}%</b></span><div><h3>${esc(this.w('kirti'))}</h3><p>${esc(this.w('sub'))}</p></div>`);
    const grid = el('div', 'kt-grid', body);
    for (const id of GROUPS) {
      const g = K.groups[id]; const p = g.total ? Math.round((g.done / g.total) * 100) : 0;
      const can = LISTS.has(id);
      const row = el(can ? 'button' : 'div', `kt-g g-${id}${g.total && g.done >= g.total ? ' full' : ''}`, grid,
        `${icon(id)}<span class="kt-t"><b>${esc(this.w('g_' + id))}</b><small>${esc(this.w('l_' + id))}</small></span><em data-ui="kirti_n_${id}">${esc(this.count(g))}</em>` +
        `<i class="kt-bar"><i style="width:${p}%"></i></i>${can ? '<i class="kt-go">›</i>' : ''}`);
      row.dataset.ui = 'kirti_g_' + id; row.dataset.done = g.done; row.dataset.total = g.total;
      if (can) { row.type = 'button'; row.dataset.f = 'p'; row.addEventListener('click', () => { this.open = id; this.redraw(); }); }
    }
  }
  // the entries of one group: [{ name, lore, got, state }]
  entries(id, g) {
    const L = this.lang === 'hi' ? 1 : 0;
    const pick = (row, i) => row[i + L];
    switch (id) {
      case 'tales': return g.entries.map((e) => { const t = TALE_LORE[e.id] || [e.id, e.id, '', '']; return { id: e.id, name: t[L], lore: e.got ? t[2 + L] : this.w(e.heard ? 'heard' : 'not_done'), got: e.got, part: !e.got && e.heard }; });
      case 'stones': return g.entries.map((e) => ({ id: e.id, name: nakName(e.i, this.lang), lore: e.got ? STAR_LORE[e.i][L] : this.w('not_yet'), got: e.got }));
      case 'wild': return g.entries.map((e) => { const r = WILD.find((x) => x[0] === e.id); return { id: e.id, name: r ? pick(r, 1) : e.id, lore: e.got ? pick(r, 3) : this.w('not_yet'), got: e.got }; });
      case 'horses': return g.entries.map((e) => { const r = MOUNTS.find((x) => x[0] === e.id); return { id: e.id, name: pick(r, 1), lore: e.got ? pick(r, 3) : this.w('not_yet'), got: e.got }; });
      case 'weapons': return g.entries.map((e) => { const r = ARMS.find((x) => x[0] === e.id); return { id: e.id, name: pick(r, 1), lore: e.got ? pick(r, 3) : this.w('not_yet'), got: e.got }; });
      case 'people': return g.entries.map((e) => { const r = PEOPLE.find((x) => x[0] === e.id); return { id: e.id, name: e.got ? pick(r, 1) : '· · ·', lore: e.got ? pick(r, 3) : this.w('not_met'), got: e.got }; });
      case 'rumours': return g.entries.map((e) => { const s = RUMOUR_SHORT[e.id]; const r = RUMOUR_LORE[e.id]; return { id: e.id, name: s ? s[this.lang] || s.en : e.id, lore: e.got && r ? r[L] : this.w('not_done'), got: e.got, part: !e.got && e.told }; });
      // strange things: not one is named before it is seen (mystery.js)
      case 'strange': return g.entries.map((e) => ({ id: e.id, name: e.got ? mwOf(this.lang, 'name', e.id) : '· · ·', lore: e.got ? mwOf(this.lang, 'lore', e.id) : this.w('not_yet'), got: e.got }));
      default: return [];
    }
  }
  drawList(body, res, K, id) {
    body.innerHTML = '';
    res.grid = true;
    const g = K.groups[id];
    const head = el('div', 'kt-lhead', body);
    const back = el('button', 'kt-back', head, `<span>‹</span> ${esc(this.w('back'))}`); back.type = 'button'; back.dataset.f = 'p'; back.dataset.ui = 'kirti_back';
    back.addEventListener('click', () => res.innerBack());
    el('div', 'kt-lt', head, `${icon(id)}<b>${esc(this.w('g_' + id))}</b><em data-ui="kirti_list_n">${esc(this.count(g))}</em>`);
    const ul = el('ul', 'kt-list', body); ul.dataset.ui = 'kirti_list_' + id;
    for (const e of this.entries(id, g)) {
      const li = el('li', e.got ? 'got' : e.part ? 'part' : 'no', ul, `<i></i><span><b>${esc(e.name)}</b><small>${esc(e.lore)}</small></span>`);
      li.dataset.ui = `kirti_e_${id}_${e.id}`;
    }
    res.focusFirst = () => back;
    this.u.focusEl(back, this.u.device === 'touch');
    body.scrollTop = 0;
  }

  // ---------------------------------------------------------------- test hooks (window.__preview.ui.kirti)
  testApi() {
    const self = this;
    const plain = (K) => K && { pct: K.pct, whole: K.whole, groups: Object.fromEntries(Object.entries(K.groups).map(([k, g]) => [k, { done: g.done, total: g.total, got: g.entries ? g.entries.filter((e) => e.got).map((e) => e.id) : undefined }])) };
    return {
      now: () => plain(self.now()), flag: () => (self.track ? { ...self.track.st } : null), log: () => self.log.slice(), trackLog: () => (self.track ? self.track.log.slice() : []),
      check: () => { self.acc = 99; self.tick(0); return plain(self.last); }, mountNow: () => (self.track ? self.track.mountNow() : null),
      mission: (id) => { const m = self.u.data && self.u.data.missions.find((x) => x.id === id); return m ? { medals: m.medals, cast: m.cast || [] } : null; },
      open: (id) => { if (!self.redraw) return false; self.open = id || null; self.redraw(); return true; },
    };
  }
}

// ---------------------------------------------------------------- small line pictures of the groups
function icon(id) {
  const P = {
    story: '<path d="M4 5c3-1 5 0 6 1 1-1 3-2 6-1v10c-3-1-5 0-6 1-1-1-3-2-6-1z"/><path d="M10 6v10"/>',
    side: '<path d="M4 16C5 8 10 4 16 4c0 6-4 11-12 12z"/><path d="M4 16l8-8"/>',
    tales: '<path d="M10 3c3 3 4 5 4 7a4 4 0 0 1-8 0c0-2 1-4 4-7z"/><path d="M6 17h8"/>',
    stones: '<path d="M10 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
    wild: '<path d="M2 8c3-1 5 0 8 3 3-3 5-4 8-3-3 1-5 3-8 7-3-4-5-6-8-7z"/>',
    horses: '<circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="1.6"/><path d="M10 3v14M3 10h14M5 5l10 10M15 5L5 15"/>',
    weapons: '<path d="M5 3c6 2 9 6 9 14"/><path d="M5 3l9 14"/><path d="M3 15L15 4M13 4h2v2"/>',
    people: '<circle cx="10" cy="6.5" r="3"/><path d="M4 17c0-4 3-6 6-6s6 2 6 6"/>',
    rumours: '<path d="M3 5h14v8H9l-4 3v-3H3z"/>',
    strange: '<path d="M2 10c2-4 5-6 8-6s6 2 8 6c-2 4-5 6-8 6s-6-2-8-6z"/><circle cx="10" cy="10" r="2.4"/>',
  };
  if (id === 'gold') return `<span class="kt-ic">${coinSvg('gold')}</span>`;
  return `<span class="kt-ic"><svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${P[id] || ''}</svg></span>`;
}

let cssDone = false;
function css() {
  if (cssDone) return; cssDone = true;
  const s = document.createElement('style'); s.id = 'kirti-css';
  s.textContent = `
  .p-body.kt { overflow: auto; }
  .kt-head { display: flex; align-items: center; gap: 16px; margin: 0 0 12px; }
  .kt-head h3 { margin: 0; font: 400 26px/1.1 var(--disp); color: #fbf0d6; }
  .ui-layer.hi .kt-head h3 { font-family: var(--deva); font-weight: 600; }
  .kt-head p { margin: 4px 0 0; font-size: 14px; color: var(--u-dim); }
  .kt-ring { --p: 0; flex: none; display: grid; place-items: center; width: 68px; height: 68px; border-radius: 50%;
    background: radial-gradient(closest-side, #1a130b 80%, transparent 82%), conic-gradient(var(--u-gold2) calc(var(--p) * 1%), rgba(255, 255, 255, 0.14) 0);
    box-shadow: 0 0 18px rgba(224, 173, 79, 0.25); }
  .kt-ring b { font: 600 18px/1 var(--sans); color: #fff; }
  .kt-ring.sm { width: 22px; height: 22px; box-shadow: none; background: radial-gradient(closest-side, #1a130b 58%, transparent 60%), conic-gradient(var(--u-gold2) calc(var(--p) * 1%), rgba(255, 255, 255, 0.14) 0); }
  .kt-link { gap: 10px; }
  .kt-link > span:nth-child(2) { flex: 1; text-align: left; }
  .kt-link > b { font: 600 15px/1 var(--sans); color: var(--u-gold2); }
  .kt-cr { padding: 8px; display: flex; }
  .kt-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr)); gap: 8px; max-width: 980px; }
  .kt-g { position: relative; display: grid; grid-template-columns: 28px minmax(0, 1fr) auto 12px; align-items: center; column-gap: 10px; min-height: 58px; padding: 8px 12px 12px;
    border: 1px solid var(--u-line); border-radius: 8px; background: rgba(14, 10, 6, 0.72); color: var(--u-ink); text-align: left; font: inherit; }
  button.kt-g { cursor: pointer; }
  button.kt-g:hover, .kt-g.focus { border-color: var(--u-gold2); background: rgba(224, 173, 79, 0.12); }
  .kt-g.full { border-color: rgba(243, 208, 138, 0.6); }
  .kt-ic { display: grid; place-items: center; width: 28px; height: 28px; color: var(--u-gold2); }
  .kt-ic svg { width: 22px; height: 22px; } .kt-ic .md-coin { width: 24px; height: 24px; }
  .kt-t { min-width: 0; }
  .kt-t b { display: block; font-size: 15px; font-weight: 600; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .kt-t small { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; margin-top: 2px; font-size: 12px; line-height: 1.25; color: var(--u-dim); overflow: hidden; }   /* the whole line: two rows on a narrow card */
  .kt-g em { font: 600 13px/1 var(--sans); font-style: normal; color: var(--u-gold2); white-space: nowrap; }
  .kt-go { font-style: normal; color: var(--u-dim); font-size: 18px; line-height: 1; }
  .kt-bar { position: absolute; left: 50px; right: 12px; bottom: 6px; height: 3px; border-radius: 2px; background: rgba(255, 255, 255, 0.1); overflow: hidden; }
  .kt-bar > i { display: block; height: 100%; background: linear-gradient(90deg, #c98f2e, #f3d08a); }
  .kt-lhead { display: flex; align-items: center; gap: 14px; margin: 0 0 10px; }
  .kt-back { flex: none; min-height: 40px; padding: 6px 14px; border: 1px solid var(--u-line); border-radius: 999px; background: rgba(14, 10, 6, 0.72); color: var(--u-ink); font: 600 14px/1 var(--sans); cursor: pointer; }
  .kt-back:hover, .kt-back.focus { border-color: var(--u-gold2); color: #fff; }
  .kt-lt { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .kt-lt b { font: 400 20px/1.1 var(--disp); color: #fbf0d6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ui-layer.hi .kt-lt b { font-family: var(--deva); font-weight: 600; }
  .kt-lt em { font: 600 13px/1 var(--sans); font-style: normal; color: var(--u-gold2); white-space: nowrap; }
  .kt-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); gap: 6px 10px; max-width: 980px; }
  .kt-list li { display: flex; align-items: flex-start; gap: 10px; padding: 8px 10px; border: 1px solid rgba(217, 164, 65, 0.14); border-radius: 7px; background: rgba(14, 10, 6, 0.6); }
  .kt-list li > i { flex: none; width: 12px; height: 12px; margin-top: 3px; border-radius: 50%; border: 2px solid rgba(217, 164, 65, 0.35); }
  .kt-list li.got > i { background: radial-gradient(circle at 35% 30%, #fff3c8, #e0ad4f 60%, #9b6d1f); border-color: #f3d08a; }
  .kt-list li.part > i { border-color: var(--u-gold2); }
  .kt-list li > span { min-width: 0; }
  .kt-list li b { display: block; font-size: 14px; font-weight: 600; color: #fff; }
  .kt-list li.no b { color: var(--u-mute); }
  .kt-list li small { display: block; margin-top: 2px; font-size: 12.5px; line-height: 1.3; color: var(--u-dim); }
  .kt-list li.no small { font-style: italic; opacity: 0.75; }
  /* the feed line in play */
  #game-ui .g-feedline.kirti, .g-feedline.kirti { background: linear-gradient(90deg, rgba(40, 28, 12, 0.94), rgba(70, 50, 20, 0.9)); color: #f6d27a; border-left: 3px solid #f3d08a; font-weight: 600; }
  .g-feedline.kirti .kt-mark { display: inline-block; width: 10px; height: 10px; margin-right: 8px; vertical-align: 0; background: #f6d27a; transform: rotate(45deg); box-shadow: 0 0 8px rgba(246, 210, 122, 0.8); }
  /* a phone held sideways */
  @media (max-height: 500px) {
    .kt-head { gap: 12px; margin-bottom: 8px; } .kt-ring { width: 54px; height: 54px; } .kt-ring b { font-size: 15px; } .kt-head h3 { font-size: 21px; } .kt-head p { font-size: 13px; }
    .kt-g { min-height: 50px; padding: 6px 10px 10px; } .kt-t small { font-size: 11.5px; } .kt-lhead { margin-bottom: 6px; } .kt-list li { padding: 6px 9px; }
  }
  @media (pointer: coarse) { .kt-back { min-height: 44px; } }
  `;
  document.head.appendChild(s);
}
