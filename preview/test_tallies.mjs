// What the medals count (src/game/tallies.js), without a browser: the real mission runner (src/game/mission.js) plays
// small missions on a stand-in world.  For every family: the bad thing done -> the medal is not given; not done -> it
// is; and a retry from a checkpoint puts the count back.   node preview/test_tallies.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'tallies_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, `export * from ${JSON.stringify(path.join(HERE, 'src/game/mission.js'))}; export * from ${JSON.stringify(path.join(HERE, 'src/game/tallies.js'))}; export * from ${JSON.stringify(path.join(HERE, 'src/game/talk_verbs.js'))};`);
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
const { Bus, MissionRunner, Tallies, TALLIES, tallyWord, countsTalk, soFar } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });

const DT = 0.1;
// a world of points: places and people by name (km), the hero's body as the page would report it
function world(def) {
  const W = { bus: new Bus(), places: { loc_a: { x: 0, y: 0 }, loc_b: { x: 0.2, y: 0 }, loc_post: { x: 0.1, y: 0 } }, hero: { x: 0, y: 0 }, npcs: {}, flags: new Map(), words: [] };
  W.body = { riding: false, driving: false, gait: 0, speed: 0, mode: 'stand', stamina: 100, noise: 0, hp: 100, person: null, talking: false, blade: false, bow: false, shots: 0, draw: 0, npc: (id) => W.npcs[id.replace(/^mission:/, '')] || null };
  const none = () => {};
  const hud = new Proxy({}, { get: () => none });
  const hub = {
    bus: W.bus, flags: W.flags, hud, log: none, lookup: () => null, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock: { hour: 9, day: 1, setHour: none }, inventory: { count: () => 0, give: none, take: none, nishka: () => 0, addNishka: none },
    world: { heroId: 'p_sainik', playerPosition: () => W.hero, resolveLocation: (id) => W.places[id] || null, position: (id) => W.places[id] || null, spawnProp: none, despawn: none },
    npcs: { spawn: none, setTask: none, position: (id) => (W.npcs[id] && W.npcs[id].pos) || null, isDead: () => false, wasHurtByPlayer: () => false, exists: (id) => !!W.npcs[id], despawn: none },
  };
  W.runner = new MissionRunner(hub, { [def.id]: def });
  W.tallies = new Tallies({ bus: W.bus, runner: W.runner, sense: () => W.body, say: (t) => W.words.push(t) });
  W.tick = (s = DT) => { for (let t = 0; t < s - 1e-9; t += DT) { W.runner.tick(DT); W.tallies.update(DT); } };
  W.runner.start(def.id); W.tick();
  return W;
}
// a mission of one stage before the checkpoint (first), and one after it (the objective under test runs in both)
const FLAG = (p) => p.includes('flag');
function mission(type, params, extra, param, atLeast) {
  const name = 'x.told', raw = params[param]; const p = { ...params, [param]: raw && typeof raw === 'object' ? { ...raw, [FLAG(param) ? 'flag' : 'counter']: name } : name };
  const told = FLAG(param) ? { type: 'flag', flag: name, equals: true } : { type: 'counter_at_least', counter: name, value: atLeast };
  const obj = (id) => ({ id, type, hud: 'x', location: 'loc_b', params: p, ...extra, done_when: { type: 'flag', flag: 'go.' + id, equals: true } });
  const def = { id: 'm', title: 'x', crew: [{ role: 'miner', candidates: [{ npc: 'npc_a' }, { npc: 'npc_b' }] }], start_stage: 'one', retry: { from: 'checkpoint' }, stages: [
    { id: 'one', checkpoint: true, objectives: [obj('o1')], next: 'two' }, { id: 'two', checkpoint: true, objectives: [obj('o2')], next: 'pass', fail: [{ id: 'f', when: { type: 'flag', flag: 'dead', equals: true }, reason: 'x' }] }],
    medals: [{ id: 'clean', text: 'x', check: { type: 'not', of: [told] } }, { id: 'did', text: 'x', check: told }] };
  return def;
}
// to the objective's end: the runner's own rule for the type, then done_when lets it go
function finish(W, id, type) {
  W.flags.set('go.' + id, true); W.hero = { ...W.places.loc_b }; const b = W.bus;
  if (type === 'race') b.emit('RaceFinished', { objectiveId: id, place: 1 }); if (type === 'minigame' || type === 'hit_targets') { for (let i = 0; i < 3; i++) b.emit('TargetHit', { target: 'q' }); b.emit('MinigameResult', { objectiveId: id, success: true, score: 1 }); }
  if (type === 'defeat') for (let i = 0; i < 6; i++) b.emit('NpcDown', { entityId: 'foe' + i, npcId: 'npc_foe', killed: false });
  if (type === 'collect') b.emit('ItemPicked', { entityId: 'horse', tag: 'horse' });
  if (type === 'escort') W.npcs.ox.pos = W.places.loc_b;
  W.tick(0.5);
}
let failed = 0, n = 0; const seen = new Set();
const ok = (c, s) => { n++; if (!c) failed++; console.log(`${c ? 'ok  ' : 'FAIL'} ${s}`); };

