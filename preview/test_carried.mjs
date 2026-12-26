// What a goal names is to be seen.  Without a browser, over every mission:
//   1. a thing a goal names (obj_...) that the mission puts there as a prop is drawn as something (prop_plain.js): the widow in
//      the smoke, Dhruva and the child in the river were "suta_wounded", a name drawn as nothing, and the player carried air;
//      a group of people put down as one thing has real people (folk_groups.js; one to talk to: systems.js worldGroup);
//   2. a goal with params.carry has one to be carried in the mission: a person who lies there (a model with "lying":
//      acting_rules.js), or a thing of one piece that fits into two arms or is a pole;
//   3. nobody who lies there is a rider or a driver by his model's name (such a one sat on a horse).
//   4. where he lies, and where he is to be laid down, the hero can stand: no water deeper than 1.1 m (from 1.15 m he swims and
//      cannot lift anybody; the child in the river lay on its bed, 1.3 m under him), on the land and on the town's real tiles.
//   5. nobody who is led, escorted or follows sits down at each halt as his part has it (the blind king sat on the road).
//   node test_carried.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'), out = path.join(HERE, 'out', `carried_${process.pid}.mjs`);
const any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : any), set: () => true, apply: () => any, construct: () => any });
globalThis.window ??= globalThis; globalThis.self ??= globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.document ??= { hidden: false, body: any, head: any, documentElement: { lang: 'en' }, createElement: () => ({ getContext: () => any, style: {} }), createElementNS: () => any, getElementById: () => null, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
fs.mkdirSync(path.dirname(out), { recursive: true });
await build({ stdin: { contents: "export { plainKind } from './src/game/prop_plain.js'; export { roleOf, underWay } from './src/game/acting_rules.js'; export { ACTS } from './src/game/acting_acts.js'; export { folkOf, Folk } from './src/game/folk_groups.js'; export { Vector3 } from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], external: ['three', 'three/*'], loader: { '.txt': 'text', '.glsl': 'text' }, outfile: out, logLevel: 'error' });
let M; try { M = await import(out); } finally { fs.rmSync(out, { force: true }); }
const { plainKind, roleOf, folkOf, underWay, ACTS, Folk, Vector3 } = M;
// places the player goes to or looks at, no thing: he builds, marks or finds there (the mark and the metres show them); what
// "look_point" and "lake_clear_spot" name is the river and the lake themselves, "barley_fields_edge" the field's edge he beats out
const PLACE = /^(clue_marker_group|look_point|cairn_spot|path_fork|lake_clear_spot|barley_fields_edge)/;
// the height of the ground at a place (km): the town's real tile where there is one, else the land's own
async function ground() {
  const { code, worldOf, realTiles } = await import('./doc21_world.mjs'), M = await code(), read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, '..', f), 'utf8')), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), land = new M.LandFn(spec);
  const tiles = process.env.NO_TOWNS ? null : await realTiles(M, ['t_08_09', 't_09_09', 't_08_10', 't_09_10']), w = tiles && worldOf(M, tiles), V = M.THREE.Vector3;
  return { spot: new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }])), h: (k) => (w ? w.heightAt(new V((k.x - 8) * 1000, 0, -(k.y - 9) * 1000), false) : null) ?? land.height(k.x, k.y) };
}
let failed = 0; const say = (what, bad, n) => { if (bad.length) failed++; console.log(`${bad.length ? 'FAIL' : 'PASS'} ${what} (${n} looked at)${bad.length ? ': ' + bad.join('; ') : ''}`); };
const { h: groundAt, spot } = await ground(); const deep = []; let nPlaces = 0;
const unseen = [], empty = [], sits = []; const down = []; let nLed = 0, nThings = 0, nCarry = 0, nLie = 0;
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json'))) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), name = f.slice(0, -5); if (!m.stages) continue;
  const acts = []; const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.do) acts.push(o); Object.values(o).forEach(walk); } }; walk(m);
  const props = acts.filter((a) => a.do === 'spawn_prop'), people = acts.filter((a) => a.do === 'spawn_npc'), bare = (t) => t.replace(/^obj_/, '');
  for (const a of people) if (/(^|_)lying(_|$)/.test(a.model || '')) { nLie++; const r = roleOf(a.model, a.id, a.npc); if ((ACTS[r.act] || {}).ground !== 'lie' || r.mount)          /* (asleep, hurt or dead) */  sits.push(`${name}/${a.id} ${a.model} ${r.act} ${r.mount || ''}`); }
  for (const s of m.stages) {
    const way = (a, n) => { if (!a) return; const r = roleOf(a.model, a.id, a.npc), D = ACTS[r.act]; if (r.animal || r.mount || r.crowd) return; nLed++; if (D && D.ground && !/^(wounded|lie)$/.test(r.act) && !underWay(n, r.act)) down.push(`${name}/${s.id}/${a.id} ${a.model}: ${r.act}`); };
    const one = (id) => people.find((a) => a.id === id) || people.find((a) => a.npc === id);
    for (const a of s.on_enter || []) if ((a.do === 'set_npc_task' || a.do === 'spawn_npc') && a.task === 'follow_player') way(one(a.id), { task: a.task });
    for (const o of s.objectives || []) if (o.type === 'escort') way(one(o.target), { escort: o.id }); else if (o.type === 'follow') way(one(o.target), { lead: {} });
  }
  for (const s of m.stages) for (const o of s.objectives || []) {
    const t = String(o.target || ''), ps = props.filter((p) => p.id === t || p.id === bare(t)), ns = people.filter((a) => a.npc === t || a.id === t || a.id === bare(t));
    for (const p of ps) { nThings++; if (plainKind(p.model).none && !PLACE.test(p.model) && !folkOf(p.model) && o.type !== 'talk_to') unseen.push(`${name}/${s.id}/${o.id}: ${p.model}`); }
    if (o.type !== 'deliver' || !(o.params || {}).carry || t.startsWith('item_')) continue; nCarry++;
    for (const [what, at] of [...[...ps, ...ns].map((a) => ['lies at', a.location]), ['is laid down at', o.location]]) { const k = spot.get(at); if (!k) continue; nPlaces++; const d = 0.65 - groundAt(k); if (d > 1.1) deep.push(`${name}/${o.id} ${what} ${at}, ${d.toFixed(1)} m of water`); else if (d > 0.3) console.log(`      ${name}/${o.id} ${what} ${at}, in ${d.toFixed(1)} m of water`); }
    if (!ps.length && !ns.length) empty.push(`${name}/${o.id}: nobody and nothing is there`);
    for (const a of ns) if (!/(^|_)lying(_|$)/.test(a.model || '')) empty.push(`${name}/${o.id}: ${a.model} does not lie there`);
    for (const p of ps) { const k = plainKind(p.model); if (k.n > 1 || k.big || k.cart) empty.push(`${name}/${o.id}: ${p.model} is too much for two arms`); }
  }
}
say('every thing a goal names is drawn', unseen, nThings); say('who or what is to be carried is there and can be carried', empty, nCarry); say('the hero can stand where somebody is lifted and laid down', deep, nPlaces); say('who is led or follows stands at a halt', down, nLed); say('who lies there lies', sits, nLie);
// those who reached for the gifts are sent on into a line: from their half ring, wherever he stood when they came, nobody walks through another
const through = []; for (let a = 0; a < 24; a++) {
  const V = (x, z) => new Vector3(x, 0, z), h = a / 12 * Math.PI, hero = V(Math.sin(h) * 9, Math.cos(h) * 9), npcs = new Map(), props = new Map(); let k = 0, least = 9, who = '';
  const g = { npcs, props, heroF0: () => hero, free: (v) => v, onGround: (v) => v, despawnNpc() {}, runner: null, spawnNpc: (q) => { const id = 'n' + ++k; npcs.set(id, { id, model: q.model, pos: V(0, 0), obj: { rotation: {} }, yaw: 0, speed: 0 }); return id; } };
  const F = new Folk({ g, pickups: [], isFoe: () => false, moveThing: (n, p) => n.pos.copy(p), step: (n, to, dt, v, stop) => { const d = to.clone().sub(n.pos).setY(0), l = d.length() - stop; if (l > 1e-3) { n.pos.addScaledVector(d.normalize(), Math.min(l, v * dt)); n.speed = v; } } });
  const p = { id: 'p', model: 'gift_crowd_x5', pos: V(0, 0) }; props.set('p', p); F.add(p); const N = [...npcs.values()];
  for (let i = 0; i < 1500; i++) { if (i > 30 && p.pos.z < 36) p.pos.z += 1.4 / 30; F.tick(); for (const n of N) F.task(n, hero, 1 / 30); N.forEach((x, i) => N.slice(0, i).forEach((y, j) => { const d = x.pos.distanceTo(y.pos); if (d < least) { least = d; who = `${j + 1} and ${i + 1}`; } })); }
  if (N.length !== 5 || least < 0.5) through.push(`he at ${a * 15} degrees: ${who}, ${least.toFixed(2)} m`);
}
say('those who are sent into a line do not walk through each other', through, 24);
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
