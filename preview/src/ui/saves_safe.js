// Saves that do not lose the player's game (docs/design/21-open-world-bugs.md, package P4):
//   M1  a broken save: its copy (the .bak saves.js writes before each save) is tried, then (Continue) the next newest
//       whole save; the player is told which one was opened;
//   M3  a load that goes wrong: back to the title, the saves untouched (no autosave until a load or a new game is
//       whole; before, play started on the half-put-back game and the autosaves wrote it over the good saves);
//   M2  a save that did not fit: the player is told ("Not saved"), an autosave is tried again a minute later;
//   M7  quiet free play is saved every five minutes (a crash cost everything since the last mission);
//   M4  the newest save by its running number, not the device clock (saves.js newer);
//   M8  an old save is brought up to the format of now, a newer one is refused (saves.js migrate);
//   O7  a loading screen that hangs: after 40 s a way back to the title.
// Hooks: ui.js loadSlot / continueGame / saveTo / autosave / enterPlay call the functions here.
import * as SV from './saves.js';

const W = {
  en: { opened_copy: 'Broken save: its copy opened', opened_older: 'Broken save: older one opened', load_failed: 'This save could not be opened. Your saves are kept.',
    not_saved: 'Not saved. Free some space.', newer_game: 'This save is from a newer game.', still_loading: 'Still loading…', back_title: 'Back to title' },
  hi: { opened_copy: 'सेव ख़राब था: उसकी प्रति खुली', opened_older: 'सेव ख़राब था: पुराना वाला खुला', load_failed: 'यह सेव नहीं खुला। बाकी सेव सुरक्षित हैं।',
    not_saved: 'सेव नहीं हुआ। थोड़ी जगह खाली करें।', newer_game: 'यह सेव खेल के नए संस्करण का है।', still_loading: 'खेल अभी खुल रहा है…', back_title: 'मुख्य पर्दे पर लौटें' },
};
export const sw = (lang, k) => (W[lang] || W.en)[k] || W.en[k];
export const AUTOSAVE_QUIET_S = 300;
export const LOAD_STUCK_S = 40;

// a whole save in this slot: the file, else its copy; { save, copy } or { why } ('none' | 'broken' | 'newer')
export async function readWhole(slot) {
  let why = 'none';
  for (const [name, copy] of [[slot, false], [slot + '.bak', true]]) {
    const raw = SV.readSlot(name); if (!raw) continue;
    if (raw.format === SV.FORMAT && (raw.format_version ?? 0) > SV.FORMAT_VERSION) { why = 'newer'; continue; }
    if (!(await SV.verify(raw))) { why = why === 'newer' ? why : 'broken'; continue; }
    const m = SV.migrate(raw); if (!m) { why = 'broken'; continue; }
    return { save: m, copy };
  }
  return { why };
}
// the save Continue opens: the newest whole one (its copy if the file is broken, else the one before it)
export async function pickContinue(nManual = 16, nAuto = 3) {
  const slots = [...SV.autoSlots(nAuto), ...SV.manualSlots(nManual), SV.SUSPEND];
  const list = [];
  for (const slot of slots) {
    const h = SV.readSlot(slot) || SV.readSlot(slot + '.bak');          // (a file that no longer parses: its copy's date)
    if (h && h.header) list.push({ slot, head: h });
  }
  list.sort((a, b) => (SV.newer(a.head, b.head) ? -1 : SV.newer(b.head, a.head) ? 1 : 0));
  for (let i = 0; i < list.length; i++) {
    const r = await readWhole(list[i].slot);
    if (r.save) return { slot: list[i].slot, save: r.save, note: r.copy ? 'copy' : i > 0 ? 'older' : null };
  }
  return null;
}
// a slot the player chose (Load, a chapter): the file or its copy, never another save in its place
export async function pickSlot(slot) {
  const r = await readWhole(slot);
  return r.save ? { slot, save: r.save, note: r.copy ? 'copy' : null } : { slot, why: r.why };
}

