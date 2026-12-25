// The worn ground (src/render/wear.js) is there when he first sees it: whole behind a loading screen, more at a time while the
// picture is black, never more than its share in play, and a fault in it never stops the game.  No browser.
//   node preview/test_paths_first.mjs
import { Wear, WEAR_U } from './src/render/wear.js';

let bad = 0; const ok = (what, good, info) => { console.log(`${good ? 'PASS' : 'FAIL'} ${what}`, info === undefined ? '' : JSON.stringify(info)); if (!good) bad++; };
const K = WEAR_U.uWearK, at = (x, y) => ({ x: x - 6000, y: 0, z: -(y - 11000) }), WORLD = () => ({ origin: { x: 6, y: 11 }, tiles: new Map(), land: null, heightAt: () => 10 });
const HERE = at(6450, 11400), worn = (w) => w.px.reduce((n, v, i) => n + (i % 4 === 0 && v > 60 ? 1 : 0), 0), run = (w, W, c, n, busy, dark) => { let i = 0; for (; i < n && !(w.stats.made && !w.job); i++) w.update(W, c, 1 / 30, busy, dark); return i; };

const real = performance.now.bind(performance);
{ // (one step a time first: what is made whole is the same picture)
  const a = new Wear(), b = new Wear(), W = WORLD(); K.value = 0; const done = a.whole(W, HERE, 1e9), k = K.value; run(b, W, HERE, 5000);
  ok('whole: the picture is there at once, and full', done && a.stats.made === 1 && k === 1 && worn(a) > 500, { worn: worn(a), k });
  ok('it is the picture the slices make', b.px && a.px.every((v, i) => v === b.px[i])); const at0 = a.at.join(); a.whole(W, HERE, 1e9); ok('asked again at the same place it makes nothing', a.stats.made === 1 && a.at.join() === at0);
  a.whole(W, at(7900, 11900), 1e9); ok('he was put elsewhere: the picture of that place', a.stats.made === 2 && Math.abs(a.at[0] - 7900) <= 12 && Math.abs(a.at[1] - 11900) <= 12, a.at);
}
{ // a clock that goes on by half a millisecond each time it is asked
  let t = 1000; performance.now = () => (t += 0.5); const steps = (w) => { let n = 0; const make = w.make.bind(w); w.make = (...a) => { const g = make(...a); return { next: () => { n++; return g.next(); } }; }; return () => { const k = n; n = 0; return k; }; };
  const W = WORLD(), w = new Wear(), n = steps(w), most = (busy, dark) => { let m = 0; for (let i = 0; i < 4000 && !(w.stats.made && !w.job); i++) { w.update(W, HERE, 1 / 30, busy, dark); m = Math.max(m, n()); } return m; };
  const over = w.whole(W, HERE, 20); ok('whole stops when its time is up', !over && w.job && n() <= 40, w.stats.whole); K.value = 1; const light = most(); ok('the rest in slices of 3 ms, and it grows in softly', w.stats.made === 1 && light <= 6 && K.value < 1, { light, k: K.value });
  const v = new Wear(), nv = steps(v), dark = () => true, foes = () => true; v.update(W, HERE, 1 / 30, foes); ok('no picture is made while foes are at hand', !v.job && nv() === 0);
  let d = 0, f = 0; while (!(v.stats.made && !v.job) && f < 4000) { v.update(W, HERE, 1 / 30, foes, dark); d = Math.max(d, nv()); f++; } ok('in the black picture up to 40 ms, foes or not, and it is full at once', v.stats.made === 1 && d > 24 && d <= 80 && K.value === 1, { d, frames: f });
  const u = new Wear(), nu = steps(u); u.update(W, HERE, 1 / 30, null, dark); const a = nu(); u.update(W, HERE, 1 / 30, null, () => false); const b = nu(); ok('light again: back to 3 ms in the very next frame', a > 24 && b <= 6, { a, b });
  { const s = new Wear(), long = () => ({ next: () => ({ done: false }) }), ns = () => { const k = c; c = 0; return k; }; let c = 0; s.make = () => { const g = long(); return { next: () => { c++; return g.next(); } }; }; const got = []; for (let i = 0; i < 16; i++) { s.update(W, HERE, 1 / 30, null, dark); got.push(ns()); } s.update(W, HERE, 1 / 30, null, () => false); const li = ns(); s.update(W, HERE, 1 / 30, null, dark); const again = ns();
    ok('a long dark: 400 ms at 40 a frame, then 12; the next dark has its 400 again', got.slice(0, 9).every((n) => n > 24) && got.slice(11).every((n) => n > 6 && n <= 24) && li <= 6 && again > 24, { got, li, again }); }
  performance.now = real;
}
{ const warn = console.warn; let said = 0; console.warn = () => { said++; }; const w = new Wear(); let out = null, threw = false;
  try { out = w.whole({ origin: { x: 6, y: 11 }, tiles: null, land: null }, HERE); const v = new Wear(); v.make = function* () { yield; throw new Error('a tile is missing'); }; out = out || v.whole(WORLD(), HERE); out = out || !!v.job; } catch { threw = true; } console.warn = warn;
  ok('a fault in it does not reach the loading screen', !threw && out === false && said === 2, { said }); }
console.log(bad ? `PATHS FIRST: ${bad} FAILED` : 'PATHS FIRST: ALL PASSED'); process.exit(bad ? 1 : 0);
