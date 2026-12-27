// The suspend save (doc 11 C11.4, doc 18 MO1): when the app is put away (the tab hidden, the page closed, the phone
// app paused), the game writes the `suspend` slot at once: where the hero stands, the mission and its last checkpoint,
// the time of day, money, things carried, the wanted level.  No picture is drawn for it (the page is going away: it
// reuses the last autosave's) and no hash is waited for (FNV-1a), so it is done in a few milliseconds on the main
// thread.  On the next start the title offers it as Continue (saves.js latestSave), and the wanted level comes back
// with it (a player cannot escape the watch by closing the app).
//   window.__rathayugaSuspend(): the Android app calls it from onPause (android/.../MainActivity.java).
import { activeEntry } from '../game/heroes_rules.js';
import * as SV from './saves.js';
import { HEAT } from '../game/player/heat.js';

export function installSuspend(ui) {
  let last = -1e9;
  const go = (why) => {
    // one save per putting away (hidden, then pagehide, then freeze come together)
    const now = performance.now(); if (now - last < 1500) return ui.lastSuspend || null;
    const r = suspendSave(ui, why); if (r) last = now;
    return r;
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') go('hidden'); });
  addEventListener('pagehide', () => go('pagehide'));
  document.addEventListener('freeze', () => go('freeze'));
  window.__rathayugaSuspend = () => !!go('app');
  return go;
}

export function suspendSave(ui, why = 'test') {
  if (!(ui.mode === 'play' || ui.mode === 'pause') || ui.restoring || ui.noAutosave) return null;        // in the game only
  if (ui.direct && navigator.webdriver && ui.P.get('autosave') !== '1') return null;      // the older tests keep their storage clean
  const t0 = performance.now();
  try {
    const { header, body, pos } = ui.savePieces();
    header.thumbnail = ui.lastThumb || null;
    const g = ui.game; const lvl = g && g.heat ? g.heat.level || 0 : 0;
    if (lvl > 0) body.heat = { level: lvl };
    const save = SV.makeSaveSync(SV.SUSPEND, 'suspend', header, body);
    const ok = SV.writeSlotSync(SV.SUSPEND, save, { backup: false });
    if (ok) ui.prof.noteSave(save);
    if (ok && navigator.storage && navigator.storage.persist && !ui.persistAsked) { ui.persistAsked = true; navigator.storage.persist().catch(() => {}); }
    ui.lastSuspend = { why, ok, ms: Math.round((performance.now() - t0) * 10) / 10, position: pos, mission: header.mission, checkpoint: header.checkpoint,
      time: body.world.time, hero: header.active_hero, money: activeEntry(save).purse, items: (activeEntry(save).inventory || []).length, heat: lvl, saved_at: save.header.saved_at };
    return ui.lastSuspend;
  } catch (e) {
    console.warn('suspend save', e);
    return null;
  }
}

// the wanted level of a suspend save, back after the load: the watch searches round where the hero is
export function restoreHeat(g, save) {
  const L = Math.min(5, Math.round((save && save.body && save.body.heat && save.body.heat.level) || 0));
  const H = g && g.heat; if (!H || L <= 0) return 0;
  H.level = L; H.seen = false; H.unseenT = 0; H.seenHold = 0;
  H.lastSeen = g.heroF0().clone();
  H.burst = Math.max(0, HEAT.count[L] - H.standingCount()); H.spawnT = Math.min(H.spawnT || 0, 0.3);
  H.emit(); H.drawHud();
  return L;
}
