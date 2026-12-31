// The hero's controls on the screen (doc 11 C12, C12.1): the phone layout like a modern open-world game on a phone
// (a floating stick on the left, big buttons on the right that change with what the hero does, a top bar with the
// weapon, the satchel, a quick-use slot and the whistle), and on every device the bars (prana, bala, dhyana, the
// horse), the weapon wheel, the satchel, the talk menu, the people's answers, the lock-on ring and the dhyana marks.
// Touch buttons act on the press (data-down: src/ui/tap.js leaves them alone) and follow their own finger, so a
// button pressed while the other thumb walks always answers; their size and opacity are the Settings' touch button
// size and opacity (--touch-scale, --touch-op).  The touch stick and the look area are the 3D view's own touches
// (main.js leaves them to this file).
import * as THREE from 'three';
import { placeBubbles } from './label_declutter.js';
import { inTopBand, underWords } from './labelzone.js';      // speech bubbles stay out of the HUD's top band
import { W } from '../game/player/words.js';
import { WHEEL_ORDER } from '../game/player/weapons.js';
import { BAG_OPENS_AT_TAP } from '../game/player/satchel.js';
import { TalkUI } from './talk_ui.js';
import { HudMode } from './hudmode.js';
import { SET_ORDER, SETS, setOf, placeSet, layoutKey, geometry, railPlaces, STICK_R, GAP } from './touch_layout.js';
import { access } from './access.js';
import { keyCap } from './padmode.js';
import { glowTick } from './glow.js';

const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const _v = new THREE.Vector3();

