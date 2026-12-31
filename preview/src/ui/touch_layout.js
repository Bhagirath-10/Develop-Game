// The touch action cluster's layout (doc 18 HUD3): one set of buttons for each state of the hero (on foot, a fight,
// the bow, sneaking, the horse, the chariot), the default places round the right thumb (the big Strike and the big
// context button, "Kriya", 72 px; the others 56 px; 8 px apart at the least), and the player's own changes made in
// the touch layout editor (touch_editor.js): a button moved, made bigger or smaller (80-140 %) or more see-through
// (30-100 %), per set, kept per player profile (profiles.js scopeKey).
// Where a place does not fit a screen (a smaller phone, a notch), the button is pushed clear of the top row, the
// radar's column and the other buttons, so the HUD's no-overlap rule (test_hud.mjs) holds for any layout.
import { scopeKey } from './profiles.js';

// a slot: [px from the right edge, px from the bottom edge, size in px], at scale 1, inside the safe area
export const SLOT = { A: [64, 64, 72], B: [152, 44, 56], C: [44, 152, 56], X: [142, 142, 72], D: [236, 46, 56] };
// a button's own slot (Faster on the horse sits where Sneak is on foot, Slower where Roll is in a fight)
export const HOME = { attack: 'A', second: 'B', third: 'C', context: 'X', dodge: 'D', target: 'D', faster: 'B', slower: 'D' };
export const GAP = 8;
// the highest top of a default slot over the bottom edge (px at scale 1): C, 152 + 56 / 2
const CLUSTER_TOP = Math.max(...Object.values(SLOT).map((s) => s[1] + s[2] / 2));
// the sets and their buttons: [button, icon, word] (the words of words.js; the editor shows them so)
export const SETS = {
  foot: [['attack', 'fists', 'attack'], ['second', 'crouch', 'crouch'], ['third', 'jump', 'jump'], ['context', 'talk', 'talk']],
  fight: [['attack', 'sword', 'attack'], ['second', 'block', 'block'], ['third', 'kick', 'kick'], ['dodge', 'dodge', 'dodge'], ['context', 'talk', 'talk']],
  bow: [['attack', 'bow', 'draw'], ['second', 'crouch', 'crouch'], ['third', 'dhyana', 'dhyana'], ['target', 'target', 'target'], ['context', 'talk', 'talk']],
  sneak: [['attack', 'fists', 'attack'], ['second', 'crouch', 'stand'], ['third', 'jump', 'jump'], ['context', 'talk', 'talk']],
  horse: [['attack', 'bow', 'draw'], ['third', 'dhyana', 'dhyana'], ['faster', 'up', 'faster'], ['slower', 'down', 'slower'], ['context', 'talk', 'dismount']],
  chariot: [['faster', 'up', 'faster'], ['slower', 'down', 'slower'], ['context', 'talk', 'leave_chariot']],
};
export const SET_ORDER = ['foot', 'fight', 'bow', 'sneak', 'horse', 'chariot'];
export const STICK_R = 56;
export const K_MIN = 0.8, K_MAX = 1.4, O_MIN = 0.3, O_MAX = 1;

// the set for what the hero does now (controls.js layout: h.ctxNow and sneaking)
export function setOf(ctx, crouch) {
  if (ctx === 'horse' || ctx === 'chariot' || ctx === 'bow') return ctx;
  if (ctx === 'melee') return 'fight';
  return crouch ? 'sneak' : 'foot';
}

// ---- the store: { v: 1, sets: { foot: { attack: { ax, x, ay, y, k, o } } } }  (x, y: px at scale 1 from the edge ax / ay)
const KEY0 = 'rathayuga.touch_layout.v1';
let cache = { key: null, data: null }, version = 0;
const blank = () => ({ v: 1, sets: {} });
export function loadLayout() {
  const key = scopeKey(KEY0);
  if (cache.key === key) return cache.data;
  let d = blank();
  try { const raw = localStorage.getItem(key); if (raw) { const j = JSON.parse(raw); if (j && j.sets && typeof j.sets === 'object') d = { v: 1, sets: j.sets }; } } catch { /* no storage: the defaults */ }
  cache = { key, data: d }; version++;
  return d;
}
export function saveLayout(d) {
  const key = scopeKey(KEY0); cache = { key, data: d }; version++;
  try { localStorage.setItem(key, JSON.stringify(d)); } catch { /* kept for this session */ }
  try { dispatchEvent(new Event('touchlayout')); } catch { /* */ }
}
// a key that changes when the layout (or the player whose layout it is) changes
export function layoutKey() { loadLayout(); return cache.key + '#' + version; }
export function setButton(set, name, rec) { const d = loadLayout(); (d.sets[set] = d.sets[set] || {})[name] = rec; saveLayout(d); }
export function resetSet(set) { const d = loadLayout(); if (set) delete d.sets[set]; else d.sets = {}; saveLayout(d); }
export const isCustom = (set) => { const s = loadLayout().sets[set]; return !!(s && Object.keys(s).length); };

