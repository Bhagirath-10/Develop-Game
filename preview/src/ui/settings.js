// Player settings (doc 11 C14, C15, C16; defaults from game/ui/ui.json settings_defaults), kept on this device in
// localStorage (a private window or a blocked store just keeps them for the session) and applied at once.
import { scopeKey, activeProfile } from './profiles.js';
import { applyAccess } from './access.js';
const KEY0 = 'rathayuga.settings.v1';
const KEY = () => scopeKey(KEY0);               // the active player profile's settings (profiles.js)

// what the preview's settings screen offers (a subset of ui.json, plus the graphics tier and the volumes)
export const BASE = {
  language: 'en', subtitles: 'on', subtitle_size: 'M', subtitle_bg_opacity: 60, speaker_names: true,
  quality: 'auto', hud_scale: 100, camera_shake: 100, invert_look: false,
  mount_camera: 'on',            // on a horse or a chariot the look swings back behind it: on | slow | off (player/view.js)
  touch_button_opacity: 60, touch_button_scale: 100, hud_mode: 'fade', radar_mode: '', guidance: 'path',          // radar_mode: round | strip | fade; '' until the player chooses: as hud_mode has it (radarMode)
  master_volume: 80, music: true, music_volume: 70, sfx_volume: 80, ambience_volume: 80, voices: true, voice_volume: 90, voices_mobile: false, difficulty: 'yoddha',
  show_perf: false,
  // accessibility and the aim assist (doc 18 HUD8, MO8; access.js)
  big_text: false, reduce_motion: false, color_marks: false, hold_to_toggle: false, aim_assist: 'high',
};

// A new player starts in English, also on a phone set to Hindi (the owner's decision of 13 December), and the first screen offers both
// languages (profile_ui.js).  'phone' here: a Hindi phone starts in Hindi.  Who has played before keeps what is stored.
const START_IN = 'en';
function firstLanguage() {
  if (START_IN !== 'phone') return START_IN;
  try { return /^hi\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '') ? 'hi' : 'en'; } catch { return 'en'; }
}
// The font size set on the phone (1 normal, up to 2): the app hands it over (DeviceBridge.java), a test page with
// ?font=1.3.  Who reads large letters there starts with the game's own large text; what he chooses later stays.
export const BIG_FROM = 1.15;
export function phoneFont() {
  try {
    const q = Number(new URLSearchParams(location.search).get('font')); if (q > 0) return q;
    const D = window.RathayugaDevice; const f = D && Number(JSON.parse(D.state()).font); return f > 0 ? f : 1;
  } catch { return 1; }
}
export function defaults(fromUi) {
  const d = { ...BASE };
  for (const k of Object.keys(BASE)) if (fromUi && fromUi[k] !== undefined && typeof fromUi[k] !== 'object') d[k] = fromUi[k];
  d.language = firstLanguage();
  if (phoneFont() >= BIG_FROM) d.big_text = true;
  return d;
}

// a blocked store (a private window): the settings are kept here for this session (the language chosen on the first
// screen was lost again when the game began)
const kept = new Map();
const read = () => { try { const raw = localStorage.getItem(KEY()); if (raw) return raw; } catch { /* no storage */ } return kept.get(KEY()) || null; };

export function loadSettings(fromUi) {
  const d = defaults(fromUi);
  try {
    const raw = read();
    if (raw) { const s = JSON.parse(raw); for (const k of Object.keys(d)) if (s[k] !== undefined && typeof s[k] === typeof d[k]) d[k] = s[k]; }
    if (d.language !== 'hi') d.language = 'en';      // an old 'system' setting: English, as that player has seen it so far
    if (!raw && activeProfile()) d.language = 'en';  // a player from before the choice on the first screen, who never opened Settings: as it was
    // the old Graphics choices (phone, low, medium): now Auto, High, Balanced, Battery
    if (!['auto', 'high', 'balanced', 'battery'].includes(d.quality)) d.quality = d.quality === 'medium' || d.quality === 'low' ? 'balanced' : 'auto';
  } catch { /* no storage: defaults */ }
  return d;
}

// The round map (hudmode.js): 'round' always there, 'strip' the compass strip in its place, 'fade' there while it says something and 6 s after.
// Who has not chosen has it as his HUD setting had it (the strip was a choice of that row before)
export const radarMode = (s) => (['round', 'strip', 'fade'].includes(s.radar_mode) ? s.radar_mode : s.hud_mode === 'compass' ? 'strip' : s.hud_mode === 'classic' ? 'round' : 'fade');
export function storeSettings(s) {
  const raw = JSON.stringify(s);
  try { localStorage.setItem(KEY(), raw); kept.delete(KEY()); return true; } catch { kept.set(KEY(), raw); return false; }
}

// the language to show: the player's setting (English till he chooses Hindi), or a test page's ?lang=hi
export function pickLanguage(s, params) {
  if (s.language === 'hi') return 'hi';
  if (params && params.get('lang') === 'hi') return 'hi';
  return 'en';
}

const SUB_PX = { S: 17, M: 21, L: 26, XL: 32 };        // doc 11 C14: 28 / 34 / 42 / 52 px at 1080p, here at 720p-like CSS px
// Settings that only need CSS: variables and classes on <body>.
export function applyCss(s) {
  const b = document.body, r = document.documentElement.style;
  r.setProperty('--hud', String(s.hud_scale / 100));
  r.setProperty('--sub-size', SUB_PX[s.subtitle_size] + 'px');
  r.setProperty('--sub-bg', String(s.subtitle_bg_opacity / 100));
  r.setProperty('--touch-op', String(s.touch_button_opacity / 100));
  r.setProperty('--touch-scale', String(s.touch_button_scale / 100));
  b.classList.toggle('subs-off', s.subtitles === 'off');
  b.classList.toggle('subs-story', s.subtitles === 'story');
  b.classList.toggle('no-speaker', !s.speaker_names);
  b.dataset.hudMode = ['classic', 'fade', 'compass'].includes(s.hud_mode) ? s.hud_mode : 'fade';      // src/ui/hudmode.js
  b.dataset.radarMode = radarMode(s);
  b.dataset.guidance = ['path', 'wind', 'clues'].includes(s.guidance) ? s.guidance : 'path';           // src/ui/guidance.js
  b.dataset.difficulty = ['katha', 'yoddha', 'maharathi'].includes(s.difficulty) ? s.difficulty : 'yoddha';   // how foes fight (game/player/tactics.js)
  applyAccess(s);                                                                                      // src/ui/access.js
}
