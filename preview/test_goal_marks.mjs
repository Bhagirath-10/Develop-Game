// Every goal the player is shown has a mark: at its place, at the person, or at the nearest thing still to be taken and then where it is
// carried (mission.js toWhom / toThing, systems.js markOf).  "Carry river water to the herds" had none on an empty plain, and 100 goals
// like it.  What has none on purpose stands here with its reason.  With the game's own rules, without a browser:  node test_goal_marks.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game/missions'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marks_')), out = path.join(dir, 'o.mjs');
globalThis.navigator ??= { webdriver: true }; globalThis.matchMedia ??= () => ({ matches: false }); globalThis.innerWidth ??= 1280; globalThis.innerHeight ??= 720; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
await build({ stdin: { contents: "import * as S from './src/game/systems.js'; import * as M from './src/game/mission.js'; import * as THREE from 'three'; import { Apart } from './src/game/apart.js'; export { S, M, THREE, Apart };", resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'error', loader: { '.txt': 'text' } });
const { S, M, THREE, Apart } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
const Sys = Object.values(S).find((c) => typeof c === 'function' && c.prototype && c.prototype.markOf), Tracker = new M.MissionRunner({ bus: new M.Bus(), hud: {}, npcs: {}, world: {}, inventory: {}, log() {} }).tracker.constructor;
let bad = 0; const check = (what, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more ? '\n   ' + more : ''}`); if (!ok) bad++; };
if (!Sys || !Tracker) { check('the rules of the marks are found', false); process.exit(1); }
// no mark, on purpose: by the kind of the goal
const KIND = { watch_cutscene: 'the scene comes to him', choose: 'the question comes to him', recite: 'he says it where he stands', minigame: 'he does it where he stands', wait: 'it happens where he stands', defend: 'he stands there', survive: 'they come to him', defeat: 'they come to him, a red dot each', hit_targets: 'he stands at the line and the targets are before him' };
// and one by one
const ONE = { 'ch11_the_cattle_expedition/keep_in_range': 'the chariot he follows is before him', 'spot_by': 'counted while he drives past' };
Sys.prototype.kampilya = { markOf: () => ({ key: 'cart 0', pos: new THREE.Vector3(3, 0, 0) }) };          // (the burning carts of Kampilya have their own marks: kampilya.js, test_kampilya.mjs)
const V = (x, z) => new THREE.Vector3(x, 0, z), used = new Set(), none = [], lone = []; let n = 0, placed = 0, at = { place: 0, person: 0, thing: 0 };
for (const f of fs.readdirSync(GAME).filter((x) => x.endsWith('.json')).sort()) {
  const m = JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), put = new Map(); for (const s of m.stages || []) for (const a of [...(s.on_enter || []), ...(s.on_exit || [])]) if (/^spawn_/.test(a.do || '')) for (const k of [a.id, a.npc, `npc_${a.id}`, /_\d+$/.test(a.id || '') && a.id.replace(/_\d+$/, '')]) if (k) put.set(k, { id: 'e_' + a.id, pos: V(30, 40), obj: {} });
  for (const s of m.stages || []) for (const o of s.objectives || []) {
    n++; { const w = { kampilya: Sys.prototype.kampilya, g: { heroF0: () => V(0, 0), f0ToKm: (v) => ({ x: v.x, y: v.z }) }, loads: { def: null }, apart: { near: () => true }, come: () => true, entities: () => [], entityPos: () => V(0, 0), marked: null, pickups: [{ objectiveId: o.id, pos: V(3, 0) }] }; Sys.prototype.markOf.call(w, o, !!o.location); if (w.eyesOn) lone.push(`${m.id}/${o.id}`); }
    if (!o.hud) continue; const p = o.params || {}, key = `${m.id}/${o.id}`;
    // (a goal of the kind drive or follow may keep its place in the params)
    if (o.location) { at.place++; continue; }
    if (['talk_to', 'deliver', 'reach_unseen', 'go_to'].includes(o.type) && (/^(npc_|loc_|obj_|p_)/.test(o.target || '') || o.type === 'talk_to' && put.has(o.target))) { at.person++; continue; }
    const fake = { kampilya: Sys.prototype.kampilya, g: { heroF0: () => V(0, 0), f0ToKm: (v) => ({ x: v.x, y: v.z }) }, loads: { def: null }, marked: null, pickups: o.type === 'collect' || ['pick_up_at', 'pickup_at', 'fill_at', 'collect_from', 'reload_at'].some((k) => p[k]) ? [{ objectiveId: o.id, pos: V(9, 0) }] : [], entities: (t) => (put.has(t) ? [put.get(t)] : /^npc_/.test(t) ? [{ id: t, pos: V(5, 5) }] : []) };
    if (Sys.prototype.markOf.call(fake, o, false)) { at.thing++; continue; }
    const why = o.show_blip === false && o.type === 'collect' ? null : KIND[o.type] ? o.type : p.spot_by ? 'spot_by' : ONE[key] ? key : null;
    if (why) used.add(why); else none.push(`${key} (${o.type}): ${o.hud.en}`);
  }
}
check(`every goal has a mark or a reason (${n} goals: ${at.place} at a place, ${at.person} at a person, ${at.thing} at a thing)`, n > 1500 && at.thing > 50 && !none.length, none.join('\n   '));
check('the piece to be found with the eyes (EYES_M, EYES_S) is only on the trails without a place of their own', lone.join() === 'ch04_the_buyers_of_lac/follow,ch05_fodder_at_kampilya/follow_straw', lone.join());
check('no reason is left over', [...Object.keys(KIND), ...Object.keys(ONE)].every((k) => used.has(k)), [...Object.keys(KIND), ...Object.keys(ONE)].filter((k) => !used.has(k)).join(', '));
// the mark itself: at the pile, then with full arms at the herd, then at the pile again; it goes with the goal, and is back after a speaker had it
const blips = new Map(), hud = { blips, setBlip: (id, b) => blips.set(id, b), clearBlip: (id) => blips.delete(id) }, def = { id: 'haul', type: 'collect', target: 'obj_jars', params: { carry_to: 'loc_herd' } }; let full = false;
const sys = { g: { heroF0: () => V(0, 0), f0ToKm: (v) => ({ x: v.x, y: v.z }) }, pickups: [{ objectiveId: 'haul', pos: V(40, 0) }, { objectiveId: 'haul', pos: V(20, 0) }], entities: () => [], loads: { def, get on() { return full; }, goal: () => V(0, 60) } }, t = Object.create(Tracker.prototype);
Object.assign(t, { ctx: { hub: { hud, world: { markOf: (d, pl) => Sys.prototype.markOf.call(sys, d, pl) } }, positionOf: () => ({ x: 7, y: 7 }), resolveLocation: () => null }, blips: new Set(), talk: null, turned: null, active: [] }); const goal = { def, state: 'active', placeId: null }; t.active = [goal]; const b = () => blips.get('obj:haul') && blips.get('obj:haul').pos;
t.toThing(goal); const one = b(); full = true; t.toThing(goal); const two = b(); full = false; sys.pickups[1].taken = true; t.toThing(goal); const three = b(); t.turnTo('npc_a'); t.toThing(goal); const four = b(); t.turnTo(null); t.toThing(goal); const five = b(); t.toThing(null);
check('at the nearest thing, then where it goes, then the next; at a speaker and back; gone with the goal', one && one.x === 20 && two && two.y === 60 && three && three.x === 40 && four && four.x === 7 && five && five.x === 40 && !blips.size, JSON.stringify([one, two, three, four, five, [...blips]]));
// a trail: the next piece in its order has the mark while it is far off, none when he can see it.  With a place of its own the place has
// it until he comes there, then piece after piece; and things that all stand close by leave it at the place
{ let me = V(0, 0); const world = (id, list) => Object.assign(Object.create(Sys.prototype), { g: { heroF0: () => me.clone(), f0ToKm: (v) => ({ x: v.x, y: v.z }) }, loads: { def: null }, apart: { near: () => false }, entityPos: () => V(0, 0), marked: null, pickups: [{ objectiveId: 'other', pos: V(1, 0) }, ...list.map(([x, z]) => ({ objectiveId: id, pos: V(x, z), taken: false }))] });
  const run = (def, list, steps) => { const w = world(def.id, list); return steps.map(([x, z, take]) => { me = V(x, z); if (take) w.pickups[take].taken = true; const k = Sys.prototype.markOf.call(w, def, !!def.location); return k ? `${k.pos.x},${k.pos.y}` : 'none'; }).join(' '); };
  const far = [[50, 0], [130, 0], [130, 70]], a = run({ id: 'f', type: 'collect', params: { trail_to: 'loc_a' } }, far, [[0, 0], [41, 0], [46, 0], [50, 0, 1], [130, 70, 3], [0, 0, 2]]);
  check('a trail: the mark at the next piece while it is far, by the eye when near, back to one he passed by', a === '50,0 50,0 none 130,0 130,0 none', a);
  // (the first straw at Kampilya lay 9 m off, outside the picture, and nothing said where: a piece near him that he does not find has the mark again after 15 s, until he has it)
  { const w = world('f', far), at = (t, x, take) => { me = V(x, 0); w.g.simT = t; if (take) w.pickups[take].taken = true; const k = Sys.prototype.markOf.call(w, { id: 'f', type: 'collect', params: { trail_to: 'loc_a' } }, false); return k ? k.pos.x : 'none'; }, got = [at(0, 47), at(14, 48), at(16, 48), at(40, 49), at(41, 128, 1), at(50, 128), at(57, 128), at(58, 120), at(59, 128)].join(' ');
    check('a piece of a trail near him that he does not find has the mark again after 15 s; the next one begins anew', got === 'none none 50 50 none none 130 130 none', got); }
  const b = run({ id: 'f', type: 'collect', location: 'loc_a', params: { trail_to: 'loc_b' } }, far, [[-300, 0], [-5, 0], [48, 0], [50, 0, 1], [130, 0, 2], [130, 70, 3]]);
  check('a trail with a place: the place first, then piece after piece, on each until he has it', b === 'none 50,0 50,0 130,0 130,70 none', b);
  const c = run({ id: 'f', type: 'collect', location: 'loc_a' }, [[2, 0], [0, 3], [-3, 0]], [[-300, 0], [0, 0], [2, 0, 1], [0, 3, 2]]); check('things close by: the mark stays at the place', c === 'none none none none', c); }
// a question has no mark of its own; when the one who asks stops because the player is too far off, it is at him until he is near
t.active = [{ def: { id: 'ask', type: 'choose' }, state: 'active', placeId: null }]; t.turnTo('npc_a'); const q1 = blips.get('obj:ask'); t.turnTo(null); const q2 = blips.has('obj:ask');
t.active[0].def.show_blip = false; t.turnTo('npc_a'); const q3 = blips.has('obj:ask'); t.turnTo(null);
check('a question too: at the speaker who waits, and gone again', q1 && q1.pos.x === 7 && !q2 && !q3 && !t.blips.has('obj:ask'));
// a remark from afar (a foot soldier 4.6 km off, ch12) is a voice and goes on; nobody has the mark.  One he has just left waits, and so
// does one who stands at the goal he goes to, and a talk that is a goal
const talk = (d, { obj = [{ id: 'go', type: 'go_to', location: 'loc_far' }], at = { x: d / 1000, y: 0 }, kind = 'scripted' } = {}) => { let done = 0; const hub = { bus: { on() {}, emit: (k) => { if (k === 'DialogueFinished') done++; } }, hud: { showSubtitle() {}, dialoguePaused() {} } }, D = new M.DialoguePlayer(hub);
  const ctx = { heroId: 'npc_h', stage: { objectives: obj, on_enter: [] }, doneObjectives: new Set(), finishedConversations: new Set(), cleanup: [], text: (x) => x.en, info() {}, nearest: () => ({ id: 'e1', pos: at, d }), playerDistanceTo: () => d, resolveLocation: () => ({ x: 0, y: -3 }), matches: () => false, findSpawned: () => ({ entityId: 'e1', spawnAction: {} }) }; let who = null;
  D.play({ id: 'c', kind, lines: [{ speaker: 'npc_s', text: { en: 'Hold the ford there!' } }] }, ctx); for (let i = 0; i < 100; i++) { D.tick(0.1); who = D.waitsFor(0.1) || who; } return `${done}${who ? ' mark' : ''}`; };
const heard = [talk(4597), talk(40), talk(150, { at: { x: 0, y: -2.96 } }), talk(4597, { obj: [{ id: 'q', type: 'watch_cutscene', params: { conversation: 'c' } }] }), talk(10)];
check('a remark from afar is a voice without a mark; who is near, at the goal or asked for waits with one', heard.join() === '1,0 mark,0 mark,0 mark,1', heard.join());
// a heap at his feet is taken piece by piece (systems.js updatePickups).  The drain's eight baskets, the drums, the ropes to cut were
// counted in one step, and the stage was over before he had read what to do
const got = [], heap = { g: { heroF0: () => V(0, 0), root: { remove() {} }, state: { speed: 0 }, c: { heroControls: { heroGesture: (k) => got.push(k) } }, hub: { inventory: { give() {} } }, bus: { emit: () => got.push('one') }, hud: { toast() {} } }, loads: { carries: () => false }, vehicle: null, toGround() {}, pickups: [...Array(8)].map((_, i) => ({ pos: V(0.1 * i, 0), mesh: { rotation: {} }, objectiveId: 'h', heap: 1.2 })) };
const taken = (from, to) => { for (let s = from; s < to; s += 0.1) Sys.prototype.updatePickups.call(heap, s); return got.filter((x) => x === 'one').length; }, first = taken(0, 0.95), all = taken(1, 11);
check('a heap is taken piece by piece, by hand', first === 1 && all === 8 && got.filter((x) => x === 'work_tend').length === 8, `${first} in the first second, ${all} after eleven`);
heap.pickups.forEach((p) => { p.taken = false; p.heap = 0; }); got.length = 0; check('single things at once, as before', taken(20, 20.05) === 8);
// Who is fetched first (params.fetch_m: a calf, a bull, a man in the river) waits, person or thing, with the mark at him, until the hero is
// there; then he comes along and the mark is at the place.  The calf was a thing: nobody asked, and the goal never got on
{ let toast = 0; const calf = { id: 7, pos: V(50, 0), fetch: 'lead', escort: 'lead', model: 'calf' }, g = { hud: { lang: 'en', toast: () => toast++ }, f0ToKm: (v) => ({ x: v.x, y: v.z }), heroF0: () => V(0, 0) }, s = { g, pickups: [], loads: { def: null }, entities: () => [calf] }, d = { id: 'lead', type: 'escort', target: 'obj_calf', location: 'loc_pen', params: { fetch_m: 50 } };
  const far = Sys.prototype.waits.call(s, calf, V(0, 0)), mark = Sys.prototype.markOf.call(s, d, true), near = Sys.prototype.waits.call(s, calf, V(48, 0)), after = Sys.prototype.markOf.call(s, d, true);
  const src = String(Sys.prototype.update); check('who is fetched waits for him, thing or person, with the mark at him; then he comes along', far && mark && mark.pos.x === 50 && !near && !calf.fetch && toast === 1 && after === null && /props\.values\(\)\)[^;]*waits\(/.test(src.replace(/\n/g, ' ')) && /waits\(/.test(String(Sys.prototype.npcTask)), JSON.stringify([far, mark, near, calf.fetch, toast, after])); }
// Who was caught in a chase runs no more; who is only passed close by, or got away, runs on.  And wherever a runner speaks in a later
// stage, his order to flee is gone by then: the chase that ended on him, a new order, or a fight he lost
{ const named = (t, id, npc) => t && (t === id || t === npc || t === 'obj_' + id || 'obj_' + t === id || t === 'npc_' + id);
  const stop = (d, id, npc, dist) => { const x = { task: 'flee', pos: V(dist, 0) }; Sys.prototype.caughtNow.call({ g: { heroF0: () => V(0, 0) }, entities: (t) => (named(t, id, npc) ? [x] : []) }, d); return x.task === null; };
  const run = { id: 'run_down', type: 'follow', target: 'thief', params: { catch: true } }, cart = { id: 'r', type: 'drive_chariot', params: { chase: 'thief', catch_m: 6 } }, tail = { id: 't', type: 'follow', target: 'thief', params: { keep_distance_m: [6, 40] } };
  const init = String(Sys), at = init.indexOf('caughtNow(o)'), ev = init.lastIndexOf('b.on(', at);
  check('caught: he stands (on foot, by chariot); got away or only followed: he runs on; asked only when the goal is done', stop(run, 'thief', 'n', 2) && stop(cart, 'thief', 'n', 9) && !stop(run, 'thief', 'n', 60) && !stop(tail, 'thief', 'n', 2) && at > 0 && /^b\.on\(["']ObjectiveCompleted/.test(init.slice(ev)) && init.split('caughtNow(').length === 3);
  const runs = [], seen = []; for (const f of fs.readdirSync(GAME).filter((x) => x.endsWith('.json')).sort()) { const m = JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), says = new Map((m.dialogue || []).map((c) => [c.id, new Set(c.lines.map((l) => l.speaker))])), flee = new Map(), who = new Map();
    for (const s of m.stages || []) { for (const a of [...(s.on_enter || [])]) { if (a.do === 'spawn_npc') { who.set(a.id, a.npc); flee.delete(a.id); for (const [k, n] of [...who]) if (n === a.npc && k !== a.id && flee.has(k)) flee.delete(k); } if (a.do === 'despawn') flee.delete(a.id); if (a.do === 'set_npc_task') { if (a.task === 'flee') flee.set(a.id, s.id); else flee.delete(a.id); } }
      const talks = [...(s.on_enter || []).map((a) => a.conversation), ...(s.objectives || []).map((o) => (o.params || {}).conversation)].filter(Boolean);
      for (const [id, from] of flee) if (from !== s.id && talks.some((c) => says.has(c) && says.get(c).has(who.get(id)))) runs.push(`${m.id}/${s.id}: ${id} still runs`);
      for (const o of s.objectives || []) for (const id of [...flee.keys()]) if (stop(o, id, who.get(id), 2) || (o.type === 'defeat' && named(o.target, id, who.get(id)))) { seen.push(`${m.id}/${id}`); flee.delete(id); } } }
  check(`a runner who speaks later has stopped (${seen.length} chases and fights end one)`, seen.length > 20 && !runs.length, runs.join('\n   ')); }
// What he is to bring can be in his hands: from his kit, given to him, taken up as that very thing ("item_..." in the collect goal), or
// lying where the goal says (params.pick_up_at and the like), and as many as are asked for.  Karna's arrows were taken from the cart as
// "obj_arrow_loads": counted, but not in his hands, and the mission could not be won.
const OWN = ['pick_up_at', 'pickup_at', 'fill_at', 'collect_from', 'reload_at'], short = m => { const has = new Map(), add = (i, k) => has.set(i, (has.get(i) || 0) + k), out = []; let asked = 0; for (const i of (m.player && m.player.loadout) || []) add(i, 1);
  JSON.stringify(m, (k, v) => { if (v && v.do === 'give_item') add(v.item, Number(v.amount ?? v.count) || 1); if (v && v.type === 'collect' && /^item_/.test(v.target || '')) add(v.target, v.count || 1); return v; });
  for (const s of m.stages || []) for (const o of s.objectives || []) if (o.type === 'deliver' && /^item_/.test(o.target || '')) { asked++; if (!OWN.some((k) => typeof (o.params || {})[k] === 'string') && (has.get(o.target) || 0) < (o.count || 1)) out.push(`${m.id}/${s.id}/${o.id}: ${o.count || 1} ${o.target}, he can have ${has.get(o.target) || 0}`); } return { out, asked }; };
let brings = 0; const empty = []; for (const f of fs.readdirSync(GAME).filter((x) => x.endsWith('.json'))) { const r = short(JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'))); brings += r.asked; empty.push(...r.out); }
check(`what he is to bring he can have (${brings} goals)`, brings > 30 && !empty.length, empty.join('\n   '));
check('and the check finds one that he cannot', short({ id: 'x', stages: [{ id: 's', objectives: [{ id: 'a', type: 'collect', target: 'obj_loads', count: 3 }, { id: 'b', type: 'deliver', target: 'item_arrows', count: 3 }] }] }).out.length === 1);
// ---- Is the mark where the thing is, at every step?  Every goal of every mission on its real place, by the real runner (stage_walk.mjs) and the
// rules above; as the crow flies.  A player who sees EYE_M far and else only goes where the mark is must get every thing of the goal.  The families
// of the Naga village (43 to 171 m off), the pegs and the brush had their mark at the start of the row, under his feet; six pieces of lac had none
{ const { walk, place, metres } = await import('./stage_walk.mjs'), EYE_M = 12, km = (v) => ({ x: v.x / 1000, y: -v.z / 1000 }), F = (k) => new THREE.Vector3(k.x * 1000, 0, -k.y * 1000), none = () => {}, P = (o, k) => (o.params || {})[k];
  // the page's own rules over the people and things of the walk
  const sysOf = (W, ctx) => { const npcs = new Map(), props = new Map(); for (const [id, t] of W.things) (t.kind === 'npc' ? npcs : props).set(id, { id, localId: t.localId, npcId: t.npcId, model: t.model, task: t.task, pos: F(ctx.hub.world.position(id) || t.pos), obj: {}, ...(t.kind === 'prop' ? { pickups: null } : {}) });
    const s = Object.create(Sys.prototype), g = { npcs, props, heroF0: () => F(W.hero), f0ToKm: km, kmToF0: F, state: { yaw: 0 }, onGround: (v) => v, spot: (v) => v, free: (v) => v, settled: { aside: none, piece: none }, c: {}, hub: ctx.hub, root: { add: none, remove: none } }, own = { g, ctx, pickups: [], marked: null, gap: none, addPickup(p) { this.pickups.push({ ...p }); }, loads: { def: null, on: null, begin: none, goal: () => null } };
    for (const [k, v] of Object.entries(own)) Object.defineProperty(s, k, { value: v, writable: true }); Object.defineProperty(s, 'apart', { value: new Apart(s) }); s.apart.mesh = () => null; return s; };
  // no mark, or one elsewhere, on purpose
  const SO = { 'ch04_words_in_a_strange_tongue/spot': 'he is to be found among the sellers at the gate, where he stands', 'ch06_race_of_the_new_city/count_gates': 'the race itself leads past the gates', 'ch11_the_cattle_expedition/keep_in_range': 'the chariot he follows is before him' }, so = new Set();
  const lost = [], unmarked = [], wrong = [], chased = [], fights = [], talks = []; let things = 0, goals = 0, first = null;
  const look = ({ m, s, W, o, ctx, before }) => {
    if (!before || o.optional) return; const T = W.runner.tracker, ob = T.active.find((x) => x.def.id === o.id); if (!ob) return; goals++;
    const key = `${m.id}/${o.id}`, at = `${m.id}/${s.id}/${o.id}`, my = 'obj:' + o.id, was = ctx.hub.hud, wm = ctx.hub.world.markOf, state = ob.state, hero = { ...W.hero }, D = W.runner.dialogue, blips = new Map(), hud = new Proxy({}, { get: (_, k) => (k === 'blips' ? blips : k === 'setBlip' ? (id, b) => blips.set(id, b) : k === 'clearBlip' ? (id) => blips.delete(id) : none) });
    T.clearBlips(); ob.state = 'active'; const sys = sysOf(W, ctx); if (o.type === 'collect') sys.setupCollect(o); if (o.type === 'deliver') try { sys.setupDeliver(o); } catch { /* the walk carries it */ }
    ctx.hub.hud = hud; ctx.hub.world.markOf = (d, pl) => sys.markOf(d, pl); T.updateHud(); const mark = () => { T.updateHud(); return blips.get(my) || null; }, off = (p) => p.distanceTo(F(W.hero));
    if (T.active.find((x) => x.state === 'active' && !x.def.optional) === ob) {
      if (o.type === 'collect' && sys.pickups.length) {
        const left = () => sys.pickups.filter((p) => !p.taken), there = P(o, 'carry_to') && (sys.entityPos(P(o, 'carry_to')) || (place(P(o, 'carry_to')) && F(place(P(o, 'carry_to'))))), to = there && sys.pickups[0].pos.distanceTo(there) <= 80 ? there.clone() : null, eye = Math.max(EYE_M, P(o, 'spot_by') ? Number(P(o, 'see_m')) || 16 : 0); things += sys.pickups.length;
        if (to) { sys.loads.def = o; sys.loads.goal = () => to; }
        for (let i = 0; i < 4 * sys.pickups.length + 4 && left().length; i++) {
          const b = mark(), next = left().sort((x, y) => off(x.pos) - off(y.pos))[0], d = off(next.pos), more = `(${left().length} of ${sys.pickups.length} left)`;
          if (d <= eye) { W.hero = km(next.pos); next.taken = true; if (to) { sys.loads.on = {}; const c = mark(); if (!c || F(c.pos).distanceTo(to) > 3) wrong.push(`${at}: his arms are full and the mark is not where it goes`); W.hero = km(to); sys.loads.on = null; } continue; }
          if (SO[key]) { so.add(key); break; } if (!b) { lost.push(`${at}: no mark, the next is ${Math.round(d)} m off ${more}`); break; }
          if (next.drift && !b.location) { wrong.push(`${at}: it floats on, and the mark stays where it was`); break; } if (next.drift && metres(W.hero, b.pos) < 1) { next.taken = true; continue; }          // (it comes to the place he waits at)
          if (metres(W.hero, b.pos) < 1) { lost.push(`${at}: the mark is under his feet, the next is ${Math.round(d)} m off ${more}`); break; } W.hero = { ...b.pos }; }
      } else if (/^(go_to|talk_to|collect|deliver|reach_unseen|follow|escort|drive_chariot|race)$/.test(o.type)) {
        const b = mark(); if (!b && SO[key]) so.add(key); else if (!b) unmarked.push(`${at} (${o.type}): ${o.hud && o.hud.en}`);
        if (b && o.type === 'talk_to' && !o.location) { const e = sys.entities(o.target).map((x) => x.pos.distanceTo(F(b.pos))); if (e.length && Math.min(...e) > 3) wrong.push(`${at}: nobody to talk to at the mark`); }
      }
      if (o.type === 'defeat') {
        const run = sys.entities(o.target).filter((x) => x.task === 'flee'), b = mark();
        if (P(o, 'must_catch') === true && run.length) { const on = !!b && run.some((x) => x.id === b.follow); run.forEach((x) => { x.down = true; }); const down = !mark(); run.forEach((x) => { x.down = false; }); const again = !!mark(); ob.state = 'done'; T.updateHud(); chased.push([key, on, down, again, !blips.has(my)]); } else if (b && !o.location) fights.push(key);
      }
      // a scene's own talk: he stands where he is, 3 s; then he goes to the mark and hears it out
      const c = o.type === 'watch_cutscene' && o.show_blip === false && (m.dialogue || []).find((x) => x.id === (P(o, 'conversation') ?? o.target));
      if (c && c.kind !== 'cutscene') { D.stopAll(); D.play(c, ctx); const go = (n) => { for (let i = 0; i < n; i++) { D.tick(0.1); T.turnTo(D.waitsFor(0.1)); T.updateHud(); } }; go(30); const b = blips.get(my), far = D.paused; let heard = null; if (b) { W.hero = { ...b.pos }; go(10); const gone = !blips.has(my); go(1200); heard = gone && ctx.finishedConversations.has(c.id); } D.stopAll(); T.turnTo(null); talks.push([key, far, !!b, heard]); }
    }
    // the runner of the market road: he runs, and the line still says "Drive off the thieves"
    if (key === 'ch01_iron_for_the_smith/beat_thieves') { const r = T.active.find((x) => x.def.id === 'catch_runner'), his = 'obj:catch_runner', x = sys.entities('npc_x_iron_runner')[0], b = blips.get(his), t = () => { T.updateHud(); return blips.has(his); }; first = [!!b && b.follow === x.id, !blips.has(my)]; x.down = true; first.push(!t()); x.down = false; first.push(t()); ob.state = 'done'; first.push(t()); r.state = 'done'; first.push(!t()); r.state = 'active'; }
    T.clearBlips(); ctx.hub.hud = was; ctx.hub.world.markOf = wm; ob.state = state; W.hero = hero;
  };
  walk({ onGoal: look }); const L = (l) => l.join('\n   '), marked = (x) => x.slice(1).every(Boolean), FAR = 'ch06_the_half_kingdom/hear_rider';
  check(`who sees ${EYE_M} m far and goes where the mark is gets every thing (${goals} goals, ${things} things)`, goals > 2300 && things > 400 && !lost.length, L(lost));
  check('every goal with a place, a person or a thing has a mark when its turn comes', !unmarked.length, L(unmarked)); check('the mark is at one he can talk to, and with full arms where it goes', !wrong.length, L(wrong));
  check(`who is to be caught has the mark while he runs, not when he is down, nor when it is over (${chased.length}); another fight has none`, chased.length >= 5 && chased.every(marked) && !fights.length, L([...chased.filter((x) => !marked(x)), ...fights]));
  check('the runner has it from the first second, while the thieves are still to be driven off', !!first && first.every(Boolean), JSON.stringify(first));
  check(`a scene whose speaker is too far off has the mark at him until he is near, and is heard out; the others stand beside him and have none (${talks.length})`, talks.some((x) => x[0] === FAR && x[1] && x[2] && x[3]) && talks.every((x) => x[1] === x[2]), L(talks.filter((x) => x[1] || x[2]).map((x) => x.join(' '))));
  check('no reason is left over here either', Object.keys(SO).every((k) => so.has(k)), Object.keys(SO).filter((k) => !so.has(k)).join(', ')); }
// The gold line of the round map goes to the goal whose words and metres stand on the screen (radar.js targetKm), at every step of every stage: the
// goal shown is done, the next one that waited for it begins, and so on.  A goal that had waited has the newest mark, and the line took the oldest one:
// "Lead them out through the drain" led to the healers' tents, a goal one may leave, while the metres grew (ch17_deed_night_raid)
{ const { Radar } = await import('./src/ui/radar.js'), { Hud } = await import('./src/game/hud.js'); const wrong = [], away = [], old = []; let steps = 0, waited = 0;
  const spot = (id) => { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 100003; return { x: h, y: h % 97 }; }, same = (a, b) => !!a && !!b && a.x === b.x && a.y === b.y;
  for (const f of fs.readdirSync(GAME).filter((x) => x.endsWith('.json')).sort()) { const m = JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
    for (const st of m.stages || []) { const list = (st.objectives || []).filter((o) => o.hud); if (list.length < 2) continue;
      const hud = Object.assign(Object.create(Hud.prototype), { blips: new Map(), setObjective(text, id, along) { this.objId = text && !along ? id : null; }, setObjectiveNote() {}, setBlip(id, b) { this.blips.set(id, b); }, clearBlip(id) { this.blips.delete(id); } });
      const ctx = { cleanup: [], stage: st, def: m, text: (x) => x && x.en, isOut: () => false, positionOf: (id) => (id ? spot(id) : null), resolveLocation: (id) => (id ? spot(id) : null), hub: { hud, world: { markOf: (d, placed) => (placed || KIND[d.type] ? null : { pos: spot('thing ' + d.id), key: d.id }) } } };
      const tr = Object.assign(Object.create(Tracker.prototype), { ctx, blips: new Set(), talk: null, turned: null, thing: null, quarry: null, hudText: null }), radar = { o: {}, game: () => ({ hud, blipPos: (b) => b.pos }) };
      tr.active = list.map((d) => ({ def: d, state: d.params && d.params.after ? 'waiting' : 'active', n: 0, placeId: d.location || (/^loc_/.test(d.target || '') ? d.target : null), whom: () => (d.type === 'talk_to' ? d.target : null) }));
      for (let k = 0; k <= list.length; k++) { const on = tr.active.filter((o) => o.state === 'active'); if (!on.length) break; tr.updateHud(); const show = on.find((o) => !o.def.optional) || on[0], own = hud.blips.get('obj:' + show.def.id), to = Radar.prototype.targetKm.call(radar), key = `${m.id}/${st.id}/${show.def.id}`; steps++; if (show.def.params && show.def.params.after) waited++;
        if (own && !same(to, own.pos)) wrong.push(key); if (own && !same([...hud.blips.values()][0].pos, own.pos)) old.push(key); if (!own && to) away.push(`${key} -> ${[...hud.blips].find(([, b]) => same(b.pos, to))[0]}`);
        show.state = 'done'; for (const o of tr.active) if (o.state === 'waiting' && o.def.params.after === show.def.id) o.state = 'active'; } } }
  check(`the line on the map goes to the goal that is read (${steps} steps, ${waited} of them goals that had waited; the oldest mark was another one at ${old.length})`, steps > 1000 && waited > 100 && old.length > 0 && !wrong.length, wrong.join('\n   ')); console.log('   the oldest mark is another goal: ' + old.join(', ')); if (process.env.SHOW) console.log('   shown without a mark, the line goes to: ' + away.length + '\n   ' + away.join('\n   ')); }
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