// ---- the places on this screen
// G: { W, H, u, sa: { t, r, b, l }, M, keep: [{ l, t, r, b }] }  (keep: what a button may not cover: the top row,
// the radar's column)
export function defaultRec(name) { const s = SLOT[HOME[name]] || SLOT.A; return { ax: 'r', x: s[0], ay: 'b', y: s[1], k: 1, o: null }; }
export function recOf(set, name) { const r = (loadLayout().sets[set] || {})[name]; return r ? { ...defaultRec(name), ...r } : defaultRec(name); }
export function baseSize(name) { return (SLOT[HOME[name]] || SLOT.A)[2]; }
export function sizeOf(G, name, k) { return Math.max(48, Math.round(baseSize(name) * G.u * (k || 1))); }
export function toScreen(G, rec) {
  return { x: rec.ax === 'l' ? G.sa.l + rec.x * G.u : G.W - G.sa.r - rec.x * G.u, y: rec.ay === 't' ? G.sa.t + rec.y * G.u : G.H - G.sa.b - rec.y * G.u };
}
// a screen point back to a record (anchored to the nearer edges)
export function fromScreen(G, x, y, k, o) {
  const ax = x < G.W / 2 ? 'l' : 'r', ay = y < G.H / 2 ? 't' : 'b';
  const rx = ax === 'l' ? (x - G.sa.l) / G.u : (G.W - G.sa.r - x) / G.u, ry = ay === 't' ? (y - G.sa.t) / G.u : (G.H - G.sa.b - y) / G.u;
  return { ax, x: Math.round(rx), ay, y: Math.round(ry), k, o };
}
const hitsRect = (p, q) => p.x + p.s / 2 > q.l && p.x - p.s / 2 < q.r && p.y + p.s / 2 > q.t && p.y - p.s / 2 < q.b;
// inside the safe area (12 px from its edges) and clear of the kept places
function clampIn(G, p) {
  const r = p.s / 2, m = G.M;
  p.x = Math.min(G.W - G.sa.r - m - r, Math.max(G.sa.l + m + r, p.x));
  p.y = Math.min(G.H - G.sa.b - m - r, Math.max(G.sa.t + m + r, p.y));
  for (const q of G.keep || []) if (hitsRect(p, q)) p.y = Math.max(p.y, q.b + GAP + r);
  p.y = Math.min(G.H - G.sa.b - m - r, p.y);
}
// is a place for one button fine as it is (the editor's check before it keeps a drop)
export function fits(G, p, others) {
  const q = { ...p }; clampIn(G, q);
  if (Math.abs(q.x - p.x) > 1 || Math.abs(q.y - p.y) > 1) return false;
  return !others.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < (o.s + p.s) / 2 + GAP - 0.5);
}
// the places of the buttons shown: { name: { x, y, s, o } }; the player's changes first, then pushed clear where needed
export function placeSet(G, set, names) {
  const out = {}; const list = [];
  for (const n of names) {
    const rec = recOf(set, n); const c = toScreen(G, rec);
    const p = { n, x: c.x, y: c.y, s: sizeOf(G, n, rec.k), o: rec.o, own: rec !== null && !!((loadLayout().sets[set] || {})[n]) };
    clampIn(G, p); list.push(p);
  }
  // two buttons too close: the player's own one (else the later one) steps away from the other
  for (let it = 0; it < 6; it++) {
    let moved = false;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]; const need = (a.s + b.s) / 2 + GAP; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy);
      if (d >= need - 0.5) continue;
      if (d < 1e-3) { dx = -1; dy = 0; } const k = (need - d) / Math.max(d, 1e-3);
      const mv = b.own || !a.own ? b : a, sg = mv === b ? 1 : -1;
      mv.x += sg * (d < 1e-3 ? -need : dx * k); mv.y += sg * (d < 1e-3 ? 0 : dy * k); clampIn(G, mv); moved = true;
    }
    if (!moved) break;
  }
  for (const p of list) out[p.n] = { x: p.x, y: p.y, s: p.s, o: p.o };
  return out;
}

