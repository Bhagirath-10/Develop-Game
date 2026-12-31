// Save slots of the preview (doc 11 C11): 16 manual slots and 3 rotating autosaves, each a JSON file in the layout of
// C11.5 (format, header for the load list, checksum of the body, body) kept in localStorage.  The thumbnail is a small
// JPEG data URL.  localStorage can be missing or full (private windows, blocked site data): every call is guarded and
// says whether it worked.
export const FORMAT = 'rathayuga.save';
export const FORMAT_VERSION = 1;
export const GAME_VERSION = '0.1.0-preview';
import { scopeKey } from './profiles.js';
import { pack, unpack } from './pack.js';
const PREFIX0 = 'rathayuga.save.';
// Two games side by side (docs/design/28-endings.md 5.3; again.js): the story, and the second road, on which he tries another ending.
// Every save of the second road has its own name (`again.` before the slot), so nothing the game writes there can touch the story's.
// Which of the two is played is kept per player: { on, door, slot, at }.
const ROAD0 = 'rathayuga.road.v1';
export const STORY = '', AGAIN = 'again';
let road = null;                               // { key, v } as read (another player: read again)
export function roadInfo() {
  const key = scopeKey(ROAD0); if (road && road.key === key) return road.v;
  let v = null; try { v = JSON.parse(localStorage.getItem(key) || 'null'); } catch { /* none */ }
  v = v && typeof v === 'object' ? v : { on: false };
  // (a second road without one save, the app closed in its first seconds: his story is what the title offers)
  if (v.on) { let any = false; try { const A = pre(AGAIN); for (let i = 0; i < localStorage.length && !any; i++) { const k = localStorage.key(i) || ''; any = k.startsWith(A) && !/(seq|room)$/.test(k); } } catch { /* none */ } if (!any) v = { ...v, on: false }; }
  road = { key, v }; return road.v;
}
export const roadNow = () => (roadInfo().on ? AGAIN : STORY);
// false: the store did not take it (then the road is as it was: it would be forgotten with the app)
export function setRoad(v) { const key = scopeKey(ROAD0); try { localStorage.setItem(key, JSON.stringify(v)); } catch { return false; } road = { key, v }; return true; }
const pre = (r = roadNow()) => scopeKey(PREFIX0) + (r ? r + '.' : '');           // the active player profile's saves (profiles.js), of this road

export const manualSlots = (n = 16) => Array.from({ length: n }, (_, i) => `manual_${String(i + 1).padStart(2, '0')}`);
export const autoSlots = (n = 3) => Array.from({ length: n }, (_, i) => `auto_${i + 1}`);

