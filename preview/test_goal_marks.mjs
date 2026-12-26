// Every goal the player is shown has a mark: at its place, at the person, or at the nearest thing still to be taken and then where it is
// carried (mission.js toWhom / toThing, systems.js markOf).  "Carry river water to the herds" had none on an empty plain, and 100 goals
// like it.  What has none on purpose stands here with its reason.  With the game's own rules, without a browser:  node test_goal_marks.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game/missions'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marks_')), out = path.join(dir, 'o.mjs');
globalThis.navigator ??= { webdriver: true }; globalThis.matchMedia ??= () => ({ matches: false }); globalThis.innerWidth ??= 1280; globalThis.innerHeight ??= 720; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
await build({ stdin: { contents: "import * as S from './src/game/systems.js'; import * as M from './src/game/mission.js'; import * as THREE from 'three'; export { S, M, THREE };", resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'error', loader: { '.txt': 'text' } });
const { S, M, THREE } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
const Sys = Object.values(S).find((c) => typeof c === 'function' && c.prototype && c.prototype.markOf), Tracker = new M.MissionRunner({ bus: new M.Bus(), hud: {}, npcs: {}, world: {}, inventory: {}, log() {} }).tracker.constructor;
let bad = 0; const check = (what, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more ? '\n   ' + more : ''}`); if (!ok) bad++; };
if (!Sys || !Tracker) { check('the rules of the marks are found', false); process.exit(1); }
// no mark, on purpose: by the kind of the goal
const KIND = { watch_cutscene: 'the scene comes to him', choose: 'the question comes to him', recite: 'he says it where he stands', minigame: 'he does it where he stands', wait: 'it happens where he stands', defend: 'he stands there', survive: 'they come to him', defeat: 'they come to him, a red dot each', hit_targets: 'he stands at the line and the targets are before him' };
// and one by one
const ONE = { 'ch11_the_cattle_expedition/keep_in_range': 'the chariot he follows is before him', 'trail': 'the pieces of a trail are followed by the eye when they lie close, the next one has the mark when it is far (below)', 'spot_by': 'counted while he drives past' };
const V = (x, z) => new THREE.Vector3(x, 0, z), used = new Set(), none = []; let n = 0, placed = 0, at = { place: 0, person: 0, thing: 0 };
for (const f of fs.readdirSync(GAME).filter((x) => x.endsWith('.json')).sort()) {
  const m = JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), put = new Map(); for (const s of m.stages || []) for (const a of [...(s.on_enter || []), ...(s.on_exit || [])]) if (/^spawn_/.test(a.do || '')) for (const k of [a.id, a.npc, `npc_${a.id}`]) if (k) put.set(k, { id: 'e_' + a.id, pos: V(30, 40), obj: {} });
  for (const s of m.stages || []) for (const o of s.objectives || []) {
    n++; if (!o.hud) continue; const p = o.params || {}, key = `${m.id}/${o.id}`;
    // (a goal of the kind drive or follow may keep its place in the params)
    if (o.location) { at.place++; continue; }
    if (['talk_to', 'deliver', 'reach_unseen', 'go_to'].includes(o.type) && /^(npc_|loc_|obj_|p_)/.test(o.target || '')) { at.person++; continue; }
    const fake = { g: { heroF0: () => V(0, 0), f0ToKm: (v) => ({ x: v.x, y: v.z }) }, loads: { def: null }, marked: null, pickups: o.type === 'collect' || ['pick_up_at', 'pickup_at', 'fill_at', 'collect_from', 'reload_at'].some((k) => p[k]) ? [{ objectiveId: o.id, pos: V(9, 0) }] : [], entities: (t) => (put.has(t) ? [put.get(t)] : /^npc_/.test(t) ? [{ id: t, pos: V(5, 5) }] : []) };
    if (Sys.prototype.markOf.call(fake, o, false)) { at.thing++; continue; }
    const why = o.show_blip === false && o.type === 'collect' ? null : KIND[o.type] ? o.type : p.trail_to ? 'trail' : p.spot_by ? 'spot_by' : ONE[key] ? key : null;
    if (why) used.add(why); else none.push(`${key} (${o.type}): ${o.hud.en}`);
  }
}
check(`every goal has a mark or a reason (${n} goals: ${at.place} at a place, ${at.person} at a person, ${at.thing} at a thing)`, n > 1500 && at.thing > 50 && !none.length, none.join('\n   '));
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
  const far = [[50, 0], [130, 0], [130, 70]], a = run({ id: 'f', type: 'collect', params: { trail_to: 'loc_a' } }, far, [[0, 0], [45, 0], [50, 0, 1], [130, 70, 3], [0, 0, 2]]);
  check('a trail: the mark at the next piece while it is far, by the eye when near, back to one he passed by', a === '50,0 none 130,0 130,0 none', a);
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
const got = [], heap = { g: { heroF0: () => V(0, 0), root: { remove() {} }, state: { speed: 0 }, c: { heroControls: { heroGesture: (k) => got.push(k) } }, hub: { inventory: { give() {} } }, bus: { emit: () => got.push('one') }, hud: { toast() {} } }, loads: { carries: () => false }, vehicle: null, pickups: [...Array(8)].map((_, i) => ({ pos: V(0.1 * i, 0), mesh: { rotation: {} }, objectiveId: 'h', heap: 1.2 })) };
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
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