// ---- the zones of the play screen (controls.js place() and the editor alike): o { W, H, sa, hud, ts, touch, compass }
//   the controls 12 px inside the safe area on a touch screen (doc 18 HUD5); the radar top right (none in the compass
//   mode: the rail goes to the corner, the bars under it); the top row; the cluster's scale u (its buttons never under
//   72 / 56 px on a small phone, a little bigger on a big one); keep: what the cluster may not cover (the top row, the
//   radar's column with the bars and the king's watch, the status and the feed: thumbs off the info)
export function geometry(o) {
  const { W, H, sa, hud = 1, ts = 1, touch = true, compass = false } = o;
  const M = touch ? 12 : 10, ML = M + sa.l, MR = M + sa.r, MT = M + sa.t, MB = M + sa.b;
  // (a thumb wants 48 px and 8 px between; they were 46 and 6, the pause button 44)
  const bt = Math.max(48, Math.round(48 * Math.min(ts, 1.25)));
  const pause = Math.max(48, Math.round(48 * ts));
  const rowH = touch ? Math.max(bt, pause) : Math.round(44 * hud);
  // (upright, big buttons: no wider than the room beside the stick)
  const beside = H > W ? (W - MR - Math.max(W * 0.15, ML + STICK_R + 6) - STICK_R - GAP) / (SLOT.X[0] + SLOT.X[2] / 2) : 9;
  const u = Math.min(Math.min(1.12, Math.max(1, H / 400)) * Math.min(Math.max(ts, 0.75), 1.25), beside);
  // the radar grows with the HUD size, but on a touch screen its column (the radar, the bars, the watch: R + 60 px) ends
  // over the cluster's top slot, so a big HUD on a short phone does not push the buttons onto each other
  const room = H - sa.b - CLUSTER_TOP * u - GAP - 60 - (M + sa.t);
  // (R0: what the small buttons left of it keep clear of.  The round map itself is up to 10 px larger: 6 px nearer to the corner, 4 px nearer to the buttons,
  // 104 px on a phone 360 px high, and they stay where they were)
  const base = Math.min(132, Math.max(92, H * 0.26)) * hud, R0 = Math.round(touch ? Math.min(base, Math.max(72, room)) : Math.min(180 * hud, H * 0.4));          // (on a low window, a phone with a controller, it was half the height)
  const CORNER = touch ? 6 : 0, R = touch ? Math.round(Math.min(R0 + 10, Math.max(72, room + CORNER))) : R0, RR = MR - CORNER, RT = MT - CORNER;
  const feedW = touch ? Math.round(Math.min(240, Math.max(150, W * 0.2))) : Math.round(Math.min(340 * hud, Math.max(150, (W - 400 * hud) / 2 - M - 8 - Math.max(sa.l, sa.r))));          // (the column between the sides keeps 400 px where there is room: at 240 a mission's name was "The Capti..."; a phone with a controller has no touch buttons and got this side's 340 px, the goal stood in 84 px, a word a line)
  // the top column (objective, hints, the new-mission card) between the sides: on a touch screen also clear of the
  // context button's column (on a 640 px phone the card under the objective came down onto it)
  const side = Math.max(Math.max(R, feedW) + M + 8, touch ? Math.round((SLOT.X[0] + SLOT.X[2] / 2) * u) + GAP : 0) + Math.max(sa.l, sa.r);
  const stL = touch ? ML + pause + GAP + bt + GAP : ML;
  const railR = compass ? W - MR : W - MR - R0 - 8;
  const barsT = compass ? MT + rowH + 6 : RT + R + (touch ? 4 : 6);
  const rcolB = barsT + 6 * hud + 14;
  const topT = MT + rowH + 8 + (compass ? 32 : 0);
  const stick = { x: Math.max(W * 0.15, ML + STICK_R + 6), y: Math.min(H * 0.72, H - MB - STICK_R) };
  const keep = [{ l: 0, t: 0, r: W, b: MT + rowH + 4 }, { l: W - RR - R - 6, t: 0, r: W, b: barsT + 54 }, { l: 0, t: 0, r: ML + feedW + 6, b: MT + rowH + 8 + 96 }];
  return { W, H, M, ML, MR, MT, MB, RR, RT, sa, R, bt, pause, rowH, u, feedW, side, stL, railR, barsT, rcolB, topT, stick, keep };
}
// the small buttons left of the radar, right to left, each at its own place: name -> [x, y, column].  On a phone held
// upright the row is too short and they lay on the pause and the weapon button: those stand in a column at the left
// edge then, between the feed and the stick
export function railPlaces(G, slots) {
  const out = {}, step = G.bt + GAP, x = (i) => G.railR - (slots.length - 1 - i) * step - G.bt / 2;
  const over = G.H > G.W ? slots.filter((n, i) => x(i) - G.bt / 2 < G.stL).length : 0;
  const top = Math.max(G.MT + G.rowH + GAP, Math.min(G.MT + G.rowH + 112, G.stick.y - STICK_R - GAP - over * step));
  slots.forEach((n, i) => { out[n] = i < over ? [G.ML + G.bt / 2, top + (over - 1 - i) * step + G.bt / 2, true] : [x(i), G.MT + G.rowH / 2, false]; });
  return out;
}
