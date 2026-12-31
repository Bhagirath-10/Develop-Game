// Load timing and the main thread's long tasks, for the performance readout (src/ui/perf.js, Settings > Show
// performance) and the tests (window.__preview.perf).
//
// mark(name): the first time `name` happens, in ms since the page started (performance.now()); also a performance
// mark 'ry:<name>' for the browser's profiler.  span(name, ms): time spent in one kind of work (summed).
// The marks the page sets: title (the title screen is up), play (the player can move), all (everything is loaded).
export const perf = {
  marks: {},                    // name -> ms since the page started
  spans: {},                    // name -> { n, ms }
  long: { n: 0, ms: 0, max: 0, over200: 0 },     // main-thread tasks over 50 ms (PerformanceObserver 'longtask')
};

export function mark(name) {
  if (!(name in perf.marks)) {
    perf.marks[name] = Math.round(performance.now());
    try { performance.mark('ry:' + name); } catch { /* old browser */ }
  }
  return perf.marks[name];
}

export function span(name, ms) {
  const s = perf.spans[name] || (perf.spans[name] = { n: 0, ms: 0 });
  s.n++; s.ms = Math.round((s.ms + ms) * 10) / 10;
}
// times fn() (sync) under `name`
export function timed(name, fn) { const t = performance.now(); try { return fn(); } finally { span(name, performance.now() - t); } }

try {
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      const L = perf.long; L.n++; L.ms += Math.round(e.duration); L.max = Math.max(L.max, Math.round(e.duration)); if (e.duration > 200) L.over200++;
    }
  }).observe({ type: 'longtask', buffered: true });
} catch { /* no long task timing (Safari) */ }

// The next frame (or a short timeout where frames do not come, e.g. a hidden page): lets the browser draw and take
// input between pieces of work.
export const nextFrame = () => new Promise((ok) => { let done = false; const go = () => { if (!done) { done = true; ok(); } }; requestAnimationFrame(go); setTimeout(go, 100); });
// The page's thread given back for a moment, without waiting for a whole frame: a picture or a touch that waits comes first.  gaps(ms): await it between the parts of a
// long piece of work; it does so when `ms` have gone by since the last time
const door = typeof MessageChannel === 'function' ? new MessageChannel() : null, atDoor = []; if (door) door.port1.onmessage = () => { const f = atDoor.shift(); if (f) f(); };
export const yieldNow = () => (typeof scheduler !== 'undefined' && scheduler.yield ? scheduler.yield() : new Promise((ok) => { if (door) { atDoor.push(ok); door.port2.postMessage(0); } else setTimeout(ok, 0); }));
export function gaps(ms = 6) { let t = performance.now(); return async () => { if (performance.now() - t >= ms) await yieldNow(); else return; t = performance.now(); }; }
// a short break when this task has run for more than `budget` ms since `since` (returns the new start)
export async function breathe(since, budget = 12) {
  if (performance.now() - since < budget) return since;
  await nextFrame();
  return performance.now();
}
