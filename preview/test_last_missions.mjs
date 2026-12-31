// The two last missions of package E9 (docs/design/28-endings.md): "The Barley Wall" and "The Lord of the Ferry", without a browser.
//   node test_last_missions.mjs
// Each check has a way to break it (cut): it must fail then, or it proves nothing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'last-')), src = (f) => JSON.stringify(path.join(HERE, 'src/game', f)), OUT = path.join(DIR, 'last.mjs');
globalThis.document = globalThis.document || { createElement: () => ({ style: {}, getContext: () => null, classList: { add() {}, remove() {}, toggle() {} }, append() {} }), addEventListener() {}, documentElement: { style: {}, classList: { add() {}, remove() {}, toggle() {} } }, head: { append() {} }, body: { append() {}, classList: { add() {}, remove() {}, toggle() {} } } }; globalThis.window = globalThis.window || globalThis; globalThis.addEventListener = globalThis.addEventListener || (() => {}); globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
await build({ stdin: { contents: `export { runs, awayFrom, PACE, hourOf, later } from ${src('last_missions.js')}; export { SETS_LAST, NIGHT, LATE, FEAST, SPILT, stateOf } from ${src('scene_places_last.js')}; export { inWords, say } from ${src('kampilya.js')};`, resolveDir: HERE }, outfile: OUT, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.txt': 'text', '.glsl': 'text' } });
const { runs, awayFrom, PACE, hourOf, later, SETS_LAST, NIGHT, LATE, FEAST, SPILT, stateOf, inWords, say } = await import(OUT); fs.rmSync(DIR, { recursive: true });

const J = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), W = J('../game/missions/ch18_end_the_barley_wall.json'), F = J('../game/missions/ch18_end_the_toll.json'), LOC = new Map(J('../game/world/locations.json').locations.map((l) => [l.id, l])), END = J('../game/world/endings.json');
let bad = 0; const check = (what, ok, show = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${ok ? '' : JSON.stringify(show)}`); };
const both = (what, run, cut) => { const [ok, show] = run(); check(what, ok, show); const [still] = run(cut); if (still) { bad++; console.log(`FAIL (this check would not see it) ${what}`); } };
const test = (c, fl, done = new Set()) => !c ? true : c.type === 'flag' ? (fl[c.flag] === undefined ? null : fl[c.flag]) === c.equals || (c.equals === false && !fl[c.flag]) : c.type === 'not' ? !test(c.of[0], fl, done) : c.type === 'all' ? c.of.every((x) => test(x, fl, done)) : c.type === 'any' ? c.of.some((x) => test(x, fl, done)) : c.type === 'objective_done' ? done.has(c.objective) : c.type === 'nishka_at_least' ? (fl.nishka || 0) >= c.value : false;

// ---- a play on paper: which stages he sees and who speaks in them
function play(M, start, pick) {
  const fl = { ...start }, done = new Set(), way = [], heard = [], D = new Map(M.dialogue.map((d) => [d.id, d])), here = new Map(); let id = M.start_stage;
  const act = (list) => { for (const a of list || []) { if (a.if && !test(a.if, fl, done)) continue; if (a.do === 'set_flag') fl[a.flag] = a.value; if (a.do === 'add_nishka') fl.nishka = (fl.nishka || 0) + a.amount; if (a.do === 'despawn') here.delete(a.id); if (a.do === 'spawn_npc') here.set(a.id, a); if (a.do === 'play_dialogue' || a.do === 'play_cutscene') heard.push([id, a.conversation, new Map(here)]); } };
  while (id !== 'pass' && way.length < 60) {
    const s = M.stages.find((x) => x.id === id); way.push(id); act(s.on_enter); const goals = s.objectives.filter((o) => test(o.if, fl, done)); if (!goals.length) return { way, fl, heard, empty: id };
    for (const o of goals) { if (o.type === 'choose') { const d = D.get(o.params.conversation), can = d.choices.filter((c) => test(c.requires, fl, done)), c = pick(d, can); act(c.effects); } if (!(o.params && o.params.way === 'b')) done.add(o.id); }
    act(s.on_exit); id = typeof s.next === 'string' ? s.next : (s.next.find((n) => test(n.if, fl, done)) || {}).goto;
  }
  return { way, fl, heard };
}
const FRIENDS = { 'npc.o_kshema.alive_after_war': true, 'npc.o_nila.trust': 3, 'npc.east_lane_smith.trusts_sainik': true, 're.deserter.choice': 'hide', 'wan.nishada_boy.trust': 'high', nishka: 50 };
// every answer once in every company: 0 = none of his friends, 1 = all, 2 = only some
const all = (M) => { const R = []; for (const st of [{}, FRIENDS, { 'npc.o_kshema.alive_after_war': true, nishka: 5 }, { 'wan.nishada_boy.trust': 'high' }]) for (let k = 0; k < 400; k++) { let s = k * 7919 + 13; R.push(play(M, st, (d, can) => { s = (s * 48271) % 2147483647; return can[s % can.length]; })); } return R; };
const PW = all(W), PF = all(F);
const EV = (M) => END.doors ? END.doors.find((d) => d.mission === M.id) : (Array.isArray(END) ? END : Object.values(END).find((v) => Array.isArray(v) && v[0] && v[0].mission)).find((d) => d.mission === M.id);

for (const [M, P, id, old] of [[W, PW, 'widows', 'soldier'], [F, PF, 'ferry', 'shadow']]) {
  check(`${id}: its door names this file, it waits for the door, and the end is written down`, EV(M) && EV(M).id === id && M.availability.requires.some((c) => c.flag === `door.${id}`) && M.outcomes.every((o) => o.actions.some((a) => a.flag === 'ending.sainik' && a.value === id) && o.actions.some((a) => a.flag === 'ending' && a.value === old) && o.actions.some((a) => a.flag === 'game.complete')));
  check(`${id}: whatever he answers, in any company, he comes to the end; no stage is empty`, P.every((p) => !p.empty && p.way.length < 40), P.find((p) => p.empty || p.way.length >= 40));
  const seen = new Set(P.flatMap((p) => p.way)); check(`${id}: every stage is seen in some play`, M.stages.every((s) => seen.has(s.id)), M.stages.filter((s) => !seen.has(s.id)).map((s) => s.id));
  // who speaks is there: spawned in that stage (or the hero, or a voice over the scene)
  const mute = []; for (const p of P) for (const [stage, c, here] of p.heard) for (const l of M.dialogue.find((d) => d.id === c).lines) if (!['p_sainik', 'narrator'].includes(l.speaker) && ![...here.values()].some((n) => n.npc === l.speaker)) mute.push(`${stage}/${c}: ${l.speaker}`);
  check(`${id}: who speaks stands there`, !mute.length, [...new Set(mute)]);
}
// ---- what the evening before decides
const river = (p) => p.way.includes('the_river_ready'); both('the river: ready for them when the boy was fed, the bells hang, or a friend listens there; else they are late', (cut) => { const w = PW.filter((p) => river(p) !== !!(p.fl['widows.fed'] || (p.fl['widows.bells'] && !cut) || p.fl['widows.river_watched'])); return [!w.length, w[0] && w[0].fl]; }, true);
check('Suti dies only at the river, unwarned, and says nothing after it', PW.every((p) => (p.fl['widows.suti_down'] === true) === (p.fl['widows.suti_river'] === true && !river(p))) && PW.every((p) => { const i = p.heard.findIndex(([s]) => s === 'the_dawn'), d = p.heard.slice(i).map((x) => x[1]); return d.includes(p.fl['widows.suti_down'] === true ? 'c_dawn_suti' : 'c_dawn_vimala'); }));
check('two of the three works, never three, never fewer', PW.every((p) => ['the_stakes', 'the_water', 'the_bells'].filter((s) => p.way.includes(s)).length === 2));
check('stakes: they come on foot; none: they ride in', PW.every((p) => p.way.includes('the_stakes') === p.way.includes('first_wave_foot')));
check('with no friend nobody of them comes, with all of them five do', PW.slice(0, 400).every((p) => p.heard.some((h) => h[1] === 'c_come_nobody')) && PW.slice(400, 800).every((p) => p.heard.filter((h) => /^c_come_/.test(h[1])).length === 5));
check('the third at the water is somebody he knew: Kshema, else Shabara, else his mother\'s neighbour', PF.every((p, i) => p.way.includes(i < 400 ? 'the_third_ta' : i < 1200 ? 'the_third_ks' : 'the_third_sh')));
check('nobody comes to the feast: no guest stands in the yard, and his mother\'s seat stays empty', F.stages.filter((s) => /^the_(feast|empty_seats|answer)$/.test(s.id)).every((s) => s.on_enter.filter((a) => a.do === 'spawn_npc').map((a) => a.id).join() === 'mallaka'));
check('what is laid down at the start of the mission is forgotten when it begins again', [W, F].every((M) => { const own = new Set(JSON.stringify(M).match(/"flag": ?"(widows|toll)\.[a-z_0-9]+"/g)); const first = M.stages[0].on_enter.filter((a) => a.do === 'set_flag').map((a) => a.flag); return [...own].map((x) => x.split('"')[3]).filter((f) => !first.includes(f)).every((f) => /_blows|widows\.word|toll\.(price|boats|sack|lamp|half|alarm|third|head)$/.test(f)); }));

// ---- the places grow with the mission: the names of the stages in them are stages of it
const ids = (M) => M.stages.map((s) => s.id), G = (M, stage, fl = {}) => ({ runner: { state: 'stage', ctx: { stageId: stage } }, def: M, flags: { get: (f) => fl[f] } });
check('the walls stand only while their mission runs', Object.values(stateOf).every((f) => f({ runner: { state: 'idle' }, def: W, flags: { get: () => true } }) === null && f(G({ id: 'ch01_iron_for_the_smith' }, 'intro')) === null));
for (const [n, re, M, want] of [['night', NIGHT, W, 9], ['late', LATE, W, 5], ['feast', FEAST, F, 8], ['spilt', SPILT, F, 4]]) check(`${n}: ${ids(M).filter((i) => re.test(i)).join(' ')}`, ids(M).filter((i) => re.test(i)).length === want, ids(M).filter((i) => re.test(i)));
check('stakes, wet ricks and bells are there when he had them made', /stakes wet night/.test(stateOf.wall(G(W, 'the_saddles', { 'widows.stakes_up': true, 'widows.wet': true }))) && /bells/.test(stateOf.store(G(W, 'the_road', { 'widows.bells': true }))) && !/stakes|wet/.test(stateOf.wall(G(W, 'the_saddles'))));

// ---- nobody is put down in a wall, a post, a heap of sacks or a fire of these places
const stub = (sol) => new Proxy({ P: [], flames: [], solids: { push: (...a) => sol.push(...a) } }, { get: (o, k) => k in o ? o[k] : k === 'y' ? () => 0 : k === 'wall' ? (ax, az, bx, bz, h, th = 0.4) => { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.3); for (let i = 0; i <= n; i++) sol.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n, th / 2 + 0.05]); } : k === 'fire' ? (x, z) => sol.push([x, z, 0.7]) : k === 'flame' ? (x, y, z, h) => { if (y < 1) sol.push([x, z, 0.9]); } : () => {} });
const stands = (M) => M.stages.flatMap((s) => [...s.on_enter.filter((a) => a.location && /^spawn_/.test(a.do)).map((a) => [s.id, a.id, a.location]), ...s.objectives.flatMap((o) => { const p = o.params || {}; return [[s.id, 'he', p.start_at], ...(['go_to', 'deliver', 'wait'].includes(o.type) ? [[s.id, 'he (' + o.id + ')', o.location]] : []), ...(p.groups || []).map((g) => [s.id, 'a foe', g.from])]; }).filter((x) => x[2])]);
const inside = (cut) => {
  const out = []; for (const [M, sets] of [[W, [['loc_bw_wall', 'barley_wall', 'wall stakes wet night'], ['loc_bw_store_set', 'barley_store', 'store bells night'], ['loc_bw_strip', 'barley_field', 'burns']]], [F, [['loc_tl_yard', 'ferry_yard', 'yard feast spilt night'], ['loc_tl_seat_set', 'toll_seat', 'seat 4']]]]) for (const [at, set, state] of sets) {
    const o = LOC.get(at).offset_m, sol = []; SETS_LAST[set].make(stub(sol), state, null); if (cut) { const q = LOC.get(M === W ? 'loc_bw_gap_in' : 'loc_tl_mid').offset_m; sol.push([q[0] - o[0], o[1] - q[1], 0.6]); }
    for (const [stage, who, l] of stands(M)) { const p = LOC.get(l).offset_m, x = p[0] - o[0], z = o[1] - p[1], h = sol.find(([a, b, r]) => Math.hypot(a - x, b - z) < r + 0.22); if (h && !(/obj_food_dish/.test(who))) out.push(`${stage} ${who} at ${l}: ${Math.hypot(h[0] - x, h[1] - z).toFixed(2)} m from ${h.map((n) => +n.toFixed(1))}`); }
  } return [!out.length, [...new Set(out)]]; };
both('nobody stands in a wall, a post, a store or a fire', inside, true);
both('the way through the gap is open, with the stakes too: 3 m wide from the road to the village', (cut) => { const sol = []; SETS_LAST.barley_wall.make(stub(sol), 'wall stakes wet night', null); if (cut) sol.push([-4.2, 1.3, 0.34]); const h = sol.filter(([x, z, r]) => x > -9 && x < 8 && Math.abs(z) - r < 1.5); return [!h.length, h]; }, true);
// (two who are never there at once: one if is the other's "not", or the same flag has another value)
const never = (a, b) => !!a && !!b && (JSON.stringify(a) === JSON.stringify(b.type === 'not' ? b.of[0] : 0) || JSON.stringify(b) === JSON.stringify(a.type === 'not' ? a.of[0] : 0) || (a.flag && a.flag === b.flag && a.equals !== b.equals));
// the people of one stage do not stand in each other
{ const out = []; for (const M of [W, F]) for (const s of M.stages) { const P = s.on_enter.filter((a) => a.do === 'spawn_npc'); P.forEach((a, i) => P.slice(i + 1).forEach((b) => { if (a.id === b.id || never(a.if, b.if)) return; const p = LOC.get(a.location).offset_m, q = LOC.get(b.location).offset_m; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.9) out.push(`${s.id}: ${a.id} and ${b.id}`); })); } check('two people have two places', !out.length, out); }

// ---- the river of the built page (the ground of tile t_09_09; the shore of the map data lies 80 m further east): people stand on
// land; boats lie in the water.  [metres north of the ferry, x of the shore, x where the water is knee deep]
const SHORE = [[-150, -90.5, -71], [-120, -93.5, -75.5], [-90, -99.5, -79.5], [-60, -102, -83.5], [-30, -106, -87.5], [0, -110.5, -91.5], [30, -113, -95], [60, -118.5, -99], [90, -121.5, -102.5], [120, -124, -106]];
const wade = (y, k) => { const i = Math.max(0, Math.min(SHORE.length - 2, Math.floor((y - SHORE[0][0]) / 30))), a = SHORE[i], b = SHORE[i + 1], t = Math.max(0, Math.min(1, (y - a[0]) / 30)); return a[k] + (b[k] - a[k]) * t; };
both('The Lord of the Ferry: everybody stands and fights on dry ground, and the boats float', (cut) => {
  const out = [], OLD = { loc_tl_men_a: [-102, 6], loc_tl_men_b: [-101, -3], loc_tl_men_c: [-97, 1.5] }; for (const [stage, who, l] of stands(F)) { if (/^loc_tl_(push_off|bride_far|knoll_water|islet_step)$/.test(l)) continue; const [x, y] = (cut && OLD[l]) || LOC.get(l).offset_m; if (/boat_?\d?$|^my_boat|obj_ferry|obj_reed/.test(who) && who !== 'obj_boatman') { if (x < wade(y, 1) + 3) out.push(`${stage} ${who}: on land`); } else if (x > wade(y, 1) - 0.3) out.push(`${stage} ${who} at ${l}: in the water`); }          // (in water to the shin they seemed to stand ON the river: the legs make no ripple)
  return [!out.length, [...new Set(out)]]; }, true);
// whoever comes to a fight and is not hidden at his place comes from that SIDE of the player, thirty metres off (mission_fights.js gate): from the boats that is out on the river,
// and the beaten ferrymen lay on the water
both('The Lord of the Ferry: they come to a fight along the bank, not over the water', (cut) => {
  const wet = []; for (const s of F.stages) for (const o of s.objectives) { const p = o.params || {}, h = LOC.get(p.start_at); for (const g of (o.type === 'defeat' && p.groups) || []) { const a = LOC.get(cut && s.id === 'the_poles' ? 'loc_tl_head' : g.from).offset_m, d = Math.hypot(a[0] - h.offset_m[0], a[1] - h.offset_m[1]) || 1; for (const m of [30, 40]) { const x = h.offset_m[0] + (a[0] - h.offset_m[0]) / d * m, y = h.offset_m[1] + (a[1] - h.offset_m[1]) / d * m; if (x > wade(y, 1) - 1) wet.push(`${s.id} ${g.from} ${m}`); } } }
  return [!wet.length, wet]; }, true);
both('no fire burns on into a stage that has none', (cut) => { const M = cut ? { stages: W.stages.map((s) => ({ ...s, objectives: s.objectives.map((o) => (o.params && o.params.blaze ? { ...o, params: { ...o.params, blaze: { ...o.params.blaze, out: false, stays: true } } } : o)) })) } : W, bad = []; let on = false;
  for (const s of M.stages) { const b = s.objectives.map((o) => o.params && o.params.blaze).find(Boolean); if (on && !b) bad.push(s.id); if (b) on = !!b.stays && !b.out; } return [!bad.length, bad]; }, true);
both('with no friend on the road the camera does not show the empty road', (cut) => { const a = W.stages.find((s) => s.id === 'the_road').on_enter.find((x) => x.do === 'look'); return [!!(a.if && !cut) && !test(a.if, {}) && test(a.if, { 'widows.nila': true }), a]; }, true);
// what is said when the goal can be done at once would run on into the next fight: Mallaka's answer is the goal itself
check('Mallaka is asked, and the talk is the goal', (() => { const s = F.stages.find((x) => x.id === 'the_answer'); const o = s.objectives[1]; return s.objectives[0].type === 'go_to' && o.type === 'watch_cutscene' && o.params.conversation === 'c_nobody' && o.params.after === 'to_mallaka' && !s.on_enter.some((a) => a.do === 'play_dialogue'); })());
both('who fell is gone when hours have passed: before the bride comes, before he counts, before the dawn', (cut) => { const want = { the_bride: 1, the_count: 1, the_dawn: 1, one_sack: 0, the_field: 0 }, out = []; for (const M of [W, F]) { let was = null; for (const s of M.stages) { const h = hourOf(s); if (s.id in want && later(was, cut && h !== null ? was : h) !== !!want[s.id]) out.push([s.id, was, h]); if (h !== null) was = h; } } return [!out.length, out]; }, true);

// ---- the horses with fire behind them: they turn off before the wall, each to its own side, and none runs through it
both('no horse reaches the wall, all are gone in 20 seconds', (cut) => {
  const w = LOC.get('loc_bw_turn').offset_m, to = { x: w[0], z: -w[1] }, wall = LOC.get('loc_bw_wall').offset_m[0], out = [];
  for (const l of ['loc_bw_west_far', 'loc_bw_west_far_2']) for (const side of [-1, 1]) for (const k of [0, 1, 2]) { const a = LOC.get(l).offset_m, from = { x: a[0], z: -a[1] }, d = Math.hypot(to.x - from.x, to.z - from.z), ux = (to.x - from.x) / d, uz = (to.z - from.z) / d, lane = side * (1.2 + k * 1.6), h = { x: from.x - uz * lane - ux * k * 5, z: from.z + ux * lane - uz * k * 5, lane, away: awayFrom(from, to, side), yaw: Math.atan2(ux, uz), off: false }; let near = 1e9, t = 0, gone = false;
    for (; t < 20 && !gone; t += 0.033) { const v = runs(h, to, cut ? -9 : 9), yaw = Math.atan2(v.x, v.z), q = ((yaw - h.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; h.yaw += Math.max(-0.033 * 2.6, Math.min(0.033 * 2.6, q)); h.x += Math.sin(h.yaw) * PACE * 0.033; h.z += Math.cos(h.yaw) * PACE * 0.033; near = Math.min(near, wall - h.x); if (h.off && Math.hypot(h.x - to.x, h.z - to.z) > 90) gone = true; }
    if (near < 1.8 || !gone) out.push([l, side, k, +near.toFixed(1), gone]); }
  return [!out.length, out]; }, true);
// ---- "blow" and "men_hp" of a goal count in every fight nobody dies in, with swords too (half blows and thin men lost 10 of 100 prana in twelve men)
{ const { FairFight } = await import('./src/game/player/fair_fight.js'); const lost = (id, own) => { const o = F.stages.flatMap((x) => x.objectives).find((x) => x.id === id), def = own ? o : { ...o, params: { ...o.params, blow: undefined, men_hp: undefined } }, man = {}; let took = 0;
    const sys = { ctx: {}, hurtHero: (n) => { took += n; }, npcTask: () => 0, activeDefeat: () => [{ def }], defeatEntities: () => [man] }, f = new FairFight({ game: { sys, bus: { on: () => 0 } } }); sys.hurtHero(10); return [Math.round(took), f.numbers(man).men_hp || 0]; };
  for (const id of ['beat_boatmen', 'beat_reeds', 'gate_fight', 'beat_guards']) both(`${id}: his own numbers of the fight count`, (cut) => { const r = lost(id, !cut); return [r[0] >= 10 && r[1] >= 90, r]; }, true); }
// ---- the mongoose is knee-high: the picture goes down to it while it speaks, and a man or a horse is looked at as before
{ const { smallBeast } = await import('./src/game/acting_rules.js'), o = {}; check('the camera comes down to the mongoose, not to a horse or a man', smallBeast({ animalObj: o, height: 0.5 }) && !smallBeast({ animalObj: o, height: 1.7 }) && !smallBeast({ height: 0.5 }));
  const L = F.dialogue.find((d) => d.id === 'c_mongoose').lines; check('its first word, the gold side and its last word are seen from near', [0, 4, 7].every((i) => L[i].view === 'mongoose')); }
// ---- the drawn mongoose is the right way out (inside out one saw through its near side to the far one: brown where it is gold), and half gold from the side
{ const { build } = await import('esbuild'), os = await import('node:os'), fs = await import('node:fs'), path = await import('node:path'), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mongoose_')), 'o.mjs');
  await build({ stdin: { contents: "export { mongoose, mongooseAt } from './src/game/ending_sets.js'; export { Rides } from './src/game/player/rides.js'; export { makeSpec } from './src/land/spec.js'; export { LandFn } from './src/land/height.js'; export * as THREE from 'three';", resolveDir: new URL('.', import.meta.url).pathname }, outfile: out, bundle: true, format: 'esm', platform: 'node', logLevel: 'error', loader: { '.txt': 'text', '.glb': 'file', '.png': 'file', '.jpg': 'file', '.glsl': 'text' } });
  const { mongoose, mongooseAt, Rides, THREE, makeSpec, LandFn } = await import(out), m = mongoose(); m.updateMatrixWorld(true); const seen = (x) => { const r = new THREE.Raycaster(); let gold = 0, all = 0;
    for (const z of [-0.15, -0.05, 0.05, 0.15]) for (const y of [0.12, 0.14, 0.16]) { r.set(new THREE.Vector3(x, y, z), new THREE.Vector3(-Math.sign(x), 0, 0)); const h = r.intersectObject(m)[0]; if (!h) continue; all++; const c = m.geometry.attributes.color; if (c.getX(h.face.a) > c.getZ(h.face.a) * 4 && Math.sign(h.point.x) === Math.sign(x)) gold++; else if (Math.sign(h.point.x) !== Math.sign(x)) gold = NaN; } return [gold, all]; };
  const a = seen(-2), b = seen(2); check('the drawn mongoose: gold from the one side, brown from the other, and nobody looks through it', a[1] > 9 && a[0] === a[1] && b[0] === 0, [a, b]);
  // the last picture of the ferry: until it goes, the golden side (its own -x) is to the camera (+z), also while it rolls
  const gold = []; for (let k = 0; k < 0.62; k += 0.02) for (let t = 0; t < 9; t += 0.5) { const p = mongooseAt(t, k), o = new THREE.Object3D(); o.rotation.set(0, p.yaw, 0); o.rotateZ(p.roll); gold.push(new THREE.Vector3(-1, 0, 0).applyQuaternion(o.quaternion).z); }
  check('in the last picture the mongoose has its golden side to us till it leaves', Math.min(...gold) > 0.3, Math.min(...gold));
  // the village of the Barley Wall lies on the land the game makes itself: every place of the mission is on dry ground, also those from where they come out of the river
  { const J = (f) => JSON.parse(fs.readFileSync(new URL('../game/world/' + f, import.meta.url), 'utf8')), spec = makeSpec(J('regions.json'), J('locations.json')), land = new LandFn(spec), wet = [], deep = (x, y) => 0.65 - land.height(x, y); let n = 0;
    for (const [x, y, , id] of spec.spots) if (/^loc_bw_/.test(id || '')) { n++; if (deep(x, y) > -0.2) wet.push([id, +deep(x, y).toFixed(2)]); } const r = spec.spots.find((p) => p[3] === 'loc_bw_river_1');
    check('The Barley Wall: every place is on dry ground, the river lies behind the river men', n > 40 && !wet.length && deep(r[0] + 0.03, r[1]) > 0.3, [n, wet, +deep(r[0] + 0.03, r[1]).toFixed(2)]); }
  // the horse at a tie post near the ferry: on dry ground, or it is not there
  const ties = async (deep) => { let made = 0; const V = THREE.Vector3, me = { h: { state: { pos: new V(), yaw: 0 }, freeSpot: (p) => p, world: { heightAt: () => 0.65 - deep, tiles: new Map() }, moves: { waterDepth: () => deep } }, next: 1, seq: 0, t: 0, list: [], log: [], game: null, tiePost: () => null, make: async () => { made++; } }; await Rides.prototype.spawn.call(me, 'tether'); return made; };
  check('a horse-keeper stands with his horse on dry ground, never in the river', (await ties(0)) === 1 && (await ties(0.25)) === 0); }
both('the ricks have their own words in both languages', (cut) => { const t = inWords(say('burns', 'en', { en: 'well', hi: 'कुएँ वाली' }), 'en', cut ? '' : 'stack'), h = inWords(say('burns', 'hi', { en: 'well', hi: 'कुएँ वाली' }), 'hi', cut ? '' : 'stack'), n = inWords(say('safe', 'en', 2), 'en', cut ? '' : 'stack'); return [/The well stack burns/.test(t) && /कुएँ वाली ढेरी/.test(h) && /2 of 3 stacks/.test(n), [t, h, n]]; }, true);
console.log(bad ? `${bad} FAILED` : `PASSED: ${PW.length + PF.length} plays on paper, ${W.stages.length + F.stages.length} stages`); process.exit(bad ? 1 : 0);
