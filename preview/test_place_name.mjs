// The name of the place at a mission's start (src/game/feel.js tickCard) and the hero's own card ("You are Bhanu of Anga ...") have the
// same corner of the screen: never both at once.  No browser.   node preview/test_place_name.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'place_name_')), out = path.join(dir, 'o.mjs');
const cls = () => { const s = new Set(); return { classList: { add: (x) => s.add(x), remove: (x) => s.delete(x), contains: (x) => s.has(x) } }; };
const start = cls(), hero = cls(), stamp = cls();
globalThis.self = globalThis; globalThis.document = { querySelector: (q) => (q === '.hs-card' ? hero : null), createElement: cls, addEventListener() {}, documentElement: {}, body: cls() };
await build({ entryPoints: [path.join(HERE, 'src/game/feel.js')], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', loader: { '.glsl': 'text', '.txt': 'text' },
  plugins: [{ name: 'gen', setup(b) { b.onResolve({ filter: /\.gen\.txt$/ }, (a) => (fs.existsSync(path.resolve(a.resolveDir, a.path)) ? null : { path: a.path, namespace: 'gen' })); b.onLoad({ filter: /.*/, namespace: 'gen' }, () => ({ contents: '', loader: 'text' })); } }] });
const { Feel } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let n = 0, bad = 0;
const ok = (yes, text) => { n++; if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${text}`); };

const f = Object.create(Feel.prototype); let both = 0, shown = 0;
Object.assign(f, { g: { hud: { card: start, render: {} } }, stampEl: stamp, stampWait: 0.4, stampAge: 0, talking: () => false, showStamp: () => { shown++; stamp.classList.add('on'); } });
const on = (e) => e.classList.contains('on'), run = (s) => { for (let t = 0; t < s; t += 0.1) { f.tickCard(0.1); if (on(hero) && on(stamp)) both++; } };
start.classList.add('on'); run(2); ok(!on(stamp), 'the start card is up: the name of the place waits');
start.classList.remove('on'); hero.classList.add('on'); run(4); ok(!on(stamp), 'the hero says who he is: it waits');
hero.classList.remove('on'); run(1); ok(on(stamp) && shown === 1, 'his card is gone: here it is');
hero.classList.add('on'); run(1); ok(!on(stamp), 'his card comes over it: it gives way'); hero.classList.remove('on'); run(1); ok(on(stamp) && shown === 2, 'and comes back after it');
ok(both === 0, 'never both at once');
{ let time = 'night'; const e = cls(); const g = Object.create(Feel.prototype); Object.defineProperty(e, 'textContent', { get: () => String(e.innerHTML).replace(/<[^>]*>/g, ' ') }); e.offsetWidth = 1;
  Object.assign(g, { hold: true, c: { timeName: () => time }, g: { hud: { lang: 'en' }, locs: new Map([['loc_x', { name: { en: 'The camp' } }]]) }, stampEl: e, lang: () => 'en' });
  g.stamp({ giver: { location: 'loc_x' } }); time = 'morning'; g.showStamp(); ok(/Morning/i.test(g.lastStamp) && !/night/i.test(g.lastStamp), `the hour is the one of the moment it is shown: ${g.lastStamp.trim()}`); } clearTimeout(f._stampT);
console.log(`${bad ? 'FAILED' : 'PASSED'}: ${n - bad} of ${n} checks`); process.exit(bad ? 1 : 0);
