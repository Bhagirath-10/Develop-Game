// After Retry, Skip or a loaded game whoever goes with the player stands beside him (src/game/beside.js), at EVERY checkpoint of
// every mission, with the places of the map and without a browser; everybody else is where the mission puts him, and in a
// run without a fail nobody is moved.  Then the same without the rule: it must fail.  And on the real ground, with the
// page's own search for a free spot (main.js freeSpot, wallAhead): in the towns, camps and banks of the land, and in the
// heart of Hastinapura when its tiles are at hand (TILES=site/assets/tiles).        node preview/test_beside.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
import { realTiles, worldOf, clearGround } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'beside_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs'), J = (f) => JSON.stringify(path.join(HERE, 'src/game', f));
const S = (f) => JSON.stringify(path.join(HERE, 'src', f)), main = fs.readFileSync(path.join(HERE, 'src/main.js'), 'utf8'), cut = (x, y) => { const i = main.indexOf(x), j = main.indexOf(y, i); if (i < 0 || j < 0) throw new Error('main.js has changed: ' + (i < 0 ? x : y)); return main.slice(i, j); };
const parts = `import * as THREE from 'three'; import { collidersNear } from ${J('near_walls.js')}; import { landRoom } from ${J('ways_land.js')}; export function near({ world, land = null, solid = null, state = null, game = null }) { const STEP_UP = 0.65, ray = new THREE.Raycaster(); ray.firstHitOnly = true;
${cut('function solidsNear(p) {', '// floating origin\nfunction recentre')}
${cut('function clearAround(q, room) {', '// ---------------------------------------------------------------- input')}
return { wallAhead, freeSpot, openFloor, inHall }; }`;
const page = path.join(dir, 'main_parts.js'); fs.writeFileSync(page, parts);
fs.writeFileSync(entry, `export * from ${J('mission.js')}; export { Beside, PLACES } from ${J('beside.js')}; export { roleOf } from ${J('acting_rules.js')}; export { cpToJson, cpFromJson } from ${S('ui/saves.js')}; export { onlyOnce, oneMan, Leavers } from ${J('comings.js')}; export * as THREE from 'three'; export { near } from ${JSON.stringify(page)}; export { Game } from ${J('game.js')}; export { World } from ${S('world.js')}; export { LandTowns } from ${S('land/towns.js')};
  export { makeSpec } from ${S('land/spec.js')}; export { LandFn } from ${S('land/height.js')}; export { LandWalls } from ${J('ways_land.js')}; export { openPalace } from ${S('render/doorways.js')}; export { positions } from ${S('render/bvh.js')}; export { openNow } from ${S('land/open_ground.js')};
  export { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'; export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; export { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';`);
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.txt': 'text', '.glsl': 'text' } });
const M = await import(pathToFileURL(out)), { Bus, MissionRunner, Beside, THREE } = M; fs.rmSync(dir, { recursive: true, force: true });

const LOC = new Map(JSON.parse(fs.readFileSync(path.join(HERE, '../game/world/locations.json'), 'utf8')).locations.map((l) => [l.id, l])), POI = new Map();
for (const r of JSON.parse(fs.readFileSync(path.join(HERE, '../game/world/regions.json'), 'utf8')).regions) for (const p of [...(r.poi || []), ...(r.settlements || [])]) POI.set(p.id, { x: p.pos_km[0], y: p.pos_km[1] });
const place = (id, n = 0) => { const l = LOC.get(id); if (!l || n > 6) return POI.get(id) || null; const a = l.at || {}, own = l.pos_km ? { x: l.pos_km[0], y: l.pos_km[1] } : place(a.location ?? a.poi ?? a.settlement, n + 1), o = l.offset_m || [0, 0]; return own && { x: own.x + o[0] / 1000, y: own.y + o[1] / 1000 }; };
const V = (k) => new THREE.Vector3(k.x * 1000, 0, -k.y * 1000), km = (v) => ({ x: v.x / 1000, y: -v.z / 1000 }), none = () => {};

