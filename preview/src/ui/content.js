// The rest of the game's files on a phone (doc 18 MO4).  The Android app holds a first pack (preview/pack_split.mjs:
// the cold open, chapter 1 and the town around the school); the other tiles, characters, props and animals come once,
// in the background, on first play (the app's downloader, android/ ContentPacks.java), and are served from the app's
// own files on the same address afterwards.  This module knows which files are still to come, so the page plays
// without them and never asks for one before it is there:
//   - a tile still to come is not loaded (World.load, main.js stream()); the far land covers its square;
//   - a person whose body is still to come is played by an ordinary body that is here, of his sex and age (bodyUrl,
//     main.js loadCharacter), and gets his own out of the player's sight once it is in (src/game/swap.js);
//   - a model still to come (props, animals, the near trees, the carts' bullocks) waits for its pack (wait, gltf.js) and
//     comes into the world when it is in (life.js, world.js: their own lists only wait for what is here).
// manifest.content names the list (assets/content.json: { packs: [{ id, bytes }], rest: { path: pack id } }); a page
// without it (the desktop page, the web) has everything and this module does nothing.  The app answers
// window.RathayugaContent.state() = { online, packs: [{ id, state: waiting|downloading|checking|ready, got, bytes }] },
// read once a second until every pack is in.  No answer (a browser): the rest never comes, the first pack plays.
// window.__preview.content(): the state, for the tests and the chip (content_chip.js).
import { standFor } from '../game/cast.js';

const st = { split: false, rest: new Map(), packs: new Map(), online: false, bridge: false, dir: '', standIns: [], timer: 0, waits: new Map(), on: [], arrived: [] };

function relOf(url) {
  try {
    const u = new URL(url, location.href);
    if (u.origin !== location.origin) return null;
    const p = decodeURIComponent(u.pathname);
    return p.startsWith(st.dir) ? p.slice(st.dir.length) : null;
  } catch { return null; }
}
const packIn = (id) => { const p = st.packs.get(id); return !!(p && p.state === 'ready'); };

function poll() {
  let s = null;
  try { s = JSON.parse(window.RathayugaContent.state()); } catch { s = null; }
  if (!s || !Array.isArray(s.packs)) return;
  st.online = !!s.online;
  for (const q of s.packs) {
    const p = st.packs.get(q.id); if (!p) continue;
    const was = p.state;
    p.state = String(q.state || 'waiting'); if (!p.seen.includes(p.state)) p.seen.push(p.state); p.got = Number(q.got) || 0; p.bytes = Number(q.bytes) || p.bytes; p.error = q.error || null;
    // the phone is full: the app says so in Android's words and tries again by itself.  Over once the pack goes on by more than a last few kB
    const full = p.state !== 'ready' && /ENOSPC|EDQUOT|No space left/i.test(p.error || '');
    if (!full) p.fullAt = null; else if (p.state === 'waiting' || p.fullAt == null) p.fullAt = p.got;
    p.full = full && p.got < p.fullAt + 2e6;
    if (p.state === 'ready' && was !== 'ready') arrive(q.id);
  }
  if ([...st.packs.values()].every((p) => p.state === 'ready')) { clearInterval(st.timer); st.timer = 0; }
}
function arrive(id) {
  st.arrived.push({ id, at: Math.round(performance.now()) });
  const list = st.waits.get(id) || []; st.waits.delete(id);
  for (const ok of list) ok();
  for (const fn of st.on) { try { fn(id); } catch (e) { console.error(e); } }
}

