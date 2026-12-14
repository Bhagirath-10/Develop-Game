// The names over the world (a place, a side job's spot, a person) stay out of the HUD's top band: the top bar's buttons
// and the objective column under it (controls.js place() sets --top-t, where that column starts).  A label whose foot
// would be in the band is not shown (it read through the objective, "Next: The Dog and the Archer", on a phone).
// One read of an inline style a frame: no layout is forced.
const BAND = 56;            // the objective line and a little room under it (px)
let at = -1, top = 0;
export function inTopBand(y) {
  const now = performance.now();
  if (now - at > 500) { at = now; top = parseFloat(document.documentElement.style.getPropertyValue('--top-t')) || 0; }
  return top > 0 && y < top + BAND;
}
