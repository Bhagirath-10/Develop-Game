// Which controller counts (doc 21 P2, GTA Vice City's "he walks by himself"): not simply the first one the browser
// lists, but the one that pressed a button (or pushed a stick well over) lately; a stick resting off its middle (a
// worn one leaning 0.3) does not move the hero (dead zone 0.25); and when the keys, the mouse or a touch are used, the
// controller lets go until it is used again.  Shared by the menus (ui.js) and the hero's controls (player/input.js).
export const PAD_DEAD = 0.25;
const ACTIVE = 0.5;                  // a stick pushed this far counts as using the controller
const st = { idx: -1, t: -1, other: -1 };
if (typeof window !== 'undefined') {
  const other = () => { st.other = performance.now(); };
  for (const ev of ['keydown', 'pointerdown', 'touchstart', 'wheel']) window.addEventListener(ev, other, { passive: true, capture: true });
}
export const deadZone = (v) => (Math.abs(v || 0) < PAD_DEAD ? 0 : v);
// the controller in use now, or null
export function activePad() {
  const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  const now = performance.now();
  for (const p of pads) if (p.buttons.some((b) => b && (b.pressed || b.value > 0.5)) || p.axes.some((a) => Math.abs(a) > ACTIVE)) { st.idx = p.index; st.t = now; }
  if (st.t < 0 || st.other > st.t) return null;
  return pads.find((p) => p.index === st.idx) || null;
}
export function padState() { return { idx: st.idx, t: st.t, other: st.other }; }
