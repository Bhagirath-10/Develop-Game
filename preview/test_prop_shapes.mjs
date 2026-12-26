// Every thing a mission puts up gets its shape without an error.  The king's tent of
// ch05_the_kings_camp could not (two of its 23 parts had a mark the others had not, so they did not become one body): the game
// stopped with an error there, and the mission with it, and only the hour-long run of the missions saw it.   node preview/test_prop_shapes.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'shapes_')), out = path.join(dir, 'o.mjs');
// (a page without a browser: the painted pictures stay empty)
const ctx = new Proxy({}, { get: (t, k) => (/Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : /ImageData/.test(String(k)) ? (a, b, w, h) => ({ data: new Uint8ClampedArray(4 * (w || a) * (h || b)) }) : () => {}), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ctx, style: {}, width: 1, height: 1 }), head: { appendChild() {} } }; globalThis.window = globalThis;
await build({ stdin: { contents: "import './src/game/scene_places.js'; import './src/game/scene_places_mid.js'; export * from './src/game/prop_plain.js'; export { propLook } from './src/game/prop_looks.js';", resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'node', loader: { '.txt': 'text', '.glsl': 'text' }, logLevel: 'error' });
const { SHAPES, plainProp, propLook } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });

// what a mission puts up (spawn_prop), what a goal lays out one by one or leaves there, its trail, what lies on the chariot, what is carried one by one to its place
const bare = (t) => String(t).replace(/^(obj|item)_/, '').replace(/s$/, ''), asked = (o) => { const p = o.params || {}, l = o.do === 'spawn_prop' ? [o.model] : []; l.push(p.apart_look, p.apart_done, p.trail_look, p.cargo);
  if (o.type === 'collect' && p.carry_to && o.target) l.push(bare(o.target)); if (Array.isArray(o.props)) l.push(...o.props.map((x) => x && x.model)); return l.filter((m) => typeof m === 'string' && m && m !== 'mark'); };
const models = new Map(), walk = (o, f) => { if (Array.isArray(o)) o.forEach((v) => walk(v, f)); else if (o && typeof o === 'object') { for (const m of asked(o)) models.set(m, [...(models.get(m) || []), f]); Object.values(o).forEach((v) => walk(v, f)); } };
for (const f of fs.readdirSync(GAME, { recursive: true })) if (/^missions.*\.json$/.test(f)) walk(JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), path.basename(f, '.json'));
let bad = 0; const said = [], keep = console.error; console.error = (...a) => said.push(a.join(' '));          // (three.js says there why parts do not fit)
const look = (name, f) => { said.length = 0; let e = null; try { f(); } catch (x) { e = x.message; } if (!e && said.length) e = said[0]; if (e) { bad++; console.log(`FAIL ${name}: ${e.slice(0, 200)}`); } };
for (const [m, f] of models) if (!m.startsWith('dropped:') && !/^arrow_group_|^wooden_bird$/.test(m)) look(`${m} (${[...new Set(f)].join(', ')})`, () => { if (!propLook(m, null, false)) plainProp(m, null); });
// and every shape there is, whoever asks for it by its name (the sets of the places do): its parts have the same marks, but for that of their stuff, which the sets fill in and plainProp takes off
for (const [name, shape] of Object.entries(SHAPES)) look('the shape ' + name, () => { const P = []; P.flames = []; shape(P, 0, 0); const k = new Set(P.map((q) => `${Object.keys(q.attributes).filter((a) => a !== 'stuff').sort()} ${!!q.index}`)); if (k.size > 1) throw new Error('its parts do not become one body: ' + [...k].join(' / ')); if (!P.length && !P.flames.length) throw new Error('nothing is made'); });
console.error = keep;
if (models.size < 370 || !SHAPES.kingsTent) { bad++; console.log('FAIL the things of the missions were not found', models.size); }
console.log(bad ? `FAILED: ${bad}` : `PASSED: ${models.size} things of the missions have a shape, and ${Object.keys(SHAPES).length} shapes are one body each`); process.exit(bad ? 1 : 0);