// c: { param, type, params, extra, at, bad(W, id), good(W, id), want }: want = 'did' for the medals of the kind "do it"
function family(c) {
  const name = `${c.name} (${c.param})`; const R = TALLIES[c.param]; for (const f of [].concat((R.by && R.by[c.type]) || R.on)) seen.add(f);
  const start = () => { const W = world(mission(c.type, { ...(c.params || {}), [c.param]: (c.params || {})[c.param] ?? 'x' }, c.extra || {}, c.param, c.at || 1)); W.npcs.ox = { pos: { x: 0, y: 0 }, foe: false }; W.npcs.man = { foe: false }; W.npcs.foe = { foe: true }; if (c.setup) c.setup(W); return W; };
  const medal = (W) => (W.runner.state === 'idle' && W.runner.lastResult ? W.runner.lastResult.medals : null);
  const say = (W) => (medal(W) ? `medals ${medal(W).join(',') || 'none'}` : `the mission did not end: ${W.runner.state} ${W.runner.ctx && W.runner.ctx.stageId}`);
  const did = (W) => !!medal(W) && medal(W).includes('did') && !medal(W).includes('clean'), clean = (W) => !!medal(W) && medal(W).includes('clean') && !medal(W).includes('did');
  const rest = (W) => { Object.assign(W.body, { driving: false, riding: false, gait: 0, speed: 0, mode: 'stand', noise: 0, person: null, blade: false }); W.tick(0.3); };
  const good = c.good || ((W) => W.tick(2));
  let W = start(); good(W, 'o1'); rest(W); finish(W, 'o1', c.type); W.hero = { x: 0, y: 0 }; W.tick(); good(W, 'o2'); rest(W); finish(W, 'o2', c.type); ok(clean(W), `${name}: not done, nothing counted: ${say(W)}`);
  W = start(); c.bad(W, 'o1'); rest(W); finish(W, 'o1', c.type); W.hero = { x: 0, y: 0 }; W.tick(); good(W, 'o2'); rest(W); finish(W, 'o2', c.type); ok(did(W), `${name}: done, counted: ${say(W)}${W.words.length ? ' "' + W.words[W.words.length - 1] + '"' : ''}`);
  // done after the checkpoint, failed, tried again without: the count is as it was at the checkpoint
  W = start(); good(W, 'o1'); rest(W); finish(W, 'o1', c.type); W.hero = { x: 0, y: 0 }; W.tick(); c.bad(W, 'o2'); W.flags.set('dead', true); W.tick(0.2); const lost = W.runner.state === 'failed'; W.flags.delete('dead'); rest(W);
  if (c.setup) c.setup(W); W.hero = { x: 0, y: 0 }; W.npcs.ox.pos = { x: 0, y: 0 }; W.flags.delete('go.o2'); W.runner.retry(); W.tick(); good(W, 'o2'); rest(W); finish(W, 'o2', c.type); ok(lost && clean(W), `${name}: done, then tried again from the checkpoint without: ${say(W)}`);
}
const E = (W, t, e) => W.bus.emit(t, e);
const knock = (speed, what = 'wall') => (W) => { E(W, 'MountBump', { speed, what, vehicle: true }); W.tick(0.2); };
const body = (o, s) => (W) => { Object.assign(W.body, o); W.tick(s); };
const at = (x, y) => (W) => { for (let i = 0; i < 40; i++) { const dx = x - W.hero.x, dy = y - W.hero.y, d = Math.hypot(dx, dy); if (d < 1e-6) break; const k = Math.min(1, 0.02 / d); W.hero = { x: W.hero.x + dx * k, y: W.hero.y + dy * k }; W.tick(); } W.tick(0.3); };      // he walks there (20 m a step: a longer jump is a road that was cut)