function world(def, rule, G = null) {
  const bus = new Bus(), hero = new THREE.Vector3(), npcs = new Map(), props = new Map(); let id = 0;
  const make = (list, r, at) => { const e = 'e' + (++id); list.set(e, { id: e, localId: r.localId, npcId: r.npcId, model: r.model, pos: V(at), home: V(at), task: r.task || null, obj: { position: new THREE.Vector3() } }); return e; };
  const hub = { bus, flags: new Map(), hud: new Proxy({}, { get: () => none }), log: none, lookup: () => null, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock: { hour: 9, day: 1, setHour: none }, inventory: { count: () => 9, give: none, take: none, nishka: () => 99, addNishka: none },
    world: { heroId: 'p_sainik', playerPosition: () => km(hero), resolveLocation: (l) => place(l), position: (l) => { const x = npcs.get(l) || props.get(l); return x ? km(x.pos) : place(l); }, spawnProp: (model, at, r) => make(props, { ...r, model }, at), despawn: (e) => props.delete(e) },
    npcs: { spawn: (r) => { M.onlyOnce(g, r, V(r.position)); return make(npcs, r, r.position); },          // (nobody exists twice, as in the page)
      setTask: (e, task) => { const n = npcs.get(e); if (n) n.task = task; }, position: (e) => { const n = npcs.get(e); return n ? km(n.pos) : null; }, isDead: () => false, wasHurtByPlayer: () => false, exists: (e) => npcs.has(e), despawn: (e) => npcs.delete(e) } };
  const runner = new MissionRunner(hub, { [def.id]: def }), g = G ? G.game({ bus, runner, npcs, props, hero }) : { bus, runner, npcs, props, state: { yaw: 0.7 }, c: {}, world: { heightAt: () => 4 }, ground: () => 4, heroF0: () => hero.clone(), sceneOf: (v) => v.clone(), onGround: (v) => v, free: (v) => v.clone() }; g.despawnNpc = (e) => npcs.delete(e); g.state = g.state || {}; g.state.pos = hero; g.f0ToKm = g.f0ToKm || km; g.kmToF0 = g.kmToF0 || V; g.leavers = new M.Leavers(g); g.sys = { moveThing: (x, to) => { x.pos.copy(to); } };
  return { bus, hero, npcs, props, runner, g, beside: rule ? new Beside(g) : null };
}
// the stages on the shortest way to one stage
const nexts = (s) => (typeof s.next === 'string' ? [s.next] : (Array.isArray(s.next) ? s.next : s.branches || []).map((b) => b.goto)).filter((x) => x && x !== 'pass' && x !== 'fail');
function wayTo(def, id) { const from = new Map([[def.start_stage, null]]), q = [def.start_stage]; while (q.length) { const s = q.shift(); for (const n of nexts(def.stages.find((x) => x.id === s) || {})) if (!from.has(n)) { from.set(n, s); q.push(n); } } if (!from.has(id)) return null; const w = []; for (let k = id; k; k = from.get(k)) w.unshift(k); return w; }

