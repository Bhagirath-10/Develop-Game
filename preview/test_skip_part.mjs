// "Skip this part" after the hero's own death (src/game/mission.js skip, src/game/skipped.js), without a browser, on the real
// mission files with the places of the map: in every mission that offers Skip after two fails, in every stage, with a fight or
// without, he dies twice and skips.  Then he is alive, the clocks have time left, the men who felled him are gone, whoever the parts
// to come need is still there, the next part begins and does not end in a fail.  And what stays without Skip: every other
// fail of the whole mission, a great choice, a stage that ends the mission.        node preview/test_skip_part.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'skip_')), out = path.join(dir, 'o.mjs'), J = (f) => JSON.stringify(path.join(HERE, 'src/game', f)), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
fs.writeFileSync(path.join(dir, 'e.js'), `export * from ${J('mission.js')}; export { Beside } from ${J('beside.js')}; export { partSkipped, keepFood, fateOf, against, endOf, eaten } from ${J('skipped.js')}; export { onlyOnce, Leavers } from ${J('comings.js')}; export { Satchel } from ${J('player/satchel.js')}; export * as THREE from 'three';`);
await build({ entryPoints: [path.join(dir, 'e.js')], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.txt': 'text', '.glsl': 'text' } });
const M = await import(pathToFileURL(out)), { THREE } = M; fs.rmSync(dir, { recursive: true, force: true });
let bad = 0; const check = (ok, name, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${got === undefined || (ok && Array.isArray(got)) ? '' : '  ' + (Array.isArray(got) ? got.length + '\n        ' + got.slice(0, 40).join('\n        ') : got)}`); };

const LOC = new Map(read('world/locations.json').locations.map((l) => [l.id, l])), POI = new Map();
for (const r of read('world/regions.json').regions) for (const p of [...(r.poi || []), ...(r.settlements || [])]) POI.set(p.id, { x: p.pos_km[0], y: p.pos_km[1] });
const place = (id, n = 0) => { const l = LOC.get(id); if (!l || n > 6) return POI.get(id) || null; const a = l.at || {}, own = l.pos_km ? { x: l.pos_km[0], y: l.pos_km[1] } : place(a.location ?? a.poi ?? a.settlement, n + 1), o = l.offset_m || [0, 0]; return own && { x: own.x + o[0] / 1000, y: own.y + o[1] / 1000 }; };
const V = (k) => new THREE.Vector3(k.x * 1000, 0, -k.y * 1000), km = (v) => ({ x: v.x / 1000, y: -v.z / 1000 }), none = () => {}, P = (o, k) => (o.params || {})[k], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function world(def) {
  const bus = new M.Bus(), hero = new THREE.Vector3(), npcs = new Map(), props = new Map(), bag = new Map(); let id = 0;
  const make = (list, r, at) => { const e = 'e' + (++id); list.set(e, { id: e, localId: r.localId, npcId: r.npcId, model: r.model, pos: V(at), home: V(at), task: r.task || null, hp: 100, obj: { position: new THREE.Vector3(), rotation: { z: 0 } } }); return e; };
  const hub = { bus, flags: new Map(), hud: new Proxy({}, { get: () => none }), log: none, lookup: () => null, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock: { hour: 9, day: 1, setHour: none, restDay() { this.day++; } }, inventory: { count: (i) => bag.get(i) || 0, give: (i, n) => bag.set(i, (bag.get(i) || 0) + n), take: (i, n) => bag.set(i, Math.max(0, (bag.get(i) || 0) - n)), nishka: () => 99, addNishka: none },
    world: { heroId: 'p_sainik', playerPosition: () => km(hero), resolveLocation: (l) => place(l), position: (l) => { const x = npcs.get(l) || props.get(l); return x ? km(x.pos) : place(l); }, spawnProp: (model, at, r) => make(props, { ...r, model }, at), despawn: (e) => props.delete(e) },
    npcs: { spawn: (r) => { M.onlyOnce(g, r, V(r.position)); return make(npcs, r, r.position); }, setTask: (e, task) => { const n = npcs.get(e); if (n) { if (n.down && !n.dead) n.down = false; n.task = task; } }, position: (e) => { const n = npcs.get(e); return n ? km(n.pos) : null; }, isDead: (e) => !!(npcs.get(e) || {}).dead, isDown: (e) => !!(npcs.get(e) || {}).down, wasHurtByPlayer: () => false, exists: (e) => npcs.has(e), despawn: (e) => npcs.delete(e), perform: none } };
  const runner = new M.MissionRunner(hub, { [def.id]: def }), satchel = new M.Satchel({ game: { hub }, mount: {}, sound: none, say: none });
  const g = { bus, runner, npcs, props, hub, heroHp: 100, state: { yaw: 0.7, pos: hero }, c: { heroControls: { mount: {}, satchel, fell: { ownK: 0 }, tactics: { release: none } } }, world: { heightAt: () => 4 }, ground: () => 4, heroF0: () => hero.clone(), sceneOf: (v) => v.clone(), onGround: (v) => v, free: (v) => v.clone(), flash: none, placeHero: (p) => hero.copy(p), f0ToKm: km, kmToF0: V, despawnNpc: (e) => npcs.delete(e) };
  g.leavers = new M.Leavers(g); const sys = g.sys = { g, moveThing: (x, to) => { x.pos.copy(to); }, startAt: (l) => { hero.copy(V(place(l))); }, entities: (t) => (runner.ctx ? runner.ctx.entitiesFor(t).map((e) => npcs.get(e.entityId) || props.get(e.entityId)).filter(Boolean) : []) }; g.beside = sys.beside = new M.Beside(g);
  bus.on('MissionSkipped', (e) => { g.heroHp = 100; M.partSkipped(sys, e.stageId); }); M.keepFood(sys);
  return { bus, hero, npcs, props, runner, g, sys, bag, satchel };
}
const nexts = (s) => (typeof s.next === 'string' ? [s.next] : (Array.isArray(s.next) ? s.next : s.branches || []).map((b) => b.goto)).filter((x) => x && x !== 'pass' && x !== 'fail');
function wayTo(def, id) { const from = new Map([[def.start_stage, null]]), q = [def.start_stage]; while (q.length) { const s = q.shift(); for (const n of nexts(def.stages.find((x) => x.id === s) || {})) if (!from.has(n)) { from.set(n, s); q.push(n); } } if (!from.has(id)) return null; const w = []; for (let k = id; k; k = from.get(k)) w.unshift(k); return w; }
const fights = (s) => (s.objectives || []).some((o) => /^(defeat|survive|defend)$/.test(o.type) || P(o, 'attackers') || P(o, 'threat')) || (s.on_enter || []).some((a) => a.do === 'set_npc_task' && a.task === 'fight_player');
const great = (s) => s.next === 'fail' || (s.objectives || []).some((o) => o.type === 'choose' && (P(o, 'cannot_skip') || P(o, 'great_choice')));
const QUIET = /^(play_|fade|wait|perform|set_time|show_|hud|camera)/;

// he stands where the goals of the stage are done, and who goes with him too
function stand(W, s) { const R = W.runner; let at = null; for (const o of s.objectives || []) { const p = o.location && place(o.location); if (p) at = p; } if (!at) return; const to = V(at);
  for (const e of R.ctx.cleanup) { const x = W.npcs.get(e.entityId) || W.props.get(e.entityId); if (x && (x.task === 'follow_player' || (s.objectives || []).some((o) => /^(escort|drive_chariot|deliver)$/.test(o.type) && [o.target, P(o, 'passenger'), P(o, 'group')].flat().some((t) => t && (t === e.localId || t === e.npcId))))) x.pos.copy(to); } W.hero.copy(to); }
// the way to a stage, each one on it done (from: he stands in it)
function go(W, way, from = null) { const R = W.runner; for (const id of way.slice(from ? way.indexOf(from) + 1 : 1)) { const s = R.ctx.stage; stand(W, s); for (const o of s.objectives || []) if (!o.optional) for (const x of W.sys.entities(o.type === 'defeat' ? o.target : null)) if (o.target && W.npcs.has(x.id)) { x.down = true; x.task = null; } R.tracker.stop(); for (const a of s.on_exit || []) R.queue.start([a], R.ctx); R.enterStage(id); } }
const start = (m, W, way) => { W.hero.copy(V(place((m.trigger || {}).location) || place((m.giver || {}).location) || { x: 0, y: 0 })); W.runner.start(m.id); go(W, way); };
const die = (W) => { const R = W.runner; W.g.heroHp = 0; if ((R.ctx.def.global_fail || []).some((f) => f.when.type === 'player_dead')) { W.bus.emit('PlayerDied', {}); R.tick(0.1); } else R.failMission('player_down', 'x', false); W.g.c.heroControls.fell.ownK = 1; };

const eat = (W, id = 'item_apupa', n = 1) => { for (let i = 0; i < n; i++) { W.satchel.eating = null; W.satchel.use(id); } };

const all = fs.readdirSync(path.join(GAME, 'missions')).filter((f) => f.endsWith('.json')).sort().map((f) => read('missions/' + f)), L = all.filter((m) => m.retry && m.retry.skip_after_fails === 2);
const res = { stages: 0, fights: 0, offered: 0, great: 0, first: [], not: [], dead: [], lost: [], foes: [], needed: [], far: [], mates: [], food: [], down: 0, calm: 0, stay: 0, gone: 0 };
for (const m of L) {
  const def = { ...m, dialogue: m.dialogue, stages: m.stages.map((s) => ({ ...s, on_enter: (s.on_enter || []).filter((a) => !QUIET.test(a.do)), on_exit: (s.on_exit || []).filter((a) => !QUIET.test(a.do)) })) };
  for (const s of m.stages) {
    const way = wayTo(def, s.id), at = `${m.id}/${s.id}`; if (!way) continue; res.stages++; if (fights(s)) res.fights++;
    const W = world(def), R = W.runner; W.bag.set('item_apupa', 2); W.bag.set('item_water_skin', 1); start(m, W, way); if (R.state !== 'stage') { res.lost.push(`${at}: lost on the way there: ${R.lastResult && R.lastResult.failId}`); continue; }
    eat(W); eat(W, 'item_water_skin', 2); die(W); if (R.state !== 'failed' || R.canSkip) { res.first.push(`${at}: ${R.state}, Skip ${R.canSkip}`); continue; }
    const cp = R.ctx.checkpointStage; R.retry(); go(W, way, cp);
    // the second time he is somewhere on the way, his bread is eaten and every clock has run out
    const own = JSON.stringify(m.global_fail || []); for (const [n, t] of R.ctx.timers) if (t.running && !own.includes(`"${n}"`)) { t.left = 0; t.running = false; } eat(W, 'item_apupa', 2); eat(W, 'item_water_skin', 4); const from = W.hero.clone();
    die(W); if (great(s)) { res.great++; if (R.canSkip) res.not.push(`${at}: Skip over a great choice`); continue; }
    if (!R.canSkip) { res.not.push(at); continue; } res.offered++;
    const c = R.ctx, foes = c.cleanup.filter((e) => { const x = W.npcs.get(e.entityId); return x && !e.past && (x.task === 'fight_player' || M.against(c.stage).some((t) => c.matches(t, e.entityId, e.npcId, null))); }).map((e) => [e, W.npcs.get(e.entityId), M.fateOf(c, c.stage, e)]);
    R.skip(); for (const [e, x, f] of foes) { const n = W.npcs.get(e.entityId); if (f === 'gone' && n) res.foes.push(`${at}: ${e.localId} is still there`); if (f === 'calm' && n && n.task === 'fight_player' && !(R.ctx && R.ctx.stage.on_enter || []).some((a) => a.do === 'set_npc_task')) res.foes.push(`${at}: ${e.localId} fights on`); res[f === 'stays' ? 'stay' : f]++; void x; }
    if (W.g.heroHp !== 100 || W.g.c.heroControls.fell.ownK > 1e-3 || (R.ctx && (R.ctx.playerDead || R.ctx.lying))) res.dead.push(at);
    const eats = JSON.stringify(m).includes('item_apupa'); if (!eats && W.bag.get('item_apupa') !== 2) res.food.push(`${at}: ${W.bag.get('item_apupa')}`); if (W.satchel.waterUses !== 5) res.food.push(`${at}: water`);
    const end = M.endOf(s), p = end && place(end.id); if (p && W.hero.distanceTo(from) < 0.01 && dist(W.hero, V(p)) > end.r + 25.1 && !(R.ctx && R.ctx.stage.objectives || []).some((o) => P(o, 'start_at'))) res.far.push(`${at}: ${Math.round(dist(W.hero, V(p)))} m from ${end.id}`);
    for (let t = 0; t < 30 && (R.state === 'stage' || R.state === 'failed'); t++) { R.tick(0.1); if (R.state === 'failed') break; }
    if (R.state === 'failed') { res.lost.push(`${at}: ${R.lastResult.failId} in ${R.lastResult.stage}`); continue; }
    if (R.ctx && R.ctx.stageId === s.id && R.ending) continue; if (R.ctx && R.ctx.stageId === s.id) { res.lost.push(`${at}: goes on nowhere`); continue; } if (!R.ctx) continue;          // (passed)
    // whom the next part needs is there, on his feet if he is there on his feet without a skip
    const now = R.ctx.stage, U = world(def); start(m, U, way); go(U, [s.id, now.id], s.id); if (!U.runner.ctx) continue;
    const has = (X, t) => X.runner.ctx.entitiesFor(t).filter((e) => { const x = X.npcs.get(e.entityId) || X.props.get(e.entityId); return x && !x.dead && !x.down; }).length;
    for (const o of now.objectives || []) for (const t of [o.target, P(o, 'passenger'), P(o, 'group'), P(o, 'walkers')].flat()) if (typeof t === 'string' && !/^(item|loc)_/.test(t) && has(U, t) && !has(W, t)) res.needed.push(`${at}: ${now.id} needs ${t}`);
    // who went with him is beside him (one who sets out with him only now catches up by himself: ways.js rejoin)
    for (const e of R.ctx.cleanup) { const x = W.npcs.get(e.entityId); if (x && x.task === 'follow_player' && dist(x.pos, W.hero) > 60 && !def.stages.some((q) => !way.includes(q.id) && (q.on_enter || []).includes(e.lastTaskAction)) && !(now.on_enter || []).some((a) => a.id === e.localId || a.id === e.npcId) && !(now.objectives || []).some((o) => P(o, 'start_at'))) res.mates.push(`${at}: ${e.localId} ${Math.round(dist(x.pos, W.hero))} m`); }
  }
}
console.log(`${L.length} missions with Skip after two fails, ${res.stages} stages, ${res.fights} of them with a fight, ${res.offered} skipped after two deaths; their men: ${res.gone} gone, ${res.down} lie beaten, ${res.calm} let him be, ${res.stay} wait for a later part`);
check(L.length > 150 && res.fights > 200 && res.offered > 1500, 'there is something to look at');
check(!res.first.length, 'after the first death there is no Skip', res.first); check(!res.not.length, 'after the second there is, but not over a great choice', res.not);
check(!res.dead.length, 'he is alive with full life, and on his feet', res.dead); check(!res.food.length, 'the food he had at the checkpoint is in his bag', res.food);
check(!res.foes.length, 'the men of the skipped part are gone or let him be', res.foes); check(!res.lost.length, 'the next part begins, and is not lost in its first three seconds', res.lost);
check(!res.needed.length, 'whom the next part needs is there', res.needed); check(!res.far.length, 'he stands at the end of the skipped part', res.far); check(!res.mates.length, 'who goes with him is beside him', res.mates);

// every other fail of the whole mission stays without Skip, however often it comes
{ const kinds = new Map(), wrong = []; const kind = (w) => (w.type === 'any' || w.type === 'all' ? `${w.type}(${[...new Set((w.of || []).map(kind))].join(', ')})` : w.type);
  for (const m of L) for (const f of m.global_fail || []) { const k = kind(f.when), own = k === 'player_dead'; kinds.set(k, (kinds.get(k) || 0) + 1);
    const def = { ...m, stages: m.stages.map((s) => ({ ...s, on_enter: [], on_exit: [], fail: [] })), global_fail: [{ ...f, warn_first: null }] }, W = world(def), R = W.runner; W.hero.set(0, 0, 0); R.start(m.id); if (great(R.ctx.stage)) continue;
    for (let i = 0; i < 3; i++) { const ev = M.CONDITIONS[f.when.type]; M.CONDITIONS[f.when.type] = () => true; try { R.tick(0.1); } finally { M.CONDITIONS[f.when.type] = ev; } if (R.state !== 'failed') { wrong.push(`${m.id} ${f.id}: ${R.state}`); break; } if (i === 2 && R.canSkip !== own) wrong.push(`${m.id} ${f.id} (${k}): Skip ${R.canSkip}`); R.retry(); } }
  check(!wrong.length, 'only his own death counts, of all the fails of a whole mission', wrong); console.log('        ' + [...kinds].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ')); }
check(/failMission\('player_down', [^)]*\), false\)/.test(fs.readFileSync(path.join(HERE, 'src/game/player/tactics.js'), 'utf8')), 'his death in a mission without a rule for it counts too (tactics.js getUp)');
// What he ate comes back with a Retry too, however often he dies; what he sold or gave away does not, and nothing makes it more than he came with
{ const m = L.find((x) => x.stages.length > 3 && x.stages[1].checkpoint && !great(x.stages[1]) && !/item_(apupa|saktu|honey|herb_paste|water_skin)/.test(JSON.stringify(x)) && typeof x.stages[0].next === 'string' && !x.stages[1].on_enter?.some((a) => QUIET.test(a.do))), A = 'item_apupa';
  const def = { ...m, retry: { ...m.retry, from: 'checkpoint' }, stages: m.stages.map((s, i) => ({ ...s, checkpoint: i === 1, on_enter: [], on_exit: [] })) }, way = [m.stages[0].id, m.stages[1].id], has = (W) => `${W.bag.get(A) || 0} cakes, ${W.satchel.waterUses} draughts`;
  const at = (n = 3) => { const W = world(def); W.bag.set(A, n); W.bag.set('item_water_skin', 1); start(def, W, way); return W; }, lose = (W, how = 'retry') => { die(W); return W.runner[how](); };
  console.log(`his food, in ${m.id}, checkpoint ${way[1]}`); let W = at(), seen = [];
  for (let i = 0; i < 4; i++) { eat(W, A, 3); eat(W, 'item_water_skin', 4); if (!lose(W) || W.runner.ctx.stageId !== way[1]) seen.push('no Retry'); seen.push(has(W)); } check(seen.every((x) => x === '3 cakes, 5 draughts') && seen.length === 4, 'eaten, and died: a Retry gives it back, four times', seen.join(' / '));
  W = at(); W.satchel.take(A, 2); lose(W); check(W.bag.get(A) === 1, 'sold or given away, and died: a Retry does not give it back', has(W)); eat(W); W.satchel.take(A, 0); lose(W); check(W.bag.get(A) === 1, 'then the last one eaten: that one comes back', has(W));
  W = at(); W.satchel.take(A, 2); lose(W); W.satchel.take(A, 1); die(W); W.runner.skip(); check(W.bag.get(A) === 0, 'sold or given away, and the part skipped: it does not come back', has(W));
  W = at(); W.satchel.give(A, 2); eat(W, A, 5); lose(W); check(W.bag.get(A) === 3, 'more got on the way and all of it eaten: he has what he came with', has(W));
  W = at(); W.satchel.give(A, 2); eat(W, A, 1); lose(W); check(W.bag.get(A) === 4, 'more got on the way, one eaten: none is added', has(W));
  W = world(def); W.bag.set(A, 3); W.bag.set('item_water_skin', 1); start(def, W, [way[0]]); eat(W, A, 1); go(W, way, way[0]); eat(W, A, 1); lose(W); const cp = W.bag.get(A); eat(W, A, 1); lose(W, 'restart'); check(cp === 2 && W.bag.get(A) === 3 && W.runner.ctx.stageId === way[0], 'from the checkpoint: what he had there; Restart: what he had as it began', `${cp}, ${W.bag.get(A)}`);
  W.satchel.take(A, 1); eat(W, A, 1); lose(W); check(W.bag.get(A) === 2, 'after the Restart one sold and one eaten: the eaten one is back', has(W));
  const own = { ...def, stages: def.stages.map((s, i) => (i ? s : { ...s, on_exit: [{ do: 'take_item', item: A, amount: 1 }] })) }; W = world(own); W.bag.set(A, 3); start(own, W, way); eat(W, A, 1); lose(W); check(W.bag.get(A) === 2, 'food the mission itself names: the count of its checkpoint, not added twice', has(W)); }
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
