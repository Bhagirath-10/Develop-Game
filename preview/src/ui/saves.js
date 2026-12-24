// Save slots of the preview (doc 11 C11): 16 manual slots and 3 rotating autosaves, each a JSON file in the layout of
// C11.5 (format, header for the load list, checksum of the body, body) kept in localStorage.  The thumbnail is a small
// JPEG data URL.  localStorage can be missing or full (private windows, blocked site data): every call is guarded and
// says whether it worked.
export const FORMAT = 'rathayuga.save';
export const FORMAT_VERSION = 1;
export const GAME_VERSION = '0.1.0-preview';
import { scopeKey } from './profiles.js';
const PREFIX0 = 'rathayuga.save.';
const pre = () => scopeKey(PREFIX0);           // the active player profile's saves (profiles.js)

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

export function readSlot(slot) {
  try { const raw = localStorage.getItem(pre() + slot); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export async function writeSlot(slot, save, opts = {}) { return writeSlotSync(slot, save, opts); }
// the same, done when it returns (the suspend save: the page may be gone a moment later); opts.backup false: no .bak
export function writeSlotSync(slot, save, opts = {}) {
  try {
    const P = pre(); const old = opts.backup === false ? null : localStorage.getItem(P + slot);
    if (old) { try { localStorage.setItem(P + slot + '.bak', old); } catch { /* the backup does not fit: keep going */ } }
    localStorage.setItem(P + slot, JSON.stringify(save));
    return true;
  } catch {
    // full: try again without the picture
    try { const s = { ...save, header: { ...save.header, thumbnail: null } }; localStorage.setItem(pre() + slot, JSON.stringify(s)); return true; } catch { return false; }
  }
}
// many slots at once (saves read from a file, saves_safe.js): all of them, or on a full storage none (every slot as it
// was).  The saves they replace stay as their copies where there is room.
export function replaceSlots(saves) {
  const P = pre(), old = new Map();
  try { for (const slot of Object.keys(saves)) for (const k of [P + slot, P + slot + '.bak']) old.set(k, localStorage.getItem(k)); } catch { return false; }
  const write = (map) => {
    for (const k of old.keys()) localStorage.removeItem(k);          // (the room the old ones took)
    for (const [slot, save] of Object.entries(saves)) localStorage.setItem(P + slot, JSON.stringify(map(save)));
  };
  let ok = false;
  try { write((s) => s); ok = true; } catch {
    try { write((s) => ({ ...s, header: { ...s.header, thumbnail: null } })); ok = true; } catch { /* not even without the pictures */ }
  }
  if (!ok) { try { for (const k of old.keys()) localStorage.removeItem(k); for (const [k, v] of old) if (v !== null) localStorage.setItem(k, v); } catch { /* they fitted before */ } return false; }
  for (const slot of Object.keys(saves)) { const v = old.get(P + slot); if (v) { try { localStorage.setItem(P + slot + '.bak', v); } catch { break; } } }
  return true;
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

export function listSaves(nManual = 16, nAuto = 3) {
  return [...autoSlots(nAuto), ...manualSlots(nManual)].map((slot) => ({ slot, kind: slot.startsWith('auto') ? 'auto' : 'manual', save: readSlot(slot) }));
}
// the suspend save (doc 11 C11.4): written at once when the app goes to the background (resume.js); Continue offers it
export const SUSPEND = 'suspend';
// which of two saves is newer: the running number first (a device clock set back made an old save look newer, doc 21
// M4), then the time; a save from before the numbers has none and is older than any that has one
export function newer(a, b) {
  const sa = a && a.header ? a.header.seq ?? -1 : -2, sb = b && b.header ? b.header.seq ?? -1 : -2;
  if (sa !== sb) return sa > sb;
  return String((a && a.header && a.header.saved_at) || '') > String((b && b.header && b.header.saved_at) || '');
}
export function latestSave(nManual = 16, nAuto = 3) {
  let best = null;
  for (const s of [...listSaves(nManual, nAuto), { slot: SUSPEND, kind: 'suspend', save: readSlot(SUSPEND) }]) if (s.save && s.save.header && (!best || newer(s.save, best.save))) best = s;
  return best;
}
// the autosave slot to write next: an empty one, else the oldest
export function nextAutoSlot(nAuto = 3) {
  let pick = null;
  for (const slot of autoSlots(nAuto)) {
    const s = readSlot(slot); if (!s || !s.header) return slot;
    if (!pick || newer(pick.save, s)) pick = { slot, save: s };
  }
  return pick.slot;
}
// the running number of the next save (kept per player, and never below the highest one there is)
export function nextSeq() {
  let n = 0;
  try { n = Number(localStorage.getItem(pre() + 'seq')) || 0; } catch { /* no storage */ }
  for (const s of [...listSaves(), { save: readSlot(SUSPEND) }]) if (s.save && s.save.header && s.save.header.seq > n) n = s.save.header.seq;
  n += 1;
  try { localStorage.setItem(pre() + 'seq', String(n)); } catch { /* full: the number is still right next time (from the saves) */ }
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

export async function makeSave(slot, kind, header, body) {
  return { format: FORMAT, format_version: FORMAT_VERSION, game_version: GAME_VERSION,
    header: { slot, kind, saved_at: new Date().toISOString(), platform: 'web', ...header, seq: nextSeq() }, checksum: await digest(canonical(body)), body };
}

// the same at once, for the suspend save: no wait for a hash (FNV-1a, which verify() reads too)
export function makeSaveSync(slot, kind, header, body) {
  return { format: FORMAT, format_version: FORMAT_VERSION, game_version: GAME_VERSION,
    header: { slot, kind, saved_at: new Date().toISOString(), platform: 'web', ...header, seq: nextSeq() }, checksum: fnv1a(canonical(body)), body };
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
