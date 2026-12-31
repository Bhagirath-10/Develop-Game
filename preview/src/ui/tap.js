// Taps on a touch screen act at once, and always.
//
// A browser makes a 'click' from a touch only when it is sure the touch was a tap: it waits for the finger to lift, and
// it makes none at all when another finger is down and its touch was taken by the page (the walk stick and the look
// area of the 3D view take theirs), when the press was long, or when the page was too busy to answer in time.  So a
// button tapped while walking did nothing.  Here every press on a control (a button, a menu row, the action prompt,
// the subtitle) is seen as it happens: it lights up at once (.pressed), and when that finger lifts on the same control
// without having moved, the control's click runs right then; the browser's own click that may follow is dropped, so a
// control never acts twice.  Mouse clicks and keys are left to the browser.  Controls that act on the press itself
// (RUN, DRAW) are marked data-down and left alone.
const SEL = 'button, [data-ui], [data-tap], .g-prompt, .g-sub, .g-choice';
const SLOP = 14;               // CSS px a finger may move and still tap

export function installTaps() {
  const downs = new Map();     // pointerId -> { el, target, x, y }
  let last = null;             // { t }: a tap just clicked a control (the browser's click of that touch is dropped)
  const control = (t) => {
    if (!t || !t.closest) return null;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return null;
    let el = t.closest(SEL);
    // a screen that is one control as a whole ([data-tap]: the title): its lines are named for the tests, they are no controls of their own.
    // The title's letters move as their font comes, the finger went down on the name and up on the line under it: the tap did nothing
    const all = el && !/^(BUTTON|A)$/.test(el.tagName) && !el.closest('button, a') && el.closest('[data-tap]'); if (all) el = all;
    if (!el || el.disabled || el.closest('[data-down]')) return null;
    return el;
  };
  const release = (e) => {
    const d = downs.get(e.pointerId); if (!d) return null;
    downs.delete(e.pointerId); d.el.classList.remove('pressed');
    return d;
  };
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const el = control(e.target); if (!el) return;
    downs.set(e.pointerId, { el, target: e.target, x: e.clientX, y: e.clientY });
    el.classList.add('pressed');
    // no mouse events made up from this touch: their press would focus whatever is under the finger after the tap
    // changed the screen (a focused chapter shows itself); scrolling a list is not stopped by this
    e.preventDefault();
  }, true);
  addEventListener('pointermove', (e) => {
    const d = downs.get(e.pointerId);
    if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > SLOP) release(e);   // a drag (a list scrolled): not a tap
  }, true);
  addEventListener('pointercancel', release, true);
  addEventListener('pointerup', (e) => {
    const d = release(e); if (!d) return;
    if (!d.el.isConnected || !d.target.isConnected) return;               // the press itself changed the screen
    const under = document.elementFromPoint(e.clientX, e.clientY);
    if (!under || !d.el.contains(under)) return;                         // lifted outside the control
    last = { t: performance.now(), x: e.clientX, y: e.clientY, id: e.pointerId };
    // an icon inside a button is an SVG element, which has no click(): the control itself is clicked then
    (typeof d.target.click === 'function' ? d.target : d.el).click();
  }, true);
  // the browser's click of that same touch, if it makes one: dropped, whatever is under the finger by now (the tap may
  // have opened another screen with another control at that place)
  addEventListener('click', (e) => {
    // (some browsers report that click as a mouse click: a click at the tap's own place this soon is the same touch)
    // (a busy phone may send it a second or more after the finger lifted, e.g. while the new screen is built: the click
    // of that same touch is known by its pointer id, however late it comes)
    if (!e.isTrusted || !last) return;
    const same = e.pointerType === 'touch' && e.pointerId === last.id;
    if (!same && performance.now() - last.t > 800) { last = null; return; }
    if (!same && e.pointerType === 'mouse' && Math.hypot(e.clientX - last.x, e.clientY - last.y) > 24) return;
    e.preventDefault(); e.stopImmediatePropagation(); last = null;
  }, true);
}
