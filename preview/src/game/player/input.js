// The hero's raw input: keys, mouse buttons, gamepad buttons and the touch buttons of src/ui/controls.js, as named
// buttons ('k:Space', 'm:0', 'p:3', 't:attack').  A press and a release are latched until the next frame reads them,
// so a tap shorter than a frame (a quick key press, a test's keyboard.press) is never lost.  hero.js turns the buttons
// into actions by context (doc 11 C12: the same key does different things on foot, with a weapon, on a horse).
import { notePad } from '../../ui/padmode.js';
export const HOLD_S = 0.32;            // longer than this is a hold (weapon wheel, satchel, call the chariot, heavy strike)

export class Input {
  constructor() {
    this.down0 = new Map();            // name -> time it went down (performance.now() s)
    this.edgeDown = new Set(); this.edgeUp = new Map();       // latched since the last frame; up: name -> held seconds
    this.pressedNow = new Set(); this.releasedNow = new Map();
    this.stick = { x: 0, y: 0, edge: false, on: false };      // the touch stick (src/ui/controls.js)
    this.mouse = { drag: 0, x: 0, y: 0 };
    this.pad = { on: false, prev: [], axes: [0, 0, 0, 0], last: 0 };
    this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'kb';
    this.frameNo = 0; this.downFrame = new Map(); this.upFrames = new Map();
    this.eaten = new Set();            // buttons a screen took this press (src/ui/padnav.js): no action till let go
  }
  now() { return performance.now() / 1000; }
  press(name) { if (this.down0.has(name)) return; this.down0.set(name, this.now()); this.downFrame.set(name, this.frameNo); this.edgeDown.add(name); }
  release(name) {
    const t = this.down0.get(name); if (t === undefined) return; this.down0.delete(name);
    if (this.eaten.delete(name)) return;
    // a press that lasted at most two frames is a tap however long they took (a slow computer, a test's quick key)
    const frames = this.frameNo - (this.downFrame.get(name) ?? this.frameNo);
    this.edgeUp.set(name, frames <= 2 ? Math.min(this.now() - t, HOLD_S * 0.5) : this.now() - t);
  }
  // a press and its release in one go (a tap of a touch button that acts at once)
  tap(name) { this.press(name); this.release(name); }
  // a screen took this press: nothing else sees it, nor its hold or its release
  eat(name) { this.pressedNow.delete(name); this.releasedNow.delete(name); if (this.down0.has(name)) this.eaten.add(name); }
  clearAll() { for (const n of [...this.down0.keys()]) this.release(n); }

  // once a frame, before anything reads the buttons
  frame() {
    this.frameNo++;
    this.pressedNow = this.edgeDown; this.edgeDown = new Set();
    this.releasedNow = this.edgeUp; this.edgeUp = new Map();
    this.pollPad();
  }
  down(n) { return this.down0.has(n) && !this.eaten.has(n); }
  pressed(n) { return this.pressedNow.has(n); }
  // released this frame: the seconds it was held (0 when not released)
  released(n) { return this.releasedNow.has(n) ? Math.max(1e-3, this.releasedNow.get(n)) : 0; }
  // held seconds (a hold also needs three frames: on a slow computer one frame can take longer than a tap)
  heldFor(n) { const t = this.down0.get(n); if (t === undefined || this.eaten.has(n)) return 0; return this.frameNo - this.downFrame.get(n) < 3 ? Math.min(this.now() - t, HOLD_S * 0.5) : this.now() - t; }
  // a short press let go this frame
  tapped(n) { const r = this.released(n); return r > 0 && r < HOLD_S; }
  // a hold that just passed HOLD_S (true once)
  holdStart(n) {
    const h = this.heldFor(n); if (h < HOLD_S) return false;
    if (!this.holdSeen) this.holdSeen = new Set();
    if (this.holdSeen.has(n)) return false; this.holdSeen.add(n); return true;
  }
  holdDone(n) { if (this.holdSeen) this.holdSeen.delete(n); }
  any(list, fn) { return list.some((n) => fn.call(this, n)); }

  // ---- sources
  key(e, down) { if (down) { if (!e.repeat) this.press('k:' + e.code); } else this.release('k:' + e.code); }
  mouseDown(e) { this.press('m:' + e.button); if (e.button === 0) { this.mouse.drag = 0; this.mouse.x = e.clientX; this.mouse.y = e.clientY; } }
  mouseMove(e) { if (this.down('m:0')) { this.mouse.drag += Math.hypot(e.clientX - this.mouse.x, e.clientY - this.mouse.y); this.mouse.x = e.clientX; this.mouse.y = e.clientY; } }
  mouseUp(e) { this.release('m:' + e.button); }
  pollPad() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const p = pads[0]; if (!p) { if (this.pad.on) { for (let i = 0; i < 17; i++) this.release('p:' + i); this.pad.on = false; } return; }
    const prev = this.pad.prev;
    for (let i = 0; i < p.buttons.length; i++) {
      const b = p.buttons[i]; const d = !!(b && (b.pressed || b.value > 0.5));
      if (d && !prev[i]) this.press('p:' + i); else if (!d && prev[i]) this.release('p:' + i);
      prev[i] = d;
    }
    this.pad.axes = p.axes.slice(0, 4).map((v) => (Math.abs(v) < 0.2 ? 0 : v));
    if (p.buttons.some((b) => b && b.pressed) || this.pad.axes.some((a) => Math.abs(a) > 0.5)) { this.pad.on = true; this.device = 'pad'; notePad(); }
  }
}
