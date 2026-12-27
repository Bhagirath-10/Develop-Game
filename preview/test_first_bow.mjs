// The first arrows of the game (ch01_school_of_arms, "practice"), without a browser: the game's own aim and flight.
// Who holds the point on the middle of a straw target up to 20 m off hits it; farther off, beside it, at a foe, at a beast and at the
// wooden bird the arrow flies as it always did; a weak draw falls short; the arc on the screen is that same flight.
//   node preview/test_first_bow.mjs
import fs from 'node:fs'; import path from 'node:path'; import { code } from './doc21_world.mjs';
let bad = 0, n = 0; const check = (name, ok, info) => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info === undefined ? '' : ' ' + JSON.stringify(info)}`); };
const CURE = [['game/game.js', "this.arch && this.aimedAt && (this.aimedAt.kind === 'straw' ||", "false && this.aimedAt && (this.aimedAt.kind === 'straw' ||"]];

// he stands at 0, 0 and looks along +z; the camera of the drawn bow 2.6 m behind his right shoulder
function world(M, target, { arch = true, wall = null } = {}) {
  const T = M.THREE, V = (x, y, z) => new T.Vector3(x, y, z), g = Object.create(M.Game.prototype), root = new T.Group();
  const mesh = wall === null ? [] : [new T.Mesh(new T.BoxGeometry(4, 6, 0.2), new T.MeshBasicMaterial())]; if (mesh[0]) { mesh[0].position.set(0, 1, wall); mesh[0].updateMatrixWorld(true); }
  Object.assign(g, { root, camera: { position: V(-0.6, 1.9, -2.6) }, state: { pos: V(0, 0, 0), yaw: 0, camYaw: 0, camPitch: 0 }, arch: arch ? { left: 5, ...arch } : null, aimOverride: null });
  g.arrowTargets = () => [{ id: 'one', ...target, centre: target.centre.clone() }]; g.solidsAt = () => mesh; g.T = T; g.V = V; return g;
}
const point = (g, to) => { const d = to.clone().sub(g.camera.position); g.state.camYaw = Math.atan2(d.x, d.z); g.state.camPitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); g.state.yaw = g.state.camYaw; };
function shoot(M, g, draw = 1) {
  const { from, vel } = g.shotVelocity(draw); let got = null; const F = new M.ArrowFlight(new M.THREE.Group(), { targets: () => g.arrowTargets(), wind: new M.THREE.Vector3(), ground: () => 0, solids: () => [], solid: () => [] });
  F.fire(from.clone(), vel.clone(), 'player', { onLand: (a, t) => { got = { hit: t ? t.id : null, y: Math.round(a.pos.y * 100) / 100, z: Math.round(a.pos.z * 10) / 10 }; } });
  for (let i = 0; i < 400 && !got; i++) F.update(1 / 60); return { ...got, up: Math.round(1e4 * vel.y / vel.length()) / 1e4 };
}
async function run(cut) {
  const M = await code(cut), V = (x, y, z) => new M.THREE.Vector3(x, y, z), r = {}, straw = (d, x = 0) => ({ kind: 'straw', radius: 0.62, centre: V(x, 1.25, d) });
  const at = (t, off = V(0, 0, 0), o = {}, draw = 1) => { const g = world(M, t, o); point(g, t.centre.clone().add(off)); return shoot(M, g, draw); };
  r.middle = Object.fromEntries([12, 15, 16, 20].map((d) => [d, at(straw(d))])); r.far = at(straw(25)); r.outer = at(straw(15, 5.8));
  r.beside = [[1.0, 0], [-1.0, 0], [0, 1.4]].map(([x, y]) => at(straw(15), V(x, y, 0))); r.weak = at(straw(15), undefined, undefined, 0.3);
  r.foe = at({ kind: 'npc', radius: 0.28, centre: V(0, 1.45, 15) }); r.bird = at({ kind: 'bird', radius: 0.18, centre: V(0, 3, 15) }); r.beast = at({ ...straw(15), id: 'shot_at_0' }); r.croc = [19, 22, 25].map((d) => at({ ...straw(d), centre: V(0, 0.25, d), id: 'shot_at_0', straight: 28 })); r.crocWeak = at({ ...straw(22), id: 'shot_at_0', straight: 28 }, undefined, undefined, 0.3); r.crocBeside = at({ ...straw(22), id: 'shot_at_0', straight: 28 }, V(1.2, 0, 0)); r.crocOld = at({ ...straw(22), id: 'shot_at_0' }); r.croc.push(at({ ...straw(22), id: 'shot_at_0', straight: 28 })); r.noRound = at(straw(15), undefined, { arch: false }); r.behindWall = at(straw(15), undefined, { wall: 8 });
  // the contest's bird on its branch, 9 m before him: the point on its body, on its head, and a hand's breadth beside it
  const B = (c, rad) => ({ kind: 'bird', radius: rad, centre: c }), R = { arch: { target: 'obj_wooden_bird' } }; r.ownBird = [at(B(V(-1.3, 2.4, 9), 0.32), undefined, R), at(B(V(-1.3, 2.75, 9), 0.21), undefined, R), at(B(V(-1.3, 2.4, 9), 0.32), V(0.6, 0, 0), R)];
  return r;
}
// what counts when an arrow lands: the round's goal says whether its mark is the straw men or the wooden bird
async function lands(cut) {
  const M = await code(cut), out = {};
  for (const [round, goal] of [['ch01', 'straw_targets'], ['ch05', 'obj_turning_target'], ['ch08', null], ['ch13', 'obj_straw_men'], ['drill', undefined], ['bird', 'obj_wooden_bird'], ['none', 0]]) for (const kind of ['straw', 'bird', 'npc', 'miss']) {
    const said = [], sent = [], g = Object.assign(Object.create(M.Game.prototype), { arch: goal === 0 ? null : { target: goal, hits: 0, inFlight: 1, left: 1 }, hub: { log() {} }, hud: { t: (k) => k, toast: (t) => said.push(t) }, bus: { emit: (n, e) => sent.push(n + ' ' + e.target) } });
    g.arrowLanded({ owner: 'player' }, kind === 'miss' ? null : { kind, id: kind }); out[`${round}/${kind}`] = [g.arch ? g.arch.hits : null, said.join(), sent.join()];
  }
  // three arrows of one round, let go one after the other; they land in the order given: the word on the screen for each
  const order = (lands) => { const said = [], fly = [], V = () => new M.THREE.Vector3(), g = Object.assign(Object.create(M.Game.prototype), { root: { position: V() }, arch: { target: 'straw_targets', hits: 0, inFlight: 0, left: 9, draw: 0 }, bowLesson: { shot() {} }, shotVelocity: () => ({ from: V(), vel: V() }), flight: { fire: (f, v, who, o) => fly.push(o.onLand) }, hub: { log() {} }, hud: { t: (k) => k, toast: (t) => said.push(t) }, bus: { emit() {} } });
    for (let i = 0; i < 3; i++) { g.arch.draw = 1; g.shoot(); } for (const [i, hit] of lands) fly[i]({ owner: 'player' }, hit ? { kind: 'straw', id: 's' + i } : null); return [said.join(), g.arch.hits, g.arch.inFlight]; };
  out['set late'] = { inTurn: order([[0, false], [1, true], [2, false]]), late: order([[1, true], [0, false], [2, true]]), lateHit: order([[2, true], [0, true], [1, false]]), allPast: order([[2, false], [0, false], [1, false]]) };
  // the bird set down: whole when it is the round's own mark, headless as it was when it is the one of Drona's test
  for (const [name, goal] of [['test', 'straw_targets'], ['contest', 'the_bird']]) { const g = Object.create(M.Game.prototype), T = M.THREE, V = () => new T.Vector3(); let off = 0;
    Object.assign(g, { nextId: 1, props: new Map(), root: new T.Group(), headOff: true, tree: { perchWorld: V(), pos: V(), facing: 0 }, kmToF0: V, onGround: (p) => p, sys: {}, settled: { put() {} }, def: { stages: [{ objectives: [{ type: 'hit_targets', target: goal }] }] }, knockHead: () => { off++; }, perchBird: () => { off = 'on the branch'; } }); g.spawnProp('wooden_bird', {}, { localId: 'the_bird' }); out['set down/' + name] = [g.headOff, off, !!g.bird]; }
  return out;
}
const now = await run(null), old = await run(CURE), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const d of [12, 15, 16, 20]) check(`the point on the middle of a straw target ${d} m off: a hit`, now.middle[d].hit === 'one', { now: now.middle[d], before: old.middle[d] });
check('the outer target of the three, 5.8 m to the side: a hit', now.outer.hit === 'one', now.outer);
check('25 m off: as before', same(now.far, old.far) && !now.far.hit, now.far);
check('the point clearly beside or over the target: a miss, as before', now.beside.every((x) => !x.hit) && same(now.beside, old.beside), now.beside);
check('a weak draw (a third) falls short', !now.weak.hit, now.weak);
check('the crocodile in the river, 19 to 25 m: the point on it is a hit; without the mark on it a miss, as it was', now.croc.every((x) => x.hit) && !now.crocOld.hit, [now.croc, now.crocOld]);
check('the crocodile: a weak draw and the point beside it miss', !now.crocWeak.hit && !now.crocBeside.hit, [now.crocWeak, now.crocBeside]);
for (const k of ['foe', 'bird', 'beast', 'noRound', 'behindWall']) check(`${k}: the same arrow as before`, same(now[k], old[k]), now[k]);
check('with the cure taken out the check fails (16 and 20 m missed)', !old.middle[16].hit && !old.middle[20].hit, old.middle);
const L = await lands(null), B = await lands([['game/game.js', "a && /bird/.test(a.target || '') ? 'bird' : 'straw'", "'straw'"]]);
check('the round at the wooden bird: the bird counts, a straw man is "Wrong target" and counts nothing', same(L['bird/bird'], [1, 'hit', 'TargetHit obj_wooden_bird']) && same(L['bird/straw'], [0, 'wrong_target', '']) && L['bird/miss'][1] === 'miss', [L['bird/bird'], L['bird/straw'], L['bird/miss']]);
check('every other round: straw, bird, person and miss count as before', Object.keys(L).filter((k) => !/^bird|^set/.test(k)).every((k) => same(L[k], B[k])) && L['ch01/straw'][0] === 1 && L['ch01/bird'][1] === 'wrong_target', Object.keys(L).filter((k) => !/^bird|^set/.test(k)).length);
{ const now = L['set late'], was = (await lands([['game/game.js', '!(a && no < a.hitNo)', 'true']]))['set late'];
  check('an arrow that flew past says "Miss" in its turn, and nothing after a later one has hit; every hit counts', same(now.inTurn, ['miss,hit,miss', 1, 0]) && same(now.late, ['hit,hit', 2, 0]) && same(now.lateHit, ['hit,hit', 2, 0]) && same(now.allPast, ['miss,miss,miss', 0, 0]), now);
  check('with that rule taken out "Miss" stands over the hit again', was.late[0] === 'hit,miss,hit', was.late); }
check('the bird of the contest, 9 m off: the point on its body and on its head hits, 60 cm beside it does not', !!now.ownBird[0].hit && !!now.ownBird[1].hit && !now.ownBird[2].hit, { now: now.ownBird, before: old.ownBird });
check("Drona's bird stays in the tree without its head, the contest's is a new one on a branch at the range", same(L['set down/test'], [true, 1, true]) && same(L['set down/contest'], [false, 'on the branch', true]), [L['set down/test'], L['set down/contest']]);
check('with that rule taken out straw wins the bird round again', B['bird/straw'][0] === 1 && B['bird/bird'][0] === 0, [B['bird/straw'], B['bird/bird']]);
// the people of the school range: everybody keeps his numbered place.  A first play of every mission that sets somebody there, then the same evening twice
const DIR = path.join(import.meta.dirname, '../game/missions'), files = fs.readdirSync(DIR).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))).filter((d) => d.stages);
const COUNTED = [['game/game.js', "let i = 0; while ([...this.npcs.values()].some((n) => !n.gone && n.slot === row + i)) i++; req.slot = row + i;", "const i = k[row]++;"]];
async function stands(cut) {
  const M = await code(cut), T = M.THREE, out = {}, V = (x, z) => new T.Vector3(x, 0, z);
  const world = () => Object.assign(Object.create(M.Game.prototype), { slots: new Map(), npcs: new Map(), rangeDir: V(0, 1), rangePerp: V(-1, 0), places: null, locF0: () => V(0, 0), heroF0: () => V(0, -8), spot: (p) => p, onGround: (p) => p, ground: () => 0 });
  const play = (g, d, tag) => { const put = [], on = (id) => [...g.npcs.values()].filter((n) => n.local === id);
    for (const s of d.stages) for (const a of [...(s.on_enter || []), ...(s.on_exit || [])]) { if (a.do === 'despawn_npc') for (const n of on(a.id)) g.npcs.delete(n.id); if (a.do !== 'spawn_npc' || a.location !== 'loc_school_range') continue;
      const many = Number((/_x(\d+)$/.exec(a.model || '') || [])[1]) || 1; for (let i = 0; i < many; i++) { const req = { location: a.location, model: a.model }, p = g.slotFor(req), id = `${tag}${a.id}${i}`; g.npcs.set(id, { id, local: a.id, slot: req.slot, pos: p, home: p }); put.push(`${s.id}/${a.id}${many > 1 ? i : ''} ${p.x.toFixed(1)},${p.z.toFixed(1)}`); } }
    return put; };
  for (const d of files) { const g = world(), a = play(g, d, 'a'); if (!a.length) continue; for (const id of [...g.npcs.keys()]) g.npcs.delete(id); out[d.id] = { first: a, again: play(g, d, 'b') }; } return out;
}
const P1 = await stands(null), P0 = await stands(COUNTED);
for (const id of Object.keys(P0)) check(`${id}: on a first play everybody stands where he stood`, same(P1[id].first, P0[id].first), P1[id].first);
check('a second play in the same evening: the same places again (before: further off each time)', Object.values(P1).every((q) => same(q.first, q.again)) && !same(P0.side_act_archery_contest.first, P0.side_act_archery_contest.again), { now: P1.side_act_archery_contest.again, before: P0.side_act_archery_contest.again });
// goals that name a drawn thing made of single pieces: those pieces are the marks
{ const M = await code(), T = M.THREE, V = (x, y, z) => new T.Vector3(x, y, z), kinds = {};
  for (const d of files) for (const s of d.stages) for (const o of s.objectives || []) if (o.type === 'hit_targets') { const a = d.stages.flatMap((q) => [...(q.on_enter || []), ...(q.on_exit || [])]).find((x) => x.do === 'spawn_prop' && x.id === o.target);
    const p = o.params || {}, how = p.shot_at ? 'the animal' : p.counter && a && /chariot/.test(a.model) ? 'the warrior shoots' : p.mark_only ? 'counts people' : !a ? (o.target === 'straw_targets' && /school|archery/.test(d.id) ? "the range's straw" : 'straw men before him') : a.model === 'wooden_bird' ? 'the bird' : /drupada_device/.test(a.model) ? 'the device' : M.piecesOf(a.model) ? 'its own pieces' : `drawn (${a.model}), but straw men count`; (kinds[how] ||= []).push(`${d.id}/${o.id}`); }
  console.log(JSON.stringify(kinds, null, 1));
  check('its own pieces: the gourds and the beacons, no other goal', same((kinds['its own pieces'] || []).sort(), ['ch12_deed_herds_of_matsya/torches_up', 'side_w_nishada_boy/show']), kinds['its own pieces']);
  for (const [model, name, n] of [['gourd_target_x3', 'gourds', 3], ['beacon_pile_x3', 'beacons', 3]]) { const root = new T.Group(), look = M.plainProp(model); root.position.set(5, 0, -3); root.add(look); root.updateMatrixWorld(true); const old = [{ id: 'straw_1' }];
    const g = { state: { yaw: 0.4 }, npcs: new Map(), root, straw: old, heroF0: () => V(2, 0, 1), onGround: (p) => p.setY(0), sceneOf: (p) => p.clone().add(root.position) }, x = { pos: V(60, 0, 60), look, model, obj: new T.Group(), pickups: [] }, sys = Object.assign(Object.create(M.MissionWorld.prototype), { g, ways: null });
    sys.setupPieces({ id: 'q', target: 'q', params: { distance_m: 25 } }, x); const far = g.straw.map((s) => Math.hypot(s.pos.x - 2, s.pos.z - 1));
    check(`the ${name}: ${n} marks, 12 to 15 m before him, at the pieces themselves`, g.straw.length === n && far.every((m) => m > 9 && m < 17) && g.straw.every((s, i) => { const [px, up, pz] = M.piecesOf(model)[i], w = root.worldToLocal(look.localToWorld(V(px, up, pz))); return w.distanceTo(s.pos.clone().add(V(0, 1.25, 0))) < 0.01; }) && !g.straw.includes(old[0]), { far: far.map((m) => Math.round(m * 10) / 10) });
    if (name === 'beacons') { const lit = () => look.children.filter((c) => c.name === 'flame').length, a = lit(); g.straw[1].light(); check('the beacons are dark before the arrow, and the one that is hit burns', a === 0 && lit() === 1 && Math.abs(look.children[1].position.x - M.piecesOf(model)[1][0]) < 0.01, [a, lit()]); } sys.clearTargets(); check(`the ${name}: after the round the range has its own targets again`, g.straw === old); }
}
// with the last hit that is asked for the round is over, also with arrows left: his other buttons come back (the scout of ch17 had no Sneak, the
// spearman at the beacons of ch12 no Strike).  One that a small game runs ends by itself, and another goal's end does not touch it
{
  const over = async (cut) => {
    const M = await code(cut), on = {}, g = Object.create(M.Game.prototype), out = {}, bus = { on: (k, f) => (on[k] = on[k] || []).push(f), emit: () => {} }; Object.assign(g, { bus, hub: { bus, hud: {}, log: () => {} }, hud: {}, runner: {}, sys: {}, npcs: new Map() }); try { g.listen(); } catch (e) { out.error = String(e).slice(0, 120); }
    const say = (kind, objectiveId, done = false) => { let ended = false; g.arch = { objectiveId: 'count', left: 2, done }; g.stopArchery = () => { ended = true; }; for (const f of on[kind] || []) try { f({ objectiveId, type: 'hit_targets', state: 'done' }); } catch { /* the other listeners have no world here */ } return ended; };
    return { ...out, hit: say('ObjectiveCompleted', 'count'), stage: say('ObjectiveEnded', 'count'), other: say('ObjectiveCompleted', 'to_ditch'), itself: say('ObjectiveCompleted', 'count', true) };
  };
  const is = await over(null), was = await over([['game/game.js', "for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => { if (this.arch && !this.arch.done", "for (const k of ['ObjectiveEnded']) b.on(k, (e) => { if (this.arch && !this.arch.done"]]);
  check('four are marked and two arrows are left: the round is over', is.hit && is.stage && !is.other && !is.itself, is); check('with the cure taken out the check fails', !was.hit && was.stage, was);
}
// the scout's stage of ch17 as it is in the file, played by the real runner on real distances: the bow comes when he is at the ditch, not with the stage;
// what stands on a phone's screen in each part is asked of the game's own buttons (src/ui/controls.js layout)
{
  const { build } = await import('esbuild'), fs = await import('node:fs'), path = await import('node:path'), os = await import('node:os'), { fileURLToPath, pathToFileURL } = await import('node:url');
  const HERE = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'scout_')), out = path.join(dir, 'o.mjs'), at = (f) => JSON.stringify(path.join(HERE, 'src', f));
  fs.writeFileSync(path.join(dir, 'e.js'), `export { Bus, MissionRunner } from ${at('game/mission.js')}; export { Controls } from ${at('ui/controls.js')};`);
  await build({ entryPoints: [path.join(dir, 'e.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], nodePaths: [path.join(HERE, 'node_modules')], logLevel: 'error', loader: { '.txt': 'text' } });
  const { Bus, MissionRunner, Controls } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
  const buttons = (arch) => {
    const list = { classList: { contains: () => false, toggle() {}, remove() {}, add() {} }, offsetWidth: 0, querySelector: () => null }, u = Object.create(Controls.prototype);
    Object.assign(u, { t: (k) => k, set: null, touch: list, subZone() {}, patraBtn: () => null, placeRound() {}, placeButtons() {}, btn: { more: list }, lastKey: null, h: { ctxNow: arch ? 'bow' : 'foot', game: { arch: arch ? { left: 2 } : null, hud: {}, runner: {} }, weapons: { current: 'fists' }, mount: {}, moves: {}, satchel: { quick: [], count: () => 0 }, social: {}, bow: {}, melee: { foes: () => [] } } });
    try { u.layout('pick_up', null); } catch (e) { if (!u.meaning) return { error: String(e).slice(0, 120) }; } return Object.values(u.meaning);
  };
  const NAME = 'ch17_deed_night_raid_scout', all = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', NAME + '.json'), 'utf8')), places = JSON.parse(fs.readFileSync(path.join(HERE, '../game/world/locations.json'), 'utf8')), P0 = Object.fromEntries((places.locations || places).map((l) => [l.id, { x: (l.offset_m || [0, 0])[0] / 1000, y: (l.offset_m || [0, 0])[1] / 1000 }]));
  const play = (change) => {
    const def = JSON.parse(JSON.stringify(all)); def.start_stage = 'k_caught'; const st = def.stages.find((x) => x.id === 'k_caught'); st.on_enter = []; change(st.objectives); delete def.approaches;
    const bus = new Bus(), flags = new Map(), none = () => {}, any = new Proxy({}, { get: () => none }), DITCH = P0.loc_pandava_camp_ditch; let hero = { x: DITCH.x + 0.129, y: DITCH.y }, bow = null; const seen = {};
    const hub = { bus, flags, hud: any, log: none, lookup: () => null, progress: { chapter: 17, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 }, clock: { hour: 22, day: 1, setHour: none }, inventory: { count: () => 0, give: none, take: none, nishka: () => 0, addNishka: none },
      world: { heroId: 'p_sainik', playerPosition: () => hero, resolveLocation: (id) => P0[id] || null, position: (id) => P0[id] || null, spawnProp: none, despawn: none }, npcs: { spawn: none, setTask: none, position: () => null, isDead: () => false, wasHurtByPlayer: () => false, exists: () => false, despawn: none } };
    const R = new MissionRunner(hub, { [def.id]: def }), m = (p) => Math.round(1000 * Math.hypot(p.x - DITCH.x, p.y - DITCH.y)), tick = (s) => { for (let t = 0; t < s; t += 0.1) R.tick(0.1); };
    // (what the page does with these two: systems.js setupTargets puts the marks 15 m before him where he stands then; game.js ends the round, checked above)
    bus.on('ObjectiveStarted', (e) => { if (e.type === 'hit_targets') { bow = { id: e.objectiveId }; seen.marks = m(hero); } }); bus.on('ObjectiveCompleted', (e) => { if (bow && e.objectiveId === bow.id) bow = null; });
    R.start(def.id); tick(0.5); const line = () => R.tracker.active.filter((o) => o.state === 'active').map((o) => o.def.id).join('+');
    seen.scene = !!bow; bus.emit('ConversationEnded', { conversation: 'c_k_caught' }); const o0 = R.tracker.active.find((o) => o.def.id === 'caught'); if (o0 && o0.state === 'active') { o0.met(); o0.checkDone(); } tick(0.3);
    seen.creep = buttons(!!bow); hero = { ...DITCH, x: DITCH.x + 0.02 }; tick(0.3); seen.ditch = !!bow; seen.goals = line();
    for (let i = 0; i < 4; i++) bus.emit('TargetHit', { target: 'npc_s_padati', entityId: 'straw_t' + i }); tick(0.2); seen.after = buttons(!!bow); seen.then = line(); return seen;
  };
  const now = play(() => {}), was = play((O) => { delete O.find((o) => o.id === 'count').params.after; }), can = (L) => Array.isArray(L) && L.includes('crouch') && L.includes('jump') && L.includes('context') && L.includes('attack');
  check('the scout creeps to the ditch with Sneak, Jump, Take and Strike; no bow yet', !now.scene && can(now.creep), now.creep); check('at the ditch the bow comes, and its marks stand there (30 m)', now.ditch && now.marks <= 30, { m: now.marks, goals: now.goals });
  check('after the fourth mark his buttons are back, and the drain is next', can(now.after) && now.then === 'drain_k_caught', { after: now.after, then: now.then }); check('without "after" the bow came with the scene, 129 m off, and he had no Sneak', was.scene && was.marks > 100 && !can(was.creep), { m: was.marks, creep: was.creep });
  // every other bow goal of the story without a small game of its own is the first of its stage, waits for the one before it, or is the warrior's
  const loose = []; for (const f of fs.readdirSync(path.join(HERE, '../game/missions')).filter((x) => x.endsWith('.json'))) { const d = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', f), 'utf8')); for (const q of d.stages) (q.objectives || []).forEach((o, i, O) => { const c = (o.params || {}).counter; if (o.type === 'hit_targets' && !o.minigame && i > 0 && !(o.params || {}).after && !(c && O.some((x) => (x.params || {}).warrior_hits_counter === c))) loose.push(`${d.id} ${o.id}`); }); }
  check('no other bow goal comes before its turn', !loose.length, loose);
}
// the riders who come up after the last fire stand 20 m off, not beside him, from the first arrow on; the men of any other goal stay
{ const M = await code(), T = M.THREE, V = (x, y, z) => new T.Vector3(x, y, z), def = files.find((d) => d.id === 'ch12_deed_herds_of_matsya').stages.find((s) => s.id === 'stampede').objectives;
  const man = (x, z) => ({ pos: V(x, 0, z), home: V(x, 0, z), obj: new T.Group() }), men = [man(1, 1), man(-2, 0), man(0, 2), man(40, 0)], hero = V(0, 0, 0), run = (state) => { men.forEach((m, i) => { m.pos.set([1, -2, 0, 40][i], 0, [1, 0, 2, 0][i]); });
    const active = def.map((d) => ({ def: d, state: (d.params || {}).after ? state : 'active' })), g = { heroF0: () => hero.clone(), runner: { tracker: { active } }, free: (p) => p, onGround: (p) => p.setY(0) }, sys = Object.assign(Object.create(M.MissionWorld.prototype), { g, ways: null, defeatEntities: () => men, isProp: () => false });
    sys.standOff(def[0], V(0, 0, 12)); return men.map((m) => Math.round(Math.hypot(m.pos.x, m.pos.z) * 10) / 10); };
  const far = run('waiting'), side = men.slice(0, 3).map((m) => Math.round(Math.abs(Math.atan2(m.pos.x, m.pos.z)) * 57.3)), apart = Math.min(...[[0, 1], [0, 2], [1, 2]].map(([a, b]) => men[a].pos.distanceTo(men[b].pos)));
  check('the riders wait 18 to 25 m off, 55 to 85 degrees beside the beacons, each on his own ground; who is far already stays', far.slice(0, 3).every((m) => m >= 18 && m <= 25) && far[3] === 40 && side.every((a) => a >= 55 && a <= 85) && apart > 1.5, { far, side, apart });
  check('once their goal has begun nobody is moved', same(run('active'), [1.4, 2, 2, 40]), run('active')); }
console.log(bad ? `FAILED: ${bad} of ${n}` : `ALL PASS: ${n}`); process.exit(bad ? 1 : 0);