family({ name: 'a jolt', param: 'jolt_counter', type: 'drive_chariot', setup: (W) => E(W, 'PlayerVehicleChanged', { vehicle: 'car' }), bad: knock(5), good: (W) => { knock(1.6)(W); body({ driving: true, gait: 4, speed: 11 }, 3)(W); } });
family({ name: 'a cart led in haste', param: 'cargo_counter', type: 'escort', extra: { target: 'ox' }, bad: body({ mode: 'sprint', speed: 6 }, 2), good: body({ mode: 'run', speed: 4 }, 3) });
family({ name: 'a stone on his car', param: 'touched_counter', type: 'drive_chariot', setup: (W) => E(W, 'PlayerVehicleChanged', { vehicle: 'car' }), bad: (W) => { for (const id of ['o1', 'o2']) E(W, 'StoneHit', { objectiveId: id }); }, good: (W) => E(W, 'StoneHit', { objectiveId: 'another' }) });
family({ name: 'a jar spilled', param: 'spill_counter', type: 'deliver', bad: body({ mode: 'run', speed: 4 }, 1.5), good: body({ mode: 'walk', speed: 1.4 }, 4) });
family({ name: 'a jump with the old queen', param: 'stumble_counter', type: 'escort', extra: { target: 'ox' }, bad: body({ mode: 'air' }, 0.3) });
family({ name: 'a bystander struck', param: 'hurt_counter', type: 'defend', bad: (W) => E(W, 'Crime', { kind: 'strike_person', victimId: 'mission:man' }), good: (W) => E(W, 'NpcHurt', { entityId: 'foe', byPlayer: true }) });
family({ name: 'somebody run into', param: 'brush_flag', type: 'drive_chariot', setup: (W) => E(W, 'PlayerVehicleChanged', { vehicle: 'car' }), bad: knock(4, 'Sage'), good: knock(4, 'tree') });
family({ name: 'the rules of war', param: 'rule_counter', type: 'defeat', extra: { target: 'npc_foe' }, bad: (W) => { W.npcs.foe.fleeing = true; E(W, 'NpcHurt', { entityId: 'foe', byPlayer: true }); }, setup: (W) => { W.npcs.foe = { foe: true }; }, good: (W) => E(W, 'NpcHurt', { entityId: 'foe', byPlayer: true }) });
family({ name: 'a fallen man struck', param: 'struck_fleeing_flag', type: 'defeat', extra: { target: 'npc_foe' }, setup: (W) => { W.npcs.foe = { foe: true }; }, bad: (W) => { E(W, 'NpcDown', { entityId: 'foe' }); W.npcs.foe.down = true; W.tick(2); E(W, 'NpcHurt', { entityId: 'foe', byPlayer: true }); }, good: (W) => { E(W, 'NpcDown', { entityId: 'foe' }); W.npcs.foe.down = true; E(W, 'NpcHurt', { entityId: 'foe', byPlayer: true }); W.npcs.foe.down = false; } });
family({ name: 'blows taken', param: 'hit_counter', type: 'defend', at: 2, bad: (W) => { for (let i = 0; i < 2; i++) { W.body.hp -= 3; W.tick(0.5); } }, good: (W) => { W.body.hp = Math.min(100, W.body.hp + 5); W.tick(0.5); } });
family({ name: 'noise', param: 'noise_counter', type: 'defend', extra: { location: 'loc_a' }, bad: body({ mode: 'run', noise: 12 }, 3), good: body({ mode: 'sneak', noise: 2 }, 4) });
family({ name: 'late', param: 'late_flag', params: { late_after_s: 5 }, type: 'go_to', bad: (W) => W.tick(6), good: (W) => W.tick(2) });
family({ name: 'a wrong press', param: 'slip_counter', type: 'minigame', extra: { minigame: 'wheel' }, bad: (W, id) => E(W, 'MinigameMiss', { objectiveId: id }), good: (W) => E(W, 'MinigameMiss', { objectiveId: 'other' }) });
family({ name: 'the whip', param: 'whip_counter', type: 'race', at: 2, bad: (W) => { for (const g of [4, 3, 4]) body({ driving: true, gait: g }, 1)(W); }, good: (W) => { for (const g of [3, 2, 3]) body({ driving: true, gait: g }, 1)(W); } });
family({ name: 'horses driven too hard', param: 'spent_flag', type: 'drive_chariot', setup: (W) => E(W, 'PlayerVehicleChanged', { vehicle: 'car' }), bad: body({ driving: true, gait: 4, speed: 11 }, 30), good: body({ driving: true, gait: 3, speed: 7 }, 30) });
family({ name: 'off the line', param: 'count_off_line_in', params: { line_m: 10 }, type: 'escort', extra: { target: 'ox' }, bad: (W) => { at(0.05, 0)(W); at(0.08, 0.012)(W); }, good: (W) => { at(0.05, 0.004)(W); at(0.1, -0.004)(W); } });
family({ name: 'he leaves his post', param: 'left_flag', params: { left_m: 20 }, type: 'defend', extra: { location: 'loc_a' }, bad: at(0.03, 0), good: at(0.012, 0) });
family({ name: 'he stops on the way', param: 'stop_counter', type: 'escort', extra: { target: 'ox' }, bad: (W) => { body({ speed: 1.4, mode: 'walk' }, 1)(W); body({ speed: 0, mode: 'stand' }, 7)(W); }, good: (W) => { body({ speed: 1.4, mode: 'walk' }, 1)(W); body({ speed: 0 }, 3)(W); } });
family({ name: 'held up by the crowd', param: 'block_counter', type: 'escort', extra: { target: 'ox' }, bad: body({ person: 'Sage', speed: 0.3 }, 1) });
family({ name: 'the turning post touched', param: 'post_touch_counter', params: { turning_post: 'loc_post' }, type: 'race', bad: (W) => { W.body.speed = 6; at(0.09, 0)(W); at(0.1, 0.001)(W); }, good: (W) => { W.body.speed = 6; at(0.09, 0)(W); at(0.1, 0.005)(W); } });
family({ name: 'the rival rammed', param: 'ram_flag', params: { rivals: ['rival'] }, type: 'race', setup: (W) => { W.npcs.rival = { foe: false, pos: { x: 0.05, y: 0 } }; W.places.rival = W.npcs.rival.pos; }, bad: (W) => { W.body.speed = 7; W.tick(5); at(0.0495, 0.001)(W); }, good: (W) => { W.body.speed = 7; W.tick(5); at(0.0495, 0.004)(W); } });
family({ name: 'the first arrow hits', param: 'clean_kill_flag', type: 'hit_targets', extra: { count: 3, target: 'q' }, setup: (W) => { W.body.shots = 2; }, bad: (W) => { W.body.shots = 1; E(W, 'TargetHit', { target: 'q' }); W.body.shots = 3; }, good: (W) => { W.body.shots = 3; } });
family({ name: 'an arrow at full draw', param: 'eye_flag', type: 'hit_targets', extra: { count: 3, target: 'q' }, bad: (W) => { W.body.draw = 1; E(W, 'TargetHit', { target: 'q' }); W.body.draw = 0.5; }, good: (W) => { W.body.draw = 0.6; } });
family({ name: 'men let go', param: 'spared_counter', type: 'defeat', at: 20, extra: { target: 'npc_foe' }, bad: (W) => { for (let i = 0; i < 20; i++) { E(W, 'NpcDown', { entityId: 'z' + i, npcId: 'npc_other_and_foe', tag: 'npc_foe', killed: false }); W.tick(); } }, good: (W) => {} });
family({ name: 'brought down with the bow', param: 'bow_down_counter', type: 'defend', extra: { location: 'loc_a' }, bad: (W) => { W.body.bow = true; E(W, 'NpcDown', { entityId: 'foe' }); W.body.bow = false; }, good: (W) => E(W, 'NpcDown', { entityId: 'foe' }) });
family({ name: 'a taunt answered', param: 'taunt_counter', type: 'defend', bad: (W) => E(W, 'Commotion', { kind: 'taunt' }), good: (W) => E(W, 'Commotion', { kind: 'horn' }) });
family({ name: 'a blade drawn', param: 'weapon_drawn_flag', type: 'defend', bad: body({ blade: true }, 0.2) });
family({ name: 'too near', param: 'near_counter', params: { near_of: 'cow' }, type: 'defend', setup: (W) => { W.npcs.cow = { pos: { x: 0.05, y: 0 }, foe: false }; W.places.cow = W.npcs.cow.pos; }, bad: at(0.048, 0), good: at(0.042, 0) });
// "Lead no one towards the gate" (ch17_deed_night_raid), with the number of the mission: who follows the gold line from the camp to the drain passes the
// gate at 28 m (seen in the page), straight over the grass at 20 m, and keeps the medal; who leads them to the gate loses it.  At 30 m the line itself took it
{ const m = JSON.parse(fs.readFileSync(new URL('../game/missions/ch17_deed_night_raid.json', import.meta.url), 'utf8')), o = m.stages.find((x) => x.id === 'p_fire').objectives.find((x) => x.id === 'lead_out'), walk = (l) => (W) => l.forEach(([x, y]) => at(x / 1000 + 0.306, y / 1000)(W));
  family({ name: 'led to the gate', param: 'near_counter', params: { near_of: 'gate', near_counter: { counter: 'x', meters: o.params.near_counter.meters } }, type: 'escort', extra: { target: 'ox' }, setup: (W) => { W.places.gate = { x: 0.306, y: 0 }; }, bad: walk([[-60, 0], [-4, 2]]), good: walk([[-60, 0], [-28, -12], [-14, -15], [6, -30], [19, -45]]) }); }
