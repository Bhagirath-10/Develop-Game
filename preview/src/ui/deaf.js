// Buttons that come up while he still taps: the fail card under a thumb that hammers Strike, the answers under one that taps
// a talk on.  They take nothing until he has seen them for a moment (real time), and wake at the latest after 3 s by a clock
// of their own: faded in or not, drawn or not.  Asleep they are `disabled` (touch, mouse, the pad's A) and keep their own
// colours, a little weaker; the keys that would press them go nowhere (padnav.js: the ring stands already).
// A phone that stands still for a second as they come up shows them after that second and gives the taps of it all at once: such
// a gap counts for no more than GAP_MS of seeing, and the 3 s clock that rings in it waits once more for a moment.
//   root: what comes in and is looked at; its buttons sleep now.  seenMs: how long he sees it first.  keys: their keys
const MOST_MS = 3000, GAP_MS = 100, HELD_MS = 300;
export function deafAtFirst(root, seenMs, keys) {
  const all = [...root.querySelectorAll('button')]; let last = performance.now(), held = -1e9, sum = -1, awake = false; for (const b of all) b.disabled = true;
  const there = () => all.some((b) => b.isConnected);
  const key = (e) => { if (there() && keys.test(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); } };
  const wake = () => { if (awake) return; awake = true; removeEventListener('keydown', key, true); for (const b of all) b.disabled = false; };
  const passed = () => { const now = performance.now(), d = now - last; last = now; if (d > HELD_MS) held = now; return d; };
  const look = () => {
    if (awake) return; if (!there()) { wake(); return; }
    const d = passed(), seen = root.getClientRects().length > 0 && Number(getComputedStyle(root).opacity) >= 0.5;
    sum = !seen ? -1 : sum < 0 ? 0 : sum + Math.min(d, GAP_MS);           // (-1: not seen yet)
    if (sum >= seenMs) wake(); else setTimeout(look, 40);
  };
  const ring = () => { passed(); if (last - held < HELD_MS) setTimeout(wake, HELD_MS); else wake(); };
  addEventListener('keydown', key, true); requestAnimationFrame(look); setTimeout(ring, MOST_MS); css();
}
let done = false;
function css() {
  if (done) return; done = true;
  const s = document.createElement('style'); s.textContent = '.sfc button, .g-choice { transition: opacity 0.3s; } .sfc button:disabled, .g-choice:disabled { opacity: 0.55; }';
  document.head.appendChild(s);
}
