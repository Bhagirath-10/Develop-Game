// No goal is done in the moment it begins, without the player doing anything: "Catch it!" and he has him, "Keep Karna in
// bowshot (120 s)" and it is over, because he stands where the goal is met.  Every stage of every mission, with the real
// runner (src/game/mission.js), the real places and the people and things the mission itself has put out so far: he comes to a
// stage from the place where the stage before it ended, stands still for half a second, and no goal he needs may be done.
// (A win does not show it: the robot wins such a mission all the same.)  Reads the map only: walls, crowds and what
// systems.js moves are not here.  Real exceptions stand in FINE by name with their reason.
//   node preview/test_at_once.mjs            LIST=1: only the list, for the eye
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '..', 'game'), J = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'once_')), out = path.join(dir, 'o.mjs'); await build({ entryPoints: [path.join(HERE, 'src/game/mission.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
const { Bus, MissionRunner, OBJECTIVES } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
// two rules (the coordinator's, 24 Dec): "Go to X" as the first goal of the first stage, given at X itself; and a "Go to X" at
// which he stands already while the stage goes on with its next goal.  Neither for a goal that names an action.
const ACTION = /\b(bring|pour|mount|carry|lift|catch|give|feed|cut|unbar|harness|load|fetch|lead|take (the|back|up))\b/i;
const rule = (x) => x.o.type === 'go_to' && !ACTION.test((x.o.hud || {}).en || '') && ((x.first && (x.s.objectives || [])[0] === x.o) || !x.all);
// real exceptions, each with its reason
const page = 'the page changes the hero itself, he has nothing to do';
const FINE = {
  'ch04_deed_the_tunnel/the_fire/switch_back': page, 'ch04_deed_tunnel_scout/choose_way/switch_back': page, 'ch08_the_treasure_home/switch_back/switch_sainik': page,
  'ch05_the_potters_guests/at_the_wall/wall': 'he is not there yet in the page: the potter caught him on the way to the wall in three plays',
  'ch17_water_for_karna/the_rites/offer': 'the priest stands 19 m from where the cart stops: he walks there (seen in the page, 24 Dec)',
  'ch12_deed_herds_of_matsya/plain_battle/herd_safe': 'a thing not to do while he fights (the goal before it): it is lost by cows, never done by him',
};
// still to be repaired, by whom: a line whose goal is no longer done at once fails the test, so it is taken off here
const OPEN = {}; const open = (who, ...l) => { for (const x of l) OPEN[x] = who; };
open('the helper of the fights',
  'ch11_the_cattle_expedition/battle/keep_in_range',
  'ch14_the_kalinga_day/clash/drive_fight',
  'ch14_the_kalinga_day/lent/harness',
  'ch18_the_son_at_manipura/the_battle/screen',
  'ch18_the_son_at_manipura/bring_back/bring');
open('the helper of the ways',
  'ch06_the_half_kingdom/pour/pour_elders',
  'ch10_the_pale_prince/serve/carry_water',
  'ch08_the_abhira_wells/ride_west/mount',
  'side_re_atithi_guest/serve/food',
  'ch12_prep_the_stable_gate/lift_key/lift',
  'ch18_a_month_by_the_ganga/current_out/current_carry',
  'side_re_cattle_thief/calf_home/calf');
open('the helper of the honest wins',
  'ch17_fuel_for_the_pyres/smoke/smoke_reach');
open('the helper of the late chapters',
'ch18_the_white_horse/release/mount');
open('nobody yet',
  'ch02_karnas_challenge/find_adhiratha/bring_father',
  'ch03_karnas_charge/the_streets/resupply',
  'ch05_word_of_the_bride/listen/eaves',
  'ch06_the_half_kingdom/listen/pillar',
  'ch06_the_half_kingdom/the_horse/loose_horse',
  'ch08_the_western_march/the_gate_watch/open_gate',
  'ch09_gates_of_the_rajasuya/the_return/return_gold',
  'ch09_the_tribute_count/the_horses/take_chariot',
  'ch10_the_doorkeeper/the_door/take_post',
  'ch11_shadow_on_the_forest_road_k/banyan_listen/creep_close',
  'ch11_the_kings_regret/the_lattice/window',
  'ch12_the_cattle_raid/the_shami/hide',
  'ch12_thirteen_days/back/to_queen',
  'ch13_the_camp_ditches_k/arrival/march_in',
  'ch13_the_camp_ditches_p/arrival/march_in',
  'ch13_the_two_guests_at_dwaraka/relay_night/tend',
  'ch14_linen_for_the_field/tear/to_maids',
  'ch14_the_grandsires_secret_k/bed/vigil',
  'ch14_the_grandsires_secret_p/bed/vigil',
  'ch15_a_draught_for_the_king/king/to_chamber',
  'side_courier_palace/return/back_to_gate',
  'side_job_navika/pilgrims/board',
  'side_job_virata_night_watch/home/see');

// ---- the places (km), as the page finds them: a settlement or a point of interest and so many metres from it
const at = {}; (function find(x) { if (x && typeof x === 'object') { if (!Array.isArray(x) && x.id && x.pos_km) at[x.id] = x.pos_km; for (const v of Object.values(x)) find(v); } })(J('world/regions.json'));
const L = new Map(J('world/locations.json').locations.map((l) => [l.id, l])), noPlace = new Set();
const place = (id) => { const l = L.get(id), b = l && at[l.at.settlement || l.at.poi]; if (!b) { if (id) noPlace.add(id); return null; } const o = Array.isArray(l.offset_m) ? l.offset_m : [0, 0]; return { x: b[0] + o[0] / 1000, y: b[1] + o[1] / 1000 }; };
const metres = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000, P = (o, k) => (o.params || {})[k];

function world(def) {
  const W = { bus: new Bus(), toFetch: new Set(), hero: null, things: new Map(), n: 0 }, none = () => {}, hud = new Proxy({}, { get: () => none });
  const posOf = (id) => { const t = W.things.get(id); return t ? (t.task === 'follow_player' || (W.car && t.localId === W.car) ? W.hero : t.pos) : null; }, flags = new Map(), put = (kind) => (pos, x) => { const id = 'e' + ++W.n; W.things.set(id, { kind, pos: { ...pos }, ...x }); return id; }, npc = put('npc'), prop = put('prop');
  const hub = { bus: W.bus, flags, hud, log: none, lookup: () => null, progress: { chapter: def.chapter || 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock: { hour: 9, day: 1, setHour(h) { this.hour = h; } }, inventory: { count: (id) => (W.toFetch.has(id) ? 0 : 99), give: none, take: none, nishka: () => 0, addNishka: none },
    world: { heroId: 'p_sainik', playerPosition: () => W.hero, resolveLocation: place, position: posOf, spawnProp: (m, pos, o) => prop(pos, o), despawn: (id) => W.things.delete(id) },
    npcs: { spawn: (o) => npc(o.position, o), setTask: (id, task, a) => { const t = W.things.get(id); if (!t) return; if (t.task === 'follow_player' && task !== 'follow_player') t.pos = { ...W.hero }; t.task = task; t.to = a && a.target; }, perform: none, position: posOf, isDead: () => false, wasHurtByPlayer: () => false, exists: (id) => W.things.has(id), despawn: (id) => W.things.delete(id) } };
  W.runner = new MissionRunner(hub, { [def.id]: def }); W.quiet = () => { try { W.runner.dialogue.stopAll(); } catch { /* */ } }; W.tick = (s) => { for (let t = 0; t < s - 1e-9; t += 0.1) W.runner.tick(0.1); };
  return W;
}
const nexts = (s) => (typeof s.next === 'string' ? [s.next] : [...(Array.isArray(s.next) ? s.next : []), ...(s.branches || [])].map((b) => b.goto)).filter((x) => x && x !== 'pass' && x !== 'fail');
// the shortest way through the stages to each of them
function waysTo(def) { const by = new Map(def.stages.map((s) => [s.id, s])), way = new Map([[def.start_stage, [def.start_stage]]]), q = [def.start_stage]; while (q.length) { const id = q.shift(), s = by.get(id); if (!s) continue; for (const n of nexts(s)) if (by.has(n) && !way.has(n)) { way.set(n, [...way.get(id), n]); q.push(n); } } return way; }
const SOURCE = ['pick_up_at', 'pickup_at', 'fill_at', 'collect_from', 'reload_at'], RIDES = new Set(['drive_chariot', 'race']);

const found = []; let missions = 0, stages = 0, goals = 0; const unseen = [], broken = [];
for (const f of fs.readdirSync(path.join(GAME, 'missions')).sort()) {
  if (!f.endsWith('.json')) continue; const m = J('missions/' + f); missions++; const ways = waysTo(m), done = new Set();
  for (const s of m.stages) if (!ways.has(s.id)) unseen.push(`${m.id}/${s.id}`);
  for (const way of [...ways.values()].sort((a, b) => b.length - a.length)) {
    if (way.every((id) => done.has(id))) continue; let W;
    try {
      const def = { ...m, global_fail: [], stages: m.stages.map((s) => ({ ...s, fail: [] })) }; W = world(def); W.hero = place((m.trigger || {}).location) || place((m.giver || {}).location) || { x: 0, y: 0 };
      let k = 0; const R = W.runner; R.exitTo = () => (k + 1 < way.length ? way[k + 1] : 'pass'); R.lastScene = () => false; const enter = R.enterStage.bind(R);
      R.enterStage = (id) => { k = way.indexOf(id); const s = def.stages.find((x) => x.id === id), first = (s.objectives || []).map((o) => P(o, 'start_at')).find(Boolean); if (first && place(first)) W.hero = { ...place(first) };
        if ((s.objectives || []).some((o) => RIDES.has(o.type) || P(o, 'by_chariot') || P(o, 'vehicle'))) R.vehicle = 'chariot'; W.car = (s.objectives || []).filter((o) => o.type === 'drive_chariot' && !P(o, 'chase')).map((o) => o.target).find((t) => t && /^obj_/.test(t)) || W.car;
        // what he has to fetch first he does not have yet; everything else he may carry
        W.toFetch = new Set((s.objectives || []).filter((o) => SOURCE.some((k) => typeof P(o, k) === 'string') || o.type === 'collect').map((o) => (/^item_/.test(o.target || '') ? o.target : P(o, 'item'))).filter(Boolean)); enter(id); };
      R.start(m.id);
      for (let guard = 0; R.state === 'stage' && guard < 60; guard++) {
        const id = R.ctx.stageId, s = def.stages.find((x) => x.id === id), hero = { ...W.hero }; W.quiet(); for (let i = 0; i < 20 && R.phase === 'entering' && R.ctx.stageId === id; i++) { W.tick(0.1); W.quiet(); } const T = [...R.tracker.active]; if (R.ctx.playerVehicle == null && R.vehicle) R.ctx.playerVehicle = R.vehicle;
        const ctx = R.ctx, isDone = (o) => o.state === 'done' || ctx.doneObjectives.has(o.def.id); for (let i = 0; i < 5; i++) { W.tick(0.1); W.quiet(); if (R.ctx !== ctx || ctx.stageId !== id) break; }
        if (!done.has(id)) { done.add(id); stages++; goals += T.length; for (const o of T) if (!o.def.optional && isDone(o)) found.push({ first: id === m.start_stage, at: `${m.id}/${id}/${o.def.id}`, o: o.def, s, hero, all: T.filter((x) => !x.def.optional).every(isDone) }); }
        // the rest of the stage as if he had done it: he stands where it was done
        for (const o of T) { if (R.state !== 'stage' || R.ctx.stageId !== id || R.phase !== 'running') break; const goal = o.def.location && place(o.def.location), who = o.def.target && R.ctx.positionOf(o.def.target), p = goal || (who && !(o.def.type === 'defeat' && metres(who, W.hero) > 150) ? who : null); if (p) W.hero = { ...p };          // (foes far away are brought to him: systems.js)
          if (goal && /^(escort|follow|deliver|drive_chariot)$/.test(o.def.type) && o.def.target && !o.def.target.startsWith('loc_')) for (const e of R.ctx.entitiesFor(o.def.target)) { const t = W.things.get(e.entityId); if (t) t.pos = { ...goal }; }          // (whom he brought there is there: the envoy's chariot stood at the gate, 1.4 km from the thief)
          for (const t of W.things.values()) if (t.task === 'walk_to' && t.to && place(t.to)) t.pos = { ...place(t.to) }; if (o.state !== 'done') { try { o.met(); } catch { /* */ } o.state = 'done'; } W.quiet(); }
        for (let i = 0; i < 200 && R.state === 'stage' && R.ctx.stageId === id; i++) { W.tick(0.1); W.quiet(); }
        if (R.state === 'stage' && R.ctx.stageId === id) { broken.push(`${m.id}/${id}: ${R.phase} ${R.tracker.active.map((o) => o.def.id + ' ' + o.state)}`); break; }
      }
    } catch (e) { broken.push(`${m.id} ${way.at(-1)}: ${String(e.stack || e).split('\n').slice(0, 2).join(' ')}`); }
  }
}
const left = found.filter((x) => !rule(x)), names = new Set(found.map((x) => x.at)); let bad = 0; const fail = (t) => { bad++; console.log('FAIL ' + t); };
if (process.env.LIST) for (const x of left) { const o = x.o, p = (o.location && place(o.location)); console.log([x.at, o.type, x.all ? 'STAGE' : 'goal', (o.hud || {}).en, JSON.stringify(o.params || {})].join(' | ')); }
console.log(`${missions} missions, ${stages} stages, ${goals} goals; done at once: ${found.length}; stages no way leads to: ${unseen.length}; not played through: ${broken.length}; places unknown: ${[...noPlace].length}`); for (const b of broken.slice(0, 15)) console.log('  stuck ' + b); if (noPlace.size) console.log('  ' + [...noPlace].slice(0, 12)); if (unseen.length) console.log('  ' + unseen.slice(0, 12));
for (const x of left) if (!FINE[x.at] && !OPEN[x.at]) fail(`${x.at}: "${(x.o.hud || {}).en}" is done in the moment it begins`);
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
const by = {}; for (const [k, w] of Object.entries(OPEN)) (by[w] = by[w] || []).push(k); for (const [w, l] of Object.entries(by)) console.log(`to be repaired by ${w}: ${l.length}`);
console.log(bad ? `FAILED: ${bad}` : `PASSED: ${found.length - left.length} by the two rules, ${Object.keys(FINE).length} named exceptions, ${Object.keys(OPEN).length} still open`); process.exit(bad ? 1 : 0);
