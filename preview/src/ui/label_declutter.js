// No name on top of another: the name tags over the world (people, places, a job's spot; all children of #labels,
// each set by its own code to the point over a head) are looked at together once a frame.  The nearer one keeps its
// place; one that would lie on it is lifted over it (up to two rows), and hidden when there is no room there either.
// A tag whose middle is on the screen stays whole inside it (it was cut at the edge), and none lies on the bars, the
// round map, the buttons, the goal's line or the words being spoken: there it is hidden.
// No layout is read for a tag: its box is reckoned from its text (so a frame costs a few dozen comparisons); the boxes
// of the HUD are read twice a second.
const ROW = 22;             // a tag's height and the gap over it (px)
const EDGE = 6;             // the room to the screen's edge (px)
const boxes = [];
const HUD = '#minimap, #hero-ui .hc-bars, #hero-ui .hc-status, #game-ui .g-heat, #game-ui .g-dharma, .ui-pausebtn, #hero-ui .hc-btn.on, #game-ui .g-top > *, #game-ui .g-sub.on, #game-ui .g-chapter.on > *';
let hud = [], hudAt = -1e9, sub = null, title = null, said = '';
function hudBoxes() {
  if (typeof document === 'undefined') return hud;                                // the rules' tests run without a page
  // (a new line of speech at once: the speaker's own name lay under the words)
  if (!sub || !sub.isConnected) sub = document.querySelector('#game-ui .g-sub'); if (!title || !title.isConnected) title = document.querySelector('#game-ui .g-chapter'); const line = (sub ? sub.className + sub.textContent : '') + (title ? title.className : '');          // (and a new chapter's title: a man's name ran through it)
  const now = performance.now(); if (now - hudAt < 500 && line === said) return hud; hudAt = now; said = line;
  hud = [...document.querySelectorAll(HUD)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 4 && r.height > 4);
  return hud;
}
export function widthOf(el) { const t = el.textContent || ''; if (el._w && el._wt === t) return el._w; el._wt = t; el._w = Math.max(30, t.length * (el.classList.contains('poi') ? 6.2 : 7) + 16); return el._w; }
export function declutter(root, W = globalThis.innerWidth || 1e9, walls = hudBoxes()) {
  if (!root) return 0;
  const list = [];
  for (const el of root.children) {
    if (el._lift) { el.style.marginTop = ''; el._lift = 0; }
    if (el.style.display === 'none' || !el.style.left) continue;
    list.push(el);
  }
  if (!list.length) return 0;
  list.sort((a, b) => (a._dist ?? 1e6) - (b._dist ?? 1e6));
  boxes.length = 0; let moved = 0;
  for (const el of list) {
    const x0 = parseFloat(el.style.left), y = parseFloat(el.style.top), w = widthOf(el) / 2;
    if (x0 < 0 || x0 > W) { el.style.display = 'none'; continue; }                 // its person is off the screen
    const x = Math.max(w + EDGE, Math.min(W - w - EDGE, x0)); if (x !== x0) el.style.left = `${x}px`;
    // lifted just over whatever it would lie on, at most three times (then there is no room: hidden)
    let at = y, ok = false;
    for (let k = 0; k < 4 && !ok; k++) {
      ok = true;
      for (const b of boxes) if (Math.abs(b.x - x) < b.w + w + 2 && Math.abs(b.y - at) < ROW - 0.5) { ok = false; at = b.y - ROW; break; }
    }
    const lift = Math.round(y - at); if (lift > 3 * ROW + 8) ok = false;
    if (ok) for (const r of walls) if (x + w > r.left && x - w < r.right && at > r.top && at - ROW < r.bottom) { ok = false; break; }      // on the bars or the map
    if (!ok) { el.style.display = 'none'; moved++; continue; }
    if (lift) { el.style.marginTop = `-${lift}px`; el._lift = lift; moved++; }
    boxes.push({ x, y: y - lift, w });
  }
  return moved;
}
