// Buttons that come up while he still taps: the fail card under a thumb that hammers Strike, the answers under one that taps
// a talk on.  They take nothing until he has seen them for a moment (real time), and wake at the latest after 3 s by a clock
// of their own: faded in or not, drawn or not.  Asleep they are `disabled` (touch, mouse, the pad's A) and keep their own
// colours, a little weaker; the keys that would press them go nowhere (padnav.js: the ring stands already).
//   root: what comes in and is looked at; its buttons sleep now.  seenMs: how long he sees it first.  keys: their keys
const MOST_MS = 3000;
export function deafAtFirst(root, seenMs, keys) {
  const all = [...root.querySelectorAll('button')]; let since = 0, awake = false; for (const b of all) b.disabled = true;
  const there = () => all.some((b) => b.isConnected);
  const key = (e) => { if (there() && keys.test(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); } };
  const wake = () => { if (awake) return; awake = true; removeEventListener('keydown', key, true); for (const b of all) b.disabled = false; };
  const look = () => {
    if (awake) return; if (!there()) { wake(); return; }
    const now = performance.now(), seen = root.getClientRects().length > 0 && Number(getComputedStyle(root).opacity) >= 0.5;
    since = seen ? since || now : 0;
    if (since && now - since >= seenMs) wake(); else setTimeout(look, 40);
  };
  addEventListener('keydown', key, true); requestAnimationFrame(look); setTimeout(wake, MOST_MS); css();
}
let done = false;
function css() {
  if (done) return; done = true;
  const s = document.createElement('style'); s.textContent = '.sfc button, .g-choice { transition: opacity 0.3s; } .sfc button:disabled, .g-choice:disabled { opacity: 0.55; }';
  document.head.appendChild(s);
}
