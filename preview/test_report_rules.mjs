// What the problem report writes down (src/ui/report.js), without a page.   node preview/test_report_rules.mjs
import { Report, clean, places, RW } from './src/ui/report.js';
let bad = 0; const check = (w, ok, m) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${w}${ok ? '' : ' ' + JSON.stringify(m)}`); };
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };
let T = Date.UTC(2026, 11, 30); const now = () => T, S = mem(), make = () => { const r = new Report({ store: S, now }); r.ctx = { mode: () => mode, where: () => ({ mission: 'ch01_x', part: 'run', km: [8.1, 9.2] }), goal: () => goal, device: () => ({ gpu: 'x' }) }; return r; };
let mode = 'play', goal = 'ch01_x run 0'; const play = (r, s, dt) => { for (let t = 0; t < s; t += dt) { T += dt * 1000; r.tick(dt); } };
let r = make(); r.begin();
const e = new TypeError('x is null'); e.stack = 'TypeError: x is null\n at a (https://appassets.androidplatform.net/app.js:1:523) at b (https://h/app.js:1:9)';
r.fault(e); r.fault('Uncaught TypeError: x is null', 'load');
check('a fault told twice by the page is one, with its place', r.d.faults.length === 1 && r.d.faults[0].n === 1 && r.d.faults[0].code === 'app.js:1:523 app.js:1:9', r.d.faults);
T += 5000; r.fault(e); check('again later: counted', r.d.faults[0].n === 2, r.d.faults);
play(r, 60, 1 / 30); check('30 frames a second are not slow', r.counts().slow === 0 && r.counts().freeze === 0, r.counts());
r.tick(3); check('a picture that stands 3 s is a freeze', r.counts().freeze === 1, r.d.events);
mode = 'pause'; r.tick(9); mode = 'play'; r.tick(9); check('a menu, and the first frame after it, is none', r.counts().freeze === 1, r.d.events);
play(r, 45, 1 / 12); check('12 frames a second for half a minute: slow, told once', r.counts().slow === 1, r.d.events);
play(r, 200, 1 / 30); check('the same goal for five minutes: told once', r.counts().long === 1, r.d.events);
goal = 'ch01_x run 1'; play(r, 200, 1 / 30); check('a new goal begins anew', r.counts().long === 1, r.d.events);
r.away(true); r = make(); r.begin(); check('put away and started again: no crash, all kept', r.counts().crash === 0 && r.d.faults.length === 1, r.counts());
play(r, 20, 1 / 30); r = make(); r.begin(); check('gone without being put away: a sudden stop, with the last place', r.counts().crash === 1 && r.d.events.some((x) => x.what === 'crash' && x.at && x.at.mission === 'ch01_x'), r.d.events.slice(-2));
r.note(1, 'The horse stands in the wall'); r.note(1, 'The horse stands in the wall, make it jump'); r.note(2, '   ');
check('one note for each visit, an empty one is none', r.d.notes.length === 1 && /jump/.test(r.d.notes[0].text), r.d.notes);
check('no address, no mail, no long data', !/192\.168|a@b|host\.example/.test(clean('ws://192.168.1.4:8080/x 10.0.0.7:99 a@b.com https://host.example/p')), clean('ws://192.168.1.4:8080/x 10.0.0.7:99 a@b.com https://host.example/p'));
const t = r.text(); check('the text has the words, the fault, its place, the stop', /make it jump/.test(t) && /x is null/.test(t) && /app\.js:1:523/.test(t) && /STOPPED BY ITSELF/.test(t), t);
for (let i = 0; i < 500; i++) { r.fault(new Error('f' + i + 'x'.repeat(400))); r.event('part', { id: 'm' + i, part: 'p'.repeat(300) }); r.note(100 + i, 'n'.repeat(3000)); }
check('never more than 120 kB', S.getItem('rathayuga.report').length < 120000, S.getItem('rathayuga.report').length); check('the crash stays when it is full', r.counts().crash === 1, r.counts());
const full = new Report({ store: { getItem: () => '{broken', setItem: () => { throw new Error('full'); } }, now }); full.begin(); full.fault('a'); check('a broken report or a full phone stops nothing', full.d.faults.length === 1);
check('the same words in both languages', Object.keys(RW.en).join() === Object.keys(RW.hi).join() && Object.keys(RW.en).every((k) => RW.hi[k].length));
check('places of a stack', places('at x (https://a/b/app.js:1:2)') === 'app.js:1:2', places('at x (https://a/b/app.js:1:2)'));
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