family({ name: 'a beast wounded', param: 'count_wounds_in', type: 'defend', bad: (W) => E(W, 'NpcHurt', { entityId: 'foe', byPlayer: true }), good: (W) => E(W, 'NpcHurt', { entityId: 'foe', byPlayer: false }) });
family({ name: 'picked at a run', param: 'wrong_pick_flag', type: 'collect', extra: { target: 'horse' }, bad: (W) => { W.body.mode = 'run'; E(W, 'ItemPicked', { entityId: 'horse', tag: 'horse' }); }, good: (W) => { W.body.mode = 'walk'; E(W, 'ItemPicked', { entityId: 'horse', tag: 'horse' }); } });
family({ name: 'by the short way', param: 'shortcut_flag', params: { shortcut: 'loc_short' }, type: 'go_to', setup: (W) => { W.places.loc_short = { x: 0.1, y: 0.2 }; }, bad: at(0.1, 0.12), good: at(0.1, 0) });
family({ name: 'the herd left alone', param: 'lost_counter', at: 3, type: 'defend', extra: { location: 'loc_a' }, bad: (W) => { at(0.06, 0)(W); W.tick(13); }, good: (W) => { at(0.06, 0)(W); W.tick(5); at(0, 0)(W); W.tick(5); } });
family({ name: 'the roof hangs low', param: 'low_flag', type: 'defend', bad: (W, id) => E(W, 'SetPiece', { what: 'low', objectiveId: id }), good: (W, id) => E(W, 'SetPiece', { what: 'bite', objectiveId: id }) });
family({ name: 'the beast bites', param: 'bite_flag', type: 'escort', extra: { target: 'ox' }, bad: (W, id) => E(W, 'SetPiece', { what: 'bite', objectiveId: id }), good: (W, id) => E(W, 'SetPiece', { what: 'low', objectiveId: id }) });
family({ name: 'a stranger hired', param: 'hired_flag', params: { hired_flag: { best: ['npc_a'], roles: ['miner'] }, from: 'crew' }, type: 'choose', bad: (W) => E(W, 'CrewChosen', { role: 'miner', npcId: 'npc_b' }), good: (W) => E(W, 'CrewChosen', { role: 'miner', npcId: 'npc_a' }) });
family({ name: 'a runner killed', param: 'fleeing_killed_flag', type: 'defeat', extra: { target: 'npc_foe' }, bad: (W) => E(W, 'NpcDown', { entityId: 'foe', killed: true }), good: (W) => E(W, 'NpcDown', { entityId: 'foe', killed: false }) });
// (a fight in groups counts for a medal like any other, and is over with the last man of the last group: no count is written)
family({ name: 'a runner killed in a fight in groups', param: 'fleeing_killed_flag', type: 'defeat', params: { groups: [{ count: 2 }, { count: 4, from: 'loc_b', after_felled: 1 }] }, extra: { target: 'npc_foe' }, bad: (W) => E(W, 'NpcDown', { entityId: 'foe', killed: true }), good: (W) => E(W, 'NpcDown', { entityId: 'foe', killed: false }) });

