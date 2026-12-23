// The names over the world (a place, a side job's spot, a person) stay out of the HUD's top band: the top bar's buttons
// and the objective column under it (controls.js place() sets --top-t, where that column starts).  A label whose foot
// would be in the band is not shown (it read through the objective, "Next: The Dog and the Archer", on a phone).
// One read of an inline style a frame: no layout is forced.
const BAND = 56;            // the objective line and a little room under it (px)
// The column grows with a timer or a hint under the objective (a job's "Time 6:00" read through a person's name): its
// real foot is read twice a second too, and a name (about 28 px tall over its foot) stays under it.
const NAME_H = 30;
let at = -1, top = 0, foot = 0, col = null;
export function inTopBand(y) {
  const now = performance.now();
  if (now - at > 500) {
    at = now; top = parseFloat(document.documentElement.style.getPropertyValue('--top-t')) || 0;
    col = col && col.isConnected ? col : document.querySelector('#game-ui .g-top');
    let b = 0; if (col) for (const e of col.children) { if (!e.offsetHeight) continue; const r = e.getBoundingClientRect(); if (r.height && r.bottom > b) b = r.bottom; }
    foot = b ? b + NAME_H : 0;
  }
  return (top > 0 && y < top + BAND) || (foot > 0 && y < foot);
}

// The consequence feed at the top left ("Respect -1: Kuru court", "-15 Dharma"): a name tag under it read through it
// on a 640 px phone.  Its box (while it has lines) is read twice a second too; a tag about a name wide stays out of it.
let fAt = -1, fBox = null, feedEl = null;
export function inFeed(x, y) {
  const now = performance.now();
  if (now - fAt > 500) {
    fAt = now; feedEl = feedEl && feedEl.isConnected ? feedEl : document.querySelector('#game-ui .g-feed');
    const r = feedEl && feedEl.children.length ? feedEl.getBoundingClientRect() : null;
    fBox = r && r.height > 4 ? r : null;
  }
  return !!fBox && x > fBox.left - 60 && x < fBox.right + 60 && y > fBox.top - 6 && y < fBox.bottom + NAME_H;
}

// ---- the names settle once a frame: at most three, the nearest first (first of all the one he can talk to), none on
// another, on a speech bubble, on the round map, the bars or the feed, and none cut by the screen's edge.  Who shows a
// label asks for its place with wantLabel(); game.js calls settleLabels() when all have asked.
export const MOST = 3;
const sizes = new WeakMap();
const sizeOf = (el) => {
  const t = el.textContent; let s = sizes.get(el);
  if (!s || s.t !== t) { s = { t, w: el.offsetWidth, h: el.offsetHeight }; if (s.w) sizes.set(el, s); }
  return s;
};
let asked = [], bubbles = [], hudAt = -1, hudBoxes = [];
// (x, y): the label's foot in the middle, in px; rank: 0 the one to talk to, 1 a sign (the watch's eye), 2 a place, 3 a name
export function wantLabel(el, x, y, rank, dist) { asked.push({ el, x, y, rank, dist }); }
export function bubbleBoxes(list) { bubbles = list; }
const HUD = '#minimap, #hero-ui .hc-bars, #hero-ui .hc-status, #game-ui .g-heat, #game-ui .g-dharma, .ui-pausebtn, #hero-ui .hc-btn.ico';
function hud() {
  const now = performance.now();
  if (now - hudAt > 500) { hudAt = now; hudBoxes = [...document.querySelectorAll(HUD)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 4 && r.height > 4).map((r) => ({ x0: r.left, y0: r.top, x1: r.right, y1: r.bottom })); }
  return hudBoxes;
}
const hit = (a, b, m = 2) => a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.y0 < b.y1 + m && a.y1 > b.y0 - m;
// pure (checked without a browser, test_labels.mjs): items [{ x, y, w, h, rank, dist }] -> for each its foot or null
export function arrange(items, W, H, walls = [], most = MOST) {
  const out = items.map(() => null), put = [];
  const order = items.map((_, i) => i).sort((a, b) => items[a].rank - items[b].rank || items[a].dist - items[b].dist);
  for (const i of order) {
    if (put.length >= most) break;
    const it = items[i]; if (!(it.x > -it.w * 0.25 && it.x < W + it.w * 0.25) || it.w + 12 > W) continue;      // (its person is off the screen)
    const x = Math.min(W - 6 - it.w / 2, Math.max(6 + it.w / 2, it.x)); let y = it.y, ok = null;
    for (let k = 0; k < 4 && !ok; k++) {
      const b = { x0: x - it.w / 2, x1: x + it.w / 2, y0: y - it.h, y1: y };
      if (b.y0 < 4 || b.y1 > H - 4 || walls.some((w) => hit(b, w))) break;
      const over = put.find((p) => hit(b, p)); if (!over) { ok = b; break; }
      y = over.y0 - 3;                                                       // above the nearer one
      if (it.y - y > 2.6 * it.h) break;                                      // (too far from its own head: left out)
    }
    if (ok) { put.push(ok); out[i] = { x, y }; }
  }
  return out;
}
export function settleLabels() {
  const list = asked; asked = []; if (!list.length) return;
  for (const l of list) { const s = sizeOf(l.el); l.w = s.w || 60; l.h = s.h || 20; }
  const at = arrange(list, innerWidth, innerHeight, [...hud(), ...bubbles]);
  list.forEach((l, i) => { const p = at[i]; if (!p) { l.el.style.display = 'none'; return; } l.el.style.left = `${p.x}px`; l.el.style.top = `${p.y}px`; });
}

// The lock-on ring over a foe's head lay on the first lesson's words ("Tap Strike"): where the top column's words are, it
// goes down onto his chest, under them.  -> the y for a sign of radius r at (x, y)
let wAt = -1, words = [];
export function underWords(x, y, r) {
  const now = performance.now();
  if (now - wAt > 150) {
    wAt = now; const c = document.querySelector('#game-ui .g-top'); words = [];
    if (c) for (const e of c.children) { if (!e.offsetHeight) continue; const b = e.getBoundingClientRect(); if (b.height) words.push({ x0: b.left, y0: b.top, x1: b.right, y1: b.bottom }); }
    words.sort((a, b) => a.y0 - b.y0);
  }
  for (const b of words) if (x + r > b.x0 && x - r < b.x1 && y + r > b.y0 && y - r - 6 < b.y1) y = b.y1 + r + 8;
  return y;
}
