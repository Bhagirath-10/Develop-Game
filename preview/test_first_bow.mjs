// The first arrows of the game (ch01_school_of_arms, "practice"), without a browser: the game's own aim and flight.
// Who holds the point on the middle of a straw target up to 20 m off hits it; farther off, beside it, at a foe, at a beast and at the
// wooden bird the arrow flies as it always did; a weak draw falls short; the arc on the screen is that same flight.
//   node preview/test_first_bow.mjs
import { code } from './doc21_world.mjs';
let bad = 0, n = 0; const check = (name, ok, info) => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info === undefined ? '' : ' ' + JSON.stringify(info)}`); };
const CURE = [['game/game.js', "this.arch && this.aimedAt && this.aimedAt.kind === 'straw'", "false && this.aimedAt && this.aimedAt.kind === 'straw'"]];

// he stands at 0, 0 and looks along +z; the camera of the drawn bow 2.6 m behind his right shoulder
function world(M, target, { arch = true, wall = null } = {}) {
  const T = M.THREE, V = (x, y, z) => new T.Vector3(x, y, z), g = Object.create(M.Game.prototype), root = new T.Group();
  const mesh = wall === null ? [] : [new T.Mesh(new T.BoxGeometry(4, 6, 0.2), new T.MeshBasicMaterial())]; if (mesh[0]) { mesh[0].position.set(0, 1, wall); mesh[0].updateMatrixWorld(true); }
  Object.assign(g, { root, camera: { position: V(-0.6, 1.9, -2.6) }, state: { pos: V(0, 0, 0), yaw: 0, camYaw: 0, camPitch: 0 }, arch: arch ? { left: 5 } : null, aimOverride: null });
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
  r.foe = at({ kind: 'npc', radius: 0.28, centre: V(0, 1.45, 15) }); r.bird = at({ kind: 'bird', radius: 0.18, centre: V(0, 3, 15) }); r.beast = at({ ...straw(15), id: 'shot_at_0' }); r.noRound = at(straw(15), undefined, { arch: false }); r.behindWall = at(straw(15), undefined, { wall: 8 });
  return r;
}
const now = await run(null), old = await run(CURE), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const d of [12, 15, 16, 20]) check(`the point on the middle of a straw target ${d} m off: a hit`, now.middle[d].hit === 'one', { now: now.middle[d], before: old.middle[d] });
check('the outer target of the three, 5.8 m to the side: a hit', now.outer.hit === 'one', now.outer);
check('25 m off: as before', same(now.far, old.far) && !now.far.hit, now.far);
check('the point clearly beside or over the target: a miss, as before', now.beside.every((x) => !x.hit) && same(now.beside, old.beside), now.beside);
check('a weak draw (a third) falls short', !now.weak.hit, now.weak);
for (const k of ['foe', 'bird', 'beast', 'noRound', 'behindWall']) check(`${k}: the same arrow as before`, same(now[k], old[k]), now[k]);
check('with the cure taken out the check fails (16 and 20 m missed)', !old.middle[16].hit && !old.middle[20].hit, old.middle);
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
console.log(bad ? `FAILED: ${bad} of ${n}` : `ALL PASS: ${n}`); process.exit(bad ? 1 : 0);
