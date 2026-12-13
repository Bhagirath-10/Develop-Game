// Player profiles on this device ("who is playing"): each has its own saves, settings and progress.  Kept in
// localStorage like the saves (saves.js): every call is guarded, and a blocked store keeps the profiles for this
// session only.
//
// The record (format 1):
//   { id: 'pf_k3x9a2', name: 'Arjun', crest: 'sun', color: 'saffron', ns: '' | 'p.pf_k3x9a2.',
//     created_at, last_played_at,                      ISO times
//     summary: { chapter, story_pct, done, play_time_s, dharma, money, saved_at },   for the profile cards (no save read)
//     cloud: null }                                    later: { provider: 'google' | 'phone', uid, linked_at, synced_at }
// `ns` is the profile's key space: every other key of the game ('rathayuga.save.auto_1', 'rathayuga.settings.v1', ...)
// is read and written through scopeKey(), which puts it under 'rathayuga.p.<id>.' for that profile.  The first profile
// made on a device has ns '' and so owns the keys the game wrote before there were profiles (old saves are not lost).
// `cloud` stays null: there is no sign-in and no network call here (see preview/README.md, "Player profiles").
const KEY = 'rathayuga.profiles.v1';
const ROOT = 'rathayuga.';
export const MAX_PROFILES = 6;
export const CRESTS = ['sun', 'lotus', 'bow', 'wheel', 'conch', 'mace'];
export const COLORS = { saffron: '#e8933a', crimson: '#c8443a', indigo: '#5b6fd6', green: '#4f9e5c', gold: '#e0ad4f', teal: '#3a9e9a' };
const COLOR_IDS = Object.keys(COLORS);

let cache = null;          // { v: 1, active, list }
const now = () => new Date().toISOString();
const blank = () => ({ v: 1, active: null, list: [] });

function load() {
  if (cache) return cache;
  cache = blank();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw);
      if (j && Array.isArray(j.list)) {
        cache.list = j.list.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string').map(clean);
        cache.active = cache.list.some((p) => p.id === j.active) ? j.active : (cache.list[0] ? cache.list[0].id : null);
      }
    }
  } catch { /* no storage: none yet */ }
  return cache;
}
function store() { try { localStorage.setItem(KEY, JSON.stringify(cache)); return true; } catch { return false; } }
function clean(p) {
  return { id: p.id, name: String(p.name).slice(0, 16), crest: CRESTS.includes(p.crest) ? p.crest : CRESTS[0], color: COLORS[p.color] ? p.color : COLOR_IDS[0],
    ns: typeof p.ns === 'string' ? p.ns : '', created_at: p.created_at || now(), last_played_at: p.last_played_at || null,
    summary: p.summary && typeof p.summary === 'object' ? p.summary : null, cloud: p.cloud && typeof p.cloud === 'object' ? p.cloud : null };
}
// for tests: forget what was read (the next call reads the store again)
export function reloadProfiles() { cache = null; return load(); }

export const listProfiles = () => load().list.slice();
export const activeProfile = () => { const s = load(); return s.list.find((p) => p.id === s.active) || null; };
export const hasProfiles = () => load().list.length > 0;
export const profileById = (id) => load().list.find((p) => p.id === id) || null;

// a key of the game in the active profile's key space
export function scopeKey(key) {
  const p = activeProfile();
  if (!p || !p.ns || !key.startsWith(ROOT)) return key;
  return ROOT + p.ns + key.slice(ROOT.length);
}

export function cleanName(name) { return String(name || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16); }

export function createProfile({ name, crest, color } = {}) {
  const s = load();
  if (s.list.length >= MAX_PROFILES) return null;
  const id = 'pf_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  // the first profile (or the first after the root one was removed) owns the plain keys
  const ns = s.list.some((p) => p.ns === '') ? 'p.' + id + '.' : '';
  const p = clean({ id, name: cleanName(name) || 'Player ' + (s.list.length + 1), crest, color: color || COLOR_IDS[s.list.length % COLOR_IDS.length], ns, created_at: now() });
  s.list.push(p); s.active = id; store();
  return p;
}
export function setActive(id) {
  const s = load(); const p = s.list.find((x) => x.id === id); if (!p) return false;
  s.active = id; p.last_played_at = now(); store();
  return true;
}
export function updateProfile(id, patch) {
  const p = profileById(id); if (!p) return false;
  if (patch.name !== undefined) { const n = cleanName(patch.name); if (n) p.name = n; }
  if (patch.crest && CRESTS.includes(patch.crest)) p.crest = patch.crest;
  if (patch.color && COLORS[patch.color]) p.color = patch.color;
  if (patch.summary) p.summary = { ...patch.summary };
  if (patch.played) p.last_played_at = now();
  store(); return true;
}
// a profile and everything in its key space (saves, settings, progress)
export function deleteProfile(id) {
  const s = load(); const i = s.list.findIndex((p) => p.id === id); if (i < 0) return false;
  const p = s.list[i];
  try {
    const keys = []; for (let k = 0; k < localStorage.length; k++) keys.push(localStorage.key(k));
    for (const k of keys) {
      if (!k || k === KEY || !k.startsWith(ROOT)) continue;
      const own = p.ns ? k.startsWith(ROOT + p.ns) : !k.startsWith(ROOT + 'p.');
      if (own) localStorage.removeItem(k);
    }
  } catch { /* no storage */ }
  s.list.splice(i, 1);
  if (s.active === id) s.active = s.list[0] ? s.list[0].id : null;
  store(); return true;
}
