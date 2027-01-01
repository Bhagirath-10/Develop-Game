// Children who wear grown-up bodies, and the other way round (src/game/cast.js, acting_rules.js).  Without a browser, over everybody the
// missions put there: a child is played by a child's body (a girl by a girl's), nobody who is grown is made small and plays
// as a child does (a mother whose id is "child_mother", a deserter called "the boy"), a young man is no man of forty or seventy, and
// one person has one body in all stages of a mission.
//   node test_ages.mjs        LIST=1: who has whose body
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { cast, castFor, partOf, ageOf } from './src/game/cast.js'; import { roleOf } from './src/game/acting_rules.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), J = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const bodies = J('characters/bodies.json'), roster = J('characters/roster.json'), by = new Map([...roster.characters, ...bodies.bodies].map((c) => [c.id, c])); cast.set(bodies, roster, { characters: [...by.values()].map((c) => ({ id: c.id })) });
let failed = 0, all = 0, kids = 0, young = 0; const say = (what, bad, d) => { if (bad.length) failed++; console.log(`${bad.length ? 'FAIL' : 'PASS'} ${what} ${JSON.stringify(bad.length ? [...new Set(bad)].slice(0, 12) : d)}`); };
const grownKid = [], small = [], girl = [], old = [], two = [];
for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) { const m = J('missions/' + f), has = new Map(); for (const s of m.stages || []) for (const a of s.on_enter || []) {
  if (a.do !== 'spawn_npc') continue; const req = { npcId: a.npc, model: a.model, localId: a.id, entityId: a.id }, role = roleOf(a.model, a.id, a.npc); if (role.animal || role.noModel) continue;
  const b = by.get(castFor({ npcs: new Map(), c: {} }, req, {}, null).char), p = partOf(req), at = `${m.id}/${s.id}/${a.id} (${a.model}): ${b && b.id}, ${b && b.age}`; if (!b) continue; all++; const kid = ageOf(b.age) === 'child';
  if (process.env.LIST) console.log('   ' + at); if (p.age === 'child') { kids++; if (!kid) grownKid.push(at); } if (role.child && !kid) small.push(at); if (/girl|daughter/.test(`${a.model}_${a.npc}`) && kid && b.sex !== 'female') girl.push(at);
  if (p.young && !cast.isNamed(b.id)) { young++; if (b.age >= 40) old.push(at); } if (/^npc_x_/.test(a.npc) && p.young) { if (has.has(a.npc) && has.get(a.npc) !== b.id) two.push(at); has.set(a.npc, b.id); }
} }
say('who is a child has a child\'s body', grownKid, { people: all, children: kids }); say('nobody with a grown body is made small and plays', small, 'none'); say('a girl has a girl\'s body', girl, 'all'); say('nobody who is called young is forty or more', old, { young }); say('one young person has one body in all stages of his mission', two, 'all');
{ const req = { npcId: 'npc_x_sindhu_grandson', model: 'infant_in_arms', localId: 'grandson' }, b = castFor({ npcs: new Map(), c: {} }, req, {}, null).char, ok = b === 'b_boy_small' && roleOf(req.model, 'grandson', req.npcId).infant === true; say('a baby has the smallest body there is, made smaller (acting.js)', ok ? [] : [b], b); }
say('those who carry a stretcher stand and carry (they lay on the ground)', ['stretcher', 'stretcher_pair_white_cloth'].filter((m) => roleOf(m, 'bearers', 'npc_s_stretcher').act !== 'carry'), 'all');
console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
