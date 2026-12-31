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
    let b = 0; const side = document.body.classList.contains('view-clear'); if (col) for (const e of col.children) { if (!e.offsetHeight || (side && e.classList.contains('g-timers'))) continue; const r = e.getBoundingClientRect(); if (r.height && r.bottom > b) b = r.bottom; }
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
