// The page of endings (docs/design/28-endings.md 5.2): "Your path" > Endings, and the button under the main menu.  At one look: which endings he
// found (in colour, with their names), how many there are, and dark pictures for the others.  A tap on one tells more at its side, and there is
// ONE button, which says what it does:
//   found            its last words, the day, "how it came to this";              See it again: go back to chapter n
//   not found        a line of its last picture, two hints, where the road turned; Go back to chapter n (again.js: the story stays safe)
//   still open       the hints;                                                    Play on
//   open to him now  he had earned it and took another;                            Play it now
//   not built yet    the line, "will open later";                                  no button
// The two hidden endings are not shown until five are found.
import * as SV from './saves.js';
import { ENDINGS } from './strings.js';
import { foundEndings, endingsShown, ENDING_IDS, FIRST_ENDINGS } from '../game/campaign.js';
import { agw, HINTS } from './again_words.js';
import { askBack, askHome, onAgain, hasSource } from './again.js';
import { canStill, doorOf, stateOf, turnedAt } from './again_rules.js';
import { endingNotes } from './ending_notes.js';
import { endingArt } from './ending_art.js';
import { AU } from '../game/afterwards_words.js';          // (the way back out of a dark ending)

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slotOf = (n) => `chapter_${String(n).padStart(2, '0')}`;
export const ROWS = [['p_sainik', 'of_sainik', ['dharma', 'kuru', 'soldier', 'widows', 'ferry', 'shadow', 'dogroad', 'lamps']], ['p_bhanu', 'of_bhanu', ['song', 'golden', 'race']], ['p_vasanti', 'of_vasanti', ['keys', 'names', 'seller']]];
export const HIDDEN_FROM = 5;

// what the page says about one ending: { id, kind: found | here | still | back | closed, ch } (pure but for the saves it is given)
export function standing(D, id, { found, now = null, offered = [], saveOf }) {
  const d = doorOf(D, id), got = found.includes(id), built = FIRST_ENDINGS.includes(id) || (d && d.on === true);
  if (!built) return { id, kind: got ? 'found' : 'closed', ch: null };
  if (!got && offered.includes(id)) return { id, kind: 'here', ch: null };
  if (!got && now && canStill(D, id, now)) return { id, kind: 'still', ch: null };
  return { id, kind: got ? 'found' : 'back', ch: turnedAt(D, id, saveOf) };
}

