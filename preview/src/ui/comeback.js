// When the phone runs out of memory.
//
//   the app says so      MainActivity.onTrimMemory -> window.__rathayugaMemory(level); from Android 14 on it is told little of that, so the page also
//                        looks at DeviceBridge's "mem_low" (thermal.js reads the phone every 2 s).  What can be read again is let go: people, goods,
//                        spare animals and spoken lines nobody uses, and land and towns he has left (render/memory.js trim).
//   the page was ended   MainActivity.onRenderProcessGone: Android stopped the page for its memory.  The app makes a new one with ?back=<how often>
//   the picture was lost the graphics chip dropped everything (webglcontextlost).  Sending it all again from here would need every picture and mesh
//                        kept twice; the game is saved, and the page starts again with ?back=
// Then the game goes on by itself from the last save, with one plain line.  A second time within ten minutes it comes back in its lightest form.
import { trim, memory } from '../render/memory.js';
import { suspendSave } from './resume.js';

export const WORDS = {
  back: { en: 'The phone was out of memory. You go on from your last save.', hi: 'फ़ोन की मेमरी भर गई थी। आप पिछली सेव से आगे बढ़ रहे हैं।' },
  smooth: { en: 'Smooth play is on. You can change it in Settings.', hi: 'तेज़ खेल चालू है। इसे सेटिंग्स में बदल सकते हैं।' },
};
const say = (ui, k, s) => { if (ui.game) ui.game.hud.toast(WORDS[k][ui.lang === 'hi' ? 'hi' : 'en'], s); };
export const state = { back: 0, lost: 0, trims: 0, levels: [], went: null };
let lastTrim = -1e9;

// level: Android's ComponentCallbacks2 numbers (5, 10, 15 while the game is in front, 20 to 80 behind another app)
export function memoryCall(level) {
  const now = performance.now(), hard = level >= 15; state.levels.push(level); if (state.levels.length > 20) state.levels.shift();
  if (now - lastTrim < (hard ? 1500 : 10000)) return null; lastTrim = now; state.trims++; return trim(hard);
}
export function againUrl(n) { const u = new URL(location.href); u.searchParams.set('back', String(n)); return u.href; }

export function installComeback(ui, { canvas, phone, params, thermal }) {
  window.__rathayugaMemory = (level) => { memoryCall(Number(level) || 0); return true; };
  setInterval(() => { const d = thermal && thermal.dev; if (d && d.mem_low && performance.now() - lastTrim > 20000) memoryCall(15); }, 2000);
  state.back = Math.max(0, Number(params.get('back')) || 0);
  if (phone) canvas.addEventListener('webglcontextlost', () => {
    if (state.lost++) return; suspendSave(ui, 'picture');
    // (hidden: the page starts again when he looks at it, not behind another app)
    const go = () => { if (document.visibilityState === 'hidden') { document.addEventListener('visibilitychange', go, { once: true }); return; } state.went = againUrl(state.back + 1); if (params.get('stay') !== '1') location.replace(state.went); };
    setTimeout(go, 600);
  });
  if (state.back) goOn(ui);
}
async function goOn(ui) {
  const wait = (f, s) => new Promise((ok) => { const t0 = performance.now(), i = setInterval(() => { if (f() || performance.now() - t0 > s * 1000) { clearInterval(i); ok(f()); } }, 200); });
  if (!(await wait(() => ui.game && (ui.mode === 'title' || ui.mode === 'menu'), 300))) return;
  await ui.continueGame(); if (await wait(() => ui.mode === 'play', 180)) say(ui, 'back', 6);
}
// Auto on a phone that stays slow although less and less is drawn: "Smooth play" from now on (it is in the settings, so it stays), said once
export function goSmooth(ui) { if (!ui || !ui.settings || ui.settings.quality !== 'auto') return false; ui.setSetting('quality', 'balanced', false); say(ui, 'smooth', 5); return true; }
export const memoryRowNow = () => memory.row.name;