// canonical JSON: keys sorted, no spaces (C11.5), so the checksum does not depend on key order
export function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
// SHA-256 where the browser has it (secure pages: https, localhost); else a small FNV-1a hash, marked as such
export async function digest(text) {
  try {
    if (crypto && crypto.subtle) {
      const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return { body_sha256: [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('') };
    }
  } catch { /* fall through */ }
  return fnv1a(text);
}
export function fnv1a(text) {
  let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return { body_fnv1a: h.toString(16).padStart(8, '0') };
}

export function readSlot(slot, r = roadNow()) {
  try { const raw = localStorage.getItem(pre(r) + slot); return raw ? JSON.parse(unpack(raw)) : null; } catch { return null; }
}
// is there one? (without reading all of it)
export function hasSlot(slot, r = roadNow()) { try { return localStorage.getItem(pre(r) + slot) !== null; } catch { return false; } }
// the text of a save as it goes into the store; packed: read back before it is trusted
function textOf(save, small) { const t = JSON.stringify(save); if (!small) return t; const p = pack(t); return unpack(p) === t ? p : t; }
// room, when the store is full: the copies (.bak) of the story's saves are packed, one after another, their words the same.  How many letters that gave
export function makeRoom(want = Infinity) {
  let got = 0;
  try {
    const P = pre(STORY), keys = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(P) && k.endsWith('.bak')) keys.push(k); }
    for (const k of keys.sort()) { if (got >= want) break; const t = localStorage.getItem(k); if (!t || t[0] !== '{') continue; const p = pack(t); if (p.length < t.length && unpack(p) === t) { localStorage.setItem(k, p); got += t.length - p.length; } }
  } catch { /* what there is */ }
  return got;
}
export async function writeSlot(slot, save, opts = {}) { return writeSlotSync(slot, save, opts); }
// the same, done when it returns (the suspend save: the page may be gone a moment later); opts.backup false: no .bak
// opts.road: whose save it is (the road he was on when the save was begun, not when it is written)
export function writeSlotSync(slot, save, opts = {}) {
  const r = opts.road ?? roadNow(), P = pre(r), small = opts.pack ?? !!r;
  try {
    const old = opts.backup === false ? null : localStorage.getItem(P + slot);
    if (old) { try { localStorage.setItem(P + slot + '.bak', old); } catch { /* the backup does not fit: keep going */ } }
    localStorage.setItem(P + slot, textOf(save, small));
    return true;
  } catch {
    // full: the copies made small; then without the picture; then made small itself
    if (makeRoom(600000) > 0) { try { localStorage.setItem(P + slot, textOf(save, small)); return true; } catch { /* still full */ } }
    const s = { ...save, header: { ...save.header, thumbnail: null } };
    for (const x of small ? [true] : [false, true]) { try { localStorage.setItem(P + slot, textOf(s, x)); return true; } catch { /* the next */ } }
    return false;
  }
}
// many slots at once (saves read from a file, saves_safe.js): all of them, or on a full storage none (every slot as it
// was).  The saves they replace stay as their copies where there is room.
// again: the second road's saves of that file (null: it has none, ours stays); they and `kept` are written small.
export function replaceSlots(saves, again = null) {
  const P = pre(STORY), A = pre(AGAIN), old = new Map(), all = Object.entries(saves).map(([s, v]) => [P + s, v, s === KEPT]).concat(Object.entries(again || {}).map(([s, v]) => [A + s, v, true]));
  try {
    for (const [k] of all) for (const x of [k, k + '.bak']) old.set(x, localStorage.getItem(x));
    if (again) for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(A)) old.set(k, localStorage.getItem(k)); }          // (one second road, not half of two)
  } catch { return false; }
  const write = (map) => {
    for (const k of old.keys()) localStorage.removeItem(k);          // (the room the old ones took)
    for (const [k, save, small] of all) localStorage.setItem(k, textOf(map(save), small));
  };
  let ok = false;
  try { write((s) => s); ok = true; } catch {
    try { write((s) => ({ ...s, header: { ...s.header, thumbnail: null } })); ok = true; } catch { /* not even without the pictures */ }
  }
  if (!ok) { try { for (const k of old.keys()) localStorage.removeItem(k); for (const [k, v] of old) if (v !== null) localStorage.setItem(k, v); } catch { /* they fitted before */ } return false; }
  // (the file has no kept story: ours stays, but it is no longer the newest, or Continue would open it instead of the file's)
  if (!saves[KEPT]) { const k = readSlot(KEPT, STORY); if (k && k.header && k.header.seq > 0) { try { localStorage.setItem(P + KEPT, textOf({ ...k, header: { ...k.header, seq: 0 } }, true)); } catch { /* it stays */ } } }
  for (const slot of Object.keys(saves)) { const v = old.get(P + slot); if (v) { try { localStorage.setItem(P + slot + '.bak', v); } catch { break; } } }
  return true;
}
// The second road begins: its old saves go, this one is its first.  All or nothing; and there must be room for the saves that follow
// (two autosaves, the save when the app is put away), or it does not begin.
const ROOM = 150000;
export function beginAgain(save) {
  const A = pre(AGAIN), old = new Map(), keys = () => { const o = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(A)) o.push(k); } return o; };
  const tryIt = () => {
    for (const k of keys()) localStorage.removeItem(k);
    if (save) localStorage.setItem(A + 'auto_1', textOf(save, true));
    localStorage.setItem(A + 'room', 'x'.repeat(ROOM)); localStorage.removeItem(A + 'room');
  };
  try { for (const k of keys()) old.set(k, localStorage.getItem(k)); } catch { return false; }
  for (let n = 0; n < 2; n++) { try { tryIt(); return true; } catch { if (n || !makeRoom(ROOM * 2)) break; } }
  try { for (const k of keys()) localStorage.removeItem(k); for (const [k, v] of old) localStorage.setItem(k, v); } catch { /* they fitted before */ }
  return false;
}
export function deleteSlot(slot) { try { const P = pre(); localStorage.removeItem(P + slot); localStorage.removeItem(P + slot + '.bak'); return true; } catch { return false; } }

// is the body what the checksum says?  (only to find damaged files, C11.5; not anti-cheat)
export async function verify(save) {
  if (!save || save.format !== FORMAT || !save.body || !save.header) return false;
  if (!save.checksum) return true;
  const text = canonical(save.body);
  if (save.checksum.body_fnv1a && !save.checksum.body_sha256) return fnv1a(text).body_fnv1a === save.checksum.body_fnv1a;   // the suspend save
  const d = await digest(text);
  return (save.checksum.body_sha256 && d.body_sha256 === save.checksum.body_sha256) || (save.checksum.body_fnv1a && d.body_fnv1a === save.checksum.body_fnv1a) || false;
}