export const content = {
  // after the manifest: read the list (if the manifest names one) and ask the app how far its packs are
  async init(base, manifest) {
    st.dir = new URL('.', location.href).pathname;
    if (!manifest || !manifest.content) return;
    let list = null;
    try { list = await fetch(base + manifest.content).then((r) => (r.ok ? r.json() : null)); } catch { list = null; }
    if (!list || !list.rest) return;
    st.split = true;
    for (const p of list.packs || []) st.packs.set(p.id, { id: p.id, state: 'waiting', seen: [], got: 0, bytes: p.bytes || 0, files: p.files || 0 });
    for (const [r, id] of Object.entries(list.rest)) st.rest.set(r, id);
    st.bridge = typeof window.RathayugaContent === 'object' && !!window.RathayugaContent && typeof window.RathayugaContent.state === 'function';
    if (st.bridge) { poll(); if ([...st.packs.values()].some((p) => p.state !== 'ready')) st.timer = setInterval(poll, 1000); }
  },
  get split() { return st.split; },
  // the file is here (in the first pack, or its pack is in)
  has(url) {
    if (!st.split) return true;
    const r = relOf(url); const id = r && st.rest.get(r);
    return !id || packIn(id);
  },
  // null when the file is here; else a promise that resolves when its pack is in (never fails: offline it waits)
  wait(url) {
    if (!st.split) return null;
    const r = relOf(url); const id = r && st.rest.get(r);
    if (!id || packIn(id)) return null;
    return new Promise((ok) => { if (!st.waits.has(id)) st.waits.set(id, []); st.waits.get(id).push(ok); });
  },
  // all the files of a tile are here
  tileReady(tile, base = 'assets/') {
    if (!st.split || !tile) return true;
    return [tile.terrain, tile.static_pbr || tile.static, tile.placements, tile.ground].every((f) => !f || this.has(base + f));
  },
  // the body to load for a person: their own, or while it is still to come one that is here (same sex, not the hero's)
  bodyUrl(url, manifest, base = 'assets/') {
    if (!st.split || this.has(url) || !manifest) return url;
    const all = manifest.characters || [];
    const c = all.find((x) => base + x.glb === url);
    const here = all.filter((x) => this.has(base + x.glb));
    if (!here.length) return url;
    const sex = (c && c.sex) || 'male';
    // an ordinary body of his age and sex, never a king's (cast.js); only a page without them borrows a named one
    const like = c && standFor(c.id, sex, (id) => here.some((x) => x.id === id));
    if (like) { st.standIns.push({ want: c.id, body: like }); return base + here.find((x) => x.id === like).glb; }
    let pool = here.filter((x) => (x.sex || 'male') === sex && x.id !== manifest.hero);
    if (!pool.length) pool = here.filter((x) => (x.sex || 'male') === sex);          // (the hero's own body before one of the other sex: Kunti and Gandhari were two men while Vasanti was played)
    if (!pool.length) pool = here.filter((x) => x.id !== manifest.hero);
    if (!pool.length) pool = here;
    const key = (c && c.id) || url; let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    const pick = pool[h % pool.length];
    st.standIns.push({ want: c ? c.id : url, body: pick.id });
    return base + pick.glb;
  },
  // whether the body with this id is here (cast.js, swap.js)
  bodyHere(id, manifest, base = 'assets/') {
    if (!st.split || !manifest) return true;
    const c = (manifest.characters || []).find((x) => x.id === id); return !!c && this.has(base + c.glb);
  },
  // fn(packId) when a pack comes in
  onArrive(fn) { st.on.push(fn); },
  state() {
    const packs = [...st.packs.values()].map((p) => ({ ...p, seen: p.seen.slice() }));
    const bytes = packs.reduce((s, p) => s + p.bytes, 0), got = packs.reduce((s, p) => s + (p.state === 'ready' ? p.bytes : Math.min(p.got, p.bytes)), 0);
    return { split: st.split, bridge: st.bridge, online: st.online, full: packs.some((p) => p.full), packs, ready: st.split ? packs.every((p) => p.state === 'ready') : true,
      fraction: bytes ? got / bytes : 1, bytes, got, waiting: [...st.waits.entries()].map(([id, l]) => [id, l.length]), rest: st.rest.size,
      standIns: st.standIns.slice(-40), arrived: st.arrived.slice() };
  },
};