// a save that did not fit: the line under the wheel says so for a while; an autosave tries again in a minute
export function saveFailed(u, kind) {
  const el = u.savingEl; if (el) {
    el.querySelector('span').textContent = sw(u.lang, 'not_saved'); el.classList.add('on', 'bad');
    clearTimeout(u._saveBadT); u._saveBadT = setTimeout(() => { el.classList.remove('bad'); if (!u.saving) el.classList.remove('on'); }, 5000);
  }
  u.lastSaveFailed = { kind, at: Date.now() };
  if (kind !== 'manual') { clearTimeout(u._saveRetryT); u._saveRetryT = setTimeout(() => { if (u.mode === 'play' || u.mode === 'pause') u.autosave(); }, 60000); }
}

// quiet free play is saved now and then (called from the Ui's update with the frame's time)
export function tickQuietSave(u, dt) {
  const g = u.game;
  const quiet = u.mode === 'play' && g && !g.runner.busy && !g.passResult && !g.failInfo && !g.endingRunning && !g.coldOpen && !(g.heat && g.heat.level > 0) && !u.restoring && !u.noAutosave;
  if (!quiet) return;
  u.quietT = (u.quietT || 0) + dt;
  if (u.quietT >= AUTOSAVE_QUIET_S) { u.quietT = 0; u.autosave(); }
}

// the loading screen: after LOAD_STUCK_S seconds with no step a line and Back to title
export function watchLoading(u, t0) {
  let last = performance.now(), lastF = -1, btn = null;
  const id = setInterval(() => {
    if (u.mode !== 'loading') { clearInterval(id); if (btn) btn.remove(); return; }
    const f = u.loadFrac ?? 0; if (f !== lastF) { lastF = f; last = performance.now(); }
    if (!btn && performance.now() - last > (u.loadStuckS ?? LOAD_STUCK_S) * 1000 && u.loadEl) {
      btn = document.createElement('div'); btn.className = 'ls-stuck'; btn.dataset.ui = 'load_stuck';
      btn.innerHTML = `<span></span><button type="button" data-ui="load_back"></button>`;
      btn.querySelector('span').textContent = sw(u.lang, 'still_loading'); btn.querySelector('button').textContent = sw(u.lang, 'back_title');
      btn.querySelector('button').addEventListener('click', () => { clearInterval(id); btn.remove(); u.loadAborted = true; u.noAutosave = true; u.quitToTitle(); });
      u.loadEl.appendChild(btn);
    }
  }, 1000);
  return () => { clearInterval(id); if (btn) btn.remove(); };
}

let cssDone = false;
export function savesCss() {
  if (cssDone || typeof document === 'undefined') return; cssDone = true;
  const s = document.createElement('style');
  s.textContent = `.ui-saving.bad span { color: #ffb4a0; } .ui-saving.bad svg { display: none; }
  .ls-stuck { position: absolute; left: 50%; bottom: 12%; transform: translateX(-50%); display: flex; gap: 14px; align-items: center; color: #f2e6cc; font: 15px var(--sans, sans-serif); }
  .sv-file { display: flex; gap: 10px; margin: 18px 0 0; } .sv-note + .sv-file { justify-content: center; }
  .ls-stuck button { padding: 8px 16px; border-radius: 8px; border: 1px solid rgba(217,164,65,.7); background: rgba(20,14,8,.85); color: #f2e6cc; font: inherit; pointer-events: auto; cursor: pointer; }`;
  document.head.appendChild(s);
}

