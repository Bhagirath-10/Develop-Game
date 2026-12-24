// What a goal names is to be seen.  Without a browser, over every mission:
//   1. a thing a goal names (obj_...) that the mission puts there as a prop is drawn as something (prop_plain.js): the widow in
//      the smoke, Dhruva and the child in the river were "suta_wounded", a name drawn as nothing, and the player carried air;
//      a group of people put down as one thing has real people (folk_groups.js; one to talk to: systems.js worldGroup);
//   2. a goal with params.carry has one to be carried in the mission: a person who lies there (a model with "lying":
//      acting_rules.js), or a thing of one piece that fits into two arms or is a pole;
//   3. nobody who lies there is a rider or a driver by his model's name (such a one sat on a horse).
//   node test_carried.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'), out = path.join(HERE, 'out', `carried_${process.pid}.mjs`);
const any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : any), set: () => true, apply: () => any, construct: () => any });
globalThis.window ??= globalThis; globalThis.self ??= globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.document ??= { hidden: false, body: any, head: any, documentElement: { lang: 'en' }, createElement: () => ({ getContext: () => any, style: {} }), createElementNS: () => any, getElementById: () => null, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
fs.mkdirSync(path.dirname(out), { recursive: true });
await build({ stdin: { contents: "export { plainKind } from './src/game/prop_plain.js'; export { roleOf } from './src/game/acting_rules.js'; export { folkOf } from './src/game/folk_groups.js';", resolveDir: HERE }, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], external: ['three', 'three/*'], loader: { '.txt': 'text', '.glsl': 'text' }, outfile: out, logLevel: 'error' });
let M; try { M = await import(out); } finally { fs.rmSync(out, { force: true }); }
const { plainKind, roleOf, folkOf } = M;
// places the player goes to or looks at, no thing: he builds, marks or finds there (the mark and the metres show them); what
// "look_point" and "lake_clear_spot" name is the river and the lake themselves, "barley_fields_edge" the field's edge he beats out
const PLACE = /^(clue_marker_group|look_point|cairn_spot|path_fork|lake_clear_spot|barley_fields_edge|listeners_mats)/;
let failed = 0; const say = (what, bad, n) => { if (bad.length) failed++; console.log(`${bad.length ? 'FAIL' : 'PASS'} ${what} (${n} looked at)${bad.length ? ': ' + bad.join('; ') : ''}`); };
const unseen = [], empty = [], sits = []; let nThings = 0, nCarry = 0, nLie = 0;
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json'))) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), name = f.slice(0, -5); if (!m.stages) continue;
  const acts = []; const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.do) acts.push(o); Object.values(o).forEach(walk); } }; walk(m);
  const props = acts.filter((a) => a.do === 'spawn_prop'), people = acts.filter((a) => a.do === 'spawn_npc'), bare = (t) => t.replace(/^obj_/, '');
  for (const a of people) if (/(^|_)lying(_|$)/.test(a.model || '')) { nLie++; const r = roleOf(a.model, a.id, a.npc); if (r.act !== 'lie' || r.mount) sits.push(`${name}/${a.id} ${a.model} ${r.act} ${r.mount || ''}`); }
  for (const s of m.stages) for (const o of s.objectives || []) {
    const t = String(o.target || ''), ps = props.filter((p) => p.id === t || p.id === bare(t)), ns = people.filter((a) => a.npc === t || a.id === t || a.id === bare(t));
    for (const p of ps) { nThings++; if (plainKind(p.model).none && !PLACE.test(p.model) && !folkOf(p.model) && o.type !== 'talk_to') unseen.push(`${name}/${s.id}/${o.id}: ${p.model}`); }
    if (o.type !== 'deliver' || !(o.params || {}).carry || t.startsWith('item_')) continue; nCarry++;
    if (!ps.length && !ns.length) empty.push(`${name}/${o.id}: nobody and nothing is there`);
    for (const a of ns) if (!/(^|_)lying(_|$)/.test(a.model || '')) empty.push(`${name}/${o.id}: ${a.model} does not lie there`);
    for (const p of ps) { const k = plainKind(p.model); if (k.n > 1 || k.big || k.cart) empty.push(`${name}/${o.id}: ${p.model} is too much for two arms`); }
  }
}
say('every thing a goal names is drawn', unseen, nThings); say('who or what is to be carried is there and can be carried', empty, nCarry); say('who lies there lies', sits, nLie);
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
