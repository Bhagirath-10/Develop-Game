// The names over the world and the Hindi of a place's name inside a line, without the picture.
//   node preview/test_labels.mjs
import { arrange, MOST } from './src/ui/labelzone.js';
import { oblique, withPlace } from './src/game/hindi.js';
import { greetAt } from './src/game/city_rules.js';
import { CITY_WORDS } from './src/game/city_words.js';
let bad = 0, n = 0; const ok = (c, t, x = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${t} ${c ? '' : JSON.stringify(x)}`); };
const W = 640, H = 360, L = (x, y, rank = 3, dist = 5, w = 90) => ({ x, y, w, h: 22, rank, dist });
const box = (it, p) => ({ x0: p.x - it.w / 2, x1: p.x + it.w / 2, y0: p.y - it.h, y1: p.y });
const clash = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

{ // a crowd at the range: a fixed row of numbers in place of chance, so a fault comes again
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let most = 0, over = 0, cut = 0, onWall = 0; const wall = { x0: 530, y0: 0, x1: 640, y1: 130 };
  for (let k = 0; k < 400; k++) {
    const items = Array.from({ length: 9 }, () => L(r() * 700 - 30, 60 + r() * 250, 3, r() * 30, 50 + r() * 90));
    const out = arrange(items, W, H, [wall]); const bs = out.map((p, i) => p && box(items[i], p)).filter(Boolean);
    most = Math.max(most, bs.length);
    bs.forEach((b, i) => { if (b.x0 < 0 || b.x1 > W || b.y0 < 0 || b.y1 > H) cut++; if (clash(b, wall)) onWall++; for (let j = 0; j < i; j++) if (clash(b, bs[j])) over++; });
  }
  ok(most === 3 && MOST === 3, 'at most three names at once', most); ok(!over, 'no name on another', over);
  ok(!cut, "no name cut by the screen's edge", cut); ok(!onWall, 'no name on the round map', onWall);
}
{ const out = arrange([L(100, 200, 3, 2), L(300, 200, 3, 4), L(450, 200, 3, 6), L(300, 300, 3, 9), L(200, 300, 0, 20)], W, H);
  ok(out[4] && out[0] && out[1] && !out[2] && !out[3], 'the one to talk to first, then the nearest', out); }
{ const out = arrange([L(300, 200, 3, 2), L(310, 205, 3, 4)], W, H); ok(out[0].y === 200 && out[1] && out[1].y < 178, 'the farther of two moves up over the nearer', out); }
ok(!arrange([L(-200, 200)], W, H)[0], 'nobody off the screen has a name at its edge');

for (const [a, b] of [['धनुर्विद्या का मैदान', 'धनुर्विद्या के मैदान'], ['हस्तिनापुर', 'हस्तिनापुर']]) ok(oblique(a) === b, `Hindi: ${a} before a postposition`, oblique(a));
ok(withPlace('{place} के पास', 'धनुर्विद्या का मैदान') === 'धनुर्विद्या के मैदान के पास', 'Hindi: near the range', withPlace('{place} के पास', 'धनुर्विद्या का मैदान'));

{ const day = /\b(day|sun|morning|noon)\b|दिन|धूप|सूरज|सुबह/i, words = [];
  for (const h of [21, 23, 1, 3]) for (let i = 0; i < 20; i++) for (const w of [CITY_WORDS.en, CITY_WORDS.hi]) for (const l of w[greetAt(h, i / 20)]) if (day.test(l) && !words.includes(l)) words.push(l);
  ok(!words.length && greetAt(12, 0.1) === 'greet', 'at night nobody greets with the day or the sun', words); }
console.log(bad ? `FAILED ${bad} of ${n}` : `PASSED ${n}`); process.exit(bad ? 1 : 0);
