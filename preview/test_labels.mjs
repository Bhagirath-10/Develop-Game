// The names over the world and the Hindi of a place's name inside a line, without the picture.
//   node preview/test_labels.mjs
import { declutter, widthOf } from './src/ui/label_declutter.js';
import { oblique, withPlace } from './src/game/hindi.js';
import { greetAt } from './src/game/city_rules.js';
import { CITY_WORDS } from './src/game/city_words.js';
let bad = 0, n = 0; const ok = (c, t, x = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${t} ${c ? '' : JSON.stringify(x)}`); };
const W = 640, wall = { left: 530, top: 0, right: 640, bottom: 130, width: 110, height: 130 };
// a tag as its own code leaves it: a text and the point over a head
const tag = (x, y, dist, text = 'Yudhishthira') => ({ textContent: text, classList: { contains: () => false }, style: { left: `${x}px`, top: `${y}px`, display: 'block', marginTop: '' }, _dist: dist });
const shown = (l) => l.filter((e) => e.style.display !== 'none').map((e) => { const x = parseFloat(e.style.left), y = parseFloat(e.style.top) + (parseFloat(e.style.marginTop) || 0), w = widthOf(e) / 2; return { x0: x - w, x1: x + w, y0: y - 20, y1: y }; });
const clash = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
{ // crowds at the range: a fixed row of numbers in place of chance, so a fault comes again
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let over = 0, cut = 0, onWall = 0, n1 = 0;
  for (let k = 0; k < 400; k++) {
    const l = Array.from({ length: 9 }, () => tag(r() * 700 - 30, 60 + r() * 250, r() * 30, 'Duryodhana the prince'.slice(0, 5 + Math.floor(r() * 16))));
    declutter({ children: l }, W, [wall]); const bs = shown(l); n1 += bs.length;
    bs.forEach((b, i) => { if (b.x0 < 0 || b.x1 > W) cut++; if (clash(b, { x0: wall.left, x1: wall.right, y0: wall.top, y1: wall.bottom })) onWall++; for (let j = 0; j < i; j++) if (clash(b, bs[j])) over++; });
  }
  ok(n1 > 1200, 'most names show', n1); ok(!over, 'no name on another', over); ok(!cut, "no name cut by the screen's edge", cut); ok(!onWall, 'no name on the round map or the bars', onWall);
}
{ const l = [tag(630, 200, 4)]; declutter({ children: l }, W, []); ok(shown(l).length === 1 && shown(l)[0].x1 <= W, 'one alone at the edge is moved in too', shown(l)); }
{ const l = [tag(-20, 200, 4)]; declutter({ children: l }, W, []); ok(!shown(l).length, 'nobody off the screen has a name at its edge'); }

for (const [a, b] of [['धनुर्विद्या का मैदान', 'धनुर्विद्या के मैदान'], ['हस्तिनापुर', 'हस्तिनापुर']]) ok(oblique(a) === b, `Hindi: ${a} before a postposition`, oblique(a));
ok(withPlace('{place} के पास', 'धनुर्विद्या का मैदान') === 'धनुर्विद्या के मैदान के पास', 'Hindi: near the range', withPlace('{place} के पास', 'धनुर्विद्या का मैदान'));

{ const day = /\b(day|sun|morning|noon)\b|दिन|धूप|सूरज|सुबह/i, words = [];
  for (const h of [21, 23, 1, 3]) for (let i = 0; i < 20; i++) for (const w of [CITY_WORDS.en, CITY_WORDS.hi]) for (const l of w[greetAt(h, i / 20)]) if (day.test(l) && !words.includes(l)) words.push(l);
  ok(!words.length && greetAt(12, 0.1) === 'greet', 'at night nobody greets with the day or the sun', words); }
// the words being spoken (a page with only that box): the speaker's name never lies under them, from the first frame of a line
{ const box = { left: 120, right: 520, top: 280, bottom: 330, width: 400, height: 50 }, sub = { className: 'g-sub', textContent: '', isConnected: true, getBoundingClientRect: () => (sub.className.includes('on') ? box : { width: 0, height: 0 }) };
  globalThis.document = { querySelector: (q) => (q === '#game-ui .g-sub' ? sub : null), querySelectorAll: (q) => (q.includes('.g-sub.on') && sub.className.includes('on') ? [sub] : []) };
  const see = () => { const l = [tag(320, 310, 3, 'Vidura')]; declutter({ children: l }, W); return shown(l).length; };
  const quiet = see(); sub.className = 'g-sub on'; sub.textContent = 'Vidura: Come with me.'; const spoken = see(); sub.className = 'g-sub'; sub.textContent = ''; const after = see(); delete globalThis.document;
  ok(quiet === 1 && spoken === 0 && after === 1, 'a name is not under the words being spoken, and is back after them', { quiet, spoken, after }); }
console.log(bad ? `FAILED ${bad} of ${n}` : `PASSED ${n}`); process.exit(bad ? 1 : 0);
