// A fault in one part of a step (a man of a mission, a street, a sign) never stops the game's loop.  It did: what comes
// after the part (the hero, the camera, the pause menu, the picture itself) was left out in that step and in every one
// after it, and the player had a dead picture with no way out (somebody at the hero's side in the game's first step).
// The fault is still a fault: each different one is thrown again outside the loop, once, so that window.onerror and the
// tests (pageerror) see it as before.  Used by main.js frame(); check: test_openworld.mjs.
const told = new Set();
export function goOn(fn, tell = (e) => setTimeout(() => { throw e; }, 0)) {
  try { fn(); return true; } catch (e) {
    const k = String((e && e.stack) || e).slice(0, 400);
    if (!told.has(k) && told.size < 50) { told.add(k); tell(e); }
    return false;
  }
}
