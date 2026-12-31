// When and how each ending was found, for the page of endings (endings_page.js): the day, the deeds that led there, and the player's own
// last picture.  One list for each player, beside the list of endings found (campaign.js foundEndings), so both roads (again.js) fill it.
//   { <ending>: { at: ISO time, deeds: [{ ch, en, hi }], pic: data URL | null } }
// An ending found before there was this list has no entry: the page then shows its painted picture and no day.
import { scopeKey } from './profiles.js';
import { ENDING_IDS } from '../game/campaign.js';
const KEY0 = 'rathayuga.endings.of.v1';
const PIC = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const line = (v) => typeof v === 'string' && v.length > 0 && v.length <= 200 && !/[<>]/.test(v);

// only what the page can use (also from somebody's file)
export function cleanNotes(j) {
  const out = {}; if (!j || typeof j !== 'object') return out;
  for (const id of ENDING_IDS) {
    const n = j[id]; if (!n || typeof n !== 'object' || typeof n.at !== 'string' || Number.isNaN(Date.parse(n.at))) continue;
    const deeds = (Array.isArray(n.deeds) ? n.deeds : []).slice(0, 4).filter((d) => d && Number.isInteger(d.ch) && d.ch > 0 && d.ch < 19 && line(d.en) && line(d.hi)).map((d) => ({ ch: d.ch, en: d.en, hi: d.hi }));
    out[id] = { at: n.at, deeds, pic: typeof n.pic === 'string' && n.pic.length < 60000 && PIC.test(n.pic) ? n.pic : null };
  }
  return out;
}
export function endingNotes() { try { return cleanNotes(JSON.parse(localStorage.getItem(scopeKey(KEY0)) || '{}')); } catch { return {}; } }
function store(o) {
  try { localStorage.setItem(scopeKey(KEY0), JSON.stringify(o)); return true; } catch { /* full: without the pictures */ }
  try { localStorage.setItem(scopeKey(KEY0), JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { ...v, pic: null }])))); return true; } catch { return false; }
}
// the day it was first found stays; deeds and picture are those of the last time
export function noteEnding(id, { deeds = [], pic = null } = {}) {
  const o = endingNotes(), was = o[id];
  return store(cleanNotes({ ...o, [id]: { at: (was && was.at) || new Date().toISOString(), deeds: deeds.length ? deeds : (was && was.deeds) || [], pic: pic || (was && was.pic) || null } }));
}
export function keepNotes(more) { const o = endingNotes(); return store({ ...cleanNotes(more), ...o }); }          // (from a file: his own first)
// the last picture made small: 240 x 135, some 7,000 letters
export function smallPicture(url) {
  return new Promise((ok) => {
    if (!url) { ok(null); return; }
    const im = new Image(); im.onerror = () => ok(null);
    im.onload = () => { try { const c = document.createElement('canvas'); c.width = 240; c.height = 135; c.getContext('2d').drawImage(im, 0, 0, 240, 135); ok(c.toDataURL('image/jpeg', 0.6)); } catch { ok(null); } };
    im.src = url;
  });
}
