// The men of the woods and the Rakshasas never stand in undyed white (by night a band in the wood shone 7.6 times as bright as
// the ground); everybody else keeps the common list.  With the game's own code (src/game/dye.js), no browser.
//   node preview/test_woods_dye.mjs
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { build } from 'esbuild'; import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'woods_')), 'o.mjs'); globalThis.self = globalThis;
await build({ entryPoints: [path.join(HERE, 'src/game/dye.js')], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], loader: { '.glsl': 'text', '.txt': 'text' } });
const { choose } = await import(pathToFileURL(out)); fs.rmSync(path.dirname(out), { recursive: true, force: true });
let bad = 0; const check = (what, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(d)}`); }, bright = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// sixteen of a band, each beside those before him
const band = (model, body = 'o_bahu', sex = 'male') => { const worn = []; for (let i = 0; i < 16; i++) worn.push({ look: { body, ...choose(body, sex, `${model}:${i}`, worn, model) } }); return worn.map((w) => w.look); };
const all = new Set(); for (const f of fs.readdirSync(path.join(HERE, '../game/missions'))) if (f.endsWith('.json')) for (const m of fs.readFileSync(path.join(HERE, '../game/missions', f), 'utf8').matchAll(/"do":\s*"spawn_npc"[^}]*?"model":\s*"([^"]+)"/g)) all.add(m[1]);
const wild = [...all].filter((m) => /forest|rakshasa|naga|nishada|kirata|hill_(warrior|archer)/.test(m)), white = []; let most = 0;
for (const m of wild) for (const L of band(m)) { const b = L.dye ? bright(L.dye.Dhoti) : 1; most = Math.max(most, b); if (b > 0.3) white.push(m); }
check(`${wild.length} kinds of forest men in the missions: no white dhoti in a band of 16`, wild.length > 10 && !white.length, { brightest: +most.toFixed(2), white: [...new Set(white)] });
const night = band('forest_warriors_night_x16'); check('and they do not all wear the same', new Set(night.map((l) => l.i)).size >= 4);
const town = band('townsman'); check('in the town cotton stays', town.some((l) => l.dye && bright(l.dye.Dhoti) > 0.45)); check('women of the woods keep the common list', band('forest_woman', 'o_a', 'female').some((l) => !l.dye || bright(l.dye.Dhoti) > 0.3));
console.log(bad ? 'FAILED' : 'PASSED'); process.exit(bad ? 1 : 0);