// too far from the herd he guards: he is told so, not to go slower; who drives it too fast is told to go slower
{
  const W = world(mission('defend', { lost_counter: 'x' }, { location: 'loc_a' }, 'lost_counter', 1)); at(0.1, 0)(W); W.tick(5); const w = W.words[W.words.length - 1] || '';
  ok(/^Too far!/.test(w) && !/slower/i.test(w), `the herd left alone: he is told "${w}"`);
  const V = world(mission('escort', { lost_counter: 'x' }, { target: 'ox' }, 'lost_counter', 1)); V.npcs.ox = { pos: { x: 0, y: 0 }, foe: false }; E(V, 'PlayerVehicleChanged', { vehicle: 'car' }); knock(5)(V); const v = V.words[V.words.length - 1] || '';
  ok(/slower/i.test(v), `a herd driven into a wall: he is told "${v}"`);
}
// two objectives of a stage that name one counter: one blow is counted once
{
  const p = { hurt_counter: 'x.told' }; const def = mission('defend', p, {}, 'hurt_counter', 2); def.stages[0].objectives.push({ ...def.stages[0].objectives[0], id: 'o3' });
  const W = world(def); W.npcs.man = { foe: false }; E(W, 'Crime', { kind: 'strike_person', victimId: 'mission:man' }); W.tick(0.2); E(W, 'NpcHurt', { entityId: 'man', byPlayer: true });
  ok(W.runner.ctx.getCounter('x.told') === 1, `two objectives with one counter, one blow told twice by the game: counted ${W.runner.ctx.getCounter('x.told')} time(s)`);
}
// a mission passed with the bad thing done, then played again: its flag starts blank
{
  const def = mission('defend', { left_flag: 'x.told', left_m: 20 }, { location: 'loc_a' }, 'left_flag', 1); const W = world(def);
  W.flags.set('x.told', true); W.flags.set('other', true); W.runner.quit(); const back = W.flags.get('x.told') === true;
  W.runner.start(def.id); ok(!W.flags.get('x.told') && W.flags.get('other') === true, `played again: the flag of the last run is blank at the start, others stay (${W.flags.get('x.told')}, ${W.flags.get('other')})`);
  W.runner.quit(); ok(back && W.flags.get('x.told') === true, 'played again and given up: the flag of the story is back');
}
// a fail rule that counts: at the last but one he is told, once, whoever counts (a tally, or the runner itself)
{
  const LAST = tallyWord('en', 'last'), lasts = (W) => W.words.filter((w) => w.includes(LAST)).length;
  const make = (value, when) => { const def = mission('defend', { hurt_counter: 'x.told' }, {}, 'hurt_counter', 1); for (const s of def.stages) s.fail = [{ id: 'f', when: when || { type: 'counter_at_least', counter: 'x.told', value }, reason: 'x' }]; const W = world(def); W.npcs.man = { foe: false }; return W; };
  const blow = (W) => { E(W, 'Crime', { kind: 'strike_person', victimId: 'mission:man' }); W.tick(1); };
  let W = make(3); blow(W); const early = lasts(W); blow(W); const now = lasts(W), text = W.words[W.words.length - 1]; W.tick(3); const later = lasts(W); blow(W);
  ok(early === 0 && now === 1 && later === 1 && W.runner.state === 'failed', `a limit of 3: told at 2 and only once, over at 3: "${text}" (${early}, ${now}, ${later}, ${W.runner.state})`);
  W.runner.retry(); W.tick(); blow(W); const again = lasts(W); blow(W); ok(again === 1 && lasts(W) === 2, `tried again: told again at 2 (${again}, ${lasts(W)})`);
  W = make(3); W.runner.ctx.addCounter('x.told', 2); W.tick(); ok(lasts(W) === 1, `counted by the runner, not by a tally: told (${lasts(W)})`);
  W = make(1); blow(W); ok(lasts(W) === 0 && W.runner.state === 'failed', `a limit of 1: nothing before it (${lasts(W)}, ${W.runner.state})`);
  W = make(0, { type: 'all', of: [{ type: 'counter_at_least', counter: 'x.told', value: 2 }, { type: 'flag', flag: 'never', equals: true }] }); blow(W); ok(lasts(W) === 0, `a fail that asks for more than the count: not told (${lasts(W)})`);
}
// a goal with a clock of its own (late_after_s) behind a scene, and behind another goal: its seconds run from its turn on.  All of the story that stand
// behind another goal of their stage, as they are in the files; and the one that is meant for the whole stage (late_whole)
const FILES = fs.readdirSync(path.join(HERE, '../game/missions')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', f), 'utf8')));
{
  const real = FILES.flatMap((m) => m.stages.flatMap((s) => (s.objectives || []).map((o, i) => ({ m: m.id, o, i })))).filter((x) => x.i > 0 && x.o.params && x.o.params.late_after_s);
  ok(real.length >= 9, `goals with a clock that are not the first of their stage: ${real.length}`);
  for (const { m, o } of real) {
    const s = o.params.late_after_s, whole = !!o.params.late_whole, run = (before, scene, own) => {
      const W = world({ id: 'm', title: 'x', start_stage: 'one', stages: [{ id: 'one', objectives: [{ id: 'first', type: 'go_to', hud: 'x', location: 'loc_b' }, { id: 'late', type: 'go_to', hud: 'x', location: 'loc_post', params: { late_after_s: s, late_flag: 'x.told' } }], next: 'pass' }], medals: [] });
      if (whole) W.runner.tracker.active[1].def.params.late_whole = true; const told = () => W.flags.get('x.told') === true;
      W.body.scene = true; W.tick(scene); W.body.scene = false; const a = told(); W.tick(before); const b = told(); W.hero = { ...W.places.loc_b }; W.tick(0.3); W.hero = { x: 0, y: 0 }; W.tick(own); return [a, b, told()]; };
    const slow = run(s + 5, s + 5, s - 3), late = run(3, 3, s + 1);
    ok(whole ? slow[1] : !slow.some(Boolean), `${m} ${o.id}: a scene and another goal longer than its ${s} s, then in time: ${whole ? 'late, its clock is for the whole stage' : 'the medal stays'} (${slow})`);
    ok(!late[0] && !late[1] && late[2], `${m} ${o.id}: too slow in its own turn: too late for the medal (${late})`);
  }
}
// "talk to three of them": every goal of the story that counts talks says how far it is after each of them, and is done after the last
{
  const real = FILES.flatMap((m) => m.stages.flatMap((s) => (s.objectives || []).filter((o) => o.type === 'talk_to' && o.count > 1).map((o) => ({ m: m.id, o })))); ok(real.length >= 18, `goals that count talks: ${real.length}`);
  for (const { m, o } of real) {
    const W = world({ id: 'm', title: 'x', start_stage: 'one', stages: [{ id: 'one', objectives: [{ id: o.id, type: 'talk_to', hud: 'x', target: o.target, count: o.count }, { id: 'stay', type: 'go_to', hud: 'x', location: 'loc_b' }], next: 'pass' }], medals: [] });
    const n = { id: 'mission:somebody', npcId: o.target }, G = W.runner.tracker.active, words = [], open = () => G.filter((x) => x.state === 'active' && x.def.type === 'talk_to');
    for (let k = 0; k < o.count; k++) { const g = countsTalk(open(), W.runner.ctx, n); W.bus.emit('TalkedTo', { entityId: n.id, npcId: n.npcId }); words.push(soFar(g)); }
    ok(words.every((w, k) => w === ` · ${k + 1} / ${o.count}`) && !open().length && countsTalk(open(), W.runner.ctx, n) === null && soFar(null) === '', `${m} ${o.id}: "Talk: ...${words.join('", "')}"`);
  }
}
// a fight in groups: what is left, and guards to be taken unseen: seen is no failed goal of the old kind (mission_fights.js sets the alarm)
{
  const goal = (params, extra = {}) => { const W = world({ id: 'm', title: 'x', start_stage: 'one', stages: [{ id: 'one', objectives: [{ id: 'f', type: 'defeat', hud: 'x', target: 'npc_foe', params, ...extra }], next: 'pass' }], medals: [] }); return { W, down: (k) => { for (let i = 0; i < k; i++) W.bus.emit('NpcDown', { entityId: 'z' + i, npcId: 'npc_foe', killed: false }); W.tick(0.3); } }; };
  for (const [what, params, extra, want] of [['three groups', { groups: [{ count: 3 }, { count: 4, after_felled: 2 }, { count: 3, after_s: 20 }] }, {}, 10], ['a count of the file is kept', { groups: [{ count: 3 }, { count: 4 }] }, { count: 5 }, 5], ['no groups', {}, {}, 1]]) { const G = goal(params, extra); if (want > 1) G.down(want - 1); const before = G.W.runner.state; G.down(1); ok(before === 'stage' && G.W.runner.state === 'idle', `${what}: over with man ${want}, not before (${before}, ${G.W.runner.state})`); }
  const G = goal({ quiet: true, alarm_flag: 'x.alarm', detect_meter_s: 2 }, { count: 2 }); G.W.bus.emit('WatcherAlert', { watcherId: 'foe', watcherEntityId: 'foe', meter: 1 }); G.W.tick(1); const kept = G.W.runner.state; G.down(2); ok(kept === 'stage' && G.W.runner.state === 'idle', `seen in a quiet goal: nothing has failed, it can still be won (${kept}, ${G.W.runner.state})`);
}
const all = new Set(Object.values(TALLIES).flatMap((r) => [r.on, ...Object.values(r.by || {})].flat())); const left = [...all].filter((f) => !seen.has(f));
ok(!left.length, `every family has a case here${left.length ? ', but not: ' + left.join(', ') : ''}`);
const src = fs.readFileSync(path.join(HERE, 'src/game/tallies.js'), 'utf8');
const mute = Object.entries(TALLIES).filter(([, r]) => r.say && (!tallyWord('en', r.say) || !tallyWord('hi', r.say))).map(([k]) => k); ok(!mute.length && src.length > 0, `every word for the player is there in English and Hindi${mute.length ? ': not for ' + mute.join(', ') : ''}`);
console.log(`${failed ? 'FAILED' : 'PASSED'}: ${n - failed} of ${n} cases of ${seen.size} families`); process.exit(failed ? 1 : 0);