// ---------------------------------------------------------------- what he carries and rides (doc 21 M9, D14)
// The save kept what he owns (econ.kit) but not which long weapon is on his back, the one in his hand, the shield on
// the arm, the four quick slots of the bag, nor the horse he rode: after a load the mace was back on the horse and
// the horse gone.  Kept now, and put back after the load (the horse beside him, mounted again if he rode).
const LONG = new Set(['bow', 'spear', 'mace']);
export function heroKit(g) {
  const h = g && g.c && g.c.heroControls; if (!h) return null;
  const w = h.weapons, m = h.mount;
  return { back: w.back, horseCarries: w.horseCarries.slice(), selected: w.selected, shieldOn: !!w.shieldOn,
    quick: h.satchel && Array.isArray(h.satchel.quick) ? h.satchel.quick.slice() : null,
    horse: !!(m && m.horse), riding: !!(m && m.riding) };
}
export async function restoreKit(g, k) {
  const h = g && g.c && g.c.heroControls; if (!h || !k || typeof k !== 'object') return false;
  const w = h.weapons;
  if (LONG.has(k.back)) {
    const carries = Array.isArray(k.horseCarries) ? k.horseCarries.filter((x) => LONG.has(x) && x !== k.back) : w.horseCarries;
    w.back = k.back; w.horseCarries = carries;
  }
  if (typeof k.selected === 'string' && (w.carried(k.selected) || k.selected === 'fists')) w.selected = k.selected;
  w.drawn = false; w.shieldOn = !!k.shieldOn && w.hasShield && w.selected !== 'bow';
  w.refresh();
  if (Array.isArray(k.quick) && h.satchel && k.quick.length === h.satchel.quick.length && k.quick.every((x) => x === null || typeof x === 'string')) h.satchel.quick = k.quick.slice();
  // his own horse: beside him (not running in from afar), and under him again if he rode
  const m = h.mount;
  if ((k.horse || k.riding) && m && !h.moves.swim) {
    try {
      if (!m.horse) await m.spawnHorse();
      const x = m.horse; if (!x) return true;
      const s = h.state; const side = { x: Math.cos(s.yaw), z: -Math.sin(s.yaw) };
      const p = h.freeSpot(s.pos.clone().set(s.pos.x + side.x * 2.2, s.pos.y, s.pos.z + side.z * 2.2), 4, 1.2) || s.pos.clone();
      x.pos.copy(p); x.H.o.position.copy(p); x.yaw = s.yaw; x.state = 'waiting'; x.speed = 0;
      if (k.riding) m.mount();
    } catch (e) { console.warn('horse back', e); }
  }
  return true;
}

// ---------------------------------------------------------------- test hooks (test_saves.mjs: window.__preview.ui.saves2)
export function savesTestApi(u) {
  return {
    state: () => ({ noAutosave: !!u.noAutosave, restoring: !!u.restoring, lastLoad: u.lastLoad || null, lastSave: u.lastSave || null, lastSaveFailed: u.lastSaveFailed || null,
      quietT: Math.round((u.quietT || 0) * 10) / 10, mode: u.mode, savingBad: !!(u.savingEl && u.savingEl.classList.contains('bad')), savingText: u.savingEl ? u.savingEl.textContent : '' }),
    raw: (slot) => { try { return localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('rathayuga.save.' + slot)) || ''); } catch { return null; } },
    keys: () => { try { return Object.keys(localStorage).filter((k) => k.includes('rathayuga.save.')).sort(); } catch { return []; } },
    // the next restore throws half way (a broken body the checksum did not catch, a bug in a system's fromJson)
    breakNextLoad: () => { const s = u.session; const orig = s.restore.bind(s); s.restore = async (save, p) => { s.restore = orig; await orig(save, p); throw new Error('test: broken half way'); }; return true; },
    setQuiet: (t) => { u.quietT = t; },
    autosave: () => u.autosave(),
    file: () => savesFile(),
    readFile: async (text) => { const r = await readSavesFile(text); return r ? Object.keys(r) : null; },
    hold: () => { u.noAutosave = true; },                     // no autosave or suspend save meanwhile (a test step)
    stuckAfter: (s) => { u.loadStuckS = s; },
    hangNextLoad: () => { const s = u.session; const orig = s.restore.bind(s); s.restore = () => { s.restore = orig; return new Promise(() => {}); }; return true; },
    kit: () => heroKit(u.game),
    horseBack: () => horseBack(u.game),
    pickContinue: async () => { const p = await pickContinue(); return p ? { slot: p.slot, note: p.note } : null; },
  };
}

