// How much the page may hold, by the phone's own memory.
//
// Android ends a page that holds too much, and a phone that is nearly full stutters long before that.  The app says how much memory the phone has
// (DeviceBridge.java: ram_mb, low_ram, heap_mb); a page without the app has only the browser's rounded number (navigator.deviceMemory: a phone of
// 3 GB says 2, one of 4 GB says 4, everything above says 8).  From it comes one row of MEMORY, read once at the start by whoever keeps things:
//   colour, relief    the longest side of a picture of a person, an animal or goods, in points: its colours, and its bumps and shine
//   town, townRelief  the same for the ground and the walls
//   bodies            different people kept ready when nobody wears them    lines    spoken lines kept unpacked
//   tiles             so many map pieces away from the hero's own one a piece stays    dropMs   and so long
//   budget            MB in all (measured by mem_probe.mjs), the number test_memory.mjs holds the page to (the phone's page of 31 December 2026: 395, 406 and 648;
//                     the last 48 more than before, for the large pictures of walls, yards and streets close by)
export const MEMORY = {
  tiny: { name: 'tiny', colour: 512, goods: 256, relief: 128, town: 512, townRelief: 256, bodies: 5, lines: 4, tiles: 1, dropMs: 8000, budget: 450 },
  small: { name: 'small', colour: 512, goods: 256, relief: 256, town: 512, townRelief: 256, bodies: 7, lines: 6, tiles: 1, dropMs: 12000, budget: 460 },
  mid: { name: 'mid', colour: 1024, goods: 512, relief: 512, town: 1024, townRelief: 512, bodies: 10, lines: 10, tiles: 2, dropMs: 20000, budget: 680 },
  full: { name: 'full', colour: 4096, goods: 4096, relief: 4096, town: 4096, townRelief: 4096, bodies: 14, lines: 24, tiles: 2, dropMs: 30000, budget: 800 },
};
export function phoneState() { try { return JSON.parse(window.RathayugaDevice.state()) || {}; } catch { return {}; } }
// the phone's memory in GB as it is sold (a phone of 3 GB tells the app some 2800 MB: a part is kept by the system); 0 = not known
export function phoneGb(state = phoneState(), browser = typeof navigator !== 'undefined' ? navigator.deviceMemory : 0) {
  if (state.ram_mb > 0) return Math.max(1, Math.round((state.ram_mb / 1024) * 1.08 * 2) / 2);
  if (browser > 0) return browser <= 2 ? 3 : browser;
  return 0;
}
export function memoryRow(gb, step = 0, state = {}) {
  if (state.low_ram || (gb && gb < 2.75)) return MEMORY.tiny;
  if ((gb && gb < 3.75) || step === 2) return MEMORY.small;
  if (!gb || gb < 5) return MEMORY.mid;          // (not known: not the largest)
  return MEMORY.full;
}
// the row in use; whoever can let something go says so here (letGo), and is called when the app says that the phone is short of memory (main.js)
export const memory = { row: MEMORY.full, gb: 0, trims: 0, last: null };
const givers = [];
export const letGo = (name, fn) => { givers.push([name, fn]); };
// hard: the phone is nearly out of memory, or the game is behind another app
export function trim(hard = false) {
  const out = {}; memory.trims++; for (const [k, fn] of givers) { try { const n = fn(hard); if (n) out[k] = n; } catch (e) { console.warn('trim', k, e); } }
  memory.last = { hard, out, at: Math.round(performance.now()) }; return out;
}