function look(rule, G = null) {
  const D = path.join(HERE, '../game/missions'), res = { checkpoints: 0, with: 0, people: 0, far: [], moved: [], lines: 0, unsaid: [], free: 0, together: [] };
  for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json')) {
    const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), talks = new Map((m.dialogue || []).map((c) => [c.id, c]));
    // (what is said and shown is left out: only who is there and what he does)
    const def = { ...m, global_fail: [], approaches: undefined, stages: m.stages.map((s) => ({ ...s, fail: [], on_exit: (s.on_exit || []).filter((a) => /spawn|npc_task/.test(a.do)), on_enter: (s.on_enter || []).filter((a) => /spawn|npc_task/.test(a.do)) })) };
    for (const st of m.stages) {
      if (!st.checkpoint || st.id === m.start_stage) continue; const way = wayTo(def, st.id); if (!way) continue; res.checkpoints++;
      const W = world(def, rule, G), R = W.runner, at = `${m.id}/${st.id}`; R.start(m.id); let here = place((m.trigger || {}).location) || place((m.giver || {}).location), prev = null;
      for (const id of way.slice(1)) {
        const s = def.stages.find((x) => x.id === prev || (!prev && x.id === m.start_stage)); R.tracker.stop(); for (const a of s.on_exit) R.queue.start([a], R.ctx);
        for (const l of [...s.on_enter.map((a) => a.location), ...s.objectives.map((o) => o.location)]) { const p = l && place(l); if (p) here = p; } if (here) W.hero.copy(G ? G.stand(here) : V(here)); prev = id; R.enterStage(id);
      }
      if (W.beside && W.beside.count) res.free++;
      // who is with him: his last task before the checkpoint, or the last goal before it was to bring him here
      const cp = R.cp; if (!cp || cp.stageId !== st.id) continue; const last = def.stages.find((s) => s.id === way[way.length - 2]).objectives.filter((o) => !o.optional).pop(), lp = (last && last.params) || {};
      const mates = cp.entities.filter((e) => { const t = e.lastTaskAction ? e.lastTaskAction.task : e.spawnAction.task; return t === 'follow_player' || (last && ((last.type === 'escort' && [last.target, ...(lp.group || [])].some((x) => x && (x === e.localId || x === e.npcId))) || (/^(escort|drive_chariot)$/.test(last.type) && [lp.passenger].flat().some((x) => x && (x === e.localId || x === e.npcId))) || (last.type === 'drive_chariot' && last.target === e.localId && st.objectives.some((o) => !o.optional && o.target === e.localId && !/^(drive_chariot|race)$/.test(o.type)))) && (!t || t === 'idle' || (t === 'walk_to' && last.location && e.lastTaskAction.location === last.location))); }).map((e) => e.localId);
      // at the start of the stage, before its own actions
      const hold = def.stages.find((s) => s.id === st.id), own = hold.on_enter; hold.on_enter = []; R.failMission('t', 't', false); R.retry(); hold.on_enter = own;
      const all = [...W.npcs.values(), ...W.props.values()], pos = []; if (mates.length) res.with++;
      for (const x of all) { const d = x.pos.distanceTo(W.hero); if (mates.includes(x.localId)) { res.people++; const big = /chariot|cart|wagon|elephant|horse|cattle|herd|_x\d+$/.test(x.model || ''); if (d > (big ? 8 : 6)) res.far.push(`${at}: ${x.localId} ${Math.round(d)} m`); else pos.push([x.localId, x.pos]); } else if (x.pos.distanceTo(x.home) > 0.01) res.moved.push(`${at}: ${x.localId}`); }
      if (rule) for (let i = 0; i < pos.length; i++) for (let j = 0; j < i; j++) if (pos[i][1].distanceTo(pos[j][1]) < 1) res.together.push(`${at}: ${pos[i][0]} and ${pos[j][0]}`);
      if (G) { G.judge(W, at, all.filter((x) => mates.includes(x.localId)), res); continue; }
      // a line of his in the first talk of the stage is heard: he is within its distance
      const talk = (st.on_enter || []).filter((a) => a.do === 'play_dialogue').map((a) => talks.get(a.conversation)).filter(Boolean)[0];
      if (talk) for (const l of talk.lines) { const x = all.find((y) => mates.includes(y.localId) && (y.npcId === l.speaker || y.localId === l.speaker)); if (!x || (own || []).some((a) => (a.id === x.localId || a.id === x.npcId) && a.do !== 'set_npc_task')) continue; res.lines++; if (x.pos.distanceTo(W.hero) > (talk.max_distance_m ?? 25)) res.unsaid.push(`${at}: ${talk.id} ${l.speaker}`); }
    }
  }
  return res;
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
const r = look(true), few = (l) => ({ n: l.length, first: l.slice(0, 6) });
say('at every checkpoint his companions stand beside him after Retry', !r.far.length && r.with > 100, { checkpoints: r.checkpoints, with_companions: r.with, companions: r.people, far: few(r.far) });
say('no two of them on one spot', !r.together.length, few(r.together));
say('everybody else is where the mission puts him', !r.moved.length, few(r.moved));
say('the lines they have at once are heard', !r.unsaid.length && r.lines > 50, { lines: r.lines, unsaid: few(r.unsaid) });
say('in a run without a fail nobody is moved', r.free === 0, r.free);
// Skip goes on to the next stage without making anybody anew: he stands there as well
{
  const def = { id: 'made', chapter: 1, start_stage: 'a', retry: { skip_after_fails: 1 }, dialogue: [], stages: [{ id: 'a', on_enter: [{ do: 'spawn_npc', id: 'k', npc: 'npc_o_kshema', model: 'soldier', location: 'loc_abhira_ghosha', task: 'follow_player' }, { do: 'spawn_npc', id: 'guard', npc: 'npc_s_guard', model: 'soldier', location: 'loc_abhira_ghosha' }], objectives: [{ id: 'w', type: 'wait', params: { until_timer: 'never' } }], next: 'b' }, { id: 'b', checkpoint: true, on_enter: [], objectives: [{ id: 'w', type: 'wait', params: { until_timer: 'never' } }], next: 'pass' }] };
  const W = world(def, true), R = W.runner, [k, guard] = (R.start('made'), [...W.npcs.values()]); W.hero.copy(k.home).add(new THREE.Vector3(900, 0, 0)); R.failMission('t', 't', false); R.canSkip = true; R.skip();
  say('after Skip as well, and the guard stays at his post', R.ctx.stageId === 'b' && k.pos.distanceTo(W.hero) < 5 && guard.pos.distanceTo(guard.home) < 0.01, { stage: R.ctx.stageId, his: +k.pos.distanceTo(W.hero).toFixed(1) });
}
// Who stood quietly somewhere else at the checkpoint (led there, walked there) stands there again after Retry or a loaded save.  At every
// checkpoint of every mission everybody was set 120 m off before it was taken (a runner who was caught stands, as in systems.js), and every third had been fetched for a scene from 5 km off; foes, who follows, animals and things come back as ever
const stood = (how) => {
  const D = path.join(HERE, '../game/missions'), r = { checkpoints: 0, back: 0, walks: 0, led: [], at: new Set(), written: new Set(), away: [], foes: [], things: [], free: [], bytes: 0, most: '' };
  for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json')) {
    const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), keep = (l) => (l || []).filter((a) => /spawn|npc_task/.test(a.do)), def = { ...m, global_fail: [], approaches: undefined, dialogue: [], stages: m.stages.map((s) => ({ ...s, fail: [], on_exit: keep(s.on_exit), on_enter: keep(s.on_enter) })) };
    for (const st of m.stages) {
      if (!st.checkpoint || st.id === m.start_stage || (m.retry || {}).from === 'start') continue; const way = wayTo(def, st.id); if (!way) continue; r.checkpoints++; const W = world(def, true), R = W.runner, at = `${m.id}/${st.id}`, hold = def.stages.find((s) => s.id === st.id), own = hold.on_enter; hold.on_enter = [];
      R.start(m.id); let prev = null; for (const id of way.slice(1)) { const s = def.stages.find((x) => x.id === (prev || m.start_stage)); R.tracker.stop(); for (const a of s.on_exit) R.queue.start([a], R.ctx); prev = id;
        if (id === st.id) { const h = place(st.objectives.map((o) => o.location).find((l) => l && place(l))); if (h) W.hero.copy(V(h)); let k = 0; for (const x of [...W.npcs.values(), ...W.props.values()]) { x.pos.copy(x.home).add(new THREE.Vector3(120, 0, 3 * k++)); x.was = x.pos.clone(); if (k % 3 === 0) x.lent = { from: x.home.clone().add(new THREE.Vector3(5000, 0, 0)), home: x.home.clone(), task: null }; x.walks = x.task === 'walk_to' && k % 2 === 0; if (x.task === 'walk_to' && !x.walks) x.task = null; if (x.task === 'flee' && (s.objectives || []).some((o) => o.type === 'follow' && R.ctx.matches(o.target, x.id, x.npcId, null))) x.task = null; } }
        R.enterStage(id); }
      for (const x of W.npcs.values()) if (x.was && x.pos.distanceTo(x.was) > 0.01) r.free.push(`${at}: ${x.localId}`);          // (without a fail nobody is moved)
      const cp = R.cp; if (cp.entities.some((e) => 'place' in e)) r.written.add(at); const was = new Map(R.ctx.cleanup.filter((e) => !e.past).map((e) => [e.spawnAction, W.npcs.get(e.entityId) || W.props.get(e.entityId)])), text = JSON.stringify(M.cpToJson(cp)), less = JSON.stringify(M.cpToJson({ ...cp, entities: cp.entities.map(({ place: _, ...e }) => e) })); if (text.length - less.length > r.bytes) { r.bytes = text.length - less.length; r.most = `${at}, ${cp.entities.length} people and things`; }
      if (how === 'saved') { R.start(m.id); const c = M.cpFromJson(JSON.parse(text)); c.entities.forEach((e, i) => was.set(e.spawnAction, was.get(cp.entities[i].spawnAction))); R.restoreTo(c); W.bus.emit('MissionRetry', { missionId: m.id, stageId: c.stageId }); R.enterStage(c.stageId); } else { if (how === 'broken') cp.entities.forEach((e, i) => { if (e.place) e.place = [null, [1, 2], 'x', [NaN, 1, 2, 3], ['a', 0, 0, 0], {}][i % 6]; }); if (how === 'old') cp.entities.forEach((e) => { delete e.place; }); for (let i = how === 'retry' ? 2 : 1; i > 0; i--) { R.failMission('t', 't', false); R.retry(); } }          // (Retry a second time as well)
      hold.on_enter = own; for (const x of [...W.npcs.values(), ...W.props.values()]) {
        const e = R.ctx.cleanup.find((q) => q.entityId === x.id), o = e && was.get(e.spawnAction); if (!o) continue; const R2 = M.roleOf(x.model, x.localId, x.npcId), foe = o.task === 'fight_player' || o.task === 'flee' || st.objectives.some((q) => q.type === 'defeat' && R.ctx.matches(q.target, x.id, x.npcId, null)), off = x.pos.distanceTo(o.was), mate = x.pos.distanceTo(W.hero) < 8;
        if (W.props.has(x.id) || R2.animal || foe) { if (!mate && x.pos.distanceTo(x.home) > 0.01 && off < 1) (foe ? r.foes : r.things).push(`${at}: ${x.localId}`); }
        else if (!mate && o.task !== 'follow_player' && !/^(sleep|lie|go_home)/.test(o.task || '') && !R2.mount && !R2.aboard && !/lying/.test(x.model || '') && !st.objectives.some((q) => [(q.params || {}).attackers, (q.params || {}).threat].flat().some((t) => t && R.ctx.matches(t, x.id, x.npcId, null)))) { if (o.walks !== undefined && !st.on_enter?.some((q) => q.do === 'set_npc_task') && (x.task === 'walk_to') !== o.walks && (o.walks || !x.task)) r.led.push(`${at}: ${x.localId}`); if (o.walks) r.walks++; if (off < 0.05) { r.back++; r.at.add(at); } else r.away.push(`${at}: ${x.localId} ${Math.round(off)} m`); }
      }
    }
  }
  return r;
};
{
  const list = M.PLACES.only, l = stood('retry'); M.PLACES.only = null; const a = stood('retry'), b = stood('saved'), o = stood('old'), x = stood('broken'); M.PLACES.only = new Set(); const n = stood('retry'); M.PLACES.only = list;
  const others = l.away.filter((x) => ![...list].some((k) => x.startsWith(k + ':')));
  say('only at the checkpoints of the list, and at each of them; everywhere else as before', list.size === 4 && [...list].every((k) => l.at.has(k)) && others.length === l.away.length && l.at.size === list.size && [...l.written].every((k) => list.has(k)), { back: l.back, at: [...l.at], as_before: l.away.length });
  say('who stood quietly elsewhere stands there again after Retry, at every checkpoint', a.back > 1000 && !a.away.length && a.walks > 50 && !a.led.length, { checkpoints: a.checkpoints, back: a.back, walking_on: a.walks, led_off: few(a.led), away: few(a.away) });
  say('foes, animals and things come back where the mission puts them', !a.foes.length && !a.things.length, { foes: few(a.foes), things: few(a.things) });
  say('as the places are written down nobody is moved', !a.free.length, few(a.free));
  say('a loaded save the same', b.back === a.back && !b.away.length && !b.foes.length && !b.things.length, { back: b.back, away: few(b.away) });
  say('what it adds to a save', a.bytes > 0 && a.bytes < 4000, { bytes: a.bytes, at: a.most });
  say('a save without the places, or with broken ones, behaves as before', o.back === 0 && x.back === 0 && !o.free.length, { old: o.back, broken: x.back });
  say('and switched off by the list nobody is set back: the check would fail', n.back === 0 && n.away.length > 1000, { back: n.back, away: n.away.length });
}
// Whoever comes along is not made a second time: a later stage that brings the same person under another name finds him with
// the player, and he met his own double there (Dridha in the Envoy's Road).  Over every way through every mission.
const twice = (m) => {
  const bad = new Set(), seen = new Set(), stage = new Map(m.stages.map((s) => [s.id, s])), one = (npc) => M.oneMan(npc) || /^npc_x_/.test(npc);
  const go = (id, live, way) => {
    const s = stage.get(id), key = id + JSON.stringify([...live]); if (!s || way.includes(id) || seen.has(key)) return; seen.add(key); live = new Map(live);
    for (const list of [s.on_enter || [], s.on_exit || []]) {
      const made = []; for (const a of list) { if (a.do === 'spawn_npc') { made.push(a); live.set(a.id, [a.npc, a.task || '']); } else if (a.do === 'set_npc_task' && live.has(a.id)) live.set(a.id, [live.get(a.id)[0], a.task]); else if (a.do === 'despawn') live.delete(a.id); }
      for (const a of made) for (const [k, [npc, task]] of live) if (k !== a.id && npc === a.npc && one(npc) && task === 'follow_player') bad.add(`${m.id}/${id}: ${k} comes along, ${a.id} is made at ${a.location}`);
    }
    for (const to of nexts(s)) go(to, live, [...way, id]);
  };
  go(m.start_stage, new Map(), []); return { bad: [...bad], ways: seen.size };
};
{
  const D = path.join(HERE, '../game/missions'), all = fs.readdirSync(D).filter((f) => f.endsWith('.json')).map((f) => twice(JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')))), bad = all.flatMap((x) => x.bad);
  say('nobody who comes along is made a second time', !bad.length && all.length > 150, { missions: all.length, ways: all.reduce((t, x) => t + x.ways, 0), bad });
  const S = (id, on_enter, next) => ({ id, on_enter, next, objectives: [] }), made = (id) => ({ do: 'spawn_npc', id, npc: 'npc_o_kshema', location: 'loc_' + id }), task = (id, t) => ({ do: 'set_npc_task', id, task: t }), T = (...stages) => twice({ id: 'made', start_stage: 'a', stages }).bad.length;
  say('and this check finds one', T(S('a', [made('k'), task('k', 'follow_player')], 'b'), S('b', [made('k2')], 'pass')) === 1 && T(S('a', [made('k'), task('k', 'follow_player')], 'b'), S('b', [task('k', 'idle'), made('k2')], 'pass')) === 0 && T(S('a', [made('k'), task('k', 'follow_player')], 'b'), S('b', [made('k')], 'pass')) === 0, {});
}
// Whoever is made again far from his first self is there once: his first self goes, and his name means the new one, in goals too.
// Over every way through every mission: nobody with a name is there twice when a stage begins, and nothing names a first self
// by his own id once the new one is made (a goal, a task, a fail rule: it would wait for one who has gone).
const plain = (m) => ({ ...m, global_fail: [], approaches: undefined, dialogue: [], stages: m.stages.map((s) => ({ ...s, fail: [], objectives: [{ id: 'w', type: 'wait', params: { until_timer: 'never' } }], on_exit: (s.on_exit || []).filter((a) => /spawn|npc_task/.test(a.do)), on_enter: (s.on_enter || []).filter((a) => /spawn|npc_task/.test(a.do)) })) });
const once = (m, onlyNear = false) => {
  const bad = [], named = [], def = plain(m), full = new Map(m.stages.map((s) => [s.id, s]));
  const says = (x, id) => JSON.stringify(x || null).includes(`"${id}"`);
  for (const way of endWays(def)) {
    const W = world(def, true), R = W.runner; if (onlyNear) W.g.leavers.away = () => {}; R.start(m.id); const first = new Map();          // (first: local id -> the id of the new one)
    const look2 = (id) => {
      W.g.leavers.update(0.1); const seen = new Map();
      for (const n of W.npcs.values()) if (M.oneMan(n.npcId)) { if (seen.has(n.npcId)) bad.push(`${m.id}/${id}: ${n.npcId} is there as ${seen.get(n.npcId)} and as ${n.localId}`); seen.set(n.npcId, n.localId); }
    };
    let prev = null; look2(m.start_stage);
    for (const id of way) {
      const s = full.get(id); if (prev) { R.tracker.stop(); for (const a of def.stages.find((x) => x.id === prev).on_exit) R.queue.start([a], R.ctx); R.enterStage(id); look2(id); }
      const made = (s.on_enter || []).findIndex.bind(s.on_enter || []);
      for (const [old, at] of first) if (says(s, old)) named.push(`${m.id}/${id}: "${old}" is named after "${at}" was made`);
      for (const a of [...(s.on_enter || []), ...(s.on_exit || [])]) if (a.do === 'spawn_npc' && M.oneMan(a.npc)) {
        for (const t of m.stages) for (const b of [...(t.on_enter || []), ...(t.on_exit || [])]) if (b.do === 'spawn_npc' && b.npc === a.npc && b.id !== a.id && (way.indexOf(t.id) < way.indexOf(id) && way.includes(t.id)) && dist(a.location, b.location) > 40) {
          first.set(b.id, a.id); const i = made((x) => x === a), later = (s.on_enter || []).slice(i + 1); if (i >= 0 && says([later, s.objectives, s.fail, s.on_exit], b.id)) named.push(`${m.id}/${id}: "${b.id}" is named after "${a.id}" was made`); if (says([m.global_fail], b.id)) named.push(`${m.id}: a fail rule of the whole mission names "${b.id}"`); }
        first.delete(a.id); }
      prev = id;
    }
  }
  return { bad: [...new Set(bad)], named: [...new Set(named)] };
};
const dist = (a, b) => { const p = place(a), q = place(b); return p && q ? Math.hypot(p.x - q.x, p.y - q.y) * 1000 : 0; };
// ways that together go over every step from stage to stage
function endWays(def) {
  const st = new Map(def.stages.map((s) => [s.id, s])), left = new Set(), out = []; for (const s of def.stages) for (const n of nexts(s)) if (st.has(n)) left.add(s.id + '>' + n);
  const on = (id, way) => { const to = nexts(st.get(id)).filter((n) => st.has(n) && !way.includes(n)), n = to.find((x) => left.has(id + '>' + x)) || to[0]; if (!n) return way; left.delete(id + '>' + n); return on(n, [...way, n]); };
  for (let k = 0; k < 60; k++) { const size = left.size, e = k ? [...left].map((x) => x.split('>')).find(([a]) => wayTo(def, a)) : null; if (k && !e) break; if (e) { const w = wayTo(def, e[0]); if (w.includes(e[1])) { left.delete(e.join('>')); continue; } left.delete(e.join('>')); out.push(on(e[1], [...w, e[1]])); } else out.push(on(def.start_stage, [def.start_stage])); if (k && left.size === size) break; }
  return out;
}
{
  const D = path.join(HERE, '../game/missions'), all = fs.readdirSync(D).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'))), x = all.map((m) => once(m)), bad = x.flatMap((r) => r.bad), named = x.flatMap((r) => r.named);
  say('nobody with a name is there twice, on every way through every mission', !bad.length && all.length > 150, { missions: all.length, bad });
  say('and his first self is not named again once he is made anew', !named.length, { named });
  const old = all.map((m) => once(m, true)).flatMap((r) => r.bad); say('without the rule they stood there twice', old.length > 30 && old.some((t) => /forest_fire.*vidura/.test(t)), { places: old.length, some: few(old) });
  // one mission for the cases: Kshema at the herders' camp, then made again as kshema2 at the palace gate
  const wait = [{ id: 'w', type: 'wait', params: { until_timer: 'never' } }], made = (id, location, more = {}) => ({ do: 'spawn_npc', id, npc: 'npc_o_kshema', model: 'soldier', location, ...more });
  const talk = { id: 'c', kind: 'scripted', max_distance_m: 9000, lines: [{ speaker: 'npc_o_kshema', text: { key: 'x', en: 'Go now.' }, seconds: 4 }] };
  const def = (more = {}) => ({ id: 'made', chapter: 1, start_stage: 'a', dialogue: [talk], stages: [{ id: 'a', on_enter: [made('k', 'loc_abhira_ghosha')], objectives: wait, on_exit: more.exit || [], next: 'b' }, { id: 'b', checkpoint: true, on_enter: more.enter || [made('k2', 'loc_hastinapura_palace_gate')], objectives: wait, next: 'c' }, { id: 'c', checkpoint: true, on_enter: [], objectives: more.goal || wait, next: 'pass' }] });
  const run = (d) => { const W = world(d, true); W.runner.start('made'); W.go = (id, out = true) => { const R = W.runner, s = d.stages.find((x) => x.id === R.ctx.stageId); R.tracker.stop(); if (out) for (const a of s.on_exit || []) R.queue.start([a], R.ctx); R.enterStage(id); W.g.leavers.update(0.1); }; W.who = () => [...W.npcs.values()].filter((n) => n.npcId === 'npc_o_kshema').map((n) => n.localId).join(','); return W; };
  let W = run(def()), R = W.runner; W.go('b'); const id2 = [...W.npcs.values()].find((n) => n.localId === 'k2').id;
  say('made again far off: only the new one, and his name means him', W.who() === 'k2' && R.ctx.entityIdOf('npc_o_kshema') === id2 && R.ctx.entitiesFor('npc_o_kshema').length === 1 && R.ctx.nearest('npc_o_kshema').pos && R.ctx.matches('npc_o_kshema', id2, 'npc_o_kshema', null), { who: W.who() });
  R.failMission('t', 't', false); R.retry(); W.g.leavers.update(0.1); const r1 = W.who(); W.go('c'); R.failMission('t', 't', false); R.retry(); W.g.leavers.update(0.1); const r2 = W.who(); R.failMission('t', 't', false); R.restart(); const r3 = W.who();
  say('Retry in the stage that makes him, Retry at the next checkpoint: only the new one; the whole mission again: only the first', r1 === 'k2' && r2 === 'k2' && r3 === 'k', { r1, r2, r3 });
  W = run(def()); W.go('b'); W.go('c'); R = W.runner; const cp = JSON.stringify(R.cp.entities.map((e) => e.localId)); R.failMission('t', 't', false); R.canSkip = true; W.runner.retry(); say('a save in the later stage holds only the new one', cp === '["k2"]' && W.who() === 'k2', { cp });
  // a loaded save goes on in the same way (ui/session.js: its checkpoint, restoreTo, enterStage); one from before the rule holds both
  W = run(def()); W.go('b'); W.go('c'); R = W.runner; R.cp = JSON.parse(JSON.stringify(R.cp, (k, v) => (v instanceof Map || v instanceof Set ? [...v] : v))); for (const k of ['timers', 'counters', 'flags', 'choices', 'items', 'crew']) R.cp[k] = new Map(R.cp[k]);
  R.cp.entities.unshift({ localId: 'k', kind: 'npc', npcId: 'npc_o_kshema', model: 'soldier', spawnAction: made('k', 'loc_abhira_ghosha'), lastTaskAction: null }); R.failMission('t', 't', false); R.retry(); W.g.leavers.update(0.1);
  say('an old save that holds both: only the new one comes back', W.who() === 'k2', { who: W.who() });
  // he speaks as the stage ends: he stays until his words are over, but his name means the new one at once
  W = run(def({ exit: [{ do: 'play_dialogue', conversation: 'c' }] })); R = W.runner; W.hero.copy([...W.npcs.values()][0].pos); W.go('b'); const during = W.who(), means = R.ctx.findSpawned('npc_o_kshema').localId, near = R.ctx.nearest('npc_o_kshema').d; for (let i = 0; i < 200; i++) { R.dialogue.tick(0.1); W.g.leavers.update(0.1); }
  say('in the middle of his words he stays until they are over', during === 'k,k2' && means === 'k2' && near < 5 && W.who() === 'k2', { during, means, near, after: W.who() });
  // a goal that still has him keeps him; then he goes
  W = run(def()); R = W.runner; const k = [...W.npcs.values()][0]; k.escort = 'w'; W.go('b'); const kept = W.who(); k.escort = null; W.g.leavers.update(0.1); say('one who is escorted is not taken away before that is over', kept === 'k,k2' && W.who() === 'k2', { kept, after: W.who() });
  // the player sees the first one leave, and the new one is fetched to him: the first is gone at that moment
  W = run(def()); W.g.leavers.seen = () => true; const o1 = [...W.npcs.values()][0]; o1.loaded = true; o1.obj.visible = true; W.hero.copy(o1.pos); W.go('b'); const leaves = W.who(), n2 = [...W.npcs.values()].find((n) => n.localId === 'k2'); n2.pos.copy(W.hero); W.g.leavers.update(0.1);
  say('he leaves on foot where the player sees him, and is gone when his new self comes to the player', leaves === ',k2' && W.who() === 'k2', { leaves, after: W.who() });
  // a guard is not one man
  const g2 = def(); for (const s of g2.stages) for (const a of s.on_enter) a.npc = 'npc_s_guard'; W = run(g2); W.go('b'); say('two guards are two men', W.npcs.size === 2, {});
  const far = def({ goal: [{ id: 'e', type: 'escort', target: 'k', location: 'loc_hastinapura_palace_gate' }] }); say('and the check finds one who is named after he has gone', once(far).named.length === 1 && !once(def()).named.length, once(far));
}
const n = look(false); say('without the rule this check fails', n.far.length > 100 && n.unsaid.length > 20, { far: few(n.far), unsaid: few(n.unsaid) });
// ---------------------------------------------------------------- on the real ground
{
  const json = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/world', f), 'utf8')), spec = M.makeSpec(json('regions.json'), json('locations.json')), fn = new M.LandFn(spec), HEART = [[8, 9], [8, 10], [9, 9], [9, 10]], heart = (k) => HEART.some(([a, b]) => Math.floor(k.x) === a && Math.floor(k.y) === b);
  const tiles = await realTiles(M, HEART.map(([a, b]) => `t_0${a}_${String(b).padStart(2, '0')}`)), w = worldOf(M, tiles || []); w.m = { tiles: HEART.map(([x, y]) => ({ x, y })) }; if (tiles) clearGround(M, w, spec);
  let chapter = 1; const towns = new M.LandTowns({ world: w, group: new THREE.Group(), fn, spec, phone: true, chapter: () => chapter });
  const land = w.land = { towns, spec, fn, heightAt: (p) => fn.height(w.origin.x + p.x / 1000, w.origin.y - p.z / 1000), wallAhead: (p, d, m) => towns.wallAhead(p, d, m) }, walls = new M.LandWalls(w), ray = new THREE.Raycaster();
  const open = (k) => { towns.places.clear(); for (const s of spec.settlements) if (!heart(s) && Math.hypot(s.x - k.x, s.y - k.y) < 2 + s.size) towns.places.set(s.id, { s, lay: towns.lay(s) }); };
  const state = { yaw: 0.7, pos: new THREE.Vector3() }, near = M.near({ world: w, land, state }), base = Object.create(M.Game.prototype); Object.assign(base, { world: w, origin0: { ...w.origin }, root: { position: new THREE.Vector3() }, state, c: near, sys: {} });
  const count = { town: 0, bank: 0, open: 0, heart: 0, swims: 0, skipped: 0 }, ok = new Set(), wrong = { wall: [], water: [], roof: [], behind: [], none: [] };
  const G = {
    game: (o) => { const g = Object.create(base); Object.assign(g, o, { heroF0: () => o.hero.clone() }); G.g = g; return g; },
    // (he stands where a man can stand: the page lets nobody into a wall)
    stand: (k) => { open(k); return base.onGround(base.free(base.kmToF0(k), 60, 1)); },
    judge: (W, at, mates) => {
      const hero = W.hero, k = base.f0ToKm(hero); if (heart(k) && !tiles) { count.skipped++; return; } if (!mates.length) return; open(k); const swims = w.heightAt(hero, false) < 0.15; if (swims) { count.swims++; return; }
      count[heart(k) ? 'heart' : walls.near(k.x, k.y).length ? 'town' : [0, 1, 2, 3, 4, 5, 6, 7].some((i) => fn.height(k.x + Math.cos(i * 0.785) * 0.02, k.y + Math.sin(i * 0.785) * 0.02) < 0.15) ? 'bank' : 'open']++;
      for (const x of mates) {
        const p = x.pos, q = base.f0ToKm(p), d = Math.hypot(p.x - hero.x, p.z - hero.z), e = w.tileAt(q.x, q.y), what = [at, x.localId, +d.toFixed(1)], big = /chariot|cart|wagon|elephant|horse|cattle|herd|_x\d+$/.test(x.model || '');
        if (d > (big ? 8 : 6)) { wrong.none.push(what); continue; } ok.add(`${at} ${x.localId}`);
        if (walls.at(q.x, q.y, 0.25)) wrong.wall.push(what); const cols = tiles ? [...w.tiles.values()].map((t) => t.collider).filter(Boolean) : [];
        if (e) for (let i = 0; i < 12; i++) { ray.set(new THREE.Vector3(p.x, p.y + 1, p.z), new THREE.Vector3(Math.cos(i * 0.5236), 0, Math.sin(i * 0.5236))); ray.far = 0.3; if (ray.intersectObjects(cols, false).length) { wrong.wall.push(what); break; } }
        const ground = w.heightAt(p, false); if (ground < 0.65 - 0.5) wrong.water.push([...what, +(0.65 - ground).toFixed(2)]);
        if (Math.abs(p.y - hero.y) > 1.7 || (e && p.y - ground > 2.2 && !near.inHall(p))) wrong.roof.push([...what, +(p.y - ground).toFixed(1)]);
        const dir = new THREE.Vector3(p.x - hero.x, 0, p.z - hero.z).normalize(); if (cols.length) { ray.set(new THREE.Vector3(hero.x, hero.y + 1.1, hero.z), dir); ray.far = d; } if ((cols.length && ray.intersectObjects(cols, false).length) || towns.wallAhead(hero, dir, d)) wrong.behind.push(what);
      }
    },
  };
  look(true, G);
  // two finds of this check, kept as cases: Karna was set down in the Ganga, 3.5 m deep, beside a hero who swims there; and
  // seven companions stayed kilometres away.  Whoever cannot stand beside him stays where he is; those seven stand beside him
  {
    const g = Object.create(base), hero = base.kmToF0(place('loc_hastina_current')), at = [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10], [25, 0], [0, 25], [-25, 0], [0, -25]].map(([x, z]) => hero.clone().add(new THREE.Vector3(x, 0, z))); open(place('loc_hastina_current')); g.bus = new Bus();
    const b = new Beside(g), deep = (p) => 0.65 - w.heightAt(p, false), at0 = at.map((h) => { h.y = w.heightAt(h, false); const p = b.spot(h, false, []); return { hero: +deep(h).toFixed(2), his: p && +deep(p).toFixed(2) }; });
    say('beside a hero in the river nobody is set down in deep water', at0.some((x) => x.hero > 1) && at0.every((x) => x.his === null || x.his <= 0.5), at0);
    const seven = ['ch11_the_gandharva_grove/k_herd kshema', 'ch16_shalya_takes_the_reins/drive_out shalya', ...['p_gate_watch', 'p_lines_sleep', 'k_gate_hold', 'k_ditch_hold', 'k_ditch_staked'].map((x) => `ch17_deed_night_raid/${x} nila`)], miss = seven.filter((x) => !ok.has(x));
    say('the seven who were left behind stand beside him', !miss.length, { missing: miss });
  }
  const all = Object.values(wrong).reduce((a, l) => a + l.length, 0);
  say('on the real ground: nobody in a wall, in water over 0.5 m, on a roof or on the other side of a wall', !all && count.town > 50 && count.bank > 5, { ...count, wall: few(wrong.wall), water: few(wrong.water), roof: few(wrong.roof), behind: few(wrong.behind), none: few(wrong.none) });
  if (count.skipped) console.log(`NOTE the heart of Hastinapura is not looked at: its tiles are not at hand (${count.skipped} checkpoints)`);
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
