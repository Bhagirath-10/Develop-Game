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
export function latestSave(nManual = 16, nAuto = 3) {
  let best = null;
  for (const s of [...listSaves(nManual, nAuto), { slot: SUSPEND, kind: 'suspend', save: readSlot(SUSPEND) }]) if (s.save && s.save.header && (!best || s.save.header.saved_at > best.save.header.saved_at)) best = s;
  return best;
}
// the autosave slot to write next: an empty one, else the oldest
export function nextAutoSlot(nAuto = 3) {
  let pick = null;
  for (const slot of autoSlots(nAuto)) {
    const s = readSlot(slot); if (!s) return slot;
    if (!pick || s.header.saved_at < pick.at) pick = { slot, at: s.header.saved_at };
  }
  return pick.slot;
}

export async function makeSave(slot, kind, header, body) {
  return { format: FORMAT, format_version: FORMAT_VERSION, game_version: GAME_VERSION,
    header: { slot, kind, saved_at: new Date().toISOString(), platform: 'web', ...header }, checksum: await digest(canonical(body)), body };
}

// the same at once, for the suspend save: no wait for a hash (FNV-1a, which verify() reads too)
export function makeSaveSync(slot, kind, header, body) {
  return { format: FORMAT, format_version: FORMAT_VERSION, game_version: GAME_VERSION,
    header: { slot, kind, saved_at: new Date().toISOString(), platform: 'web', ...header }, checksum: fnv1a(canonical(body)), body };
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
  return out;
}
