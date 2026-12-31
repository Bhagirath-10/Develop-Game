// "The eve of the last day" (doc 18 CE5, GTA V's replay of the other endings, Black Myth's chapter select): when an
// ending plays, the save the story made when it reached chapter 17 (the evening of the eighteenth day, before the night
// at the camp gate and the last walk that decide the ending; ui.js chapter saves) is kept in a slot of its own.  The
// credits offer it beside "Keep playing", and the Load list shows it first, so a player can try other choices and find
// the other endings ("Endings found n / 4" counts them on this profile: campaign.js foundEndings).
//   makeEve()           copy the chapter 17 save (else chapter 18's) into the eve slot; true if there is one now
//   hasEve()            is there an eve save
//   eveCard(ui, grid)   its card at the top of the Load list (ui.js buildSaves)
import * as SV from './saves.js';
import { askBack, hasSource } from './again.js';          // it is played on the second road: the finished story stays as it is
import { ew } from '../game/endcards_words.js';

export const EVE = 'eve';
const FROM = ['chapter_17', 'chapter_18'];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function makeEve() {
  for (const slot of FROM) {
    const src = SV.readSlot(slot); if (!src || !src.header || !src.body) continue;
    // the body (and its checksum) as it was; the header says what it is now
    const save = { ...src, header: { ...src.header, slot: EVE, kind: 'eve', from: slot } };
    return SV.writeSlotSync(EVE, save, { backup: false });
  }
  return hasEve();
}
export const hasEve = () => hasSource(EVE);

// the card in the Load list (the same look as a save card)
export function eveCard(ui, grid) {
  const save = SV.readSlot(EVE) || SV.readSlot(EVE, SV.STORY); if (!save || !save.header) return null;
  const h = save.header; const L = ui.lang;
  const card = document.createElement('button'); card.type = 'button'; card.className = 'sv-card eve'; card.dataset.ui = 'slot_' + EVE; card.dataset.f = 'p';
  card.innerHTML = `<div class="sv-pic">${h.thumbnail ? `<img alt="" src="${h.thumbnail}">` : ''}</div>` +
    `<div class="sv-txt"><b>${esc(ew(L, 'eve'))}</b><span>${esc(ew(L, 'eve_sub'))}</span><small>${esc(ui.saveLine(save, true))}</small></div>`;
  card.addEventListener('click', () => askBack(ui, { slot: EVE }));
  grid.prepend(card);
  return card;
}