export function buildEndingsPage(body, ui, res) {
  const D = ui.data, L = ui.lang, T = (o) => (o ? (L === 'hi' ? o.hi || o.en : o.en) : ''), w = (k, v) => agw(L, k, v); body.classList.add('eg'); css(); if (!D) { body.textContent = '…'; return; }
  const found = foundEndings(), shown = endingsShown(), notes = endingNotes(), live = ui.mode === 'pause', g = live ? ui.game : null;
  let now = null; try { const s = live ? { body: ui.savePieces().body } : (SV.latestSave() || {}).save; now = s ? stateOf(D, s) : null; } catch { /* no game yet */ }
  const st = g && g.campaign && g.campaign.st.threads, flags = g ? g.flags : null, offered = [];
  if (st) for (const [h, o] of Object.entries(st.offer || {})) { const H = D.doors.heroes[h], done = flags.get(H.flag); for (const id of (o && o.ids) || []) if (doorOf(D, id)?.on === true && id !== done) offered.push(id); }
  const saves = new Map(), saveOf = (n) => { if (!saves.has(n)) { const s = slotOf(n); saves.set(n, hasSource(s) ? SV.readSlot(s) || SV.readSlot(s, SV.STORY) : null); } return saves.get(n); };
  const memo = new Map(), at = (id) => { if (!memo.has(id)) memo.set(id, standing(D, id, { found, now, offered, saveOf })); return memo.get(id); };
  const title = (id) => T((ENDINGS[id] && ENDINGS[id].title) || (doorOf(D, id) || {}).title), all = found.length >= HIDDEN_FROM, hidden = ENDING_IDS.filter((id) => doorOf(D, id)?.hidden && !all && !found.includes(id)), wish = onAgain() ? SV.roadInfo().door : null;

  const left = document.createElement('div'); left.className = 'eg-left'; body.appendChild(left); const right = document.createElement('aside'); right.className = 'eg-right'; body.appendChild(right);
  const later = ENDING_IDS.some((id) => !shown.includes(id));
  left.innerHTML = `<p class="eg-count" data-ui="endings_count"><b>${esc(w('found_n', { n: found.length, all: shown.length }))}</b>${later ? ` <span>${esc(w('later'))}</span>` : hidden.length ? ` <span>${esc(w('two_more'))}</span>` : ''}</p>` +
    (onAgain() ? `<div class="eg-second"><span>${esc(w('second_on'))}</span><button type="button" class="ui-btn" data-f="p" data-ui="endings_home">${esc(w('home'))}</button></div>` : '');
  left.querySelector('[data-ui="endings_home"]')?.addEventListener('click', () => askHome(ui));
  const cards = new Map(); let sel = null;
  const pick = (id) => { if (sel === id) return; sel = id; for (const [k, c] of cards) c.classList.toggle('sel', k === id); detail(id); };
  for (const [hero, name, ids] of ROWS) {
    const row = document.createElement('section'); row.className = 'eg-row ' + hero; row.innerHTML = `<h4>${esc(w(name))}</h4>`; const grid = document.createElement('div'); grid.className = 'eg-grid'; row.appendChild(grid); left.appendChild(row);
    for (const id of ids) {
      if (hidden.includes(id)) continue; const got = found.includes(id), closed = !got && !shown.includes(id), n = notes[id], c = document.createElement('button'); c.type = 'button'; c.className = 'eg-card' + (got ? ' got' : '') + (closed ? ' closed' : '') + (wish === id ? ' wish' : ''); c.dataset.f = 'p'; c.dataset.ui = 'ending_' + id;
      c.setAttribute('aria-label', got ? title(id) : `${w('locked')}: ${T(HINTS[id])}`);
      c.innerHTML = `<span class="eg-pic">${got && n && n.pic ? `<img alt="" src="${n.pic}">` : endingArt(id)}</span>${got ? `<b>${esc(title(id))}</b>` : `<i>${closed ? LOCK : '?'}</i>`}`;
      c.addEventListener('focus', () => pick(id)); c.addEventListener('click', () => { pick(id); if (matchMedia('(max-width: 640px)').matches) right.scrollIntoView({ block: 'end', behavior: 'smooth' }); }); grid.appendChild(c); cards.set(id, c);
    }
  }
  function detail(id) {
    const s = at(id), d = doorOf(D, id), got = found.includes(id), n = notes[id]; let html = `<div class="eg-big${got ? '' : ' dark'}">${got && n && n.pic ? `<img alt="" src="${n.pic}">` : endingArt(id)}</div><div class="eg-text">`, btn = null;
    if (got) {
      html += `<h3>${esc(title(id))}</h3><p class="eg-say">${esc(T(d && d.words))}</p>${flags && flags.get(`after.${id}.opened`) ? `<p class="eg-turn">${esc(AU[d.hero === 'p_vasanti' ? 'openedF' : 'opened'][L === 'hi' ? 1 : 0])}</p>` : ''}${n ? `<small>${esc(w('found_on', { d: day(n.at, L) }))}</small>` : ''}` + (n && n.deeds.length ? `<h5>${esc(w('how'))}</h5><ul>${n.deeds.map((x) => `<li><small>${esc(ui.t('chapter'))} ${x.ch}</small> ${esc(T(x))}</li>`).join('')}</ul>` : '');
    } else html += `<h3>${esc(T(HINTS[id]))}</h3>${s.kind === 'closed' ? '' : `<p>${esc(T(d && d.hint))}</p>`}`;
    if (s.kind === 'closed') html += `<p class="eg-turn">${LOCK} ${esc(w('closed'))}</p>`;
    else if (s.kind === 'here') { html += `<p class="eg-turn">${esc(w('open_now'))}</p>`; btn = [w('play_now'), () => { g.campaign.doors.openAlso(id); g.campaign.acc = 1; ui.resume(); }]; }
    else if (s.kind === 'still') { html += `<p class="eg-turn">${esc(w('still'))}</p>`; btn = live ? [ui.t('resume'), () => ui.resume()] : [ui.t('continue'), () => ui.continueGame()]; }
    else if (s.ch) {
      if (!got) html += `<p class="eg-turn">${esc(s.ch > 1 ? w('turned', { n: s.ch }) : w('turned_1'))}</p>`;
      btn = [s.ch > 1 ? w(got ? 'again_from' : 'go', { n: s.ch }) : w('go_1'), () => askBack(ui, s.ch > 1 ? { slot: slotOf(s.ch), door: id } : { fresh: true, door: id }), w('go_sub')];
    }
    right.innerHTML = html + '</div>'; right.dataset.kind = s.kind; right.dataset.ending = id; right.dataset.chapter = s.ch ?? '';
    if (btn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ui-btn gold eg-go'; b.dataset.f = 'p'; b.dataset.ui = 'endings_go'; b.innerHTML = `${esc(btn[0])}${btn[2] ? `<small>${esc(btn[2])}</small>` : ''}`; b.addEventListener('click', btn[1]); right.appendChild(b); }
  }
  // first shown: the one looked for, else the newest found, else the first he can go for
  const first = [wish, found[found.length - 1], ...cards.keys()].find((id) => id && cards.has(id)); if (first) pick(first);
  void res;
}
const LOCK = '<svg class="eg-lock" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 7V5a4 4 0 0 1 8 0v2h1v7H3V7Zm2 0h4V5a2 2 0 0 0-4 0Z"/></svg>';
const day = (iso, L) => { try { return new Date(iso).toLocaleDateString(L === 'hi' ? 'hi-IN' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return iso; } };

let done = false;
function css() {
  if (done) return; done = true; const s = document.createElement('style'); s.id = 'endings-css';
  s.textContent = `
.ui-layer .p-body.eg { display: grid; grid-template-columns: minmax(0, 1fr) minmax(250px, 36%); gap: 0 20px; overflow: hidden; padding-bottom: 18px; }
.eg-left { display: flex; flex-direction: column; gap: 6px; min-height: 0; overflow-y: auto; }
.eg-count { margin: 0; font-size: 15px; color: var(--u-dim); } .eg-count b { color: var(--u-gold2); font-weight: 600; } .eg-count span { font-size: 12.5px; }
.eg-second { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 6px 4px 12px; border: 1px solid rgba(143, 196, 214, .6); border-radius: 6px; color: #bfe3ee; font-size: 13px; } .ui-layer .eg-second .ui-btn { padding: 4px 12px; min-height: 36px; border-color: #8fc4d6; color: #dff3f9; }
.eg-row { flex: 2 1 0; min-height: 0; display: flex; flex-direction: column; } .eg-row h4 { margin: 0 0 3px; font: 600 12px/1.2 var(--sans); letter-spacing: .08em; color: var(--u-gold); }
.eg-row.p_bhanu, .eg-row.p_vasanti { flex: 1 1 0; }
.eg-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: minmax(52px, 1fr); gap: 6px; }
.ui-layer .eg-card { position: relative; overflow: hidden; margin: 0; padding: 0; border: 1px solid rgba(217, 164, 65, .3); border-radius: 6px; background: #0c0906; cursor: pointer; text-align: left; }
.eg-pic { position: absolute; inset: 0; } .eg-pic svg, .eg-pic img, .eg-big svg, .eg-big img { width: 100%; height: 100%; object-fit: cover; display: block; }
.eg-card:not(.got) .eg-pic, .eg-big.dark svg { filter: brightness(.5) saturate(.5); } .eg-card.closed .eg-pic { filter: brightness(.3) saturate(.25); }
.ui-layer .eg-card.got { border-color: var(--u-gold); } .eg-card.got::after { content: "✓"; position: absolute; right: 5px; top: 4px; width: 18px; height: 18px; border-radius: 50%; background: #e0ad4f; color: #1b1108; font: 700 12px/18px var(--sans); text-align: center; }
.eg-card b { position: absolute; left: 0; right: 0; bottom: 0; padding: 14px 6px 4px; font: 600 12px/1.15 var(--sans); color: #fff3d6; background: linear-gradient(rgba(0, 0, 0, 0), rgba(0, 0, 0, .85)); }
.eg-card i { position: absolute; inset: 0; display: grid; place-items: center; font: 600 24px/1 var(--disp); color: rgba(243, 208, 138, .75); font-style: normal; } .eg-lock { width: 15px; height: 15px; vertical-align: -2px; } .eg-card.closed i { color: rgba(185, 168, 136, .6); }
/* (one ring: the one told of at the side; the pad's focus is always that one) */
.ui-layer .eg-card.focus:not(.sel) { box-shadow: none; } .ui-layer .eg-card.sel { border-color: var(--u-gold2); box-shadow: 0 0 0 2px rgba(243, 208, 138, .75); } .ui-layer .eg-card.wish { border-color: #8fc4d6; border-style: dashed; }
.eg-right { display: flex; flex-direction: column; min-height: 0; border: 1px solid var(--u-line); border-radius: 8px; overflow: hidden; background: rgba(12, 8, 5, .72); }
.eg-big { flex: 0 1 38%; min-height: 64px; overflow: hidden; } .eg-text { flex: 1 1 0; min-height: 0; overflow-y: auto; padding: 10px 14px 6px; }
.eg-text h3 { margin: 0 0 4px; font: 600 19px/1.2 var(--disp); color: var(--u-gold2); } .ui-layer.hi .eg-text h3 { font-family: var(--deva); } .eg-text p { margin: 4px 0; font-size: 14px; line-height: 1.35; } .eg-text .eg-say { font-style: italic; } .eg-text .eg-turn { color: #bfe3ee; }
.eg-text small { font-size: 12px; color: var(--u-dim); } .eg-text h5 { margin: 8px 0 2px; font: 600 12px/1.2 var(--sans); letter-spacing: .06em; color: var(--u-gold); } .eg-text ul { list-style: none; margin: 0; padding: 0; } .eg-text li { font-size: 13.5px; line-height: 1.3; padding: 2px 0; }
.ui-layer .eg-go { flex: none; margin: 6px 12px 12px; min-height: 46px; padding: 6px 10px; line-height: 1.15; } .eg-go small { display: block; font-weight: 500; font-size: 11.5px; opacity: .8; }
.ui-layer .mm-endings { background: rgba(18, 13, 8, .6); cursor: pointer; min-height: 44px; } .ui-layer .mm-endings.focus { border-color: var(--u-gold2); }
@media (max-height: 500px) { .ui-layer .p-body.eg { padding: 8px 14px 8px; gap: 0 14px; } .eg-left { gap: 4px; } .eg-count { font-size: 13.5px; } .eg-grid { gap: 5px; grid-auto-rows: minmax(48px, 1fr); } .eg-big { flex-basis: 30%; } .eg-text { padding: 8px 12px 4px; } .eg-text h3 { font-size: 17px; } .eg-text p { font-size: 13.5px; }
  .eg-left { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: auto minmax(0, 2fr) minmax(0, 1fr); } .eg-count, .eg-second, .eg-row.p_sainik { grid-column: 1 / -1; } .eg-left:has(.eg-second) { grid-template-rows: auto auto minmax(0, 2fr) minmax(0, 1fr); } .p_bhanu .eg-grid, .p_vasanti .eg-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } .eg-card b { font-size: 11px; padding: 10px 4px 3px; } .ui-layer .eg-go { margin: 4px 10px 8px; } }
@media (max-width: 640px) { .ui-layer .p-body.eg { grid-template-columns: 1fr; grid-template-rows: max-content max-content; align-content: start; overflow: auto; } .eg-left { display: block; overflow: visible; } .eg-row { display: block; margin-top: 10px; } .eg-grid { grid-auto-rows: 62px; } .p_bhanu .eg-grid, .p_vasanti .eg-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } .eg-right { margin-top: 12px; overflow: visible; } .eg-big { height: 124px; flex: none; } .eg-text { flex: none; overflow: visible; } }`;
  document.head.appendChild(s);
}
if (typeof document !== 'undefined') css();