export function listSaves(nManual = 16, nAuto = 3, r = roadNow()) {
  return [...autoSlots(nAuto), ...manualSlots(nManual)].map((slot) => ({ slot, kind: slot.startsWith('auto') ? 'auto' : 'manual', save: readSlot(slot, r) }));
}
// the suspend save (doc 11 C11.4): written at once when the app goes to the background (resume.js); Continue offers it
export const SUSPEND = 'suspend';
// the story as it stood when he went back to a chapter (again.js): only the story's road has it
export const KEPT = 'kept';
export const LOOSE = [SUSPEND, KEPT];
// which of two saves is newer: the running number first (a device clock set back made an old save look newer, doc 21
// M4), then the time; a save from before the numbers has none and is older than any that has one
export function newer(a, b) {
  const sa = a && a.header ? a.header.seq ?? -1 : -2, sb = b && b.header ? b.header.seq ?? -1 : -2;
  if (sa !== sb) return sa > sb;
  return String((a && a.header && a.header.saved_at) || '') > String((b && b.header && b.header.saved_at) || '');
}
export function latestSave(nManual = 16, nAuto = 3, r = roadNow()) {
  let best = null;
  for (const s of [...listSaves(nManual, nAuto, r), ...LOOSE.map((slot) => ({ slot, kind: slot, save: readSlot(slot, r) }))]) if (s.save && s.save.header && (!best || newer(s.save, best.save))) best = s;
  return best;
}
// the autosave slot to write next: an empty one, else the oldest
export function nextAutoSlot(nAuto = 3) {          // (of the road he is on)
  let pick = null;
  for (const slot of autoSlots(nAuto)) {
    const s = readSlot(slot); if (!s || !s.header) return slot;
    if (!pick || newer(pick.save, s)) pick = { slot, save: s };
  }
  return pick.slot;
}
// the running number of the next save (kept per player, and never below the highest one there is)
export function nextSeq(r = roadNow()) {
  let n = 0;
  try { n = Number(localStorage.getItem(pre(r) + 'seq')) || 0; } catch { /* no storage */ }
  for (const s of [...listSaves(16, 3, r), ...LOOSE.map((slot) => ({ save: readSlot(slot, r) }))]) if (s.save && s.save.header && s.save.header.seq > n) n = s.save.header.seq;
  n += 1;
  try { localStorage.setItem(pre(r) + 'seq', String(n)); } catch { /* full: the number is still right next time (from the saves) */ }
  return n;
}
// a save of an older format brought up to this one, step by step (doc 21 M8); null for a newer format this game cannot
// read (a save made by a later version of the app)
export const MIGRATE = {
  // 0 -> 1: the first saves had no format_version; nothing else changed
  0: (s) => ({ ...s, format_version: 1 }),
};
export function migrate(save) {
  if (!save || save.format !== FORMAT) return null;
  let v = save.format_version ?? 0, s = save;
  if (v > FORMAT_VERSION) return null;
  while (v < FORMAT_VERSION) { const step = MIGRATE[v]; if (!step) return null; s = step(s); v = s.format_version ?? v + 1; }
  return s;
}

export async function makeSave(slot, kind, header, body, r = roadNow()) {
  return { format: FORMAT, format_version: FORMAT_VERSION, game_version: GAME_VERSION,
    header: { slot, kind, saved_at: new Date().toISOString(), platform: 'web', ...header, seq: nextSeq(r) }, checksum: await digest(canonical(body)), body };
}

// the same at once, for the suspend save: no wait for a hash (FNV-1a, which verify() reads too)
export function makeSaveSync(slot, kind, header, body, r = roadNow()) {
  return { format: FORMAT, format_version: FORMAT_VERSION, game_version: GAME_VERSION,
    header: { slot, kind, saved_at: new Date().toISOString(), platform: 'web', ...header, seq: nextSeq(r) }, checksum: fnv1a(canonical(body)), body };
}

// JSON copies of the mission runner's checkpoint (Maps and Sets of mission.js MissionCtx.takeCheckpoint) and back
export function cpToJson(cp) {
  if (!cp) return null;
  const out = {};
  for (const [k, v] of Object.entries(cp)) out[k] = v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v;
  return JSON.parse(JSON.stringify(out));
}
export function cpFromJson(j) {
  if (!j) return null;
  const out = {};
  for (const [k, v] of Object.entries(j)) out[k] = v && v.$map ? new Map(v.$map) : v && v.$set ? new Set(v.$set) : v;
  out.journalMark = 0;          // (the mission's list of what it gave begins anew after a load: the save's numbers are those of the checkpoint)
  return out;
}
