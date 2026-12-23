// No name on top of another: the name tags over the world (people, places, a job's spot; all children of #labels,
// each set by its own code to the point over a head) are looked at together once a frame.  The nearer one keeps its
// place; one that would lie on it is lifted over it (up to two rows), and hidden when there is no room there either.
// No layout is read: a tag's box is reckoned from its text (so a frame costs a few dozen comparisons).
const ROW = 22;             // a tag's height and the gap over it (px)
const boxes = [];
export function widthOf(el) { const t = el.textContent || ''; if (el._w && el._wt === t) return el._w; el._wt = t; el._w = Math.max(30, t.length * (el.classList.contains('poi') ? 6.2 : 7) + 16); return el._w; }
export function declutter(root, taken = null) {          // taken(y): the line of what to do is there (labelzone.js inTopBand)
  if (!root) return 0;
  const list = [];
  for (const el of root.children) {
    if (el._lift) { el.style.marginTop = ''; el._lift = 0; }
    if (el.style.display === 'none' || !el.style.left) continue;
    list.push(el);
  }
  if (list.length < 2) return 0;
  list.sort((a, b) => (a._dist ?? 1e6) - (b._dist ?? 1e6));
  boxes.length = 0; let moved = 0;
  for (const el of list) {
    const x = parseFloat(el.style.left), y = parseFloat(el.style.top), w = widthOf(el) / 2;
    // lifted just over whatever it would lie on, at most three times (then there is no room: hidden)
    let at = y, ok = false;
    for (let k = 0; k < 4 && !ok; k++) {
      ok = true;
      for (const b of boxes) if (Math.abs(b.x - x) < b.w + w + 2 && Math.abs(b.y - at) < ROW - 0.5) { ok = false; at = b.y - ROW; break; }
    }
    const lift = Math.round(y - at); if (lift > 3 * ROW + 8 || (lift && taken && taken(y - lift))) ok = false;        // (nor into the line of what to do)
    if (!ok) { el.style.display = 'none'; moved++; continue; }
    if (lift) { el.style.marginTop = `-${lift}px`; el._lift = lift; moved++; }
    boxes.push({ x, y: y - lift, w });
  }
  return moved;
}
