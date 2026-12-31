// The gold line beside a rope fence (src/game/nav.js): from every step round it the way starts on his own side of it.
// Without a browser.  The fault: chapter 1, the bows to the field on horseback: past the fence's end, the line led back into it.
import { Nav } from './src/game/nav.js';
let bad = 0, n = 0; const check = (name, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${more}`); if (!ok) bad++; };
const world = (fences) => ({ tiles: new Map([['t_08_09', { tile: { id: 't_08_09', x: 8, y: 9 }, place: { dressFences: fences } }]]) });
const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
const cuts = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
const plan = (N, a, b) => { const it = N.plan(a, b); let r; do r = it.next(); while (!r.done); return r.value; };
for (const [name, F] of [['a straight fence', [[[560, 286], [580, 285.5], [606, 286]]]], ['a slanted fence', [[[560, 300], [590, 282], [604, 270]]]], ['two fences and a gap', [[[560, 286], [590, 286]], [[597, 286], [620, 286]]]]]) {
  const N = new Nav(world(F)), goal = { x: 8.6, y: 9.31 }, wrong = []; n = 0;
  for (let x = 562; x <= 624; x += 1.5) for (let y = 262; y <= 306; y += 1.1) {
    const segs = F.flatMap((r) => r.slice(1).map((q, i) => [r[i], q])); if (segs.some(([p, q]) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / L / L)); return Math.hypot(x - p[0] - t * (q[0] - p[0]), y - p[1] - t * (q[1] - p[1])) < 0.6; })) continue;
    n++; const P = plan(N, { x: 8 + x / 1000, y: 9 + y / 1000 }, goal); if (!P) { wrong.push([x, y, 'no way']); continue; }
    const m = P.map((p) => [(p.x - 8) * 1000, (p.y - 9) * 1000]); for (let i = 1; i < m.length; i++) if (segs.some(([p, q]) => cuts(m[i - 1], m[i], p, q))) { wrong.push([x, +y.toFixed(1), m.map((q) => q.map(Math.round))]); break; }
  }
  check(`${name}: the way never goes through it, from ${n} places round it`, wrong.length === 0, JSON.stringify(wrong.slice(0, 3)) + ' ' + wrong.length);
}
process.exit(bad ? 1 : 0);
