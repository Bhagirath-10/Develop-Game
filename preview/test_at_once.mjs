// No goal is done in the moment it begins, without the player doing anything: "Catch it!" and he has him, "Keep Karna in
// bowshot (120 s)" and it is over, because he stands where the goal is met.  Every stage of every mission, with the real
// runner (src/game/mission.js), the real places and the people and things the mission itself has put out so far: he comes to a
// stage from the place where the stage before it ended, stands still for half a second, and no goal he needs may be done.
// (A win does not show it: the robot wins such a mission all the same.)  Reads the map only: walls, crowds and what
// systems.js moves are not here.  Real exceptions stand in FINE by name with their reason.
//   node preview/test_at_once.mjs            LIST=1: only the list, for the eye
import fs from 'node:fs'; import path from 'node:path'; import { code } from './doc21_world.mjs'; import { HERE, Bus, OBJECTIVES, metres, place, walk } from './stage_walk.mjs'; const GAME = path.join(HERE, '..', 'game');
// two rules (the coordinator's, 24 Dec): "Go to X" as the first goal of the first stage, given at X itself; and a "Go to X" at
// which he stands already while the stage goes on with its next goal.  Neither for a goal that names an action.
const ACTION = /\b(bring|pour|mount|carry|lift|catch|give|feed|cut|unbar|harness|load|fetch|lead|take (the|back|up))\b/i;
const rule = (x) => x.o.type === 'go_to' && !ACTION.test((x.o.hud || {}).en || '') && ((x.first && (x.s.objectives || [])[0] === x.o) || !x.all);
// real exceptions, each with its reason
const page = 'the page changes the hero itself, he has nothing to do';
const FINE = {
  'ch04_deed_the_tunnel/the_fire/switch_back': page, 'ch04_deed_tunnel_scout/choose_way/switch_back': page, 'ch08_the_treasure_home/switch_back/switch_sainik': page,
  'ch17_water_for_karna/the_rites/offer': 'the priest stands 19 m from where the cart stops: he walks there (seen in the page, 24 Dec)',
  'ch13_the_plot_in_the_hall/the_screen/listen_door': 'the prince is at the place, he is 8 to 30 m behind him (min_m, max_m of the goal before) and has to come past the doorkeeper to within 3 m',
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
// and at his feet: the thing to take, the one to find or the place to go to is nearer than its ring and five metres to where he stands as
// the stage begins ("Pin the cobra behind her hood", and she lay before his toes: the goal was over before he had read it).  Not asked: things
// that stand apart, are carried over or lie along a trail (he walks for each), and a talk that only goes on with who stands before him.
// What stays has its reason here
const SPREAD = ['apart_m', 'apart_at', 'carry_to', 'trail_to', 'spot_by', 'inspect', 'observe', 'comes_and_goes'], LOOKS = /\b(find|search|pull|catch|chase|run)\b/i, feet = [];
const kit = 'he takes his kit in hand, the work of the stage comes after it', hand = 'they stand together: one after the other by his hand, that is the work', near = 'the scene before it ends with it before him, and the next goal leads away';
const named = (why, l) => Object.fromEntries(l.split(' ').map((k) => [k, why]));
const FEET = {
  ...named(kit, `ch01_ekalavya/bind_wound/pick_neem ch13_prep_check_fords/stakes/collect_stakes ch13_the_camp_ditches_p/dig/tools ch13_the_plot_in_the_hall/follow/tray ch14_the_first_morning_k/dawn/arm ch14_the_first_morning_p/dawn/arm ch15_the_elephant_screen_p/elephant/torches ch15_the_night_of_torches/torches/light ch16_the_arrow_carrier_k/carry/load ch16_the_arrow_carrier_p/carry/load side_job_water_after_sunset/pots_fill/fill side_job_wheels_before_dawn/wheel/spare side_job_wheels_before_dawn/two_wheels/spares side_tale_churning_rope/rope/coils side_w_dead_mans_bundle/take/bundles`),
  ...named(hand, `ch04_the_buyers_of_lac/storehouse/count_jars ch08_the_nishada_king/free_drivers/cut_ropes ch11_the_gandharva_grove/k_bound/free_others ch11_the_gandharva_grove/p_creep/cut_unseen ch15_word_for_the_house_of_vidura/chamber/lamps ch16_the_road_of_the_women/gather/carts ch17_the_guest_by_night/lamps/light side_w_horse_trader/string/tie`),
  ...named(near, `ch07_gifts_for_the_hall/the_wonders/see_floor ch11_the_womens_carts/camp/find_women ch12_the_spies_return/the_relay/greet_spies ch16_the_sunken_wheel/take_home/lift side_job_gate_steward/jar/lift`),
  'ch17_water_for_karna/the_rites/offer': 'the priest stands 19 m from where the cart stops: he walks there (seen in the page, 24 Dec)',
  'ch01_iron_for_the_smith/load_iron/load_bars': 'he comes with the cart, 15 m off, and the bars lie round the boat',
  'ch01_raising_the_arena/raise_pavilion/grab_ropes': 'the post slips: the rope is beside him, the work is to hold it',
  'ch04_words_in_a_strange_tongue/find_kanaka/spot': 'the work is to know him among the sellers of the crowd, in 55 s',
  'ch02_the_dice_hall/lift_spear/lift_it': 'the yard and the bolt were the work: the spear stands inside the door he has opened',
  'ch12_deed_herds_scout/count/sentries': 'seen from the ridge, not walked to',
  'ch12_deed_herds_scout/count/pen': 'seen from the ridge, not walked to',
  'ch02_the_dice_hall/the_broom/feel_1': 'the brawl before it carries him 15 to 35 m out of the hall (seen in the pages, 31 Dec); this map knows only where the brawl began',
  'ch18_the_son_at_manipura/the_battle/wounded': 'riders who move, in the middle of the battle',
};
const atFeet = ({ m, id, T, hero, W, ctx }) => { for (const { def: d } of T) {
  const p = d.params || {}; if (d.optional || p.after || !(d.type === 'collect' ? !SPREAD.some((k) => p[k] !== undefined) : (d.type === 'talk_to' && LOOKS.test((d.hud || {}).en || '')) || d.type === 'go_to')) continue;
  const at = d.type !== 'go_to' && d.target ? (ctx.entitiesFor(d.target) || []).map((e) => W.things.get(e.entityId)).filter((t) => t && t.pos).map((t) => t.pos) : [], L = [d.location, p.from, p.search, p.start_at].find((k) => typeof k === 'string' && k.startsWith('loc_')); if (!at.length && L && place(L)) at.push(place(L));
  if (!at.length && d.type !== 'collect') continue; const l = at.length ? Math.min(...at.map((q) => metres(q, hero))) : 0, r = d.radius_m || { go_to: 8, talk_to: 3, collect: 1.5 }[d.type];          // (a thing with no place is laid before him)
  if (d.type === 'go_to' && l <= r) continue;          // (done at once: the two rules above)
  if (l < Math.min(r, 20) + 5) feet.push({ at: `${m.id}/${id}/${d.id}`, l, en: (d.hud || {}).en }); } };
// what he brings: the place, or who gets it, is as near, and he has the thing already (nothing to fetch, to load or to carry first)
const FETCH = ['pick_up_at', 'pickup_at', 'fill_at', 'collect_from', 'reload_at', 'from', 'carry'];
const bringsAtOnce = ({ m, id, T, hero, W, ctx }) => { for (const [i, { def: d }] of T.entries()) {
  const p = d.params || {}; if (d.type !== 'deliver' || d.optional || p.after || FETCH.some((k) => p[k] !== undefined) || T.slice(0, i).some((o) => !o.def.optional)) continue;
  const to = p.deliver_to || (/^item_/.test(d.target || '') ? null : d.target), who = to && !d.location ? (ctx.entitiesFor(to) || []).map((e) => W.things.get(e.entityId)).filter((t) => t && t.pos).map((t) => t.pos) : [], at = d.location ? [place(d.location)] : who.length ? who : /^loc_/.test(to || '') ? [place(to)] : []; if (!at.length) continue;
  const l = Math.min(...at.map((q) => metres(q, hero))); if (l < (d.radius_m || 4) + 5) feet.push({ at: `${m.id}/${id}/${d.id}`, l, en: (d.hud || {}).en }); } };
// "Guard the left wheel of Drona's chariot", and he stood in the camp, 1529 m from it, with the foes round him: whom or what he is to
// guard is nearer than 100 m when the turn of the goal comes, or he is set down there (params.start_at in the stage, params.cut_to_m)
const drives = 'he drives or leads them, they are where he is (a map does not know it)';
const AWAY = {
  'ch03_march_of_the_levy/signal_seen/brace_carts': 'he ran after the man with the torch and runs back to the carts', 'ch06_race_of_the_new_city/ashus_grooms/keep_chariot': drives,
  'ch13_prep_fresh_horses/night_drive/keep_string': drives, 'side_job_gopa/dusk/guard': drives, 'side_w_horse_trader/the_road/wolves': drives,
  'ch12_wine_from_kichakas_house/night_kitchen/watch_door': 'he has just led the old chamberlain away from that door', 'ch13_sanjayas_embassy_k/assembly/guard_door': 'he walks 122 m to the door', 'ch13_sanjayas_embassy_p/hall_door/guard_door': 'he walks 201 m to the door',
  'ch16_the_search_at_the_lake_p/water/shore': 'he walks 150 m to the shore', 'ch18_the_turning_of_the_sun/the_road/line': 'he walks 296 m to the royal road, nobody fights there',
  'ch18_the_old_kings_gifts/grabbers/grabbers_hold': 'Bhima speaks to him while he leads the carts; he comes to the meadow with them',
};
const away = [], P = (o, k) => (o.params || {})[k]; let guarded = 0;
const farHold = ({ m, s, id, o, ctx, W, before }) => {
  if (!before || o.optional || !/^(defend|survive)$/.test(o.type)) return; const q = (o.location && place(o.location)) || (o.target && ctx.positionOf(o.target)); if (!q) return; guarded++;
  const l = metres(q, W.hero); if (l > 100 && !P(o, 'cut_to_m') && !(s.objectives || []).some((x) => P(x, 'start_at'))) away.push({ at: `${m.id}/${id}/${o.id}`, l, en: (o.hud || {}).en });
};
const found = [], { missions, stages, goals, unseen, broken, noPlace } = walk({ onGoal: farHold, onStage: ({ m, s, id, T, hero, isDone, W, ctx }) => { atFeet({ m, id, T, hero, W, ctx }); bringsAtOnce({ m, id, T, hero, W, ctx }); for (const o of T) if (!o.def.optional && isDone(o)) found.push({ first: id === m.start_stage, at: `${m.id}/${id}/${o.def.id}`, o: o.def, s, hero, all: T.filter((x) => !x.def.optional).every(isDone) }); }, onTurn: ({ m, s, after, done }) => { for (const o of done) if (!o.optional && !byRing(after, o)) turns.push({ at: `${m.id}/${s.id}/${o.id}`, o, after }); } });
const left = found.filter((x) => !rule(x)), names = new Set(found.map((x) => x.at)); let bad = 0; const fail = (t) => { bad++; console.log('FAIL ' + t); };
if (process.env.LIST) for (const x of left) { const o = x.o, p = (o.location && place(o.location)); console.log([x.at, o.type, x.all ? 'STAGE' : 'goal', (o.hud || {}).en, JSON.stringify(o.params || {})].join(' | ')); }
console.log(`${missions} missions, ${stages} stages, ${goals} goals; done at once: ${found.length}; stages no way leads to: ${unseen.length}; not played through: ${broken.length}; places unknown: ${[...noPlace].length}`); for (const b of broken.slice(0, 15)) console.log('  stuck ' + b); if (noPlace.size) console.log('  ' + [...noPlace].slice(0, 12)); if (unseen.length) console.log('  ' + unseen.slice(0, 12));
for (const x of left) if (!FINE[x.at] && !OPEN[x.at]) fail(`${x.at}: "${(x.o.hud || {}).en}" is done in the moment it begins`);
// a stage of optional goals only is over as it begins: nobody can do what it offers (the harness and its medal in side_w_old_charioteer)
for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) { const m = JSON.parse(fs.readFileSync(path.join(GAME, 'missions', f), 'utf8')); for (const st of m.stages || []) { const O = st.objectives || []; if (O.length && O.every((o) => o.optional)) fail(`${m.id}/${st.id}: only optional goals, it is over in the moment it begins`); } }
for (const x of feet) if (!FEET[x.at]) fail(`${x.at}: "${x.en}" is ${x.l.toFixed(0)} m from where he stands as the stage begins`);
for (const k of Object.keys(FEET)) if (!feet.some((x) => x.at === k)) fail(`${k} is no longer at his feet: take it off the list`);
for (const x of away) if (!AWAY[x.at]) fail(`${x.at}: "${x.en}" is ${x.l.toFixed(0)} m from where he stands when its turn comes`); if (guarded < 60) fail(`only ${guarded} goals to guard looked at`);
for (const k of Object.keys(AWAY)) if (!away.some((x) => x.at === k)) fail(`${k} is no longer far from him: take it off the list`);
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
