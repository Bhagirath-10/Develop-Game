// The device the player uses now (doc 18 MO7): touch, keys and mouse, or a controller.  A Bluetooth pad on a phone
// works the same in the browser and in the Android app (its WebView gives the standard Gamepad API, android/
// MainActivity.java keeps the pad's events going to the page).  A pad in use hides the touch buttons, the stick and the
// pause button (the body gains .pad-on; a phone keeps its own layout, .hero-touch), the prompts and hints show the pad's
// buttons as round glyphs, and a gold ring marks the focused row everywhere; the next touch brings the touch buttons
// back, a key or the mouse the key hints.
// One place for it, read by the HUD, the menus and the hero's controls; nothing here runs per frame.
import { padw } from './pad_words.js';

const S = { mode: null, toastT: 0, toastAt: -1e9, lang: 'en', installed: false };
const touchy = () => matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/.test(navigator.userAgent);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// what a key or the mouse makes it: on a phone still touch (a volume or Back key, a browser's own mouse event after a tap,
// a small keyboard: the keys work, but no words of keys and mouse ever stand on a phone)
export const keysMode = () => (touchy() ? 'touch' : 'kb');
export function inputMode() { if (!S.mode) S.mode = touchy() ? 'touch' : 'kb'; return S.mode; }
export const padOn = () => inputMode() === 'pad';
export function setPadLang(l) { S.lang = l === 'hi' ? 'hi' : 'en'; }

export function setInputMode(m) {
  const was = inputMode(); if (m === was) return;
  S.mode = m;
  document.body.classList.toggle('pad-on', m === 'pad');
  if (m === 'pad') toast();
  dispatchEvent(new CustomEvent('inputmode', { detail: { mode: m, was } }));
}
// a pad's button or stick was used (src/ui/ui.js and src/game/player/input.js poll the pad)
export function notePad() { if (S.mode !== 'pad') setInputMode('pad'); }

// a button of the pad as a glyph (the standard layout's names: A B X Y LB RB LT RT, ⧉ View, ≡ Menu, L3 R3)
const COL = { A: 'a', B: 'b', X: 'x', Y: 'y' };
export function glyph(n) { return `<kbd class="pg${COL[n] ? ' pg-' + COL[n] : n.length > 1 ? ' pg-w' : ''}">${esc(n)}</kbd>`; }
// the sign of a control for the device in use: a key cap, a pad glyph, or nothing on touch (no key letters on a phone)
export function keyCap(kb, pad) { const m = inputMode(); return m === 'touch' ? '' : m === 'pad' ? (pad ? glyph(pad) : '') : `<kbd>${esc(kb)}</kbd>`; }

function toast() {
  const now = performance.now(); if (now - S.toastAt < 30000) return; S.toastAt = now;     // once, not at every switch back
  let t = document.getElementById('pm-toast');
  if (!t) { t = document.createElement('div'); t.id = 'pm-toast'; document.body.appendChild(t); }
  t.innerHTML = `<i></i>${esc(padw(S.lang, 'pad_on'))}`; t.classList.add('on');
  clearTimeout(S.toastT); S.toastT = setTimeout(() => t.classList.remove('on'), 1800);
}

const CSS = `
kbd.pg { display: inline-block; box-sizing: border-box; min-width: 20px; height: 20px; padding: 0 5px; margin-right: 6px; vertical-align: middle; border-radius: 10px !important;
  border: 1px solid rgba(255,255,255,0.45) !important; background: #4a4038 !important; color: #fff !important; font: 700 12px/18px system-ui, sans-serif !important; text-align: center; }
kbd.pg-a { background: #3f8f3f !important; } kbd.pg-b { background: #b8432f !important; } kbd.pg-x { background: #3567b0 !important; }
kbd.pg-y { background: #d0a021 !important; color: #1b140d !important; } kbd.pg-w { border-radius: 5px !important; font-size: 11px !important; }
body.pad-on #hero-ui .hc-touch, body.pad-on .hc-stick, body.pad-on #run, body.pad-on #game-ui .g-touch, body.pad-on .ui-pausebtn { display: none !important; }
body.hero-touch.pad-on .hc-prompt.on, body.hero-touch.pad-on #game-ui .g-prompt.on { display: block !important; }
body.hero-touch.pad-on #hero-ui kbd.pg, body.hero-touch.pad-on #game-ui kbd.pg { display: inline-block !important; }
body.hero-touch.pad-on .pt-chip { display: flex; }
body.pad-on #ui [data-f].focus, body.pad-on .pn-focus { outline: 2px solid #f3d08a !important; outline-offset: 2px; }
body.pad-on #ui .jy-node.focus { outline: none !important; }        /* the Journey's chapter node has its own round ring */
#pm-toast { position: fixed; left: 50%; top: 12%; transform: translateX(-50%); z-index: 40; display: none; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 18px;
  background: rgba(16,11,6,0.9); border: 1px solid rgba(217,164,65,0.7); color: #f4ead6; font: 600 14px/1.2 system-ui, sans-serif; pointer-events: none; }
#pm-toast.on { display: flex; animation: gfade 0.2s; }
#pm-toast i { width: 22px; height: 14px; border-radius: 7px; border: 2px solid #d9a441; position: relative; }
#pm-toast i::after { content: ""; position: absolute; right: 3px; top: 3px; width: 4px; height: 4px; border-radius: 50%; background: #d9a441; }
.pn-hint { position: fixed; left: 50%; bottom: calc(10px + var(--sa-b, 0px)); transform: translateX(-50%); z-index: 30; display: none; gap: 14px; padding: 4px 12px; border-radius: 14px;
  background: rgba(16,11,6,0.82); color: #f4ead6; font: 600 13px/1.4 system-ui, sans-serif; pointer-events: none; white-space: nowrap; }
.pn-hint.on { display: flex; } .pn-hint span { display: flex; align-items: center; }
.mp-cross { display: none; position: absolute; left: 50%; top: 50%; width: 26px; height: 26px; margin: -13px 0 0 -13px; pointer-events: none; z-index: 2; }
.mp-cross::before, .mp-cross::after { content: ""; position: absolute; background: #fff3cf; box-shadow: 0 0 2px #000; }
.mp-cross::before { left: 12px; top: 0; width: 2px; height: 26px; } .mp-cross::after { top: 12px; left: 0; height: 2px; width: 26px; }
body.pad-on .mp-cross { display: block; }
`;

// once, early (src/ui/ui.js): the listeners that tell the device apart
export function installPadMode() {
  if (S.installed) return; S.installed = true;
  inputMode();
  if (!document.getElementById('padmode-css')) { const st = document.createElement('style'); st.id = 'padmode-css'; st.textContent = CSS; document.head.appendChild(st); }
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') setInputMode('touch');
    else if (e.pointerType === 'mouse' && S.mode === 'pad' && e.isTrusted) setInputMode(keysMode());
  }, true);
  addEventListener('touchstart', () => setInputMode('touch'), { capture: true, passive: true });
  // a key of a keyboard (not a pad's button the WebView passed on as a key: those carry no key code or a "Gamepad" one)
  addEventListener('keydown', (e) => { if (S.mode === 'pad' && e.isTrusted && e.code && !/^Gamepad|^(Unidentified|GoBack|BrowserBack)$/.test(e.code) && !/^Gamepad/.test(e.key || '')) setInputMode(keysMode()); }, true);
}