// period signs drawn as small SVGs (no icon font): a fist, a blade, a mace, a spear, a bow, a shield ...
export const ICON = {
  fists: '<path d="M7 14v-4a2 2 0 0 1 4 0v-2a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v6a6 6 0 0 1-6 6h-1a5 5 0 0 1-5-5z"/>',
  sword: '<path d="M18 4l2 2-9 9-2-2zM9 13l2 2-3 3-2-2zM5 19l-1 1"/>',
  mace: '<circle cx="16" cy="8" r="4"/><path d="M13 11l-8 8"/>',
  spear: '<path d="M20 4l-4 1-1 3 1 1 3-1zM15 9L4 20"/>',
  bow: '<path d="M6 4c8 3 11 9 14 16M6 4l14 16M12 8l-4 4"/>',
  shield: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/>',
  satchel: '<path d="M5 9h14l-1 11H6zM9 9V6a3 3 0 0 1 6 0v3"/>',
  whistle: '<path d="M4 12h10a4 4 0 1 1-4 4M14 8l3-3M18 10l3-1"/>',
  jump: '<path d="M12 19V7M7 12l5-5 5 5"/>',
  crouch: '<path d="M6 18h12M8 14l4-3 4 3M12 11V6"/>',
  dodge: '<path d="M5 16a7 7 0 1 1 7 4M5 16l-1-4M5 16l4-1"/>',
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  dhyana: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
  kick: '<path d="M8 4v8l-3 6h4l3-5 6 2"/>',
  block: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  throw: '<circle cx="8" cy="16" r="2.5"/><path d="M10 14c3-5 6-7 10-8"/>',
  more: '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
  meal: '<path d="M4 12h16a8 8 0 0 1-16 0zM8 8c0-2 2-2 2-4M13 8c0-2 2-2 2-4"/>',
  bundle: '<path d="M4 9l8-4 8 4-8 4zM4 9v6l8 4 8-4V9M12 13v6"/>',
  // the context button's signs (doc 18 HUD4): what it will do now
  talk: '<path d="M4 5h16v10H10l-5 4v-4H4z"/>',
  mount: '<path d="M6 20l2-6-3-2 4-7 3 2 5 1 3 4-2 2-3-1-2 7"/>',
  dismount: '<path d="M12 4v10M7 9l5 5 5-5M5 20h14"/>',
  board: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v6M12 14v6M4 12h6M14 12h6"/>',
  pick_up: '<path d="M7 13V7a1.5 1.5 0 0 1 3 0v4M10 11V5a1.5 1.5 0 0 1 3 0v6M13 11V6a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7 5 5 0 0 1-4-2l-3-4a1.5 1.5 0 0 1 2.3-2L7 15"/>',
  mission: '<path d="M12 3l8 9-8 9-8-9z"/><path d="M12 8v5M12 16v.5"/>',
  trade: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 6h6zM19 7l-3 6h6z"/>',
  pray: '<path d="M12 4c2 3 3 5 0 8-3-3-2-5 0-8zM5 15h14a7 4 0 0 1-14 0z"/>',
  drink: '<path d="M8 4h8M9 4v3a6 6 0 1 0 6 0V4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  door: '<path d="M6 21V4h12v17M3 21h18M12 4v17"/><circle cx="9.6" cy="13" r=".8"/><circle cx="14.4" cy="13" r=".8"/>',
  hammer: '<path d="M5 20l8-9M10 5l8 6-3 4-8-6z"/>', eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
};
// the context action -> its sign (the gestures' signs are acts_ui.js's)
const CTX_ICON = { talk: 'talk', mount: 'mount', take_horse: 'mount', dismount: 'dismount', leave_chariot: 'dismount', board: 'board', take_cart: 'board', pick_up: 'pick_up',
  mission: 'mission', gprompt: 'mission', trade: 'trade', sit: 'g_sit', pray: 'pray', drink: 'drink', yield: 'g_yield', stand_up: 'jump', close_gestures: 'close',
  takedown: 'fists', takedown_kill: 'sword', gesture: 'g_namaste', take_stone: 'pick_up', climb_up: 'jump', climb_down: 'dismount', open_cache: 'pick_up', read_stone: 'pray',
  d_in: 'door', d_out: 'door', d_back: 'door', d_talk: 'talk', d_strike: 'hammer', d_look: 'eye', d_mirror: 'eye', d_jar: 'eye', d_map: 'eye', d_arms: 'eye', d_drink: 'drink', d_cloak: 'pick_up', d_ledger: 'pray', d_leaves: 'pray', d_chest: 'pick_up', d_mychest: 'pick_up', d_rest: 'g_sit', d_herbs: 'pick_up', d_offer: 'pray', d_bell: 'pick_up', d_drum: 'pick_up' };
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k] || ''}</svg>`;

// One look for the whole play HUD (the tokens --hud-* are site/index.html's): one translucent dark panel, one corner
// radius, one type scale, the gold only for what is lit or primary.
const CSS = `
#hero-ui { position: fixed; inset: 0; pointer-events: none; z-index: 3; font-family: system-ui, -apple-system, "Segoe UI", "Noto Sans", "Noto Sans Devanagari", sans-serif; color: var(--hud-ink); font-size: var(--hud-fs); }
#hero-ui.hi { font-family: "Noto Sans Devanagari", "Nirmala UI", Mangal, system-ui, sans-serif; }
body.ui-on #hero-ui { visibility: hidden; }
body:has(#game-ui.cine) #hero-ui .hc-touch, body:has(#game-ui.cine) #hero-ui .hc-bars, body:has(#game-ui.cine) #hero-ui .hc-prompt, body:has(#game-ui.cine) #hero-ui .hc-status { visibility: hidden; }
#hero-ui svg { width: 58%; height: 58%; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
/* the bars: under the radar, one thin row split like GTA's (prana | bala | dhyana), the horse's own row under it */
.hc-bars { position: fixed; top: var(--bars-t, 196px); right: var(--rm-r, 10px); width: var(--radar, 180px); display: flex; flex-wrap: wrap; gap: 3px; }
.hc-bar { height: calc(5px * var(--hud, 1)); border-radius: 3px; background: rgba(0,0,0,0.55); overflow: hidden; position: relative; box-shadow: 0 0 0 1px rgba(0,0,0,0.35); }
.hc-bar.prana { flex: 2 1 0; } .hc-bar.bala, .hc-bar.dhyana { flex: 1 1 0; } .hc-bar.horse { flex: 1 1 100%; }
.hc-bar i { position: absolute; left: 0; top: 0; bottom: 0; width: var(--v, 100%); border-radius: 3px; transition: width 0.15s; }
.hc-bar.prana i { background: #6fbf5a; } .hc-bar.bala i { background: #e3c25a; } .hc-bar.dhyana i { background: #6aa8f0; } .hc-bar.horse i { background: #c08a4a; }
.hc-bar.prana.low i { background: #e2553a; } .hc-bar.low i { animation: hclow 0.6s infinite alternate; } @keyframes hclow { to { opacity: 0.45; } }
/* the status (top left): the weapon and what the hero does with it, what he carries, the Dharma wheel */
.hc-status { position: fixed; top: var(--hm-t, 10px); left: var(--st-l, 10px); height: var(--row-h, 44px); max-width: var(--st-w, 40vw); display: flex; align-items: center; gap: 8px; overflow: hidden; }
.hc-status > * { zoom: var(--hud, 1); flex: none; }
.hc-wpn { display: flex; align-items: center; gap: 6px; min-width: 0; flex: 0 1 auto; overflow: hidden; white-space: nowrap; text-shadow: var(--hud-shadow); }
.hc-wpn > * { min-width: 0; flex: none; } .hc-wpn b { flex: 0 1 auto; }
.hc-wpn .ic { display: none; width: 26px; height: 26px; color: var(--hud-ink); filter: drop-shadow(0 1px 2px #000); }
#hero-ui .hc-wpn .ic svg { width: 100%; height: 100%; }
.hc-wpn b { font-weight: 600; color: var(--hud-ink); overflow: hidden; text-overflow: ellipsis; }
.hc-wpn span { color: var(--hud-dim); }
.hc-wpn span:empty { display: none; }
.hc-prompt { position: fixed; right: 16px; bottom: 16px; padding: 6px 12px; background: var(--hud-bg2); border-radius: var(--hud-r); font-size: var(--hud-fs-l); display: none; }
.hc-prompt.on { display: block; } .hc-prompt kbd { display: inline-block; min-width: 18px; text-align: center; padding: 1px 6px; margin-right: 8px; border-radius: 4px; background: var(--hud-ink); color: #1b140d; font: 700 12px/1.4 system-ui; }
.g-right .hc-prompt { position: static; }
.hc-ring { position: fixed; width: 46px; height: 46px; margin: -23px 0 0 -23px; border: 2px solid #ff7a52; border-radius: 50%; box-shadow: 0 0 6px #000; display: none; }
body:has(#game-ui.cine) .hc-ring { visibility: hidden; }          /* (no aim ring over a scene) */
.hc-ring.on { display: block; } .hc-ring::after { content: ""; position: absolute; left: 50%; top: -9px; border: 6px solid transparent; border-top-color: #ff7a52; transform: translateX(-50%); }
.hc-mark { position: fixed; width: 18px; height: 18px; margin: -9px 0 0 -9px; transform: rotate(45deg); border: 2px solid #ff3b2a; background: rgba(255,59,42,0.35); box-shadow: 0 0 6px #000; }
.hc-focus { position: fixed; inset: 0; background: radial-gradient(ellipse at center, rgba(60,70,90,0.08) 30%, rgba(15,22,40,0.62)); box-shadow: inset 0 0 0 3px rgba(143,195,255,0.35); display: none; }
.hc-focus.on { display: block; }
.hc-flash { position: fixed; inset: 0; background: radial-gradient(ellipse at center, rgba(160,20,10,0) 45%, rgba(160,20,10,0.55)); opacity: 0; transition: opacity 0.25s; }
.hc-flash.on { opacity: 1; transition: none; }
.hc-bubble { position: fixed; transform: translate(-50%, -100%); max-width: 240px; padding: 5px 10px; background: rgba(250,240,220,0.94); color: #2a1d10; border-radius: var(--hud-r); font-size: var(--hud-fs); line-height: 1.3; box-shadow: 0 2px 6px rgba(0,0,0,0.5); }
.hc-bubble::after { content: ""; position: absolute; left: 50%; bottom: -8px; border: 5px solid transparent; border-top-color: rgba(250,240,220,0.94); transform: translateX(-50%); }
.hc-panel { position: fixed; z-index: 2; pointer-events: auto; background: var(--hud-bg2); border: 1px solid var(--hud-line); border-radius: var(--hud-r); padding: 8px; display: none; box-sizing: border-box; }
.hc-panel.on { display: block; animation: gfade 0.15s; }
.hc-panel h4 { margin: 0 0 6px; font-size: var(--hud-fs-s); letter-spacing: 0.1em; text-transform: uppercase; color: var(--hud-gold); font-weight: 600; }
/* the talk menu: on the right, under the radar's column (its buttons are put away while it is open) */
.hc-talk { right: 18px; top: calc(var(--rcol-b, 230px) + 14px); width: 270px; max-height: calc(100vh - var(--rcol-b, 230px) - 140px); overflow-y: auto; overscroll-behavior: contain; }
.hc-talk.on { display: grid; grid-template-columns: 1fr; gap: 4px; align-content: start; }
.hc-talk h4 { grid-column: 1 / -1; margin: 0 0 2px; }
.hc-row { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 34px; margin: 0; padding: 4px 10px; background: rgba(255,244,222,0.06); border: 1px solid transparent; border-radius: var(--hud-r); color: var(--hud-ink); font: inherit; font-size: var(--hud-fs-l); text-align: left; cursor: pointer; box-sizing: border-box; }
.hc-row.sel, .hc-row:hover { border-color: var(--hud-gold); background: rgba(227,173,74,0.16); }
.hc-row kbd { min-width: 18px; text-align: center; padding: 0 5px; border-radius: 4px; background: var(--hud-ink); color: #1b140d; font: 700 12px/1.5 system-ui; }
.hc-row small { margin-left: auto; color: var(--hud-dim); font-size: var(--hud-fs-s); }
.hc-satchel { left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(520px, 86vw); max-height: 92vh; overflow-y: auto; }
.hc-satchel .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; }
.hc-satchel .bars { display: flex; gap: 10px; margin: 6px 0 2px; font-size: var(--hud-fs-s); color: var(--hud-dim); }
.hc-close { position: absolute; right: 4px; top: 2px; background: none; border: 0; color: var(--hud-ink); font-size: 22px; cursor: pointer; min-width: 44px; min-height: 44px; }
.hc-wheel { position: fixed; left: 50%; top: 50%; width: 300px; height: 300px; margin: -150px 0 0 -150px; border-radius: 50%; background: radial-gradient(circle, rgba(14,11,8,0.5) 30%, rgba(14,11,8,0.82) 70%); border: 1px solid var(--hud-line); display: none; pointer-events: auto; }
.hc-wheel.on { display: block; animation: gfade 0.12s; }
.hc-wheel .slot { position: absolute; width: 74px; height: 74px; margin: -37px 0 0 -37px; border-radius: 50%; border: 1px solid var(--hud-line); background: rgba(28,20,12,0.85); color: var(--hud-ink); display: flex; flex-direction: column; align-items: center; justify-content: center; font: 600 10px/1.1 inherit; cursor: pointer; }
.hc-wheel .slot svg { width: 32px; height: 32px; } .hc-wheel .slot.cur { border-color: var(--hud-ink); } .hc-wheel .slot.pick { background: var(--hud-gold); color: #1b140d; transform: scale(1.12); }
.hc-wheel .slot.off { opacity: 0.4; } .hc-wheel .slot small { font-weight: 400; font-size: 9px; color: inherit; opacity: 0.8; }
.hc-wheel .mid { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); text-align: center; width: 120px; font-size: var(--hud-fs); }
.hc-wheel .mid small { display: block; color: var(--hud-dim); font-size: 10px; margin-top: 3px; }
/* ---- touch: the stick, the action cluster (bottom right), the top bar (status left of it, the rail right of it) */
.hc-touch { display: none; }
body.hero-touch #run { display: none !important; }
body.hero-touch .hc-touch { display: block; }
body.hero-touch .hc-prompt { display: none !important; }
body.hero-touch #hero-ui kbd, body.hero-touch #game-ui kbd { display: none !important; }
body:not(.hero-touch) .hc-wpn .ic { display: block; }
body.hero-touch .hc-row { min-height: 46px; }
/* see-through by its colours (--op), not by 'opacity': that makes each button a picture of its own on the graphics chip, ten
   a frame on a phone, and where the driver used one again too early a button showed parts of its neighbour */
.hc-btn { --op: var(--bo, max(var(--touch-op, 0.6), 0.72)); position: fixed; transform: translate(-50%, -50%); width: var(--s, 60px); height: var(--s, 60px); border-radius: 50%; border: 1px solid rgba(255,244,222,calc(var(--op) * 0.22)); background: rgba(14,11,8,calc(var(--op) * 0.5)); color: rgba(246,238,221,var(--op));
  display: none; flex-direction: column; align-items: center; justify-content: center; font: 600 10px/1.05 inherit; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; padding: 0; box-sizing: border-box; }
.hc-btn.on { display: flex; } .hc-btn.down, .hc-btn.lit { background: var(--hud-gold); color: #1b140d; border-color: var(--hud-gold); } .hc-btn svg { width: 44%; height: 44%; margin-bottom: 1px; }
.hc-btn.big { font-size: 11px; border-color: rgba(227,173,74,calc(var(--op) * 0.75)); } .hc-btn.big svg { width: 40%; height: 40%; }
.hc-btn[data-hc="context"] { font-size: 11px; border-color: rgba(227,173,74,calc(var(--op) * 0.75)); } .hc-btn[data-hc="context"] svg { width: 38%; height: 38%; }
#hero-ui.hi .hc-btn { font-size: 12px; line-height: 1.15; } #hero-ui.hi .hc-btn small { font-size: 11px; }
.hc-touch.swap .hc-btn.on { animation: hcswap 0.15s; } @keyframes hcswap { from { color: rgba(246,238,221,0.15); background: rgba(14,11,8,0.1); } }
.hc-safe { position: fixed; left: 0; top: 0; width: 0; height: 0; visibility: hidden; pointer-events: none; padding: var(--safe-t, 0px) var(--safe-r, 0px) var(--safe-b, 0px) var(--safe-l, 0px); }
.hc-btn.ico svg { width: 52%; height: 52%; margin: 0; } .hc-btn.ico > span:not(.q):not(.pt-badge) { display: none; }
.hc-btn.one > span:not(.q):not(.pt-badge) { max-width: none; overflow: visible; white-space: nowrap; }
.hc-btn small { font-size: 9px; font-weight: 400; opacity: 0.85; }
.hc-btn > span:not(.q):not(.pt-badge) { max-width: 90%; overflow: hidden; text-align: center; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; word-break: break-word; }
.hc-btn .q { position: absolute; right: -3px; bottom: -3px; min-width: 18px; height: 18px; border-radius: 9px; background: var(--hud-ink); color: #1b140d; font: 700 11px/18px system-ui; text-align: center; }
.hc-btn .dot { position: absolute; right: 2px; top: 2px; width: 10px; height: 10px; border-radius: 50%; background: #e2553a; display: none; }
.hc-btn.badge .dot { display: block; }
.hc-stick { position: fixed; width: ${STICK_R * 2}px; height: ${STICK_R * 2}px; margin: -${STICK_R}px 0 0 -${STICK_R}px; border-radius: 50%; border: 1px solid rgba(255,244,222,calc(var(--touch-op, 0.6) * 0.3)); background: rgba(14,11,8,calc(var(--touch-op, 0.6) * 0.18)); pointer-events: none; box-sizing: border-box; }
.hc-stick i { position: absolute; left: 50%; top: 50%; width: 48px; height: 48px; margin: -24px 0 0 -24px; border-radius: 50%; background: rgba(255,244,222,calc(var(--touch-op, 0.6) * 0.5)); }
.hc-stick.sprint { border-color: var(--hud-gold); } .hc-stick.sprint i { background: var(--hud-gold); }
/* a menu with the screen (satchel, wheels, a stall, the Patra): the play HUD steps aside */
body.hc-modal #minimap, body.hc-modal .ui-pausebtn, body.hc-modal #hero-ui .hc-bars, body.hc-modal #hero-ui .hc-status, body.hc-modal #hero-ui .hc-stick,
body.hc-modal #hero-ui .hc-btn:not(.keep), body.hc-modal #game-ui .g-top, body.hc-modal #game-ui .g-feed, body.hc-modal #game-ui .g-heat, body.hc-modal #game-ui .g-right,
body.hc-modal #game-ui .g-teaser, body.hc-modal #game-ui .g-jobcard, body.hc-modal #game-ui .g-bottom, body.hc-modal #hero-ui .pt-chip, body.hc-modal #game-ui .g-minigame { visibility: hidden !important; }
body.hc-menu #hero-ui .hc-stick { visibility: hidden; }
`;

// the touch layout: the action cluster round the right thumb is touch_layout.js's (a set of buttons for each state of
// the hero, the player's own places from the layout editor); the top bar and its rail are placed here
// the button names (data-hc) kept by the tests and the pad: [name, slot or bar]
const BTN = [['attack', 'A'], ['second', 'B'], ['third', 'C'], ['dodge', 'D'], ['target', 'D'], ['context', 'X'], ['faster', 'B'], ['slower', 'D'],
  ['weapon', 'top'], ['satchel', 'rail'], ['quick', 'rail'], ['whistle', 'rail'], ['more', 'rail'], ['view', 'tray'], ['heroes', 'tray'], ['sneak', 'tray']];
// every button of the rail has a place of its own, empty while the button is away, so none ever slides under a finger (the
// satchel moved over when food came: a tap on its old place ate it).  What comes and goes (the food, the heroes, the
// letters' leaf) stands at the outer end, where an empty place is no hole in the row.
const RAIL = ['patra', 'heroes', 'quick', 'satchel', 'whistle', 'more'];
const TRAY = ['patra', 'view', 'heroes', 'sneak'];       // (sneak: in a fight, where Block has its place; heroes: the hero wheel, heroes.js; on the rail where the screen is wide enough)
const ACTION = ['attack', 'second', 'third', 'dodge', 'target', 'faster', 'slower', 'context'];
// Settings > Tap, not hold (doc 18 HUD8, access.js): the held buttons as taps.  LATCH: a tap keeps it down until the
// next tap (the guard, the bow's draw); DOUBLE: a double tap is the hold's own meaning (a hold still works as ever)
const LATCH = new Set(['block', 'draw']);
// where the locked man's head really is (his head's bone as last drawn): a wrestler who stoops had the ring in the air over him
export function headNow(a, out) {
  const B = a.ref && a.ref.rig && a.ref.rig.bones && a.ref.rig.bones['DEF-spine.006'];
  a.head(out); if (!B || a.sitting) return out.setY(out.y + 0.15);
  const e = B.matrixWorld.elements, dx = e[12] - out.x, dy = e[13] - out.y, dz = e[14] - out.z;
  return dx * dx + dy * dy + dz * dz < 2.6 ? out.set(e[12], e[13] + 0.12, e[14]) : out.setY(out.y + 0.15);          // (a far one is not posed each frame)
}
const DOUBLE = { attack: 'heavy', weapon: 'wheel', whistle: 'chariot' };
const DOUBLE_MS = 380;
// the verb of a mission prompt ("Start: The bows" -> "Start"), for the context button's one word
const verbOf = (p) => String(p || '').split(/[:·(]/)[0].trim();

export class Controls {
  constructor(h) {
    this.h = h; this.swipe = null; this.touches = new Map(); this.btn = {};
    if (!document.getElementById('hero-ui-css')) { const st = el('style', null, document.head, CSS); st.id = 'hero-ui-css'; }
    this.root = el('div', null, document.body); this.root.id = 'hero-ui';
    this.focusEl = el('div', 'hc-focus', this.root);
    this.flashEl = el('div', 'hc-flash', this.root);
    this.status = el('div', 'hc-status', this.root);
    this.wpnLine = el('div', 'hc-wpn', this.status, '<i class="ic"></i><b></b><span></span>');
    this.bars = el('div', 'hc-bars', this.root);
    this.barEls = {};
    for (const k of ['prana', 'bala', 'dhyana', 'horse']) { this.barEls[k] = el('div', 'hc-bar ' + k, this.bars, '<i></i>'); }
    // the height of the bars for what the page puts under them (the king's watch, timers)
    if (window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--hc-bars-h', this.bars.offsetHeight + 'px')).observe(this.bars);
    this.prompt = el('div', 'hc-prompt', this.root);
    this.ring = el('div', 'hc-ring', this.root);
    this.marks = el('div', null, this.root); this.bubbles = el('div', null, this.root);
    this.talkUI = new TalkUI(this, this.root);            // the talk prompt (talk_ui.js)
    this.satchelEl = el('div', 'hc-panel hc-satchel', this.root);
    this.wheel = el('div', 'hc-wheel', this.root);
    this.toastEl = el('div', 'g-toast', this.root);
    // the touch layout
    this.touch = el('div', 'hc-touch', this.root);
    this.stickEl = el('div', 'hc-stick', this.touch, '<i></i>');
    for (const [name, slot] of BTN) {
      const b = el('button', 'hc-btn' + (slot === 'A' ? ' big' : '') + (slot === 'rail' || slot === 'tray' || slot === 'top' ? ' ico' : ''), this.touch); b.type = 'button'; b.dataset.down = ''; b.dataset.hc = name;
      this.bindButton(b, name);
      this.btn[name] = b;
    }
    this.trayOpen = false;
    this.safeEl = el('div', 'hc-safe', this.root);            // reads the safe-area insets (a notch, round corners)
    this.set = 'foot';
    addEventListener('touchlayout', () => { this.placeKey = ''; this.lastKey = ''; });
    this.stickHome();
    this.setupTouch();
    // the browser's own click of a touch on one of these buttons (it acted on the press) is dropped: by the time it
    // comes, the press may have opened a menu under the finger
    this.upIds = new Map();
    addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      const now = performance.now();
      for (const [id, t] of this.upIds) if (now - t > 5000) this.upIds.delete(id);
      // the click carries the touch's pointer id (Chrome); without one, a click soon after a button's touch
      const mine = e.pointerId !== undefined && e.pointerId > 0 ? this.upIds.has(e.pointerId) : this.lastUp && now - this.lastUp < 900;
      // (a button that acts on the press, data-down, does nothing with a click; the letters' leaf and other buttons that
      // act on the click are not theirs: one slid under the finger, and the whistle opened the letters)
      if (!mine || (e.target.closest && e.target.closest('.hc-btn[data-down]'))) return;
      this.upIds.delete(e.pointerId); this.lastUp = 0; e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    this.wheel.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.wheelPoint(e.clientX, e.clientY); });
    addEventListener('mousemove', (e) => { if (this.h.wheelOpen) this.wheelPoint(e.clientX, e.clientY); });
    this.isTouch = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/.test(navigator.userAgent);
    document.body.classList.toggle('hero-touch', this.isTouch);
    // a controller in use hides the touch buttons and the stick (padmode.js takes .hero-touch off); a touch brings them back
    addEventListener('inputmode', () => { const t = document.body.classList.contains('hero-touch'); this.lastKey = ''; if (t !== this.isTouch) { this.isTouch = t; this.placeKey = ''; this.place(); } });
    addEventListener('resize', () => { this.placeKey = ''; this.place(); });
    this.tick = 0; this.lastKey = '';
    this.place();
    this.hudMode = new HudMode(this);                         // Always on / Fade / Compass (hudmode.js)
  }
  t(k) { return this.h.w(k); }

  // ---- the zones of the screen (computed once per size; the page's CSS reads the variables)
  //   top left: pause, the weapon button, the status (weapon line, carried, the Dharma wheel), the feed under it
  //   top right: the radar, the bars under it, the king's watch under them; the rail of small buttons left of the radar
  //   top centre: objective, hint, warning, timers, toast (one column, src/game/hud.js .g-top)
  //   bottom left: the stick; bottom right: the action cluster; bottom centre between them: subtitles and choices
  place() {
    const W = innerWidth, H = innerHeight, de = document.documentElement, cs = getComputedStyle(de);
    const hud = parseFloat(cs.getPropertyValue('--hud')) || 1, ts = parseFloat(cs.getPropertyValue('--touch-scale')) || 1;
    const touch = this.isTouch;
    // the safe area (a notch, round corners: env(safe-area-inset-*) through index.html's --safe-*; doc 18 HUD5)
    const ss = getComputedStyle(this.safeEl), px = (v) => Math.max(0, Math.round(parseFloat(v) || 0));
    const sa = { t: px(ss.paddingTop), r: px(ss.paddingRight), b: px(ss.paddingBottom), l: px(ss.paddingLeft) };
    const compass = document.body.classList.contains('hm-compass');
    const key = [W, H, hud, ts, touch, sa.t, sa.r, sa.b, sa.l, compass, layoutKey()].join();
    if (key === this.placeKey) return; this.placeKey = key;
    // the zones (touch_layout.js geometry: the margins inside the safe area, the radar, the rows, the cluster's scale)
    const G = geometry({ W, H, sa, hud, ts, touch, compass });
    const { M, ML, MR, MT, MB, R, bt, rowH, feedW, side, stL, railR, barsT, rcolB, topT, stick } = G; void MB;
    const set = (k, v) => de.style.setProperty(k, v);
    set('--hud-m', M + 'px'); set('--hm-l', ML + 'px'); set('--hm-r', MR + 'px'); set('--hm-t', MT + 'px'); set('--hm-b', MB + 'px');
    set('--sa-b', sa.b + 'px'); set('--sa-r', sa.r + 'px'); set('--sa-l', sa.l + 'px');
    set('--radar', R + 'px'); set('--rm-r', G.RR + 'px'); set('--rm-t', G.RT + 'px'); set('--bars-t', barsT + 'px');
    set('--rcol-b', rcolB + 'px');
    set('--row-h', rowH + 'px'); set('--st-l', stL + 'px');
    set('--top-t', topT + 'px'); set('--top-side', side + 'px');
    set('--cmp-t', (MT + rowH + 6) + 'px'); set('--cmp-w', Math.round(Math.max(200, Math.min(380, W - 2 * side))) + 'px');
    set('--feed-t', (MT + rowH + 8) + 'px'); set('--feed-w', feedW + 'px');
    this.G = G;
    this.touchOn = touch; this.subZone(true);
    // the status: from the weapon button to the rail (touch) or a third of the screen (desktop)
    set('--st-w', Math.max(120, (touch ? railR - 4 * (bt + GAP) - 8 : W * 0.45) - stL) + 'px');
    this.stW = null;
    this.lastKey = '';
    this.stickHome();
  }
  // the subtitles between the stick and the cluster: clear of the buttons of the set shown now at the bottom (the
  // player's places too).  (Every set's buttons were kept clear before: on a 640 px phone the Roll button of a fight left a
  // strip 200 px wide, and a 12-word line wrapped to four lines.)  Again when the set changes.
  subZone(force) {
    const G = this.G; if (!G) return;
    const key = (this.set || '') + '|' + (this.placeKey || ''); if (!force && key === this.zoneKey) return; this.zoneKey = key;
    const { W, MR, stick } = G; const touch = !!this.touchOn;
    let zl = Math.round(stick.x + STICK_R + 10), zr = MR + 10;
    if (touch) for (const sn of (this.set && SETS[this.set] ? [this.set] : SET_ORDER)) {
      const P = placeSet(this.G, sn, SETS[sn].map((b) => b[0]));
      for (const p of Object.values(P)) {
        if (p.y + p.s / 2 < G.H - 150) continue;
        if (p.x > W / 2) zr = Math.max(zr, Math.round(W - (p.x - p.s / 2) + 10)); else zl = Math.max(zl, Math.round(p.x + p.s / 2 + 10));
      }
    }
    if (W - zl - zr < 180) { zl = Math.round(stick.x + STICK_R + 10); zr = Math.max(MR + 10, W - zl - 180); }
    const de = document.documentElement.style;
    de.setProperty('--zone-l', zl + 'px'); de.setProperty('--zone-r', zr + 'px');
    de.setProperty('--talk-w', Math.round(Math.min(W * 0.5, Math.max(260, zr - 20))) + 'px');
  }
  // a button's place: a slot of the cluster, the weapon button by the pause button, the rail and its tray
  placeButtons(L) {
    const G = this.G; if (!G) return;
    const pos = (b, x, y, s) => { const k = `${Math.round(x)},${Math.round(y)},${s}`; if (b._pos === k) return; b._pos = k; b.style.left = Math.round(x) + 'px'; b.style.top = Math.round(y) + 'px'; b.style.setProperty('--s', s + 'px'); };
    if (L.weapon) pos(this.btn.weapon, G.ML + G.pause + GAP + G.bt / 2, G.MT + G.rowH / 2, G.bt);
    // the action cluster: the set's places (touch_layout.js: the defaults or the player's own, pushed clear)
    // (all of the set's buttons are placed, shown or not: one that comes pushes no other from its place)
    const own = (SETS[this.set] || []).map((b) => b[0]), P = placeSet(G, this.set, [...own, ...ACTION.filter((n) => L[n] && !own.includes(n))]);
    for (const [n, p] of Object.entries(P)) {
      const b = this.btn[n]; pos(b, p.x, p.y, p.s);
      const o = p.o == null ? '' : String(p.o); if (b._o !== o) { b._o = o; if (o) b.style.setProperty('--bo', o); else b.style.removeProperty('--bo'); }
    }
    // the rail, right to left from the radar: each at its own place (a letter's leaf at the outer end)
    let x = G.railR;
    const btnOf = (n) => (n === 'patra' ? this.patraBtn() : this.btn[n]);
    const slots = RAIL.filter((n) => n !== 'heroes' || G.W >= 740), rail = slots.filter((n) => L[n] && btnOf(n));
    const at = railPlaces(G, slots); for (const n of rail) { const [rx, ry, column] = at[n]; pos(btnOf(n), rx, ry, G.bt); if (!column) x = Math.min(x, rx - G.bt / 2 - GAP); }
    // the status ends where the rail begins
    const w = Math.max(80, Math.round(x + GAP - 8 - Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--st-l'))));
    if (w !== this.stW) { this.stW = w; document.documentElement.style.setProperty('--st-w', w + 'px'); }
    // the tray drops under "more"
    const mx = G.railR - G.bt / 2;
    TRAY.filter((n) => L[n] && !rail.includes(n)).forEach((n, i) => { const b = btnOf(n); if (b) pos(b, mx, G.MT + G.rowH + GAP + G.bt / 2 + i * (G.bt + GAP), G.bt); });
  }
  // an archery round in the saddle: its Draw and Aim (bow_lesson.js) take the horse's bow places; at their own they lay on Faster
  placeRound(on) {
    const l = this.h.game && this.h.game.bowLesson, G = this.G; if (!l || !l.draw || !G) return;
    const want = on ? G : null; if (l.draw._at === want || (!on && !l.draw._at)) return; l.draw._at = want;
    const P = on ? placeSet(G, 'horse', SETS.horse.map((b) => b[0])) : null;
    for (const [b, n] of [[l.draw, 'attack'], [l.aim, 'third']]) {
      const p = P && P[n]; b.style.cssText = p ? `position:fixed;left:${Math.round(p.x - p.s / 2)}px;top:${Math.round(p.y - p.s / 2)}px;width:${p.s}px;height:${p.s}px;transform:none` : '';
    }
  }
  patraBtn() { return this.touch.querySelector('.pt-tbtn'); }

  // ---- a touch button: pressed while its finger is down (multi-touch), released when it lifts
  bindButton(b, name) {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { b.setPointerCapture(e.pointerId); } catch { /* */ }
      b.classList.add('down'); b._pid = e.pointerId;
      this.h.input.device = 'touch';
      this.evT = e.timeStamp;                 // when the finger came down (a busy frame may hand two taps over at once)
      this.press(b, name, true);
    });
    const up = (e) => { if (b._pid !== e.pointerId) return; b._pid = null; b.classList.remove('down'); this.press(b, name, false); if (e.pointerType !== 'mouse') { this.lastUp = performance.now(); this.upIds.set(e.pointerId, this.lastUp); } };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('pointermove', (e) => { if (b._pid === e.pointerId && name === 'weapon' && this.h.wheelOpen) this.wheelPoint(e.clientX, e.clientY); });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  // a button's meaning by context: the 'second' and 'third' buttons and the big one change (doc 11 C12.1)
  press(b, name, down) {
    const map = this.meaning || {};
    // the action is the one the button had when it was pressed (the layout may change while it is held)
    const act = down ? (b._act = map[name] || name) : (b._act || map[name] || name);
    // the small "more" button opens the tray (the view button, the Patra); a mission's prompt is the context button
    if (act === 'more') { if (down) { this.trayOpen = !this.trayOpen; this.trayAt = performance.now(); this.trayN = 0; this.lastKey = ''; } return; }
    if (act === 'gprompt') { if (down && this.h.game) this.h.game.interact(); return; }
    if ((name === 'view' || name === 'heroes') && down) { this.trayOpen = false; this.lastKey = ''; }
    // (BAG_OPENS_AT_TAP, satchel.js: the quick slot has its own button)
    if (act === 'satchel' && BAG_OPENS_AT_TAP) { if (down) this.h.toggleSatchel(!this.h.satchelOpen); return; }
    if (access.taps && this.tapInstead(b, act, down)) return;
    const inp = this.h.input;
    if (down) inp.press('t:' + act); else inp.release('t:' + act);
    // the draw button aims too while held
    if (act === 'draw') { if (down) inp.press('t:aim'); else inp.release('t:aim'); }
  }


  // the thumb that rests on the glass steers nothing until it moves: where it lies now is the middle (seen_speaker.js)
  restStick() {
    const k = this.h.input.stick; k.x = k.y = 0; k.edge = false; for (const s of this.touches.values()) if (s.stick) { s.x0 = s.x; s.y0 = s.y; this.stickEl.style.left = s.x + 'px'; this.stickEl.style.top = s.y + 'px'; }
    this.stickEl.firstChild.style.transform = ''; this.stickEl.classList.remove('sprint');
  }
  // ---- the 3D view's touches: the stick (left 45 %), the look (the rest), a swipe (a dodge in a fight), a tap (dhyana marks)
  setupTouch() {
    const cv = this.h.c.canvas;
    cv.addEventListener('touchstart', (e) => {
      this.h.input.device = 'touch';
      if (!this.isTouch) { this.isTouch = true; document.body.classList.add('hero-touch'); }
      for (const t of e.changedTouches) {
        const stick = t.clientX < innerWidth * 0.45 && ![...this.touches.values()].some((s) => s.stick);
        this.touches.set(t.identifier, { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, t0: performance.now(), ts0: e.timeStamp, stick, pitch0: this.h.state.camPitch });
        if (stick) { this.stickEl.style.left = t.clientX + 'px'; this.stickEl.style.top = t.clientY + 'px'; this.h.input.stick.on = true; }
      }
      e.preventDefault();
    }, { passive: false });
    cv.addEventListener('touchmove', (e) => {
      const inp = this.h.input;
      for (const t of e.changedTouches) {
        const s = this.touches.get(t.identifier); if (!s) continue;
        if (s.stick) {
          const dx = t.clientX - s.x0, dy = t.clientY - s.y0; const len = Math.hypot(dx, dy);
          const k = Math.min(1, len / STICK_R);
          inp.stick.x = len > 1e-3 ? (dx / len) * k : 0; inp.stick.y = len > 1e-3 ? (dy / len) * k : 0;
          inp.stick.edge = len > STICK_R * 1.3;            // pushed past the ring: sprint (doc 11 C12.1 auto-sprint)
          const kx = Math.min(len, STICK_R) / (len || 1);
          this.stickEl.firstChild.style.transform = `translate(${dx * kx}px, ${dy * kx}px)`;
          this.stickEl.classList.toggle('sprint', inp.stick.edge);
        } else {
          this.h.c.look((t.clientX - s.x) * 1.2, (t.clientY - s.y) * 1.2);
        }
        s.x = t.clientX; s.y = t.clientY;
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        const s = this.touches.get(t.identifier); if (!s) continue;
        this.touches.delete(t.identifier);
        if (s.stick) {
          const inp = this.h.input; inp.stick.x = inp.stick.y = 0; inp.stick.edge = false; inp.stick.on = false; this.stickHome();
          // a tap (no walk) on a foe on the left side: lock onto him too (doc 18 MO8)
          if (e.timeStamp - s.ts0 < 350 && Math.hypot(t.clientX - s.x0, t.clientY - s.y0) < 14 && !this.h.bow.aiming) this.h.melee.lockAtScreen(t.clientX, t.clientY);
          continue;
        }
        // (the time of the touches themselves: a busy frame between them, half a second on a slow phone, does not make a
        // swipe or a tap slow: the roll was lost)
        const dt = e.timeStamp - s.ts0, dx = t.clientX - s.x0, dy = t.clientY - s.y0;
        this.lastLook = { ms: Math.round(e.timeStamp - s.ts0), dx: Math.round(s.x - s.x0), dy: Math.round(s.y - s.y0), x0: Math.round(s.x0) };      // (the tests)
        // a quick swipe on the right side in a fight: the dodge, in that direction (doc 08 C5.1)
        if (dt < 350 && Math.hypot(dx, dy) > 60 && this.h.ctxNow === 'melee') this.swipe = { dx, dy };
        // a quick swipe up on the right half out of a fight: the wind's gust (Settings > Guide > Wind, src/game/guide.js)
        // (and its way by the last move seen: a lift reports no new place on some devices)
        else if (e.timeStamp - s.ts0 < 400 && s.y - s.y0 < -70 && Math.abs(s.x - s.x0) < (s.y0 - s.y) * 0.6 && s.x0 > innerWidth * 0.5) { this.h.input.tap('t:gust'); if (document.body.dataset.guidance === 'wind' && s.pitch0 !== undefined) this.h.state.camPitch = s.pitch0; }     // (the camera's tilt of the flick undone)
        // a tap while in dhyana: mark the target under it (doc 08 C4.4)
        else if (dt < 450 && Math.hypot(dx, dy) < 14 && this.h.bow.focus) this.h.bow.markAtScreen(t.clientX, t.clientY);
        // a tap on a foe in a fight: lock onto him (doc 18 MO8)
        else if (dt < 450 && Math.hypot(dx, dy) < 14 && (this.h.ctxNow === 'melee' || this.h.ctxNow === 'foot') && !this.h.bow.aiming) this.h.melee.lockAtScreen(t.clientX, t.clientY);
      }
    };
    cv.addEventListener('touchend', end); cv.addEventListener('touchcancel', end);
    // the app put away or a call over it with a finger on the stick: no lift ever comes.  He ran on by himself after,
    // and a new finger was no stick (one was held already): let go here
    const drop = () => {
      const st = this.h.input.stick; const had = this.touches.size || st.on; this.touches.clear();
      st.x = st.y = 0; st.edge = false; st.on = false; this.swipe = null; if (had) this.stickHome();
    };
    // a tap belongs to the thing the finger came down on: the bag opens at the touch, and on a slow phone the click of the
    // same tap fell on the first row of the new panel (he ate a cake he only wanted to look at)
    const downs = new Map();
    addEventListener('pointerdown', (e) => { if (downs.size > 8) downs.delete(downs.keys().next().value); if (e.pointerType === 'touch') downs.set(e.pointerId, e.target); }, true);
    addEventListener('click', (e) => { const f = downs.get(e.pointerId); downs.delete(e.pointerId); const one = f && f.closest && f.closest('[data-tap]'); if (e.isTrusted && f && f.isConnected && !f.contains(e.target) && !e.target.contains(f) && !(one && one.contains(e.target) && !e.target.closest('button') && !f.closest('button'))) { e.stopPropagation(); e.preventDefault(); } }, true);
    addEventListener('blur', drop); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') drop(); });
  }
  stickHome() { const st = this.G ? this.G.stick : { x: innerWidth * 0.15, y: innerHeight * 0.72 }; this.stickEl.style.left = st.x + 'px'; this.stickEl.style.top = st.y + 'px'; this.stickEl.firstChild.style.transform = ''; this.stickEl.classList.remove('sprint'); }
  swipeDir() {
    const s = this.swipe, st = this.h.state; if (!s) return new THREE.Vector3(-Math.sin(st.yaw), 0, -Math.cos(st.yaw));
    const fwd = new THREE.Vector3(Math.sin(st.camYaw), 0, Math.cos(st.camYaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    return fwd.multiplyScalar(-s.dy).add(right.multiplyScalar(s.dx)).normalize();
  }

  // ---- panels
  // Tap, not hold: true when the press was taken here (a latch, the double tap's second press and its lift)
  tapInstead(b, act, down) {
    const h = this.h, inp = h.input;
    if (act === 'satchel') { if (down) h.toggleSatchel(!h.satchelOpen); return true; }      // the quick slot has its own button
    if (LATCH.has(act)) {
      if (!down) return true;                                   // the lift: it stays on
      if (b._latch) this.unlatch(b); else { b._latch = act; b.classList.add('lit'); inp.press('t:' + act); if (act === 'draw') inp.press('t:aim'); }
      return true;
    }
    const dbl = DOUBLE[act]; if (!dbl) return false;
    const now = this.evT ?? performance.now();
    if (down && now - (b._tapT || -1e9) < DOUBLE_MS) {
      b._tapT = -1e9; b._dbl = true;
      if (dbl === 'heavy') inp.tap('t:heavy');
      else if (dbl === 'wheel') { if (!h.wheelOpen) h.openWheel(); }
      else if (dbl === 'chariot') h.mount.callChariot();
      return true;
    }
    if (down) { b._tapT = now; return false; }
    if (b._dbl) { b._dbl = false; return true; }               // the double tap's lift: nothing more
    return false;
  }
  unlatch(b) { const act = b._latch; if (!act) return; b._latch = null; b.classList.remove('lit'); const inp = this.h.input; inp.release('t:' + act); if (act === 'draw') inp.release('t:aim'); }
  // a latched button that went away or changed its meaning, or the setting turned off: let it go
  checkLatches() {
    for (const b of Object.values(this.btn)) if (b._latch && (!access.taps || !b.classList.contains('on') || (this.meaning?.[b.dataset.hc] || b.dataset.hc) !== b._latch)) this.unlatch(b);
  }
  // a menu just opened by a tap: the click the browser makes of that same tap must not choose a row under the finger
  fresh() { return performance.now() - (this.openedAt || 0) < 400; }
  toast(text, secs = 1.5) { const d = el('div', 'g-toastline', this.toastEl, esc(text)); setTimeout(() => d.remove(), secs * 1000); }
  flash() { this.flashEl.classList.add('on'); clearTimeout(this.flashT); this.flashT = setTimeout(() => this.flashEl.classList.remove('on'), 120); }
  showTalk(menu) { this.talkUI.show(menu); }
  talkHold(opt, k) { this.talkUI.hold(opt, k); }
  talkNudge(opt) { this.talkUI.nudge(opt); }
  showSatchel(on) {
    const box = this.satchelEl, h = this.h;
    if (!on) { box.classList.remove('on'); return; }
    if (!box.classList.contains('on')) this.openedAt = performance.now();
    const items = h.satchel.items();
    box.innerHTML = `<h4>${esc(this.t('satchel_title'))}</h4><button type="button" class="hc-close" data-hc="close">×</button>` +
      `<div class="bars"><span>${esc(this.t('prana'))} ${Math.round(h.hp())}</span><span>${esc(this.t('bala'))} ${Math.round(h.moves.bala)}</span><span>${esc(this.t('dhyana_bar'))} ${Math.round(h.bow.dhyana)}</span></div><div class="grid"></div>`;
    const grid = box.querySelector('.grid');
    if (!items.length) grid.textContent = this.t('empty_bag');
    items.forEach((it, i) => {
      const q = h.satchel.quick.indexOf(it.id);
      const b = el('button', 'hc-row' + (i === (h.satchelSel || 0) % Math.max(1, items.length) && h.input.device === 'pad' ? ' sel' : ''), grid, `${keyCap(String(i + 1), i === (h.satchelSel || 0) % Math.max(1, items.length) ? 'A' : null)}<span>${esc(h.itemName(it.id))}</span><small>×${it.n}${q >= 0 ? ' · ' + esc(this.t('quick')) + ' ' + (q + 1) : ''}</small>`);
      b.type = 'button'; b.dataset.hc = it.id;
      b.addEventListener('click', (e) => { if (e.isTrusted && this.fresh()) return; h.satchel.use(it.id); h.toggleSatchel(false); });
    });
    box.querySelector('.hc-close').addEventListener('click', () => h.toggleSatchel(false));
    box.classList.add('on');
  }
  showWheel(on) {
    const wl = this.wheel;
    if (!on) { wl.classList.remove('on'); return; }
    const items = this.h.weapons.wheelItems(); this.wheelItems = items;
    wl.innerHTML = `<div class="mid"><b>${esc(this.t('wheel_title'))}</b><small>${esc(this.t('wheel_help'))}</small></div>`;
    items.forEach((it, i) => {
      const a = (i / items.length) * Math.PI * 2;
      const b = el('button', 'slot' + (it.current ? ' cur' : '') + (it.can ? '' : ' off'), wl, `${svg(it.id)}<span>${esc(this.t(it.id === 'sword' ? 'sword' : it.id))}</span>${it.onHorse && !it.carried ? `<small>${esc(this.t('on_horse'))}</small>` : ''}`);
      b.type = 'button'; b.dataset.hc = 'wheel_' + it.id;
      b.style.left = `${150 + Math.sin(a) * 108}px`; b.style.top = `${150 - Math.cos(a) * 108}px`;
      b.addEventListener('click', () => this.h.closeWheel(it.id));
      it.el = b;
    });
    wl.classList.add('on');
  }
  // the slot in the direction of angle a (radians, 0 = up, clockwise)
  wheelAt(a) {
    const n = (this.wheelItems || []).length; if (!n) return null;
    const i = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / n)) % n;
    const it = this.wheelItems[i]; for (const x of this.wheelItems) x.el && x.el.classList.toggle('pick', x === it);
    return it.id;
  }
  wheelPoint(x, y) {
    const dx = x - innerWidth / 2, dy = y - innerHeight / 2; if (Math.hypot(dx, dy) < 40) return;
    this.h.wheelPick = this.wheelAt(Math.atan2(dx, -dy));
  }

  // ---- every frame
  update(dt) {
    const h = this.h, s = h.state, now = performance.now(), bd0 = document.body.classList;
    this.root.classList.toggle('hi', h.lang() === 'hi');
    if (this.lang !== h.lang()) { this.lang = h.lang(); this.lastKey = ''; }
    // the lock-on ring and the dhyana marks follow their people every frame
    const lock = h.melee.lock;
    if (lock) { const p = this.screen(headNow(lock, _v)); this.ring.classList.toggle('on', !!p); if (p) { this.ring.style.left = p.x + 'px'; this.ring.style.top = underWords(p.x, p.y, 25) + 'px'; } }
    else this.ring.classList.remove('on');
    const marks = h.bow.marks;
    while (this.marks.children.length < marks.length) el('i', 'hc-mark', this.marks);
    while (this.marks.children.length > marks.length) this.marks.lastChild.remove();
    marks.forEach((m, i) => { const p = this.screen(m.centre()); const e = this.marks.children[i]; e.style.display = p ? 'block' : 'none'; if (p) { e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; } });
    this.focusEl.classList.toggle('on', h.bow.focus);
    // the people's answers
    // (none while a panel is open, a shop or the bag: they read through it; none at the camp's gate on the last night)
    const bs = bd0.contains('hc-modal') || (h.game && h.game.coldOpen) ? [] : [...h.social.bubbles.values()];
    while (this.bubbles.children.length < bs.length) el('div', 'hc-bubble', this.bubbles);
    while (this.bubbles.children.length > bs.length) this.bubbles.lastChild.remove();
    // (a far one not in the top band: a witness's "Help! I saw it!" sat on the radar, and his subtitle says it too)
    bs.forEach((b, i) => { const e = this.bubbles.children[i]; let p = this.screen(b.a.head(_v).add(new THREE.Vector3(0, 0.45, 0))); if (p && inTopBand(p.y) && b.a.pos(new THREE.Vector3()).distanceTo(this.h.state.pos) > 6) p = null; if (e.textContent !== b.text) { e.textContent = b.text; e._w = 0; } if (p && !e._w) { e.style.display = 'block'; e._w = e.offsetWidth; e._h = e.offsetHeight; } e._p = p; });
    // (each whole on the screen, off the others, the arrow and the buttons: label_declutter.js)
    if (bs.length || this.bubblesOn) { const E = [...this.bubbles.children]; placeBubbles(E.map((e) => e._p && { x: e._p.x, y: e._p.y, w: e._w / 2, h: e._h })).forEach((q, i) => { const e = E[i]; e.style.display = q ? 'block' : 'none'; if (q) { e.style.left = q.x.toFixed(1) + 'px'; e.style.top = q.y.toFixed(1) + 'px'; } }); this.bubblesOn = bs.length > 0; }
    if (this.trayOpen) this.trayN = (this.trayN || 0) + 1;          // frames the tray has been drawn open
    // the rest ten times a second; at once when what he does has changed (a pot picked up: a tap on Drop just after it was
    // still Block when the labels had been renewed a moment before, and on a slow phone the next frame is far away; so
    // with Stand up after he sat down, and the sneaking buttons)
    const doing = `${h.ctxNow}|${h.moves.crouch}|${h.acts && h.acts.busy ? h.acts.busy.kind : ''}`;
    if (now - this.tick < 100 && doing === this.doing) return; this.tick = now; this.doing = doing;
    this.hudMode.update(now);
    this.checkLatches();
    this.place();
    this.link();
    // a menu with the screen: the play HUD steps aside; the talk menu keeps the radar, the stick goes
    const bd = document.body.classList;
    const modal = !!(h.satchelOpen || h.wheelOpen || h.shopOpen || (h.acts && h.acts.wheel.open) || (h.patra && h.patra.open) || (h.game && h.game.heroes && h.game.heroes.wheel.open));
    if (bd.contains('hc-modal') !== modal) bd.toggle('hc-modal', modal);
    const menu = !!h.social.menu;
    if (bd.contains('hc-menu') !== (menu || modal)) bd.toggle('hc-menu', menu || modal);
    this.btn.weapon.classList.toggle('keep', !!h.wheelOpen);
    // the tray closes by itself after 5 s, and not before it has been on screen for some frames (a slow phone draws a
    // frame in a second or more: it was gone before a finger could reach it)
    if (this.trayOpen && now - this.trayAt > 5000 && this.trayN > 40) { this.trayOpen = false; this.lastKey = ''; }
    const set = (k, v, on = true) => { const e = this.barEls[k]; e.style.display = on ? '' : 'none'; e.style.setProperty('--v', Math.max(0, Math.min(100, v)) + '%'); e.classList.toggle('low', v < 25); };
    set('prana', h.hp()); set('bala', h.moves.bala); set('dhyana', h.bow.dhyana);
    const horse = h.mount.horse; set('horse', horse ? horse.stamina : 0, !!(horse && h.mount.riding));
    // the weapon line: the weapon (its sign on a desktop; the touch button shows it there), and the gait, the arrows or sneaking
    const w = h.weapons; const gait = h.mount.riding || h.mount.driving ? this.t(['gait_stop', 'gait_walk', 'gait_trot', 'gait_canter', 'gait_gallop'][h.mount.gait]) : '';
    const sub = gait || (w.current === 'bow' || (w.selected === 'bow' && w.drawn) ? '➶ ' + w.arrows : h.moves.crouch ? this.t('crouch') : '');
    const wk = `${w.current}|${this.lang}|${sub}`;
    if (this.wpnKey !== wk) {
      this.wpnKey = wk;
      const [ic, b, sp] = this.wpnLine.children;
      ic.innerHTML = svg(w.current === 'fists' ? 'fists' : w.current);
      b.textContent = this.t(w.current); sp.textContent = sub;
    }
    // the desktop prompt: what F / Space would do here (the mission's own prompt is shown by the mission)
    const ctxAct = h.contextAction(); const g = h.game;
    const ob = !h.moves.air && !h.mount.riding && !h.mount.driving ? h.moves.obstacle(new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw))) : null;
    // (none in a cutscene, over answers or behind a pass / fail card: "F Talk: Armoury master" stood in the black bar while
    // he was talking, once this box had moved into the mission's own column, where the rule for cutscenes did not reach it)
    const shut = !!(g && g.inputLocked && g.inputLocked());
    let ptxt = '';
    const inFight = h.kicks();                                  // F and Y are the kick now: E does it (none for a pad)
    if (ob && !shut) ptxt = `${keyCap('Space', 'X')}${esc(this.t(ob.kind))}`;
    else if (!shut && ctxAct && ctxAct !== 'mission' && !(g && g.hud.lastPrompt) && !h.shopOpen && !h.social.menu && !(inFight && h.input.device === 'pad')) ptxt = `${inFight ? keyCap('E') : keyCap('F', 'Y')}${esc(this.t(ctxAct))}${ctxAct === 'talk' && h.social.nearest()?.name() ? ': ' + esc(h.social.nearest().name()) : ctxAct === 'pick_up' ? ': ' + esc(this.t(h.carry.nearest().kind)) : ''}`;
    if (this.prompt.innerHTML !== ptxt) this.prompt.innerHTML = ptxt;
    this.prompt.classList.toggle('on', !!ptxt);
    this.obstacleNow = ob;
    if (this.isTouch) this.layout(ctxAct, ob);
    glowTick(this);                                            // the button a lesson asks for (glow.js)
  }
  // the mission HUD's pieces that live in the hero's zones: the Dharma wheel and what is carried in the status, the
  // desktop prompt with the mission's prompt (src/game/hud.js); once, when the mission HUD is there
  link() {
    const g = this.h.game; if (!g || !g.hud || this.linked === g.hud) return;
    const hud = g.hud; this.linked = hud;
    if (hud.carryBox) this.status.appendChild(hud.carryBox);
    if (hud.dharmaBox) this.status.appendChild(hud.dharmaBox);
    if (hud.right) hud.right.appendChild(this.prompt);
  }
  screen(p) { p.project(this.h.camera); if (p.z > 1 || p.z < -1 || Math.abs(p.x) > 1.2 || Math.abs(p.y) > 1.2) return null; return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight }; }

  // the touch buttons for what the hero does now (doc 11 C12.1): three or four actions, the context action as one
  // button (the mission's prompt too: one control per action), the small top bar, the rest under "more"
  layout(ctxAct, ob) {
    const h = this.h, c = h.ctxNow, g = h.game, w = h.weapons;
    const arch = !!(g && g.arch);
    const riding = h.mount.riding || h.mount.driving;
    // the set of buttons for this state (touch_layout.js); a new set comes in with a short fade
    const setNow = setOf(c, h.moves.crouch);
    if (setNow !== this.set) { this.set = setNow; this.subZone(); this.touch.classList.remove('swap'); void this.touch.offsetWidth; this.touch.classList.add('swap'); clearTimeout(this.swapT); this.swapT = setTimeout(() => this.touch.classList.remove('swap'), 200); }
    // [button] -> [action, icon, word] or null (hidden)
    const L = { weapon: ['weapon', w.current === 'fists' ? 'fists' : w.current, this.t('weapon')], satchel: ['satchel', 'satchel', this.t('satchel')], quick: ['quick', null, ''],
      more: ['more', 'more', ''] };
    if (!riding) L.whistle = ['whistle', 'whistle', this.t('whistle')];
    if (c === 'horse' || c === 'chariot') {
      Object.assign(L, { faster: ['faster', 'up', this.t('faster')], slower: ['slower', 'down', this.t('slower')] });
      if (c === 'horse' && w.bowReady) L.attack = ['draw', 'bow', this.t('draw')];
      else if (c === 'horse' && w.melee && w.drawn) L.attack = ['attack', w.current, this.t('attack')];
      if (c === 'horse' && h.bow.aiming) L.third = ['dhyana', 'dhyana', this.t('dhyana')];
      if (arch) { delete L.attack; delete L.third; }          // (the round's own Draw and Aim stand there: placeRound)
    } else if (c === 'water') {
      // swimming: no weapons (the stick swims; at its edge he swims harder)
    } else if (arch) {
      // the mission's archery round has its own AIM and DRAW buttons
    } else if (c === 'bear') {
      delete L.weapon; delete L.quick; delete L.satchel; delete L.whistle; L.second = ['drop', 'down', this.t('put_down')];          // somebody on his shoulder (bearing.js)
    } else if (c === 'carry') {
      Object.assign(L, { attack: ['attack', 'throw', this.t('throw')], second: ['drop', 'down', this.t('drop')], third: ['jump', 'jump', ob ? this.t(ob.kind) : this.t('jump')] });
    } else if (c === 'bow') {
      Object.assign(L, { attack: ['draw', 'bow', this.t('draw')], third: ['dhyana', 'dhyana', this.t('dhyana')], second: ['crouch', 'crouch', this.t(h.moves.crouch ? 'stand' : 'crouch')] });
      if (h.melee.foes().length) L.target = ['target', 'target', this.t('target')];
    } else if (c === 'melee') {
      // the lock is taken by itself on a touch screen: Strike, Block, Kick, Roll
      Object.assign(L, { attack: ['attack', w.current, this.t('attack')], second: ['block', 'block', this.t('block')], third: ['kick', 'kick', this.t('kick')], dodge: ['dodge', 'dodge', this.t('dodge')] });
    } else {
      Object.assign(L, { attack: ['attack', 'fists', this.t('attack')], second: ['crouch', 'crouch', this.t(h.moves.crouch ? 'stand' : 'crouch')], third: ['jump', 'jump', ob ? this.t(ob.kind) : this.t('jump')] });
    }
    // in the saddle or on the car, somebody to talk to: the context button talks (hero.js saddleTalk), and Get off has its own
    if (riding && (ctxAct === 'mission' || ctxAct === 'talk')) L.third = ['getoff', 'dismount', this.t('dismount')];
    // the context action; the mission's prompt (start, talk, pick up, travel) is this same button, never a second one
    const mp = g && g.hud.lastPrompt;
    // (its sign says what it will do: doc 18 HUD4)
    const telling = g && g.tales && g.tales.telling;            // (the suta tells: the button goes to the next line)
    if (ctxAct === 'mission') L.context = ['context', 'mission', verbOf(mp) || (telling ? g.tales.w('go_on') : this.t('interact'))];
    else if (ctxAct) L.context = ['context', CTX_ICON[ctxAct] || null, this.t(ctxAct === 'talk' ? 'talk' : ctxAct)];
    else if (mp && !arch) L.context = ['gprompt', 'mission', verbOf(mp) || this.t('interact')];
    if (g && g.choice) delete L.context;           // answers are up: no Talk, Trade or Use button beside or under them
    const small = !!(g && g.sys && g.sys.mg && !g.sys.mgHidden);           // a small game ("Say it back" too) has its own buttons: nothing else but Pause
    if (c === 'bear') delete L.context;
    // the quick-use slot: the first quick item and how many
    const qid = h.satchel.quick.find((id) => h.satchel.count(id) > 0);
    if (qid && c !== 'bear') L.quick = ['quick', 'meal', `<span class="q">${qid === 'item_water_skin' ? h.satchel.waterUses : h.satchel.count(qid)}</span>`];
    else delete L.quick;
    if (h.acts) h.acts.layout(L, ctxAct, this);          // the view button, the gesture wheel, the silent kill (acts.js)
    if (h.wheelOpen) { for (const k of Object.keys(L)) if (k !== 'weapon') delete L[k]; }
    // a menu open (talk, satchel): only the top bar stays; the menu has the screen
    if (h.social.menu || h.satchelOpen || h.shopOpen) for (const k of ACTION) delete L[k];
    // the tray under "more": the view button and the Patra's leaf; a leaf that waits unread puts it on the rail
    const pt = this.patraBtn();
    const badge = !!(pt && pt.querySelector('.pt-badge.on'));
    // with a weapon out (the fight's buttons: Block where Sneak was) Sneak stays under "more"
    if (c === 'melee' && !riding) { L.sneak = ['crouch', 'crouch', this.t(h.moves.crouch ? 'stand' : 'crouch')]; if (!L.more) L.more = ['more', 'more', '']; }
    if (!L.view && !pt && !L.sneak) delete L.more;
    const trayOn = !!(L.more && this.trayOpen);
    if (L.view && !trayOn) delete L.view;
    if (L.sneak && !trayOn) delete L.sneak;
    if (pt && (badge || trayOn) && !h.wheelOpen && !(h.acts && h.acts.wheel.open)) L.patra = ['patra', null, ''];
    const menuKey = (h.social.menu ? 'M' : '') + (h.satchelOpen ? 'S' : '') + (h.shopOpen ? 'B' : '');
    const key = JSON.stringify(L) + this.set + (h.melee.blocking ? 'B' : '') + (h.bow.drawing ? 'D' : '') + menuKey + (trayOn ? 'T' : '') + (badge ? '!' : '') +
      (pt && pt.classList.contains('on') !== !!L.patra ? '?' + performance.now() : '');      // the Patra's own update turned its leaf on (patra.js)
    if (small) for (const k of Object.keys(L)) delete L[k];
    this.meaning = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v[0]]));
    this.placeRound(arch && riding);
    if (key === this.lastKey) return; this.lastKey = key;
    this.placeButtons(L);
    if (pt) {
      pt.classList.toggle('on', !!L.patra);
      if (!pt._tray) { pt._tray = true; pt.classList.add('ico'); pt.addEventListener('click', () => { this.trayOpen = false; this.lastKey = ''; }); }
    }
    this.btn.more.classList.toggle('lit', trayOn);
    for (const [name, b] of Object.entries(this.btn)) {
      const v = L[name];
      b.classList.toggle('on', !!v);
      b.classList.toggle('one', !!v && v[0] === 'drop');          // (two words on one line: "Put down" ran out of the picture)
      if (!v) continue;
      const html = (v[1] ? svg(v[1]) : '') + (name === 'quick' ? v[2] : `<span>${esc(v[2])}</span>`) + (name === 'more' ? '<i class="dot"></i>' : '');
      if (b._html !== html) { b.innerHTML = html; b._html = html; }
      b.setAttribute('aria-label', name === 'quick' ? `${this.t('quick')}: ${h.itemName(qid)}` : v[2] || name);
      if (name !== 'more') b.classList.toggle('lit', (name === 'second' && v[0] === 'block' && h.melee.blocking) || (name === 'second' && v[0] === 'crouch' && h.moves.crouch) || (name === 'third' && v[0] === 'dhyana' && h.bow.focus));
    }
    if (qid) h.satchel.quick[0] = qid;
  }
}