// ---------------------------------------------------------------- a copy in a file (doc 21 M6)
// The saves live in this browser only: clearing it, or removing the app, lost everything.  The Load screen can now
// write all the player's saves to one file and read them back (each one checked; broken ones are left out).
const FW = { en: { to_file: 'To a file', from_file: 'From a file', file_q: 'Replace saves with the file?', file_bad: 'No good save in this file.', file_ok: 'Saves read from the file.' },
  hi: { to_file: 'फ़ाइल में रखें', from_file: 'फ़ाइल से लाएँ', file_q: 'अपने सेव हटाकर फ़ाइल वाले रखें?', file_bad: 'इस फ़ाइल में कोई सही सेव नहीं।', file_ok: 'फ़ाइल के सेव आ गए।' } };
const fw = (lang, k) => (FW[lang] || FW.en)[k] || FW.en[k];
export function savesFile() {
  const saves = {};
  for (const s of [...SV.listSaves(), { slot: SV.SUSPEND, save: SV.readSlot(SV.SUSPEND) }]) if (s.save) saves[s.slot] = s.save;
  return { format: 'rathayuga.saves', format_version: 1, written_at: new Date().toISOString(), saves };
}
// the file's whole saves, ready to write: { slot: save } (null for a file that is not ours)
export async function readSavesFile(text) {
  let j; try { j = JSON.parse(text); } catch { return null; }
  if (!j || j.format !== 'rathayuga.saves' || !j.saves || typeof j.saves !== 'object') return null;
  const out = {};
  const okSlot = (s) => /^(manual_\d{2}|auto_\d|suspend|chapter_\d{2}|eve)$/.test(s);
  for (const [slot, save] of Object.entries(j.saves)) if (okSlot(slot) && (await SV.verify(save)) && SV.migrate(save)) out[slot] = save;
  return Object.keys(out).length ? out : null;
}
export function fileRow(u, body) {
  savesCss();
  const row = document.createElement('div'); row.className = 'sv-file'; body.appendChild(row);
  const mk = (id, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ui-btn'; b.dataset.f = 'p'; b.dataset.ui = id; b.textContent = label; b.addEventListener('click', fn); row.appendChild(b); return b; };
  mk('saves_to_file', fw(u.lang, 'to_file'), () => {
    const blob = new Blob([JSON.stringify(savesFile())], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'rathayuga-saves.json'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });
  const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json'; input.style.display = 'none'; row.appendChild(input);
  input.addEventListener('change', async () => {
    const f = input.files && input.files[0]; input.value = ''; if (!f) return;
    const saves = await readSavesFile(await f.text());
    if (!saves) { u.confirm(fw(u.lang, 'file_bad'), null); return; }
    u.confirm(fw(u.lang, 'file_q'), () => { for (const [slot, save] of Object.entries(saves)) SV.writeSlotSync(slot, save); u.lastFileRead = Object.keys(saves); if (u.render) u.render(); });
  });
  mk('saves_from_file', fw(u.lang, 'from_file'), () => input.click());
  return row;
}

// after a Retry (the hero put back at the checkpoint) his horse, left far behind, stands beside him again (doc 21 D14)
export function horseBack(g, far = 30) {
  const h = g && g.c && g.c.heroControls; const m = h && h.mount; const x = m && m.horse;
  if (!x || m.riding || m.driving || x.state === 'ridden') return false;
  const s = h.state; if (x.pos.distanceTo(s.pos) <= far) return false;
  const side = { x: Math.cos(s.yaw), z: -Math.sin(s.yaw) };
  const p = h.freeSpot(s.pos.clone().set(s.pos.x + side.x * 2.2, s.pos.y, s.pos.z + side.z * 2.2), 4, 1.2) || s.pos.clone();
  x.pos.copy(p); x.H.o.position.copy(p); x.yaw = s.yaw; x.state = 'waiting'; x.speed = 0;
  return true;
}
