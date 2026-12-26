// Is every beast the missions of chapters 1 and 2 bring in the first pack (pack_split.mjs FIRST_ANIMALS)?  The rest of the game comes in
// the background, minutes later on a slow line.  Only the horse was in: the ox cart of the second mission rolled with an empty yoke, and
// "Keep the boar off the dog" was played without a boar and without a dog.
// Asked are the beasts a mission spawns (as a person or as a thing), the oxen of its carts, and the beasts its goals name (the page puts
// those there itself: systems.js ensureEntity).  The cold open has no mission file: whom it brings is read from its two files, and none
// may be a beast (Kripa, a runner and the foes come on foot); the mare the master lends after it is the horse.  What is not in the first pack stands in LATER with its reason.
//      node preview/test_first_beasts.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'), tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'beasts_')), out = path.join(tmp, 'o.mjs');
await build({ stdin: { contents: "export { plainKind } from './src/game/prop_plain.js'; export { roleOf, worldModel } from './src/game/acting_rules.js';", resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'node', loader: { '.txt': 'text' }, logLevel: 'error' });
const { plainKind, roleOf, worldModel } = await import(pathToFileURL(out)); fs.rmSync(tmp, { recursive: true, force: true });
const LATER = { chital: 'the stag: the does stand for the whole herd until he is in (acting_animals.js OLD)' };
const line = /const FIRST_ANIMALS = \[([^\]]*)\]/.exec(fs.readFileSync(path.join(HERE, 'pack_split.mjs'), 'utf8')); if (!line) throw new Error('pack_split.mjs: no FIRST_ANIMALS');
const first = new Set([...line[1].matchAll(/'(\w+)'/g)].map((m) => m[1])), old = /const OLD = \{([^}]*)\}/.exec(fs.readFileSync(path.join(HERE, 'src/game/acting_animals.js'), 'utf8'))[1];
let bad = 0, n = 0, missions = 0; const fail = (t) => { bad++; console.log('FAIL ' + t); }, used = new Map();
const beasts = (a) => (a.animal === 'chariot' ? ['horse'] : a.animal ? [a.animal, ...(a.mates || [])] : a.mount ? ['horse'] : []);
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); if (d.chapter !== 1 && d.chapter !== 2) continue; missions++;
  const ask = (ids, what) => { for (const id of ids) { n++; if (!used.has(id)) used.set(id, []); used.get(id).push(`${d.id}: ${what}`); } };
  const go = (o) => { if (Array.isArray(o)) return o.forEach(go); if (!o || typeof o !== 'object') return; Object.values(o).forEach(go);
    if (o.do === 'spawn_npc') ask(beasts(roleOf(o.model, o.id, o.npc)), o.model);
    if (o.do === 'spawn_prop') { const k = plainKind(o.model); if (k.cart) ask([/^chariot/.test(o.model) ? 'horse' : 'bullock'], o.model); else if (/chariot/.test(o.model)) ask(['horse'], o.model); else if (k.animal) ask([k.animal], o.model); } };
  go(d);
  for (const s of d.stages || []) for (const o of s.objectives || []) if (/^npc_/.test(o.target || '')) ask(beasts(roleOf(worldModel(o.target))), `goal ${o.id} (${o.target})`);
}
const cold = ['story.js', 'coldfight.js'].map((f) => fs.readFileSync(path.join(HERE, 'src/ui', f), 'utf8')).join('\n'), whom = [...new Set([...cold.matchAll(/npcId: '(npc_\w+)'|FOE_NPC = '(npc_\w+)'/g)].map((m) => m[1] || m[2]))];
for (const id of whom) for (const b of beasts(roleOf(worldModel(id), null, id))) { n++; if (!used.has(b)) used.set(b, []); used.get(b).push(`the cold open: ${id}`); }
if (whom.length < 3 || /spawnProp|animals\//.test(cold)) fail(`the cold open brings something this test does not read (${whom.join(', ')})`);
for (const [id, where] of [...used].sort()) {
  if (!first.has(id) && !LATER[id]) fail(`${id} is not in the first pack, and ${where.length} place(s) need it: ${where.slice(0, 3).join('; ')}`);
  else console.log(`ok   ${id}: ${first.has(id) ? 'in the first pack' : 'later, ' + LATER[id]}; ${where.length} place(s), such as ${where[0]}`);
}
for (const id of Object.keys(LATER)) if (!used.has(id) || first.has(id)) fail(`${id} needs no reason any more: take it off LATER`);
for (const id of first) if (!used.has(id)) fail(`${id} is in the first pack and no mission of chapters 1 and 2 needs it`);
if (!/chital: 'chital_doe'/.test(old)) fail('the does do not stand for the stag any more (acting_animals.js OLD)');
if (missions < 9 || n < 12) fail(`only ${n} beasts of ${missions} missions asked`);
console.log(bad ? `FAILED: ${bad}` : `PASSED: ${n} beasts of ${missions} missions; the cold open: ${whom.join(', ')}`); process.exit(bad ? 1 : 0);
