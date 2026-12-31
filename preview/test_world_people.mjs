// A goal names somebody the mission has not put down (or a reload has not brought back): the page puts him there itself
// (systems.js ensureEntity).  A beast must come as a beast: at the ford a man in a turban stood for the herd, with the name Cow.
//   every target npc_... of every goal of every mission: is the name, or any model a mission gives it, a beast's, then worldModel is one too
//   and nobody whose models are all people becomes a beast
//   a checkpoint keeps how each one was put down (mission.js), so that a reload brings the same ones back, not strangers
// node test_world_people.mjs      no browser
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wp_')), src = (f) => fs.readFileSync(path.join(HERE, 'src/game', f), 'utf8');
await build({ entryPoints: [path.join(HERE, 'src/game/acting_rules.js')], outfile: path.join(tmp, 'o.mjs'), bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', alias: { three: path.join(HERE, 'node_modules/three') } });
const { roleOf, worldModel } = await import(pathToFileURL(path.join(tmp, 'o.mjs'))); fs.rmSync(tmp, { recursive: true, force: true });
let bad = 0; const say = (what, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${extra ? JSON.stringify(extra) : ''}`); };
const DIR = path.join(HERE, '../game/missions'), all = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))), models = new Map(), asked = new Map(), made = [];
for (const d of all) { const live = new Set(); for (const st of d.stages) {
  for (const a of st.on_enter || []) if (a.do === 'spawn_npc') { if (!models.has(a.npc)) models.set(a.npc, new Set()); models.get(a.npc).add(a.model); live.add(a.npc); live.add(a.id); }
  for (const o of st.objectives || []) for (const t of [o.target, ...['attackers', 'chase', 'deliver_to'].map((k) => (o.params || {})[k])]) if (typeof t === 'string' && t.startsWith('npc_')) { asked.set(t, `${d.id}/${st.id}/${o.id}`); if (!live.has(t)) made.push(`${t} ${d.id}/${st.id}`); } } }
const a = (m, t) => { const x = roleOf(m, null, t).animal; return !!x && x !== 'chariot'; }, beast = (t) => { const l = [...(models.get(t) || [])]; return l.length ? l.every((m) => a(m, t)) : a(t.slice(4)); };
const men = [...asked].filter(([t]) => beast(t) && !roleOf(worldModel(t), null, t).animal), beasts = [...asked].filter(([t]) => !beast(t) && models.has(t) && roleOf(worldModel(t), null, t).animal);
say('a beast that is missing comes as a beast', !men.length, men); say('a person that is missing comes as a person', !beasts.length, beasts); say('there are beasts among the targets', [...asked.keys()].filter(beast).length >= 3, [...asked.keys()].filter(beast));
say('the cow of the ford', roleOf(worldModel('npc_cow'), null, 'npc_cow').animal === 'cow'); say('the page asks this rule', /npcId: target, model: worldModel\(target\)/.test(src('systems.js')));
say('a reload puts everybody down as he was put down', /entities: this\.cleanup\.filter.*spawnAction: e\.spawnAction/.test(src('mission.js')) && /for \(const e of cp\.entities\) (\{ const n = )?spawn\(e\.spawnAction, ctx\)/.test(src('mission.js')));
// Krishna without a car of his own (acting.js DRIVES): only where Arjuna comes with one in the same stage, else there is no chariot at all (the Gita: Krishna brings it)
const own = new RegExp((/role\.mount === 'chariot' && \/(.+?)\/\.test\(n\.model/.exec(src('acting.js')) || [])[1] || 'x^'), carless = []; let drivers = 0;
for (const d of all) for (const st of d.stages) { const L = (st.on_enter || []).filter((x) => x.do === 'spawn_npc'), k = L.find((x) => x.npc === 'npc_krishna' && own.test(x.model)); if (!k) continue; drivers++; if (!L.some((x) => x.npc === 'npc_arjuna' && roleOf(x.model, x.id, x.npc).mount === 'chariot' && !/aboard/.test(x.model))) carless.push(`${d.id}/${st.id}`); }
say('where Krishna only drives, Arjuna has the car', drivers >= 4 && !carless.length, [drivers, carless]);
console.log('      whom the page puts there itself today:', made.join(' | ')); console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
