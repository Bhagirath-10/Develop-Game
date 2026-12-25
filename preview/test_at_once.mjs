// No goal is done in the moment it begins, without the player doing anything: "Catch it!" and he has him, "Keep Karna in
// bowshot (120 s)" and it is over, because he stands where the goal is met.  Every stage of every mission, with the real
// runner (src/game/mission.js), the real places and the people and things the mission itself has put out so far: he comes to a
// stage from the place where the stage before it ended, stands still for half a second, and no goal he needs may be done.
// (A win does not show it: the robot wins such a mission all the same.)  Reads the map only: walls, crowds and what
// systems.js moves are not here.  Real exceptions stand in FINE by name with their reason.
//   node preview/test_at_once.mjs            LIST=1: only the list, for the eye
import fs from 'node:fs'; import path from 'node:path'; import { code } from './doc21_world.mjs'; import { HERE, Bus, OBJECTIVES, place, walk } from './stage_walk.mjs'; const GAME = path.join(HERE, '..', 'game');
// two rules (the coordinator's, 24 Dec): "Go to X" as the first goal of the first stage, given at X itself; and a "Go to X" at
// which he stands already while the stage goes on with its next goal.  Neither for a goal that names an action.
const ACTION = /\b(bring|pour|mount|carry|lift|catch|give|feed|cut|unbar|harness|load|fetch|lead|take (the|back|up))\b/i;
const rule = (x) => x.o.type === 'go_to' && !ACTION.test((x.o.hud || {}).en || '') && ((x.first && (x.s.objectives || [])[0] === x.o) || !x.all);
// real exceptions, each with its reason
const page = 'the page changes the hero itself, he has nothing to do';
const FINE = {
  'ch04_deed_the_tunnel/the_fire/switch_back': page, 'ch04_deed_tunnel_scout/choose_way/switch_back': page, 'ch08_the_treasure_home/switch_back/switch_sainik': page,
  'ch17_water_for_karna/the_rites/offer': 'the priest stands 19 m from where the cart stops: he walks there (seen in the page, 24 Dec)',
  'ch12_deed_herds_of_matsya/plain_battle/herd_safe': 'a thing not to do while he fights (the goal before it): it is lost by cows, never done by him',
};
// still to be repaired, by whom: a line whose goal is no longer done at once fails the test, so it is taken off here
const OPEN = {}; const open = (who, ...l) => { for (const x of l) OPEN[x] = who; };

// the same for a goal whose turn comes in the stage: half a second after the goal before it, it is done by itself ("Lay planks over the
// soft mud", and he stood at the drain: the page did the whole stage in no time, twice it was played and won).  Right are: a way to the same
// place with a smaller ring (he still walks there), and "do not be seen" on a way that is over
const WAY = /^(go_to|drive_chariot|escort|deliver|reach_unseen)$/, ring = (o) => o.radius_m || (o.type === 'deliver' ? 4 : 8);
const byRing = (a, o) => (WAY.test(a.type) && /^(go_to|deliver)$/.test(o.type) && ring(a) > ring(o)) || (o.type === 'reach_unseen' && a.type !== 'reach_unseen') || /^(choose|watch_cutscene|follow)$/.test(o.type);
const TURN = { 'ch01_ekalavya/dog_runs/reach_dog': 'the hunt for the dog is the small game before it, which ends where the dog is' };
const turns = [];
const found = [], { missions, stages, goals, unseen, broken, noPlace } = walk({ onStage: ({ m, s, id, T, hero, isDone }) => { for (const o of T) if (!o.def.optional && isDone(o)) found.push({ first: id === m.start_stage, at: `${m.id}/${id}/${o.def.id}`, o: o.def, s, hero, all: T.filter((x) => !x.def.optional).every(isDone) }); }, onTurn: ({ m, s, after, done }) => { for (const o of done) if (!o.optional && !byRing(after, o)) turns.push({ at: `${m.id}/${s.id}/${o.id}`, o, after }); } });
const left = found.filter((x) => !rule(x)), names = new Set(found.map((x) => x.at)); let bad = 0; const fail = (t) => { bad++; console.log('FAIL ' + t); };
if (process.env.LIST) for (const x of left) { const o = x.o, p = (o.location && place(o.location)); console.log([x.at, o.type, x.all ? 'STAGE' : 'goal', (o.hud || {}).en, JSON.stringify(o.params || {})].join(' | ')); }
console.log(`${missions} missions, ${stages} stages, ${goals} goals; done at once: ${found.length}; stages no way leads to: ${unseen.length}; not played through: ${broken.length}; places unknown: ${[...noPlace].length}`); for (const b of broken.slice(0, 15)) console.log('  stuck ' + b); if (noPlace.size) console.log('  ' + [...noPlace].slice(0, 12)); if (unseen.length) console.log('  ' + unseen.slice(0, 12));
for (const x of left) if (!FINE[x.at] && !OPEN[x.at]) fail(`${x.at}: "${(x.o.hud || {}).en}" is done in the moment it begins`);
// a stage of optional goals only is over as it begins: nobody can do what it offers (the harness and its medal in side_w_old_charioteer)
for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) { const m = JSON.parse(fs.readFileSync(path.join(GAME, 'missions', f), 'utf8')); for (const st of m.stages || []) { const O = st.objectives || []; if (O.length && O.every((o) => o.optional)) fail(`${m.id}/${st.id}: only optional goals, it is over in the moment it begins`); } }
for (const x of turns) if (!TURN[x.at]) fail(`${x.at}: "${(x.o.hud || {}).en}" is done by itself right after "${x.after.id}"`);
for (const k of Object.keys(TURN)) if (!turns.some((x) => x.at === k)) fail(`${k} is no longer done by itself: take it off the list`);
for (const k of [...Object.keys(FINE), ...Object.keys(OPEN)]) if (!names.has(k)) fail(`${k} is no longer done at once: take it off the list`);
if (broken.length || unseen.length || noPlace.size) fail('a stage was not looked at (see above)');
// who is to be caught is not caught when he gets away: such a defeat goal says params.must_catch (the thief of the iron was done 45 m off)
{ const down = (must) => { const bus = new Bus(), o = new OBJECTIVES.defeat({ id: 'x', type: 'defeat', target: 'npc_x_thief', params: must ? { must_catch: true } : {} }, { hub: { bus }, matches: () => true, doneObjectives: new Set() }); let n = 0; o.checkDone = () => { n += o.ruleMet ? 1 : 0; }; o.onStart(); bus.emit('NpcDown', { npcId: 'npc_x_thief', fled: true }); const ran = n; bus.emit('NpcDown', { npcId: 'npc_x_thief' }); return [ran > 0, n > 0]; };
  if (JSON.stringify([down(true), down(false)]) !== '[[false,true],[true,true]]') fail(`must_catch: ${JSON.stringify([down(true), down(false)])}`);
  const CATCH = /\b(catch|chase (him|her|them) down|run (him|her|them|the \w+) down|alive)\b/i; let n = 0;
  for (const f of fs.readdirSync(path.join(HERE, '../game/missions'))) if (f.endsWith('.json')) { const m = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', f), 'utf8'));
    for (const s of m.stages || []) for (const o of s.objectives || []) if (o.type === 'defeat' && CATCH.test(o.hud?.en || '')) { n++; if (!(o.params && o.params.must_catch === true)) fail(`${m.id}/${s.id}/${o.id}: "${o.hud.en}" counts who got away (params.must_catch)`); } }
  if (n < 8) fail(`only ${n} goals to catch somebody in a fight looked at`); }
// a long road is cut so many metres before the place (params.cut_to_m): never inside the ring where the goal counts, or he is there without a step
{ const CARRY = 'ch15_karna_takes_the_field/driver_down/carry_driver'; let n = 0;      // (being made anew with the other carry goals)
  for (const f of fs.readdirSync(path.join(HERE, '../game/missions'))) if (f.endsWith('.json')) { const m = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', f), 'utf8'));
    for (const s of m.stages || []) for (const o of s.objectives || []) { const cut = Number(o.params && o.params.cut_to_m), r = o.radius_m || 8; if (!(cut > 0) || !/^(escort|go_to|drive_chariot|deliver)$/.test(o.type)) continue; n++; const at = `${m.id}/${s.id}/${o.id}`; if (cut <= r && at !== CARRY) fail(`${at}: the road is cut ${cut} m before the place and the goal counts at ${r} m`); } }
  if (n < 200) fail(`only ${n} cut roads looked at`); }
// "Mount: Horse" (talk_to with verb mount) puts him in the saddle, and the horse that stood there is gone then: every one of these names a horse of its stage
{ const { MissionWorld } = await code(); let n = 0;
  for (const f of fs.readdirSync(path.join(HERE, '../game/missions'))) if (f.endsWith('.json')) { const m = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', f), 'utf8')), put = JSON.stringify(m.stages || []);
    for (const s of m.stages || []) for (const o of s.objectives || []) if (o.type === 'talk_to' && (o.params || {}).verb === 'mount') { n++; if (!put.includes(`"id":"${o.target}","npc":"npc_horse`)) fail(`${m.id}/${s.id}/${o.id}: no horse called ${o.target}`);
      const horse = { id: 'h', localId: o.target }, mount = { riding: false, up: 0, missionHorse() { this.up++; } }, sys = { g: { c: { heroControls: { mount } } }, entities: (id) => (id === o.target ? [horse] : []), isProp: () => false };
      MissionWorld.prototype.getOn.call(sys, o); if (mount.up !== 1 || sys.getsOn !== horse) fail(`${m.id}/${s.id}/${o.id}: he pressed Mount and stands beside the horse`);
      sys.getsOn = null; mount.riding = true; MissionWorld.prototype.getOn.call(sys, o); MissionWorld.prototype.getOn.call({ ...sys, g: { c: { heroControls: { mount: { ...mount, riding: false } } } } }, { ...o, params: {} }); if (mount.up !== 1 || sys.getsOn) fail('who sits on his own horse keeps it, and a plain talk with a horse is no mounting'); } }
  if (n < 2) fail(`only ${n} horses to mount`); }
const by = {}; for (const [k, w] of Object.entries(OPEN)) (by[w] = by[w] || []).push(k); for (const [w, l] of Object.entries(by)) console.log(`to be repaired by ${w}: ${l.length}`);
console.log(bad ? `FAILED: ${bad}` : `PASSED: ${found.length - left.length} by the two rules, ${Object.keys(FINE).length} named exceptions, ${Object.keys(OPEN).length} still open`); process.exit(bad ? 1 : 0);
